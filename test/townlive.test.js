// The whole island, over a real connection: calling your ride, the build arena, a shop and a table.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WebSocket from "ws";
process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "town-")), "t.db");
const { attachTown } = await import("../src/town.js"), { STANDS } = await import("../public/town/plan.js"), G = await import("../public/town/gear.js");
after(() => setTimeout(() => process.exit(), 200));
test("one visit to the island", { timeout: 30_000 }, async () => {
    const M = new Map([["towncr:1", "5000"]]), db = { getMeta: k => M.get(k) ?? null, setMeta: (k, v) => M.set(k, String(v)) }, srv = createServer(); attachTown(srv, { loose: true, db, userOf: () => ({ id: "11111", name: "Ann" }), townInfo: () => ({ name: "Testville" }) }); M.set("towncr:11111", "5000"); await new Promise(r => srv.listen(0, r));
    const ws = new WebSocket(`ws://localhost:${srv.address().port}/town/live?g=123456789012345678`), got = [], errs = []; ws.on("message", m => got.push(JSON.parse(m))); ws.on("error", e => errs.push(e)); await new Promise((r, j) => { ws.on("open", r); ws.on("error", j); }); const wait = ms => new Promise(r => setTimeout(r, ms)), send = m => ws.send(JSON.stringify(m)), find = f => got.find(f), be = async (x, y, z) => { send({ t: "in", x, y, z, yaw: 0, a: 0 }); await wait(120); }; await wait(400); assert.ok(find(m => m.t === "hello"));
    await be(0, 2, -14); await wait(400); for (let i = 0; i < 100 && !find(m => m.t === "safe"); i++) await be(i % 2 ? 0 : 2, 2, -14); /* you start at a random spot, which can be this one */ assert.equal(find(m => m.t === "safe")?.ms, 20_000); send({ t: "fell", v: 40 }); await wait(60); assert.ok(!find(m => m.e === "hp" && m.d), "nothing hurts for the first twenty seconds"); send({ t: "myride", k: "coupe" }); await wait(80); assert.ok(!find(m => m.e === "called")); send({ t: "buy", item: "ride_coupe" }); await wait(80); send({ t: "myride", k: "coupe", c: "#4da3ff" }); await wait(120); const c = find(m => m.e === "called"); assert.equal(c.k, "coupe"); const r = got.filter(m => m.e === "ride").at(-1).r; assert.equal(r[1], "coupe"); send({ t: "myride", do: "away" }); await wait(80); assert.ok(find(m => m.e === "rideoff" && m.id === r[0]));
    await be(G.PIT.x, G.PIT.y + 0.1, G.PIT.z); await wait(500); assert.ok(find(m => m.t === "pit" && m.on)); assert.equal(got.filter(m => m.t === "bag").at(-1).bag.inv.wood, 999); send({ t: "piece", k: "wall", x: 105, y: 2, z: -69, r: 0, s: "wood" }); await wait(120); assert.ok(find(m => m.e === "piece")); send({ t: "pitclear" }); await wait(120); assert.ok(find(m => m.e === "collapse"));
    const [x, , , y] = STANDS.marco, z = STANDS.marco[1]; await be(x + 2, y, z); await wait(500); assert.ok(find(m => m.t === "pit" && !m.on)); send({ t: "shop", do: "buy", s: "pizza", i: "slice" }); await wait(120); assert.ok(find(m => m.e === "eat")); assert.equal(got.filter(m => m.t === "pals").at(-1).buff.k, "dmg");
    await be(13, 2, -8); send({ t: "table", do: "sit", id: "four:130:-80" }); await wait(100); assert.ok(find(m => m.t === "tablesit")); send({ t: "table", do: "start", house: true }); await wait(120); assert.equal(got.filter(m => m.e === "table").at(-1).v.st, "play"); ws.close(); await wait(100); srv.closeAllConnections?.(); srv.close();
});
