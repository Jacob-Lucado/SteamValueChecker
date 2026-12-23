import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { openKeyshopFile } from "../src/keyshopfile.js";
import { createVault } from "../src/vault.js";
import { openDb } from "../src/db.js";
import { createKeyshopRoutes } from "../src/dashboard/keyshoproutes.js";
import { createKeyShops, feedFor, nameKey, readRow, worksIn } from "../src/keyshops.js";

const row = (slug, more = {}) => ({ merchant_deep_link: `https://key4games.com/product/${slug}/`, product_name: "Game", product_type: "Key", in_stock: "1", search_price: "8.00", currency: "GBP", ...more });

test("only a key the store calls a key gets through, with its platform and region read from the address", () => {
    assert.equal(nameKey("Baldur's Gate™ 3"), nameKey("baldurs-gate-3")); assert.equal(nameKey("Ratchet & Clank"), nameKey("ratchet-and-clank"));
    const ok = readRow(row("baldurs-gate-3-steam-global-p55")); assert.deepEqual([ok.id, ok.key, ok.price, ok.currency, ok.platform, ok.region], ["k4g-55", "baldursgate3", 8, "GBP", "steam", "global"]);
    const x = readRow(row("fc-27-ea-app-united-states-p3")); assert.deepEqual([x.platform, x.region, x.key], ["ea-app", "united-states", "fc27"]);
    assert.equal(readRow(row("x-steam-global-p1", { product_type: "Account" })).no, "account"); assert.equal(readRow(row("x-steam-global-p1", { custom_3: "Steam Account", product_type: "Key" })).no, "account");
    const cj = readRow({ merchant_deep_link: "https://www.cjs-cdkeys.com/products/Hades-II.html?x=1", merchant_product_id: "A-9", product_name: "Hades II (PC) Steam Key", in_stock: "1", search_price: "9.50", currency: "USD" }, "cjs"); assert.deepEqual([cj.id, cj.key, cj.platform, cj.region, cj.url], ["cjs-A9", "hadesii", "steam", "check", "https://www.cjs-cdkeys.com/products/Hades-II.html"]);
    assert.equal(readRow(row("x-steam-gift-global-p1")).no, "other"); assert.equal(readRow(row("x-steam-global-p1", { product_type: "Games" })).no, "unsure");
    assert.equal(readRow(row("x-steam-global-p1", { in_stock: "0" })).no, "stock"); assert.equal(readRow({ ...row("x"), merchant_deep_link: "https://evil.test/product/x-steam-global-p1/" }).no, "link");
});

