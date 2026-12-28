// Voxel Strike: the live side of the Arcade's shooter. Each match runs here at 30 updates a second over a WebSocket.
// Players move on their own screens and tell us where they are (we check it's possible); every shot is decided here,
// against where everyone was at the moment the shooter saw them (we keep a second of history for that).
import { careful } from "./careful.js";
import { WebSocketServer } from "ws";
import { makeWorld, hitboxes, rayBox, raySphere, falloff, dirFrom, WEAPONS, WEAPON_LIST, MAPS, MAP_LIST, SX, SY, SZ, B, breakCells, REGROW_MS, CAP_R, CAP_MS, KILL_PTS, P, TICK, MATCH_MS, MODES, MODE_LIST, gunFor, RESPAWN_MS, SHIELD_MS, MAX_HP } from "../public/activity/fpsworld.js";

// one collision world per map, built once; matches take turns between the maps, newest first
// (each match gets its own copy of the map, since walls can be shot down)
const worldFor = id => makeWorld(id);
let mapTurn = 0;
const solo = m => Boolean(MODES[m.mode].solo), friends = (m, a, b) => a === b || (!solo(m) && a.team === b.team);
// kills that count toward the goal: in Gun Game a blade can take one back
const mark = (m, f) => (m.mode === "gun" ? f.level : f.kills);
const arm = (m, f) => { const w = gunFor(m.mode, f.level); if (w && f.weapon !== w) { f.weapon = w; f.ammo[w] = WEAPONS[w].mag; f.reloadUntil = 0; f.nextShot = 0; } return w; };
const matches = new Map(); // match id -> match
const HISTORY_MS = 1000, INTERP_MS = 100, REGEN_DELAY = 5000, REGEN = 18, LEAD_MS = 3500, VOTE_MS = 18_000;
const BOT_NAMES = ["Byte", "Pixel", "Glitch", "Nova", "Vector", "Rook", "Echo", "Blitz"];
const COLORS = ["#4dd8ff", "#ff5fd2", "#fbbf24", "#3ddc97", "#8b6cff", "#fb7185", "#f97316", "#a3e635"];

