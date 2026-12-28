import test from "node:test";
import assert from "node:assert/strict";
import { makeBadges } from "../src/townbadges.js";
import { BADGES } from "../public/town/badgelist.js";
const setup = () => { const M = new Map(), money = { a: 1000 }, sent = [], db = { getMeta: k => M.get(k) ?? null, setMeta: (k, v) => M.set(k, v) }, B = makeBadges({ db, credits: id => money[id] ?? 0, addCredits: (id, n) => (money[id] = (money[id] ?? 0) + n), send: (p, m) => sent.push(m), emit: () => {}, ownerId: "own", main: "100000" }), T = { gid: "100000", players: new Map([["a", { id: "a", lv: 12 }], ["own", { id: "own" }]]) }; return { B, T, money, sent, a: T.players.get("a"), own: T.players.get("own") }; };
test("badges are earned, bought once, and only three show", () => {
    const { B, T, money, a } = setup(); B.check(T, a, { places: 13, chat: 1 }, null, true, Date.parse("2028-05-01")); assert.deepEqual(B.has("a").sort(), ["hello", "lv10", "places13"]);
    B.act(T, a, { do: "buy", id: "cat" }); assert.equal(money.a, 1000 - BADGES.cat.price); B.act(T, a, { do: "buy", id: "cat" }); assert.equal(money.a, 1000 - BADGES.cat.price); B.act(T, a, { do: "buy", id: "galaxy" }); assert.ok(!B.has("a").includes("galaxy")); B.act(T, a, { do: "buy", id: "playtester" }); assert.ok(!B.has("a").includes("playtester"));
    B.act(T, a, { do: "show", ids: ["cat", "hello", "lv10", "places13", "maker"] }); assert.deepEqual(B.shown("a", T.gid), ["cat", "hello", "lv10"]);
});
test("only the owner gets the owner's badge", () => { const { B, T, a, own } = setup(); B.check(T, a, {}, null, true); B.check(T, own, {}, null, true); assert.ok(!B.has("a").includes("maker")); assert.ok(B.has("own").includes("maker")); });
test("a badge an island makes only shows on that island, and its picture has to be ours", () => {
    const { B, T, a } = setup(), I = { gid: "5", players: new Map([["a", a]]) }, r = B.make(I, "x", { name: "Local", image: "https://evil.example/x.gif", price: 0 }); assert.equal(r.b.image, undefined); B.give(I, "a", r.b.id); assert.deepEqual(B.shown("a", "5"), [r.b.id]); assert.deepEqual(B.shown("a", T.gid), []); assert.equal(B.drop(T, r.b.id, false), null); assert.ok(B.drop(I, r.b.id, false));
});
test("the postcard badge and quest ask for every postcard there is", async () => {
    const { CARDS } = await import("../public/town/gear.js"), { readFileSync } = await import("node:fs"); assert.equal(BADGES.cards28.n ?? BADGES.cards28.goal, CARDS.length); assert.match(readFileSync("src/town.js", "utf8"), new RegExp(`Collect all ${CARDS.length} postcards", goal: ${CARDS.length},`));
});
