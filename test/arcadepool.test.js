import test from "node:test";
import assert from "node:assert/strict";
import { rack, simulate, newPool, shoot, poolStep, poolView, targets, TABLE } from "../src/arcadepool.js";

const ball = (n, x, y) => ({ n, x, y, in: false });

test("racks: 15 balls with the 8 in the middle for 8-ball, a diamond with the 9 in the middle, a triangle of 10", () => {
    const r8 = rack("pool8", () => 0.3), r9 = rack("pool9", () => 0.3), r10 = rack("pool10", () => 0.3);
    assert.equal(r8.length, 16); assert.equal(r9.length, 10); assert.equal(r10.length, 11);
    assert.deepEqual(r8.map(b => b.n).sort((a, b) => a - b), [...Array(16).keys()]);
    const apex = r => r.filter(b => b.n).sort((a, b) => a.x - b.x)[0].n;
    assert.equal(apex(r9), 1); assert.equal(apex(r10), 1);
    // no two balls overlap
    for (const r of [r8, r9, r10]) for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) assert.ok(Math.hypot(r[i].x - r[j].x, r[i].y - r[j].y) >= 2 * TABLE.R - 0.5);
});

test("physics: balls skid then roll, a center hit up close stops the cue ball, draw brings it back, follow carries on", () => {
    const go = spin => simulate([ball(0, 300, 250), ball(1, 400, 250)], { angle: 0, power: 0.4, spin });
    const stun = go(0), draw = go(-1), follow = go(1);
    for (const r of [stun, draw, follow]) { assert.equal(r.ev.first, 1); assert.ok(r.balls[1].x > 600, "the object ball takes the speed"); }
    assert.ok(Math.abs(stun.balls[0].x - 377) < 40, `stun shot: the cue ball stops near the hit (${stun.balls[0].x.toFixed(0)})`);
    assert.ok(draw.balls[0].x < 250, `draw: the cue ball comes back (${draw.balls[0].x.toFixed(0)})`);
    assert.ok(follow.balls[0].x > 500, `follow: the cue ball rolls through (${follow.balls[0].x.toFixed(0)})`);
    // a rolled ball slows far more gently than a skidding one: a soft shot still travels a good way
    const soft = simulate([ball(0, 100, 250)], { angle: 0.0001, power: 0.2 });
    assert.ok(soft.balls[0].x > 250 && soft.balls[0].x < 900, `soft shot distance ${soft.balls[0].x.toFixed(0)}`);
    // into a pocket: a scratch
    const r = simulate([ball(0, 900, 400), ball(1, 300, 50)], { angle: Math.atan2(100, 100), power: 0.3 });
    assert.deepEqual(r.ev.pocketed, [0]); assert.equal(r.ev.scratch, true);
    // the sounds come with times: the strike first, then a clack
    assert.equal(stun.sounds[0][1], "c"); assert.ok(stun.sounds.some(([t, k]) => k === "b" && t > 0));
    assert.ok(r.sounds.some(([, k]) => k === "p"), "the pocket drop is heard");
    assert.ok(stun.frames.length > 10 && stun.frames.length < 30 * 20);
});

test("8-ball: a scratch hands the other player ball in hand, groups are set by the first pot, and the 8 early loses", () => {
    let now = 0;
    const g = newPool("pool8", [{ id: "a", name: "A" }, { id: "b", name: "B" }], { now, rand: () => 0.1 });
    g.turn = 0; g.breakShot = false; g.inHand = null;
    g.balls = [ball(0, 900, 400), ball(1, 300, 100), ball(8, 500, 250), ball(9, 300, 400)];
    assert.equal(shoot(g, "b", { angle: 0, power: 0.5 }, { now }), "It's not your turn.");
    assert.equal(shoot(g, "a", { angle: Math.atan2(100, 100), power: 0.3 }, { now }), null); // into the corner: scratch
    assert.equal(g.turn, 1); assert.equal(g.inHand, "anywhere"); assert.match(g.msg, /Scratch/);
    now = g.animUntil + 1;
    // B places the cue ball and pots the 1 straight into the corner: B is solids
    const straight = { angle: -Math.PI / 4, power: 0.35 }; // cue (850,150) -> ball (950,50) -> pocket (1000,0)
    g.balls = [ball(0, 500, 470), ball(1, 950, 50), ball(8, 500, 250), ball(9, 300, 400), ball(10, 200, 200)];
    g.inHand = "anywhere";
    assert.equal(shoot(g, "b", { ...straight, x: 850, y: 150 }, { now }), null);
    assert.ok(g.balls.find(b => b.n === 1).in, "the 1 dropped");
    assert.equal(g.players[1].group, "solids"); assert.equal(g.players[0].group, "stripes"); assert.equal(g.turn, 1, "B keeps shooting");
    assert.deepEqual(targets(g, 1), [8], "solids are gone, so the 8 is next for B");
    assert.deepEqual(targets(g, 0).sort((x, y) => x - y), [9, 10]);
    // A sinks the 8 before clearing stripes: A loses
    now = g.animUntil + 1; g.turn = 0; g.inHand = null;
    g.balls = [ball(0, 850, 150), ball(8, 950, 50), ball(9, 300, 400), ball(10, 200, 200), { ...ball(1, 0, 0), in: true }];
    assert.equal(shoot(g, "a", straight, { now }), null);
    assert.equal(g.over, true); assert.equal(g.winner, "b"); assert.match(g.msg, /sank the 8 (on a foul|too early)/);
});

