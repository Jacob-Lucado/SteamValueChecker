// Hometown's island: the ground, the places, the homesteads and the clock. No drawing in here. The server and every
// browser read the same baked files (tools/town/island.py makes them), so everybody walks on exactly the same ground.
// x runs east, z runs south, y is up and the sea lies at 0. One unit is a meter.
import { BUILT, FOOTING } from "./plan.js";
import { FAR_SUBS } from "./far.js";
import { byId, lotY, planetHeight } from "./planets.js";
import { LOTS } from "./bigplan.js";
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
export const hash = (x, z) => { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const rng = seed => { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export const HOME_H = 24; // how high you can build on a homestead
/** The baked island, once it's read in. */
export const I = { half: 768, step: 2, places: [], homes: [], homeSize: 20, lake: null, roads: [], kinds: [], H: null, n: 0 };
/** Takes island.json and the unpacked height.bin. */
export function setIsland(json, bytes) {
  Object.assign(I, json); const n = I.n = I.half * 2 / I.step + 1, H = I.H = new Float32Array(n * n), N = n * n;
  for (let j = 0, first = 0; j < n; j++) { let v = 0; for (let i = 0; i < n; i++) { const k = j * n + i, d = bytes[k] | (bytes[k + N] << 8); if (i) v = (v + d) & 65535; else v = first = (first + d) & 65535; H[k] = v / 300 - 20; } }
  if (!I.homes.some(h => h[3] === 2)) for (const [id, L] of Object.entries(LOTS)) { const P = byId(id); for (const [a, b] of L) I.homes.push([P.x + a, b, lotY(P, a, b), 2]); } levelRoads(); levelFloors(); return I;
}
/** Roads run level from side to side and even out over small bumps, so they look built and cars don't bounce. */
function levelRoads() {
  const n = I.n, H = I.H, was = H.slice(), at = (x, z) => { const u = clamp((x + I.half) / I.step, 0, n - 1.001), v = clamp((z + I.half) / I.step, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (was[k] * (1 - a) + was[k + 1] * a) * (1 - b) + (was[k + n] * (1 - a) + was[k + n + 1] * a) * b; }, sum = new Map();
  for (const r of I.roads) { if (r.k !== "road") continue; const p = r.p, y = p.map(q => at(q[0], q[1])), even = y.map((v, i) => { if (v < 3) return v; let s = 0, w = 0; for (let k = -5; k <= 5; k++) { const q = y[i + k]; if (q === undefined || q < 3 || i + k < 0) continue; const g = 6 - Math.abs(k); s += q * g; w += g; } const end = Math.min(i, p.length - 1 - i) / 6; return v + (s / w - v) * Math.min(1, end); });
    for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1; for (let j = Math.ceil((Math.min(az, bz) - 9 + I.half) / I.step); j <= (Math.max(az, bz) + 9 + I.half) / I.step; j++) for (let q = Math.ceil((Math.min(ax, bx) - 9 + I.half) / I.step); q <= (Math.max(ax, bx) + 9 + I.half) / I.step; q++) { if (j < 0 || q < 0 || j >= n || q >= n) continue; const x = q * I.step - I.half, z = j * I.step - I.half, t = clamp(((x - ax) * dx + (z - az) * dz) / l2), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d > 9) continue; const k = j * n + q, o = sum.get(k), h = even[i - 1] + (even[i] - even[i - 1]) * t; if (!o || d < o[0]) sum.set(k, [d, h]); } } }
  for (const [k, [d, h]] of sum) if (was[k] > 2.4 && h > 2.4) H[k] = was[k] + (h - was[k]) * smooth(9, 4.6, d);
}
/** The height of the ground: the same two triangles a tile is drawn with. */
export function height(x, z) {
  if (x > 1000) return planetHeight(x, z);
  const n = I.n, u = clamp((x + I.half) / I.step, 0, n - 1.001), v = clamp((z + I.half) / I.step, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i, H = I.H;
  return a + b <= 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + n] - H[k]) * b : H[k + n + 1] + (H[k + n] - H[k + n + 1]) * (1 - a) + (H[k + 1] - H[k + n + 1]) * (1 - b);
}
export const slope = (x, z) => Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3;

export const SUBS = { arena: "Step on the sand and see how long you last", plaza: "Where everybody ends up", neon: "It never gets dark up here", acres: "Corn, sunflowers and Fern", blossom: "Petals all year round", peak: "Hold on to your hat", grove: "It wakes up at night", lake: "Captain Rowan's fishing spot", boardwalk: "Sun, sand and a big wheel", ruins: "Nobody remembers who built them", mesa: "Hot rocks and long drops", harbor: "Smells like fish and diesel", light: "The far end of everything", lodge: "Cocoa's on the stove", ...FAR_SUBS };
export const placeOf = id => I.places.find(p => p.id === id);
export function placeAt(x, z) { let best = null, bd = 1; for (const p of I.places) { const d = Math.hypot(x - p.x, z - p.z) / p.r; if (d < bd) { bd = d; best = p; } } return best; }
/** Which water a spot belongs to: "lake", "river", "sea", or null on dry land. */
/** Where the sea stands, and the odd things the staff can do to the world. Only your own game changes these. */
export const tide = { y: 0, lava: false }, odd = { g: 1, ice: 0, neg: 0 };
export function waterAt(x, z) {
  if (height(x, z) > -0.3) return null; const L = I.lake; if (Math.hypot((x - L.x) / L.rx, (z - L.z) / L.rz) < 1.2) return "lake";
  for (let i = 0; i < I.river.length - 1; i++) { const [ax, az] = I.river[i], [bx, bz] = I.river[i + 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 17 && Math.hypot(x, z) < 400) return "river"; } return "sea";
}
/** The corner of a homestead and the height of its lawn: blocks are counted from there. */
export const homeAt = k => { const [x, z, y] = I.homes[k], s = I.homeSize / 2; return [x - s, z - s, y]; };
/** Some homesteads only exist in the other world: 1 for those, 2 for the ones on other planets, 0 for the rest. */
export const sideOf = d => (d === 1 ? 1 : d >= 3 && d < 100 ? 2 : 0);
export const homeSide = k => I.homes[k]?.[3] ?? 0;
export const homeOf = (x, z) => I.homes.findIndex(([a, b]) => Math.abs(x - a) <= I.homeSize / 2 && Math.abs(z - b) <= I.homeSize / 2);

