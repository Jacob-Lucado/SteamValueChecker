// Stat Stick: every monster you beat makes you stronger for good. The server runs the monsters, decides every hit and
// keeps each person's save; browsers move their own hero and say what they swung at. One world per game, shared by all.
import { careful } from "./careful.js";
import { WebSocketServer } from "ws";
import { AREAS, BOSSES, HARD, MOBS, RARE, SLOTS, UP_MAX, WEAPONS, bossAt, edge, fmt, gainOf, height, landAt, layout, nameOf, power, scrapOf, settle, rebirthPay, soften, start, upCost, worth, CAMP_AT, CHEST } from "../public/activity/stickworld.js";

export const stickSchema = `
CREATE TABLE IF NOT EXISTS arcade_stick (
    user_id TEXT PRIMARY KEY,
    data    TEXT NOT NULL,
    updated INTEGER NOT NULL DEFAULT 0
);
`;
export function stickStore({ run, get }) {
    return {
        stickSave: user => { try { return JSON.parse(get("SELECT data FROM arcade_stick WHERE user_id = ?", String(user))?.data ?? "null"); } catch { return null; } },
        putStickSave: (user, save, at) => run("INSERT INTO arcade_stick (user_id, data, updated) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated = excluded.updated", String(user), JSON.stringify(save), at)
    };
}
const TICK = 100, SEATS = 8, SEE = 46, BAG = 30, WAKE = 30, matches = new Map(); let count = 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), R2 = v => Math.round(v * 100) / 100;
/** Late December: carols, presents in the snow, better chests and a hat that stays yours. */
export const festive = t => { const d = new Date(t - 5 * 3600_000), m = d.getUTCMonth(), n = d.getUTCDate(); return (m === 11 && n >= 20) || (m === 0 && n <= 2); };
const dayOf = t => new Date(t).toISOString().slice(0, 10);
const QUESTS = [["kills", 40, 90, 160, n => `Beat ${n} monsters`], ["dodge", 8, 18, 30, n => `Dodge ${n} hits`], ["slam", 4, 10, 18, n => `Use your slam ${n} times`], ["boss", 1, 2, 4, n => `Beat ${n === 1 ? "a boss" : n + " bosses"}`], ["loot", 3, 6, 10, n => `Pick up ${n} items`], ["up", 1, 3, 6, n => `Upgrade gear ${n === 1 ? "once" : n + " times"}`], ["gold", 1, 1, 2, n => `Catch ${n === 1 ? "a golden slime" : n + " golden slimes"}`]];
export function questsFor(day) { let a = 11; for (const c of day) a = (Math.imul(a, 33) + c.charCodeAt(0)) >>> 0; const pool = [...QUESTS], out = []; for (let i = 0; i < 3; i++) { a = (Math.imul(a, 1103515245) + 12345) >>> 0; const q = pool.splice((a >>> 8) % pool.length, 1)[0]; out.push({ k: q[0], goal: q[1 + i], pay: [8, 18, 35][i], text: q[4](q[1 + i]) }); } return out; }
export const fresh = () => ({ v: 1, stats: { atk: 0, hp: 0, reg: 0, def: 0, crit: 0 }, on: { weapon: { id: 1, s: "weapon", k: "axe", l: 0, r: 0, q: 0.5, u: 0 }, helm: null, armor: null, charm: null }, bag: [], ids: 1, shards: 0, open: 1, best: 0, ups: 0, kills: 0, bosses: 0, coat: 0, gift: "", day: "", done: {}, paid: [] });
function load(db, id, now) { const s = { ...fresh(), ...((db?.stickSave && db.stickSave(id)) || {}) }; if (s.day !== dayOf(now)) { s.day = dayOf(now); s.done = {}; s.paid = []; } if (festive(now) && s.hat === undefined) s.hat = 1; return s; }

