// Eating Crumb. Every bite anybody takes is kept, so the whole island's working through the same town, and when it's gone it's gone. Then somebody puts another one in the oven.
import { APPETITE, BITE_MS, CORE_I, CRUMB, LAST, OBJS, REACH, REBAKE, TOTAL, addBite, flavorOf, ptsOf, stageOf, strollAt } from "../public/town/crumbplan.js";
import { byId } from "../public/town/planets.js";
const { min, max, hypot, floor, round } = Math, WHO = 12;
export function makeCake({ send, emit, person, addCredits, addXp, progress, purpose, feed, digAt, tell, clean }) {
  const fresh = () => ({ eaten: {}, bites: {}, gone: new Set(), pts: 0, last: false, back: 0, who: new Map(), quiet: 0 }), of = T => T.cake ??= fresh(), here = T => [...T.players.values()].filter(p => p.dim === CRUMB), all = (T, m) => { for (const p of here(T)) send(p, m); };
  const sizeOf_ = (T, p) => (of(T).last ? LAST : APPETITE[stageOf(p.cake?.pts ?? 0)]), left = S => max(0, 1 - S.pts / TOTAL);
  const sizes = T => here(T).map(p => [p.id, of(T).last ? 6 : stageOf(p.cake?.pts ?? 0)]);
  /** Everything about the town as it stands, for somebody who's just landed. */
  function hello(T, p) { const S = of(T); p.cake ??= { pts: 0, n: 0, cal: 0 }; send(p, { t: "cake", all: { b: S.bites, gone: [...S.gone], left: left(S), last: S.last, back: S.back }, who: sizes(T), mine: [p.cake.pts, p.cake.cal], best: person(T, p.id).cakecal ?? 0 }); all(T, { t: "cake", who: sizes(T) }); }
  function finish(T) {
    const S = of(T), now = Date.now(); S.back = now + REBAKE; all(T, { t: "cake", won: REBAKE }); emit(T, { e: "say", text: `${[...S.who.values()].slice(0, 4).join(", ")}${S.who.size > 4 ? ` and ${S.who.size - 4} more` : ""} ate the whole of Crumb` });
    for (const p of here(T)) if (S.who.has(p.id)) { purpose.done(T, p, "crumb", 1, 160); progress(T, p, "planetseaten"); send(p, { t: "paid", credits: addCredits(p.id, 150) }); }
  }
  function bite(T, p, d, now) {
    const S = of(T), i = floor(Number(d.i)), b = Array.isArray(d.b) ? d.b.slice(0, 3).map(Number) : []; if (p.dead || S.back || now - (p.bitAt ?? 0) < BITE_MS - 60) return; const C = p.cake ??= { pts: 0, n: 0, cal: 0 }, [, r, big] = sizeOf_(T, p), P = byId("crumb");
    if (d.do === "ground") { if (b.length !== 3 || !b.every(Number.isFinite) || hypot(b[0] - p.x, b[1] - p.y, b[2] - p.z) > REACH * big + r + 5) return; p.bitAt = now; const R = min(3.2, 0.7 + r); if (!digAt(T, p, b[0], b[1], b[2], R)) return; C.n++; C.pts += R ** 3 * 0.12; C.cal += round(90 * R ** 3); feed(T, p); return after(T, p, { ground: 1, cal: round(90 * R ** 3) }); }
    if (!(i >= 0 && i < OBJS.length) || S.gone.has(i) || (i === CORE_I) !== S.last || b.length !== 3 || !b.every(v => Number.isFinite(v) && Math.abs(v) < 60)) return; let [k, u, v] = OBJS[i]; if (["cow", "sheep", "pig", "llama", "pug"].includes(k)) ({ u, v } = strollAt(i, now)); const wide = { hall: 22, core: 44, barn: 16, diner: 16, games: 16, cafe: 14, pizza: 14, house: 13, house2: 13 }[k] ?? 9;
    if (hypot(P.x + u - p.x, v - p.z) > wide + REACH * big + r) return; p.bitAt = now; const V = r ** 3, had = S.eaten[i] ?? 0, worth = min(V, ptsOf(i) - had); S.eaten[i] = had + V; const q = [...b.map(n => round(n * 100) / 100), r]; addBite(S.bites[i] ??= [], q); C.n++; C.pts += worth; if (i !== CORE_I) S.pts += worth; const cal = max(4, round(flavorOf(i)[4] * V * 3)); C.cal += cal; if (C.n >= WHO || S.last) S.who.set(p.id, p.name);
    const gone = S.eaten[i] >= ptsOf(i); if (gone) { S.gone.add(i); delete S.bites[i]; progress(T, p, "cakethings"); addXp(T, p, Math.round(4 + min(20, ptsOf(i) / 4))); } for (const o of here(T)) send(o, { t: "cake", bit: [i, q, p.id], ...(gone ? { ate: i } : {}), left: left(S) });
    feed(T, p); if (p.hp < 100) { p.hp = min(100, p.hp + 6); tell(T, p); } after(T, p, { i, cal });
    if (gone && i === CORE_I) finish(T); else if (gone && S.gone.size === CORE_I && !S.last) { S.last = true; all(T, { t: "cake", last: 1, who: sizes(T) }); }
  }
  function after(T, p, m) { const C = p.cake, st = stageOf(C.pts), P = person(T, p.id); if (st !== (C.st ?? 0)) { C.st = st; all(T, { t: "cake", who: sizes(T) }); progress(T, p, "appetite", st + 1, true); } P.cakecal = (P.cakecal ?? 0) + m.cal; T.dirty = true; progress(T, p, "cakecal", m.cal); send(p, { t: "cake", yum: m.i ?? -1, cal: m.cal, mine: [C.pts, C.cal] }); }
  return {
    act(T, p, d) { if (p.dim !== CRUMB) return; bite(T, p, d, Date.now()); },
    tick(T, now) {
      const S = T.cake; for (const p of T.players.values()) if ((p.dim === CRUMB) !== Boolean(p.cakeIn)) { p.cakeIn = p.dim === CRUMB; if (p.cakeIn) hello(T, p); else { p.cake = null; if (S) all(T, { t: "cake", who: sizes(T) }); send(p, { t: "cake", off: 1 }); } } if (!S) return;
      if (S.back && now > S.back) { T.cake = fresh(); for (const p of here(T)) { p.cake = null; hello(T, p); send(p, { t: "cake", new: 1 }); } clean(T); return; } if (here(T).length) S.quiet = now; else if (now - (S.quiet || now) > 600_000 && S.pts) T.cake = fresh(); S.quiet ||= now;
    }
  };
}
