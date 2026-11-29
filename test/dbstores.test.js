import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// db.js spreads every store into one object, so two stores with a function of the same name would quietly replace one
// another (a Raid Shield snapshot helper once hid the library-value history this way).
test("no two database stores export a function with the same name", async () => {
    const dir = new URL("../src/", import.meta.url), seen = new Map(), clash = [];
    const stub = () => ({ changes: 0, lastInsertRowid: 0 });
    for (const f of readdirSync(dir).filter(f => f.endsWith(".js"))) {
        const src = readFileSync(new URL(f, dir), "utf8");
        if (!/export function \w+Store\(/.test(src)) continue;
        const mod = await import(new URL(f, dir));
        for (const [name, fn] of Object.entries(mod)) {
            if (!/Store$/.test(name) || typeof fn !== "function") continue;
            let api;
            try { api = fn({ db: { exec() {}, prepare: () => ({ run: stub, get: () => undefined, all: () => [] }) }, run: stub, get: () => undefined, all: () => [], clean: x => x, now: () => 0 }); } catch { continue; }
            for (const k of Object.keys(api ?? {})) { if (seen.has(k)) clash.push(`${k}: ${seen.get(k)} and ${f}`); seen.set(k, f); }
        }
    }
    assert.ok(seen.size > 100, "the stores were read");
    // and none of them clashes with a function db.js defines itself
    const dbSrc = readFileSync(new URL("db.js", dir), "utf8");
    for (const m of dbSrc.matchAll(/^    (?:const (\w+) = |function (\w+)\()/gm)) { const k = m[1] ?? m[2]; if (seen.has(k)) clash.push(`${k}: db.js and ${seen.get(k)}`); }
    assert.deepEqual(clash, []);
});
