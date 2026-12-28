import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { INSIDE } from "../public/town/plan.js";
import { DECOR } from "../public/town/modes.js";
import { streamLink, makeRadio } from "../src/townradio.js";
import { setKits } from "../public/town/kits.js";
setKits(JSON.parse(readFileSync(new URL("../public/town/world/kits.json", import.meta.url))));
import { order, hey } from "../public/town/boltwords.js";
import { plan } from "../src/townbolt.js";
const face = q => [-Math.sin(q * Math.PI / 2), -Math.cos(q * Math.PI / 2)], SEAT = /^(sofa|armchair|chair|gamechair|hh_sofa|hh_chair|hs_puff)/;
/** How squarely a seat looks at something: 1 is dead ahead, -1 is right behind it. */
const looks = (s, t) => { const f = face(s[3] ?? 0), d = Math.hypot(t[1] - s[1], t[2] - s[2]); return (f[0] * (t[1] - s[1]) + f[1] * (t[2] - s[2])) / d; };
test("every seat faces the TV, table or desk it belongs to, and TVs face the seats", () => {
    const bad = []; for (const [house, L] of Object.entries(INSIDE)) for (const s of L.filter(q => q.length && SEAT.test(q[0]))) for (const t of L.filter(q => q.length && (q[5] ?? 0) === (s[5] ?? 0))) {
        const d = Math.hypot(t[1] - s[1], t[2] - s[2]); if (/^(tv|cinema|hh_tv)/.test(t[0]) && /sofa/.test(s[0]) && d < 8 && (looks(s, t) < 0.8 || looks(t, s) < 0.8 || d < 2)) bad.push([house, s, t]);
        if (/^(dining|desk|fourgame|checktable|hh_desk|hh_table_a|hh_rounded)/.test(t[0]) && /chair/.test(s[0]) && s[0] !== "armchair" && d < 1.7 && looks(s, t) < 0.8) bad.push([house, s, t]);
    } assert.deepEqual(bad, []);
});
test("beds in small rooms keep their headboards by the wall", () => { for (const [house, L] of Object.entries(INSIDE)) for (const b of L.filter(q => q[0] === "bed")) { const f = face(b[3]), out = f[0] * b[1] + f[1] * b[2]; assert.ok(out < 1.2, `${house} ${b}`); } });
test("everything in the furniture shop has a model", () => { const kits = JSON.parse(readFileSync(new URL("../public/town/world/kits.json", import.meta.url))); for (const k of Object.keys(DECOR)) if (/^h[hs]_/.test(k)) assert.ok(kits[k], k); });
test("radio links: only straight https ones to real websites", () => { assert.ok(streamLink("https://ice1.somafm.com/groovesalad-128-mp3").url); assert.ok(streamLink("https://hls.example.com/noise/live.m3u8").url); for (const u of ["http://a.com/x", "https://localhost/x", "https://10.0.0.1/x", "https://a:b@c.com/", "javascript:alert(1)", "https://www.youtube.com/watch?v=x", "https://x.com/list.xspf", "nope"]) assert.ok(streamLink(u).error, u); });
test("only whoever lives there changes the radio at a homestead", async () => { const out = [], T = { plots: { 3: { owner: "a", name: "Ann" } }, rules: { radio: true } }, R = makeRadio({ emit: (t, m) => out.push(m), send: (p, m) => out.push(m), rank: () => 0, plotOf: () => 3, stations: [{ name: "One", url: "https://one.fm/s" }], foul: () => false, plain: s => s }); await R.home(T, { id: "b", name: "Bob" }, { slot: 3, i: 0 }); assert.equal(T.plots[3].radio, undefined); await R.home(T, { id: "a", name: "Ann" }, { slot: 3, url: "https://my.fm/live" }); assert.equal(T.plots[3].radio.host, "my.fm"); await R.home(T, { id: "a", name: "Ann" }, { slot: 3, i: -1 }); assert.equal(T.plots[3].radio, undefined); });
test("Bolt understands what he's told and it always fits", () => { assert.ok(hey("Bolt, build a cabin")); assert.equal(hey("thunderbolt"), null); assert.deepEqual(order("get some wood"), { do: "fetch", k: "wood" }); assert.equal(order("build me a red cabin").text, "a red cabin"); assert.equal(order("take it down").do, "undo"); assert.equal(order("stay").on, true); for (const t of ["a blue cottage with a black roof and a pool", "castle", "a log cabin and a campsite", "wizard tower and a garden and a pool"]) { const p = plan(t, 20); assert.ok(p.known && p.list.length > 40, t); assert.ok(p.list.every(b => b[1] >= -0.6 && b[1] <= 20.6 && b[3] >= -0.6 && b[3] <= 20.6), t); } assert.equal(plan("a tower, a pergola and a pool", 20).parts.length, 3); assert.ok(plan("a blue cottage with a black roof", 20).list.some(q => /roof_/.test(q[0]) && q[5] === "#33363f")); });
test("the radio looks inside a playlist file for the station", async () => {
    const { createServer } = await import("node:http"), { readPlaylist } = await import("../src/musicradio.js"), files = { "/play.m3u": "#EXTM3U\r\n#EXTINF:-1,Noise\r\nhttp://s.example.com/live.m3u8\r\n", "/a.pls": "[playlist]\nFile1=https://s.example.com/a\n", "/none.m3u": "#EXTM3U\n" };
    const s = createServer((q, r) => (files[q.url] ? r.end(files[q.url]) : r.writeHead(404).end())); await new Promise(r => s.listen(0, "127.0.0.1", r)); const b = `http://127.0.0.1:${s.address().port}`, o = { allowPrivate: true };
    assert.equal(await readPlaylist(b + "/play.m3u", o), "http://s.example.com/live.m3u8"); assert.equal(await readPlaylist(b + "/a.pls", o), "https://s.example.com/a"); await assert.rejects(readPlaylist(b + "/none.m3u", o)); await assert.rejects(readPlaylist(b + "/play.m3u"), /open/); s.close();
    const got = [], T = { rules: { radio: true } }, R = makeRadio({ emit: (t, m) => got.push(m), send: (p, m) => got.push(m), rank: () => 0, plotOf: () => 3, stations: [], foul: () => false, plain: x => x, playlist: async () => "http://s.example.com/live.m3u8" }); await R.town(T, { id: "a", name: "Ann" }, { url: "https://noise.example.com/play.m3u" }); assert.equal(T.radio.url, "https://s.example.com/live.m3u8");
});
