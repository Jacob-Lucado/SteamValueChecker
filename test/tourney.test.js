import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { buildRobin, buildSingle, nextSlot, robinTable, roundName, seedOrder } from "../src/tourney.js";
import { createTourneyService } from "../src/tourneysvc.js";
import { bracketSvg } from "../src/tourneysvg.js";

test("seeding keeps the top two apart until the final", () => {
    assert.deepEqual(seedOrder(4), [1, 4, 2, 3]);
    assert.deepEqual(seedOrder(8), [1, 8, 4, 5, 2, 7, 3, 6]);
});

test("a single-elimination bracket gives byes to the top seeds and nobody plays a bye", () => {
    const m = buildSingle(["a", "b", "c", "d", "e"]);
    const r1 = m.filter(x => x.round === 1);
    assert.equal(r1.length, 4); assert.equal(m.filter(x => x.round === 2).length, 2); assert.equal(m.filter(x => x.round === 3).length, 1);
    assert.deepEqual(r1.filter(x => !x.p1 || !x.p2).map(x => x.p1 ?? x.p2).sort(), ["a", "b", "c"]);
    assert.ok(r1.every(x => x.p1 || x.p2), "never two byes in one match");
    assert.deepEqual(nextSlot(1, 3, 3), { round: 2, pos: 1, slot: "p2" });
    assert.equal(nextSlot(3, 0, 3), null);
    assert.equal(roundName(3, 3), "Final"); assert.equal(roundName(1, 4), "Round 1"); assert.equal(roundName(2, 4), "Quarterfinals");
});

test("round robin: everyone meets everyone once, and the table sorts by points then head to head", () => {
    const m = buildRobin(["a", "b", "c", "d", "e"]);
    assert.equal(m.length, 10);
    const pairs = new Set(m.map(x => [x.p1, x.p2].sort().join()));
    assert.equal(pairs.size, 10);
    for (const r of new Set(m.map(x => x.round))) { const inRound = m.filter(x => x.round === r).flatMap(x => [x.p1, x.p2]); assert.equal(new Set(inRound).size, inRound.length); }
    const done = (p1, p2, s1, s2) => ({ p1, p2, s1, s2, status: "done" });
    const t = robinTable(["a", "b", "c"], [done("a", "b", 1, 0), done("b", "c", 2, 0), done("c", "a", 3, 0)]);
    assert.ok(t.every(r => r.points === 3 && r.played === 2));
    assert.equal(robinTable(["a", "b"], [done("a", "b", 1, 1)])[0].points, 1);
});

function harness(n = 5) {
    const db = openDb(":memory:"), posts = [], edits = [];
    const discord = { post: async (c, p) => { posts.push(p); return { id: "m" + posts.length }; }, edit: async (c, id, p) => { edits.push([id, p]); } };
    const svc = createTourneyService({ db, discord, publicUrl: "https://svc.example", rand: () => 0.5 });
    const ids = Array.from({ length: n }, (_, i) => "u" + (i + 1));
    return { db, svc, posts, edits, ids };
}

