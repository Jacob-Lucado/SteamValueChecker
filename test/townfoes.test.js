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
test("nothing hostile gets into the plaza, and nothing in there gets hurt by them", async () => {
    const { makeFoes } = await import("../src/townfoes.js"), { height, safeAt, SAFE } = await import("../public/town/land.js"), hits = [], real = Date.now; let now = real();
    const F = makeFoes({ emit() {}, send() {}, hurt: (T, p) => { hits.push(p.id); }, floorAt: (x, z) => height(x, z), nightAt: () => true, give() {}, addCredits: () => 0, progress() {}, modes: () => ({ joined() {}, addXp() {} }) });
    const at = (id, x, z) => ({ id, x, z, y: height(x, z), yaw: 0, seen: now, hp: 100 }), safe = at("in", 0, SAFE.z + SAFE.r - 1.5), out = at("out", 0, SAFE.z + SAFE.r + 9), T = { mid: 1, mobs: [], pieces: new Map(), plots: {}, players: new Map([["in", safe]]) };
    ["risen", "crawler", "hollowell", "hound", "wisp", "bones", "slime", "bloat", "emberking"].forEach((k, i) => { F.spawn(T, { i: T.mid++, k, den: i, r: 40, night: false, hx: i - 4, hz: SAFE.z + SAFE.r + (i % 3 ? 8 : -20), hy: null, tint: 0, once: true }); });
    const run = s => { for (let i = 0; i < s * 12; i++) { now += 80; for (const p of T.players.values()) p.seen = now; F.step(T, now, 0.08); for (const m of T.mobs) if (m.st !== 3) assert.ok(Math.hypot(m.x - SAFE.x, m.z - SAFE.z) > SAFE.r - 1.3, `${m.k} got in`); } };
    Date.now = () => now; try { run(30); assert.deepEqual(hits, []); assert.ok(safeAt(0, height(0, 10), 10)); T.players.set("out", out); run(20); assert.ok(hits.includes("out")); assert.ok(!hits.includes("in")); } finally { Date.now = real; }
});
