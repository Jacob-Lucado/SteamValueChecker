import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("every world file the game asks for is on disk and handed out by the server", () => {
    const list = readdirSync(new URL("../public/town/world/", import.meta.url)).filter(f => f.endsWith(".bin.br")).map(f => f.replace(".bin.br", ""));
    assert.ok(read("src/dashboard/server.js").includes("([a-z][a-z0-9]{1,14})"));
    const disk = readdirSync(new URL("../public/town/world/", import.meta.url)).filter(f => f.endsWith(".bin.br")).map(f => f.replace(".bin.br", ""));
    assert.deepEqual([...list].sort(), disk.sort());
    const asked = readdirSync(new URL("../public/town/", import.meta.url)).filter(f => f.endsWith(".js")).flatMap(f => [...read(`public/town/${f}`).matchAll(/\/town\/world\/([a-z]+)\.bin/g)].map(m => m[1]));
    for (const f of asked) assert.ok(list.includes(f), `${f}.bin isn't handed out`);
});
test("no game file has a name that ad blockers stop", async () => {
    const { readdirSync } = await import("node:fs"); const bad = [];
    for (const d of ["town", "activity"]) for (const f of readdirSync(new URL(`../public/${d}/`, import.meta.url))) if (/\.(js|css)$/.test(f) && /beacon|track|analytic|advert|banner|sponsor|pixel|metric|telemetry|affiliate|popup|(^|[-_.])ads?[-_.]/i.test(f)) bad.push(`${d}/${f}`);
    assert.deepEqual(bad, []);
});
test("the site hands out every picture and sound in the game's folders", async () => {
    const { FILES } = await import("../src/dashboard/server.js"), root = new URL("../public/town/", import.meta.url), missing = [];
    for (const d of readdirSync(root, { withFileTypes: true })) if (d.isDirectory()) for (const f of readdirSync(new URL(`${d.name}/`, root))) if (/\.(webp|mp3)$/.test(f) && !FILES[`/town/${d.name}/${f}`]) missing.push(`${d.name}/${f}`);
    assert.deepEqual(missing, []);
});
test("nothing in the game writes over one of its own parts", () => {
    const made = new Map(), wrote = [], dir = new URL("../public/town/", import.meta.url);
    for (const f of readdirSync(dir).filter(q => q.endsWith(".js"))) for (const m of read(`public/town/${f}`).matchAll(/\bX\.([A-Za-z_]+) = (make[A-Z]\w*\()?/g)) { if (m[2]) made.set(m[1], f); else wrote.push([m[1], f]); }
    assert.ok(made.size > 10); assert.deepEqual(wrote.filter(([k]) => made.has(k)), []);
});
test("every picture, sound and model the game names is really there", async () => {
    const { FILES } = await import("../src/dashboard/server.js"), G = await import("../public/town/gear.js"), { WILDS } = await import("../public/town/wild.js"), { existsSync } = await import("node:fs");
    const dir = new URL("../public/town/", import.meta.url), here = p => Boolean(FILES[p]), gone = [];
    for (const k of Object.keys(G.MOBS)) if (!k.startsWith("w_") && !here(`/town/shop/m_${k}.webp`)) gone.push(`m_${k}`);
    const { VEHICLES } = await import("../public/town/garage.js"); for (const [k, v] of Object.entries(VEHICLES)) if (!v.wild && !here(`/town/shop/v_${k}.webp`)) gone.push(`v_${k}`);
    for (const k of Object.keys(WILDS)) for (const s of ["", "_s"]) if (!here(`/town/shop/i_w_${k}${s}.webp`)) gone.push(`i_w_${k}${s}`);
    for (const f of readdirSync(dir).filter(q => q.endsWith(".js"))) for (const m of read(`public/town/${f}`).matchAll(/["'`](\/town\/[a-z0-9_\/-]+\.(?:webp|mp3|png|svg|jpg))["'`]/gi)) if (!here(m[1])) gone.push(`${f}: ${m[1]}`);
    const kit = read("public/town/kit.js"), rich = kit.match(/RICH = new Set\(\[([^\]]+)\]/)?.[1] ?? kit.match(/RICH = new Set\("([^"]+)"/)?.[1] ?? ""; for (const n of rich.match(/[a-z0-9_]+/gi) ?? []) if (!here(`/town/ico/${n}.webp`)) gone.push(`icon ${n}`);
    for (const [k, w] of Object.entries(WILDS)) if (w.home && !existsSync(new URL(`world/${k}.bin.br`, dir))) gone.push(`${k}.bin`);
    for (const [, q] of read("public/town/rigged.js").matchAll(/file: "([a-z0-9]+)"/g).map(m => [0, m[1]])) if (!existsSync(new URL(`world/${q}.bin.br`, dir))) gone.push(`${q}.bin`);
    assert.deepEqual(gone, []);
});
test("everything built out on the planets is made of pieces that exist", async () => {
    const { sitesOf } = await import("../public/town/outskirts.js"), { PLANETS } = await import("../public/town/planets.js"), { assetOf } = await import("../public/town/assets.js"), KIT = JSON.parse(read("public/town/world/kits.json")), bad = new Set();
    for (const P of PLANETS) if (!P.wild) for (const s of sitesOf(P)) for (const [m] of s.at) if (m[0] === "@" ? !assetOf(m) : !KIT[m]) bad.add(m); assert.deepEqual([...bad], []);
    for (const P of PLANETS) if (!P.wild) { const { lifeOf } = await import("../public/town/outskirts.js"), { kinOf } = await import("../public/town/planetkin.js"); assert.ok(lifeOf(P).length >= 3, `${P.id} has no animals`); assert.ok(kinOf(P.id).length >= 2, `${P.id} has no wildlings`); }
});
