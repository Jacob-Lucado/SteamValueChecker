// Blocklands: the live side of the Arcade's survival sandbox. Every Discord server gets one world of its own, built
// from a seed, and everything people dig up or build in it is saved, so it's still there next time. The server keeps
// the time of day, runs the monsters that come out at night (and their arrows), checks every block that's broken or
// placed, and passes it all on to everyone else in the world at 10 updates a second. Each browser builds the terrain
// itself from the same seed and moves its own player.
import { careful } from "./careful.js";
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { randomBytes, createHash } from "node:crypto";
import { WebSocketServer } from "ws";
import { makeWorld, moveBody, raycast, solid, isCrop, isDoor, ANIMALS, PEOPLE, SEA, CHEST_SLOTS, ARROW, stackOf, breakable, dropOf, placeable, damageOf, needsFloor, dayFrac, isNight, BLOCKS, ITEMS, MOBS, LOOKS, ARMOR_SLOTS, B, H, TICK, REACH, MAX_HP, DAY_MS, PLAYER, LOOT, RARITY, RECIPES, TRADES } from "../public/activity/realmworld.js";

const DIR = join(dirname(process.env.DATABASE_PATH || "data/steamvaluechecker.db"), "realms");
const MAX_EDITS = 250_000, SAVE_MS = 45_000, SLOTS = 36;
const worlds = new Map();   // world key -> live world
// Monster kills are written down as they happen (a minute's worth at a time), not when the session ends, so a restart
// or a session that runs past the end of the week never loses or misplaces one. The weekly prize adds these up.
let onKills = null;
/** Write down everyone's unrecorded kills and save every open world now (the bot is about to stop). */
export function flushRealms() { for (const W of worlds.values()) { if (!W?.key) continue; try { flushKills(W); W.dirty = true; save(W); } catch { /* best effort */ } } }
function flushKills(W) {
  if (!W.killLog?.size) return;
  const guildId = W.key.startsWith("g") ? W.key.slice(1) : null, batch = [...W.killLog]; W.killLog.clear();
  if (!guildId || !onKills) return;
  for (const [userId, n] of batch) { try { onKills(guildId, userId, n, W.players.get(userId)?.name ?? W.people[userId]?.name ?? null); } catch (e) { console.error("[realm] kills", e?.message ?? e); } }
}
const byMatch = new Map();  // match id -> world key
const BLADES = Object.keys(LOOT).filter(k => LOOT[k].kind === "blade");

const fileOf = key => join(DIR, `realm-${key.replace(/[^a-z0-9_-]/gi, "")}.json`);
async function load(key) {
  try { const d = JSON.parse(await readFile(fileOf(key), "utf8")); if (d && Number.isFinite(d.seed)) return d; } catch { /* a brand new world */ }
  return null;
}
async function save(W) {
  if (!W.dirty || W.saving || !W.persist) return;
  W.saving = true; W.dirty = false;
  for (const p of W.players.values()) keepPlayer(W, p);
  const body = JSON.stringify({ v: 1, gen: 2, classic: W.classic, seed: W.world.seed, f: dayFrac(W.t0, Date.now()), day: W.day, spawn: W.spawn, edits: W.world.packEdits(), people: W.people, crates: Object.fromEntries(W.crates), savedAt: Date.now() });
  try { await mkdir(DIR, { recursive: true }); const f = fileOf(W.key); await writeFile(f + ".tmp", body); await rename(f + ".tmp", f); }
  catch (e) { W.dirty = true; console.error("[realm] save", e?.message ?? e); }
  finally { W.saving = false; }
}
// what we remember about someone between visits
function keepPlayer(W, p) {
  W.people[p.id] = { name: p.name, look: p.look, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), yaw: +p.yaw.toFixed(2), hp: p.hp, inv: p.inv, armor: p.armor, held: p.held, spawn: p.spawn ?? null, stats: p.stats, pets: p.pets };
}

async function openWorld(key, persist) {
  let W = worlds.get(key); if (W) return W;
  const pending = worlds.get(key + ":opening"); if (pending) return pending;
  const opening = (async () => {
    const saved = persist ? await load(key) : null;
    const seed = saved?.seed ?? (randomBytes(4).readUInt32BE(0) & 0x7fffffff);
    // a world from before the big update keeps its old land around spawn; the new stuff starts past that ring
    const classic = saved ? saved.classic ?? (saved.gen ? null : { x: Math.round(saved.spawn?.[0] ?? 0), z: Math.round(saved.spawn?.[2] ?? 0), r: 384 }) : null;
    const world = makeWorld(seed, { keep: 900, classic });
    if (saved?.edits) world.loadEdits(saved.edits);
    const spawn = saved?.spawn ?? world.spawnNear(0, 0);
    const now = Date.now(), f = saved?.f ?? 0.06;
    // the wheat that's growing, so it can keep growing
    const crops = new Set(); const e = saved?.edits ?? []; for (let i = 0; i + 3 < e.length; i += 4) if (e[i + 3] === B.SPROUT || e[i + 3] === B.CROP) crops.add(`${e[i]},${e[i + 1]},${e[i + 2]}`);
    const crates = new Map(Object.entries(saved?.crates ?? {}).filter(([, v]) => Array.isArray(v)));
    W = { key, classic, weather: { kind: "clear", until: now + 4 * 60_000 }, fuses: [], boltAt: 0, bossDay: 0, guardAt: 0, id: randomBytes(6).toString("hex"), persist, world, spawn, crops, crates, killLog: new Map(), killsAt: 0, day: Number(saved?.day) || 1, wasNight: null, blood: false, growAt: 0, herdAt: 0, t0: now - f * DAY_MS, people: saved?.people ?? {}, players: new Map(), mobs: new Map(), arrows: [], seq: 1, events: [], tgs: new Set(), dirty: !saved, saving: false, spawnAt: 0, idleSince: now };
    worlds.set(key, W); byMatch.set(W.id, key);
    W.timer = setInterval(() => { try { tick(W, Date.now()); } catch (e) { console.error("[realm]", e); } }, 1000 / TICK); W.timer.unref?.();
    W.saver = setInterval(() => { save(W); }, SAVE_MS); W.saver.unref?.();
    return W;
  })();
  worlds.set(key + ":opening", opening);
  try { return await opening; } finally { worlds.delete(key + ":opening"); }
}
async function closeWorld(W) {
  if (W.closed) return; W.closed = true; flushKills(W);
  clearInterval(W.timer); clearInterval(W.saver);
  for (const p of W.players.values()) { try { p.sock?.send(JSON.stringify({ t: "bye" })); p.sock?.close(1000, "session over"); } catch { /* gone */ } }
  W.dirty = true; await save(W);
  worlds.delete(W.key); byMatch.delete(W.id);
}

const emit = (W, ev) => W.events.push(ev);
const live = W => [...W.players.values()].filter(p => p.sock && !p.dead);
const lookOf = id => LOOKS[parseInt(createHash("sha1").update(String(id)).digest("hex").slice(0, 6), 16) % LOOKS.length];

const PETS = 6; // how many animals one person can keep
/** Your animals wait for you: they come back beside you when you do. */
function callPets(W, p) {
  for (const pet of p.pets) {
    if ([...W.mobs.values()].some(m => m.pet === pet && m.state !== "dead")) continue;
    const A = ANIMALS[pet.k], a = Math.random() * 6.28; let x = p.x + Math.cos(a) * 2, z = p.z + Math.sin(a) * 2; if (solid(W.world.get(Math.floor(x), Math.floor(p.y + 0.5), Math.floor(z)))) { x = p.x; z = p.z; }
    const m = { id: W.seq++, type: pet.k, x, y: p.y + 0.2, z, vx: 0, vy: 0, vz: 0, yaw: a, hp: A.hp, max: A.hp, state: "walk", look: pet.look, ground: false, burn: 0, hitAt: 0, wanderAt: 0, wx: 0, wz: 0, fleeUntil: 0, tame: true, owner: p.id, pet };
    W.mobs.set(m.id, m);
  }
}
function player(W, u) {
  const was = W.people[u.id];
  const p = { id: u.id, name: u.name ?? was?.name ?? "Player", avatar: u.avatar ?? null, look: was?.look ?? lookOf(u.id), x: 0, y: 0, z: 0, yaw: was?.yaw ?? 0, pitch: 0,
    hp: Math.max(4, was?.hp ?? MAX_HP), inv: Array.isArray(was?.inv) ? was.inv.slice(0, SLOTS) : null, armor: was?.armor && typeof was.armor === "object" ? was.armor : {}, held: was?.held ?? 0, spawn: was?.spawn ?? null,
    stats: { kills: 0, mined: 0, placed: 0, deaths: 0, ...(was?.stats ?? {}) }, sock: null, seen: 0, lastIn: 0, dead: false, deadUntil: 0, hurtAt: 0, atkAt: 0, eatAt: 0, act: null, actAt: 0, pend: [], ride: null, pets: Array.isArray(was?.pets) ? was.pets.filter(q => ANIMALS[q?.k]?.tamable).slice(0, PETS).map(q => ({ k: q.k, look: Number(q.look) || 0 })) : [] };
  if (was && Number.isFinite(was.x)) Object.assign(p, { x: was.x, y: was.y, z: was.z });
  else {
    // new faces show up in a little circle around spawn, not all on the same block
    const a = W.players.size * 2.4, x = Math.floor(W.spawn[0] + Math.cos(a) * 2.5), z = Math.floor(W.spawn[2] + Math.sin(a) * 2.5), gy = W.world.ground(x, z);
    const top = W.world.get(x, gy, z);
    if (W.players.size && gy > SEA && Math.abs(gy + 1 - W.spawn[1]) < 4 && solid(top) && ![B.LEAVES, B.NEEDLES, B.FRONDS, B.JUNGLE_LEAVES, B.CHERRY_LEAVES, B.CACTUS].includes(top)) [p.x, p.y, p.z] = [x + 0.5, gy + 1, z + 0.5]; else [p.x, p.y, p.z] = W.spawn;
  }
  // the starting kit for someone new
  if (!p.inv) { p.inv = Array(SLOTS).fill(null); p.inv[0] = { id: 104, n: 1 }; p.inv[1] = { id: 105, n: 1 }; p.inv[2] = { id: B.TORCH, n: 8 }; p.inv[3] = { id: 108, n: 3 }; }
  // never start inside a block (someone may have built where you logged off)
  let tries = 0; while (tries++ < 40 && (solid(W.world.get(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))) || solid(W.world.get(Math.floor(p.x), Math.floor(p.y + 1), Math.floor(p.z))))) p.y += 1;
  return p;
}
const armorDef = p => ARMOR_SLOTS.reduce((s, k) => s + (ITEMS[p.armor?.[k]]?.def ?? 0), 0);
function hurt(W, p, dmg, why, now) {
  if (p.cheat?.god) return;
  if (p.dead || dmg <= 0) return;
  const d = Math.max(1, Math.round(dmg * (why === "mob" || why === "arrow" ? 1 - armorDef(p) : 1)));
  p.hp -= d; p.hurtAt = now; emit(W, { e: "ouch", id: p.id, dmg: d, why });
  if (p.hp <= 0) {
    p.hp = 0; p.dead = true; p.deadUntil = now + 4000; p.stats.deaths++; emit(W, { e: "dead", id: p.id, why });
  }
}
function respawn(W, p) {
  const s = p.spawn && !solid(W.world.get(Math.floor(p.spawn[0]), Math.floor(p.spawn[1]), Math.floor(p.spawn[2]))) ? p.spawn : W.spawn;
  [p.x, p.y, p.z] = s; p.hp = MAX_HP; p.dead = false; p.lastIn = 0;
  send(p, { t: "tp", x: p.x, y: p.y, z: p.z, hp: p.hp });
}
const send = (p, d) => { try { if (p.sock?.readyState === 1) p.sock.send(JSON.stringify(d)); } catch { /* gone */ } };


