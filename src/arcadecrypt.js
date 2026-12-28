// Crypt Crawl: the live side of the Arcade's co-op dungeon crawler. A party of heroes fights down through the crypt,
// room by room: waves of the dead rise from the floor, the last room holds the Draugr, and then it goes deeper.
// The server runs the dead, the projectiles, the damage and the rooms at 20 updates a second; each browser moves its
// own hero and says where it is and when it swings.
import { careful } from "./careful.js";
import { readFileSync } from "node:fs";
import { WebSocketServer } from "ws";
import { makeRoom, downhill, faceTo, angDiff, dirOf, CLASSES, CLASS_LIST, FOES, BOSSES, PERK_LIST, SHOP, SHOP_R, LOOT, LOOT_LIST, RARITY, RARITY_LIST, KINDS, fits, isWeapon, DODGE, BLEED_S, REVIVE_S, REVIVE_R, TICK, SIZE, R } from "../public/activity/cryptworld.js";

const DATA = JSON.parse(readFileSync(new URL("../public/activity/models/crypt.json", import.meta.url), "utf8"));
const ROOMS = Object.fromEntries(Object.entries(DATA.rooms).map(([k, r]) => [k, { ...r, grid: makeRoom(r) }]));
const ORDER = DATA.order, REST = "Treasure", BOSS = "Boss_Room";
const INTRO_MS = 3500, PERK_MS = 14_000, CLEAR_MS = 15_000, LEAD_MS = 10_000; // the lead is when everyone picks a hero
const BOT_NAMES = ["Bram", "Isolde", "Fen", "Mira", "Corvin", "Yara"];
const matches = new Map();
const cellXZ = p => [(p[0] + 0.5) * 0.25, (p[1] + 0.5) * 0.25];

function newMatch({ players, rand, now, onEnd }) {
  const id = Math.floor(rand() * 2 ** 40).toString(36);
  const m = { id, rand, onEnd, over: false, startAt: now + LEAD_MS, heroes: new Map(), foes: new Map(), shots: [], drops: [], loot: [], events: [], seq: 1,
    roomIdx: 0, depth: 0, cleared: 0, phase: "intro", phaseUntil: now + LEAD_MS + INTRO_MS, wave: 0, waves: 0, queue: [], coins: 0, kills: 0, exitHold: 0, flowAt: 0, flow: null };
  const used = new Set();
  players.forEach((p, i) => {
    // everyone a different class where possible: their pick first, then whatever's free
    const want = CLASSES[p.cls] && !used.has(p.cls) ? p.cls : CLASS_LIST.find(c => !used.has(c)) ?? CLASS_LIST[i % CLASS_LIST.length]; used.add(want);
    m.heroes.set(p.id, hero(p, want));
  });
  enterRoom(m, now + LEAD_MS);
  matches.set(id, m);
  m.timer = setInterval(() => { try { tick(m, Date.now()); } catch (e) { console.error("[crypt]", e); } }, 1000 / TICK); m.timer.unref?.();
  return m;
}
function hero(p, cls) {
  const C = CLASSES[cls];
  return { id: p.id, name: p.name, avatar: p.avatar ?? null, bot: Boolean(p.bot), cls, x: SIZE / 2, z: SIZE - 1.5, face: 0, hp: C.hp, max: C.hp, downed: false, bleedAt: 0, revive: 0,
    atkAt: 0, specAt: 0, dodgeAt: 0, dodgeUntil: 0, dashUntil: 0, invisUntil: 0, act: null, actAt: 0, kills: 0, dmg: 0, perks: {}, weapon: null, shield: null, choices: null, sock: null, seen: 0, lastIn: 0, ai: {} };
}
const room = m => ROOMS[ORDER[m.roomIdx]];
const emit = (m, ev) => m.events.push(ev);
const living = m => [...m.heroes.values()].filter(h => !h.downed);
// what a hero's perks (and the weapon in their hand) do to their numbers
const mult = (h, k) => ({ dmg: (1 + 0.2 * (h.perks.might ?? 0)) * (1 + (h.weapon ? RARITY[h.weapon.r].power : 0)), speed: 1 + 0.12 * (h.perks.swift ?? 0), cd: Math.pow(0.75, h.perks.focus ?? 0), haste: Math.pow(0.85, h.perks.frenzy ?? 0) * (RARITY[h.weapon?.r]?.haste ?? 1), reach: 1 + 0.2 * (h.perks.reach ?? 0) })[k];

