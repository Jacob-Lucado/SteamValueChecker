// Wobblewalk, the obstacle course: who's on it, which flag they've reached, their time, and the week's best.
import { WOB, course, weekOf } from "../public/town/wobble.js";
const built = new Map(), of = w => { if (!built.has(w)) { built.clear(); built.set(w, course(w)); } return built.get(w); };

export function makeWobble({ send, emit, person, progress, addCredits, addXp, leaveRide, busy = () => null, clock = Date.now, say = ms => String(ms) }) {
    const key = w => `wob_${w}`, board = T => { const k = key(weekOf(clock())); T.boards ??= {}; for (const o of Object.keys(T.boards)) if (o.startsWith("wob_") && o !== k) delete T.boards[o]; return (T.boards[k] ??= []); };
    const top = (T, p) => send(p, { t: "wobtop", week: weekOf(clock()), L: board(T).slice(0, 10), best: board(T).find(o => o[0] === p.id)?.[2] ?? null });
    const show = p => send(p, { t: "wob", v: p.wob ? { week: p.wob.w, i: p.wob.i, at: p.wob.at, falls: p.wob.falls, done: p.wob.done ?? null } : null });
    const put = (T, p, i) => { const s = of(p.wob.w).stops[i], n = [[0, 0], [1.2, 0.6], [-1.2, 0.6], [0.6, 1.4], [-0.6, 1.4]][[...T.players.values()].filter(o => o !== p && o.wob?.i === i).length % 5], f = [[0, -1], [-1, 0], [0, 1], [1, 0]][s.q], x = s.x - f[0] * n[1] - f[1] * n[0], z = s.z - f[1] * n[1] + f[0] * n[0], y = s.y + 0.4; Object.assign(p, { x, y, z, lastIn: 0 }); send(p, { t: "warp", x, y, z, yaw: Math.atan2(-f[0], -f[1]), quiet: true }); };
    function join(T, p) { const no = p.wob ? null : busy(p); if (no) return send(p, { t: "toast", text: no }); const from = p.wob?.from ?? [p.x, p.y, p.z]; leaveRide(T, p); p.wob = { w: weekOf(clock()), i: 0, at: null, last: 0, falls: 0, from }; show(p); top(T, p); put(T, p, 0); }
    function leave(T, p, back = true) { const w = p.wob; if (!w) return; p.wob = null; show(p); if (!back) return; const [x, y, z] = w.from; Object.assign(p, { x, y, z, lastIn: 0 }); send(p, { t: "warp", x, y: y + 0.3, z }); }
    function finish(T, p, now) {
        const w = p.wob, C = of(w.w), ms = now - w.at, L = board(T), old = L.find(o => o[0] === p.id), was = old?.[2] ?? null, lead = L[0]?.[0], m = C.medal.findIndex(s => ms <= s * 1000), P = person(T, p.id); w.done = ms; if (old) { if (ms < old[2]) { old[1] = p.name; old[2] = ms; old[3] = w.falls; } } else L.push([p.id, p.name, ms, w.falls]); L.sort((a, b) => a[2] - b[2]); L.length = Math.min(L.length, 20); T.dirty = true;
        const day = Math.floor((now - 5 * 3600e3) / 86400e3), W = P.wob?.w === w.w ? P.wob : (P.wob = { w: w.w, m: 9, d: day, n: 0 }); if (W.d !== day) { W.d = day; W.n = 0; } const first = W.m === 9; let pay = ++W.n <= WOB.daily ? WOB.done : 5; if (first) pay += WOB.first; const medal = m < 0 ? 3 : m; for (let i = medal; i < Math.min(3, W.m); i++) pay += WOB.medal[i]; W.m = Math.min(W.m, medal);
        progress(T, p, "wobbles"); if (!w.falls) progress(T, p, "wobbleclean"); if (m === 0) progress(T, p, "wobblegold"); addXp(T, p, 90);
        send(p, { t: "wobend", ms, was, best: was === null || ms < was, medal: m, falls: w.falls, rank: L.findIndex(o => o[0] === p.id) + 1, pay, credits: addCredits(p.id, pay) }); show(p); for (const o of T.players.values()) if (o.wob) top(T, o); if (L[0][0] === p.id && L.length > 1 && lead !== p.id) emit(T, { e: "say", text: `${p.name} has the best time on Wobblewalk this week: ${say(ms)}` });
    }
    return {
        top, leave,
        act(T, p, d) {
            const now = clock(), w = p.wob; if (d.do === "join" || d.do === "again") return join(T, p); if (d.do === "leave") return leave(T, p, !d.stay); if (!w) return; const C = of(w.w);
            if (d.do === "go" && w.at === null && w.i === 0) { w.at = w.last = now; return show(p); }
            if (d.do === "fall") { if (w.done || now - (w.fell ?? 0) < 400) return; w.fell = now; if (w.at !== null) w.falls++; put(T, p, w.i); return show(p); }
            if (d.do === "stop" && w.at !== null && !w.done) { const i = Number(d.i), s = C.stops[i]; if (i !== w.i + 1 || !s || Math.hypot(p.x - s.x, p.z - s.z) > 9 || Math.abs(p.y - s.y) > 5 || now - w.last < (s.at - C.stops[w.i].at) / 14 * 1000) return; w.i = i; w.last = now; send(p, { t: "paid", credits: addCredits(p.id, WOB.cp) }); if (i === C.stops.length - 1) return finish(T, p, now); show(p); }
        },
        /** For the board on the web page. */
        nameOf: k => (k.startsWith("wob_") ? WOB.name : null)
    };
}
