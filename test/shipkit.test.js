import test from "node:test";
import assert from "node:assert/strict";
import { makeCosmos } from "../src/towncosmos.js";
import { IDS, KIT, PLANS, cells, decode, encode, kitStats, locked, mirrored, worth, wrong } from "../public/town/shipkit.js";
import { HULLS, stats } from "../public/town/galaxy.js";
import { berth } from "../public/town/planets.js";

test("a ship's code gives back the same ship, and rubbish gives back nothing", () => {
  for (const [, , q] of Object.values(PLANS)) { assert.equal(encode(decode(q)), q); assert.deepEqual(wrong(decode(q)), []); }
  for (const q of ["", "abc", "zzzzz", "<b>hi", null, "00000".repeat(71)]) assert.equal(decode(q), null); assert.ok(IDS.length <= 36, "one letter each");
});
test("it won't fly without a cockpit and an engine, in two halves, or on top of itself", () => {
  const B = (k, x, y, z, r = 0) => ({ k, x, y, z, r, c: 0 }), ok = [B("bubble", 0, 0, 0), B("jet", 0, 0, 2)]; assert.deepEqual(wrong(ok), []); assert.ok(wrong([ok[0]]).length); assert.ok(wrong([ok[1]]).length); assert.ok(wrong([...ok, B("block", 4, 0, 0)]).some(t => /joined/.test(t)));
  assert.ok(wrong([...ok, B("block", 0, 0, 1)]).length); assert.ok(wrong([...ok, B("block", 0, 0, 3)]).some(t => /behind/.test(t)), "nothing behind an engine"); assert.ok(wrong([...ok, B("block", 9, 0, 0)]).length); assert.ok(wrong([...ok, B("block", 0, 1, 0), B("cannon", 0, 1, 1)]).some(t => /own ship/.test(t)));
});
test("both sides match", () => { for (const k of IDS) for (let r = 0; r < 4; r++) { const p = { k, x: 3, y: 0, z: 0, r, c: 0 }, m = mirrored(p); if (!m) continue; const a = cells(p).map(c => [-c[0], c[1], c[2]].join()).sort(), b = cells(m).map(c => c.join()).sort(); assert.deepEqual(a, b, `${k} turned ${r}`); assert.deepEqual(mirrored(m), p); } });
test("a big pile of the best pieces isn't better than everything else at everything", () => { const s = kitStats(PLANS.wasp[2]), m = stats({ hull: `#${PLANS.hauler[2]}`, up: {} }), all = { hull: 0 }; void all; assert.ok(s.gun < HULLS.lantern.gun && s.shield < HULLS.lantern.shield); assert.ok(m.hold > 100 && m.turn < 2.2); });
test("you pay for new parts once, moving them about is free, and found pieces have to be found", () => {
  const P = {}, sent = [], b = berth(null), p = { id: "1", name: "Pat", x: b[0] + 5, y: b[1], z: b[2], dim: 0 }, T = { players: new Map([["1", p]]), mobs: [] }; let cash = 2000;
  const C = makeCosmos({ send: (_, m) => sent.push(m), emit() {}, flip() {}, put() {}, home() {}, person: () => P, progress() {}, credits: () => cash, addCredits: (_, n) => cash += n, addXp() {}, leaveRide() {}, foul() {}, settle() {}, strike() {}, say() {}, rank: () => 0 }), go = d => (p.lastCos = 0, C.act(T, p, { t: "cosmos", ...d })), hull = () => P.cosmos?.hull ?? "dart";
  const S = PLANS.sparrow[2], v = worth(decode(S)); go({ do: "frame", i: 0, c: S, n: "Bird" }); assert.equal(cash, 2000 - v); assert.equal(hull(), `#${S}`); const L = decode(S); L.pop(); go({ do: "frame", i: 0, c: encode(L), n: "Bird" }); assert.equal(cash, 2000 - v, "smaller is free"); go({ do: "frame", i: 1, c: S, n: "Again" }); assert.equal(cash, 2000 - v); assert.equal(P.cosmos.yard.length, 2);
  go({ do: "frame", i: 3, c: S }); assert.equal(P.cosmos.yard.length, 2, "no fourth"); const F = [...decode(S), { k: "eye", x: 0, y: 1, z: 0, r: 0, c: 0 }]; assert.deepEqual(locked(F, {}), ["eye"]); go({ do: "frame", i: 0, c: encode(F) }); assert.ok(!P.cosmos.yard[0].c.includes(IDS.indexOf("eye").toString(36) + "53"), "not found yet"); go({ do: "flyship", i: 1 }); go({ do: "scrapship", i: 1 }); assert.equal(hull(), "dart"); assert.equal(P.cosmos.yard.length, 1);
  p.x += 200; const n = cash; go({ do: "frame", i: 1, c: PLANS.wasp[2] }); assert.equal(cash, n, "not from over there"); assert.equal(P.cosmos.yard.length, 1); assert.equal(KIT.eye.need[1], 3);
});
