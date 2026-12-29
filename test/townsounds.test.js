import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { BEDS, BOOK } from "../public/town/soundbook.js";

const TOWN = new URL("../public/town/", import.meta.url), PLAIN = new URL("../public/activity/sounds/", import.meta.url), here = n => existsSync(new URL(`sfx/${n}.mp3`, TOWN));
test("every sound the game asks for is one it has", () => {
  const lost = []; for (const f of readdirSync(TOWN).filter(f => f.endsWith(".js"))) for (const m of readFileSync(new URL(f, TOWN), "utf8").matchAll(/sound\.play\(([^`;]*?)(?=, [\d(m]|\))/g)) for (const [, n] of m[1].replace(/(===|!==) "[^"]*"/g, "").replace(/\["[^"]*"(, "[^"]*")*\]\.includes/g, "").matchAll(/"([^"]+)"/g)) { if (!(n[0] === "/" ? existsSync(new URL(`../public${n}.mp3`, import.meta.url)) : BOOK[n] || existsSync(new URL(`${n}.mp3`, PLAIN)))) lost.push(`${n} in ${f}`); }
  assert.deepEqual([...new Set(lost)], []);
});
test("every recording in the book is there", () => {
  const lost = []; for (const [k, L] of Object.entries(BOOK)) for (const l of L) for (let i = 1; i <= l.n; i++) if (!(l.f[0] === "*" ? existsSync(new URL(`${l.f.slice(1)}.mp3`, PLAIN)) : here(l.n > 1 ? `${l.f}_${i}` : l.f))) lost.push(`${k}: ${l.f} ${i}`); for (const [k, [f]] of Object.entries(BEDS)) if (!here(f)) lost.push(k); assert.deepEqual(lost, []);
});
