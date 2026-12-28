// Farm animals you can look after, and the cab job. town.js lends the room.
import { HERD, ANIMAL, HERD_MS, herdAt, WORK, workOf, FARE, FARES, kerbs, farePay, fareTime } from "../public/town/herd.js";
import { height, placeAt } from "../public/town/land.js";
import { bridgeless } from "./townwater.js";

export function makeCity({ emit, send, person, addCredits, progress, addXp, rand = Math.random }) {
    let spots = null; const all = () => (spots ??= kerbs().filter(([x, z]) => bridgeless(x, z))), pick = L => L[Math.floor(rand() * L.length)];
    const cab = (T, p) => { const r = T.rides.find(r => !r.gone && r.by === p.id); return r ? workOf(r.k, r.c) : null; };
    const view = f => f && { st: f.st, w: f.w, name: f.name, x: f.x, z: f.z, tx: f.tx, tz: f.tz, to: f.to, end: f.end, n: f.n, pay: f.pay }, show = p => send(p, { t: "fare", f: view(p.fare) });
    /** Somebody steps up to the curb, not too far from where you are. */
    function next(p, w, n = 0) { const W = WORK[w]; const near = all().filter(s => { const d = Math.hypot(s[0] - p.x, s[1] - p.z); return d > 40 && d < 260; }), s = pick(near.length ? near : all()), to = W.to ? [...W.to].sort((a, b) => Math.hypot(a[1] - s[0], a[2] - s[1]) - Math.hypot(b[1] - s[0], b[2] - s[1])).find(q => Math.hypot(q[1] - s[0], q[2] - s[1]) > 60) : null, far = all().filter(q => { const d = Math.hypot(q[0] - s[0], q[1] - s[1]); return d > 170 && d < 760; }), t = to ? [to[1], to[2]] : pick(far.length ? far : all()), d = Math.hypot(t[0] - s[0], t[1] - s[1]), g = placeAt(t[0], t[1]); p.fare = { st: 1, w, name: pick(FARES), x: s[0], z: s[1], tx: t[0], tz: t[1], to: to?.[0] ?? g?.name ?? "the coast road", d, pay: W.hold ? 26 + Math.round(Math.hypot(s[0] - p.x, s[1] - p.z) / 14) : farePay(d), n, end: 0 }; show(p); }
    function drop(p, why) { if (!p.fare) return; p.fare = null; send(p, { t: "fare", f: null, why }); }
    return {
        act(T, p, d) {
            const now = Date.now(), P = person(T, p.id);
            if (d.t === "herd") {
                const i = Number(d.i), A = HERD[i]; if (!A || p.dead || p.dim || p.run) return; const at = herdAt(i, now); if (Math.hypot(at.x - p.x, at.z - p.z) > 7) return; const S = (P.herd ??= {}), [, say, pay] = ANIMAL[A[0]]; emit(T, { e: "herd", i, id: p.id });
                if (now - (S[i] ?? 0) < HERD_MS) return send(p, { t: "toast", text: `It's had enough for now. Come back in ${Math.ceil((HERD_MS - now + S[i]) / 60_000)} minutes.` }); S[i] = now; const credits = addCredits(p.id, pay); T.dirty = true; send(p, { t: "herded", text: `${say}. ${pay} credits`, credits, k: A[0] }); progress(T, p, "farmhand"); addXp(T, p, 12); return;
            }
            // the cab: get in one and somebody wants a ride
            if (d.do === "off") return drop(p); const w = cab(T, p); if (!w || p.dim || p.run || p.heat) return drop(p); const f = p.fare; if (!f || f.w !== w) return next(p, w); const W = WORK[w];
            if (d.do === "in" && f.st === 1 && Math.hypot(p.x - f.x, p.z - f.z) < FARE.near + 3) { f.st = 2; f.from = now; if (W.hold) { f.tx = f.x; f.tz = f.z; f.end = now + W.hold * 1000; } else f.end = now + fareTime(f.d) * 1000; show(p); return; }
            if (d.do === "out" && f.st === 2 && Math.hypot(p.x - f.tx, p.z - f.tz) < FARE.near + 4) { if (now - f.from < (W.hold ? W.hold * 1000 - 200 : f.d / 60 * 1000)) return; const late = !W.hold && now > f.end, left = Math.max(0, f.end - now) / 1000, tip = late ? 0 : Math.round(Math.min(24, left * 0.6)) + Math.min(20, f.n * 4), pay = late ? Math.ceil(f.pay * 0.6) : f.pay + tip, credits = addCredits(p.id, pay), n = late ? 0 : f.n + 1; send(p, { t: "farepaid", w, name: f.name, pay, tip, late, n, credits }); progress(T, p, "fares"); addXp(T, p, 40); next(p, w, n); }
        },
        step(T) { for (const p of T.players.values()) if (p.fare && cab(T, p) !== p.fare.w) drop(p, p.fare.st === 2 ? WORK[p.fare.w].gone : ""); }
    };
}
void height;
