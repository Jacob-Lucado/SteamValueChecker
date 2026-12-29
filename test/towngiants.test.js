import test from "node:test";
import assert from "node:assert/strict";
import "../src/town.js";
import { makeGiants } from "../src/towngiants.js";
import { BLOCK, GIANTS, GUN, GUNS, LIE, TITAN, giantAt, lying, towers, wreckAt } from "../public/town/bigplan.js";
import { byId, planetHeight } from "../public/town/planets.js";
const P = byId("titan");
const setup = () => { const said = [], sent = [], hurts = [], me = {}, G = makeGiants({ hurt: (T, p, n, a, how) => hurts.push([p.id, n, how]), emit: (T, m) => said.push(m), send: (p, m) => sent.push(m), person: (T, id) => (me[id] ??= {}), addCredits: () => 150, progress: (T, p, k) => said.push({ e: "did", k }) }), T = { players: new Map() }; return { G, T, said, sent, hurts, add: (id, u, v) => { const p = { id, name: id, dim: TITAN, x: P.x + u, z: v, y: planetHeight(P.x + u, v), hp: 100 }; T.players.set(id, p); return p; } }; };
const inReach = (from = 1e9) => { for (let t = from; ; t += 5) for (const [g, [u, v]] of GUNS.entries()) for (let n = 0; n < GIANTS.length; n++) { const q = giantAt(n, t); if (Math.hypot(q.u - u, q.v - v) < 150) return { t, g, n, u, v }; } };

test("every gun stands in the street, not in a building", () => { assert.ok(GUNS.length >= 10); for (const [u, v] of GUNS) for (const b of towers()) assert.ok(Math.abs(b.u - u) > b.w + 2 || Math.abs(b.v - v) > b.d + 2, `${u},${v}`); assert.ok(BLOCK); });
test("enough hits bring a giant down, it lies there, takes buildings with it and gets back up", () => {
  const { t, g, n, u, v } = inReach(), R = setup(), p = R.add("a", u, v); let now = t * 1000, shots = 0; while (!R.said.some(m => m.e === "giantdown") && shots < 200) { R.G.act(R.T, p, { do: "fire", g, n }, now); now += GUN.wait; shots++; }
  const d = R.said.find(m => m.e === "giantdown"); assert.ok(d, "it never fell"); assert.equal(shots, GUN.hp); assert.ok(R.said.filter(m => m.e === "rubble").length >= 2, "it throws things back"); assert.ok(R.said.some(m => m.k === "giants"));
  const L = { [n]: d.down }; assert.ok(lying(n, d.down.from + 5, L)); assert.equal(lying(n, d.down.from + LIE + 1, L), null); const fell = b => wreckAt(b.i, d.down.from + 6, L)?.since < 6; assert.ok(!towers().filter(fell).some(b => Math.hypot(b.u - d.down.u, b.v - d.down.v) > 420 && !GIANTS.some((_, k) => k !== n && Math.hypot(giantAt(k, d.down.from).u - b.u, giantAt(k, d.down.from).v - b.v) < 220)));
  const before = R.said.length; R.G.act(R.T, p, { do: "fire", g, n }, now + 5000); assert.equal(R.said.length, before, "you can't shoot it while it's down");
});
test("you have to be at the gun, wait for it to load, and be close enough", () => {
  const { t, g, n, u, v } = inReach(), R = setup(), far = R.add("far", u + 40, v), p = R.add("a", u, v), now = t * 1000; R.G.act(R.T, far, { do: "fire", g, n }, now); assert.equal(R.said.length, 0); for (let i = 0; i < 10; i++) R.G.act(R.T, p, { do: "fire", g, n }, now + i); assert.equal(R.said.length, 1);
});
test("more people makes for a tougher giant", () => { const { t, g, n, u, v } = inReach(), R = setup(), p = R.add("a", u, v); R.add("b", 0, 0); R.add("c", 0, 0); R.G.act(R.T, p, { do: "fire", g, n }, t * 1000); assert.equal(R.said[0].max, GUN.hp + GUN.each * 2); });
test("bringing one down goes on your record", () => {
  const seen = [], G = makeGiants({ hurt() {}, emit() {}, did: (p, what, id, name) => seen.push([p.id, what, id, name]) }), { t, g, n, u, v } = inReach(), p = { id: "a", name: "a", dim: TITAN, x: P.x + u, z: v, y: planetHeight(P.x + u, v), hp: 100 }, T = { players: new Map([["a", p]]) };
  for (let i = 0; i < GUN.hp; i++) G.act(T, p, { do: "fire", g, n, h: 0 }, t * 1000 + i * GUN.wait); assert.deepEqual(seen, [["a", "giant", GIANTS[n].id, GIANTS[n].name]]);
});
