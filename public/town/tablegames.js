// The rules and the physics of every table game. The server decides with this and the browser replays with it,
// so it sticks to plain arithmetic: the same shot ends up the same way everywhere.
export const GAMES = {
  pool: { name: "Pool", seats: 2, model: "pooltbl", turn: 60_000, join: "Play pool", how: "Pot all of yours, solids or stripes, then the 8. Hitting theirs first or potting the white is a foul." },
  bowl: { name: "Bowling", seats: 4, model: "lane", turn: 45_000, join: "Go bowling", how: "Five frames, two balls each. Strikes and spares count what you knock down next." },
  darts: { name: "Darts", seats: 4, model: "dartboard", turn: 45_000, join: "Throw darts", how: "Start at 301 and get to exactly zero. Three darts a turn. Go under and the turn doesn't count." },
  four: { name: "Four in a row", seats: 2, model: "fourgame", turn: 45_000, join: "Play four in a row", how: "Drop your discs. First to line up four wins, any direction." },
  checkers: { name: "Checkers", seats: 2, model: "checktable", turn: 60_000, join: "Play checkers", how: "Move diagonally, jump over theirs to take them. If you can jump, you have to. Reach the far side for a king." }
};
export const PAY = { person: 15, house: 4, most: 10 };

// ---------- pool ----------
export const POOL = { x: 1.2, z: 0.6, r: 0.036, y: 0.868, top: 6.2, dt: 1 / 300, roll: 0.62, ball: 0.95, rail: 0.76 };
export const POCKETS = [[-1.225, -0.625], [0, -0.645], [1.225, -0.625], [-1.225, 0.625], [0, 0.645], [1.225, 0.625]];
export const kindOf = n => (n === 0 ? "cue" : n === 8 ? "eight" : n < 8 ? "solid" : "stripe");
/** Sixteen balls: [x, z] each, or null once it's down. The white is number 0. */
export function rackPool(rand = Math.random) {
  const B = Array(16).fill(null), d = POOL.r * 2 + 0.0006, h = d * 0.8660254, spots = []; for (let a = 0; a < 5; a++) for (let b = 0; b <= a; b++) spots.push([0.6 + a * h, (b - a / 2) * d]);
  const rest = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15]; for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const solid = rest.findIndex(n => n < 8), [s] = rest.splice(solid, 1), stripe = rest.findIndex(n => n > 8), [t] = rest.splice(stripe, 1); // one of each in the back corners
  spots.forEach((p, i) => { B[i === 4 ? 8 : i === 10 ? s : i === 14 ? t : rest.pop()] = p; }); B[0] = [-0.6, 0]; return B;
}
/** Runs a shot. dx, dz is the way it goes, power 0 to 1, spin -1 (back) to 1 (forward). onStep sees every step; it gives back what happened. */
export function poolSim(balls, { dx, dz, power, spin = 0 }, onStep = null, maxS = 14) {
  const { x: X, z: Z, r: R, dt } = POOL, L = Math.sqrt(dx * dx + dz * dz) || 1, v0 = POOL.top * Math.max(0.03, Math.min(1, power)), b = balls.map(p => p && { x: p[0], z: p[1], vx: 0, vz: 0 }), down = [], hits = []; let first = null, rails = 0, t = 0, n = 0; const c = b[0]; if (!c) return { balls, down, first, rails, t }; c.vx = dx / L * v0; c.vz = dz / L * v0; let sp = Math.max(-1, Math.min(1, spin));
  const D2 = 4 * R * R, most = Math.round(maxS / dt);
  for (; n < most; n++) {
    let moving = false; t += dt;
    for (let i = 0; i < 16; i++) { const q = b[i]; if (!q) continue; const v = Math.sqrt(q.vx * q.vx + q.vz * q.vz); if (v < 0.012) { q.vx = q.vz = 0; continue; } moving = true; const k = Math.max(0, v - POOL.roll * dt * (0.55 + v * 0.12)) / v; q.vx *= k; q.vz *= k; q.x += q.vx * dt; q.z += q.vz * dt; }
    if (!moving) break;
    for (let i = 0; i < 16; i++) { const p = b[i]; if (!p) continue; for (let j = i + 1; j < 16; j++) { const q = b[j]; if (!q) continue; const ax = q.x - p.x, az = q.z - p.z, d2 = ax * ax + az * az; if (d2 >= D2 || d2 === 0) continue; const d = Math.sqrt(d2), nx = ax / d, nz = az / d, push = (2 * R - d) / 2; p.x -= nx * push; p.z -= nz * push; q.x += nx * push; q.z += nz * push; const rel = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz; if (rel <= 0) continue; const ivx = p.vx, ivz = p.vz, J = rel * (1 + POOL.ball) / 2; p.vx -= J * nx; p.vz -= J * nz; q.vx += J * nx; q.vz += J * nz; hits.push([n, rel, 0]); if (i === 0 && first === null) { first = j; const s = sp * 0.42; p.vx += ivx * s; p.vz += ivz * s; sp = 0; } } }
    for (let i = 0; i < 16; i++) { const q = b[i]; if (!q) continue; let gone = false; for (let k = 0; k < 6; k++) { const px = q.x - POCKETS[k][0], pz = q.z - POCKETS[k][1], rr = k % 3 === 1 ? 0.066 : 0.078; if (px * px + pz * pz < rr * rr) { gone = true; down.push(i); hits.push([n, 1, 2, i, k]); b[i] = null; break; } } if (gone) continue;
      const side = Math.abs(q.x) < 0.062, end = Math.abs(q.x) > X - 0.07, corner = Math.abs(q.z) > Z - 0.07; if (Math.abs(q.z) > Z - R && !side && !end) { if (q.z * q.vz > 0) { q.vz *= -POOL.rail; q.vx *= 0.96; rails++; hits.push([n, Math.abs(q.vz), 1]); } q.z = q.z > 0 ? Z - R : R - Z; } if (Math.abs(q.x) > X - R && !corner) { if (q.x * q.vx > 0) { q.vx *= -POOL.rail; q.vz *= 0.96; rails++; hits.push([n, Math.abs(q.vx), 1]); } q.x = q.x > 0 ? X - R : R - X; }
      if (Math.abs(q.x) > X + 0.05 || Math.abs(q.z) > Z + 0.07) { down.push(i); hits.push([n, 1, 2, i, 0]); b[i] = null; } }
    if (onStep && onStep(b, n, t) === false) break;
  }
  return { balls: b.map(q => q && [q.x, q.z]), down, first, rails, t, hits };
}
export const freeSpot = (B, x, z, skip = 0) => Math.abs(x) <= POOL.x - POOL.r && Math.abs(z) <= POOL.z - POOL.r && B.every((p, i) => !p || i === skip || (p[0] - x) ** 2 + (p[1] - z) ** 2 > 4.05 * POOL.r * POOL.r);
export const newPool = rand => ({ B: rackPool(rand), of: [null, null], hand: true, broke: false });
/** What a finished shot means. Returns { keep, foul, win, say } and changes the game. who is 0 or 1. */
export function poolRule(g, who, r) {
  const own = g.of[who], left = k => r.balls.some((p, i) => p && kindOf(i) === k), hadLeft = own && g.B.some((p, i) => p && kindOf(i) === own), first = r.first === null ? null : kindOf(r.first), white = r.down.includes(0), eight = r.down.includes(8); let foul = null, keep = false, win = null;
  if (white) foul = "The white went down"; else if (first === null) foul = "Didn't hit anything"; else if (own && first !== own && !(first === "eight" && !hadLeft)) foul = first === "eight" ? "Hit the 8 first" : `Hit a ${first} first`; else if (!own && first === "eight" && g.broke) foul = "Hit the 8 first";
  g.B = r.balls; if (eight) { if (!g.broke) { g.B[8] = [0.6, 0]; if (!freeSpot(g.B, 0.6, 0, 8)) for (let x = 0.62; x < 1.1; x += 0.02) if (freeSpot(g.B, x, 0, 8)) { g.B[8] = [x, 0]; break; } } else { win = own && !hadLeft && !foul ? who : 1 - who; g.broke = true; return { keep: false, foul, win, say: win === who ? "potted the 8 and won" : "potted the 8 too early" }; } }
  const mine = r.down.filter(i => i !== 0 && i !== 8); if (!own && g.broke && !foul && mine.length) { const k = kindOf(mine[0]); g.of[who] = k; g.of[1 - who] = k === "solid" ? "stripe" : "solid"; } const now = g.of[who]; keep = !foul && mine.some(i => !now || kindOf(i) === now); g.broke = true; g.hand = Boolean(foul); if (white) g.B[0] = null;
  return { keep, foul, win, say: foul ?? (mine.length ? `potted ${mine.length === 1 ? `the ${mine[0]}` : `${mine.length} balls`}` : "") };
}
/** Where the white goes when it's been down: as close to its spot as it fits. */
export function backOn(B) { for (let r = 0; r < 0.6; r += 0.03) for (let a = 0; a < 12; a++) { const x = -0.6 + r * [1, .87, .5, 0, -.5, -.87, -1, -.87, -.5, 0, .5, .87][a], z = r * [0, .5, .87, 1, .87, .5, 0, -.5, -.87, -1, -.87, -.5][a]; if (freeSpot(B, x, z)) return [x, z]; } return [-0.6, 0]; }
/** The house picks a shot: tries the good looking ones out first. skill 0 to 1. */
export function poolBot(g, who, skill = 0.7, rand = Math.random) {
  const B = g.B.slice(); if (!B[0]) B[0] = backOn(B); const own = g.of[who], left = own ? B.some((p, i) => p && kindOf(i) === own) : true, want = i => i !== 0 && B[i] && (left ? (own ? kindOf(i) === own : i !== 8) : i === 8), R2 = POOL.r * 2, c = B[0], L = [];
  if (!g.broke) return { at: B[0], dx: 1, dz: (rand() - 0.5) * 0.03, power: 0.92 + rand() * 0.08, spin: 0 };
  for (let i = 1; i < 16; i++) if (want(i)) for (const [px, pz] of POCKETS) { const o = B[i], tx = px * 0.985 - o[0], tz = pz * 0.97 - o[1], tl = Math.sqrt(tx * tx + tz * tz) || 1, gx = o[0] - tx / tl * R2, gz = o[1] - tz / tl * R2, sx = gx - c[0], sz = gz - c[1], sl = Math.sqrt(sx * sx + sz * sz) || 1, cut = (sx * tx + sz * tz) / (sl * tl); if (cut < 0.2) continue; const clear = (ax, az, bx, bz, skip) => B.every((p, k) => { if (!p || skip.includes(k)) return true; const ux = bx - ax, uz = bz - az, ll = ux * ux + uz * uz, t = Math.max(0, Math.min(1, ((p[0] - ax) * ux + (p[1] - az) * uz) / ll)), ex = ax + ux * t - p[0], ez = az + uz * t - p[1]; return ex * ex + ez * ez > R2 * R2 * 0.96; }); const ok = (clear(c[0], c[1], gx, gz, [0, i]) ? 1 : 0) + (clear(o[0], o[1], px * 0.95, pz * 0.93, [0, i]) ? 1 : 0); L.push({ dx: sx / sl, dz: sz / sl, power: Math.min(0.95, (0.16 + tl * 0.17 + sl * 0.11) / Math.max(0.35, cut)), s: ok * 3 + cut * 2 - tl * 0.6 - sl * 0.3 }); }
  L.sort((a, b) => b.s - a.s); let best = null, bs = -9; for (const q of L.slice(0, 7)) { const r = poolSim(B, q), h = { B: B.slice(), of: [...g.of], broke: g.broke }, z = poolRule(h, who, r), v = (z.win === who ? 9 : z.win !== null ? -9 : 0) + (z.keep ? 3 : 0) - (z.foul ? 3 : 0); if (v > bs) { bs = v; best = q; } }
  if (!best) { const o = B.findIndex((p, i) => want(i)), p = B[o] ?? [0.5, 0]; best = { dx: p[0] - c[0], dz: p[1] - c[1], power: 0.45 }; } const L2 = Math.sqrt(best.dx ** 2 + best.dz ** 2) || 1, off = (rand() + rand() - 1) * (1 - skill) * 0.075, dx = best.dx / L2, dz = best.dz / L2; return { at: B[0], dx: dx - dz * off, dz: dz + dx * off, power: best.power * (1 + (rand() - 0.5) * 0.12), spin: 0 };
}