function newMatch({ players, rand, now, onEnd }) {
  const id = Math.floor(rand() * 2 ** 40).toString(36);
  // a match opens with a short map vote; the clock starts once the map is picked
  const m = { id, voteEnd: now + VOTE_MS, votes: new Map(), modeVotes: new Map(), mode: "dom", startAt: now + VOTE_MS + LEAD_MS, endAt: now + VOTE_MS + LEAD_MS + MATCH_MS, over: false, players: new Map(), feed: [], events: [], rand, onEnd, timer: null, seq: 0, score: { blue: 0, red: 0 }, map: null, def: null, points: [], walls: [], wallAt: new Map(),
    pointAcc: 0 };

  // red vs blue: people are split first, then bots even the teams out
  const people = players.filter(p => !p.bot), bots = players.filter(p => p.bot);
  people.forEach((p, i) => m.players.set(p.id, fighter(m, p, i, i % 2 ? "red" : "blue")));
  bots.forEach((p, i) => { const blue = [...m.players.values()].filter(f => f.team === "blue").length, red = m.players.size - blue; m.players.set(p.id, fighter(m, p, people.length + i, blue <= red ? "blue" : "red")); });
  // a match with nobody to vote (all bots) skips straight to a map
  if (![...m.players.values()].some(f => !f.bot)) pickMap(m, now);
  matches.set(id, m);
  m.timer = setInterval(() => { try { tick(m, Date.now()); } catch (e) { console.error("[fps]", e); } }, 1000 / TICK); m.timer.unref?.();
  return m;
}
/** The vote is over: the most-voted map wins (ties drawn at random, no votes: the maps take turns), then everyone spawns. */
function pickMap(m, now) {
  const count = new Map(); for (const v of m.votes.values()) count.set(v, (count.get(v) ?? 0) + 1);
  const best = Math.max(0, ...count.values()), top = [...count].filter(([, n]) => n === best && n > 0).map(([k]) => k);
  m.map = top.length ? top[Math.floor(m.rand() * top.length)] : MAP_LIST[(mapTurn = (mapTurn + 1) % MAP_LIST.length)];
  // the map, and its capture points: who owns each, and how far the team standing on it has got (-1 all blue ... 1 all red)
  // the way to play is voted on too; nobody voting means Domination
  const mc = new Map(); for (const v of m.modeVotes.values()) mc.set(v, (mc.get(v) ?? 0) + 1);
  const mb = Math.max(0, ...mc.values()), mt = [...mc].filter(([, n]) => n === mb && n > 0).map(([k]) => k); if (mt.length) m.mode = mt[Math.floor(m.rand() * mt.length)];
  m.goal = MODES[m.mode].goal;
  m.def = MAPS[m.map]; m.world = worldFor(m.map); m.points = (m.mode === "dom" ? m.def.points : []).map(p => ({ ...p, owner: null, cap: 0 }));
  // breakable walls: their health, and which wall each of their blocks belongs to
  m.walls = (m.def.breakables ?? []).map(w => ({ ...w, max: w.hp, down: false, upAt: 0 })); m.wallAt = new Map();
  for (const w of m.walls) for (const [x, y, z] of breakCells(w)) m.wallAt.set(`${x},${y},${z}`, w);
  m.startAt = now + LEAD_MS; m.endAt = m.startAt + MATCH_MS;
  for (const f of m.players.values()) spawn(m, f, m.startAt - 1000);
  emit(m, { e: "map", map: m.map });
}
function fighter(m, p, i, team) {
  return { id: p.id, name: p.name, avatar: p.avatar ?? null, bot: Boolean(p.bot), skill: p.skill ?? 0.55, color: COLORS[i % COLORS.length], team, coins: 0, skin: Math.floor(m.rand() * 1e6), chatAt: 0,
    x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, crouch: false, ground: true, hp: MAX_HP, alive: false, respawnAt: 0, shieldUntil: 0, lastHurt: 0,
    weapon: "rifle", ammo: Object.fromEntries(WEAPON_LIST.map(w => [w, WEAPONS[w].mag])), reloadUntil: 0, nextShot: 0, kills: 0, level: 0, deaths: 0, streak: 0, best: 0, headshots: 0,
    hist: [], sock: null, rtt: 80, seen: 0, ai: { target: null, goal: null, react: 0, strafe: 1, strafeAt: 0, stuck: 0, path: null, pathTo: null, repath: 0, burst: 0 } };
}
// spawn somewhere far from everyone else
function spawn(m, f, at) {
  const others = [...m.players.values()].filter(o => o.alive && !friends(m, o, f));
  let best = m.def.spawns[0], bestD = -1;
  for (const s of (solo(m) ? null : m.def.teams[f.team]) ?? m.def.spawns) { const d = others.length ? Math.min(...others.map(o => Math.hypot(o.x - s[0], o.z - s[2]))) : m.rand() * 100; if (d + m.rand() * 6 > bestD) { bestD = d; best = s; } }
  Object.assign(f, { x: best[0], y: best[1], z: best[2], vx: 0, vy: 0, vz: 0, yaw: Math.atan2(best[0] - 28, best[2] - 28), pitch: 0, hp: MAX_HP, alive: true, shieldUntil: at + SHIELD_MS, crouch: false, ground: true,
    ammo: Object.fromEntries(WEAPON_LIST.map(w => [w, WEAPONS[w].mag])), reloadUntil: 0, hist: [] });
  arm(m, f);
  emit(m, { e: "spawn", id: f.id, p: [f.x, f.y, f.z] });
}
const emit = (m, ev) => { ev.n = ++m.seq; m.events.push(ev); };
function remember(f, t) { f.hist.push([t, f.x, f.y, f.z, f.crouch ? 1 : 0]); while (f.hist.length && f.hist[0][0] < t - HISTORY_MS) f.hist.shift(); }
function past(f, t) { // where this player was at time t (lag compensation)
  const h = f.hist; if (!h.length) return [f.x, f.y, f.z, f.crouch];
  if (t >= h[h.length - 1][0]) return [f.x, f.y, f.z, f.crouch];
  for (let i = h.length - 1; i > 0; i--) if (h[i - 1][0] <= t) { const a = h[i - 1], b = h[i], k = (t - a[0]) / Math.max(1, b[0] - a[0]); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k, Boolean(k < 0.5 ? a[4] : b[4])]; }
  return [h[0][1], h[0][2], h[0][3], Boolean(h[0][4])];
}

