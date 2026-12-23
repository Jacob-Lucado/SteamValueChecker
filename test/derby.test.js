import test from "node:test";
import assert from "node:assert/strict";
import { derby, derbyCost, derbyMax, missionsFor, WORLDS } from "../src/arcadederby.js";

function setup(people = [{ id: "a", name: "Ann" }], start = {}) {
    const saves = { ...start }, db = { derbySave: id => saves[id] ?? null, putDerbySave: (id, s) => { saves[id] = structuredClone(s); } };
    const c = { now: 1_800_000_000_000 }, g = derby.create(people, { rand: () => 0.4, now: c.now, db });
    const run = (id, dist, secs, more = {}) => { derby.act(g, id, { type: "dd-launch", ...more }, c); c.now += secs * 1000; derby.act(g, id, { type: "dd-end", dist, ...more }, c); return derby.view(g, id).you; };
    return { saves, c, g, run };
}

test("a run pays out once, is saved, and can't be longer than the kart could have gone", () => {
    const { saves, c, g, run } = setup();
    const y = run("a", 140, 12, { coins: 9 });
    assert.equal(y.last.dist, 140); assert.ok(y.last.coins > 80); assert.equal(saves.a.coins, y.last.coins);
    derby.act(g, "a", { type: "dd-end", dist: 900 }, c); assert.equal(saves.a.coins, y.last.coins, "no launch, no pay");
    const far = run("a", 9000, 2, { coins: 9e9, smash: 1e9, near: NaN }); assert.ok(far.last.dist <= derbyMax({ sling: 0, world: 0 }, 2)); assert.ok(far.last.picked < 110 && far.last.smash < 40 && far.last.near === 0);
});
test("upgrades cost what they say, and nobody buys what they can't afford", () => {
    const { g, c, saves } = setup(undefined, { a: { coins: 100, gems: 3 } }), s = () => g.seats[0].save;
    const price = derbyCost(s(), "sling").coins; assert.equal(derby.act(g, "a", { type: "dd-buy", what: "sling" }, c), null); assert.equal(s().sling, 1); assert.equal(s().coins, 100 - price); assert.equal(saves.a.sling, 1);
    s().coins = 0; assert.match(derby.act(g, "a", { type: "dd-buy", what: "kart" }, c), /Not enough coins/); assert.match(derby.act(g, "a", { type: "dd-buy", what: "bolt" }, c), /gems/); assert.ok(derby.act(g, "a", { type: "dd-buy", what: "__proto__" }, c));
    derby.act(g, "a", { type: "dd-set", what: "world", to: 3 }, c); assert.equal(s().world, 0, "closed worlds stay closed"); derby.act(g, "a", { type: "dd-set", what: "bolt" }, c); assert.equal(s().driver, "nib");
});
test("a finish line opens the next world, and missions pay once a day", () => {
    const { run, g, c } = setup(undefined, { a: { sling: 20 } }); let y = run("a", WORLDS[0].len + 10, 60); assert.ok(y.last.finished); assert.equal(y.save.open, 2); assert.ok(y.last.gems >= 8);
    const gems = y.save.gems; y = run("a", WORLDS[0].len + 10, 60); assert.ok(y.save.gems - gems <= 7, "only missions left to pay"); assert.equal(missionsFor("2026-12-23").length, 3); assert.deepEqual(missionsFor("2026-12-23"), missionsFor("2026-12-23"));
    derby.act(g, "b", { type: "dd-join" }, { ...c, who: { id: "b", name: "Bo" } }); assert.equal(g.seats.length, 2);
});
test("with friends the farthest run wins when time is up", () => {
    const { g, c, run } = setup([{ id: "a", name: "Ann" }, { id: "x", name: "Turbo", bot: true, skill: 0.8 }]); run("a", 90, 9); for (let i = 0; i < 700 && !g.over; i++) { c.now += 1000; derby.step(g, { now: c.now, rand: () => 0.5 }); }
    const r = derby.ranked(g); assert.equal(r.length, 2); assert.ok(r[0].score >= r[1].score); assert.ok(r.every(p => p.dist === p.score));
});