// ---- the big update: loot, explosions, weather, fishing, and the new creatures' habits ----
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const nearestStruct = (W, x, z) => { let best = null, bd = 1e9; for (const S of W.world.structuresNear(x, z, 30)) { const d = Math.hypot(S.x - x, S.z - z); if (d < bd) { bd = d; best = S; } } return best; };
/** What's in an old chest the first time someone opens it, by where it was found. */
function lootFor(W, x, y, z) {
  const S = nearestStruct(W, x, z), type = S?.type ?? (y < 20 ? "dungeon" : "village"), got = [];
  const add = (id, lo, hi, p = 1) => { if (Math.random() < p) { const n = rint(lo, hi); if (n > 0) got.push({ id, n }); } };
  const blade = (rar) => got.push({ id: "w", key: BLADES[Math.floor(Math.random() * BLADES.length)], r: rar });
  if (type === "village") { add(108, 2, 5); add(107, 2, 8, 0.7); add(118, 2, 6, 0.6); add(125, 1, 4, 0.8); add(102, 1, 3, 0.5); add(137, 2, 5, 0.6); add(B.TORCH, 4, 10, 0.5); add(146, 1, 4, 0.4); }
  else if (type === "pyramid") { add(103, 2, 6); add(125, 3, 8); add(126, 1, 2, 0.35); add(144, 2, 6, 0.8); add(147, 2, 5, 0.6); add(110, 1, 2, 0.5); if (Math.random() < 0.35) blade(Math.random() < 0.3 ? "epic" : "rare"); }
  else if (type === "tower") { add(102, 2, 5); add(125, 2, 5); add(124, 6, 16, 0.7); add(110, 1, 1, 0.5); add(126, 1, 1, 0.15); if (Math.random() < 0.5) blade(Math.random() < 0.2 ? "epic" : "rare"); if (Math.random() < 0.25) got.push({ id: [111, 112, 113, 114][rint(0, 3)], n: 1 }); }
  else if (type === "igloo") { add(117, 2, 5); add(125, 1, 3); add(B.PACKED_ICE, 4, 8, 0.6); add(110, 1, 2, 0.5); add(141, 2, 5, 0.6); }
  else if (type === "wreck") { add(141, 3, 8); add(103, 2, 6, 0.8); add(125, 2, 6); add(126, 1, 1, 0.25); add(143, 1, 1, 0.3); add(110, 1, 2, 0.5); if (Math.random() < 0.3) blade(Math.random() < 0.25 ? "epic" : "rare"); }
  else if (type === "portal") { add(103, 4, 10); add(B.OBSIDIAN, 2, 4); add(125, 3, 7); add(126, 1, 2, 0.5); add(110, 1, 2, 0.6); if (Math.random() < 0.55) blade(Math.random() < 0.35 ? "epic" : Math.random() < 0.15 ? "legendary" : "rare"); }
  else if (type === "hut") { add(110, 1, 3); add(145, 2, 6, 0.8); add(140, 1, 1, 0.6); add(125, 1, 4, 0.7); add(B.RED_MUSHROOM, 1, 3, 0.6); }
  else { add(144, 3, 8); add(101, 3, 8); add(102, 2, 5); add(103, 1, 3, 0.6); add(125, 2, 6, 0.8); add(126, 1, 2, 0.3); add(147, 1, 4, 0.5); add(110, 1, 2, 0.6); if (Math.random() < 0.6) blade(["rare", "rare", "epic", "legendary"][rint(0, 3)]); }
  const box = Array(CHEST_SLOTS).fill(null); got.slice(0, CHEST_SLOTS).forEach((it, i) => { box[Math.floor(Math.random() * CHEST_SLOTS)] ??= it; if (!box.includes(it)) box[box.indexOf(null)] = it; });
  return box;
}
/** Blow a hole in the world: blocks gone, people and creatures hurt, any TNT caught in it goes off too. */
function explode(W, x, y, z, r, now, by = null) {
  const R = Math.ceil(r);
  for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    const d = Math.hypot(dx, dy, dz); if (d > r - Math.random() * 0.8) continue;
    const bx = Math.floor(x) + dx, by2 = Math.floor(y) + dy, bz = Math.floor(z) + dz, id = W.world.get(bx, by2, bz);
    if (!id || id === B.BEDROCK || id === B.OBSIDIAN || BLOCKS[id]?.liquid || BLOCKS[id]?.chest || by2 < 1) continue;
    if (BLOCKS[id]?.tnt) { if (!W.fuses.some(f => f.x === bx && f.y === by2 && f.z === bz)) W.fuses.push({ x: bx, y: by2, z: bz, at: now + 350 + Math.random() * 400 }); continue; }
    if (W.world.editCount() >= MAX_EDITS) break;
    if (isDoor(id)) continue;
    W.world.set(bx, by2, bz, 0); emit(W, { e: "set", x: bx, y: by2, z: bz, b: 0, boom: 1 });
    W.crops.delete(`${bx},${by2},${bz}`);
  }
  for (const p of W.players.values()) { if (!p.sock || p.dead) continue; const d = Math.hypot(p.x - x, p.y + 0.9 - y, p.z - z); if (d < r * 2.2) hurt(W, p, Math.round((1 - d / (r * 2.2)) * 17), "boom", now); }
  for (const m of W.mobs.values()) {
    if (m.state === "dead") continue; const d = Math.hypot(m.x - x, m.y + 0.5 - y, m.z - z); if (d >= r * 2.2) continue;
    const dmg = Math.round((1 - d / (r * 2.2)) * 22), owner = by ? W.players.get(by) : null;
    if (owner) damageMob(W, m, owner, dmg, now, false, { x, z }); else { m.hp -= dmg; m.hitAt = now; if (m.hp <= 0) { m.state = "dead"; m.until = now + 1500; emit(W, { e: "kill", id: m.id, type: m.type }); } }
  }
  emit(W, { e: "boom", x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), r }); W.dirty = true;
}
function fuseTick(W, now) {
  if (!W.fuses.length) return;
  const due = W.fuses.filter(f => now >= f.at); W.fuses = W.fuses.filter(f => now < f.at);
  for (const f of due) { if (!BLOCKS[W.world.get(f.x, f.y, f.z)]?.tnt) continue; W.world.set(f.x, f.y, f.z, 0); emit(W, { e: "set", x: f.x, y: f.y, z: f.z, b: 0 }); explode(W, f.x + 0.5, f.y + 0.5, f.z + 0.5, 3.6, now, f.by); }
}
// weather: clear skies most of the time, rain now and then, and the odd thunderstorm (the dead walk in a storm, even by day)
function weatherTick(W, now) {
  if (now > W.weather.until) {
    const r = Math.random(), kind = W.weather.kind !== "clear" ? "clear" : r < 0.62 ? "rain" : "storm";
    W.weather = { kind, until: now + (kind === "clear" ? rint(5, 10) : rint(2, 5)) * 60_000 };
    emit(W, { e: "weather", kind });
  }
  if (W.weather.kind === "storm" && now > W.boltAt) {
    W.boltAt = now + rint(5000, 14000);
    const here = live(W); if (!here.length) return;
    const p = here[Math.floor(Math.random() * here.length)], a = Math.random() * Math.PI * 2, d = Math.random() < 0.15 ? 1 : 6 + Math.random() * 30, x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d), g = W.world.ground(x, z);
    if (g < 0 || W.world.ground(Math.floor(p.x), Math.floor(p.z)) > p.y + 3) return; // not underground
    emit(W, { e: "bolt", x, y: g + 1, z });
    for (const o of here) if (Math.hypot(o.x - x - 0.5, o.z - z - 0.5) < 2.6 && Math.abs(o.y - g - 1) < 4) hurt(W, o, 7, "lightning", now);
  }
}
const stormy = W => W.weather.kind === "storm";
// fishing: cast into water, wait for a bite
function fishTick(W, now) {
  for (const p of W.players.values()) {
    const F = p.fishing; if (!F) continue;
    if (!p.sock || p.dead || p.inv?.[p.held]?.id !== 143 || Math.hypot(p.x - F.px, p.z - F.pz) > 2.5) { p.fishing = null; send(p, { t: "fish", done: true }); continue; }
    if (now < F.until) continue;
    p.fishing = null;
    const r = Math.random(), got = r < 0.62 ? { id: 141, n: 1 } : r < 0.72 ? { id: 141, n: 2 } : r < 0.8 ? { id: 100, n: rint(1, 3) } : r < 0.88 ? { id: 125, n: rint(1, 2) } : r < 0.93 ? { id: 137, n: 2 } : r < 0.97 ? { id: 110, n: 1 } : r < 0.995 ? { id: 126, n: 1 } : { id: "w", key: BLADES[Math.floor(Math.random() * BLADES.length)], r: "epic" };
    send(p, { t: "fish", done: true, caught: true }); give(p, [got], { from: "fish" }); emit(W, { e: "splash", x: F.x, y: F.y, z: F.z });
  }
}
// villagers live in villages: keep a few about whenever someone's nearby, and dungeons keep a guard or two
function townsfolk(W, now) {
  if (now < W.guardAt) return; W.guardAt = now + 3000;
  for (const p of live(W)) {
    for (const S of W.world.structuresNear(p.x, p.z, 56)) {
      if (S.type === "village") {
        const have = [...W.mobs.values()].filter(m => m.home === S.x + "," + S.z && m.state !== "dead").length;
        if (have >= 4) continue;
        let ox = rint(-7, 7), oz = rint(-7, 7); if (Math.abs(ox) <= 3 && Math.abs(oz) <= 3) ox = ox < 0 ? -5 : 5; // not in the well
        const x = S.x + ox + 0.5, z = S.z + oz + 0.5, g = W.world.ground(Math.floor(x), Math.floor(z));
        if (g <= SEA || solid(W.world.get(Math.floor(x), g + 1, Math.floor(z))) || BLOCKS[W.world.get(Math.floor(x), g + 1, Math.floor(z))]?.liquid) continue;
        const M = PEOPLE.villager, m = { id: W.seq++, type: "villager", x, y: g + 1, z, vx: 0, vy: 0, vz: 0, yaw: Math.random() * 6.28, hp: M.hp, max: M.hp, state: "walk", look: rint(0, 5), ground: false, burn: 0, hitAt: 0, wanderAt: 0, wx: 0, wz: 0, fleeUntil: 0, home: S.x + "," + S.z, hx: S.x, hz: S.z };
        W.mobs.set(m.id, m);
      } else if (S.type === "dungeon" && Math.hypot(p.x - S.x, p.z - S.z) < 14 && Math.abs(p.y - S.y) < 7) {
        const have = [...W.mobs.values()].filter(m => m.guard === S.x + "," + S.z && m.state !== "dead").length;
        if (have >= 3 || Math.random() < 0.5) continue;
        const type = ["skeleton", "zombie", "archer", "spider"][rint(0, 3)], M = MOBS[type], x = S.x + rint(-3, 3) + 0.5, z = S.z + rint(-2, 2) + 0.5;
        if (solid(W.world.get(Math.floor(x), S.y, Math.floor(z)))) continue;
        const m = { id: W.seq++, type, x, y: S.y, z, vx: 0, vy: 0, vz: 0, yaw: 0, hp: M.hp, max: M.hp, atkAt: now + 800, state: "rise", until: now + 1000, look: rint(0, 5), ground: false, burn: 0, hitAt: 0, guard: S.x + "," + S.z };
        W.mobs.set(m.id, m); emit(W, { e: "rise", id: m.id });
      }
    }
  }
}
// slimes live in the swamps and come out any time
function swampSlimes(W, now) {
  if (now < (W.slimeAt ?? 0)) return; W.slimeAt = now + 5000;
  if ([...W.mobs.values()].filter(m => m.type === "slime" || m.type === "slimelet").length >= 8) return;
  for (const p of live(W)) {
    if (W.world.column(Math.floor(p.x), Math.floor(p.z)).biome !== "swamp" || Math.random() < 0.5) continue;
    const a = Math.random() * 6.28, d = 14 + Math.random() * 12, x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d), g = W.world.ground(x, z);
    if (g < 1 || solid(W.world.get(x, g + 1, z)) || solid(W.world.get(x, g + 2, z))) continue;
    const M = MOBS.slime, m = { id: W.seq++, type: "slime", x: x + 0.5, y: g + 1, z: z + 0.5, vx: 0, vy: 0, vz: 0, yaw: 0, hp: M.hp, max: M.hp, atkAt: now + 800, state: "walk", look: 0, ground: false, burn: 0, hitAt: 0, hopAt: 0 };
    W.mobs.set(m.id, m); return;
  }
}
// the Blood Moon's boss: once per Blood Moon, near whoever's out
function bossTick(W, now) {
  if (!W.blood || W.bossDay === W.day || !live(W).length) return;
  const here = live(W), p = here[Math.floor(Math.random() * here.length)];
  for (let t = 0; t < 10; t++) {
    const a = Math.random() * 6.28, x = Math.floor(p.x + Math.cos(a) * 26), z = Math.floor(p.z + Math.sin(a) * 26), g = W.world.ground(x, z);
    if (g < 1 || BLOCKS[W.world.get(x, g + 1, z)]?.liquid) continue;
    let room = true; for (let k = 1; k <= 5; k++) if (solid(W.world.get(x, g + k, z))) room = false; if (!room) continue;
    W.bossDay = W.day;
    const M = MOBS.colossus, m = { id: W.seq++, type: "colossus", x: x + 0.5, y: g + 1, z: z + 0.5, vx: 0, vy: 0, vz: 0, yaw: 0, hp: M.hp + here.length * 80, max: M.hp + here.length * 80, atkAt: now + 2000, state: "rise", until: now + 2200, look: 0, ground: false, burn: 0, hitAt: 0, callAt: now + 12000 };
    W.mobs.set(m.id, m); emit(W, { e: "rise", id: m.id }); emit(W, { e: "boss", id: m.id, name: M.name });
    return;
  }
}

