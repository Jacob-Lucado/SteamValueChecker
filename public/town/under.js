// What's under the island: tunnels, caverns, and every hole somebody dug. The ground is solid unless something here
// carves it. Shared: the server walks its monsters on the same floors.
import { CRYPT } from "./isles.js";
import { CITY_ROOM, CITY_TUNNELS, CITY_SUB } from "./undercity.js";
import { OUTER_ROOMS, OUTER_TUNNELS, OUTER_UNDER } from "./outer.js";
import { I, height, slope, homeOf, smooth, keepShallow } from "./land.js";
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), N = 16, FAR = 1.5;
export const FLOOR = -50; // nobody digs deeper than this
/** Caverns: [id, name, x, floor, z, rx, ry, rz]. */
export const ROOMS = [
  ["village", "Underhaven", -72, -24, 150, 40, 19, 31], ["mine", "Deepvein Mine", 262, -10, 268, 25, 13, 19], ["pit", "The Ore Pit", 222, -21, 292, 21, 14, 16], ["vault", "The Lost Vault", -380, -11, 74, 21, 16, 21],
  ["glow", "The Glowdeep", 256, -19, -232, 31, 17, 25], ["hold", "Smugglers' Hold", 346, -15, -58, 18, 10, 13], ["pocket", "Quiet Pocket", 30, -27, 78, 9, 7, 9], ["frost", "Icicle Hall", -92, 12, -232, 22, 14, 16], CRYPT.room, ...OUTER_ROOMS, CITY_ROOM
];
/** Tunnels: a radius and the points along the middle of the floor. A y of null starts at the surface. */
export const TUNNELS = [
  [2.7, [[-128, null, 118], [-140, -2, 134], [-132, -12, 154], [-108, -23, 156], [-96, -24, 152]]], [2.7, [[24, null, 98], [10, 5, 116], [0, -8, 142], [-14, -18, 160], [-34, -24, 160]]],
  [3, [[277, null, 226], [262, 5, 221], [247, -2, 231], [247, -8, 246], [254, -10, 256]]], [2.8, [[252, -10, 278], [242, -16, 286], [232, -21, 290]]], [2.8, [[204, -21, 292], [150, -24, 280], [90, -26, 270], [20, -25, 230], [-20, -24, 190], [-44, -24, 162]]],
  [2.6, [[-346, null, 50], [-352, 9, 40], [-366, 1, 44], [-374, -8, 56], [-378, -11, 62]]], [2.6, [[-362, -11, 82], [-300, -20, 110], [-200, -26, 130], [-140, -25, 146], [-104, -24, 150]]],
  [2.8, [[206, null, -226], [214, 4, -238], [228, -8, -242], [240, -18, -238]]], [2.6, [[262, -19, -212], [280, -22, -160], [310, -21, -110], [334, -16, -72]]], [2.6, [[362, null, -110], [346, 1, -106], [332, -7, -90], [334, -14, -72]]], [2.6, [[332, -15, -50], [280, -22, -20], [180, -26, 20], [90, -27, 60], [38, -27, 76]]], [2.4, [[24, -27, 82], [-10, -26, 110], [-36, -24, 138]]],
  [2.6, [[-166, null, -176], [-180, 40, -196], [-174, 27, -222], [-146, 17, -240], [-112, 12.5, -236]]], CRYPT.tunnel, ...OUTER_TUNNELS, ...CITY_TUNNELS
];
keepShallow([...ROOMS.map(r => [r[2], r[4], Math.max(r[5], r[7])]), ...TUNNELS.flatMap(([r, p]) => p.map(q => [q[0], q[2], r + 4]))]);
export const UNDER = ROOMS.map(([id, name, x, y, z, rx, ry, rz]) => ({ id, name, x, y, z, rx, ry, rz }));
export const UNDER_SUBS = { village: "A town under the town", mine: "Watch the carts", pit: "Rich rock, bad company", vault: "It was sealed for a reason", glow: "Everything down here hums", hold: "You didn't see anything", pocket: "Somebody lived here once", frost: "Mind the ceiling", crypt: CRYPT.sub, ...OUTER_UNDER, city: CITY_SUB };

