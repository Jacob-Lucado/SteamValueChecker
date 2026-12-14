import { fx } from "./fx.js";
import { REGIONS } from "./constants.js";
// Steam inventory value: read a public inventory, then price every item from the Steam Community Market.
// The Market answers about twenty price questions a minute per address, so prices are shared by everyone, kept for a day,
// and fetched by a background job a few at a time, rarest items first. A look at an inventory shows what's priced so far.

export const INVENTORY_GAMES = [
    { key: "cs2", appId: 730, ctx: 2, name: "Counter-Strike 2", short: "CS2" },
    { key: "tf2", appId: 440, ctx: 2, name: "Team Fortress 2", short: "TF2" },
    { key: "dota2", appId: 570, ctx: 2, name: "Dota 2", short: "Dota 2" },
    { key: "rust", appId: 252490, ctx: 2, name: "Rust", short: "Rust" },
    { key: "steam", appId: 753, ctx: 6, name: "Steam trading cards, backgrounds and emoticons", short: "Steam cards" }
];
export const gameByKey = k => INVENTORY_GAMES.find(g => g.key === k) ?? INVENTORY_GAMES[0];
export const PRICE_TTL_MS = 24 * 3600_000;
export const INVENTORY_TTL_MS = 60 * 60_000;
export const REFRESH_GAP_MS = 10 * 60_000;
const ICON = "https://community.cloudflare.steamstatic.com/economy/image/";

export class InventoryError extends Error {}

// How likely an item is to be worth something, from what Steam calls it. Rarer goes to the front of the pricing queue.
const RARITY = { contraband: 9, covert: 8, extraordinary: 8, classified: 7, restricted: 6, "mil-spec grade": 5, "mil-spec": 5, "industrial grade": 3, "consumer grade": 2, "base grade": 1,
    arcana: 9, immortal: 8, legendary: 7, mythical: 6, rare: 5, uncommon: 3, common: 2, ancient: 7 };
export function priority(desc) {
    let p = 1;
    for (const t of desc.tags ?? []) {
        const n = String(t.localized_tag_name ?? t.name ?? "").toLowerCase();
        if (/rarity/i.test(t.category ?? "") && RARITY[n]) p = Math.max(p, RARITY[n]);
        if (/quality/i.test(t.category ?? "") && /unusual/.test(n)) p = Math.max(p, 9);
        if (/quality/i.test(t.category ?? "") && /strange|stattrak|genuine/.test(n)) p = Math.max(p, p + 1);
    }
    const name = String(desc.market_hash_name ?? "");
    if (name.startsWith("★")) p = 10;
    if (/\bcase\b|sticker capsule|graffiti/i.test(name)) p = Math.max(p, 3);
    return p;
}

/** One public inventory, grouped: [{ name, label, count, icon, color, type, prio, tradable }]. */
export function parseInventory(data) {
    if (!data || data.success === false || data.success === 0) throw new InventoryError("Steam didn't send that inventory back.");
    const descs = new Map();
    for (const d of data.descriptions ?? []) descs.set(`${d.classid}_${d.instanceid ?? "0"}`, d);
    const groups = new Map();
    for (const a of data.assets ?? []) {
        const d = descs.get(`${a.classid}_${a.instanceid ?? "0"}`);
        if (!d || !d.marketable || !d.market_hash_name) continue;
        const g = groups.get(d.market_hash_name) ?? { name: d.market_hash_name, label: String(d.name || d.market_hash_name).slice(0, 120), count: 0, icon: d.icon_url ? ICON + d.icon_url + "/96fx96f" : null,
            color: /^[0-9a-f]{6}$/i.test(d.name_color ?? "") ? "#" + d.name_color : null, type: String(d.type ?? "").slice(0, 80), prio: priority(d), tradable: Boolean(d.tradable) };
        g.count += Math.max(1, Number(a.amount) || 1);
        groups.set(d.market_hash_name, g);
    }
    return { items: [...groups.values()], total: Number(data.total_inventory_count) || (data.assets ?? []).length };
}

