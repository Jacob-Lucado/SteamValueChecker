// Voxel Strike: the live side of the Arcade's shooter. Each match runs here at 30 updates a second over a WebSocket.
// Players move on their own screens and tell us where they are (we check it's possible); every shot is decided here,
// against where everyone was at the moment the shooter saw them (we keep a second of history for that).
import { WebSocketServer } from "ws";
import { makeWorld, hitboxes, rayBox, raySphere, falloff, dirFrom, WEAPONS, WEAPON_LIST, MAPS, MAP_LIST, CAP_R, CAP_MS, KILL_PTS, P, TICK, MATCH_MS, TEAM_GOAL, RESPAWN_MS, SHIELD_MS, MAX_HP } from "../public/activity/fpsworld.js";

// one collision world per map, built once; matches take turns between the maps, newest first
const worlds = {}, worldFor = id => (worlds[id] ??= makeWorld(id));
let mapTurn = 0;
const matches = new Map(); // match id -> match
const HISTORY_MS = 1000, INTERP_MS = 100, REGEN_DELAY = 5000, REGEN = 18, LEAD_MS = 3500;
const BOT_NAMES = ["Byte", "Pixel", "Glitch", "Nova", "Vector", "Rook", "Echo", "Blitz"];
const COLORS = ["#4dd8ff", "#ff5fd2", "#fbbf24", "#3ddc97", "#8b6cff", "#fb7185", "#f97316", "#a3e635"];