test("9-ball: the lowest ball must be hit first, and the 9 wins on a legal shot", () => {
    let now = 0;
    const g = newPool("pool9", [{ id: "a", name: "A" }, { id: "b", name: "B" }], { now });
    g.turn = 0; g.breakShot = false; g.inHand = null;
    g.balls = [ball(0, 500, 250), ball(3, 700, 250), ball(2, 300, 100), ball(9, 900, 400)];
    shoot(g, "a", { angle: 0, power: 0.4 }, { now }); // hits the 3 first; the 2 was lowest
    assert.equal(g.turn, 1); assert.equal(g.inHand, "anywhere"); assert.match(g.msg, /Foul: Hit the 3 first/);
    now = g.animUntil + 1;
    // B: the 9 is the only ball left, straight into the corner
    g.balls = [ball(0, 850, 150), ball(9, 950, 50), { ...ball(2, 0, 0), in: true }, { ...ball(3, 0, 0), in: true }];
    g.inHand = null;
    assert.equal(shoot(g, "b", { angle: -Math.PI / 4, power: 0.35 }, { now }), null);
    assert.equal(g.over, true); assert.equal(g.winner, "b");
});

test("whole games against the bot finish, and players only get the last shot's frames once", () => {
    for (const v of ["pool8", "pool9", "pool10"]) {
        let now = 0;
        const g = newPool(v, [{ id: "a", name: "A", bot: true, skill: 0.8 }, { id: "b", name: "B", bot: true, skill: 0.5 }], { now });
        for (let i = 0; i < 20000 && !g.over; i++) { now += 500; poolStep(g, { now }); }
        assert.ok(g.over, `${v} finished`); assert.ok(["a", "b"].includes(g.winner));
        const first = poolView(g, "a", -1), again = poolView(g, "a", g.shot);
        assert.ok(Array.isArray(first.anim.frames)); assert.equal(again.anim.frames, null);
    }
});

test("a bot whose favorite spots are all taken finds another one", () => {
    const g = newPool("pool9", [{ id: "a", name: "A", bot: true, skill: 0.8 }, { id: "b", name: "B", bot: true, skill: 0.5 }], { now: 0 }); let now = 0;
    g.breakShot = false; g.inHand = "anywhere"; g.balls[0].in = true; const W = 50, L = 100, big = Math.max(...g.balls.map(b => b.x)) > 60; assert.ok(big);
    const shots = g.shot; const real = g.balls.map(b => ({ ...b })); g.balls.forEach((b, i) => { if (i) Object.assign(b, [[20, 25], [15, 15], [15, 35]][i - 1] ? { x: L * [0.2, 0.15, 0.15][i - 1], y: W * [0.5, 0.3, 0.7][i - 1] } : real[i]); });
    for (let i = 0; i < 40 && g.shot === shots && !g.over; i++) { now += 500; poolStep(g, { now }); } assert.ok(g.shot > shots || g.over);
});

test("a player who walks away loses, and running out of time hands over ball in hand", () => {
    let now = 0;
    const g = newPool("pool9", [{ id: "a", name: "A" }, { id: "b", name: "B" }], { now });
    g.turn = 0;
    poolStep(g, { now: now + 46_000, present: () => true });
    assert.equal(g.turn, 1); assert.equal(g.inHand, "anywhere");
    poolStep(g, { now: now + 47_000, present: id => id !== "b" });
    assert.equal(g.over, true); assert.equal(g.winner, "a");
});
