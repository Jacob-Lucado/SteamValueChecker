// The last prices of every game anyone looked at, in a file of their own. Prices used to live only in memory, so after every restart
// a big library had to ask for all of them again before its page showed a thing. It's a copy that can be fetched again: no backup needed.
import { DatabaseSync } from "node:sqlite";
import { deflateRawSync, inflateRawSync } from "node:zlib";

const KEEP_MS = 3 * 86400_000;

export function openPriceFile(path, { now = Date.now } = {}) {
    const db = new DatabaseSync(path);
    db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = OFF; PRAGMA auto_vacuum = INCREMENTAL; CREATE TABLE IF NOT EXISTS prices (k TEXT PRIMARY KEY, t INTEGER NOT NULL, v BLOB NOT NULL) WITHOUT ROWID; CREATE INDEX IF NOT EXISTS prices_t ON prices(t);");
    const get = db.prepare("SELECT t, v FROM prices WHERE k = ?"), put = db.prepare("INSERT INTO prices (k, t, v) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET t = excluded.t, v = excluded.v"), old = db.prepare("DELETE FROM prices WHERE k IN (SELECT k FROM prices WHERE t < ? LIMIT 2000)");
    const tidy = async () => { try { while (old.run(now() - KEEP_MS).changes) await new Promise(r => setImmediate(r)); db.exec("PRAGMA incremental_vacuum(2000)"); } catch { /* next time */ } };
    tidy(); const timer = setInterval(tidy, 6 * 3600_000); timer.unref?.();
    return {
        /** { t, v } or null. v is null for a game that has no prices. */
        get(k) { try { const r = get.get(k); return r && now() - r.t < KEEP_MS ? { t: r.t, v: JSON.parse(inflateRawSync(r.v).toString()) } : null; } catch { return null; } },
        put(list, t = now()) { try { db.exec("BEGIN"); for (const [k, v] of list) put.run(k, t, deflateRawSync(JSON.stringify(v ?? null), { level: 1 })); db.exec("COMMIT"); } catch { try { db.exec("ROLLBACK"); } catch { /* nothing to undo */ } } },
        close() { clearInterval(timer); db.close(); }
    };
}
