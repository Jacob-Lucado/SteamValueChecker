// The Crowd stage: what the app sends is cleaned, reaches the overlay's feed, and only for the right person.
import test from "node:test";
import assert from "node:assert/strict";
import { openDb } from "../src/db.js";
import { createStreamifyApi } from "../src/dashboard/streamifyapi.js";

test("crowd stage: a signed-in app's boss fight shows up on that person's overlay", async () => {
    const db = openDb(":memory:"); let t = 1_000_000;
    const link = db.createStreamifyToken("u1");
    let body = null;
    const api = createStreamifyApi({ db, readJson: async () => body, send() {}, json: (res, s, o) => { res.out = o; }, clientIp: () => "1.1.1.1", limiter: null, publicDir: ".", now: () => t });
    const post = async (path, b, tok) => { body = b; const res = {}; await api.handle({ method: "POST", headers: tok ? { authorization: "Bearer " + tok } : {} }, res, new URL("https://x.test/api/streamify/v1" + path)); return res.out; };
    const tok = (await post("/auth", { token: link.token })).access_token;
    const lines = [], hooks = {};
    const res = { writeHead() {}, write: s => lines.push(s), end() {}, on() {} };
    await api.handle({ method: "GET", headers: {}, on: (e, f) => { hooks[e] = f; } }, res, new URL(`https://x.test/streamify/live?crowd=1&sid=${link.uuid}`));
    assert.match(lines.join(""), /event: crowd/);
    assert.equal((await post("/crowd", { boss: {} }, "nonsense-token")).watch, false);
    const r = await post("/crowd", { boss: { id: "b", kind: 2, name: "The Endless Load<script>", hp: -5, max: 100, left: 9e9, top: [["Kira", 12]], hits: [["Kira", 8, 1]], end: "oops" }, extra: "x" }, tok);
    assert.deepEqual([r.taken, r.watch], [true, true]);
    const last = JSON.parse(lines.at(-1).split("data: ")[1]);
    assert.equal(last.boss.hp, 0); assert.equal(last.boss.end, ""); assert.equal(last.boss.left, 1_200_000); assert.equal(last.extra, undefined);
    assert.equal((await post("/crowd", {}, tok)).taken, false); // too soon, the app tries again
    t += 400; assert.equal((await post("/crowd", { quiz: { round: 1, of: 5, blanks: "____", said: { cover: "javascript:1", title: "Hey" } } }, tok)).taken, true);
    assert.equal(JSON.parse(lines.at(-1).split("data: ")[1]).quiz.said.cover, "");
    t += 400; await post("/crowd", { vote: { left: 5000, all: 30000, won: 9, opts: [{ title: "A", n: 2, cover: "https://i.test/a.jpg" }, { title: "B", n: -4 }, { title: "C" }, { title: "D" }] } }, tok);
    const v = JSON.parse(lines.at(-1).split("data: ")[1]).vote; assert.deepEqual([v.won, v.opts.length, v.opts[0].n, v.opts[1].n, v.opts[0].cover], [2, 3, 2, 0, "https://i.test/a.jpg"]);
    hooks.close();
});
