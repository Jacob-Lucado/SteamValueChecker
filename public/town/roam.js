// Creatures put down with the map editor don't stand still: fish swim laps, animals wander and stop for a look round, and birds circle.
// Where one is comes from the clock, so everybody sees it in the same spot without the server having to say a word.
import { height } from "./land.js";
import { groundAt } from "./solid.js";
import { planetAt } from "./planets.js";
import { RIGS, WAYS } from "./rigged.js";
const { sin, cos, min, max, hypot, abs, floor, PI, atan2 } = Math, N = 48, TAU = PI * 2;
const SWIMS = new Set("turtle whale squid angler plio jelly levia kraken lurker snatcher seaturtle flatback manta eagleray bluewhale orca hammer vaquita dolphin seadragon mythray".split(" ")), FLIES = new Set("leather crow landlady vulka drake ashwing whelp roc skywhale phoenix ophanim drone saraph sheet butterfly eagle camdrone mechdrone".split(" ")), ROOTED = new Set("flytrap goldworm maw worm starfish cry".split(" "));
/** How far it wanders, from what's saved in its color: null is up to us, #000000 is not at all, and otherwise it's meters. */
export const roamOf = c => (c ? parseInt(c.slice(1), 16) : null), roamAs = n => (n === null ? null : `#${Math.max(0, Math.min(400, Math.round(n))).toString(16).padStart(6, "0")}`);
const seaAt = x => { const P = x > 900 ? planetAt(x) : null; return P ? P.sea ?? -1e9 : 0; }, hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 99991; return h; };
/** The way one of them goes round. Null when it stays where it is. */
export function roam([id, , x, y, z, , s, c], k) {
  const want = roamOf(c); if (want === 0 || ROOTED.has(k)) return null; const R = RIGS[k] ?? {}, big = max(0.6, (R.wide ?? 1) * s), long = (R.long ?? R.tall ?? 2) * s, high = (R.high ?? 1.5) * s, sea = seaAt(x), h0 = hash(id), swims = (SWIMS.has(k) || R.swims && !FLIES.has(k)) && height(x, z) < sea - 1.2, flies = !swims && FLIES.has(k) && y > height(x, z) + 2.5;
  if (!swims && !flies && (SWIMS.has(k) || y > groundAt(x, z, y + 0.6) + 1.5)) return null; const far = want ?? (swims ? 16 + long * 2.2 : flies ? 24 + long * 2 : 7 + long * 1.6), deep = swims ? min(high * 0.6 + 0.8, 14) : 0, r = new Array(N);
  /* how far it can go each way before it's too shallow, too steep or there's something there */
  for (let i = 0; i < N; i++) { const a = i / N * TAU; if (flies) { r[i] = far; continue; } let d = 0, was = swims ? 0 : groundAt(x, z, y + 0.6); const step = max(0.8, far / 26); while (d < far) { const u = x + sin(a) * (d + step), v = z + cos(a) * (d + step); if (swims) { if (height(u, v) > sea - deep - 0.6) break; } else { const g = groundAt(u, v, was + 1.1); if (g < sea - 0.3 && k !== "crab" || abs(g - was) > step * 0.75 || abs(g - height(u, v)) > 1.2 && abs(y - height(x, z)) < 1.2) break; was = g; } d += step; } r[i] = max(0, d - big * 0.5); }
  for (let n = 0; n < 6; n++) for (let i = 0; i < N; i++) r[i] = min(r[i], (r[(i + N - 1) % N] + r[(i + 1) % N]) / 2 + r[i] * 0.08); // no sharp corners
  const P = r.map((d, i) => { const a = i / N * TAU, q = d * (0.72 + 0.2 * sin(a * 3 + h0) + 0.08 * sin(a * 5 + h0 * 2)); return [x + sin(a) * q, z + cos(a) * q]; }), L = [0]; for (let i = 1; i <= N; i++) { const [a, b] = P[i - 1], [u, v] = P[i % N]; L.push(L[i - 1] + hypot(u - a, v - b)); } const all = L[N]; if (all < long * 1.6 + 2) return null;
  const W = WAYS[k] ?? {}, v = swims ? min(7, 1.1 + long * 0.09) : flies ? 4 + min(7, long * 0.35) : min(3.2, 0.7 + high * 0.28), floor_ = swims ? height(x, z) : 0, base = swims ? max(y - height(x, z) < 1.6 ? floor_ + (sea - floor_) * 0.45 : y, floor_ + deep * 0.5) : y, way = h0 % 2 ? 1 : -1, WALK = 14 + h0 % 9, REST = swims || flies ? 0 : 5 + h0 % 7;
  const on = d => { d = ((d % all) + all) % all; let i = 1; while (i < N && L[i] < d) i++; const f = (d - L[i - 1]) / (L[i] - L[i - 1] || 1), [a, b] = P[i - 1], [u, w] = P[i % N]; return [a + (u - a) * f, b + (w - b) * f]; }; let gy = null;
  return { swims, flies, walk: W.walk, idle: W.idle, reach: far,
    at(t) {
      const T = t + h0 * 1.7, lap = WALK + REST, n = floor(T / lap), u = T - n * lap, go = u < WALK, d = way * v * (REST ? n * WALK + min(u, WALK) : T) % all, [px, pz] = on(d), [ax, az] = on(d + way * max(0.6, long * 0.3)), [bx, bz] = on(d - way * max(0.6, long * 0.3)); let py;
      if (swims) { const f = height(px, pz); py = min(sea - deep * (k === "dolphin" || k === "vaquita" ? 0.35 : 0.75), max(f + deep * 0.75, base + sin(T * 0.21) * min(3, (sea - f) * 0.16) + sin(T * 0.077 + 2) * min(2, (sea - f) * 0.1))); } else if (flies) py = max(groundAt(px, pz, y + 40) + 2, base + sin(T * 0.4) * 1.4); else { py = groundAt(px, pz, (gy ?? y) + 1.6); gy = py; }
      return [px, py, pz, atan2(-(ax - bx), -(az - bz)), go ? v : 0];
    } };
}
