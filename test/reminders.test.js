import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { MAX_ACTIVE, createReminders, parseRemindWhen, reminderPayload, REM } from "../src/reminders.js";
import { listPayload } from "../src/reminderhandlers.js";

const NOW = Date.UTC(2026, 10, 30, 17, 0); // Monday 12:00 in New York
const NY = { tz: "America/New_York", now: NOW };

test("reads the ways people say when", () => {
    assert.equal(parseRemindWhen("30m", NY), NOW + 30 * 60_000);
    assert.equal(parseRemindWhen("in 2 hours", NY), NOW + 2 * 3600_000);
    assert.equal(parseRemindWhen("1h30m", NY), NOW + 90 * 60_000);
    assert.equal(parseRemindWhen("in 1 hour and 15 minutes", NY), NOW + 75 * 60_000);
    assert.equal(parseRemindWhen("in 3 days", NY), NOW + 3 * 86400_000);
    assert.equal(parseRemindWhen("2 weeks", NY), NOW + 14 * 86400_000);
    assert.equal(parseRemindWhen("tomorrow 9am", NY), Date.UTC(2026, 11, 1, 14, 0), "9am New York is 14:00 UTC");
    assert.equal(parseRemindWhen("friday 8pm", NY), Date.UTC(2026, 11, 5, 1, 0));
    assert.equal(parseRemindWhen("5 bananas", NY), null);
    assert.equal(parseRemindWhen("", NY), null);
});

function harness() {
    const db = openDb(":memory:"), sent = [], notes = [];
    let t = NOW;
    const r = createReminders({ db, now: () => t, deliver: async x => { sent.push(x); }, notify: x => notes.push(x.text) });
    return { db, r, sent, notes, tick: ms => { t += ms; } };
}

test("a reminder goes off once, on time, with snooze buttons", async () => {
    const { r, sent, notes, tick } = harness();
    const rem = r.add({ userId: "u1", when: "in 10m", text: "Check the @everyone sale" });
    assert.equal(rem.text, "Check the @​everyone sale", "no mass pings through a reminder");
    assert.equal(await r.tick(), 0);
    tick(10 * 60_000);
    assert.equal(await r.tick(), 1); assert.equal(sent[0].id, rem.id); assert.deepEqual(notes, [rem.text]);
    assert.equal(await r.tick(), 0, "not twice");
    assert.deepEqual(r.list("u1"), []);
    const p = reminderPayload(sent[0]);
    assert.deepEqual(p.components[0].components.map(b => b.custom_id), [`${REM.snooze}${rem.id}:10`, `${REM.snooze}${rem.id}:60`, `${REM.snooze}${rem.id}:1440`, `${REM.done}${rem.id}`]);
    assert.deepEqual(p.allowedMentions, { parse: [] });
    // snoozing brings it back
    r.snooze("u1", rem.id, 10 * 60_000);
    assert.throws(() => r.snooze("u2", rem.id, 60_000), /isn't yours/);
    tick(10 * 60_000);
    assert.equal(await r.tick(), 1);
});

test("repeats keep their schedule, and a snooze doesn't move it", async () => {
    const { r, sent, tick } = harness();
    const rem = r.add({ userId: "u1", when: "in 1h", text: "Daily login bonus", repeat: "daily" });
    tick(3600_000); await r.tick();
    assert.equal(r.list("u1")[0].due_at, rem.due_at + 86400_000);
    r.snooze("u1", rem.id, 30 * 60_000);
    assert.equal(r.list("u1").length, 2, "a one-off copy for the snooze");
    tick(30 * 60_000); await r.tick();
    assert.equal(sent.length, 2); assert.equal(r.list("u1").length, 1);
    assert.equal(r.list("u1")[0].repeat, "daily");
});

test("limits: a real time, not in the past, a year at most, and a cap per person", () => {
    const { r } = harness();
    assert.throws(() => r.add({ userId: "u1", when: "whenever", text: "x" }), /couldn't read that time/);
    assert.throws(() => r.add({ userId: "u1", when: NOW - 1000, text: "x" }), /already passed/);
    assert.throws(() => r.add({ userId: "u1", when: "in 400 days", text: "x" }), /a year ahead/);
    assert.throws(() => r.add({ userId: "u1", when: "in 1h", text: "  " }), /What should I remind/);
    for (let n = 0; n < MAX_ACTIVE; n++) r.add({ userId: "u1", when: `in ${n + 1}h`, text: "x" + n });
    assert.throws(() => r.add({ userId: "u1", when: "in 1h", text: "one more" }), /Cancel one first/);
    assert.throws(() => r.cancel("u2", r.list("u1")[0].id), /isn't yours/);
    r.cancel("u1", r.list("u1")[0].id);
    assert.equal(r.list("u1").length, MAX_ACTIVE - 1);
    const lp = listPayload(r.list("u1"), "https://svc.example");
    assert.equal(lp.components[0].components[0].options.length, MAX_ACTIVE - 1);
    assert.match(lp.embeds[0].footer.text, /svc\.example\/reminders/);
});