// ---- shooting ----
function fire(m, f, { w, dirs, o }, now) {
  const W = WEAPONS[w]; if (!W || !f.alive || now < m.startAt || m.over) return;
  const only = gunFor(m.mode, f.level); if (only && w !== only) return;
  if (w !== f.weapon) { f.weapon = w; }
  if (now < f.reloadUntil || now < f.nextShot - 25 || f.ammo[w] <= 0) return;
  f.nextShot = now + 60_000 / W.rpm; f.ammo[w]--; f.shieldUntil = 0;
  // the shot starts at the shooter's eye; directions must be close to where they are looking
  const eye = [f.x, f.y + (f.crouch ? P.eyec : P.eye), f.z];
  const look = dirFrom(f.yaw, f.pitch), at = now - Math.min(250, f.rtt / 2 + INTERP_MS);
  const hits = new Map(); let firstEnd = null;
  for (const d0 of (dirs || []).slice(0, W.pellets)) {
    const len = Math.hypot(d0[0], d0[1], d0[2]) || 1, d = [d0[0] / len, d0[1] / len, d0[2] / len];
    if (d[0] * look[0] + d[1] * look[1] + d[2] * look[2] < Math.cos(Math.max(W.spread * 2.5, 0.25))) continue; // not where they're looking
    const ray = m.world.ray(eye[0], eye[1], eye[2], d[0], d[1], d[2], 160), wall = ray.t;
    let best = null;
    for (const t of m.players.values()) {
      if (!t.alive || friends(m, t, f)) continue; // no friendly fire: bullets pass through teammates
      const [x, y, z, c] = f.bot ? [t.x, t.y, t.z, t.crouch] : past(t, at), hb = hitboxes(x, y, z, c);
      const th = raySphere(eye, d, hb.head), tb = rayBox(eye, d, hb.box);
      const hit = th !== null && (tb === null || th <= tb + 0.15) ? { t: th, head: true } : tb !== null ? { t: tb, head: false } : null;
      if (hit && hit.t < wall && hit.t <= (W.range ?? Infinity) && (!best || hit.t < best.t)) best = { ...hit, who: t };
    }
    const end = best ? best.t : wall; if (!firstEnd) firstEnd = end;
    // a shot that stops in a breakable wall chips away at it
    if (!best && ray.block === B.RUIN && wall <= (W.range ?? Infinity)) { const k = [0, 1, 2].map(i => Math.floor(eye[i] + d[i] * (wall + 0.02))).join(","), bw = m.wallAt.get(k); if (bw && !bw.down) { bw.hp -= W.dmg * falloff(W, wall); if (bw.hp <= 0) breakWall(m, bw, d, now); } }
    // bots hit a little softer than people do
    if (best) { const prev = hits.get(best.who) ?? { dmg: 0, head: false }; prev.dmg += W.dmg * (best.head ? W.head : 1) * falloff(W, best.t) * (f.bot && !best.who.bot ? 0.8 : 1); prev.head ||= best.head; hits.set(best.who, prev); }
  }
  emit(m, { e: "shot", id: f.id, w, o: eye.map(v => +v.toFixed(2)), d: (dirs?.[0] ?? look).map(v => +(+v).toFixed(3)), len: +Math.min(firstEnd ?? 60, W.range ?? Infinity).toFixed(1) });
  for (const [t, h] of hits) hurt(m, f, t, Math.round(h.dmg), h.head, w, now);
}
function breakWall(m, w, d, now) {
  w.down = true; w.hp = 0; w.upAt = now + REGROW_MS;
  for (const [x, y, z] of breakCells(w)) m.world.grid[(y * SZ + z) * SX + x] = B.AIR;
  emit(m, { e: "wall", id: w.id, d: [+d[0].toFixed(2), +d[2].toFixed(2)] });
}
// fallen walls rise again, but never on top of someone
function regrow(m, now) {
  for (const w of m.walls) {
    if (!w.down || now < w.upAt) continue;
    const cells = breakCells(w), inside = [...m.players.values()].some(f => f.alive && cells.some(([x, y, z]) => f.x + P.r > x && f.x - P.r < x + 1 && f.z + P.r > z && f.z - P.r < z + 1 && f.y < y + 1 && f.y + P.h > y));
    if (inside) { w.upAt = now + 1500; continue; }
    for (const [x, y, z] of cells) m.world.grid[(y * SZ + z) * SX + x] = B.RUIN;
    w.down = false; w.hp = w.max; emit(m, { e: "wallup", id: w.id });
  }
}
function hurt(m, f, t, dmg, head, w, now) {
  if (!t.alive || now < t.shieldUntil || friends(m, t, f)) return;
  if (m.mode === "rail") dmg = Math.max(dmg, MAX_HP); // one shot, one kill
  t.hp -= dmg; t.lastHurt = now;
  emit(m, { e: "hit", by: f.id, to: t.id, dmg, head, hp: Math.max(0, t.hp), from: [+f.x.toFixed(1), +f.z.toFixed(1)] });
  if (t.hp > 0) return;
  t.alive = false; t.respawnAt = now + RESPAWN_MS; t.deaths++; t.streak = 0;
  f.kills++; f.streak++; f.best = Math.max(f.best, f.streak); if (head) f.headshots++;
  f.coins += head ? 15 : 10; m.score[f.team] += m.mode === "dom" ? KILL_PTS : 1;
  if (m.mode === "gun") { f.level++; if (w === "blade" && t.level > 0) t.level--; const was = f.weapon; if (arm(m, f) !== was) emit(m, { e: "gun", id: f.id, w: f.weapon }); }
  const line = { by: f.id, to: t.id, w, head, at: now };
  m.feed.push(line); if (m.feed.length > 6) m.feed.shift();
  emit(m, { e: "kill", ...line, streak: f.streak });
  if (solo(m) ? mark(m, f) >= m.goal : m.score[f.team] >= m.goal) end(m, now);
}