// ---------- the shapes, as distances: below zero is open air ----------
const h1 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = x - i, b = y - j, c = z - k, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c), m = (p, q, t) => p + (q - p) * t; return m(m(m(h1(i, j, k), h1(i + 1, j, k), u), m(h1(i, j + 1, k), h1(i + 1, j + 1, k), u), v), m(m(h1(i, j, k + 1), h1(i + 1, j, k + 1), u), m(h1(i, j + 1, k + 1), h1(i + 1, j + 1, k + 1), u), v), w); }
let prims = null;
function shapes() {
  if (prims) return prims; prims = [];
  for (const [, , x, y, z, rx, ry, rz, hall] of ROOMS) if (hall) prims.push({ x0: x - rx - 3, x1: x + rx + 3, y0: y - 2, y1: y + ry + 3, z0: z - rz - 3, z1: z + rz + 3, d: (px, py, pz) => { // a squared-off hall with a dead level floor, for streets and buildings
    if (py < y - 1.6) return 9; const a = Math.abs((px - x) / rx), c = Math.abs((pz - z) / rz), b = Math.max(0, (py - y) / ry), f = Math.sqrt(Math.sqrt(a * a * a * a + c * c * c * c)), l = Math.sqrt(Math.sqrt(f * f * f * f + b * b * b * b)), v = (l - 1) * Math.min(rx, ry, rz) * 0.9; return Math.max(v > -7 && v < 5 ? v + (noise(px * 0.13, py * 0.16, pz * 0.13) - 0.45) * 6 * smooth(0, 5, py - y) : v, y - py); } }); else prims.push({ x0: x - rx - 3, x1: x + rx + 3, y0: y - 2, y1: y + ry + 3, z0: z - rz - 3, z1: z + rz + 3, d: (px, py, pz) => { const a = (px - x) / rx, b = (py - y) / ry, c = (pz - z) / rz, l = Math.hypot(a, b, c); return Math.max((l - 1) * Math.min(rx, ry, rz) * 0.85 + (noise(px * 0.16, py * 0.2, pz * 0.16) - 0.45) * 5 * smooth(0, 3, py - y), y - py + (noise(px * 0.2, 1, pz * 0.2) - 0.5) * 0.5); } });
  for (const [r, pts] of TUNNELS) { const P = pts.map(([x, y, z]) => [x, y ?? height(x, z), z]); const on = (k, x, z) => { const [a, b, c] = P[k], [d, e, f] = P[k + 1], u = d - a, v = f - c; return b + (e - b) * clamp(((x - a) * u + (z - c) * v) / (u * u + v * v || 1), 0, 1); }; for (let i = 0; i < P.length - 1; i++) { const [ax, ay, az] = P[i], [bx, by, bz] = P[i + 1], dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dz * dz; prims.push({ x0: Math.min(ax, bx) - r - 2, x1: Math.max(ax, bx) + r + 2, y0: Math.min(ay, by) - 2, y1: Math.max(ay, by) + r * 2 + 2, z0: Math.min(az, bz) - r - 2, z1: Math.max(az, bz) + r + 2, d: (x, y, z) => { const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), /* past a join the floor is the next piece's, or there would be a step at every one */ f = t === 1 && i < P.length - 2 ? on(i + 1, x, z) : t === 0 && i ? on(i - 1, x, z) : ay + dy * t, w = Math.hypot(x - ax - dx * t, z - az - dz * t), q = Math.hypot(w, Math.max(0, y - f - r * 0.55) * 0.95) - r + (noise(x * 0.35, y * 0.35, z * 0.35) - 0.5) * 0.9; return Math.max(q, f - y); } }); } }
  return prims;
}
// ---------- what's carved, kept in boxes of 16 by 16 by 16 ----------
const chunks = new Map(), cols = new Map(), ck = (x, y, z) => (x + 64) * 65536 + (y + 64) * 256 + (z + 64); let digs = [];
const fresh = () => new Int8Array(N * N * N).fill(127), pack = d => Math.round(clamp(d / FAR, -1, 1) * 127);
function chunk(x, y, z, make) { const k = ck(x, y, z); let c = chunks.get(k); if (!c && make) { c = { x, y, z, a: fresh(), v: 0 }; chunks.set(k, c); const q = x * 4096 + z; (cols.get(q) ?? cols.set(q, []).get(q)).push(c); } return c; }
function bake(c) { c.a.fill(127); const X = c.x * N, Y = c.y * N, Z = c.z * N; for (const p of shapes()) { if (p.x1 < X || p.x0 > X + N || p.y1 < Y || p.y0 > Y + N || p.z1 < Z || p.z0 > Z + N) continue; for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X + i, y = Y + j, z = Z + k; if (x < p.x0 || x > p.x1 || y < p.y0 || y > p.y1 || z < p.z0 || z > p.z1) continue; const v = pack(p.d(x, y, z)), q = i + N * (j + N * k); if (v < c.a[q]) c.a[q] = v; } } }
/** Carves the tunnels and caverns. Call once, after setIsland. */
export function openCaves() {
  if (chunks.size) return; for (const p of shapes()) for (let x = Math.floor(p.x0 / N); x <= Math.floor(p.x1 / N); x++) for (let y = Math.floor(p.y0 / N); y <= Math.floor(p.y1 / N); y++) for (let z = Math.floor(p.z0 / N); z <= Math.floor(p.z1 / N); z++) chunk(x, y, z, true); for (const c of chunks.values()) bake(c);
}
const raw = (x, y, z) => { const c = chunks.get(ck(x >> 4, y >> 4, z >> 4)); return c ? c.a[(x & 15) + N * ((y & 15) + N * (z & 15))] : 127; };
export { raw };
/** Meters to the nearest open space (above zero: solid), up to 1.5. */
export function cAt(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = x - i, b = y - j, c = z - k, m = (p, q, t) => p + (q - p) * t;
  return m(m(m(raw(i, j, k), raw(i + 1, j, k), a), m(raw(i, j + 1, k), raw(i + 1, j + 1, k), a), b), m(m(raw(i, j, k + 1), raw(i + 1, j, k + 1), a), m(raw(i, j + 1, k + 1), raw(i + 1, j + 1, k + 1), a), b), c) / 127 * FAR;
}
export const hollow = (x, z) => cols.has((Math.floor(x) >> 4) * 4096 + (Math.floor(z) >> 4)) || cols.has((Math.floor(x + 2) >> 4) * 4096 + (Math.floor(z + 2) >> 4)) || cols.has((Math.floor(x - 2) >> 4) * 4096 + (Math.floor(z - 2) >> 4));
/** The floor under a spot, looking down from y: a tunnel's, or the top of the ground. */
export function floorAt(x, z, y) {
  const g = height(x, z); if (!hollow(x, z)) return g; if (y >= g && cAt(x, g - 0.12, z) > 0) return g; let t = Math.min(y, g); if (cAt(x, t, z) > 0.05) return t >= g - 0.02 ? g : t;
  for (; t > CITY_ROOM[3] - 1; t -= 0.25) if (cAt(x, t, z) > 0) { let a = t, b = t + 0.25; for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (cAt(x, m, z) > 0) a = m; else b = m; } return (a + b) / 2; } return CITY_ROOM[3] - 2;
}
// ---------- digging ----------
export const DIG_R = 1.45;
/** Digs a hole: [x, y, z, r]. Returns the boxes that changed. */
export function dig(d) { digs.push(d); return cut(d); }
function cut([x, y, z, r]) { const out = [], R = r + FAR; for (let i = Math.floor((x - R) / N); i <= Math.floor((x + R) / N); i++) for (let j = Math.floor((y - R) / N); j <= Math.floor((y + R) / N); j++) for (let k = Math.floor((z - R) / N); k <= Math.floor((z + R) / N); k++) { const c = chunk(i, j, k, true); carve(c, x, y, z, r); c.v++; out.push(c); } return out; }
function carve(c, x, y, z, r) { const R = r + FAR, X = c.x * N, Y = c.y * N, Z = c.z * N; for (let k = Math.max(0, Math.floor(z - R) - Z); k < Math.min(N, Math.ceil(z + R) - Z + 1); k++) for (let j = Math.max(0, Math.floor(y - R) - Y); j < Math.min(N, Math.ceil(y + R) - Y + 1); j++) for (let i = Math.max(0, Math.floor(x - R) - X); i < Math.min(N, Math.ceil(x + R) - X + 1); i++) { const q = i + N * (j + N * k), v = pack(Math.hypot(X + i - x, Y + j - y, Z + k - z) - r); if (v < c.a[q]) c.a[q] = v; } }
/** Fills one hole back in. */
export function fill(d) { const i = digs.findIndex(q => q[0] === d[0] && q[1] === d[1] && q[2] === d[2]); if (i < 0) return []; digs.splice(i, 1); const R = d[3] + FAR, out = []; for (const c of chunks.values()) if (c.x * N < d[0] + R && c.x * N + N > d[0] - R && c.y * N < d[1] + R && c.y * N + N > d[1] - R && c.z * N < d[2] + R && c.z * N + N > d[2] - R) { bake(c); for (const [x, y, z, r] of digs) if (Math.abs(x - c.x * N - 8) < r + 10 && Math.abs(y - c.y * N - 8) < r + 10 && Math.abs(z - c.z * N - 8) < r + 10) carve(c, x, y, z, r); c.v++; out.push(c); } return out; }
/** Fills in a whole lot of holes at once, working each part of the rock out again only the one time. */
export function fillAll(list) { const id = d => `${d[0]},${d[1]},${d[2]}`, gone = new Set(list.map(id)), was = digs.filter(d => gone.has(id(d))), hit = new Set(); if (!was.length) return []; digs = digs.filter(d => !gone.has(id(d))); for (const [x, y, z, r] of was) { const R = r + FAR; for (const c of chunks.values()) if (!hit.has(c) && c.x * N < x + R && c.x * N + N > x - R && c.y * N < y + R && c.y * N + N > y - R && c.z * N < z + R && c.z * N + N > z - R) hit.add(c); } for (const c of hit) { bake(c); for (const [x, y, z, r] of digs) if (Math.abs(x - c.x * N - 8) < r + 10 && Math.abs(y - c.y * N - 8) < r + 10 && Math.abs(z - c.z * N - 8) < r + 10) carve(c, x, y, z, r); c.v++; } return [...hit]; }
export const allChunks = () => chunks.values();
export const allDigs = () => digs;
/** Can somebody dig here? me: the number of their own homestead, or -1. Says why not. */
export function mayDig(x, y, z, me = -1) {
  if (y < FLOOR) return "Solid bedrock. That's as deep as it goes."; const g = height(x, z); if (g < 1.6 && y > g - 8) return "Too close to the water."; const k = homeOf(x, z); if (k >= 0 && k !== me) return "That's somebody's land.";
  if (y > g - 7) { for (const p of I.places) if (p.flat && Math.hypot(x - p.x, z - p.z) < p.flat + 4) return "The town keeps its streets in one piece. Dig out in the wild."; for (const r of I.roads) if (r.k !== "path") for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], l = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)); if (Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < 6.5) return "People drive here. Dig beside the road instead."; } } if (Math.hypot(x + 72, z - 150) < 40 && y < 0 && y > -26) return "The folks down here like their walls where they are."; return null;
}
/** The lowest floor anywhere: the city's. */
export const BOTTOM = CITY_ROOM[3] - 2;
export const underAt = (x, y, z) => { if (y > height(x, z) - 2.5) return null; return UNDER.find(r => Math.hypot((x - r.x) / (r.rx + 3), (z - r.z) / (r.rz + 3)) < 1 && y > r.y - 3 && y < r.y + r.ry + 3) ?? null; };
