// What you can stand on and what stops you: the ground, walls, floors, stairs, bridges, trees and everybody's blocks.
import { I, height, homeAt, HOME_H, odd } from "./land.js";
let bridgeAt = () => -99; /** The browser knows where the bridges are and says so here. */ export const setBridges = f => { bridgeAt = f; };
import { cAt, hollow, floorAt } from "./under.js";
import { portWalls } from "./bigplan.js";
import { site, WARD, HUSH } from "./farplan.js";
import { HALF, PLANETS, berth, byId, planetHeight, setWorld, sizeOf, solids } from "./planets.js";
import { siteWalls, sitesOf } from "./outskirts.js";
import { hitsOf, rampAt, fills } from "./homeblocks.js";
const CELL = 8, grid = new Map(), key = (x, z) => (x >> 3) * 4096 + (z >> 3); let trees = null; export const STEP = 0.58, HOME_DEPTH = 20;
const homes = new Map(); // homestead -> its blocks, "x,y,z" -> kind, counted from its corner
export const setTrees = t => { trees = t; };
export const blocksOf = k => homes.get(k) ?? homes.set(k, new Map()).get(k);
export function addSolid(o, x0, z0, x1, z1) { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = i * 4096 + j; (grid.get(k) ?? grid.set(k, []).get(k)).push(o); } }
const turn = (x, z, q) => (q === 1 ? [z, -x] : q === 2 ? [-x, -z] : q === 3 ? [-z, x] : [x, z]);
/** Adds a building's walls and stairs, turned by quarter turns. */
export function addBuilding(c, x, y, z, q = 0, s = 1) {
  const made = []; q = ((Math.round(q) % 4) + 4) % 4; for (const [a, b, d, e, f, g] of c.b) { const p = turn(a * s, d * s, q), r = turn(e * s, g * s, q), o = { t: 0, x0: x + Math.min(p[0], r[0]), x1: x + Math.max(p[0], r[0]), z0: z + Math.min(p[1], r[1]), z1: z + Math.max(p[1], r[1]), y0: y + b * s, y1: y + f * s }; made.push(o); addSolid(o, o.x0, o.z0, o.x1, o.z1); }
  for (const [a, b, d, e, y0, y1, ax] of c.r) { const p = turn(a * s, b * s, q), r = turn(d * s, e * s, q), along = (ax === 0) === (q % 2 === 0) ? 0 : 1, o = { t: 1, x0: x + Math.min(p[0], r[0]), x1: x + Math.max(p[0], r[0]), z0: z + Math.min(p[1], r[1]), z1: z + Math.max(p[1], r[1]), ax: along, a: along ? z + p[1] : x + p[0], b: along ? z + r[1] : x + r[0], h0: y + y0 * s, h1: y + y1 * s }; made.push(o); addSolid(o, o.x0, o.z0, o.x1, o.z1); } return made;
}
/** Takes something out of the way for good. */
export const gone = o => { o.x0 = o.z0 = 1e9; o.x1 = o.z1 = -1e9; };
/** Takes something out completely, for things that come and go a lot. */
export function dropSolid(o) { for (let i = Math.floor(o.x0 / CELL); i <= Math.floor(o.x1 / CELL); i++) for (let j = Math.floor(o.z0 / CELL); j <= Math.floor(o.z1 / CELL); j++) { const L = grid.get(i * 4096 + j), k = L?.indexOf(o) ?? -1; if (k >= 0) L.splice(k, 1); } gone(o); }
/** A planet's rocks and trees go in the first time anybody comes near it. */
const waiting = new Set(PLANETS); let lately = null;
function wake(x) { if (lately && Math.abs(x - lately.x) < 400) return; for (const P of PLANETS) if (Math.abs(x - P.x) < HALF + 40) { if (waiting.delete(P)) { solids(P, o => addSolid(o, o.x0, o.z0, o.x1, o.z1)); } lately = P; return; } }
/** The walls of everything built out in the country. */
let pieceW = {}, pieceK = {}; function built(P, L = null, only = null) { siteWalls(P, (c, x, y, z, q, s) => { const M = addBuilding(c, x, y, z, q, s); if (L && Array.isArray(M)) L.push(...M); }, (x0, y0, z0, x1, y1, z1) => { const o = { t: 0, x0, x1, z0, z1, y0, y1 }; addSolid(o, x0, z0, x1, z1); L?.push(o); }, pieceW, pieceK, only); }
/* A place out there only gets its walls once somebody is close. Every house on every planet at once is a hundred megabytes. */
const looked = new Set(), standing = new Set(), NEAR = 130;
function visit(x, z) { wake(x); const c = Math.floor(x / 32) * 65536 + Math.floor(z / 32); if (looked.has(c) || !lately || Math.abs(x - lately.x) > HALF + 40) return; looked.add(c); for (const s of sitesOf(lately)) if (!standing.has(s) && Math.abs(s.x - x) < NEAR && Math.abs(s.z - z) < NEAR) { standing.add(s); built(lately, null, s); } }
const near = (x, z) => (x > 1000 && visit(x, z), grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? []);
function* around(x, z, r) { if (x > 1000) visit(x, z); const seen = new Set(); for (const i of new Set([Math.floor((x - r) / CELL), Math.floor((x + r) / CELL)])) for (const j of new Set([Math.floor((z - r) / CELL), Math.floor((z + r) / CELL)])) for (const o of grid.get(i * 4096 + j) ?? []) if (!seen.has(o)) { seen.add(o); yield o; } }
const S = () => I.homeSize; let hk = -1, hx = 0, hz = 0;
/* Which homes reach into each 32 m square, since this gets asked hundreds of times a frame. */
let homeCells = null, homeFor = null, homeWide = 0;
function homesAt(x, z) { if (homeFor !== I.homes || homeWide !== S() || homeCells.n !== I.homes.length) { homeFor = I.homes; homeWide = S(); homeCells = new Map(); homeCells.n = I.homes.length; const w = S() / 2 + 4; I.homes.forEach(([a, b], k) => { for (let i = Math.floor((a - w) / 32); i <= Math.floor((a + w) / 32); i++) for (let j = Math.floor((b - w) / 32); j <= Math.floor((b + w) / 32); j++) { const c = i * 4096 + j; if (!homeCells.has(c)) homeCells.set(c, []); homeCells.get(c).push(k); } }); } return homeCells.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32)); }
function homeNear(x, z, r = 0.5) { const L = r <= 4 ? homesAt(x, z) : I.homes.keys(); if (!L) return -1; for (const k of L) { const [a, b, , side] = I.homes[k]; if (side === 1 && !odd.neg) continue; if (Math.abs(x - a) < S() / 2 + r && Math.abs(z - b) < S() / 2 + r) return k; } return -1; }

