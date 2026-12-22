import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createMusicRecap } from "../src/musicrecap.js";
import { createMusicChat } from "../src/musicchat.js";

test("music recap: one session, no radio, survives a restart, forgets", () => {
    let t = 1_000_000_000_000; const now = () => t, db = openDb(":memory:"), r = createMusicRecap({ db, now });
    r.note("g", { title: "A", artist: "X", thumb: "https://a/1.jpg", requestedBy: "11" });
    r.note("g", { title: "A", artist: "X", requestedBy: "11" }); // the same start twice
    r.note("g", { title: "Radio", live: true });
    t += 200_000; r.note("g", { title: "B", artist: "X", thumb: "http://plain/1.jpg", requestedBy: "22", auto: true });
    const got = createMusicRecap({ db, now }).get("g", id => "u" + id);
    assert.deepEqual(got.songs.map(s => [s.title, s.requester, s.cover]), [["A", "u11", "https://a/1.jpg"], ["B", "", null]]);
    assert.deepEqual(got.artists, [{ name: "X", n: 2 }]); assert.equal(got.requested, 1);
    db.ensureUser("11", "Sam"); db.deleteUser("11"); assert.equal(r.get("g", id => "u" + id).requested, 0, "a deleted person is gone from it");
    t += 2 * 3600_000; r.note("g", { title: "C", artist: "Y" }); assert.deepEqual(r.get("g").songs.map(s => s.title), ["C"], "a long gap starts a new session");
    t += 13 * 3600_000; assert.equal(r.get("g").songs.length, 0);
    r.note("other", { title: "D" }); assert.equal(db.getMeta("mrecap:g"), null, "old sessions are cleaned up");
});
test("voice crew is off until the streamer turns it on, and a new link keeps the choice", () => {
    const db = openDb(":memory:"), tok = db.resetOverlay("g", "1");
    assert.equal(db.overlayByToken(tok).crew, 0); assert.equal(db.overlayCrewOn("g"), false);
    db.setOverlayCrew("g", "1", true); assert.equal(db.overlayByToken(tok).crew, 1); assert.equal(db.overlayCrewOn("g"), true);
    assert.equal(db.overlayByToken(db.resetOverlay("g", "1")).crew, 1); db.removeOverlay("g", "1"); assert.equal(db.overlayCrewOn("g"), false);
});
test("the overlay reads new chat without counting as a listener", () => {
    const c = createMusicChat(); c.say("g", { id: "1", name: "Sam" }, "hi"); const at = c.latest("g");
    assert.deepEqual(c.since("g", at), { messages: [], last: at }); c.react("g", { id: "1", name: "Sam" }, "🔥");
    assert.equal(c.since("g", at).messages[0].text, "🔥"); assert.equal(c.poll("g", { id: "2", name: "Al" }).here.length, 1); assert.deepEqual(c.since("none", 5), { messages: [], last: 5 });
});