function newWorld({ players, rand, now, db, onEnd }) {
    const m = { id: `st${(++count).toString(36)}${Math.floor(rand() * 2 ** 30).toString(36)}`, rand, db, onEnd, heroes: [], mobs: layout().spots.map(s => mob(s)), zones: [], ev: [], zid: 0, over: false, born: now, last: now, goldAt: now + 150_000, gold: null, n: 0 };
    for (const p of players.slice(0, SEATS)) if (!p.bot) m.heroes.push(hero(p, m, now));
    m.timer = setInterval(() => { try { tick(m, Date.now()); } catch (e) { console.error("[stick]", e); } }, TICK); m.timer.unref?.(); matches.set(m.id, m); return m;
}
function hero(p, m, now) {
    const save = load(m.db, p.id, now), pw = power(save), n = m.heroes.length; return { id: p.id, name: p.name, avatar: p.avatar, save, pw, hp: pw.hp, x: CAMP_AT.x + (n % 4 - 1.5) * 1.6, z: CAMP_AT.z - Math.floor(n / 4) * 1.6, h: 0, a: 0, sock: null, seen: now, swingAt: 0, rollUntil: 0, rollAt: 0, rage: 0, hurtAt: 0, deadUntil: 0, dirty: false, savedAt: now, kills: 0, boss: 0, gained: 0, lastIn: 0, bump: 0 };
}
function mob(s) {
    const g = HARD[s.land], b = s.boss ? BOSSES[s.land] : null, d = b ? null : MOBS[s.m];
    const max = b ? g.hp * 105 : g.hp * d.hp; return { ...s, b, d, x: s.x, z: s.z, hx: s.x, hz: s.z, h: 0, max, hp: max, atk: b ? g.atk * 2 : g.atk * d.atk, r: b ? 0.6 * b.size : d.r, st: 0, t: 0, by: new Map(), to: null, wx: s.x, wz: s.z, back: 0, stun: 0, next: 0, mv: "", ph: 0, fly: null };
}
const live = (p, now) => p.sock || now - p.seen < 12_000, say = (m, e) => m.ev.push(e), out = p => p.deadUntil > 0;
const keep = (m, p, now) => { p.dirty = false; p.savedAt = now; try { m.db?.putStickSave?.(p.id, p.save, now); } catch { /* the next change saves it */ } };
const redo = p => { const was = p.pw.hp; p.pw = power(p.save); if (p.pw.hp > was) p.hp += p.pw.hp - was; p.hp = Math.min(p.hp, p.pw.hp); p.save.best = Math.max(p.save.best, p.pw.total); p.dirty = true; p.fresh = true; };
function quest(m, p, k, n = 1) { const s = p.save; for (const q of questsFor(s.day)) if (q.k === k && !s.paid.includes(k)) { s.done[k] = (s.done[k] ?? 0) + n; p.fresh = true; if (s.done[k] >= q.goal) { s.paid.push(k); s.shards += q.pay; tell(p, { e: "note", text: `Quest done: ${q.text}`, sub: `+${q.pay} shards` }); } } }
const tell = (p, e) => { (p.own ??= []).push(e); };

// ---- loot ----
function roll(m, land, luck) { let r = m.rand(); const odds = [0.52, 0.27, 0.14, 0.055, 0.015].map((o, i) => o * (i ? 1 + luck * i : 1 / (1 + luck))), sum = odds.reduce((a, b) => a + b); r *= sum; let k = 0; while (k < 4 && (r -= odds[k]) > 0) k++; const slot = ["weapon", "helm", "armor", "charm"][Math.floor(m.rand() * 4)]; return { s: slot, k: slot === "weapon" ? Object.keys(WEAPONS)[Math.floor(m.rand() * 4)] : slot, l: land, r: k, q: R2(m.rand()), u: 0 }; }
function give(m, p, it) {
    const s = p.save; it = { ...it, id: ++s.ids }; quest(m, p, "loot"); p.dirty = p.fresh = true;
    // an empty slot gets filled right away; a full bag makes room by melting its worst piece
    if (!s.on[it.s]) { s.on[it.s] = it; redo(p); } else { s.bag.push(it); if (s.bag.length > BAG) { const w = s.bag.reduce((a, b) => (worth(b) < worth(a) ? b : a)); s.bag.splice(s.bag.indexOf(w), 1); s.shards += scrapOf(w); } }
    tell(p, { e: "loot", it, better: worth(it) > worth(s.on[it.s]) });
}

