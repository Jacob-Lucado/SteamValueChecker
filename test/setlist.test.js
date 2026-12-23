import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { queuePage, sessions, setlistPage } from "../src/dashboard/streamifysetlist.js";

const dir = fileURLToPath(new URL("../public", import.meta.url)), H = 3600_000, T = Date.parse("2026-12-22T23:00:00Z");
const play = (at, title, more = {}) => ({ at, title, artist: "Air", requester: null, cover: null, likes: 0, dislikes: 0, ...more });
const night = [play(T, "One"), play(T + H, "Two <b>", { requester: "juno", likes: 4 }), play(T + 2 * H, "Three", { requester: "juno" })], old = [play(T - 24 * H, "A"), play(T - 23.9 * H, "B"), play(T - 23.8 * H, "C")];
const db = { streamifyPlaysBetween: () => [...old, ...night], getMeta: k => ({ "sfyname:9": "Kira", "sfyreq:9": "1" })[k] ?? null };

test("a setlist follows the stream, not the date", () => {
    assert.deepEqual(sessions([...old, ...night]).map(l => l.length), [3, 3]);
    const html = setlistPage(dir, db, { user_id: "9" }, "abc", new URLSearchParams(), T + 3 * H);
    assert.match(html, /Kira&#39;s setlist/); assert.match(html, /3 songs over 2 hours\. Viewers picked 2\./); assert.match(html, /Two &lt;b&gt;/); assert.doesNotMatch(html, /Two <b>/);
    assert.match(html, /property="og:title"/); assert.match(html, new RegExp(`\\?s=${old[0].at}`)); assert.doesNotMatch(html, / style="/);
    assert.match(setlistPage(dir, db, { user_id: "9" }, "abc", new URLSearchParams({ day: "2026-12-23" }), T + 3 * H), /3 songs over/); // an old link to the day after midnight still finds it
    assert.match(setlistPage(dir, db, { user_id: "9" }, "abc", new URLSearchParams({ s: "5" }), T + 3 * H), /No setlist for that stream/);
    assert.match(setlistPage(dir, null), /isn't public/); assert.match(queuePage(dir), /Song requests/);
});
