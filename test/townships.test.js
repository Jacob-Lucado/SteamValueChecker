import { DROWNED, FIENDS, KINDS } from "../public/town/wildkin.js";
import { GREAT } from "../public/town/deepkin.js";
import test from "node:test";
import assert from "node:assert/strict";
import { makeShips } from "../src/townships.js";
import { LOT, labor } from "../public/town/showroom.js";
import { decode, encode, worth, wrong } from "../public/town/shipkit.js";
import { ASSETS } from "../public/town/assets.js";
import { readFileSync } from "node:fs";
import { okModel, clean } from "../public/town/editdata.js";

function yard() {
    const meta = new Map(), wallet = { a: 9000, b: 9000 }, books = { a: {}, b: {} }, out = [], P = ["a", "b"].map(id => ({ id, name: id.toUpperCase() })), T = { players: new Map(P.map(p => [p.id, p])) };
    const S = makeShips({ db: { getMeta: k => meta.get(k), setMeta: (k, v) => meta.set(k, v) }, send: (p, m) => out.push([p.id, m]), say: (p, t) => out.push([p.id, t]), credits: id => wallet[id], addCredits: (id, n) => (wallet[id] += n), person: (_, id) => ({ cosmos: books[id] }), progress() {}, foul: () => false, boss: () => false, towns: () => [T], book: q => q.cosmos, tell() {}, fit() {}, shown() {}, atYard: () => true, got: () => ({ wr: 0, rings: 0, mid: 0 }) });
    return { S, T, a: P[0], b: P[1], wallet, books, out };
}
test("every ship on the lot flies, and costs its parts and a tenth", () => {
    for (const q of LOT) assert.deepEqual(wrong(decode(q.c)), [], q.name);
    const { S, T, a, wallet, books } = yard(), q = LOT[0]; S.act(T, a, { do: "lot", id: q.id }); assert.equal(wallet.a, 9000 - worth(decode(q.c)) - labor(q.c)); assert.equal(books.a.hull, `#${q.c}`);
});
test("a design sells, the builder gets paid, and you can't sell on what you bought", () => {
    const { S, T, a, b, wallet, books, out } = yard(), L = decode(LOT[1].c).filter(p => p.k !== "strip").map(p => (p.k === "wing" ? { ...p, k: "stub" } : p.k === "blade" ? { ...p, k: "stub" } : p)).filter(p => p.k !== "twin" && p.k !== "fin" && p.k !== "core");
    assert.deepEqual(wrong(L), []); books.a.yard = [{ c: encode(L), n: "Mine" }]; S.act(T, a, { do: "shipsell", i: 0, p: 500, kind: "fast" });
    const id = out.filter(q => q[1]?.market).at(-1)[1].market.list[0].id; S.act(T, b, { do: "shipbuy", id, p: 1 }); assert.equal(wallet.b, 9000, "a stale price doesn't go through"); S.act(T, b, { do: "shipbuy", id, p: 500 }); assert.equal(wallet.b, 9000 - 500 - worth(L)); assert.equal(wallet.a, 9450);
    S.act(T, b, { do: "shipsell", i: 0, p: 9 }); assert.match(out.at(-1)[1], /nearly the same ship/); S.act(T, b, { do: "shipbuy", id, p: 500 }); assert.equal(wallet.b, 9000 - 500 - worth(L), "nobody pays twice");
});
const rigs = readFileSync(new URL("../public/town/rigged.js", import.meta.url), "utf8").split("export class Rig")[0];
test("everything in the map editor's big library is real and can go on a planet", () => {
    for (const a of ASSETS) { assert.ok(okModel(a.k), a.k); if (a.kind === "live") assert.ok(a.id in GREAT || a.id in KINDS || a.id in FIENDS || a.id in DROWNED || new RegExp(`[{,\\s]${a.id}: \\{`).test(rigs), a.id); }
    assert.ok(clean(["abcd1234", "@wtitan.tower3", 47000, 40, 50, 0, 40, null])); assert.equal(clean(["abcd1234", "@wtitan.tower3", 1100, 40, 50, 0, 40, null]), null); assert.equal(clean(["abcd1234", "@nope.x", 0, 0, 0, 0, 1, null]), null);
});
