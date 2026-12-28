// Duels: a team of wildlings against a ranger's, or against another player's. Both sides pick, then the turn plays out.
import * as W from "../public/town/wild.js";
const { round, min, max, random, hypot } = Math;
const up = s => s.team[s.at], left = s => s.team.filter(q => q.hp > 0).length;
export const fighter = q => ({ k: q.k, lv: q.lv, ...(q.s ? { s: 1 } : {}), ...(q.a ? { a: 1 } : {}), ...(q.n ? { n: q.n } : {}), t: q.t ?? [], hp: W.fullOf(q), full: W.fullOf(q) });

/** What one hit does. */
export function blow(a, b, { big = false, guard = false, rand = random } = {}) {
    const v = W.versus(W.WILDS[a.k].el, W.WILDS[b.k].el), crit = rand() < (W.has(a, "lucky") ? 0.18 : 0.05), d = W.blowOf(a) * 1.5 * (big ? 2.3 : 1) * v * (0.9 + rand() * 0.2) * (crit ? 1.6 : 1) * (guard ? 0.35 : 1) * (W.has(b, "steady") ? 0.88 : 1) * (W.has(a, "brave") && a.hp < a.full / 3 ? 1.3 : 1);
    return { d: max(1, round(d)), v, c: crit };
}
/** Plays one turn from both sides' picks and says what happened, in order. */
export function playTurn(D, rand = random) {
    const log = []; for (const [s, S] of D.sides.entries()) { const p = S.pick; if (p.a === "swap" && S.team[p.i]?.hp > 0 && p.i !== S.at) { S.at = p.i; log.push({ s, a: "swap", i: p.i }); } if (p.a === "guard") log.push({ s, a: "guard" }); }
    const speed = S => W.WILDS[up(S).k].speed + (W.has(up(S), "quick") ? 20 : 0) + rand(), order = [0, 1].filter(s => ["hit", "big"].includes(D.sides[s].pick.a)).sort((a, b) => speed(D.sides[b]) - speed(D.sides[a]));
    for (const s of order) {
        const S = D.sides[s], O = D.sides[1 - s], a = up(S), b = up(O); if (a.hp <= 0 || b.hp <= 0) continue; const big = S.pick.a === "big" && S.en >= W.BIG_COST; if (big) S.en -= W.BIG_COST; else S.en = min(W.FULL, S.en + 1);
        const r = blow(a, b, { big, guard: O.pick.a === "guard", rand }); b.hp = max(0, b.hp - r.d); log.push({ s, a: big ? "big" : "hit", d: r.d, v: r.v, ...(r.c ? { c: 1 } : {}), hp: b.hp }); if (!b.hp) log.push({ s: 1 - s, a: "down", i: O.at });
    }
    for (const [s, S] of D.sides.entries()) if (S.pick.a === "guard" && up(S).hp > 0) { S.en = min(W.FULL, S.en + 1); const q = up(S), h = min(q.full - q.hp, round(q.full * 0.08)); if (h > 0) { q.hp += h; log.push({ s, a: "heal", d: h, hp: q.hp }); } }
    for (const [s, S] of D.sides.entries()) if (up(S).hp <= 0 && left(S)) { S.at = S.team.findIndex(q => q.hp > 0); log.push({ s, a: "in", i: S.at }); }
    for (const S of D.sides) S.pick = null; D.turn++; D.win = !left(D.sides[1]) ? 0 : !left(D.sides[0]) ? 1 : null; return log;
}
/** What somebody who isn't a player picks. */
export function think(D, s, rand = random) {
    const S = D.sides[s], O = D.sides[1 - s], me = up(S), it = up(O), v = W.versus(W.WILDS[me.k].el, W.WILDS[it.k].el);
    if (v < 1 && rand() < 0.3) { const i = S.team.findIndex((q, n) => n !== S.at && q.hp > q.full * 0.3 && W.versus(W.WILDS[q.k].el, W.WILDS[it.k].el) > 1); if (i >= 0) return { a: "swap", i }; }
    if (S.en >= W.BIG_COST && rand() < 0.62) return { a: "big" }; if (O.en >= W.BIG_COST && rand() < 0.3) return { a: "guard" }; return { a: rand() < 0.9 ? "hit" : "guard" };
}

