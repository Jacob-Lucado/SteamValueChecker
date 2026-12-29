// A squad's own voice channel, and what Lucado Booster feeds: the game card overlay and !specs / !game in Twitch chat.
import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createDashboard } from "../src/dashboard/server.js";
import { createTwitchChat } from "../src/twitchchat.js";

const ID = n => String(200000000000000000n + BigInt(n));
async function site(db, extra = {}) {
    let who = 1;
    const steamFetch = async u => ({ ok: true, status: 200, json: async () => (/GetItems/.test(u) ? { response: { store_items: [{ success: 1, appid: 10, id: 10, name: "Hades", type: 0 }] } } : {}) });
    const dash = createDashboard({ db, steamFetch, itad: { getGiveawayList: async () => [], lookupShopIds: async () => new Map() }, rest: { authorizeUrl: s => "https://d.example/?state=" + s, login: async () => ({ user: { id: ID(who), username: "u" + who, avatar: null }, guilds: [] }) }, config: { publicUrl: "http://127.0.0.1", ownerId: ID(9), port: 0, host: "127.0.0.1" }, ...extra });
    const { port } = await dash.listen(0, "127.0.0.1"), base = `http://127.0.0.1:${port}`;
    const enter = async n => {
        who = n; const a = await fetch(base + "/auth/login?next=junkies", { redirect: "manual" }), ck = a.headers.getSetCookie().map(c => c.split(";")[0]).join("; ");
        const b = await fetch(`${base}/auth/callback?code=x&state=${new URL(a.headers.get("location")).searchParams.get("state")}`, { redirect: "manual", headers: { Cookie: ck } }), Cookie = b.headers.getSetCookie().map(c => c.split(";")[0]).filter(c => !c.endsWith("=")).join("; ");
        return async (p, body) => { const r = await fetch(base + p, body ? { method: "POST", headers: { Cookie, "Content-Type": "application/json", "X-Requested-With": "dashboard" }, body: JSON.stringify(body) } : { headers: { Cookie } }); return [r.status, await r.json()]; };
    };
    return { dash, base, enter };
}

test("A squad opens one voice channel, only the squad sees the link, and it closes with the squad", async () => {
    const db = openDb(":memory:"), made = [], let_in = [], gone = [], live = new Set();
    const rooms = { ready: () => true, alive: id => live.has(id), open: async o => { made.push(o); live.add("room1"); return { id: "room1", url: "https://discord.gg/abc" }; }, allow: async (id, u) => let_in.push(u), drop: async id => { gone.push(id); live.delete(id); } };
    const { dash, base, enter } = await site(db, { squadRooms: rooms }), J = "/api/junkies/";
    try {
        const A = await enter(1), B = await enter(2), C = await enter(3); for (const [x, slug] of [[A, "jacob"], [B, "moth"], [C, "carl"]]) await x(J + "join", { slug, open: true });
        const [st, r] = await A(J + "squad", { appid: 10, size: 3 }); assert.equal(st, 200, JSON.stringify(r)); const id = r.squad.id; assert.equal(r.squad.voice.can, true);
        assert.equal((await B(J + "squad/voice", { id }))[0], 403, "not in the squad"); await B(J + "squad/join", { id });
        const both = await Promise.all([A(J + "squad/voice", { id }), B(J + "squad/voice", { id })]); assert.deepEqual(both.map(x => x[1].url), ["https://discord.gg/abc", "https://discord.gg/abc"]); assert.equal(made.length, 1); assert.deepEqual(made[0].members, [ID(1), ID(2)]);
        assert.equal((await C(J + "squads"))[1].squads[0].voice, null); assert.equal(JSON.stringify(await (await fetch(base + J + "squads")).json()).includes("discord.gg"), false);
        await C(J + "squad/join", { id }); assert.deepEqual(let_in, [ID(3)]); assert.equal((await C(J + "squads"))[1].squads[0].voice.url, "https://discord.gg/abc");
        await A(J + "squad/join", { id, on: false }); assert.deepEqual(gone, ["room1"]);
        const later = (await A(J + "squad", { appid: 10, size: 2, starts: Date.now() + 3 * 3600_000 }))[1].squad; assert.equal(later.voice.soon, true); assert.equal((await A(J + "squad/voice", { id: later.id }))[0], 400);
    } finally { await dash.close(); }
});