// ---- rooms and waves ----
function enterRoom(m, now) {
  const r = room(m); m.foes.clear(); m.shots = []; m.drops = []; m.loot = []; m.queue = []; m.exitHold = 0;
  [...m.heroes.values()].forEach((h, i) => { const [x, z] = cellXZ(r.spawns[i % r.spawns.length]); h.x = x + (i >= r.spawns.length ? 0.4 : 0); h.z = z; h.face = 0; if (h.downed) { h.downed = false; h.hp = Math.round(h.max * 0.4); } });
  const key = ORDER[m.roomIdx];
  m.wave = 0; m.waves = key === REST ? 0 : key === BOSS ? 1 : (m.depth > 0 || m.roomIdx > 3 ? 3 : 2);
  m.phase = "intro"; m.phaseUntil = Math.max(now, m.startAt) + INTRO_MS;
  emit(m, { e: "room", key, name: r.name, depth: m.depth });
}
function waveList(m, key) {
  const n = m.heroes.size, d = m.roomIdx + m.depth * 8 + m.wave;
  const count = Math.min(26, Math.round(3 + n * 1.6 + d * 0.9));
  if (key === BOSS) { const b = BOSSES[m.depth % BOSSES.length]; return [b, ...Array(2 + n).fill(FOES[b].calls[0])]; }
  const pool = key === "Graveyard" ? ["zombie", "zombie", "zombie", "minion", "ghost"] : key === "Princess_Chamber" ? ["ghost", "ghost", "minion", "mage"] : d < 4 ? ["minion", "minion", "zombie", "archer", "warrior", "ghost", "slime", "bat"] : ["minion", "warrior", "archer", "mage", "zombie", "warrior", "ghost", "slime", "bat", "bomber", "tome", "eye", ...(d > 6 ? ["golem", "mimic", "bomber"] : [])];
  return Array.from({ length: count }, () => pool[Math.floor(m.rand() * pool.length)]);
}
function startWave(m, now) {
  m.wave++; const key = ORDER[m.roomIdx], list = waveList(m, key);
  m.queue = list.map((type, i) => ({ type, at: now + 400 + i * Math.max(250, 1600 - m.depth * 200) }));
  emit(m, { e: "wave", n: m.wave, of: m.waves });
}
function spawnFoe(m, type, now) {
  const r = room(m), F = FOES[type], spots = r.foes, hs = living(m);
  // rise somewhere not right on top of a hero
  let best = spots[0], bd = -1;
  for (let i = 0; i < 6; i++) { const s = spots[Math.floor(m.rand() * spots.length)], [x, z] = cellXZ(s), d = Math.min(...hs.map(h => Math.hypot(h.x - x, h.z - z)), 99); if (d > bd) { bd = d; best = s; } }
  const [x, z] = r.grid.near(...cellXZ(best)), scale = 1 + m.depth * 0.35 + (m.heroes.size - 1) * 0.25;
  const hp = Math.round(F.hp * (F.boss ? (0.6 + 0.4 * m.heroes.size) * (1 + m.depth * 0.5) : scale));
  const f = { id: m.seq++, type, x: x + (m.rand() - 0.5) * 0.3, z: z + (m.rand() - 0.5) * 0.3, face: faceTo(SIZE / 2 - x, SIZE - z), hp, max: hp, state: "rise", until: now + (F.boss ? 1800 : 1200), atkAt: 0, slowUntil: 0, stunUntil: 0, summoned: false, look: Math.floor(m.rand() * 6) };
  if (!F.phase) [f.x, f.z] = r.grid.near(f.x, f.z);
  m.foes.set(f.id, f); emit(m, { e: "rise", id: f.id });
  return f;
}

function tick(m, now) {
  if (m.over) return;
  const dt = 1 / TICK, r = room(m), key = ORDER[m.roomIdx];
  // heroes: bleeding out, being revived, mending
  for (const h of m.heroes.values()) {
    if (h.downed) {
      const helper = living(m).find(o => Math.hypot(o.x - h.x, o.z - h.z) < REVIVE_R);
      h.revive = helper ? h.revive + dt : Math.max(0, h.revive - dt * 2);
      if (h.revive >= REVIVE_S) { h.downed = false; h.revive = 0; h.hp = Math.round(h.max * 0.4); emit(m, { e: "revive", id: h.id }); }
      else if (now > h.bleedAt && !helper) { h.revive = 0; } // bled out: stays down until the room's cleared
      continue;
    }
    if (h.perks.regen) h.hp = Math.min(h.max, h.hp + 2 * h.perks.regen * dt);
    if (h.bot && now >= m.startAt) botThink(m, h, now, dt);
  }
  if (now >= m.startAt && !living(m).length) return end(m, now);
  // the room's flow
  if (m.phase === "intro" && now >= m.phaseUntil) {
    if (key === REST) { m.phase = "clear"; m.phaseUntil = now + 30_000; for (let i = 0; i < 24; i++) dropCoin(m, SIZE / 2 + (m.rand() - 0.5) * 6, SIZE / 2 + (m.rand() - 0.5) * 6, 2); for (const h of m.heroes.values()) { h.hp = Math.min(h.max, h.hp + h.max * 0.5); dropLoot(m, SIZE / 2 + (m.rand() - 0.5) * 5, SIZE / 2 + (m.rand() - 0.5) * 4, h, 1, true); } emit(m, { e: "rest" }); }
    else { m.phase = "fight"; startWave(m, now); }
  }
  if (m.phase === "fight") {
    while (m.queue.length && now >= m.queue[0].at) spawnFoe(m, m.queue.shift().type, now);
    if (!m.queue.length && !m.foes.size) {
      if (m.wave < m.waves) startWave(m, now + 1500);
      else { m.phase = "clear"; m.phaseUntil = now + CLEAR_MS; m.cleared++; emit(m, { e: "clear" }); for (const h of m.heroes.values()) if (h.downed) { h.downed = false; h.hp = Math.round(h.max * 0.3); } }
    }
  }
  if (m.phase === "clear") {
    // everyone standing on the way down (or the timer runs out) and it's perk time
    const [ex, ez] = cellXZ(r.exit), all = living(m).every(h => Math.hypot(h.x - ex, h.z - ez) < 1.8);
    m.exitHold = all ? m.exitHold + dt : 0;
    if (m.exitHold > 1.2 || now >= m.phaseUntil) { m.phase = "perk"; m.phaseUntil = now + PERK_MS; for (const h of m.heroes.values()) offerPerks(m, h); }
  }
  if (m.phase === "perk" && (now >= m.phaseUntil || [...m.heroes.values()].every(h => !h.choices))) {
    for (const h of m.heroes.values()) if (h.choices) takePerk(m, h, h.choices[0]);
    m.roomIdx++; if (m.roomIdx >= ORDER.length) { m.roomIdx = 1; m.depth++; } // past the Draugr, it goes deeper
    enterRoom(m, now);
  }
  // the dead
  if (now > m.flowAt) { m.flowAt = now + 300; const vis = living(m).filter(h => now > h.invisUntil); m.flow = r.grid.flow((vis.length ? vis : living(m)).map(h => [h.x, h.z])); }
  for (const f of m.foes.values()) foeThink(m, f, now, dt, r);
  // projectiles
  for (let i = m.shots.length - 1; i >= 0; i--) {
    const s = m.shots[i]; s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
    let gone = s.life <= 0 || !r.grid.walk(s.x, s.z);
    if (!gone && s.from === "hero") for (const f of m.foes.values()) {
      if (f.state === "rise" || s.hit.has(f.id) || Math.hypot(f.x - s.x, f.z - s.z) > (FOES[f.type].boss ? 1.1 : 0.55)) continue;
      s.hit.add(f.id); const h = m.heroes.get(s.owner);
      if (s.splash) { for (const g of m.foes.values()) if (Math.hypot(g.x - s.x, g.z - s.z) < s.splash) hurtFoe(m, g, h, s.dmg, now); }
      else hurtFoe(m, f, h, s.dmg, now);
      if (--s.pierce < 0 || s.splash) { gone = true; break; }
    }
    if (!gone && s.from === "foe") for (const h of living(m)) if (Math.hypot(h.x - s.x, h.z - s.z) < 0.5) { hurtHero(m, h, s.dmg, now); gone = true; break; }
    if (gone) { if (s.splash) emit(m, { e: "boom", x: +s.x.toFixed(2), z: +s.z.toFixed(2), r: s.splash }); m.shots.splice(i, 1); }
  }
  // loot: walk over it
  for (let i = m.loot.length - 1; i >= 0; i--) { const it = m.loot[i]; for (const h of living(m)) if (Math.hypot(h.x - it.x, h.z - it.z) < 0.9 && pickUp(m, h, it, now)) { m.loot.splice(i, 1); break; } }
  // coins: walk over them
  for (let i = m.drops.length - 1; i >= 0; i--) { const d = m.drops[i]; for (const h of living(m)) if (Math.hypot(h.x - d.x, h.z - d.z) < 0.9) { const v = d.v * (h.perks.coin ? 2 : 1); m.coins += v; emit(m, { e: "coin", id: d.id, by: h.id, v }); m.drops.splice(i, 1); break; } }
  broadcast(m, now);
}

