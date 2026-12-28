import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../public/town/golf.js";
import { makeGolf } from "../src/towngolf.js";
import { readFileSync } from "node:fs";

test("no two holes share ground, and every tile has a model", () => {
    const kits = JSON.parse(readFileSync(new URL("../public/town/world/kits.json", import.meta.url), "utf8")), all = R.HOLES.flatMap(h => h.T); assert.equal(R.HOLES.length, 9);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(Math.abs(all[i].x - all[j].x) > 2.9 || Math.abs(all[i].z - all[j].z) > 2.9);
    for (const c of R.COURSE) assert.ok(kits[c[0]], c[0]);
});
test("a putt rolls the same way every time, stays on the course and can go in", () => {
    const h = R.HOLES[0], a = R.putt(h, h.tee, { a: 0.02, p: 0.5 }), b = R.putt(h, h.tee, { a: 0.02, p: 0.5 }); assert.deepEqual(a, b); let sunk = false; for (let p = 0.5; p < 0.9 && !sunk; p += 0.01) sunk = R.putt(h, h.tee, { a: 0, p }).in; assert.ok(sunk);
    for (const q of R.HOLES) for (let i = 0; i < 12; i++) { const r = R.putt(q, q.tee, { a: i * 0.52, p: 0.4 + (i % 3) * 0.3 }, i); assert.ok(r.out || R.under(q, r.x, r.z), q.name); }
});
test("the server keeps the card, and only plays for people standing at the tee", () => {
    const h = R.HOLES[0], sent = [], P = { a: {} }, T = { players: new Map() }, pay = []; let t = 1e6; const G = makeGolf({ emit: () => {}, send: (p, m) => sent.push(m), person: (_, id) => P[id], addCredits: (id, n) => pay.push(n), now: () => t }), p = { id: "a", name: "A", x: 0, z: 0 };
    G.act(T, p, { do: "start", h: 0 }); assert.equal(p.golf, undefined); p.x = h.tee[0]; p.z = h.tee[1]; G.act(T, p, { do: "start", h: 0 }); assert.equal(p.golf.h, 0);
    for (let k = 0; k < 9; k++) { p.golf.at = [...R.HOLES[p.golf.h].cup]; p.golf.at[0] += 0.05; t += 20_000; G.act(T, p, { do: "putt", a: 0, p: 0.01 }); if (k < 8) { assert.equal(p.golf.st, "in"); G.act(T, p, { do: "next" }); } } assert.equal(p.golf.st, "done"); assert.ok(p.golf.card.every(n => n === 1)); assert.equal(P.a.golf.best, 9); assert.ok(pay.at(-1) > 30);
});
