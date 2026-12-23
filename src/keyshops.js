// Key shops: game keys from stores that aren't official sellers. They have a page of their own, apart from the real prices. Right now that's Key4Games, from the
// product feed it publishes on Awin. Off until the owner turns it on. Nothing here reaches "best price", alerts, deal posts or price history.
import { createGunzip, gunzipSync } from "node:zlib";
import { StringDecoder } from "node:string_decoder";

const PUBLISHER = "3164574", STORE = "Key4Games", ADVERTISER = "131686", FEED = "118916";
const FRESH = 36 * 3600_000, EVERY = 6 * 3600_000, MAX_BYTES = 700 * 1024 * 1024;

export const keyshopSchema = `
DROP TABLE IF EXISTS keyshop;
CREATE TABLE IF NOT EXISTS keyshop_items (
    gen      INTEGER NOT NULL,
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
CREATE INDEX IF NOT EXISTS keyshop_items_name ON keyshop_items(gen, name_key, price);
`;
export function keyshopStore({ db, run, get, all, getMeta }) {
    const gen = () => Number(getMeta("keyshop:gen")) || 0, COLS = "id, name_key, title, platform, region, image, url, price, currency";
    return {
        keyshopAdd(g, rows) {
            db.exec("BEGIN");
            try { for (const r of rows) run("INSERT OR REPLACE INTO keyshop_items (gen, id, name_key, title, words, platform, region, image, url, price, currency) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", g, r.id, r.key, r.title, r.words, r.platform, r.region, r.image, r.url, r.price, r.currency); db.exec("COMMIT"); }
            catch (err) { db.exec("ROLLBACK"); throw err; }
        },
        /** Drops every list but this one, so an old price can't linger. */
        keyshopKeep(g) { run("DELETE FROM keyshop_items WHERE gen <> ?", g); },
        /** The cheapest Steam key for exactly this game that works everywhere. */
        keyshopFind(key) { const r = get(`SELECT ${COLS} FROM keyshop_items WHERE gen = ? AND name_key = ? AND platform = 'steam' AND region = 'global' ORDER BY price LIMIT 1`, gen(), key); return r ? { ...r } : null; },
        keyshopById(id) { const r = get(`SELECT ${COLS} FROM keyshop_items WHERE gen = ? AND id = ?`, gen(), String(id)); return r ? { ...r } : null; },
        /** Every word has to be in the name. The game itself comes first, then names that start with it, then the rest. */
        keyshopSearch(q, { platform = "", regions = null, limit = 24, offset = 0 } = {}) {
            const w = wordsOf(q).slice(0, 8), key = nameKey(q); if (!w.length || !key) return [];
            const where = w.map(() => "words LIKE ?"), args = [gen(), ...w.map(x => `%${x}%`)];
            if (platform) { where.push("platform = ?"); args.push(platform); }
            if (regions) { where.push(`region IN (${regions.map(() => "?").join(",")})`); args.push(...regions); }
            return all(`SELECT ${COLS} FROM keyshop_items WHERE gen = ? AND ${where.join(" AND ")} ORDER BY CASE WHEN name_key = ? THEN 0 WHEN name_key LIKE ? THEN 1 ELSE 2 END, LENGTH(name_key), price LIMIT ? OFFSET ?`, ...args, key, key + "%", limit, offset).map(r => ({ ...r }));
        }
    };
}

export const PLATFORMS = { steam: "Steam", gog: "GOG", "ea-app": "EA app", "ubisoft-connect": "Ubisoft Connect", epic: "Epic Games", "epic-games": "Epic Games", "battle-net": "Battle.net", rockstar: "Rockstar", xbox: "Xbox", playstation: "PlayStation", nintendo: "Nintendo" };
export const REGIONS_OF = { global: "Works everywhere", "united-states": "United States only", "north-america": "North America only", americas: "Americas only", europe: "Europe only", "united-kingdom": "United Kingdom only", canada: "Canada only", australia: "Australia only" };
const SLUG = new RegExp(`^/product/([a-z0-9%_-]+?)-(${Object.keys(PLATFORMS).sort((a, b) => b.length - a.length).join("|")})-(${Object.keys(REGIONS_OF).join("|")})-p(\\d+)/?$`, "i");
const wordsOf = s => String(s ?? "").replace(/[™®©]/g, "").normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().replace(/&/g, " ").split(/[^a-z0-9]+/).filter(w => w && w !== "and");

/** One spelling for a game's name, from a title or from a web address: "Baldur's Gate 3" and "baldurs-gate-3" are the same. */
export const nameKey = s => wordsOf(s).join("");

