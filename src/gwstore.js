// Database tables and queries for server giveaways. Prize keys are stored encrypted (see vault.js) and wiped as soon as
// they are no longer needed. Key values never appear in any query result except `key_enc`, which only giveaway.js reads.

import { isHidden, hiddenGuilds } from "./hidden.js";

export const MAX_ACTIVE_GIVEAWAYS = 10;
export const MAX_KEYS = 50;

export const giveawaySchema = `
CREATE TABLE IF NOT EXISTS giveaways (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id         TEXT NOT NULL,
    channel_id       TEXT NOT NULL,
    message_id       TEXT,
    announce_id      TEXT,
    host_id          TEXT NOT NULL,
    title            TEXT NOT NULL,
    description      TEXT,
    game_title       TEXT,
    image_url        TEXT,
    thumbnail_url    TEXT,
    color            INTEGER,
    button_label     TEXT,
    ping_role_id     TEXT,
    require_role_id  TEXT,
    bonus_role_id    TEXT,
    bonus_entries    INTEGER NOT NULL DEFAULT 1,
    min_account_days INTEGER NOT NULL DEFAULT 0,
    min_member_days  INTEGER NOT NULL DEFAULT 0,
    claim_hours      INTEGER NOT NULL DEFAULT 48,
    vouch_channel_id TEXT,
    status           TEXT NOT NULL DEFAULT 'active',
    ends_at          INTEGER NOT NULL,
    created_at       INTEGER NOT NULL,
    ended_at         INTEGER,
    leftover_notified INTEGER NOT NULL DEFAULT 0,
    require_boost    INTEGER NOT NULL DEFAULT 0,
    require_steam    INTEGER NOT NULL DEFAULT 0,
    override_role_id TEXT,
    require_all      INTEGER NOT NULL DEFAULT 0,
    starts_at        INTEGER,
    duration_ms      INTEGER
);
CREATE INDEX IF NOT EXISTS giveaways_guild ON giveaways(guild_id, status);
CREATE TABLE IF NOT EXISTS giveaway_entries (
    giveaway_id INTEGER NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
    discord_id  TEXT NOT NULL,
    entries     INTEGER NOT NULL DEFAULT 1,
    entered_at  INTEGER NOT NULL,
    PRIMARY KEY (giveaway_id, discord_id)
);
CREATE TABLE IF NOT EXISTS giveaway_keys (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    giveaway_id  INTEGER NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
    position     INTEGER NOT NULL,
    label        TEXT NOT NULL,
    key_enc      TEXT,
    status       TEXT NOT NULL DEFAULT 'available',
    winner_id    TEXT,
    assigned_at  INTEGER,
    deadline     INTEGER,
    delivered_at INTEGER,
    delivered_via TEXT,
    confirm_at   INTEGER,
    prompts      INTEGER NOT NULL DEFAULT 0,
    confirmed_at INTEGER,
    redraws      INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS giveaway_templates (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    name     TEXT NOT NULL,
    data     TEXT NOT NULL,
    UNIQUE (guild_id, name)
);
CREATE INDEX IF NOT EXISTS giveaway_keys_g ON giveaway_keys(giveaway_id);
CREATE TABLE IF NOT EXISTS giveaway_blocked (
    guild_id   TEXT NOT NULL,
    discord_id TEXT NOT NULL,
    by_id      TEXT,
    at         INTEGER NOT NULL,
    PRIMARY KEY (guild_id, discord_id)
);
CREATE TABLE IF NOT EXISTS giveaway_excluded (
    key_id     INTEGER NOT NULL REFERENCES giveaway_keys(id) ON DELETE CASCADE,
    discord_id TEXT NOT NULL,
    PRIMARY KEY (key_id, discord_id)
);
CREATE TABLE IF NOT EXISTS giveaway_soon (
    guild_id  TEXT NOT NULL,
    itad_id   TEXT NOT NULL,
    title     TEXT NOT NULL,
    art       TEXT,
    marked_by TEXT NOT NULL,
    at        INTEGER NOT NULL,
    PRIMARY KEY (guild_id, itad_id)
);
CREATE TABLE IF NOT EXISTS giveaway_mirrors (
    giveaway_id INTEGER NOT NULL REFERENCES giveaways(id) ON DELETE CASCADE,
    kind        TEXT NOT NULL,
    channel_id  TEXT NOT NULL,
    message_id  TEXT NOT NULL,
    PRIMARY KEY (giveaway_id, channel_id, message_id)
);
CREATE TABLE IF NOT EXISTS giveaway_videos (
    giveaway_id INTEGER PRIMARY KEY REFERENCES giveaways(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    type        TEXT NOT NULL,
    data        BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS giveaway_settings (
    guild_id        TEXT PRIMARY KEY,
    vouch_channel_id TEXT,
    manager_role_id TEXT
);
`;

