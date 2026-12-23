// The Key shop: game keys from the stores Jacob has an Awin partnership with, on a page of their own, apart from the real prices.
// Each store has its own switch in Admin, and stays off until Awin shows it as joined. To add a store, add it to STORES.
import { createGunzip, gunzipSync } from "node:zlib";
import { StringDecoder } from "node:string_decoder";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { summarize } from "./report.js";

const PUBLISHER = "3164574";
/** feeds: the ones to use, best first (US dollars, then pounds). official: the publisher sells through them. keysOnly: everything in their feed is a key, so it doesn't have to say so on each product. */
export const STORES = {
    k4g: { name: "Key4Games", advertiser: "131686", feeds: ["119195", "118916"], host: /^(www\.)?key4games\.com$/i, official: false },
    cjs: { name: "CJS CD Keys", advertiser: "30149", host: /^(www\.)?cjs-cdkeys\.(com|net)$/i, official: false, keysOnly: true },
    fanatical: { name: "Fanatical", advertiser: "118821", host: /^(www\.)?fanatical\.com$/i, official: true, keysOnly: true }
};
const FRESH = 36 * 3600_000, EVERY = 6 * 3600_000, MAX_BYTES = 700 * 1024 * 1024;

export const keyshopSchema = `
DROP TABLE IF EXISTS keyshop;
DROP TABLE IF EXISTS keyshop_items;
CREATE TABLE IF NOT EXISTS keyshop_keys (
    gen      INTEGER NOT NULL,
    store    TEXT NOT NULL,
    id       TEXT NOT NULL,
    name_key TEXT NOT NULL,
    title    TEXT NOT NULL,
    words    TEXT NOT NULL,
    platform TEXT NOT NULL,
    region   TEXT NOT NULL,
    image    TEXT,
    url      TEXT NOT NULL,
    price    REAL NOT NULL,
    currency TEXT NOT NULL,
    PRIMARY KEY (gen, id)
);
CREATE INDEX IF NOT EXISTS keyshop_keys_name ON keyshop_keys(gen, name_key, price);
`;
export function keyshopStore({ db, run, get, all }) {
    // `gens` are the lists in use right now, one for each store that's switched on
    const marks = l => l.map(() => "?").join(","), COLS = "store, id, name_key, title, platform, region, image, url, price, currency";
    return {
        keyshopAdd(g, rows) {
            db.exec("BEGIN");
            try { for (const r of rows) run("INSERT OR REPLACE INTO keyshop_keys (gen, store, id, name_key, title, words, platform, region, image, url, price, currency) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", g, r.store, r.id, r.key, r.title, r.words, r.platform, r.region, r.image, r.url, r.price, r.currency); db.exec("COMMIT"); }
            catch (err) { db.exec("ROLLBACK"); throw err; }
        },
        /** Drops a store's other lists, so an old price can't linger. */
        keyshopKeep(store, g) { run("DELETE FROM keyshop_keys WHERE store = ? AND gen <> ?", store, g); },
        /** The cheapest Steam key for exactly this game that works everywhere. */
        keyshopFind(gens, key) { const r = gens.length ? get(`SELECT ${COLS} FROM keyshop_keys WHERE gen IN (${marks(gens)}) AND name_key = ? AND platform = 'steam' AND region = 'global' ORDER BY price LIMIT 1`, ...gens, key) : null; return r ? { ...r } : null; },
        keyshopById(gens, id) { const r = gens.length ? get(`SELECT ${COLS} FROM keyshop_keys WHERE gen IN (${marks(gens)}) AND id = ?`, ...gens, String(id)) : null; return r ? { ...r } : null; },
        /** The games members want most, to look for deals on. Only the names, never whose list they came from. */
        keyshopWanted(limit) { return all("SELECT itad_id AS id, MAX(title) AS title, COUNT(*) AS n FROM items GROUP BY itad_id ORDER BY n DESC LIMIT ?", limit).map(r => ({ ...r })); },
        /** Every word has to be in the name. The game itself comes first, then names that start with it, then the rest. */
        keyshopSearch(gens, q, { platform = "", regions = null, limit = 24, offset = 0 } = {}) {
            const w = wordsOf(q).slice(0, 8), key = nameKey(q); if (!w.length || !key || !gens.length) return [];
            const where = w.map(() => "words LIKE ?"), args = [...gens, ...w.map(x => `%${x}%`)];
            if (platform) { where.push("platform = ?"); args.push(platform); }
            if (regions) { where.push(`region IN (${regions.map(() => "?").join(",")})`); args.push(...regions); }
            return all(`SELECT ${COLS} FROM keyshop_keys WHERE gen IN (${marks(gens)}) AND ${where.join(" AND ")} ORDER BY CASE WHEN name_key = ? THEN 0 WHEN name_key LIKE ? THEN 1 ELSE 2 END, LENGTH(name_key), price LIMIT ? OFFSET ?`, ...args, key, key + "%", limit, offset).map(r => ({ ...r }));
        }
    };
}

