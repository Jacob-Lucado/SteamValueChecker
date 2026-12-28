import test from "node:test";
import assert from "node:assert/strict";
import { knownSite, linksIn, makeLinks, metaOf, readPage, youtubeId } from "../src/townlinks.js";
import { createPrizes } from "../src/townprize.js";

const memory = () => { const M = new Map(); return { getMeta: k => M.get(k) ?? null, setMeta: (k, v) => M.set(k, v) }; };
const made = (more = {}) => makeLinks({ db: memory(), shorten: () => "https://svc.gg/abc123", tv: { read: async id => ({ id, title: "A song" }), on: async () => {} }, page: async u => ({ url: u, type: "text/html", body: '<head><title>x</title><meta property="og:title" content="Tom &amp; Co"><meta content="/a.png" property="og:image"></head>' }), ...more });
test("links in chat come out short, and the words around them stay", () => {
    const q = made().swap("look at https://example.com/a/very/long/address?with=things right now", 160); assert.equal(q.text, "look at svc.gg/abc123 right now"); assert.deepEqual(q.links, [{ s: "svc.gg/abc123", h: "example.com" }]);
    assert.equal(made().swap("x".repeat(300), 160).text.length, 160); assert.match(made().swap("free https://discord-nitro.xyz/gift", 160).why, /scam/);
});
test("a page's card says what the page says, with its picture", async () => {
    assert.deepEqual(metaOf('<meta property="og:title" content="It&#39;s <here>"><meta name="description" content="Words">', "https://a.com").title, "It's <here>"); const c = await made().look("https://example.com/p"); assert.equal(c.title, "Tom & Co"); assert.equal(c.kind, "page"); assert.match(c.pic, /^[a-f0-9]{18}$/); assert.equal(c.src, undefined);
});
test("videos and stations can be kept, ordinary pages can't", async () => {
    const said = [], L = made(), p = { id: "1" }, send = (_, m) => said.push(m); await L.mix({ gid: "g" }, p, { url: "https://youtu.be/aqz-KE-bpKQ" }, send); assert.equal(L.mixOf("1").length, 1); await L.mix({ gid: "g" }, p, { url: "https://example.com/p" }, send); assert.equal(L.mixOf("1").length, 1); assert.match(said.at(-1).text, /can't be kept/);
    await L.mix({ gid: "g" }, p, { del: 0, src: "https://www.youtube.com/watch?v=aqz-KE-bpKQ" }, send); assert.equal(L.mixOf("1").length, 0);
});
test("nobody can make the server look inside itself", async () => { for (const u of ["https://127.0.0.1/", "https://[::1]/", "https://localhost/", "http://example.com/", "https://10.0.0.4/x", "https://a.internal/", "https://u:p@example.com/", "https://example.com:8443/"]) await assert.rejects(readPage(u), u); });
test("the usual sites are known, and look-alikes aren't", () => { assert.ok(knownSite("https://www.youtube.com/watch?v=x")); assert.ok(!knownSite("https://youtube.com.evil.io/")); assert.equal(youtubeId("https://youtu.be/aqz-KE-bpKQ?t=3"), "aqz-KE-bpKQ"); assert.equal(linksIn("a https://b.co/c, d")[0], "https://b.co/c"); });
test("a winner can tell everybody once, after they've opened it", () => {
    const P = createPrizes({ db: memory(), vault: { encrypt: s => `e${s}`, decrypt: s => s.slice(1) } }); P.add({ game: "Portal", key: "AAAAA-BBBBB-CCCCC" }); const { url } = P.award({ id: "7", name: "Sam" }), token = url.split("/").pop();
    assert.equal(P.told(token, "7"), null); P.open(token, "7"); assert.equal(P.told(token, "8"), null); assert.deepEqual(P.told(token, "7"), { name: "Sam", game: "Portal", image: null }); assert.equal(P.told(token, "7"), null);
});