// ---- the dead ----
function foeThink(m, f, now, dt, r) {
  const F = FOES[f.type];
  if (f.state === "dead") { if (now > f.until) m.foes.delete(f.id); return; }
  if (f.state === "rise") { if (now > f.until) f.state = "move"; return; }
  if (now < f.stunUntil) return;
  const targets = living(m).filter(h => now > h.invisUntil);
  const t = targets.sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0];
  if (!t) { f.state = "move"; return; }
  const dx = t.x - f.x, dz = t.z - f.z, d = Math.hypot(dx, dz), speed = F.speed * (now < f.slowUntil ? 0.45 : 1) * (1 + m.depth * 0.08);
  if (f.state === "wind") {
    if (now < f.until) return;
    // the swing (or shot, or slam) lands now: dodge rolls and sidesteps beat it
    if (F.blast) { for (const h of living(m)) if (Math.hypot(h.x - f.x, h.z - f.z) < F.blast) hurtHero(m, h, dmgScale(m, F.dmg), now, f); emit(m, { e: "boom", x: +f.x.toFixed(2), z: +f.z.toFixed(2), r: F.blast }); f.hp = 0; f.state = "dead"; f.until = now + 500; emit(m, { e: "die", id: f.id }); return; }
    if (F.keep) for (let q = 0; q < (F.fan ?? 1); q++) { const [vx, vz] = dirOf(f.face + (q - ((F.fan ?? 1) - 1) / 2) * 0.32); m.shots.push({ id: m.seq++, from: "foe", kind: f.type === "archer" ? "bolt" : "orb", x: f.x + vx * 0.5, z: f.z + vz * 0.5, vx: vx * F.shot, vz: vz * F.shot, dmg: dmgScale(m, F.dmg), life: 2.2, hit: new Set(), pierce: 0 }); }
    else if (F.boss) { for (const h of living(m)) if (Math.hypot(h.x - f.slamX, h.z - f.slamZ) < F.reach) hurtHero(m, h, dmgScale(m, F.dmg), now, f); if (F.burst && (f.swings = (f.swings ?? 0) + 1) % 2 === 0) for (let q = 0, a0 = m.rand() * 6.28; q < F.burst + m.heroes.size; q++) { const [vx, vz] = dirOf(a0 + q / (F.burst + m.heroes.size) * 6.283); m.shots.push({ id: m.seq++, from: "foe", kind: "orb", x: f.x + vx * 0.9, z: f.z + vz * 0.9, vx: vx * 5.5, vz: vz * 5.5, dmg: dmgScale(m, 14), life: 2.4, hit: new Set(), pierce: 0 }); } emit(m, { e: "slam", x: f.slamX, z: f.slamZ, r: F.reach }); }
    else for (const h of living(m)) if (Math.hypot(h.x - f.x, h.z - f.z) < F.reach * 1.25 && angDiff(f.face, faceTo(h.x - f.x, h.z - f.z)) < 1.1) hurtHero(m, h, dmgScale(m, F.dmg), now, f);
    f.state = "move"; f.atkAt = now + F.every * 1000;
    // at half health they call for help
    if (F.boss && !f.summoned && f.hp < f.max * 0.5) { f.summoned = true; for (let i = 0; i < 2 + m.heroes.size; i++) m.queue.push({ type: F.calls[i % 2], at: now + 300 + i * 400 }); emit(m, { e: "scream", id: f.id }); }
    return;
  }
  // close enough (and can see them): wind up
  if (now > f.atkAt && d < F.reach && (!F.keep || r.grid.sight(f.x, f.z, t.x, t.z))) {
    f.state = "wind"; f.until = now + F.wind * 1000; f.face = faceTo(dx, dz);
    if (F.boss) { f.slamX = t.x; f.slamZ = t.z; emit(m, { e: "tele", id: f.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), r: F.reach, ms: F.wind * 1000 }); }
    else emit(m, { e: "wind", id: f.id, ms: F.wind * 1000 });
    return;
  }
  // boxed in: come up again somewhere closer
  if (now > (f.lookAt ?? 0)) { const far = Math.hypot(f.x - (f.wx ?? -9), f.z - (f.wz ?? -9)); if (far < 0.3 && d > F.reach + 0.4 && !F.keep) { [f.x, f.z] = r.grid.near(t.x + (m.rand() - 0.5) * 5, t.z + (m.rand() - 0.5) * 5); f.state = "rise"; f.until = now + 900; emit(m, { e: "rise", id: f.id }); } f.wx = f.x; f.wz = f.z; f.lookAt = now + 4000; }
  // otherwise move: ranged ones hold their distance, the rest follow the floor toward the nearest hero
  let mx = 0, mz = 0;
  if (F.keep && d < F.keep - 1 && r.grid.sight(f.x, f.z, t.x, t.z)) { mx = -dx / d; mz = -dz / d; }
  else if (!(F.keep && d < F.keep + 1 && r.grid.sight(f.x, f.z, t.x, t.z))) { const step = m.flow ? downhill(m.flow, f.x, f.z) : null; if (step) [mx, mz] = step; else if (d > 0.01) { mx = dx / d; mz = dz / d; } }
  // keep a little apart from each other
  for (const g of m.foes.values()) { if (g === f || g.state === "dead") continue; const ax = f.x - g.x, az = f.z - g.z, ad = Math.hypot(ax, az); if (ad < 0.7 && ad > 0.001) { mx += (ax / ad) * 0.6; mz += (az / ad) * 0.6; } }
  if (F.phase && d > 0.01) { mx = dx / d; mz = dz / d; } // straight at you, walls or not
  const ml = Math.hypot(mx, mz);
  if (F.phase && ml > 0.01) { f.x = Math.max(0.3, Math.min(SIZE - 0.3, f.x + (mx / ml) * speed * dt)); f.z = Math.max(0.3, Math.min(SIZE - 0.3, f.z + (mz / ml) * speed * dt)); f.face = faceTo(dx, dz); return; }
  if (ml > 0.01) { r.grid.move(f, (mx / ml) * speed * dt, (mz / ml) * speed * dt, FOES[f.type].boss ? 0.6 : R); f.face = faceTo(d < 6 ? dx : mx, d < 6 ? dz : mz); }
}
const dmgScale = (m, d) => Math.round(d * (1 + m.depth * 0.25));
function hurtFoe(m, f, h, base, now, { stun = 0, push = 0, slow = 0, echo = false } = {}) {
  if (!f || f.state === "dead" || f.state === "rise") return;
  const crit = h && m.rand() < 0.15 * (h.perks.crit ?? 0), dmg = Math.round(base * (h ? mult(h, "dmg") : 1) * (crit ? 2 : 1));
  f.hp -= dmg; if (h) { h.dmg += dmg; if (h.perks.leech) h.hp = Math.min(h.max, h.hp + dmg * 0.06 * h.perks.leech); }
  if (h?.perks.chill && !echo) slow = Math.max(slow, 1 + 0.4 * h.perks.chill);
  if (h?.perks.chain && !echo) { let left = h.perks.chain; for (const g of m.foes.values()) { if (g === f || g.state === "dead" || g.state === "rise" || Math.hypot(g.x - f.x, g.z - f.z) > 3.2) continue; hurtFoe(m, g, h, base * 0.4, now, { echo: true }); emit(m, { e: "zap", a: [+f.x.toFixed(2), +f.z.toFixed(2)], b: [+g.x.toFixed(2), +g.z.toFixed(2)] }); if (--left <= 0) break; } }
  if (FOES[f.type].boss || FOES[f.type].heavy) { stun *= 0.35; push *= 0.3; }
  if (stun) f.stunUntil = now + stun * 1000; if (slow) f.slowUntil = now + slow * 1000;
  if (push && h) { const d = Math.hypot(f.x - h.x, f.z - h.z) || 1; room(m).grid.move(f, ((f.x - h.x) / d) * push, ((f.z - h.z) / d) * push); }
  if (f.state === "wind" && (stun || push) && !FOES[f.type].boss) f.state = "move"; // a bash interrupts the swing
  emit(m, { e: "hit", id: f.id, dmg, crit, by: h?.id });
  if (f.hp <= 0 && f.state !== "dead") {
    f.state = "dead"; f.until = now + 1600; m.kills++; if (h) h.kills++;
    emit(m, { e: "die", id: f.id, by: h?.id });
    const F = FOES[f.type]; if (F.split) for (let i = 0; i < 2; i++) { const s = spawnFoe(m, F.split, now); s.x = f.x + (i - 0.5) * 0.5; s.z = f.z; if (!room(m).grid.clear(s.x, s.z)) { s.x = f.x; s.z = f.z; } s.until = now + 350; }
    if (h?.perks.boom && !echo) { const r = 1.7 + 0.3 * h.perks.boom; emit(m, { e: "boom", x: +f.x.toFixed(2), z: +f.z.toFixed(2), r }); for (const g of [...m.foes.values()]) if (g !== f && g.state !== "dead" && Math.hypot(g.x - f.x, g.z - f.z) < r) hurtFoe(m, g, h, 24 * h.perks.boom, now, { echo: true }); }
    for (let i = 0; i < F.coin; i++) dropCoin(m, f.x + (m.rand() - 0.5), f.z + (m.rand() - 0.5), F.boss ? 3 : 1);
    // loot: the Draugr always drops two good pieces; tougher dead drop more often
    const chance = { zombie: 0.05, minion: 0.06, warrior: 0.16, archer: 0.12, mage: 0.14, eye: 0.14, golem: 0.3, mimic: 1, tome: 0.12, bomber: 0.06, slime: 0.04 }[f.type] ?? 0;
    if (F.boss) for (let i = 0; i < 2; i++) dropLoot(m, f.x + (i - 0.5) * 1.2, f.z, h, 2, true);
    else if (m.rand() < (chance + m.depth * 0.03) * (h?.perks.luck ? 1 + h.perks.luck : 1) && f.type !== "slimelet") dropLoot(m, f.x, f.z, h, f.type === "warrior" || f.type === "mage" ? 1 : 0);
  }
}
// a piece of loot: usually a weapon that suits whoever got the kill (so it's worth having), sometimes a potion, tome or relic
function dropLoot(m, x, z, h, minRarity = 0, weaponOnly = false) {
  let key;
  if (!weaponOnly && m.rand() < 0.4) key = ["02", "02", "00", "08", "06"][Math.floor(m.rand() * 5)];
  else {
    const kinds = KINDS[h?.cls] ?? ["blade"], pool = LOOT_LIST.filter(k => kinds.includes(LOOT[k].kind) && (LOOT[k].kind !== "shield" || m.rand() < 0.3));
    key = pool[Math.floor(m.rand() * pool.length)] ?? "12";
  }
  // rarity: better the deeper you are, never below what was asked for
  const roll = m.rand() + m.depth * 0.12 + m.roomIdx * 0.025;
  let ri = roll > 1.02 ? 3 : roll > 0.86 ? 2 : roll > 0.55 ? 1 : 0; ri = Math.max(ri, minRarity, Math.min(3, LOOT[key].tier ?? 0));
  const it = { id: m.seq++, key, r: RARITY_LIST[ri], x: Math.max(0.5, Math.min(SIZE - 0.5, x)), z: Math.max(0.5, Math.min(SIZE - 0.5, z)) };
  if (!room(m).grid.walk(it.x, it.z)) { it.x = h?.x ?? SIZE / 2; it.z = h?.z ?? SIZE / 2; }
  m.loot.push(it); emit(m, { e: "drop", id: it.id, key, r: it.r });
}
const power = it => (it ? RARITY_LIST.indexOf(it.r) * 10 + (LOOT[it.key]?.tier ?? 0) : -1);
/** A hero walks over loot: consumables always work; gear is taken only if they can use it and it beats what they have. */
function pickUp(m, h, it, now) {
  const L = LOOT[it.key];
  if (L.kind === "heal") h.hp = Math.min(h.max, h.hp + 60);
  else if (L.kind === "mana") h.specAt = now;
  else if (L.kind === "relic") m.coins += 25;
  else if (L.kind === "tome") { const p = PERK_LIST[Math.floor(m.rand() * PERK_LIST.length)]; h.perks[p] = (h.perks[p] ?? 0) + 1; if (p === "vigor") { h.max += 30; h.hp = h.max; } emit(m, { e: "perk", id: h.id, p }); }
  else if (L.kind === "shield") { if (!fits(h.cls, it.key) || power(h.shield) >= power(it)) return false; h.shield = { key: it.key, r: it.r }; }
  else { if (!fits(h.cls, it.key) || power(h.weapon) >= power(it)) return false; h.weapon = { key: it.key, r: it.r }; }
  emit(m, { e: "loot", id: h.id, key: it.key, r: it.r });
  return true;
}
// Igor's shop: only in the Treasure Vault, only standing by him, paid from the shared purse
function buy(m, h, item) {
  const S = SHOP[item], spot = room(m).shop;
  if (!S || !spot || h.downed || m.coins < S.cost) return;
  const [ix, iz] = cellXZ(spot); if (Math.hypot(h.x - ix, h.z - iz) > SHOP_R + 0.5) return;
  if (item === "wind" && h.secondWind) return;
  m.coins -= S.cost;
  if (item === "heal") h.hp = Math.min(h.max, h.hp + 60);
  if (item === "tome") { const p = PERK_LIST[Math.floor(m.rand() * PERK_LIST.length)]; h.perks[p] = (h.perks[p] ?? 0) + 1; if (p === "vigor") { h.max += 30; h.hp = h.max; } emit(m, { e: "perk", id: h.id, p }); }
  if (item === "arms") dropLoot(m, h.x, h.z - 0.6, h, 1, true);
  if (item === "wind") h.secondWind = true;
  emit(m, { e: "buy", id: h.id, item });
}
function dropCoin(m, x, z, v) { const d = { id: m.seq++, x, z, v }; m.drops.push(d); }
function hurtHero(m, h, dmg, now, by = null) {
  if (h.downed || now < h.dodgeUntil || now < h.dashUntil) return;
  if (h.shield) dmg = Math.round(dmg * (1 - 0.1 - 0.05 * RARITY_LIST.indexOf(h.shield.r)));
  if (h.perks.armor) dmg = Math.round(dmg * 0.88 ** h.perks.armor);
  if (h.perks.thorns && by) hurtFoe(m, by, h, 25 * h.perks.thorns, now, { echo: true });
  if (h.bot) dmg = Math.round(dmg * 0.75); // bot allies are a bit sturdier, so the party holds together
  h.hp -= dmg; h.act = "hit"; h.actAt = now; emit(m, { e: "ouch", id: h.id, dmg });
  if (h.hp <= 0 && h.secondWind) { h.secondWind = false; h.hp = Math.round(h.max * 0.5); emit(m, { e: "wind2", id: h.id }); return; }
  if (h.hp <= 0) { h.hp = 0; h.downed = true; h.bleedAt = now + BLEED_S * 1000; h.revive = 0; emit(m, { e: "down", id: h.id }); }
}

