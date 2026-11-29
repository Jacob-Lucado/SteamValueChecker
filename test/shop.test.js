import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createVault } from "../src/vault.js";
import { createShop, parseCodes, shopEmbed } from "../src/shop.js";

function harness({ vault = true } = {}) {
    const db = openDb(":memory:"), dms = [], roles = [], notes = [];
    let roleFails = false;
    const shop = createShop({ db, vault: vault ? createVault("shop-test-secret-123456") : null, discord: {
        dm: async (u, p) => dms.push([u, p]), addRole: async (g, u, r) => { if (roleFails) throw new Error("Missing Permissions"); roles.push([g, u, r]); }, notify: async (g, p) => notes.push(p)
    } });
    return { db, shop, dms, roles, notes, failRoles: () => { roleFails = true; } };
}

test("XP turns into points only once a server opens its shop, and the remainder carries over", () => {
    const { db, shop } = harness();
    db.addXp("g", "u", 95);
    assert.equal(db.wallet("g", "u").balance, 0, "closed shop: no points");
    shop.save("g", { on: true, rate: 10 });
    db.addXp("g", "u", 25); db.addXp("g", "u", 7);
    assert.deepEqual([db.wallet("g", "u").balance, db.wallet("g", "u").xp_pool], [3, 2]);
    db.addXp("g", "u", -50);
    assert.equal(db.wallet("g", "u").balance, 3, "losing XP doesn't take points");
});

test("keys: encrypted at rest, one per buyer, never twice, and points come back when they run out", async () => {
    const { db, shop, dms } = harness();
    shop.save("g", { on: true });
    assert.deepEqual(parseCodes("Hades | AAAA-BBBB\nCCCC-DDDD\nAAAA-BBBB\n"), ["AAAA-BBBB", "CCCC-DDDD"]);
    const it = shop.addItem("g", { kind: "key", title: "Hades", price: 50, codes: "AAAA-BBBB\nCCCC-DDDD" });
    assert.ok(!JSON.stringify(db.shopItems("g")).includes("AAAA"), "codes aren't in item rows");
    await assert.rejects(shop.buy("g", "amy", it.id), /You need 50 points and have 0/);
    shop.grant("g", "amy", 120); shop.grant("g", "ben", 60); shop.grant("g", "cat", 60);
    const a = await shop.buy("g", "amy", it.id);
    assert.equal(a.code, "AAAA-BBBB"); assert.match(dms[0][1].embeds[0].description, /AAAA-BBBB/);
    assert.equal(db.wallet("g", "amy").balance, 70);
    assert.equal((await shop.buy("g", "ben", it.id)).code, "CCCC-DDDD");
    await assert.rejects(shop.buy("g", "cat", it.id), /sold out/);
    assert.equal(db.wallet("g", "cat").balance, 60, "nothing taken for a sold-out item");
    assert.equal(shop.myCode("g", "amy", a.order.id), "AAAA-BBBB");
    assert.throws(() => shop.myCode("g", "ben", a.order.id), /isn't one of your keys/);
    shop.restock("g", it.id, "EEEE");
    assert.equal(db.shopItem(it.id).codes_left, 1);
});

test("roles are given at once and refunded if Discord says no; custom items wait for a manager", async () => {
    const { db, shop, roles, notes, failRoles } = harness();
    shop.save("g", { on: true });
    const role = shop.addItem("g", { kind: "role", title: "VIP", price: 10, roleId: "123456789012345678", stock: 2 });
    const custom = shop.addItem("g", { kind: "custom", title: "Pick the next game night", price: 5 });
    shop.grant("g", "u", 100);
    await shop.buy("g", "u", role.id);
    assert.deepEqual(roles, [["g", "u", "123456789012345678"]]);
    assert.equal(db.shopItem(role.id).stock, 1);
    failRoles();
    await assert.rejects(shop.buy("g", "u", role.id), /points are back/);
    assert.equal(db.wallet("g", "u").balance, 90); assert.equal(db.shopItem(role.id).stock, 1, "stock restored");
    const c = await shop.buy("g", "u", custom.id);
    assert.equal(c.order.status, "pending"); assert.match(notes[0].embeds[0].description, /Pick the next game night/);
    assert.equal(shop.deliver("g", c.order.id).status, "delivered");
    assert.throws(() => shop.deliver("g", c.order.id), /isn't waiting/);
});

test("guard rails: closed shop, no vault for keys, item limits, grants can't go below zero", async () => {
    const { shop } = harness({ vault: false });
    const it = shop.addItem("g", { kind: "custom", title: "Thing", price: 5 });
    await assert.rejects(shop.buy("g", "u", it.id), /isn't open/);
    assert.throws(() => shop.addItem("g", { kind: "key", title: "x", price: 5, codes: "A" }), /KEY_ENCRYPTION_SECRET/);
    assert.throws(() => shop.addItem("g", { kind: "role", title: "x", price: 5, roleId: "nope" }), /Pick the role/);
    assert.throws(() => shop.addItem("g", { kind: "custom", title: "x", price: 0 }), /at least 1 point/);
    assert.throws(() => shop.grant("g", "u", -5), /below zero/);
    assert.equal(shop.award("g", "u", "Won"), 0, "no prize while the shop is closed");
    shop.save("g", { on: true, tourney_win: 75 });
    assert.equal(shop.award("g", "u", "Won the cup"), 75);
    const card = shopEmbed(shop.view("g", "u"));
    assert.match(card.embeds[0].fields[0].value, /75/); assert.equal(card.components[0].components[0].type, 3);
});
