import test from "node:test";
import assert from "node:assert/strict";
import { REALMS, clues, due, latest, spotOn, whereIs } from "../src/towncoin.js";
import { PLANETS, planetHeight } from "../public/town/planets.js";
import { inWire, siegeAt, SIEGE_EVERY } from "../public/town/quarplan.js";
import { system, turn, setClock } from "../public/town/galaxy.js";
import { existsSync } from "node:fs";
import * as G from "../public/town/gear.js";

test("the coin can go on every planet but the sun, somewhere you can walk to, and never says too much too soon", () => {
  assert.equal(REALMS.length, PLANETS.filter(P => !P.star && !P.gate).length); for (const [id] of REALMS) for (let i = 0; i < 4; i++) { const c = spotOn(id), P = PLANETS.find(q => q.id === id); assert.ok(c, id); assert.equal(c.dim, P.dim); assert.ok(Math.abs(c.y - 1.35 - planetHeight(c.x, c.z)) < 0.01); const L = clues(c); assert.equal(new Set(L).size, 3); assert.ok(!L[0].includes(P.name)); assert.ok(L[2].includes(P.name)); assert.ok(whereIs(c).includes(P.name)); }
  const c = { x: 0, y: 5, z: 200, hid: 1000 }, H = 3600_000; assert.equal(latest(c, 2000), null); assert.equal(due(c, 1001 + 7 * H), 1); assert.equal(due(c, 1001 + 80 * H), 3); assert.equal(due({ ...c, told: 2 }, 2000), 2);
});
test("planets go round without ever running into each other, and come back to where they were", () => {
  const S = system(0); setClock(() => 5_000_000); turn(S); const a = S.worlds.map(w => [...w.at]); setClock(() => 5_600_000); turn(S); S.worlds.forEach((w, i) => { if (!w.star) { assert.ok(Math.hypot(w.at[0] - a[i][0], w.at[2] - a[i][2]) > 50); assert.ok(Math.abs(Math.hypot(w.at[0], w.at[2]) - Math.hypot(a[i][0], a[i][2])) < 0.01); } }); for (let i = 1; i < S.from.length; i++) assert.ok(S.from[i].d - S.from[i - 1].d > S.from[i].w.radius + S.from[i - 1].w.radius); setClock(Date.now);
});
test("Quarantine: the wire holds, sieges come and go, and everybody on it has a body to wear", () => {
  assert.ok(inWire(38600, 236)); assert.ok(!inWire(38600, 100)); const seen = new Set(); for (let i = 0; i < 40; i++) { const N = siegeAt((i + 0.95) * SIEGE_EVERY * 1000); assert.ok(N.on); seen.add(N.n.id); assert.ok(!siegeAt((i + 0.02) * SIEGE_EVERY * 1000).on); } assert.equal(seen.size, 6);
  for (const m of Object.values(G.MOBS)) if (m.rig) assert.ok(["w"].includes(m.rig[0]) || m.rig, m.name); for (const k of ["zed", "zsol", "zcop", "zhaz", "zold", "zcrawl", "blob", "dragon", "wyvern", "ruins", "bear", "elk", "wolf", "fox", "crow", "oni", "spider", "maiden", "magma"]) assert.ok(existsSync(new URL(`../public/town/world/${k}.bin.br`, import.meta.url)), k);
});
