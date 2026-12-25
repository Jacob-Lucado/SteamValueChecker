import test from "node:test";
import assert from "node:assert/strict";
import { createItad, similarity, normalize, ItadError } from "../src/itad.js";

const json = (body, status = 200, headers = {}) => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: k => headers[k.toLowerCase()] ?? null },
    json: async () => body
});

function fakeFetch(routes, log = []) {
    return async (url, init = {}) => {
        const u = new URL(url);
        log.push({ path: u.pathname, params: Object.fromEntries(u.searchParams), method: init.method, body: init.body ? JSON.parse(init.body) : null });
        const handler = routes[u.pathname];
        if (!handler) return json({}, 404);
        return handler(u, init);
    };
}

test("normalize and similarity", () => {
    assert.equal(normalize("Pokémon™: Red & Blue"), "pokemon red and blue");
    assert.equal(similarity("Hades", "hades"), 1);
    assert.ok(similarity("Hollow Knight", "Hollow Knight: Silksong") > 0.6);
    assert.ok(similarity("Hades", "Zebra Crossing Simulator") < 0.6);
});

test("exact lookup, fuzzy fallback and rejection of bad fuzzy matches", async () => {
    const log = [];
    const itad = createItad({
        apiKey: "SECRET",
        fetchImpl: fakeFetch({
            "/lookup/id/title/v1": () => json({ Hades: "id-hades", "Hollow Knight GOTY": null, "Qwertyuiop": null }),
            "/games/search/v1": u => {
                const t = u.searchParams.get("title");
                if (t === "Hollow Knight GOTY") return json([{ id: "id-hk", title: "Hollow Knight" }]);
                return json([{ id: "id-wrong", title: "Completely Different Thing" }]);
            }
        }, log)
    });
    const out = await itad.lookupTitles(["Hades", "Hollow Knight GOTY", "Qwertyuiop"]);
    assert.deepEqual(out.map(o => [o.title, o.id, o.approx]), [
        ["Hades", "id-hades", false],
        ["Hollow Knight GOTY", "id-hk", true],
        ["Qwertyuiop", null, false]
    ]);
    assert.equal(log[0].params.key, "SECRET");
    assert.deepEqual(log[0].body, ["Hades", "Hollow Knight GOTY", "Qwertyuiop"]);

    // second call is served from the cache
    const before = log.length;
    await itad.lookupTitles(["Hades"]);
    assert.equal(log.length, before);
});

test("prices: batches in 200s, passes the region, caches", async () => {
    const log = [];
    const itad = createItad({
        apiKey: "k",
        fetchImpl: fakeFetch({ "/games/prices/v3": (u, init) => json(JSON.parse(init.body).map(id => ({ id, deals: [] }))) }, log)
    });
    const ids = Array.from({ length: 520 }, (_, i) => `id${i}`);
    const map = await itad.getPrices(ids, "GB");
    assert.equal(map.size, 520);
    assert.equal(log.length, 3); // 200 + 200 + 120
    assert.equal(log[0].params.country, "GB");
    await itad.getPrices(ids, "GB");
    assert.equal(log.length, 3);
    await itad.getPrices(["id0"], "US"); // different region is a different cache entry
    assert.equal(log.length, 4);
});

test("cache entries expire", async () => {
    let t = 0;
    const log = [];
    const itad = createItad({
        apiKey: "k", now: () => t, ttlMs: 1000,
        fetchImpl: fakeFetch({ "/games/prices/v3": () => json([{ id: "a", deals: [] }]) }, log)
    });
    await itad.getPrices(["a"]);
    t = 500; await itad.getPrices(["a"]);
    assert.equal(log.length, 1);
    t = 2000; await itad.getPrices(["a"]);
    assert.equal(log.length, 2);
});

test("429 retries a few times then gives up with a friendly error", async () => {
    let calls = 0;
    const slept = [];
    const itad = createItad({
        apiKey: "k", minGapMs: 0, sleep: async ms => slept.push(ms),
        fetchImpl: async () => { calls++; return json({}, 429, { "retry-after": "3" }); }
    });
    await assert.rejects(() => itad.getPrices(["a"]), e => e instanceof ItadError && e.code === "rate_limited");
    assert.equal(calls, 5);
    assert.deepEqual(slept, [3000, 3000, 3000, 3000]);
});

test("auth and server errors are clear, and never leak the API key", async () => {
    for (const [status, code] of [[401, "auth"], [500, "http"]]) {
        const itad = createItad({ apiKey: "TOPSECRET", fetchImpl: async () => json({}, status) });
        await assert.rejects(() => itad.getPrices(["a"]), e => e.code === code && !e.message.includes("TOPSECRET"));
    }
    const down = createItad({ apiKey: "TOPSECRET", fetchImpl: async () => { throw new Error("connect ECONNREFUSED https://x?key=TOPSECRET"); } });
    await assert.rejects(() => down.getPrices(["a"]), e => e.code === "network" && !e.message.includes("TOPSECRET"));
});

test("subscriptions: one batch call, leaving dates read, ended ones dropped, cached", async () => {
    const log = [];
    const itad = createItad({ apiKey: "KEY", minGapMs: 0, now: () => Date.UTC(2026, 10, 2), fetchImpl: fakeFetch({
        "/games/subs/v1": () => json([
            { id: "a", subs: [{ id: 6, name: "Game Pass", leaving: null }, { id: 1, name: "Prime Gaming", leaving: "2026-11-20T18:00:00+00:00" }, { id: 9, name: "Old", leaving: "2026-10-01T00:00:00+00:00" }] },
            { id: "b", subs: [] }, { id: "zz", subs: [{ id: 1, name: "Not asked for" }] }
        ])
    }, log) });
    const out = await itad.getSubs(["a", "b", "c"], "US");
    assert.deepEqual(out.get("a").map(s => [s.name, s.leaving]), [["Game Pass", null], ["Prime Gaming", Date.parse("2026-11-20T18:00:00Z")]]);
    assert.deepEqual(out.get("b"), []); assert.deepEqual(out.get("c"), [], "a game the answer skipped has none");
    assert.deepEqual(log[0].body, ["a", "b", "c"]);
    await itad.getSubs(["a", "b"], "US"); assert.equal(log.length, 1, "cached");
});

test("prices: a restart doesn't forget them, a page gets old ones at once, and checks still get new ones", async () => {
    const { openPriceFile } = await import("../src/pricefile.js"); let t = 1e12, n = 0; const store = openPriceFile(":memory:", { now: () => t });
    const make = () => createItad({ apiKey: "k", minGapMs: 0, now: () => t, store, fetchImpl: async (u, init) => { n++; const ids = JSON.parse(init.body); return ids.length > 50 ? json({}, 400) : json(ids.map(id => ({ id, deals: [n] }))); } });
    const ids = Array.from({ length: 120 }, (_, i) => `id${i}`); assert.equal((await make().getPrices(ids)).size, 120, "a shop that wants smaller questions gets them"); const asked = n;
    assert.equal((await make().getPrices(ids, "US", { quick: true })).size, 120); assert.equal(n, asked, "nothing asked again after a restart");
    t += 2 * 3600_000; const later = make(), old = await later.getPrices(["id0"], "US", { quick: true }); assert.ok(old.get("id0").deals[0] <= asked); await new Promise(r => setTimeout(r, 30)); assert.ok((await later.getPrices(["id0"], "US", { quick: true })).get("id0").deals[0] > asked, "renewed behind the page");
    t += 2 * 3600_000; const before = n; await later.getPrices(["id0"]); assert.equal(n, before + 1, "an alert check never uses an old price"); store.close();
});
