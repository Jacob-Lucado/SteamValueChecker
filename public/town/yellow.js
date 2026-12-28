// The yellow rooms: where the walls are, how you find your way, and what's in there. The server and the game both read this.
import { addSolid } from "./solid.js";
export const N = 12, S = 1.3, C = 4 * S, X0 = -866, Z0 = -866, Y0 = 260, THICK = 0.14 * S, TALL = 3 * S;
const rng = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** 0 nothing, 1 wall, 2 worn wall, 3 wall with a door. V[i][j] is the wall west of a square, H[i][j] the one north of it. */
export const V = [], H = [], LIGHTS = [], DOORS = [];
{
  const r = rng(4711), grid = f => Array.from({ length: N + 1 }, (_, i) => Array.from({ length: N + 1 }, (_, j) => f(i, j))), some = () => (r() < 0.28 ? 2 : 1); V.push(...grid((i, j) => (j >= N ? 0 : i === 0 || i === N ? some() : r() < 0.44 ? some() : 0))); H.push(...grid((i, j) => (i >= N ? 0 : j === 0 || j === N ? some() : r() < 0.44 ? some() : 0)));
  // a few bigger rooms with nothing in them
  for (const [a, b, w, d] of [[1, 1, 3, 2], [7, 2, 3, 3], [2, 6, 2, 4], [6, 8, 4, 2], [5, 5, 2, 2]]) for (let i = a; i < a + w; i++) for (let j = b; j < b + d; j++) { if (i > a) V[i][j] = 0; if (j > b) H[i][j] = 0; }
  // every square can be reached
  const up = Array.from({ length: N * N }, (_, i) => i), root = i => (up[i] === i ? i : (up[i] = root(up[i]))), at = (i, j) => i * N + j, tie = (a, b) => { const x = root(a), y = root(b); if (x === y) return false; up[x] = y; return true; };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (i && !V[i][j]) tie(at(i, j), at(i - 1, j)); if (j && !H[i][j]) tie(at(i, j), at(i, j - 1)); }
  const shut = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (i && V[i][j]) shut.push([0, i, j, r()]); if (j && H[i][j]) shut.push([1, i, j, r()]); } for (const [k, i, j] of shut.sort((a, b) => a[3] - b[3])) if (tie(at(i, j), k ? at(i, j - 1) : at(i - 1, j))) (k ? H : V)[i][j] = 0;
  // doors along the outside. One of them is the way out; it changes every time.
  for (const [k, i, j] of [[1, 2, 0], [1, 9, 0], [0, 0, 8], [0, N, 4], [1, 5, N], [0, N, 10]]) { (k ? H : V)[i][j] = 3; const x = X0 + (k ? i + 0.5 : i) * C, z = Z0 + (k ? j : j + 0.5) * C, inn = k ? [0, j ? -1 : 1] : [i ? -1 : 1, 0]; DOORS.push({ k, i, j, x, z, in: inn, sx: x + inn[0] * 1.3, sz: z + inn[1] * 1.3 }); }
  // the lights: most work, some don't, some can't make up their mind
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const q = r(); LIGHTS.push((i + j) % 2 && q < 0.35 ? 0 : q < 0.72 ? 1 : q < 0.82 ? 0.16 : q < 0.93 ? 0.5 : 0.85); }
}
export const START = [X0 + 5.5 * C, Y0 + 0.1, Z0 + 5.5 * C], cellAt = (x, z) => [Math.max(0, Math.min(N - 1, Math.floor((x - X0) / C))), Math.max(0, Math.min(N - 1, Math.floor((z - Z0) / C)))], mid = (i, j) => [X0 + (i + 0.5) * C, Z0 + (j + 0.5) * C];
export const within = (x, y, z) => x > X0 - 1 && x < X0 + N * C + 1 && z > Z0 - 1 && z < Z0 + N * C + 1 && y > Y0 - 2 && y < Y0 + TALL + 1;
/** Is there nothing between two neighboring squares? */
export const open = (i, j, a, b) => a >= 0 && b >= 0 && a < N && b < N && (a !== i ? !V[Math.max(a, i)][j] : !H[i][Math.max(b, j)]);
/** Can something at one spot walk straight to the other? */
export function straight(x0, z0, x1, z1) { let [i, j] = cellAt(x0, z0); const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.4); for (let k = 1; k <= n; k++) { const [a, b] = cellAt(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n); if (a === i && b === j) continue; if (a !== i && b !== j) { if (!(open(i, j, a, j) && open(a, j, a, b) && open(i, j, i, b) && open(i, b, a, b))) return false; } else if (!open(i, j, a, b)) return false; i = a; j = b; } return true; }
/** The next spot on the way from one place to another, or nothing when it can go straight there. */
export function way(x0, z0, x1, z1) {
  if (straight(x0, z0, x1, z1)) return null; const [i, j] = cellAt(x0, z0), [a, b] = cellAt(x1, z1), from = new Int16Array(N * N).fill(-1), Q = [a * N + b]; from[Q[0]] = Q[0];
  for (let q = 0; q < Q.length; q++) { const c = Q[q], u = Math.floor(c / N), v = c % N; if (u === i && v === j) break; for (const [m, n] of [[u + 1, v], [u - 1, v], [u, v + 1], [u, v - 1]]) if (m >= 0 && n >= 0 && m < N && n < N && from[m * N + n] < 0 && open(u, v, m, n)) { from[m * N + n] = c; Q.push(m * N + n); } }
  const c = from[i * N + j]; return c < 0 ? null : mid(Math.floor(c / N), c % N);
}
/** Keeps something out of the walls: where it really ends up. */
export function slide(x0, z0, x, z, r = 0.7) { const [i, j] = cellAt(x0, z0), lo = X0 + i * C, to = Z0 + j * C, k = r + THICK; if (V[i][j]) x = Math.max(x, lo + k); if (V[i + 1][j]) x = Math.min(x, lo + C - k); if (H[i][j]) z = Math.max(z, to + k); if (H[i][j + 1]) z = Math.min(z, to + C - k); return [x, z]; }
/** Every wall: spot, whether it runs along x, and which kind. */
export const WALLS = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { if (j < N && V[i][j]) WALLS.push([X0 + i * C, Z0 + j * C, 0, V[i][j]]); if (i < N && H[i][j]) WALLS.push([X0 + i * C, Z0 + j * C, 1, H[i][j]]); }
export const POSTS = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) if ((j < N && V[i][j]) || (j && V[i][j - 1]) || (i < N && H[i][j]) || (i && H[i - 1][j])) POSTS.push([X0 + i * C, Z0 + j * C]);
const box = (x0, y0, z0, x1, y1, z1) => { const o = { t: 0, x0, x1, y0, y1, z0, z1 }; addSolid(o, x0, z0, x1, z1); }, E = N * C;
box(X0 - 2, Y0 - 1, Z0 - 2, X0 + E + 2, Y0, Z0 + E + 2); box(X0 - 2, Y0 + TALL, Z0 - 2, X0 + E + 2, Y0 + TALL + 1, Z0 + E + 2);
for (const [x, z, along] of WALLS) along ? box(x, Y0, z - THICK, x + C, Y0 + TALL, z + THICK) : box(x - THICK, Y0, z, x + THICK, Y0 + TALL, z + C);
for (const [x, z] of POSTS) box(x - 0.22, Y0, z - 0.22, x + 0.22, Y0 + TALL, z + 0.22);