/** Every box and ramp that reaches into this square. */
export const boxesNear = (x, z, r) => [...around(x, z, r)].filter(o => o.x1 > x - r && o.x0 < x + r && o.z1 > z - r && o.z0 < z + r);
/** The highest thing under your feet at a spot, no higher than a step above y. */
export function groundAt(x, z, y, r = 0.22) {
  const top = y + STEP, under = hollow(x, z); let g = under ? floorAt(x, z, top) : height(x, z); const b = bridgeAt(x, z); if (b > g && b <= top + 0.4) g = b;
  for (const o of around(x, z, r)) { if (x < o.x0 - r || x > o.x1 + r || z < o.z0 - r || z > o.z1 + r) continue; if (o.t === 0) { if (o.y1 <= top && o.y1 > g) g = o.y1; } else { const t = Math.min(1, Math.max(0, ((o.ax ? z : x) - o.a) / (o.b - o.a))), h = o.h0 + (o.h1 - o.h0) * t; if (h <= top + 0.15 && h > g) g = h; } }
  const k = homeNear(x, z, r); if (k >= 0) { const B = homes.get(k); if (B?.size) { const [ox, oz, oy] = homeAt(k); const lx = x - ox, lz = z - oz; for (let i = Math.floor(lx - r); i <= Math.floor(lx + r); i++) for (let j = Math.floor(lz - r); j <= Math.floor(lz + r); j++) for (let h = Math.min(HOME_H, Math.floor(top - oy)); h >= -HOME_DEPTH; h--) { const v = B.get(`${i},${h},${j}`); if (!v) continue; let t = -99; const s = rampAt(v, lx - i, lz - j); if (s !== null) { if (Math.floor(lx) === i && Math.floor(lz) === j) t = h + s; } else for (const c of hitsOf(v)) if (lx + r > i + c[0] && lx - r < i + c[3] && lz + r > j + c[2] && lz - r < j + c[5]) { const q = h + c[4]; if (oy + q <= top && q > t) t = q; } if (t > -90 && oy + t <= top) { g = Math.max(g, oy + t); break; } } } }
  return g;
}
/** Pushes a body (a round post, r wide and h tall) out of whatever it's in. */
export function push(p, y, r, h, out = { hit: false, up: 1e9 }) {
  out.hit = false; out.up = 1e9; const lo = y + STEP - 0.03, hi = y + h;
  const box = (x0, x1, z0, z1, y0, y1) => { if (y1 <= lo || y0 >= hi) return; const cx = Math.min(x1, Math.max(x0, p.x)), cz = Math.min(z1, Math.max(z0, p.z)), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) return; if (y0 > y + h * 0.75) { out.up = Math.min(out.up, y0); return; } out.hit = true; if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; } else { const a = p.x - x0 + r, b = x1 - p.x + r, c = p.z - z0 + r, e = z1 - p.z + r, m = Math.min(a, b, c, e); if (m === a) p.x -= a; else if (m === b) p.x += b; else if (m === c) p.z -= c; else p.z += e; } };
  for (const o of around(p.x, p.z, r)) if (o.t === 0) box(o.x0, o.x1, o.z0, o.z1, o.y0, o.y1);
  const k = homeNear(p.x, p.z, r + 0.5); if (k >= 0) { const B = homes.get(k); if (B?.size) { const [ox, oz, oy] = homeAt(k); for (let i = Math.floor(p.x - r - ox); i <= Math.floor(p.x + r - ox); i++) for (let j = Math.floor(p.z - r - oz); j <= Math.floor(p.z + r - oz); j++) for (let q = Math.max(-HOME_DEPTH, Math.floor(lo - oy)); q <= Math.floor(hi - oy); q++) { const v = B.get(`${i},${q},${j}`); if (v) for (const c of hitsOf(v)) box(ox + i + c[0], ox + i + c[3], oz + j + c[2], oz + j + c[5], oy + q + c[1], oy + q + c[4]); } } }
  if (hollow(p.x, p.z)) for (const up of [0.75, 1.35]) { const py = y + up; if (py > height(p.x, p.z) - 0.05) continue; const d = -cAt(p.x, py, p.z); if (d < r) { const e = 0.35, gx = cAt(p.x + e, py, p.z) - cAt(p.x - e, py, p.z), gz = cAt(p.x, py, p.z + e) - cAt(p.x, py, p.z - e), l = Math.hypot(gx, gz); if (l > 0.02) { const k = Math.min(0.35, r - d) / l; p.x -= gx * k; p.z -= gz * k; out.hit = true; } } }
  if (hollow(p.x, p.z) && y + h < height(p.x, p.z) && cAt(p.x, y + h, p.z) > 0) out.up = Math.min(out.up, y + h);
  const t = trees?.(p.x, p.z, r, y); if (t) { const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz) || 0.01, k2 = (t.hit + r - d) / d; if (k2 > 0) { p.x += dx * k2; p.z += dz * k2; out.hit = true; } }
  return out;
}
/** How far you can look from one point toward another before something is in the way (0 to 1). */
export function clearTo(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz); let best = 1; const seen = new Set();
  for (let i = 0, n = Math.max(2, Math.ceil(L / 3)); i <= n; i++) { const t = i / n, x = a.x + dx * t, z = a.z + dz * t; for (const o of near(x, z)) { if (o.t || seen.has(o)) continue; seen.add(o); let t0 = 0, t1 = best; for (const [p, d, lo, hi] of [[a.x, dx, o.x0, o.x1], [a.y, dy, o.y0, o.y1], [a.z, dz, o.z0, o.z1]]) { if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) { t0 = 2; break; } } else { let u = (lo - p) / d, v = (hi - p) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); } } if (t0 <= t1 && t0 < best && t0 > 0) best = t0; } }
  for (let i = 1, n = Math.ceil(L / 0.4); i <= n; i++) { const t = i / n; if (t >= best) break; const x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t; if (hollow(x, z) ? y < height(x, z) && cAt(x, y, z) > -0.3 : y < height(x, z) + 0.25) { best = Math.max(0.02, t - 0.02); break; } const k = homeNear(x, z, 0); if (k >= 0) { const B = homes.get(k), [ox, oz, oy] = homeAt(k); const u = Math.floor(x - ox), h = Math.floor(y - oy), e = Math.floor(z - oz), v0 = B?.get(`${u},${h},${e}`); if (v0 && fills(v0, x - ox - u, y - oy - h, z - oz - e)) { best = t; break; } } }
  return best;
}
/** Which block you're pointing at on a homestead: { hit, next, n, at }: the block, the free cell in front of it, the side you hit and
 *  the exact spot. Counted from its corner. With nothing there, the lawn counts. */
