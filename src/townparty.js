// The New Year's party: fireworks people pay for, the gold balloons, the present by the ball, and staff trying the countdown out early.
import { BALLOONS, RACK, GIFT, SHAPES, HUES, PAY, giftYear, partyOn, cleanWords } from "../public/town/partylist.js";

export function makeParty({ emit, send, person, credits, addCredits, progress, addXp, give, giveItem, foul = () => false, clock = Date.now }) {
    const far = (p, at, r) => Math.hypot(p.x - at[0], p.z - at[1]) > r, P_ = (T, id) => (person(T, id).party ??= {});
    return {
        /** What somebody needs to know when they walk in. */
        hello(T, p) { const P = P_(T, p.id); send(p, { t: "party", got: P.b ?? [], gift: P.gift ?? 0, run: T.nyRun > clock() - 120_000 ? T.nyRun : 0 }); },
        act(T, p, d) {
            const now = clock(); if (p.dead || p.dim || p.run || !partyOn(T.rules?.theme, now)) return;
            if (d.do === "pop") {
                const i = Number(d.i), at = BALLOONS[i], P = P_(T, p.id), got = (P.b ??= []); if (!at || got.includes(i) || far(p, at, 7)) return; got.push(i); T.dirty = true;
                emit(T, { e: "popped", i, id: p.id }); const all = got.length === BALLOONS.length, total = addCredits(p.id, PAY.balloon + (all ? PAY.all : 0)); send(p, { t: "party", got, credits: total, popped: i, all }); progress(T, p, "nyballoons", got.length, true); return addXp(T, p, all ? 300 : 20);
            }
            if (d.do === "gift") {
                const y = giftYear(now), P = P_(T, p.id); if (!y || P.gift === y || far(p, GIFT, 7)) return; P.gift = y; T.dirty = true; const total = addCredits(p.id, PAY.gift); giveItem(T, p, "firework", 10); const owned = give(p.id, "face_y2027");
                send(p, { t: "party", got: P.b ?? [], gift: y, credits: total, opened: PAY.gift, owned }); return emit(T, { e: "nygift", id: p.id });
            }
            if (d.do === "fire") {
                const S = Object.hasOwn(SHAPES, d.k) ? SHAPES[d.k] : null; if (!S || far(p, RACK, 9)) return; const L = (T.nyShots = (T.nyShots ?? []).filter(t => now - t < 6000));
                if (now - (p.nyShot ?? 0) < 2500 || L.length >= 6) return send(p, { t: "toast", text: "Let the smoke clear first." }); const w = d.k === "words" ? cleanWords(d.w) : null; if (d.k === "words" && !w) return send(p, { t: "toast", text: "Type something for the sky to say." }); if (w && foul(w)) return send(p, { t: "toast", text: "The sky won't say that. Try something else." });
                if (credits(p.id) < S[1]) return send(p, { t: "toast", text: `That one costs ${S[1]} credits.` }); p.nyShot = now; L.push(now); const total = addCredits(p.id, -S[1]); send(p, { t: "paid", credits: total }); progress(T, p, "fireworks"); return emit(T, { e: "skyfire", k: d.k, w, c: HUES.includes(d.c) ? d.c : HUES[0], id: p.id, by: p.name });
            }
        },
        /** Staff: run the last seconds now, to see it. */
        rehearse(T, secs) { T.nyRun = clock() + secs * 1000; emit(T, { e: "nyrun", at: T.nyRun }); }
    };
}