test("a knockout runs from sign-ups to a champion, with both players agreeing on each score", async () => {
    const { db, svc, posts, edits, ids } = harness(5);
    const t = await svc.create({ guildId: "g", channelId: "c", hostId: "u1", title: "Cup", game: "Rocket League", prize: "A key", max: 8 });
    assert.equal(posts[0].components[0].components[0].custom_id, "tn_join:" + t.id);
    for (const u of ids) await svc.join(t.id, u, "Name " + u);
    await assert.rejects(svc.join(t.id, "u1", "x"), /already signed up/);
    await assert.rejects(svc.start(t.id, "u2"), /Only the host/);
    await svc.start(t.id, "u1");
    assert.equal(db.getTourney(t.id).status, "running");
    let ready = db.tourneyMatches(t.id).filter(m => m.status === "ready");
    assert.equal(ready.length, 2, "five players: three byes, so one first-round match and one second-round match are ready");
    assert.ok(posts.some(p => p.embeds?.[0]?.title === "Quarterfinals · Cup"), "a card for the ready match");
    const m = ready.find(x => x.round === 1);
    await assert.rejects(svc.report(m.id, "nobody", 2, 1), /Only the two players/);
    await assert.rejects(svc.report(m.id, m.p1, 1, 1), /can't be level/);
    const first = await svc.report(m.id, m.p1, 2, 1);
    assert.equal(first.result, "waiting");
    await assert.rejects(svc.confirm(m.id, m.p1), /other player has to confirm/);
    await svc.confirm(m.id, m.p2);
    assert.equal(db.getMatch(m.id).winner, m.p1);
    // the rest: the host settles them straight away
    for (let guard = 0; guard < 10 && db.getTourney(t.id).status === "running"; guard++) {
        for (const x of db.tourneyMatches(t.id).filter(x => x.status === "ready")) {
            if (x.p1 !== "u1" && x.p2 !== "u1") { assert.equal((await svc.report(x.id, "u1", 3, 0)).result, "final", "the host's word is final"); continue; }
            await svc.report(x.id, x.p1, 3, 0); await svc.confirm(x.id, x.p2);
        }
    }
    const done = db.getTourney(t.id);
    assert.equal(done.status, "done"); assert.ok(done.winner_id);
    assert.ok(posts.some(p => p.embeds?.[0]?.title?.includes("we have a champion")));
    const last = edits.at(-1)[1];
    assert.match(last.embeds[0].description, /Champion/); assert.equal(last.files[0].name, "bracket.png");
    assert.ok(last.files[0].attachment.length > 1000, "a real PNG");
    const v = svc.view(t.id, { viewerId: "u1" });
    assert.equal(v.winner, db.tourneyPlayers(t.id).find(p => p.discord_id === done.winner_id).name);
    assert.ok(!JSON.stringify(v).includes('"u2"'), "no Discord ids in the page data");
});

test("round robin: results in any order, the table decides it", async () => {
    const { db, svc, ids } = harness(3);
    const t = await svc.create({ guildId: "g", channelId: "c", hostId: "u1", title: "League", format: "robin", max: 4 });
    for (const u of ids) await svc.join(t.id, u, u);
    await svc.start(t.id, "u1");
    const ms = db.tourneyMatches(t.id);
    assert.equal(ms.length, 3); assert.ok(ms.every(m => m.status === "ready"));
    for (const m of ms) { await svc.report(m.id, m.p1, 1, 1); await svc.confirm(m.id, m.p2); }
    const fin = db.getTourney(t.id);
    assert.equal(fin.status, "done"); assert.ok(ids.includes(fin.winner_id));
    assert.equal(svc.view(t.id).table.length, 3);
});

test("limits: names, sizes, five at once per server, and cancelling", async () => {
    const { svc } = harness();
    await assert.rejects(svc.create({ guildId: "g", channelId: "c", hostId: "h", title: " " }), /name/);
    await assert.rejects(svc.create({ guildId: "g", channelId: "c", hostId: "h", title: "x", format: "robin", max: 20 }), /3 to 12/);
    const made = [];
    for (let i = 0; i < 5; i++) made.push(await svc.create({ guildId: "g", channelId: "c", hostId: "h", title: "T" + i }));
    await assert.rejects(svc.create({ guildId: "g", channelId: "c", hostId: "h", title: "Six" }), /already has 5/);
    await assert.rejects(svc.cancel(made[0].id, "someone"), /Only the host/);
    await svc.cancel(made[0].id, "h");
    await svc.create({ guildId: "g", channelId: "c", hostId: "h", title: "Six" });
});

test("the bracket picture escapes names", () => {
    const svg = bracketSvg({ title: "<Cup>", format: "single", status: "running" }, [{ round: 1, pos: 0, p1: "a", p2: "b", status: "ready" }], new Map([["a", "<script>"], ["b", "B&B"]]));
    assert.ok(!svg.includes("<script>") && svg.includes("&lt;script&gt;") && svg.includes("B&amp;B") && svg.includes("&lt;Cup&gt;"));
});

test("a server with a shop pays the champion in points, and says so", async () => {
    const db = openDb(":memory:"), posts = [], won = [];
    const svc = createTourneyService({ db, discord: { post: async (c, p) => { posts.push(p); return { id: "m" }; }, edit: async () => {} }, rand: () => 0.5, onChampion: async (g, u, t) => { won.push([g, u, t.title]); return 150; } });
    const t = await svc.create({ guildId: "g", channelId: "c", hostId: "h", title: "Duel", max: 2 });
    await svc.join(t.id, "a", "A"); await svc.join(t.id, "b", "B");
    await svc.start(t.id, "h");
    const m = db.tourneyMatches(t.id)[0];
    await svc.report(m.id, "h", 2, 0);
    assert.equal(won.length, 1); assert.equal(won[0][2], "Duel");
    assert.match(posts.at(-1).embeds[0].description, /150 shop points/);
});
