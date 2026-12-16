// Messages with several cards (free games, price alerts, bundles) show one card at a time with page buttons.
// The cards are kept here so the buttons keep working after a restart.
// They're stored compressed: card JSON repeats itself a lot, and this table used to be most of the database.
import { deflateRawSync, inflateRawSync } from "node:zlib";

export const pagerSchema = `
CREATE TABLE IF NOT EXISTS pager (
    token    TEXT PRIMARY KEY,
    data     TEXT NOT NULL,
    created  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS pager_created ON pager(created);
`;

const KEEP_MS = 30 * 24 * 3600_000;

export function pagerStore({ run, get, now }) {
    function savePager(token, data) {
        const packed = "z:" + deflateRawSync(Buffer.from(JSON.stringify(data))).toString("base64");
        run("INSERT OR REPLACE INTO pager (token, data, created) VALUES (?,?,?)", token, packed, now());
        if (Math.random() < 0.05) run("DELETE FROM pager WHERE created < ?", now() - KEEP_MS); // tidy up now and then
    }
    function getPager(token) {
        const r = get("SELECT data FROM pager WHERE token = ?", String(token));
        if (!r) return null;
        try { return JSON.parse(r.data.startsWith("z:") ? inflateRawSync(Buffer.from(r.data.slice(2), "base64")).toString() : r.data); } catch { return null; }
    }
    // Squeeze the cards saved before compression, a few hundred at a time in the background, so the space gets reused.
    let lastRow = 0;
    let squeezer = setInterval(() => {
        try {
            for (let n = 0; n < 200; n++) {
                const r = get("SELECT rowid AS id, token, data FROM pager WHERE rowid > ? ORDER BY rowid LIMIT 1", lastRow);
                if (!r) { clearInterval(squeezer); squeezer = null; break; }
                lastRow = r.id;
                if (!String(r.data).startsWith("z:")) run("UPDATE pager SET data = ? WHERE token = ?", "z:" + deflateRawSync(Buffer.from(r.data)).toString("base64"), r.token);
            }
        } catch { clearInterval(squeezer); squeezer = null; }
    }, 3000);
    squeezer.unref?.();
    return { savePager, getPager };
}
