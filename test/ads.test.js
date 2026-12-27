import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { makeAds, linkOf, youtubeId, STARTERS } from "../src/ads.js";
import { createAdRoutes, googleCsp } from "../src/dashboard/adroutes.js";
import { makeTv } from "../src/towntv.js";

const box = (t0 = Date.UTC(2026, 11, 27, 20)) => { const M = new Map(), c = { t: t0 }, db = { getMeta: k => M.get(k) ?? null, setMeta: (k, v) => M.set(k, v) }; return { c, db, ads: makeAds({ db, now: () => c.t }) }; }, base = { kind: "card", title: "Hello", places: ["town"], url: "/town" };
test("every starter ad has its picture and fits the rules", () => { const { ads } = box(); for (const a of STARTERS) { assert.ok(existsSync(new URL(`../public${a.image}`, import.meta.url)), a.id); assert.ok(!ads.save({ ...a }).error, a.id); } });
test("links are ours or normal web addresses", () => { assert.equal(linkOf("/town"), "/town"); for (const v of ["javascript:alert(1)", "//evil.example", "data:text/html,x", "/\\evil.example"]) assert.equal(linkOf(v), null, v); assert.equal(linkOf("example.com"), "https://example.com/"); assert.equal(youtubeId("https://youtu.be/dQw4w9WgXcQ?t=3"), "dQw4w9WgXcQ"); });
test("dates, hours, places and view limits", () => {
    const { ads, c } = box(), id = ads.save({ ...base, h0: 9, h1: 17, max: 2 }).ad.id, a = () => ads.find(id); assert.ok(ads.open(a(), "town")); assert.equal(ads.open(a(), "site"), false); c.t += 4 * 3600_000; assert.equal(ads.open(a(), "town"), false); c.t -= 4 * 3600_000;
    ads.count(id, "town", "seen"); ads.count(id, "town", "seen"); assert.equal(ads.open(a(), "town"), false); assert.equal(ads.count(id, "nowhere", "seen"), false); ads.save({ ...base, id, from: c.t + 1000 }); assert.equal(ads.open(a(), "town"), false);
});
test("on command, at a time, and on a timer", () => {
    const { ads, c } = box(), seen = []; ads.onPlay(p => seen.push([p.ad.id, p.where])); const id = ads.save({ ...base, playAt: c.t + 60_000, playWhere: "town" }).ad.id; ads.tick(); assert.equal(seen.length, 0); c.t += 61_000; ads.tick(); ads.tick(); assert.deepEqual(seen, [[id, "town"]]); assert.equal(ads.live("site"), null); assert.equal(ads.live("town").ad.id, id);
    ads.save({ ...base, id, repeat: 10 }); c.t += 11 * 60_000; ads.tick(); ads.tick(); assert.equal(seen.length, 2); ads.play(id); assert.ok(ads.live("site"));
});
test("deleted starters stay deleted", () => { const { ads, db, c } = box(); ads.remove("vote"); assert.ok(!makeAds({ db, now: () => c.t }).find("vote")); });
test("ad network code is sealed off, and only the owner gets the controls", async () => {
    const { ads } = box(), R = createAdRoutes({ ads, dir: "/tmp/none", session: () => ({ userId: "2" }), softSession: () => ({ userId: "2" }), isOwner: s => s?.userId === "1", isSupporter: id => id === "2", sniff: () => null, limiter: () => ({ hit: () => ({ ok: true }) }), clientIp: () => "x", origins: [] });
    await assert.rejects(() => R.routes["GET /api/admin/ads"]({}), /owner/); await assert.rejects(() => R.routes["POST /api/admin/ads/play"]({}, { id: "bot" }), /owner/); assert.deepEqual(await R.routes["GET /api/ads"]({}, null, new URL("http://x/?at=site")), { off: true });
    const id = ads.save({ ...base, kind: "code", code: "<script>1</script>" }).ad.id; assert.equal(JSON.stringify(ads.at("town")).includes("<script>"), false); let got; await R.raw({ method: "GET", headers: {} }, {}, new URL(`http://x/ads/frame/${id}`), (_r, s, b, h) => { got = [s, h]; }); assert.equal(got[0], 200); assert.match(got[1]["Content-Security-Policy"], /^sandbox allow-scripts(?!.*allow-same-origin)/);
    assert.match(ads.setRules({ google: { on: true, client: "nope" } }).error, /AdSense/); assert.equal(ads.setRules({ google: { on: true, client: "pub-1234567890123456", slot: "1234567890" } }).rules.google.client, "ca-pub-1234567890123456"); assert.match(googleCsp("script-src 'self'; style-src 'self'; connect-src 'self'; frame-src 'self'"), /googlesyndication/);
});
test("a clip goes between two videos, and only between them", async () => {
    let n = 0; const T = { players: new Map(), rules: { tv: true, plaza: true } }, tv = makeTv({ send() {}, emit() {}, rank: () => 0, clip: () => (n++ % 2 ? null : { id: "ad_x", ad: "x", title: "Ad" }), fetcher: async () => ({ ok: true, status: 200, json: async () => ({ title: "v" }) }) }), p = { id: "1", x: 0, z: 0, name: "A" }; T.players.set("1", p);
    for (const c of "abc") await tv.on(T, p, { add: c.repeat(11), on: "s1" }, () => false); tv.next(T, "s1"); assert.equal(tv.view(T).ch.s1.now.ad, "x"); tv.next(T, "s1"); assert.equal(tv.view(T).ch.s1.now.id, "b".repeat(11));
});
