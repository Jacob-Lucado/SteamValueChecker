// Colossus: what the giants do to whoever's underfoot. Where they are is worked out from the clock, the same here as in the browser.
import { BLOCK, GIANTS, GUN, GUNS, LIE, TITAN, lying, blowOf, footOf, giantAt, towers, wreckAt } from "../public/town/bigplan.js";
import { byId, planetHeight } from "../public/town/planets.js";
import { makeTowers } from "../public/town/citywalls.js";
const { hypot, abs, floor } = Math; void BLOCK;
export function makeGiants({ hurt, emit, send = () => {}, person = () => ({}), addCredits = () => 0, addXp = () => {}, give = () => {}, progress = () => {}, did = () => {} }) {
  const today = () => new Date().toISOString().slice(0, 10), here = T => [...T.players.values()].filter(p => p.dim === TITAN && !p.bot), state = T => (T.big ??= { hp: {}, down: {}, who: {}, hits: {}, rocks: [] });
  const feet = [], blows = [], sites = makeTowers();
  /** Down it goes. Everybody who landed a few gets something for it, a few times a day. */
  function topple(T, n, now) {
    const B = state(T), q = giantAt(n, now / 1000), down = B.down[n] = { from: now / 1000, to: now / 1000 + LIE, u: q.u, v: q.v, yaw: q.yaw }, L = [...(B.who[n] ?? new Map())].filter(([, h]) => h >= 3).sort((a, b) => b[1] - a[1]); delete B.hp[n]; delete B.who[n]; B.crush = { n, at: now + 2200 };
    const names = []; for (const [id] of L) { const p = T.players.get(id); if (!p) continue; if (names.length < 4) names.push(p.name); const me = person(T, id), d = today(); if (me.giants?.day !== d) me.giants = { day: d, n: 0 }; const paid = me.giants.n++ < 5; T.dirty = true; if (paid) { send(p, { t: "credits", n: addCredits(id, 150) }); addXp(T, p, 180); give(T, p, { iron: 12, void: 2, gold: 4 }); } send(p, { t: "toast", text: paid ? `${GIANTS[n].name} is down. 150 credits, and a pocketful of scrap.` : `${GIANTS[n].name} is down. That's all they'll pay for today.` }); progress(T, p, "giants"); did(p, "giant", GIANTS[n].id, GIANTS[n].name); }
    emit(T, { e: "giantdown", n, down, names });
  }
  function act(T, p, d, now = Date.now()) {
    if (p.dim !== TITAN || p.bot) return; const B = state(T); if (d.do === "hi") return send(p, { t: "big", giants: Object.fromEntries(Object.entries(B.down).filter(([, q]) => q.to > now / 1000 - 200)), hp: Object.fromEntries(Object.entries(B.hp).map(([n, q]) => [n, [q.hp, q.max]])) });
    const g = GUNS[d.g], P = byId("titan"); if (!g || p.dead || hypot(p.x - P.x - g[0], p.z - g[1]) > GUN.near || now - (p.gunAt ?? 0) < GUN.wait * 0.85) return; p.gunAt = now; if (d.do !== "fire" || !GIANTS[d.n] || lying(d.n, now / 1000, B.down)) return;
    const n = d.n, q = giantAt(n, now / 1000); if (hypot(q.u - g[0], q.v - g[1]) > GUN.far + 40) return; let H = B.hp[n]; if (!H || now - H.at > 90_000) { const max = GUN.hp + GUN.each * Math.min(12, here(T).length - 1); H = B.hp[n] = { hp: max, max, n: 0, at: now }; B.who[n] = new Map(); } H.at = now; H.n++; H.hp -= d.h ? 2 : 1; const W = B.who[n]; W.set(p.id, (W.get(p.id) ?? 0) + 1); emit(T, { e: "gunshot", g: d.g, n, h: d.h ? 1 : 0, id: p.id, hp: Math.max(0, H.hp), max: H.max }); if (H.hp <= 0) return topple(T, n, now);
    if (H.n % GUN.every === 0) { B.rocks.push({ x: p.x, z: p.z, at: now + GUN.fly, n }); emit(T, { e: "rubble", n, x: p.x, z: p.z, at: now }); }
  }
  return { act, topple, step(T, now) {
    let any = false; for (const p of T.players.values()) if (p.dim === TITAN) any = true; if (!any) return; sites(now); const t = now / 1000, P = byId("titan"), near = (u, v, r, f) => { for (const p of T.players.values()) if (p.dim === TITAN && !p.dead && now > (p.safe ?? 0)) { const d = hypot(p.x - P.x - u, p.z - v); if (d < r) f(p, d); } };
    const B = state(T); for (const r of B.rocks.filter(r => now >= r.at)) near(r.x - P.x, r.z, GUN.splash, (p, d) => hurt(T, p, 60 * (1 - d / (GUN.splash * 1.6)), null, GIANTS[r.n].name, false, { x: r.x, z: r.z })); B.rocks = B.rocks.filter(r => now < r.at);
    if (B.crush && now >= B.crush.at) { const c = B.crush, D = B.down[c.n], h = GIANTS[c.n].tall, fx = -Math.sin(D.yaw), fz = -Math.cos(D.yaw); B.crush = null; for (const p of here(T)) { const a = (p.x - P.x - D.u) * fx + (p.z - D.v) * fz, s = abs((p.x - P.x - D.u) * fz - (p.z - D.v) * fx); if (!p.dead && now > (p.safe ?? 0) && a > -6 && a < h && s < h * 0.14) hurt(T, p, 80, null, GIANTS[c.n].name, false, { x: P.x + D.u, z: D.v }); } }
    GIANTS.forEach((g, n) => { if (lying(n, t, B.down)) return; const q = giantAt(n, t); if (q.smash === null && feet[n] !== q.foot) { feet[n] = q.foot; const [u, v] = footOf(n, q), r = g.tall * 0.075; near(u, v, r + 5, (p, d) => { if (abs(p.y - planetHeight(p.x, p.z)) < 9) hurt(T, p, d < r ? 85 : 30, null, g.name, false, { x: P.x + u, z: v }); }); }
      if (q.smash !== null && q.smash > 0.55 && blows[n] !== q.beat) { blows[n] = q.beat; const [u, v] = blowOf(n, q); near(u, v, g.tall * 0.24, (p, d) => { if (p.y - planetHeight(p.x, p.z) < 26) hurt(T, p, 70 * (1 - d / (g.tall * 0.4)), null, g.name, false, { x: P.x + u, z: v }); }); emit(T, { e: "blow", n, d: TITAN }); } });
    if (floor(t) % 2 === 0) for (const b of towers()) { const w = wreckAt(b.i, t, B.down); if (w && w.since > 0.6 && w.since < 3.2) near(b.u, b.v, Math.max(b.w, b.d) + 6, p => { if (now - (p.fell ?? 0) > 2500 && p.y - planetHeight(p.x, p.z) < b.h) { p.fell = now; hurt(T, p, 45, null, "a falling tower", false, { x: P.x + b.u, z: b.v }); } }); }
  } };
}
