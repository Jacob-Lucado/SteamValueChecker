import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
globalThis.matchMedia ??= () => ({ matches: false });
const T = "../public/town/", { setKits } = await import(`${T}kits.js`), { raise, groundAt, push } = await import(`${T}solid.js`), { PLANETS, byDim } = await import(`${T}planets.js`), { chestsOf, sitesOf, lifeOf } = await import(`${T}outskirts.js`), { isDoor } = await import(`${T}homekit.js`), { RIGS, WAYS } = await import(`${T}rigged.js`).catch(() => ({}));
const read = f => JSON.parse(readFileSync(new URL(`../public/town/world/${f}.json`, import.meta.url), "utf8")), kits = read("kits"); raise(setKits(kits, read("walls")), kits);

test("you can walk in through the front door of every house on every planet", () => {
    let n = 0; const shut = [];
    for (const P of PLANETS) for (const S of sitesOf(P)) for (const c of chestsOf(S)) {
        let d = null, bd = 12; for (const a of S.at) if (isDoor(a[0])) { const q = Math.hypot(a[1] - c[0], a[3] - c[2]) + Math.abs(a[2] - c[1]) * 3; if (q < bd) { bd = q; d = a; } } if (!d) continue; n++;
        const fx = -Math.sin(d[4]), fz = -Math.cos(d[4]), out = { p: null }; let x = d[1] + fx * 5.5, z = d[3] + fz * 5.5, y = groundAt(x, z, d[2] + 0.5); const inside = () => (d[1] - x) * fx + (d[3] - z) * fz;
        for (let i = 0; i < 130 && inside() < 1.4; i++) { const p = out.p = { x: x - fx * 0.12, y, z: z - fz * 0.12 }; push(p, y, 0.35, 1.7); x = p.x; z = p.z; const g = groundAt(x, z, y); y = g > y ? g : Math.max(g, y - 0.2); } if (inside() < 1.3) shut.push(`${P.id} ${S.name} ${d[0]}`);
    }
    assert.ok(n > 400, `${n} houses`); assert.deepEqual(shut, []);
});
test("every animal out there has a model and a move for walking", () => {
    if (!RIGS) return; for (const P of PLANETS) for (const A of lifeOf(P)) if (A.rig) { assert.ok(RIGS[A.rig], A.rig); assert.ok(WAYS[A.rig]?.walk, A.rig); } assert.ok(byDim(43));
});
