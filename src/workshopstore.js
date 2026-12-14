// Steam Workshop follows: the items being watched (single mods, or whole collections and the mods inside them),
// and who follows each one: a member (told by DM) or a server (posted in a channel).

export const workshopSchema = `
CREATE TABLE IF NOT EXISTS workshop_items (
    id            TEXT PRIMARY KEY,
    app_id        INTEGER,
    title         TEXT NOT NULL,
    preview       TEXT,
    updated       INTEGER NOT NULL DEFAULT 0,
    size          INTEGER NOT NULL DEFAULT 0,
    is_collection INTEGER NOT NULL DEFAULT 0,
    checked       INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS workshop_children (
    collection_id TEXT NOT NULL,
    item_id       TEXT NOT NULL,
    PRIMARY KEY (collection_id, item_id)
);
CREATE INDEX IF NOT EXISTS workshop_children_item ON workshop_children(item_id);
CREATE TABLE IF NOT EXISTS workshop_follows (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id    TEXT NOT NULL,
    discord_id TEXT,
    guild_id   TEXT,
    channel_id TEXT,
    added_by   TEXT,
    created    INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS workshop_follow_one ON workshop_follows(item_id, IFNULL(discord_id, ''), IFNULL(guild_id, ''));
CREATE INDEX IF NOT EXISTS workshop_follows_user ON workshop_follows(discord_id);
CREATE INDEX IF NOT EXISTS workshop_follows_guild ON workshop_follows(guild_id);
CREATE TABLE IF NOT EXISTS workshop_apps (
    appid    INTEGER PRIMARY KEY,
    workshop INTEGER NOT NULL,
    checked  INTEGER NOT NULL
);
`;

export const MAX_USER_FOLLOWS = 50, MAX_GUILD_FOLLOWS = 100, MAX_COLLECTION_ITEMS = 400;

