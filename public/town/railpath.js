// Where the train runs: a closed line over the island, high enough to clear whatever's under it. Times are the same for everybody.
import { height } from "./land.js";
import { inTheWay } from "./plan.js";
const { hypot, max, exp, floor, PI, atan2 } = Math;
/** Stops: name, and where you stand to get on. The line passes right over them. */
export const STOPS = [["Hometown Plaza", 70, 64], ["Neon Heights", 156, 62], ["Cargo Harbor", 340, -72], ["Rusty Mesa", 268, 214], ["Lantern Lake", 150, 244], ["Boardwalk Bay", -22, 312], ["Golden Acres", -152, 176], ["Forgotten Ruins", -322, 40], ["Blossom Ridge", -232, -34], ["Frostbite Lodge", -118, -158], ["Glowcap Grove", 176, -178]];
const VIA = [[70, 64], [110, 74], [156, 62], [198, 101], [268, 92], [302, 42], [304, -20], [312, -56], [340, -72], [366, -58], [376, -20], [374, 40], [356, 116], [318, 170], [268, 214], [214, 236], [150, 244], [70, 268], [22, 300], [-22, 312], [-84, 292], [-122, 236], [-152, 176], [-214, 214], [-280, 176], [-316, 110], [-322, 40], [-288, 0], [-232, -34], [-186, -78], [-150, -120], [-118, -158], [-72, -152], [-20, -130], [50, -140], [112, -166], [176, -178], [172, -120], [120, -90], [96, -46], [78, -4], [52, 30]];
export const SPEED = 17, CARS = 4, GAP = 7.6;
/** One point a meter: { x, y, z, yaw }, and how long it is. */
export function railPath() {
  const n = VIA.length, raw = []; const at = (i, t) => { const [a, b, c, d] = [-1, 0, 1, 2].map(k => VIA[(i + k + n) % n]), f = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); return [f(0), f(1)]; };
  for (let i = 0; i < n; i++) for (let t = 0; t < 1; t += 0.01) raw.push(at(i, t)); const P = []; let left = 0; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length], l = hypot(b[0] - a[0], b[1] - a[1]); while (left < l) { const k = left / l; P.push({ x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k }); left += 1; } left -= l; }
  const N = P.length; /* round off the corners */ for (let q = 0; q < 2; q++) { const R = P.map((_, i) => { let x = 0, z = 0, w = 0; for (let k = -18; k <= 18; k += 2) { const e = exp(-k * k / 160), o = P[(i + k + N) % N]; x += o.x * e; z += o.z * e; w += e; } return [x / w, z / w]; }); P.forEach((o, i) => { [o.x, o.z] = R[i]; }); } const W = i => P[((i % N) + N) % N]; for (const p of P) { let h = max(1, height(p.x, p.z)); for (const [i, j] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) h = max(h, height(p.x + i, p.z + j)); p.g = h; } for (let i = 0; i < N; i++) { let m = 0; for (let k = -160; k <= 160; k += 2) m = max(m, W(i + k).g - Math.abs(k) * 0.34); P[i].t = m + 9; }
  let H = P.map(p => p.t); for (let pass = 0; pass < 3; pass++) { const Q = []; for (let i = 0; i < N; i++) { let s = 0, w = 0; for (let k = -36; k <= 36; k += 3) { const e = exp(-k * k / 420); s += H[(i + k + N) % N] * e; w += e; } Q.push(s / w); } H = Q.map((v, i) => max(v, P[i].g + 7.5)); } P.forEach((p, i) => { p.y = H[i]; }); for (let i = 0; i < N; i++) { const a = W(i - 2), b = W(i + 2); P[i].yaw = atan2(-(b.x - a.x), -(b.z - a.z)); P[i].pitch = Math.atan2(b.y - a.y, hypot(b.x - a.x, b.z - a.z)); }
  P.stops = STOPS.map(([name, x, z]) => { let best = 0, bd = 1e9; P.forEach((p, i) => { const d = hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = i; } }); return { name, x: P[best].x, z: P[best].z, i: best, d: bd }; }); return P;
}
/** How far along train t is (0, 1 or 2) at a time in milliseconds. */
export const trainAt = (t, ms, N) => ((ms / 1000 * SPEED + t * N / 3) % N + N) % N;
void inTheWay; void floor; void PI;