// ---------- bowling ----------
export const LANE = { w: 0.53, len: 13, r: 0.115, pin: 0.062, gap: 0.31, dt: 1 / 240, frames: 5, top: 11 };
/** Ten pins: [x, distance from the line]. */
export const PINS = (() => { const L = [], h = LANE.gap * 0.866; for (let a = 0; a < 4; a++) for (let b = 0; b <= a; b++) L.push([(b - a / 2) * LANE.gap, LANE.len + a * h]); return L; })();
/** Rolls a ball. x is where you let go, aim how far it drifts by the pins, power 0 to 1, hook -1 to 1. up says which pins stand. */
export function bowlSim(up, { x, aim, power, hook = 0 }, onStep = null) {
  const { dt, r: R, pin: P, w: W } = LANE, v = 5.4 + Math.max(0, Math.min(1, power)) * (LANE.top - 5.4), ball = { x: Math.max(-W + R, Math.min(W - R, x)), z: 0, vx: aim * v / LANE.len, vz: v, gut: false }, pins = PINS.map((p, i) => (up[i] ? { x: p[0], z: p[1], vx: 0, vz: 0, down: 0, on: true } : { on: false })), hits = []; let t = 0, n = 0;
  for (; n < 240 * 7; n++) {
    t += dt; if (!ball.gut) { const k = Math.max(0, Math.min(1, (ball.z / LANE.len - 0.35) / 0.5)); ball.vx += hook * 1.15 * k * dt; if (Math.abs(ball.x) > W) { ball.gut = true; ball.x = ball.x > 0 ? W + 0.13 : -W - 0.13; ball.vx = 0; hits.push([n, 1, 2]); } } ball.x += ball.vx * dt; ball.z += ball.vz * dt; let moving = ball.z < LANE.len + 1.7;
    for (const p of pins) { if (!p.on) continue; const s = Math.sqrt(p.vx * p.vx + p.vz * p.vz); if (p.down) p.down += dt; if (s < 0.05) { p.vx = p.vz = 0; continue; } moving = true; const k = Math.max(0, s - 2.6 * dt) / s; p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.z += p.vz * dt; if (Math.abs(p.x) > W + 0.24) { p.x = p.x > 0 ? W + 0.24 : -W - 0.24; p.vx *= -0.45; } if (p.z > LANE.len + 1.5) { p.z = LANE.len + 1.5; p.vz *= -0.35; } }
    if (!ball.gut) for (const p of pins) { if (!p.on) continue; const ax = p.x - ball.x, az = p.z - ball.z, d = Math.sqrt(ax * ax + az * az), D = R + P; if (d >= D || d === 0) continue; const nx = ax / d, nz = az / d, rel = (ball.vx - p.vx) * nx + (ball.vz - p.vz) * nz; p.x += nx * (D - d); p.z += nz * (D - d); if (rel <= 0) continue; const J = rel * 1.55 / (1 / 6.4 + 1 / 1.55); ball.vx -= J / 6.4 * nx; ball.vz -= J / 6.4 * nz; p.vx += J / 1.55 * nx; p.vz += J / 1.55 * nz; if (!p.down) p.down = dt; hits.push([n, rel, 0]); }
    for (let i = 0; i < 10; i++) { const p = pins[i]; if (!p.on) continue; for (let j = i + 1; j < 10; j++) { const q = pins[j]; if (!q.on) continue; const D = (p.down > 0.07 ? P * 1.75 : P) + (q.down > 0.07 ? P * 1.75 : P), ax = q.x - p.x, az = q.z - p.z, d2 = ax * ax + az * az; if (d2 >= D * D || d2 === 0) continue; const d = Math.sqrt(d2), nx = ax / d, nz = az / d, rel = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz; if (rel <= 0) continue; const J = rel * 0.82; p.vx -= J * nx; p.vz -= J * nz; q.vx += J * nx; q.vz += J * nz; if (rel > 0.42) { if (!p.down) p.down = dt; if (!q.down) q.down = dt; hits.push([n, rel, 1]); } } }
    if (onStep) onStep(ball, pins, n, t); if (!moving) break;
  }
  return { up: pins.map((p, i) => Boolean(up[i] && p.on && !p.down)), n: pins.filter((p, i) => up[i] && p.down).length, t, gut: ball.gut, hits };
}
/** Points per frame, null while it's still waiting on the next balls. rolls is a list per frame. */
export function bowlScore(rolls) {
  const flat = rolls.flat(), out = []; let at = 0, sum = 0; for (let f = 0; f < LANE.frames; f++) { const R = rolls[f] ?? [], last = f === LANE.frames - 1; let s = null; if (last) { const need = R[0] === 10 || R[0] + R[1] === 10 ? 3 : 2; if (R.length >= need) s = R.reduce((a, b) => a + b, 0); } else if (R[0] === 10) { if (flat.length >= at + 3) s = 10 + flat[at + 1] + flat[at + 2]; } else if (R.length === 2) { if (R[0] + R[1] === 10) { if (flat.length >= at + 3) s = 10 + flat[at + 2]; } else s = R[0] + R[1]; } at += R.length; if (s === null) { out.push(null); continue; } sum += s; out.push(sum); } return out;
}
export const bowlTotal = rolls => { const L = bowlScore(rolls).filter(v => v !== null), open = rolls.flat().reduce((a, b) => a + b, 0); return L.length === LANE.frames ? L.at(-1) : Math.max(L.at(-1) ?? 0, open); };
/** Whether somebody's frame is over, and whether the pins go back up. */
export const frameDone = (R, last) => (last ? R.length >= (R[0] === 10 || (R[0] ?? 0) + (R[1] ?? 0) === 10 ? 3 : 2) : R[0] === 10 || R.length >= 2);
export const newBowl = n => ({ rolls: Array.from({ length: n }, () => []), up: Array(10).fill(true) });

