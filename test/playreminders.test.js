import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { runPlaytestReminders, phaseOf, reminderEmbed, REMIND_WITHIN_MS } from "../src/playreminders.js";

const T = Date.parse("2026-12-02T15:00:00Z"), H = 3600_000;
const pg = (game, startH, endH, over = {}) => ({ id: `pgg:${game}:1`, source: "playergg", sourceName: "player.gg", game, kind: "playtest", url: "https://player.gg/x", summary: "Alpha Tech Test.", start: T + startH * H, end: T + endH * H, date: T, ...over });

function setup(list, userOver = {}) {
    const db = openDb(":memory:", { now: () => T });
    db.ensureUser("u1", "G"); db.updateUser("u1", { playtest: 1, ...userOver });
    db.addItems("u1", [{ itad_id: "w", title: "Harbor" }]);
    const sent = [];
    const notifier = { deliver: async (u, p) => { sent.push(p); return { ok: true, via: "dm" }; } };
    const run = () => runPlaytestReminders({ db, abg: { latest: async () => list }, notifier, now: () => T });
    return { db, sent, run };
}

test("a test that starts within 30 hours, or ends within them, is due; the rest are not", () => {
    assert.equal(phaseOf(pg("A", 20, 80), T), "open");
    assert.equal(phaseOf(pg("A", 40, 80), T), null, "too far off");
    assert.equal(phaseOf(pg("A", -10, 20), T), "close");
    assert.equal(phaseOf(pg("A", -10, 60), T), null, "plenty of time left");
    assert.equal(phaseOf(pg("A", -20, -1), T), null, "already over");
    assert.equal(phaseOf({ start: undefined, end: undefined }, T), null, "sources without dates never remind");
    assert.equal(REMIND_WITHIN_MS, 30 * H);
});

test("a wishlist game gets one heads-up before it opens, and another before it closes, never twice", async () => {
    const list = [pg("Harbor", 20, 80), pg("Unwatched", 20, 80, { id: "pgg:Unwatched:1" })];
    const w = setup(list);
    assert.deepEqual(await w.run(), { checked: 1, found: 1, delivered: 1, failed: 0, deferred: 0 });
    assert.match(w.sent[0].embeds[0].title, /Harbor playtest opens soon/);
    assert.match(w.sent[0].embeds[0].description, /^Starts <t:\d+:R>/);
    assert.equal((await w.run()).found, 0, "already reminded");
    list[0] = { ...list[0], start: T - 5 * H, end: T + 10 * H };
    assert.equal((await w.run()).delivered, 1);
    assert.match(w.sent[1].embeds[0].title, /closes soon/);
});

test("owned games and skipped sources hold reminders back, and a Steam id match works when names differ", async () => {
    const list = [pg("Harbor", 20, 80)];
    const owned = setup(list); owned.db.syncSteamGames("u1", [{ itad_id: "w", title: "Harbor", appid: 1, minutes: 0, lastPlayed: null }], { track: false });
    assert.equal((await owned.run()).found, 0, "you already own it");
    const skipped = setup(list, { playtest_skip: "playergg" });
    assert.equal((await skipped.run()).found, 0);
    const appMatch = setup([pg("Harbor Reborn", 20, 80, { appid: 2714930 })]);
    appMatch.db.setAppId("u1", "w", 2714930);
    assert.equal((await appMatch.run()).delivered, 1, "matched by Steam id when the names differ");
});

test("a failing source costs nothing and the embed carries the window", async () => {
    const db = openDb(":memory:"); db.ensureUser("u1", "G"); db.updateUser("u1", { playtest: 1 });
    const out = await runPlaytestReminders({ db, abg: { latest: async () => { throw new Error("down"); } }, notifier: {}, now: () => T });
    assert.equal(out.found, 0);
    const e = reminderEmbed(pg("Harbor", 20, 80, { appid: 2714930 }), "open");
    assert.match(e.thumbnail.url, /2714930/); assert.match(e.footer.text, /wishlist/);
});
