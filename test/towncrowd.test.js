import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import zlib from "node:zlib";
import * as L from "../public/town/land.js";
const P = new URL("../public/town/", import.meta.url); L.setIsland(JSON.parse(fs.readFileSync(new URL("world/island.json", P))), zlib.brotliDecompressSync(fs.readFileSync(new URL("world/height.bin.br", P))));
const { makeModes } = await import("../src/townmodes.js"), { makeCrowd, FULL } = await import("../src/towncrowd.js");
test("the crowd fills the island, moves about, talks, and makes room for real people", () => {
    const said = [], no = () => {}, modes = makeModes({ emit: no, send: no, person: () => ({ stats: {} }), db: { getMeta: () => null, setMeta: no }, log: no }), C = makeCrowd({ emit: (T, m) => said.push(m), card: (T, p) => ({ id: p.id, name: p.name }), modes, rideView: r => [r.id] });
    const T = { players: new Map([["me", { id: "me", name: "me", x: 0, y: 15, z: 20 }]]), chaos: new Map([["crowd", { k: "crowd" }]]), rides: [] }; let now = 1e12; const run = s => { for (let i = 0; i < s / 0.08; i++) C.tick(T, now += 80, 0.08); };
    run(60); assert.equal(T.crowd.size, FULL - 1); const was = new Map([...T.crowd].map(([k, b]) => [k, [b.x, b.z]])); run(60);
    const L_ = C.bots(T), moved = L_.filter(b => was.has(b.id) && Math.hypot(b.x - was.get(b.id)[0], b.z - was.get(b.id)[1]) > 8).length; assert.ok(moved > 35, `${moved} got anywhere`);
    assert.ok(L_.every(b => [b.x, b.y, b.z, b.yaw].every(Number.isFinite) && Math.abs(b.x) < 900)); const deep = L_.filter(b => !b.sky && b.y < L.height(b.x, b.z) - 1.2).length; assert.equal(deep, 0); assert.ok(L_.some(b => b.ride)); assert.equal(new Set(L_.map(b => b.name)).size, L_.length);
    assert.ok(said.some(m => m.e === "chat")); assert.ok(said.some(m => m.e === "emote"));
    for (let i = 0; i < 5; i++) T.players.set("p" + i, { id: "p" + i, name: "p" + i, x: 0, y: 15, z: 0 }); run(2); assert.equal(T.crowd.size, FULL - 6);
    T.chaos.clear(); run(30); assert.equal(T.crowd, null); assert.ok(T.rides.every(r => r.gone));
});
