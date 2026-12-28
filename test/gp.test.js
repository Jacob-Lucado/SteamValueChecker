import test from "node:test";
import assert from "node:assert/strict";
import { gpGame, gpMatch, gpInput, POINTS } from "../src/arcadegp.js";
import { makeTrack, TRACKS, HALF, WALL } from "../public/activity/gpcourse.js";

test("every circuit closes, bends gently enough for the rails and keeps its things on the road", () => {
    TRACKS.forEach((t, i) => {
        const g = makeTrack(i); assert.ok(g.len > 600, t.name); let tight = 0;
        for (let k = 0; k < g.n; k++) { tight = Math.max(tight, Math.abs(g.curv[k])); const q = (k + 1) % g.n; assert.ok(Math.hypot(g.x[q] - g.x[k], g.z[q] - g.z[k]) < 1.6, `${t.name} is torn at ${k}`); }
        assert.ok(1 / tight > WALL + 2, `${t.name}: ${1 / tight}`); assert.equal(g.boxes.length, 15); for (const o of [...g.things, ...g.boxes]) assert.ok(Math.abs(o.d) < HALF, t.name);
        const [x, z] = g.at(50, 3), f = g.find(x, z, 45); assert.ok(Math.abs(f.s - 50) < 0.6 && Math.abs(f.d - 3) < 0.3);
    });
});
test("nobody can skip ahead, and items come from the server", () => {
    const g = gpGame.create([{ id: "a", name: "Ann" }], { rand: () => 0.4, now: Date.now(), db: null }), m = gpMatch(g.match), k = m.karts[0];
    try {
        assert.equal(m.karts.length, 6); m.phase = "race"; m.startAt = Date.now() - 1000; const t = makeTrack(0), p0 = k.prog; k.sock = { send() {} };
        const [x, z] = t.at(300, 0); gpInput(m, k, { t: "s", p: [x, 0, z, 0, 30, 300, 0, 0] }, Date.now()); assert.equal(k.prog, p0);
        gpInput(m, k, { t: "box", id: 7 }, Date.now()); assert.equal(k.item, null); k.s = t.boxes[7].s; gpInput(m, k, { t: "box", id: 7 }, Date.now()); assert.ok(k.item);
        gpInput(m, k, { t: "s", p: ["x", null] }, Date.now()); assert.equal(POINTS[0], 15);
    } finally { clearInterval(m.timer); }
});
