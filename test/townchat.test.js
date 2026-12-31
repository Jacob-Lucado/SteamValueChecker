// Talking: per planet, in private, out loud to everybody, and with pictures.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, readdirSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WebSocket from "ws";
process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "town-")), "t.db");
const { attachTown, SHOUT } = await import("../src/town.js"), { jpegSize, photoFile, savePhoto, takenBy, tidyPhotos } = await import("../src/townphotos.js"), { nameIn, placeCalled } = await import("../public/town/chatplan.js");
after(() => setTimeout(() => process.exit(), 200));
const jpg = (w, h) => `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255]), Buffer.alloc(300)]).toString("base64")}`;
test("pictures: only real JPEGs of a sane size, and they go after a week", () => {
    const dir = mkdtempSync(join(tmpdir(), "ph-")); assert.ok(savePhoto(dir, "1", "data:image/svg+xml;base64,PHN2Zz4=").why); assert.ok(savePhoto(dir, "1", jpg(9000, 20)).why); assert.ok(savePhoto(dir, "1", "data:image/jpeg;base64,AAAA").why); const { id } = savePhoto(dir, "1", jpg(640, 360));
    assert.ok(photoFile(dir, id)); assert.ok(takenBy(id, "1")); assert.ok(!takenBy(id, "2")); assert.equal(photoFile(dir, "../../etc/passwd"), null); assert.equal(jpegSize(Buffer.alloc(400)), null); utimesSync(photoFile(dir, id), 1, 1); assert.equal(tidyPhotos(dir), 1); assert.equal(readdirSync(dir).length, 0);
});
test("names and places", () => { assert.equal(nameIn("Bob Stone hey", [{ name: "Bob" }, { name: "Bob Stone" }]).name, "Bob Stone"); assert.equal(nameIn("bobby hi", [{ name: "Bob" }]), null); assert.equal(placeCalled(0), "The island"); assert.equal(placeCalled(120), "Space"); assert.equal(placeCalled(50), "Crumb"); });
test("who hears what", { timeout: 30_000 }, async () => {
    const M = new Map([["towncr:11111", "70"]]), dir = mkdtempSync(join(tmpdir(), "ph-")), srv = createServer(); let n = 0; const NAMES = ["Ann", "Ben", "Cat"], T_ = attachTown(srv, { loose: true, photoDir: dir, db: { getMeta: k => M.get(k) ?? null, setMeta: (k, v) => M.set(k, String(v)) }, userOf: () => ({ id: String(11111 + n), name: NAMES[n++] }), townInfo: () => ({ name: "Testville" }) }); await new Promise(r => srv.listen(0, r));
    const wait = ms => new Promise(r => setTimeout(r, ms)), join_ = async () => { const ws = new WebSocket(`ws://localhost:${srv.address().port}/town/live?g=123456789012345678`), got = []; ws.on("message", m => { try { got.push(JSON.parse(m)); } catch { /* sound */ } }); await new Promise((r, j) => { ws.on("open", r); ws.on("error", j); }); await wait(400); return { ws, got, send: m => ws.send(JSON.stringify(m)), heard: (e, t) => got.some(m => m.e === e && m.text === t), toast: re => got.some(m => m.t === "toast" && re.test(m.text)) }; };
    const a = await join_(), b = await join_(), c = await join_(), P = [...T_.towns.values()][0].players; P.get("11113").dim = 42; for (const p of P.values()) p.lastChat = 0; const quiet = () => { for (const p of P.values()) p.lastChat = 0; };
    a.send({ t: "chat", text: "hello island" }); await wait(260); assert.ok(b.heard("chat", "hello island")); assert.ok(!c.heard("chat", "hello island"));
    quiet(); M.set("towncr:11111", "70"); /* saying hello earned some */ a.send({ t: "chat", text: "hello planets", all: true }); await wait(260); assert.ok(c.heard("chat", "hello planets")); assert.equal(M.get("towncr:11111"), String(70 - SHOUT)); quiet(); a.send({ t: "chat", text: "again", all: true }); await wait(260); assert.ok(!b.heard("chat", "again")); assert.ok(a.toast(/costs 50/)); assert.equal(M.get("towncr:11111"), "20");
    quiet(); a.send({ t: "dm", to: "11113", text: "just you" }); await wait(260); assert.ok(c.heard("dm", "just you")); assert.ok(a.heard("dm", "just you")); assert.ok(!b.heard("dm", "just you"));
    c.send({ t: "report", id: "11111", why: "test" }); await wait(260); assert.match([...T_.towns.values()][0].reports.at(-1).said.join(), /in private\) just you/);
    c.send({ t: "block", id: "11111", on: true }); await wait(200); quiet(); a.send({ t: "dm", to: "11113", text: "hey" }); await wait(260); assert.ok(!c.heard("dm", "hey")); assert.ok(a.toast(/aren't taking/));
    const { id } = savePhoto(dir, "11111", jpg(640, 360)); quiet(); a.send({ t: "chat", text: "", pic: id }); await wait(260); assert.ok(b.got.some(m => m.pic === id)); quiet(); b.send({ t: "chat", text: "mine", pic: id }); await wait(260); assert.ok(!a.heard("chat", "mine"), "not somebody else's picture"); b.send({ t: "unpic", id }); await wait(200); assert.ok(photoFile(dir, id)); a.send({ t: "unpic", id }); await wait(200); assert.equal(photoFile(dir, id), null); assert.ok(b.got.some(m => m.e === "unpic"));
    for (const q of [a, b, c]) q.ws.close(); await wait(100); srv.closeAllConnections?.(); srv.close();
});
