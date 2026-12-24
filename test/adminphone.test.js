import test from "node:test"; import assert from "node:assert/strict";
import { createAdminPhone } from "../src/dashboard/adminphone.js"; import { createHash } from "node:crypto"; import { createDashboard } from "../src/dashboard/server.js"; import { openDb } from "../src/db.js"; import { createLiveChat } from "../src/livechat.js";

const OWNER = "100000000000000001", ANN = "100000000000000002";
function setup(who = OWNER) {
    const db = openDb(":memory:"), live = createLiveChat({ db }); let seen = 0; db.ensureUser(ANN);
    const r = createAdminPhone({ chatMe: s => ({ key: s.userId, owner: true, name: "Jacob" }), chatSeen: () => { seen++; }, config: { ownerId: OWNER }, db, isOwner: s => s.userId === OWNER, live, now: Date.now, session: () => ({ userId: who }), holdMs: 300, stepMs: 20 });
    return { db, live, ask: q => r["GET /api/admin/phone/wait"]({ on() {} }, null, new URL("http://x/?" + q)), seen: () => seen };
}
test("the owner's phone hears about a live chat, a ticket and an idea, and stops hearing once they're answered", async () => {
    const { db, live, ask, seen } = setup(), empty = await ask(""); assert.deepEqual(empty.items, []);
    const hold = ask(`v=${empty.v}&duty=1`); await live.say({ userId: ANN, name: "Ann" }, { body: "can I talk to a person", page: "/help" });
    const r = await hold; assert.equal(r.items.length, 1); assert.equal(r.items[0].kind, "live"); assert.ok(seen() > 0);
    const t = db.createTicket({ user_id: ANN, user_name: "Ann", subject: "Key didn't work", tags: ["bug"] }); db.addTicketMessage(t, ANN, "user", "It says already used"); db.addRequest({ userId: ANN, userName: "Ann", title: "Dark mode", body: "please" });
    const two = await ask(`v=${r.v}`); assert.ok(two.items.some(x => x.kind === "bug" && x.id === String(t)));
    db.addTicketMessage(t, OWNER, "staff", "Sorting it"); await live.answer(r.items[0].id, { key: OWNER, name: "Jacob", body: "Hi" }); live.read(r.items[0].id);
    const three = await ask(`v=${two.v}`); assert.ok(!three.items.some(x => x.kind === "bug" || x.kind === "live"));
    const t0 = Date.now(), same = await ask(`v=${three.v}`); assert.equal(same.v, three.v); assert.ok(Date.now() - t0 >= 280, "it waits when nothing changed");
});
test("nobody but the owner can listen", async () => { await assert.rejects(setup(ANN).ask(""), e => e.status === 403); });
test("the desk app opens its own pages and nothing more, and only for the owner", async () => {
    let user = OWNER; const db = openDb(":memory:"), rest = { authorizeUrl: s => `https://discord.example/a?state=${s}`, login: async () => ({ user: { id: user, username: "jacob", avatar: null }, guilds: [] }) };
    const dash = createDashboard({ db, live: createLiveChat({ db }), itad: {}, rest, config: { publicUrl: "http://localhost:3000", port: 0, host: "127.0.0.1", clientId: "1", ownerId: OWNER, authPerMinute: 100 } }), { port } = await dash.listen(0, "127.0.0.1"), base = `http://127.0.0.1:${port}`;
    const verifier = "v".repeat(50), c = createHash("sha256").update(verifier).digest("base64url");
    const start = async () => { const jar = new Map(), go = async p => { const r = await fetch(base + p, { redirect: "manual", headers: { Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") } }); for (const x of r.headers.getSetCookie()) { const [k, ...v] = x.split(";")[0].split("="); if (v.join("=")) jar.set(k, v.join("=")); else jar.delete(k); } return r; }; await go(`/auth/app?c=${c}&app=ad&m=discord`); const state = new URL((await go("/auth/login")).headers.get("location")).searchParams.get("state"), back = (await go(`/auth/callback?code=x&state=${state}`)).headers.get("location"); assert.equal(back, `/auth/app?c=${c}&app=ad`); return (await go(back)).text(); };
    try {
        const code = /svcadmin:\/\/signed-in\?code=([\w-]+)/.exec(await start())[1], ok = await fetch(base + "/auth/app/token", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, verifier }) }), cookie = ok.headers.getSetCookie()[0].split(";")[0], app = async p => (await fetch(base + p, { headers: { Cookie: cookie } })).status;
        for (const p of ["/phone/wait", "/chat/live", "/chat/state", "/chat/requests", "/stats", "/errors", "/attention", "/system", "/junkies/reports", "/profiles", "/appeals", "/giveaways/all"]) assert.equal(await app("/api/admin" + p), 200, p);
        for (const p of ["/admins", "/account", "/broadcast", "/settings", "/staffapps"]) assert.equal(await app("/api/admin" + p), 403, p);
        user = ANN; const no = await start(); assert.doesNotMatch(no, /svcadmin:/); assert.match(no, /isn't for this account/);
    } finally { await dash.close?.(); }
});
