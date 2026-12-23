import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { openDb } from "../src/db.js";
import { createKeyShops, nameKey, readRow } from "../src/keyshops.js";

const row = (slug, more = {}) => ({ merchant_deep_link: `https://key4games.com/product/${slug}/`, product_name: "Game", product_type: "Key", in_stock: "1", search_price: "8.00", currency: "GBP", ...more });

test("only a global Steam key the store calls a key gets through", () => {
    assert.equal(nameKey("Baldur's Gate™ 3"), nameKey("baldurs-gate-3")); assert.equal(nameKey("Ratchet & Clank"), nameKey("ratchet-and-clank"));
    const ok = readRow(row("baldurs-gate-3-steam-global-p55")); assert.deepEqual([ok.id, ok.key, ok.price, ok.currency], ["55", "baldursgate3", 8, "GBP"]);
    assert.equal(readRow(row("x-steam-global-p1", { product_type: "Account" })).no, "account"); assert.equal(readRow(row("x-steam-global-p1", { custom_3: "Steam Account", product_type: "Key" })).no, "account");
    assert.equal(readRow(row("x-steam-gift-global-p1")).no, "other"); assert.equal(readRow(row("x-steam-europe-p1")).no, "other"); assert.equal(readRow(row("x-steam-global-p1", { product_type: "Games" })).no, "unsure");
    assert.equal(readRow(row("x-steam-global-p1", { in_stock: "0" })).no, "stock"); assert.equal(readRow({ ...row("x"), merchant_deep_link: "https://evil.test/product/x-steam-global-p1/" }).no, "link");
});

test("the feed is read, a cheaper key is offered, and it's gone when switched off", async () => {
    const db = openDb(":memory:"), key = "secretkey123"; let t = Date.now(), dead = false;
    const csv = (rows, cols) => [cols.join(","), ...rows.map(r => cols.map(c => `"${String(r[c] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const cols = ["merchant_deep_link", "product_name", "description", "product_type", "in_stock", "search_price", "currency"];
    const feed = csv([row("hades-ii-steam-global-p7", { description: 'Says "hi",\nneeds a Steam account' }), row("hades-ii-steam-global-p8", { search_price: "6.00" }), row("other-steam-global-p9", { product_type: "Account" })], cols);
    const list = `Advertiser ID,Feed ID,Last Imported,URL\n131686,118916,2026-12-22,https://productdata.awin.com/datafeed/download/apikey/${key}/fid/118916/\n`;
    const fetchImpl = async u => { if (dead) throw new Error("no answer from " + u); return new Response(u.includes("/list/") ? list : gzipSync(feed)); };
    const fx = { toUsd: async (n, c) => c === "GBP" ? n * 1.25 : n, fromUsd: async n => n };
    const k = createKeyShops({ db, fx, key, origin: "https://svc.test", fetchImpl, now: () => t });
    assert.equal(await k.find("Hades II", 29.99), null);
    db.setMeta("keyshops:on", "1"); const r = await k.refresh(); assert.deepEqual([r.rows, r.keys, r.skipped.account], [3, 2, 1]);
    const hit = await k.find("Hades II", 29.99, "USD", "bot"); assert.deepEqual([hit.price, hit.url], [7.5, "https://svc.test/out/key/8?from=bot"]);
    assert.equal(await k.find("Hades II", 7.5), null, "it has to beat the official price"); assert.equal(await k.find("Hades", 29.99), null, "another game's key is never offered");
    const go = new URL(k.go("8", "bot")); assert.deepEqual([go.hostname, go.searchParams.get("awinmid"), go.searchParams.get("ued")], ["www.awin1.com", "131686", "https://key4games.com/product/hades-ii-steam-global-p8/"]); assert.equal(k.state().clicks.bot, 1); assert.equal(k.go("999"), null);
    dead = true; await k.refresh({ force: true }); assert.ok(k.state().info.error && !k.state().info.error.includes(key), "the key never shows in an error"); assert.ok(await k.find("Hades II", 29.99), "one failed try keeps the list");
    t += 40 * 3600_000; assert.equal(await k.find("Hades II", 29.99), null, "an old price isn't shown");
    k.set(false); assert.equal(k.go("8"), null);
});
