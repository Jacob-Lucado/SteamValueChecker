import test from "node:test";
import assert from "node:assert/strict";
import { WOB, PARTS, course, weekOf, nextWeek, shown } from "../public/town/wobble.js";
import { makeWobble } from "../src/townwobble.js";
test("a new layout every Monday, the same for everybody, and it always fits", () => {
    assert.equal(weekOf(Date.UTC(2026, 11, 28, 4, 59)) + 1, weekOf(Date.UTC(2026, 11, 28, 5, 1))); assert.equal(nextWeek(Date.UTC(2026, 11, 28, 14)), Date.UTC(2027, 0, 4, 5)); assert.ok([0, 1, 2, 3].every(t => shown(0, t) || shown(1, t)));
    for (let w = 2974; w < 3080; w++) { const c = course(w); assert.deepEqual(c, course(w)); assert.equal(c.stops.length, WOB.n + 1); assert.equal(new Set(c.stops.map(s => s.part)).size, WOB.n + 1); for (const s of c.stops) assert.ok(Math.abs(s.x - WOB.x) < 66 && Math.abs(s.z - WOB.z) < 66 && s.y < 130, `${w}`); assert.ok(c.medal[0] < c.medal[1] && c.medal[1] < c.medal[2]); } assert.ok(Object.keys(PARTS).length >= 12);
});
test("flags count in order, skipping ahead doesn't, and the first finish of the week pays more", () => {
    let now = Date.UTC(2026, 11, 29, 15), sum = 0; const got = [], T = { players: new Map(), boards: { wob_1: [["old", "Old", 1]] } }, P = {}, p = { id: "p", name: "P", x: 1, y: 2, z: 3 }; T.players.set("p", p); const W = makeWobble({ clock: () => now, send: (_, m) => got.push(m), emit() {}, person: () => P, progress: (T, p, k) => got.push({ k }), addCredits: (_, n) => (sum += n), addXp() {}, leaveRide() {} });
    const run = () => { W.act(T, p, { do: "join" }); const C = course(weekOf(now)); W.act(T, p, { do: "go" }); const at = i => { Object.assign(p, { x: C.stops[i].x, y: C.stops[i].y, z: C.stops[i].z }); W.act(T, p, { do: "stop", i }); }; at(3); assert.equal(p.wob.i, 0); at(1); assert.equal(p.wob.i, 0, "too quick"); for (let i = 1; i < C.stops.length; i++) { now += 6000; at(i); assert.equal(p.wob.i, i); } };
    run(); const e = got.findLast(m => m.t === "wobend"); assert.equal(e.ms, WOB.n * 6000); assert.equal(e.medal, 0); assert.equal(e.pay, WOB.done + WOB.first + 115); assert.ok(got.some(m => m.k === "wobbleclean")); assert.equal(T.boards.wob_1, undefined); W.act(T, p, { do: "leave" }); assert.deepEqual([p.x, p.y, p.z, p.wob], [1, 2, 3, null]); run(); assert.equal(got.findLast(m => m.t === "wobend").pay, WOB.done);
});
