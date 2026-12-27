// The wildlings on the server: catching them, the one at your side, raising the rest, and the ones you leave working at home.
import * as W from "../public/town/wild.js";
import * as G from "../public/town/gear.js";
const { hypot, max, min, random, round, ceil } = Math;

export function makeWild({ emit, send, person, give, bagOf, bagView, progress, plain, plotOf, hurtMob = () => {}, addXp = () => {}, credits = () => 0, crops = () => {}, saddle = null, rand = random }) {
    const mine = (T, uid) => { const P = person(T, uid); return (P.wild ??= { list: [], team: [], work: [], box: {}, at: 0, seen: [], got: [], n: 0 }); }, find = (R, id) => R.list.find(q => q.id === Number(id)), team = R => R.team.map(id => find(R, id)).filter(Boolean), work = R => R.work.map(id => find(R, id)).filter(Boolean);
    const cardOf = (T, p) => { const q = p.out && find(mine(T, p.id), p.out); return q ? [q.k, q.s ? 1 : 0, q.n ?? null, q.lv] : null; }, free = p => !p.pit && !p.run && !p.dead && !p.bot;
    const show = (T, p) => { const R = mine(T, p.id), got = { ...R.box }; for (const [k, v] of Object.entries(W.brought(work(R), Date.now() - R.at))) got[k] = (got[k] ?? 0) + v; send(p, { t: "wild", list: R.list, team: R.team, work: R.work, got, seen: R.seen, book: R.got, out: p.out ?? null, hp: p.out ? round(p.whp?.[p.out] ?? 0) : 0, treats: person(T, p.id).treats ?? 0 }); };
    const tellOut = (T, p) => emit(T, { e: "wout", id: p.id, w: cardOf(T, p) }), name = q => q.n ?? W.WILDS[q.k].name;
    const crew = (T, slot) => { const uid = T.plots[slot]?.owner; return uid ? work(mine(T, uid)).map(q => [q.k, q.s ? 1 : 0, q.n ?? null, q.lv]) : []; }, crews = T => Object.fromEntries(Object.keys(T.plots).filter(s => T.plots[s]?.owner && T.people[T.plots[s].owner]?.wild?.work.length).map(s => [s, crew(T, s)]));
    /** Puts what they've brought in so far to one side, so changing who works never loses any. */
    function bank(R, now = Date.now()) { for (const [k, v] of Object.entries(W.brought(work(R), now - R.at))) R.box[k] = min(999, (R.box[k] ?? 0) + v); R.at = now; }

    function out(T, p, id) {
        const R = mine(T, p.id), q = id === null ? null : find(R, id); if (!q) { p.out = null; tellOut(T, p); return show(T, p); }
        if (!R.team.includes(q.id)) return; if ((q.rest ?? 0) > Date.now()) return send(p, { t: "toast", text: `${name(q)} needs a rest. Ready again in ${ceil((q.rest - Date.now()) / 1000)} seconds, or give it a treat.` });
        p.out = q.id; (p.whp ??= {})[q.id] ??= W.hpOf(q.k, q.lv); tellOut(T, p); show(T, p);
    }
    function grow(T, p, q, xp) { const up = W.levelUp(q, xp); if (up) { if (p.whp?.[q.id]) p.whp[q.id] = W.hpOf(q.k, q.lv); emit(T, { e: "wlv", id: p.id, w: q.id, n: name(q), lv: q.lv }); if (p.out === q.id) tellOut(T, p); progress(T, p, "wildtop", q.lv, true); } send(p, { t: "wildxp", id: q.id, x: q.x, lv: q.lv }); T.dirty = true; }

    // ----- catching -----
    function bubble(T, p, d) {
        const k = String(d.k), now = Date.now(), B = bagOf(T, p); if (!Object.hasOwn(W.BUBBLES, k) || !free(p) || !(B.items[k] > 0) || now - (p.bubbled ?? 0) < 500) return; p.bubbled = now; B.items[k]--; T.dirty = true; send(p, { t: "bag", bag: bagView(B) });
        const m = T.mobs.find(q => q.i === Number(d.i)), K = m && G.MOBS[m.k]; if (!m || m.st === 3 || m.st === 8 || (m.dim ?? 0) !== (p.dim ?? 0) || hypot(m.x - p.x, m.z - p.z) > 30) return;
        if (!K.wild) return send(p, { t: "toast", text: "That one's not looking for a friend." }); const R = mine(T, p.id); if (R.list.length >= W.BOX) return send(p, { t: "toast", text: "You've got no room for more. Let somebody go first." });
        const c = W.chance(K.wild, m.lv, m.hp, k, m.st === 6 || m.st === 5), ok = rand() < c, n = ok ? 3 : min(2, Math.floor(rand() * 1.4 + c * 2)); m.st = 8; m.on = null; m.hit = 0; m.busy = now + 900 + n * 750 + 400; emit(T, { e: "bub", id: p.id, i: m.i, k, n, ok });
        setTimeout(() => { if (m.st !== 8) return; if (!ok) { m.st = 0; m.on = p.id; m.mad = Date.now() + 9000; return; } m.st = 3; m.hp = 0; m.by = {}; m.back = Date.now() + (K.rare ? 25 * 60_000 : 80_000); caught(T, p, K.wild, m.lv, m.tint === 1); }, 900 + n * 750);
    }
    function caught(T, p, k, lv, shiny) {
        const R = mine(T, p.id), first = !R.got.includes(k), q = { id: ++R.n, k, lv, x: 0, ...(shiny ? { s: 1 } : {}) }; R.list.push(q); if (R.team.length < W.TEAM) R.team.push(q.id); if (first) R.got.push(k); if (!R.seen.includes(k)) R.seen.push(k); T.dirty = true;
        send(p, { t: "wildgot", q, first }); progress(T, p, "caught"); progress(T, p, "wilds", R.got.length, true); if (shiny) progress(T, p, "shiny"); addXp(T, p, 20 + lv * 3 + (first ? 60 : 0)); if (shiny || W.WILDS[k].rare) emit(T, { e: "say", text: `${p.name} made friends with a ${shiny ? "rare-colored " : ""}${W.WILDS[k].name}!` }); if (!p.out) out(T, p, q.id); else show(T, p); return q;
    }

    // ----- fighting at your side -----
    function hit(T, p, q, m, k) { const K = G.MOBS[m.k]; hurtMob(T, p, m, W.hitOf(q.k, q.lv) * k * W.versus(W.WILDS[q.k].el, K.el) * (q.s ? 1.1 : 1), { pal: true }); }
    function target(T, p, now) { const on = p.palOn; let m = on && now - on.at < 9000 ? T.mobs.find(q => q.i === on.i) : null; if (m && (m.st === 3 || m.st === 8 || hypot(m.x - p.x, m.z - p.z) > 17)) m = null; if (!m) { let bd = 13; for (const q of T.mobs) { if (q.on !== p.id || q.st === 3 || q.st === 8 || (q.dim ?? 0) !== (p.dim ?? 0)) continue; const d = hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; m = q; } } } return m ?? null; }
    function step(T, now) {
        for (const p of T.players.values()) {
            if (!p.out || p.bot) continue; if (!free(p)) continue; const q = find(mine(T, p.id), p.out); if (!q) { p.out = null; continue; } const full = W.hpOf(q.k, q.lv), hp = p.whp[q.id] ??= full, m = target(T, p, now);
            if (!m) { if (hp < full && now - (p.whit ?? 0) > 5000) { const was = hp; p.whp[q.id] = min(full, hp + full * 0.018); if (Math.floor(was / full * 10) !== Math.floor(p.whp[q.id] / full * 10)) send(p, { t: "wildhp", hp: round(p.whp[q.id]) }); } continue; }
            if (now < (p.wAt ?? 0)) continue; p.wAt = now + 1500; const on = p.palOn?.at; emit(T, { e: "whit", id: p.id, i: m.i }); hit(T, p, q, m, 0.9); if (on) p.palOn = { i: m.i, at: on };
            if (m.st !== 3 && m.st !== 6 && rand() < 0.42) { const K = G.MOBS[m.k], d = (K.wild ? W.hitOf(K.wild, m.lv) : K.dmg) * 0.6 * W.versus(K.el, W.WILDS[q.k].el); p.whit = now; p.whp[q.id] = hp - d; if (p.whp[q.id] <= 0) { p.whp[q.id] = full; q.rest = now + W.REST_MS; T.dirty = true; p.out = null; emit(T, { e: "wdown", id: p.id }); tellOut(T, p); send(p, { t: "toast", text: `${name(q)} went home for a rest.` }); show(T, p); } else send(p, { t: "wildhp", hp: round(p.whp[q.id]) }); }
        }
    }
    /** The big one, when you call for it. */
    function move(T, p) { const now = Date.now(), q = p.out && find(mine(T, p.id), p.out); if (!q || !free(p) || now < (p.wMove ?? 0)) return; const m = target(T, p, now) ?? T.mobs.filter(o => o.st !== 3 && o.st !== 8 && (o.dim ?? 0) === (p.dim ?? 0) && !(G.MOBS[o.k].wild && G.MOBS[o.k].wild === q.k)).map(o => [hypot(o.x - p.x, o.z - p.z), o]).filter(o => o[0] < 14).sort((a, b) => a[0] - b[0])[0]?.[1]; if (!m) return send(p, { t: "toast", text: "Nobody to use that on." }); p.wMove = now + 12_000; emit(T, { e: "wmove", id: p.id, i: m.i, x: round(m.x * 10) / 10, y: round(m.y * 10) / 10, z: round(m.z * 10) / 10, el: W.WILDS[q.k].el, n: W.WILDS[q.k].move }); send(p, { t: "wildmove", ms: 12_000 }); const L = T.mobs.filter(o => o !== m && o.st !== 3 && o.st !== 8 && (o.dim ?? 0) === (m.dim ?? 0) && hypot(o.x - m.x, o.z - m.z) < 4.2); setTimeout(() => { if (T.players.get(p.id) !== p) return; hit(T, p, q, m, 3.6); for (const o of L) if (o.on || !G.MOBS[o.k].wild) hit(T, p, q, o, 1.8); }, 420); progress(T, p, "wildmoves"); }
    /** Somebody helped beat something: everyone on the team learns from it. */
    function beat(T, p, m) { const R = T.people[p.id]?.wild; if (!R?.team.length) return; const K = G.MOBS[m.k], xp = (5 + K.hp / 13) * (K.wild ? 1 + m.lv * 0.05 : 1); for (const q of team(R)) grow(T, p, q, q.id === p.out ? xp : xp * 0.4); }

    // ----- at home -----
    function farm(T) {
        for (const [slot, P] of Object.entries(T.plots)) { const R = P.owner && T.people[P.owner]?.wild; if (!R?.work.length || !P.crops) continue; const L = work(R), w = W.jobOf(L, "water"), k = W.jobOf(L, "pick"); if (!w && !k) continue; crops(T, Number(slot), P, w ? ceil(w) + 1 : 0, k ? ceil(k / 1.5) : 0); }
    }

    function act(T, p, d) {
        const R = mine(T, p.id), P = person(T, p.id), now = Date.now(), q = d.id !== undefined && d.id !== null ? find(R, d.id) : null;
        if (d.t === "bubble") return bubble(T, p, d); if (d.t === "wmove") return move(T, p); if (d.do === "see") return show(T, p);
        if (d.do === "out") return out(T, p, d.id ?? null); if (d.do === "next") { if (p.out) return out(T, p, null); const L = team(R).filter(o => !((o.rest ?? 0) > now)); if (!R.team.length) return send(p, { t: "toast", text: "You haven't got a wildling yet. Wear one down, then throw a friend bubble." }); if (!L.length) return send(p, { t: "toast", text: "They're all resting." }); return out(T, p, L[0].id); }
        if (d.do === "get") { bank(R, now); const got = Object.fromEntries(Object.entries(R.box).filter(([k, v]) => G.MATS[k] && v > 0)); R.box = {}; T.dirty = true; if (!Object.keys(got).length) { send(p, { t: "toast", text: "Nothing yet. Give them a while." }); return show(T, p); } give(T, p, got, "home"); progress(T, p, "wildwork"); return show(T, p); }
        if (!q) return;
        if (d.do === "ride") { const D = W.WILDS[q.k]; if (!D.ride || !saddle || !R.team.includes(q.id)) return; if (!free(p) || p.dim || p.heat) return send(p, { t: "toast", text: "Not here." }); if (q.lv < D.ride) return send(p, { t: "toast", text: `${name(q)} will let you ride at level ${D.ride}.` }); if ((q.rest ?? 0) > now) return send(p, { t: "toast", text: `${name(q)} needs a rest first.` }); if (now - (p.calledAt ?? 0) < 1500) return; p.calledAt = now; p.out = null; tellOut(T, p); show(T, p); return saddle(T, p, q, W.mobId(q.k)); }
        if (d.do === "team") { if (R.team.includes(q.id)) { if (p.out === q.id) out(T, p, null); R.team = R.team.filter(i => i !== q.id); } else { if (R.team.length >= W.TEAM) return send(p, { t: "toast", text: `Five at a time. Take one off the team first.` }); bank(R, now); R.work = R.work.filter(i => i !== q.id); R.team.push(q.id); } }
        else if (d.do === "first") { if (!R.team.includes(q.id)) return; R.team = [q.id, ...R.team.filter(i => i !== q.id)]; }
        else if (d.do === "work") { const slot = plotOf(T, p.id); if (slot === null) return send(p, { t: "toast", text: "They need a homestead to work at. Claim one first." }); bank(R, now); if (R.work.includes(q.id)) R.work = R.work.filter(i => i !== q.id); else { if (R.work.length >= W.WORKERS) return send(p, { t: "toast", text: "Four's the most you can have working at home." }); if (p.out === q.id) out(T, p, null); R.team = R.team.filter(i => i !== q.id); R.work.push(q.id); progress(T, p, "wildjobs", R.work.length, true); } emit(T, { e: "wcrew", slot, L: crew(T, slot) }); }
        else if (d.do === "name") { q.n = plain(String(d.n ?? "")).slice(0, 16) || undefined; if (p.out === q.id) tellOut(T, p); }
        else if (d.do === "feed") { if (!(P.treats > 0)) return send(p, { t: "toast", text: "You're out of treats. Good Company on the Market Pier sells them." }); P.treats--; delete q.rest; if (p.whp) p.whp[q.id] = W.hpOf(q.k, q.lv); grow(T, p, q, ceil(W.needAt(q.lv) * 0.3)); progress(T, p, "treats"); }
        else if (d.do === "free") { if (p.out === q.id) out(T, p, null); bank(R, now); const was = R.work.includes(q.id); R.list = R.list.filter(o => o !== q); R.team = R.team.filter(i => i !== q.id); R.work = R.work.filter(i => i !== q.id); P.treats = (P.treats ?? 0) + 2; send(p, { t: "toast", text: `${name(q)} went back to the wild and left you two treats.` }); if (was) { const slot = plotOf(T, p.id); if (slot !== null) emit(T, { e: "wcrew", slot, L: crew(T, slot) }); } }
        T.dirty = true; show(T, p);
    }
    /** Everybody starts with a few bubbles, once. */
    function hello(T, p) { const R = mine(T, p.id); if (!R.hi) { R.hi = 1; const B = bagOf(T, p); B.items.bubble = max(6, B.items.bubble ?? 0); T.dirty = true; send(p, { t: "bag", bag: bagView(B) }); } p.whp ??= {}; const L = team(R); if (L[0] && !p.out && !((L[0].rest ?? 0) > Date.now())) p.out = L[0].id; if (p.out) { p.whp[p.out] ??= W.hpOf(find(R, p.out).k, find(R, p.out).lv); tellOut(T, p); } send(p, { t: "wildcrews", L: crews(T) }); show(T, p); }
    /** Back on its own feet, next to whoever was riding it. */
    const home = (T, p, id) => { if (!p.out && T.players.get(p.id) === p) out(T, p, id); };
    return { home, act, step, beat, farm, hello, cardOf, caught, show, mine, crew };
}
