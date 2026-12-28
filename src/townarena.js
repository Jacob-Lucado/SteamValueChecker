// Fights at the Grindstone. Anybody standing on the sand is in it. Waves keep coming until nobody's left on their feet.
import { ARENA, payOf, waveOf } from "../public/town/arenadata.js";
const { random, hypot, cos, sin, floor } = Math, DEN = -8;
export function makeArena({ emit, send, spawn, progress, addCredits, addXp, give, db }) {
  const off = p => hypot(p.x - ARENA.x, p.z - ARENA.z), sand = (T, p) => !p.dead && !p.bot && !p.ghost && !p.run && !p.dim && off(p) < ARENA.r + 0.8 && p.y < T.sandY + ARENA.top, left = T => T.mobs.filter(m => m.den === DEN && m.st !== 3).length, key = T => `townarena:${T.gid}`;
  const best = T => (T.arenaBest ??= (() => { try { return JSON.parse(db.getMeta(key(T)) || "null") ?? { n: 0, who: "" }; } catch { return { n: 0, who: "" }; } })()), view = T => { const A = T.arena; return { t: "arena", on: Boolean(A), wave: A?.wave ?? 0, left: A ? left(T) : 0, next: A?.next ?? 0, in: A ? [...A.who] : [], best: best(T) }; }, tell = T => { for (const p of T.players.values()) if (off(p) < 90) send(p, view(T)); };
  function start(T, p, now = Date.now()) { if (T.arena) return send(p, { t: "toast", text: "It's already going. You're in it if you're on the sand." }); if (!sand(T, p)) return; T.arena = { wave: 0, next: now + 4500, who: new Set([p.id]), empty: 0, was: -1 }; emit(T, { e: "say", text: `${p.name} started a fight at the Grindstone` }); tell(T); }
  function wave(T, A, L) {
    A.wave++; let n = 0; const list = waveOf(A.wave, L.length), all = list.reduce((a, q) => a + q[1], 0), turn = random() * 6.283; for (const [k, count] of list) for (let i = 0; i < count; i++) { const a = turn + n++ / all * 6.283, x = ARENA.x + cos(a) * (ARENA.r - 1.6), z = ARENA.z + sin(a) * (ARENA.r - 1.6), m = { i: T.mid++, k, den: DEN, r: ARENA.r + 6, night: false, hx: x, hz: z, hy: null, tint: i, once: true }; spawn(T, m); Object.assign(m, { x, z, hx: ARENA.x, hz: ARENA.z, el: A.wave > 7 && random() < 0.12, hp: m.hp * (1 + Math.max(0, A.wave - 6) * 0.05) }); } A.was = -1;
  }
  function stop(T, A) {
    T.arena = null; T.mobs = T.mobs.filter(m => m.den !== DEN); const done = A.wave - (A.clear ? 0 : 1); if (done > 0) emit(T, { e: "say", text: `The Grindstone went quiet after ${done} ${done === 1 ? "wave" : "waves"}` });
    if (done > best(T).n) { T.arenaBest = { n: done, who: [...A.names ?? []].slice(0, 3).join(", ") }; db.setMeta(key(T), JSON.stringify(T.arenaBest)); if (done > 2) emit(T, { e: "say", text: `That's a new record: ${T.arenaBest.who}` }); } tell(T);
  }
  return {
    start, view,
    tick(T, now) {
      for (const p of T.players.values()) { const n = off(p) < 90; if (n && !p.byArena) send(p, view(T)); p.byArena = n; } const A = T.arena; if (!A) return; const L = [...T.players.values()].filter(p => sand(T, p)); for (const p of L) { A.who.add(p.id); (A.names ??= new Set()).add(p.name); }
      // nothing leaves the sand once it's on it
      for (const m of T.mobs) if (m.den === DEN && m.st !== 3) { const d = off(m); if (d > ARENA.r) { m.x = ARENA.x + (m.x - ARENA.x) / d * ARENA.r; m.z = ARENA.z + (m.z - ARENA.z) / d * ARENA.r; } }
      if (!L.length) { A.empty ||= now; if (now - A.empty > 6000) stop(T, A); return; } A.empty = 0; const n = left(T); if (n !== A.was) { A.was = n; if (!n && A.wave && !A.clear) { A.clear = true; A.next = now + 7000; for (const p of L) { send(p, { t: "paid", credits: addCredits(p.id, payOf(A.wave)) }); addXp(T, p, 20 + A.wave * 6); if (A.wave % 5 === 0) give(T, p, { iron: 10, crystal: 5, gold: 2, potion: 1 }); else if (A.wave % 2 === 0) give(T, p, { bandage: 2 }); progress(T, p, "arena", A.wave, true); } } tell(T); }
      if (!n && now > A.next) { A.clear = false; wave(T, A, L); tell(T); }
    }
  };
}
void floor;