test("each store has its own switch: feeds are read, deals beat official prices, and it all goes away when switched off", async () => {
    const db = openDb(":memory:"), file = openKeyshopFile(":memory:"), key = "0123456789abcdef0123456789abcdef"; let t = Date.now(), dead = false, cjs = "Pending"; const wait = async f => { for (let i = 0; i < 200 && !f(); i++) await new Promise(r => setTimeout(r, 10)); };
    const cols = ["merchant_deep_link", "merchant_product_id", "product_name", "description", "product_type", "in_stock", "search_price", "currency"], csv = rows => [cols.join(","), ...rows.map(r => cols.map(c => `"${String(r[c] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const feed = csv([row("hades-ii-steam-global-p7", { product_name: "Hades II", description: 'Says "hi",\nneeds a Steam account' }), row("hades-ii-steam-global-p8", { product_name: "Hades II", search_price: "6.00" }), row("hades-steam-europe-p10", { product_name: "Hades" }), row("other-steam-global-p9", { product_type: "Account" })]);
    const feedDe = csv([row("hades-ii-steam-global-p8", { merchant_deep_link: "https://key4games.com/de/product/hades-ii-steam-global-p8/?currency=EUR&utm_source=awin", product_name: "Hades II", search_price: "7.10", currency: "EUR" })]);
    const feed2 = JSON.stringify({ merchant_deep_link: "https://www.cjs-cdkeys.com/p/1", merchant_product_id: "1", product_name: "Hades II Steam Key Global", in_stock: "1", search_price: "5.00", currency: "USD" });
    const list = () => `Advertiser ID,Membership Status,Feed ID,Feed Name,Last Imported,URL\n131686,active,118916,Key4Games United Kingdom GBP,2026-12-22,https://productdata.awin.com/datafeed/download/apikey/${key}/fid/118916/\n131686,active,1,Key4Games Germany EUR,2026-12-22,https://productdata.awin.com/datafeed/download/apikey/${key}/fid/1/\n30149,${cjs},77,CJS,2026-12-22,https://productdata.awin.com/datafeed/download/apikey/${key}/fid/77/\n`;
    const fetchImpl = async u => { if (dead) throw new Error("no answer from " + u); return new Response(u.includes("feedList") ? list() : gzipSync(u.includes("/77/") ? feed2 : u.includes("/fid/1/") ? feedDe : feed)); };
    const fx = { toUsd: async (n, c) => c === "GBP" ? n * 1.25 : n, fromUsd: async n => n };
    const deal = (price, id) => ({ id, deals: [{ shop: { id: 61, name: "Steam" }, price: { amount: price, currency: "USD" }, regular: { amount: 30, currency: "USD" }, url: "https://s.test" }] });
    const itad = { getDealsPool: async () => [{ id: "g1", title: "Hades II" }, { id: "g2", title: "Nothing" }], getPrices: async ids => new Map(ids.map(id => [id, deal(20, id)])) };
    const vault = createVault("a-long-enough-secret"), k = createKeyShops({ db, file, fx, itad, vault, fetchImpl, now: () => t }), st = id => k.state().stores.find(x => x.id === id);
    await assert.rejects(k.setKey("hello"), /no feed key/); assert.equal(k.state().ready, false); await k.setKey(`https://ui.awin.com/productdata-darwin-download/publisher/3164574/${key}/1/feedList`); assert.equal(k.state().ready, true); assert.ok(!db.getMeta("keyshops:key").includes(key), "kept encrypted"); assert.equal(createKeyShops({ db, file, fx, vault }).state().ready, true, "still there after a restart");
    assert.equal(k.open(), false); await k.refresh(); assert.equal(st("cjs").info.joined, false); assert.equal(st("k4g").info.joined, true); assert.equal(k.open(), false, "being accepted doesn't switch anything on");
    k.set("k4g", true); await wait(() => k.open()); await wait(() => !k.state().busy); const r = st("k4g").feeds.find(x => x.currency === "GBP"); assert.deepEqual([r.rows, r.keys, r.skipped.account, r.currency], [4, 3, 1, "GBP"]); assert.equal(st("k4g").feeds.length, 2, "one list for each feed, not for each region");
    assert.deepEqual((await k.search("hades")).items.map(x => [x.id, x.price, x.region]), [["k4g-10", 10, "Europe only"], ["k4g-8", 7.5, "Works everywhere"], ["k4g-7", 10, "Works everywhere"]]); assert.equal((await k.search("100%_")).items.length, 0);
    assert.deepEqual((await k.deals({ platform: "gog" })), [], "the platform counts for deals too"); assert.equal(worksIn("DE").includes("europe"), true); assert.equal(worksIn("US").includes("europe"), false); assert.deepEqual(worksIn("DE", true), ["global"]);
    const d = await k.deals(); assert.deepEqual(d.map(x => [x.id, x.price, x.was, x.shop, x.off, x.store]), [["k4g-8", 7.5, 20, "Steam", 63, "Key4Games"]]);
    assert.equal(await k.find("Hades II", 7.5), null, "it has to beat the official price"); assert.equal(await k.find("Hades", 29.99), null, "a locked key isn't offered by itself");
    const go = new URL(k.go("k4g-8")); assert.deepEqual([go.searchParams.get("awinmid"), go.searchParams.get("ued")], ["131686", "https://key4games.com/product/hades-ii-steam-global-p8/"]); assert.equal(st("k4g").clicks, 1); assert.equal(k.go("k4g-999"), null);
    // Germany has a feed of its own: euro prices, and a link to the store's euro page
    const de = (await k.search("hades ii", { region: "DE", currency: "EUR" })).items; assert.deepEqual(de.map(x => [x.id, x.price, x.about]), [["k4g-8", 7.1, false]]); assert.deepEqual(k.coin("DE", "EUR"), { own: true, from: null }); assert.deepEqual(k.coin("US", "USD"), { own: false, from: "GBP" });
    assert.equal(new URL(k.go("k4g-8", "DE")).searchParams.get("ued"), "https://key4games.com/de/product/hades-ii-steam-global-p8/?currency=EUR"); assert.equal((await k.search("hades ii")).items.length, 2, "everyone else still sees their own");
    cjs = "Active"; await wait(() => !k.state().busy); k.set("cjs", true); await wait(() => st("cjs").live); assert.deepEqual(k.stores().map(x => x.id), ["k4g", "cjs"]); assert.equal((await k.deals())[0].id, "cjs-1", "the cheapest store wins"); assert.equal(new URL(k.go("cjs-1")).searchParams.get("awinmid"), "30149"); assert.equal((await k.deals({ store: "k4g" }))[0].id, "k4g-8");
    dead = true; await wait(() => !k.state().busy); await k.refresh({ force: true }); assert.ok(st("k4g").info.error && !JSON.stringify(k.state()).includes(key), "the key never shows in an error"); assert.equal(k.open(), true, "one failed try keeps the lists");
    k.set("cjs", false); assert.equal(k.go("cjs-1"), null); t += 40 * 3600_000; assert.equal(k.open(), false, "old prices aren't shown");
});

test("the page's routes: closed when off, then deals, search and official prices", async () => {
    let open = false; const itad = { lookupTitles: async l => l.map(() => ({ id: "g1" })), getPrices: async () => new Map([["g1", { id: "g1", deals: [{ shop: { id: 61, name: "Steam" }, price: { amount: 20, currency: "USD" }, regular: { amount: 30, currency: "USD" }, url: "https://s.test" }] }]]) };
    const keyShops = { open: () => open, search: async () => ({ items: [], more: false }), deals: async () => [{ id: "k4g-8" }], stores: () => [{ id: "k4g" }], coin: () => ({ own: true, from: null }), byId: id => id === "k4g-8" ? { id, platform: "steam", name_key: "hadesii", title: "Hades II" } : null };
    const r = createKeyshopRoutes({ clientIp: () => "1", cooldown() {}, itad, keyShops, limiter: { hit: () => ({ ok: true }) }, now: Date.now, session: () => ({ userId: "1" }), softSession: () => null, userRow: () => null });
    const at = q => new URL("https://x.test/?" + q); await assert.rejects(r["GET /api/public/keyshop"]({}, null, at("q=hades")), /closed/); open = true;
    assert.equal((await r["GET /api/public/keyshop"]({}, null, at("q=hades"))).currency, "USD"); assert.equal((await r["GET /api/public/keyshop/deals"]({}, null, at(""))).items.length, 1);
    assert.deepEqual((await r["GET /api/public/keyshop/official"]({}, null, at("ids=k4g-8,bad!,k4g-99"))).official, { "k4g-8": { id: "g1", price: 20, shop: "Steam", currency: "USD" } });
});

test("each region gets the store's own feed when there is one", () => {
    const f = ["Key4Games United Kingdom GBP", "Key4Games Poland PLN", "Key4Games USD", "Key4Games Austria EUR", "Key4Games Germany EUR"].map((feed_name, i) => ({ feed_name, feed_id: String(i) }));
    assert.deepEqual(["US", "GB", "PL", "DE", "BR", "CH"].map(x => feedFor(f, x).feed_id), ["2", "0", "1", "4", "2", "2"]); assert.equal(feedFor([], "US"), null);
});