// ---- heroes' attacks (from their browser, or a bot) ----
function attack(m, h, face, now, special) {
  if (h.downed || m.over || now < m.startAt) return;
  const C = CLASSES[h.cls], A = special ? C.spec : C.atk;
  if (special) { if (now < h.specAt) return; h.specAt = now + A.cd * 1000 * mult(h, "cd"); }
  else { if (now < h.atkAt - 30) return; h.atkAt = now + A.every * 1000 * mult(h, "haste"); }
  h.face = face; h.act = special ? "spec" : "atk"; h.actAt = now;
  const reach = mult(h, "reach"), [vx, vz] = dirOf(face);
  const inArc = (range, arc) => [...m.foes.values()].filter(f => { const d = Math.hypot(f.x - h.x, f.z - h.z); return d < range * reach + (FOES[f.type].boss ? 0.6 : 0) && (arc >= 360 || angDiff(face, faceTo(f.x - h.x, f.z - h.z)) < ((arc + (reach - 1) * 60) * Math.PI) / 360); });
  const shot = (dir, S) => { const [dx, dz] = dirOf(dir); m.shots.push({ id: m.seq++, from: "hero", owner: h.id, kind: h.cls === "Mage" ? "bolt" : h.cls === "Ranger" ? "arrow" : "quarrel", x: h.x + dx * 0.5, z: h.z + dz * 0.5, vx: dx * S.speed, vz: dz * S.speed, dmg: S.dmg, pierce: S.pierce ?? 0, splash: S.splash ?? 0, life: 1.6, hit: new Set() }); };
  switch (A.kind) {
    case "arc": for (const f of inArc(A.range, A.arc)) hurtFoe(m, f, h, A.dmg, now); break;
    case "spin": for (const f of inArc(A.range, 360)) hurtFoe(m, f, h, A.dmg, now, { push: 0.8 }); break;
    case "bash": for (const f of inArc(A.range, A.arc)) hurtFoe(m, f, h, A.dmg, now, { stun: A.stun, push: A.push }); break;
    case "nova": for (const f of inArc(A.range, 360)) hurtFoe(m, f, h, A.dmg, now, { slow: A.slow }); emit(m, { e: "nova", x: +h.x.toFixed(2), z: +h.z.toFixed(2), r: A.range * reach }); break;
    case "shot": shot(face, A); break;
    case "volley": for (let i = 0; i < A.n; i++) shot(face + (((i / (A.n - 1)) - 0.5) * A.spread * Math.PI) / 180, A); break;
    case "dash": { h.dashUntil = now + 300; const hit = [...m.foes.values()].filter(f => { const px = f.x - h.x, pz = f.z - h.z, along = px * vx + pz * vz, off = Math.abs(px * vz - pz * vx); return along > -0.3 && along < A.range && off < 0.9; }); for (const f of hit) hurtFoe(m, f, h, A.dmg, now); break; }
    case "smoke": h.invisUntil = now + A.time * 1000; for (const f of m.foes.values()) if (f.state === "wind" && Math.hypot(f.x - h.x, f.z - h.z) < 4) f.state = "move"; emit(m, { e: "smoke", x: +h.x.toFixed(2), z: +h.z.toFixed(2) }); break;
  }
}
// picking a hero before the run starts: a class someone else (a person) already has can't be taken; a bot on it moves over
function pickClass(m, h, cls) {
  if (h.cls === cls) return;
  const holder = [...m.heroes.values()].find(o => o !== h && o.cls === cls);
  if (holder && !holder.bot) return;
  const old = h.cls; setClass(h, cls);
  if (holder) setClass(holder, old);
  emit(m, { e: "cls", id: h.id, cls });
}
function setClass(h, cls) { const C = CLASSES[cls]; h.cls = cls; h.max = C.hp; h.hp = C.hp; }
function offerPerks(m, h) {
  const pool = [...PERK_LIST]; h.choices = [];
  for (let i = 0; i < 3; i++) h.choices.push(pool.splice(Math.floor(m.rand() * pool.length), 1)[0]);
  if (h.bot) takePerk(m, h, h.choices[Math.floor(m.rand() * 3)]);
}
function takePerk(m, h, p) {
  if (!h.choices?.includes(p)) return;
  h.perks[p] = (h.perks[p] ?? 0) + 1; h.choices = null;
  if (p === "vigor") { h.max += 30; h.hp = h.max; }
  emit(m, { e: "perk", id: h.id, p });
}