// ---------- darts ----------
export const BOARD = { r: 0.17, ring: { bull: 0.0065, ring25: 0.016, t0: 0.099, t1: 0.107, d0: 0.162, d1: 0.17 }, order: [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5] };
/** What a dart is worth: x to the right, y up, from the middle, in meters. */
export function dartAt(x, y) { const d = Math.sqrt(x * x + y * y), Q = BOARD.ring; if (d <= Q.bull) return { n: 50, name: "Bullseye" }; if (d <= Q.ring25) return { n: 25, name: "25" }; if (d > Q.d1) return { n: 0, name: "Miss" }; const a = (Math.atan2(x, y) / (Math.PI * 2) * 20 + 20.5) % 20, s = BOARD.order[Math.floor(a)]; if (d >= Q.d0) return { n: s * 2, name: `Double ${s}` }; if (d >= Q.t0 && d <= Q.t1) return { n: s * 3, name: `Triple ${s}` }; return { n: s, name: String(s) }; }
export const newDarts = n => ({ left: Array(n).fill(301), from: 301, thrown: [] });
/** Where to aim for a number: the triple, the double or the wide bit. */
export const dartSpot = (s, m = 1) => { if (s === 50 || s === 25) return [0, 0]; const a = BOARD.order.indexOf(s) / 20 * Math.PI * 2, d = m === 3 ? 0.103 : m === 2 ? 0.166 : 0.13; return [Math.sin(a) * d, Math.cos(a) * d]; };
export function dartBot(left, skill, rand = Math.random) { let at = dartSpot(20, 3); if (left <= 60) { if (left <= 20) at = dartSpot(left); else if (left % 2 === 0 && left <= 40) at = dartSpot(left / 2, 2); else if (left % 3 === 0) at = dartSpot(left / 3, 3); else if (left === 50) at = [0, 0]; else at = dartSpot(Math.min(20, left - 20)); } const w = 0.052 * (1.25 - skill), g = () => (rand() + rand() + rand() - 1.5) * w; return [at[0] + g(), at[1] + g()]; }

