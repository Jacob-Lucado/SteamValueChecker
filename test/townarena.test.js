import test from "node:test";
import assert from "node:assert/strict";
import { ARENA, payOf, waveOf } from "../public/town/arenadata.js";
import { MOBS } from "../public/town/gear.js";
import { makeArena } from "../src/townarena.js";
test("every wave is made of monsters that exist, with a big one every five", () => { for (let n = 1; n < 60; n++) for (const [k, c] of waveOf(n, 4)) assert.ok(MOBS[k] && c >= 1 && c <= 9, `${n} ${k} ${c}`); assert.equal(waveOf(5)[0][0], "king"); assert.equal(waveOf(10)[0][0], "emberking"); assert.ok(payOf(5) > payOf(4)); });
test("a fight starts from the sand, pays for each wave cleared and keeps the record", () => {
  const meta = new Map(), got = [], said = [], A = makeArena({ emit: (T, m) => said.push(m.text), send: (p, m) => got.push(m), spawn: (T, m) => { m.hp = 10; m.st = 0; T.mobs.push(m); }, progress() {}, addCredits: () => 5, addXp() {}, give() {}, db: { getMeta: k => meta.get(k), setMeta: (k, v) => meta.set(k, v) } });
  const p = { id: "1", name: "Ada", x: ARENA.x + 60, y: 10, z: ARENA.z }, T = { gid: "9", mid: 1, mobs: [], sandY: 10, players: new Map([["1", p]]) }; A.start(T, p, 0); assert.ok(!T.arena); p.x = ARENA.x; A.start(T, p, 0); assert.ok(T.arena);
  A.tick(T, 5000); assert.equal(T.arena.wave, 1); assert.ok(T.mobs.length); T.mobs[0].x += 90; A.tick(T, 5100); assert.ok(Math.hypot(T.mobs[0].x - ARENA.x, T.mobs[0].z - ARENA.z) <= ARENA.r + 0.01); for (const m of T.mobs) m.st = 3; A.tick(T, 5200); assert.equal(got.filter(m => m.t === "paid").length, 1); A.tick(T, 13000); assert.equal(T.arena.wave, 2);
  p.dead = true; A.tick(T, 13100); A.tick(T, 20000); assert.equal(T.arena, null); assert.equal(T.mobs.length, 0); assert.deepEqual(JSON.parse(meta.get("townarena:9")), { n: 1, who: "Ada" });
});
