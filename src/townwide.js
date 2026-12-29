// The gates between the planets, and what there is to do on the four newest ones: photos on Longtooth, rings on Highreach, Striders and plants on Ironfall,
// and the four lamps on the First Place.
import { FIRST, HOME_GATE, IRON, LAMPS, PAGES, PLANTS_, PLANT_BACK, PLANT_HP, RINGS_, RING_R, SNAP, STRIDER, THRONE, WAKE_MS, WORDS, gateOf, litCount, mayGo, GATES_NEED } from "../public/town/wideplan.js";
import { byDim, byId, planetHeight, shipSpot } from "../public/town/planets.js";
import { MOBS } from "../public/town/gear.js";
const { hypot, floor, max, sin, cos, abs } = Math, own = (o, k) => Object.hasOwn(o, k);

export function makeWide({ send, emit, person, addCredits, addXp, give, progress, purpose, hurtMob, spawn, flip, put, leaveRide, height, ownItem }) {
  const perks = (T, p) => person(T, p.id).why?.perk ?? {}, book = (T, p) => purpose.book(person(T, p.id)), pay = (p, n) => send(p, { t: "paid", credits: addCredits(p.id, n) });
  const wait = (p, k, ms) => { const L = p.wideT ??= new Map(), now = Date.now(); if ((L.get(k) ?? 0) > now) return true; L.set(k, now + ms); return false; };
  const gates = {}, gate = id => gates[id] ??= id === "home" ? [HOME_GATE[0], height(...HOME_GATE), HOME_GATE[1], 0] : gateOf(byId(id), shipSpot, planetHeight);
  const view = (T, p, more = {}) => { const w = book(T, p); send(p, { t: "wide", snaps: w.snaps ?? [], rings: w.rings ?? [], lamps: w.lamps ?? [], ...more }); }, busy = p => p.dead || p.fly || p.run || p.pit || p.heat || p.duel || p.shift || p.keep || p.hunt || p.wob || p.bot;

  /** Stepping through. You have to be standing at one, unless every door's already yours. */
  function through(T, p, to) {
    const from = p.dim ? byDim(p.dim)?.id : "home", W = perks(T, p), now = Date.now(); if (!own(WORDS, to) || p.dim && !from || busy(p) || wait(p, "gate", 3000)) return; if (byDim(p.dim)?.wild) return send(p, { t: "toast", text: "There's no gate out here." });
    const [x, , z] = gate(from ?? "home"), here = hypot(p.x - x, p.z - z) < 8; if (!here && !W.first) return; if (now - (p.hurt || 0) < 4000) return send(p, { t: "toast", text: "Not in the middle of a fight." });
    if (!(here && to === "home") && !mayGo(W.first ? { ...W, [from]: 1 } : W, from, to)) return send(p, { t: "toast", text: to === "first" ? `That one needs ${GATES_NEED} lit gates. You've got ${litCount(W)}.` : "That gate's still dark. Finish what there is to do there first." });
    if (to === "sol" && !purpose.suited(T, p)) return send(p, { t: "toast", text: "You'd be ash. Put a sunsuit together first." });
    leaveRide(T, p); emit(T, { e: "gate", id: p.id, x: p.x, y: p.y, z: p.z, d: p.dim ?? 0 }); const P = byId(to), [a, b, c, yaw] = gate(to); flip(T, p, P ? P.dim : 0); p.safe = max(p.safe ?? 0, now + 6000); const u = a - sin(yaw) * 3, v = c - cos(yaw) * 3; put(T, p, [u, (P ? planetHeight(u, v) : height(u, v)) + 0.5, v], yaw);
    const S = person(T, p.id); if (P) { S.planets ??= []; if (!S.planets.includes(P.id)) { S.planets.push(P.id); T.dirty = true; addXp(T, p, 120); progress(T, p, "planets", S.planets.length, true); } } progress(T, p, "gates"); send(p, { t: "wide", came: to });
  }
  const plants = T => (T.plants ??= PLANTS_.map(() => ({ hp: PLANT_HP, back: 0, who: {} }))), plantView = T => plants(T).map(q => (q.back > Date.now() ? 0 : Math.ceil(q.hp)));

  /** What a Strider's rockets land on. */
  function rocket(T, p, d) {
    const now = Date.now(), r = T.rides.find(q => q.by === p.id && q.k === "strider"); if (!r || p.dim < 2 || p.dead || now - (p.rocketAt ?? 0) < STRIDER.wait * 0.85) return; const [x, y, z] = [d.x, d.y, d.z].map(Number); if (![x, y, z].every(Number.isFinite)) return; const l = hypot(x - r.x, y - r.y, z - r.z); if (l > STRIDER.far + 12) return; p.rocketAt = now; emit(T, { e: "rocket", id: p.id, x, y, z, d: p.dim });
    setTimeout(() => {
      if (p.dead) return; for (const m of [...T.mobs]) if (m.dim === p.dim && m.st !== 3 && hypot(m.x - x, m.z - z) < STRIDER.r + (MOBS[m.k].girth ?? 0.6) && abs(m.y + 1.5 - y) < STRIDER.r + (MOBS[m.k].girth ?? 1) * 2) hurtMob(T, p, m, STRIDER.dmg * (MOBS[m.k].boss ? 0.7 : 1), { push: 7 });
      if (p.dim !== IRON) return; const P = byId("iron"), L = plants(T); PLANTS_.forEach(([u, v], i) => { const q = L[i]; if (q.back > Date.now() || hypot(x - P.x - u, z - v) > 17) return; q.hp -= STRIDER.plant; q.who[p.id] = 1; if (q.hp > 0) return emit(T, { e: "plant", i, hp: q.hp, d: IRON }); Object.assign(q, { hp: PLANT_HP, back: Date.now() + PLANT_BACK }); emit(T, { e: "plant", i, hp: 0, d: IRON, back: PLANT_BACK }); for (const id of Object.keys(q.who)) { const o = T.players.get(id); if (!o || o.dim !== IRON) continue; pay(o, 40); give(T, o, { iron: 10, gold: 3 }); progress(T, o, "warplants"); purpose.done(T, o, "iron", 1, 90); keep(T, o); } q.who = {}; });
    }, min(1100, l / STRIDER.fly * 1000));
  }

  return {
    view, through, plantView,
    act(T, p, d) {
      const now = Date.now(), P = byDim(p.dim), w = book(T, p), i = floor(Number(d.i)); switch (d.do) {
        case "go": return through(T, p, String(d.to));
        case "hi": keep(T, p); return send(p, { t: "wide", plants: plantView(T), lampsOn: lampsOn(T) });
        case "snap": { // a photo of whatever's in front of you
          if (P?.id !== "saur" || p.dead || wait(p, "snap", SNAP.wait * 0.8)) return; const m = T.mobs.find(q => q.i === Number(d.i)), n = m ? PAGES.findIndex(q => q[0] === m.k) : -1; if (n < 0 || m.st === 3 || m.dim !== p.dim || hypot(m.x - p.x, m.z - p.z) > SNAP.far + 20) return; w.snaps ??= []; const fresh = !w.snaps.includes(m.k); if (!fresh) return view(T, p, { snap: m.k }); w.snaps.push(m.k); T.dirty = true; pay(p, 25); progress(T, p, "photos", w.snaps.length, true); view(T, p, { snap: m.k, fresh: 1 }); if (w.snaps.length === PAGES.length) { pay(p, 300); emit(T, { e: "say", text: `${p.name} filled every page of the field guide` }); } return purpose.done(T, p, "saur", 1, 60); }
        case "ring": { const q = RINGS_[i]; if (P?.id !== "aerie" || !q || p.dead || hypot(p.x - P.x - q[0], p.y - q[2], p.z - q[1]) > RING_R + 14) return; w.rings ??= []; if (w.rings.includes(i)) return; w.rings.push(i); T.dirty = true; pay(p, 15); view(T, p, { ring: i }); return purpose.done(T, p, "aerie", 1, 45); }
        case "rocket": return rocket(T, p, d);
        case "lamp": { const q = LAMPS[i]; if (P?.id !== "first" || !q || p.dead || hypot(p.x - P.x - q[0], p.z - q[1]) > 7) return; const F = T.first ??= { on: [], till: 0 }; if (F.on.includes(i) || T.mobs.some(m => m.k === "doorkeeper" && m.st !== 3)) return; const guard = T.mobs.find(m => m.k === "keeper" && m.dim === FIRST && m.st !== 3 && hypot(m.hx - P.x - q[0], m.hz - q[1]) < 10); if (guard) return send(p, { t: "toast", text: "Not while its keeper's still standing." });
          F.on.push(i); F.till = now + WAKE_MS; emit(T, { e: "lamp", on: F.on, d: FIRST, by: p.name }); addXp(T, p, 80); if (F.on.length < LAMPS.length) return; F.on = []; const [u, v] = THRONE; spawn(T, { i: T.mid++, k: "doorkeeper", den: 4900, r: 46, dim: FIRST, hx: P.x + u, hz: v, hy: null, tint: 0, once: true }); emit(T, { e: "doorkeeper", d: FIRST }); setTimeout(() => emit(T, { e: "lamp", on: [], d: FIRST }), 9000); return; }
        default:
      }
    },
    /** Lamps go out again if nobody finishes, and whoever drops under the clouds is somebody else's problem: the wind's. */
    tick(T, now) {
      if (now - (T.mendAt ?? 0) > 1500) { T.mendAt = now; for (const m of T.mobs) if (m.k === "mender" && m.st !== 3 && m.dim === IRON) for (const o of T.mobs) if (o !== m && o.dim === IRON && o.st !== 3 && o.hp < MOBS[o.k].hp && !MOBS[o.k].boss && hypot(o.x - m.x, o.z - m.z) < 16) { o.hp = Math.min(MOBS[o.k].hp, o.hp + 34); break; } }
      const F = T.first; if (F?.on.length && now > F.till) { F.on = []; emit(T, { e: "lamp", on: [], d: FIRST }); }
    }
  };
  /** A Strider of their own, once the job's done. */
  function keep(T, p) { if (!perks(T, p).iron || T.kept?.has(p.id)) return; const L = ownItem(p.id, "ride_strider"); (T.kept ??= new Set()).add(p.id); if (L) send(p, { t: "wide", owned: L }); }
  function lampsOn(T) { return T.first?.on ?? []; }
}
