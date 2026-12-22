import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createNotifier } from "../src/notify.js";
import { runCycle, schedule, describeFailures } from "../src/poller.js";
import { alertEmbed } from "../src/render.js";

const deal = (amount, regular, shop = "GOG") => ({ shop: { name: shop }, price: { amount, currency: "USD" }, regular: { amount: regular, currency: "USD" }, cut: 0, url: "https://deal.example/x" });

function setup({ dmFails = false, channelFails = false, prices } = {}) {
    const db = openDb(":memory:");
    const sent = [];
    const discord = {
        sendDm: async (id, p) => { if (dmFails) throw new Error("Cannot send messages to this user"); sent.push({ via: "dm", id, p }); },
        sendChannel: async (id, p) => { if (channelFails) throw new Error("Missing Access"); sent.push({ via: "channel", id, p }); }
    };
    const calls = [];
    const itad = {
        getPrices: async (ids, region) => { calls.push({ ids: [...ids], region }); return new Map(ids.map(id => [id, prices[id] ?? { deals: [] }])); }
    };
    return { db, sent, calls, itad, notifier: createNotifier({ db, discord }) };
}

const on = (db, user, ids, guild = "g1") => { db.ensureUser(user, guild); db.addItems(user, ids.map(id => ({ itad_id: id, title: `Title ${id}` }))); };

test("DM is the default, and the alert is remembered so it is not repeated", async () => {
    const t = setup({ prices: { a: { deals: [deal(10, 20)] } } });
    on(t.db, "u1", ["a"]);
    const s1 = await runCycle(t);
    assert.deepEqual([s1.alerts, s1.delivered, s1.failed], [1, 1, 0]);
    assert.equal(t.sent[0].via, "dm");
    assert.equal(t.sent[0].p.embeds[0].title, "Title a is 50% off");
    const s2 = await runCycle(t);
    assert.equal(s2.alerts, 0);
    assert.equal(t.sent.length, 1);
});

test("price lookups are shared between users and batched per region", async () => {
    const t = setup({ prices: { a: { deals: [deal(10, 20)] } } });
    on(t.db, "u1", ["a"]); on(t.db, "u2", ["a"]);
    await runCycle(t);
    assert.equal(t.calls.length, 1);
    assert.deepEqual(t.calls[0].ids, ["a"]);
    assert.equal(t.sent.length, 2);
});

test("a closed DM falls back to the server channel with a mention", async () => {
    const t = setup({ dmFails: true, prices: { a: { deals: [deal(10, 20)] } } });
    on(t.db, "u1", ["a"]);
    t.db.setGuildChannel("g1", "chan", "admin");
    const s = await runCycle(t);
    assert.equal(s.delivered, 1);
    assert.equal(t.sent[0].via, "channel");
    assert.equal(t.sent[0].id, "chan");
    assert.match(t.sent[0].p.content, /^<@u1>/);
    assert.deepEqual(t.sent[0].p.allowedMentions, { users: ["u1"], parse: [] });
    assert.equal(t.db.getUser("u1").dm_failures, 1);
});

test("a member who opts for channel delivery gets no DM at all", async () => {
    const t = setup({ prices: { a: { deals: [deal(10, 20)] } } });
    on(t.db, "u1", ["a"]);
    t.db.updateUser("u1", { delivery: "channel" });
    t.db.setGuildChannel("g1", "chan", "admin");
    await runCycle(t);
    assert.deepEqual(t.sent.map(x => x.via), ["channel"]);
});

test("failed delivery is not marked as alerted; a member who can't be reached is set aside for a day, then tried again", async () => {
    const t = setup({ dmFails: true, prices: { a: { deals: [deal(10, 20)] } } });
    on(t.db, "u1", ["a"]); // no alert channel set
    const s1 = await runCycle(t);
    assert.deepEqual([s1.delivered, s1.failed, s1.unreachable], [0, 1, 1]);
    assert.equal(t.db.listItems("u1")[0].last_alert_price, null);
    // DMs open up later, but within the day the alert waits (no hourly retries at someone who can't be reached)
    const t2 = { ...t, notifier: createNotifier({ db: t.db, discord: { sendDm: async (id, p) => t.sent.push({ via: "dm", id, p }), sendChannel: async () => {} } }) };
    const s2 = await runCycle(t2);
    assert.deepEqual([s2.delivered, s2.paused], [0, 1]);
    // a day later it goes out
    const s3 = await runCycle({ ...t2, now: () => Date.now() + 25 * 3_600_000 });
    assert.equal(s3.delivered, 1);
});

test("channel delivery with a broken channel fails cleanly", async () => {
    const t = setup({ dmFails: true, channelFails: true, prices: { a: { deals: [deal(10, 20)] } } });
    on(t.db, "u1", ["a"]);
    t.db.setGuildChannel("g1", "chan", "admin");
    const s = await runCycle(t);
    assert.equal(s.failed, 1);
});