// ---- monsters ----
function spawnMobs(W, now) {
  const f = dayFrac(W.t0, now), here = live(W);
  spawnAnimals(W, now, f, here);
  if ((!isNight(f) && !stormy(W)) || !here.length || now < W.spawnAt) return;
  W.spawnAt = now + (W.blood ? 800 : 1400);
  if ([...W.mobs.values()].filter(m => !MOBS[m.type].passive).length >= Math.min(W.blood ? 34 : 22, (3 + here.length * 4) * (W.blood ? 1.8 : 1))) return;
  const p = here[Math.floor(Math.random() * here.length)];
  for (let tries = 0; tries < 6; tries++) {
    const a = Math.random() * Math.PI * 2, d = 18 + Math.random() * 14, x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d);
    // underground players get their monsters in the caves round them; everyone else on the surface
    const under = W.world.ground(Math.floor(p.x), Math.floor(p.z)) > p.y + 4;
    let y = -1;
    if (under) { for (let yy = Math.floor(p.y) + 6; yy > Math.floor(p.y) - 8; yy--) if (solid(W.world.get(x, yy - 1, z)) && !solid(W.world.get(x, yy, z)) && !solid(W.world.get(x, yy + 1, z)) && !BLOCKS[W.world.get(x, yy, z)]?.liquid) { y = yy; break; } }
    else { const g = W.world.ground(x, z); const top = W.world.get(x, g, z); if (g > 0 && !BLOCKS[W.world.get(x, g + 1, z)]?.liquid && ![B.LEAVES, B.NEEDLES, B.FRONDS, B.CACTUS].includes(top) && !solid(W.world.get(x, g + 2, z))) y = g + 1; }
    if (y < 1 || here.some(o => Math.hypot(o.x - x, o.z - z) < 12)) continue;
    const late = f > 0.8, r = Math.random();
    let type = W.blood ? (r < 0.24 ? "zombie" : r < 0.4 ? "skeleton" : r < 0.55 ? "archer" : r < 0.7 ? "spider" : r < 0.82 ? "boomer" : "brute")
      : r < 0.32 ? "zombie" : r < 0.5 ? "skeleton" : r < 0.62 ? "spider" : r < 0.72 ? "boomer" : r < (late ? 0.86 : 0.92) ? "archer" : "brute";
    const bi = W.world.column(x, z).biome;
    if (type === "zombie" && (bi === "desert" || bi === "badlands")) type = "mummy";
    if (type === "zombie" && (bi === "beach" || bi === "swamp" || bi === "sea")) type = "drowned";
    if ((type === "skeleton" || type === "archer") && (bi === "tundra" || W.world.column(x, z).peak)) type = "frost";
    const M = MOBS[type];
    const m = { id: W.seq++, type, x: x + 0.5, y, z: z + 0.5, vx: 0, vy: 0, vz: 0, yaw: 0, hp: M.hp, max: M.hp, atkAt: now + 800, state: "rise", until: now + 1000, look: Math.floor(Math.random() * 6), ground: false, burn: 0, hitAt: 0 };
    W.mobs.set(m.id, m); emit(W, { e: "rise", id: m.id });
    return;
  }
}
// cows, pigs, sheep and chickens wander in on grass during the day, a few at a time, in little groups
function spawnAnimals(W, now, f, here) {
  if (isNight(f) || !here.length || now < W.herdAt) return;
  W.herdAt = now + 4000;
  if ([...W.mobs.values()].filter(m => MOBS[m.type].passive && m.type !== "villager" && !m.tame).length >= Math.min(24, 6 + here.length * 3)) return;
  const p = here[Math.floor(Math.random() * here.length)];
  for (let tries = 0; tries < 5; tries++) {
    const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 20, x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d);
    const g = W.world.ground(x, z); if (g <= 0 || W.world.get(x, g, z) !== B.GRASS || solid(W.world.get(x, g + 1, z)) || solid(W.world.get(x, g + 2, z))) continue;
    if (here.some(o => Math.hypot(o.x - x, o.z - z) < 14)) continue;
    const bi = W.world.column(x, z).biome, types = Object.keys(ANIMALS).filter(k => !ANIMALS[k].wild || ANIMALS[k].wild.includes(bi)), type = types[Math.floor(Math.random() * types.length)], A = ANIMALS[type], n = type === "wolf" ? 2 + Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const ax = x + (Math.random() - 0.5) * 4, az = z + (Math.random() - 0.5) * 4, ag = W.world.ground(Math.floor(ax), Math.floor(az));
      if (ag <= 0 || solid(W.world.get(Math.floor(ax), ag + 1, Math.floor(az)))) continue;
      const m = { id: W.seq++, type, x: ax, y: ag + 1, z: az, vx: 0, vy: 0, vz: 0, yaw: Math.random() * 6.28, hp: A.hp, max: A.hp, state: "walk", look: Math.floor(Math.random() * 6), ground: false, burn: 0, hitAt: 0, wanderAt: 0, wx: 0, wz: 0, fleeUntil: 0 };
      W.mobs.set(m.id, m);
    }
    return;
  }
}
function animalTick(W, m, now, dt) {
  const A = MOBS[m.type];
  if (!m.state || m.state === "dead") { if (now > m.until) W.mobs.delete(m.id); return; }
  const owner = m.tame ? W.players.get(m.owner) : null;
  if (m.tame && !owner?.sock) { W.mobs.delete(m.id); return; }
  if (!m.tame && ![...W.players.values()].some(p => p.sock && Math.hypot(p.x - m.x, p.z - m.z) < 80)) { W.mobs.delete(m.id); return; }
  if (m.rider) {
    // somebody's in the saddle: go where they go
    const r = W.players.get(m.rider); if (r?.sock && !r.dead && r.ride === m.id) { m.x = r.x; m.y = r.y; m.z = r.z; m.yaw = r.yaw; m.vx = m.vy = m.vz = 0; return; } m.rider = null; if (r?.ride === m.id) r.ride = null;
  }
  let speed = A.speed;
  if (owner) {
    // a good dog: stay close, and go after anything nasty near you
    let prey = null, pd = 9;
    if (A.fights) for (const o of W.mobs.values()) { if (o === m || o.state === "dead" || o.state === "rise" || MOBS[o.type]?.passive) continue; const d = Math.hypot(o.x - owner.x, o.z - owner.z); if (d < pd) { pd = d; prey = o; } }
    const goal = prey ?? owner, gx = goal.x - m.x, gz = goal.z - m.z, gd = Math.hypot(gx, gz) || 1;
    if (!prey && gd > 26) { m.x = owner.x + 1; m.y = owner.y + 0.5; m.z = owner.z + 1; m.vx = m.vz = 0; }
    if (prey ? gd > 1.2 : gd > 3) { m.wx = gx / gd; m.wz = gz / gd; speed = A.speed * (prey ? 3 : gd > 6 ? 3 : 1.8); } else { m.wx = m.wz = 0; }
    if (prey && gd < 1.6 && now > (m.biteAt ?? 0)) { m.biteAt = now + 800; m.act = "swing"; m.actAt = now; damageMob(W, prey, owner, 4, now, false, m); }
  } else if (m.type === "villager" && Math.hypot(m.x - m.hx, m.z - m.hz) > 12 && now > m.wanderAt) {
    const gx = m.hx - m.x, gz = m.hz - m.z, gd = Math.hypot(gx, gz) || 1; m.wx = gx / gd; m.wz = gz / gd; m.wanderAt = now + 2500;
  } else if (now < m.fleeUntil) { speed = A.speed * 2.6; }
  else if (now > m.wanderAt) {
    // stand about for a bit, then amble somewhere nearby
    m.wanderAt = now + 2500 + Math.random() * 4500;
    if (Math.random() < 0.45) { m.wx = 0; m.wz = 0; } else { const a = Math.random() * Math.PI * 2; m.wx = Math.cos(a); m.wz = Math.sin(a); }
  }
  const wantX = m.wx * speed, wantZ = m.wz * speed;
  if (Math.hypot(wantX, wantZ) > 0.05) m.yaw = Math.atan2(-wantX, -wantZ);
  const inWater = BLOCKS[W.world.get(Math.floor(m.x), Math.floor(m.y + 0.3), Math.floor(m.z))]?.liquid;
  m.vx += (wantX - m.vx) * Math.min(1, dt * 6); m.vz += (wantZ - m.vz) * Math.min(1, dt * 6);
  m.vy = inWater ? Math.min(2, m.vy + 12 * dt) : Math.max(-30, m.vy - PLAYER.gravity * dt);
  const r = moveBody(W.world, m, m.vx * dt, m.vy * dt, m.vz * dt, A.w, A.h);
  if (r.ground) m.ground = true; else if (m.vy < -1) m.ground = false;
  if (r.wall && (m.ground || inWater)) { if (Math.random() < 0.6) m.vy = 7.6; else { m.wx = -m.wx; m.wz = -m.wz; } m.ground = false; }
  // don't walk off a cliff
  const ahead = W.world.ground(Math.floor(m.x + m.wx * 0.8), Math.floor(m.z + m.wz * 0.8), Math.floor(m.y) + 1);
  if (now >= m.fleeUntil && ahead >= 0 && ahead < m.y - 3) { m.wx = -m.wx; m.wz = -m.wz; }
  if (m.y < -10) W.mobs.delete(m.id);
}
function lineClear(W, ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz); if (L < 0.01) return true;
  let clear = true;
  raycast(ax, ay, az, dx / L, dy / L, dz / L, L, (x, y, z) => { if (solid(W.world.get(x, y, z)) && !BLOCKS[W.world.get(x, y, z)]?.see) { clear = false; return true; } return false; });
  return clear;
}
function mobTick(W, m, now, dt) {
  if (MOBS[m.type]?.passive) return animalTick(W, m, now, dt);
  const M = MOBS[m.type], f = dayFrac(W.t0, now);
  if (m.state === "dead") { if (now > m.until) W.mobs.delete(m.id); return; }
  if (m.state === "rise") { if (now > m.until) m.state = "walk"; return; }
  // the sun burns them up, unless they're under cover, it's storming, or they don't mind daylight
  const covered = W.world.ground(Math.floor(m.x), Math.floor(m.z)) > m.y + 2;
  if (!isNight(f) && !covered && !stormy(W) && !M.day) { m.burn += dt; m.hp -= 6 * dt; if (m.hp <= 0) { m.state = "dead"; m.until = now + 1500; emit(W, { e: "burn", id: m.id }); return; } }
  let target = null, best = 40;
  for (const p of W.players.values()) { if (!p.sock || p.dead) continue; const d = Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z); if (d < best) { best = d; target = p; } }
  if (!target && ![...W.players.values()].some(p => p.sock && Math.hypot(p.x - m.x, p.z - m.z) < 80)) { W.mobs.delete(m.id); return; }
  let wantX = 0, wantZ = 0;
  if (target) {
    const dx = target.x - m.x, dz = target.z - m.z, dh = Math.hypot(dx, dz) || 1, dy = target.y - m.y;
    m.yaw = Math.atan2(-dx, -dz);
    if (M.shot) {
      const sees = best < M.reach && lineClear(W, m.x, m.y + 1.5, m.z, target.x, target.y + 1.5, target.z);
      if (best < M.keep) { wantX = -dx / dh; wantZ = -dz / dh; } else if (!sees) { wantX = dx / dh; wantZ = dz / dh; }
      if (sees && now > m.atkAt) {
        m.atkAt = now + M.every * 1000; m.act = "shoot"; m.actAt = now;
        // aim a little ahead and up, for the drop
        const T = best / M.shot, tx = target.x + (target.vx ?? 0) * T * 0.5, tz = target.z + (target.vz ?? 0) * T * 0.5, ty = target.y + 1.2 + best * 0.035;
        const ax = tx - m.x, ay = ty - (m.y + 1.5), az = tz - m.z, L = Math.hypot(ax, ay, az) || 1;
        W.arrows.push({ id: W.seq++, x: m.x, y: m.y + 1.5, z: m.z, vx: ax / L * M.shot, vy: ay / L * M.shot, vz: az / L * M.shot, until: now + 3000, dmg: M.dmg, chill: M.chill ?? 0 });
        emit(W, { e: "shoot", id: m.id });
      }
    } else if (M.fuse) {
      // a boomer: get close, hiss, and go off
      if (!m.fuseAt && dh < M.reach && Math.abs(dy) < 2.5) { m.fuseAt = now; m.act = "fuse"; m.actAt = now; emit(W, { e: "hiss", id: m.id }); }
      if (m.fuseAt && dh > M.reach * 2.4) { m.fuseAt = 0; m.act = null; }
      if (m.fuseAt && now - m.fuseAt > M.fuse * 1000) { m.state = "dead"; m.until = now + 200; m.fuseAt = 0; explode(W, m.x, m.y + 0.8, m.z, M.blast, now); return; }
      if (!m.fuseAt && dh > 1.2) { wantX = dx / dh; wantZ = dz / dh; }
    } else {
      if (dh > M.reach * 0.8) { wantX = dx / dh; wantZ = dz / dh; }
      if (dh < M.reach && Math.abs(dy) < (M.boss ? 3.5 : 1.8) && now > m.atkAt) {
        m.atkAt = now + M.every * (m.mad ? 700 : 1000); m.act = "swing"; m.actAt = now; emit(W, { e: "swing", id: m.id });
        if (M.boss) { emit(W, { e: "slam", x: +m.x.toFixed(1), y: +m.y.toFixed(1), z: +m.z.toFixed(1) }); for (const p of live(W)) { const d = Math.hypot(p.x - m.x, p.z - m.z); if (d < 4.5 && Math.abs(p.y - m.y) < 3) hurt(W, p, Math.round(M.dmg * (1 - d / 6)), "mob", now); } }
        else hurt(W, target, M.dmg, "mob", now);
      }
      // past half its health the colossus gets angry: faster, swings sooner, and calls for help more often
      if (M.boss && !m.mad && m.hp < m.max / 2) { m.mad = true; m.callAt = now; emit(W, { e: "enrage", id: m.id }); }
      if (M.boss && now > m.callAt) { m.callAt = now + (m.mad ? 9000 : 14000); for (let k = 0; k < 2; k++) { const t2 = Math.random() < 0.5 ? "skeleton" : "brute", M2 = MOBS[t2], a = Math.random() * 6.28; const ax = m.x + Math.cos(a) * 3, az = m.z + Math.sin(a) * 3, g2 = W.world.ground(Math.floor(ax), Math.floor(az)); if (g2 < 1) continue; const add = { id: W.seq++, type: t2, x: ax, y: g2 + 1, z: az, vx: 0, vy: 0, vz: 0, yaw: 0, hp: M2.hp, max: M2.hp, atkAt: now + 1200, state: "rise", until: now + 1000, look: rint(0, 5), ground: false, burn: 0, hitAt: 0 }; W.mobs.set(add.id, add); emit(W, { e: "rise", id: add.id }); } }
    }
  }
  const inWater = BLOCKS[W.world.get(Math.floor(m.x), Math.floor(m.y + 0.5), Math.floor(m.z))]?.liquid;
  // slimes get about in hops
  if (M.hops) { if (m.ground && now > (m.hopAt ?? 0) && Math.hypot(wantX, wantZ) > 0.1) { m.hopAt = now + 700 + Math.random() * 500; m.vy = 6.8; m.ground = false; } if (m.ground) { wantX = 0; wantZ = 0; } }
  const sp = M.speed * (m.mad ? 1.35 : 1) * (inWater && !M.swims ? 0.5 : 1) * (now < m.hitAt + 300 ? 0.3 : 1) * (m.fuseAt ? 0.2 : 1);
  m.vx += (wantX * sp - m.vx) * Math.min(1, dt * 8); m.vz += (wantZ * sp - m.vz) * Math.min(1, dt * 8);
  m.vy = inWater ? Math.min(2.5, m.vy + 14 * dt) : Math.max(-30, m.vy - PLAYER.gravity * dt);
  const r = moveBody(W.world, m, m.vx * dt, m.vy * dt, m.vz * dt, M.w, M.h);
  if (r.ground) m.ground = true; else if (m.vy < -1) m.ground = false;
  // hop up a block that's in the way
  if (r.wall && (m.ground || inWater) && Math.hypot(wantX, wantZ) > 0.1) { m.vy = 8.2; m.ground = false; }
  if (m.y < -10) W.mobs.delete(m.id);
}
function arrowTick(W, now, dt) {
  W.arrows = W.arrows.filter(a => {
    if (now > a.until) return false;
    a.vy -= 9 * dt;
    const steps = 3; for (let i = 0; i < steps; i++) {
      a.x += a.vx * dt / steps; a.y += a.vy * dt / steps; a.z += a.vz * dt / steps;
      if (solid(W.world.get(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z)))) { emit(W, { e: "thunk", x: +a.x.toFixed(2), y: +a.y.toFixed(2), z: +a.z.toFixed(2) }); return false; }
      if (a.by) {
        const shooter = W.players.get(a.by);
        for (const m of W.mobs.values()) {
          if (m.state === "dead" || m.state === "rise") continue; const M = MOBS[m.type];
          if (Math.abs(a.x - m.x) < M.w / 2 + 0.15 && Math.abs(a.z - m.z) < M.w / 2 + 0.15 && a.y > m.y && a.y < m.y + M.h) { if (shooter) damageMob(W, m, shooter, a.dmg, now, false, a); return false; }
        }
        continue;
      }
      for (const p of W.players.values()) if (p.sock && !p.dead && Math.abs(a.x - p.x) < 0.45 && Math.abs(a.z - p.z) < 0.45 && a.y > p.y && a.y < p.y + PLAYER.h) { hurt(W, p, a.dmg, "arrow", now); if (a.chill && !p.dead) send(p, { t: "chill", ms: a.chill }); return false; }
    }
    return true;
  });
}
// what a monster leaves for whoever finished it off
function mobLoot(type, blood = false) {
  const got = [], r = () => Math.random();
  if (blood && !ANIMALS[type]) { const a = mobLoot(type), b = mobLoot(type); return [...a, ...b]; }
  if (ANIMALS[type]) { for (const [id, lo, hi, p] of ANIMALS[type].drops) { const n = lo + Math.floor(r() * (hi - lo + 1)); if (n > 0 && r() < p) got.push({ id, n }); } return got; }
  if (PEOPLE[type]) return got;
  if (type === "colossus") { got.push({ id: 126, n: 3 }, { id: 125, n: 8 + Math.floor(r() * 8) }, { id: 110, n: 2 }, { id: "w", key: BLADES[Math.floor(r() * BLADES.length)], r: "legendary" }); return got; }
  const T = { zombie: [[101, 0.3], [102, 0.1], [107, 0.25]], skeleton: [[101, 0.3], [102, 0.18], [144, 0.6]], archer: [[101, 0.25], [102, 0.25], [144, 0.5], [124, 0.4]], brute: [[102, 0.65], [103, 0.3], [101, 0.4], [144, 0.6]],
    spider: [[146, 0.8], [146, 0.4]], boomer: [[147, 0.85], [147, 0.3]], mummy: [[146, 0.5], [144, 0.5], [103, 0.08], [125, 0.06]], slime: [[145, 0.7]], slimelet: [[145, 0.3]],
    frost: [[144, 0.6], [124, 0.5], [B.PACKED_ICE, 0.3], [125, 0.06]], drowned: [[141, 0.5], [103, 0.12], [107, 0.2], [125, 0.07]] }[type] ?? [];
  for (const [id, p] of T) if (r() < p) got.push({ id, n: id === 101 ? 1 + Math.floor(r() * 2) : 1 });
  if (r() < (type === "brute" ? 0.07 : 0.04)) got.push({ id: 110, n: 1 });
  if (r() < (type === "brute" ? 0.12 : 0.035)) { const x = r(), rar = x < 0.55 ? "common" : x < 0.85 ? "rare" : x < 0.97 ? "epic" : "legendary"; got.push({ id: "w", key: BLADES[Math.floor(r() * BLADES.length)], r: rar }); }
  return got;
}