export function workshopStore({ run, get, all, clean, now }) {
    const item = id => clean(get("SELECT * FROM workshop_items WHERE id = ?", String(id))) ?? null;
    return {
        workshopItem: item,
        saveWorkshopItem(it) {
            run(`INSERT INTO workshop_items (id, app_id, title, preview, updated, size, is_collection, checked) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                 ON CONFLICT(id) DO UPDATE SET app_id = excluded.app_id, title = excluded.title, preview = excluded.preview, updated = excluded.updated,
                 size = excluded.size, is_collection = excluded.is_collection, checked = excluded.checked`,
            String(it.id), it.appId ?? null, String(it.title ?? "Workshop item").slice(0, 200), it.preview ?? null, Number(it.updated) || 0, Number(it.size) || 0, it.isCollection ? 1 : 0, now());
        },
        setWorkshopChildren(collectionId, ids) {
            run("DELETE FROM workshop_children WHERE collection_id = ?", String(collectionId));
            for (const id of ids.slice(0, MAX_COLLECTION_ITEMS)) run("INSERT OR IGNORE INTO workshop_children (collection_id, item_id) VALUES (?, ?)", String(collectionId), String(id));
        },
        workshopChildren(collectionId) { return all("SELECT item_id FROM workshop_children WHERE collection_id = ?", String(collectionId)).map(r => r.item_id); },
        collectionsHolding(itemId) { return all("SELECT collection_id FROM workshop_children WHERE item_id = ?", String(itemId)).map(r => r.collection_id); },
        /** Every item that someone follows, directly or through a collection: what the poller checks. */
        watchedWorkshopIds() {
            return all(`SELECT DISTINCT item_id AS id FROM workshop_follows
                        UNION SELECT DISTINCT c.item_id AS id FROM workshop_children c JOIN workshop_follows f ON f.item_id = c.collection_id`).map(r => r.id);
        },
        followWorkshop({ itemId, discordId = null, guildId = null, channelId = null, addedBy = null }) {
            const existing = get("SELECT id FROM workshop_follows WHERE item_id = ? AND IFNULL(discord_id, '') = ? AND IFNULL(guild_id, '') = ?", String(itemId), discordId ?? "", guildId ?? "");
            if (existing) { if (guildId) run("UPDATE workshop_follows SET channel_id = ? WHERE id = ?", channelId, existing.id); return false; }
            run("INSERT INTO workshop_follows (item_id, discord_id, guild_id, channel_id, added_by, created) VALUES (?, ?, ?, ?, ?, ?)", String(itemId), discordId, guildId, channelId, addedBy, now());
            return true;
        },
        unfollowWorkshop({ itemId, discordId = null, guildId = null }) {
            return Number(run("DELETE FROM workshop_follows WHERE item_id = ? AND IFNULL(discord_id, '') = ? AND IFNULL(guild_id, '') = ?", String(itemId), discordId ?? "", guildId ?? "").changes) > 0;
        },
        userWorkshopFollows(discordId) {
            return all(`SELECT f.*, i.title, i.preview, i.updated, i.is_collection, i.app_id FROM workshop_follows f LEFT JOIN workshop_items i ON i.id = f.item_id
                        WHERE f.discord_id = ? AND f.guild_id IS NULL ORDER BY i.updated DESC`, String(discordId)).map(clean);
        },
        guildWorkshopFollows(guildId) {
            return all(`SELECT f.*, i.title, i.preview, i.updated, i.is_collection, i.app_id FROM workshop_follows f LEFT JOIN workshop_items i ON i.id = f.item_id
                        WHERE f.guild_id = ? ORDER BY i.updated DESC`, String(guildId)).map(clean);
        },
        countWorkshopFollows({ discordId = null, guildId = null }) {
            return Number((guildId ? get("SELECT COUNT(*) AS n FROM workshop_follows WHERE guild_id = ?", String(guildId)) : get("SELECT COUNT(*) AS n FROM workshop_follows WHERE discord_id = ? AND guild_id IS NULL", String(discordId)))?.n ?? 0);
        },
        /** Who to tell when this item changes: its own followers, and followers of any collection it is in. */
        workshopAudience(itemId) {
            return all(`SELECT f.*, NULL AS via FROM workshop_follows f WHERE f.item_id = ?
                        UNION ALL SELECT f.*, c.collection_id AS via FROM workshop_follows f JOIN workshop_children c ON c.collection_id = f.item_id WHERE c.item_id = ?`, String(itemId), String(itemId)).map(clean);
        },
        // ----- which games have a Steam Workshop at all (shared, from Steam's store data) -----
        workshopFlags(appids, maxAgeMs) {
            const out = new Map(), ids = [...new Set(appids.map(Number))];
            for (let i = 0; i < ids.length; i += 400) {
                const part = ids.slice(i, i + 400);
                for (const r of all(`SELECT appid, workshop FROM workshop_apps WHERE checked > ? AND appid IN (${part.map(() => "?").join(",")})`, now() - maxAgeMs, ...part)) out.set(Number(r.appid), Boolean(r.workshop));
            }
            return out;
        },
        saveWorkshopFlag(appid, has) { run("INSERT INTO workshop_apps (appid, workshop, checked) VALUES (?, ?, ?) ON CONFLICT(appid) DO UPDATE SET workshop = excluded.workshop, checked = excluded.checked", appid, has ? 1 : 0, now()); },
        /** A member's Steam games, most played first (from their synced library). */
        libraryApps(discordId) {
            return all("SELECT appid, MIN(title) AS title, MAX(minutes) AS minutes, MAX(last_played) AS last_played FROM library WHERE discord_id = ? AND appid IS NOT NULL GROUP BY appid ORDER BY MAX(minutes) DESC, MIN(title)", String(discordId)).map(clean);
        },
        forgetWorkshopUser(discordId) { run("DELETE FROM workshop_follows WHERE discord_id = ? AND guild_id IS NULL", String(discordId)); }
    };
}