// The kind of product is only believed when the store says so in one of these columns. A description talks about accounts either way.
const KIND = /^(product_type|merchant_category|merchant_product_category_path|merchant_product_(second|third)_category|category_name|category|specifications|keywords|condition|commission_group|promotional_text|product_short_description|custom_?label_?\d|custom_?\d|title|product_name)$/;
const NOT_A_KEY = /\b(accounts?|gifts?|altergift|vpn|rent(al)?|shared|offline|top.?ups?|gift.?cards?)\b/i;
const pick = (row, ...names) => { for (const n of names) if (row[n]) return row[n]; return ""; };

/** A feed row as a key we'd link to, or why not. Only a key in stock, for a platform and region we know, that the store itself calls a key. */
export function readRow(row) {
    const link = pick(row, "merchant_deep_link", "link", "product_url", "deep_link"); let u; try { u = new URL(link); } catch { return { no: "link" }; }
    if (u.protocol !== "https:" || !/^(www\.)?key4games\.com$/i.test(u.hostname)) return { no: "link" };
    const m = SLUG.exec(u.pathname); if (!m) return { no: "other" };
    const kind = Object.entries(row).filter(([k]) => KIND.test(k)).map(([, v]) => v).join(" | ");
    if (NOT_A_KEY.test(kind) || NOT_A_KEY.test(m[1].replace(/-/g, " "))) return { no: "account" };
    if (!/\bkeys?\b/i.test(kind.replace(/key4games/gi, ""))) return { no: "unsure" };
    const stock = pick(row, "in_stock", "availability", "stock_status").toLowerCase(); if (!/^(1|y|yes|true|in.?stock|available)$/.test(stock)) return { no: "stock" };
    const raw = pick(row, "search_price", "sale_price", "price", "store_price"), n = /(\d+(?:\.\d+)?)/.exec(raw.replace(/,(?=\d{3}\b)/g, "")), price = n ? Number(n[1]) : 0;
    const currency = (pick(row, "currency") || /\b[A-Z]{3}\b/.exec(raw)?.[0] || "").toUpperCase(); if (!(price > 0) || !/^[A-Z]{3}$/.test(currency)) return { no: "price" };
    const title = (pick(row, "product_name", "title") || m[1].replace(/-/g, " ")).slice(0, 160), img = pick(row, "merchant_image_url", "aw_image_url", "image_link", "large_image");
    return { id: m[4], key: nameKey(m[1].replace(/(-pc)?(-steam)?(-cd)?-key$/i, "")), title, words: [...new Set([...wordsOf(title), ...wordsOf(m[1])])].join(" "), platform: m[2].toLowerCase().replace("epic-games", "epic"), region: m[3].toLowerCase(), image: /^https:\/\/[^\s"']+$/.test(img) ? img.slice(0, 500) : null, url: `https://key4games.com${u.pathname}`, price, currency };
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

const awin = u => { try { const x = new URL(u); return x.protocol === "https:" && /(^|\.)awin\.com$/i.test(x.hostname) ? x.href : null; } catch { return null; } };

export function createKeyShops({ db, fx, key = "", fetchImpl = globalThis.fetch, now = () => Date.now(), log = () => {} }) {
    const on = () => db.getMeta("keyshops:on") === "1", hide = s => String(s ?? "").replaceAll(key || "\u0000", "…"); let busy = false, tried = 0;
    const info = () => { try { return JSON.parse(db.getMeta("keyshops:info") || "null"); } catch { return null; } };
    async function text(url) { const r = await fetchImpl(url, { signal: AbortSignal.timeout(60_000) }); if (!r.ok) throw new Error(`Awin answered ${r.status}.`); const b = Buffer.from(await r.arrayBuffer()); return (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString("utf8"); }

    /** Fetches the feed again when Awin has a newer one. */
    async function refresh({ force = false } = {}) {
        if (busy || !key) return null; busy = true; tried = now();
        try {
            let feed = null; const list = csvReader(r => { if (r.feed_id === FEED && r.advertiser_id === ADVERTISER) feed = r; }); list.push(await text(`https://productdata.awin.com/datafeed/list/apikey/${encodeURIComponent(key)}`)); list.finish();
            const url = awin(feed?.url); if (!url) throw new Error(`Feed ${FEED} isn't in your Awin feed list yet.`);
            const last = info(); if (!force && last?.imported && last.imported === feed.last_imported) { db.setMeta("keyshops:info", JSON.stringify({ ...last, at: now(), error: "" })); return last; }
            const res = await fetchImpl(url, { signal: AbortSignal.timeout(15 * 60_000) }); if (!res.ok || !res.body) throw new Error(`Awin answered ${res.status}.`);
            const gen = now(), n = { rows: 0, keys: 0 }, no = {}; let batch = [], bytes = 0, chunk = null;
            const save = () => { if (batch.length) db.keyshopAdd(gen, batch); batch = []; };
            const csv = csvReader(r => { n.rows++; const k = readRow(r); if (k.no) { no[k.no] = (no[k.no] ?? 0) + 1; return; } if (!k.key) return; n.keys++; batch.push(k); });
            const dec = new StringDecoder("utf8"); let src = res.body;
            const it = src[Symbol.asyncIterator](), first = await it.next(); chunk = first.value ? Buffer.from(first.value) : Buffer.alloc(0);
            async function* whole() { yield chunk; for (;;) { const x = await it.next(); if (x.done) return; yield Buffer.from(x.value); } }
            async function take(b) { bytes += b.length; if (bytes > MAX_BYTES) throw new Error("The feed is far bigger than expected."); csv.push(dec.write(b)); if (batch.length >= 500) save(); await new Promise(r => setImmediate(r)); }
            if (chunk[0] === 0x1f && chunk[1] === 0x8b) { const { Readable } = await import("node:stream"); const { pipeline } = await import("node:stream/promises"); await pipeline(Readable.from(whole()), createGunzip(), async s => { for await (const b of s) await take(b); }); }
            else for await (const b of whole()) await take(b);
            csv.push(dec.end()); csv.finish(); save();
            const out = { at: now(), feedAt: now(), imported: feed.last_imported || "", rows: n.rows, keys: n.keys, skipped: no, columns: csv.head ?? [], error: "" };
            if (!n.rows) throw new Error("The feed came back empty.");
            db.setMeta("keyshop:gen", String(gen)); db.keyshopKeep(gen); db.setMeta("keyshops:info", JSON.stringify(out)); log(`${n.keys} keys out of ${n.rows} products`); return out;
        } catch (err) { const e = hide(err.message); db.keyshopKeep(Number(db.getMeta("keyshop:gen")) || 0); db.setMeta("keyshops:info", JSON.stringify({ ...(info() ?? {}), at: now(), error: e })); log(e); return null; }
        finally { busy = false; }
    }
    const current = () => on() && now() - (Number(info()?.at) || 0) < FRESH && !(info()?.error && now() - (Number(info()?.feedAt) || 0) > FRESH);

    const priced = async (k, currency) => { const usd = await fx.toUsd(k.price, k.currency), here = usd === null ? null : await fx.fromUsd(usd, currency); return here === null ? null : Math.round(here * 100) / 100; };
    const card = async (k, currency) => ({ id: k.id, title: k.title, platform: PLATFORMS[k.platform] ?? k.platform, region: REGIONS_OF[k.region] ?? k.region, everywhere: k.region === "global", image: k.image, price: await priced(k, currency), url: `/out/key/${k.id}` });
    /** What the Key shop page shows for a search. */
    async function search(q, { platform = "", regions = null, currency = "USD", page = 0 } = {}) {
        if (!current()) return { items: [], more: false }; const rows = db.keyshopSearch(q, { platform, regions, limit: 25, offset: page * 24 });
        return { items: (await Promise.all(rows.slice(0, 24).map(k => card(k, currency)))).filter(x => x.price !== null), more: rows.length > 24 };
    }

    /** A cheaper Steam key for this exact game, or null. `price` is the best official price: a key that doesn't beat it isn't worth the risk. */
    async function find(title, price, currency = "USD") {
        try {
            if (!current() || !(price > 0)) return null; const k = db.keyshopFind(nameKey(title)); if (!k) return null;
            const c = await card(k, currency); return c.price === null || c.price >= price * 0.95 ? null : { ...c, official: price };
        } catch { return null; }
    }
    /** Where a click goes: the store's page for that key, through Awin. */
    function go(id) {
        const k = on() ? db.keyshopById(id) : null; if (!k) return null;
        db.setMeta("keyshopgo:site", String((Number(db.getMeta("keyshopgo:site")) || 0) + 1));
        return `https://www.awin1.com/cread.php?${new URLSearchParams({ awinmid: ADVERTISER, awinaffid: PUBLISHER, clickref: "keyshop", ued: k.url })}`;
    }
    return {
        find, search, go, refresh, on, open: () => current() && Number(info()?.keys) > 0, tick: () => { if (on() && now() - tried > EVERY) return refresh(); },
        set(v) { db.setMeta("keyshops:on", v ? "1" : "0"); if (v) void refresh(); },
        state: () => ({ on: on(), ready: Boolean(key), busy, info: info(), clicks: Number(db.getMeta("keyshopgo:site")) || 0 })
    };
}