export async function fetchInventory(steamid, game, { fetchImpl = globalThis.fetch } = {}) {
    const url = `https://steamcommunity.com/inventory/${encodeURIComponent(steamid)}/${game.appId}/${game.ctx}?l=english&count=2000`;
    const res = await fetchImpl(url, { headers: { accept: "application/json", "user-agent": "SteamValueChecker/1.0 (+inventory value)" }, signal: AbortSignal.timeout?.(20_000) });
    if (res.status === 403 || res.status === 401) throw new InventoryError("That inventory is private. In Steam, open Profile > Edit Profile > Privacy Settings and set **Inventory** to Public, then try again.");
    if (res.status === 429) throw new InventoryError("Steam is asking me to slow down. Try again in a minute.");
    if (!res.ok) throw new InventoryError(`Steam didn't answer (${res.status}). Try again in a bit.`);
    const data = await res.json().catch(() => null);
    if (data === null) throw new InventoryError("That inventory is private or empty.");
    return parseInventory(data);
}

/** "$1,234.56" (or "1.234,56€") -> cents. */
export function priceCents(text) {
    const s = String(text ?? "").replace(/[^\d.,]/g, "");
    if (!s) return null;
    const lastSep = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
    const whole = lastSep >= 0 && s.length - lastSep - 1 === 2 ? s.slice(0, lastSep).replace(/[.,]/g, "") : s.replace(/[.,]/g, "");
    const frac = lastSep >= 0 && s.length - lastSep - 1 === 2 ? s.slice(lastSep + 1) : "00";
    const n = Number(whole) * 100 + Number(frac);
    return Number.isFinite(n) ? n : null;
}

/** One Market price (USD). Returns { cents, volume } (0 cents when nobody is selling), or throws { rateLimited }. */
export async function fetchMarketPrice(appId, name, { fetchImpl = globalThis.fetch } = {}) {
    const url = `https://steamcommunity.com/market/priceoverview/?appid=${appId}&currency=1&market_hash_name=${encodeURIComponent(name)}`;
    const res = await fetchImpl(url, { headers: { accept: "application/json", "user-agent": "SteamValueChecker/1.0 (+inventory value)" }, signal: AbortSignal.timeout?.(15_000) });
    if (res.status === 429) throw Object.assign(new Error("rate_limited"), { rateLimited: true });
    if (res.status === 500 || res.status === 404) return { cents: 0, volume: 0 }; // Steam's answer for an item nobody has listed
    if (!res.ok) throw new Error(`market answered ${res.status}`);
    const d = await res.json().catch(() => null);
    if (!d?.success) return { cents: 0, volume: 0 };
    const cents = priceCents(d.lowest_price) ?? priceCents(d.median_price) ?? 0;
    return { cents, volume: Number(String(d.volume ?? "0").replace(/[^\d]/g, "")) || 0 };
}

/**
 * The background job: price the next few queued items, about one every three and a half seconds.
 * Stops for a few minutes when the Market says to slow down.
 */
/** Watched items get looked at again every few hours, not once a day. */
export const WATCH_TTL_MS = 3 * 3600_000;
const WATCH_PRIO = 1_000_000;

/**
 * Checks price alerts on one item after its price comes in. Each alert fires once when the price crosses its line,
 * and is ready again after the price goes back. Returns the alerts that just fired.
 */
export function checkWatches(db, appId, name, cents, at = Date.now()) {
    const fired = [];
    if (!cents) return fired; // no listings right now: say nothing
    for (const w of db.watchesForItem(appId, name)) {
        const hit = (w.below != null && cents <= w.below) ? "below" : (w.above != null && cents >= w.above) ? "above" : null;
        if (hit && !w.fired_at) { db.noteWatchPrice(w.discord_id, appId, name, cents, at); fired.push({ ...w, cents, hit }); }
        else db.noteWatchPrice(w.discord_id, appId, name, cents, hit ? undefined : null);
    }
    return fired;
}