// ---- bot heroes: fight what's nearest at their weapon's range, pick up the fallen, head for the stairs ----
function botThink(m, h, now, dt) {
  const r = room(m), C = CLASSES[h.cls], ranged = C.atk.kind === "shot", ai = h.ai;
  let goal = null, face = h.face;
  const down = [...m.heroes.values()].find(o => o.downed && now < o.bleedAt + 60_000);
  const foes = [...m.foes.values()].filter(f => f.state !== "dead" && f.state !== "rise").sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z));
  const t = foes[0], td = t ? Math.hypot(t.x - h.x, t.z - h.z) : 99;
  const want = m.loot.find(it => (!isWeapon(it.key) && LOOT[it.key].kind !== "shield") || (fits(h.cls, it.key) && power(LOOT[it.key].kind === "shield" ? h.shield : h.weapon) < power(it)));
  if (down && (!t || td > 3)) goal = [down.x, down.z];
  else if (want && (!t || td > 5)) goal = [want.x, want.z];
  else if (m.phase === "clear") goal = cellXZ(r.exit);
  else if (t) {
    face = faceTo(t.x - h.x, t.z - h.z);
    const want = ranged ? 5.5 : 1.4;
    if (td > want + 0.5) goal = [t.x, t.z]; else if (ranged && td < 3) goal = [h.x - (t.x - h.x), h.z - (t.z - h.z)];
    if (td < (ranged ? 10 : C.atk.range * 0.9) && (!ranged || r.grid.sight(h.x, h.z, t.x, t.z))) attack(m, h, face, now, false);
    const crowd = foes.filter(f => Math.hypot(f.x - h.x, f.z - h.z) < 3.5).length;
    if (now > h.specAt && (crowd >= 3 || (FOES[t.type].boss && td < 6))) attack(m, h, face, now, true);
    // see a swing coming? roll out of it now and then
    if (foes.some(f => f.state === "wind" && Math.hypot(f.x - h.x, f.z - h.z) < FOES[f.type].reach + 0.5) && now > h.dodgeAt && m.rand() < 0.15) { h.dodgeAt = now + DODGE.cd * 1000; h.dodgeUntil = now + DODGE.time * 1000; ai.roll = face + Math.PI; }
  }
  const speed = C.speed * mult(h, "speed") * 0.92;
  if (now < h.dodgeUntil) { const [vx, vz] = dirOf(ai.roll ?? face); r.grid.move(h, vx * DODGE.speed * dt, vz * DODGE.speed * dt); return; }
  if (goal) {
    const dx = goal[0] - h.x, dz = goal[1] - h.z, d = Math.hypot(dx, dz);
    if (d > 0.3) {
      if (!ai.path || now > ai.pathAt) { ai.pathAt = now + 500; ai.path = r.grid.flow([goal]); }
      const step = downhill(ai.path, h.x, h.z) ?? [dx / d, dz / d];
      r.grid.move(h, step[0] * speed * dt, step[1] * speed * dt);
      if (!t || td > 6) face = faceTo(step[0], step[1]);
    }
  }
  h.face = face;
}

