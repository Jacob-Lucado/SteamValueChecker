// The monsters' side of things: where they are, what they're up to, how they hit, and what stops them.
// Everything they do is announced first (a wind-up, a ring on the ground, something in the air), so it can be dodged, blocked or walked out of.
import { PLANET_DENS } from "../public/town/planets.js";
import * as G from "../public/town/gear.js";
import { height, homeOf, homeSide, I, SAFE, safeAt } from "../public/town/land.js";
import { WILDS, ALPHA, hpOf, hitOf } from "../public/town/wild.js";
import { inTheWay, reindex } from "../public/town/support.js";

import { Y0, slide, way } from "../public/town/yellow.js";
const { hypot, atan2, sin, cos, random, floor, min, max, abs, PI } = Math, wrap = a => atan2(sin(a), cos(a)), r1 = n => Math.round(n * 10) / 10;
export const DODGE_MS = 420, PARRY_MS = 260, BLOCK = 0.3, ARC = 1.25;
/** What happens when somebody's hit while rolling or holding their guard up. from: where it came from. */
export function defend(o, dmg, from, now) {
  if ((o.rollEnd ?? 0) > now) return { dmg: 0, how: "dodge" }; if (!o.guard || !from) return { dmg };
  const a = atan2(-(from.x - o.x), -(from.z - o.z)); if (abs(wrap(a - o.yaw)) > ARC) return { dmg }; return now - o.guard < PARRY_MS ? { dmg: 0, how: "parry" } : { dmg: dmg * BLOCK, how: "block" };
}
export function makeFoes({ angel = () => null, market = () => null, wild = () => null, findGun = () => {}, hitPiece = () => {}, emit, send, hurt, floorAt, nightAt, give, addCredits, progress, modes, keep = () => null }) {
  /** The lawn of a claimed homestead in the other world: nothing over there comes for you on it. */
  const atHome = (T, p) => { const k = homeOf(p.x, p.z); return k >= 0 && homeSide(k) === 1 && Boolean(T.plots?.[k]); };
  /** Is this in the plaza, where nothing hostile may be? A boxed one is down in the vaults and has its own walls. */
  const calm = q => !q.dim && !q.box && !q.keep && !q.run && safeAt(q.x, q.y, q.z), edge = (x, z, r = SAFE.r + 0.6) => { const a = atan2(x - SAFE.x, z - SAFE.z); return [SAFE.x + sin(a) * r, SAFE.z + cos(a) * r]; };
  const near = (T, m, r, f) => { for (const p of T.players.values()) if ((p.dim ?? 0) === (m.dim ?? 0) && !p.dead && hypot(p.x - m.x, p.z - m.z) < r) f(p); }, away = (a, b) => hypot(a.x - b.x, a.z - b.z), hp0 = m => (G.MOBS[m.k].wild ? hpOf(G.MOBS[m.k].wild, m.lv) * (m.alpha ? ALPHA.hp : 1) : (m.second ? G.MOBS[m.k].hp2 : G.MOBS[m.k].hp) * (m.el ? 2.2 : 1)), dm = m => (G.MOBS[m.k].wild ? hitOf(G.MOBS[m.k].wild, m.lv) * (m.alpha ? ALPHA.dmg : 0.7) : G.MOBS[m.k].dmg);
  function wake(T) { const put = ([k, n, x, z, y, r, night, lvs, alpha], den, dim) => { for (let i = 0; i < n; i++) spawn(T, { i: T.mid++, k, den, r, dim, night: Boolean(night), lvs, ...(alpha ? { alpha: true } : {}), hx: x, hz: z, hy: y, tint: floor(random() * G.MOBS[k].tint.length) }); }; G.DENS.forEach((d, i) => put(d, i, 0)); G.FLIP_DENS.forEach((d, i) => put(d, 1000 + i, 1)); PLANET_DENS.forEach(([dim, d], i) => put(d, 2000 + i, dim)); }
  /** Somewhere a plant could be growing: dry, fairly flat, out in the open, and clear of the roads and the homesteads. */
  const open = (m, x, z) => { const y = height(x, z); if (y < 1.6 || safeAt(x, y, z) || homeOf(x, z) >= 0 || abs(floorAt(x, z, 400) - y) > 0.4) return false; for (let i = 0; i < 6; i++) { const a = i * 1.047, u = x + cos(a) * 3, v = z + sin(a) * 3; if (abs(height(u, v) - y) > 1.7 || abs(floorAt(u, v, 400) - height(u, v)) > 0.4) return false; } for (const r of I.roads) for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], dx = bx - ax, dz = bz - az, k = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (hypot(ax + dx * k - x, az + dz * k - z) < 7) return false; } return !T0?.mobs.some(o => o !== m && G.MOBS[o.k].grows && hypot(o.x - x, o.z - z) < 7); };
  let T0 = null;
  function spawn(T, m) {
    T0 = T;
    const K = G.MOBS[m.k], a = random() * 6.283, d = Math.sqrt(random()) * m.r * 0.8, old = T.mobs.includes(m); Object.assign(m, { x: m.hx + cos(a) * d, z: m.hz + sin(a) * d, yaw: a, st: 0, next: 0, back: 0, on: null, tx: null, hit: 0, busy: 0, vx: 0, vz: 0, turnN: 0, el: !K.boss && !m.once && !K.wild && random() < 0.08 }); if (K.wild) { const [a_, b_] = m.lvs ?? [1, 5]; m.lv = a_ + floor(random() * (b_ - a_ + 1)); m.tint = random() < 0.02 ? 1 : 0; m.mad = 0; } m.hp = hp0(m); m.poise = (K.poise ?? 60) * (m.alpha ? 3 : 1); if (m.alpha) wild()?.alpha(T, m, true);
    if (K.grows) for (let i = 0; i < 40; i++) { const q = random() * 6.283, s = Math.sqrt(random()) * m.r, x = m.hx + cos(q) * s, z = m.hz + sin(q) * s; if (open(m, x, z)) { m.x = x; m.z = z; break; } }
    m.due = null; m.second = 0; m.woken = 0; m.y = over(m, floorAt(m.x, m.z, m.hy === null ? 400 : m.hy + 3)); if (!old) T.mobs.push(m);
  }
  const bolt = (T, m, t, c) => { const y = m.y + (c.y ?? 1.3), dx = t.x - m.x, dy = t.y + 1 - y, dz = t.z - m.z, l = hypot(dx, dy, dz) || 1, n = c.n ?? 1; for (let i = 0; i < n; i++) { const a = atan2(dx, dz) + (n > 1 ? (i / (n - 1) - 0.5) * (c.spread ?? 0) : 0), h = hypot(dx, dz) / l; shoot(T, m, m.x, y, m.z, sin(a) * h * c.speed, dy / l * c.speed, cos(a) * h * c.speed, c); } };
  function shoot(T, m, x, y, z, vx, vy, vz, c) { T.bolts ??= []; if (T.bolts.length > 160) return; const b = { i: (T.bid = (T.bid ?? 0) + 1), x, y, z, vx, vy, vz, r: c.r ?? 0.7, dmg: G.MOBS[m.k].dmg * (c.k ?? 1) * (m.el ? 1.3 : 1), end: Date.now() + (c.life ?? 3200), dim: m.dim ?? 0, from: m }; T.bolts.push(b); emit(T, { e: "bolt", i: b.i, x: r1(x), y: r1(y), z: r1(z), vx: r1(vx), vy: r1(vy), vz: r1(vz), c: c.c, r: c.s ?? 0.24, d: b.dim }); }
  /** A blow on everybody inside a circle. */
  function slam(T, m, x, z, r, dmg, up) { emit(T, { e: "slam", x: r1(x), y: r1(m.y), z: r1(z), r, d: m.dim ?? 0, c: G.MOBS[m.k].tint[0] }); near(T, { x, z, dim: m.dim }, r + 0.3, p => { if (p.y < m.y + (up ?? 1.6) && p.y > m.y - 3) strike(T, m, p, dmg, { x, z }); }); }
  function strike(T, m, p, dmg, from = m) { if (calm(p)) return "safe"; const how = hurt(T, p, dmg * (m.el ? 1.3 : 1) * (m.pow ?? 1), null, G.MOBS[m.k].name, false, from); if (how === "parry" && !G.MOBS[m.k].boss) stagger(T, m, 1500); else if (how === "parry") m.poise -= 120; else if (!G.MOBS[m.k].boss && wild() && random() < 0.2 * wild().power(T, p, "cold")) stagger(T, m, 1300); return how; }
  const chill = (T, m, ms) => { stagger(T, m, ms); emit(T, { e: "frozen", i: m.i, ms }); };
  function stagger(T, m, ms) { m.st = 6; m.hit = 0; m.busy = Date.now() + ms; m.poise = G.MOBS[m.k].poise ?? 60; emit(T, { e: "stagger", i: m.i }); }
  function wind(T, m, now, ms, act, ring) { m.st = 5; m.act = act; m.hit = now + ms; m.busy = now + ms + 260; if (ring) emit(T, { e: "warn", x: r1(ring.x), y: r1(m.y), z: r1(ring.z), r: ring.r, ms, d: m.dim ?? 0 }); }

  /** Something that happens a moment from now, unless it's been beaten by then. */
  const later = (m, ms, f) => { (m.due ??= []).push([Date.now() + ms, f]); };
  /** Light comes down on a spot, a second after the ring shows where. */
  function pillar(T, m, x, z, r, ms) { const y = floorAt(x, z, m.y + 8); emit(T, { e: "warn", x: r1(x), y: r1(y), z: r1(z), r, ms, d: m.dim ?? 0 }); later(m, ms, () => { emit(T, { e: "pillar", x: r1(x), y: r1(y), z: r1(z), r, d: m.dim ?? 0, k: m.second ? 1 : 0 }); near(T, { x, z, dim: m.dim }, r + 0.2, p => { if (abs(p.y - y) < 7) strike(T, m, p, G.MOBS[m.k].dmg * 0.9, { x, z }); }); }); }
  /** What a wind-up turns into. */
  function act(T, m, K, t, now) {
    const a = m.act; m.hit = 0; m.st = 2;
    if (a === "bite") { if (t && away(t, m) < (K.snap ?? K.reach) * (m.alpha ? 1.5 : 1) + 0.9 && abs(t.y - m.y) < 3) strike(T, m, t, dm(m)); }
    else if (a === "leap") { m.leap = now + 380; m.lx = -sin(m.yaw) * 21; m.lz = -cos(m.yaw) * 21; m.bit = new Set(); m.busy = now + 760; }
    else if (a === "bolt" && t) bolt(T, m, t, K.bolt); else if (a === "slam") slam(T, m, m.x, m.z, K.slam, K.dmg);
    else if (a === "burst") { emit(T, { e: "boom", x: r1(m.x), y: r1(m.y + 0.5), z: r1(m.z), r: 3.6, d: m.dim ?? 0 }); near(T, m, 4.2, p => strike(T, m, p, K.dmg * (1 - away(p, m) / 6))); for (const o of T.mobs) if (o !== m && o.st !== 3 && (o.dim ?? 0) === (m.dim ?? 0) && away(o, m) < 4) { o.hp -= 60; if (o.hp <= 0) fall(T, o, null); } fall(T, m, null); }
    else if (a === "ring") { const n = 18; for (let i = 0; i < n; i++) { const q = i / n * 6.283 + (m.turnN % 2) * 0.17; shoot(T, m, m.x, m.y + 1.1, m.z, cos(q) * 13, 0, sin(q) * 13, { c: K.ringC ?? "#46e6ff", life: 3400, r: 0.8, k: 0.6, s: 0.34 }); } m.busy = now + 700; }
    else if (a === "fan" && t) { bolt(T, m, t, { ...K.bolt, n: K.bolt.n ?? 7, spread: K.bolt.spread ?? 1.1 }); m.busy = now + 500; }
    else if (a === "call") { const n = 3; T.pack ??= []; for (let i = 0; i < n && T.mobs.filter(q => q.called === m.i && q.st !== 3).length < 6; i++) { const q = i / n * 6.283 + random(), k = K.calls ? K.calls[i % K.calls.length] : i ? "husk" : "hound"; spawn(T, { i: T.mid++, k, den: m.den, r: 26, dim: m.dim, hx: m.x + cos(q) * 7, hz: m.z + sin(q) * 7, hy: m.hy, tint: 0, once: true, called: m.i }); } emit(T, { e: "say", text: `${K.name} calls for help!`, d: m.dim }); m.busy = now + 600; }
    else if (a === "whirl") { for (let i = 0; i < 3; i++) later(m, i * 430, () => { if (i < 2) emit(T, { e: "warn", x: r1(m.x), y: r1(m.y), z: r1(m.z), r: K.slam, ms: 400, d: m.dim ?? 0 }); slam(T, m, m.x, m.z, K.slam, K.dmg * 0.75, 2.2); }); m.busy = now + 1300; }
    else if (a === "rain") { const L = []; near(T, m, 60, p => L.push(p)); for (let w = 0; w < (m.second ? 4 : 2); w++) later(m, w * 800, () => { for (const p of L.slice(0, 10)) if (!p.dead && !calm(p)) pillar(T, m, p.x, p.z, 3.4, 1150); for (let i = 0; i < 4 + (m.second ? 4 : 0); i++) { const q = random() * 6.283, d = 5 + random() * 22; pillar(T, m, m.x + cos(q) * d, m.z + sin(q) * d, 3.4, 1150); } }); m.busy = now + 1000; }
    else if (a === "spiral") { const a0 = random() * 6.283, way_ = random() < 0.5 ? 1 : -1; for (let i = 0; i < 26; i++) later(m, i * 105, () => { for (let j = 0; j < 3; j++) { const q = a0 + way_ * i * 0.23 + j * 2.094; shoot(T, m, m.x, m.y + 1.1, m.z, cos(q) * 12, 0, sin(q) * 12, { c: "#ff7a4a", life: 3200, r: 0.8, k: 0.55, s: 0.34 }); } }); m.busy = now + 2900; }
    else if (a === "gaze") { for (let i = 0; i < 9; i++) later(m, i * 130, () => { const p = T.players.get(m.on); if (p && !p.dead) bolt(T, m, p, { ...K.bolt, speed: 30, c: "#ff5a3a" }); }); m.busy = now + 1300; }
    else if (a === "charge") { m.leap = now + 900; m.lx = -sin(m.yaw) * 19; m.lz = -cos(m.yaw) * 19; m.bit = new Set(); m.busy = now + 1300; }
  }
  /** The big one picks from more than one trick, and gets quicker as it's worn down. */
  function plan(T, m, K, t, d, now) { const low = m.hp / hp0(m), fast = low < 0.4 ? 0.68 : low < 0.7 ? 0.84 : 1; m.turnN++; const L = [...(d < (K.near ? K.slam : 7) ? (m.second && K.near2) || K.near || ["slam", "slam", "ring", "charge"] : (m.second && K.far2) || K.far || ["fan", "charge", "ring", "fan"])]; if (low < 0.75 && m.turnN % 5 === 0 && !K.bars) L.length = 0, L.push("call"); const a = L[floor(random() * L.length)]; emit(T, { e: "move", i: m.i, a }); m.next = now + K.gap * fast; wind(T, m, now, { slam: 950, ring: 800, charge: 750, fan: 620, call: 900, whirl: 800, rain: 700, spiral: 1000, gaze: 1100 }[a] * fast, a, a === "slam" || a === "whirl" ? { x: m.x, z: m.z, r: K.slam } : a === "charge" ? { x: t.x, z: t.z, r: 3 } : null); }

  /** Plants sleep through the day, and the clump sleeps until somebody comes too close or it's nearly the last one left. */
  function asleep(T, m, K, people, dark, now) {
    if (K.naps) { if (m.woke) return false; m.st = 9; if (people.some(p => (p.dim ?? 0) === (m.dim ?? 0) && away(p, m) < K.naps) || K.rig === "clump" && T.mobs.filter(o => o.den === m.den && o !== m && o.st !== 3).length < 3) stir(m, now); return true; }
    if (!K.sleeps || m.dim) return false; if (!dark && now > (m.woken ?? 0)) { if (m.st !== 9) { m.st = 9; m.on = null; m.leap = m.hit = 0; m.vx = m.vz = 0; m.hp = hp0(m); } return true; } if (m.st === 9) stir(m, now); return false;
  }
  function stir(m, now) { m.st = 8; m.woke = true; m.busy = now + (G.MOBS[m.k].wakes ?? (G.MOBS[m.k].naps ? 3900 : 900)); }

  function step(T, now, dt) {
    here = T; reindex();
    const people = [...T.players.values()].filter(p => !p.dead && !(p.dim === 1 && atHome(T, p)) && !p.run && now - p.seen < 8000), dark = nightAt(now, T); bolts(T, now, dt); if (!people.length) return;
    for (const m of T.mobs) {
      const K = G.MOBS[m.k], dim = m.dim ?? 0; if (m.st === 3) { if (now > m.back && !m.once) spawn(T, m); continue; } if (m.night && !dark) { m.st = 0; continue; } if (m.due?.length) { const L = m.due.filter(q => q[0] <= now); if (L.length) { m.due = m.due.filter(q => q[0] > now); for (const q of L) q[1](); } } if (asleep(T, m, K, people, dark, now)) continue; if (calm(m)) { [m.x, m.z] = edge(m.x, m.z); m.y = over(m, floorAt(m.x, m.z, 400)); m.leap = 0; if (!m.box && hypot(m.hx - SAFE.x, m.hz - SAFE.z) < SAFE.r + 6) [m.hx, m.hz] = edge(m.hx, m.hz, SAFE.r + 14); }
      if (!people.some(p => (p.dim ?? 0) === dim && abs(p.x - m.x) < 75 && abs(p.z - m.z) < 75 && abs(p.y - m.y) < 40)) { m.on = null; if (m.called) { m.st = 3; m.back = now + 1e9; } continue; }
      // shoved about, or in the middle of a leap
      if (m.leap > now) { walk(m, m.x + m.lx * dt, m.z + m.lz * dt, 2.2); near(T, m, K.boss ? (K.naps ? 2.4 : 4) : 1.7, p => { if (!m.bit.has(p.id) && abs(p.y - m.y) < 2.6) { m.bit.add(p.id); strike(T, m, p, K.dmg); } }); continue; }
      if (m.st === 8) { if (now < m.busy) continue; m.st = 0; }
      if (abs(m.vx) + abs(m.vz) > 0.4) { walk(m, m.x + m.vx * dt, m.z + m.vz * dt, 1.5); const f = Math.exp(-7 * dt); m.vx *= f; m.vz *= f; }
      let t = m.on ? T.players.get(m.on) : null; if (t && (t.dead || calm(t) || (t.dim ?? 0) !== dim || hypot(t.x - m.hx, t.z - m.hz) > m.r + (K.boss ? 26 : 13) || abs(t.y - m.y) > (K.boss || K.bolt ? 14 : 6))) t = null;
      if (!t) { let bd = K.sees; for (const p of people) { const d = away(p, m); if ((p.dim ?? 0) === dim && d < bd && !calm(p) && abs(p.y - m.y) < 5 && hypot(p.x - m.hx, p.z - m.hz) < m.r + 9) { bd = d; t = p; } } } m.on = t?.id ?? null; if (!t && K.boss && m.hp < hp0(m) && now - (m.last ?? 0) > 20_000) m.hp = min(hp0(m), m.hp + hp0(m) * 0.02);
      if (m.st === 6) { if (now < m.busy) continue; m.st = 0; }
      if (K.wild && WILDS[K.wild].temper === "shy") { // off it goes
        let n = null, bd = t ? 26 : 7.5; for (const p of people) { const d = away(p, m); if (d < bd && (p.dim ?? 0) === dim && abs(p.y - m.y) < 7) { bd = d; n = p; } } if (n) { const a = atan2(m.x - n.x, m.z - n.z) + (m.i % 3 - 1) * 0.5, far = hypot(m.x - m.hx, m.z - m.hz) > m.r + 12, gx = far ? m.hx : m.x + sin(a) * 5, gz = far ? m.hz : m.z + cos(a) * 5, d = hypot(gx - m.x, gz - m.z) || 1, sp = K.speed * (t ? 0.86 : 0.7); m.yaw = atan2(-(gx - m.x), -(gz - m.z)); m.tx = null; if (walk(m, m.x + (gx - m.x) / d * sp * dt, m.z + (gz - m.z) / d * sp * dt, K.float ? 4 : 1.5)) { m.st = 1; continue; } }
        else m.on = t = null; }
      if (m.st === 5 || m.st === 2 || m.st === 7) { if (m.hit && now >= m.hit) act(T, m, K, t, now); else if (m.hit && t && m.act !== "leap" && m.act !== "charge") m.yaw = atan2(-(t.x - m.x), -(t.z - m.z)); if (m.st === 3 || now < m.busy) continue; m.st = 0; }
      let gx, gz, sp = K.speed * (m.el ? 1.1 : 1);
      if (t) {
        const d = away(t, m); m.yaw = atan2(-(t.x - m.x), -(t.z - m.z)); let ready = now > m.next; if (ready && !K.boss) { let n = 0; for (const o of T.mobs) if (o !== m && o.on === t.id && o.st === 5) n++; if (n >= 2) ready = false; } /* two at a time, so a pack is a fight and not a pile-on */
        const path = dim === 2 ? way(m.x, m.z, t.x, t.z) : null; if (path) { [gx, gz] = path; m.yaw = atan2(-(gx - m.x), -(gz - m.z)); }
        else if (K.ai === "flee") { const lost = hypot(m.x - m.hx, m.z - m.hz) > 95, a = lost ? atan2(m.hx - m.x, m.hz - m.z) : atan2(m.x - t.x, m.z - t.z) + sin(now / 650 + m.i) * 0.8; for (const q of [0, 0.9, -0.9, 1.8, -1.8]) if (walk(m, m.x + sin(a + q) * sp * dt, m.z + cos(a + q) * sp * dt, 1.6)) { m.yaw = atan2(-sin(a + q), -cos(a + q)); break; } m.st = 1; continue; }
        else if (K.boss && K.slam && K.bolt) { if (ready && d < 34) { plan(T, m, K, t, d, now); continue; } if (d < 4.5) { m.st = 0; continue; } }
        else if (K.ai === "shoot" || K.ai === "root") { if (K.snap && ready && d < K.snap) { m.next = now + K.gap * 0.8; wind(T, m, now, K.wind, "bite"); continue; } if (ready && d < K.reach) { m.next = now + K.gap * (0.8 + random() * 0.4); wind(T, m, now, K.wind, "bolt"); continue; } if (K.ai === "root") { m.st = 0; continue; } const want = K.keep; if (d < want - 2) { gx = m.x * 2 - t.x; gz = m.z * 2 - t.z; } else if (d > want + 3) { gx = t.x; gz = t.z; } else { m.side ??= random() < 0.5 ? 1 : -1; if (random() < dt * 0.3) m.side *= -1; gx = m.x + (t.z - m.z) * m.side; gz = m.z - (t.x - m.x) * m.side; sp *= 0.6; } }
        else if (K.ai === "bomb" && d < 2.4) { wind(T, m, now, K.wind, "burst", { x: m.x, z: m.z, r: 3.6 }); m.st = 7; continue; }
        else if (K.ai === "lunge" && ready && d > 2.4 && d < 8) { m.next = now + K.gap; wind(T, m, now, K.wind, "leap"); continue; }
        else if (K.slam && ready && d < K.slam * 0.8) { m.next = now + K.gap; wind(T, m, now, K.wind, "slam", { x: m.x, z: m.z, r: K.slam }); continue; }
        else if (d < K.reach * (m.alpha ? 1.5 : 1)) { m.st = 0; if (ready && K.ai !== "bomb") { m.next = now + K.gap; wind(T, m, now, K.wind ?? 380, "bite"); } continue; }
        if (gx === undefined) { // they come at you from different sides rather than in one line
          const q = d > 3.5 && d < 14 ? (m.i % 5 - 2) * 0.32 : 0, a = atan2(t.x - m.x, t.z - m.z) + q; gx = m.x + sin(a) * d; gz = m.z + cos(a) * d; }
      } else { if (K.ai === "root") { m.st = 0; continue; } if (K.dread) { let n = null, bd = 110; for (const p of people) if (calm(p) && away(p, m) < bd) { bd = away(p, m); n = p; } if (n) { const [ex, ez] = edge(n.x + (m.i % 7 - 3) * 5, n.z + (m.i % 5 - 2) * 5, SAFE.r + 1.2); m.yaw = atan2(-(n.x - m.x), -(n.z - m.z)); const d = hypot(ex - m.x, ez - m.z); /* it can't get at them, so it comes as close as it can and stares */ if (d > 1.2) walk(m, m.x + (ex - m.x) / d * sp * 0.7 * dt, m.z + (ez - m.z) / d * sp * 0.7 * dt, 1.5); m.st = d > 1.2 ? 4 : 0; continue; } } if (m.tx === null || hypot(m.tx - m.x, m.tz - m.z) < 1 || now > m.turn) { const a = random() * 6.283, d = random() * m.r * 0.8; m.tx = m.hx + cos(a) * d; m.tz = m.hz + sin(a) * d; m.turn = now + 4000 + random() * 7000; m.rest = now + random() * 3500; } if (now < m.rest) { m.st = 0; continue; } gx = m.tx; gz = m.tz; sp *= 0.4; m.yaw = atan2(-(gx - m.x), -(gz - m.z)); }
      const d = hypot(gx - m.x, gz - m.z) || 1; if (!walk(m, m.x + (gx - m.x) / d * sp * dt, m.z + (gz - m.z) / d * sp * dt, K.float ? 4 : 1.5)) { m.tx = null; if (m.side) m.side *= -1; continue; } m.st = t ? 1 : 4;
    }
    // they don't stand inside each other
    for (let i = 0; i < T.mobs.length; i++) for (let j = i + 1; j < T.mobs.length && T.mobs[j].den === T.mobs[i].den; j++) { const a = T.mobs[i], b = T.mobs[j]; if (a.hx !== b.hx && !a.called && !b.called) break; const dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz); if (d > 0.01 && d < 1.2 && a.st !== 3 && b.st !== 3) { const k = (1.2 - d) / d / 2; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
  }
  /** Rays glide over the sea as easily as over land. */
  const sea = m => Boolean(WILDS[G.MOBS[m.k].wild]?.sea), over = (m, y) => (sea(m) ? max(y, -0.15) : y);
  let here = null; function walk(m, x, z, up) { if (m.box) { const q = m.box, R = 9.2, a = max(q.x - R, min(q.x + R, x)), b = max(q.z - R, min(q.z + R, z)); let u = a, v = b; for (const [px, pz] of q.posts) { const dx = u - q.x - px, dz = v - q.z - pz, d = hypot(dx, dz) || 0.01; if (d < 1.7) { u = q.x + px + dx / d * 1.7 - dz / d * 0.08; v = q.z + pz + dz / d * 1.7 + dx / d * 0.08; } } const d = hypot(u - m.x, v - m.z); m.x = u; m.z = v; m.y = m.hy; return d > 0.002; } if (m.dim === 2) { const [a, b] = slide(m.x, m.z, x, z), d = hypot(a - m.x, b - m.z); m.x = a; m.z = b; m.y = Y0; return d > 0.01; } if (here?.pieces.size && !m.dim && !(m.leap > Date.now())) { const k = inTheWay(here.pieces, m.x, m.y + 0.9, m.z, x + (x - m.x) * 3, m.y + 0.9, z + (z - m.z) * 3); if (k) { if (m.on && Date.now() - (m.claw ?? 0) > 1100) { m.claw = Date.now(); hitPiece(here, k, G.MOBS[m.k].dmg * 2.2); } return false; } } if (!m.dim && safeAt(x, m.y, z)) [x, z] = edge(x, z); /* round the outside, never in */ const w = sea(m), y = over(m, floorAt(x, z, m.y + max(1.3, up))); if (abs(y - m.y) > (w ? max(up, 2) : up) || (m.hy === null && y < 0.6 && !w)) return false; m.x = x; m.z = z; m.y = y; return true; }
  /** Whatever they've thrown, until it lands on somebody or in the ground. */
  function bolts(T, now, dt) {
    const L = T.bolts; if (!L?.length) return; for (let i = L.length; i--;) { const b = L[i], x0 = b.x, y0 = b.y, z0 = b.z; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; let gone = now > b.end || calm({ dim: b.dim, box: b.from.box, x: b.x, y: b.y, z: b.z }) || b.y < height(b.x, b.z) - 0.2 && b.y > height(b.x, b.z) - 4; { const q = b.from.box; if (q && (b.y < b.from.hy || abs(b.x - q.x) > 10.2 || abs(b.z - q.z) > 10.2 || q.posts.some(([x, z]) => hypot(b.x - q.x - x, b.z - q.z - z) < 1))) gone = true; }
      if (!gone && T.pieces?.size && !b.dim) { const k = inTheWay(T.pieces, x0, y0, z0, b.x, b.y, b.z); if (k) { hitPiece(T, k, b.dmg * 1.6); gone = true; } } for (const p of T.players.values()) { if (gone || p.dead || (p.dim ?? 0) !== b.dim) continue; const dx = b.x - x0, dy = b.y - y0, dz = b.z - z0, l2 = dx * dx + dy * dy + dz * dz || 1, k = max(0, min(1, ((p.x - x0) * dx + (p.y + 1 - y0) * dy + (p.z - z0) * dz) / l2)), d = hypot(x0 + dx * k - p.x, z0 + dz * k - p.z); if (d < b.r && abs(y0 + dy * k - p.y - 1) < 1.2) { const how = strike(T, b.from, p, b.dmg / (b.from.el ? 1.3 : 1), { x: x0 - b.vx, z: z0 - b.vz }); if (how === "dodge") continue; gone = true; if (how === "parry") { const m = b.from; if (m.st !== 3) hurtMob(T, p, m, b.dmg * 3, { crit: true }); } } }
      if (gone) { L.splice(i, 1); emit(T, { e: "boltgone", i: b.i }); } }
  }
  /** crit: a lucky or well-aimed one. push: how hard it shoves. */
  function hurtMob(T, p, m, dmg, { crit = false, push = 0, pal = false } = {}) {
    if (!m || m.st === 3 || m.st === 8 || (m.dim ?? 0) !== (p.dim ?? 0)) return; const K = G.MOBS[m.k], now = Date.now(); if (!pal && !p.bot && market()) { dmg *= market().boost(T, p); market().fights(T, p, m); } if (p.slip > now) { dmg *= 1.5; crit = true; p.slip = 0; } if (m.st === 6) { dmg *= 1.35; } if (!pal && wild()) dmg *= 1 + 0.16 * wild().power(T, p, "fire") + 0.09 * wild().power(T, p, "hunt") * (nightAt(now, T) ? 2 : 1); if (p.keep && m.box && !pal) { const [n, c] = keep().hit(T, p, m, dmg); dmg = n; crit ||= c; } dmg /= m.tough ?? 1; m.hp -= dmg; m.last = now; m.on = p.id; (m.by ??= {})[p.id] = (m.by[p.id] ?? 0) + dmg;
    if (K.sleeps) m.woken = now + 45_000; if (m.st === 9 && m.hp > 0) stir(m, now);
    if (push && !K.boss && !m.alpha && K.ai !== "root") { const l = away(p, m) || 1; m.vx += (m.x - p.x) / l * push; m.vz += (m.z - p.z) / l * push; } m.poise -= dmg * (1 + push * 0.05);
    emit(T, { e: "mobhp", i: m.i, hp: max(0, Math.ceil(m.hp)), d: Math.round(dmg), by: p.id, ...(crit ? { c: 1 } : {}) }); if (m.hp <= 0 && K.bars && !m.second) { Object.assign(m, { second: 1, tint: 1, hp: K.hp2, st: 8, busy: now + 4600, due: null, hit: 0, leap: 0, next: now + 5600, poise: K.poise }); emit(T, { e: "phase", i: m.i, hp: K.hp2 }); return; } if (m.hp <= 0) return fall(T, m, p); if (m.poise <= 0) stagger(T, m, K.boss ? 2200 : 800);
  }
  function fall(T, m, p) {
    const K = G.MOBS[m.k], now = Date.now(); if (m.st === 3) return; m.st = 3; m.hp = 0; m.hit = 0; m.leap = 0; m.due = null; if (K.spoils) angel()?.spoils(T, m); m.back = now + (m.alpha ? ALPHA.back : K.rare ? 25 * 60_000 : K.wild ? 75_000 : K.boss ? 10 * 60_000 : m.dim ? 45_000 : 26_000); emit(T, { e: "mobdown", i: m.i, by: p?.id ?? null }); if (m.alpha) wild()?.alpha(T, m, false);
    if (p) { p.chain = now - (p.chainAt ?? 0) < 9000 ? (p.chain ?? 0) + 1 : 1; p.chainAt = now; if (p.chain > 1) { const extra = p.chain % 5 === 0 ? p.chain : 0; send(p, { t: "chain", n: p.chain, ...(extra ? { extra, credits: addCredits(p.id, extra) } : {}) }); } }
    for (const [uid, n] of Object.entries(m.by ?? {})) {
      const o = T.players.get(uid); if (!o || n < hp0(m) * (K.spoils ? 0 : 0.1)) continue; const k = m.alpha ? 5 : m.el ? 2 : 1, got = Object.fromEntries(Object.entries(K.drop).map(([q, [a, b]]) => [q, (a + floor(random() * (b - a + 1))) * k]).filter(q => q[1] > 0)); if (m.dim && !got.void && (m.el || random() < 0.35)) got.void = 1; if (m.el) got.gold = (got.gold ?? 0) + 1;
      give(T, o, got, null, { credits: addCredits(uid, K.credits * k), at: [m.x, m.y + 0.6, m.z] }); progress(T, o, "mobs"); if (K.planet) progress(T, o, "planetboss"); if (K.stat) progress(T, o, K.stat); if (K.xp) modes().addXp(T, o, K.xp); if (o.keep) keep().felled(T, o); wild()?.beat(T, o, m); if (m.alpha) progress(T, o, "alphas"); if (K.boss || (m.alpha && random() < 0.6)) findGun(T, o, K.boss ? 3 : 2); if (K.like || K.ai) progress(T, o, `mob_${m.k}`); if (m.dim === 1) progress(T, o, "flipmobs");
      if (T.event?.mob === m.i || (m.den === -9 && T.event?.k === "horde")) modes().joined(T, o); if (K.boss) { if (m.k === "king") { modes().joined(T, o); progress(T, o, "kings"); modes().addXp(T, o, 150); } else if (m.k === "odacul") { progress(T, o, "odacul", 1, true); modes().addXp(T, o, 400); } else if (!K.stat) progress(T, o, m.k === "emberking" ? "furnace" : m.k === "brood" ? "brood" : "guardian", 1, true); emit(T, { e: "say", text: `${o.name} brought down ${K.name}!` }); }
    } m.by = {}; if (K.boss) for (const q of T.mobs) if (q.called === m.i && q.st !== 3) { q.st = 3; q.back = now + 1e9; emit(T, { e: "mobdown", i: q.i, by: null }); }
    if (T.mobs.length > 420) T.mobs = T.mobs.filter(q => !(q.once && q.st === 3));
  }
  const view = (T, p, night) => { const d = p.dim ?? 0; return T.mobs.filter(q => (q.dim ?? 0) === d && abs(q.x - p.x) < 95 && abs(q.z - p.z) < 95 && abs(q.y - p.y) < 55 && !(q.night && !night)).map(q => [q.i, q.k, r1(q.x), r1(q.y), r1(q.z), r1(q.yaw), q.st, max(0, Math.ceil(q.hp)), q.tint, q.el ? 1 : 0, ...(q.lv ? [q.lv, ...(q.alpha ? [1] : [])] : [])]); };
  return { open, chill, stagger, wake, spawn, step, hurtMob, view, fall };
}
