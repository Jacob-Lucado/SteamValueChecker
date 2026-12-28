import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { setIsland, homeOf, height } from "../public/town/land.js";
import { ARENAS, HUNT } from "../public/town/huntlist.js";
const at = f => new URL(`../public/town/world/${f}`, import.meta.url); setIsland(JSON.parse(readFileSync(at("island.json"), "utf8")), brotliDecompressSync(readFileSync(at("height.bin.br"))));
const { makeHunt } = await import("../src/townhunt.js");

function room(n, modes = null) {
    let now = 1e6; const T = { players: new Map() }, money = {}, all = [], hunt = makeHunt({ modes, clock: () => now, emit: (T, m, but) => { all.push(m); for (const p of T.players.values()) if (p !== but) p.got.push(m); }, send: (p, m) => p.got.push(m), card: (T, p) => ({ id: p.id }), addCredits: (id, c) => (money[id] = (money[id] ?? 0) + c), addXp() {}, progress() {}, leaveRide() {} });
    const P = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, x: 0, y: 5, z: 0, yaw: 0, got: [] })); for (const p of P) T.players.set(p.id, p);
    const run = ms => { for (const end = now + ms; now < end;) { now += 200; for (const p of P) p.going = null; hunt.step(T); } }, go = (p, q) => { p.x = q.x; p.z = q.z; }; return { T, P, hunt, money, all, run, go, pass: ms => { now += ms; } };
}
test("every spot is on dry land and off people's homesteads", () => { for (const [k, [c, L]] of Object.entries(ARENAS)) { assert.ok(L.length >= HUNT.decoys + HUNT.hidden, k); for (const [x, z] of [c, ...L]) { assert.ok(height(x, z) > 1 && homeOf(x, z) < 0, `${k} ${x},${z}`); assert.ok(Math.hypot(x - c[0], z - c[1]) < HUNT.r - 3); } } });
test("on your own you hunt what the island hides, and finding them all wins", () => {
    const { T, P: [p], hunt, money, run, go } = room(1); hunt.act(T, p, {}); run(HUNT.solo + 5000); const H = T.hunt; assert.equal(H.st, "seek"); assert.equal(p.hunt, "seek"); assert.ok(!p.frozen);
    const L = p.got.findLast(m => m.t === "huntprops"); assert.equal(L.mine, null); assert.ok(L.L.length >= 30); assert.ok(!JSON.stringify(L).includes("fake") && L.L.every(r => r.length === 6), "says nothing about which are hiding");
    const plain = [...H.props].find(([, q]) => !q.fake), was = H.at; go(p, plain[1]); hunt.act(T, p, { do: "check", id: plain[0] }); assert.equal(H.at, was - HUNT.wrong);
    for (const [id, q] of [...H.props].filter(([, q]) => q.fake)) { run(800); hunt.act(T, p, { do: "check", id }); go(p, H.props.get(id) ?? q); run(800); go(p, H.props.get(id) ?? q); hunt.act(T, p, { do: "check", id }); } assert.equal(H.won, "seek"); assert.equal(money.p0, HUNT.hidden * HUNT.find + HUNT.all); run(HUNT.done + 400); assert.equal(T.hunt, null); assert.equal(p.hunt, null);
});
test("with friends: hunters can't look while people hide, hiders drop out of sight, and lasting the clock pays", () => {
    const { T, P, hunt, money, run, all } = room(4); for (const p of P) hunt.act(T, p, {}); run(HUNT.wait + 400); const S = P.filter(p => p.hunt === "seek"), D = P.filter(p => p.hunt === "hide"); assert.equal(S.length, 1); assert.equal(D.length, 3); assert.ok(S[0].frozen && D.every(p => p.hid && !p.frozen));
    assert.ok(!S[0].got.some(m => m.t === "huntprops"), "the hunter isn't told anything yet"); assert.ok(D.every(p => Number.isInteger(p.got.findLast(m => m.t === "huntprops").mine))); hunt.act(T, D[0], { do: "turn", k: "fridge" }); run(HUNT.hide); assert.ok(!S[0].frozen);
    const seen = S[0].got.findLast(m => m.t === "huntprops"); assert.equal(seen.mine, null); D[1].x += 2; run(300); assert.ok(all.some(m => m.e === "huntmv"));
    const id = [...T.hunt.props].find(([, q]) => q.pid === D[0].id)[0]; Object.assign(S[0], { x: D[0].x, z: D[0].z }); hunt.act(T, S[0], { do: "check", id }); assert.equal(D[0].hunt, "out"); assert.ok(!D[0].hid); run(HUNT.seek + 400); assert.equal(T.hunt.won, "hide"); assert.equal(money[D[1].id], HUNT.lived); assert.equal(money[D[0].id], undefined); run(HUNT.done + 400); assert.ok(P.every(p => !p.hid && !p.hunt));
});
test("leaving, or losing the only hunter, ends it cleanly", () => { const { T, P, hunt, run } = room(2); for (const p of P) hunt.act(T, p, {}); run(HUNT.wait + 400); hunt.out(T, P.find(p => p.hunt === "seek")); assert.equal(T.hunt.won, "hide"); T.players.clear(); run(400); assert.equal(T.hunt, null); });
test("alone and hiding: islanders come looking, keeping still beats running about, and they leave afterwards", () => {
    let still = 0, moving = 0; const N = 24; for (let i = 0; i < N * 2; i++) {
        const { T, P: [p], hunt, run, all, money } = room(1, { feet: (x, z) => height(x, z), still: 0, walking: 1, islander: i => ({ id: `b${i}`, bot: true, name: `B${i}`, look: {}, x: 0, y: 0, z: 0, yaw: 0 }) }); hunt.act(T, p, { side: "hide" }); run(HUNT.solo + 400); const H = T.hunt; assert.equal(p.hunt, "hide"); assert.equal(H.bots.size, 2);
        const [x, z] = ARENAS[H.a][1][i % 40]; Object.assign(p, { x, z }); run(HUNT.hide + 200); assert.equal(H.st, "seek"); for (let t = 0; t < 1000 && H.st === "seek"; t++) { if (i >= N) p.x = x + (t % 2) * 0.9; run(200); } if (H.won === "hide") { i < N ? still++ : moving++; assert.equal(money.p0, HUNT.lived); } else assert.equal(p.hunt, "out");
        run(HUNT.done + 400); assert.equal(hunt.bots(T).length, 0); assert.equal(all.filter(m => m.e === "leave" && m.id[0] === "b").length, 2);
    } console.log(`lived: ${still} still, ${moving} moving, of ${N}`); assert.ok(still > moving && still > 4 && still < N);
});
