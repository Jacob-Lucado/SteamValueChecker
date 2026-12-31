// The Underkeep: one party at a time goes down together. Rooms shut behind you until they're done, what you earn waits in a purse,
// and the further down you go the more you stand to lose half of it.
import { KEEP, BOONS, RUNES, plan, entry, inRoom, lever, payFor, spikeAt, spikeUp } from "../public/town/keep.js";
const DEN = -11, { hypot, random, floor, min, max, sin, cos } = Math;

export function makeKeep({ emit, send, spawn, stagger = () => {}, progress, addCredits, addXp, give, findGun, hurt, tell, leaveRide, busy = () => null, ground = () => 0, clock = Date.now, rand = random }) {
    const inside = T => [...T.players.values()].filter(p => p.keep), room = K => K.plan[K.cur], left = T => T.mobs.filter(m => m.den === DEN && m.st !== 3).length;
    const view = (T, p) => { const K = T.keep, k = p.keep; return { seed: K.seed, floor: K.floor, cur: K.cur, st: K.st, left: K.st === "fight" ? left(T) + K.waves.reduce((a, w) => a + w.length, 0) : 0, lives: k.lives, purse: k.purse, boons: k.boons, pick: k.pick ?? null, step: K.step ?? 0, at: K.show ?? 0, down: Boolean(K.down), chest: k.chest === K.floor, who: inside(T).map(o => o.name) }; };
    const show = T => { for (const p of inside(T)) send(p, { t: "keep", v: view(T, p) }); };
    const best = T => (T.boards ??= {}).keep ??= [], top = (T, p) => send(p, { t: "keeptop", L: best(T).slice(0, 10), me: best(T).find(o => o[0] === p.id)?.[2] ?? 0 });
    const place = (T, p, x, z, yaw) => { const y = KEEP.y + 0.15; Object.assign(p, { x, y, z, lastIn: 0 }); send(p, { t: "warp", x, y, z, yaw }); }, bring = (T, p, i = 0) => { const [x, z, yaw] = entry(room(T.keep)); place(T, p, x + (i % 3 - 1) * 1.3, z + floor(i / 3) * 1.2, yaw); };
    const clean = T => { T.mobs = T.mobs.filter(m => m.den !== DEN); };
    function floor_(T, n) { clean(T); const K = T.keep; Object.assign(K, { floor: n, plan: plan(K.seed, n), cur: 0, st: "open", waves: [], step: 0, down: false }); inside(T).forEach((p, i) => { p.keep.pick = null; bring(T, p, i); }); show(T); }
    function join(T, p) {
        if (p.keep) return; const no = busy(p); if (no) return send(p, { t: "toast", text: no }); leaveRide(T, p); if (!T.keep) T.keep = { seed: floor(rand() * 1e6), at: clock() }; const back = [KEEP.door[0], ground(...KEEP.door) + 0.5, KEEP.door[1] + 2.4]; p.keep = { lives: KEEP.lives, purse: 0, boons: {}, back, rooms: 0, dmg: 1, soft: 1 };
        if (!T.keep.plan) { emit(T, { e: "say", text: `${p.name} went down into the Underkeep. There's room for more at Kingsreach` }); floor_(T, 1); } else { bring(T, p, inside(T).length - 1); show(T); } top(T, p); progress(T, p, "keepin");
    }
    /** Up and out. fell: ran out of lives, so half the purse stays down there. */
    function leave(T, p, fell = false, gone = false) {
        const k = p.keep, K = T.keep; if (!k) return; p.keep = null; const pay = floor(fell ? k.purse / 2 : k.purse), n = K.floor, L = best(T), score = (n - 1) * KEEP.rooms + (K.st === "done" && K.cur === KEEP.rooms - 1 ? KEEP.rooms : K.cur), old = L.find(o => o[0] === p.id); if (!old) L.push([p.id, p.name, n, score]); else if (score > old[3]) { old[1] = p.name; old[2] = n; old[3] = score; } L.sort((a, b) => b[3] - a[3]); L.length = min(L.length, 20); T.dirty = true;
        const credits = addCredits(p.id, pay); [p.x, p.y, p.z] = k.back; p.lastIn = 0; if (!gone) { send(p, { t: "keep", v: null }); send(p, { t: "keepend", floor: n, rooms: k.rooms, pay, fell, credits, best: !old || score >= (old?.[3] ?? 0) }); send(p, { t: "warp", x: p.x, y: p.y, z: p.z }); top(T, p); } if (!inside(T).length) { clean(T); T.keep = null; } else show(T);
    }
    function send_in(T, K, now) {
        T.mobs = T.mobs.filter(m => m.den !== DEN || m.st !== 3);
        const list = K.waves.shift(), q = room(K), n = inside(T).length; list.forEach((k, i) => { const a = i / list.length * 6.283 + rand(), far = K.waves.boss ? 3 : 7, m = { i: T.mid++, k, den: DEN, r: 16, night: false, hx: q.x, hz: q.z, hy: KEEP.y, tint: i, once: true, box: q }; spawn(T, m); const [ex, ez] = entry(q), x = q.x + sin(a) * far, z = q.z + cos(a) * far, near = hypot(x - ex, z - ez) < 6; Object.assign(m, { x: near ? 2 * q.x - x : x, z: near ? 2 * q.z - z : z, y: KEEP.y, el: K.floor > 2 && rand() < 0.1, tough: (1 + (K.floor - 1) * 0.3) * (1 + (n - 1) * 0.5) * (q.kind === "boss" && !i ? 1.6 : 1), pow: 0.5 + K.floor * 0.13, next: now + 900 + rand() * 900 }); }); K.was = -1;
    }
    function begin(T, K, now) {
        const q = room(K); inside(T).forEach((p, i) => { if (!p.dead && !inRoom(q, p.x, p.z, 0.4)) bring(T, p, i); if (p.keep.boons.ward && q.waves.length) { p.sh = min(100, max(p.sh, 40 * p.keep.boons.ward)); tell(T, p); } });
        if (q.kind === "fight" || q.kind === "boss") { K.st = "fight"; K.waves = q.waves.map(w => w.slice()); send_in(T, K, now); } else if (q.kind === "runes") { K.st = "runes"; K.step = 0; K.show = now + 1200; } else if (q.kind === "traps") K.st = "traps"; else return done(T, K); show(T);
    }
    function done(T, K) {
        const q = room(K), n = payFor(K.floor, q.kind); K.st = "done"; for (const p of inside(T)) { const k = p.keep; k.rooms++; if (n) { const g = floor(n * (1 + 0.5 * (k.boons.greed ?? 0))); k.purse += g; send(p, { t: "keepgot", n: g }); addXp(T, p, 15 + K.floor * 5); } if (k.boons.rest && !p.dead) { p.hp = min(100, p.hp + 45 * k.boons.rest); tell(T, p); } progress(T, p, "keeprooms"); }
        if (q.kind === "boss") { K.down = true; for (const p of inside(T)) { progress(T, p, "keepfloor", K.floor, true); findGun(T, p, min(4, 1 + floor(K.floor / 2))); const L = Object.keys(BOONS).filter(b => b === "life" || (p.keep.boons[b] ?? 0) < 3), pick = []; while (pick.length < 3 && L.length) pick.push(L.splice(floor(rand() * L.length), 1)[0]); p.keep.pick = pick; } } show(T);
    }
    function boon(T, p, b) { const k = p.keep; if (!k.pick?.includes(b)) return; k.pick = null; k.boons[b] = (k.boons[b] ?? 0) + 1; if (b === "life") k.lives++; k.dmg = 1 + 0.2 * (k.boons.might ?? 0); k.soft = 0.85 ** (k.boons.skin ?? 0); show(T); }
    return {
        top, leave, join,
        act(T, p, d) {
            if (d.do === "join") return join(T, p); const K = T.keep, now = clock(); if (!p.keep || !K) return; if (d.do === "leave") return leave(T, p); if (d.do === "boon") return boon(T, p, String(d.k)); if (p.dead) return; const q = room(K);
            if (d.do === "ouch" && K.st === "traps") { if (now - (p.keep.ow ?? 0) < 900) return; const a = Math.round((p.x - q.x) / 4) + 2, b = Math.round((p.z - q.z) / 4) + 2; if (!spikeAt(q, a, b) || ![0, -0.15, 0.15].some(o => spikeUp(q, a, b, now / 1000 % 86400 + o * 2) === 1)) return; p.keep.ow = now; return hurt(T, p, 11 + K.floor * 2, null, "the spikes", true); }
            if (d.do === "lever" && K.st === "traps") { const [x, z] = lever(q); if (hypot(p.x - x, p.z - z) < 4) { emit(T, { e: "say", text: `${p.name} pulled the lever` }); done(T, K); } return; }
            if (d.do === "rune" && K.st === "runes" && now > K.show + q.order.length * 650) { const i = Number(d.i), at = RUNES[i]; if (!at || now - (K.hit ?? 0) < 250 || hypot(p.x - q.x - at[0], p.z - q.z - at[1]) > 2.6) return; K.hit = now; const ok = q.order[K.step] === i; for (const o of inside(T)) send(o, { t: "keeprune", i, ok }); if (ok) { K.step++; if (K.step === q.order.length) return done(T, K); return show(T); } K.step = 0; K.show = now + 1600; for (const o of inside(T)) if (!o.dead) hurt(T, o, 6 + K.floor, null, "the runes", true); return replay(T); }
            if (d.do === "chest" && q.kind === "loot" && p.keep.chest !== K.floor && hypot(p.x - q.x, p.z - q.z) < 4.5) { p.keep.chest = K.floor; give(T, p, { potion: 1, bandage: 2, iron: 4 + K.floor * 2, crystal: 1 + K.floor, ...(K.floor > 2 ? { gold: K.floor } : {}) }); if (rand() < 0.35 + K.floor * 0.05) findGun(T, p, min(4, 1 + floor(K.floor / 2))); p.hp = min(100, p.hp + 40); tell(T, p); progress(T, p, "keepchests"); return show(T); }
            if (d.do === "down" && K.down && hypot(p.x - q.x, p.z - q.z) < 4.5) { for (const o of inside(T)) if (o.keep.pick) boon(T, o, o.keep.pick[floor(rand() * o.keep.pick.length)]); emit(T, { e: "say", text: `${inside(T).map(o => o.name).join(", ")} reached floor ${K.floor + 1} of the Underkeep` }); floor_(T, K.floor + 1); }
        },
        /** Where somebody comes back after a fall, or null when that was their last life. */
        spot(T, p) { const k = p.keep; k.lives--; if (k.lives <= 0) { leave(T, p, true); return [p.x, p.y, p.z]; } const [x, z] = entry(room(T.keep)); show(T); return [x, KEEP.y + 0.15, z]; },
        /** They helped beat something down here. */
        felled(T, p) { const k = p.keep; if (k?.boons.leech && !p.dead) { p.hp = min(100, p.hp + 5 * k.boons.leech); tell(T, p); } },
        hit(T, p, m, dmg) { const b = p.keep.boons, now = clock(); let crit = false; dmg *= p.keep.dmg; if (b.crit && rand() < 1 - (5 / 6) ** b.crit) { dmg *= 2; crit = true; } if (b.frost && now > (m.iced ?? 0) && rand() < 1 - (7 / 8) ** b.frost) { m.iced = now + 5000; stagger(T, m, 1500); } return [dmg, crit]; },
        tick(T, now = clock()) {
            const K = T.keep; if (!K) return; const L = inside(T); if (!L.length) { clean(T); T.keep = null; return; } for (const p of L) { if (p.dim || p.run) { leave(T, p, false, true); continue; } if (!p.dead && !p.going && (p.y < KEEP.y - 5 || hypot(p.x - KEEP.x, p.z - KEEP.z) > 90)) bring(T, p); } if (T.keep !== K) return;
            for (const p of L) if (!p.dead && !p.going && K.plan.findIndex(r => inRoom(r, p.x, p.z, 1)) > K.cur + (K.st === "done" ? 1 : 0)) bring(T, p); /* nobody gets ahead of the doors */
            const q = room(K); if (K.st === "fight") { const n = left(T); if (n !== K.was) { K.was = n; if (!n) { if (K.waves.length) { K.next = now + 1200; K.waiting = true; } else return done(T, K); } show(T); } if (K.waiting && now > K.next) { K.waiting = false; send_in(T, K, now); show(T); } return; }
            if (K.st === "open") return void (K.cur === 0 && done(T, K)); if (K.st === "done") { const nx = K.plan[K.cur + 1]; if (nx && L.some(p => !p.dead && inRoom(nx, p.x, p.z, -1.2))) { K.cur++; begin(T, K, now); } return; }
        }
    };
    function replay(T) { for (const p of inside(T)) send(p, { t: "keep", v: { ...view(T, p), again: true } }); }
}
