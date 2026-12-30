// Who's hanging about in the open country on every planet, what you get for turning up somewhere, and studying the animals.
// Packs are only there while somebody's near enough to meet them, so a planet can be miles across without costing anything.
import { MOBS } from "../public/town/gear.js";
import { kinOf } from "../public/town/planetkin.js";
import { mobId } from "../public/town/wild.js";
import { HALF, PLANET_DENS, around_, byDim, denOf, planetHeight, shipSpot, sizeOf } from "../public/town/planets.js";
import { LAND_PAY, PACK, PACK_IN, PACK_OUT, STUDY_PAY, grazer, chestsOf, herdAt, lifeOf, packAt, sitesOf } from "../public/town/outskirts.js";
const { hypot, floor, random, max, min } = Math, MOST = 90, REST = 5 * 60_000, EXTRA = { first: ["wisp", "flitter", "weaver"], dune: ["sandworm", "sidewinder", "sandcrab", "goldworm", "skitter", "vulture"], titan: ["rubbler", "scrapbot"] };

export function makeRoam({ send, emit, person, addCredits, addXp, give, progress, spawn, cosmos = () => null }) {
  /** Who goes about on a planet: the ones already living there, bosses and plants aside. */
  const kinds = P => P.packs_ ??= (EXTRA[P.id] ?? [...new Set(P.wild ? (P.dens ?? []).map(q => q[0]) : PLANET_DENS.filter(q => q[0] === P.dim).map(q => q[1][0]))]).filter(k => { const K = MOBS[k]; return K && !K.boss && !K.stays && !K.lone && K.ai !== "root" && !(K.ai === "swim" && (K.girth ?? 1) > 5); });
  /** The wildlings that live here and nowhere else get two squares in five to themselves. */
  const kinHere = (P, i, j) => { const L = kinOf(P.id), h = (i * 73 + j * 151 + P.dim * 31) % 100; return !L.length || h > 44 ? null : L.find(q => q[1] === h < 12) ?? L[h % L.length]; };
  const book = (T, p, P) => { const S = person(T, p.id), o = S.out ??= {}; return o[P.id] ??= { s: [], k: [] }; }, all = T => T.packs ??= new Map();
  const view = (T, p, P, more = {}) => { const b = P.wild ? { s: p.wildSeen?.[P.id] ?? [], k: [] } : book(T, p, P); send(p, { t: "trek", at: P.id, s: b.s, k: b.k, ...more }); };
  function fill(T, P, i, j, now) {
    const key = `${P.dim}:${P.id}:${i}:${j}`, L = all(T), was = L.get(key); if (was) { was.seen = now; return; } if ((T.packRest ??= new Map()).get(key) > now) return; const W_ = kinHere(P, i, j), q = packAt(P, i, j) ?? (W_ ? { u: (i + 0.5) * PACK - HALF, v: (j + 0.5) * PACK - HALF, n: 3, site: null } : null), K = kinds(P); if (!q || !K.length && !W_) return; const x = P.x + q.u, z = q.v, [sx, , sz] = shipSpot(P); if (hypot(x - sx, z - sz) < 95) return;
    if (!P.wild) { const [dx, dz] = denOf(P); if (hypot(x - dx, z - dz) < 80 || PLANET_DENS.some(([d, w]) => d === P.dim && hypot(w[2] - x, w[3] - z) < min(90, w[5] + 40))) return; } const wild = W_ && !q.site ? W_ : null, k = wild ? mobId(wild[0]) : K[(i * 5 + j * 3 + floor(now / 3600_000)) % K.length], D = MOBS[k] ?? {}, y = planetHeight(x, z); if (D.ai !== "swim" && P.id !== "deep" && y < max(P.sea ?? 0, P.lava ?? 0) + 0.5 || T.mobs.filter(m => m.pack).length > MOST) return;
    if (!k) return; const big = wild?.[1] || D.vast || D.ai === "burrow", n = big ? min(2, q.n) : q.n, r = wild ? 30 : D.ai === "burrow" ? 100 : D.vast ? 70 : q.site ? 26 : 36, ids = []; for (let a = 0; a < n; a++) { const m = { i: T.mid++, k, den: 3950, r, dim: P.dim, night: false, hx: x, hz: z, hy: null, tint: floor(random() * D.tint.length), once: true, pack: key, ...(wild ? { lvs: big ? [14, 24] : [6, 14] } : {}) }; spawn(T, m); ids.push(m.i); } L.set(key, { seen: now, ids, P, site: q.site, x, z, n });
  }
  const pay = (T, p, n) => send(p, { t: "paid", credits: addCredits(p.id, n) });
  return {
    view(T, p) { const P = byDim(p.dim); if (P) view(T, p, P); },
    tick(T, now) {
      const L = all(T), out = [...T.players.values()].filter(p => p.dim > 2 && !p.bot && byDim(p.dim)); if (!L.size && !out.length) return;
      for (const p of out) {
        const P = byDim(p.dim), u = p.x - P.x, v = p.z; if (p.outAt !== P.id) { p.outAt = P.id; view(T, p, P); } if (p.dead || p.y > planetHeight(p.x, p.z) + 140) continue;
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const cu = around_((floor((u + HALF) / PACK) + a + 0.5) * PACK - HALF), cv = around_((floor((v + HALF) / PACK) + b + 0.5) * PACK - HALF); if (hypot(around_(cu - u), around_(cv - v)) < PACK_IN) fill(T, P, floor((cu + HALF) / PACK), floor((cv + HALF) / PACK), now); }
        // turning up somewhere for the first time
        const S = sitesOf(P).find(s => hypot(s.x - p.x, s.z - p.z) < s.r + 4 && Math.abs(p.y - s.y) < 30), got = P.wild ? (p.wildSeen ??= {})[P.id] ??= [] : book(T, p, P).s; if (!S || got.includes(S.i)) continue; got.push(S.i); T.dirty = true; const n = got.length, total = sitesOf(P).length, step = P.wild ? 0 : n === total ? LAND_PAY.all : n === 10 ? LAND_PAY.ten : n === 20 ? LAND_PAY.twenty : 0;
        pay(T, p, LAND_PAY.one + step); addXp(T, p, step ? 150 : 25); progress(T, p, "outsites"); if (n === total && !P.wild) { progress(T, p, "outfull"); emit(T, { e: "say", text: `${p.name} has been everywhere there is to go on ${P.name}` }); } view(T, p, P, { new: S.i, n, total, pay: LAND_PAY.one + step });
      }
      for (const [k, q] of L) {
        const near = out.some(p => p.dim === q.P.dim && byDim(p.dim) === q.P && hypot(around_(p.x - q.x), around_(p.z - q.z)) < PACK_OUT); if (near && T.mobs.some(m => m.pack === k && m.st !== 3)) continue;
        if (near && !q.down) { // that's the lot of them
          q.down = now; (T.packRest ??= new Map()).set(k, now + REST); if (q.site) for (const p of out) if (p.dim === q.P.dim && !p.dead && hypot(p.x - q.x, p.z - q.z) < 75) { const n = 25 + q.n * 10; pay(T, p, n); addXp(T, p, 60); give(T, p, { gold: 1, ...(random() < 0.4 ? { void: 1 } : {}) }); progress(T, p, "outclear"); send(p, { t: "trek", clear: q.site.i, at: q.P.id, pay: n }); }
        } if (near && now - q.down < 5000) continue; for (let i = T.mobs.length; i--;) if (T.mobs[i].pack === k) T.mobs.splice(i, 1); L.delete(k);
      }
      if (T.packRest?.size > 300) for (const [k, t] of T.packRest) if (t < now) T.packRest.delete(k);
    },
    act(T, p, d) {
      const P = byDim(p.dim), now = Date.now(); if (!P || p.dead) return;
      if (d.do === "open") { // a chest in somebody's house. One go each, every day
        const S = sitesOf(P)[floor(Number(d.i))], n = floor(Number(d.n)), c = S && chestsOf(S)[n]; if (!c || now - (p.openAt ?? 0) < 500 || hypot(around_(c[0] - p.x), around_(c[2] - p.z)) > 6 || Math.abs(c[1] - p.y) > 5) return; p.openAt = now; const day = floor(now / 86_400_000), M = (T.siteChests ??= new Map()), key = p.id; let had = M.get(key); if (!had || had.day !== day) M.set(key, had = { day, k: new Set() }); const id = `${P.id}:${S.i}:${n}`; if (had.k.has(id)) return send(p, { t: "trek", at: P.id, chest: [S.i, n] }); had.k.add(id); if (M.size > 5000) M.clear();
        const got = had.k.size <= 40 ? 15 + floor(random() * 26) : 5; pay(T, p, got); addXp(T, p, 20); give(T, p, { [["iron", "crystal", "ember", "essence", "hide"][floor(random() * 5)]]: 2 + floor(random() * 4), ...(random() < 0.3 ? { gold: 1 } : {}), ...(random() < 0.35 ? { bandage: 1 } : {}) }); return send(p, { t: "trek", at: P.id, chest: [S.i, n], pay: got });
      }
      if (d.do !== "study") return; const [i, j, n] = [d.i, d.j, d.n].map(q => floor(Number(q))); if (![i, j, n].every(q => q >= 0 && q < 40) || now - (p.studyAt ?? 0) < 700) return; p.studyAt = now; const H = herdAt(P, i, j); if (!H || n >= H.n) return; const at = grazer(P, H, n, now); if (hypot(around_(at.x - p.x), around_(at.z - p.z)) > 46) return;
      if (P.wild) return cosmos()?.scanned(T, p, H.A.k, at); const b = book(T, p, P), k = lifeOf(P).indexOf(H.A); if (b.k.includes(k)) return; b.k.push(k); T.dirty = true; const full = b.k.length === lifeOf(P).length, got = STUDY_PAY.one + (full ? STUDY_PAY.all : 0); pay(T, p, got); addXp(T, p, full ? 160 : 50); progress(T, p, "studied"); if (full) progress(T, p, "studyfull"); view(T, p, P, { kind: k, full, pay: got });
    }
  };
}
void sizeOf;
