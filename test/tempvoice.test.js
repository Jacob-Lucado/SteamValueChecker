import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createTempVoice, panelPayload, roomName, TV } from "../src/tempvoice.js";

function fakeDiscord() {
    const rooms = new Map(), log = [];
    let n = 0;
    const vc = {
        async create(guildId, o) { const id = "room" + ++n; rooms.set(id, { ...o, people: new Set(), perms: {} }); log.push(["create", o.name, o.parentId, o.limit]); return id; },
        async move(guildId, userId, id) { if (userId === "gone") throw new Error("not in voice"); for (const r of rooms.values()) r.people.delete(userId); rooms.get(id).people.add(userId); },
        async remove(id) { rooms.delete(id); log.push(["remove", id]); },
        async humans(id) { return rooms.has(id) ? rooms.get(id).people.size : null; },
        async edit(id, p) { Object.assign(rooms.get(id), p); },
        async everyone(id, gid, p) { Object.assign(rooms.get(id).perms, p); },
        async post(id, p) { log.push(["post", id, p.embeds[0].title]); },
        async parentOf() { return "cat-hub"; },
        async ownerHere(id, uid) { return rooms.get(id)?.people.has(uid) ?? false; }
    };
    return { vc, rooms, log, leave: (userId, id) => rooms.get(id)?.people.delete(userId) };
}

function harness() {
    const db = openDb(":memory:"), d = fakeDiscord();
    let t = 1_000_000;
    const tv = createTempVoice({ db, vc: d.vc, now: () => t });
    tv.configure("g", { hubId: "hub", nameTpl: "{user}'s room", userLimit: 4 });
    return { db, tv, ...d, tick: ms => { t += ms; } };
}

test("joining the hub makes a room, moves you in, and posts the panel", async () => {
    const { tv, rooms, log, db } = harness();
    const id = await tv.onVoice({ guildId: "g", userId: "u1", userName: "Jacob", from: null, to: "hub" });
    assert.ok(rooms.get(id).people.has("u1"));
    assert.deepEqual(log[0], ["create", "Jacob's room", "cat-hub", 4], "named, next to the hub, with the limit");
    assert.deepEqual(log[1], ["post", id, "🎧 Your room"]);
    assert.equal(db.getRoom(id).owner_id, "u1");
    assert.equal(await tv.onVoice({ guildId: "g", userId: "u2", userName: "Kai", from: null, to: "lobby" }), null, "other channels do nothing");
});

test("the room goes away when the last person leaves, not before", async () => {
    const { tv, rooms, db, leave } = harness();
    const id = await tv.onVoice({ guildId: "g", userId: "u1", userName: "Jacob", from: null, to: "hub" });
    rooms.get(id).people.add("u2");
    leave("u1", id); await tv.onVoice({ guildId: "g", userId: "u1", from: id, to: null });
    assert.ok(rooms.has(id), "someone is still in it");
    leave("u2", id); await tv.onVoice({ guildId: "g", userId: "u2", from: id, to: "lobby" });
    assert.ok(!rooms.has(id)); assert.equal(db.getRoom(id), null);
});

test("someone who leaves the hub before the move doesn't leave an empty room behind", async () => {
    const { tv, rooms } = harness();
    assert.equal(await tv.onVoice({ guildId: "g", userId: "gone", userName: "Ghost", from: null, to: "hub" }), null);
    assert.equal(rooms.size, 0);
});

test("joining the hub again sends you back to your own room, and hub-hopping is slowed", async () => {
    const { tv, rooms, tick } = harness();
    const id = await tv.onVoice({ guildId: "g", userId: "u1", userName: "Jacob", from: null, to: "hub" });
    rooms.get(id).people.add("u9"); // a friend keeps it alive
    tick(10_000);
    assert.equal(await tv.onVoice({ guildId: "g", userId: "u1", userName: "Jacob", from: id, to: "hub" }), id);
    assert.equal(rooms.size, 1);
});

test("the owner runs the room; others can claim it once the owner is gone", async () => {
    const { tv, rooms, leave } = harness();
    const id = await tv.onVoice({ guildId: "g", userId: "u1", userName: "Jacob", from: null, to: "hub" });
    rooms.get(id).people.add("u2");
    await assert.rejects(tv.act({ channelId: id, userId: "u2", action: "lock", inRoom: true }), /Only the room's owner/);
    assert.match((await tv.act({ channelId: id, userId: "u1", action: "lock", inRoom: true })).text, /Locked/);
    assert.equal(rooms.get(id).perms.connect, false);
    await tv.act({ channelId: id, userId: "u1", action: "hide", inRoom: true });
    assert.equal(rooms.get(id).perms.view, false);
    await tv.act({ channelId: id, userId: "u1", action: "unlock", inRoom: true });
    assert.equal(rooms.get(id).perms.connect, null, "unlocking clears the override instead of forcing allow");
    await tv.act({ channelId: id, userId: "u1", action: "rename", value: "  Ranked   grind ", inRoom: true });
    assert.equal(rooms.get(id).name, "Ranked grind");
    await assert.rejects(tv.act({ channelId: id, userId: "u1", action: "limit", value: "500", inRoom: true }), /0 to 99/);
    await tv.act({ channelId: id, userId: "u1", action: "limit", value: "3", inRoom: true });
    assert.equal(rooms.get(id).userLimit, 3);
    await assert.rejects(tv.act({ channelId: id, userId: "u2", action: "claim", inRoom: true }), /owner is still here/);
    leave("u1", id);
    assert.match((await tv.act({ channelId: id, userId: "u2", action: "claim", inRoom: true })).text, /owns this room now/);
    assert.match((await tv.act({ channelId: id, userId: "u2", action: "lock", inRoom: true })).text, /Locked/);
});

test("names, the panel's buttons, and the restart sweep", async () => {
    assert.equal(roomName("{user}'s room", "Jacob"), "Jacob's room");
    assert.equal(roomName("", ""), "Someone's room");
    const p = panelPayload("r1", "u1");
    assert.ok(p.components.flatMap(r => r.components).every(b => b.custom_id.startsWith(TV) && b.custom_id.endsWith(":r1")));
    assert.deepEqual(p.allowedMentions, { users: ["u1"] });
    const { tv, rooms, db } = harness();
    const id = await tv.onVoice({ guildId: "g", userId: "u1", userName: "Jacob", from: null, to: "hub" });
    rooms.get(id).people.clear();
    db.addRoom("vanished", "g", "u5", 1);
    assert.equal(await tv.sweep(), 2);
    assert.equal(db.guildRooms("g").length, 0);
});
