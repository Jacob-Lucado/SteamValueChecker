import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { bestTimes, createInsights } from "../src/insights.js";

test("insights count messages, voice, joins and active members per day, and compare with the period before", () => {
    let t = Date.parse("2026-11-20T15:00:00Z");
    const db = openDb(":memory:"), ins = createInsights({ db, now: () => t });
    ins.onMessage("g", "c1", "a"); ins.onMessage("g", "c1", "b"); ins.onMessage("g", "c2", "a"); ins.onJoin("g"); ins.onVoice("g", ["c", "d"]);
    ins.flush();
    t += 86400_000; ins.onMessage("g", "c1", "a"); ins.onLeave("g");
    const r = ins.report("g", 7);
    assert.equal(r.series.length, 7);
    assert.deepEqual(r.series.slice(-2).map(x => [x.messages, x.active, x.joins, x.leaves, x.voice]), [[3, 4, 1, 0, 2], [1, 1, 0, 1, 0]]);
    assert.deepEqual(r.totals, { messages: 4, voice: 2, joins: 1, leaves: 1, active: 4 });
    assert.deepEqual(r.channels.map(c => [c.channel_id, c.messages]), [["c1", 3], ["c2", 1]]);
    assert.ok(r.tracking);
    assert.equal(ins.report("other", 7).tracking, false);
    t += 9 * 86400_000;
    assert.equal(ins.report("g", 7).drifted, 4, "everyone active earlier and quiet since");
});

test("the busiest hours turn into the viewer's time zone", () => {
    const rows = [{ day: "2026-11-23", hour: 1, messages: 50 }, { day: "2026-11-23", hour: 18, messages: 10 }];
    assert.deepEqual(bestTimes(rows, 0, 1), [{ dow: 1, hour: 1, messages: 50 }]);
    assert.deepEqual(bestTimes(rows, -300, 1), [{ dow: 0, hour: 20, messages: 50 }], "1am Monday UTC is 8pm Sunday in New York");
});

test("old counts are dropped and a forgotten member leaves no trace", () => {
    let t = Date.parse("2026-09-01T12:00:00Z");
    const db = openDb(":memory:"), ins = createInsights({ db, now: () => t });
    ins.onMessage("g", "c", "a"); ins.flush();
    db.forgetInsightsUser("a");
    assert.equal(db.activeBetween("g", "2026-01-01", "2027-01-01"), 0);
    db.pruneInsights("2026-12-01");
    assert.equal(db.activityDays("g", "2026-01-01").length, 0);
});