test("paused users get nothing; a further drop alerts again; a finished sale resets", async () => {
    const prices = { a: { deals: [deal(10, 20)] } };
    const t = setup({ prices });
    on(t.db, "u1", ["a"]);
    t.db.updateUser("u1", { paused: 1 });
    assert.equal((await runCycle(t)).alerts, 0);
    t.db.updateUser("u1", { paused: 0 });
    await runCycle(t);
    prices.a = { deals: [deal(7, 20)] };
    assert.equal((await runCycle(t)).alerts, 1);
    assert.equal(t.sent.at(-1).p.embeds[0].title, "Title a: price dropped again");
    prices.a = { deals: [deal(20, 20)] };
    await runCycle(t);
    assert.equal(t.db.listItems("u1")[0].last_alert_price, null);
    prices.a = { deals: [deal(10, 20)] };
    assert.equal((await runCycle(t)).alerts, 1);
});

test("many alerts for one person are grouped into few messages", async () => {
    const ids = Array.from({ length: 12 }, (_, i) => `g${i}`);
    const prices = Object.fromEntries(ids.map(id => [id, { deals: [deal(10, 20)] }]));
    const t = setup({ prices });
    on(t.db, "u1", ids);
    await runCycle(t);
    assert.deepEqual(t.sent.map(x => x.p.embeds.length), [1, 1, 1], "each message shows one game at a time");
    assert.deepEqual(t.sent.map(x => Number(x.p.components[0].components[1].label.split(" / ")[1])), [5, 5, 2], "and pages through the rest");
});

test("a failed price lookup leaves alerts for the next run", async () => {
    const t = setup({});
    on(t.db, "u1", ["a"]);
    t.itad.getPrices = async () => { throw Object.assign(new Error("x"), { code: "network" }); };
    const s = await runCycle(t);
    assert.equal(s.alerts, 0);
});

test("alert embed only links to https urls", () => {
    const now = { price: 5, regular: 10, discount: 0.5, shop: "GOG", atl: 4, currency: "USD", url: "javascript:alert(1)" };
    assert.equal(alertEmbed({ title: "X" }, now, { trigger: "any sale" }).url, undefined);
    assert.equal(alertEmbed({ title: "X" }, { ...now, url: "https://ok.example" }, { trigger: "any sale" }).url, "https://ok.example");
});

test("the scheduler never overlaps runs", async () => {
    let ticks, running = 0, max = 0, runs = 0;
    const stop = schedule(async () => { runs++; running++; max = Math.max(max, running); await new Promise(r => setTimeout(r, 20)); running--; }, 1000, {
        setIntervalImpl: fn => { ticks = fn; return {}; }, clearIntervalImpl: () => {}
    });
    ticks(); ticks();
    await new Promise(r => setTimeout(r, 60));
    assert.equal(max, 1);
    assert.equal(runs, 1);
    stop();
});

test("the weekly digest links each game and keeps the games for the dashboard to expand", async () => {
    const { digestEmbed, digestItems } = await import("../src/render.js");
    const rows = [
        { title: "Gore Doctor", itad_id: "id-gore", appid: 123, discount: 0.9, best: { price: 1.69, shop: "Steam", url: "https://store.steampowered.com/app/123" }, verdict: { level: "great" } },
        { title: "No Link Game", itad_id: "id-x", discount: 0.5, best: { price: 5, shop: "Fanatical", url: "javascript:alert(1)" } },
        { title: "Not on sale", itad_id: "id-n", discount: 0, best: { price: 9, shop: "Steam" } }
    ];
    const e = digestEmbed(rows, "USD");
    assert.match(e.description, /\[\*\*Gore Doctor\*\*\]\(https:\/\/store\.steampowered\.com\/app\/123\)/);
    assert.doesNotMatch(e.description, /javascript:/);
    const items = digestItems(rows, "USD");
    assert.equal(items.length, 2);
    assert.equal(items[0].title, "Gore Doctor"); assert.equal(items[0].low, true); assert.equal(items[0].discount, 90);
    assert.match(items[0].image, /^https:\/\/.*123/); assert.equal(items[1].url, null);

    const db = openDb(":memory:"); db.ensureUser("5550001");
    const { createNotifier } = await import("../src/notify.js");
    const n = createNotifier({ db, discord: { sendDm: async () => {}, sendChannel: async () => {} } });
    await n.deliver(db.getUser("5550001"), { embeds: [e] }, "digest", { items });
    const row = db.listNotifications("5550001")[0];
    assert.equal(JSON.parse(row.extra).items.length, 2);
});

test("price ceiling and record-lows-only hold alerts back, and starred games always come through", async () => {
    const t = setup({ prices: { a: { deals: [deal(30, 60)] }, b: { deals: [deal(8, 10)] } } });
    on(t.db, "u1", ["a", "b"]);
    t.db.updateUser("u1", { max_price: 10 });
    const s1 = await runCycle(t);
    assert.equal(s1.delivered, 1, "only the 8 dollar game is under the ceiling");
    t.db.updateUser("u1", { max_price: 0, lows_only: 1 });
    const s2 = await runCycle(t);
    assert.equal(s2.delivered, 0, "neither price is a record low");
    t.db.setPriority("u1", "a", 1);
    const s3 = await runCycle(t);
    assert.equal(s3.delivered, 1, "starred games ignore the filters");
});