// ---- hitting monsters ----
function hurt(m, p, o, dmg, now, stun = 0) {
    if (o.st === 4) return; if (o.b && o.st === 3) dmg *= 1.6; const crit = m.rand() * 100 < p.pw.crit; dmg = dmg * (crit ? 2 : 1) * (0.92 + m.rand() * 0.16); o.hp -= dmg; o.by.set(p.id, now); if (!o.to || m.rand() < 0.2) o.to = p.id; if (o.st === 0 || o.st === 5) o.st = 1; if (stun && !o.b) { o.stun = now + stun; if (o.st === 2) o.st = 1; }
    if (!o.b) { const d = dist(p, o) || 1; o.x += (o.x - p.x) / d * 0.22; o.z += (o.z - p.z) / d * 0.22; }
    p.rage = Math.min(100, p.rage + (crit ? 5 : 3)); say(m, { e: "h", i: o.id, p: p.id, d: Math.round(dmg * 10) / 10, c: crit ? 1 : 0, x: R2(o.x), z: R2(o.z), ...(o.b && o.st === 3 ? { o: 1 } : {}) }); if (o.hp <= 0) return die(m, o, now); if (o.b && o.ph < 2 && o.hp < o.max * [0.66, 0.33][o.ph]) roar(m, o, now);
}
/** A boss that's a third down gets angry: it hits more often from then on and calls a few monsters over. */
function roar(m, o, now) {
    o.ph++; o.next = Math.max(now + 700, Math.min(o.next, now + 1100)); say(m, { e: "roar", i: o.id, n: o.ph, x: R2(o.x), z: R2(o.z) }); const kinds = Object.keys(MOBS).filter(k => MOBS[k].land === o.land && !MOBS[k].loot), n = 2 + o.ph + Math.min(2, [...o.by.values()].filter(t => now - t < 15_000).length - 1);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + m.rand(), q = settle({ x: o.x + Math.sin(a) * 6, z: o.z + Math.cos(a) * 6 }, 0.6, 9), a0 = mob({ id: 10_000 + (++m.n), land: o.land, x: q.x, z: q.z, m: kinds[Math.floor(m.rand() * kinds.length)] }); a0.add = true; a0.st = 1; a0.to = o.to; a0.hx = o.hx; a0.hz = o.hz; a0.next = now + 900; m.mobs.push(a0); }
}
/** Sends the boss's helpers away, once it's beaten or has won. */
const dismiss = (m, land, now) => { for (const q of m.mobs) if (q.add && q.land === land && q.st !== 4) { q.st = 4; q.back = now + 1200; say(m, { e: "bye", i: q.id }); } };
function die(m, o, now) {
    if (o.b) dismiss(m, o.land, now);
    o.st = 4; o.hp = 0; o.fly = null; o.back = now + (o.add ? 1200 : o.b ? 60_000 : o.gold ? 1e12 : 11_000 + o.land * 1500); o.took = o.back - now; const g = HARD[o.land]; say(m, { e: "k", i: o.id, x: R2(o.x), z: R2(o.z), t: o.took });
    for (const p of m.heroes) {
        if (now - (o.by.get(p.id) ?? -1e9) > 20_000) continue; const s = p.save, up = 1 + s.ups * 0.35; s.kills++; p.kills++; quest(m, p, "kills"); p.dirty = true;
        if (o.b) {
            s.bosses++; p.boss++; quest(m, p, "boss"); for (const k of ["atk", "hp", "reg", "def"]) { const v = gainOf({ stat: k, gain: 7 }, o.land) * up; s.stats[k] += v; tell(p, { e: "up", s: k, v: R2(v), x: o.x, z: o.z }); }
            const it = roll(m, o.land, 1.6); it.r = Math.max(2, it.r); give(m, p, it); s.shards += 10 + o.land * 8;
            if (s.open === o.land + 1) { s.open = Math.min(AREAS.length + 1, s.open + 1); const next = AREAS[o.land + 1]; tell(p, next ? { e: "note", big: 1, text: `${next.name} is open`, sub: "The gate at the far end is up" } : { e: "note", big: 1, text: "You beat the last save", sub: "Go to the anvil in camp to start over stronger" }); }
        } else {
            const d = o.d, twice = m.rand() < 0.06 ? 2 : 1, v = gainOf(d, o.land) * up * twice * (o.gold ? 8 : 1); s.stats[d.stat] += v; p.gained += 1; tell(p, { e: "up", s: d.stat, v: R2(v), x: o.x, z: o.z, two: twice > 1 ? 1 : 0 });
            if (o.gold) { quest(m, p, "gold"); s.shards += 12 + o.land * 5; give(m, p, roll(m, o.land, 1)); } else if (d.loot || m.rand() < 0.07) give(m, p, roll(m, o.land, d.loot ? 0.8 : 0)); if (m.rand() < 0.3) s.shards += 1 + o.land; if (festive(now) && m.rand() < 0.08) { const n = 4 + o.land * 3 + Math.floor(m.rand() * 4); s.shards += n; tell(p, { e: "present", n, x: R2(o.x), z: R2(o.z) }); }
        }
        redo(p); if (o.b || now - p.savedAt > 15_000) keep(m, p, now);
    }
    o.by.clear(); if (o.gold) { m.gold = null; m.goldAt = now + 180_000 + m.rand() * 90_000; }
}

