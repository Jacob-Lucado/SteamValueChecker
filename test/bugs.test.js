// Bug reports: they turn into tickets, sign-in secrets stay out, and only the right people see the details.
process.env.DATABASE_PATH ||= ":memory:";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "../src/db.js";
import { createTicketService } from "../src/tickets.js";
import { createDashboard } from "../src/dashboard/server.js";
import { bugList, bugOne, createBugs, sameAs } from "../src/bugs.js";

const make = () => { const db = openDb(":memory:"), dms = [], tickets = createTicketService({ db, discord: { post: async () => ({ id: "1" }), edit: async () => {}, dm: async (u, p) => { dms.push([u, p]); } }, ownerId: "1", publicUrl: "https://x.test" }); return { db, dms, tickets }; };
test("bugs: a report keeps what helps, drops secrets, and the owner can answer it", async () => {
    const { db, dms, tickets } = make(), told = [], bugs = createBugs({ db, tickets, dir: mkdtempSync(join(tmpdir(), "bugs-")), version: () => "1.2.3", onNew: q => told.push(q) });
    assert.ok((await bugs.add({ id: "9", name: "Ann" }, { text: " " })).why);
    const body = { app: "hometown", area: "looks", text: "The bridge ends in the air. It's by the plaza.", place: { gid: "100000", name: "Plaza", x: 1, y: 2, z: 3, dim: 0 }, facts: [["Graphics card", "RTX 3050 Ti"]], errors: ["10:00:00 Crash: x is undefined"], trail: ["a"], log: ["GET /x?token=abc123&b=1"] };
    const a = await bugs.add({ id: "9", name: "Ann", signedIn: true }, body), b = await bugs.add({ id: "8", name: "Bo" }, { ...body, errors: ["11:22:33 Crash: x is undefined"], place: null });
    const t = db.getTicket(a.id); assert.equal(t.subject, "Looks wrong: The bridge ends in the air."); assert.deepEqual(t.tags, ["bug", "app-hometown"]); assert.ok(!JSON.stringify(t.context).includes("abc123")); assert.equal(told.length, 2);
    assert.equal(bugList(db).length, 2); assert.equal(bugList(db, { gid: "100000" }).length, 1); assert.equal(sameAs(db, t)[0].id, b.id); assert.equal(bugOne(db, a.id).log, undefined); assert.equal(bugOne(db, a.id, { full: true }).facts[0][1], "RTX 3050 Ti");
    await bugs.act(a.id, "fixed", "Laid it again", "1"); assert.equal(db.getTicket(a.id).status, "resolved"); assert.ok(dms.some(q => q[0] === "9"));
});
test("bugs: the website takes one from somebody who isn't signed in", async () => {
    const { db, tickets } = make(), dash = createDashboard({ db, tickets, itad: {}, rest: {}, config: { publicUrl: "http://localhost:3000", port: 0, clientId: "1", clientSecret: "s", ownerId: "1" } });
    await new Promise(r => dash.server.listen(0, r)); const at = `http://localhost:${dash.server.address().port}`;
    try { const r = await fetch(at + "/api/bugs", { method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "dashboard", Origin: "http://localhost:3000" }, body: JSON.stringify({ text: "The page is blank", app: "site" }) }), j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(j.signedIn, false); assert.equal(bugList(db)[0].text, "The page is blank"); assert.equal((await fetch(at + "/bugkit.js")).status, 200); }
    finally { dash.server.closeAllConnections?.(); dash.server.close(); }
});