function newMatch({ players, rand, now, onEnd }) {
  const id = Math.floor(rand() * 2 ** 40).toString(36);
  const m = { id, startAt: now + LEAD_MS, endAt: now + LEAD_MS + MATCH_MS, over: false, players: new Map(), feed: [], events: [], rand, onEnd, timer: null, seq: 0, score: { blue: 0, red: 0 }, map: MAP_LIST[(mapTurn = (mapTurn + 1) % MAP_LIST.length)],
    pointAcc: 0 };
  // the map, and its capture points: who owns each, and how far the team standing on it has got (-1 all blue ... 1 all red)
  m.def = MAPS[m.map]; m.world = worldFor(m.map); m.points = m.def.points.map(p => ({ ...p, owner: null, cap: 0 }));
  // red vs blue: people are split first, then bots even the teams out
  const people = players.filter(p => !p.bot), bots = players.filter(p => p.bot);
  people.forEach((p, i) => m.players.set(p.id, fighter(m, p, i, i % 2 ? "red" : "blue")));
  bots.forEach((p, i) => { const blue = [...m.players.values()].filter(f => f.team === "blue").length, red = m.players.size - blue; m.players.set(p.id, fighter(m, p, people.length + i, blue <= red ? "blue" : "red")); });
  for (const f of m.players.values()) spawn(m, f, now + LEAD_MS - 1000);
  matches.set(id, m);
  m.timer = setInterval(() => { try { tick(m, Date.now()); } catch (e) { console.error("[fps]", e); } }, 1000 / TICK); m.timer.unref?.();
  return m;
}
function fighter(m, p, i, team) {
  return { id: p.id, name: p.name, avatar: p.avatar ?? null, bot: Boolean(p.bot), skill: p.skill ?? 0.55, color: COLORS[i % COLORS.length], team, coins: 0, skin: Math.floor(m.rand() * 1e6), chatAt: 0,
    x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, crouch: false, ground: true, hp: MAX_HP, alive: false, respawnAt: 0, shieldUntil: 0, lastHurt: 0,
    weapon: "rifle", ammo: Object.fromEntries(WEAPON_LIST.map(w => [w, WEAPONS[w].mag])), reloadUntil: 0, nextShot: 0, kills: 0, deaths: 0, streak: 0, best: 0, headshots: 0,
    hist: [], sock: null, rtt: 80, seen: 0, ai: { target: null, goal: null, react: 0, strafe: 1, strafeAt: 0, stuck: 0 } };
}
// spawn somewhere far from everyone else
function spawn(m, f, at) {
  const others = [...m.players.values()].filter(o => o !== f && o.alive && o.team !== f.team);
  let best = m.def.spawns[0], bestD = -1;
  for (const s of m.def.teams[f.team] ?? m.def.spawns) { const d = others.length ? Math.min(...others.map(o => Math.hypot(o.x - s[0], o.z - s[2]))) : m.rand() * 100; if (d + m.rand() * 6 > bestD) { bestD = d; best = s; } }
  Object.assign(f, { x: best[0], y: best[1], z: best[2], vx: 0, vy: 0, vz: 0, yaw: Math.atan2(best[0] - 28, best[2] - 28), pitch: 0, hp: MAX_HP, alive: true, shieldUntil: at + SHIELD_MS, crouch: false, ground: true,
    ammo: Object.fromEntries(WEAPON_LIST.map(w => [w, WEAPONS[w].mag])), reloadUntil: 0, hist: [] });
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
    const wall = m.world.ray(eye[0], eye[1], eye[2], d[0], d[1], d[2], 160).t;
    let best = null;
    for (const t of m.players.values()) {
      if (t === f || !t.alive || t.team === f.team) continue; // no friendly fire: bullets pass through teammates
      const [x, y, z, c] = f.bot ? [t.x, t.y, t.z, t.crouch] : past(t, at), hb = hitboxes(x, y, z, c);
      const th = raySphere(eye, d, hb.head), tb = rayBox(eye, d, hb.box);
      const hit = th !== null && (tb === null || th <= tb + 0.15) ? { t: th, head: true } : tb !== null ? { t: tb, head: false } : null;
      if (hit && hit.t < wall && (!best || hit.t < best.t)) best = { ...hit, who: t };
    }
    const end = best ? best.t : wall; if (!firstEnd) firstEnd = end;
    if (best) { const prev = hits.get(best.who) ?? { dmg: 0, head: false }; prev.dmg += W.dmg * (best.head ? W.head : 1) * falloff(W, best.t); prev.head ||= best.head; hits.set(best.who, prev); }
  }
  emit(m, { e: "shot", id: f.id, w, o: eye.map(v => +v.toFixed(2)), d: (dirs?.[0] ?? look).map(v => +(+v).toFixed(3)), len: +(firstEnd ?? 60).toFixed(1) });
  for (const [t, h] of hits) hurt(m, f, t, Math.round(h.dmg), h.head, w, now);
}
function hurt(m, f, t, dmg, head, w, now) {
  if (!t.alive || now < t.shieldUntil || t.team === f.team) return;
  t.hp -= dmg; t.lastHurt = now;
  emit(m, { e: "hit", by: f.id, to: t.id, dmg, head, hp: Math.max(0, t.hp), from: [+f.x.toFixed(1), +f.z.toFixed(1)] });
  if (t.hp > 0) return;
  t.alive = false; t.respawnAt = now + RESPAWN_MS; t.deaths++; t.streak = 0;
  f.kills++; f.streak++; f.best = Math.max(f.best, f.streak); if (head) f.headshots++;
  f.coins += head ? 15 : 10; m.score[f.team] += KILL_PTS;
  const line = { by: f.id, to: t.id, w, head, at: now };
  m.feed.push(line); if (m.feed.length > 6) m.feed.shift();
  emit(m, { e: "kill", ...line, streak: f.streak });
  if (m.score[f.team] >= TEAM_GOAL) end(m, now);
}

