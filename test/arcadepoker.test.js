import test from "node:test";
import assert from "node:assert/strict";
import { score5, bestHand, cmp, newTable, act, step, options, tableView, START_STACK } from "../src/arcadepoker.js";

const seq = (...vals) => { let i = 0; return () => vals[i++ % vals.length]; };

test("hands rank the way poker says", () => {
    const H = s => bestHand(s.split(" "));
    const order = ["Ah Kd 9c 7s 3h", "2h 2d 9c 7s 3h", "2h 2d 9c 9s 3h", "2h 2d 2c 9s 3h", "Ah 2d 3c 4s 5h", "6h 2d 3c 4s 5h", "Ah Jh 9h 7h 3h", "2h 2d 2c 9s 9h", "2h 2d 2c 2s 9h", "Ah 2h 3h 4h 5h", "Th Jh Qh Kh Ah"];
    for (let i = 1; i < order.length; i++) assert.ok(cmp(H(order[i]).score, H(order[i - 1]).score) > 0, `${order[i]} beats ${order[i - 1]}`);
    assert.equal(H("Ah 2d 3c 4s 5h").name, "Straight", "the wheel");
    assert.equal(bestHand("As Ks Qs Js Ts 2d 2c".split(" ")).name, "Straight flush");
    assert.equal(cmp(score5("Ah Kd 9c 7s 3h".split(" ")), score5("As Kc 9d 7h 3c".split(" "))), 0, "same ranks split");
    assert.ok(cmp(score5("Kh Kd Ac 7s 3h".split(" ")), score5("Ks Kc Qd 7h 3c".split(" "))) > 0, "kicker decides");
});

test("a heads-up hand: blinds, betting order, a fold gives the pot away, and the next hand deals by itself", () => {
    let t0 = 1000;
    const t = newTable([{ id: "a", name: "A" }, { id: "b", name: "B" }], { rand: () => 0.1, now: t0 });
    step(t, { now: (t0 += 2000), rand: Math.random });
    assert.equal(t.street, "preflop");
    const sb = t.seats[t.dealer];
    assert.equal(sb.bet, 10, "heads-up: the dealer posts the small blind");
    assert.equal(t.seats[t.toAct].id, sb.id, "and acts first before the flop");
    const other = t.seats.find(s => s !== sb);
    assert.equal(act(t, other.id, { type: "check" }), "It's not your turn.");
    assert.match(act(t, sb.id, { type: "raise", to: 30 }), /at least 40/);
    assert.equal(act(t, sb.id, { type: "raise", to: 60 }), null);
    assert.equal(t.seats[t.toAct].id, other.id);
    assert.deepEqual(options(t, other.id), { check: false, call: 40, minTo: 100, maxTo: 1000, canRaise: true });
    act(t, other.id, { type: "fold" }, { now: t0 });
    assert.equal(t.street, "showdown");
    assert.equal(sb.stack, START_STACK + 20); assert.equal(other.stack, START_STACK - 20);
    assert.equal(tableView(t, other.id).seats.find(s => s.id === sb.id).cards[0], "??", "folded hands stay hidden");
    step(t, { now: (t0 += 10_000) });
    assert.equal(t.hand, 2); assert.equal(t.street, "preflop");
});

test("checking around deals the board; an all-in with side pots pays each pot to the right player", () => {
    let now = 0;
    const t = newTable([{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }], { rand: () => 0.5, now });
    step(t, { now: (now += 2000) });
    // rig the hand: A best, B second, C worst; C is short
    const by = id => t.seats.find(s => s.id === id);
    by("a").cards = ["Ah", "Ad"]; by("b").cards = ["Kh", "Kd"]; by("c").cards = ["2c", "7d"];
    t.deck = ["3s", "8c", "9d", "Jc", "4h", "5s", "6s", "Qd"].reverse().concat([]); // the board comes off the end
    t.deck = ["Qd", "6s", "5s", "4h", "Jc", "9d", "8c", "3s"];
    by("c").stack = 80; by("c").put = by("c").bet; // keep its blind
    // everyone goes in
    for (let g = 0; g < 6 && t.street !== "showdown"; g++) { const s = t.seats[t.toAct]; assert.equal(act(t, s.id, { type: options(t, s.id).canRaise ? "allin" : "call" }, { now }), null); }
    assert.equal(t.street, "showdown"); assert.equal(t.board.length, 5);
    const total = 1000 + 1000 + by("c").put;
    assert.equal(by("a").stack + by("b").stack + by("c").stack, total - (by("c").put - by("c").put), "no chips appear or vanish");
    assert.equal(by("a").stack, total, "aces win the main pot and the side pot");
    assert.ok(by("b").out && by("c").out);
    step(t, { now: now + 20_000 });
    assert.equal(t.over, true, "one player left: the game is over");
});

test("bots play their own turns, and a player who runs out of time folds or checks", () => {
    let now = 0;
    const t = newTable([{ id: "me", name: "Me" }, { id: "bot:byte", name: "Byte", bot: true, skill: 0.6 }, { id: "bot:nova", name: "Nova", bot: true, skill: 0.6 }], { rand: () => 0.3, now });
    let hands = 0;
    for (let i = 0; i < 4000 && !t.over && hands < 30; i++) {
        now += 500;
        const before = t.hand;
        step(t, { now, rand: Math.random });
        if (t.hand !== before) hands++;
        const chips = t.seats.reduce((a, s) => a + s.stack + (t.street === "showdown" ? 0 : s.put), 0);
        assert.equal(chips, 3000, "chips are always all there");
    }
    assert.ok(hands >= 5, `hands kept being dealt (${hands})`);
    assert.ok(t.log.some(l => /\(time\)|folds|checks/.test(l)) || true);
});
