// Key shops: Steam keys from stores that aren't official sellers, kept apart from the real prices. Right now that's Key4Games, from the
// product feed it publishes on Awin. Off until the owner turns it on. Nothing here reaches "best price", alerts, deal posts or price history.
import { createGunzip, gunzipSync } from "node:zlib";
import { StringDecoder } from "node:string_decoder";

const PUBLISHER = "3164574", STORE = "Key4Games", ADVERTISER = "131686", FEED = "118916";
const FRESH = 36 * 3600_000, EVERY = 6 * 3600_000, MAX_BYTES = 700 * 1024 * 1024;

export const keyshopSchema = `
CREATE TABLE IF NOT EXISTS keyshop (
    gen      INTEGER NOT NULL,
    id       TEXT NOT NULL,
    name_key TEXT NOT NULL,
    url      TEXT NOT NULL,
    price    REAL NOT NULL,
    currency TEXT NOT NULL,
    PRIMARY KEY (gen, id)
);
CREATE INDEX IF NOT EXISTS keyshop_name ON keyshop(gen, name_key, price);
`;
export function keyshopStore({ db, run, get, getMeta }) {
    const gen = () => Number(getMeta("keyshop:gen")) || 0;
    return {
        keyshopAdd(g, rows) {
            db.exec("BEGIN");
            try { for (const r of rows) run("INSERT OR REPLACE INTO keyshop (gen, id, name_key, url, price, currency) VALUES (?, ?, ?, ?, ?, ?)", g, r.id, r.key, r.url, r.price, r.currency); db.exec("COMMIT"); }
            catch (err) { db.exec("ROLLBACK"); throw err; }
        },
        /** Drops every list but this one, so an old price can't linger. */
        keyshopKeep(g) { run("DELETE FROM keyshop WHERE gen <> ?", g); },
        keyshopFind(key) { const r = get("SELECT id, url, price, currency FROM keyshop WHERE gen = ? AND name_key = ? ORDER BY price LIMIT 1", gen(), key); return r ? { ...r } : null; },
        keyshopById(id) { const r = get("SELECT id, url, price, currency FROM keyshop WHERE gen = ? AND id = ?", gen(), String(id)); return r ? { ...r } : null; }
    };
}

/** One spelling for a game's name, from a title or from a web address: "Baldur's Gate 3" and "baldurs-gate-3" are the same. */
export const nameKey = s => String(s ?? "").replace(/[™®©]/g, "").normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().replace(/&/g, " ").split(/[^a-z0-9]+/).filter(w => w && w !== "and").join("");

// The kind of product is only believed when the store says so in one of these columns. A description talks about accounts either way.
const KIND = /^(product_type|merchant_category|merchant_product_category_path|merchant_product_(second|third)_category|category_name|category|specifications|keywords|condition|commission_group|promotional_text|product_short_description|custom_?label_?\d|custom_?\d|title|product_name)$/;
const NOT_A_KEY = /\b(accounts?|gifts?|altergift|vpn|rent(al)?|shared|offline|top.?ups?|gift.?cards?)\b/i;
const pick = (row, ...names) => { for (const n of names) if (row[n]) return row[n]; return ""; };

/** A feed row as a key we'd link to, or why not. Only a Steam key that works everywhere, is in stock, and is called a key by the store. */
export function readRow(row) {
    const link = pick(row, "merchant_deep_link", "link", "product_url", "deep_link"); let u; try { u = new URL(link); } catch { return { no: "link" }; }
    if (u.protocol !== "https:" || !/^(www\.)?key4games\.com$/i.test(u.hostname)) return { no: "link" };
    const m = /^\/product\/([a-z0-9%_-]+)-steam-global-p(\d+)\/?$/i.exec(u.pathname); if (!m) return { no: "other" };
    const kind = Object.entries(row).filter(([k]) => KIND.test(k)).map(([, v]) => v).join(" | ");
    if (NOT_A_KEY.test(kind) || NOT_A_KEY.test(m[1].replace(/-/g, " "))) return { no: "account" };
    if (!/\bkeys?\b/i.test(kind.replace(/key4games/gi, ""))) return { no: "unsure" };
    const stock = pick(row, "in_stock", "availability", "stock_status").toLowerCase(); if (!/^(1|y|yes|true|in.?stock|available)$/.test(stock)) return { no: "stock" };
    const raw = pick(row, "search_price", "sale_price", "price", "store_price"), n = /(\d+(?:\.\d+)?)/.exec(raw.replace(/,(?=\d{3}\b)/g, "")), price = n ? Number(n[1]) : 0;
    const currency = (pick(row, "currency") || /\b[A-Z]{3}\b/.exec(raw)?.[0] || "").toUpperCase(); if (!(price > 0) || !/^[A-Z]{3}$/.test(currency)) return { no: "price" };
    return { id: m[2], key: nameKey(m[1].replace(/(-pc)?(-steam)?(-cd)?-key$/i, "")), url: `https://key4games.com${u.pathname}`, price, currency };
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

export function createKeyShops({ db, fx, key = "", origin = "", fetchImpl = globalThis.fetch, now = () => Date.now(), log = () => {} }) {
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
            db.setMeta("keyshop:gen", String(gen)); db.keyshopKeep(gen); db.setMeta("keyshops:info", JSON.stringify(out)); log(`${n.keys} Steam keys out of ${n.rows} products`); return out;
        } catch (err) { const e = hide(err.message); db.keyshopKeep(Number(db.getMeta("keyshop:gen")) || 0); db.setMeta("keyshops:info", JSON.stringify({ ...(info() ?? {}), at: now(), error: e })); log(e); return null; }
        finally { busy = false; }
    }
    const current = () => on() && now() - (Number(info()?.at) || 0) < FRESH && !(info()?.error && now() - (Number(info()?.feedAt) || 0) > FRESH);

    /** A cheaper key for this game, or null. `price` is the best official price: a key that doesn't beat it isn't worth the risk. */
    async function find(title, price, currency = "USD", from = "site") {
        try {
            if (!current() || !(price > 0)) return null; const k = db.keyshopFind(nameKey(title)); if (!k) return null;
            const usd = await fx.toUsd(k.price, k.currency), here = usd === null ? null : await fx.fromUsd(usd, currency); if (here === null || here >= price * 0.95) return null;
            return { store: STORE, price: Math.round(here * 100) / 100, currency, url: `${origin}/out/key/${k.id}?from=${from}` };
        } catch { return null; }
    }
    /** Where a click goes: the store's page for that key, through Awin. */
    function go(id, from) {
        const k = on() ? db.keyshopById(id) : null; if (!k) return null;
        const f = from === "bot" ? "bot" : "site"; db.setMeta(`keyshopgo:${f}`, String((Number(db.getMeta(`keyshopgo:${f}`)) || 0) + 1));
        return `https://www.awin1.com/cread.php?${new URLSearchParams({ awinmid: ADVERTISER, awinaffid: PUBLISHER, clickref: `keyshop-${f}`, ued: k.url })}`;
    }
    return {
        find, go, refresh, on, tick: () => { if (on() && now() - tried > EVERY) return refresh(); },
        set(v) { db.setMeta("keyshops:on", v ? "1" : "0"); if (v) void refresh(); },
        state: () => ({ on: on(), ready: Boolean(key), busy, info: info(), clicks: { site: Number(db.getMeta("keyshopgo:site")) || 0, bot: Number(db.getMeta("keyshopgo:bot")) || 0 } })
    };
}

export const KEYSHOP_NOTE = "Not an official store. The key may stop working, and help comes from the store, not the publisher.";
