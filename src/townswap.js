// Trading wildlings: both people put things in, both say yes, and only then does anything change hands.
import * as W from "../public/town/wild.js";
import { have, offered, put, room, take } from "./townsacks.js";
const { hypot, max, min, floor } = Math, ASK_MS = 30_000, READ_MS = 3000, MOST = 6;

export function makeSwaps({ emit, send, person, mine, show, out, credits, addCredits, progress, crewed }) {
    const say = (p, text) => send(p, { t: "toast", text }), all = T => (T.swaps ??= new Map()), busy = p => Boolean(p.swap || p.duel || p.pit || p.run || p.dead || p.bot);
    const tell = (T, S) => { for (const [i, id] of S.who.entries()) { const p = T.players.get(id); if (p) send(p, { t: "swap", me: i, names: S.names, give: S.give.map((g, n) => ({ credits: g.credits, items: g.items ?? {}, list: g.ids.map(q => mine(T, S.who[n]).list.find(o => o.id === q)).filter(Boolean) })), ok: S.ok, wait: max(0, S.at + READ_MS - Date.now()) }); } };
    function stop(T, S, text) { all(T).delete(S.id); for (const id of S.who) { const p = T.players.get(id); if (p) { p.swap = null; send(p, { t: "swap", off: true, text }); } } }
    function done(T, S) {
        const P = S.who.map(id => T.players.get(id)); if (P.some(p => !p)) return stop(T, S, "They left."); const R = S.who.map(id => mine(T, id)), L = S.give.map((g, i) => g.ids.map(id => R[i].list.find(q => q.id === id)));
        if (L.flat().some(q => !q) || S.give.some((g, i) => g.credits > credits(S.who[i]))) return stop(T, S, "Something in the trade isn't there anymore."); if ([0, 1].some(i => R[i].list.length - L[i].length + L[1 - i].length > W.BOX)) return stop(T, S, "One of you doesn't have the room.");
        const B = S.who.map(id => person(T, id)), I = S.give.map(g => Object.entries(g.items ?? {})); if (I.some((g, i) => g.some(([k, n]) => have(B[i], k) < n))) return stop(T, S, "Something in the trade isn't there anymore."); if (I.some((g, i) => g.some(([k, n]) => room(B[1 - i], k) + (S.give[1 - i].items?.[k] ?? 0) < n))) return stop(T, S, "One of you can't carry all that, or already has that tool.");
        { const out_ = I.map((g, i) => g.map(([k, n]) => take(B[i], k, n))); for (const i of [0, 1]) for (const o of out_[i]) put(B[1 - i], o); if (I.some(g => g.length)) for (const i of [0, 1]) send(P[i], { t: "bag", bag: { inv: B[i].inv, gear: B[i].gear, items: B[i].items, armor: B[i].armor ?? 0, charm: B[i].charm ?? {}, editor: Boolean(B[i].editor), kills: B[i].stats?.mobs ?? 0 } }); }
        for (const i of [0, 1]) { if (L[i].some(q => P[i].out === q.id)) out(T, P[i], null); crewed(T, P[i], () => { const ids = new Set(S.give[i].ids); R[i].list = R[i].list.filter(q => !ids.has(q.id)); R[i].team = R[i].team.filter(q => !ids.has(q)); R[i].work = R[i].work.filter(q => !ids.has(q)); }); if (S.give[i].credits) { addCredits(S.who[i], -S.give[i].credits); addCredits(S.who[1 - i], S.give[i].credits); } }
        for (const i of [0, 1]) for (const q of L[i]) { const o = R[1 - i], n = { ...q, id: ++o.n }; delete n.rest; o.list.push(n); if (o.team.length < W.TEAM) o.team.push(n.id); if (!o.got.includes(q.k)) o.got.push(q.k); if (!o.seen.includes(q.k)) o.seen.push(q.k); }
        T.dirty = true; stop(T, S, "Traded!"); for (const i of [0, 1]) { send(P[i], { t: "credits", n: credits(S.who[i]) }); progress(T, P[i], "swaps"); progress(T, P[i], "wilds", R[i].got.length, true); show(T, P[i]); }
    }
    function act(T, p, d) {
        const now = Date.now();
        if (d.do === "ask") { const o = T.players.get(d.id); if (!o || o === p || busy(p) || busy(o) || hypot(o.x - p.x, o.z - p.z) > 16) return say(p, "Get a bit closer, and make sure they're not busy."); if (now - (p.asked ?? 0) < 4000) return; p.asked = now; o.swapAsk = { id: p.id, until: now + ASK_MS }; say(p, `You asked ${o.name} to trade.`); return send(o, { t: "swapask", id: p.id, name: p.name }); }
        if (d.do === "yes" || d.do === "no") { const q = p.swapAsk, o = q && T.players.get(q.id); p.swapAsk = null; if (!o || q.until < now) return d.do === "yes" ? say(p, "They've gone.") : undefined; if (d.do === "no") return say(o, `${p.name} said not right now.`); if (busy(p) || busy(o)) return say(p, "One of you is busy."); const S = { id: (T.swapN = (T.swapN ?? 0) + 1), who: [o.id, p.id], names: [o.name, p.name], give: [{ ids: [], credits: 0 }, { ids: [], credits: 0 }], ok: [false, false], at: now }; all(T).set(S.id, S); o.swap = p.swap = S.id; return tell(T, S); }
        const S = p.swap && all(T).get(p.swap); if (!S) return; const i = S.who.indexOf(p.id); if (d.do === "off") return stop(T, S, `${p.name} called it off.`);
        if (d.do === "set") { const R = mine(T, p.id), ids = [...new Set((Array.isArray(d.ids) ? d.ids : []).map(Number))].filter(id => R.list.some(q => q.id === id)).slice(0, MOST); S.give[i] = { items: offered(person(T, p.id), d.items), ids, credits: max(0, min(credits(p.id), floor(Number(d.credits)) || 0)) }; S.ok = [false, false]; S.at = now; return tell(T, S); }
        if (d.do === "ok") { if (now < S.at + READ_MS) return; if (S.give.every(g => !g.ids.length && !g.credits && !Object.keys(g.items ?? {}).length)) return say(p, "There's nothing in the trade yet."); S.ok[i] = !S.ok[i]; if (S.ok.every(Boolean)) return done(T, S); return tell(T, S); }
    }
    function step(T) { for (const S of all(T).values()) { const [a, b] = S.who.map(id => T.players.get(id)); if (!a || !b) stop(T, S, "They left."); else if (a.dead || b.dead || hypot(a.x - b.x, a.z - b.z) > 40) stop(T, S, "You're too far apart now."); } }
    return { act, step };
}
