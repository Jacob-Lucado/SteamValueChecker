// Changes staff make to an island's own map: what's been added, and what's been taken away. The server and the game both read this.
import { KIT } from "./kits.js";
import { DECOR } from "./modes.js";
import { BUILT, DEEP } from "./plan.js";
import { assetOf } from "./assets.js";
import { planetAt } from "./planets.js";
import { cleanWho } from "./whoplan.js";
/** Things with moving parts, or that the game needs right where they are. */
export const FIXED = new Set(["ferris", "mill", "lighthouse", "carousel", "holo", "relic", "riftgate", "fountain", "pit", "pitpad", "pitback", "pitbtn", "zip_", "rowboat", "buoy", "gamehall", "marketpier"]);
/** What the island itself is made of, so any of it can be put somewhere else as well. */
export const OWN = [...new Set([...BUILT, ...DEEP].map(b => b[0]))].filter(k => !FIXED.has(k) && !KIT[k]);
const own = new Set(OWN); export const PLANTS = ["oak", "autumn", "birch", "cherry", "pine", "snowpine", "palm", "bush", "boulder", "rock", "redrock", "shroom", "crystal", "cactus", "stump", "log", "deadtree"];
export const okModel = k => typeof k === "string" && k.length < 48 && (own.has(k) || PLANTS.includes(k) || Boolean(DECOR[k]) || Boolean(KIT[k]) || Boolean(assetOf(k))), MAX = 2500, MAX_HIDE = 2000, MAX_OP = 400, MAX_WHO = 600;
const r = (v, n) => Math.round(v * n) / n;
/** The name of something that came with the island: its kind and its spot. Trees and rocks go by number. */
export const markOf = (k, x, y, z) => `${k}|${Math.round(x * 4)}|${Math.round(y * 2)}|${Math.round(z * 4)}`;
/** Somewhere a thing can stay put: the island, or any planet that's always there. The worlds past them come and go. */
export const okSpot = (x, z) => (x > 900 ? Boolean(planetAt(x)) && !planetAt(x).wild && Math.abs(z) < 1995 : Math.abs(x) <= 900 && Math.abs(z) <= 900);
/** One added thing, tidied up: [id, model, x, y, z, turn in degrees, size, color or null]. Gives null if it's no good. */
export function clean(e) {
  if (!Array.isArray(e) || typeof e[0] !== "string" || !/^[a-z0-9]{4,12}$/.test(e[0]) || !okModel(e[1])) return null; const n = e.slice(2, 7).map(Number); if (!n.every(Number.isFinite) || !okSpot(n[0], n[2]) || n[1] < -60 || n[1] > 600) return null; const big = assetOf(e[1]) ? 140 : 12;
  return [e[0], e[1], r(n[0], 100), r(n[1], 100), r(n[2], 100), ((r(n[3], 10) % 360) + 360) % 360, Math.max(0.1, Math.min(big, r(n[4], 100))), /^#[0-9a-f]{6}$/i.test(e[7] ?? "") ? e[7] : null];
}
export const okMark = m => typeof m === "string" && m.length < 80 && (/^t:-?\d{1,6}$/.test(m) || /^p:[a-z]{2,12}:\d{1,5}$/.test(m) || /^[a-z0-9_]+\|-?\d+\|-?\d+\|-?\d+$/.test(m));
/** Puts one change into a set of edits. Returns what really changed. */
const some = L => (Array.isArray(L) ? L : []);
export function change(E, op, words) {
  const done = { add: [], del: [], hide: [], show: [], who: [] }; let w = Object.keys(E.w).length; for (const q of some(op.who).slice(0, MAX_OP)) { if (!Array.isArray(q)) continue; const [k, v] = q; if (v === null) { if (Object.hasOwn(E.w, k)) { delete E.w[k]; w--; done.who.push([k, null]); } continue; } const c = cleanWho(k, v, okSpot, words); if (!c || (!Object.hasOwn(E.w, k) && w >= MAX_WHO)) continue; if (!Object.hasOwn(E.w, k)) w++; E.w[k] = c; done.who.push([k, c]); }
  for (const id of some(op.del).slice(0, MAX_OP)) if (Object.hasOwn(E.a, id)) { delete E.a[id]; done.del.push(id); }
  let n = Object.keys(E.a).length; for (const q of some(op.add).slice(0, MAX_OP)) { const e = clean(q); if (!e || (!Object.hasOwn(E.a, e[0]) && n >= MAX)) continue; if (!Object.hasOwn(E.a, e[0])) n++; E.a[e[0]] = e; done.add.push(e); }
  let h = Object.keys(E.h).length; for (const m of some(op.hide).slice(0, MAX_OP)) if (okMark(m) && !Object.hasOwn(E.h, m) && h < MAX_HIDE) { E.h[m] = 1; h++; done.hide.push(m); } for (const m of some(op.show).slice(0, MAX_HIDE)) if (Object.hasOwn(E.h, m)) { delete E.h[m]; done.show.push(m); } return done;
}
export const blank = () => ({ a: Object.create(null), h: Object.create(null), w: Object.create(null) }), load = q => ({ a: Object.assign(Object.create(null), q?.a), h: Object.assign(Object.create(null), q?.h), w: Object.assign(Object.create(null), q?.w) });
