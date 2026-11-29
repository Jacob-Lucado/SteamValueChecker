import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createSplitService, parseGames, shares, tally } from "../src/bundlesplit.js";

test("games parse from commas or lines, and shares always add up to the price", () => {
    assert.deepEqual(parseGames("Hades, Celeste\nhades; Inside"), ["Hades", "Celeste", "Inside"]);
    assert.throws(() => parseGames("Just one"), /at least two/);
    const s = shares(10, [{ weight: 1 }, { weight: 1 }, { weight: 1 }]);
    assert.equal(Math.round(s.reduce((a, b) => a + b, 0) * 100), 1000);
    assert.deepEqual(shares(12, [{ weight: 30 }, { weight: 10 }]), [9, 3]);
});

function harness() {
    const db = openDb(":memory:"), posts = [], edits = [], dms = [];
    const itad = { lookupTitles: async t => t.map(x => ({ title: x, id: x === "Unknown" ? null : "id-" + x })), getPrices: async ids => new Map(ids.map(id => [id, { deals: [{ regular: { amount: id === "id-Big" ? 60 : 20 } }] }])) };
    const discord = { post: async (c, p) => { posts.push(p); return { id: "m" }; }, edit: async (c, m, p) => edits.push(p), dm: async (u, p) => dms.push([u, p]) };
    return { db, posts, edits, dms, svc: createSplitService({ db, itad, discord, publicUrl: "https://svc.example" }) };
}

test("a split: claims, the buyer keeps what's left, marking it bought messages everyone their share", async () => {
    const { db, svc, posts, dms } = harness();
    const s = await svc.create({ guildId: "g", channelId: "c", buyerId: "buyer", title: "Humble Choice", price: 12, games: "Big, Small, Unknown" });
    assert.match(posts[0].embeds[0].title, /Humble Choice/);
    const v0 = svc.view(s.id, "x");
    assert.deepEqual(v0.games.map(g => g.share), [6, 2, 4], "weighted by regular price, unknown counts as an average game");
    await assert.rejects(svc.claim(s.id, "buyer", [0]), /You're the buyer/);
    assert.deepEqual((await svc.claim(s.id, "amy", [0])).got, ["Big"]);
    await assert.rejects(svc.claim(s.id, "ben", [0]), /beat you to it/);
    await svc.claim(s.id, "ben", [1]);
    await assert.rejects(svc.bought(s.id, "amy"), /Only the buyer/);
    const t = await svc.bought(s.id, "buyer");
    assert.deepEqual(t.people.map(p => [p.id, p.owe]), [["amy", 6], ["ben", 2], ["buyer", 4]]);
    assert.deepEqual(dms.map(d => d[0]).sort(), ["amy", "ben"]);
    await assert.rejects(svc.claim(s.id, "cat", [2]), /already bought/);
    await svc.paid(s.id, "amy");
    assert.equal(tally(db.getSplit(s.id), db.splitGames(s.id)).people.find(p => p.id === "amy").paid, true);
    await assert.rejects(svc.paid(s.id, "cat"), /don't owe/);
    await svc.close(s.id, "buyer");
    assert.equal(db.getSplit(s.id).status, "closed");
});

test("limits on the price, the link and open splits", async () => {
    const { svc } = harness();
    await assert.rejects(svc.create({ guildId: "g", channelId: "c", buyerId: "b", title: "x", price: 0, games: "a, b" }), /price/);
    await assert.rejects(svc.create({ guildId: "g", channelId: "c", buyerId: "b", title: "x", price: 5, games: "a, b", url: "http://x" }), /https/);
    for (let i = 0; i < 10; i++) await svc.create({ guildId: "g", channelId: "c", buyerId: "b", title: "x" + i, price: 5, games: "a, b" });
    await assert.rejects(svc.create({ guildId: "g", channelId: "c", buyerId: "b", title: "more", price: 5, games: "a, b" }), /10 open splits/);
});
