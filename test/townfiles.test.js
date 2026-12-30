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
