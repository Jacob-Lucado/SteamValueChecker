// Flights between the island and the planets, what you bring back, and making sure nobody's left floating.
import { cosmoFar } from "../public/town/bosses.js";
import { ORIGIN } from "../public/town/galaxy.js";
import { HALF, BITS, PAD, PAY, PLANETS, byDim, byId, landing, layout, shipSpot, sizeOf } from "../public/town/planets.js";
const { hypot, floor, abs } = Math, UP_MS = 4300;

export function makePlanets({ suited = () => true, send, emit, flip, height, progress, person, addCredits, addXp, leaveRide }) {
  const home = () => [PAD.x - 9, height(PAD.x - 9, PAD.z + 6) + 0.6, PAD.z + 6], book = P => (P.space ??= {}), left = (P, q) => layout(q).bits.length - (P.space?.[q.id]?.length ?? 0);
  const view = P => ({ t: "space", got: P.space ?? {}, been: P.planets ?? [] });
  const put = (T, p, at, yaw) => { const [x, y, z] = at; Object.assign(p, { x, y, z, lastIn: 0, still: [x, y, z], going: { x, y, z, until: Date.now() + 2500 } }); send(p, { t: "warp", x, y, z, yaw }); };
  function fly(T, p, to) {
    const P = byId(to), from = byDim(p.dim), now = Date.now(); if (!P && to !== "home" || P?.gate || p.fly || p.dead || p.run || p.pit || p.heat || p.duel || p.shift || p.keep || p.hunt || p.wob || p.bot || (P ? P === from : !from)) return;
    const [sx, , sz] = from ? shipSpot(from) : [PAD.x, 0, PAD.z]; if (hypot(p.x - sx, p.z - sz) > 13 || !from && p.dim) return; if (now - (p.hurt || 0) < 4000) return send(p, { t: "toast", text: "Not in the middle of a fight." });
    if (P?.suit && !suited(T, p)) return send(p, { t: "toast", text: "You'd be ash before you touched the ground. You need a sunsuit: finish what there is to do on Glimmer, Dragonfall and Rustbucket." }); leaveRide(T, p); p.fly = { to, at: now + UP_MS }; p.safe = Math.max(p.safe ?? 0, now + 26_000); emit(T, { e: "liftoff", id: p.id, from: from?.id ?? "home", to });
  }
  function arrive(T, p) {
    const P = byId(p.fly.to), S = person(T, p.id); p.fly = null; if (p.dead) return; flip(T, p, P ? P.dim : 0); put(T, p, P ? landing(P) : home(), P ? 0 : 1.2); if (!P) return; S.planets ??= []; if (!S.planets.includes(P.id)) { S.planets.push(P.id); T.dirty = true; addXp(T, p, 120); progress(T, p, "planets", S.planets.length, true); } send(p, view(S));
  }
  /** Somebody's shot went past the cosmonaut, or through him. He's fine. */
  function winged(T, p) { const now = Date.now(); if (p.dim !== 100 || p.dead || now - (p.winged ?? 0) < 1500) return; const c = cosmoFar(now); if (hypot(ORIGIN.x + c.x - p.x, ORIGIN.y + c.y - p.y, ORIGIN.z + c.z - p.z) > 1000) return; p.winged = now; progress(T, p, "cosmo"); emit(T, { e: "cosmo", d: p.dim, by: p.id }); }
  return {
    put, view, spawn: d => landing(byDim(d)), isPlanet: d => Boolean(byDim(d)), home,
    act(T, p, d) {
      if (d.do === "fly") return fly(T, p, String(d.to)); if (d.do === "cosmo") return winged(T, p); if (d.do !== "take" || p.dead) return; const P = byDim(p.dim), i = floor(Number(d.i)), b = P && layout(P).bits[i]; if (!b || hypot(b[1] - p.x, b[3] - p.z) > 5) return; const S = person(T, p.id), got = (book(S)[P.id] ??= []); if (got.includes(i)) return; got.push(i); T.dirty = true;
      const all = !left(S, P); send(p, { t: "paid", credits: addCredits(p.id, PAY.bit + (all ? PAY.all : 0)) }); addXp(T, p, all ? 200 : 20); progress(T, p, "spacebits"); send(p, { ...view(S), new: [P.id, i, BITS[P.id], left(S, P)] }); if (all) { progress(T, p, "spacefull"); emit(T, { e: "say", text: `${p.name} found every ${BITS[P.id].toLowerCase()} on ${P.name}` }); }
    },
    tick(T, now) {
      for (const p of T.players.values()) {
        if (p.fly && now > p.fly.at) arrive(T, p); const P = byDim(p.dim); if (P ? abs(p.x - P.x) > HALF + 60 || p.y < 18 : p.x > 1000) { if (p.dead) continue; if (P) put(T, p, landing(P), 0); else put(T, p, home(), 0); }
      }
    }
  };
}
void PLANETS;
