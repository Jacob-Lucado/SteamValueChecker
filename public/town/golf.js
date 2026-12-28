// Putter's Cove: nine holes of mini golf. The course, how a ball rolls on it and how the score's kept.
// The server works out every putt and the browser plays the same one back, so there's no drawing in here.
const { sin, cos, abs, min, max, hypot, PI, round } = Math;
export const U = 3, BALL = 0.105, CUP = 0.2, TURF = 0.063, TOP = 8.6, MOST = 9, SPIN = 0.85; // a tile is 3 meters
export const COLORS = ["#ffffff", "#ff4d5e", "#ffd23f", "#4fd0ff", "#8ee06a", "#ff8fd0", "#ff8a2b", "#b48cff"];
const W = 0.4, arc = (cx, cz, r, a0, a1, n) => Array.from({ length: n }, (_, i) => { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n; return [cx + cos(p) * r, cz + sin(p) * r, cx + cos(q) * r, cz + sin(q) * r]; }), ring = P => P.map((p, i) => [...p, ...P[(i + 1) % P.length]]), rect = (x0, z0, x1, z1) => ring([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const SIDES = [[-W, -0.5, -W, 0.5], [W, -0.5, W, 0.5]], NEAR = [[-W, W, W, W]], gate = (w, d) => [...SIDES, ...rect(-W, -d, -w, d), ...rect(w, -d, W, d)], bump = x => Array.from({ length: 10 }, (_, i) => { const f = z => x * (W - 0.18 * (0.5 + 0.5 * cos(z * 2 * PI))), a = -0.5 + i / 10, b = a + 0.1; return [f(a), a, f(b), b]; });
const hill = (x, z) => (abs(z) < 0.34 ? 0.09 * (0.5 + 0.5 * cos(z / 0.34 * PI)) : 0), dome = k => (x, z) => { const r = hypot(x, z); return r < 0.3 ? k * (0.5 + 0.5 * cos(r / 0.3 * PI)) : 0; };
/** Each kind of tile: its model, its walls and how its ground rises. You roll in from +z and out at -z. */
export const TILES = {
  tee: { m: "gf_end", turn: 2, w: [...SIDES, ...NEAR] }, run: { m: "gf_straight", w: SIDES }, bend: { m: "gf_round_corner_a", w: [...arc(0.5, 0.5, 0.9, PI, PI * 1.5, 14), ...arc(0.5, 0.5, 0.1, PI, PI * 1.5, 4)] },
  cup: { m: "gf_hole_round", w: [...arc(0, 0, W, PI, PI * 2, 14), [-W, 0, -W, 0.5], [W, 0, W, 0.5]], cup: 1 }, block: { m: "gf_obstacle_block", w: [...SIDES, ...ring([[0, -0.34], [0.12, -0.26], [0.12, 0.26], [0, 0.34], [-0.12, 0.26], [-0.12, -0.26]])] },
  hump: { m: "gf_hill_round", w: SIDES, h: hill }, up: { m: "gf_ramp_low", w: SIDES, h: (x, z) => 0.1 * (0.5 - z) }, down: { m: "gf_ramp_low", w: SIDES, h: (x, z) => 0.1 * (0.5 - z) }, neck: { m: "gf_narrow_round", w: [...bump(-1), ...bump(1)] },
  gap: { m: "gf_gap", w: SIDES, pit: (x, z) => abs(x) < 0.2 && abs(z) < 0.2 }, tunnel: { m: "gf_tunnel_wide", w: gate(0.19, 0.4) }, castle: { m: "gf_castle", w: gate(0.13, 0.17) }, mill: { m: "gf_windmill", w: gate(0.19, 0.4), mill: 1 },
  open: { m: "gf_open", w: [] }, side: { m: "gf_side", w: [[-W, -0.5, -W, 0.5]] }, corner: { m: "gf_corner", w: [[-W, -W, 0.5, -W], [-W, -W, -W, 0.5]] }, top: { m: "gf_side", turn: 3, w: [[-W, -0.5, -W, 0.5]] },
  diamond: { m: "gf_obstacle_diamond", w: ring([[0, -0.29], [0.29, 0], [0, 0.29], [-0.29, 0]]) }, bumpy: { m: "gf_bump", w: [], h: dome(0.04) }, dip: { m: "gf_bump_down", w: [], h: dome(-0.028) }, hole: { m: "gf_hole_open", w: [], cup: 1 }
};
const PLAN = [ // name, par, where the tee is, which way you set off (0 north, 1 west, 2 south, 3 east), and the tiles
  ["First putt", 2, -43, 28, 0, "run run run cup"],
  ["The elbow", 3, -31, 28, 0, "run run right run run cup"],
  ["Camel back", 3, -43, 7, 0, "hump run hump cup"],
  ["Castle gate", 3, -31, 10, 0, "run castle run left run cup"],
  ["The old mill", 3, -14, 28, 0, "run mill run run cup"],
  ["Switchback", 4, 3, 28, 0, "run right run left run left cup"],
  ["Tight squeeze", 3, -14, 6, 0, "neck block neck run cup"],
  ["Mind the gap", 4, 22, 28, 0, "run gap run tunnel right run cup"],
  ["The big green", 5, 14, 2, 0, "up flat down WIDE"]
];
const CX = 330, CZ = 590, turn = (q, a, b) => { const c = [1, 0, -1, 0][q & 3], s = [0, 1, 0, -1][q & 3]; return [a * c + b * s, -a * s + b * c]; };
function lay([name, par, x, z, q0, plan], n) {
  let X = CX + x, Z = CZ + z, q = q0, l = 0; const T = [], put = (k, qq = q, px = X, pz = Z, lift = l) => T.push({ k, q: qq & 3, x: px, z: pz, l: lift }), go = () => { const [a, b] = turn(q, 0, -U); X += a; Z += b; };
  put("tee"); for (const w of plan.split(" ")) {
    go(); if (w === "right") { put("bend", q); q = (q + 3) & 3; } else if (w === "left") { put("bend", q + 3); q = (q + 1) & 3; } else if (w === "up") { put("up"); l += 0.1; } else if (w === "down") { l -= 0.1; put("down", q + 2); } else if (w === "flat") put("run");
    else if (w === "WIDE") { const at = (i, f) => { const [a, b] = turn(q, i * U, -f * U); return [X + a, Z + b]; }, G = [["corner", 1], ["open", 0], ["corner", 2], ["side", 0], ["diamond", 0], ["side", 2], ["side", 0], ["bumpy", 0], ["side", 2], ["side", 0], ["hole", 0], ["side", 2], ["corner", 0], ["side", 3], ["corner", 3]]; G.forEach(([k, r], i) => put(k, q + r, ...at(i % 3 - 1, Math.floor(i / 3)))); T.wide = true; }
    else put(w);
  }
  const cup = T.find(t => TILES[t.k].cup), mill = T.find(t => t.k === "mill") ?? null, S = [];
  for (const t of T) for (const [a, b, c, d] of TILES[t.k].w) { const [x0, z0] = turn(t.q, a * U, b * U), [x1, z1] = turn(t.q, c * U, d * U); S.push([t.x + x0, t.z + z0, t.x + x1, t.z + z1]); }
  if (T.wide) for (const [a, c] of [[-0.5, -W], [W, 0.5]]) { const t = T.find(o => o.k === "open"), [x0, z0] = turn(q, a * U, 0.5 * U), [x1, z1] = turn(q, c * U, 0.5 * U); S.push([t.x + x0, t.z + z0, t.x + x1, t.z + z1]); }
  return { n, name, par, T, S, mill, q: q0, tee: [T[0].x, T[0].z], cup: [cup.x, cup.z], at: new Map(T.map(t => [`${round((t.x - CX) / U * 2)},${round((t.z - CZ) / U * 2)}`, t])) };
}
export const HOLES = PLAN.map(lay), PAR = HOLES.reduce((a, h) => a + h.par, 0);
/** What stands there: [model, x, z, turn, color, lift]. */
export const COURSE = HOLES.flatMap(h => h.T.map(t => [TILES[t.k].m + (t.k === "mill" ? "" : ""), t.x, t.z, (t.q + (TILES[t.k].turn ?? 0)) & 3, null, 0.02 + t.l * U]));
/** The tile under a spot, and where on it you are. */
export function under(h, x, z) { for (const t of h.T) { const dx = x - t.x, dz = z - t.z; if (abs(dx) <= U / 2 + 1e-6 && abs(dz) <= U / 2 + 1e-6) { const [a, b] = turn((4 - t.q) & 3, dx, dz); return [t, a / U, b / U]; } } return null; }
/** How high the grass is there, counted from the ground the course stands on. */
export const rise = (h, x, z) => { const u = under(h, x, z); if (!u) return 0; const f = TILES[u[0].k].h; return 0.02 + (TURF + u[0].l + (f ? f(u[1], u[2]) : 0)) * U; };
/** Is a blade of the mill down in the doorway? w: the clock the mill turns by, in seconds. */
export const shut = w => { const a = ((w * SPIN) % (PI / 2) + PI / 2) % (PI / 2); return abs(a - PI / 4) > PI / 4 - 0.2; };
/** Rolls a ball. v: { a: which way, p: how hard, 0 to 1 }, w: the mill's clock. Ends { x, z, in, out, hits, t }. */
export function putt(h, from, v, w = 0, each = null) {
  const dt = 1 / 240, sp = 0.35 + max(0, min(1, v.p)) * TOP, E = 0.01 * 1; let x = from[0], z = from[1], vx = -sin(v.a) * sp, vz = -cos(v.a) * sp, n = 0; const hits = []; let last = -99;
  const mx = h.mill && turn(h.mill.q, 0, 0.45 * U), side = h.mill && turn(h.mill.q, 1, 0);
  for (; n < 240 * 14; n++) {
    const g = rise(h, x, z), e = 0.05, gx = (rise(h, x + e, z) - rise(h, x - e, z)) / (2 * e), gz = (rise(h, x, z + e) - rise(h, x, z - e)) / (2 * e), steep = hypot(gx, gz) < 1.2, s = hypot(vx, vz); void g; void E;
    if (steep) { vx -= gx * 7 * dt; vz -= gz * 7 * dt; } const s2 = hypot(vx, vz), slow = (1.15 + s2 * 0.12) * dt; if (s2 <= slow && (!steep || hypot(gx, gz) < 0.12)) return { x, z, in: false, out: false, hits, t: n * dt }; const k = max(0, s2 - slow) / (s2 || 1); vx *= k; vz *= k; x += vx * dt; z += vz * dt;
    for (let r = 0; r < 2; r++) for (const [ax, az, bx, bz] of h.S) { const lx = bx - ax, lz = bz - az, t = max(0, min(1, ((x - ax) * lx + (z - az) * lz) / (lx * lx + lz * lz))), dx = x - ax - lx * t, dz = z - az - lz * t, d = hypot(dx, dz); if (d >= BALL || d < 1e-9) continue; const nx = dx / d, nz = dz / d, o = vx * nx + vz * nz; x += nx * (BALL - d); z += nz * (BALL - d); if (o < 0) { vx -= nx * o * 1.72; vz -= nz * o * 1.72; if (n - last > 8 && -o > 0.25) { hits.push([n, -o]); last = n; } } }
    if (h.mill) { const dx = x - h.mill.x - mx[0], dz = z - h.mill.z - mx[1], [a, b] = turn((4 - h.mill.q) & 3, dx, dz); if (abs(a) < 0.2 * U && abs(b) < BALL + 0.05 && shut(w + n * dt)) { const [ox, oz] = turn(h.mill.q, 0, b >= 0 ? 1 : -1), o = vx * ox + vz * oz; x += ox * (BALL + 0.05 - abs(b)); z += oz * (BALL + 0.05 - abs(b)); if (o < 0) { vx -= ox * o * 1.6; vz -= oz * o * 1.6; hits.push([n, 2.5]); } } void side; }
    const c = hypot(x - h.cup[0], z - h.cup[1]), now = hypot(vx, vz); if (c < CUP && now < 3.6 - c * 5) return { x: h.cup[0], z: h.cup[1], in: true, out: false, hits, t: n * dt }; if (c < CUP && now >= 3.6 - c * 5) { vx *= 0.985; vz *= 0.985; }
    const u = under(h, x, z); if (!u || TILES[u[0].k].pit?.(u[1], u[2])) return { x, z, in: false, out: true, pit: Boolean(u), hits, t: n * dt }; if (each) each(x, z, n);
  }
  return { x, z, in: false, out: false, hits, t: n * dt };
}
/** What a score's called. */
export const callIt = (n, par) => (n === 1 ? "Hole in one!" : { "-3": "Albatross!", "-2": "Eagle!", "-1": "Birdie!", 0: "Par", 1: "Bogey", 2: "Double bogey" }[n - par] ?? `${n} putts`);
export const against = (n, par) => (n === par ? "even" : n > par ? `+${n - par}` : String(n - par));