const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from)); // the short way round
// ---- bots: pick a target they can see, strafe, close in, shoot with human-ish aim ----
// ---- bot pathing: a walk map per level, searched with A* ----
// A spot is somewhere a player can stand: solid below, two clear blocks for the body. From a spot you can walk to the
// eight around it if it's no more than one block up (players step up ledges) or up to four down; diagonals need both
// sides clear so nobody clips a corner. Spots hugging a wall cost a little more, so paths keep off the walls.
const navs = {};
function navFor(m) {
  if (navs[m.map]) return navs[m.map];
  const w = m.world, id = (x, y, z) => (y * SZ + z) * SX + x;
  const open = (x, y, z) => !w.at(x, y, z) && !w.at(x, y + 1, z);
  const stand = (x, y, z) => x > 0 && z > 0 && x < SX - 1 && z < SZ - 1 && y > 0 && y < SY - 2 && w.at(x, y - 1, z) && open(x, y, z);
  const tops = new Map(); // column -> heights you can stand at
  for (let z = 1; z < SZ - 1; z++) for (let x = 1; x < SX - 1; x++) { const hs = []; for (let y = 1; y < SY - 2; y++) if (stand(x, y, z)) hs.push(y); if (hs.length) tops.set(x + z * SX, hs); }
  const links = new Map(), cost = new Map();
  for (const [col, hs] of tops) {
    const x = col % SX, z = Math.floor(col / SX);
    for (const y of hs) {
      const out = [], near = [];
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nh = tops.get(x + dx + (z + dz) * SX); if (!nh) { if (!dx || !dz) near.push(1); continue; }
        for (const ny of nh) {
          if (ny - y > 1 || y - ny > 4) continue;
          if (ny > y && w.at(x, y + 2, z)) continue; // no headroom to step up
          if (dx && dz && !(open(x + dx, Math.max(y, ny), z) && open(x, Math.max(y, ny), z + dz))) continue;
          out.push([id(x + dx, ny, z + dz), dx && dz ? 1.414 : 1]);
        }
      }
      links.set(id(x, y, z), out); cost.set(id(x, y, z), near.length ? 0.6 : 0);
    }
  }
  // the nearest spot to a position: same column at or below the feet first, then the closest one around it
  function spot(px, py, pz) {
    const cx = Math.floor(px), cz = Math.floor(pz); let best = null, bd = Infinity;
    for (let r = 0; r <= 3 && best === null; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      for (const y of tops.get(cx + dx + (cz + dz) * SX) ?? []) { const d = Math.hypot(dx, dz) + Math.abs(y - py) * 1.5; if (d < bd) { bd = d; best = id(cx + dx, y, cz + dz); } }
    }
    return best;
  }
  const where = n => [n % SX + 0.5, Math.floor(n / (SX * SZ)), Math.floor(n / SX) % SZ + 0.5];
  function path(from, to) {
    if (from === null || to === null) return null;
    if (from === to) return [to];
    const [tx, , tz] = where(to), g = new Map([[from, 0]]), came = new Map(), heap = [[0, from]];
    const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let s = i; if (l < heap.length && heap[l][0] < heap[s][0]) s = l; if (r < heap.length && heap[r][0] < heap[s][0]) s = r; if (s === i) break; [heap[s], heap[i]] = [heap[i], heap[s]]; i = s; } } return top; };
    let steps = 0;
    while (heap.length && steps++ < 6000) {
      const [, n] = pop(); if (n === to) break;
      for (const [nb, c] of links.get(n) ?? []) {
        const ng = g.get(n) + c + cost.get(nb);
        if (ng < (g.get(nb) ?? Infinity)) { g.set(nb, ng); came.set(nb, n); const [x, , z] = where(nb); push([ng + Math.hypot(x - tx, z - tz), nb]); }
      }
    }
    if (!came.has(to)) return null;
    const out = [to]; let n = to; while (came.has(n) && came.get(n) !== from) { n = came.get(n); out.push(n); } return out.reverse();
  }
  return (navs[m.map] = { spot, path, where });
}