export const PLATFORMS = { steam: "Steam", gog: "GOG", "ea-app": "EA app", "ubisoft-connect": "Ubisoft Connect", epic: "Epic Games", "epic-games": "Epic Games", "battle-net": "Battle.net", rockstar: "Rockstar", xbox: "Xbox", playstation: "PlayStation", nintendo: "Nintendo" };
export const REGIONS_OF = { global: "Works everywhere", "united-states": "United States only", "north-america": "North America only", americas: "Americas only", europe: "Europe only", "united-kingdom": "United Kingdom only", canada: "Canada only", australia: "Australia only", check: "Check the region first" };
const SLUG = new RegExp(`^/product/([a-z0-9%_-]+?)-(${Object.keys(PLATFORMS).sort((a, b) => b.length - a.length).join("|")})-(${Object.keys(REGIONS_OF).filter(x => x !== "check").join("|")})-p(\\d+)/?$`, "i");
const wordsOf = s => String(s ?? "").replace(/[™®©]/g, "").normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().replace(/&/g, " ").split(/[^a-z0-9]+/).filter(w => w && w !== "and");

/** One spelling for a game's name, from a title or from a web address: "Baldur's Gate 3" and "baldurs-gate-3" are the same. */
export const nameKey = s => wordsOf(s).join("");

// The kind of product is only believed when the store says so in one of these columns. A description talks about accounts either way.
const KIND = /^(product_type|merchant_category|merchant_product_category_path|merchant_product_(second|third)_category|category_name|category|specifications|keywords|condition|commission_group|promotional_text|product_short_description|custom_?label_?\d|custom_?\d|title|product_name)$/;
const NOT_A_KEY = /\b(accounts?|gifts?|altergift|vpn|rent(al)?|shared|offline|top.?ups?|gift.?cards?)\b/i;
const pick = (row, ...names) => { for (const n of names) if (row[n]) return row[n]; return ""; };

const PLATFORM_WORDS = [["steam", /\bsteam\b/i], ["gog", /\bgog\b/i], ["ea-app", /\b(ea app|origin)\b/i], ["ubisoft-connect", /\b(ubisoft|uplay)\b/i], ["epic", /\bepic\b/i], ["battle-net", /\bbattle\.?net\b/i], ["rockstar", /\brockstar\b/i], ["xbox", /\bxbox\b/i], ["playstation", /\b(playstation|psn|ps[45])\b/i], ["nintendo", /\b(nintendo|switch)\b/i]];
const REGION_WORDS = [["global", /\b(global|worldwide|region.?free)\b/i], ["united-states", /\b(usa?|united states)\b/i], ["europe", /\b(eu|europe)\b/i], ["united-kingdom", /\b(uk|united kingdom)\b/i]];

