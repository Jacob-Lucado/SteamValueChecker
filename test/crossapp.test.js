import { test } from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createDashboard } from "../src/dashboard/server.js";
import { setProfile } from "../src/profile.js";
import { createDaily, dailyFor, dayKey } from "../src/arcadedaily.js";

const ID = "200000000000000001";

test("Today's three: the same for everyone, paid once, and a streak that a missed day ends", () => {
    for (let i = 0; i < 60; i++) { const L = dailyFor(dayKey(Date.parse("2026-12-26") + i * 86400_000)); assert.equal(new Set(L.map(j => j.text)).size, 3); assert.notEqual(L[0].game, L[1].game); }
    const M = new Map(); let t = Date.parse("2026-12-26T10:00:00Z"); const D = createDaily({ db: { getMeta: k => M.get(k), setMeta: (k, v) => M.set(k, v) }, now: () => t });
    const all = () => { for (const j of dailyFor(dayKey(t))) for (let i = 0; i < 3; i++) D.played("1", { game: j.game ?? (i % 2 ? "runner" : "gp"), score: 3000, won: true, dist: 9999, kills: 99, rooms: 9, wins: 2 }); };
    all(); assert.equal(D.view("1").streak, 1); assert.equal(M.get("towncr:1"), "85"); all(); assert.equal(M.get("towncr:1"), "85", "a job pays once a day");
    t += 86400_000; all(); assert.equal(D.view("1").streak, 2); t += 2 * 86400_000; assert.equal(D.view("1").streak, 0); assert.equal(D.view("1").best, 2);
});

test("a haul from the extension becomes a post with real games only", async () => {
    const db = openDb(":memory:");
    const itad = { getGiveawayList: async () => [], lookupShopIds: async () => new Map(), lookupTitles: async l => l.map(title => (/Hades|Celeste/.test(title) ? { title, id: "id-" + title, matched: title } : { title, id: null })),
        getPrices: async ids => new Map(ids.map(id => [id, { deals: [{ shop: { id: 61, name: "Steam" }, price: { amount: 10, currency: "USD" }, regular: { amount: 25, currency: "USD" }, cut: 60 }] }])), steamAppIds: async ids => new Map(ids.map(id => [id, 1145360])) };
    const dash = createDashboard({ db, itad, steamFetch: async () => ({ ok: true, status: 200, json: async () => ({}) }), rest: {}, config: { publicUrl: "http://localhost:3000", port: 0, host: "127.0.0.1", clientId: "1", ownerId: ID } });
    const { port } = await dash.listen(0, "127.0.0.1"), post = async (code, body) => { const r = await fetch(`http://127.0.0.1:${port}/api/grabber/haul`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${code}` }, body: JSON.stringify(body) }); return [r.status, await r.json()]; };
    try {
        db.ensureUser(ID); const code = db.createGrabberToken(ID), body = { titles: ["Hades", "Celeste", "AAAAA-BBBBB-CCCCC"], store: "humble" };
        assert.equal((await post("svcg_nope", body))[0], 401); assert.equal((await post(code, body))[0], 403, "needs a name on Game Junkies");
        setProfile(db, ID, { enabled: true, slug: "jacob" }); db.gjJoin(ID, { open: true, bio: "" }); await new Promise(r => setTimeout(r, 1600));
        const [st, r] = await post(code, body); assert.equal(st, 200, JSON.stringify(r)); assert.match(r.url, /junkies/);
        const it = (await (await fetch(`http://127.0.0.1:${port}/api/junkies/timeline`)).json()).items[0]; assert.equal(it.kind, "gjhaul"); assert.equal(it.data.n, 2); assert.equal(it.data.worth, 50); assert.ok(!JSON.stringify(it).includes("AAAAA"));
    } finally { await dash.close?.(); }
});