function botThink(m, f, now, dt) {
  const ai = f.ai, eye = [f.x, f.y + P.eye, f.z], nav = navFor(m);
  const visible = t => { const dx = t.x - f.x, dy = t.y + 1.3 - eye[1], dz = t.z - f.z, d = Math.hypot(dx, dy, dz); return m.world.ray(eye[0], eye[1], eye[2], dx / d, dy / d, dz / d, d).t >= d - 0.4 ? d : null; };
  if (!ai.target || !ai.target.alive || now > ai.retarget) {
    let best = null, bd = Infinity;
    for (const t of m.players.values()) if (t.alive && !friends(m, t, f) && now >= t.shieldUntil - 500) { const d = visible(t); if (d !== null && d < bd) { bd = d; best = t; } }
    // a new face takes a moment to react to: slower than before, so you get the first shots in
    if (best !== ai.target) { ai.react = now + 650 + (1 - f.skill) * 700; ai.trackFrom = now; }
    ai.target = best; ai.retarget = now + 700;
  }
  const t = ai.target && ai.target.alive ? ai.target : null, dist = t ? visible(t) : null, seen = t && dist !== null;
  // where to go: mostly a point the team doesn't hold (nearest first), sometimes a roam spot
  const want = m.points.filter(p => p.owner !== f.team);
  if (!ai.goal || (Math.hypot(ai.goal[0] - f.x, ai.goal[2] - f.z) < 1.5 && !ai.holding) || now > ai.goalUntil) {
    if (want.length && m.rand() < 0.8) { const p = want.sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[m.rand() < 0.7 ? 0 : want.length - 1]; ai.goal = [p.x + (m.rand() - 0.5) * 3, p.y, p.z + (m.rand() - 0.5) * 3]; ai.goalUntil = now + 16000; }
    // no points to take: go looking for somebody
    else if (!m.points.length && m.rand() < 0.75) { const foes = [...m.players.values()].filter(o => o.alive && !friends(m, o, f)).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z)), o = foes[m.rand() < 0.6 ? 0 : Math.floor(m.rand() * foes.length)]; ai.goal = o ? [o.x, o.y, o.z] : [28, 1, 28]; ai.goalUntil = now + 3500; }
    else { const s = m.def.spawns[Math.floor(m.rand() * m.def.spawns.length)]; ai.goal = [s[0] + (m.rand() - 0.5) * 4, s[1], s[2] + (m.rand() - 0.5) * 4]; ai.goalUntil = now + 10000; }
    ai.path = null;
  }
  ai.holding = m.points.some(p => p.owner !== f.team && Math.hypot(p.x - f.x, p.z - f.z) < 3); // stay on a point until it's ours
  // chase a target it can see only when too far for its gun; otherwise head for the goal
  const wantDist = f.weapon === "blade" ? 1.2 : f.weapon === "shotgun" ? 5 : f.weapon === "sniper" ? 22 : 12;
  const dest = seen && dist > wantDist + 3 ? [t.x, t.y, t.z] : ai.goal;
  const destSpot = nav.spot(dest[0], dest[1], dest[2]);
  if (!ai.path || ai.pathTo !== destSpot || now > ai.repath) { ai.path = nav.path(nav.spot(f.x, f.y, f.z), destSpot) ?? []; ai.pathTo = destSpot; ai.repath = now + 1500 + m.rand() * 500; }
  // follow the path: drop waypoints once reached, and skip ahead when the next-but-one is straight ahead and close
  while (ai.path.length) { const [wx, wy, wz] = nav.where(ai.path[0]); if (Math.hypot(wx - f.x, wz - f.z) < 0.55 && Math.abs(wy - f.y) < 1.2) ai.path.shift(); else break; }
  let tx = dest[0], tz = dest[2];
  if (ai.path.length) { const [wx, , wz] = nav.where(ai.path[0]); tx = wx; tz = wz; }
  const ang = Math.atan2(-(tx - f.x), -(tz - f.z));
  if (now > ai.strafeAt) { ai.strafe = m.rand() < 0.5 ? -1 : 1; ai.strafeAt = now + 700 + m.rand() * 1000; }
  const arrived = !ai.path.length && Math.hypot(tx - f.x, tz - f.z) < 0.8;
  let mx = 0, mz = 0;
  if (seen && dist <= wantDist + 3) {
    // in a fight at a good range: sidestep, and back off a little if they're right on top of it
    const away = Math.atan2(-(t.x - f.x), -(t.z - f.z)), back = dist < wantDist - 3 ? -0.5 : 0;
    mx = -Math.sin(away) * back + Math.cos(away) * ai.strafe * 0.7; mz = -Math.cos(away) * back - Math.sin(away) * ai.strafe * 0.7;
  } else if (!arrived) { mx = -Math.sin(ang); mz = -Math.cos(ang); }
  else if (ai.holding) { mx = Math.cos(ang + now / 900) * 0.35; mz = Math.sin(ang + now / 900) * 0.35; } // shuffle about on the point
  const speed = seen ? P.walk * 0.85 : P.walk;
  f.vx += (mx * speed - f.vx) * Math.min(1, dt * 10); f.vz += (mz * speed - f.vz) * Math.min(1, dt * 10);
  const bx = f.x, bz = f.z;
  m.world.move(f, dt);
  // properly stuck (bumped by someone, or the path was wrong): hop, and plan again
  if ((mx || mz) && Math.hypot(f.x - bx, f.z - bz) < speed * dt * 0.25) { if (++ai.stuck > 10 && f.ground) { f.vy = P.jump; ai.stuck = 0; ai.path = null; } } else ai.stuck = 0;
  // weapon for the range (bots only pick up the sniper when they're among the better ones)
  if (seen && !gunFor(m.mode, f.level)) { const pick = dist < 2.6 ? "blade" : dist < 7 ? "shotgun" : dist > 28 && f.skill > 0.6 ? "sniper" : "rifle"; if (pick !== f.weapon && now > f.reloadUntil) { f.weapon = pick; f.nextShot = now + 450; } }
  // aim: they turn slower than a person, start off target and settle in over about two seconds of tracking
  if (seen) {
    const ty = t.y + (m.rand() < 0.07 * f.skill ? 1.55 : 1.0) - (f.y + P.eye);
    const yaw = Math.atan2(-(t.x - f.x), -(t.z - f.z)), pitch = Math.atan2(ty, Math.hypot(t.x - f.x, t.z - f.z));
    const settle = Math.min(1, (now - (ai.trackFrom ?? now)) / 2200), moving = Math.hypot(f.vx, f.vz) > 2 ? 1.35 : 1;
    const err = (0.2 - f.skill * 0.08) * (1.25 - settle * 0.55) * (1 + dist / 18) * moving;
    f.yaw += Math.max(-dt * 3.6, Math.min(dt * 3.6, turnTo(f.yaw, yaw))); // about 200 degrees a second
    f.pitch = pitch;
    const onTarget = Math.abs(turnTo(f.yaw, yaw)) < 0.25;
    if (now > ai.react && onTarget) {
      const W = WEAPONS[f.weapon];
      if (f.ammo[f.weapon] <= 0 && now >= f.reloadUntil) { f.reloadUntil = now + W.reload * 1.2; f.ammo[f.weapon] = W.mag; }
      else if (now >= f.nextShot && now >= f.reloadUntil && now >= (ai.pauseUntil ?? 0)) {
        const dirs = Array.from({ length: W.pellets }, () => dirFrom(f.yaw + (m.rand() - 0.5) * (err + W.spread), f.pitch + (m.rand() - 0.5) * (err + W.spread)));
        fire(m, f, { w: f.weapon, dirs }, now);
        if (!W.auto) f.nextShot += 380 + m.rand() * 450;
        // automatic guns go in short bursts with a breather between
        else if (++ai.burst >= 3 + Math.floor(m.rand() * 4)) { ai.burst = 0; ai.pauseUntil = now + 450 + m.rand() * 500; }
      }
    }
  } else { ai.burst = 0; f.yaw += turnTo(f.yaw, ang) * Math.min(1, dt * 4); f.pitch *= 0.9; }
}