// ---------- the island's clock: a day lasts 40 minutes and it's the same for everybody ----------
export const DAY_MS = 40 * 60_000;
/** Mornings to evenings take most of it: nights go by faster. */
export const hourAt = ms => { const k = (ms % DAY_MS) / DAY_MS; return k < 0.72 ? 6 + k / 0.72 * 14 : (20 + (k - 0.72) / 0.28 * 10) % 24; };
export const nightAt = h => h >= 20 || h < 5.5;
/** Weather changes every nine minutes: clear most of the time, with a shower or a misty spell now and then. */
export function weatherAt(ms) { const r = hash(Math.floor(ms / (9 * 60_000)), 77); return r < 0.12 ? "rain" : r < 0.2 ? "mist" : "clear"; }

/** Today's twenty stardust pieces: the same for everyone, somewhere new every day. */
export function starsFor(day) {
  const r = rng([...String(day)].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, 7)), out = [];
  for (let q = 0; q < 20; q++) { const g = I.places[q % 13]; for (let t = 0; t < 80; t++) { const a = r() * Math.PI * 2, d = (0.45 + r() * 0.75) * g.r, x = Math.round(g.x + Math.cos(a) * d), z = Math.round(g.z + Math.sin(a) * d); if (height(x, z) > 1.5 && slope(x, z) < 0.5 && homeOf(x, z) < 0 && Math.hypot(x - g.x, z - g.z) > g.flat + 6 && !out.some(o => Math.hypot(o[0] - x, o[1] - z) < 30)) { out.push([x, z]); break; } } }
  return out;
}
/** Where today's sixteen clams are lying: out in the shallows round the islands, deep enough that you have to dive. */
export function pearlsFor(day) {
  const r = rng([...String(day)].reduce((n, c) => (Math.imul(n, 33) + c.charCodeAt(0)) | 0, 11)), out = [], coast = ["coral", "boardwalk", "cay", "light", "harbor", "jungle", "ice", "speedway"].map(id => I.places.find(p => p.id === id)).filter(Boolean);
  for (let q = 0; q < 16; q++) { for (let t = 0; t < 900; t++) { const g = coast[(q + (t >> 5)) % coast.length], a = r() * Math.PI * 2, d = g.r * (0.3 + r() * 1.1), x = Math.round(g.x + Math.cos(a) * d), z = Math.round(g.z + Math.sin(a) * d), y = height(x, z); if (Math.max(Math.abs(x), Math.abs(z)) < I.half - 20 && y < -2.8 && y > -10 && slope(x, z) < 0.6 && !out.some(o => Math.hypot(o[0] - x, o[1] - z) < 22)) { out.push([x, z]); break; } } }
  return out;
}
/** Flat ground under every building, and the beach kept below the boards of the boardwalk. */
function levelFloors() {
  const n = I.n, H = I.H, was = H.slice(), best = new Map(); for (const [m, x, z, , , lift] of BUILT) { const r = FOOTING[m]; if (!r || lift !== undefined && lift !== null) continue; const y = height(x, z) - 0.04, R = r + 6; for (let j = Math.max(0, Math.ceil((z - R + I.half) / I.step)); j <= Math.min(n - 1, (z + R + I.half) / I.step); j++) for (let q = Math.max(0, Math.ceil((x - R + I.half) / I.step)); q <= Math.min(n - 1, (x + R + I.half) / I.step); q++) { const d = Math.hypot(q * I.step - I.half - x, j * I.step - I.half - z), k = smooth(R, r, d), o = j * n + q; if (k > (best.get(o)?.[0] ?? 0)) best.set(o, [k, y]); } }
  for (const [o, [k, y]] of best) if (was[o] > 0.2) H[o] = was[o] + (y - was[o]) * k;
  for (let j = 0; j < n; j++) for (let q = 0; q < n; q++) { const x = q * I.step - I.half, z = j * I.step - I.half, d = Math.max(Math.abs(x + 62) - 67, Math.abs(z - 343) - 5.5, 0), o = j * n + q; if (d < 6 && H[o] > 1.9) H[o] += (1.9 - H[o]) * smooth(6, 0.5, d); }
}

/** The plaza, out to its ring road: nothing that bites gets in, whatever the staff are up to. Only on our side of the gate, and not in the caves underneath. */
export const SAFE = { x: 0, z: 10, r: 68 };
export const safeAt = (x, y, z) => Math.hypot(x - SAFE.x, z - SAFE.z) < SAFE.r && y > height(x, z) - 6;