// every so often each growing plant may move on a stage: sprout, young, ripe (about 3 to 5 minutes all told)
function growCrops(W, now) {
  if (now < W.growAt || !W.crops.size) return;
  W.growAt = now + 15_000;
  for (const k of [...W.crops]) {
    const [x, y, z] = k.split(",").map(Number), id = W.world.get(x, y, z);
    if (!isCrop(id) || id === B.WHEAT) { W.crops.delete(k); continue; }
    if (W.world.get(x, y - 1, z) !== B.FARMLAND) continue;
    if (Math.random() < 0.3) { const next = id + 1; W.world.set(x, y, z, next); emit(W, { e: "set", x, y, z, b: next }); W.dirty = true; if (next === B.WHEAT) W.crops.delete(k); }
  }
}
// count the days; every fifth night is a Blood Moon: more monsters, nastier ones, and double the loot
function dayTick(W, now) {
  const night = isNight(dayFrac(W.t0, now));
  if (W.wasNight === true && !night) { W.day++; W.dirty = true; emit(W, { e: "dawn", day: W.day }); }
  if (W.wasNight === false && night) emit(W, { e: "dusk", day: W.day, blood: W.day % 5 === 0 });
  W.wasNight = night; W.blood = night && W.day % 5 === 0;
}
function tick(W, now) {
  const dt = 1 / TICK;
  if (now > W.killsAt) { W.killsAt = now + 15_000; flushKills(W); }
  dayTick(W, now);
  for (const p of W.players.values()) {
    if (p.dead && now > p.deadUntil && p.sock) respawn(W, p);
    // mend slowly when nothing's hurt you for a while
    if (!p.dead && p.hp < MAX_HP && now - p.hurtAt > 6000 && now - (p.healAt ?? 0) > 3500) { p.hp++; p.healAt = now; }
  }
  spawnMobs(W, now);
  weatherTick(W, now); fuseTick(W, now); fishTick(W, now); townsfolk(W, now); swampSlimes(W, now); bossTick(W, now);
  growCrops(W, now);
  for (const m of W.mobs.values()) mobTick(W, m, now, dt);
  arrowTick(W, now, dt);
  broadcast(W, now);
  // nobody here for a minute: put the world away
  if (W.players.size && [...W.players.values()].some(p => p.sock)) W.idleSince = now;
  else if (!W.tgs.size && now - W.idleSince > 60_000) closeWorld(W);
}
function snapshot(W, now) {
  return { t: "s", now, f: +dayFrac(W.t0, now).toFixed(5), day: W.day, blood: W.blood ? 1 : 0, wx: W.weather.kind,
    ps: [...W.players.values()].filter(p => p.sock).map(p => [p.id, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +p.yaw.toFixed(2), +p.pitch.toFixed(2), p.hp, heldOf(p), p.act, p.actAt, p.dead ? 1 : 0, p.look]),
    ms: [...W.mobs.values()].map(m => [m.id, m.type, +m.x.toFixed(2), +m.y.toFixed(2), +m.z.toFixed(2), +m.yaw.toFixed(2), Math.max(0, Math.ceil(m.hp)), m.max, m.tame && m.state !== "dead" ? "tame" : m.state, m.look, m.act, m.actAt, m.burn > 0 ? 1 : 0, m.rider ?? 0]),
    ar: W.arrows.map(a => [a.id, +a.x.toFixed(2), +a.y.toFixed(2), +a.z.toFixed(2), +a.vx.toFixed(1), +a.vy.toFixed(1), +a.vz.toFixed(1)]) };
}
// what other people see in your hand
const heldOf = p => { const s = p.inv?.[p.held]; return !s ? null : s.id === "w" ? `w:${s.key}:${s.r}` : String(s.id); };
function broadcast(W, now) {
  const ev = W.events; W.events = [];
  const snap = JSON.stringify(snapshot(W, now)).slice(0, -1);
  for (const p of W.players.values()) {
    if (!p.sock || p.sock.readyState !== 1) continue;
    // block changes must never be skipped; a snapshot can be, if someone's connection is backed up
    if (ev.length) p.pend.push(...ev);
    if (p.pend.length > 4000) { try { p.sock.close(4001, "too far behind"); } catch { /* fine */ } continue; }
    if (p.sock.bufferedAmount > 256_000) continue;
    p.sock.send(`${snap},"ev":${JSON.stringify(p.pend)},"me":${JSON.stringify({ hp: p.hp, dead: p.dead, kills: p.stats.kills })}}`); p.pend = [];
  }
}