function tick(m, now) {
  if (m.over) return;
  if (!m.map) { // still voting: done when time's up or every person has voted
    const people = [...m.players.values()].filter(f => !f.bot);
    if (now >= m.voteEnd || (people.length && people.every(f => m.votes.has(f.id) && m.modeVotes.has(f.id)))) pickMap(m, now);
    else return broadcast(m, now);
  }
  const dt = 1 / TICK;
  for (const f of m.players.values()) {
    if (!f.alive) { if (now >= f.respawnAt && now >= m.startAt) spawn(m, f, now); continue; }
    if (f.bot && now >= m.startAt) botThink(m, f, now, dt);
    if (f.hp < MAX_HP && now - f.lastHurt > REGEN_DELAY) f.hp = Math.min(MAX_HP, f.hp + REGEN * dt);
    if (f.reloadUntil && now >= f.reloadUntil) f.reloadUntil = 0;
    remember(f, now);
  }
  // capture points: a point slides toward the only team standing on it; owned points score every second
  for (const pt of m.points) {
    let blue = 0, red = 0;
    for (const f of m.players.values()) if (f.alive && Math.hypot(f.x - pt.x, f.z - pt.z) < CAP_R && Math.abs(f.y - pt.y) < 3) { if (f.team === "blue") blue++; else red++; }
    if (now < m.startAt || (blue && red) || (!blue && !red)) continue; // contested or empty: it holds where it is
    const dir = red ? 1 : -1, before = pt.owner;
    pt.cap = Math.max(-1, Math.min(1, pt.cap + dir * dt * 1000 / CAP_MS * Math.min(2, blue + red) ** 0.5));
    if (pt.cap >= 1) pt.owner = "red"; else if (pt.cap <= -1) pt.owner = "blue"; else if (pt.owner && Math.sign(pt.cap) !== (pt.owner === "red" ? 1 : -1)) pt.owner = null;
    if (pt.owner !== before && pt.owner) { emit(m, { e: "cap", pt: pt.id, team: pt.owner }); for (const f of m.players.values()) if (f.alive && f.team === pt.owner && Math.hypot(f.x - pt.x, f.z - pt.z) < CAP_R) f.coins += 5; }
  }
  if (now >= m.startAt) { m.pointAcc += dt; while (m.pointAcc >= 1) { m.pointAcc -= 1; for (const pt of m.points) if (pt.owner) m.score[pt.owner]++; } }
  regrow(m, now);
  if ((!solo(m) && Math.max(m.score.blue, m.score.red) >= m.goal) || now >= m.endAt) return end(m, now);
  broadcast(m, now);
}
function snapshot(m, now) {
  return { t: "s", map: m.map, vote: m.map ? null : { end: m.voteEnd, maps: MAP_LIST.map(id => [id, [...m.votes.values()].filter(v => v === id).length]), modes: MODE_LIST.map(id => [id, [...m.modeVotes.values()].filter(v => v === id).length]), mine: null }, mode: m.mode, wl: m.walls.filter(w => w.down || w.hp < w.max).map(w => [w.id, w.down ? 0 : +(w.hp / w.max).toFixed(2)]), now, start: m.startAt, endAt: m.endAt, feed: m.feed, score: m.score, goal: m.goal ?? MODES[m.mode].goal, pts: m.points.map(p => [p.id, p.owner === "red" ? 1 : p.owner === "blue" ? -1 : 0, +p.cap.toFixed(2)]),
    pl: [...m.players.values()].map(f => [f.id, +f.x.toFixed(2), +f.y.toFixed(2), +f.z.toFixed(2), +f.yaw.toFixed(3), +f.pitch.toFixed(3), f.alive ? 1 : 0, Math.ceil(f.hp), f.weapon, f.crouch ? 1 : 0, f.kills, f.deaths, now < f.shieldUntil ? 1 : 0, f.team === "red" ? 1 : 0, f.coins, f.look ?? 0, mark(m, f)]) };
}
function broadcast(m, now) {
  const snap = snapshot(m, now), ev = m.events; m.events = [];
  for (const f of m.players.values()) {
    if (!f.sock || f.sock.readyState !== 1) continue;
    if (f.sock.bufferedAmount > 64_000) continue; // a slow connection skips a frame instead of piling up
    f.sock.send(JSON.stringify({ ...snap, ev, me: { hp: Math.ceil(f.hp), ammo: f.ammo, reload: f.reloadUntil, alive: f.alive, respawnAt: f.respawnAt, streak: f.streak } }));
  }
}
function end(m, now) {
  if (m.over) return; m.over = true; clearInterval(m.timer);
  const one = solo(m) ? [...m.players.values()].sort((a, b) => mark(m, b) - mark(m, a) || a.deaths - b.deaths)[0] : null;
  const winner = one ? one.id : m.score.blue === m.score.red ? null : m.score.blue > m.score.red ? "blue" : "red";
  // the winning team gets a bonus, so playing for the team pays
  const ranked = [...m.players.values()].map(f => ({ id: f.id, name: f.name, avatar: f.avatar, bot: f.bot, team: f.team, mark: mark(m, f), score: (one ? mark(m, f) : f.kills) * 100 + f.headshots * 25 + (f.team === winner || f.id === winner ? 300 : 0), kills: f.kills, deaths: f.deaths, coins: f.coins }))
    .sort((a, b) => b.score - a.score || a.deaths - b.deaths);
  m.winner = winner;
  m.ranked = ranked;
  const msg = JSON.stringify({ t: "end", mode: m.mode, ranked, winner, score: m.score });
  for (const f of m.players.values()) { try { f.sock?.send(msg); f.sock?.close(1000, "match over"); } catch { /* gone */ } }
  setTimeout(() => matches.delete(m.id), 60_000).unref?.();
  m.onEnd?.(ranked);
}

