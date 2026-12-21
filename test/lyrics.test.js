import test from "node:test";
import assert from "node:assert/strict";
import { findLyrics } from "../src/lyrics.js";

// a fake LRCLIB: answers by track name, so the title clean-up can be checked
const fake = answers => async url => {
    const u = new URL(url), name = u.searchParams.get("track_name") ?? u.searchParams.get("q");
    const hit = answers(u.pathname, name, u.searchParams);
    return { ok: Boolean(hit), json: async () => hit };
};

test("lyrics: synced lines come back sorted with their times", async () => {
    const r = await findLyrics("Song", "Artist", 200, fake((path, name) => (path.endsWith("/get") && name === "Song" ? { syncedLyrics: "[00:12.50] second\n[00:01.00] first\n[01:02] third", trackName: "Song", artistName: "Artist" } : null)));
    assert.deepEqual(r.lines, [[1000, "first"], [12500, "second"], [62000, "third"]]);
});

test("lyrics: an upload titled 'Artist - Song (HEYZ Flip)' is looked up as the original song", async () => {
    const seen = [];
    const r = await findLyrics("Jay-Z - Dirt Off Your Shoulder (HEYZ Flip)", "HEYZ", 180, fake((path, name, q) => { seen.push([path, name, q.get("artist_name")]); return path.endsWith("/get") && name === "Dirt Off Your Shoulder" && q.get("artist_name") === "Jay-Z" ? { syncedLyrics: "[00:01.00] hi" } : null; }));
    assert.equal(r.lines.length, 1);
    assert.deepEqual(seen[0].slice(1), ["Dirt Off Your Shoulder", "Jay-Z"]);
});

test("lyrics: instrumentals, plain-only lyrics and misses", async () => {
    assert.equal((await findLyrics("A", "B", 0, fake(() => ({ instrumental: true })))).instrumental, true);
    assert.deepEqual((await findLyrics("A", "B", 0, fake(path => (path.endsWith("/get") ? { plainLyrics: "one\n\ntwo" } : [])))).plain, ["one", "two"]);
    assert.deepEqual((await findLyrics("A", "B", 0, fake(() => null))).lines, []);
    assert.deepEqual((await findLyrics("A", "B", 0, async () => { throw new Error("offline"); })).lines, [], "a network failure is just no lyrics");
});

test("lyrics: when the exact lookup misses, search picks the version closest in length", async () => {
    const r = await findLyrics("Song", "Artist", 200, fake(path => (path.endsWith("/search") ? [{ duration: 320, syncedLyrics: "[00:01.00] long version" }, { duration: 203, syncedLyrics: "[00:01.00] right one" }] : null)));
    assert.equal(r.lines[0][1], "right one");
});
