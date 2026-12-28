import test from "node:test";
import assert from "node:assert/strict";
import { footMap } from "../public/town/waypaths.js";

test("people walk round a wall instead of through it, and give up when there's no way", () => {
    const wall = (x, z) => (Math.abs(x) < 1.2 && z > -14 && z < 30 ? null : 0), m = footMap(0, 0, 20, wall); while (!m.scan(300)); const p = m.path(m.near(-10, 5), m.near(10, 5));
    assert.ok(p.length > 2); for (let i = 1; i < p.length; i++) for (let k = 0; k <= 1; k += 0.05) { const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k; assert.ok(!(Math.abs(x) < 0.7 && z > -13.4), `${x} ${z}`); }
    const shut = footMap(0, 0, 20, x => (Math.abs(x) < 1.2 ? null : 0)); while (!shut.scan(999)); assert.equal(shut.path(shut.near(-10, 0), shut.near(10, 0)), null); const step = footMap(0, 0, 10, x => (x > 0 ? 2 : 0)); while (!step.scan(999)); assert.equal(step.path(step.near(-5, 0), step.near(5, 0)), null);
});
