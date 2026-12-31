// Changes staff make to who lives where: people, the homes of monsters, and vehicles. The server and the game both read this.
import { MOBS, DENS, FLIP_DENS } from "./gear.js";
import { PLANET_DENS } from "./planets.js";
import { RIDES } from "./plan.js";
import { DOCKED } from "./garage.js";
import { PARKED } from "./wideplan.js";
import { cleanLook } from "./wear.js";
import { EMOTES } from "./dances.js";
/** How many of an island's vehicles come with it. */
export const STILL = RIDES.length + DOCKED.length + PARKED.length;
/** What a person can be told to keep doing: [what it's called in the code, what it says]. */
export const ACTS = [["idle", "Stand still"], ["think", "Think"], ["wave", "Wave"], ["cheer", "Cheer"], ["clap", "Clap"], ["lookout", "Keep watch"], ["tinker", "Tinker with something"], ["inspect", "Look something over"], ...EMOTES.filter(e => !e[3] && e[2] === "dance").map(e => [e[0], `Dance: ${e[1]}`])];
const acts = new Set(ACTS.map(a => a[0])), EVERY = { has: () => true }, r = (v, n) => Math.round(v * n) / n, turn = v => ((r(Number(v) || 0, 10) % 360) + 360) % 360;
/** The name of a monster home that came with the island. */
export const denKey = (dim, [k, , x, z]) => `d:${dim}|${k}|${Math.round(x)}|${Math.round(z)}`;
/** Every monster home there is before anybody changes anything: [number, world, home]. */
export const HOMES_ = [...DENS.map((d, i) => [i, 0, d]), ...FLIP_DENS.map((d, i) => [1000 + i, 1, d]), ...PLANET_DENS.map(([dim, d], i) => [2000 + i, dim, d])];
// n: somebody who came with the island, g: a planet's guide, w: somebody out walking, u: somebody new, d: a monster home that came with it, v: a new one, r: a vehicle
export const okKey = k => typeof k === "string" && k.length < 60 && /^(n:[a-z0-9_]{2,16}|g:[a-z]{2,12}|w:(all|\d{1,4})|[uv]:[a-z0-9]{4,12}|d:\d{1,3}\|[a-z0-9_]{2,24}\|-?\d{1,6}\|-?\d{1,6}|r:\d{1,3})$/.test(k);
/** One change, tidied up, or null if it's no good. words: takes out what nobody should read. okSpot: whether something can stay put there. */
export function cleanWho(key, q, okSpot, words = s => s) {
  if (!okKey(key) || !q || typeof q !== "object") return null; const kind = key[0], out = {}; if (kind === "w") return { off: 1 }; if (q.off && kind !== "u" && kind !== "v") out.off = 1;
  const x = Number(q.x), z = Number(q.z), y = Number(q.y); if (!Number.isFinite(x) || !Number.isFinite(z) || !okSpot(x, z)) return out.off ? out : null; Object.assign(out, { x: r(x, 100), z: r(z, 100) }); if (Number.isFinite(y) && y > -80 && y < 600) out.y = r(y, 100); if (q.f && Math.abs(x) <= 900) out.f = 1;
  if (kind === "r") { if (Number(key.slice(2)) >= STILL) return null; out.d = turn(q.d); return out; }
  if (kind === "d" || kind === "v") { if (!Object.hasOwn(MOBS, q.k ?? "")) return null; const M = MOBS[q.k]; out.k = q.k; out.n = Math.max(1, Math.min(M.boss || M.vast ? 2 : 12, Math.round(Number(q.n)) || 1)); out.r = Math.max(4, Math.min(M.vast ? 700 : 120, Math.round(Number(q.r)) || 20)); if (q.night) out.night = 1; if (M.wild) out.lv = Math.max(1, Math.min(60, Math.round(Number(q.lv)) || 5)); return out; }
  out.d = turn(q.d); out.s = Math.max(0.3, Math.min(6, r(Number(q.s) || 1, 100))); const t = (v, n) => words(String(v ?? "")).slice(0, n).trim(); if (q.nm !== undefined) out.nm = t(q.nm, 24) || "Somebody"; if (q.jb !== undefined) out.jb = t(q.jb, 32); if (Array.isArray(q.say)) { const L = q.say.slice(0, 8).map(s => t(s, 160)).filter(Boolean); if (L.length) out.say = L; }
  if (acts.has(q.act)) out.act = q.act; if (q.look && typeof q.look === "object") out.look = cleanLook(q.look, EVERY); if (kind === "u" && !out.look) return null; if (kind === "u" && !out.nm) out.nm = "Somebody"; return out;
}
/** A monster home after its change, in the same shape as the ones in the list, or null when it's gone. */
export const denWith = (d, q) => (!q ? d : q.off ? null : [q.k, q.n, q.x, q.z, q.under ?? null, q.r, Boolean(q.night), q.lv ? [q.lv, q.lv] : MOBS[q.k].wild ? [5, 5] : undefined, false]);
