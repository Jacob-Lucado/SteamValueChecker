import test from "node:test";
import assert from "node:assert/strict";
import { TURN_GAMES, bjValue, c4Win, c4Best } from "../src/arcadeturns.js";

const people = n => Array.from({ length: n }, (_, i) => ({ id: "p" + i, name: "P" + i, bot: i > 0 }));
function playOut(kind, n, seed = 1) {
    let s = seed; const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    let now = 0; const G = TURN_GAMES[kind]; const g = G.create(people(n), { rand, now });
    for (let i = 0; i < 20000; i++) {
        now += 500; G.step(g, { now, rand, present: () => true });
        const r = G.ranked(g); if (r) return { g, r };
    }
    throw new Error(kind + " never finished");
}

test("blackjack hand values count aces both ways", () => {
    assert.equal(bjValue(["Ah", "Kd"]).v, 21);
    assert.equal(bjValue(["Ah", "Ad", "9c"]).v, 21);
    assert.equal(bjValue(["Kh", "Qd", "5c"]).v, 25);
});

test("connect four spots a win and blocks one", () => {
    const b = Array.from({ length: 6 }, () => Array(7).fill(0));
    b[5][0] = b[5][1] = b[5][2] = 1;
    assert.equal(c4Best(b, 2, 4), 3, "blocks the open three");
    b[5][3] = 1;
    assert.ok(c4Win(b, 5, 3), "four in a row");
});

for (const [kind, n] of [["blackjack", 4], ["connect4", 2], ["liars", 4]]) {
    test(`${kind} plays out to a result with bots and idle players`, () => {
        for (let seed = 1; seed < 6; seed++) {
            const { g, r } = playOut(kind, n, seed);
            assert.equal(r.length, n);
            assert.ok(TURN_GAMES[kind].view(g, "p0"));
        }
    });
}

test("moves out of turn are refused", () => {
    const G = TURN_GAMES.connect4, g = G.create(people(2), { rand: Math.random, now: 0 });
    const who = g.seats[g.turn].id === "p0" ? "p1" : "p0";
    assert.ok(G.act(g, who, { col: 3 }, { now: 0, rand: Math.random }));
});

test("leaving a Connect Four game hands the win to the other player", () => {
    const G = TURN_GAMES.connect4, g = G.create(people(2), { rand: Math.random, now: 0 });
    for (let now = 0; now < 5000 && !G.ranked(g); now += 500) G.step(g, { now, rand: Math.random, present: id => id !== "p0" });
    assert.equal(G.ranked(g)[0].id, "p1");
});
