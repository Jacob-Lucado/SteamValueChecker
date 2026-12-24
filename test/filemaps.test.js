import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("every file the site serves is listed as a file name and a content type, nothing else", () => {
    for (const f of ["server.js", "arcaderoutes.js"]) {
        const rows = [...readFileSync(new URL(`../src/dashboard/${f}`, import.meta.url), "utf8").matchAll(/^\s+"(\/[^"]*)": \[(".*")\],?\s*$/gm)];
        assert.ok(rows.length > 10, f);
        for (const [, path, list] of rows) {
            const parts = JSON.parse(`[${list}]`);
            assert.equal(parts.length, 2, `${f}: ${path}`);
            assert.match(parts[1], /^(text|image|application|font|audio|video|model)\/[\w.+-]+(; charset=utf-8)?$/, `${f}: ${path}`);
        }
    }
});
