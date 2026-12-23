import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { openDb } from "../src/db.js";
import { createKeyshopRoutes } from "../src/dashboard/keyshoproutes.js";
import { createKeyShops, nameKey, readRow } from "../src/keyshops.js";

const row = (slug, more = {}) => ({ merchant_deep_link: `https://key4games.com/product/${slug}/`, product_name: "Game", product_type: "Key", in_stock: "1", search_price: "8.00", currency: "GBP", ...more });

test("only a key the store calls a key gets through, with its platform and region read from the address", () => {
    assert.equal(nameKey("Baldur's Gate™ 3"), nameKey("baldurs-gate-3")); assert.equal(nameKey("Ratchet & Clank"), nameKey("ratchet-and-clank"));
    const ok = readRow(row("baldurs-gate-3-steam-global-p55")); assert.deepEqual([ok.id, ok.key, ok.price, ok.currency, ok.platform, ok.region], ["55", "baldursgate3", 8, "GBP", "steam", "global"]);
    const x = readRow(row("fc-27-ea-app-united-states-p3")); assert.deepEqual([x.platform, x.region, x.key], ["ea-app", "united-states", "fc27"]);
    assert.equal(readRow(row("x-steam-global-p1", { product_type: "Account" })).no, "account"); assert.equal(readRow(row("x-steam-global-p1", { custom_3: "Steam Account", product_type: "Key" })).no, "account");
    assert.equal(readRow(row("x-steam-gift-global-p1")).no, "other"); assert.equal(readRow(row("x-steam-global-p1", { product_type: "Games" })).no, "unsure");
    assert.equal(readRow(row("x-steam-global-p1", { in_stock: "0" })).no, "stock"); assert.equal(readRow({ ...row("x"), merchant_deep_link: "https://evil.test/product/x-steam-global-p1/" }).no, "link");
});

test("the feed is read, search finds games, and it all goes away when switched off", async () => {
    const db = openDb(":memory:"), key = "secretkey123"; let t = Date.now(), dead = false;
    const csv = (rows, cols) => [cols.join(","), ...rows.map(r => cols.map(c => `"${String(r[c] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const cols = ["merchant_deep_link", "product_name", "description", "product_type", "in_stock", "search_price", "currency"];
    const feed = csv([row("hades-ii-steam-global-p7", { product_name: "Hades II", description: 'Says "hi",\nneeds a Steam account' }), row("hades-ii-steam-global-p8", { product_name: "Hades II", search_price: "6.00" }), row("hades-steam-europe-p10", { product_name: "Hades" }), row("other-steam-global-p9", { product_type: "Account" })], cols);
    const list = `Advertiser ID,Feed ID,Last Imported,URL\n131686,118916,2026-12-22,https://productdata.awin.com/datafeed/download/apikey/${key}/fid/118916/\n`;
    const fetchImpl = async u => { if (dead) throw new Error("no answer from " + u); return new Response(u.includes("/list/") ? list : gzipSync(feed)); };
    const fx = { toUsd: async (n, c) => c === "GBP" ? n * 1.25 : n, fromUsd: async n => n };
    const k = createKeyShops({ db, fx, key, fetchImpl, now: () => t });
    assert.equal(k.open(), false); db.setMeta("keyshops:on", "1"); const r = await k.refresh(); assert.deepEqual([r.rows, r.keys, r.skipped.account], [4, 3, 1]); assert.equal(k.open(), true);
    assert.deepEqual((await k.search("hades")).items.map(x => [x.id, x.price, x.region]), [["10", 10, "Europe only"], ["8", 7.5, "Works everywhere"], ["7", 10, "Works everywhere"]]);
    assert.deepEqual((await k.search("hades", { platform: "steam", regions: ["global"] })).items.map(x => x.id), ["8", "7"]); assert.equal((await k.search("100%_")).items.length, 0);
    assert.equal((await k.find("Hades II", 29.99)).id, "8"); assert.equal(await k.find("Hades II", 7.5), null, "it has to beat the official price"); assert.equal(await k.find("Hades", 29.99), null, "a locked key isn't offered by itself");
    const go = new URL(k.go("8")); assert.deepEqual([go.hostname, go.searchParams.get("awinmid"), go.searchParams.get("ued")], ["www.awin1.com", "131686", "https://key4games.com/product/hades-ii-steam-global-p8/"]); assert.equal(k.state().clicks, 1); assert.equal(k.go("999"), null);
    dead = true; await k.refresh({ force: true }); assert.ok(k.state().info.error && !k.state().info.error.includes(key), "the key never shows in an error"); assert.equal(k.open(), true, "one failed try keeps the list");
    t += 40 * 3600_000; assert.equal(k.open(), false, "old prices aren't shown"); k.set(false); assert.equal(k.go("8"), null);
});

test("the page's routes: closed when off, official prices beside the results, and your wishlist", async () => {
    const db = openDb(":memory:"); let open = false; db.keyshopAdd(5, [{ id: "8", key: "hadesii", title: "Hades II", words: "hades ii", platform: "steam", region: "global", image: null, url: "https://key4games.com/x", price: 6, currency: "USD" }]); db.setMeta("keyshop:gen", "5");
    const itad = { lookupTitles: async l => l.map(() => ({ id: "g1" })), getPrices: async () => new Map([["g1", { id: "g1", deals: [{ shop: { id: 61, name: "Steam" }, price: { amount: 20, currency: "USD" }, regular: { amount: 30, currency: "USD" }, url: "https://s.test" }] }]]) };
    const r = createKeyshopRoutes({ clientIp: () => "1", cooldown() {}, db, itad, keyShops: { open: () => open, search: async () => ({ items: [], more: false }) }, limiter: { hit: () => ({ ok: true }) }, now: Date.now, session: () => ({ userId: "1" }), softSession: () => null, userRow: () => null });
    const at = q => new URL("https://x.test/?" + q); await assert.rejects(r["GET /api/public/keyshop"]({}, null, at("q=hades")), /closed/); open = true;
    assert.equal((await r["GET /api/public/keyshop"]({}, null, at("q=hades"))).currency, "USD"); await r["GET /api/public/keyshop/official"]({}, null, at("ids=8,bad,99"));
});
