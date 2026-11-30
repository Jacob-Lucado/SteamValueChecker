import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { BUMP_EVERY, BUMP_GO, createBump } from "../src/bump.js";
import { createShop } from "../src/shop.js";

function harness({ listed = () => true } = {}) {
    const db = openDb(":memory:"), posts = [];
    let t = 5_000_000;
    const shop = createShop({ db, discord: {}, now: () => t });
    const bumps = createBump({ db, isListed: listed, reward: (g, u) => shop.bumpReward(g, u), post: async (c, p) => { posts.push([c, p]); }, guildName: () => "Game Junkies", publicUrl: "https://svc.example", now: () => t });
    return { db, shop, bumps, posts, tick: ms => { t += ms; }, now: () => t };
}

test("a bump puts the server on top, then waits an hour", () => {
    const { db, bumps, tick } = harness();
    const r = bumps.bump("g", "u1", "c1");
    assert.equal(r.total, 1); assert.equal(r.points, 0, "no shop, no points");
    assert.throws(() => bumps.bump("g", "u2", "c1"), /again in 60 minutes/);
    tick(BUMP_EVERY - 90_000);
    assert.throws(() => bumps.bump("g", "u2", "c1"), /again in 2 minutes/);
    tick(90_000);
    assert.equal(bumps.bump("g", "u2", null).total, 2);
    assert.equal(db.getBump("g").channel_id, "c1", "a dashboard bump keeps the channel for the reminder");
    const card = bumps.bumpedCard({ server: "Game Junkies", userId: "u2", points: 5, total: 2, nextAt: 9_000_000 });
    assert.match(card.embeds[0].description, /svc\.example\/communities/);
    assert.ok(card.embeds[0].fields.some(f => f.value === "+5 shop points"));
    assert.deepEqual(card.allowedMentions, { parse: [] }, "the bumper's name shows without pinging them");
});

test("a server that isn't in the directory can't be bumped", () => {
    const { bumps } = harness({ listed: () => false });
    assert.throws(() => bumps.bump("g", "u1", "c1"), /isn't in the community directory/);
});

test("with the shop on, a bump pays the bumper", () => {
    const { db, shop, bumps } = harness();
    shop.save("g", { on: true, bump_win: 7 });
    assert.equal(bumps.bump("g", "u1", "c1").points, 7);
    assert.equal(db.wallet("g", "u1").balance, 7);
    shop.save("g", { bump_win: 0 });
    assert.equal(shop.settings("g").bump_win, 0, "managers can turn the reward off");
});

test("when the hour is up the bot says so once, with a button", async () => {
    const { bumps, posts, tick } = harness();
    bumps.bump("g", "u1", "c1");
    assert.equal(await bumps.remind(), 0, "not yet");
    tick(BUMP_EVERY);
    assert.equal(await bumps.remind(), 1);
    assert.equal(posts[0][0], "c1"); assert.equal(posts[0][1].components[0].components[0].custom_id, BUMP_GO);
    assert.match(posts[0][1].embeds[0].description, /Game Junkies/);
    tick(60_000);
    assert.equal(await bumps.remind(), 0, "only once per bump");
});
