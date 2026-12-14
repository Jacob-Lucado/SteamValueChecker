// Steam inventories and Community Market prices: one shared price list (every member's items are priced from it),
// a queue of items still waiting for a price, and each member's last look at each of their inventories.

export const marketSchema = `
CREATE TABLE IF NOT EXISTS market_prices (
    app_id  INTEGER NOT NULL,
    name    TEXT NOT NULL,
    cents   INTEGER NOT NULL,
    volume  INTEGER NOT NULL DEFAULT 0,
    at      INTEGER NOT NULL,
    PRIMARY KEY (app_id, name)
);
CREATE TABLE IF NOT EXISTS market_queue (
    app_id  INTEGER NOT NULL,
    name    TEXT NOT NULL,
    prio    INTEGER NOT NULL DEFAULT 0,
    at      INTEGER NOT NULL,
    PRIMARY KEY (app_id, name)
);
CREATE INDEX IF NOT EXISTS market_queue_next ON market_queue(prio DESC, at);
CREATE TABLE IF NOT EXISTS inventory_snaps (
    discord_id TEXT NOT NULL,
    app_id     INTEGER NOT NULL,
    steamid    TEXT NOT NULL,
    items      TEXT NOT NULL,
    total      INTEGER NOT NULL DEFAULT 0,
    at         INTEGER NOT NULL,
    PRIMARY KEY (discord_id, app_id)
);
CREATE TABLE IF NOT EXISTS market_watches (
    discord_id TEXT NOT NULL,
    app_id     INTEGER NOT NULL,
    name       TEXT NOT NULL,
    label      TEXT,
    below      INTEGER,
    above      INTEGER,
    last_cents INTEGER,
    fired_at   INTEGER,
    created    INTEGER NOT NULL,
    PRIMARY KEY (discord_id, app_id, name)
);
CREATE INDEX IF NOT EXISTS market_watches_item ON market_watches(app_id, name);
CREATE TABLE IF NOT EXISTS inventory_history (
    discord_id TEXT NOT NULL,
    app_id     INTEGER NOT NULL,
    day        TEXT NOT NULL,
    cents      INTEGER NOT NULL,
    PRIMARY KEY (discord_id, app_id, day)
);
`;
export const MAX_MARKET_WATCHES = 25;

