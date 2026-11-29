import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { parseSlots, rsvpComponents } from "../src/eventrsvp.js";
import { createCalendarService } from "../src/calendar.js";

test("roles parse with or without limits, and bad lists say why", () => {
    assert.deepEqual(parseSlots("Tank 2, Healer x2; DPS"), [{ name: "Tank", max: 2 }, { name: "Healer", max: 2 }, { name: "DPS", max: null }]);
    assert.deepEqual(parseSlots(""), []);
    assert.throws(() => parseSlots("Tank 2, tank 3"), /twice/);
    assert.throws(() => parseSlots("Tank 0"), /1 to 100/);
    assert.throws(() => parseSlots("a,b,c,d,e,f,g,h,i"), /Up to 8/);
});

function harness() {
    let t = 1_000_000; const db = openDb(":memory:", { now: () => t }), posts = [], edits = [], dms = [];
    const discord = { post: async (c, p) => { posts.push(p); return { id: "m" + posts.length }; }, edit: async (c, id, p) => edits.push(p), dm: async (u, p) => dms.push([u, p]) };
    const cal = createCalendarService({ db, discord, now: () => t });
    return { db, cal, posts, edits, dms, tick: ms => { t += ms; } };
}

test("a capped event fills, puts the next person on the waitlist, and moves them up when someone drops out", async () => {
    const { cal, posts, edits, dms } = harness();
    const { id } = await cal.create({ guildId: "g", creatorId: "m", title: "Raid night", startsAt: 1_000_000 + 86400_000, channelId: "c", signup: { on: true, cap: 2 } });
    assert.deepEqual(posts[0].components[0].components.map(b => b.label), ["Going", "Maybe", "Can't make it"]);
    assert.equal((await cal.rsvp(id, "a", "going")).status, "going");
    assert.equal((await cal.rsvp(id, "b", "going")).status, "going");
    assert.equal((await cal.rsvp(id, "c", "going")).status, "wait");
    assert.match(JSON.stringify(edits.at(-1).embeds[0].fields), /Waitlist · 1/);
    const r = await cal.rsvp(id, "a", "no");
    assert.deepEqual(r.promoted, [{ id: "c", slot: null }]);
    assert.equal(dms[0][0], "c"); assert.match(dms[0][1].embeds[0].title, /You're in: Raid night/);
    assert.deepEqual(r.roster.going.sort(), ["b", "c"]);
    await assert.rejects(cal.rsvp(999, "a", "going"), /gone/);
});

test("roles: you pick one, each fills on its own, and switching roles frees your old place", async () => {
    const { cal, db } = harness();
    const { id } = await cal.create({ guildId: "g", creatorId: "m", title: "Dungeon", startsAt: 1_000_000 + 86400_000, channelId: "c", signup: { on: true, slots: "Tank 1, DPS 2" } });
    assert.equal(rsvpComponents(db.getCalEvent(id))[0].components[0].type, 3, "a role menu");
    await assert.rejects(cal.rsvp(id, "a", "going"), /Pick a role/);
    await assert.rejects(cal.rsvp(id, "a", "going", "Healer"), /isn't on this event/);
    assert.equal((await cal.rsvp(id, "a", "going", "Tank")).status, "going");
    assert.equal((await cal.rsvp(id, "b", "going", "Tank")).status, "wait");
    assert.equal((await cal.rsvp(id, "c", "going", "DPS")).status, "going");
    const sw = await cal.rsvp(id, "a", "going", "DPS");
    assert.equal(sw.status, "going");
    assert.deepEqual(sw.promoted, [{ id: "b", slot: "Tank" }]);
    assert.deepEqual(sw.roster.slots.map(s => [s.name, s.people.sort()]), [["Tank", ["b"]], ["DPS", ["a", "c"]]]);
});

test("events without sign-ups refuse answers, and started events refuse them too", async () => {
    const { cal, tick } = harness();
    const plain = await cal.create({ guildId: "g", creatorId: "m", title: "Movie", startsAt: 1_000_000 + 3600_000 });
    await assert.rejects(cal.rsvp(plain.id, "a", "going"), /doesn't take sign-ups/);
    const ev = await cal.create({ guildId: "g", creatorId: "m", title: "Soon", startsAt: 1_000_000 + 3600_000, signup: { on: true } });
    tick(2 * 3600_000);
    await assert.rejects(cal.rsvp(ev.id, "a", "going"), /already started/);
});

test("the reminder pings the people going", async () => {
    const { cal, posts, tick } = harness();
    const { id } = await cal.create({ guildId: "g", creatorId: "m", title: "LAN", startsAt: 1_000_000 + 2 * 3600_000, channelId: "c", signup: { on: true } });
    await cal.rsvp(id, "a", "going"); await cal.rsvp(id, "b", "maybe");
    tick(3600_000 + 1000); await cal.tick();
    const rem = posts.at(-1);
    assert.equal(rem.content, "<@a>"); assert.deepEqual(rem.allowedMentions.users, ["a"]);
});