const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from)); // the short way round
// ---- bots: pick a target they can see, strafe, close in, shoot with human-ish aim ----
function botThink(m, f, now, dt) {
  const ai = f.ai, eye = [f.x, f.y + P.eye, f.z];
  const visible = t => { const dx = t.x - f.x, dy = t.y + 1.3 - eye[1], dz = t.z - f.z, d = Math.hypot(dx, dy, dz); return m.world.ray(eye[0], eye[1], eye[2], dx / d, dy / d, dz / d, d).t >= d - 0.4 ? d : null; };
  if (!ai.target || !ai.target.alive || now > ai.retarget) {
    let best = null, bd = Infinity;
    for (const t of m.players.values()) if (t !== f && t.alive && t.team !== f.team && now >= t.shieldUntil - 500) { const d = visible(t); if (d !== null && d < bd) { bd = d; best = t; } }
    if (best !== ai.target) ai.react = now + 350 + (1 - f.skill) * 500;
    ai.target = best; ai.retarget = now + 600;
  }
  const t = ai.target && ai.target.alive ? ai.target : null, dist = t ? visible(t) : null;
  // where to go: toward the target, or a wander goal
  // mostly go and take a point the team doesn't hold; sometimes roam
  const want = m.points.filter(p => p.owner !== f.team);
  if (!ai.goal || (Math.hypot(ai.goal[0] - f.x, ai.goal[2] - f.z) < 2 && !ai.holding) || now > ai.goalUntil) {
    if (want.length && m.rand() < 0.8) { const p = want.sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[m.rand() < 0.7 ? 0 : want.length - 1]; ai.goal = [p.x + (m.rand() - 0.5) * 3, p.y, p.z + (m.rand() - 0.5) * 3]; ai.goalUntil = now + 14000; }
    else { const s = m.def.spawns[Math.floor(m.rand() * m.def.spawns.length)]; ai.goal = [s[0] + (m.rand() - 0.5) * 6, s[1], s[2] + (m.rand() - 0.5) * 6]; ai.goalUntil = now + 9000; }
  }
  ai.holding = m.points.some(p => p.owner !== f.team && Math.hypot(p.x - f.x, p.z - f.z) < 3); // stay on a point until it's ours
  const gx = t && dist !== null ? t.x : ai.goal[0], gz = t && dist !== null ? t.z : ai.goal[2];
  let ang = Math.atan2(-(gx - f.x), -(gz - f.z));
  if (now > ai.strafeAt) { ai.strafe = m.rand() < 0.5 ? -1 : 1; ai.strafeAt = now + 600 + m.rand() * 900; }
  const wantDist = f.weapon === "shotgun" ? 4 : f.weapon === "sniper" ? 22 : 11;
  let fwd = t && dist !== null ? (dist > wantDist + 2 ? 1 : dist < wantDist - 3 ? -0.6 : 0) : ai.holding ? 0 : 1, side = t && dist !== null ? ai.strafe * 0.9 : ai.holding ? ai.strafe * 0.4 : 0;
  const speed = P.walk * (t ? 0.9 : 1);
  f.vx = (-Math.sin(ang) * fwd + Math.cos(ang) * side) * speed; f.vz = (-Math.cos(ang) * fwd - Math.sin(ang) * side) * speed;
  const bx = f.x, bz = f.z;
  m.world.move(f, dt);
  if (Math.hypot(f.x - bx, f.z - bz) < speed * dt * 0.3) { if (++ai.stuck > 8 && f.ground) { f.vy = P.jump; ai.stuck = 0; ai.goal = null; } } else ai.stuck = 0;
  // weapon for the range
  if (t && dist !== null) { const want = dist < 7 ? "shotgun" : dist > 26 && f.skill > 0.5 ? "sniper" : "rifle"; if (want !== f.weapon && now > f.reloadUntil) { f.weapon = want; f.nextShot = now + 350; } }
  // aim (with an error that shrinks the longer it tracks) and fire
  if (t && dist !== null) {
    const ty = t.y + (m.rand() < 0.18 * f.skill ? 1.55 : 1.0) - (f.y + P.eye);
    const yaw = Math.atan2(-(t.x - f.x), -(t.z - f.z)), pitch = Math.atan2(ty, Math.hypot(t.x - f.x, t.z - f.z));
    const err = (0.11 - f.skill * 0.08) * (1 + dist / 25);
    f.yaw += Math.max(-dt * 6, Math.min(dt * 6, turnTo(f.yaw, yaw))); // turns at most about 340 degrees a second
    f.pitch = pitch;
    if (now > ai.react) {
      const W = WEAPONS[f.weapon];
      if (f.ammo[f.weapon] <= 0 && now >= f.reloadUntil) { f.reloadUntil = now + W.reload; f.ammo[f.weapon] = W.mag; }
      else if (now >= f.nextShot && now >= f.reloadUntil) {
        const dirs = Array.from({ length: W.pellets }, () => dirFrom(f.yaw + (m.rand() - 0.5) * (err + W.spread), f.pitch + (m.rand() - 0.5) * (err + W.spread)));
        fire(m, f, { w: f.weapon, dirs }, now);
        if (!W.auto) f.nextShot += 200 + m.rand() * 300;
      }
    }
  } else { f.yaw += turnTo(f.yaw, ang) * Math.min(1, dt * 4); f.pitch *= 0.9; }
}

