// The Key shop page: search keys from stores that aren't official sellers, next to the best official price for the same game.
import { HttpError } from "./http.js";
import { STORES, nameKey, worksIn } from "../keyshops.js";
import { summarize } from "../report.js";
import { viewRows } from "../wishlist.js";
import { currencyOfRegion } from "../alertwins.js";
import { REGIONS } from "../constants.js";

const PLATFORM = new Set(["steam", "gog", "ea-app", "ubisoft-connect", "epic", "battle-net", "rockstar", "xbox", "playstation", "nintendo"]);

export function createKeyshopRoutes({ clientIp, cooldown, db, itad, keyShops, limiter, now, session, softSession, userRow }) {
    const official = new Map(); // game and region -> { at, hit }
    const gate = req => { if (!limiter.hit(clientIp(req)).ok) throw new HttpError(429, "That's a lot of searches. Wait a minute and try again."); if (!keyShops?.open()) throw new HttpError(404, "The key shop is closed right now."); };
    // the region picked on the page, else the member's own, else the US
    const regionOf = (req, url) => { const x = url?.searchParams.get("region"); if (REGIONS.some(y => y.value === x)) return x; const s = softSession(req); return (s && userRow(s)?.region) || "US"; };
    const pick = url => { const x = url.searchParams.get("platform"); return { platform: PLATFORM.has(x) ? x : "", everywhere: url.searchParams.get("everywhere") === "1" }; };
    const storeOf = url => { const x = url.searchParams.get("store") ?? ""; return Object.hasOwn(STORES, x) ? x : ""; };
    return {
        // What the page opens with: who's in the shop, and the keys that beat every official store today.
        "GET /api/public/keyshop/deals": async (req, _b, url) => {
            gate(req); const region = regionOf(req, url), currency = currencyOfRegion(region) || "USD";
            // nobody waits long: the list carries on being made, and the page asks again
            let timer; const list = await Promise.race([keyShops.deals({ region, currency, store: storeOf(url), ...pick(url) }).catch(() => null), new Promise(r => { timer = setTimeout(r, 8000, null); })]); clearTimeout(timer);
            return { stores: keyShops.stores(), region, coin: keyShops.coin(region, currency), items: list ?? [], preparing: list === null, currency };
        },
        "GET /api/public/keyshop": async (req, _b, url) => {
            gate(req); const q = String(url.searchParams.get("q") ?? "").trim().slice(0, 80), region = regionOf(req, url), currency = currencyOfRegion(region) || "USD";
            const { platform, everywhere } = pick(url), page = Math.max(0, Math.min(20, Number(url.searchParams.get("page")) || 0));
            if (q.length < 2) return { items: [], more: false, currency };
            return { ...(await keyShops.search(q, { platform, regions: worksIn(region, everywhere), region, currency, page, store: storeOf(url) })), currency };
        },
        // The best official price for the Steam keys on screen, asked for after the results so the search itself stays quick.
        "GET /api/public/keyshop/official": async (req, _b, url) => {
            gate(req); const region = regionOf(req, url), out = {}, t = now(); if (official.size > 3000) official.clear();
            const rows = [...new Set(String(url.searchParams.get("ids") ?? "").split(",").filter(x => /^[a-z0-9]{1,12}-[a-z0-9]{1,40}$/i.test(x)))].slice(0, 24).map(id => keyShops.byId(id, region)).filter(k => k?.platform === "steam");
            const names = new Map(rows.map(k => [k.name_key, k.title])), need = [...names].filter(([k]) => !(t - (official.get(region + k)?.at ?? 0) < 3 * 3600_000)).slice(0, 12);
            if (need.length) {
                const hits = await itad.lookupTitles(need.map(([, n]) => n)), ok = need.map(([k], i) => ({ k, h: hits[i] })).filter(x => x.h?.id && nameKey(x.h.approx ? x.h.matched : names.get(x.k)) === x.k);
                const prices = ok.length ? await itad.getPrices(ok.map(x => x.h.id), region) : new Map(), found = new Map(ok.map(x => [x.k, x.h.id]));
                for (const [k] of need) { const id = found.get(k), s = id ? summarize(prices.get(id), {}) : null; official.set(region + k, { at: t, hit: s?.best ? { id, price: s.best.price, shop: s.best.shop, currency: s.currency } : null }); }
            }
            for (const k of rows) { const o = official.get(region + k.name_key)?.hit; if (o) out[k.id] = o; }
            return { official: out };
        },
        // Keys for games on your wishlist that beat every official store.
        "GET /api/keyshop/mine": async (req, _b, url) => {
            const s = session(req); gate(req); cooldown(s.userId, "keyshop"); const { rows, currency } = await viewRows(db, itad, { ...userRow(s), region: regionOf(req, url) }), region = regionOf(req, url);
            const found = (await Promise.all(rows.filter(r => !r.owned && r.best?.price > 0).map(async r => { const k = await keyShops.find(r.title, r.best.price, { region, currency, everywhere: pick(url).everywhere }); return k ? { ...k, title: r.title, game: r.itad_id, shop: r.best.shop } : null; }))).filter(Boolean);
            return { items: found.sort((a, b) => (b.was - b.price) - (a.was - a.price)).slice(0, 60), games: rows.length, currency };
        }
    };
}
