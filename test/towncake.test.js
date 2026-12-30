import assert from "node:assert/strict"; import { test } from "node:test";
import { makeCake } from "../src/towncake.js";
import { CORE_I, CRUMB, OBJS, SHOWN, addBite, strollAt } from "../public/town/crumbplan.js";
import { byId, planetHeight } from "../public/town/planets.js";
test("one person can eat the whole of Crumb, and then there's another one", () => {
  let won = 0; const got = [], P = byId("crumb"), T = { players: new Map() }, me = { id: "a", name: "Ann", dim: CRUMB, x: P.x, y: 40, z: 150, hp: 50 }; T.players.set("a", me); const people = {};
  const real = Date.now; let now = 1e12; Date.now = () => now; try {
    const C = makeCake({ send: (p, m) => got.push(m), emit() {}, person: () => people, addCredits: () => 0, addXp() {}, progress() {}, purpose: { done: () => won++ }, feed() {}, digAt: () => true, tell() {}, clean() {} }); C.tick(T, now); assert.ok(got.some(m => m.all));
    const eat = i => { const [k, u, v] = OBJS[i], q = ["cow", "sheep", "pig", "llama", "pug"].includes(k) ? strollAt(i, now) : { u, v }; me.x = P.x + q.u; me.z = q.v; me.y = planetHeight(me.x, me.z); now += 340; C.act(T, me, { do: "eat", i, b: [0, 1, 0] }); };
    eat(CORE_I); assert.equal(T.cake.eaten[CORE_I], undefined, "not before the town's gone"); me.x += 200; const n = got.length; C.act(T, me, { do: "eat", i: 0, b: [0, 1, 0] }); assert.equal(got.length, n, "too far away");
    let bites = 0; for (const i of OBJS.map((_, i) => i).filter(i => i !== CORE_I).sort((a, b) => a % 7 - b % 7)) while (!T.cake.gone.has(i)) { eat(i); assert.ok(++bites < 6000); } assert.ok(T.cake.last); while (!T.cake.back) eat(CORE_I); assert.equal(won, 1); assert.equal(me.hp, 100); C.act(T, me, { do: "eat", i: 1, b: ["x"] }); now += 60_000; C.tick(T, now); assert.equal(T.cake.gone.size, 0);
  } finally { Date.now = real; }
  const L = []; for (let i = 0; i < 80; i++) addBite(L, [i % 9, i % 5, i % 7, 0.5]); assert.equal(L.length, SHOWN);
});
