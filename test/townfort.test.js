import test from "node:test";
import assert from "node:assert/strict";
import { falling, holds } from "../public/town/support.js";

const flat = () => 0, fort = (...L) => new Map(L.map(([k, x, y, z, r = 0]) => [`${k}${x},${y},${z},${r}`, { k, x, y, z, r }]));
test("a ramp up to a platform comes down when the bottom ramp goes, and stays while it's there", () => {
    const F = fort(["ramp", 0, 0, 0], ["ramp", 0, 1, -1], ["floor", 0, 2, -2], ["floor", 1, 2, -2], ["wall", 1, 2, -2, 3]);
    assert.deepEqual(falling(F, flat), []);
    F.delete("ramp0,0,0,0"); assert.equal(falling(F, flat).length, 4);
});
test("two legs: lose one and it stands, lose both and it doesn't", () => {
    const F = fort(["wall", 0, 0, 0, 0], ["wall", 2, 0, 0, 0], ["floor", 0, 1, 0], ["floor", 1, 1, 0], ["floor", 2, 1, 0]);
    assert.equal(falling(F, flat).length, 0); F.delete("wall0,0,0,0"); assert.equal(falling(F, flat).length, 0); F.delete("wall2,0,0,0"); assert.equal(falling(F, flat).length, 3);
});
test("digging out the ground under a wall drops it", () => {
    const F = fort(["wall", 0, 0, 0, 0]); assert.equal(falling(F, flat).length, 0); assert.equal(falling(F, () => -5).length, 1);
});
test("a new piece needs the ground or a neighbor", () => {
    const F = fort(["wall", 0, 0, 0, 0]);
    assert.ok(holds(F, { k: "floor", x: 0, y: 1, z: 0, r: 0 }, flat)); assert.ok(!holds(F, { k: "floor", x: 5, y: 3, z: 0, r: 0 }, flat)); assert.ok(holds(F, { k: "floor", x: 5, y: 0, z: 0, r: 0 }, flat));
});
