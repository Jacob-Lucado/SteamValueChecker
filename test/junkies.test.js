import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createDashboard } from "../src/dashboard/server.js";
import { autoShelf, mentionsIn, tagsIn, youtubeId } from "../junkies/server/store.js";

const ID = n => String(200000000000000000n + BigInt(n)), DAY = 86400_000;

test("Steam decides the shelf until the person does", () => {
    const now = Date.now(), at = (g, o) => autoShelf({ minutes: 600, last_played: now - 100 * DAY, ...g }, { now, ...o });
    assert.equal(at({ min_2w: 90 }).shelf, "playing"); assert.equal(at({ minutes: 0 }).why, "Never opened"); assert.equal(at({ ach_total: 5, ach_done: 5 }).shelf, "beaten");
    assert.deepEqual([at({}).shelf, at({}).ask], ["paused", undefined]); assert.equal(at({}, { mainHours: 9 }).ask, true, "past the story and stopped: ask, don't assume");
    assert.equal(at({ min_2w: 90 }, { picked: "dropped" }).shelf, "dropped");
    assert.deepEqual(tagsIn("#Hades and #hades, not a#b"), ["hades"]); assert.deepEqual(mentionsIn("hi @Moth_wing mail@x.com"), ["moth_wing"]);
    assert.equal(youtubeId("https://youtu.be/dQw4w9WgXcQ?t=3"), "dQw4w9WgXcQ"); assert.equal(youtubeId("https://evil.example/watch?v=dQw4w9WgXcQ"), null);
});

