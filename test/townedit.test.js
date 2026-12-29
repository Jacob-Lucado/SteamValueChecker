import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setKits } from "../public/town/kits.js";
setKits(JSON.parse(readFileSync(new URL("../public/town/world/kits.json", import.meta.url), "utf8")));
import * as K from "../public/town/homekit.js";
import { blank, change, clean, load } from "../public/town/editdata.js";
import { makeEdit } from "../src/townedit.js";
const one = (id = "abcd1234") => [id, "bench", 10, 5, 10, 370, 1, "#FF0000"];
test("one added thing gets tidied, and bad ones are refused", () => { assert.equal(clean(one())[5], 10); assert.equal(clean(["abcd1234", "nonsense", 0, 0, 0, 0, 1]), null); assert.equal(clean(["abcd1234", "bench", 2500, 0, 0, 0, 1]), null); assert.equal(clean(["__proto__", "bench", 0, 0, 0, 0, 1]), null); const E = blank(); change(E, { add: [one()], hide: ["t:4", "bench|1|2|3", "<b>"] }); assert.equal(Object.keys(E.h).length, 2); assert.deepEqual(change(load(JSON.parse(JSON.stringify(E))), { del: ["abcd1234"], show: ["t:4"] }), { add: [], del: ["abcd1234"], hide: [], show: ["t:4"] }); });
test("only owners and admins change the map, and only the bot's owner changes every island", () => {
  const meta = new Map(), sent = [], out = [], T = { gid: "1" }, ranks = { a: 0, m: 1, o: 2, me: 3 }, E = makeEdit({ send: (p, m) => sent.push([p.id, m]), emit: (t, m) => out.push(m), db: { getMeta: k => meta.get(k), setMeta: (k, v) => meta.set(k, v) }, rank: (t, p) => ranks[p.id], boss: id => id === "me", note() {}, towns: () => [T], global: "g" });
  for (const id of ["a", "m"]) E.edit(T, { id }, { add: [one()] }); assert.equal(out.length, 0); E.edit(T, { id: "o" }, { add: [one()], all: true }); assert.equal(out[0].all, false); assert.equal(meta.size, 0); E.edit({ gid: "g" }, { id: "o" }, { add: [one()] }); assert.equal(out.length, 1); E.edit(T, { id: "me" }, { add: [one("zzzz9999")], all: true }); assert.ok(meta.get("townbase").includes("zzzz9999")); E.edit(T, { id: "o" }, { wipe: true }); assert.equal(Object.keys(T.edits.a).length, 0);
});
test("every ready-made home sits on the 2 m squares, whichever way it's turned", () => { const even = v => Math.abs(v / 2 - Math.round(v / 2)) < 0.01, odd = v => even(v - 1); for (const id of Object.keys(K.HOMES)) for (const q of [0, 1, 2, 3]) for (const [k, x, , z, r] of K.home(id, q).list) { const how = K.snapOf(k); if (how === "cell") assert.ok(odd(x) && odd(z), `${id} ${k} ${x} ${z}`); if (how === "edge") assert.ok(r % 2 ? even(x) && odd(z) : odd(x) && even(z), `${id} ${k} ${x} ${z}`); if (how === "corner") assert.ok(even(x) && even(z), `${id} ${k}`); } });
test("what a command means, and what a placed thing does", async () => {
  const { carOf } = await import("../public/town/carlist.js"), { placedUse, driveOf } = await import("../public/town/uses.js"); assert.deepEqual(carOf("police"), { k: "police" }); assert.deepEqual(carOf("garbage"), { m: "cr_garbage_truck", as: "garbage" }); assert.equal(carOf("Comet").k, "coupe"); assert.equal(carOf("jet ski").k, "jetski"); assert.equal(carOf("banana"), null); assert.equal(carOf("w_mossback"), null);
  assert.equal(driveOf("cr_cone"), null); assert.equal(driveOf("wc_boat_speed_a"), "boat"); assert.equal(placedUse("cr_taxi", {})[1], "drive"); assert.equal(placedUse("sv_chest", {})[1], "chest"); assert.equal(placedUse("fd_utensil_fork", {}), null); assert.equal(placedUse("hb_v_wall", {}), null);
});
test("a chest pays once a day, and only when you're next to it", () => {
  const got = [], T = { gid: "1", edits: null }, E = makeEdit({ send: (p, m) => got.push(m), emit() {}, db: { getMeta: () => null, setMeta() {} }, rank: () => 2, boss: () => false, note() {}, towns: () => [T], loot: () => got.push("loot") }), p = { id: "5", x: 0, y: 1, z: 0 }, P = {}; E.edit(T, p, { add: [["chest001", "sv_chest", 1, 1, 1, 0, 1]] }); assert.equal(E.placed(T).length, 1); p.x = 60; E.prop(T, p, { id: "chest001" }, P); assert.ok(!got.includes("loot")); p.x = 0; E.prop(T, p, { id: "chest001" }, P); E.prop(T, p, { id: "chest001" }, P); E.prop(T, p, { id: "__proto__" }, P); assert.equal(got.filter(q => q === "loot").length, 1);
});
