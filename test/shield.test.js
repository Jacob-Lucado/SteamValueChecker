import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { cleanShield, createShield } from "../src/shield.js";

function harness() {
    let t = 1_000_000;
    const db = openDb(":memory:"), calls = [];
    const server = { roles: [{ id: "r1", name: "Mods", color: 1, hoist: true, mentionable: false, permissions: "8", position: 2 }], channels: [{ id: "c0", name: "Text", type: 4, parentId: null, position: 0, overwrites: [] }, { id: "c1", name: "general", type: 0, parentId: "c0", position: 1, overwrites: [{ id: "r1", type: 0, allow: "1024", deny: "0" }] }] };
    const discord = {
        lockdown: async (g, until) => calls.push(["lockdown", g, until]),
        stripRoles: async (g, u) => { calls.push(["strip", g, u]); return ["Admin"]; },
        postLog: async (g, p) => calls.push(["log", p.embeds[0].title]),
        dmOwner: async (g, p) => calls.push(["dm", p.embeds[0].title]),
        snapshot: async () => JSON.parse(JSON.stringify(server)),
        live: async () => ({ roles: server.roles.map(r => r.id), channels: server.channels.map(c => c.id) }),
        restore: async (g, { roles, channels }) => { calls.push(["restore", roles.map(r => r.name), channels.map(c => c.name)]); return { roles: roles.length, channels: channels.length }; }
    };
    const sh = createShield({ db, discord, now: () => t });
    return { db, sh, calls, server, tick: ms => { t += ms; } };
}

test("settings are clamped and trusted ids cleaned", () => {
    const s = cleanShield({ lockdown: { on: 1, joins: 1, seconds: 9999, hours: 99 }, nuke: { action: "nope", trusted: "<@123456789012345678>, junk, 223456789012345678" } });
    assert.deepEqual(s.lockdown, { on: true, joins: 4, seconds: 300, hours: 24 });
    assert.equal(s.nuke.action, "strip");
    assert.deepEqual(s.nuke.trusted, ["123456789012345678", "223456789012345678"]);
});

test("a join flood locks the server down once, and only when it's switched on", async () => {
    const { sh, calls, tick } = harness();
    for (let i = 0; i < 20; i++) assert.equal(await sh.onJoin("g"), false, "off by default");
    sh.save("g", { lockdown: { on: true, joins: 5, seconds: 10, hours: 2 } });
    for (let i = 0; i < 4; i++) { assert.equal(await sh.onJoin("g"), false); tick(1000); }
    assert.equal(await sh.onJoin("g"), true);
    assert.equal(await sh.onJoin("g"), false, "already locked");
    const lock = calls.find(c => c[0] === "lockdown");
    assert.equal(lock[2], 1_000_000 + 4000 + 2 * 3600_000);
    assert.ok(calls.some(c => c[0] === "dm"), "the owner hears about it");
    assert.ok(sh.status("g").lockedUntil);
    await sh.lift("g", "Jacob");
    assert.deepEqual(calls.filter(c => c[0] === "lockdown").at(-1), ["lockdown", "g", null]);
    assert.equal(sh.status("g").lockedUntil, null);
    assert.deepEqual(sh.status("g").incidents.map(x => x.kind), ["lift", "lockdown"]);
});

test("joins spread out over time never trip it", async () => {
    const { sh, tick } = harness();
    sh.save("g", { lockdown: { on: true, joins: 5, seconds: 10 } });
    for (let i = 0; i < 30; i++) { assert.equal(await sh.onJoin("g"), false); tick(3000); }
});

test("the nuke guard strips someone deleting fast, but never the owner, the bot or trusted people", async () => {
    const { sh, calls } = harness();
    sh.save("g", { nuke: { on: true, limit: 3, seconds: 60, trusted: ["999999999999999999"] } });
    const hit = (who, action = 12) => sh.onAudit("g", { action, executorId: who, ownerId: "owner", botId: "bot" });
    for (const who of ["owner", "bot", "999999999999999999"]) for (let i = 0; i < 5; i++) assert.equal(await hit(who), null);
    assert.equal(await hit("bad", 12), null);
    assert.equal(await hit("bad", 32), null);
    assert.equal(await hit("bad", 99), null, "actions that aren't watched don't count");
    assert.equal(await hit("bad", 22), "stripped");
    assert.equal(await hit("bad", 22), null, "only once per window");
    assert.deepEqual(calls.find(c => c[0] === "strip"), ["strip", "g", "bad"]);
    assert.match(sh.status("g").incidents[0].detail, /deleted a channel ×1, deleted a role ×1, banned a member ×1/);
    sh.save("g", { nuke: { on: true, limit: 2, seconds: 60, action: "alert" } });
    await hit("other"); assert.equal(await hit("other"), "alerted");
});

test("snapshots: keep seven, show what's missing, restore some or all", async () => {
    const { sh, db, server, calls, tick } = harness();
    await assert.rejects(sh.restore("g"), /no snapshot/);
    for (let i = 0; i < 9; i++) { await sh.takeSnapshot("g"); tick(3600_000); }
    assert.equal(db.listShieldSnapshots("g").length, 7);
    assert.deepEqual(await sh.missing("g").then(m => [m.roles.length, m.channels.length]), [0, 0]);
    await assert.rejects(sh.restore("g"), /Nothing to restore/);
    server.roles = []; server.channels = server.channels.filter(c => c.id !== "c1");
    const m = await sh.missing("g");
    assert.deepEqual(m.roles.map(r => r.name), ["Mods"]); assert.deepEqual(m.channels.map(c => [c.name, c.parent]), [["general", "Text"]]);
    await sh.restore("g", { ids: ["c1"] });
    assert.deepEqual(calls.at(-1), ["restore", [], ["general"]]);
    await sh.restore("g");
    assert.deepEqual(calls.at(-1), ["restore", ["Mods"], ["general"]]);
    assert.equal(sh.status("g").incidents[0].kind, "restore");
});

test("the daily pass only snapshots servers that asked, at most once a day", async () => {
    const { sh, db, tick } = harness();
    sh.save("a", { snapshots: { on: true } });
    assert.equal(await sh.daily(["a", "b"]), 1);
    tick(3600_000); assert.equal(await sh.daily(["a", "b"]), 0);
    tick(20 * 3600_000); assert.equal(await sh.daily(["a", "b"]), 1);
    assert.equal(db.listShieldSnapshots("b").length, 0);
});