export function createMarketPricer({ db, fetchImpl = globalThis.fetch, sleep = ms => new Promise(r => setTimeout(r, ms)), now = () => Date.now(), log = () => {}, onAlert = () => {} }) {
    let pausedUntil = 0, priced = 0;
    async function tick({ max = 15, gapMs = 3500 } = {}) {
        if (now() < pausedUntil) return { skipped: "paused" };
        for (const w of db.staleWatchedItems(WATCH_TTL_MS)) db.queueMarketPrice(w.app_id, w.name, WATCH_PRIO);
        const next = db.nextMarketPrices(max);
        let done = 0;
        for (const q of next) {
            try {
                const p = await fetchMarketPrice(q.app_id, q.name, { fetchImpl });
                db.setMarketPrice(q.app_id, q.name, p.cents, p.volume); done++; priced++;
                for (const a of checkWatches(db, q.app_id, q.name, p.cents, now())) { try { await onAlert(a); } catch (err) { log(`market alert for ${a.discord_id} failed: ${err.message}`); } }
            } catch (e) {
                if (e.rateLimited) { pausedUntil = now() + 5 * 60_000; log(`market prices: Steam asked to slow down, resting 5 minutes (${db.marketQueueSize()} waiting)`); break; }
                db.dropMarketQueued(q.app_id, q.name); // a bad name shouldn't block the queue; it comes back next time someone looks
            }
            await sleep(gapMs);
        }
        return { priced: done, waiting: db.marketQueueSize() };
    }
    return { tick, status: () => ({ pausedUntil, priced, waiting: db.marketQueueSize() }) };
}

/** Puts every unpriced or stale item in the queue, rarest first. */
export function queueMissing(db, game, items, at = Date.now()) {
    const known = db.marketPricesFor(game.appId, items.map(i => i.name));
    let n = 0;
    for (const it of items) {
        const p = known.get(it.name);
        if (!p || at - p.at > PRICE_TTL_MS) { db.queueMarketPrice(game.appId, it.name, it.prio * 10 + Math.min(9, it.count)); n++; }
    }
    return n;
}

/** What a saved inventory is worth right now, from whatever prices we have. */
export function inventoryView(db, game, snap) {
    if (!snap) return null;
    const prices = db.marketPricesFor(game.appId, snap.items.map(i => i.name));
    let cents = 0, priced = 0, waiting = 0;
    const items = snap.items.map(it => {
        const p = prices.get(it.name);
        if (p) { priced++; cents += p.cents * it.count; } else waiting++;
        return { ...it, each: p ? p.cents : null, worth: p ? p.cents * it.count : null };
    }).sort((a, b) => (b.worth ?? -1) - (a.worth ?? -1) || b.prio - a.prio || a.label.localeCompare(b.label));
    const count = snap.items.reduce((n, i) => n + i.count, 0);
    return { game: { key: game.key, name: game.name, short: game.short }, cents, priced, waiting, kinds: snap.items.length, count, total: snap.total, at: snap.at, items };
}

const dayOf = ms => new Date(ms).toISOString().slice(0, 10);
/** A value is only worth saving once most of the inventory has a price, or a half-priced day would look like a crash. */
const pricedEnough = v => v && v.kinds > 0 && v.priced / v.kinds >= 0.8 && v.cents > 0;

/** Saves today's value of one inventory (if it is priced well enough) and returns its history with the change over 7 and 30 days. */
export function trackInventory(db, userId, game, view, now = Date.now()) {
    if (pricedEnough(view)) db.recordInventoryValue(userId, game.appId, dayOf(now), view.cents);
    const history = db.inventoryHistory(userId, game.appId, 180);
    const back = days => { const cut = dayOf(now - days * 86400_000); const old = [...history].reverse().find(h => h.day <= cut); return old && view?.cents ? view.cents - old.cents : null; };
    return { history, week: back(7), month: back(30) };
}

/** Daily: values every saved inventory at today's prices, so the chart keeps going on days nobody looks. Keeps a year. */
export function recordInventoryValues({ db, now = Date.now() }) {
    let saved = 0;
    for (const k of db.inventoryKeys()) {
        const game = INVENTORY_GAMES.find(g => g.appId === k.app_id);
        const snap = game && db.getInventory(k.discord_id, game.appId);
        const v = snap && inventoryView(db, game, snap);
        if (pricedEnough(v)) { db.recordInventoryValue(k.discord_id, game.appId, dayOf(now), v.cents); saved++; }
    }
    db.pruneInventoryHistory(dayOf(now - 366 * 86400_000));
    return saved;
}

