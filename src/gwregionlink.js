// The region page FanaticalGrabber makes ("Make giveaway link") can ride along with a giveaway: the post gets a
// Check region button, and when the host left Regions allowed blank, the countries the key works in fill it in.
import { UserError } from "./errors.js";

const hostOf = u => { try { return new URL(u).host.toLowerCase(); } catch { return null; } };
const SITE_HOSTS = new Set(["steamvaluechecker.com", "www.steamvaluechecker.com", hostOf(process.env.DASHBOARD_URL ?? "")].filter(Boolean));
const SHORT_HOSTS = new Set(["svcl.ink", "www.svcl.ink", hostOf(process.env.SHORT_URL ?? "")].filter(Boolean));
const BAD = "That region link doesn't look right. Use the link FanaticalGrabber's \"Make giveaway link\" button gives you.";

/**
 * Checks a pasted region link and finds the region list behind it.
 * Returns null for a blank value, or { link, share } where link is the tidy https link and share the saved list.
 */
export function resolveRegionLink(db, raw) {
    const text = String(raw ?? "").trim();
    if (!text || /^(none|off|clear|remove)$/i.test(text)) return null;
    let u;
    try { u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { throw new UserError(BAD); }
    const link = `https://${u.host.toLowerCase()}${u.pathname.replace(/\/+$/, "")}`;
    for (let hop = 0; hop < 3; hop++) {
        const host = u.host.toLowerCase(), path = u.pathname.replace(/\/+$/, "");
        if (SITE_HOSTS.has(host) || SHORT_HOSTS.has(host)) {
            const region = /^\/regions\/([A-Za-z0-9_-]{6,16})$/.exec(path);
            if (region) {
                const share = db.regionShare?.(region[1]);
                if (!share) throw new UserError("That region link has expired or doesn't exist anymore. Make a fresh one with FanaticalGrabber.");
                return { link, share };
            }
            const short = /^(?:\/s)?\/([A-Za-z0-9][A-Za-z0-9_-]{2,31})$/.exec(path);
            if (short && (SHORT_HOSTS.has(host) || path.startsWith("/s/"))) {
                const target = db.shortLink?.(short[1])?.url;
                if (!target) throw new UserError("That short link doesn't exist anymore. Make a fresh region link with FanaticalGrabber.");
                try { u = new URL(target); } catch { throw new UserError(BAD); }
                continue;
            }
        }
        break;
    }
    throw new UserError(BAD);
}

/** The countries to allow when the host gave none: the key's works list, or null (anywhere) when nothing is blocked. */
export function regionsFromShare(share) {
    if (!share?.blocked?.length || !share?.works?.length) return null;
    return share.works.join(",");
}

/** "US, CA" / "https://svcl.ink/abc" / both in one box: pulls a link out of a regions value. */
export function splitRegionInput(text) {
    const s = String(text ?? "");
    const m = /(?:https?:\/\/)?(?:www\.)?(?:steamvaluechecker\.com\/regions\/[A-Za-z0-9_-]{6,16}|svcl\.ink\/[A-Za-z0-9_-]{3,32}|https?:\/\/\S+)/i.exec(s);
    if (!m) return { regions: s, link: null };
    return { regions: (s.slice(0, m.index) + " " + s.slice(m.index + m[0].length)).trim(), link: m[0] };
}