export function makeDuels({ emit, send, person, teamOf, grow, give, addCredits, progress, addXp, bagOf, bagView, rand = random }) {
    const all = T => (T.duels ??= new Map()), view = D => ({ id: D.id, npc: D.npc ?? null, x: D.x, z: D.z, turn: D.turn, until: D.until, win: D.win, sides: D.sides.map(S => ({ id: S.id, name: S.name, at: S.at, en: S.en, set: Boolean(S.pick), team: S.team })) }), busy = p => Boolean(p.pit || p.run || p.dead || p.bot || p.dim || p.duel), say = (p, text) => send(p, { t: "toast", text });
    function begin(T, A, B, npc, x, z) { const D = { id: (T.duelN = (T.duelN ?? 0) + 1), npc, x, z, turn: 1, until: Date.now() + W.TURN_MS + 3000, win: null, sides: [A, B] }; all(T).set(D.id, D); for (const S of D.sides) { const p = S.id && T.players.get(S.id); if (p) { p.duel = D.id; p.ask = null; } } emit(T, { e: "duel", d: view(D) }); return D; }
    const side = (p, L) => ({ id: p.id, name: p.name, at: 0, en: 1, pick: null, team: L.map(fighter), ids: L.map(q => q.id) });
    function end(T, D, win, why) {
        all(T).delete(D.id); for (const S of D.sides) { const p = S.id && T.players.get(S.id); if (p) p.duel = null; } const W_ = D.sides[win], L_ = D.sides[1 - win], out = { e: "duelend", id: D.id, win, who: W_.name, ...(why ? { why } : {}) }, p = W_.id && T.players.get(W_.id);
        if (D.npc && win === 0 && p) { const R = person(T, p.id).wild, won = (R.won ??= {}), Q = W.RANGERS[D.npc], first = !won[D.npc], again = !first && Date.now() - won[D.npc] > W.AGAIN_MS, pay = first ? Q.pay : again ? round(Q.pay / 3) : 0; if (first || again) won[D.npc] = Date.now(); if (pay) out.pay = pay; if (first) { const b = Q.pay > 150 ? "bubble3" : "bubble2"; bagOf(T, p).items[b] = (bagOf(T, p).items[b] ?? 0) + 3; send(p, { t: "bag", bag: bagView(bagOf(T, p)) }); out.got = b; } if (pay) give(T, p, {}, null, { credits: addCredits(p.id, pay) }); progress(T, p, "duels"); progress(T, p, "rangers", Object.keys(won).length, true); addXp(T, p, first ? 80 + Q.pay / 2 : 25); const xp = L_.team.reduce((n, q) => n + q.lv, 0) * (first || again ? 5 : 1.5); for (const q of teamOf(T, p)) if (W_.ids.includes(q.id)) grow(T, p, q, xp); T.dirty = true; if (first && D.npc === "sable_") emit(T, { e: "say", text: `${p.name} beat every wildling Sable has. There's nobody left above them!` }); }
        else if (!D.npc && p) progress(T, p, "duelpvp"); emit(T, out);
    }
    function run(T, D) { const log = playTurn(D, rand); D.until = Date.now() + W.TURN_MS + log.length * 900; emit(T, { e: "duel", d: view(D), log }); if (D.win !== null) end(T, D, D.win); }
    function start(T, p, id) { const Q = Object.hasOwn(W.RANGERS, id) ? W.RANGERS[id] : null; if (!Q || busy(p) || hypot(p.x - Q.ring[0], p.z - Q.ring[1]) > 14) return; const L = teamOf(T, p); if (!L.length) return say(p, "You need a wildling on your team first."); if ([...all(T).values()].some(D => D.npc === id)) return say(p, "Somebody's already in the ring. Give them a minute."); begin(T, side(p, L), { id: null, name: Q.name ?? id, at: 0, en: 1, pick: null, team: Q.team.map(([k, lv, t]) => fighter({ k, lv, t: t ? [t] : [] })) }, id, Q.ring[0], Q.ring[1]); }
    function act(T, p, d) {
        if (d.do === "npc") return start(T, p, String(d.id));
        if (d.do === "ask") { const o = T.players.get(d.id); if (!o || o === p || busy(p) || busy(o) || hypot(o.x - p.x, o.z - p.z) > 16) return say(p, "Get a bit closer, and make sure they're not busy."); if (!teamOf(T, p).length) return say(p, "You need a wildling on your team first."); if (!teamOf(T, o).length) return say(p, `${o.name} doesn't have a wildling yet.`); if (Date.now() - (p.asked ?? 0) < 4000) return; p.asked = Date.now(); o.ask = { id: p.id, until: Date.now() + 30_000 }; say(p, `You asked ${o.name} for a duel.`); return send(o, { t: "duelask", id: p.id, name: p.name }); }
        if (d.do === "yes" || d.do === "no") { const q = p.ask, o = q && T.players.get(q.id); p.ask = null; if (!o || q.until < Date.now()) return d.do === "yes" ? say(p, "They've gone.") : undefined; if (d.do === "no") return say(o, `${p.name} said not right now.`); if (busy(p) || busy(o) || hypot(o.x - p.x, o.z - p.z) > 24) return say(p, "You're too far apart now."); const A = teamOf(T, o), B = teamOf(T, p); if (!A.length || !B.length) return; begin(T, side(o, A), side(p, B), null, round((o.x + p.x) * 5) / 10, round((o.z + p.z) * 5) / 10); return; }
        const D = p.duel && all(T).get(p.duel); if (!D) return; const s = D.sides.findIndex(S => S.id === p.id), S = D.sides[s]; if (d.do === "quit") return end(T, D, 1 - s, "left");
        if (d.do !== "pick" || S.pick || !["hit", "big", "guard", "swap"].includes(d.a)) return; if (d.a === "big" && S.en < W.BIG_COST) return; const i = Number(d.i); if (d.a === "swap" && !(S.team[i]?.hp > 0 && i !== S.at)) return;
        S.pick = d.a === "swap" ? { a: "swap", i } : { a: d.a }; if (D.npc) D.sides[1].pick = think(D, 1, rand); if (D.sides.every(q => q.pick)) run(T, D); else emit(T, { e: "duelset", id: D.id, s });
    }
    /** Anybody who wandered off gives it up, and anybody who takes too long just hits. */
    function step(T, now) { for (const D of all(T).values()) { const gone = D.sides.findIndex(S => { const p = S.id && T.players.get(S.id); return S.id && (!p || p.dead || p.dim || p.pit || p.run || hypot(p.x - D.x, p.z - D.z) > 32); }); if (gone >= 0) { end(T, D, 1 - gone, "left"); continue; } if (now > D.until) { for (const [s, S] of D.sides.entries()) S.pick ??= S.id ? { a: "hit" } : think(D, s, rand); run(T, D); } } }
    return { act, step, hello: (T, p) => { p.duel = null; for (const D of all(T).values()) send(p, { e: "duel", d: view(D) }); } };
}