// ---- the WebSocket side ----
/** Hooks Voxel Strike into the dashboard's HTTP server: /activity/ws?m=<match>&t=<sign-in token>. */
export function attachFps(server, { verify, path = "/activity/ws", log = () => {} }) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
  server.on("upgrade", (req, socket, head) => {
    let url; try { url = new URL(req.url, "http://x"); } catch { return; }
    if (url.pathname !== path && !url.pathname.endsWith("/ws")) return;
    const user = (() => { try { return verify(url.searchParams.get("t")); } catch { return null; } })();
    const m = matches.get(String(url.searchParams.get("m") ?? "")), f = user && m ? m.players.get(user.id) : null;
    if (!f || m.over) { socket.write("HTTP/1.1 403 Forbidden\r\n\r\n"); socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, ws => {
      try { f.sock?.close(4000, "joined again"); } catch { /* fine */ }
      f.sock = ws; f.seen = Date.now();
      ws.send(JSON.stringify({ you: f.id, color: f.color, roster: [...m.players.values()].map(p => ({ id: p.id, name: p.name, color: p.color, bot: p.bot, team: p.team, skin: p.skin })), team: f.team, ...snapshot(m, Date.now()), t: "hello" })); // "t" last: the snapshot carries its own
      careful(ws, "fps"); ws.on("message", raw => {
        let d; try { d = JSON.parse(raw); } catch { return; }
        const now = Date.now(); f.seen = now;
        if (d.t === "ping") return ws.send(JSON.stringify({ t: "pong", c: d.c, now }));
        if (d.t === "rtt") { f.rtt = Math.max(10, Math.min(400, Number(d.v) || 80)); return; }
        if (d.t === "in" && f.alive && !m.over) {
          // where they say they are: accept it if it's reachable from where we last had them and not inside a wall
          const x = Number(d.p?.[0]), y = Number(d.p?.[1]), z = Number(d.p?.[2]); if (![x, y, z].every(Number.isFinite)) return;
          const crouch = Boolean(d.c), dist = Math.hypot(x - f.x, z - f.z), lim = (P.run * 1.6) * Math.max(0.05, (now - (f.lastIn ?? now - 50)) / 1000) + 0.6;
          if (now < m.startAt || dist > lim || y - f.y > 2.2 || m.world.blocked(x, y, z, crouch ? P.hc : P.h)) { if (now >= m.startAt) ws.send(JSON.stringify({ t: "fix", p: [f.x, f.y, f.z] })); }
          else { f.x = x; f.y = y; f.z = z; f.crouch = crouch; }
          f.lastIn = now; f.yaw = Number(d.yaw) || 0; f.pitch = Math.max(-1.55, Math.min(1.55, Number(d.pitch) || 0));
          if (WEAPONS[d.w] && d.w !== f.weapon && !gunFor(m.mode, f.level)) { f.weapon = d.w; f.nextShot = Math.max(f.nextShot, now + 250); }
          return;
        }
        if (d.t === "look") { const v = Math.floor(Number(d.v)); if (v >= 0 && v <= 12) f.look = v; return; } // which skin they wear (0 = classic)
        if (d.t === "vote" && !m.map && MAPS[d.map]) { m.votes.set(f.id, String(d.map)); return; }
        if (d.t === "mode" && !m.map && MODES[d.mode]) { m.modeVotes.set(f.id, String(d.mode)); return; }
        if (d.t === "chat") { // the match chat: plain text, short, one line a second
          const text = String(d.text ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 90);
          if (!text || now - f.chatAt < 1000) return; f.chatAt = now; emit(m, { e: "chat", id: f.id, text }); return;
        }
        if (d.t === "fire") return fire(m, f, { w: String(d.w), dirs: Array.isArray(d.dirs) ? d.dirs.filter(v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)) : [] }, now);
        if (d.t === "reload" && WEAPONS[d.w] && f.alive && (gunFor(m.mode, f.level) ?? d.w) === d.w && !f.reloadUntil && f.ammo[d.w] < WEAPONS[d.w].mag) { f.reloadUntil = now + WEAPONS[d.w].reload; f.ammo[d.w] = WEAPONS[d.w].mag; f.weapon = d.w; }
      });
      ws.on("close", () => { if (f.sock === ws) f.sock = null; });
    });
  });
  log("voxel strike ready");
  return wss;
}

