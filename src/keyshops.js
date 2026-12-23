// The Key shop: game keys from the stores Jacob has an Awin partnership with, on a page of their own, apart from the real prices.
// Each store has its own switch in Admin, and stays off until Awin shows it as joined. To add a store, add it to STORES.
import { createGunzip, gunzipSync } from "node:zlib";
import { StringDecoder } from "node:string_decoder";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { summarize } from "./report.js";
import { REGIONS } from "./constants.js";

const PUBLISHER = "3164574";
/** official: the publisher sells through them. keysOnly: everything in their feed is a key, so it doesn't have to say so on each product. */
export const STORES = {
    k4g: { name: "Key4Games", advertiser: "131686", host: /^(www\.)?key4games\.com$/i, official: false },
    cjs: { name: "CJS CD Keys", advertiser: "30149", host: /^(www\.)?cjs-cdkeys\.(com|net)$/i, official: false, keysOnly: true },
    fanatical: { name: "Fanatical", advertiser: "118821", host: /^(www\.)?fanatical\.com$/i, official: true, keysOnly: true }
};
const FRESH = 36 * 3600_000, EVERY = 6 * 3600_000, MAX_BYTES = 700 * 1024 * 1024;

// The products used to sit in the main database. They have their own file now (keyshopfile.js).
export const keyshopSchema = `
DROP TABLE IF EXISTS keyshop;
DROP TABLE IF EXISTS keyshop_items;
DROP TABLE IF EXISTS keyshop_keys;
`;
export const keyshopStore = ({ all }) => ({
    /** The games members want most, to look for deals on. Only the names, never whose list they came from. */
    keyshopWanted: limit => all("SELECT itad_id AS id, MAX(title) AS title, COUNT(*) AS n FROM items GROUP BY itad_id ORDER BY n DESC LIMIT ?", limit).map(r => ({ ...r })),
    /** The regions members picked, most used first. */
    keyshopUsed: () => all("SELECT region AS r FROM users GROUP BY region ORDER BY COUNT(*) DESC LIMIT 8").map(x => x.r)
});