export function pick(k, o, d, reach = 9) {
  const [ox, oz, oy] = homeAt(k), B = blocksOf(k), s = S(); let last = null; const dt = 0.03;
  for (let t = 0; t < reach; t += dt) { const px = o.x + d.x * t - ox, py = o.y + d.y * t - oy, pz = o.z + d.z * t - oz, x = Math.floor(px), y = Math.floor(py), z = Math.floor(pz), ok = x >= 0 && z >= 0 && x < s && z < s && y < HOME_H && y >= -HOME_DEPTH; const v = ok ? B.get(`${x},${y},${z}`) : 0, rock = ok && y < 0 && cAt(ox + px, oy + py, oz + pz) > 0;
    if (v && fills(v, px - x, py - y, pz - z) || rock) { let n = [0, 0, 0]; const bx = px - d.x * dt, by = py - d.y * dt, bz = pz - d.z * dt, e = [[bx - x, d.x, 0], [by - y, d.y, 1], [bz - z, d.z, 2]].map(([f, dd, ax]) => [dd > 0 ? f : 1 - f, ax, dd]).filter(q => Math.abs(q[2]) > 1e-4).sort((a, b2) => a[0] - b2[0])[0]; if (e) n[e[1]] = -Math.sign(e[2]); const c = [Math.floor(bx), Math.floor(by), Math.floor(bz)], same = c[0] === x && c[1] === y && c[2] === z, next = same ? [x + n[0], y + n[1], z + n[2]] : c; const free = next[0] >= 0 && next[2] >= 0 && next[0] < s && next[2] < s && next[1] < HOME_H && !B.has(next.join(",")); return { hit: v ? [x, y, z] : null, next: free ? next : last && !B.has(last.join(",")) ? last : null, n, at: [px, py, pz], v }; }
    last = ok ? [x, y, z] : null; } return null;
}