// ---- what people do ----
const eyeDist = (p, x, y, z) => Math.hypot(x + 0.5 - p.x, y + 0.5 - (p.y + PLAYER.eye), z + 0.5 - p.z);
function breakBlock(W, p, x, y, z, now) {
  const id = W.world.get(x, y, z);
  if (p.dead || !breakable(id) || eyeDist(p, x, y, z) > REACH + 1.5 || y < 1) return send(p, { t: "set", x, y, z, b: id });
  if (BLOCKS[id]?.chest && (W.crates.get(`${x},${y},${z}`) ?? []).some(Boolean)) { send(p, { t: "set", x, y, z, b: id }); return send(p, { t: "note", text: "Empty the chest before you break it." }); }
  if (BLOCKS[id]?.loot && !W.crates.has(`${x},${y},${z}`)) { const spill = lootFor(W, x, y, z).filter(Boolean); if (spill.length) give(p, spill); }
  if (BLOCKS[id]?.chest) W.crates.delete(`${x},${y},${z}`);
  if (isDoor(id)) { const oy = BLOCKS[id].door === "bottom" ? y + 1 : y - 1; if (isDoor(W.world.get(x, oy, z))) { W.world.set(x, oy, z, 0); emit(W, { e: "set", x, y: oy, z, b: 0 }); } }
  const got = []; const give = (gid, n = 1) => { if (gid !== null && gid !== undefined) got.push({ id: gid, n }); };
  W.world.set(x, y, z, 0); emit(W, { e: "set", x, y, z, b: 0, by: p.id });
  const d = dropOf(id);
  if (id === B.LEAVES || id === B.NEEDLES || id === B.FRONDS || id === B.JUNGLE_LEAVES || id === B.CHERRY_LEAVES) { if (Math.random() < 0.06) give(100); if (id !== B.NEEDLES && Math.random() < 0.045) give(137); }
  else if (id === B.MELON) give(138, 3 + Math.floor(Math.random() * 3));
  else if (id === B.RED_CAP || id === B.BROWN_CAP) { if (Math.random() < 0.4) give(d); }
  else if (id === B.BAMBOO) { give(B.BAMBOO); for (let yy = y + 1; yy < H && W.world.get(x, yy, z) === B.BAMBOO; yy++) { W.world.set(x, yy, z, 0); emit(W, { e: "set", x, y: yy, z, b: 0 }); give(B.BAMBOO); } }
  else if (id === B.TALL_GRASS) { if (Math.random() < 0.2) give(118); }
  else if (id === B.WHEAT) { give(107, 1 + Math.floor(Math.random() * 2)); give(118, 1 + Math.floor(Math.random() * 2)); }
  else if (isCrop(id)) give(118);
  else give(d);
  // a plant or torch standing on it falls too
  const up = W.world.get(x, y + 1, z);
  if (needsFloor(up)) { W.world.set(x, y + 1, z, 0); emit(W, { e: "set", x, y: y + 1, z, b: 0 }); if (up === B.WHEAT) { give(107); give(118); } else if (isCrop(up)) give(118); else if (up !== B.TALL_GRASS) give(dropOf(up)); W.crops.delete(`${x},${y + 1},${z}`); }
  W.crops.delete(`${x},${y},${z}`);
  p.stats.mined++; W.dirty = true;
  if (got.length) give(p, got);
}
function placeBlock(W, p, x, y, z, id) {
  const here = W.world.get(x, y, z);
  const fits = placeable(id) && !p.dead && y >= 1 && y < H - 1 && eyeDist(p, x, y, z) <= REACH + 1.5 && (here === 0 || BLOCKS[here]?.liquid || here === B.TALL_GRASS);
  const touching = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => { const n = W.world.get(x + a, y + b, z + c); return n !== 0 && !BLOCKS[n]?.liquid; });
  const floorOk = isCrop(id) ? id === B.SPROUT && W.world.get(x, y - 1, z) === B.FARMLAND : !needsFloor(id) || solid(W.world.get(x, y - 1, z));
  // not inside anyone (or anything)
  const inside = BLOCKS[id]?.solid && ([...W.players.values()].some(o => o.sock && !o.dead && Math.abs(o.x - x - 0.5) < 0.8 && Math.abs(o.z - z - 0.5) < 0.8 && o.y < y + 1 && o.y + PLAYER.h > y)
    || [...W.mobs.values()].some(m => Math.abs(m.x - x - 0.5) < 0.8 && Math.abs(m.z - z - 0.5) < 0.8 && m.y < y + 1 && m.y + 1.8 > y));
  const roomAbove = id !== B.DOOR || (() => { const a = W.world.get(x, y + 1, z); return y + 1 < H && (a === 0 || a === B.TALL_GRASS); })();
  // you have to actually have it (seeds become a sprout); prefer the slot in your hand
  const need = id === B.SPROUT ? 118 : id, slot = p.inv?.[p.held]?.id === need ? p.held : (p.inv ?? []).findIndex(o => o && o.id === need);
  if (slot < 0) return send(p, { t: "set", x, y, z, b: here, no: true, id });
  if (!fits || !touching || !floorOk || inside || !roomAbove || W.world.editCount() >= MAX_EDITS) { if (id === B.DOOR) send(p, { t: "set", x, y: y + 1, z, b: W.world.get(x, y + 1, z) }); return send(p, { t: "set", x, y, z, b: here, no: true, id }); }
  if (id === B.DOOR) { W.world.set(x, y + 1, z, B.DOOR_TOP); emit(W, { e: "set", x, y: y + 1, z, b: B.DOOR_TOP }); }
  W.world.set(x, y, z, id); emit(W, { e: "set", x, y, z, b: id, by: p.id }); p.stats.placed++; W.dirty = true;
  const o = p.inv[slot]; o.n--; if (o.n <= 0) p.inv[slot] = null;
  if (id === B.SPROUT) W.crops.add(`${x},${y},${z}`);
}
function hitMob(W, p, id, now) {
  const m = W.mobs.get(id); if (!m || p.dead || m.state === "dead" || now < p.atkAt) return;
  if (Math.hypot(m.x - p.x, m.y + 0.9 - (p.y + PLAYER.eye), m.z - p.z) > 4.6) return;
  p.atkAt = now + 330;
  const s = p.inv?.[p.held] ?? null, crit = (p.vy ?? 0) < -1.5;
  damageMob(W, m, p, Math.round(damageOf(s) * (crit ? 1.5 : 1)), now, crit);
}
/** A sword, a fist or an arrow landing on a monster or an animal. */
function damageMob(W, m, p, dmg, now, crit = false, from = p) {
  m.hp -= dmg; m.hitAt = now;
  const dx = m.x - from.x, dz = m.z - from.z, L = Math.hypot(dx, dz) || 1; m.vx = dx / L * 7; m.vz = dz / L * 7; m.vy = 5;
  if (MOBS[m.type]?.passive) { m.fleeUntil = now + 4000; m.wx = dx / L; m.wz = dz / L; }
  emit(W, { e: "hit", id: m.id, dmg, by: p.id, crit });
  if (m.hp <= 0) {
    m.state = "dead"; m.until = now + 1500; if (m.pet) { const o = W.players.get(m.owner); if (o) { o.pets = o.pets.filter(q => q !== m.pet); if (o.ride === m.id) o.ride = null; } m.rider = null; }
    if (!MOBS[m.type]?.passive) { p.stats.kills++; W.killLog.set(p.id, (W.killLog.get(p.id) ?? 0) + 1); } // animals don't count toward the monster prize
    emit(W, { e: "kill", id: m.id, by: p.id, type: m.type });
    if (m.type === "slime") for (let k = 0; k < 2; k++) { const S = MOBS.slimelet, add = { id: W.seq++, type: "slimelet", x: m.x + (k ? 0.4 : -0.4), y: m.y + 0.3, z: m.z, vx: 0, vy: 4, vz: 0, yaw: 0, hp: S.hp, max: S.hp, atkAt: now + 900, state: "walk", look: 0, ground: false, burn: 0, hitAt: 0, hopAt: now + 400 }; W.mobs.set(add.id, add); }
    if (m.type === "colossus") emit(W, { e: "bossdown", by: p.id, name: p.name });
    const got = mobLoot(m.type, W.blood); if (got.length) give(p, got, { from: m.type });
  }
}
// keep someone's pack the way their browser has it, as long as it looks like a pack
// ---- the bot owner's commands (typed in chat with a slash). Only the owner can use them; the server checks. ----
let OWNER = null;
const TIMES = { dawn: 0.995, morning: 0.1, day: 0.3, noon: 0.42, dusk: 0.63, evening: 0.63, night: 0.8, midnight: 0.85 };
const findItem = q => {
  const n = String(q ?? "").toLowerCase().replace(/[_-]+/g, " ").trim(); if (!n) return null;
  if (/^\d+$/.test(n)) { const id = Number(n); return BLOCKS[id] || ITEMS[id] ? id : null; }
  for (const T of [BLOCKS, ITEMS]) for (const [id, b] of Object.entries(T)) if (b?.name?.toLowerCase() === n) return Number(id);
  for (const T of [BLOCKS, ITEMS]) for (const [id, b] of Object.entries(T)) if (b?.name?.toLowerCase().includes(n)) return Number(id);
  return null;
};
const findPlayer = (W, q) => { const n = String(q ?? "").toLowerCase(); return [...W.players.values()].find(o => o.sock && o.name.toLowerCase() === n) ?? [...W.players.values()].find(o => o.sock && o.name.toLowerCase().startsWith(n)) ?? null; };
function spawnMob(W, type, x, y, z, now) {
  const M = MOBS[type]; if (!M) return null;
  const m = { id: W.seq++, type, x, y, z, vx: 0, vy: 0, vz: 0, yaw: 0, hp: M.hp, max: M.hp, atkAt: now + 800, state: "rise", until: now + 900, look: Math.floor(Math.random() * 6), ground: false, burn: 0, hitAt: 0, callAt: now + 12000 };
  if (M.boss) { m.hp = m.max = M.hp + live(W).length * 80; emit(W, { e: "boss", id: m.id, name: M.name }); }
  W.mobs.set(m.id, m); emit(W, { e: "rise", id: m.id }); return m;
}
const HELP = [
  "/fly, /noclip, /xray, /god: switch each one on or off",
  "/speed 1-5: how fast you move (1 is normal)",
  "/tp x y z, /tp name: go somewhere or to someone. /bring name: pull them to you",
  "/give item [count]: e.g. /give diamond 10 or /give tnt",
  "/heal, /clear: fill your hearts, or empty your pack",
  "/time day|noon|dusk|night|midnight, /weather clear|rain|storm",
  "/summon mob [count]: e.g. /summon boomer 3 or /summon colossus. /killall clears out the monsters",
  "/kick name: send someone out of this world",
];
const PLAYER_HELP = [
  "/who: who's in the world right now",
  "/msg name text: whisper to someone (/r text answers the last whisper)",
  "/me text: say what you're doing, e.g. /me waves",
  "/coords: share where you are with everyone",
  "/home, /spawn: head back to your bed or to spawn (every 2 minutes, and not while you're fighting)",
  "/stuck: pops you up to the surface if you're trapped",
  "/day: what day it is and how long until night",
  "/roll [max]: roll a die (6 sides unless you say otherwise)",
  "/afk: let everyone know you've stepped away",
];
const moveTo = (o, x, y, z) => { o.x = x; o.y = y; o.z = z; o.vx = o.vy = o.vz = 0; o.lastIn = 0; send(o, { t: "fix", x, y, z }); };
function command(W, p, text, now) {
  const [cmd, ...args] = text.slice(1).trim().split(/\s+/), c = (cmd ?? "").toLowerCase(), say = t => send(p, { t: "sys", text: t });
  const all = t => emit(W, { e: "chat", id: p.id, name: "★", text: t });
  // ---- for everyone ----
  if (c === "help" || c === "?" || c === "commands") { for (const l of PLAYER_HELP) say(l); if (p.admin) say("You're the bot owner, so you also have the owner commands. Type /admin to see them."); return; }
  if (c === "who" || c === "online" || c === "list") { const here = [...W.players.values()].filter(o => o.sock); return say(`${here.length} here: ${here.map(o => o.name + (o.afk ? " (away)" : "")).join(", ")}`); }
  if (c === "msg" || c === "w" || c === "tell" || c === "whisper" || c === "r") {
    const to = c === "r" ? W.players.get(p.lastWhisper) : findPlayer(W, args[0]), body = (c === "r" ? args : args.slice(1)).join(" ").slice(0, 120);
    if (!to?.sock) return say(c === "r" ? "Nobody to answer yet." : "Nobody here by that name.");
    if (to === p) return say("Talking to yourself?");
    if (!body) return say(c === "r" ? "Usage: /r text" : "Usage: /msg name text");
    if (now < (p.chatAt ?? 0)) return; p.chatAt = now + 700;
    send(to, { t: "sys", text: `${p.name} whispers: ${body}` }); to.lastWhisper = p.id; p.lastWhisper = to.id;
    return say(`You whisper to ${to.name}: ${body}`);
  }
  if (c === "me") { const body = args.join(" ").slice(0, 120); if (!body || now < (p.chatAt ?? 0)) return; p.chatAt = now + 700; return all(`${p.name} ${body}`); }
  if (c === "coords" || c === "where") { if (now < (p.chatAt ?? 0)) return; p.chatAt = now + 2000; return all(`${p.name} is at X ${Math.floor(p.x)}, Y ${Math.floor(p.y)}, Z ${Math.floor(p.z)}`); }
  if (c === "home" || c === "spawn") {
    if (p.dead) return;
    if (now - (p.hurtAt ?? 0) < 10_000) return say("You can't leave in the middle of a fight. Give it a few seconds.");
    if (now < (p.tpAt ?? 0)) return say(`Not yet. Try again in ${Math.ceil((p.tpAt - now) / 1000)} seconds.`);
    const [x, y, z] = c === "home" && p.spawn ? p.spawn : W.spawn;
    p.tpAt = now + 120_000; moveTo(p, x, y, z); return say(c === "home" && p.spawn ? "Home, sweet home." : c === "home" ? "You haven't slept in a bed yet, so it's back to spawn." : "Back at spawn.");
  }
  if (c === "stuck") {
    if (now < (p.stuckAt ?? 0)) return say("Give it a moment before trying that again.");
    const inside = solid(W.world.get(Math.floor(p.x), Math.floor(p.y + 0.5), Math.floor(p.z))) || solid(W.world.get(Math.floor(p.x), Math.floor(p.y + 1.5), Math.floor(p.z)));
    if (!inside) return say("You don't look stuck to me. If you're lost, try /home.");
    p.stuckAt = now + 30_000; const g = W.world.ground(Math.floor(p.x), Math.floor(p.z)); moveTo(p, Math.floor(p.x) + 0.5, g + 1, Math.floor(p.z) + 0.5); return say("Popped you up to the surface.");
  }
  if (c === "day" || c === "time" && !p.admin) {
    const f = dayFrac(W.t0, now), night = isNight(f), mins = night ? ((f < 0.985 ? 0.985 - f : 1 - f + 0.985) * DAY_MS) / 60_000 : ((f < 0.64 ? 0.64 - f : 1 - f + 0.64) * DAY_MS) / 60_000;
    return say(`Day ${W.day}. ${night ? `Night, with about ${Math.max(1, Math.round(mins))} minutes until dawn.` : `About ${Math.max(1, Math.round(mins))} minutes until night.`}${W.blood ? " It's a Blood Moon!" : ""}`);
  }
  if (c === "roll") { const max = Math.max(2, Math.min(1000, Math.floor(Number(args[0]) || 6))); if (now < (p.chatAt ?? 0)) return; p.chatAt = now + 1500; return all(`${p.name} rolled ${1 + Math.floor(Math.random() * max)} (out of ${max})`); }
  if (c === "afk") { p.afk = !p.afk; return all(p.afk ? `${p.name} stepped away.` : `${p.name} is back.`); }
  // ---- the owner's ----
  if (!p.admin) return say(`No command called /${c}. Type /help for the list.`);
  if (c === "admin") { for (const l of HELP) say(l); return; }
  p.cheat ??= {};
  const flip = k => { p.cheat[k] = !p.cheat[k]; send(p, { t: "admin", cheat: p.cheat }); say(`${k[0].toUpperCase() + k.slice(1)} is ${p.cheat[k] ? "on" : "off"}.`); };
  if (["fly", "noclip", "xray", "god"].includes(c)) return flip(c);
  if (c === "speed") { const v = Math.max(1, Math.min(5, Number(args[0]) || 1)); p.cheat.speed = v; send(p, { t: "admin", cheat: p.cheat }); return say(`Speed set to ${v}.`); }
  if (c === "tp") {
    if (args.length >= 3) { const [x, y, z] = args.slice(0, 3).map(Number); if (![x, y, z].every(Number.isFinite)) return say("Usage: /tp x y z, or /tp name"); return moveTo(p, x, Math.max(1, Math.min(H + 20, y)), z), say(`Off you go to ${Math.round(x)}, ${Math.round(y)}, ${Math.round(z)}.`); }
    const o = findPlayer(W, args.join(" ")); if (!o) return say("Nobody here by that name."); moveTo(p, o.x, o.y, o.z); return say(`Teleported to ${o.name}.`);
  }
  if (c === "bring") { const o = findPlayer(W, args.join(" ")); if (!o || o === p) return say("Nobody here by that name."); moveTo(o, p.x, p.y, p.z); send(o, { t: "sys", text: `${p.name} pulled you over to them.` }); return say(`Brought ${o.name} to you.`); }
  if (c === "give") {
    const last = args[args.length - 1], hasN = args.length > 1 && /^\d+$/.test(last), n = hasN ? Math.max(1, Math.min(999, Number(last))) : 1, id = findItem((hasN ? args.slice(0, -1) : args).join(" "));
    if (id == null) return say("I don't know that item. Try a name like diamond, tnt, iron pickaxe or cooked meat.");
    const items = []; let left = n; const max = stackOf(id); while (left > 0) { const k = Math.min(left, max); items.push({ id, n: k }); left -= k; }
    give(p, items); return say(`Gave you ${n} ${(BLOCKS[id] ?? ITEMS[id]).name}.`);
  }
  if (c === "heal") { p.hp = MAX_HP; return say("Back to full health."); }
  if (c === "clear") { p.inv = Array(SLOTS).fill(null); invResync(p); W.dirty = true; return say("Your pack is empty."); }
  if (c === "time") { const f = TIMES[(args[0] ?? "").toLowerCase()]; if (f == null) return say("Usage: /time day, noon, dusk, night or midnight"); W.t0 = now - f * DAY_MS; return say(`It's ${args[0].toLowerCase()} now.`); }
  if (c === "weather") { const k = (args[0] ?? "").toLowerCase(); if (!["clear", "rain", "storm"].includes(k)) return say("Usage: /weather clear, rain or storm"); W.weather = { kind: k, until: now + 6 * 60_000 }; emit(W, { e: "weather", kind: k }); return say(`Weather set to ${k}.`); }
  if (c === "summon") {
    const type = (args[0] ?? "").toLowerCase(), n = Math.max(1, Math.min(10, Number(args[1]) || 1)), M = MOBS[type];
    if (!M) return say(`Mobs: ${Object.keys(MOBS).join(", ")}`);
    for (let i = 0; i < (M.boss ? 1 : n); i++) { const a = Math.random() * 6.28, d = M.boss ? 10 : 4 + Math.random() * 3, x = Math.floor(p.x + Math.cos(a) * d), z = Math.floor(p.z + Math.sin(a) * d), g = W.world.ground(x, z); spawnMob(W, type, x + 0.5, Math.max(g + 1, 1), z + 0.5, now); }
    return say(`Summoned ${M.boss ? 1 : n} ${M.name}${!M.boss && n > 1 ? "s" : ""}.`);
  }
  if (c === "killall") { let n = 0; for (const m of W.mobs.values()) if (!MOBS[m.type]?.passive && m.state !== "dead") { m.state = "dead"; m.until = now + 1200; emit(W, { e: "kill", id: m.id, type: m.type }); n++; } return say(`Cleared ${n} monsters.`); }
  if (c === "kick") { const o = findPlayer(W, args.join(" ")); if (!o || o === p) return say("Nobody here by that name."); try { send(o, { t: "sys", text: "The bot owner sent you out of this world." }); o.sock?.close(4001, "kicked"); } catch { /* gone */ } return say(`Kicked ${o.name}.`); }
  return say(`No command called /${c}. Type /help for the list.`);
}

