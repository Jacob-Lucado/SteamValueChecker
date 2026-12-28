// Mini golf at Putter's Cove. Everybody plays their own ball at their own pace; the server rolls it and keeps the card.
import * as R from "../public/town/golf.js";
const day = () => new Date().toISOString().slice(0, 10), r3 = v => Math.round(v * 1000) / 1000;
export const PAY = { hole: 2, ace: 25, round: 30, under: 5, most: 6 }; // credits; most: paid rounds a day

export function makeGolf({ emit, send, person, addCredits, progress = () => {}, banner = () => {}, now = Date.now, board = null }) {
    const clock = () => (now() / 1000) % 100000, tell = (p, more = {}) => send(p, { t: "golf", g: p.golf ? { h: p.golf.h, at: p.golf.at.map(r3), n: p.golf.n, card: p.golf.card, st: p.golf.st, c: p.golf.c } : null, w: clock(), ...more });
    const tee = (p, h) => { const g = p.golf; g.h = h; g.n = 0; g.at = [...R.HOLES[h].tee]; g.st = "play"; g.busy = 0; };
    function out(T, p) { if (!p.golf) return; p.golf = null; tell(p); emit(T, { e: "golfout", id: p.id }); }
    function finish(T, p) {
        const g = p.golf, P = person(T, p.id), total = g.card.reduce((a, b) => a + b, 0), d = day(); g.st = "done"; const whole = g.card.filter(Boolean).length === R.HOLES.length; let paid = 0, best = false;
        if (whole) { progress(T, p, "golf"); if (!P.golf || total < P.golf.best) { best = true; P.golf = { ...(P.golf ?? {}), best: total }; } if (P.golf.day !== d) Object.assign(P.golf, { day: d, n: 0 }); if (P.golf.n < PAY.most) { P.golf.n++; paid = PAY.round + Math.max(0, R.PAR - total) * PAY.under; addCredits(p.id, paid); } T.dirty = true; const place = board?.add(T, p, total) ?? null; if (total <= R.PAR || best) emit(T, { e: "say", text: `${p.name} went round Putter's Cove in ${total} (${R.against(total, R.PAR)})` }); return tell(p, { total, paid, best, place, credits: paid > 0 }); }
        tell(p, { total, paid, best });
    }
    function act(T, p, d) {
        const t = now(); if (p.dead || p.dim || p.run) return;
        if (d.do === "start") { const h = Math.max(0, Math.min(8, Math.floor(Number(d.h)) || 0)), H = R.HOLES[h]; if (Math.hypot(p.x - H.tee[0], p.z - H.tee[1]) > 14) return; p.golf = { card: Array(9).fill(0), c: [...String(p.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % R.COLORS.length }; tee(p, h); return tell(p); }
        const g = p.golf; if (!g) return; const H = R.HOLES[g.h];
        if (d.do === "quit") return out(T, p);
        if (d.do === "next" && (g.st === "in" || g.st === "done")) { if (g.st === "done") { g.card = Array(9).fill(0); tee(p, 0); return tell(p); } const h = g.card.findIndex((v, i) => !v && i > g.h), k = h >= 0 ? h : g.card.findIndex(v => !v); if (k < 0) return finish(T, p); tee(p, k); return tell(p); }
        if (d.do === "putt" && g.st === "play" && t >= g.busy) {
            const a = Number(d.a), q = Number(d.p); if (!Number.isFinite(a) || !(q > 0 && q <= 1)) return; const w = clock(), from = [...g.at], r = R.putt(H, from, { a, p: q }, w); g.n++; if (r.out) g.n++; else g.at = [r.x, r.z]; g.busy = t + r.t * 1000 + 250; emit(T, { e: "golfputt", id: p.id, h: g.h, from: from.map(r3), a, p: q, w, c: g.c, n: g.n });
            if (r.in || g.n >= R.MOST) { const n = Math.min(g.n, R.MOST); g.card[g.h] = n; g.st = "in"; if (r.in) { progress(T, p, "holes"); addCredits(p.id, n === 1 ? PAY.ace : PAY.hole); if (n === 1) { progress(T, p, "aces"); emit(T, { e: "say", text: `${p.name} got a hole in one on ${H.name}!` }); } } if (g.card.every(Boolean)) { finish(T, p); g.st = "done"; return; } }
            return tell(p, { rolled: r.in ? "in" : r.out ? "out" : null });
        }
    }
    return { act, out, /** Somebody walked off, or left the island. */ step(T) { for (const p of T.players.values()) if (p.golf) { const H = R.HOLES[p.golf.h]; if (Math.hypot(p.x - H.tee[0], p.z - H.tee[1]) > 70 || p.dead) out(T, p); } } };
}
