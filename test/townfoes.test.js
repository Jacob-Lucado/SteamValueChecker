import test from "node:test";
import assert from "node:assert/strict";
import { defend, PARRY_MS } from "../src/townfoes.js";
import { MOBS, MATS, FLIP_DENS, DENS } from "../public/town/gear.js";
import "../src/town.js";
import { railPath } from "../public/town/railpath.js";

test("a roll takes nothing, a late block takes a little, and a sharp one takes nothing", () => {
    const o = { x: 0, z: 0, yaw: 0 }, front = { x: 0, z: -3 }, behind = { x: 0, z: 3 };
    assert.deepEqual(defend({ ...o, rollEnd: 1100 }, 20, front, 1000), { dmg: 0, how: "dodge" });
    assert.equal(defend({ ...o, guard: 1000 }, 20, front, 1000 + PARRY_MS - 1).how, "parry");
    assert.equal(defend({ ...o, guard: 1000 }, 20, front, 5000).dmg, 6);
    assert.equal(defend({ ...o, guard: 1000 }, 20, behind, 5000).dmg, 20);
});
test("every den holds a real monster that drops real things", () => {
    for (const [k] of [...DENS, ...FLIP_DENS]) { assert.ok(MOBS[k], k); for (const d of Object.keys(MOBS[k].drop)) assert.ok(MATS[d], `${k} drops ${d}`); }
});
test("the train line has no sharp corners", () => {
    const P = railPath(), N = P.length;
    for (let i = 0; i < N; i++) { const a = P[(i + N - 6) % N], b = P[i], c = P[(i + 6) % N], s = Math.atan2((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)); assert.ok(Math.abs(s) < 0.4, `${b.x | 0}, ${b.z | 0}: ${s}`); }
});