test("Game Junkies: joining, posting, privacy, messages, runs and the admin panel", async () => {
    const db = openDb(":memory:"); let who = 1;
    const steamFetch = async u => ({ ok: true, status: 200, json: async () => (/GetItems/.test(u) ? { response: { store_items: [{ success: 1, appid: 10, id: 10, name: "Hades", type: 0 }] } } : {}) });
    const dash = createDashboard({ db, steamFetch, itad: { getGiveawayList: async () => [], lookupShopIds: async () => new Map() }, rest: { authorizeUrl: s => "https://d.example/?state=" + s, login: async () => ({ user: { id: ID(who), username: "u" + who, avatar: null }, guilds: [] }) }, config: { publicUrl: "http://localhost:3000", port: 0, host: "127.0.0.1", clientId: "1", ownerId: ID(1) } });
    const { port } = await dash.listen(0, "127.0.0.1"), base = `http://127.0.0.1:${port}`;
    const enter = async n => {
        who = n; const a = await fetch(base + "/auth/login?next=junkies", { redirect: "manual" }), ck = a.headers.getSetCookie().map(c => c.split(";")[0]).join("; ");
        const b = await fetch(`${base}/auth/callback?code=x&state=${new URL(a.headers.get("location")).searchParams.get("state")}`, { redirect: "manual", headers: { Cookie: ck } }); assert.equal(b.headers.get("location"), "/junkies");
        const Cookie = b.headers.getSetCookie().map(c => c.split(";")[0]).filter(c => !c.endsWith("=")).join("; ");
        return async (p, body) => { const r = await fetch(base + p, body ? { method: "POST", headers: { Cookie, "Content-Type": "application/json", "X-Requested-With": "dashboard" }, body: JSON.stringify(body) } : { headers: { Cookie } }); return [r.status, await r.json()]; };
    };
    try {
        const A = await enter(1), B = await enter(2), J = "/api/junkies/", out = async p => (await fetch(base + p)).status;
        assert.equal((await A(J + "post", { body: "hi" }))[0], 403, "no posting without a name");
        assert.equal((await A(J + "join", { slug: "jacob", open: true }))[0], 200); assert.equal((await B(J + "join", { slug: "moth", open: false }))[0], 200);
        const [st, r] = await A(J + "post", { body: "hello @moth #first", appid: 10, poll: ["yes", "no"] }); assert.equal(st, 200); assert.equal(r.item.game, "Hades"); assert.ok(db.listNotifications(ID(2), 5).some(n => /mentioned/.test(n.title)));
        assert.equal((await B(J + "vote", { id: r.item.id, pick: 0 }))[1].poll.options[0].n, 1); assert.equal((await B(J + "vote", { id: r.item.id, pick: 1 }))[0], 409);
        assert.equal((await B(J + "timeline?tag=first"))[1].items.length, 1); assert.equal((await A("/api/social/feed"))[1].items.length, 1, "posts reach the older feed too");
        // games stay private unless their owner shows them
        db.syncSteamGames(ID(2), [{ itad_id: "a", title: "Hades", appid: 10, minutes: 300, lastPlayed: 0, recent: 0 }]);
        assert.equal((await A(J + "shelf?slug=moth"))[0], 403); assert.equal((await A(J + "person?slug=moth"))[1].counts, null); assert.equal((await A(J + "game?id=10"))[1].people.length, 0);
        // messages need both sides to follow
        assert.equal((await A(J + "dm", { slug: "moth", body: "yo" }))[0], 403); db.follow(ID(1), ID(2), true); db.follow(ID(2), ID(1), true); assert.equal((await A(J + "dm", { slug: "moth", body: "yo" }))[0], 200); assert.equal((await B(J + "dms"))[1].chats[0].unread, 1);
        assert.equal(await out("/api/junkies/dms"), 401); assert.equal(db.exportUser(ID(2)).game_junkies.messages[0].way, "received");
        // squads fill up, and nobody gets a seat that isn't there
        const [q1, q2] = await A(J + "squad", { appid: 10, size: 2, note: "chill" }); assert.equal(q1, 200); assert.equal((await B(J + "squad/join", { id: q2.squad.id }))[1].squad.people.length, 2); assert.equal(db.gjSquadJoin(q2.squad.id, ID(9)), false); assert.equal((await A(J + "squad", { appid: 10, size: 99 }))[0], 400);
        assert.equal((await A(J + "timeline"))[1].items[0].squad.people.length, 2); await A(J + "squad/join", { id: q2.squad.id, on: false }); assert.equal((await A(J + "squads"))[1].squads.length, 0);
        const bad = (await B(J + "squad", { appid: 10, size: 3 }))[1].squad.id; assert.equal((await B("/api/admin/junkies/group", { squad: bad }))[0], 403); assert.equal((await A("/api/admin/junkies/groups"))[1].squads.length, 1); await A("/api/admin/junkies/group", { squad: bad }); assert.equal((await A(J + "squads"))[1].squads.length, 0);
        // crews: ask, get let in, then post
        const slug = (await A(J + "crew", { name: "Backlog Boys", icon: "🔥", closed: true }))[1].slug; assert.equal(slug, "backlog-boys"); assert.equal((await B(J + "crew/join", { slug }))[1].role, "asked"); assert.equal((await B(J + "post", { body: "let me in", crew: slug }))[0], 403);
        assert.equal((await B(J + "crew/member", { slug, who: "moth", action: "let" }))[0], 403); await A(J + "crew/member", { slug, who: "moth", action: "let" }); assert.equal((await B(J + "post", { body: "made it", crew: slug }))[1].item.crew.slug, slug); assert.equal((await A(J + "timeline?crew=" + slug))[1].items.length, 1);
        assert.equal((await A("/api/social/feed"))[1].items.some(i => /^gj/.test(i.kind)), false, "new kinds stay out of the older feed");
        assert.ok((await A(J + "stickers"))[1].stickers.find(x => x.id === "crew").got);
        // tonight only picks games everyone owns, and asking makes a squad
        db.syncSteamGames(ID(1), [{ itad_id: "a", title: "Hades", appid: 10, minutes: 30, lastPlayed: 0, recent: 0 }]); assert.equal((await A(J + "tonight?with=moth"))[0], 403, "a closed library stays closed"); await B(J + "join", { slug: "moth", open: true }); db.saveAppTags(10, ["Action"], ["Online Co-op"]);
        const tn = (await A(J + "tonight?with=moth"))[1]; assert.equal(tn.picks[0].title, "Hades"); const tq = await A(J + "tonight", { appid: 10, with: ["moth"] }); assert.equal(tq[0], 200); await A(J + "squad/join", { id: tq[1].squad, on: false });
        // a cup: two sign up, one reports, the other agrees, and it goes on the timeline
        const cup = (await A(J + "cup", { name: "Mini cup", appid: 10, size: 4, bestOf: 3, starts: Date.now() + 3600_000 }))[1].cup.id; await A(J + "cup/join", { id: cup }); await B(J + "cup/join", { id: cup }); assert.equal((await B(J + "cup/run", { id: cup, action: "draw" }))[0], 403);
        assert.equal((await A(J + "cup/run", { id: cup, action: "draw" }))[1].cup.rounds.length, 1); const bIsA = db.gjCupMatches(cup)[0].a === ID(2), sc = bIsA ? { a: 2, b: 1 } : { a: 1, b: 2 }; assert.equal((await B(J + "cup/score", { id: cup, round: 0, slot: 0, a: 3, b: 0 }))[0], 400, "first to two");
        assert.equal((await B(J + "cup/score", { id: cup, round: 0, slot: 0, ...sc }))[1].cup.state, "live"); assert.equal((await B(J + "cup/score", { id: cup, round: 0, slot: 0, ok: true }))[0], 403, "nobody agrees with themselves");
        const fin = (await A(J + "cup/score", { id: cup, round: 0, slot: 0, ok: true }))[1].cup; assert.equal(fin.champion.by.slug, "moth"); assert.equal((await A(J + "timeline"))[1].items[0].kind, "gjcupwon"); assert.ok((await B(J + "stickers"))[1].stickers.find(x => x.id === "cup1").got);
        // eight seats, five players: three free passes, then drop-outs hand over the win
        const c5 = db.gjCupMake(ID(1), { name: "Byes", appid: 10, title: "Hades", size: 8, team: 1, bestOf: 1, note: "", starts: Date.now() + 1 }); for (let i = 1; i <= 5; i++) { if (i > 2) db.upsertUser?.(ID(i), "u" + i); try { db.gjCupJoin(c5, ID(i), ""); } catch { /* no such person here */ } }
        await B(J + "join", { slug: "moth", open: false });
        // a run ends when Steam says so
        assert.equal((await B(J + "run", { appid: 10, goal: "ten", days: 7 }))[0], 200); db.syncSteamGames(ID(2), [{ itad_id: "a", title: "Hades", appid: 10, minutes: 900, lastPlayed: 0, recent: 600 }]); assert.ok((await B(J + "runs"))[1].mine[0].done > 0);
        // a page only takes looks and links from the list
        assert.equal((await A(J + "page", { skin: "<b>" }))[0], 400); assert.equal((await A(J + "page", { skin: "game", game: 11, colors: ["#fff000", "#000fff"] }))[0], 400, "only a game you own"); assert.equal((await A(J + "page", { skin: "classic", mood: 2, song: "https://evil.example/x" }))[0], 400); assert.equal((await A(J + "page", { skin: "classic", mood: 2 }))[1].page.skin, "classic");
        // the admin panel is the owner's
        assert.equal((await B("/api/admin/junkies"))[0], 403); assert.equal(await out("/api/admin/junkies"), 401); assert.equal((await A("/api/admin/junkies"))[1].stats.people, 2);
        await A("/api/admin/junkies/settings", { words: ["Slurp"], posting: true }); assert.equal((await B(J + "post", { body: "what a slurp" }))[0], 400); assert.equal((await B(J + "post", { body: "slurping is fine" }))[0], 200);
        await A("/api/admin/junkies/settings", { posting: false }); assert.equal((await B(J + "post", { body: "still here" }))[0], 403);
        const page = await (await fetch(`${base}/junkies/post/${r.item.id}`)).text(); assert.match(page, /<title>jacob on Game Junkies/); assert.match(await (await fetch(base + "/junkies/admin")).text(), /noindex/); assert.equal(await out("/junkies/_/routes.js"), 404);
        db.deleteUser(ID(2)); assert.equal((await A(J + "dm?slug=jacob"))[1].messages?.length ?? 0, 0); assert.equal(db.gjPerson(ID(2)), null); assert.equal(db.gjCrew("backlog-boys").members, 1); db.deleteUser(ID(1)); assert.equal(db.gjCrew("backlog-boys"), null);
    } finally { await dash.close(); }
});

