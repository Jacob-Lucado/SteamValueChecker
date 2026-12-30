import { test } from "node:test";
import assert from "node:assert/strict";
import { HALF, PLANETS, SKY, carried, planetAt, planetHeight, seam, shortWay, sizeOf } from "../public/town/planets.js";
import { FINDS, findsOf } from "../public/town/finds.js";
import { assetOf } from "../public/town/assets.js";

test("planets don't run into each other, and there's ground all the way across", () => {
  const L = [...PLANETS].sort((a, b) => a.x - b.x); L.forEach((P, i) => { if (i) assert.ok(P.x - L[i - 1].x > HALF * 2, P.id); });
  for (const P of PLANETS) for (const [u, v] of [[0, 0], [1999, -1999], [-1500, 700], [sizeOf(P).R + 5, 0]]) { assert.equal(planetAt(P.x + u), P); const y = planetHeight(P.x + u, v); assert.ok(y >= 20 && y < SKY - 200, `${P.id} ${y}`); }
});
test("the far sides of a planet meet", () => {
  for (const P of PLANETS) for (const v of [-1200, 40, 1700]) { assert.ok(Math.abs(planetHeight(P.x + HALF - 0.01, v) - planetHeight(P.x - HALF, v)) < 0.2, P.id); assert.ok(Math.abs(planetHeight(P.x + v, HALF - 0.01) - planetHeight(P.x + v, -HALF)) < 0.2, P.id); }
  const P = PLANETS[0]; assert.deepEqual(seam(P.x + HALF + 5, -HALF - 5), [P.x - HALF + 5, HALF - 5]); assert.deepEqual(shortWay(P, 3990, -10), [-10, -10]);
});
test("everything out there is real, spread out and where you can get to it", () => {
  for (const P of PLANETS) { const L = findsOf(P); assert.ok(L.length >= 12, P.id); for (const f of L) { assert.ok(FINDS[f.k]); assert.ok(f.y > (P.deepOut ? 0 : P.sea ?? P.lava ?? 0)); assert.ok(Math.abs(planetHeight(f.x, f.z) - f.y) < 1.5, `${P.id} ${f.i}`); } if (P.calm) assert.ok(!L.some(f => f.k === "nest")); }
  for (const F of Object.values(FINDS)) for (const [k] of F.at) assert.ok(assetOf(k), k);
});
test("things saved before the planets grew are carried to where the same ground is now", () => {
  const P = PLANETS.find(p => p.id === "hush"); assert.equal(carried(P.was + 40), P.x + 40); assert.equal(carried(-300), -300); assert.equal(carried(5900), null);
});