// ---- monsters hitting back ----
function strike(m, p, dmg, now, from, least = 0) {
    if (out(p) || now < (p.safeUntil ?? 0)) return; if (now < p.rollUntil + 120) { quest(m, p, "dodge"); say(m, { e: "miss", p: p.id }); p.rage = Math.min(100, p.rage + 6); return; }
    const d = Math.max(soften(dmg, p.pw.def), p.pw.hp * least); p.hp -= d; p.hurtAt = now; say(m, { e: "o", p: p.id, d: Math.round(d * 10) / 10 }); if (p.hp <= 0) { p.hp = 0; p.deadUntil = now + 4000; p.rage = 0; p.fell = landAt(p.z); p.back = false; say(m, { e: "down", p: p.id, by: from, land: p.fell }); for (const o of m.mobs) if (o.to === p.id) o.to = null;
        const b = m.mobs.find(o => o.b && o.land === p.fell); if (b && b.st !== 4 && b.ph + (b.hp < b.max ? 1 : 0) && !m.heroes.some(q => q !== p && live(q, now) && !out(q) && dist(q, b) < 20)) { b.hp = b.max; b.ph = 0; b.fly = null; b.by.clear(); dismiss(m, b.land, now); } }
}
const zone = (m, z) => { z.id = ++m.zid; m.zones.push(z); say(m, { e: "z", z: { id: z.id, k: z.k, x: R2(z.x), z: R2(z.z), r: z.r, h: R2(z.h ?? 0), l: z.l, at: z.at, from: z.from } }); };
function bossMove(m, o, to, now) {
    const list = o.b.moves.filter(k => k !== o.mv), mv = list[Math.floor(m.rand() * list.length)], a = o.atk; o.st = 2; o.mv = mv; o.fly = null; o.h = Math.atan2(to.x - o.x, -(to.z - o.z));
    if (mv === "leap" || mv === "rush") { // it moves: a jump onto where you stand, or a charge straight through you
        const at = now + (mv === "leap" ? 1200 : 1000), far = mv === "leap" ? Math.min(11, dist(to, o)) : 9.5, e = { x: o.x + Math.sin(o.h) * far, z: o.z - Math.cos(o.h) * far }, away = Math.hypot(e.x - o.hx, e.z - o.hz); if (away > 12) { e.x = o.hx + (e.x - o.hx) / away * 12; e.z = o.hz + (e.z - o.hz) / away * 12; } settle(e, o.r, AREAS.length);
        const l = Math.max(3, dist(e, o)), h = Math.atan2(e.x - o.x, -(e.z - o.z)); o.h = h; o.fly = { x0: o.x, z0: o.z, x1: e.x, z1: e.z, from: at - (mv === "leap" ? 650 : 220), at: at + (mv === "leap" ? 0 : 160) }; o.t = at + 200; say(m, { e: "fly", i: o.id, from: o.fly.from, at: o.fly.at, up: mv === "leap" ? 1 : 0, x: R2(o.x), z: R2(o.z) });
        zone(m, mv === "leap" ? { k: "c", x: e.x, z: e.z, r: 4, at, from: now, dmg: a * 1.6, least: 0.16, by: o.b.name } : { k: "l", x: o.x, z: o.z, h, l: l + o.r, r: o.r + 0.3, at, from: now, dmg: a * 1.5, least: 0.16, by: o.b.name }); return;
    }
    if (mv === "slam") { o.t = now + 1150; zone(m, { k: "c", x: to.x, z: to.z, r: 3.6, at: now + 1050, from: now, dmg: a * 1.5, least: 0.15, by: o.b.name }); }
    else if (mv === "ring") { o.t = now + 1500; zone(m, { k: "o", x: o.x, z: o.z, r: 9.5, l: 4.2, at: now + 1300, from: now, dmg: a * 1.6, least: 0.15, by: o.b.name }); }
    else if (mv === "line") { o.t = now + 1250; for (const q of [-0.42, 0, 0.42]) zone(m, { k: "l", x: o.x, z: o.z, h: o.h + q, l: 13, r: 1.15, at: now + 1050, from: now, dmg: a * 1.4, least: 0.12, by: o.b.name }); }
    else if (mv === "cross") { o.t = now + 1900; const h = m.rand() * 0.8; for (const [q, w] of [[0, 0], [1, 0], [2, 0], [3, 0], ...(o.ph ? [[0.5, 750], [1.5, 750], [2.5, 750], [3.5, 750]] : [])]) zone(m, { k: "l", x: o.x, z: o.z, h: h + q * Math.PI / 2, l: 11.5, r: 0.95, at: now + 1050 + w, from: now + w, dmg: a * 1.25, least: 0.1, by: o.b.name }); }
    else if (mv === "wave") { o.t = now + 2050; for (const [i, r0, r1] of [[0, 0, 4.2], [1, 4.2, 7.6], [2, 7.6, 11]]) zone(m, { k: i ? "o" : "c", x: o.x, z: o.z, r: r1, l: r0, at: now + 1000 + i * 420, from: now + i * 260, dmg: a * 1.45, least: 0.13, by: o.b.name }); }
    else if (mv === "hail") { o.t = now + 1950; const h = m.rand() * 6.28; for (let i = 0; i < 9; i++) { const q = h + i * 0.78, f = i ? 3.6 : 0; zone(m, { k: "c", x: to.x + Math.sin(q) * f, z: to.z - Math.cos(q) * f, r: i ? 1.7 : 2.1, at: now + 950 + i * 105, from: now + i * 70, dmg: a * 1.05, least: 0.09, by: o.b.name }); } }
    else { o.t = now + 1700; for (let i = 0; i < 6; i++) zone(m, { k: "c", x: to.x + (m.rand() - 0.5) * 11, z: to.z + (m.rand() - 0.5) * 11, r: 2, at: now + 900 + i * 130, from: now + i * 130 * 0.6, dmg: a, least: 0.08, by: o.b.name }); }
}
function think(m, o, now, dt, near) {
    if (o.st === 4) { if (o.add) { if (now >= o.back) o.gone = true; return; } if (now >= o.back && !near.some(p => Math.hypot(p.x - o.hx, p.z - o.hz) < (o.b ? 7 : 1.6))) { Object.assign(o, { st: 0, hp: o.max, x: o.hx, z: o.hz, to: null, t: 0, wx: o.hx, wz: o.hz, ph: 0, fly: null }); o.by.clear(); say(m, { e: "b", i: o.id }); } return; }
    if (now < o.stun) return; let to = near.find(p => p.id === o.to && !out(p)); const home = Math.hypot(o.x - o.hx, o.z - o.hz), leash = o.b ? 17 : 15;
    if (to && (Math.hypot(to.x - o.hx, to.z - o.hz) > leash || (to.z > -1.5))) to = null; if (!to) { const hunt = near.filter(p => !out(p) && p.z < -1.5 && dist(p, o) < (o.b ? 11 : o.d.mean ? 6.5 : 0) && Math.hypot(p.x - o.hx, p.z - o.hz) < leash); to = hunt.sort((a, b) => dist(a, o) - dist(b, o))[0] ?? null; o.to = to?.id ?? null; if (to && o.st === 0) say(m, { e: "!", i: o.id }); }
    const step = (x, z, v) => { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); if (d < 0.05) return true; o.h = Math.atan2(dx, -dz); const q = Math.min(d, v * dt); o.x += dx / d * q; o.z += dz / d * q; o.moving = true; return d <= q + 0.05; }; o.moving = false;
    if (o.gold) { const p = near.filter(q => !out(q)).sort((a, b) => dist(a, o) - dist(b, o))[0]; if (now > m.goldEnd) { o.st = 4; o.back = 1e15; m.gold = null; m.goldAt = now + 200_000; say(m, { e: "bye", i: o.id }); return; } if (p && dist(p, o) < 7) { const d = dist(p, o) || 1; step(o.x + (o.x - p.x) / d * 3 + Math.sin(now / 400) * 1.5, o.z + (o.z - p.z) / d * 3 + Math.cos(now / 500), 5.4); } else if (step(o.wx, o.wz, 2.5)) { o.wx = o.x + (m.rand() - 0.5) * 12; o.wz = o.z + (m.rand() - 0.5) * 12; } const q = settle({ x: o.x, z: o.z }, o.r, o.land + 1); const lo = start(o.land) - 2; o.x = q.x; o.z = Math.min(q.z, lo); return; }
    if (o.b && to) to.bossed = now; // no catching your breath while a boss is after you
    if (o.fly) { const f = o.fly, k = clamp((now - f.from) / (f.at - f.from), 0, 1); o.x = f.x0 + (f.x1 - f.x0) * k; o.z = f.z0 + (f.z1 - f.z0) * k; if (k >= 1) o.fly = null; }
    if (o.st === 2) { if (now >= o.t) { if (!o.b) { for (const p of near) if (dist(p, o) < o.r + 1.75) { const a = Math.abs(Math.atan2(Math.sin(Math.atan2(p.x - o.x, -(p.z - o.z)) - o.h), Math.cos(Math.atan2(p.x - o.x, -(p.z - o.z)) - o.h))); if (a < 1.2) strike(m, p, o.atk, now, o.d.name); } say(m, { e: "a", i: o.id }); } o.st = 3; o.t = now + (o.b ? 1500 - o.ph * 200 : 650); } return; }
    if (o.st === 3) { if (now >= o.t) o.st = 1; return; }
    if (!to) { // back home, a little healthier each second, then wandering about
        if (home > (o.b ? 1.5 : 4)) { o.st = 5; step(o.hx, o.hz, (o.b ? 3 : o.d.v) * 1.4); } else { o.st = 0; if (!o.b) { if (now > o.next) { o.next = now + 2500 + m.rand() * 5000; o.wx = o.hx + (m.rand() - 0.5) * 4; o.wz = o.hz + (m.rand() - 0.5) * 4; } step(o.wx, o.wz, o.d.v * 0.35); } }
        o.hp = Math.min(o.max, o.hp + o.max * dt * (o.b ? 0.04 : 0.12)); if (o.b && o.ph && o.hp >= o.max) { o.ph = 0; dismiss(m, o.land, now); } return;
    }
    o.st = 1; const d = dist(to, o), reach = o.r + (o.b ? 1.8 : 1.05); if (d > reach) step(to.x, to.z, o.b ? 2.6 + o.ph * 0.5 : o.d.v); else o.h = Math.atan2(to.x - o.x, -(to.z - o.z));
    if (o.b) { if (now > o.next) { o.next = now + (3000 + m.rand() * 700) * (1 - o.ph * 0.13); bossMove(m, o, to, now); } } else if (d < reach + 0.35 && now > o.next) { o.st = 2; o.t = now + 520; o.next = now + 1500 + m.rand() * 500; say(m, { e: "w", i: o.id }); }
    for (const q of m.mobs) if (q !== o && q.st !== 4 && Math.abs(q.x - o.x) < 1.6 && Math.abs(q.z - o.z) < 1.6) { const e = dist(q, o), r = (q.r + o.r) * 0.9; if (e < r && e > 0.01) { o.x += (o.x - q.x) / e * (r - e) * 0.5; o.z += (o.z - q.z) / e * (r - e) * 0.5; } }
    if (edge(o.x, o.z) > -o.r) settle(o, o.r, AREAS.length);
}
function golden(m, now) {
    const on = m.heroes.filter(p => live(p, now)); if (m.gold || now < m.goldAt || !on.length) return; const land = Math.max(0, Math.min(AREAS.length - 1, landAt(on[Math.floor(m.rand() * on.length)].z))); let x = 0, z = 0; for (let t = 0; t < 60; t++) { x = (m.rand() - 0.5) * 36; z = start(land) - 10 - m.rand() * 40; if (edge(x, z) < -3) break; }
    const g = mob({ id: 9000 + (++m.n), land, x, z, m: Object.keys(MOBS).find(k => MOBS[k].land === land && MOBS[k].k === "slime") ?? Object.keys(MOBS).find(k => MOBS[k].land === land) }); g.d = { ...g.d, name: "Golden Slime", stat: ["atk", "hp", "def"][Math.floor(m.rand() * 3)], gain: 1, v: 5, r: 0.5 }; g.gold = true; g.max = g.hp = HARD[land].hp * 5; m.mobs = m.mobs.filter(o => !o.gold); m.mobs.push(g); m.gold = g; m.goldEnd = now + 60_000; say(m, { e: "gold", i: g.id, land, x: R2(x), z: R2(z) });
}