test("Booster feeds the game card and the Twitch commands", async () => {
    const db = openDb(":memory:"), { dash, base } = await site(db); db.ensureUser(ID(1)); const token = db.boosterToken(ID(1));
    const app = async (p, body) => { const r = await fetch(base + "/api/booster/" + p, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, ...(body ? { body: JSON.stringify(body) } : {}) }); return [r.status, await r.json()]; };
    const card = async k => { const r = await fetch(base + "/api/public/gamecard?k=" + k); return [r.status, await r.json()]; };
    try {
        const key = (await app("card", {}))[1].key; assert.equal((await app("card", {}))[1].key, key); assert.equal((await card("nope"))[0], 404);
        await app("rig", { cpu: "Ryzen 7", gpu: "RTX 4070", ramGB: 32 }); assert.equal((await app("now", { title: "Hades", appid: 10, fps: 144, low: 90, temp: 61 }))[1].watched, false);
        const c = (await card(key))[1]; assert.deepEqual([c.game.title, c.game.fps, c.game.low, c.game.temp, c.rig.ramGB], ["Hades", 144, 90, 61, 32]); assert.equal(JSON.stringify(c).includes(ID(1)), false); assert.equal((await app("now", { title: "Hades", appid: 10, fps: 144 }))[1].watched, true);
        const fresh = (await app("card", { fresh: true }))[1].key; assert.notEqual(fresh, key); assert.equal((await card(key))[0], 404); assert.equal((await fetch(base + "/gamecard?k=" + fresh)).status, 200);

        db.setStreamLink("g", ID(1), { platform: "twitch", handle: "mia", via: "role", added: Date.now() });
        const sent = []; class WS { constructor() { WS.x = this; setTimeout(() => this.onopen(), 0); } send(l) { sent.push(l); } close() {} }
        const chat = createTwitchChat({ db, streamGw: { latest: () => null }, giveaways: {}, live: id => dash.liveNow.game(id), member: async () => null, env: { TWITCH_BOT_LOGIN: "bot", TWITCH_BOT_TOKEN: "t" }, WS, sayEveryMs: 1 });
        assert.equal(chat.wantedNow().size, 0, "off until they turn it on"); await app("chat", { on: true }); assert.equal((await app("me"))[1].chat.on, true); assert.equal(chat.wantedNow().get("mia").pc, ID(1));
        chat.sync(); await new Promise(r => setTimeout(r, 5)); chat.onLine(":tmi.twitch.tv 001 bot :hi"); for (const t of ["!specs", "!game", "!song"]) chat.onLine(`@display-name=Z;user-id=5 :z!z@z PRIVMSG #mia :${t}`);
        await new Promise(r => setTimeout(r, 30)); const said = sent.filter(l => l.startsWith("PRIVMSG")); assert.equal(said.length, 2); assert.match(said[0], /RTX 4070 \| Ryzen 7 \| 32 GB RAM/); assert.match(said[1], /Hades, running at 144 FPS/); chat.stop();
    } finally { await dash.close(); }
});

test("The Hometown card has its own link, and it never says whose it is", async () => {
    const db = openDb(":memory:"), { dash, base, enter } = await site(db);
    try {
        const A = await enter(1), key = (await A("/api/streamify/towncard", {}))[1].key; assert.match(key, /^[\w-]{16}$/); assert.equal((await A("/api/streamify/towncard", {}))[1].key, key);
        const r = await fetch(base + "/api/public/towncard?k=" + key), c = await r.json(); assert.equal(r.status, 200); assert.deepEqual([c.on, c.level, c.feats], [false, 1, []]); assert.equal(JSON.stringify(c).includes(ID(1)), false);
        assert.equal((await fetch(base + "/api/public/towncard?k=nope")).status, 404); for (const f of ["", ".js", ".css"]) assert.equal((await fetch(base + "/towncard" + f)).status, 200);
    } finally { await dash.close(); }
});
