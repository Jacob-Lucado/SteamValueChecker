import test from "node:test";
import assert from "node:assert/strict";
import { makeWhy } from "../src/townwhy.js";
import { BITES, COOL, NIGHTS, NIGHT_EVERY, flareAt, nightAt, site } from "../public/town/farplan.js";
import { GIFTS, PRESS, SUIT, WHY, giftSpot, guideAt, heaps, nests, sparks, stones, suited } from "../public/town/purpose.js";
import { PLANETS, byId, layout, planetHeight, setWorld, sizeOf } from "../public/town/planets.js";
import { BIOMES, system } from "../public/town/galaxy.js";

const DIM = Object.fromEntries(PLANETS.map(P => [P.id, P.dim]));
function rig() {
  const P = { stats: {} }, sent = [], out = { credits: 0, hurt: 0, dragon: 0, spawned: 0, glass: 0, dust: 40, free: 0 }, p = { id: "1", name: "Pat", x: 0, y: 0, z: 0, hp: 100, sh: 0, dim: 0 }, T = { players: new Map([["1", p]]), mobs: [] };
  const why = makeWhy({ send: (_, m) => sent.push(m), emit() {}, person: () => P, give() {}, addCredits: (_, n) => out.credits += n, addXp() {}, progress() {}, tell() {}, hurt: (_, q, n) => { out.hurt += n; }, spawn: (_, k, x, z, dim, brought) => { out.spawned++; T.mobs.push({ k, brought, until: Infinity }); }, dragon: () => out.dragon++, feed: () => { P.food = 100; }, cosmos: { gain: (_, __, g) => { out.glass += g.glass ?? 0; out.dust += g.dust ?? 0; }, melt: () => 6, free: () => out.free++, wrecks: () => [], double: (_, __, win) => { out.dust = win ? out.dust * 2 : out.dust / 2; } } });
  const at = (id, [x, y, z]) => Object.assign(p, { dim: typeof id === "string" ? DIM[id] : id, x, y, z }), go = d => { p.whyT?.clear(); why.act(T, p, { t: "why", ...d }); }; return { P, p, T, why, sent, out, at, go, last: k => sent.filter(m => m.t === "why" && m[k] !== undefined).at(-1)?.[k] };
}
const spot = (P, [x, z]) => [x, planetHeight(x, z), z];

