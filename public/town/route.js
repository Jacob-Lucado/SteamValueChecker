// The way there: the shortest walk along the roads and trails between two spots on the island.
import { I } from "./land.js";
const { hypot, abs } = Math;
let net = null, from = null;
/** Every bend in every road, and which other bends you can get to from it. */
function build() {
  if (net && from === I.roads) return net; from = I.roads; const P = [], E = []; const link = (a, b, k) => { const d = hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]) * k; E[a].push([b, d]); E[b].push([a, d]); };
  for (const r of I.roads) { let last = -1; r.p.forEach(([x, z], i) => { if (i % 3 && i !== r.p.length - 1) return; const n = P.push([x, z, r]) - 1; E.push([]); if (last >= 0) link(last, n, 1); last = n; }); }
  const grid = new Map(), key = (x, z) => `${Math.floor(x / 14)},${Math.floor(z / 14)}`; P.forEach(([x, z], i) => { const k = key(x, z); (grid.get(k) ?? grid.set(k, []).get(k)).push(i); });
  P.forEach(([x, z, r], i) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const j of grid.get(key(x + a * 14, z + b * 14)) ?? []) if (j > i && P[j][2] !== r && hypot(P[j][0] - x, P[j][1] - z) < 13) link(i, j, 1.1); });
  return net = { P, E };
}
/** The points of the way from a to b, or a straight line when the roads don't help. */
export function wayTo(ax, az, bx, bz) {
  const { P, E } = build(), straight = hypot(bx - ax, bz - az), far = 90, D = new Float64Array(P.length).fill(1e12), was = new Int32Array(P.length).fill(-1), Q = [], done = new Uint8Array(P.length);
  const up = i => { while (i > 0) { const p = (i - 1) >> 1; if (Q[p][0] <= Q[i][0]) break; [Q[p], Q[i]] = [Q[i], Q[p]]; i = p; } }, add = (d, n) => up(Q.push([d, n]) - 1), take = () => { const t = Q[0], e = Q.pop(); if (Q.length) { Q[0] = e; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < Q.length && Q[c][0] < Q[m][0]) m = c; if (m === i) break; [Q[m], Q[i]] = [Q[i], Q[m]]; i = m; } } return t; };
  P.forEach(([x, z], i) => { const d = hypot(x - ax, z - az); if (d < far) { D[i] = d * 1.5; add(D[i], i); } }); let best = straight * 1.5, end = -1;
  while (Q.length) { const [d, n] = take(); if (done[n] || d > best) continue; done[n] = 1; const l = hypot(P[n][0] - bx, P[n][1] - bz); if (l < far && d + l * 1.5 < best) { best = d + l * 1.5; end = n; } for (const [m, w] of E[n]) if (d + w < D[m]) { D[m] = d + w; was[m] = n; add(D[m], m); } }
  const L = [[bx, bz]]; for (let n = end; n >= 0; n = was[n]) L.push([P[n][0], P[n][1]]); L.push([ax, az]); L.reverse(); let len = 0; for (let i = 1; i < L.length; i++) len += hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); return { p: L, len };
}
void abs;
