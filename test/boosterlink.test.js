// Lucado Booster signed in to an account, and "right now" on Game Junkies.
import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createDashboard } from "../src/dashboard/server.js";

const ID = n => String(200000000000000000n + BigInt(n));
test("Booster signs in with a code, and Game Junkies shows the game, the song and the PC", async () => {
    const db = openDb(":memory:"); let who = 1, inGame = {};
    const dash = createDashboard({ db, nowPlaying: { enabled: true, lookup: async ids => new Map(ids.map(i => [i, inGame[i] ?? { appid: null, game: null }])) }, steamFetch: async () => ({ ok: true, status: 200, json: async () => ({}) }), itad: { getGiveawayList: async () => [], lookupShopIds: async () => new Map() }, rest: { authorizeUrl: s => "https://d.example/?state=" + s, login: async () => ({ user: { id: ID(who), username: "u" + who, avatar: null }, guilds: [] }) }, config: { publicUrl: "http://127.0.0.1", cookieSecure: false, sessionSecret: "x".repeat(32) } });
    const { port } = await dash.listen(0, "127.0.0.1"), base = `http://127.0.0.1:${port}`;
    const enter = async n => {
        who = n; const a = await fetch(base + "/auth/login?next=junkies", { redirect: "manual" }), ck = a.headers.getSetCookie().map(c => c.split(";")[0]).join("; ");
        const b = await fetch(`${base}/auth/callback?code=x&state=${new URL(a.headers.get("location")).searchParams.get("state")}`, { redirect: "manual", headers: { Cookie: ck } }), Cookie = b.headers.getSetCookie().map(c => c.split(";")[0]).filter(c => !c.endsWith("=")).join("; ");
        return async (p, body) => { const r = await fetch(base + p, body ? { method: "POST", headers: { Cookie, "Content-Type": "application/json", "X-Requested-With": "dashboard" }, body: JSON.stringify(body) } : { headers: { Cookie } }); return [r.status, await r.json()]; };
    };
    const app = async (p, body, token) => { const r = await fetch(base + "/api/booster/" + p, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return [r.status, await r.json()]; };
    try {
        const A = await enter(1), B = await enter(2), J = "/api/junkies/"; await A(J + "join", { slug: "jacob", open: true }); await B(J + "join", { slug: "moth", open: true }); await A(J + "me");
        const [, start] = await app("login/start", { device_name: "RIG" }); assert.equal((await app("login/poll", { device: start.device }))[1].pending, true);
        assert.equal((await A("/api/streamify/link-app?code=" + start.code))[1].app, "booster"); assert.equal((await A("/api/streamify/link-app", { code: start.code }))[0], 200);
        const token = (await app("login/poll", { device: start.device }))[1].token; assert.match(token, /^lbo_/); assert.equal(db.streamifyByToken?.(token) ?? null, null, "it's no Streamify key"); assert.equal((await app("now", { title: "x" }, "lbo_" + "a".repeat(32)))[0], 401);
        await app("rig", { cpu: "AMD Ryzen 7 7800X3D", gpu: "NVIDIA GeForce RTX 4070 (12 GB)", ramGB: 32 }, token); await app("now", { title: "Minecraft", fps: 144 }, token);
        let p = (await B(J + "person?slug=jacob"))[1]; assert.equal(p.now.game.title, "Minecraft"); assert.equal(p.rig.ramGB, 32); assert.match(db.getUser(ID(1)).pc_specs, /4070/);
        assert.equal((await B(J + "side"))[1].now[0].by.slug, "jacob"); assert.equal((await app("me", null, token))[1].page, "/junkies/u/jacob"); assert.equal((await app("me", null, db.boosterToken(ID(2))))[1].people[0].game, "Minecraft");
        await app("session", { title: "Minecraft", minutes: 95, fps: 141.6, low: 90 }, token); p = (await B(J + "person?slug=jacob"))[1]; assert.equal(p.now, null); assert.deepEqual([p.session.minutes, p.session.fps], [95, 142]);
        // music only shows once they say so
        assert.equal((await A(J + "listening", { title: "Resonance", artist: "HOME", from: "Nightride FM", cover: "javascript:x" }))[1].shown, false); assert.equal((await B(J + "person?slug=jacob"))[1].now, null); assert.equal((await A(J + "now"))[1].now.song.title, "Resonance");
        await A(J + "page", { hear: true }); p = (await B(J + "person?slug=jacob"))[1]; assert.equal(p.now.song.artist, "HOME"); assert.equal(p.now.song.cover, ""); assert.equal(p.page.hear, undefined, "the switch itself is private");
        // hiding their games hides all of it
        await A(J + "join", { slug: "jacob", open: false }); p = (await B(J + "person?slug=jacob"))[1]; assert.equal(p.now, null); assert.equal(p.rig, null);
        await app("unlink", {}, token); assert.equal((await app("me", null, token))[0], 401); assert.equal(db.boosterOf(ID(1)), null);
    } finally { await dash.close(); }
});
