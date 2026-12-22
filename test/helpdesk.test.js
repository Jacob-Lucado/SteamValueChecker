// The help desk: reports from the apps land in the owner's queue, and only the sender can read them back.
import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createTicketService } from "../src/tickets.js";
import { createStreamifyApi } from "../src/dashboard/streamifyapi.js";

function setup() {
    const db = openDb(":memory:"), dms = [];
    const tickets = createTicketService({ db, discord: { post: async () => ({ id: "1" }), edit: async () => {}, dm: async (u, p) => { dms.push([u, p]); } }, ownerId: "owner", publicUrl: "https://x.test" });
    let body = null;
    const api = createStreamifyApi({ db, tickets, readJson: async () => body, send() {}, json: (res, s, o) => { res.out = o; res.code = s; }, clientIp: () => "1.2.3.4", limiter: null, publicDir: "." });
    const call = async (method, path, key, b) => {
        body = b ?? {}; const res = { setHeader() {}, writeHead() {}, end() {} };
        await api.handle({ method, headers: { "x-help-key": key } }, res, new URL("https://x.test/api/streamify/v1" + path));
        return res.out;
    };
    return { db, tickets, dms, call };
}
const A = "a".repeat(48), B = "b".repeat(48);

test("help desk: someone who isn't signed in can report, be answered and write back, and nobody else can read it", async () => {
    const { db, tickets, dms, call } = setup();
    await call("POST", "/help", A, { app: "streamify", kind: "bug", subject: "No sound", body: "It stopped", info: { version: "1.0.40", page: "Queue" }, trail: ["Page: Queue"], log: ["x"] });
    const [t] = db.listHelp();
    assert.deepEqual(t.tags, ["bug", "app-streamify"]);
    assert.equal(t.context.version, "1.0.40");
    assert.deepEqual(t.context.trail, ["Page: Queue"]);
    assert.equal(db.listHelp({ source: "discord" }).length, 0);
    assert.equal(db.listHelp({ kind: "bug", source: "streamify", q: "stopped" }).length, 1);
    await tickets.reply(t.id, { authorId: "owner", role: "staff", body: "Update first" });
    assert.equal(dms.length, 0);
    const mine = await call("GET", "/help", A);
    const list = (mine.data ?? mine).tickets;
    assert.equal(list[0].status, "waiting");
    assert.equal(list[0].messages.at(-1).staff, true);
    const other = await call("GET", "/help", B);
    assert.equal((other.data ?? other).tickets.length, 0);
    await assert.rejects(call("POST", "/help/reply", B, { id: t.id, body: "hi" }), /can't find/);
    await call("POST", "/help/reply", A, { id: t.id, body: "Still broken" });
    assert.equal(db.getTicket(t.id).status, "open");
    assert.equal(db.helpCounts().open, 1);
});

test("help desk: details stay out when they're switched off, and a bad key or an empty report is refused", async () => {
    const { db, call } = setup();
    await call("POST", "/help", A, { kind: "idea", subject: "Idea", body: "More", details: false, info: { version: "1", system: "Win" }, trail: ["secret"] });
    assert.deepEqual(db.listHelp()[0].context, { version: "1" });
    await assert.rejects(call("GET", "/help", "nope"), /Update the app/);
    await assert.rejects(call("POST", "/help", A, { subject: "", body: "x" }), /subject/);
});