const GIVEAWAY_FIELDS = [
    "guild_id", "channel_id", "host_id", "title", "description", "game_title", "image_url", "thumbnail_url", "color", "button_label",
    "ping_role_id", "require_role_id", "bonus_role_id", "bonus_entries", "min_account_days", "min_member_days", "claim_hours",
    "vouch_channel_id", "ends_at", "gallery", "require_boost", "require_steam", "require_wishlist", "regions", "override_role_id", "require_all", "starts_at", "duration_ms", "status", "host_name", "host_kind", "host_links", "host_logo", "steps", "is_global", "region_link"
];

export function giveawayStore({ db, run, get, all, clean, now }) {
    // Rows handed out never carry the encrypted key unless asked for.
    const KEY_COLS = "id, giveaway_id, position, label, kind, status, winner_id, assigned_at, deadline, delivered_at, delivered_via, confirm_at, prompts, confirmed_at, redraws, remind_stage, notify_state, (key_enc IS NOT NULL) AS has_key";

    const RULE_COLS = ["regions", "require_role_id", "require_all", "override_role_id", "bonus_role_id", "bonus_entries", "require_steam", "require_wishlist", "region_link"];
    /** Changes who may enter a giveaway. Only the rule columns can be set here. */
    const setGiveawayRules = (id, patch) => {
        const keys = Object.keys(patch).filter(k => RULE_COLS.includes(k));
        if (keys.length) run(`UPDATE giveaways SET ${keys.map(k => `${k} = ?`).join(", ")} WHERE id = ?`, ...keys.map(k => patch[k] ?? null), id);
    };
    const getGiveaway = id => clean(get("SELECT * FROM giveaways WHERE id = ?", id));
    const listGiveaways = (guildId, { limit = 25 } = {}) =>
        all("SELECT * FROM giveaways WHERE guild_id = ? ORDER BY (status = 'active') DESC, created_at DESC LIMIT ?", guildId, limit).map(clean);
    /** Everything running or about to start, soonest ending first. The public page decides which servers may be shown. */
    const listPublicGiveaways = ms => all("SELECT * FROM giveaways WHERE (status = 'active' AND ends_at > ?) OR status = 'scheduled' ORDER BY (status = 'active') DESC, CASE WHEN status = 'active' THEN ends_at ELSE starts_at END ASC LIMIT 200", ms).map(clean);
    const countActiveGiveaways = guildId => get("SELECT COUNT(*) AS n FROM giveaways WHERE guild_id = ? AND status IN ('active','scheduled')", guildId).n;
    const dueScheduled = ms => all("SELECT * FROM giveaways WHERE status = 'scheduled' AND starts_at <= ?", ms).map(clean);
    const startGiveaway = (id, endsAt) => run("UPDATE giveaways SET status = 'active', ends_at = ? WHERE id = ? AND status = 'scheduled'", endsAt, id).changes > 0;
    const dueGiveaways = ms => all("SELECT * FROM giveaways WHERE status = 'active' AND ends_at <= ?", ms).map(clean);
    const giveawayByMessage = messageId => clean(get("SELECT * FROM giveaways WHERE message_id = ?", messageId));

    /** keys: [{ label, enc }]. Creates the giveaway and its prizes in one step. */
    function createGiveaway(g, keys) {
        db.exec("BEGIN");
        try {
            const cols = GIVEAWAY_FIELDS;
            const r = run(
                `INSERT INTO giveaways (${cols.join(", ")}, created_at) VALUES (${cols.map(() => "?").join(", ")}, ?)`,
                ...cols.map(c => g[c] ?? (c === "bonus_entries" ? 1 : c === "claim_hours" ? 48 : c === "min_account_days" || c === "min_member_days" || c === "require_boost" || c === "require_steam" || c === "require_all" || c === "is_global" ? 0 : c === "status" ? "active" : null)), now()
            );
            const id = Number(r.lastInsertRowid);
            keys.forEach((k, i) => run("INSERT INTO giveaway_keys (giveaway_id, position, label, key_enc, kind) VALUES (?,?,?,?,?)", id, i + 1, k.label, k.enc, k.kind ?? "key"));
            db.exec("COMMIT");
            return id;
        } catch (err) { db.exec("ROLLBACK"); throw err; }
    }
    const markGlobal = id => run("UPDATE giveaways SET is_global = 1 WHERE id = ?", id);
    const addMirror = (id, kind, channelId, messageId) => run("INSERT OR IGNORE INTO giveaway_mirrors (giveaway_id, kind, channel_id, message_id) VALUES (?,?,?,?)", id, kind, String(channelId), String(messageId));
    const listMirrors = id => all("SELECT kind, channel_id, message_id FROM giveaway_mirrors WHERE giveaway_id = ?", id).map(clean);
    /** Every giveaway in every server, newest first, and everyone who entered one. For the admin page. */
    const listAllGiveaways = (limit = 500) => all("SELECT * FROM giveaways ORDER BY id DESC LIMIT ?", limit).map(clean);
    const listGiveawayEntries = id => all("SELECT discord_id, entries, entered_at FROM giveaway_entries WHERE giveaway_id = ? ORDER BY entered_at", id).map(clean);
    /** How someone has done in giveaways: a long list of broken keys is worth a second look. */
    const giveawayRecord = userId => ({ entered: get("SELECT COUNT(*) AS n FROM giveaway_entries WHERE discord_id = ?", userId).n, won: get("SELECT COUNT(*) AS n FROM giveaway_keys WHERE winner_id = ?", userId).n, broken: get("SELECT COUNT(*) AS n FROM giveaway_keys WHERE winner_id = ? AND status = 'problem'", userId).n });
    const listGlobalGiveaways = (limit = 20) => all("SELECT * FROM giveaways WHERE is_global = 1 ORDER BY id DESC LIMIT ?", limit).map(clean);
    /** Every server that can take a global giveaway: its giveaway channel, or the alert channel when none is set. */
    // The bot's own start-here channel in each server also gets every global giveaway. Each server's giveaway channel, else its alert channel, else its announcements channel, so no server that has any channel set up is skipped.
    const giveawayDestinations = () => all(`
        SELECT guild_id, giveaway_channel_id AS channel_id FROM giveaway_settings WHERE giveaway_channel_id IS NOT NULL
        UNION
        SELECT guild_id, channel_id FROM guilds WHERE channel_id IS NOT NULL AND guild_id NOT IN (SELECT guild_id FROM giveaway_settings WHERE giveaway_channel_id IS NOT NULL)
        UNION
        SELECT guild_id, announce_channel AS channel_id FROM community WHERE announce_channel IS NOT NULL
          AND guild_id NOT IN (SELECT guild_id FROM giveaway_settings WHERE giveaway_channel_id IS NOT NULL)
          AND guild_id NOT IN (SELECT guild_id FROM guilds WHERE channel_id IS NOT NULL)
        UNION
        SELECT substr(key, 12) AS guild_id, value AS channel_id FROM status_meta WHERE key LIKE 'startch_id:%' AND value <> ''`).map(clean).filter(d => !isHidden(d.guild_id));
    const setGiveawayMessage = (id, messageId) => run("UPDATE giveaways SET message_id = ? WHERE id = ?", messageId, id);
    const setAnnounceMessage = (id, messageId) => run("UPDATE giveaways SET announce_id = ? WHERE id = ?", messageId, id);
    const setGiveawayStatus = (id, status) => run("UPDATE giveaways SET status = ?, ended_at = ? WHERE id = ?", status, now(), id);
    const markLeftoverNotified = id => run("UPDATE giveaways SET leftover_notified = 1 WHERE id = ?", id);
    const deleteGiveaway = id => run("DELETE FROM giveaways WHERE id = ?", id).changes > 0;

    // entries
    const getEntry = (id, userId) => clean(get("SELECT * FROM giveaway_entries WHERE giveaway_id = ? AND discord_id = ?", id, userId));
    const addEntry = (id, userId, entries, channelId = null) => run("INSERT OR REPLACE INTO giveaway_entries (giveaway_id, discord_id, entries, entered_at, entry_channel) VALUES (?,?,?,?,?)", id, userId, entries, now(), channelId ? String(channelId) : null);
    /** The channel a person pressed Enter in: for a cross-server giveaway that is a channel in their own server. */
    const entryChannel = (id, userId) => get("SELECT entry_channel FROM giveaway_entries WHERE giveaway_id = ? AND discord_id = ?", id, userId)?.entry_channel ?? null;
    const setNotifyState = (keyId, state) => run("UPDATE giveaway_keys SET notify_state = ? WHERE id = ?", state, keyId);
    const removeEntry = (id, userId) => run("DELETE FROM giveaway_entries WHERE giveaway_id = ? AND discord_id = ?", id, userId).changes > 0;
    const listEntries = id => all("SELECT discord_id, entries FROM giveaway_entries WHERE giveaway_id = ?", id).map(clean);
    const countEntries = id => get("SELECT COUNT(*) AS n FROM giveaway_entries WHERE giveaway_id = ?", id).n;

    // keys
    const listKeys = id => all(`SELECT ${KEY_COLS} FROM giveaway_keys WHERE giveaway_id = ? ORDER BY position`, id).map(r => ({ ...clean(r), has_key: Boolean(r.has_key) }));
    const getKey = keyId => { const r = get(`SELECT ${KEY_COLS} FROM giveaway_keys WHERE id = ?`, keyId); return r ? { ...clean(r), has_key: Boolean(r.has_key) } : undefined; };
    const getKeyEnc = keyId => get("SELECT key_enc FROM giveaway_keys WHERE id = ?", keyId)?.key_enc ?? null;
    const keyForWinner = (giveawayId, userId) => {
        const r = get(`SELECT ${KEY_COLS} FROM giveaway_keys WHERE giveaway_id = ? AND winner_id = ? ORDER BY position LIMIT 1`, giveawayId, userId);
        return r ? { ...clean(r), has_key: Boolean(r.has_key) } : undefined;
    };
    const assignKey = (keyId, userId, deadline) => run(
        "UPDATE giveaway_keys SET status = 'assigned', winner_id = ?, assigned_at = ?, deadline = ?, delivered_at = NULL, delivered_via = NULL, confirm_at = NULL, prompts = 0, remind_stage = 0, notify_state = NULL WHERE id = ?",
        userId, now(), deadline, keyId);
    const releaseKey = keyId => run("UPDATE giveaway_keys SET status = 'available', winner_id = NULL, deadline = NULL, assigned_at = NULL WHERE id = ?", keyId);
    const setRemindStage = (keyId, stage) => run("UPDATE giveaway_keys SET remind_stage = ? WHERE id = ?", stage, keyId);
    /** Prizes handed to a winner who hasn't pressed Claim yet, soonest deadline first. Optionally for one server. */
    const pendingClaims = ({ guildId = null, limit = 100 } = {}) => all(
        `SELECT k.id, k.giveaway_id, k.label, k.kind, k.winner_id, k.assigned_at, k.deadline, k.remind_stage, k.notify_state, k.redraws, g.title, g.guild_id, g.is_global, g.claim_hours
         FROM giveaway_keys k JOIN giveaways g ON g.id = k.giveaway_id
         WHERE k.status = 'assigned' AND k.winner_id IS NOT NULL ${guildId ? "AND g.guild_id = ?" : ""} ORDER BY k.deadline ASC LIMIT ?`, ...(guildId ? [guildId, limit] : [limit])).map(clean);
    const bumpRedraw = keyId => run("UPDATE giveaway_keys SET redraws = redraws + 1 WHERE id = ?", keyId);
    const markDelivered = (keyId, via, confirmAt) => run(
        "UPDATE giveaway_keys SET status = 'delivered', delivered_at = COALESCE(delivered_at, ?), delivered_via = ?, confirm_at = COALESCE(confirm_at, ?) WHERE id = ? AND status IN ('assigned','delivered','problem')",
        now(), via, confirmAt, keyId);
    /** Gives a winner a short window after confirming to add a screenshot. */
    const openProof = (keyId, until) => run("UPDATE giveaway_keys SET proof_until = ? WHERE id = ?", until, keyId);
    const keyAwaitingProof = (userId, t) => clean(get("SELECT * FROM giveaway_keys WHERE winner_id = ? AND status = 'confirmed' AND proof_msg IS NULL AND proof_until > ? ORDER BY proof_until DESC LIMIT 1", userId, t)) ?? null;
    // Lets a winner send a fresh screenshot for a prize they already confirmed (the old proof link is dropped).
    const reopenProof = (keyId, until) => run("UPDATE giveaway_keys SET proof_msg = NULL, proof_until = ? WHERE id = ? AND status = 'confirmed'", until, keyId).changes;
    const setProof = (keyId, link) => run("UPDATE giveaway_keys SET proof_msg = ?, proof_until = NULL WHERE id = ?", link, keyId).changes;
    /** A host's uploaded video. Kept apart from the giveaway row so the big file is only read when a post is made. */
    const saveVideo = (id, { buffer, type, name }) => run("INSERT OR REPLACE INTO giveaway_videos (giveaway_id, name, type, data) VALUES (?, ?, ?, ?)", id, name, type, buffer);
    const getVideo = id => { const r = get("SELECT name, type, data FROM giveaway_videos WHERE giveaway_id = ?", id); return r ? { name: r.name, type: r.type, buffer: Buffer.from(r.data) } : null; };
    const hasVideo = id => Boolean(get("SELECT 1 AS x FROM giveaway_videos WHERE giveaway_id = ?", id));
    const dropVideo = id => run("DELETE FROM giveaway_videos WHERE giveaway_id = ?", id);
    const markConfirmed = keyId => run("UPDATE giveaway_keys SET status = 'confirmed', confirmed_at = ?, key_enc = NULL, confirm_at = NULL WHERE id = ?", now(), keyId);
    const markProblem = keyId => run("UPDATE giveaway_keys SET status = 'problem', confirm_at = NULL WHERE id = ?", keyId);
    const replaceKeyEnc = (keyId, enc, deadline) => run(
        "UPDATE giveaway_keys SET key_enc = ?, status = 'assigned', deadline = ?, delivered_at = NULL, delivered_via = NULL, confirm_at = NULL, prompts = 0 WHERE id = ?", enc, deadline, keyId);
    const wipeKey = (keyId, status) => run("UPDATE giveaway_keys SET key_enc = NULL, status = ? WHERE id = ?", status, keyId);
    const setConfirmAt = (keyId, at, prompts) => run("UPDATE giveaway_keys SET confirm_at = ?, prompts = ? WHERE id = ?", at, prompts, keyId);
    const excludeFor = (keyId, userId) => run("INSERT OR IGNORE INTO giveaway_excluded (key_id, discord_id) VALUES (?,?)", keyId, userId);
    const excludedFor = keyId => all("SELECT discord_id FROM giveaway_excluded WHERE key_id = ?", keyId).map(r => r.discord_id);

    // work the scheduler picks up
    const expiredClaims = ms => all(`SELECT ${KEY_COLS} FROM giveaway_keys WHERE status = 'assigned' AND deadline IS NOT NULL AND deadline <= ?`, ms).map(r => ({ ...clean(r), has_key: Boolean(r.has_key) }));
    const duePrompts = ms => all(`SELECT ${KEY_COLS} FROM giveaway_keys WHERE status = 'delivered' AND confirm_at IS NOT NULL AND confirm_at <= ?`, ms).map(r => ({ ...clean(r), has_key: Boolean(r.has_key) }));
    /** Keys that are no longer needed: delivered but never confirmed after `deliveredMs`, or unclaimed on an ended giveaway after `leftoverMs`. */
    function purgeKeys(deliveredMs = 14 * 86400_000, leftoverMs = 7 * 86400_000) {
        const a = run("UPDATE giveaway_keys SET key_enc = NULL, status = 'expired' WHERE key_enc IS NOT NULL AND status = 'delivered' AND delivered_at < ?", now() - deliveredMs).changes;
        const b = run(
            `UPDATE giveaway_keys SET key_enc = NULL, status = 'expired'
              WHERE key_enc IS NOT NULL AND status IN ('available','assigned','problem')
                AND giveaway_id IN (SELECT id FROM giveaways WHERE status IN ('ended','cancelled') AND ended_at < ?)`, now() - leftoverMs).changes;
        return a + b;
    }
    /** Old giveaways (and their entries) are removed after 90 days. */
    const purgeGiveaways = (olderThanMs = 90 * 86400_000) =>
        run("DELETE FROM giveaways WHERE status IN ('ended','cancelled') AND ended_at < ?", now() - olderThanMs).changes;

    // server settings
    const getGiveawaySettings = guildId => clean(get("SELECT * FROM giveaway_settings WHERE guild_id = ?", guildId)) ?? { guild_id: guildId, vouch_channel_id: null, manager_role_id: null, giveaway_channel_id: null, win_cooldown_days: 0 };
    function setGiveawaySettings(guildId, patch) {
        const cur = getGiveawaySettings(guildId);
        const next = { vouch_channel_id: cur.vouch_channel_id, manager_role_id: cur.manager_role_id, giveaway_channel_id: cur.giveaway_channel_id ?? null, win_cooldown_days: cur.win_cooldown_days ?? 0, ...patch };
        run(`INSERT INTO giveaway_settings (guild_id, vouch_channel_id, manager_role_id, giveaway_channel_id, win_cooldown_days) VALUES (?,?,?,?,?)
             ON CONFLICT(guild_id) DO UPDATE SET vouch_channel_id = excluded.vouch_channel_id, manager_role_id = excluded.manager_role_id, giveaway_channel_id = excluded.giveaway_channel_id, win_cooldown_days = excluded.win_cooldown_days`,
            guildId, next.vouch_channel_id ?? null, next.manager_role_id ?? null, next.giveaway_channel_id ?? null, Math.max(0, Math.min(365, Math.trunc(Number(next.win_cooldown_days)) || 0)));
        return getGiveawaySettings(guildId);
    }

    /** Numbers for a server's host: how much has run, and how well prizes get claimed. */
    const giveawayStats = guildId => {
        const n = (sql, ...a) => get(sql, ...a)?.n ?? 0;
        const ended = n("SELECT COUNT(*) AS n FROM giveaways WHERE guild_id = ? AND status = 'ended'", guildId);
        const won = n("SELECT COUNT(*) AS n FROM giveaway_keys k JOIN giveaways g ON g.id = k.giveaway_id WHERE g.guild_id = ? AND k.winner_id IS NOT NULL", guildId);
        const confirmed = n("SELECT COUNT(*) AS n FROM giveaway_keys k JOIN giveaways g ON g.id = k.giveaway_id WHERE g.guild_id = ? AND k.status = 'confirmed'", guildId);
        const claimed = n("SELECT COUNT(*) AS n FROM giveaway_keys k JOIN giveaways g ON g.id = k.giveaway_id WHERE g.guild_id = ? AND k.status IN ('delivered','confirmed','problem')", guildId);
        const entries = n("SELECT COUNT(*) AS n FROM giveaway_entries e JOIN giveaways g ON g.id = e.giveaway_id WHERE g.guild_id = ?", guildId);
        const people = n("SELECT COUNT(DISTINCT e.discord_id) AS n FROM giveaway_entries e JOIN giveaways g ON g.id = e.giveaway_id WHERE g.guild_id = ?", guildId);
        return { giveaways: n("SELECT COUNT(*) AS n FROM giveaways WHERE guild_id = ?", guildId), ended, entries, people, won, claimed, confirmed,
            claimRate: won ? Math.round(claimed / won * 100) : null };
    };

    /** When someone last won a prize in this server (a prize they let expire doesn't count). */
    const lastWinAt = (guildId, userId) => get(`SELECT MAX(k.assigned_at) AS t FROM giveaway_keys k JOIN giveaways g ON g.id = k.giveaway_id
        WHERE g.guild_id = ? AND k.winner_id = ? AND k.status IN ('assigned','delivered','confirmed','problem')`, guildId, userId)?.t ?? null;

    /** People a server has barred from its giveaways. */
    const BLOCK_MAX = 200;
    const blockUser = (guildId, userId, by, at = Date.now()) => {
        if (get("SELECT 1 AS x FROM giveaway_blocked WHERE guild_id = ? AND discord_id = ?", guildId, userId)) return "already";
        if (get("SELECT COUNT(*) AS n FROM giveaway_blocked WHERE guild_id = ?", guildId).n >= BLOCK_MAX) return "full";
        run("INSERT INTO giveaway_blocked (guild_id, discord_id, by_id, at) VALUES (?,?,?,?)", guildId, userId, by ?? null, at);
        return "added";
    };
    const unblockUser = (guildId, userId) => run("DELETE FROM giveaway_blocked WHERE guild_id = ? AND discord_id = ?", guildId, userId).changes > 0;
    const isBlocked = (guildId, userId) => Boolean(get("SELECT 1 AS x FROM giveaway_blocked WHERE guild_id = ? AND discord_id = ?", guildId, userId));
    const listBlocked = guildId => all("SELECT discord_id, by_id, at FROM giveaway_blocked WHERE guild_id = ? ORDER BY at DESC", guildId);

    /** A member's own giveaway data: used by /me mydata delete. Wipes what they entered and anything waiting for them. */
    function forgetGiveawayUser(userId) {
        run("DELETE FROM giveaway_entries WHERE discord_id = ?", userId);
        run("DELETE FROM giveaway_excluded WHERE discord_id = ?", userId);
        run("DELETE FROM giveaway_blocked WHERE discord_id = ?", userId);
        // A prize that was waiting for them goes back to the host; a delivered key is wiped.
        run("UPDATE giveaway_keys SET status = 'available', winner_id = NULL, deadline = NULL WHERE winner_id = ? AND status = 'assigned'", userId);
        run("UPDATE giveaway_keys SET key_enc = NULL, status = 'expired', winner_id = NULL WHERE winner_id = ? AND status IN ('delivered','problem')", userId);
        run("UPDATE giveaway_keys SET winner_id = NULL WHERE winner_id = ?", userId);
        // Giveaways they hosted: stop active ones and wipe their keys.
        run("UPDATE giveaway_keys SET key_enc = NULL, status = 'expired' WHERE giveaway_id IN (SELECT id FROM giveaways WHERE host_id = ?)", userId);
        run("UPDATE giveaways SET status = 'cancelled', ended_at = COALESCE(ended_at, ?), host_id = 'deleted' WHERE host_id = ?", now(), userId);
    }
    /** Bot-wide counts for the About page. Nothing personal. */
    const giveawayTotals = () => {
        const hide = [...hiddenGuilds()], ph = hide.map(() => "?").join(",");
        return {
            giveaways: get(`SELECT COUNT(*) AS n FROM giveaways WHERE guild_id NOT IN (${ph})`, ...hide).n,
            redeemed: get(`SELECT COUNT(*) AS n FROM giveaway_keys WHERE status = 'confirmed' AND giveaway_id NOT IN (SELECT id FROM giveaways WHERE guild_id IN (${ph}))`, ...hide).n
        };
    };
    const hasGiveawayData = userId => Boolean(get("SELECT 1 AS x FROM giveaway_entries WHERE discord_id = ? UNION SELECT 1 FROM giveaway_keys WHERE winner_id = ? UNION SELECT 1 FROM giveaways WHERE host_id = ?", userId, userId, userId));

    // Saved form settings for a server (never prize keys).
    const listTemplates = guildId => all("SELECT id, name, data FROM giveaway_templates WHERE guild_id = ? ORDER BY name COLLATE NOCASE", guildId).map(r => ({ id: r.id, name: r.name, data: JSON.parse(r.data) }));
    const saveTemplate = (guildId, name, data) => run("INSERT INTO giveaway_templates (guild_id, name, data) VALUES (?,?,?) ON CONFLICT(guild_id, name) DO UPDATE SET data = excluded.data", guildId, name, JSON.stringify(data));
    const removeTemplate = (guildId, id) => run("DELETE FROM giveaway_templates WHERE guild_id = ? AND id = ?", guildId, id).changes > 0;
    /** Prizes winners confirmed lately, for the public "recently redeemed" strip. No winners, no keys. */
    const recentRedeemed = (since, limit = 60) => all(`SELECT k.label, k.kind, k.confirmed_at, (k.proof_msg IS NOT NULL) AS proof, g.guild_id, g.is_global, g.host_name, g.title
        FROM giveaway_keys k JOIN giveaways g ON g.id = k.giveaway_id WHERE k.status = 'confirmed' AND k.confirmed_at > ? ORDER BY k.confirmed_at DESC LIMIT ?`, since, limit).map(clean);
    const redeemedCount = () => get("SELECT COUNT(*) AS n FROM giveaway_keys WHERE status = 'confirmed'")?.n ?? 0;
    /** Prizes a person won, for their claim center. Never includes the key. */
    const prizesFor = userId => all(`SELECT k.id, k.label, k.kind, k.status, k.deadline, k.delivered_at, k.confirmed_at, k.proof_msg, g.id AS giveaway_id, g.title, g.guild_id, g.channel_id, g.message_id
        FROM giveaway_keys k JOIN giveaways g ON g.id = k.giveaway_id WHERE k.winner_id = ? ORDER BY k.assigned_at DESC LIMIT 50`, userId).map(clean);

    /** Games staff flagged as "up for giveaway soon", so members know to watch for them. */
    const SOON_MAX = 50;
    const markSoon = (guildId, g, by, at = Date.now()) => {
        if (isHidden(guildId)) return false;
        if (!get("SELECT 1 AS x FROM giveaway_soon WHERE guild_id = ? AND itad_id = ?", guildId, g.itad_id)
            && get("SELECT COUNT(*) AS n FROM giveaway_soon WHERE guild_id = ?", guildId).n >= SOON_MAX) return "full";
        run("INSERT INTO giveaway_soon (guild_id, itad_id, title, art, marked_by, at) VALUES (?,?,?,?,?,?) ON CONFLICT(guild_id, itad_id) DO UPDATE SET title = excluded.title, art = excluded.art",
            guildId, g.itad_id, String(g.title).slice(0, 120), g.art ?? null, by, at);
        return true;
    };
    const unmarkSoon = (guildId, itadId) => run("DELETE FROM giveaway_soon WHERE guild_id = ? AND itad_id = ?", guildId, itadId).changes > 0;
    const soonIds = guildId => new Set(all("SELECT itad_id FROM giveaway_soon WHERE guild_id = ?", guildId).map(r => r.itad_id));
    const listSoon = guildIds => {
        const ids = guildIds.filter(id => !isHidden(id));
        if (!ids.length) return [];
        return all(`SELECT guild_id, itad_id, title, art, at FROM giveaway_soon WHERE guild_id IN (${ids.map(() => "?").join(",")}) ORDER BY at DESC`, ...ids).map(clean);
    };

    return {
        markSoon, unmarkSoon, soonIds, listSoon,
        listTemplates, saveTemplate, removeTemplate, prizesFor, recentRedeemed, redeemedCount, giveawayStats, lastWinAt, blockUser, unblockUser, isBlocked, listBlocked,
        setGiveawayRules, getGiveaway, listGiveaways, listPublicGiveaways, markGlobal, addMirror, listMirrors, listAllGiveaways, listGiveawayEntries, giveawayRecord, listGlobalGiveaways, giveawayDestinations, countActiveGiveaways, dueScheduled, startGiveaway, dueGiveaways, giveawayByMessage, createGiveaway, setGiveawayMessage, setAnnounceMessage,
        setGiveawayStatus, markLeftoverNotified, deleteGiveaway, getEntry, addEntry, entryChannel, setNotifyState, removeEntry, listEntries, countEntries,
        saveVideo, getVideo, hasVideo, dropVideo, openProof, reopenProof, keyAwaitingProof, setProof, listKeys, getKey, getKeyEnc, setRemindStage, pendingClaims, keyForWinner, assignKey, releaseKey, bumpRedraw, markDelivered, markConfirmed, markProblem, replaceKeyEnc,
        wipeKey, setConfirmAt, excludeFor, excludedFor, expiredClaims, duePrompts, purgeKeys, purgeGiveaways,
        giveawayTotals, getGiveawaySettings, setGiveawaySettings, forgetGiveawayUser, hasGiveawayData
    };
}
