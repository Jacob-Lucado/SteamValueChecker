import { test } from "node:test";
import assert from "node:assert/strict";
import { createPrizes } from "../src/townprize.js";
import { createVault } from "../src/vault.js";
test("a prize goes to whoever finds the coin, and only they can open it", async () => {
  const m = new Map(), dms = [], P = createPrizes({ db: { getMeta: k => m.get(k) ?? null, setMeta: (k, v) => m.set(k, v) }, vault: createVault("a secret for the test run"), dm: async (id, p) => dms.push([id, p]), publicUrl: "https://x.test" }), KEY = "AAAAA-BBBBB-CCCCC";
  assert.match(P.add({ game: "", key: KEY }), /game/); assert.equal(P.add({ game: "Portal", key: KEY, image: "https://shared.akamai.steamstatic.com/a/header.jpg" }), null); assert.match(P.add({ game: "Portal", key: KEY }), /already/); assert.match(P.add({ game: "X", key: "12345", image: "https://bad.test/a.png" }), /picture/);
  assert.ok(!m.get("townprizes").includes("BBBBB")); assert.ok(!JSON.stringify(P.list()).includes("enc")); const won = P.award({ id: "7", name: "Finder" }), token = won.url.split("/").pop(); await new Promise(r => setTimeout(r, 5));
  assert.equal(dms[0][0], "7"); assert.ok(!JSON.stringify(dms).includes("BBBBB")); assert.equal(P.look(token, "8").yours, false); assert.equal(P.open(token, "8"), null); assert.equal(P.open(token, null), null); assert.deepEqual(P.open(token, "7"), { key: KEY, steam: true }); assert.ok(P.list()[0].claimed); assert.equal(P.award({ id: "9" }), null);
});