function snapshot(m, now) {
  const r = room(m);
  return { t: "s", now, start: m.startAt, room: ORDER[m.roomIdx], depth: m.depth, phase: m.phase, until: m.phaseUntil, wave: m.wave, waves: m.waves, coins: m.coins, kills: m.kills, cleared: m.cleared,
    exit: m.phase === "clear" ? cellXZ(r.exit) : null, shop: r.shop ? cellXZ(r.shop) : null, hold: +m.exitHold.toFixed(2),
    hs: [...m.heroes.values()].map(h => [h.id, +h.x.toFixed(2), +h.z.toFixed(2), +h.face.toFixed(2), Math.ceil(h.hp), h.max, h.downed ? 1 : 0, h.act, h.actAt, now < h.invisUntil ? 1 : 0, +h.revive.toFixed(2), h.cls, now < h.dodgeUntil || now < h.dashUntil ? 1 : 0, h.weapon?.key ?? null, h.weapon?.r ?? null, h.shield?.key ?? null, h.secondWind ? 1 : 0]),
    fs: [...m.foes.values()].map(f => [f.id, f.type, +f.x.toFixed(2), +f.z.toFixed(2), +f.face.toFixed(2), Math.max(0, Math.ceil(f.hp)), f.max, f.state, f.look]),
    sh: m.shots.map(s => [s.id, s.kind, +s.x.toFixed(2), +s.z.toFixed(2), +Math.atan2(-s.vx, -s.vz).toFixed(2)]),
    dr: m.drops.map(d => [d.id, +d.x.toFixed(2), +d.z.toFixed(2)]), lt: m.loot.map(it => [it.id, it.key, it.r, +it.x.toFixed(2), +it.z.toFixed(2)]) };
}
function broadcast(m, now) {
  const snap = snapshot(m, now), ev = m.events; m.events = [];
  for (const h of m.heroes.values()) {
    if (!h.sock || h.sock.readyState !== 1 || h.sock.bufferedAmount > 96_000) continue;
    h.sock.send(JSON.stringify({ ...snap, ev, me: { id: h.id, cls: h.cls, atkAt: h.atkAt, specAt: h.specAt, dodgeAt: h.dodgeAt, choices: h.choices, perks: h.perks } }));
  }
}
function end(m, now) {
  if (m.over) return; m.over = true; clearInterval(m.timer);
  // everyone shares the depth reached; your own eliminations and damage add to it
  const team = m.cleared * 400 + m.coins * 2;
  const ranked = [...m.heroes.values()].map(h => ({ id: h.id, name: h.name, avatar: h.avatar, bot: h.bot, cls: h.cls, score: team + h.kills * 25 + Math.round(h.dmg / 20), kills: h.kills, rooms: m.cleared, coins: m.coins })).sort((a, b) => b.score - a.score);
  m.ranked = ranked;
  const msg = JSON.stringify({ t: "end", ranked, rooms: m.cleared, depth: m.depth, coins: m.coins, kills: m.kills });
  for (const h of m.heroes.values()) { try { h.sock?.send(msg); h.sock?.close(1000, "run over"); } catch { /* gone */ } }
  setTimeout(() => matches.delete(m.id), 60_000).unref?.();
  m.onEnd?.(ranked);
}