export const PLATFORMS = { steam: "Steam", gog: "GOG", "ea-app": "EA app", "ubisoft-connect": "Ubisoft Connect", epic: "Epic Games", "epic-games": "Epic Games", "battle-net": "Battle.net", rockstar: "Rockstar", xbox: "Xbox", playstation: "PlayStation", nintendo: "Nintendo" };
export const REGIONS_OF = { global: "Works everywhere", "united-states": "United States only", "north-america": "North America only", americas: "Americas only", europe: "Europe only", "united-kingdom": "United Kingdom only", canada: "Canada only", australia: "Australia only", check: "Check the region first" };
// Which of a store's feeds goes with a region: the one named after the country, then one in its currency, then US dollars.
const COUNTRY = { GB: /united kingdom|\buk\b/i, DE: /german/i, PL: /poland/i, DK: /denmark/i, CZ: /czech/i, SE: /sweden/i, NO: /norw/i, CH: /switz/i, CA: /canad/i, AU: /austral/i, NZ: /zealand/i, BR: /brazil/i, JP: /japan/i, MX: /mexic/i, TR: /turk/i };
const MONEY = Object.fromEntries(REGIONS.map(x => [x.value, /\(([A-Z]{3})\)/.exec(x.name)?.[1] ?? "USD"]));
export function feedFor(feeds, region) {
    const name = f => `${f.feed_name ?? ""}`, coin = c => feeds.find(f => new RegExp(`\\b${c}\\b`, "i").test(name(f)));
    return (COUNTRY[region] && feeds.find(f => COUNTRY[region].test(name(f)))) || coin(MONEY[region] ?? "USD") || coin("USD") || feeds.filter(f => /^(en|english)?$/i.test(f.language ?? "")).sort((a, b) => (Number(b.no_of_products) || 0) - (Number(a.no_of_products) || 0))[0] || feeds[0] || null;
}
const CONSOLES = new Set(["xbox", "playstation", "nintendo"]);
/** The kinds of key that work for someone in a region. "check" is a store that doesn't say. */
const LOCAL = { US: ["united-states", "north-america"], CA: ["canada", "north-america"], GB: ["united-kingdom"], AU: ["australia"], ...Object.fromEntries(["DE", "PL", "DK", "CZ", "SE", "NO", "CH"].map(x => [x, ["europe"]])) };
export const worksIn = (region, everywhere = false) => everywhere ? ["global"] : ["global", ...(LOCAL[region] ?? []), "check"];
const SLUG = new RegExp(`^(/[a-z]{2}(?:-[a-z]{2})?)?/product/([a-z0-9%_-]+?)-(${Object.keys(PLATFORMS).sort((a, b) => b.length - a.length).join("|")})-(${Object.keys(REGIONS_OF).filter(x => x !== "check").join("|")})-p(\\d+)/?$`, "i");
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
    if (id === "k4g") { if (!m) return { no: "other" }; slug = m[2]; platform = m[3].toLowerCase().replace("epic-games", "epic"); region = m[4].toLowerCase(); num = m[5]; }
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
    // the page in that region's language and currency, if the feed links to one
    const loc = m?.[1] ?? "", keep = new URLSearchParams([...u.searchParams].filter(([k]) => /^(currency|cur|country|region|lang|locale)$/i.test(k))).toString();
    return { link: loc || keep ? `${loc}|${keep}` : null, store: id, id: `${id}-${num}`, key: nameKey(bare), title, words: [...new Set([...wordsOf(title), ...wordsOf(slug)])].join(" "), platform, region, image: /^https:\/\/[^\s"']+$/.test(img) ? img.slice(0, 500) : null, url: u.origin + u.pathname.slice(loc.length), price, currency };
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

export function createKeyShops({ db, file, fx, itad = null, key: envKey = "", vault = null, fetchImpl = globalThis.fetch, now = () => Date.now(), log = () => {} }) {
    // pasted in Admin and kept encrypted, or a secret on the server
    let key = envKey || (vault && db.getMeta("keyshops:key") ? vault.decrypt(db.getMeta("keyshops:key")) : "") || "";
    const hide = x => String(x ?? "").replaceAll(key || "\u0000", "…"), ids = Object.keys(STORES); let busy = false, tried = 0;
    const on = id => db.getMeta(`keyshops:on:${id}`) === "1";
    // for each store: the price list of every feed we read, and which one each region uses
    const lists = id => { try { return JSON.parse(db.getMeta(`keyshops:lists:${id}`) || "null") ?? { feeds: {}, use: {} }; } catch { return { feeds: {}, use: {} }; } }, active = () => ids.flatMap(id => Object.values(lists(id).feeds).map(f => f.gen));
    const wanted = () => Object.keys(MONEY); // every region members can pick, US dollars first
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

    /** Reads one feed into a fresh price list and returns what it held. */
    async function read(id, feed, main) {
        const url = awin(feed.url); if (!url) throw new Error("Awin's list has no address for this feed.");
        const res = await fetchImpl(url, { signal: AbortSignal.timeout(15 * 60_000) }); if (!res.ok || !res.body) throw new Error(`Awin answered ${res.status}.`);
        const g = Math.max(now(), ...active()) + 1, n = { rows: 0, keys: 0 }, no = {}; let batch = [], bytes = 0, money = "";
        const save = () => { if (batch.length) file.add(g, batch, main); batch = []; };
        const onRow = r => { n.rows++; const k = readRow(r, id); if (!k.no && money && k.currency !== money) k.no = "price"; if (k.no) { no[k.no] = (no[k.no] ?? 0) + 1; return; } if (!k.key) return; money ||= k.currency; n.keys++; batch.push(k); }; let csv = csvReader(onRow), begun = false;
        const dec = new StringDecoder("utf8"), it = res.body[Symbol.asyncIterator](), first = await it.next(), chunk = first.value ? Buffer.from(first.value) : Buffer.alloc(0);
        async function* whole() { yield chunk; for (;;) { const x = await it.next(); if (x.done) return; yield Buffer.from(x.value); } }
        async function take(b) { bytes += b.length; if (bytes > MAX_BYTES) throw new Error("The feed is far bigger than expected."); const t = dec.write(b); if (!begun && t.trim()) { begun = true; if (t.trimStart()[0] === "{") csv = jsonReader(onRow); } csv.push(t); if (batch.length >= 500) save(); await new Promise(r => setImmediate(r)); }
        if (chunk[0] === 0x1f && chunk[1] === 0x8b) await pipeline(Readable.from(whole()), createGunzip(), async s => { for await (const b of s) await take(b); });
        else for await (const b of whole()) await take(b);
        csv.push(dec.end()); csv.finish(); save(); if (!n.rows) throw new Error("The feed came back empty.");
        log(`${STORES[id].name}, ${feed.feed_name || feed.feed_id}: ${n.keys} keys out of ${n.rows} products`);
        return { gen: g, currency: money || "USD", name: feed.feed_name || "", imported: feed.last_imported || "", at: now(), rows: n.rows, keys: n.keys, skipped: no, columns: csv.head ?? [] };
    }
    /** Looks at Awin's list of feeds, notes which stores have accepted us, and reads the ones that are on: the feeds for
     *  every region we know, when they have something new. */
    async function refresh({ force = false } = {}) {
        if (busy || !key) return; busy = true; tried = now(); let warm = false;
        try {
            const feeds = await feedList(key);
            for (const id of ids) {
                const st = STORES[id], mine = feeds.filter(f => f.advertiser_id === st.advertiser), joined = mine.filter(f => !f.membership_status || /^(active|joined)$/i.test(f.membership_status));
                note(id, { joined: joined.length > 0 }); if (!on(id)) continue;
                const l = lists(id), use = {}, need = new Map(); let bad = "";
                for (const x of wanted()) { const f = feedFor(joined, x); if (f) { use[x] = f.feed_id; need.set(f.feed_id, f); } }
                if (!need.size) bad = "Awin doesn't list a feed from this store for you yet.";
                l.use = use;
                for (const [fid, f] of need) {
                    if (!force && l.feeds[fid]?.gen && l.feeds[fid].imported && l.feeds[fid].imported === f.last_imported) { l.feeds[fid].seen = now(); continue; }
                    try { l.feeds[fid] = { ...(await read(id, f, fid === use.US)), seen: now() }; db.setMeta(`keyshops:lists:${id}`, JSON.stringify(l)); best.clear(); note(id, { at: now(), error: "" }); }
                    catch (err) { bad = `${f.feed_name || fid}: ${hide(err.message)}`; log(`${st.name}, ${bad}`); }
                }
                if (need.size) for (const fid of Object.keys(l.feeds)) if (!need.has(fid)) delete l.feeds[fid];
                db.setMeta(`keyshops:lists:${id}`, JSON.stringify(l)); note(id, { at: now(), error: bad });
            }
            await file.keep(active()); warm = true;
        } catch (err) { const e = hide(err.message); for (const id of ids) if (on(id)) note(id, { at: now(), error: e }); log(e); }
        finally { busy = false; }
        // have the lists ready for the regions members use, so nobody waits for the first one
        if (warm) void ahead();
    }
    // the list to use for a region: its own, or US dollars when the store has none for it. Old ones don't count
    const listOf = (id, region) => { if (!on(id)) return null; const l = lists(id), ok = f => f && f.keys > 0 && now() - f.seen < FRESH ? f : null; return ok(l.feeds[l.use[region]]) ?? ok(l.feeds[l.use.US]) ?? Object.values(l.feeds).find(ok) ?? null; };
    const live = id => Boolean(listOf(id, "US")), here = (region, only = "") => new Map(ids.filter(id => !only || id === only).map(id => listOf(id, region)).filter(Boolean).map(f => [f.gen, f.currency]));

    const linkOf = k => { if (!k.link) return k.url; const [loc, q] = k.link.split("|"), u = new URL(k.url); return `${u.origin}${loc}${u.pathname}${q ? "?" + q : ""}`; };
    const priced = async (k, from, currency) => { if (from === currency) return k.price; const usd = await fx.toUsd(k.price, from), x = usd === null ? null : await fx.fromUsd(usd, currency); return x === null ? null : Math.round(x * 100) / 100; };
    const card = async (k, on, currency, region = "US") => ({ id: k.id, store: STORES[k.store]?.name ?? k.store, official: Boolean(STORES[k.store]?.official), title: k.title, platform: PLATFORMS[k.platform] ?? k.platform, region: REGIONS_OF[k.region] ?? k.region, everywhere: k.region === "global", image: k.image, price: await priced(k, on.get(k.gen), currency), about: on.get(k.gen) !== currency, url: `/out/key/${k.id}?r=${region}` });
    async function search(q, { platform = "", regions = null, region = "US", currency = "USD", page = 0, store = "" } = {}) {
        const on = here(region, store), rows = file.search([...on.keys()], wordsOf(q).slice(0, 8), nameKey(q), { platform, regions, limit: 25, offset: page * 24 });
        return { items: (await Promise.all(rows.slice(0, 24).map(k => card(k, on, currency, region)))).filter(x => x.price !== null), more: rows.length > 24 };
    }
    /** A cheaper Steam key for this exact game, or null. `price` is the best official price: a key that doesn't beat it isn't worth the risk. */
    async function find(title, price, { region = "US", currency = "USD", store = "", platform = "steam", everywhere = false } = {}) {
        try {
            if (!(price > 0)) return null; const on = here(region, store), all = (await Promise.all(file.find([...on.keys()], nameKey(title), { platform, regions: worksIn(region, everywhere) }).map(k => card(k, on, currency, region)))).filter(c => c.price !== null).sort((a, b) => a.price - b.price);
            return all[0] && (price === Infinity || all[0].price < price * 0.95) ? { ...all[0], was: price } : null;
        } catch { return null; }
    }
    /** Every partner store's cheapest Steam key for exactly this game that works in this region, for the store comparison on its page. */
    async function offers(title, { region = "US", currency = "USD" } = {}) {
        try {
            const on = here(region), all = (await Promise.all(file.find([...on.keys()], nameKey(title), { regions: worksIn(region).filter(x => x !== "check") }).map(k => card(k, on, currency, region)))).filter(c => c.price !== null).sort((a, b) => a.price - b.price);
            return all.filter((c, i) => all.findIndex(x => x.store === c.store) === i);
        } catch { return []; }
    }
    /** Real savings: popular games whose key costs less than every official store does today. Checked against the official prices, not the
     *  store's own "was" price. Kept for three hours for each region. */
    const best = new Map(), making = new Map(), failed = new Map();
    let round = 0;
    // one region at a time with a pause between, because the price service only takes so many questions
    async function ahead() {
        for (const region of db.keyshopUsed().filter(x => Object.hasOwn(MONEY, x))) {
            const o = { region, currency: MONEY[region] }, had = best.get(nameOf(o)) ?? saved(nameOf(o)); if (had?.list.length && now() - had.at < 2 * 3600_000) continue;
            await rebuild(o).catch(() => {}); await new Promise(r => { setTimeout(r, 20_000).unref?.(); });
        }
    }
    const breathe = () => new Promise(r => setImmediate(r)), nameOf = ({ region = "US", store = "", platform = "steam", everywhere = false }) => [region, store, platform, everywhere].join(":");
    // the plain list for each region is kept through restarts, so the first visitor after one doesn't wait
    const saved = name => { try { const x = JSON.parse(db.getMeta(`keyshops:deals:${name}`) || "null"); return x?.list?.length ? x : null; } catch { return null; } };
    const plain = o => !o.store && !o.everywhere && (o.platform ?? "steam") === "steam";
    function rebuild(o) {
        const name = nameOf(o); if (making.has(name)) return making.get(name); const mine = round;
        if (now() - (failed.get(name) ?? -Infinity) < 60_000) return Promise.reject(new Error("The price service is busy.")); // it said no a moment ago
        const job = build(o).then(list => { if (mine === round) { if (best.size > 150) best.clear(); const x = { at: now(), list }; best.set(name, x); if (plain(o) && list.length) db.setMeta(`keyshops:deals:${name}`, JSON.stringify(x)); } failed.delete(name); return list; }, err => { failed.set(name, now()); throw err; }).finally(() => { if (making.get(name) === job) making.delete(name); });
        making.set(name, job); return job;
    }
    /** Today's deals. An older list is shown while a new one is made. */
    async function deals(o = {}) {
        if (!itad) return []; const name = nameOf(o); let hit = best.get(name); if (!hit && plain(o) && (hit = saved(name))) best.set(name, hit);
        if (hit && now() - hit.at < (hit.list.length ? 24 * 3600_000 : 10 * 60_000)) { if (now() - hit.at > 3 * 3600_000) rebuild(o).catch(() => {}); return hit.list; }
        return rebuild(o);
    }
    // turning a store on or off starts every list over
    const forget = () => { round++; best.clear(); making.clear(); failed.clear(); for (const x of Object.keys(MONEY)) if (db.getMeta(`keyshops:deals:${nameOf({ region: x })}`)) db.setMeta(`keyshops:deals:${nameOf({ region: x })}`, ""); };
    async function build({ region = "US", currency = "USD", store = "", platform = "steam", everywhere = false } = {}) {
        const console = CONSOLES.has(platform);
        const games = new Map(), want = new Map(); for (const g of db.keyshopWanted(1500)) { games.set(g.id, g.title); want.set(g.id, g.n); } for (const g of await itad.getDealsPool({ country: region, pages: 3 }).catch(() => [])) games.set(g.id, g.title);
        const g = [...here(region, store).keys()], opt = { platform, regions: worksIn(region, everywhere) }, has = []; let n = 0;
        for (const x of games) { if (++n % 20 === 0) await breathe(); if (file.find(g, nameKey(x[1]), opt).length && has.push(x) >= 400) break; } if (!has.length) return [];
        // nobody we ask knows console prices, so there's nothing to beat: the most wanted games, as they are
        if (console) { const list = []; for (const [id, title] of has.slice(0, 120)) { const k = await find(title, Infinity, { region, currency, store, platform, everywhere }); if (k) list.push({ ...k, was: null, title, game: id, currency }); if (++n % 20 === 0) await breathe(); } return list; }
        const prices = await itad.getPrices(has.map(([id]) => id), region), list = [];
        for (const [id, title] of has) { if (++n % 20 === 0) await breathe(); const s = summarize(prices.get(id), {}); if (!(s?.best?.price > 0)) continue; const k = await find(title, s.best.price, { region, currency: s.currency || currency, store, platform, everywhere }); if (k && k.was - k.price >= 1) list.push({ ...k, title, game: id, shop: s.best.shop, currency: s.currency || currency, off: Math.round((1 - k.price / k.was) * 100) }); }
        // money saved counts most, then how many people want the game, so a 40 cent key nobody asked for isn't on top
        const score = k => (k.was - k.price) * (1 + Math.log2(1 + (want.get(k.game) ?? 0))) * (0.5 + k.off / 200); list.sort((a, b) => score(b) - score(a)); return list.slice(0, 120);
    }
    /** Where a click goes: the store's page for that key, through Awin. */
    const byId = (id, region = "US") => file.byId([...here(region).keys()], id);
    function go(id, region = "US") {
        const k = byId(id, region) ?? byId(id); if (!k) return null; const m = `keyshops:go:${k.store}`;
        db.setMeta(m, String((Number(db.getMeta(m)) || 0) + 1));
        return `https://www.awin1.com/cread.php?${new URLSearchParams({ awinmid: STORES[k.store].advertiser, awinaffid: PUBLISHER, clickref: "keyshop", ued: linkOf(k) })}`;
    }
    return {
        find, offers, search, deals, go, refresh, setKey, byId, open: () => ids.some(live),
        /** What prices a region sees: its own, or converted from another currency. */
        coin: (region, currency) => { const c = [...new Set(here(region).values())]; return { own: c.length > 0 && c.every(x => x === currency), from: c.find(x => x !== currency) ?? null }; },
        stores: () => ids.filter(live).map(id => ({ id, name: STORES[id].name, official: STORES[id].official })),
        // with nothing on, it still looks at Awin's list now and then, to see who has said yes
        tick: () => { if (now() - tried > EVERY || (now() - tried > 9 * 60_000 && ids.some(id => on(id) && wanted().some(x => !lists(id).use[x])))) return refresh(); }, // a region someone just picked doesn't wait
        set(id, v) { if (!Object.hasOwn(STORES, id)) return; db.setMeta(`keyshops:on:${id}`, v ? "1" : "0"); forget(); if (v) void refresh(); },
        state: () => ({ ready: Boolean(key), busy, stores: ids.map(id => ({ id, name: STORES[id].name, official: STORES[id].official, on: on(id), live: live(id), info: info(id), feeds: Object.values(lists(id).feeds).map(f => ({ name: f.name, currency: f.currency, at: f.at, rows: f.rows, keys: f.keys, skipped: f.skipped, columns: f.columns, regions: Object.entries(lists(id).use).filter(([, v]) => lists(id).feeds[v] === undefined ? false : lists(id).feeds[v].gen === f.gen).map(([k]) => k) })), clicks: Number(db.getMeta(`keyshops:go:${id}`)) || 0 })) })
    };
}
