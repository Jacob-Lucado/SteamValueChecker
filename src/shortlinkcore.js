// The rules short links share between the website and the bot: what can be shortened, and the daily limit.
// Signed-in website use and the bot count against the same limit (both are "u:<discord id>").
import { isSupporter } from "./supporters.js";

export const DAY_MS = 86400_000, FREE_PER_DAY = 2, SUPPORTER_PER_DAY = 200;

/** Cleans up an address before it's shortened. Returns the full address, or throws an Error whose message can be shown as is. */
export function cleanShortTarget(raw, { origin, shortHost = null }) {
    const text = String(raw ?? "").trim();
    if (!text) throw new Error("Paste the link you want to shorten.");
    let u;
    try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`); } catch { throw new Error("That doesn't look like a web address."); }
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("Only web links (http or https) can be shortened.");
    if (u.username || u.password) throw new Error("Links with a username or password in them can't be shortened.");
    if (!u.hostname.includes(".")) throw new Error("That doesn't look like a web address.");
    if (u.href.length > 2000) throw new Error("That link is too long (2,000 characters at most).");
    const host = u.host.toLowerCase();
    if ((shortHost && host === shortHost) || (origin && host === new URL(origin).host.toLowerCase() && /^\/s\//.test(u.pathname))) throw new Error("That's already a short link.");
    return u.href;
}

/** Owner and supporters have no daily limit (just a high cap so nobody floods it). */
export const shortUnlimited = (db, userId, ownerId, now = Date.now()) => Boolean(userId) && (String(userId) === String(ownerId) || isSupporter(db, userId, now));

/** Where someone stands today: how many they made in the last 24 hours, how many are left, and when the next one opens up. */
export function shortQuota(db, maker, premium, now = Date.now()) {
    const since = now - DAY_MS, used = db.shortLinksMadeSince(maker, since), limit = premium ? SUPPORTER_PER_DAY : FREE_PER_DAY;
    const oldest = used >= limit ? db.oldestShortLinkSince(maker, since) : null;
    return { maker, premium, used, limit, left: Math.max(0, limit - used), nextAt: oldest ? oldest + DAY_MS : null, free: FREE_PER_DAY };
}

/** The first web link in a bit of text (a chat message), or null. */
export function firstUrl(text) {
    const m = String(text ?? "").match(/https?:\/\/[^\s<>()"']+[^\s<>()"'.,;:!?]/i);
    return m ? m[0] : null;
}
