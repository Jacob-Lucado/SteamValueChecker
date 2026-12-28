import test from "node:test";
import assert from "node:assert/strict";
import { makeParty } from "../src/townparty.js";
import { BALLOONS, RACK, GIFT, giftYear, cleanWords } from "../public/town/partylist.js";
import { newYear } from "../public/town/seasons.js";

function setup(at) {
    let now = Date.parse(at), money = 1000; const sent = [], out = [], people = {}, owned = [], T = { rules: {}, players: new Map() }, p = { id: "1", name: "Jo", x: 0, z: 0 };
    const party = makeParty({ clock: () => now, emit: (T, m) => out.push(m), send: (p, m) => sent.push(m), person: (T, id) => (people[id] ??= {}), credits: () => money, addCredits: (id, n) => (money += n), progress() {}, addXp() {}, giveItem() {}, give: (id, k) => (owned.push(k), owned), foul: t => /RUDE/.test(t) });
    return { party, T, p, sent, out, owned, people, money: () => money, tick: ms => { now += ms; }, go: ([x, z]) => { p.x = x; p.z = z; } };
}
test("gold balloons pay once each, only from close by, and all of them pay extra", () => {
    const s = setup("2026-12-30T18:00:00Z"); s.party.act(s.T, s.p, { do: "pop", i: 3 }); assert.equal(s.money(), 1000, "too far away");
    BALLOONS.forEach((b, i) => { s.go(b); s.party.act(s.T, s.p, { do: "pop", i }); s.party.act(s.T, s.p, { do: "pop", i }); }); assert.equal(s.money(), 1000 + BALLOONS.length * 15 + 400); assert.equal(s.out.filter(m => m.e === "popped").length, 27);
});
test("the present opens at midnight Eastern on January 1, once, until the 6th", () => {
    assert.equal(giftYear(Date.parse("2027-01-01T04:59:00Z")), 0); assert.equal(giftYear(Date.parse("2027-01-01T05:00:01Z")), 2027); assert.equal(giftYear(Date.parse("2027-01-07T05:00:01Z")), 0);
    const s = setup("2027-01-01T04:59:30Z"); s.go(GIFT); s.party.act(s.T, s.p, { do: "gift" }); assert.equal(s.money(), 1000); s.tick(60_000); s.party.act(s.T, s.p, { do: "gift" }); s.party.act(s.T, s.p, { do: "gift" }); assert.equal(s.money(), 1500); assert.deepEqual(s.owned, ["face_y2027"]);
});
test("fireworks cost credits, need a moment between them, and won't say anything rude", () => {
    const s = setup("2026-12-31T20:00:00Z"); s.go(RACK); s.party.act(s.T, s.p, { do: "fire", k: "heart", c: "#ff5a76" }); assert.equal(s.money(), 985); s.party.act(s.T, s.p, { do: "fire", k: "heart" }); assert.equal(s.money(), 985); s.tick(3000);
    s.party.act(s.T, s.p, { do: "fire", k: "words", w: "rude" }); assert.equal(s.money(), 985); s.party.act(s.T, s.p, { do: "fire", k: "words", w: "hi <b>mom" }); assert.equal(s.money(), 945); assert.equal(s.out.at(-1).w, "HI BMOM"); s.tick(3000); s.party.act(s.T, s.p, { do: "fire", k: "constructor" }); assert.equal(s.money(), 945); assert.equal(cleanWords("a".repeat(40)).length, 12);
});
test("nothing happens once the decorations are down, and the countdown knows the year", () => { const s = setup("2027-02-20T18:00:00Z"); s.go(RACK); s.party.act(s.T, s.p, { do: "fire", k: "star" }); assert.equal(s.money(), 1000); const c = newYear(Date.parse("2027-01-01T04:59:50Z")); assert.equal(c.year, 2027); assert.equal(c.left, 10_000); });
