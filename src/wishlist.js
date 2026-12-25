// Wishlist logic that does not depend on Discord: finding games, building the overview rows.

import { summarize } from "./report.js";
import { current, describeTrigger, parseTrigger, dealVerdict, triggerGap } from "./alerts.js";
import { suggestTarget } from "./advice.js";
import { money } from "./render.js";
import { REGIONS } from "./constants.js";

/** Finds one of the user's games by title. Returns { item } | { ambiguous: [titles] } | { none: true }. */
export function findItem(items, query) {
    const q = String(query ?? "").trim().toLowerCase();
    if (!q) return { none: true };
    const exact = items.filter(i => i.title.toLowerCase() === q);
    if (exact.length === 1) return { item: exact[0] };
    const partial = items.filter(i => i.title.toLowerCase().includes(q));
    if (partial.length === 1) return { item: partial[0] };
    if (partial.length > 1) return { ambiguous: partial.slice(0, 5).map(i => i.title) };
    return { none: true };
}

/** Matching titles for slash-command autocomplete (Discord allows 25 choices of up to 100 characters). */
export function suggest(items, typed) {
    const q = String(typed ?? "").trim().toLowerCase();
    return items
        .filter(i => !q || i.title.toLowerCase().includes(q))
        .slice(0, 25)
        .map(i => ({ name: i.title.slice(0, 100), value: i.title.slice(0, 100) }));
}

/** Overview rows, games on sale first. */
export async function viewRows(db, itad, user, { quick = false } = {}) {
    const items = db.listItems(user.discord_id);
    if (!items.length) return { rows: [], currency: "USD" };
    const prices = await itad.getPrices(items.map(i => i.itad_id), user.region, { quick });
    const owned = new Set(db.listLibrary(user.discord_id).map(x => x.itad_id));
    // Steam's own genres and categories (shared, already stored for the wishlist) so the page can filter by co-op and genre.
    let tags = new Map();
    try { tags = db.getAppTags?.(items.map(i => i.appid).filter(Number.isInteger)) ?? new Map(); } catch { /* the filters just stay empty */ }
    const rows = items.map(it => {
        const s = summarize(prices.get(it.itad_id), { majorOnly: user.stores === "major" });
        const tg = it.appid ? tags.get(it.appid) : null, cats = (tg?.cats ?? []).map(c => c.toLowerCase());
        const now = current(s);
        return {
            owned: owned.has(it.itad_id), priority: Boolean(it.priority),
            coop: cats.some(c => /co-op/.test(c)), multi: cats.some(c => /multi-player|pvp|co-op|mmo/.test(c)), genres: (tg?.genres ?? []).filter(g => !/^early access$/i.test(g)).slice(0, 6),
            itad_id: it.itad_id, appid: it.appid ?? null, title: it.title, source: it.source,
            best: s.best, regular: now.regular, atl: now.atl, discount: now.discount, currency: s.currency,
            alert: describeTrigger(it), trigger_type: it.trigger_type, trigger_value: it.trigger_value, gap: triggerGap(it, now),
            low1y: now.low1y, low3m: now.low3m, verdict: dealVerdict(now),
            release_at: it.release_at && it.release_at > Date.now() ? it.release_at : null,
            snoozed_until: it.snooze_until && it.snooze_until > Date.now() ? it.snooze_until : null
        };
    });
    rows.sort((a, b) => Number(a.owned) - Number(b.owned) || Number(b.priority) - Number(a.priority) || b.discount - a.discount || a.title.localeCompare(b.title));
    return { rows, currency: rows.find(r => r.currency)?.currency ?? "USD" };
}

/** How near a game is to alerting, as a fraction of its price (smaller is nearer; met rules come first, games with nothing to measure last). */
export function gapRank(r) {
    const g = r.gap, p = r.best?.price;
    if (!g) return Infinity;
    if (g.met) return -1;
    if (g.percent !== undefined) return g.percent / 100;
    return p ? (g.price ?? g.atl ?? 0) / p : Infinity;
}

/** The same filters and sorts as the Wishlist page, for /me wishlist view. Rows keep the usual order (sales first) when no sort is picked. */
export function filterRows(rows, { show = null, sort = null, max = null } = {}) {
    const keep = { sale: r => r.discount > 0, coop: r => r.coop, multi: r => r.multi, priority: r => r.priority, unowned: r => !r.owned, soon: r => r.release_at }[show];
    let out = keep ? rows.filter(keep) : [...rows];
    if (Number(max) > 0) out = out.filter(r => r.best && r.best.price <= Number(max));
    const by = { cut: (a, b) => b.discount - a.discount, price: (a, b) => (a.best?.price ?? Infinity) - (b.best?.price ?? Infinity), close: (a, b) => gapRank(a) - gapRank(b), name: (a, b) => a.title.localeCompare(b.title) }[sort];
    if (by) out = out.sort(by);
    return out;
}