// ---- the Arcade's side: a turn-style game whose rounds run here ----
/** The live match behind a round, for tests. */
export const fpsMatch = id => matches.get(id);
export const fpsGame = {
  name: "Voxel Strike", min: 1, max: 8,
  create(players, { rand, now }) {
    const g = { kind: "fps", match: null, over: false, ranked: null, log: [] };
    // fill quiet matches with bots so there's always something to shoot at
    const crew = players.slice(0, 8).map(p => ({ ...p })); let b = 0;
    // at least 4 fighters, and even teams
    while (crew.length < 4 || (crew.length % 2 && crew.length < 8)) { const n = BOT_NAMES[b++ % BOT_NAMES.length]; crew.push({ id: "bot-fps-" + n.toLowerCase() + "-" + b, name: n + " 🤖", bot: true, skill: 0.25 + rand() * 0.45 }); }
    const m = newMatch({ players: crew, rand, now, onEnd: ranked => { g.ranked = ranked; g.over = true; } });
    g.match = m.id;
    return g;
  },
  act: () => null, // everything happens over the live connection
  step(g, { now, present }) {
    const m = matches.get(g.match); if (!m) { g.over = true; return true; }
    // a match with nobody left at it ends early
    if (!m.over && now > m.startAt + 20_000 && ![...m.players.values()].some(f => !f.bot && (present(f.id) || (f.sock && now - f.seen < 15_000)))) end(m, now);
    return g.over;
  },
  view(g, me) { const m = matches.get(g.match); return { kind: "fps", match: g.match, startAt: m?.startAt ?? 0, endAt: m?.endAt ?? 0, over: g.over, inMatch: Boolean(m?.players.has(me)) }; },
  ranked: g => (g.over ? (g.ranked ?? []).map(r => ({ id: r.id, name: r.name, avatar: r.avatar, bot: r.bot, score: r.score })) : null)
};
