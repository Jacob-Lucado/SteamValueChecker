import test from "node:test";
import assert from "node:assert/strict";
import { makeTv, screenOf } from "../src/towntv.js";
import { cleanLook, CHARS } from "../public/town/wear.js";

const A = "aaaaaaaaaaa", B = "bbbbbbbbbbb", never = () => false;
function town(rules = {}) { const said = [], T = { players: new Map(), rules: { tv: true, plaza: false, ...rules } }; for (const [id, r] of [["1", 3], ["2", 0], ["3", 0]]) T.players.set(id, { id, r, name: `P${id}`, x: 0, z: 0 }); return { T, said, p: id => T.players.get(id), tv: makeTv({ send: (p, m) => said.push([p.id, m.text]), emit() {}, rank: (t, p) => p.r, fetcher: async () => ({ ok: true, status: 200, json: async () => ({ title: "Hi" }) }) }) }; }
test("the plaza is for staff until they open it, other screens aren't", async () => {
    const { T, tv, p, said } = town(); await tv.on(T, p("2"), { add: A, on: "plaza" }, never); assert.match(said[0][1], /staff/); await tv.on(T, p("2"), { add: A, on: "s1" }, never); assert.equal(tv.view(T).ch.s1.now.id, A);
    T.rules.plaza = true; await tv.on(T, p("2"), { add: B, on: "plaza" }, never); assert.equal(tv.view(T).ch.plaza.now.id, B); T.rules.tv = false; await tv.on(T, p("3"), { add: B, on: "s2" }, never); assert.equal(tv.view(T).ch.s2, undefined);
});
test("a staff video goes on every screen, and the others pick up where they were", async () => {
    const { T, tv, p } = town(); await tv.on(T, p("2"), { add: A, on: "s1" }, never); T.tvs.get("s1").at -= 30_000; await tv.on(T, p("2"), { add: B, all: true, on: "s1" }, never); assert.equal(tv.view(T).cast, null);
    await tv.on(T, p("1"), { add: B, all: true }, never); assert.equal(tv.view(T).cast.now.id, B); await tv.on(T, p("2"), { skip: true, ch: "cast" }, never); assert.ok(tv.view(T).cast); await tv.on(T, p("1"), { skip: true, ch: "cast" }, never); assert.equal(tv.view(T).cast, null); assert.ok(Math.abs(Date.now() - T.tvs.get("s1").at - 30_000) < 500);
});
test("screens are only ever real ones", () => { for (const k of ["s9", "x", "o1", "__proto__", "o99999_1", undefined]) assert.equal(screenOf(k), null); assert.ok(screenOf("o-12_40").own); });
test("the owner's character is only for the owner", () => { const l = { ...CHARS.lucado.look, suit: "lucado" }; assert.notEqual(cleanLook(l, new Set()).suit, "lucado"); assert.equal(cleanLook(l, new Set(["suit_lucado"])).suit, "lucado"); });