/** Hooks Crypt Crawl into the dashboard's HTTP server: /activity/crypt?m=<match>&t=<sign-in token>. */
export function attachCrypt(server, { verify, path = "/activity/crypt", log = () => {} }) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 });
  server.on("upgrade", (req, socket, head) => {
    let url; try { url = new URL(req.url, "http://x"); } catch { return; }
    if (url.pathname !== path) return;
    const user = (() => { try { return verify(url.searchParams.get("t")); } catch { return null; } })();
    const m = matches.get(String(url.searchParams.get("m") ?? "")), h = user && m ? m.heroes.get(user.id) : null;
    if (!h || m.over) { socket.write("HTTP/1.1 403 Forbidden\r\n\r\n"); socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, ws => {
      try { h.sock?.close(4000, "joined again"); } catch { /* fine */ }
      h.sock = ws; h.seen = Date.now();
      ws.send(JSON.stringify({ ...snapshot(m, Date.now()), t: "hello", you: h.id, roster: [...m.heroes.values()].map(o => ({ id: o.id, name: o.name, cls: o.cls, bot: o.bot })) }));
      careful(ws, "crypt"); ws.on("message", raw => {
        let d; try { d = JSON.parse(raw); } catch { return; }
        const now = Date.now(); h.seen = now;
        if (d.t === "ping") return ws.send(JSON.stringify({ t: "pong", c: d.c, now }));
        if (d.t === "in" && !h.downed && !m.over) {
          // where they say they are: fine if it's open floor within reach of where we had them
          const x = Number(d.x), z = Number(d.z), f = Number(d.f); if (![x, z].every(Number.isFinite)) return;
          const fast = now < h.dodgeUntil + 150 || now < h.dashUntil + 150, lim = (fast ? 14 : CLASSES[h.cls].speed * mult(h, "speed") * 1.6) * Math.max(0.05, (now - (h.lastIn || now - 50)) / 1000) + 0.5;
          if (Math.hypot(x - h.x, z - h.z) > lim || !room(m).grid.clear(x, z, R * 0.8)) ws.send(JSON.stringify({ t: "fix", x: h.x, z: h.z }));
          else { h.x = x; h.z = z; }
          if (Number.isFinite(f)) h.face = f; h.lastIn = now; return;
        }
        if (d.t === "atk" || d.t === "spec") return attack(m, h, Number(d.f) || 0, now, d.t === "spec");
        if (d.t === "dodge" && !h.downed && now > h.dodgeAt) { h.dodgeAt = now + DODGE.cd * 1000; h.dodgeUntil = now + DODGE.time * 1000 + 60; h.act = "dodge"; h.actAt = now; return; }
        if (d.t === "perk") return takePerk(m, h, String(d.p));
        if (d.t === "buy") return buy(m, h, String(d.item));
        if (d.t === "cls" && now < m.startAt && CLASSES[d.c]) return pickClass(m, h, String(d.c));
      });
      ws.on("close", () => { if (h.sock === ws) h.sock = null; });
    });
  });
  log("crypt: live connections ready");
}