function tick(m, now) {
    const dt = Math.min(0.3, (now - m.last) / 1000); m.last = now; if (m.over) return; golden(m, now); const on = m.heroes.filter(p => live(p, now));
    if (on.length || now < m.born + 60_000) m.lone = now; else if (now - (m.lone ?? now) > 180_000) return end(m, now); // everybody left without ending it
    for (const p of on) {
        if (p.deadUntil && now >= p.deadUntil) { p.deadUntil = 0; p.hp = p.pw.hp; const b = p.back && p.fell >= 0 ? bossAt(p.fell) : null, q = b ? settle({ x: b.x, z: b.z + 14 }, 0.4, Math.min(AREAS.length, p.save.open)) : CAMP_AT; p.x = q.x; p.z = q.z; p.back = false; p.safeUntil = now + 2500; say(m, { e: "up!", p: p.id, x: p.x, z: p.z }); }
        else if (!out(p) && p.hp < p.pw.hp) { const calm = now - p.hurtAt > 4000 && now - (p.bossed ?? 0) > 3000; p.hp = Math.min(p.pw.hp, p.hp + dt * (p.pw.reg + (p.z > -1 ? p.pw.hp * 0.25 : calm ? p.pw.hp * 0.035 : 0))); }
        if (p.dirty && now - p.savedAt > 20_000) keep(m, p, now);
    }
    for (const o of m.mobs) { const near = on.filter(p => Math.abs(p.x - o.x) < WAKE && Math.abs(p.z - o.z) < WAKE); if (near.length || o.st === 4) think(m, o, now, dt, near); }
    if (m.mobs.some(o => o.gone)) m.mobs = m.mobs.filter(o => !o.gone);
    for (const z of m.zones) if (now >= z.at && !z.done) { z.done = true; for (const p of on) { const dx = p.x - z.x, dz = p.z - z.z, d = Math.hypot(dx, dz); let hit = false; if (z.k === "c") hit = d < z.r + 0.2; else if (z.k === "o") hit = d > z.l && d < z.r; else { const f = dx * Math.sin(z.h) - dz * Math.cos(z.h), s = Math.abs(dx * Math.cos(z.h) + dz * Math.sin(z.h)); hit = f > 0 && f < z.l && s < z.r + 0.2; } if (hit) strike(m, p, z.dmg, now, z.by, z.least); } }
    m.zones = m.zones.filter(z => !z.done); send(m, now);
}
const mine = (p, now) => ({ save: p.save, pw: p.pw, quests: questsFor(p.save.day).map(q => ({ text: q.text, goal: q.goal, pay: q.pay, have: Math.min(q.goal, p.save.done[q.k] ?? 0), done: p.save.paid.includes(q.k) })), gift: p.save.gift !== dayOf(now), fest: festive(now) });
function send(m, now) {
    const ev = m.ev; m.ev = []; const who = m.heroes.filter(p => live(p, now)), ps = who.map(p => [p.id, R2(p.x), R2(p.z), R2(p.h), p.a, Math.ceil(p.hp), p.pw.hp, (out(p) ? 1 : 0) | (now < p.rollUntil ? 2 : 0) | (now < (p.safeUntil ?? 0) ? 4 : 0)]), looks = m.looks !== (m.looks = who.map(p => `${p.id}${p.look ??= lookOf(p)}`).join()) || m.n2 !== who.length; m.n2 = who.length; if (looks) for (const p of who) p.needWho = true;
    const ros = JSON.stringify(who.map(p => ({ id: p.id, name: p.name, ...JSON.parse(p.look) })));
    for (const p of who) {
        if (!p.sock) continue; const near = []; for (const o of m.mobs) if (Math.abs(o.x - p.x) < SEE && Math.abs(o.z - p.z) < SEE && (o.st !== 4 || o.back < 1e14)) near.push(o.st === 4 ? [o.id, 4, Math.max(0, Math.round(o.back - now)), o.took] : [o.id, o.st, R2(o.x), R2(o.z), R2(o.h), Math.round(o.hp / o.max * 1000) / 10, (o.moving ? 1 : 0) | (now < o.stun ? 2 : 0), ...(o.gold ? [o.land] : o.add ? [o.land, o.m] : [])]);
        const e = ev.filter(q => q.x === undefined || (Math.abs(q.x - p.x) < SEE && Math.abs(q.z - p.z) < SEE) || q.e === "gold"), msg = { t: "s", now, p: ps, m: near, rage: Math.round(p.rage) }; if (e.length) msg.ev = e; if (p.own?.length) { msg.own = p.own; p.own = null; } if (p.fresh) { msg.me = mine(p, now); p.fresh = false; } let text = JSON.stringify(msg); if (p.needWho) { text = text.slice(0, -1) + `,"who":${ros}}`; p.needWho = false; }
        try { p.sock.send(text); } catch { /* gone */ }
    }
}
const lookOf = p => JSON.stringify({ total: p.pw.total, coat: p.save.coat, hat: p.save.hat ? 1 : 0, ups: p.save.ups, on: Object.fromEntries(Object.keys(SLOTS).map(k => [k, p.save.on[k] ? { k: p.save.on[k].k, l: p.save.on[k].l, r: p.save.on[k].r } : null])) });