test("every planet round our sun has one thing to do, and doing it enough gives you something for good", () => {
  const { p, T, why, out, at, go, last, P } = rig(); assert.deepEqual(Object.keys(WHY).sort(), PLANETS.filter(q => !q.calm || q.cake).map(q => q.id).sort());
  { const [x, , z] = [47000, 0, 20]; at("pebble", spot(null, [x + 30, z])); go({ do: "leap", d: 30, x, z }); assert.ok(why.has(T, p, "pebble")); go({ do: "leap", d: 200, x, z }); assert.equal(T.why.leap[1], 30, "a jump further than you went doesn't count"); }
  for (let i = 0; i < 3; i++) { at("cinder", nests()[i % nests().length]); go({ do: "egg", i: i % nests().length }); assert.ok(p.egg); at("cinder", spot(null, guideAt(byId("cinder")))); go({ do: "hatch" }); } assert.equal(out.dragon, 1); assert.ok(why.has(T, p, "cinder"));
  for (let k = 0; k < 3; k++) { at("glimmer", stones()[0]); go({ do: "song" }); for (const i of last("song")) { at("glimmer", stones()[i + 1]); go({ do: "note", i }); } } assert.ok(why.has(T, p, "glimmer")); at("glimmer", stones()[0]); go({ do: "song" }); const bad = (last("song")[0] + 1) % 5; at("glimmer", stones()[bad + 1]); go({ do: "note", i: bad }); assert.equal(p.song.seq, null, "a wrong note ends it");
  at("spore", [33800, 45, 0]); go({ do: "chain", n: 4 }); assert.ok(!why.has(T, p, "spore")); go({ do: "chain", n: 8 }); assert.ok(why.has(T, p, "spore"));
  for (let i = 0; i < 40 && !why.has(T, p, "scrap"); i++) { at("scrap", heaps()[i % 10]); go({ do: "heap", i: i % 10 }); if (P.why.scrap >= PRESS) { at("scrap", spot(null, guideAt(byId("scrap")))); go({ do: "press" }); } } assert.ok(why.has(T, p, "scrap"));
  BITES.forEach((b, i) => { at("sugar", spot(null, [byId("sugar").x + b[1], b[2]])); go({ do: "bite", i }); go({ do: "bite", i }); }); assert.ok(why.has(T, p, "sugar")); assert.equal(P.why.n.sugar, 8, "the same bite twice counts once");
  assert.ok(suited(P.why), "three planets make a sunsuit"); assert.equal(Object.keys(SUIT).length, 3); sparks().slice(0, 10).forEach((q, i) => { at("sol", q); go({ do: "spark", i }); }); assert.ok(why.has(T, p, "sol"));
});
test("the bad nights come round in turn, and getting through one counts only if you were there for it", () => {
  const seen = new Set(); for (let i = 0; i < 7; i++) { const t = (i + 0.98) * NIGHT_EVERY * 1000; assert.ok(nightAt(t).on); seen.add(nightAt(t).n.id); } assert.equal(seen.size, NIGHTS.length);
  const { p, T, why, at, P, out } = rig(); at("hush", spot(null, [31400, 300])); let i = 0; while (nightAt((i + 0.99) * NIGHT_EVERY * 1000).n.id !== "siren") i++; const t0 = i * NIGHT_EVERY * 1000; for (let s = 1; s < NIGHT_EVERY + 4; s++) why.tick(T, t0 + s * 1000, 1); assert.equal(P.why.n.hush, 1); assert.ok(out.spawned > 3); assert.equal(T.mobs.length, 0, "what came with the night leaves with it");
  p.dead = true; for (let s = 1; s < NIGHT_EVERY + 4; s++) why.tick(T, t0 + (NIGHT_EVERY + s) * 1000, 1); assert.equal(P.why.n.hush, 1);
});
test("the sun cooks you in the open and not under a roof", () => {
  const { p, T, why, at, out } = rig(), S = byId("sol"), run = (s0, n) => { for (let s = 0; s < n; s++) why.tick(T, s0 + s * 1000, 1); }; let s0 = 0; while (flareAt(s0) !== 0 || flareAt(s0 - 1000) !== 2) s0 += 1000; at("sol", spot(null, [S.x + COOL[0][0], COOL[0][1]])); run(s0, 104); assert.equal(out.hurt, 0); at("sol", spot(null, [S.x + 30, 70])); run(s0, 104); assert.ok(out.hurt > 0);
});
test("every kind of world further out has something standing on it that does one thing a day", () => {
  assert.deepEqual(Object.keys(GIFTS).sort(), Object.keys(BIOMES).sort()); const left = new Set(Object.keys(GIFTS)); for (let s = 1; s < 400 && left.size; s++) for (const W of system(s).worlds) if (left.delete(W.biome)) { const Q = setWorld(0, W), r = rig(), q = giftSpot(Q); assert.ok(Math.hypot(q[0] - Q.x, q[2]) < 150); r.at(Q.dim, q); r.go({ do: "gift" }); assert.ok(r.last("gift"), W.biome); r.sent.length = 0; r.go({ do: "gift" }); assert.equal(r.last("gift"), undefined, "once a day"); setWorld(0, null); } assert.equal(left.size, 0);
});
test("what's been built stays on the planet and off the landing spot", () => {
  for (const id of ["hush", "scrap", "sugar", "sol"]) { const P = byId(id), { edge } = sizeOf(P), [u, v] = P.ship ?? [0, 112]; for (const q of [...site(id).L, ...site(id).P]) { assert.ok(Math.hypot(q[1], q[2]) < edge + 6, `${id} ${q[0]}`); assert.ok(Math.hypot(q[1] - u, q[2] - v) > 9, `${id} ${q[0]} is in the way`); assert.ok(q.every(n => typeof n !== "number" || Number.isFinite(n))); } assert.equal(layout(P).bits.length, 12); }
});