// ---- the Arcade's side: a "turn" game whose turns all happen over the live connection ----
export const cryptGame = {
  name: "Crypt Crawl", min: 1, max: 4,
  create(players, { rand, now }) {
    const g = { kind: "crypt", match: null, over: false, ranked: null };
    // a party of at least three: bots join as the classes nobody picked
    const crew = players.slice(0, 4).map(p => ({ ...p })); let b = 0;
    while (crew.length < 3) { const n = BOT_NAMES[b++ % BOT_NAMES.length]; crew.push({ id: `bot-crypt-${n.toLowerCase()}-${b}`, name: `${n} 🤖`, bot: true }); }
    const m = newMatch({ players: crew, rand, now, onEnd: ranked => { g.ranked = ranked; g.over = true; } });
    g.match = m.id; return g;
  },
  act: () => null,
  step(g, { now, present }) {
    const m = matches.get(g.match); if (!m) { g.over = true; return true; }
    if (!m.over && now > m.startAt + 20_000 && ![...m.heroes.values()].some(h => !h.bot && (present(h.id) || (h.sock && now - h.seen < 15_000)))) end(m, now);
    return g.over;
  },
  view(g, me) { const m = matches.get(g.match); return { kind: "crypt", match: g.match, startAt: m?.startAt ?? 0, over: g.over, inMatch: Boolean(m?.heroes.has(me)) }; },
  ranked: g => (g.over ? (g.ranked ?? []).map(r => ({ id: r.id, name: r.name, avatar: r.avatar, bot: r.bot, score: r.score, rooms: r.rooms })) : null)
};

export const cryptMatch = id => matches.get(id);
