// Colossus: what the giants do to whoever's underfoot. Where they are is worked out from the clock, the same here as in the browser.
import { BLOCK, GIANTS, TITAN, blowOf, footOf, giantAt, towers, wreckAt } from "../public/town/bigplan.js";
import { byId, planetHeight } from "../public/town/planets.js";
import { makeTowers } from "../public/town/citywalls.js";
const { hypot, abs, floor } = Math; void BLOCK;
export function makeGiants({ hurt, emit }) {
  const feet = [], blows = [], sites = makeTowers();
  return { step(T, now) {
    let any = false; for (const p of T.players.values()) if (p.dim === TITAN) any = true; if (!any) return; sites(now); const t = now / 1000, P = byId("titan"), near = (u, v, r, f) => { for (const p of T.players.values()) if (p.dim === TITAN && !p.dead && now > (p.safe ?? 0)) { const d = hypot(p.x - P.x - u, p.z - v); if (d < r) f(p, d); } };
    GIANTS.forEach((g, n) => { const q = giantAt(n, t); if (q.smash === null && feet[n] !== q.foot) { feet[n] = q.foot; const [u, v] = footOf(n, q), r = g.tall * 0.075; near(u, v, r + 5, (p, d) => { if (abs(p.y - planetHeight(p.x, p.z)) < 9) hurt(T, p, d < r ? 85 : 30, null, g.name, false, { x: P.x + u, z: v }); }); }
      if (q.smash !== null && q.smash > 0.55 && blows[n] !== q.beat) { blows[n] = q.beat; const [u, v] = blowOf(n, q); near(u, v, g.tall * 0.24, (p, d) => { if (p.y - planetHeight(p.x, p.z) < 26) hurt(T, p, 70 * (1 - d / (g.tall * 0.4)), null, g.name, false, { x: P.x + u, z: v }); }); emit(T, { e: "blow", n, d: TITAN }); } });
    if (floor(t) % 2 === 0) for (const b of towers()) { const w = wreckAt(b.i, t); if (w && w.since > 0.6 && w.since < 3.2) near(b.u, b.v, Math.max(b.w, b.d) + 6, p => { if (now - (p.fell ?? 0) > 2500 && p.y - planetHeight(p.x, p.z) < b.h) { p.fell = now; hurt(T, p, 45, null, "a falling tower", false, { x: P.x + b.u, z: b.v }); } }); }
  } };
}