test("Game Junkies: a list for the year", async () => {
    const db = openDb(":memory:"); let who = 1;
    const steamFetch = async u => ({ ok: true, status: 200, json: async () => (/GetItems/.test(u) ? { response: { store_items: [{ success: 1, appid: 10, id: 10, name: "Hades", type: 0 }] } } : {}) });
    const dash = createDashboard({ db, steamFetch, itad: { getGiveawayList: async () => [], lookupShopIds: async () => new Map() }, rest: { authorizeUrl: s => "https://d.example/?state=" + s, login: async () => ({ user: { id: ID(who), username: "u" + who, avatar: null }, guilds: [] }) }, config: { publicUrl: "http://localhost:3000", port: 0, host: "127.0.0.1", clientId: "1", ownerId: ID(1) } });
    const { port } = await dash.listen(0, "127.0.0.1"), base = `http://127.0.0.1:${port}`;
    const enter = async n => {
        who = n; const a = await fetch(base + "/auth/login?next=junkies", { redirect: "manual" }), ck = a.headers.getSetCookie().map(c => c.split(";")[0]).join("; ");
        const b = await fetch(`${base}/auth/callback?code=x&state=${new URL(a.headers.get("location")).searchParams.get("state")}`, { redirect: "manual", headers: { Cookie: ck } }); assert.equal(b.headers.get("location"), "/junkies");
        const Cookie = b.headers.getSetCookie().map(c => c.split(";")[0]).filter(c => !c.endsWith("=")).join("; ");
        return async (p, body) => { const r = await fetch(base + p, body ? { method: "POST", headers: { Cookie, "Content-Type": "application/json", "X-Requested-With": "dashboard" }, body: JSON.stringify(body) } : { headers: { Cookie } }); return [r.status, await r.json()]; };
    };
    try {
        const A = await enter(1), B = await enter(2), J = "/api/junkies/"; await A(J + "join", { slug: "jacob", open: true }); await B(J + "join", { slug: "moth", open: false });
        // the year's list: three games make a post, Steam ticks them off, and a closed page keeps its list to itself
        db.syncSteamGames(ID(1), [1, 2, 3].map(n => ({ itad_id: "g" + n, title: "Game " + n, appid: n, minutes: 90, lastPlayed: 0, recent: 0 })));
        for (const appid of [1, 2, 3]) assert.equal((await A(J + "list", { appid }))[0], 200); assert.equal((await A(J + "list", { appid: 1 }))[0], 400); assert.equal((await B(J + "list?slug=jacob"))[1].games.length, 3);
        const L1 = (await A(J + "list", { appid: 2, done: true }))[1].games; assert.ok(L1.find(g => g.appid === 2).done); assert.equal((await A(J + "list", { appid: 2, done: false }))[1].games.filter(g => g.done).length, 0); assert.equal((await A(J + "list", { appid: 3, drop: true }))[1].games.length, 2);
        assert.equal((await A(J + "list?slug=moth"))[0], 403); assert.ok((await A(J + "timeline"))[1].items.some(i => i.kind === "gjlistdone" && i.appid === 2)); assert.equal((await fetch(base + J + "list")).status, 200);
    } finally { await dash.close(); }
});

