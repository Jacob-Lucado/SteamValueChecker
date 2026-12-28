import { test } from "node:test";
import assert from "node:assert/strict";
import { DOORS, N, START, X0, Z0, C, cellAt, mid, slide, straight, way } from "../public/town/yellow.js";
import { makeYellow } from "../src/townyellow.js";
test("every square and every door can be reached, and nothing walks through a wall", () => {
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { let [x, z] = mid(i, j), n = 0; while (!straight(x, z, START[0], START[2]) && n++ < 160) [x, z] = way(x, z, START[0], START[2]); assert.ok(n < 160, `${i},${j}`); }
  for (const d of DOORS) { const [i, j] = cellAt(d.sx, d.sz); assert.ok(d.k ? i === d.i : j === d.j); } const [x] = slide(X0 + 1, Z0 + 1, X0 - 5, Z0 + 1); assert.ok(x > X0 && x < X0 + C);
});
test("in through the strange door, out through the right one, or by clearing the place", () => {
  const sent = [], T = { players: new Map(), mobs: [], mid: 1, chaos: new Map([["door", { x: 0, z: 0, end: Date.now() + 9e5 }]]) }, p = { id: "1", name: "A", x: 1, y: 2, z: 1 }; T.players.set("1", p);
  const y = makeYellow({ emit() {}, send: (o, m) => sent.push(m), flip: (_, q, d) => { q.dim = d; }, spawn: (t, m) => { m.st = 0; m.hp = 1; t.mobs.push(m); }, progress() {}, addCredits: () => 5, addXp() {}, floorAt: () => 0 });
  y.enter(T, p); assert.equal(p.dim, 2); assert.equal(T.mobs.length, 10); const right = T.rooms.exit, wrong = (right + 1) % DOORS.length;
  Object.assign(p, { x: DOORS[wrong].sx, z: DOORS[wrong].sz }); y.knock(T, p, wrong); assert.equal(p.dim, 2); Object.assign(p, { x: DOORS[right].sx, z: DOORS[right].sz }); y.knock(T, p, right); assert.equal(p.dim, 0); assert.ok(Math.abs(p.x - 1) < 0.01); y.tick(T, Date.now()); assert.equal(T.mobs.length, 0);
  y.enter(T, p); for (const m of T.mobs) m.st = 3; y.tick(T, Date.now()); y.tick(T, Date.now() + 5000); assert.equal(p.dim, 0); assert.equal(sent.at(-1).t, "paid");
});