/** One message from a player's browser. */
export function stickInput(m, p, d, now) {
    p.seen = now; if (m.over) return; const s = p.save;
    if (d.t === "p") { // where they are. Nobody runs faster than a hero can, or through a shut gate
        const x = Number(d.x), z = Number(d.z); if (!Number.isFinite(x) || !Number.isFinite(z) || out(p)) return; const room = (now < p.rollUntil + 200 ? 21 : 9.5) * clamp((now - (p.lastIn || now - 100)) / 1000, 0.03, 1.2) + 0.9; p.lastIn = now;
        if (Math.hypot(x - p.x, z - p.z) > room + p.bump) { p.sock?.send(JSON.stringify({ t: "fix", x: R2(p.x), z: R2(p.z) })); return; } const q = settle({ x, z }, 0.4, Math.min(AREAS.length, s.open)); if (Math.hypot(q.x - x, q.z - z) > 1.2) { p.sock?.send(JSON.stringify({ t: "fix", x: R2(q.x), z: R2(q.z) })); } p.x = q.x; p.z = q.z; p.h = (Number(d.h) || 0) % 7; p.a = d.a ? 1 : 0; return;
    }
    if (d.t === "roll") { if (out(p) || now < p.rollAt) return; p.rollAt = now + 780; p.rollUntil = now + 340; say(m, { e: "r", p: p.id, h: R2(Number(d.h) || 0), x: R2(p.x), z: R2(p.z) }); return; }
    if (d.t === "hit") {
        const w = WEAPONS[p.pw.kind]; if (out(p) || now < p.swingAt - 90) return; p.swingAt = now + w.every; p.h = (Number(d.h) || 0) % 7; say(m, { e: "s", p: p.id, h: R2(p.h), x: R2(p.x), z: R2(p.z) });
        for (const id of [...new Set((Array.isArray(d.i) ? d.i : []).slice(0, w.hits))]) { const o = m.mobs.find(q => q.id === id); if (o && o.st !== 4 && o.land < s.open && dist(p, o) < w.reach + o.r + 1.6) hurt(m, p, o, p.pw.atk * w.dmg, now, w.stun); } return;
    }
    if (d.t === "slam") { if (out(p) || p.rage < 100) return; p.rage = 0; quest(m, p, "slam"); p.safeUntil = Math.max(p.safeUntil ?? 0, now + 600); say(m, { e: "S", p: p.id, x: R2(p.x), z: R2(p.z) }); for (const o of [...m.mobs]) if (o.st !== 4 && dist(p, o) < 5.6 + o.r) hurt(m, p, o, p.pw.atk * 4, now, 1100); return; }
    if (d.t === "back") { if (out(p) && p.fell >= 0) p.back = true; return; } // straight back to the boss instead of camp
    if (d.t === "wear") { const i = s.bag.findIndex(q => q.id === d.id); if (i < 0) return; const it = s.bag[i], was = s.on[it.s]; s.on[it.s] = it; s.bag.splice(i, 1, ...(was ? [was] : [])); redo(p); p.look = null; return; }
    if (d.t === "best") { for (const k of Object.keys(SLOTS)) { const l = [s.on[k], ...s.bag.filter(q => q.s === k && (k !== "weapon" || !s.on[k] || q.k === s.on[k].k || !d.same))].filter(Boolean); if (!l.length) continue; const b = l.reduce((a, q) => (worth(q) > worth(a) ? q : a)); if (b !== s.on[k]) { s.bag.splice(s.bag.indexOf(b), 1); if (s.on[k]) s.bag.push(s.on[k]); s.on[k] = b; } } redo(p); p.look = null; return; }
    if (d.t === "melt") { const ids = new Set((Array.isArray(d.ids) ? d.ids : []).slice(0, BAG)); let n = 0; s.bag = s.bag.filter(q => (ids.has(q.id) ? (n += scrapOf(q), false) : true)); if (n) { s.shards += n; tell(p, { e: "note", text: `+${n} shards` }); p.fresh = p.dirty = true; } return; }
    if (d.t === "up") { const it = Object.values(s.on).find(q => q?.id === d.id) ?? s.bag.find(q => q.id === d.id); if (!it || (it.u ?? 0) >= UP_MAX) return; const c = upCost(it); if (s.shards < c) return tell(p, { e: "note", text: "Not enough shards yet" }); s.shards -= c; it.u = (it.u ?? 0) + 1; quest(m, p, "up"); redo(p); return; }
    if (d.t === "coat" && d.n >= 0 && d.n < 6) { s.coat = d.n | 0; p.look = null; p.fresh = p.dirty = true; return; }
    if (d.t === "hat" && s.hat !== undefined) { s.hat = s.hat ? 0 : 1; p.look = null; p.fresh = p.dirty = true; return; }
    if (d.t === "gift") { if (s.gift === dayOf(now) || dist(p, CHEST) > 6) return; s.gift = dayOf(now); s.shards += 15 + s.open * 5; const it = roll(m, Math.min(AREAS.length, s.open) - 1, 1.2); it.r = Math.max(festive(now) ? 3 : 1, it.r); give(m, p, it); if (festive(now)) { s.shards += 25; give(m, p, roll(m, Math.min(AREAS.length, s.open) - 1, 1.6)); } say(m, { e: "gift", p: p.id }); keep(m, p, now); return; }
    if (d.t === "again") { if (s.open <= 5) return; s.ups += rebirthPay(s.open); s.open = 1; s.stats = fresh().stats; for (const k of Object.keys(s.on)) if (s.on[k]) s.on[k] = { ...s.on[k], l: 0 }; s.bag = s.bag.map(q => ({ ...q, l: 0 })); p.x = CAMP_AT.x; p.z = CAMP_AT.z; p.pw = power(s); p.hp = p.pw.hp; p.look = null; p.fresh = true; tell(p, { e: "note", big: 1, text: `Rebirth ${s.ups}`, sub: `Every monster now gives you ${Math.round(s.ups * 35)}% more` }); tell(p, { e: "tp", x: p.x, z: p.z }); keep(m, p, now); return; }
    if (d.t === "home") { if (out(p) || now - p.hurtAt < 3000) return tell(p, { e: "note", text: "Not in the middle of a fight" }); p.x = CAMP_AT.x; p.z = CAMP_AT.z; tell(p, { e: "tp", x: p.x, z: p.z }); return; }
    if (d.t === "go" && d.n >= 0 && d.n < Math.min(AREAS.length, s.open)) { if (p.z < -1) return; p.x = CAMP_AT.x; const z = d.n === 0 ? -5 : start(d.n | 0) - 3, q = settle({ x: 0, z }, 0.4, s.open); let best = null; for (let i = -12; i <= 12; i++) { const c = settle({ x: i, z }, 0.4, s.open); if (!best || Math.abs(c.z - z) + Math.abs(c.x) * 0.2 < Math.abs(best.z - z) + Math.abs(best.x) * 0.2) best = c; } p.x = (best ?? q).x; p.z = (best ?? q).z; p.safeUntil = now + 1500; tell(p, { e: "tp", x: R2(p.x), z: R2(p.z) }); }
}
function end(m, now) { if (m.over) return; m.over = true; clearInterval(m.timer); for (const p of m.heroes) if (p.dirty) keep(m, p, now); m.onEnd(rank(m)); const msg = JSON.stringify({ t: "end" }); for (const p of m.heroes) { try { p.sock?.send(msg); p.sock?.close(1000, "over"); } catch { /* gone */ } } setTimeout(() => matches.delete(m.id), 30_000).unref?.(); }
const rank = m => m.heroes.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, bot: false, score: Math.min(3000, p.kills * 6 + p.boss * 120), kills: p.kills, power: p.pw.total })).sort((a, b) => b.score - a.score);

