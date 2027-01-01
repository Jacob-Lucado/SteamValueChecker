// Hometown's island: the ground, the places, the homesteads and the clock. No drawing in here. The server and every
// browser read the same baked files (tools/town/island.py makes them), so everybody walks on exactly the same ground.
// x runs east, z runs south, y is up and the sea lies at 0. One unit is a meter.
import { BUILT, FOOTING } from "./plan.js";
import { FAR_SUBS } from "./far.js";
import { byId, lotY, planetHeight } from "./planets.js";
import { LOTS } from "./bigplan.js";
import { CITY_ROADS } from "./undercity.js";
/** Spots in the sea that keep their floor because there is a cave close under it: [x, z, r]. */
const SHALLOW = [];
export const keepShallow = L => { SHALLOW.push(...L); };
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
  if (!I.homes.some(h => h[3] === 2)) for (const [id, L] of Object.entries(LOTS)) { const P = byId(id); for (const [a, b] of L) I.homes.push([P.x + a, b, lotY(P, a, b), 2]); } easeGround(); deepen(); levelFloors(levelRoads()); return I;
}
const nearHome = (x, z, m = 1) => { const r = I.homeSize / 2 + m; return I.homes.some(h => h[3] !== 2 && Math.abs(x - h[0]) < r && Math.abs(z - h[1]) < r); };
/** Takes the small lumps out of open ground. Cliffs and steep hillsides keep their shape, and lawns stay as they were. */
function easeGround() {
  const n = I.n, H = I.H, keep = new Uint8Array(n * n), r = I.homeSize / 2 + 4; for (const [x, z, , d] of I.homes) if (d !== 2) for (let j = Math.ceil((z - r + I.half) / I.step); j <= (z + r + I.half) / I.step; j++) for (let i = Math.ceil((x - r + I.half) / I.step); i <= (x + r + I.half) / I.step; i++) if (i >= 0 && j >= 0 && i < n && j < n) keep[j * n + i] = 1;
  for (let pass = 0; pass < 3; pass++) { const was = H.slice(); for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i, v = was[k]; if (v < 1.2 || keep[k]) continue; const sl = Math.hypot(was[k + 1] - was[k - 1], was[k + n] - was[k - n]) / (I.step * 2); if (sl > 0.75) continue; const m = (was[k - 1] + was[k + 1] + was[k - n] + was[k + n]) * 0.17 + (was[k - n - 1] + was[k - n + 1] + was[k + n - 1] + was[k + n + 1]) * 0.08; H[k] = v + (m - v) * 0.8 * smooth(0.75, 0.4, sl) * smooth(1.2, 2.4, v); } }
}
/** The sea drops away past the shallows. It stays as it was near anything built in it, near the roads, up the river, in the lake and over the caves. */
export const DEEPEST = -52;
function deepen() {
  const n = I.n, H = I.H, C = 16, m = Math.ceil(I.half * 2 / C) + 1, D = new Float32Array(m * m).fill(1e9), L = I.lake, near = (x, z, r0) => { for (let j = Math.max(0, Math.floor((z - 96 + I.half) / C)); j <= Math.min(m - 1, (z + 96 + I.half) / C); j++) for (let i = Math.max(0, Math.floor((x - 96 + I.half) / C)); i <= Math.min(m - 1, (x + 96 + I.half) / C); i++) { const d = Math.hypot(i * C - I.half - x, j * C - I.half - z) - r0; if (d < D[j * m + i]) D[j * m + i] = d; } };
  for (const q of BUILT) if (Math.abs(q[1]) < I.half && Math.abs(q[2]) < I.half) near(q[1], q[2], 8); for (const r of I.roads) for (const [x, z] of r.p) near(x, z, 10); for (const [x, z] of I.river) near(x, z, 26); for (const q of SHALLOW) near(...q); near(L.x, L.z, Math.max(L.rx, L.rz) * 1.2);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, v = H[k]; if (v > -4) continue; const u = i * I.step / C, w = j * I.step / C, a = Math.min(m - 2, u | 0), b = Math.min(m - 2, w | 0), f = u - a, g = w - b, q = b * m + a, c = d => Math.min(d, 99), d = (c(D[q]) * (1 - f) + c(D[q + 1]) * f) * (1 - g) + (c(D[q + m]) * (1 - f) + c(D[q + m + 1]) * f) * g; const x = i * I.step - I.half, z = j * I.step - I.half, hills = Math.sin(x * 0.021 + z * 0.013) * 3 + Math.sin(x * 0.009 - z * 0.017) * 4; H[k] = Math.max(DEEPEST, v - (29 + hills) * smooth(4, 15, -v) * smooth(14, 62, d)); }
}
/** The line a road takes. Decks run from the top of one bank to the top of the other, and where roads meet they meet at the same height. */
function gradeRoads() {
  const n = I.n, was = I.H.slice(), at = (x, z) => { const u = clamp((x + I.half) / I.step, 0, n - 1.001), v = clamp((z + I.half) / I.step, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (was[k] * (1 - a) + was[k + 1] * a) * (1 - b) + (was[k + n] * (1 - a) + was[k + n + 1] * a) * b; }, R = I.roads;
  for (const r of R) {
    const p = r.p, N = p.length, road = r.k === "road", S = [0]; for (let i = 1; i < N; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); r.S = S; const y = p.map(q => at(q[0], q[1])), on = r.on = new Uint8Array(N); r.decks = [];
    for (let i = 1; i < N - 1; i++) if (y[i] < 2) { let a = i, b = i; while (a > 0 && y[a] < 2.6) a--; while (b < N - 1 && y[b] < 2.6) b++; if (b - a < 2) { i = b; continue; } for (let q = 0; q < 5 && a > 1 && !on[a - 1] && y[a - 1] - y[a] > 0.13 * (S[a] - S[a - 1]); q++) a--; for (let q = 0; q < 5 && b < N - 2 && y[b + 1] - y[b] > 0.13 * (S[b + 1] - S[b]); q++) b++; for (let q = a; q <= b; q++) on[q] = 1; r.decks.push([a, b]); i = b; }
    let L = y.slice(); const w = road ? 7 : 3; for (let pass = 0; pass < (road ? 3 : 1); pass++) { const o = L.slice(); for (let i = 1; i < N - 1; i++) { if (on[i]) continue; let m = Math.min(w, i, N - 1 - i), s = 0, t = 0; for (let k = 1; k < m; k++) if (on[i - k] || on[i + k]) m = k; for (let k = -m; k <= m; k++) { const g = m + 1 - Math.abs(k); s += o[i + k] * g; t += g; } L[i] = s / t; } }
    r.y = L;
  }
  const ends = []; for (const r of R) if (r.k === "road") for (const e of [0, r.p.length - 1]) ends.push([r, e, r.p[e][0], r.p[e][1], null]);
  for (const q of ends) { let s = q[0].y[q[1]], w = 1, best = 7, hit = null; for (const r of R) { if (r.k !== "road" || r === q[0]) continue; for (let i = 0; i < r.p.length; i++) { const d = Math.hypot(r.p[i][0] - q[2], r.p[i][1] - q[3]); if (d < best) { best = d; hit = [r, i]; } } } if (hit) { const [r, i] = hit; if (i > 1 && i < r.p.length - 2) { s = r.y[i]; w = 1; } else { s += r.y[i]; w = 2; } } q[4] = s / w; }
  for (const [r, e, , , y] of ends) { const off = y - r.y[e]; for (let i = 0; i < r.p.length; i++) { const d = Math.abs(r.S[i] - r.S[e]); if (d < 42) r.y[i] += off * smooth(42, 0, d); } }
  for (const r of R) for (const [a, b] of r.decks) { const y0 = r.y[a], y1 = r.y[b], L = r.S[b] - r.S[a]; for (let q = a; q <= b; q++) { const t = (r.S[q] - r.S[a]) / L; r.y[q] = y0 + (y1 - y0) * smooth(0, 1, t) + Math.sin(t * Math.PI) ** 2 * Math.min(r.k === "road" && L > 70 ? 6.5 : 1.8, L * 0.05); } }
}
/** Lays the ground to the roads: flat from side to side, with a bank that eases back into the hill. Returns how much of each spot is road. */
function levelRoads() {
  gradeRoads(); const n = I.n, H = I.H, was = H.slice(), A = new Float32Array(n * n), W = new Float32Array(n * n), T = new Float32Array(n * n), low = new Map(), OUT = 14;
  const ways = [...I.roads.filter(r => r.k === "road"), ...CITY_ROADS.filter(r => r.way).map(r => { const [x, y, z] = r.p[0]; return { p: [r.way, [x, z]], y: [null, y], on: [0, 0] }; })]; for (const r of I.roads) for (const [a, b] of r.decks) for (const [e, o] of [[a, Math.max(0, a - 2)], [b, Math.min(r.p.length - 1, b + 2)]]) if (e !== o) { const [x, z] = r.p[e], [u, v] = r.p[o], l = Math.hypot(x - u, z - v) || 1; ways.push({ p: [[u, v], [x, z], [x + (x - u) / l * 1.5, z + (z - v) / l * 1.5]], y: [r.y[o], r.y[e], r.y[e]], on: [0, 0, 0], thin: r.k !== "road" }); }
  for (const r of ways) if (r.y[0] === null) { const [x, z] = r.p[0]; let b = 1e9, y = r.y[1]; for (const q of I.roads) if (q.k === "road") q.p.forEach((o, i) => { const d = Math.hypot(o[0] - x, o[1] - z); if (d < b) { b = d; y = q.y[i]; } }); r.y[0] = y; }
  for (const r of ways) { const p = r.p; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, deck = r.on[i - 1] && r.on[i]; for (let j = Math.max(0, Math.ceil((Math.min(az, bz) - OUT + I.half) / I.step)); j <= Math.min(n - 1, (Math.max(az, bz) + OUT + I.half) / I.step); j++) for (let q = Math.max(0, Math.ceil((Math.min(ax, bx) - OUT + I.half) / I.step)); q <= Math.min(n - 1, (Math.max(ax, bx) + OUT + I.half) / I.step); q++) {
    const x = q * I.step - I.half, z = j * I.step - I.half, t = clamp(((x - ax) * dx + (z - az) * dz) / l2), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d > (r.thin ? 8 : OUT)) continue; const k = j * n + q, h = r.y[i - 1] + (r.y[i] - r.y[i - 1]) * t; if (deck) { if (d < 6.5 && was[k] > h - 0.9) low.set(k, Math.min(low.get(k) ?? 1e9, h - 0.9)); continue; } if (h < 1) continue; const w = (1.02 - d / OUT) ** 6; A[k] += h * w; W[k] += w; T[k] = Math.max(T[k], r.thin ? smooth(8, 2.6, d) : smooth(OUT, 5.4, d)); } } }
  for (let k = 0; k < H.length; k++) if (T[k] && was[k] > -1.5) { const x = (k % n) * I.step - I.half, z = ((k / n) | 0) * I.step - I.half; if (T[k] < 1 && nearHome(x, z)) { T[k] = 0; continue; } H[k] = was[k] + (A[k] / W[k] - was[k]) * T[k]; } for (const [k, y] of low) if (T[k] < 0.5) H[k] = Math.min(H[k], y); return T;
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
function levelFloors(roads) {
  const n = I.n, H = I.H, was = H.slice(), best = new Map(); for (const [m, x, z, , , lift] of BUILT) { const r = FOOTING[m]; if (!r || lift !== undefined && lift !== null) continue; const y = height(x, z) - 0.04, R = r + 6; for (let j = Math.max(0, Math.ceil((z - R + I.half) / I.step)); j <= Math.min(n - 1, (z + R + I.half) / I.step); j++) for (let q = Math.max(0, Math.ceil((x - R + I.half) / I.step)); q <= Math.min(n - 1, (x + R + I.half) / I.step); q++) { const d = Math.hypot(q * I.step - I.half - x, j * I.step - I.half - z), k = smooth(R, r, d), o = j * n + q; if (k > (best.get(o)?.[0] ?? 0)) best.set(o, [k, y]); } }
  for (const [o, [k, y]] of best) if (was[o] > 0.2) H[o] = was[o] + (y - was[o]) * k * (1 - roads[o]);
  for (let j = 0; j < n; j++) for (let q = 0; q < n; q++) { const x = q * I.step - I.half, z = j * I.step - I.half, d = Math.max(Math.abs(x + 62) - 67, Math.abs(z - 343) - 5.5, 0), o = j * n + q; if (d < 6 && H[o] > 1.9) H[o] += (1.9 - H[o]) * smooth(6, 0.5, d); }
}

/** The plaza, out to its ring road: nothing that bites gets in, whatever the staff are up to. Only on our side of the gate, and not in the caves underneath. */
export const SAFE = { x: 0, z: 10, r: 68 };
export const safeAt = (x, y, z) => Math.hypot(x - SAFE.x, z - SAFE.z) < SAFE.r && y > height(x, z) - 6;
