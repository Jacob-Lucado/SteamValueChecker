// The nightmare's own clock: who climbs out of the ground, when the Saraph comes down, and what everybody gets for putting him back.
import { height, SAFE, safeAt } from "../public/town/land.js";
import { onPlanet } from "../public/town/worldspots.js";
import { byDim } from "../public/town/planets.js";
import * as G from "../public/town/gear.js";
const { sin, cos, random, min, max, hypot, floor, PI } = Math;
export const DREAD = { boss: 32_000, up: 1700, bossUp: 4200, each: 3, most: 34, credits: 150, den: -12 };
export function makeNightmare({ foes, emit, addCredits, floorAt, over }) {
  const live = T => [...T.players.values()].filter(p => !p.dead && (!p.dim || onPlanet(p.dim)) && !p.run && !p.pit && !p.ghost && p.sock), mine = m => m.den === DREAD.den;
  /** A dry spot in the open, some way off from somebody. */
  function spot(p, a, b) { const in_ = !p.dim && safeAt(p.x, p.y, p.z), low = p.dim ? byDim(p.dim)?.sea ?? -99 : 0, way = Math.atan2(p.x - SAFE.x, p.z - SAFE.z); /* they can't come into the plaza, so they gather round it */ for (let i = 0; i < 24; i++) { const q = in_ ? way + (random() - 0.5) * 2.2 : random() * 2 * PI, d = in_ ? SAFE.r + 3 + random() * 9 : a + random() * (b - a), x = (in_ ? SAFE.x : p.x) + sin(q) * d, z = (in_ ? SAFE.z : p.z) + cos(q) * d, y = height(x, z); if (y > low + 0.5 && (p.dim || !safeAt(x, y, z)) && (in_ || Math.abs(y - p.y) < 9) && Math.abs(floorAt(x, z, y + 2) - y) < 0.7) return [x, y, z, p.dim ?? 0]; } return null; }
  function climb(T, k, [x, y, z, dim = 0], ms, more = {}) { const m = { i: T.mid++, k, den: DREAD.den, r: 1, dim, night: false, hx: x, hz: z, hy: null, tint: 0, once: true, ...more }; foes.spawn(T, m); Object.assign(m, { x, y, z, r: G.MOBS[k].boss ? 90 : 60, el: false, st: 8, busy: Date.now() + ms, tough: more.tough ?? 1 }); m.hp = G.MOBS[k].hp; return m; }
  function clear(T) { for (const m of T.mobs) if (mine(m) && m.st !== 3) { m.st = 3; m.back = Infinity; emit(T, { e: "mobdown", i: m.i, by: null }); } T.mobs = T.mobs.filter(m => !mine(m)); T.dread = null; }
  return {
    clear,
    tick(T, now) {
      const c = T.chaos?.get("nightmare"); if (!c) { if (T.dread) { clear(T); emit(T, { e: "dread", k: "end" }); } return; }
      const D = T.dread ??= { at: now, next: now + 5000, boss: null }, L = live(T).filter(p => !c.only || (p.dim ?? 0) === (c.d ?? 0)); if (!L.length) return;
      if (D.boss?.st === 3) { for (const p of T.players.values()) if (p.sock) addCredits(p.id, DREAD.credits); emit(T, { e: "dread", k: "won", credits: DREAD.credits }); clear(T); return over(T); }
      if (!D.boss && now - D.at > DREAD.boss) { const p = [...L].sort((a, b) => ((b.dim ?? 0) === (c.d ?? 0)) - ((a.dim ?? 0) === (c.d ?? 0)) || hypot(a.x - c.x, a.z - c.z) - hypot(b.x - c.x, b.z - c.z))[0], at = spot(p, 17, 26); if (at) { D.boss = climb(T, "saraph", at, DREAD.bossUp, { tough: 1 + 0.4 * (L.length - 1) }); emit(T, { e: "dread", k: "boss", x: Math.round(at[0]), z: Math.round(at[2]) }); } }
      if (now < D.next) return; D.next = now + max(500, 2300 / Math.sqrt(L.length)); T.mobs = T.mobs.filter(m => !(mine(m) && m.st === 3 && m !== D.boss && now - (m.last ?? 0) > 4000)); const up = T.mobs.filter(m => mine(m) && m.st !== 3 && m !== D.boss); for (const m of up) if (!L.some(p => hypot(p.x - m.x, p.z - m.z) < 80)) { m.st = 3; m.last = 0; }
      if (up.length >= DREAD.most) return; const p = L[floor(random() * L.length)]; if (up.filter(m => hypot(m.x - p.x, m.z - p.z) < 38).length >= min(DREAD.each, 2 + (now - D.at) / 30_000) || (p.safe ?? 0) > now) return; const at = spot(p, 7, 17); if (!at) return; const have = k => up.filter(m => m.k === k).length, roll = random(); if (roll < 0.3) { for (let i = 0; i < 3 && up.length + i < DREAD.most; i++) { const q = i ? spot(p, 8, 18) : at; if (q) climb(T, "stray", q, DREAD.up + i * 250); } } else climb(T, roll < 0.42 && have("mscry") < 2 ? "mscry" : roll < 0.62 ? "hollowhound" : roll < 0.74 ? "sheet" : "meatghost", at, DREAD.up);
    }
  };
}
