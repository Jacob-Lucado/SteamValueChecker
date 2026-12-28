// Turns a homestead's blocks into one mesh: only the sides you can see, with soft shading in the corners. Every shape is made
// of simple solid parts, so slopes, windows, doors and fences come out of the same few lines.
import * as T from "/activity/three-0.187-full.js";
import { MATS, kindOf, shapeOf, turnOf, flipOf, isClear, isFull } from "./homeblocks.js";
export const BLOCKS = MATS;
const FACES = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, 1], [-1, 0, 0]], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
// ---------- parts: each is a list of flat faces round a middle ----------
const box = (a, b, c, d, e, f) => [[[a, b, c], [d, b, c], [d, e, c], [a, e, c]], [[a, b, f], [d, b, f], [d, e, f], [a, e, f]], [[a, b, c], [a, b, f], [a, e, f], [a, e, c]], [[d, b, c], [d, b, f], [d, e, f], [d, e, c]], [[a, b, c], [d, b, c], [d, b, f], [a, b, f]], [[a, e, c], [d, e, c], [d, e, f], [a, e, f]]];
/** A flat outline pushed along an axis: "x" takes [z, y] points, "y" takes [x, z], "z" takes [x, y]. */
const push = (ax, L, lo = 0, hi = 1) => { const at = (p, k) => (ax === "x" ? [k, p[1], p[0]] : ax === "y" ? [p[0], k, p[1]] : [p[0], p[1], k]); return [L.map(p => at(p, lo)), L.map(p => at(p, hi)), ...L.map((p, i) => { const q = L[(i + 1) % L.length]; return [at(p, lo), at(q, lo), at(q, hi), at(p, hi)]; })]; };
const ring = (r, n = 14, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * Math.PI * 2; return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]; });
const pyramid = (x0, z0, x1, z1, y0, y1, tx = (x0 + x1) / 2, tz = (z0 + z1) / 2) => { const a = [x0, y0, z0], b = [x1, y0, z0], c = [x1, y0, z1], d = [x0, y0, z1], t = [tx, y1, tz]; return [[a, b, c, d], [a, b, t], [b, c, t], [c, d, t], [d, a, t]]; };
const GLASS = "#bfe9ff", W = 0.2;
/** What a shape is made of. p: its solid parts. g: panes. c: parts in a color of their own. near(dx, dz, dy): the block next door. */
const PARTS = {
  1: () => ({ p: [box(0, 0, 0, 1, 0.5, 1)] }), 2: () => ({ p: [push("x", [[0, 0], [1, 0], [1, 1]])] }), 3: () => ({ p: [box(0, 0, 0, 1, 0.5, 1), box(0, 0.5, 0.5, 1, 1, 1), box(0, 0.46, -0.04, 1, 0.52, 0.5), box(0, 0.96, 0.46, 1, 1.02, 1)] }),
  4: () => ({ p: [push("x", [[0, 0], [1, 0], [1, 0.5]])] }), 5: () => ({ p: [push("x", [[0, 0], [1, 0], [1, 1], [0, 0.5]])] }),
  6: () => ({ p: [[[[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 0, 0], [1, 0, 0], [1, 1, 1]], [[0, 0, 0], [0, 0, 1], [1, 1, 1]], [[0, 0, 1], [1, 0, 1], [1, 1, 1]], [[1, 0, 0], [1, 0, 1], [1, 1, 1]]]] }),
  7: () => ({ p: [push("x", [[0, 0], [1, 0], [1, 1]]), [[[0, 0, 0], [1, 0, 0], [1, 1, 0]], [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]], [[0, 0, 0], [1, 1, 0], [1, 1, 1]], [[0, 0, 0], [1, 0, 0], [1, 0, 1]], [[0, 0, 0], [1, 0, 1], [1, 1, 1]]]] }),
  8: () => ({ p: [pyramid(0, 0, 1, 1, 0, 1)] }), 9: () => ({ p: [box(0, 0, 0, 1, 1, W)] }),
  10: near => { const L = near(-1, 0, 0, 10), R = near(1, 0, 0, 10), U = near(0, 0, 1, 10), D = near(0, 0, -1, 10), a = L ? 0 : 0.11, b = R ? 1 : 0.89, c = D ? 0.03 : 0.12, d = U ? 0.97 : 0.88; return { p: [...(L ? [] : [box(0, 0, 0, 0.11, 1, W)]), ...(R ? [] : [box(0.89, 0, 0, 1, 1, W)]), box(a, 0, 0, b, c, W), box(a, d, 0, b, 1, W), box(L ? -0.025 : 0.475, c, 0.06, L ? 0.025 : 0.525, d, 0.15), ...(L && R ? [] : [box(0.475, c, 0.06, 0.525, d, 0.15)]), box(a, 0.49, 0.06, b, 0.53, 0.15), ...(D ? [] : [box(-0.03, -0.02, -0.08, 1.03, 0.05, 0.02)])], g: [box(a, c, 0.09, b, d, 0.12)] }; },
  11: near => { const pair = near(1, 0, 0, 11), back = near(-1, 0, 0, 11), hinge = back ? 1 : 0, x = back ? 0.86 : 0.1; return { p: [...(back ? [] : [box(0, 0, 0, 0.1, 2, W)]), ...(pair ? [] : [box(0.9, 0, 0, 1, 2, W)]), box(0, 1.9, 0, 1, 2, W)], c: [["#ffffff", 0, [box(x, 0.02, 0.2, x + 0.05, 1.88, 1.0), box(x - 0.012, 0.2, 0.3, x + 0.062, 0.85, 0.9), box(x - 0.012, 1.02, 0.3, x + 0.062, 1.72, 0.9)], 1], ["#f0bf3a", 0, [box(x - 0.05, 0.92, 0.86, x + 0.1, 0.99, 0.93)], 2]], hinge }; },
  12: near => { const s = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => near(a, b, 0, 12) || near(a, b, 0, -1)), L = s.length ? s : [[1, 0], [-1, 0]]; return { p: [box(0.41, 0, 0.41, 0.59, 1.05, 0.59), pyramid(0.38, 0.38, 0.62, 0.62, 1.05, 1.18), ...L.flatMap(([a, b]) => [0.3, 0.72].map(y => (a ? box(a > 0 ? 0.59 : 0, y, 0.46, a > 0 ? 1 : 0.41, y + 0.13, 0.54) : box(0.46, y, b > 0 ? 0.59 : 0, 0.54, y + 0.13, b > 0 ? 1 : 0.41))))] }; },
  13: () => ({ p: [box(0, 0.93, 0, 1, 1.03, 0.13), box(0, 0.06, 0.03, 1, 0.13, 0.1), ...[0.06, 0.28, 0.5, 0.72, 0.94].map(x => box(x - 0.035, 0.1, 0.03, x + 0.035, 0.94, 0.1))] }),
  14: near => ({ p: [box(0.3, 0, 0.3, 0.7, 1, 0.7), ...(near(0, 0, -1, 14) ? [] : [box(0.22, 0, 0.22, 0.78, 0.14, 0.78)]), ...(near(0, 0, 1, 14) ? [] : [box(0.22, 0.86, 0.22, 0.78, 1, 0.78)])] }),
  15: near => ({ p: [push("y", ring(0.4)), ...(near(0, 0, -1, 15) ? [] : [box(0.02, 0, 0.02, 0.98, 0.12, 0.98), push("y", ring(0.46), 0.12, 0.2)]), ...(near(0, 0, 1, 15) ? [] : [box(0.02, 0.88, 0.02, 0.98, 1, 0.98), push("y", ring(0.46), 0.8, 0.88)])] }),
  16: () => ({ p: [box(0, 0.32, 0.32, 1, 0.68, 0.68)] }),
  17: () => { const n = 8, c = i => { const a = Math.PI - i / n * Math.PI; return [0.5 + Math.cos(a) * 0.42, 0.42 + Math.sin(a) * 0.46]; }; return { p: [box(0, 0, 0, 0.08, 1, 1), box(0.92, 0, 0, 1, 1, 1), ...Array.from({ length: n }, (_, i) => { const p = c(i), q = c(i + 1); return push("z", [[p[0], p[1]], [q[0], q[1]], [q[0], 1], [p[0], 1]]); })] }; },
  18: near => ({ c: [["#2b2d38", 0, [box(0.32, 0.62, 0.32, 0.68, 0.7, 0.68), box(0.32, 0.12, 0.32, 0.68, 0.18, 0.68), pyramid(0.34, 0.34, 0.66, 0.66, 0.7, 0.84), ...[[0.33, 0.33], [0.62, 0.33], [0.33, 0.62], [0.62, 0.62]].map(([x, z]) => box(x, 0.18, z, x + 0.05, 0.62, z + 0.05)), ...(near(0, 0, 1, -1) ? [box(0.48, 0.82, 0.48, 0.52, 1, 0.52)] : near(0, 0, -1, -1) ? [box(0.45, 0, 0.45, 0.55, 0.12, 0.55)] : near(0, 1, 0, -1) ? [box(0.47, 0.72, 0.6, 0.53, 0.78, 1)] : near(0, -1, 0, -1) ? [box(0.47, 0.72, 0, 0.53, 0.78, 0.4)] : [box(0.45, 0, 0.45, 0.55, 0.12, 0.55)])], 2]], p: [box(0.38, 0.18, 0.38, 0.62, 0.6, 0.62)] }),
  19: () => ({ p: [box(0.25, 0, 0.25, 0.75, 0.5, 0.75)] }),
  20: () => ({ p: [box(0, 0, 0, 1, 0.125, 1)] }), 21: () => ({ p: [box(0, 0, 0, 1, 1, 0.5)] }), 22: () => ({ p: [box(0.38, 0, 0.38, 0.62, 1, 0.62)] }),
  23: () => ({ p: [box(0, 0, 0.44, 1, 0.08, 0.56), box(0, 0.92, 0.44, 1, 1, 0.56), ...[0.12, 0.31, 0.5, 0.69, 0.88].map(x => box(x - 0.035, 0.08, 0.465, x + 0.035, 0.92, 0.535))] }),
  24: () => { const L = ring(0.48, 14); return { p: [[L.map(([x, z]) => [x, 0, z]), ...L.map((p, i) => { const q = L[(i + 1) % L.length]; return [[p[0], 0, p[1]], [q[0], 0, q[1]], [0.5, 1, 0.5]]; })]] }; },
  25: () => ({ p: [box(0, 0.75, 0, 1, 1, 0.3), box(0, 0.86, 0.3, 1, 1, 0.42)] })
};
const FIXED = new Set([12, 18]); // these look at their neighbors as they lie, not turned
const cols = new Map(), srgb = hex => { let c = cols.get(hex); if (!c) { const q = new T.Color(hex); c = [q.r ** (1 / 2.2), q.g ** (1 / 2.2), q.b ** (1 / 2.2)]; cols.set(hex, c); } return c; };
/** blocks: "x,y,z" -> number. clear: the see-through half. */
export function blockGeo(blocks, clear = false) {
  const P = [], N = [], U = [], C = [], O = [], X = [], cell = new Map(); let lights = 0; for (const [k, v] of blocks) { const [x, y, z] = k.split(","); cell.set((+x + 2) + (+y + 40) * 64 + (+z + 2) * 8192, v); }
  const at = (x, y, z) => cell.get((x + 2) + (y + 40) * 64 + (z + 2) * 8192) ?? 0, solid = (x, y, z) => isFull(at(x, y, z)), under = (y) => y < 0;
  const quad = (pts, n, col, pat, o, ao) => { const s = P.length / 3; for (let i = 0; i < pts.length; i++) { P.push(...pts[i]); N.push(n[0], n[1], n[2]); U.push((pat + 0.5) / 32, 0.5); C.push(col[0], col[1], col[2], typeof ao === "number" ? ao : ao[i]); O.push(o[0], o[1], o[2], 0); } for (let i = 1; i < pts.length - 1; i++) X.push(s, s + i, s + i + 1); };
  for (const [k, v] of blocks) {
    const [x, y, z] = k.split(",").map(Number), kind = kindOf(v), shape = shapeOf(v), mt = MATS[kind]; if (!mt) continue; const see = isClear(v), opt = mt[4] ?? {}, col = srgb(mt[1]), orm = [opt.r ?? 0.72, opt.m ?? 0, (opt.glow ?? 0) + (shape === 18 ? 1.4 : 0)]; void under;
    if (shape === 0) {
      if (see !== clear) continue;
      for (const [n, u, w] of FACES) { const o = at(x + n[0], y + n[1], z + n[2]); if (isFull(o) || see && o && kindOf(o) === kind && shapeOf(o) === 0) continue; const s = P.length / 3, aos = [];
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const e = [0, 1, 2].map(q => n[q] + u[q] * i), f = [0, 1, 2].map(q => n[q] + w[q] * j), g = [0, 1, 2].map(q => e[q] + w[q] * j), a = solid(x + e[0], y + e[1], z + e[2]), d = solid(x + f[0], y + f[1], z + f[2]), h = solid(x + g[0], y + g[1], z + g[2]), ao = 1 - (a && d ? 3 : a + d + h) * 0.2 - (y === 0 && n[1] === 0 && (n[0] || n[2]) && (u[1] * i + w[1] * j) < 0 ? 0.16 : 0); aos.push(ao); const top = kind === 51 && n[1] === 0 && (u[1] * i + w[1] * j) > 0 && !at(x, y + 1, z) ? 0.12 : kind === 51 && n[1] === 1 ? 0.12 : 0; P.push(x + 0.5 + (n[0] + u[0] * i + w[0] * j) / 2, y + 0.5 + (n[1] + u[1] * i + w[1] * j) / 2 - top, z + 0.5 + (n[2] + u[2] * i + w[2] * j) / 2); N.push(...n); U.push((mt[2] + 0.5) / 32, 0.5); C.push(...col, ao); O.push(...orm, 0); }
        aos[0] + aos[2] > aos[1] + aos[3] ? X.push(s, s + 1, s + 2, s, s + 2, s + 3) : X.push(s + 1, s + 2, s + 3, s + 1, s + 3, s); }
      continue;
    }
    if (clear && !see && shape !== 10) continue; const q = turnOf(v), f = flipOf(v), turn = (a, b) => (q === 1 ? [b, 1 - a] : q === 2 ? [1 - a, 1 - b] : q === 3 ? [1 - b, a] : [a, b]);
    const near = (dx, dz, dy, want) => { const [a, b] = FIXED.has(shape) ? [dx, dz] : q === 1 ? [dz, -dx] : q === 2 ? [-dx, -dz] : q === 3 ? [-dz, dx] : [dx, dz], o = at(x + a, y + (f ? -dy : dy), z + b); return want === -1 ? o > 0 && ![11, 12, 18].includes(shapeOf(o)) : o > 0 && shapeOf(o) === want && (FIXED.has(shape) || turnOf(o) === q || want === 14 || want === 15); };
    const D = PARTS[shape](near), lay = (part, c2, pat, o) => { const F = part.map(L => L.map(([a, b, c]) => { const [e, g] = FIXED.has(shape) ? [a, c] : turn(a, c); return [e, f ? 1 - b : b, g]; })), m = [0, 0, 0]; let cnt = 0; for (const L of F) for (const p of L) { m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; cnt++; } m[0] /= cnt; m[1] /= cnt; m[2] /= cnt;
      for (let L of F) { const a = L[0], b = L[1]; let c = L[2]; let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); const l = Math.hypot(nx, ny, nz); if (l < 1e-6) continue; nx /= l; ny /= l; nz /= l; if (nx * (a[0] - m[0]) + ny * (a[1] - m[1]) + nz * (a[2] - m[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; L = [...L].reverse(); }
        let hid = false; for (const [ax, n] of [[0, nx], [1, ny], [2, nz]]) if (Math.abs(n) > 0.999) { const e = n > 0 ? 1 : 0; if (L.every(p => Math.abs(p[ax] - e) < 1e-4) && solid(x + (ax === 0 ? Math.sign(n) : 0), y + (ax === 1 ? Math.sign(n) : 0), z + (ax === 2 ? Math.sign(n) : 0))) hid = true; } if (hid) continue;
        quad(L.map(p => [x + p[0], y + p[1], z + p[2]]), [nx, ny, nz], c2, pat, o, ny < -0.5 ? 0.72 : L.map(p => 0.84 + 0.16 * Math.min(1, Math.max(0, p[1])))); } };
    if (!clear || see) for (const p of D.p ?? []) lay(p, col, mt[2], orm); if (!clear && D.c) for (const [hex, pat, L, how] of D.c) for (const p of L) lay(p, how === 1 ? col : srgb(hex), how === 1 ? mt[2] : pat, how === 2 && hex === "#f0bf3a" ? [0.25, 0.9, 0] : how === 2 ? [0.4, 0.5, 0] : orm);
    if (clear && D.g && !see) for (const p of D.g) lay(p, srgb(GLASS), 0, [0.06, 0, 0]);
  } void lights;
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setAttribute("tint", new T.Float32BufferAttribute(C, 4)); g.setAttribute("orm", new T.Float32BufferAttribute(O, 4)); g.setIndex(X); if (P.length) g.computeBoundingSphere(); return g;
}
