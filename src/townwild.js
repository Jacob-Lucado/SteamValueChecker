// The wildlings on the server: catching them, the one at your side, raising the rest, and the ones you leave working at home.
import * as W from "../public/town/wild.js";
import * as G from "../public/town/gear.js";
import { makeDuels } from "./townduel.js";
import { makeSwaps } from "./townswap.js";
const { hypot, max, min, random, round, ceil } = Math;

export function makeWild({ emit, send, person, give, bagOf, bagView, progress, plain, plotOf, hurtMob = () => {}, addXp = () => {}, tell = () => {}, credits = () => 0, addCredits = () => 0, crops = () => {}, saddle = null, relic = () => {}, spotFor = () => null, findGun = () => {}, rand = random }) {
    const mine = (T, uid) => { const P = person(T, uid); return (P.wild ??= { list: [], team: [], work: [], box: {}, at: 0, seen: [], got: [], n: 0 }); }, find = (R, id) => R.list.find(q => q.id === Number(id)), team = R => R.team.map(id => find(R, id)).filter(Boolean), work = R => R.work.map(id => find(R, id)).filter(Boolean);
    const cardOf = (T, p) => { const q = p.out && find(mine(T, p.id), p.out); return q ? [q.k, q.s ? 1 : 0, q.n ?? null, q.lv, q.a ? 1 : 0, q.u ?? 0] : null; }, free = p => !p.pit && !p.run && !p.dead && !p.bot;
    /** Two at work with something in common, who might leave an egg. */
    const pairs = R => { const L = work(R), out = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (W.WILDS[L[i].k].el === W.WILDS[L[j].k].el) out.push([L[i], L[j]]); return out; };
    const show = (T, p) => { const R = mine(T, p.id), got = { ...R.box }; for (const [k, v] of Object.entries(W.brought(work(R), Date.now() - R.at))) got[k] = (got[k] ?? 0) + v; send(p, { t: "wild", list: R.list, team: R.team, work: R.work, got, seen: R.seen, book: R.got, eggs: R.eggs ?? [], nest: pairs(R).length ? min(1, (R.nest ?? 0) / W.PAIR_MS) : null, won: Object.keys(R.won ?? {}), out: p.out ?? null, hp: p.out ? round(p.whp?.[p.out] ?? 0) : 0, treats: person(T, p.id).treats ?? 0 }); };
    const tellOut = (T, p) => emit(T, { e: "wout", id: p.id, w: cardOf(T, p) }), name = q => q.n ?? W.WILDS[q.k].name;
    const crew = (T, slot) => { const uid = T.plots[slot]?.owner; return uid ? work(mine(T, uid)).map(q => [q.k, q.s ? 1 : 0, q.n ?? null, q.lv]) : []; }, crews = T => Object.fromEntries(Object.keys(T.plots).filter(s => T.plots[s]?.owner && T.people[T.plots[s].owner]?.wild?.work.length).map(s => [s, crew(T, s)]));
    /** Puts what they've brought in so far to one side, so changing who works never loses any. */
    function bank(R, now = Date.now()) { for (const [k, v] of Object.entries(W.brought(work(R), now - R.at))) R.box[k] = min(999, (R.box[k] ?? 0) + v); R.at = now; }

    function out(T, p, id) {
        const R = mine(T, p.id), q = id === null ? null : find(R, id); if (!q) { p.out = null; tellOut(T, p); return show(T, p); }
        if (!R.team.includes(q.id)) return; if ((q.rest ?? 0) > Date.now()) return send(p, { t: "toast", text: `${name(q)} needs a rest. Ready again in ${ceil((q.rest - Date.now()) / 1000)} seconds, or give it a treat.` });
        p.out = q.id; (p.whp ??= {})[q.id] ??= W.fullOf(q); tellOut(T, p); show(T, p);
    }
    function grow(T, p, q, xp) { if (W.has(q, "clever") || W.has(q, "golden")) xp *= 1.3; const up = W.levelUp(q, xp); if (up) { if (p.whp?.[q.id]) p.whp[q.id] = W.fullOf(q); emit(T, { e: "wlv", id: p.id, w: q.id, n: name(q), lv: q.lv }); if (p.out === q.id) tellOut(T, p); progress(T, p, "wildtop", q.lv, true); } send(p, { t: "wildxp", id: q.id, x: q.x, lv: q.lv }); T.dirty = true; }

    // ----- what they do for you -----
    /** How strong this skill is right now, or 0: it counts while the wildling's out with you or you're on its back. */
    function power(T, p, skill) { if (!p || p.bot || p.pit || p.run) return 0; const R = T.people?.[p.id]?.wild; if (!R) return 0; const id = p.out ?? T.rides?.find(r => r.by === p.id && r.wild)?.wild, q = id && find(R, id); return q && W.GIFTS[q.k][1] === skill ? W.powered(q) : 0; }
    /** Twice as much, some of the time. */
    const lucky = (T, p, skill, base, got) => { const k = power(T, p, skill); if (k && rand() < base * k) { for (const m of Object.keys(got)) got[m] *= 2; } return got; };
    /** A bit of health or shield every few seconds. */
    function tend(T, now) { for (const p of T.players.values()) { const sun = power(T, p, "sun") + power(T, p, "star") * 0.67, sh = power(T, p, "shield"); if ((!sun && !sh) || p.dead || now - (p.tended ?? 0) < 4000) continue; p.tended = now; if (sh && p.sh < 50) { p.sh = min(50, p.sh + round(2 * sh)); tell(T, p); } if (sun) for (const o of T.players.values()) if (!o.dead && (o.dim ?? 0) === (p.dim ?? 0) && hypot(o.x - p.x, o.z - p.z) < 9 && o.hp < G.HP && !o.pit && !o.run) { o.hp = min(G.HP, o.hp + round(3 * sun)); tell(T, o); } } }

    // ----- treasure in the ground -----
    const spotsOf = T => T.spots.filter(s => s.x !== null).map(s => [s.i, round(s.x * 10) / 10, round(s.z * 10) / 10, s.tier]);
    function bury(T, now) { T.spots ??= Array.from({ length: W.SPOTS }, (_, i) => ({ i, x: null, z: null, back: 0, n: 0 })); let any = false; for (const s of T.spots) if (s.x === null && now > s.back) { const at = spotFor(T, rand); if (!at) continue; const r = rand(); Object.assign(s, { x: at[0], z: at[1], n: 0, tier: r < 0.08 ? 2 : r < 0.32 ? 1 : 0 }); any = true; } if (any) emit(T, { e: "spots", L: spotsOf(T) }); }
    function dig(T, p, i) {
        const s = T.spots?.[i], now = Date.now(); if (!s || s.x === null || !free(p) || p.dim || now - (p.lSpot ?? 0) < 380 || hypot(p.x - s.x, p.z - s.z) > 4) return; p.lSpot = now; const k = power(T, p, "dig"); s.n += k ? W.SPOT_DIGS : 1; emit(T, { e: "spotdig", i, id: p.id, n: s.n }); if (s.n < W.SPOT_DIGS) return;
        const n = W.LOOT[s.tier][1] * (1 + k * 0.5), some = (a, b) => ceil((a + rand() * (b - a)) * n), at = [s.x, p.y + 0.6, s.z], pay = some(14, 26); s.x = s.z = null; s.back = now + W.SPOT_MS; const B = bagOf(T, p), extra = s.tier === 2 ? "bubble3" : s.tier === 1 ? "bubble2" : rand() < 0.5 ? "bubble" : null; if (extra) { B.items[extra] = (B.items[extra] ?? 0) + (s.tier ? 2 : 3); send(p, { t: "bag", bag: bagView(B) }); }
        give(T, p, { gold: some(0.6, 1.6), crystal: some(1, 3), iron: some(2, 5) }, "spot", { credits: addCredits(p.id, pay), at }); relic(T, p, 0.12 * n); if (rand() < [0.12, 0.45, 1][s.tier]) findGun(T, p, s.tier); progress(T, p, "treasure"); progress(T, p, "spots"); emit(T, { e: "spots", L: spotsOf(T) });
        const R = mine(T, p.id); if (rand() < 0.07 * n && (R.eggs?.length ?? 0) < W.EGGS) { const L = Object.keys(W.WILDS).filter(q => W.WILDS[q].rarity !== "legendary" || s.tier === 2), kk = L[Math.floor(rand() * L.length)]; born(T, R, kk, W.rollTraits(rand, true), rand() < 0.08); send(p, { t: "toast", text: "There was an egg down there, and it's still warm!" }); show(T, p); } send(p, { t: "toast", text: `${W.LOOT[s.tier][0]}! ${pay} credits, and what was in it.${extra ? ` ${W.BUBBLES[extra][0]}s too.` : ""}` }); if (s.tier === 2) emit(T, { e: "say", text: `${p.name} dug up a golden chest!` });
    }

    // ----- catching -----
    function bubble(T, p, d) {
        const k = String(d.k), now = Date.now(), B = bagOf(T, p); if (!Object.hasOwn(W.BUBBLES, k) || !free(p) || !(B.items[k] > 0) || now - (p.bubbled ?? 0) < 500) return; p.bubbled = now; B.items[k]--; T.dirty = true; send(p, { t: "bag", bag: bagView(B) });
        const m = T.mobs.find(q => q.i === Number(d.i)), K = m && G.MOBS[m.k]; if (!m || m.st === 3 || m.st === 8 || (m.dim ?? 0) !== (p.dim ?? 0) || hypot(m.x - p.x, m.z - p.z) > 30) return;
        if (!K.wild) return send(p, { t: "toast", text: "That one's not looking for a friend." }); const R = mine(T, p.id); if (R.list.length >= W.BOX) return send(p, { t: "toast", text: "You've got no room for more. Let somebody go first." });
        const c = W.chance(K.wild, m.lv, m.hp, k, m.st === 6 || m.st === 5, m.alpha), ok = rand() < c, n = ok ? 3 : min(2, Math.floor(rand() * 1.4 + c * 2)); m.st = 8; m.on = null; m.hit = 0; m.busy = now + 900 + n * 750 + 400; emit(T, { e: "bub", id: p.id, i: m.i, k, n, ok });
        setTimeout(() => { if (m.st !== 8) return; if (!ok) { m.st = 0; m.on = p.id; m.mad = Date.now() + 9000; return; } m.st = 3; m.hp = 0; m.by = {}; m.back = Date.now() + (m.alpha ? W.ALPHA.back : K.rare ? 25 * 60_000 : 80_000); if (m.alpha) { alpha(T, m, false); progress(T, p, "alphas"); } caught(T, p, K.wild, m.lv, m.tint === 1, { a: m.alpha }); }, 900 + n * 750);
    }
    function caught(T, p, k, lv, shiny, { a = false, t = W.rollTraits(rand, a), egg = false } = {}) {
        const R = mine(T, p.id), first = !R.got.includes(k), q = { id: ++R.n, k, lv, x: 0, ...(shiny ? { s: 1 } : {}), ...(a ? { a: 1 } : {}), t }; R.list.push(q); if (R.team.length < W.TEAM) R.team.push(q.id); if (first) R.got.push(k); if (!R.seen.includes(k)) R.seen.push(k); T.dirty = true;
        send(p, { t: "wildgot", q, first, egg }); progress(T, p, "caught"); progress(T, p, "wilds", R.got.length, true); if (shiny) progress(T, p, "shiny"); addXp(T, p, 20 + lv * 3 + (first ? 60 : 0)); if (egg) progress(T, p, "hatched"); if (shiny || a || W.WILDS[k].rare) emit(T, { e: "say", text: `${p.name} ${egg ? "hatched" : "made friends with"} a ${shiny ? "rare-colored " : ""}${a ? "giant " : ""}${W.WILDS[k].name}!` }); if (!p.out) out(T, p, q.id); else show(T, p); return q;
    }

    // ----- fighting at your side -----
    function hit(T, p, q, m, k) { const K = G.MOBS[m.k]; hurtMob(T, p, m, W.blowOf(q) * k * W.versus(W.WILDS[q.k].el, K.el) * (W.has(q, "lucky") && rand() < 0.15 ? 2 : 1) * (W.has(q, "brave") && (p.whp?.[q.id] ?? 1e9) < W.fullOf(q) / 3 ? 1.3 : 1), { pal: true }); }
    function target(T, p, now) { const on = p.palOn; let m = on && now - on.at < 9000 ? T.mobs.find(q => q.i === on.i) : null; if (m && (m.st === 3 || m.st === 8 || hypot(m.x - p.x, m.z - p.z) > 17)) m = null; if (!m) { let bd = 13; for (const q of T.mobs) { if (q.on !== p.id || q.st === 3 || q.st === 8 || (q.dim ?? 0) !== (p.dim ?? 0)) continue; const d = hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; m = q; } } } return m ?? null; }
    function step(T, now) {
        duels.step(T, now); swaps.step(T); tend(T, now); bury(T, now); for (const p of T.players.values()) if (!p.bot) walked(T, p, now);
        for (const p of T.players.values()) {
            if (!p.out || p.bot || p.duel || !free(p)) continue; const q = find(mine(T, p.id), p.out); if (!q) { p.out = null; continue; } const full = W.fullOf(q), hp = p.whp[q.id] ??= full, m = target(T, p, now);
            if (!m) { if (hp < full && now - (p.whit ?? 0) > 5000) { const was = hp; p.whp[q.id] = min(full, hp + full * 0.018); if (Math.floor(was / full * 10) !== Math.floor(p.whp[q.id] / full * 10)) send(p, { t: "wildhp", hp: round(p.whp[q.id]) }); } continue; }
            if (now < (p.wAt ?? 0)) continue; p.wAt = now + (W.has(q, "quick") ? 1150 : 1500); const on = p.palOn?.at; emit(T, { e: "whit", id: p.id, i: m.i }); hit(T, p, q, m, 0.9); if (on) p.palOn = { i: m.i, at: on };
            if (m.st !== 3 && m.st !== 6 && rand() < 0.42) { const K = G.MOBS[m.k], d = (K.wild ? W.hitOf(K.wild, m.lv) * (m.alpha ? W.ALPHA.dmg : 1) : K.dmg) * 0.6 * (W.has(q, "steady") ? 0.88 : 1) * W.versus(K.el, W.WILDS[q.k].el); p.whit = now; p.whp[q.id] = hp - d; if (p.whp[q.id] <= 0) { p.whp[q.id] = full; q.rest = now + W.REST_MS * (W.has(q, "hardy") ? 0.5 : 1); T.dirty = true; p.out = null; emit(T, { e: "wdown", id: p.id }); tellOut(T, p); send(p, { t: "toast", text: `${name(q)} went home for a rest.` }); show(T, p); } else send(p, { t: "wildhp", hp: round(p.whp[q.id]) }); }
        }
    }
    /** The big one, when you call for it. */
    function move(T, p) { const now = Date.now(), q = p.out && find(mine(T, p.id), p.out); if (!q || !free(p) || now < (p.wMove ?? 0)) return; const m = target(T, p, now) ?? T.mobs.filter(o => o.st !== 3 && o.st !== 8 && (o.dim ?? 0) === (p.dim ?? 0) && !(G.MOBS[o.k].wild && G.MOBS[o.k].wild === q.k)).map(o => [hypot(o.x - p.x, o.z - p.z), o]).filter(o => o[0] < 14).sort((a, b) => a[0] - b[0])[0]?.[1]; if (!m) return send(p, { t: "toast", text: "Nobody to use that on." }); p.wMove = now + 12_000; emit(T, { e: "wmove", id: p.id, i: m.i, x: round(m.x * 10) / 10, y: round(m.y * 10) / 10, z: round(m.z * 10) / 10, el: W.WILDS[q.k].el, n: W.WILDS[q.k].move }); send(p, { t: "wildmove", ms: 12_000 }); const L = T.mobs.filter(o => o !== m && o.st !== 3 && o.st !== 8 && (o.dim ?? 0) === (m.dim ?? 0) && hypot(o.x - m.x, o.z - m.z) < 4.2); setTimeout(() => { if (T.players.get(p.id) !== p) return; hit(T, p, q, m, 3.6); for (const o of L) if (o.on || !G.MOBS[o.k].wild) hit(T, p, q, o, 1.8); }, 420); progress(T, p, "wildmoves"); }
    /** Somebody helped beat something: everyone on the team learns from it. */
    function beat(T, p, m) { const R = T.people[p.id]?.wild; if (!R?.team.length) return; const K = G.MOBS[m.k], xp = (5 + K.hp / 13) * (K.wild ? 1 + m.lv * 0.05 : 1); for (const q of team(R)) grow(T, p, q, q.id === p.out ? xp : xp * 0.4); }

    // ----- eggs -----
    const born = (T, R, k, t, s) => { (R.eggs ??= []).push({ id: ++R.n, k, need: W.walkFor(k), w: 0, t, ...(s ? { s: 1 } : {}) }); T.dirty = true; };
    /** Carrying an egg around on foot is what hatches it. */
    function walked(T, p, now) {
        const l = p.step_; p.step_ = { x: p.x, z: p.z, at: now }; const R = T.people[p.id]?.wild; if (!l || !R?.eggs?.length || p.dead || p.pit) return; const d = hypot(p.x - l.x, p.z - l.z); if (d < 0.05 || d > (now - l.at) / 1000 * 11 + 0.5) return; let tell = false;
        for (const g of [...R.eggs]) { const was = Math.floor(g.w / g.need * 20); g.w += d; if (Math.floor(g.w / g.need * 20) !== was) tell = true; if (g.w >= g.need && R.list.length < W.BOX) { R.eggs = R.eggs.filter(o => o !== g); caught(T, p, g.k, 1, Boolean(g.s), { t: g.t, egg: true }); tell = false; } } if (tell) { T.dirty = true; send(p, { t: "wildeggs", eggs: R.eggs }); }
    }
    function nest(T, p, i) {
        const N = W.NESTS[i], now = Date.now(); T.nests ??= {}; if (!N || !free(p) || p.dim || hypot(p.x - N[1], p.z - N[2]) > 4.5 || (T.nests[i] ?? 0) > now) return; const R = mine(T, p.id); if ((R.eggs?.length ?? 0) >= W.EGGS) return send(p, { t: "toast", text: "Three eggs is all you can carry. Hatch one first." }); T.nests[i] = now + W.NEST_MS; born(T, R, N[0], W.rollTraits(rand, true), rand() < 0.04); progress(T, p, "eggs"); emit(T, { e: "nest", i, till: T.nests[i] }); let cross = 0;
        for (const m of T.mobs) if (G.MOBS[m.k].wild === N[0] && !m.alpha && m.st !== 3 && m.st !== 8 && hypot(m.x - N[1], m.z - N[2]) < 26 && W.WILDS[N[0]].temper !== "shy") { m.on = p.id; cross++; } send(p, { t: "toast", text: `You've got a ${W.ELS[W.WILDS[N[0]].el][0].toLowerCase()} egg. Walk ${W.walkFor(N[0])} meters with it.${cross ? " Somebody saw you take it." : ""}` }); show(T, p);
    }
    /** An alpha woke up, or went down. */
    function alpha(T, m, up) { const i = W.ALPHAS.findIndex(a => a[0] === G.MOBS[m.k].wild); (T.alphas ??= {})[i] = up; emit(T, { e: "alpha", i, up }); }

    // ----- at home -----
    function farm(T) {
        for (const [slot, P] of Object.entries(T.plots)) { const R = P.owner && T.people[P.owner]?.wild; if (!R?.work.length) continue;
            const two = T.players.has(P.owner) && (R.eggs?.length ?? 0) < W.EGGS ? pairs(R) : []; if (two.length && (R.nest = (R.nest ?? 0) + 16_000) >= W.PAIR_MS) { R.nest = 0; const [a, b] = two[Math.floor(rand() * two.length)], o = T.players.get(P.owner); born(T, R, (rand() < 0.5 ? a : b).k, W.rollTraits(rand, false, [...(a.t ?? []), ...(b.t ?? [])]), rand() < (a.s || b.s ? 0.2 : 0.06)); progress(T, o, "bred"); send(o, { t: "toast", text: `${name(a)} and ${name(b)} have left you an egg. It's with you now, so go for a walk.` }); show(T, o); }
            if (!P.crops) continue; const L = work(R), w = W.jobOf(L, "water"), k = W.jobOf(L, "pick"); if (!w && !k) continue; crops(T, Number(slot), P, w ? ceil(w) + 1 : 0, k ? ceil(k / 1.5) : 0); }
    }

    function act(T, p, d) {
        const R = mine(T, p.id), P = person(T, p.id), now = Date.now(), q = d.id !== undefined && d.id !== null ? find(R, d.id) : null;
        if (d.t === "bubble") return bubble(T, p, d); if (d.t === "wmove") return move(T, p); if (d.t === "duel") return duels.act(T, p, d); if (d.t === "swap") return swaps.act(T, p, d); if (d.do === "spot") return dig(T, p, Number(d.i)); if (d.do === "see") return show(T, p); if (d.do === "nest") return nest(T, p, Number(d.i)); if (d.do === "dropegg") { R.eggs = (R.eggs ?? []).filter(g => g.id !== Number(d.id)); T.dirty = true; return show(T, p); }
        if (d.do === "out") return out(T, p, d.id ?? null); if (d.do === "next") { if (p.out) return out(T, p, null); const L = team(R).filter(o => !((o.rest ?? 0) > now)); if (!R.team.length) return send(p, { t: "toast", text: "You haven't got a wildling yet. Wear one down, then throw a friend bubble." }); if (!L.length) return send(p, { t: "toast", text: "They're all resting." }); return out(T, p, L[0].id); }
        if (d.do === "get") { bank(R, now); const got = Object.fromEntries(Object.entries(R.box).filter(([k, v]) => G.MATS[k] && v > 0)); R.box = {}; T.dirty = true; if (!Object.keys(got).length) { send(p, { t: "toast", text: "Nothing yet. Give them a while." }); return show(T, p); } give(T, p, got, "home"); progress(T, p, "wildwork"); return show(T, p); }
        if (!q || p.swap && d.do === "free") return;
        if (d.do === "ride") { const D = W.WILDS[q.k]; if (!D.ride || p.duel || !saddle || !R.team.includes(q.id)) return; if (!free(p) || p.dim || p.heat) return send(p, { t: "toast", text: "Not here." }); if (q.lv < D.ride) return send(p, { t: "toast", text: `${name(q)} will let you ride at level ${D.ride}.` }); if ((q.rest ?? 0) > now) return send(p, { t: "toast", text: `${name(q)} needs a rest first.` }); if (now - (p.calledAt ?? 0) < 1500) return; p.calledAt = now; p.out = null; tellOut(T, p); show(T, p); return saddle(T, p, q, W.mobId(q.k)); }
        if (d.do === "team") { if (R.team.includes(q.id)) { if (p.out === q.id) out(T, p, null); R.team = R.team.filter(i => i !== q.id); } else { if (R.team.length >= W.TEAM) return send(p, { t: "toast", text: `Five at a time. Take one off the team first.` }); bank(R, now); R.work = R.work.filter(i => i !== q.id); R.team.push(q.id); } }
        else if (d.do === "first") { if (!R.team.includes(q.id)) return; R.team = [q.id, ...R.team.filter(i => i !== q.id)]; }
        else if (d.do === "work") { const slot = plotOf(T, p.id); if (slot === null) return send(p, { t: "toast", text: "They need a homestead to work at. Claim one first." }); bank(R, now); if (R.work.includes(q.id)) R.work = R.work.filter(i => i !== q.id); else { if (R.work.length >= W.WORKERS) return send(p, { t: "toast", text: "Four's the most you can have working at home." }); if (p.out === q.id) out(T, p, null); R.team = R.team.filter(i => i !== q.id); R.work.push(q.id); progress(T, p, "wildjobs", R.work.length, true); } emit(T, { e: "wcrew", slot, L: crew(T, slot) }); }
        else if (d.do === "star") {
            if ((q.u ?? 0) >= W.STARS || p.swap || p.duel) return; if (d.with !== undefined) { const o = find(R, d.with); if (!o || o === q || o.k !== q.k) return; if (p.out === o.id) out(T, p, null); crewed(T, p, () => { R.list = R.list.filter(z => z !== o); R.team = R.team.filter(z => z !== o.id); R.work = R.work.filter(z => z !== o.id); }); }
            else { const c = W.starCost(q), B = bagOf(T, p); if (credits(p.id) < c.credits || (B.inv.crystal ?? 0) < c.crystal || (B.inv.gold ?? 0) < c.gold) return send(p, { t: "toast", text: "You don't have everything it takes yet." }); B.inv.crystal -= c.crystal; B.inv.gold -= c.gold; send(p, { t: "credits", n: addCredits(p.id, -c.credits) }); send(p, { t: "bag", bag: bagView(B) }); }
            q.u = (q.u ?? 0) + 1; if (p.whp) p.whp[q.id] = W.fullOf(q); progress(T, p, "wildstars"); progress(T, p, "wildtopstar", q.u, true); emit(T, { e: "wstar", id: p.id, n: name(q), u: q.u }); if (p.out === q.id) tellOut(T, p);
        }
        else if (d.do === "name") { q.n = plain(String(d.n ?? "")).slice(0, 16) || undefined; if (p.out === q.id) tellOut(T, p); }
        else if (d.do === "feed") { if (!(P.treats > 0)) return send(p, { t: "toast", text: "You're out of treats. Good Company on the Market Pier sells them." }); P.treats--; delete q.rest; if (p.whp) p.whp[q.id] = W.fullOf(q); grow(T, p, q, ceil(W.needAt(q.lv) * 0.3)); progress(T, p, "treats"); }
        else if (d.do === "free") { if (p.out === q.id) out(T, p, null); bank(R, now); const was = R.work.includes(q.id); R.list = R.list.filter(o => o !== q); R.team = R.team.filter(i => i !== q.id); R.work = R.work.filter(i => i !== q.id); P.treats = (P.treats ?? 0) + 2; send(p, { t: "toast", text: `${name(q)} went back to the wild and left you two treats.` }); if (was) { const slot = plotOf(T, p.id); if (slot !== null) emit(T, { e: "wcrew", slot, L: crew(T, slot) }); } }
        T.dirty = true; show(T, p);
    }
    /** Everybody starts with a few bubbles, once. */
    function hello(T, p) { const R = mine(T, p.id); if (!R.hi) { R.hi = 1; const B = bagOf(T, p); B.items.bubble = max(6, B.items.bubble ?? 0); T.dirty = true; send(p, { t: "bag", bag: bagView(B) }); } for (const q of R.list) q.t ??= W.rollTraits(rand); p.whp ??= {}; const L = team(R); if (L[0] && !p.out && !((L[0].rest ?? 0) > Date.now())) p.out = L[0].id; if (p.out) { p.whp[p.out] ??= W.hpOf(find(R, p.out).k, find(R, p.out).lv); tellOut(T, p); } send(p, { t: "wildcrews", L: crews(T), al: Object.keys(T.alphas ?? {}).filter(i => T.alphas[i]).map(Number), nests: Object.fromEntries(Object.entries(T.nests ?? {}).filter(q => q[1] > Date.now())) }); duels.hello(T, p); p.swap = null; if (T.spots) send(p, { e: "spots", L: spotsOf(T) }); show(T, p); }
    /** Back on its own feet, next to whoever was riding it. */
    const home = (T, p, id) => { if (!p.out && T.players.get(p.id) === p) out(T, p, id); };
    const duels = makeDuels({ emit, send, person, teamOf: (T, p) => team(mine(T, p.id)), grow, give, addCredits, progress, addXp, bagOf, bagView, rand });
    /** Changes who works at home and lets everybody see. */
    function crewed(T, p, f) { const R = mine(T, p.id), was = R.work.length; bank(R); f(); if (R.work.length !== was) { const slot = plotOf(T, p.id); if (slot !== null) emit(T, { e: "wcrew", slot, L: crew(T, slot) }); } }
    const swaps = makeSwaps({ emit, send, person, mine, show, out, credits, addCredits, progress, crewed });
    /** Things from the bag that are for them. */
    function use(T, p, what) { const R = mine(T, p.id); if (what === "train") { const q = p.out && find(R, p.out); if (!q) { bagOf(T, p).items.whistle++; return send(p, { t: "toast", text: "Send a wildling out first." }); } grow(T, p, q, ceil(W.needAt(q.lv) * 0.8)); show(T, p); } else if (what === "warm") { if (!R.eggs?.length) { bagOf(T, p).items.warmer++; return send(p, { t: "toast", text: "You're not carrying an egg." }); } for (const g of R.eggs) g.w = min(g.need - 0.5, g.w + 400); T.dirty = true; show(T, p); } }
    return { /** Somebody's given you one, with nobody to catch. */ gift: (T, p, k) => caught(T, p, k, 5, false), use, power, lucky, home, alpha, act, step, beat, farm, hello, cardOf, caught, show, mine, crew };
}