function tick(m, now) {
  if (m.over) return;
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
  if (m.score.blue >= TEAM_GOAL || m.score.red >= TEAM_GOAL || now >= m.endAt) return end(m, now);
  broadcast(m, now);
}
function snapshot(m, now) {
  return { t: "s", map: m.map, now, start: m.startAt, endAt: m.endAt, feed: m.feed, score: m.score, goal: TEAM_GOAL, pts: m.points.map(p => [p.id, p.owner === "red" ? 1 : p.owner === "blue" ? -1 : 0, +p.cap.toFixed(2)]),
    pl: [...m.players.values()].map(f => [f.id, +f.x.toFixed(2), +f.y.toFixed(2), +f.z.toFixed(2), +f.yaw.toFixed(3), +f.pitch.toFixed(3), f.alive ? 1 : 0, Math.ceil(f.hp), f.weapon, f.crouch ? 1 : 0, f.kills, f.deaths, now < f.shieldUntil ? 1 : 0, f.team === "red" ? 1 : 0, f.coins]) };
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
  const winner = m.score.blue === m.score.red ? null : m.score.blue > m.score.red ? "blue" : "red";
  // the winning team gets a bonus, so playing for the team pays
  const ranked = [...m.players.values()].map(f => ({ id: f.id, name: f.name, avatar: f.avatar, bot: f.bot, team: f.team, score: f.kills * 100 + f.headshots * 25 + (f.team === winner ? 300 : 0), kills: f.kills, deaths: f.deaths, coins: f.coins }))
    .sort((a, b) => b.score - a.score || a.deaths - b.deaths);
  m.winner = winner;
  m.ranked = ranked;
  const msg = JSON.stringify({ t: "end", ranked, winner, score: m.score });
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
      ws.send(JSON.stringify({ t: "hello", you: f.id, color: f.color, roster: [...m.players.values()].map(p => ({ id: p.id, name: p.name, color: p.color, bot: p.bot, team: p.team, skin: p.skin })), team: f.team, ...snapshot(m, Date.now()) }));
      ws.on("message", raw => {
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
          if (WEAPONS[d.w] && d.w !== f.weapon) { f.weapon = d.w; f.nextShot = Math.max(f.nextShot, now + 250); }
          return;
        }
        if (d.t === "chat") { // the match chat: plain text, short, one line a second
          const text = String(d.text ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 90);
          if (!text || now - f.chatAt < 1000) return; f.chatAt = now; emit(m, { e: "chat", id: f.id, text }); return;
        }
        if (d.t === "fire") return fire(m, f, { w: String(d.w), dirs: Array.isArray(d.dirs) ? d.dirs.filter(v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)) : [] }, now);
        if (d.t === "reload" && WEAPONS[d.w] && f.alive && !f.reloadUntil && f.ammo[d.w] < WEAPONS[d.w].mag) { f.reloadUntil = now + WEAPONS[d.w].reload; f.ammo[d.w] = WEAPONS[d.w].mag; f.weapon = d.w; }
      });
      ws.on("close", () => { if (f.sock === ws) f.sock = null; });
    });
  });
  log("voxel strike ready");
  return wss;
}

// ---- the Arcade's side: a turn-style game whose rounds run here ----
export const fpsGame = {
  name: "Voxel Strike", min: 1, max: 8,
  create(players, { rand, now }) {
    const g = { kind: "fps", match: null, over: false, ranked: null, log: [] };
    // fill quiet matches with bots so there's always something to shoot at
    const crew = players.slice(0, 8).map(p => ({ ...p })); let b = 0;
    // at least 4 fighters, and even teams
    while (crew.length < 4 || (crew.length % 2 && crew.length < 8)) { const n = BOT_NAMES[b++ % BOT_NAMES.length]; crew.push({ id: "bot-fps-" + n.toLowerCase() + "-" + b, name: n + " 🤖", bot: true, skill: 0.35 + rand() * 0.4 }); }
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