// ---------- four in a row ----------
export const newFour = () => ({ C: Array.from({ length: 7 }, () => []) });
export function fourWin(C) { const at = (x, y) => C[x]?.[y]; for (let x = 0; x < 7; x++) for (let y = 0; y < 6; y++) { const v = at(x, y); if (v === undefined) continue; for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const L = [0, 1, 2, 3].map(i => [x + a * i, y + b * i]); if (L.every(([p, q]) => at(p, q) === v)) return { who: v, L }; } } return C.every(c => c.length === 6) ? { who: null, L: [] } : null; }
const lines = (() => { const L = []; for (let x = 0; x < 7; x++) for (let y = 0; y < 6; y++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) if (x + a * 3 < 7 && y + b * 3 < 6 && y + b * 3 >= 0) L.push([0, 1, 2, 3].map(i => [x + a * i, y + b * i])); return L; })();
export function fourBot(C, who, depth = 5, rand = Math.random) {
  const B = C.map(c => c.slice()), worth = () => { let s = 0; for (const L of lines) { let a = 0, b = 0; for (const [x, y] of L) { const v = B[x][y]; if (v === who) a++; else if (v === 1 - who) b++; } if (a && !b) s += [0, 1, 6, 30, 9000][a]; else if (b && !a) s -= [0, 1, 6, 34, 9000][b]; } return s; };
  const go = (d, me, lo, hi) => { const w = worth(); if (Math.abs(w) > 6000 || !d) return w; let best = me ? -1e9 : 1e9, any = false; for (const x of [3, 2, 4, 1, 5, 0, 6]) { if (B[x].length >= 6) continue; any = true; B[x].push(me ? who : 1 - who); const v = go(d - 1, !me, lo, hi) * 0.99; B[x].pop(); if (me) { best = Math.max(best, v); lo = Math.max(lo, v); } else { best = Math.min(best, v); hi = Math.min(hi, v); } if (lo >= hi) break; } return any ? best : 0; };
  let best = -1e12, at = 3; for (const x of [3, 2, 4, 1, 5, 0, 6]) { if (B[x].length >= 6) continue; B[x].push(who); const v = go(depth - 1, false, -1e9, 1e9) + rand() * 2; B[x].pop(); if (v > best) { best = v; at = x; } } return at;
}