// ---- the server's copy of everyone's pack ----
// Your browser moves things around in your pack and shows changes right away, but only the server hands out new
// items. Every drop, craft and trade happens here too, and a pack your browser sends back can only ever hold what
// the server's copy holds (moved around, or less of it). Anything else gets the server's copy sent back.
const invKey = s => (s.id === "w" ? `w:${s.key}:${s.r}` : String(s.id));
function invTally(inv, armor) {
  const t = new Map();
  for (const s of inv ?? []) if (s) t.set(invKey(s), (t.get(invKey(s)) ?? 0) + (s.id === "w" ? 1 : s.n));
  for (const k of ARMOR_SLOTS) if (armor?.[k] != null) t.set(String(armor[k]), (t.get(String(armor[k])) ?? 0) + 1);
  return t;
}
const invCount = (p, id) => (p.inv ?? []).reduce((n, o) => n + (o && o.id === id ? o.n : 0), 0);
/** Same order as the browser's: top up stacks first, then the first empty slots. Returns whatever didn't fit. */
function invAdd(p, s) {
  if (s.id === "w") { const i = p.inv.findIndex(o => !o); if (i < 0) return 1; p.inv[i] = { id: "w", key: s.key, r: s.r }; return 0; }
  let n = s.n ?? 1; const max = stackOf(s.id);
  for (let i = 0; i < SLOTS && n > 0; i++) { const o = p.inv[i]; if (o && o.id === s.id && o.n < max) { const k = Math.min(n, max - o.n); o.n += k; n -= k; } }
  for (let i = 0; i < SLOTS && n > 0; i++) if (!p.inv[i]) { const k = Math.min(n, max); p.inv[i] = { id: s.id, n: k }; n -= k; }
  return n;
}
/** Same order as the browser's: from the back of the pack forward. */
function invTake(p, id, n) { for (let i = SLOTS - 1; i >= 0 && n > 0; i--) { const o = p.inv[i]; if (o && o.id === id) { const k = Math.min(n, o.n); o.n -= k; n -= k; if (!o.n) p.inv[i] = null; } } }
/** Hand someone new items: they go in the server's copy first, then the browser hears about it. */
function give(p, items, extra = {}) {
  if (!items?.length) return;
  for (const s of items) invAdd(p, s);
  p.iv = (p.iv ?? 0) + 1;
  send(p, { t: "got", items, v: p.iv, ...extra });
}
const invResync = p => { p.iv = (p.iv ?? 0) + 1; send(p, { t: "inv", inv: p.inv, armor: p.armor, held: p.held, v: p.iv }); };
const needsOf = (p, R) => [R.need, ...(R.alt ?? [])].find(list => list.every(([id, n]) => invCount(p, id) >= n));