/** Is this point inside something solid? */
export function inside(x, y, z) {
  if (y < height(x, z) && (!hollow(x, z) || cAt(x, y, z) > 0)) return true; for (const o of near(x, z)) { if (x < o.x0 || x > o.x1 || z < o.z0 || z > o.z1) continue; if (o.t === 0) { if (y > o.y0 && y < o.y1) return true; } else { const t = Math.min(1, Math.max(0, ((o.ax ? z : x) - o.a) / (o.b - o.a))), h = o.h0 + (o.h1 - o.h0) * t; if (y < h && y > h - 0.35) return true; } }
  const k = homeNear(x, z, 0); if (k >= 0) { const B = homes.get(k), [ox, oz, oy] = homeAt(k); const u = Math.floor(x - ox), h = Math.floor(y - oy), e = Math.floor(z - oz), v = B?.get(`${u},${h},${e}`); if (v && fills(v, x - ox - u, y - oy - h, z - oz - e)) return true; } const b = bridgeAt(x, z); return b > -90 && y < b && y > b - 0.6;
}
{ const [x, y, z] = berth(null); const f = { t: 0, x0: x - 5, x1: x + 5, z0: z - 5, z1: z + 5, y0: y - 3, y1: y + 0.05 }; addSolid(f, f.x0, f.z0, f.x1, f.z1); }
/** Puts up everything somebody built on the planets nearest home. walls: what stops you about each piece, kits: how big the ones without any are. */
let wallsAll = {}; /** What stops you about one kind of building. */ export const wallsOf = m => wallsAll[m];
export function raise(walls, kits = {}) { pieceW = walls; pieceK = kits;
  wallsAll = walls;
  portWalls(byId("port"), planetHeight, o => addSolid(o, o.x0, o.z0, o.x1, o.z1));
  for (const id of ["hush", "scrap", "sugar", "sol", "quar"]) {
    const P = byId(id), S = site(id), box = (x0, y0, z0, x1, y1, z1) => { const o = { t: 0, x0, x1, z0, z1, y0, y1 }; addSolid(o, x0, z0, x1, z1); };
    for (const [m, u, v, q = 0, , lift, s = 1] of S.L) { const x = P.x + u, y = siteY(x, v, lift, siteR(kits[m]?.s, s)), c = walls[m]; if (c?.b?.length || c?.r?.length) { addBuilding({ b: c.b, r: c.r ?? [] }, x, y, v, q, s); continue; } const k = kits[m]?.s; if (!k || k[1] * s < 0.6) continue; const w = Math.min(k[0], k[2]) * s * 0.36; box(x - w, y, v - w, x + w, y + k[1] * s * 0.94, v + w); }
    for (const [m, u, v, t = 0, lift = 0, s = 1] of S.P) { const b = FRIGHT[m]; if (!b || s > 2 && ["table", "bed", "rocker"].includes(m)) continue; /* big enough to walk under */ const x = P.x + u, y = planetHeight(x, v) + lift, c = Math.abs(Math.cos(t)), n = Math.abs(Math.sin(t)); if (m.startsWith("room")) { box(x - 5, y, v - 5, x + 5, y + 0.7, v + 5); continue; } const w = (b[0] * c + b[2] * n) * s, d = (b[2] * c + b[0] * n) * s; box(x - w, y, v - d, x + w, y + b[1] * s, v + d); }
  }
  { const P = byId("hush"), [u, v] = HUSH.ward, x = P.x + u, y = planetHeight(x, v) + 0.12, box = (x0, y0, z0, x1, y1, z1) => { const o = { t: 0, x0: x + x0, x1: x + x1, z0: v + z0, z1: v + z1, y0: y + y0, y1: y + y1 }; addSolid(o, o.x0, o.z0, o.x1, o.z1); }; box(-WARD.X, -1.4, -WARD.Z, WARD.X, 0, WARD.Z); box(-WARD.X, WARD.high, -WARD.Z, WARD.X, WARD.high + 0.3, WARD.Z); for (const [a, b, c, d] of WARD.W) box(a, 0, b, c, WARD.high, d); for (const [m, a, b, t = 0, lift = 0] of WARD.P) { const q = FRIGHT[m]; if (!q || lift > 1) continue; const c = Math.abs(Math.cos(t)), n = Math.abs(Math.sin(t)), w = q[0] * c + q[2] * n, d = q[2] * c + q[0] * n; box(a - w, lift, b - d, a + w, lift + q[1], b + d); } }
}
/** How high something on a planet sits: on the ground, on something else ("+3" up from it), or a little sunk. */
/** r: how wide the thing is, so what's on a slope is dug in instead of hanging off it. */
export const siteY = (x, z, lift, r = 0) => { const y = planetHeight(x, z); if (lift !== null && lift !== undefined) return y + Number(lift); if (r < 1.2) return y; let lo = y; for (let i = 0; i < 8; i++) lo = Math.min(lo, planetHeight(x + Math.sin(i * 0.785) * r, z + Math.cos(i * 0.785) * r)); return Math.max(lo + 0.15, y - 2.4); }, siteR = (k, s = 1) => (k ? Math.min(6, Math.max(k[0], k[2]) * s * 0.46) : 0);
/** Half as wide, how tall and half as deep the things from the old house are. A room is a room: you can walk round in it. */
export const FRIGHT = { block: [6, 30, 8.4], shop: [5.1, 10.5, 5.1], flats: [4.2, 15, 3.6], ruin: [8.2, 8, 5.4], car: [2.2, 1.25, 0.86], dumpster: [1.1, 1.5, 0.62], barrier: [2.1, 2.9, 0.2], snag: [0.9, 5, 0.9], junk: [1.7, 0.9, 1.6], fuel: [6.5, 6, 6.5],  rocker: [0.39, 1.1, 0.46], chair: [0.22, 1, 0.3], table: [1.03, 0.8, 0.63], bed: [0.49, 0.6, 1.09], nightstand: [0.3, 0.72, 0.3], cabinet: [0.95, 2.1, 0.31], clock: [0.33, 2.3, 0.22], drawer: [0.79, 1, 0.46], wheels: [0.41, 1.1, 0.54], shelf: [0.7, 2.1, 0.3], tree: [0.55, 6, 0.55], tomb_a: [0.45, 1.5, 0.45], tomb_b: [0.6, 1.3, 0.5], tomb_c: [0.75, 1.4, 0.4], fence: [0.89, 1.7, 0.13], pillar: [0.28, 2.6, 0.23], igor: [0.4, 1.9, 0.4], bones: [0.8, 0.5, 0.8], room_thirst: [5.5, 11, 5.5], room_throne: [5.5, 11, 5.5], room_boss: [5.5, 11, 5.5], room_trap: [5.5, 11, 5.5] };
const walls = new Map();
/** Lands a world in a far plot, with everything on it that stops you. */
export function landWorld(n, P) { for (const o of walls.get(n) ?? []) dropSolid(o); const L = [], W = setWorld(n, P); walls.set(n, L); if (W) built(W, L); if (W) solids(W, o => { L.push(o); addSolid(o, o.x0, o.z0, o.x1, o.z1); }); return W; }
