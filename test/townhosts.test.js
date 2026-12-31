import assert from "node:assert/strict";
import http from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import WebSocket from "ws";

const wait = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 25_000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = f(); if (v) return v; await wait(50); } return null; };

test("servers' islands run on their own, and one falling over leaves the Global island alone", async () => {
    const dir = mkdtempSync(join(tmpdir(), "isles-")), db0 = join(dir, "t.db"); process.env.DATABASE_PATH = db0;
    const { openDb } = await import("../src/db.js"), { attachTown } = await import("../src/town.js"), { hostTowns } = await import("../src/townhost.js"), { GLOBAL } = await import("../src/townstaff.js");
    const db = openDb(db0), said = [], server = http.createServer((q, r) => r.end()), ads = (await import("../src/ads.js")).makeAds({ db }), parts = { db, ads, ownerId: "9", townInfo: g => ({ name: `Isle ${g}`, icon: null }), log: (...a) => said.push(a.join(" ")), userOf: r => { const u = new URL(r.url, "http://x").searchParams.get("u"); return u ? { id: u, name: `P${u}` } : null; } };
    const town = hostTowns(server, { ...parts, local: attachTown(null, parts), start: { db: db0, origin: "http://x", publicUrl: "http://x", shortUrl: null, ownerId: "9", secret: null } }); await new Promise(r => server.listen(0, r)); const port = server.address().port, mine = "900000000000000011";
    const come = (g, u) => { const w = new WebSocket(`ws://127.0.0.1:${port}/town/live?g=${g}&u=${u}`); w.got = []; w.on("message", d => w.got.push(JSON.parse(d))); w.on("error", () => {}); w.on("close", () => { w.shut = true; }); return w; }, inside = w => until(() => w.got.find(m => m.t === "hello"));
    try {
        const a = come(GLOBAL, 101), b = come(mine, 102); assert.ok(await inside(a)); assert.equal((await inside(b))?.town.name, `Isle ${mine}`); assert.ok(await until(() => town.online(GLOBAL) === 1 && town.online(mine) === 1));
        assert.equal(town.hosts().length, 2); assert.equal((await town.board(mine)).online[0], "P102"); assert.ok(await until(() => town.liveFor("102")));
        const no = come(mine, ""); assert.ok(await until(() => no.shut)); assert.ok(!no.got.length);
        const n = a.got.length; for (const w of [b]) w.send(JSON.stringify({ t: "chat", text: "hello" })); assert.ok(await until(() => b.got.find(m => m.e === "chat"))); assert.ok(!a.got.some(m => m.e === "chat"));
        { const boss = come(GLOBAL, 9); assert.ok(await inside(boss)); const ad = ads.all()[0]; let played = null; ads.onPlay(q => { played = q.ad.id; }); boss.send(JSON.stringify({ t: "adm", a: "ad", k: ad.id })); assert.ok(await until(() => played === ad.id), "the main process plays it"); assert.ok(await until(() => a.got.some(m => /ad/.test(m.e ?? m.t) && JSON.stringify(m).includes(ad.id))), "and it reaches everybody on the island"); await wait(700); boss.send(JSON.stringify({ t: "adm", a: "ad", do: "turn", k: ad.id, on: false })); assert.ok(await until(() => ads.find(ad.id).on === false), "changes come back too"); boss.close(); }
        const { execFileSync } = await import("node:child_process"), pid = execFileSync("ps", ["-eo", "pid,ppid,args"]).toString().split("\n").map(l => l.trim().split(/\s+/)).find(q => q[1] === String(process.pid) && q.join(" ").includes("townchild") && q.join(" ").includes("size=260"))?.[0];
        if (pid) { process.kill(Number(pid), "SIGKILL"); assert.ok(await until(() => b.shut)); assert.ok(await until(() => a.got.length > n + 5)); assert.ok(!a.shut); const c = come(mine, 102); assert.ok(await inside(c)); }
    } finally { await town.stop(); server.closeAllConnections?.(); server.close(); db.close?.(); rmSync(dir, { recursive: true, force: true }); }
    assert.ok(said.some(s => s.includes("started")));
});
test("the big messages keep a style of their own, and their buttons can be pressed", async () => {
    const { readFileSync } = await import("node:fs"), read = f => readFileSync(new URL(`../public/town/${f}`, import.meta.url), "utf8"), css = ["town.css", "toy.css", "panel.css"].map(read).join("\n");
    assert.match(css, /\.bigmsg \{[^}]*pointer-events: auto/); for (const f of ["app.js", "play.js", "mapedit.js"]) assert.ok(!/class: "won[^"]*" \}, \$\("div", \{ class: "wcard"/.test(read(f)), f);
    assert.ok(!/\.(wpic|wface|wrow)\b/.test(read("waiting.css"))); assert.ok(!/\.(won|bcard)\b/.test(read("panel.css"))); assert.ok(!/\.bigmsg[^{]*\.bcard/.test(css));
});