/**
 * For the weekly digest: one line per inventory with saved history, like "CS2: $412.30 (▲ $18.20 this week)".
 * Uses the saved daily values, so it never waits on Steam. Empty when nothing is tracked.
 */
export function inventoryDigestLines(db, userId, now = Date.now(), cur = null) {
    const lines = [];
    for (const g of INVENTORY_GAMES) {
        const h = db.inventoryHistory(userId, g.appId, 40);
        if (!h.length) continue;
        const last = h[h.length - 1];
        if (now - Date.parse(last.day + "T00:00:00Z") > 8 * 86400_000) continue; // nobody's looked in ages; don't report a stale number
        const cut = dayOf(now - 7 * 86400_000), old = [...h].reverse().find(p => p.day <= cut);
        const d = old ? last.cents - old.cents : null;
        lines.push(`**${g.short}**: ${money(last.cents, cur)}${d == null ? "" : d === 0 ? " (no change this week)" : ` (${d > 0 ? "▲" : "▼"} ${money(Math.abs(d), cur)} this week)`}`);
    }
    return lines;
}

const usdMoney = cents => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Market prices are kept in US cents (one shared list). `cur` ({ code, rate }) shows them in someone's own currency,
 * converted at the day's exchange rate. Without a currency or a known rate it stays in dollars.
 */
export function money(cents, cur = null) {
    if (!cur || cur.code === "USD" || !(cur.rate > 0)) return usdMoney(cents);
    try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur.code }).format((cents / 100) * cur.rate); }
    catch { return usdMoney(cents); }
}

const codeOfRegion = region => REGIONS.find(r => r.value === region)?.name.match(/\(([A-Z]{3})\)/)?.[1] ?? "USD";
/** The currency someone picked (from their price region) and today's rate from US dollars. Falls back to USD if the rate is unknown. */
export async function userCurrency(db, userId) {
    const code = codeOfRegion(db.getUser?.(userId)?.region);
    if (code === "USD") return { code, rate: 1 };
    const rate = await fx.rate(code).catch(() => null);
    return rate ? { code, rate } : { code: "USD", rate: 1 };
}
/** The same without waiting: uses the cached rate (and fetches one for next time). For replies that must answer within seconds. */
export function userCurrencyNow(db, userId) {
    const code = codeOfRegion(db.getUser?.(userId)?.region);
    if (code === "USD") return { code, rate: 1 };
    const rate = fx.rateNow(code);
    if (!rate) fx.warm().catch(() => {});
    return rate ? { code, rate } : { code: "USD", rate: 1 };
}
/** A note for the bottom of anything shown in a converted currency. */
export const convertedNote = cur => (cur && cur.code !== "USD" ? `Converted to ${cur.code} from Steam's US prices at today's rate.` : "Steam Market prices in USD.");
/** Someone's typed amount in their currency -> US cents for storing (null stays null). */
export const toUsdCents = (amount, cur) => (amount == null ? null : Math.round((amount * 100) / (cur?.rate > 0 ? cur.rate : 1)));

/**
 * The whole "look at my inventory" step, shared by Discord and the dashboard.
 * Uses the saved copy when it is fresh; refresh=true reads Steam again (at most every ten minutes).
 */
export async function loadInventory({ db, userId, game, refresh = false, fetchImpl = globalThis.fetch, now = Date.now() }) {
    const link = db.getSteamLink(userId);
    if (!link?.steamid) throw new InventoryError("Link your Steam account first with `/me steam link` (or on the dashboard's Steam page).");
    let snap = db.getInventory(userId, game.appId);
    const stale = !snap || snap.steamid !== link.steamid || now - snap.at > INVENTORY_TTL_MS || (refresh && now - snap.at > REFRESH_GAP_MS);
    if (stale) {
        const inv = await fetchInventory(link.steamid, game, { fetchImpl });
        db.saveInventory(userId, game.appId, link.steamid, inv.items.slice(0, 1500), inv.total);
        snap = db.getInventory(userId, game.appId);
    }
    queueMissing(db, game, snap.items, now);
    const view = inventoryView(db, game, snap);
    return { ...view, trend: trackInventory(db, userId, game, view, now) };
}