export function marketStore({ run, get, all, clean, now }) {
    /** Prices for these names, as a Map name -> { cents, volume, at }. */
    function pricesFor(appId, names) {
        const out = new Map();
        const list = [...new Set(names)];
        for (let i = 0; i < list.length; i += 400) {
            const part = list.slice(i, i + 400);
            const rows = all(`SELECT name, cents, volume, at FROM market_prices WHERE app_id = ? AND name IN (${part.map(() => "?").join(",")})`, appId, ...part);
            for (const r of rows) out.set(r.name, { cents: r.cents, volume: r.volume, at: r.at });
        }
        return out;
    }
    return {
        marketPricesFor: pricesFor,
        setMarketPrice(appId, name, cents, volume = 0) {
            run(`INSERT INTO market_prices (app_id, name, cents, volume, at) VALUES (?, ?, ?, ?, ?)
                 ON CONFLICT(app_id, name) DO UPDATE SET cents = excluded.cents, volume = excluded.volume, at = excluded.at`, appId, name, Math.max(0, Math.round(cents)), Math.max(0, Math.round(volume)), now());
            run("DELETE FROM market_queue WHERE app_id = ? AND name = ?", appId, name);
        },
        /** Ask for a price; a higher priority (a rarer item) is priced sooner. Never lowers a priority already queued. */
        queueMarketPrice(appId, name, prio = 0) {
            run(`INSERT INTO market_queue (app_id, name, prio, at) VALUES (?, ?, ?, ?)
                 ON CONFLICT(app_id, name) DO UPDATE SET prio = MAX(prio, excluded.prio)`, appId, name, Math.round(prio), now());
        },
        nextMarketPrices(n = 15) { return all("SELECT app_id, name, prio FROM market_queue ORDER BY prio DESC, at LIMIT ?", n).map(clean); },
        marketQueueSize() { return Number(get("SELECT COUNT(*) AS n FROM market_queue")?.n ?? 0); },
        dropMarketQueued(appId, name) { run("DELETE FROM market_queue WHERE app_id = ? AND name = ?", appId, name); },
        saveInventory(discordId, appId, steamid, items, total) {
            run(`INSERT INTO inventory_snaps (discord_id, app_id, steamid, items, total, at) VALUES (?, ?, ?, ?, ?, ?)
                 ON CONFLICT(discord_id, app_id) DO UPDATE SET steamid = excluded.steamid, items = excluded.items, total = excluded.total, at = excluded.at`,
            String(discordId), appId, String(steamid), JSON.stringify(items), total, now());
        },
        getInventory(discordId, appId) {
            const r = get("SELECT * FROM inventory_snaps WHERE discord_id = ? AND app_id = ?", String(discordId), appId);
            if (!r) return null;
            let items = []; try { items = JSON.parse(r.items); } catch { /* an old or damaged row reads as empty */ }
            return { ...clean(r), items };
        },
        /** Everyone's saved inventories for one game (for a server's leaderboard). */
        inventoriesFor(appId, discordIds) {
            const ids = [...new Set(discordIds.map(String))].slice(0, 2000);
            if (!ids.length) return [];
            const out = [];
            for (let i = 0; i < ids.length; i += 400) {
                const part = ids.slice(i, i + 400);
                for (const r of all(`SELECT * FROM inventory_snaps WHERE app_id = ? AND discord_id IN (${part.map(() => "?").join(",")})`, appId, ...part)) {
                    let items = []; try { items = JSON.parse(r.items); } catch { /* skip */ }
                    out.push({ ...clean(r), items });
                }
            }
            return out;
        },
        // ----- price alerts on Market items -----
        setMarketWatch({ discordId, appId, name, label = null, below = null, above = null }) {
            run(`INSERT INTO market_watches (discord_id, app_id, name, label, below, above, created) VALUES (?, ?, ?, ?, ?, ?, ?)
                 ON CONFLICT(discord_id, app_id, name) DO UPDATE SET label = excluded.label, below = excluded.below, above = excluded.above, fired_at = NULL`,
            String(discordId), appId, String(name), label, below, above, now());
        },
        removeMarketWatch(discordId, appId, name) { return Number(run("DELETE FROM market_watches WHERE discord_id = ? AND app_id = ? AND name = ?", String(discordId), appId, String(name)).changes) > 0; },
        userMarketWatches(discordId) {
            return all(`SELECT w.*, p.cents AS cents, p.at AS priced_at FROM market_watches w LEFT JOIN market_prices p ON p.app_id = w.app_id AND p.name = w.name
                        WHERE w.discord_id = ? ORDER BY w.created DESC`, String(discordId)).map(clean);
        },
        countMarketWatches(discordId) { return Number(get("SELECT COUNT(*) AS n FROM market_watches WHERE discord_id = ?", String(discordId))?.n ?? 0); },
        watchesForItem(appId, name) { return all("SELECT * FROM market_watches WHERE app_id = ? AND name = ?", appId, String(name)).map(clean); },
        /** Watched items whose price is missing or older than maxAgeMs: the pricer checks these first. */
        staleWatchedItems(maxAgeMs) {
            return all(`SELECT DISTINCT w.app_id, w.name FROM market_watches w LEFT JOIN market_prices p ON p.app_id = w.app_id AND p.name = w.name
                        WHERE p.at IS NULL OR p.at < ?`, now() - maxAgeMs).map(clean);
        },
        /** firedAt: a time when an alert just went out, null once the price is back outside the line, undefined to leave it. */
        noteWatchPrice(discordId, appId, name, cents, firedAt) {
            if (firedAt === undefined) run("UPDATE market_watches SET last_cents = ? WHERE discord_id = ? AND app_id = ? AND name = ?", cents, String(discordId), appId, String(name));
            else run("UPDATE market_watches SET last_cents = ?, fired_at = ? WHERE discord_id = ? AND app_id = ? AND name = ?", cents, firedAt, String(discordId), appId, String(name));
        },
        // ----- one value per inventory per day, for the chart and "up $4 this week" -----
        recordInventoryValue(discordId, appId, day, cents) {
            run("INSERT INTO inventory_history (discord_id, app_id, day, cents) VALUES (?, ?, ?, ?) ON CONFLICT(discord_id, app_id, day) DO UPDATE SET cents = excluded.cents", String(discordId), appId, day, cents);
        },
        inventoryHistory(discordId, appId, days = 180) {
            return all("SELECT day, cents FROM inventory_history WHERE discord_id = ? AND app_id = ? ORDER BY day DESC LIMIT ?", String(discordId), appId, days).map(clean).reverse();
        },
        inventoryKeys() { return all("SELECT discord_id, app_id FROM inventory_snaps").map(clean); },
        pruneInventoryHistory(beforeDay) { return run("DELETE FROM inventory_history WHERE day < ?", beforeDay).changes; },
        forgetInventoryUser(discordId) { run("DELETE FROM inventory_history WHERE discord_id = ?", String(discordId)); run("DELETE FROM inventory_snaps WHERE discord_id = ?", String(discordId)); run("DELETE FROM market_watches WHERE discord_id = ?", String(discordId)); }
    };
}