test("match score: fits are shown only with enough library data, and rank by how much you play", async () => {
    const { matchScore } = await import("../src/taste.js");
    const profile = { tagged: 5, genres: [{ name: "RPG", share: 0.5 }, { name: "Action", share: 0.3 }, { name: "Indie", share: 0.2 }] };
    assert.equal(matchScore({ ...profile, tagged: 1 }, { genres: ["RPG"] }), null);
    assert.equal(matchScore(profile, null), null);
    const rpg = matchScore(profile, { genres: ["RPG", "Action"] });
    const racing = matchScore(profile, { genres: ["Racing"] });
    assert.ok(rpg.pct > 80 && racing.pct === 0, JSON.stringify([rpg, racing]));
    assert.deepEqual(rpg.matched, ["RPG", "Action"]);
    const e = alertEmbed({ title: "G", id: 1 }, { price: 5, regular: 10, discount: 0.5, currency: "USD", shop: "Steam" }, { trigger: "any sale", match: rpg });
    assert.ok(e.fields.some(f => f.name.includes("Match")));
});

test("next likely sale is a guess from past drops, and stays quiet without enough of them", async () => {
    const { nextSale, priceInsight } = await import("../src/insight.js");
    const DAY = 86400_000, now = Date.UTC(2026, 10, 4);
    const at = d => now - d * DAY;
    const pts = [{ t: at(330), price: 20 }, { t: at(300), price: 10 }, { t: at(290), price: 20 }, { t: at(210), price: 10 }, { t: at(200), price: 20 }, { t: at(120), price: 10 }, { t: at(110), price: 20 }];
    const n = nextSale(pts, now);
    assert.match(n.text, /about every 13 weeks/);
    assert.ok(n.at > now);
    assert.equal(nextSale(pts.slice(0, 4), now), null);
    assert.match(priceInsight(pts, 20, { now }).text, /📅/);
});

test("schedule can hold back its first run so a restart doesn't fire everything at once", async () => {
    let runs = 0;
    const stop = schedule(async () => { runs++; }, 100000, { firstRunMs: 30 });
    assert.equal(runs, 0);
    await new Promise(r => setTimeout(r, 80));
    assert.equal(runs, 1);
    stop();
});

test("someone who skips VR-only or Early Access sale alerts doesn't get them, and others still do", async () => {
    const { configureFacts } = await import("../src/gamefacts.js");
    const stores = { 1: { vr: "only", earlyAccess: false }, 2: { vr: null, earlyAccess: true }, 3: { vr: "supported", earlyAccess: false } };
    configureFacts({ store: { meta: async appid => stores[appid] } });
    try {
        const t = setup({ prices: { a: { deals: [deal(10, 20)] }, b: { deals: [deal(10, 20)] }, c: { deals: [deal(10, 20)] } } });
        for (const u of ["skipper", "keen"]) { t.db.ensureUser(u, "g1"); t.db.addItems(u, [{ itad_id: "a", title: "VR only", appid: 1 }, { itad_id: "b", title: "Early one", appid: 2 }, { itad_id: "c", title: "VR ready", appid: 3 }]); }
        t.db.updateUser("skipper", { hide_facts: "alertvr,alertearly" });
        const s = await runCycle(t);
        const titles = id => t.sent.filter(x => x.id === id).map(x => JSON.stringify(x.p)).join("|"); // several games share one card, so look at the whole message
        assert.doesNotMatch(titles("skipper"), /VR only|Early one/);
        assert.match(titles("skipper"), /VR ready/);
        assert.match(titles("keen"), /VR only/); assert.match(titles("keen"), /Early one/);
        assert.equal(s.skipped, 2);
        const again = await runCycle(t);
        assert.equal(again.alerts, 0, "the skipped ones are remembered, not retried every hour");
    } finally { configureFacts(null); }
});

test("the hourly alert summary says why deliveries failed and which servers' alert channels are refusing", async () => {
    const t = setup({ dmFails: true, prices: { a: { deals: [deal(10, 20)] }, b: { deals: [deal(10, 20)] } } });
    t.notifier = createNotifier({ db: t.db, discord: { sendDm: async () => { throw new Error("Cannot send messages to this user"); }, sendChannel: async () => { throw Object.assign(new Error("Missing Access"), { status: 403, detail: "Missing Access (code 50001)" }); } } });
    t.db.setGuildChannel("g1", "chan1", "owner");
    on(t.db, "u1", ["a"]); on(t.db, "u2", ["b"]);
    t.db.updateUser("u1", { delivery: "channel" });        // the alert channel refuses the post
    t.db.updateUser("u2", { guild_id: null });              // DMs closed, no alert channel at all
    const s = await runCycle(t);
    assert.equal(describeFailures(s), "the server's alert channel refused the post: 1. Alert channels failing: server g1 (1, 403 Missing Access)");
    assert.equal(s.unreachable, 1, "closed DMs with nowhere else to go are counted apart: that's the member's choice, not an outage");
    assert.equal(describeFailures({}), "", "nothing failed, nothing to say");
});