export function attachStick(server, { verify, path = "/activity/stick", log = () => {} }) {
    const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 });
    server.on("upgrade", (req, socket, head) => {
        let url; try { url = new URL(req.url, "http://x"); } catch { return; } if (url.pathname !== path) return; const now = Date.now();
        const user = (() => { try { return verify(url.searchParams.get("t")); } catch { return null; } })(), m = matches.get(String(url.searchParams.get("m") ?? "")); let p = user && m ? m.heroes.find(q => q.id === user.id) : null;
        if (user && m && !m.over && !p && m.heroes.filter(q => live(q, now)).length < SEATS) m.heroes.push(p = hero(user, m, now)); // there's always room to join in
        if (!p || m.over) { socket.write("HTTP/1.1 403 Forbidden\r\n\r\n"); socket.destroy(); return; }
        wss.handleUpgrade(req, socket, head, ws => {
            try { p.sock?.close(4000, "joined again"); } catch { /* fine */ } p.sock = ws; p.seen = now; p.lastIn = 0; p.fresh = p.needWho = true; m.looks = null; ws.send(JSON.stringify({ t: "hello", you: p.id, now: Date.now(), x: p.x, z: p.z, h: p.h }));
            let n = 0, at = 0; careful(ws, "stick"); ws.on("message", raw => { const t = Date.now(); if (t - at > 1000) { at = t; n = 0; } if (++n > 70) return; let d; try { d = JSON.parse(raw); } catch { return; } if (d?.t === "ping") return ws.send(JSON.stringify({ t: "pong", c: d.c, now: t })); if (d && typeof d === "object") try { stickInput(m, p, d, t); } catch (e) { log(`stick: ${e.message}`); } });
            ws.on("close", () => { if (p.sock === ws) { p.sock = null; p.seen = Date.now() - 6000; if (p.dirty) keep(m, p, Date.now()); } }); ws.on("error", () => {});
        });
    });
    log("stick: live connections ready");
}
export const stickMatch = id => matches.get(id), stickTick = tick;
export const stickGame = {
    name: "Stat Stick", min: 1, max: SEATS,
    create(players, { rand, db = null }) { const g = { kind: "stick", match: null, over: false, ranked: null }, m = newWorld({ players, rand, now: Date.now(), db, onEnd: r => { g.ranked = r; g.over = true; const k = r.reduce((n, p) => n + p.kills, 0); g.log = [k ? `${fmt(k)} ${k === 1 ? "monster" : "monsters"} beaten. Everything you earned is saved.` : "Everything you earned is saved."]; } }); g.match = m.id; return g; },
    act: () => null,
    step(g, { present }) { const m = matches.get(g.match), now = Date.now(); if (!m) { g.over = true; return true; } if (!m.over && now > m.born + 40_000 && !m.heroes.some(p => present(p.id) || live(p, now))) { if ((m.empty ??= now) + 45_000 < now) end(m, now); } else m.empty = null; return g.over; },
    view(g, me) { const m = matches.get(g.match); return { kind: "stick", match: g.match, over: g.over, inMatch: Boolean(m && (m.heroes.some(p => p.id === me) || m.heroes.filter(p => live(p, Date.now())).length < SEATS)) }; },
    // asked again and again while a game is on: only a finished one has an answer. The host pressing End game finishes it here
    ranked: g => { if (!g.over) return null; if (!g.ranked) { const m = matches.get(g.match); if (m && !m.over) end(m, Date.now()); } return g.ranked ?? []; }
};