// ---------- checkers ----------
// 64 squares, row 0 at the first player's side. A piece is 1 or 2 (player), +2 for a king. Only dark squares: (x + y) odd.
export const newCheckers = () => ({ S: Array.from({ length: 64 }, (_, i) => { const x = i % 8, y = i >> 3; return (x + y) % 2 ? (y < 3 ? 1 : y > 4 ? 2 : 0) : 0; }), still: 0, chain: null });
const sideOf = v => (v ? (v - 1) % 2 : -1);
/** Every move a player has: { from, to, over }. If any of them takes something, only those count. */
export function checkMoves(S, who, chain = null) { const out = [], take = []; for (let i = 0; i < 64; i++) { const v = S[i]; if (!v || sideOf(v) !== who || (chain !== null && chain !== i)) continue; const x = i % 8, y = i >> 3; for (const dy of v > 2 ? [1, -1] : [who === 0 ? 1 : -1]) for (const dx of [-1, 1]) { const a = x + dx, b = y + dy; if (a < 0 || a > 7 || b < 0 || b > 7) continue; const j = b * 8 + a; if (!S[j]) { if (chain === null) out.push({ from: i, to: j, over: null }); } else if (sideOf(S[j]) !== who) { const c = x + dx * 2, d = y + dy * 2; if (c >= 0 && c < 8 && d >= 0 && d < 8 && !S[d * 8 + c]) take.push({ from: i, to: d * 8 + c, over: j }); } } } return take.length ? take : out; }
/** Makes a move. Says whether the same piece has to go again. */
export function checkDo(S, m, who) { let v = S[m.from]; S[m.from] = 0; if (m.over !== null) S[m.over] = 0; let crowned = false; const y = m.to >> 3; if (v < 3 && y === (who === 0 ? 7 : 0)) { v += 2; crowned = true; } S[m.to] = v; const again = m.over !== null && !crowned && checkMoves(S, who, m.to).some(q => q.over !== null); return { again, crowned }; }
export function checkBot(S, who, chain = null, depth = 5, rand = Math.random) {
  const val = B => { let s = 0; for (let i = 0; i < 64; i++) { const v = B[i]; if (!v) continue; const y = i >> 3, w = v > 2 ? 17 : 10 + (sideOf(v) === 0 ? y : 7 - y) * 0.35 + (i % 8 === 0 || i % 8 === 7 ? 0.4 : 0); s += sideOf(v) === who ? w : -w; } return s; };
  const go = (B, me, d, lo, hi, ch) => { const w = me ? who : 1 - who, L = checkMoves(B, w, ch); if (!L.length) return me ? -500 - d : 500 + d; if (d <= 0 && L[0].over === null) return val(B); if (d < -4) return val(B); let best = me ? -1e9 : 1e9; for (const m of L) { const C = B.slice(), { again } = checkDo(C, m, w), v = again ? go(C, me, d, lo, hi, m.to) : go(C, !me, d - 1, lo, hi, null); if (me) { best = Math.max(best, v); lo = Math.max(lo, v); } else { best = Math.min(best, v); hi = Math.min(hi, v); } if (lo >= hi) break; } return best; };
  let best = -1e12, at = null; for (const m of checkMoves(S, who, chain)) { const C = S.slice(), { again } = checkDo(C, m, who), v = (again ? go(C, true, depth, -1e9, 1e9, m.to) : go(C, false, depth - 1, -1e9, 1e9, null)) + rand() * 0.5; if (v > best) { best = v; at = m; } } return at;
}