/** A feed row as a key we'd link to, or why not. Only a key in stock, for a platform we know, that the store itself calls a key. */
export function readRow(row, id = "k4g") {
    const st = STORES[id], link = pick(row, "merchant_deep_link", "link", "product_url", "deep_link"); let u; try { u = new URL(link); } catch { return { no: "link" }; }
    if (u.protocol !== "https:" || !st.host.test(u.hostname)) return { no: "link" };
    const kind = Object.entries(row).filter(([k]) => KIND.test(k)).map(([, v]) => v).join(" | "), m = id === "k4g" ? SLUG.exec(u.pathname) : null; let slug = "", num, platform, region;
    if (id === "k4g") { if (!m) return { no: "other" }; slug = m[1]; platform = m[2].toLowerCase().replace("epic-games", "epic"); region = m[3].toLowerCase(); num = m[4]; }
    else {
        platform = PLATFORM_WORDS.find(([, w]) => w.test(kind))?.[0]; if (!platform) return { no: "other" }; region = REGION_WORDS.find(([, w]) => w.test(pick(row, "product_name", "title")))?.[0] ?? "check";
        num = pick(row, "merchant_product_id", "id", "aw_product_id").replace(/[^a-z0-9]/gi, "").slice(0, 40); if (!num) return { no: "link" };
    }
    if (NOT_A_KEY.test(kind) || NOT_A_KEY.test(slug.replace(/-/g, " "))) return { no: "account" };
    if (!st.keysOnly && !/\bkeys?\b/i.test(kind.replace(/key4games/gi, ""))) return { no: "unsure" };
    const stock = pick(row, "in_stock", "availability", "stock_status").toLowerCase(); if (!/^(1|y|yes|true|in.?stock|available)$/.test(stock)) return { no: "stock" };
    const raw = pick(row, "search_price", "sale_price", "price", "store_price"), n = /(\d+(?:\.\d+)?)/.exec(raw.replace(/,(?=\d{3}\b)/g, "")), price = n ? Number(n[1]) : 0;
    const currency = (pick(row, "currency") || /\b[A-Z]{3}\b/.exec(raw)?.[0] || "").toUpperCase(); if (!(price > 0) || !/^[A-Z]{3}$/.test(currency)) return { no: "price" };
    const title = (pick(row, "product_name", "title") || slug.replace(/-/g, " ")).slice(0, 160), img = pick(row, "merchant_image_url", "aw_image_url", "image_link", "large_image");
    // the bare name, without "PC Steam CD Key" and the like, so it matches the game
    const bare = slug ? slug.replace(/(-pc)?(-steam)?(-cd)?-key$/i, "") : title.replace(/\(.*?\)/g, " ").replace(/\b(pc|steam|gog|origin|uplay|cd|key|digital|download|global|worldwide|eu|usa?|uk)\b/gi, " ");
    return { store: id, id: `${id}-${num}`, key: nameKey(bare), title, words: [...new Set([...wordsOf(title), ...wordsOf(slug)])].join(" "), platform, region, image: /^https:\/\/[^\s"']+$/.test(img) ? img.slice(0, 500) : null, url: u.origin + u.pathname, price, currency };
}

/** Reads CSV as it arrives, a row at a time, quotes and line breaks included. */
export function csvReader(onRow) {
    let head = null, row = [], cell = "", quoted = false, wasQuote = false, delim = null;
    const end = () => {
        row.push(cell); cell = ""; const r = row; row = []; if (r.length === 1 && !r[0].trim()) return;
        if (!head) { head = r.map(c => c.replace(/^\uFEFF/, "").trim().toLowerCase().replace(/^g:/, "").replace(/[\s-]+/g, "_")); return; }
        const o = {}; for (let i = 0; i < head.length; i++) if (r[i]) o[head[i]] = r[i].trim(); onRow(o);
    };
    return {
        get head() { return head; },
        push(text) {
            if (delim === null) { const line = text.slice(0, text.search(/[\r\n]|$/)); delim = [",", "|", ";", "\t"].map(d => [d, line.split(d).length]).sort((a, b) => b[1] - a[1])[0][0]; }
            for (let i = 0; i < text.length; i++) {
                const c = text[i];
                if (quoted) { if (wasQuote) { wasQuote = false; if (c === '"') { cell += '"'; continue; } quoted = false; } else if (c === '"') { wasQuote = true; continue; } else { cell += c; continue; } }
                if (c === '"' && !cell) quoted = true; else if (c === delim) { row.push(cell); cell = ""; } else if (c === "\n") end(); else if (c !== "\r") cell += c;
            }
        },
        finish() { if (cell || row.length) end(); }
    };
}

/** The same for Awin's newer feeds, which have one JSON object on each line. */
function jsonReader(onRow) {
    let left = "", head = null; const flat = v => v == null ? "" : typeof v === "object" ? Object.values(v).map(flat).filter(Boolean).join(" ") : String(v);
    const line = l => { if (!l.trim()) return; let o; try { o = JSON.parse(l); } catch { return; } const r = {}; for (const [k, v] of Object.entries(o)) r[k.toLowerCase().replace(/^g:/, "").replace(/[\s-]+/g, "_")] = flat(v).trim(); head ??= Object.keys(r); onRow(r); };
    return { get head() { return head; }, push(t) { const p = (left + t).split("\n"); left = p.pop(); p.forEach(line); }, finish() { line(left); left = ""; } };
}

const awin = u => { try { const x = new URL(u); return x.protocol === "https:" && /(^|\.)awin\.com$/i.test(x.hostname) ? x.href : null; } catch { return null; } };

export function createKeyShops({ db, fx, itad = null, key: envKey = "", vault = null, fetchImpl = globalThis.fetch, now = () => Date.now(), log = () => {} }) {
    // pasted in Admin and kept encrypted, or a secret on the server
    let key = envKey || (vault && db.getMeta("keyshops:key") ? vault.decrypt(db.getMeta("keyshops:key")) : "") || "";
    const hide = x => String(x ?? "").replaceAll(key || "\u0000", "…"), ids = Object.keys(STORES); let busy = false, tried = 0;
    const on = id => db.getMeta(`keyshops:on:${id}`) === "1", gen = id => Number(db.getMeta(`keyshops:gen:${id}`)) || 0;
    const info = id => { try { return JSON.parse(db.getMeta(`keyshops:info:${id}`) || "null"); } catch { return null; } }, note = (id, x) => db.setMeta(`keyshops:info:${id}`, JSON.stringify({ ...(info(id) ?? {}), ...x }));
    async function text(url) { const r = await fetchImpl(url, { signal: AbortSignal.timeout(60_000) }); if (!r.ok) throw new Error(`Awin answered ${r.status}.`); const b = Buffer.from(await r.arrayBuffer()); return (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString("utf8"); }

    /** Awin's list of the feeds we can use. It has moved to a new address, and the old one is still asked if that fails. */
    async function feedList(k) {
        let bad = null;
        for (const url of [`https://ui.awin.com/productdata-darwin-download/publisher/${PUBLISHER}/${encodeURIComponent(k)}/1/feedList`, `https://productdata.awin.com/datafeed/list/apikey/${encodeURIComponent(k)}`]) {
            try { const rows = [], csv = csvReader(r => rows.push(r)); csv.push(await text(url)); csv.finish(); if (csv.head?.includes("advertiser_id") && csv.head.includes("url")) return rows.filter(r => ids.some(id => STORES[id].advertiser === r.advertiser_id)); bad = new Error("Awin didn't send a feed list back. The key may be wrong."); }
            catch (err) { bad ??= err; }
        }
        throw bad;
    }
    /** Takes the key, or the whole address Awin shows it in. Checks it with Awin before keeping it. */
    async function setKey(pasted) {
        const k = /\b[0-9a-f]{32}\b/i.exec(String(pasted ?? ""))?.[0]; if (!k) throw new Error("There's no feed key in that. Copy the whole address from Awin's Create-a-Feed page.");
        if (!vault) throw new Error("This server has nowhere safe to keep it. Add it in Fly as AWIN_FEED_KEY instead.");
        try { await feedList(k); } catch (err) { throw new Error(String(err.message).replaceAll(k, "…")); }
        db.setMeta("keyshops:key", vault.encrypt(k)); key = k;
    }

    /** Reads one store's feed into a fresh list, then swaps it in. */
    async function read(id, feed) {
        const url = awin(feed.url); if (!url) throw new Error("Awin's list has no address for this feed.");
        const res = await fetchImpl(url, { signal: AbortSignal.timeout(15 * 60_000) }); if (!res.ok || !res.body) throw new Error(`Awin answered ${res.status}.`);
        const g = Math.max(now(), ...ids.map(gen)) + 1, n = { rows: 0, keys: 0 }, no = {}; let batch = [], bytes = 0;
        const save = () => { if (batch.length) db.keyshopAdd(g, batch); batch = []; };
        const onRow = r => { n.rows++; const k = readRow(r, id); if (k.no) { no[k.no] = (no[k.no] ?? 0) + 1; return; } if (!k.key) return; n.keys++; batch.push(k); }; let csv = csvReader(onRow), begun = false;
        const dec = new StringDecoder("utf8"), it = res.body[Symbol.asyncIterator](), first = await it.next(), chunk = first.value ? Buffer.from(first.value) : Buffer.alloc(0);
        async function* whole() { yield chunk; for (;;) { const x = await it.next(); if (x.done) return; yield Buffer.from(x.value); } }
        async function take(b) { bytes += b.length; if (bytes > MAX_BYTES) throw new Error("The feed is far bigger than expected."); const t = dec.write(b); if (!begun && t.trim()) { begun = true; if (t.trimStart()[0] === "{") csv = jsonReader(onRow); } csv.push(t); if (batch.length >= 500) save(); await new Promise(r => setImmediate(r)); }
        if (chunk[0] === 0x1f && chunk[1] === 0x8b) await pipeline(Readable.from(whole()), createGunzip(), async s => { for await (const b of s) await take(b); });
        else for await (const b of whole()) await take(b);
        csv.push(dec.end()); csv.finish(); save(); if (!n.rows) throw new Error("The feed came back empty.");
        db.setMeta(`keyshops:gen:${id}`, String(g)); db.keyshopKeep(id, g); best.clear();
        note(id, { at: now(), feedAt: now(), imported: feed.last_imported || "", rows: n.rows, keys: n.keys, skipped: no, columns: csv.head ?? [], error: "" }); log(`${STORES[id].name}: ${n.keys} keys out of ${n.rows} products`);
    }
    /** Looks at Awin's list of feeds, notes which stores have accepted us, and reads the ones that are on and have something new. */
    async function refresh({ force = false } = {}) {
        if (busy || !key) return; busy = true; tried = now();
        try {
            const feeds = await feedList(key);
            for (const id of ids) {
                const st = STORES[id], mine = feeds.filter(f => f.advertiser_id === st.advertiser), joined = mine.filter(f => !f.membership_status || /^(active|joined)$/i.test(f.membership_status));
                const feed = (st.feeds ?? []).map(x => joined.find(f => f.feed_id === x)).find(Boolean) ?? joined.filter(f => /^(en|english)?$/i.test(f.language ?? "")).sort((a, b) => (Number(b.no_of_products) || 0) - (Number(a.no_of_products) || 0))[0] ?? joined[0]; note(id, { joined: joined.length > 0 });
                if (!on(id)) continue;
                try { if (!feed) throw new Error("Awin doesn't list a feed from this store for you yet."); const last = info(id); if (!force && last?.feedAt && last.imported && last.imported === feed.last_imported) note(id, { at: now(), error: "" }); else await read(id, feed); }
                catch (err) { const e = hide(err.message); db.keyshopKeep(id, gen(id)); note(id, { at: now(), error: e }); log(`${st.name}: ${e}`); }
            }
        } catch (err) { const e = hide(err.message); for (const id of ids) if (on(id)) note(id, { at: now(), error: e }); log(e); }
        finally { busy = false; }
    }
    // a store counts while it's on and its prices are recent
    const live = id => { const i = info(id); return on(id) && Number(i?.keys) > 0 && now() - (Number(i.at) || 0) < FRESH && !(i.error && now() - (Number(i.feedAt) || 0) > FRESH); };
    const gens = (only = "") => ids.filter(id => live(id) && (!only || id === only)).map(gen);

    const priced = async (k, currency) => { const usd = await fx.toUsd(k.price, k.currency), here = usd === null ? null : await fx.fromUsd(usd, currency); return here === null ? null : Math.round(here * 100) / 100; };
    const card = async (k, currency) => ({ id: k.id, store: STORES[k.store]?.name ?? k.store, official: Boolean(STORES[k.store]?.official), title: k.title, platform: PLATFORMS[k.platform] ?? k.platform, region: REGIONS_OF[k.region] ?? k.region, everywhere: k.region === "global", image: k.image, price: await priced(k, currency), url: `/out/key/${k.id}` });
    async function search(q, { platform = "", regions = null, currency = "USD", page = 0, store = "" } = {}) {
        const rows = db.keyshopSearch(gens(store), q, { platform, regions, limit: 25, offset: page * 24 });
        return { items: (await Promise.all(rows.slice(0, 24).map(k => card(k, currency)))).filter(x => x.price !== null), more: rows.length > 24 };
    }
    /** A cheaper Steam key for this exact game, or null. `price` is the best official price: a key that doesn't beat it isn't worth the risk. */
    async function find(title, price, currency = "USD", store = "") {
        try {
            if (!(price > 0)) return null; const k = db.keyshopFind(gens(store), nameKey(title)); if (!k) return null;
            const c = await card(k, currency); return c.price === null || c.price >= price * 0.95 ? null : { ...c, was: price };
        } catch { return null; }
    }
    /** Real savings: popular games whose key costs less than every official store does today. Checked against the official prices, not the
     *  store's own "was" price. Kept for three hours for each region. */
    const best = new Map();
    async function deals({ region = "US", currency = "USD", store = "" } = {}) {
        const name = `${region}:${store}`, hit = best.get(name); if (hit && now() - hit.at < 3 * 3600_000) return hit.list; if (!itad) return [];
        const games = new Map(); for (const g of db.keyshopWanted(1500)) games.set(g.id, g.title); for (const g of await itad.getDealsPool({ country: region, pages: 3 }).catch(() => [])) games.set(g.id, g.title);
        const g = gens(store), has = [...games].filter(([, t]) => db.keyshopFind(g, nameKey(t))).slice(0, 400); if (!has.length) return [];
        const prices = await itad.getPrices(has.map(([id]) => id), region), list = [];
        for (const [id, title] of has) { const s = summarize(prices.get(id), {}); if (!(s?.best?.price > 0)) continue; const k = await find(title, s.best.price, s.currency || currency, store); if (k && k.was - k.price >= 1) list.push({ ...k, title, game: id, shop: s.best.shop, currency: s.currency || currency, off: Math.round((1 - k.price / k.was) * 100) }); }
        list.sort((a, b) => b.off - a.off); if (best.size > 60) best.clear(); best.set(name, { at: now(), list: list.slice(0, 120) }); return best.get(name).list;
    }
    /** Where a click goes: the store's page for that key, through Awin. */
    function go(id) {
        const k = db.keyshopById(gens(), id); if (!k) return null; const m = `keyshops:go:${k.store}`;
        db.setMeta(m, String((Number(db.getMeta(m)) || 0) + 1));
        return `https://www.awin1.com/cread.php?${new URLSearchParams({ awinmid: STORES[k.store].advertiser, awinaffid: PUBLISHER, clickref: "keyshop", ued: k.url })}`;
    }
    return {
        find, search, deals, go, refresh, setKey, byId: id => db.keyshopById(gens(), id), open: () => ids.some(live),
        stores: () => ids.filter(live).map(id => ({ id, name: STORES[id].name, official: STORES[id].official })),
        // with nothing on, it still looks at Awin's list now and then, to see who has said yes
        tick: () => { if (now() - tried > EVERY) return refresh(); },
        set(id, v) { if (!Object.hasOwn(STORES, id)) return; db.setMeta(`keyshops:on:${id}`, v ? "1" : "0"); best.clear(); if (v) void refresh(); },
        state: () => ({ ready: Boolean(key), busy, stores: ids.map(id => ({ id, name: STORES[id].name, official: STORES[id].official, on: on(id), live: live(id), info: info(id), clicks: Number(db.getMeta(`keyshops:go:${id}`)) || 0 })) })
    };
}
