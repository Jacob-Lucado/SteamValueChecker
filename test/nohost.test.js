// Nothing a visitor can open may point at where the code lives.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createReleaseFiles, ownUrl } from "../src/dashboard/releasefiles.js";
import { legalPage } from "../src/legal.js";

const root = new URL("../", import.meta.url).pathname, OURS = /jacob-lucado\.github\.io|github\.com\/jacob-lucado/i;
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });

test("no public file links to the code host", () => {
    for (const dir of ["public", "junkies/web"]) for (const f of walk(join(root, dir))) {
        if (!/\.(html|js|css|json|md|svg|txt|webmanifest)$/.test(f)) continue; const t = readFileSync(f, "utf8");
        assert.ok(!OURS.test(t), f); if (/\.(html|md)$/.test(f)) assert.ok(!/github/i.test(t), f);
    }
    for (const k of ["terms", "privacy", "licenses"]) assert.ok(!/github/i.test(legalPage(k, "https://x.example")), k);
});

test("app downloads come from our own address and only for real files", async () => {
    assert.equal(ownUrl("https://x.example", "booster", "v1.2.3", "LucadoBooster.exe"), "https://x.example/booster/get/v1.2.3/LucadoBooster.exe");
    assert.equal(ownUrl("https://x.example", "booster", "v1.2.3", null), null);
    const asked = [], get = createReleaseFiles({ clientIp: () => "1", limit: { hit: () => ({ ok: true }) }, fetchImpl: async u => { asked.push(u); return { status: 404, headers: new Headers() }; } });
    const req = { method: "GET", headers: {} }, res = { on() {} };
    assert.equal(await get(req, res, "/streamify/help/radio"), false);
    for (const p of ["/booster/get/v1.0.0/Streamify.exe", "/booster/get/main/LucadoBooster.exe", "/streamify/get/v1.0.0/secrets.txt"]) await assert.rejects(get(req, res, p), /Not found/);
    assert.equal(asked.length, 0);
    await assert.rejects(get(req, res, "/streamify/get/v1.0.0/Streamify.exe"), /Not found/); assert.equal(asked.length, 1);
});
