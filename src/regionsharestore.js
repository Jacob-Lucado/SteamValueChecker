// Region share links: someone checks a game's regions with FanaticalGrabber and makes a short-lived public page from it,
// usually to post with a giveaway ("can enter from" / "can't enter from"). Nothing about who made it is stored.
import { createHash, randomBytes } from "node:crypto";

export const REGION_SHARE_TTL_MS = 72 * 3600_000;

export const regionShareSchema = `
CREATE TABLE IF NOT EXISTS region_shares (
    id       TEXT PRIMARY KEY,
    digest   TEXT NOT NULL,
    title    TEXT NOT NULL,
    store    TEXT NOT NULL,
    url      TEXT NOT NULL,
    image    TEXT,
    works    TEXT NOT NULL,
    blocked  TEXT NOT NULL,
    created  INTEGER NOT NULL,
    expires  INTEGER NOT NULL,
    views    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS region_shares_digest ON region_shares (digest);
CREATE INDEX IF NOT EXISTS region_shares_expires ON region_shares (expires);
`;

export function regionShareStore({ run, get, now }) {
    const parse = row => row && { ...row, works: JSON.parse(row.works), blocked: JSON.parse(row.blocked) };
    return {
        /** Saves a list, or hands back the same link if this exact list was shared and hasn't expired. */
        createRegionShare({ title, store, url, image, works, blocked }) {
            const t = now();
            const digest = createHash("sha256").update(JSON.stringify([store, url, title, works, blocked])).digest("hex");
            const same = get("SELECT * FROM region_shares WHERE digest = ? AND expires > ? ORDER BY created DESC LIMIT 1", digest, t);
            if (same) return parse(same);
            let id;
            do id = randomBytes(6).toString("base64url"); while (get("SELECT 1 FROM region_shares WHERE id = ?", id));
            run("INSERT INTO region_shares (id, digest, title, store, url, image, works, blocked, created, expires) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                id, digest, title, store, url, image ?? null, JSON.stringify(works), JSON.stringify(blocked), t, t + REGION_SHARE_TTL_MS);
            return parse(get("SELECT * FROM region_shares WHERE id = ?", id));
        },
        /** A live share by its id, or null once it's gone or expired. */
        regionShare(id) {
            if (!/^[A-Za-z0-9_-]{6,16}$/.test(String(id ?? ""))) return null;
            return parse(get("SELECT * FROM region_shares WHERE id = ? AND expires > ?", String(id), now()));
        },
        /** Keeps a share up at least until `until` (a giveaway that links to it runs longer than 72 hours), up to 60 days out. */
        extendRegionShare(id, until) { run("UPDATE region_shares SET expires = MAX(expires, ?) WHERE id = ?", Math.min(Number(until) || 0, now() + 60 * 86400_000), String(id)); },
        countRegionShareView(id) { run("UPDATE region_shares SET views = views + 1 WHERE id = ?", String(id)); },
        pruneRegionShares() { return Number(run("DELETE FROM region_shares WHERE expires <= ?", now()).changes); }
    };
}
