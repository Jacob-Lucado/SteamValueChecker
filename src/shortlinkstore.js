// Short links: a short code that redirects to any web address. Members make their own on the dashboard,
// and the site makes them for things it shares (giveaway region pages).
import { randomBytes } from "node:crypto";

export const SHORT_MAX_PER_USER = 500;
/** Words that can't be custom codes, so a short link never looks like one of the site's own pages. */
const RESERVED = new Set(["api", "auth", "admin", "s", "r", "regions", "invite", "help", "login", "logout", "support", "about", "status", "streamify", "grabber", "go", "new", "edit", "www"]);

export const shortLinkSchema = `
CREATE TABLE IF NOT EXISTS short_links (
    code       TEXT PRIMARY KEY COLLATE NOCASE,
    url        TEXT NOT NULL,
    user_id    TEXT,
    maker      TEXT,
    anon       INTEGER NOT NULL DEFAULT 0,
    note       TEXT,
    created    INTEGER NOT NULL,
    expires    INTEGER,
    clicks     INTEGER NOT NULL DEFAULT 0,
    last_click INTEGER
);
CREATE INDEX IF NOT EXISTS short_links_user ON short_links (user_id, created);
CREATE INDEX IF NOT EXISTS short_links_expires ON short_links (expires);
CREATE INDEX IF NOT EXISTS short_links_maker ON short_links (maker, created);
CREATE INDEX IF NOT EXISTS short_links_url ON short_links (url);
`;

/** Is this a code someone may pick: 3 to 32 letters, numbers, dashes or underscores, and not a reserved word. */
export const validShortCode = code => /^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$/.test(String(code ?? "")) && !RESERVED.has(String(code).toLowerCase());

export function shortLinkStore({ run, get, all, now }) {
    const fresh = () => {
        let code;
        // 6 characters to start; the random space is big enough that a clash is rare, and a clash just tries again
        do code = randomBytes(5).toString("base64url").replace(/[-_]/g, "").slice(0, 6); while (code.length < 6 || RESERVED.has(code.toLowerCase()) || get("SELECT 1 FROM short_links WHERE code = ?", code));
        return code;
    };
    return {
        /** Makes a short link. `code` is optional (a custom one); `expires` is a time in ms or null for never. Returns the row, or throws "taken". */
        createShortLink({ url, userId = null, code = null, note = null, expires = null, maker = null, anon = false }) {
            if (code) {
                if (!validShortCode(code)) throw new Error("bad_code");
                if (get("SELECT 1 FROM short_links WHERE code = ?", code)) throw new Error("taken");
            }
            const c = code || fresh();
            run("INSERT INTO short_links (code, url, user_id, maker, anon, note, created, expires) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", c, url, userId == null ? null : String(userId), maker, anon ? 1 : 0, note, now(), expires);
            return get("SELECT * FROM short_links WHERE code = ?", c);
        },
        /** The live link for a code, or null when there's none or it has expired. */
        shortLink(code) {
            if (!/^[A-Za-z0-9_-]{1,32}$/.test(String(code ?? ""))) return null;
            return get("SELECT * FROM short_links WHERE code = ? AND (expires IS NULL OR expires > ?)", String(code), now()) ?? null;
        },
        /** The same address shortened before by the same maker (so the site doesn't make a new code every time). */
        existingShortLink(url, maker) {
            return get("SELECT * FROM short_links WHERE url = ? AND maker = ? AND (expires IS NULL OR expires > ?) ORDER BY created DESC LIMIT 1", url, String(maker), now()) ?? null;
        },
        /** How many links a maker made in the last day, for the daily limit. */
        shortLinksMadeSince(maker, since) { return Number(get("SELECT COUNT(*) AS n FROM short_links WHERE maker = ? AND created >= ?", String(maker), since)?.n ?? 0); },
        /** The oldest of a maker's links in the window, so the page can say when the next free one opens up. */
        oldestShortLinkSince(maker, since) { return get("SELECT MIN(created) AS t FROM short_links WHERE maker = ? AND created >= ?", String(maker), since)?.t ?? null; },
        countShortClick(code) { run("UPDATE short_links SET clicks = clicks + 1, last_click = ? WHERE code = ?", now(), String(code)); },
        userShortLinks(userId, limit = SHORT_MAX_PER_USER) { return all("SELECT * FROM short_links WHERE user_id = ? ORDER BY created DESC LIMIT ?", String(userId), limit); },
        userShortLinkCount(userId) { return Number(get("SELECT COUNT(*) AS n FROM short_links WHERE user_id = ?", String(userId))?.n ?? 0); },
        deleteShortLink(userId, code) { return Number(run("DELETE FROM short_links WHERE user_id = ? AND code = ?", String(userId), String(code)).changes) > 0; },
        pruneShortLinks() { return Number(run("DELETE FROM short_links WHERE expires IS NOT NULL AND expires <= ?", now()).changes); },
        forgetShortLinkUser(userId) { run("DELETE FROM short_links WHERE user_id = ?", String(userId)); }
    };
}
