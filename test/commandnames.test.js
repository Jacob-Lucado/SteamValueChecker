// Every command the bot, the site and the help pages tell people to type has to exist. Commands get moved now and then, and old names linger.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { commandDirectory } from "../src/hubpanel.js";
import { hubCommands } from "../src/commands.js";

const ROOT = join(import.meta.dirname, "..");
const files = dir => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap(f => (f.isDirectory() ? (f.name === "activity" ? [] : files(join(dir, f.name))) : /\.(js|md|html)$/.test(f.name) ? [join(dir, f.name)] : []));

test("commands named in the bot, the site and the help pages exist", () => {
    const names = new Set(commandDirectory(hubCommands).map(c => c.cmd)), known = new Set([...names].flatMap(n => n.split(" ").map((_, i, p) => p.slice(0, i + 1).join(" "))));
    assert.ok(names.size > 200);
    const PAGES = new Set(["/junkies", "/auth", "/bug"]); // addresses on the site and things typed in the game's chat
    const bad = [];
    for (const f of [...files("src"), ...files("public"), "PRIVACY.md", "TERMS.md"]) {
        if (f.endsWith("changelog.js")) continue; // old news keeps the names of its day
        readFileSync(join(ROOT, f), "utf8").split("\n").forEach((line, i) => {
            if (line.trimStart().startsWith("//")) return;
            for (const [, t] of line.matchAll(/(?:`|\*\*|<code>)(\/[a-z]{2,14}(?: [a-z-]{2,16}){0,2})(?=[ `*<:\\,.])/g)) {
                const p = t.split(" ");
                if (!PAGES.has(p[0]) && !known.has(t) && !names.has(p.slice(0, 2).join(" ")) && !(p.length > 1 && names.has(p[0]))) bad.push(`${f}:${i + 1} ${t}`);
            }
        });
    }
    assert.deepEqual(bad, []);
});
