import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createStreamifyApi } from "../src/dashboard/streamifyapi.js";
import { createStreamifyPage } from "../src/dashboard/streamifypage.js";
import { createStreamifyRoutes } from "../src/dashboard/streamifyroutes.js";

test("the live music page: songs, the line, requests and taps", async () => {
    let t = Date.now(), body = {}, user = { userId: "200", username: "juno" };
    const db = openDb(":memory:"), page = createStreamifyPage({ db, now: () => t });
    const sent = []; const api = createStreamifyApi({ db, page, readJson: async () => body, send: (_r, s, h, head) => sent.push({ s, h, head }), json: (res, s, o) => { res.out = o; }, clientIp: () => "1.1.1.1", limiter: null, publicDir: "public", now: () => t });
    const routes = createStreamifyRoutes({ db, session: () => { if (!user) throw new Error("no"); return user; }, cooldown() {}, now: () => t, page, playing: id => api.crowdOn(id) });
    const token = db.createStreamifyToken("100"), link = db.streamifyLink("100"), id = link.uuid;
    const app = async (path, b) => { body = b; const res = {}; await api.handle({ method: "POST", headers: res.h ?? headers, url: "/api/streamify/v1" + path }, res, new URL("https://x.test/api/streamify/v1" + path)); return res.out; };
    let headers = {}; headers = { authorization: "Bearer " + (await app("/auth", { token: token.token ?? token })).access_token };
    const look = () => routes["GET /api/streamify/request"]({}, null, new URL(`https://x.test/?id=${id}&v=abc`));

    assert.equal((await app("/webrequests/take", {})).page, false); // the page is off, so the app keeps its songs to itself
    db.setMeta("sfyreq:100", "1"); db.setStreamifyNow("100", { title: "On", artist: "Air", playing: true, durationMs: 200000 });
    await app("/page", { lookup: false, queue: [{ t: "Second", a: "B", r: "juno (web)", l: "3:10" }, { t: "" }], songs: [{ t: "Mine", a: "Me", c: "javascript:1", u: "https://api.soundcloud.com/tracks/7" }, { t: "Bad", u: "https://evil.test/x" }, { t: "Twice", u: "https://api.soundcloud.com/tracks/7" }] });
    let d = await look(); assert.deepEqual([d.queue.length, d.queue[0].length, d.lookup, d.songs, d.here], [1, "3:10", false, 1, 1]);
    assert.deepEqual((await routes["GET /api/streamify/request/songs"]({}, null, new URL(`https://x.test/?id=${id}`))).songs, [{ t: "Mine", a: "Me", c: "", u: "https://api.soundcloud.com/tracks/7" }]);
    assert.equal((await app("/webrequests/take", {})).soon, true);

    await routes["POST /api/streamify/request"]({}, { id, track: "https://api.soundcloud.com/tracks/7", label: "Me - Mine" });
    d = await look(); assert.equal(d.mine[0].track, "Me - Mine");
    assert.deepEqual((await app("/webrequests/take", {})).requests.map(r => [r.track, r.requester]), [["https://api.soundcloud.com/tracks/7", "juno (web)"]]);

    const tap = say => routes["POST /api/streamify/request/tap"]({}, { id, say });
    await assert.rejects(tap("1"), /just ended/); await app("/crowd", { vote: { left: 9000, all: 9000, won: -1, opts: [{ title: "A" }, { title: "B" }] } });
    await assert.rejects(tap("hello chat"), /doesn't do anything/); await tap("2"); await assert.rejects(tap("1"), /Not so fast/);
    assert.deepEqual((await app("/webrequests/take", {})).taps, [{ who: "juno (web)", say: "2" }]); assert.deepEqual((await app("/webrequests/take", {})).taps, []);
    db.setMeta("sfyreqblock:100", JSON.stringify([{ id: "200", name: "juno" }])); t += 5000; await assert.rejects(tap("1"), /turned this off/);
    user = null; assert.equal((await look()).signedIn, false);

    // the page has its files inside, and its own hashes allow them
    await api.handle({ method: "GET", headers: {}, url: "/" }, {}, new URL("https://x.test/streamify/request/" + id));
    const p = sent.at(-1); assert.equal(p.s, 200); assert.ok(!/<!--(css|js)-->/.test(p.h)); assert.match(p.head["Content-Security-Policy"], /script-src 'sha256-[^;]+; style-src 'sha256-[^;]+;.*connect-src 'self' https:\/\/itunes\.apple\.com;/);
});
