import test from "node:test";
import assert from "node:assert/strict";
import "../src/town.js";
import { height, homeAt, homeSide, I, sideOf } from "../public/town/land.js";
import { DEEP, DUNE, GIANTS, LOTS, ROCKS, SUNK, airy, city, falls, firm, giantAt, towers, wreckAt } from "../public/town/bigplan.js";
import { PLANETS, X_MAX, byId, landing, layout, planetAt, planetHeight, sizeOf } from "../public/town/planets.js";
import { addSolid, dropSolid } from "../public/town/solid.js";
import { makeFoes } from "../src/townfoes.js";

test("planets don't overlap, and everything sits inside the world", () => {
  const L = [...PLANETS].sort((a, b) => a.x - b.x); for (let i = 1; i < L.length; i++) assert.ok(L[i].x - L[i - 1].x > sizeOf(L[i]).R + sizeOf(L[i - 1]).R, `${L[i - 1].id} and ${L[i].id}`);
  for (const P of PLANETS) { assert.ok(P.x + sizeOf(P).R < X_MAX, P.id); const [x, y, z] = landing(P); assert.equal(planetAt(x), P); assert.ok(y > (P.sea ?? P.lava ?? P.ice ?? 0), `${P.id}'s landing spot is dry`); assert.ok(Math.abs(planetHeight(x + 5, z) - planetHeight(x - 5, z)) < 1.5, `${P.id}'s landing spot is level`); for (const o of layout(P).items) assert.ok(!P.clear_?.(o[1] - P.x, o[3]), `${o[0]} growing in the street on ${P.id}`); }
});
test("a planet's mostly walkable, and has mountains too", () => {
  for (const id of ["pebble", "spore", "dune", "titan"]) { const P = byId(id), E = sizeOf(P).edge; let flat = 0, n = 0, top = 0; for (let u = -E; u < E; u += 12) for (let v = -E; v < E; v += 12) { if (Math.hypot(u, v) > E) continue; const h = planetHeight(P.x + u, v); n++; top = Math.max(top, h); if (Math.hypot(planetHeight(P.x + u + 3, v) - h, planetHeight(P.x + u, v + 3) - h) / 3 < 0.45) flat++; } assert.ok(flat / n > 0.45, `${id}: ${flat / n}`); assert.ok(top > 90, `${id}: ${top}`); }
});
test("giants always end up back where they started, and towers fall and get back up", () => {
  GIANTS.forEach((g, n) => { const a = giantAt(n, 1000), b = giantAt(n, 1000 + g.lap); assert.ok(Math.hypot(a.u - b.u, a.v - b.v) < 1, g.id); }); const L = towers(); assert.ok(L.length > 400); const hit = falls().findIndex(f => f.length); let up = 0, down = 0; for (let t = 0; t < 1200; t += 5) wreckAt(hit, t) ? down++ : up++; assert.ok(up && down);
  for (const b of L) for (const o of L) if (b.i < o.i) assert.ok(Math.abs(b.u - o.u) >= b.w + o.w || Math.abs(b.v - o.v) >= b.d + o.d, "two towers in one place");
});
test("the port's buildings don't stand in each other", () => { const L = city(); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const [, a, x, z, , , w, d] = L[i], [, b, u, v, , , e, f] = L[j]; assert.ok(Math.abs(x - u) >= w + e - 0.2 || Math.abs(z - v) >= d + f - 0.2, `${a} at ${x},${z} and ${b} at ${u},${v}`); } });

