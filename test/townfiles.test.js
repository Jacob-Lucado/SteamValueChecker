import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("every world file the game asks for is on disk and handed out by the server", () => {
    const list = /\\\/town\\\/world\\\/\(([a-z|]+)\)\\\.bin/.exec(read("src/dashboard/server.js"))?.[1].split("|") ?? [];
    const disk = readdirSync(new URL("../public/town/world/", import.meta.url)).filter(f => f.endsWith(".bin.br")).map(f => f.replace(".bin.br", ""));
    assert.deepEqual([...list].sort(), disk.sort());
    const asked = readdirSync(new URL("../public/town/", import.meta.url)).filter(f => f.endsWith(".js")).flatMap(f => [...read(`public/town/${f}`).matchAll(/\/town\/world\/([a-z]+)\.bin/g)].map(m => m[1]));
    for (const f of asked) assert.ok(list.includes(f), `${f}.bin isn't handed out`);
});
