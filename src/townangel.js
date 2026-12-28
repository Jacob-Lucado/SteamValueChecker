// The Ophanim: calling it from the altar, how long it stays, and what everybody who hurt it goes home with.
import * as G from "../public/town/gear.js";
import { ALTAR, OFFERING } from "../public/town/bosses.js";
import { height, safeAt } from "../public/town/land.js";
const { hypot, floor, ceil } = Math, DEN = -21, WON = "vigil", AGAIN = 400;

export function makeAngel({ emit, send, spawn, bagOf, bagView, bagFor, addCredits, floorAt, progress }) {
  const alive = T => T.angel && T.angel.st !== 3 && T.mobs.includes(T.angel);
  function rise(T, p, x = p.x, z = p.z) {
    if (alive(T) || p.dim || safeAt(x, height(x, z), z)) return false; const crowd = [...T.players.values()].filter(o => !o.dead && !o.dim && !o.bot && hypot(o.x - x, o.z - z) < 90).length, now = Date.now(), y = floorAt(x, z, 400);
    const m = T.angel = { i: T.mid++, k: "ophanim", den: DEN, r: 46, night: false, hx: x, hz: z, hy: null, tint: 0, once: true, tough: 1 + 0.35 * Math.max(0, crowd - 1) }; spawn(T, m); Object.assign(m, { x, z, y, el: false, st: 8, busy: now + ALTAR.rise, next: now + ALTAR.rise + 1500, until: now + ALTAR.stay }); T.angelNext = now + ALTAR.wait;
    emit(T, { e: "angel", k: "rise", x, y, z }); emit(T, { e: "say", text: `${p.name} called the Ophanim down. Anybody who hurts it gets a share.` }); return true;
  }
  return {
    rise,
    /** Somebody puts their hands on the altar. */
    call(T, p) {
      if (p.dead || p.dim || p.run || p.bot || hypot(p.x - ALTAR.x, p.z - ALTAR.z) > ALTAR.r + 2) return; const now = Date.now(), say = text => send(p, { t: "toast", text }); if (alive(T)) return say("It's already here."); if (now < (T.angelNext ?? 0)) return say(`The altar's still warm. Give it ${ceil((T.angelNext - now) / 60_000)} more minutes.`);
      const B = bagOf(T, p); if (!G.canPay(B.inv, OFFERING)) return say(`It wants ${Object.entries(OFFERING).map(([k, n]) => `${n} ${G.MATS[k][0].toLowerCase()}`).join(", ").replace(/, ([^,]*)$/, " and $1")}.`); if (!rise(T, p, ALTAR.x, ALTAR.z)) return; G.pay(B.inv, OFFERING); T.dirty = true; send(p, { t: "bag", bag: bagView(B) });
    },
    /** It's down: the weapon goes to everybody who did it any harm, even if they've gone home since. */
    spoils(T, m) {
      const L = Object.entries(m.by ?? {}).filter(q => q[1] > 0).map(q => q[0]); for (const id of L) { const o = T.players.get(id); if (o?.bot) continue; const B = bagFor(T, id); if (B.gear[WON]) { const credits = addCredits(id, AGAIN); if (o) send(o, { t: "paid", credits }); } else { B.gear[WON] = G.LEVELS.length; if (o) { send(o, { t: "bag", bag: bagView(bagOf(T, o)), gun: WON, lv: G.LEVELS.length }); progress(T, o, "toprarity", G.LEVELS.length, true); } } }
      T.dirty = true; T.angel = null; emit(T, { e: "angel", k: "down", x: floor(m.x), y: floor(m.y), z: floor(m.z), n: L.length });
    },
    tick(T, now) { const m = T.angel; if (!m) return; if (!alive(T)) { T.angel = null; return; } if (now > m.until) { m.st = 3; m.back = Infinity; T.angel = null; emit(T, { e: "angel", k: "gone" }); emit(T, { e: "mobdown", i: m.i, by: null }); emit(T, { e: "say", text: "The Ophanim got tired of waiting and left." }); } }
  };
}
