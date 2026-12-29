// Keeps count of who's chasing what between the planets, and hands over what they find.
import { ORIGIN, isSpace, starOf } from "../public/town/galaxy.js";
import { SKY, skyAt, skyFar } from "../public/town/skyplan.js";
const { floor, random } = Math;

export function makeSky({ send, emit, person, addCredits, addXp, progress, cosmos }) {
  const at = p => [p.x - ORIGIN.x, p.y - ORIGIN.y, p.z - ORIGIN.z];
  function pay(T, p, K, stat, cr) { cosmos.gain(T, p, { dust: K.dust, glass: K.glass }); addXp(T, p, K.xp); send(p, { t: "paid", credits: addCredits(p.id, cr) }); progress(T, p, stat); }
  return {
    act(T, p, d) {
      const now = Date.now(); if (!isSpace(p.dim) || !p.sp || p.sp.dock || p.dead) return; const E = skyAt(starOf(p.dim), now); if (!E || p.skyDone === E.id) return; const K = SKY[E.k], q = p.sky?.id === E.id ? p.sky : (p.sky = { id: E.id, s: 0, at: 0 }), far = skyFar(E, ...at(p));
      if (d.do === "ride" && K.need) { // the ship says it's keeping up, about once a second
        if (now - q.at < 900 || far > K.near + 120) return; q.at = now; q.s++; if (q.s < K.need) return send(p, { t: "sky", s: q.s, need: K.need }); p.skyDone = E.id; pay(T, p, K, E.k, 35); return send(p, { t: "sky", won: E.k }); }
      if (d.do === "answer" && E.k === "call" && far < K.near + 60) {
        p.skyDone = E.id; if (E.trap) { send(p, { t: "sky", trap: 1 }); progress(T, p, "traps"); return cosmos.ambush(T, p, 2 + floor(random() * 2)); }
        pay(T, p, K, "calls", 60); send(p, { t: "sky", won: "call" }); if (person(T, p.id).calls === 1) emit(T, { e: "say", text: `${p.name} answered a distress call` }); }
    }
  };
}
