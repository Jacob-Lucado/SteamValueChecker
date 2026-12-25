// Draws what's been carved out of the ground: each box of the cave map becomes one smooth piece of rock.
import * as T from "/activity/three-0.187-full.js";
import { raw, allChunks } from "./under.js";
import { height } from "./land.js";
import { caveMat, openGround } from "./ground.js";
const N = 16, EDGE = [[0, 0, 0, 1, 0, 0], [0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 1, 0], [1, 0, 0, 1, 0, 1], [0, 1, 0, 1, 1, 0], [0, 1, 0, 0, 1, 1], [0, 0, 1, 1, 0, 1], [0, 0, 1, 0, 1, 1], [1, 1, 0, 1, 1, 1], [1, 0, 1, 1, 1, 1], [0, 1, 1, 1, 1, 1]];
/** Surface nets: one point in every cell the wall passes through, joined into quads. */
function build(c) {
  const S = N + 2, X = c.x * N - 1, Y = c.y * N - 1, Z = c.z * N - 1, v = new Int8Array((S + 1) ** 3), W = S + 1; let lo = 127, hi = -127; for (let k = 0; k < W; k++) for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const q = raw(X + i, Y + j, Z + k); v[i + W * (j + W * k)] = q; if (q < lo) lo = q; if (q > hi) hi = q; } if (lo > 0 || hi <= 0) return null;
  const at = (i, j, k) => v[i + W * (j + W * k)], id = new Int32Array(S ** 3).fill(-1), P = [], Q = [], X_ = [];
  for (let k = 0; k < S; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { let n = 0, x = 0, y = 0, z = 0; for (const [a, b, d, e, f, g] of EDGE) { const p = at(i + a, j + b, k + d), q = at(i + e, j + f, k + g); if ((p > 0) === (q > 0)) continue; const t = p / (p - q); x += a + (e - a) * t; y += b + (f - b) * t; z += d + (g - d) * t; n++; } if (!n) continue; id[i + S * (j + S * k)] = P.length / 3; P.push(X + i + x / n, Y + j + y / n, Z + k + z / n); const m = (a, b, d) => at(i + a, j + b, k + d), nx = m(1, 0, 0) + m(1, 1, 0) + m(1, 0, 1) + m(1, 1, 1) - m(0, 0, 0) - m(0, 1, 0) - m(0, 0, 1) - m(0, 1, 1), ny = m(0, 1, 0) + m(1, 1, 0) + m(0, 1, 1) + m(1, 1, 1) - m(0, 0, 0) - m(1, 0, 0) - m(0, 0, 1) - m(1, 0, 1), nz = m(0, 0, 1) + m(1, 0, 1) + m(0, 1, 1) + m(1, 1, 1) - m(0, 0, 0) - m(1, 0, 0) - m(0, 1, 0) - m(1, 1, 0), l = -Math.hypot(nx, ny, nz) || 1; Q.push(nx / l, ny / l, nz / l); }
  const vi = (i, j, k) => id[i + S * (j + S * k)], quad = (a, b, d, e, f) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; f ? X_.push(a, b, d, a, d, e) : X_.push(a, d, b, a, e, d); };
  for (let k = 1; k <= N; k++) for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) { const p = at(i, j, k) > 0; if (p !== at(i + 1, j, k) > 0) quad(vi(i, j - 1, k - 1), vi(i, j, k - 1), vi(i, j, k), vi(i, j - 1, k), p); if (p !== at(i, j + 1, k) > 0) quad(vi(i - 1, j, k - 1), vi(i - 1, j, k), vi(i, j, k), vi(i, j, k - 1), p); if (p !== at(i, j, k + 1) > 0) quad(vi(i - 1, j - 1, k), vi(i, j - 1, k), vi(i, j, k), vi(i - 1, j, k), p); }
  if (!X_.length) return null; const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(Q, 3)); g.setIndex(X_); g.computeBoundingSphere(); return g;
}
export function makeCaves(renderer) {
  const g = new T.Group(), mat = caveMat(renderer), made = new Map(); openGround();
  function redo(c) { const was = made.get(c); if (was) { g.remove(was.o); was.o.geometry.dispose(); } made.delete(c); const top = Math.max(height(c.x * N, c.z * N), height(c.x * N + N, c.z * N), height(c.x * N, c.z * N + N), height(c.x * N + N, c.z * N + N), height(c.x * N + 8, c.z * N + 8)) + 6; if (c.y * N > top) return; const geo = build(c); if (!geo) return made.set(c, { v: c.v, o: new T.Mesh(new T.BufferGeometry(), mat) }); const o = new T.Mesh(geo, mat); o.receiveShadow = true; g.add(o); made.set(c, { v: c.v, o }); }
  let at = [1e4, 0, 0];
  /** Builds what's near and out of date. Nearby rock first, a few boxes a frame. */
  g.userData.near = (x, y, z, budget = 3, reach = 120) => { let list = []; for (const c of allChunks()) { const d = Math.hypot(c.x * N + 8 - x, c.y * N + 8 - y, c.z * N + 8 - z), m = made.get(c); if (d > reach) { if (m) m.o.visible = false; continue; } if (m) m.o.visible = true; if (!m || m.v !== c.v) list.push([d, c]); } list.sort((a, b) => a[0] - b[0]); const jump = Math.hypot(x - at[0], y - at[1], z - at[2]) > 30, t0 = performance.now(); at = [x, y, z]; let n = 0; for (const [d, c] of list) { if (!(jump && d < 74) && n >= budget && (d > 60 || performance.now() - t0 > 5)) break; redo(c); n++; } return list.length; };
  g.userData.dug = list => { openGround(list); for (const c of list) redo(c); }; return g;
}