function cleanInv(list) {
  if (!Array.isArray(list)) return null;
  return list.slice(0, SLOTS).map(s => {
    if (!s || typeof s !== "object") return null;
    if (s.id === "w") return LOOT[s.key] && RARITY[s.r] ? { id: "w", key: String(s.key), r: String(s.r) } : null;
    const id = Number(s.id), n = Math.floor(Number(s.n));
    return (BLOCKS[id] || ITEMS[id]) && n > 0 ? { id, n: Math.min(n, 64) } : null;
  });
}

/** Hooks Blocklands into the dashboard's HTTP server: /activity/realm?m=<match>&t=<sign-in token>. */
export function attachRealm(server, { verify, path = "/activity/realm", log = () => {}, kills = null, ownerId = null }) {
  onKills = kills; OWNER = ownerId ? String(ownerId) : null;
  const wss = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 });
  server.on("upgrade", (req, socket, head) => {
    let url; try { url = new URL(req.url, "http://x"); } catch { return; }
    if (url.pathname !== path) return;
    const user = (() => { try { return verify(url.searchParams.get("t")); } catch { return null; } })();
    const W = worlds.get(byMatch.get(String(url.searchParams.get("m") ?? "")) ?? "");
    if (!user || !W || W.closed) { socket.write("HTTP/1.1 403 Forbidden\r\n\r\n"); socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, ws => {
      let p = W.players.get(user.id);
      if (!p) { p = player(W, user); W.players.set(user.id, p); }
      try { p.sock?.close(4000, "joined again"); } catch { /* fine */ }
      p.sock = ws; p.seen = Date.now(); p.pend = []; p.lastIn = 0; p.admin = Boolean(OWNER && String(user.id) === OWNER);
      // everyone in a session counts toward that session's results
      for (const g of W.tgs) if (!g.ids.includes(user.id)) { g.ids.push(user.id); g.names[user.id] = { name: p.name, avatar: p.avatar }; }
      for (const g of W.tgs) g.base[user.id] ??= { ...p.stats };
      ws.send(JSON.stringify({ ...snapshot(W, Date.now()), t: "hello", you: p.id, seed: W.world.seed, classic: W.classic, spawn: W.spawn, edits: W.world.packEdits(), me: { x: p.x, y: p.y, z: p.z, yaw: p.yaw, hp: p.hp, inv: p.inv, armor: p.armor, held: p.held, v: p.iv ?? 0, look: p.look, stats: p.stats, admin: p.admin, cheat: p.admin ? (p.cheat ?? {}) : {}, home: p.spawn ?? W.spawn },
        roster: [...W.players.values()].map(o => ({ id: o.id, name: o.name, look: o.look })) }));
      p.ride = null; callPets(W, p); emit(W, { e: "join", id: p.id, name: p.name, look: p.look });
      careful(ws, "realm"); ws.on("message", raw => {
        let d; try { d = JSON.parse(raw); } catch { return; }
        const now = Date.now(); p.seen = now;
        if (d.t === "ping") return ws.send(JSON.stringify({ t: "pong", c: d.c, now }));
        if (d.t === "in") {
          const x = Number(d.x), y = Number(d.y), z = Number(d.z); if (![x, y, z].every(Number.isFinite) || p.dead) return;
          const span = Math.max(0.05, (now - (p.lastIn || now - 100)) / 1000);
          // fast enough to sprint and fall, not fast enough to teleport
          const free = p.admin && (p.cheat?.fly || p.cheat?.noclip || (p.cheat?.speed ?? 1) > 1);
          if (p.lastIn && !free && (Math.hypot(x - p.x, z - p.z) > PLAYER.sprint * (p.ride ? 3.2 : [148, 149].includes(p.inv?.[p.held]?.id) ? 2.6 : 1.8) * span + 1.2 || Math.abs(y - p.y) > 45 * span + 1.5)) return send(p, { t: "fix", x: p.x, y: p.y, z: p.z });
          p.vx = (x - p.x) / span; p.vz = (z - p.z) / span; p.vy = (y - p.y) / span;
          p.x = x; p.y = y; p.z = z; p.yaw = Number(d.yaw) || 0; p.pitch = Number(d.pitch) || 0; p.lastIn = now;
          if (Number.isInteger(d.held) && d.held >= 0 && d.held < 9) p.held = d.held;
          return;
        }
        if (d.t === "dig") { p.act = "dig"; p.actAt = now; return; }
        if (d.t === "break") return breakBlock(W, p, Math.floor(d.x), Math.floor(d.y), Math.floor(d.z), now);
        if (d.t === "place") { p.act = "place"; p.actAt = now; return placeBlock(W, p, Math.floor(d.x), Math.floor(d.y), Math.floor(d.z), Number(d.b)); }
        if (d.t === "hit") { p.act = "hit"; p.actAt = now; return hitMob(W, p, Number(d.id), now); }
        if (d.t === "swing") { p.act = "hit"; p.actAt = now; return; }
        if (d.t === "inv") {
          if (Number.isInteger(d.held)) p.held = Math.max(0, Math.min(8, d.held));
          // sent before the browser saw the latest things we gave it; a fresher one is on its way
          if ((d.v ?? 0) !== (p.iv ?? 0)) return;
          const inv = cleanInv(d.inv); if (!inv) return; while (inv.length < SLOTS) inv.push(null);
          const armor = d.armor && typeof d.armor === "object" ? Object.fromEntries(ARMOR_SLOTS.map(k => [k, ITEMS[d.armor[k]]?.armor === k ? Number(d.armor[k]) : null])) : p.armor;
          const have = invTally(p.inv, p.armor);
          for (const [k, n] of invTally(inv, armor)) if (n > (have.get(k) ?? 0)) return invResync(p);
          p.inv = inv; p.armor = armor; W.dirty = true; return;
        }
        if (d.t === "craft") {
          const R = RECIPES[Math.floor(Number(d.i))], list = R && needsOf(p, R); if (!list || p.dead) return invResync(p);
          for (const [id, n] of list) invTake(p, id, n);
          const [oid, on, key, r] = R.out; invAdd(p, oid === "w" ? { id: "w", key, r } : { id: oid, n: on }); W.dirty = true; return;
        }
        if (d.t === "trade") {
          const T = TRADES[Math.floor(Number(d.i))];
          const near = [...W.mobs.values()].some(m => m.type === "villager" && m.state !== "dead" && Math.hypot(m.x - p.x, m.z - p.z) < 8);
          if (!T || p.dead || !near || !T.give.every(([id, n]) => invCount(p, id) >= n)) return invResync(p);
          for (const [id, n] of T.give) invTake(p, id, n);
          invAdd(p, { id: T.get[0], n: T.get[1] }); W.dirty = true; return;
        }
        if (d.t === "eat") { const it = ITEMS[Number(d.id)]; if (!it?.food || p.dead || invCount(p, Number(d.id)) < 1) return; invTake(p, Number(d.id), 1); W.dirty = true; if (now > p.eatAt) { p.eatAt = now + 900; p.hp = Math.min(MAX_HP, p.hp + it.food); emit(W, { e: "eat", id: p.id }); } return; }
        if (d.t === "hurt") { const n = Math.min(20, Math.max(0, Math.round(Number(d.dmg) || 0))); if (["fall", "lava", "drown", "cactus"].includes(d.why)) hurt(W, p, n, d.why, now); return; }
        if (d.t === "till") {
          const x = Math.floor(d.x), y = Math.floor(d.y), z = Math.floor(d.z), id = W.world.get(x, y, z);
          if (!p.dead && (id === B.GRASS || id === B.DIRT) && !solid(W.world.get(x, y + 1, z)) && eyeDist(p, x, y, z) <= REACH + 1.5 && ITEMS[p.inv?.[p.held]?.id]?.tool === "hoe") {
            const up = W.world.get(x, y + 1, z); if (up) { W.world.set(x, y + 1, z, 0); emit(W, { e: "set", x, y: y + 1, z, b: 0 }); }
            W.world.set(x, y, z, B.FARMLAND); emit(W, { e: "set", x, y, z, b: B.FARMLAND, by: p.id }); W.dirty = true;
          } else send(p, { t: "set", x, y, z, b: id });
          return;
        }
        if (d.t === "door") {
          let x = Math.floor(d.x), y = Math.floor(d.y), z = Math.floor(d.z), id = W.world.get(x, y, z);
          if (!isDoor(id) || p.dead || eyeDist(p, x, y, z) > REACH + 1.5) return;
          if (BLOCKS[id].door === "top") { y--; id = W.world.get(x, y, z); if (!isDoor(id)) return; }
          const open = !BLOCKS[id].open;
          W.world.set(x, y, z, open ? B.DOOR_OPEN : B.DOOR); W.world.set(x, y + 1, z, open ? B.DOOR_OPEN_TOP : B.DOOR_TOP);
          emit(W, { e: "set", x, y, z, b: open ? B.DOOR_OPEN : B.DOOR }); emit(W, { e: "set", x, y: y + 1, z, b: open ? B.DOOR_OPEN_TOP : B.DOOR_TOP }); emit(W, { e: "door", x, y, z, open });
          W.dirty = true; return;
        }
        if (d.t === "open" || d.t === "put" || d.t === "take") {
          const x = Math.floor(d.x), y = Math.floor(d.y), z = Math.floor(d.z), key = `${x},${y},${z}`;
          if (p.dead || !BLOCKS[W.world.get(x, y, z)]?.chest || eyeDist(p, x, y, z) > REACH + 2.5) return send(p, { t: "crate", x, y, z, gone: true });
          if (BLOCKS[W.world.get(x, y, z)]?.loot && !W.crates.has(key)) { W.crates.set(key, lootFor(W, x, y, z)); W.dirty = true; }
          const box = W.crates.get(key) ?? Array(CHEST_SLOTS).fill(null);
          if (d.t === "put") {
            const it = cleanInv([d.item])[0]; if (!it) return;
            // it has to come out of your pack (the server's copy of it)
            if (it.id === "w") { const i = p.inv.findIndex(o => o && o.id === "w" && o.key === it.key && o.r === it.r); if (i < 0) return invResync(p); p.inv[i] = null; }
            else { if (invCount(p, it.id) < it.n) return invResync(p); invTake(p, it.id, it.n); }
            let left = it.id === "w" ? 1 : it.n;
            if (it.id !== "w") for (let i = 0; i < CHEST_SLOTS && left > 0; i++) { const o = box[i]; if (o && o.id === it.id && o.n < stackOf(it.id)) { const k = Math.min(left, stackOf(it.id) - o.n); o.n += k; left -= k; } }
            for (let i = 0; i < CHEST_SLOTS && left > 0; i++) if (!box[i]) { box[i] = it.id === "w" ? it : { id: it.id, n: Math.min(left, stackOf(it.id)) }; left -= it.id === "w" ? 1 : box[i].n; }
            // what didn't fit goes back in your pack
            if (left > 0) give(p, [it.id === "w" ? it : { id: it.id, n: left }], { quiet: true });
          } else if (d.t === "take") {
            const i = Math.floor(Number(d.slot)); const it = box[i]; if (!it) return;
            box[i] = null; give(p, [it], { quiet: true });
          }
          if (d.t !== "open") { W.crates.set(key, box); W.dirty = true; emit(W, { e: "crate", x, y, z, items: box }); }
          else send(p, { t: "crate", x, y, z, items: box });
          return;
        }
        if (d.t === "shoot") {
          const held = p.inv?.[p.held];
          if (p.dead || held?.id !== 123 || now < (p.bowAt ?? 0) || invCount(p, 124) < 1) return;
          const dx = Number(d.dx), dy = Number(d.dy), dz = Number(d.dz), L = Math.hypot(dx, dy, dz); if (!(L > 0.5 && L < 1.5)) return;
          p.bowAt = now + ARROW.every; p.act = "shoot"; p.actAt = now; invTake(p, 124, 1);
          const ex = p.x + dx / L * 0.6, ey = p.y + PLAYER.eye - 0.1 + dy / L * 0.6, ez = p.z + dz / L * 0.6;
          W.arrows.push({ id: W.seq++, x: ex, y: ey, z: ez, vx: dx / L * ARROW.speed, vy: dy / L * ARROW.speed, vz: dz / L * ARROW.speed, until: now + 3000, dmg: ARROW.dmg, by: p.id });
          emit(W, { e: "bow", id: p.id });
          return;
        }
        if (d.t === "sleep") {
          const x = Math.floor(d.x), y = Math.floor(d.y), z = Math.floor(d.z);
          if (!p.dead && W.world.get(x, y, z) === B.BED && eyeDist(p, x, y, z) <= REACH + 1.5) { p.spawn = [x + 0.5, y + 1, z + 0.5]; send(p, { t: "note", text: "You'll wake up at this bed from now on." }); W.dirty = true; }
          return;
        }
        if (d.t === "light") {
          const x = Math.floor(d.x), y = Math.floor(d.y), z = Math.floor(d.z);
          if (p.dead || !BLOCKS[W.world.get(x, y, z)]?.tnt || eyeDist(p, x, y, z) > REACH + 1.5 || W.fuses.some(f => f.x === x && f.y === y && f.z === z)) return;
          W.fuses.push({ x, y, z, at: now + 3000, by: p.id }); emit(W, { e: "fuse", x, y, z }); return;
        }
        if (d.t === "fish") {
          const x = Math.floor(d.x), y = Math.floor(d.y), z = Math.floor(d.z);
          if (p.dead || p.fishing || p.inv?.[p.held]?.id !== 143 || W.world.get(x, y, z) !== B.WATER || Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) > 16) return send(p, { t: "fish", done: true });
          p.fishing = { x, y, z, px: p.x, pz: p.z, until: now + 2500 + Math.random() * 5500 }; return;
        }
        if (d.t === "tame") {
          const m = W.mobs.get(Number(d.id)); const held = p.inv?.[p.held];
          if (!m || p.dead || m.tame || !ANIMALS[m.type]?.tamable || m.state === "dead" || Math.hypot(m.x - p.x, m.z - p.z) > 5 || !ANIMALS[m.type].feeds.includes(held?.id)) return;
          if (p.pets.length >= PETS) return send(p, { t: "note", text: `You already have ${PETS} animals. That's a full house.` });
          held.n--; if (held.n <= 0) p.inv[p.held] = null; W.dirty = true;
          if (Math.random() < 0.65) { m.tame = true; m.owner = p.id; m.fleeUntil = 0; m.hp = m.max; m.pet = { k: m.type, look: m.look }; p.pets.push(m.pet); emit(W, { e: "tame", id: m.id, by: p.id, name: p.name, k: m.type }); }
          else emit(W, { e: "untamed", id: m.id, by: p.id, k: m.type });
          return;
        }
        if (d.t === "ride") {
          const on = p.ride ? W.mobs.get(p.ride) : null; if (on) on.rider = null; if (p.ride) { p.ride = null; return; }
          const m = W.mobs.get(Number(d.id)); if (!m || p.dead || !m.tame || m.owner !== p.id || m.rider || m.state === "dead" || !ANIMALS[m.type]?.rides || Math.hypot(m.x - p.x, m.z - p.z) > 5) return;
          m.rider = p.id; p.ride = m.id; return;
        }
        if (d.t === "home") { if (!p.dead) { p.spawn = [p.x, p.y, p.z]; send(p, { t: "note", text: "Home set. You'll wake up here from now on." }); W.dirty = true; } return; }
        if (d.t === "chat" && String(d.text ?? "").trim().startsWith("/")) return command(W, p, String(d.text).replace(/\s+/g, " ").trim().slice(0, 140), now);
        if (d.t === "chat") { const text = String(d.text ?? "").replace(/\s+/g, " ").trim().slice(0, 140); if (text && now > (p.chatAt ?? 0)) { p.chatAt = now + 700; emit(W, { e: "chat", id: p.id, name: p.name, text }); } return; }
      });
      ws.on("close", () => {
        if (p.sock !== ws) return;
        p.sock = null; keepPlayer(W, p); W.dirty = true; emit(W, { e: "left", id: p.id });
        // they're out of the world for now (we still remember them)
        setTimeout(() => { if (!p.sock) W.players.delete(p.id); }, 1000).unref?.();
      });
    });
  });
  log("realm: live connections ready");
}