/** Plain-JSON copy of everything stored about a user, for /me mydata export. */
export function exportJson(db, userId) {
    const data = db.exportUser(userId);
    if (!data) return null;
    const { user, items, library, alerts } = data;
    return JSON.stringify({
        note: "Everything Steam Value Checker stores about you.",
        settings: {
            region: user.region, stores: user.stores, delivery: user.delivery, paused: Boolean(user.paused),
            steam_id: user.steam_id, server_id: user.guild_id,
            quiet_hours: user.quiet_start === null || user.quiet_start === undefined ? null : { start_minutes: user.quiet_start, end_minutes: user.quiet_end },
            time_zone: user.tz, weekly_digest: Boolean(user.digest), digest_day: user.digest_day,
            bundle_alerts: user.bundles !== 0, shared_with_server: Boolean(user.share)
        },
        library: (library ?? []).map(l => ({ title: l.title, itad_id: l.itad_id, paid: l.paid })),
        alert_history: (alerts ?? []).map(a => ({ at: new Date(a.at).toISOString(), kind: a.kind, title: a.title, price: a.price, shop: a.shop, via: a.via })),
        wishlist: items.map(i => ({
            title: i.title, itad_id: i.itad_id, source: i.source,
            alert: describeTrigger(i), last_alert_price: i.last_alert_price
        }))
    }, null, 2);
}

export class WishlistError extends Error {}

/** Looks a title up and adds it with an alert rule. Shared by the Discord command and the dashboard. */
export async function addGameByTitle(db, itad, userId, rawTitle, type, value, { source = "manual" } = {}) {
    let trig;
    try { trig = parseTrigger(type, value); } catch (e) { throw new WishlistError(e.message); }
    const title = String(rawTitle ?? "").trim().slice(0, 100);
    if (!title) throw new WishlistError("Type a game title.");

    const [hit] = await itad.lookupTitles([title]);
    if (!hit?.id) throw new WishlistError(`I could not find a game called ${title}. Check the spelling or try the full title.`);

    const name = hit.approx ? hit.matched : title;
    const res = db.addItems(userId, [{ itad_id: hit.id, title: name }], { trigger: trig.type, value: trig.value, source });
    if (res.skippedForLimit) throw new WishlistError("Your list is full (500 games). Remove one first.");
    if (res.existing) throw new WishlistError(`${name} is already on your list.`);
    return { name, approx: Boolean(hit.approx) && !hit.exact, trigger: describeTrigger({ trigger_type: trig.type, trigger_value: trig.value }) };
}

/** Stores the result of steam.importWishlist(). Shared by the Discord command and the dashboard. */
export function applySteamImport(db, userId, r) {
    if (!r.games.length) throw new WishlistError("I read the wishlist, but none of those games could be matched to price data.");
    const res = db.addItems(userId, r.games, { source: "steam" });
    for (const g of r.games) if (Number.isInteger(g.appid)) db.setAppId(userId, g.itad_id, g.appid);
    db.updateUser(userId, { steam_id: r.steamid });
    const pruned = r.complete ? db.removeSteamNotIn(userId, r.games.map(g => g.itad_id)) : 0;
    return { ...res, pruned, unmatched: r.unmatched, truncated: r.truncated, total: r.total, rateLimited: Boolean(r.rateLimited) };
}

/**
 * Keeps imported Steam wishlists current without anyone pressing a button: for people who imported before (and have not turned it off),
 * reads their public wishlist again, adds new games and drops ones they removed on Steam. A private or empty wishlist is simply skipped
 * until next time. `importWishlist` is passed in so this file stays free of the Steam client.
 */
export async function runWishlistAutoSync({ db, itad, importWishlist, now = Date.now(), minGapMs = 12 * 3600_000, maxUsers = 6, log = () => {} }) {
    const stats = { synced: 0, added: 0, removed: 0, skipped: 0 };
    for (const u of db.wishSyncDue(now - minGapMs, maxUsers)) {
        try {
            const r = await importWishlist(u.steam_id, itad);
            const res = applySteamImport(db, u.discord_id, r);
            stats.synced++; stats.added += res.added ?? 0; stats.removed += res.pruned ?? 0;
        } catch (err) {
            if (err?.code === "rate_limited") { log("wishlist auto-sync paused: rate limited"); break; }
            stats.skipped++; // private, empty or unmatched: try again later, never loudly
        }
        db.updateUser(u.discord_id, { wish_synced_at: now });
        await new Promise(r => setTimeout(r, 1500));
    }
    return stats;
}

export const SUGGEST_LIMIT = 15;

/**
 * Suggested alert prices for the games on a list that don't already alert at a price: starred games first, unowned only, at most
 * `limit` so the history lookups stay polite. Games with too little history are skipped.
 */
export async function suggestForList({ db, itad, user, limit = SUGGEST_LIMIT, now = Date.now() }) {
    // Price history comes in the member's region currency, so the target text is written in it too
    const cur = REGIONS.find(r => r.value === user.region)?.name.match(/\(([A-Z]{3})\)/)?.[1] ?? "USD";
    const owned = new Set(db.listLibrary(user.discord_id).map(x => x.itad_id));
    const pool = db.listItems(user.discord_id).filter(i => !owned.has(i.itad_id) && i.trigger_type !== "price")
        .sort((a, b) => Number(b.priority) - Number(a.priority)).slice(0, limit);
    const out = [];
    for (let at = 0; at < pool.length; at += 5) {
        const batch = await Promise.all(pool.slice(at, at + 5).map(async it => {
            try { return { it, target: suggestTarget(await itad.getHistory(it.itad_id, user.region), { now, money: n => money(n, cur) }) }; } catch { return { it, target: null }; }
        }));
        for (const { it, target } of batch) if (target) out.push({ itad_id: it.itad_id, title: it.title, price: target.price, text: target.text });
    }
    return { considered: pool.length, suggestions: out };
}