const rig = (dim, x, z, y) => { const said = [], hits = [], p = { id: "1", x, y: y ?? height(x, z), z, yaw: 0, dim, seen: 9e15, hp: 100, sp: 0 }, T = { players: new Map([["1", p]]), mobs: [], mid: 1, pieces: new Map() }, F = makeFoes({ emit: (_, m) => said.push(m), send() {}, hurt: (_, q, n) => { hits.push(n); return null; }, floorAt: (a, b) => height(a, b), nightAt: () => false, give() {}, addCredits: () => 0, progress() {}, modes: () => ({ joined() {}, addXp() {} }) }); return { T, F, p, said, hits }; };
test("a sandworm comes up under somebody on the sand, and never through rock", () => {
  const P = byId("dune"); const spot = [80, 90]; assert.ok(!firm(...spot)); const R = rig(DUNE, P.x + spot[0], spot[1]); R.F.spawn(R.T, { i: 1, k: "sandworm", den: 1, r: 40, dim: DUNE, hx: P.x + 100, hz: 120, hy: null, tint: 0 }); let now = Date.now(); const real = Date.now; Date.now = () => now; try {
    for (let i = 0; i < 400; i++) { now += 100; R.F.step(R.T, now, 0.1); const m = R.T.mobs[0]; if (m.st === 10) assert.ok(!ROCKS.some(([a, b, r]) => Math.hypot(m.x - P.x - a, m.z - b) < r), "it's in the rock"); } assert.ok(R.said.some(m => m.e === "rise"), "it came up"); assert.ok(R.hits.length, "and hit"); } finally { Date.now = real; }
});
test("what swims stays in the water and out of the stations", () => {
  const P = byId("deep"), R = rig(DEEP, P.x + 150, 240, P.sea - 8); for (const [i, k] of ["jaw", "snatcher", "mothercurrent"].entries()) R.F.spawn(R.T, { i: i + 1, k, den: i, r: 120, dim: DEEP, hx: P.x + 130, hz: 200, hy: null, tint: 0 }); let now = Date.now(); const real = Date.now; Date.now = () => now; try { for (let i = 0; i < 900; i++) { now += 100; R.F.step(R.T, now, 0.1); for (const m of R.T.mobs) { assert.ok(m.y < P.sea, `${m.k} jumped out`); assert.ok(m.y > planetHeight(m.x, m.z), `${m.k} is in the seabed`); assert.ok(!SUNK.some(([a, b]) => airy(m.x - P.x, m.y, m.z, (u, v) => planetHeight(P.x + u, v)) && a + b), `${m.k} is in a station`); } } assert.ok(R.hits.length); } finally { Date.now = real; }
});
test("a monster outside a building stays outside it", () => {
  const P = byId("spore"); let x = P.x + 40, z = 20; const y = planetHeight(x, z), W = [[-6, -6, 6, -5.6], [-6, 5.6, 6, 6], [5.6, -6, 6, 6], [-6, -6, -5.6, -1.5], [-6, 1.5, -5.6, 6]].map(([a, b, c, d]) => ({ t: 0, x0: x + a, x1: x + c, z0: z + b, z1: z + d, y0: y - 2, y1: y + 4 })), roof = { t: 0, x0: x - 6, x1: x + 6, z0: z - 6, z1: z + 6, y0: y + 4, y1: y + 4.4 }; for (const o of [...W, roof]) addSolid(o, o.x0, o.z0, o.x1, o.z1);
  const R = rig(P.dim, x, z, y); for (let i = 0; i < 6; i++) R.F.spawn(R.T, { i: i + 1, k: "slime", den: 1, r: 14, dim: P.dim, hx: x - 14, hz: z, hy: null, tint: 0 }); let now = Date.now(); const real = Date.now; Date.now = () => now; try { for (let i = 0; i < 500; i++) { now += 100; R.F.step(R.T, now, 0.1); for (const m of R.T.mobs) assert.ok(!(Math.abs(m.x - x) < 5.5 && Math.abs(m.z - z) < 5.5), "it got in"); } } finally { Date.now = real; for (const o of [...W, roof]) dropSolid(o); }
});
test("there's land to claim on the quiet planets, level and dry", () => { const L = I.homes.map((h, k) => [h, k]).filter(([h]) => h[3] === 2); assert.equal(L.length, Object.values(LOTS).flat().length); for (const [[x, z, y], k] of L) { assert.equal(homeSide(k), 2); const P = planetAt(x); assert.equal(sideOf(P.dim), 2); const [a, b, c] = homeAt(k); assert.equal(c, y); for (const [u, v] of [[1, 1], [19, 1], [1, 19], [19, 19]]) assert.ok(Math.abs(planetHeight(a + u, b + v) - y) < 0.6, `${P.id} ${x - P.x},${z}: ${planetHeight(a + u, b + v)} and ${y}`); } });