// ---- the Arcade's side: a session in the server's world, open until everyone's left or the host ends it ----
const worldKey = ({ guildId, instance }) => (guildId ? `g${guildId}` : `i${createHash("sha1").update(String(instance ?? "solo")).digest("hex").slice(0, 16)}`);
export const realmGame = {
  name: "Blocklands", min: 1, max: 16,
  create(players, { now, guildId = null, instance = null }) {
    const people = players.filter(p => !p.bot);
    const g = { kind: "realm", key: worldKey({ guildId, instance }), match: null, over: false, ranked: null, ids: people.map(p => p.id), names: Object.fromEntries(people.map(p => [p.id, { name: p.name, avatar: p.avatar ?? null }])), base: {}, started: now, ready: false };
    // the world might take a moment to load from disk; the browser waits for the match id
    openWorld(g.key, Boolean(guildId)).then(W => { g.match = W.id; g.ready = true; W.tgs.add(g); Object.defineProperty(g, "W", { value: W, enumerable: false, writable: true }); }).catch(e => { console.error("[realm] open", e); g.over = true; });
    return g;
  },
  act: () => null,
  step(g, { now, present }) {
    if (g.over) return true;
    const W = g.W; if (!g.ready) return false;
    if (!W || W.closed) { finish(g); return true; }
    // let the room know the world is open, so everyone's browser can connect
    if (!g.told) { g.told = true; return true; }
    const someone = g.ids.some(id => present(id) || (W.players.get(id)?.sock && now - W.players.get(id).seen < 20_000));
    if (!someone && now > g.started + 30_000) { finish(g); return true; }
    return false;
  },
  view(g) { return { kind: "realm", match: g.match, ready: g.ready, over: g.over, inMatch: true, started: g.started }; },
  ranked(g) {
    if (!g.over) return null;
    if (!g.ranked) finish(g);
    return g.ranked;
  }
};
// the host ended it (or everyone left): this session's results, and let go of the world
function finish(g) {
  if (g.ranked) return;
  g.over = true;
  const W = g.W;
  g.ranked = g.ids.map(id => {
    const p = W?.players.get(id), st = p?.stats ?? W?.people[id]?.stats ?? {}, b = g.base[id] ?? st;
    const kills = Math.max(0, (st.kills ?? 0) - (b.kills ?? 0)), mined = Math.max(0, (st.mined ?? 0) - (b.mined ?? 0)), placed = Math.max(0, (st.placed ?? 0) - (b.placed ?? 0));
    return { id, name: g.names[id]?.name ?? p?.name ?? "Player", avatar: g.names[id]?.avatar ?? null, bot: false, kills, mined, placed, score: kills * 25 + mined * 2 + placed };
  }).sort((a, b) => b.score - a.score);
  if (W) { flushKills(W); W.tgs.delete(g); W.dirty = true; save(W); if (!W.tgs.size) setTimeout(() => { if (!W.tgs.size) closeWorld(W); }, 1500).unref?.(); }
}
