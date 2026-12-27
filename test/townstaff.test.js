import test from "node:test";
import assert from "node:assert/strict";
import { foul, span, long, makeStaff, GLOBAL } from "../src/townstaff.js";

const person = (T, id) => (T.people[id] ??= {});
function island(gid = GLOBAL) {
    const sent = [], P = (id, name, more = {}) => ({ id, name, x: 0, y: 1, z: 0, came: Date.now(), lastChat: 0, sock: { close() { sent.push([id, "closed"]); } }, ...more });
    const S = makeStaff({ send: (p, m) => sent.push([p.id, m]), emit: () => {}, ownerId: "1", log() {}, db: {}, dm: null, person, credits: () => 0, addCredits: () => 5, leaveRide() {}, card: () => ({}), tell() {}, hurt() {}, homeOf: () => -1, stopTv() {}, kit() {}, modes: { startEvent() {} } });
    const T = { gid, players: new Map(), people: {}, plots: {}, owners: {}, digs: [], pieces: new Map() }; S.fresh(T); for (const p of [P("1", "Jacob"), P("2", "Ann"), P("3", "Bob Stone"), P("4", "Bobby")]) T.players.set(p.id, p); return { S, T, sent, p: id => T.players.get(id) };
}
test("lengths of time", () => { assert.equal(span("10m"), 600_000); assert.equal(span("2h"), 7_200_000); assert.equal(span("forever"), 0); assert.equal(span("spam"), null); assert.equal(long(0), "for good"); });
test("the filter leaves ordinary words alone", () => { for (const t of ["raccoon", "snigger", "Scunthorpe", "a niggle", "spice", "chinking", "night fight", "nice bigger island", "cocoons"]) assert.equal(foul(t), false, t); });
test("nobody can act on somebody of their own rank or above", () => {
    const { S, T, p } = island(); assert.equal(S.rank(T, p("1")), 3); assert.match(S.act(T, p("2"), { a: "kick", id: "3" }), /staff/); assert.equal(S.act(T, p("1"), { a: "mod", id: "2" }), null); assert.equal(S.rank(T, p("2")), 1);
    assert.match(S.act(T, p("2"), { a: "kick", id: "1" }), /staff too/); assert.match(S.act(T, p("2"), { a: "ban", id: "3" }), /Admins/); assert.equal(S.act(T, p("2"), { a: "mute", id: "3", ms: 60_000 }), null); assert.ok(S.muted(T, "3")); assert.match(S.act(T, p("2"), { a: "constructor", id: "3" }), /no such/); assert.match(S.act(T, p("2"), { a: "give", id: "2", n: 5 }), /owner/);
});
test("server managers run their own island but not the Global one", () => { const A = island("900000000000000001"), B = island(); A.p("2").manager = B.p("2").manager = true; assert.equal(A.S.rank(A.T, A.p("2")), 2); assert.equal(B.S.rank(B.T, B.p("2")), 0); });
test("bans keep people out, and the owner can't be banned", () => { const { S, T, p } = island(); assert.equal(S.command(T, p("1"), "/ban Bob Stone 1h being rude"), true); assert.equal(T.bans["3"].why, "being rude"); assert.equal(S.door(T, { id: "3" }).why, "banned"); T.bans["1"] = { until: 0 }; assert.equal(S.door(T, { id: "1" }), null); T.bans["3"].until = 5; assert.equal(S.door(T, { id: "3" }), null); });
test("chat rules on the Global island", () => { const { S, T, p } = island(); assert.equal(S.chat(T, p("2"), "hi there")[0], "hi there"); assert.equal(S.chat(T, p("2"), "see www.example.com")[0], null); for (let i = 0; i < 3; i++) S.chat(T, p("3"), "kys"); assert.ok(S.muted(T, "3")); });
test("pranks and the coin: who's allowed, and they can be ended", () => {
    const { S, T, p } = island("900000000000000001"); assert.match(S.act(T, p("2"), { a: "chaos", k: "flood" }), /staff|Admins/); assert.equal(S.act(T, p("1"), { a: "chaos", k: "flood" }), null); assert.equal(T.chaos.size, 1); assert.equal(S.act(T, p("1"), { a: "calm" }), null); assert.equal(T.chaos.size, 0);
    assert.equal(S.act(T, p("1"), { a: "admin", id: "2" }), null); assert.match(S.act(T, p("2"), { a: "coin", do: "off" }), /owner/);
});
