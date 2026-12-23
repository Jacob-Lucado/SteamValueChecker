// The Key shop's products and prices, in a file of their own. It's only a copy of the stores' feeds and can be fetched again at any time,
// so it stays out of the main database and its backups. Each product is kept once; every region's feed only adds its own prices.
import { DatabaseSync } from "node:sqlite";

export function openKeyshopFile(path) {
    const db = new DatabaseSync(path);
    db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA auto_vacuum = INCREMENTAL;
CREATE TABLE IF NOT EXISTS keys (id TEXT PRIMARY KEY, store TEXT NOT NULL, name_key TEXT NOT NULL, title TEXT NOT NULL, words TEXT NOT NULL, platform TEXT NOT NULL, region TEXT NOT NULL, image TEXT, url TEXT NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS keys_name ON keys(name_key);
CREATE TABLE IF NOT EXISTS prices (gen INTEGER NOT NULL, id TEXT NOT NULL, price REAL NOT NULL, link TEXT, PRIMARY KEY (gen, id)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS prices_id ON prices(id);`);
    const cache = new Map(), q = sql => { let s = cache.get(sql); if (!s) cache.set(sql, s = db.prepare(sql)); return s; };
    const marks = l => l.map(() => "?").join(","), COLS = "k.id, k.store, k.name_key, k.title, k.platform, k.region, k.image, k.url, p.gen, p.price, p.link";
    return {
        /** `main` is the feed that names the products; the others only add ones it doesn't have. */
        add(gen, rows, main) {
            const key = q(`INSERT INTO keys (id, store, name_key, title, words, platform, region, image, url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO ${main ? "UPDATE SET name_key = excluded.name_key, title = excluded.title, words = excluded.words, platform = excluded.platform, region = excluded.region, image = excluded.image, url = excluded.url" : "NOTHING"}`), price = q("INSERT OR REPLACE INTO prices (gen, id, price, link) VALUES (?, ?, ?, ?)");
            db.exec("BEGIN");
            try { for (const r of rows) { key.run(r.id, r.store, r.key, r.title, r.words, r.platform, r.region, r.image, r.url); price.run(gen, r.id, r.price, r.link ?? null); } db.exec("COMMIT"); } catch (err) { db.exec("ROLLBACK"); throw err; }
        },
        /** Clears out every price list but these, a little at a time so nothing else has to wait. */
        async keep(gens) {
            const old = q("SELECT DISTINCT gen FROM prices").all().map(r => r.gen).filter(g => !gens.includes(g));
            for (const g of old) while (q("DELETE FROM prices WHERE gen = ? AND id IN (SELECT id FROM prices WHERE gen = ? LIMIT 4000)").run(g, g).changes) await new Promise(r => setImmediate(r));
            while (q("DELETE FROM keys WHERE id IN (SELECT id FROM keys WHERE NOT EXISTS (SELECT 1 FROM prices WHERE prices.id = keys.id) LIMIT 4000)").run().changes) await new Promise(r => setImmediate(r));
            db.exec("PRAGMA incremental_vacuum(4000)");
        },
        /** The cheapest keys for exactly this game, for one platform (or any) and the regions given. */
        find(gens, key, { platform = "steam", regions = ["global"] } = {}) { return gens.length ? q(`SELECT ${COLS} FROM keys k CROSS JOIN prices p ON p.id = k.id WHERE k.name_key = ?${platform ? " AND k.platform = ?" : ""} AND k.region IN (${marks(regions)}) AND p.gen IN (${marks(gens)}) ORDER BY p.price LIMIT 12`).all(key, ...(platform ? [platform] : []), ...regions, ...gens).map(r => ({ ...r })) : []; },
        byId(gens, id) { const r = gens.length ? q(`SELECT ${COLS} FROM keys k JOIN prices p ON p.id = k.id WHERE k.id = ? AND p.gen IN (${marks(gens)}) LIMIT 1`).get(String(id), ...gens) : null; return r ? { ...r } : null; },
        /** Every word has to be in the name. The game itself comes first, then names that start with it, then the rest. */
        search(gens, words, key, { platform = "", regions = null, limit = 24, offset = 0 } = {}) {
            if (!words.length || !key || !gens.length) return []; const where = words.map(() => "k.words LIKE ?"), args = words.map(x => `%${x}%`);
            if (platform) { where.push("k.platform = ?"); args.push(platform); } if (regions) { where.push(`k.region IN (${marks(regions)})`); args.push(...regions); }
            return q(`SELECT ${COLS} FROM keys k CROSS JOIN prices p ON p.id = k.id WHERE ${where.join(" AND ")} AND p.gen IN (${marks(gens)}) ORDER BY CASE WHEN k.name_key = ? THEN 0 WHEN k.name_key LIKE ? THEN 1 ELSE 2 END, LENGTH(k.name_key), p.price LIMIT ? OFFSET ?`).all(...args, ...gens, key, key + "%", limit, offset).map(r => ({ ...r }));
        },
        close: () => db.close()
    };
}
