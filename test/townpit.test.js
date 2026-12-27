import test from "node:test";
import assert from "node:assert/strict";
import * as G from "../public/town/gear.js";
import { inTheWay, reindex } from "../public/town/support.js";
test("the build arena covers its deck and nothing else", () => { const { x, z, y } = G.PIT; assert.ok(G.pitAt(x, z, y)); assert.ok(G.pitAt(x + 47, z - 47, y + 20)); assert.ok(!G.pitAt(x + 60, z, y)); assert.ok(!G.pitAt(x, z, -5)); assert.ok(!G.pitAt(0, 0, 20)); assert.notEqual(G.PIT_KIT().inv, G.PIT_KIT().inv); });
test("a wall stops a shot, a doorway doesn't, and a wall that's gone is gone", () => {
    const wall = k => new Map([["a", { x: 0, y: 0, z: 0, k, r: 0 }]]), shot = m => { reindex(); return inTheWay(m, 2, 1.5, 3, 2, 1.5, -3); };
    assert.equal(shot(wall("wall")), "a"); assert.equal(shot(wall("door")), null); assert.equal(shot(new Map()), null); const m = wall("wall"); shot(m); m.delete("a"); m.set("b", { x: 9, y: 0, z: 9, k: "wall", r: 0 }); assert.equal(inTheWay(m, 2, 1.5, 3, 2, 1.5, -3), null);
});
