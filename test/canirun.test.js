import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compare, cpuScore, fetchRequirements, gpuScore, parseRequirements } from "../src/canirun.js";

// real requirement text from Steam (Elden Ring, Counter-Strike 2, Hades II)
const REAL = JSON.parse(readFileSync(new URL("./fixtures/steam-requirements.json", import.meta.url), "utf8"));
const reqs = id => parseRequirements(REAL[id].pc_requirements);

test("reads Steam's requirement lists, picking the easiest option of each", () => {
    const er = reqs("1245620");
    assert.equal(er.min.ramGB, 12); assert.equal(er.rec.ramGB, 16); assert.equal(er.min.storageGB, 60);
    assert.match(er.min.gpuNeed.text, /RX 580/i, "of GTX 1060 3GB or RX 580, the one that scores lower");
    assert.match(er.rec.cpuNeed.text, /RYZEN 5 3600X/i);
    const hades = reqs("1145350");
    assert.match(hades.min.gpuNeed.text, /R7 360/, "the Intel HD 630 laptop option doesn't set the bar for desktop cards");
    assert.equal(reqs("730").rec, null, "CS2 lists a minimum only");
});

test("knows common graphics cards and processors, however they're written", () => {
    assert.ok(gpuScore("NVIDIA GeForce RTX 4070 SUPER") > gpuScore("RTX 4070"));
    assert.ok(gpuScore("AMD Radeon RX 6600XT") === gpuScore("rx 6600 xt"));
    assert.equal(gpuScore("ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 SUPER Direct3D11 vs_5_0 ps_5_0, D3D11)"), gpuScore("GTX 1660 Super"), "what browsers report");
    assert.ok(gpuScore("Intel UHD Graphics 630") < 3000);
    assert.equal(gpuScore("Video card must be 1 GB or more"), null);
    assert.ok(cpuScore("Intel Core i5-12400F") > cpuScore("i7-4790K"));
    assert.ok(cpuScore("AMD Ryzen 7 5800X3D") > cpuScore("Ryzen 7 5800X"));
    assert.ok(cpuScore("Core i7-8750H") < cpuScore("Core i7-8700K"), "laptop chips count for less");
    assert.ok(cpuScore("Quad Core 2.4ghz") > cpuScore("Dual Core 2.4 GHz"));
    assert.equal(cpuScore("Requires a 64-bit processor"), null);
});

test("verdicts for a few real PCs", () => {
    const mid = { cpu: "Ryzen 5 3600", gpu: "RTX 3060", ramGB: 16 }, old = { cpu: "i5-4460", gpu: "GTX 970", ramGB: 8 }, big = { cpu: "i7-13700K", gpu: "RTX 4080", ramGB: 32 };
    assert.equal(compare(reqs("1245620"), mid).verdict, "great", "a 3600 counts for a 3600X");
    const o = compare(reqs("1245620"), old);
    assert.equal(o.verdict, "no"); assert.equal(o.parts.ram.status, "below"); assert.equal(o.parts.gpu.status, "min");
    assert.equal(compare(reqs("1145350"), old).verdict, "ok");
    const cs = compare(reqs("730"), big);
    assert.equal(cs.parts.cpu.status, "rec", "far past a minimum-only listing counts as great"); assert.equal(cs.parts.gpu.status, "unknown"); assert.equal(cs.verdict, "likely");
    assert.equal(compare(reqs("1245620"), {}).verdict, "unknown");
});

test("fetching from Steam: games without a PC listing come back empty", async () => {
    const fake = body => async () => ({ ok: true, json: async () => body });
    const r = await fetchRequirements(1245620, fake({ 1245620: { success: true, data: { name: "ELDEN RING", pc_requirements: REAL["1245620"].pc_requirements } } }));
    assert.equal(r.name, "ELDEN RING"); assert.equal(r.reqs.rec.ramGB, 16);
    assert.equal((await fetchRequirements(5, fake({ 5: { success: true, data: { name: "Console only", pc_requirements: [] } } }))).reqs, null);
    assert.equal(await fetchRequirements(6, fake({ 6: { success: false } })), null);
});
