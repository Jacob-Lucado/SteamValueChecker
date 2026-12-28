// What holds a fort up. A piece stands if it touches the ground, or touches something that stands. The server and the browser both ask here.
import { RISE, EDGE, SLOPE } from "./gear.js";
const memo = new WeakMap();
/** Where a piece can join another one: its edges, and for walls the two upright ones. */
export function joins(q) {
  let L = memo.get(q); if (L) return L; const { x, y, z, r, k } = q, h = (x_, z_, l) => `h${x_},${z_},${l}`, v = (x_, z_, l) => `v${x_},${z_},${l}`, up = (x_, z_) => `u${x_},${z_},${y}`, side = (n, l) => [h(x, z, l), v(x, z, l), h(x, z + 1, l), v(x + 1, z, l)][n & 3];
  if (EDGE.has(k)) { L = [side(r, y), ...(k === "low" || k === "fence" ? [] : [side(r, y + 1)]), ...[[up(x, z), up(x + 1, z)], [up(x, z), up(x, z + 1)], [up(x, z + 1), up(x + 1, z + 1)], [up(x + 1, z), up(x + 1, z + 1)]][r & 3]]; }
  else if (SLOPE.has(k)) L = [0, 1, 2, 3].map(n => side(n, y)).concat(side(r, y + 1)); else if (k === "pillar") L = [0, 1, 2, 3].flatMap(n => [side(n, y), side(n, y + 1)]); else L = [0, 1, 2, 3].map(n => side(n, y));
  memo.set(q, L); return L;
}
/** Is it resting on the ground (or a rooftop, or a road)? floor(x, z, y): the highest thing to stand on near y. */
export function grounded(q, floor) {
  const x = q.x * 4, z = q.z * 4, y = q.y * RISE, P = EDGE.has(q.k) ? [[[0.4, 0], [2, 0], [3.6, 0]], [[0, 0.4], [0, 2], [0, 3.6]], [[0.4, 4], [2, 4], [3.6, 4]], [[4, 0.4], [4, 2], [4, 3.6]]][q.r & 3] : SLOPE.has(q.k) ? [[[0.5, 3.8], [2, 3.8], [3.5, 3.8]], [[3.8, 0.5], [3.8, 2], [3.8, 3.5]], [[0.5, 0.2], [2, 0.2], [3.5, 0.2]], [[0.2, 0.5], [0.2, 2], [0.2, 3.5]]][q.r & 3].concat([[2, 2]]) : [[0.3, 0.3], [2, 0.3], [3.7, 0.3], [0.3, 2], [2, 2], [3.7, 2], [0.3, 3.7], [2, 3.7], [3.7, 3.7]];
  return P.some(([a, b]) => floor(x + a, z + b, y + 0.6) >= y - 1.1);
}
/** Everything that's lost its footing: the keys, nearest to the break first. */
export function falling(pieces, floor) {
  const at = new Map(), ok = new Set(), todo = []; for (const [key, q] of pieces) { for (const j of joins(q)) (at.get(j) ?? at.set(j, []).get(j)).push([key, q]); if (grounded(q, floor)) { ok.add(key); todo.push(q); } }
  while (todo.length) for (const j of joins(todo.pop())) for (const [key, q] of at.get(j)) if (!ok.has(key)) { ok.add(key); todo.push(q); } return [...pieces.keys()].filter(k => !ok.has(k));
}
/** Would a new piece have anything to hold it up? */
export function holds(pieces, q, floor) { if (grounded(q, floor)) return true; const J = new Set(joins(q)); for (const o of pieces.values()) if (Math.abs(o.x - q.x) < 2 && Math.abs(o.z - q.z) < 2 && Math.abs(o.y - q.y) < 2 && joins(o).some(j => J.has(j))) return true; return false; }
/** The first piece a straight line runs into: its key, or null. Doorways let you through. */
export function inTheWay(pieces, x0, y0, z0, x1, y1, z1) {
  if (!pieces.size) return null; const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.25)); for (let i = 1; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t, X = Math.floor(x / 4), Y = Math.floor(y / RISE), Z = Math.floor(z / 4), fx = x - X * 4, fz = z - Z * 4, fy = y - Y * RISE;
    const wall = (cx, cz, r) => { for (const k of ["wall", "window", "low"]) { const id = `${cx},${Y},${cz}`, q = byCell(pieces, id, k, r); if (q && (k !== "low" || fy < 1.4) && (k !== "window" || fy < 1.1 || fy > 2.3)) return q; } return null; };
    const hit = (fz < 0.16 && (wall(X, Z, 0) ?? wall(X, Z - 1, 2))) || (fz > 3.84 && (wall(X, Z, 2) ?? wall(X, Z + 1, 0))) || (fx < 0.16 && (wall(X, Z, 1) ?? wall(X - 1, Z, 3))) || (fx > 3.84 && (wall(X, Z, 3) ?? wall(X + 1, Z, 1))); if (hit) return hit;
    if (fy < 0.12 || fy > RISE - 0.2) { const q = byCell(pieces, `${X},${fy < 0.12 ? Y : Y + 1},${Z}`, "floor"); if (q) return q; } for (let r = 0; r < 4; r++) { const q = byCell(pieces, `${X},${Y},${Z}`, "ramp", r); if (q) { const up = [4 - fz, 4 - fx, fz, fx][r] / 4 * RISE; if (Math.abs(fy - up) < 0.28) return q; } } }
  return null;
}
let index = null, indexed = null; export const reindex = () => { indexed = null; };
function byCell(pieces, id, k, r) { if (indexed !== pieces) { index = new Map(); indexed = pieces; for (const [key, q] of pieces) index.set(`${q.x},${q.y},${q.z}:${q.k}${["floor", "roof"].includes(q.k) ? "" : q.r}`, key); } const key = index.get(`${id}:${k}${r ?? ""}`); return key !== undefined && pieces.has(key) ? key : null; }
