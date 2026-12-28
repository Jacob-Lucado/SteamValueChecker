// Prop hunt. Some people turn into furniture and hide among real furniture; the rest go looking. Nobody's browser is told
// which ones are people until they're found. With nobody else around, the island hides a few of its own.
import { ARENAS, LINKS, PROPS_, HUNT } from "../public/town/huntlist.js";
import { height, I } from "../public/town/land.js";
const WANT = { seek: 0, hide: 2 };
const KINDS = Object.keys(PROPS_), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, name = k => I.places.find(p => p.id === k)?.name ?? k;

export function makeHunt({ emit, send, card, addCredits, addXp, progress, leaveRide, busy = () => null, modes = null, clock = Date.now, rand = Math.random }) {
    const pick = L => L[Math.floor(rand() * L.length)], mix = L => { const a = L.slice(); for (let i = a.length; i--;) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const live = H => [...H.props.values()].filter(q => q.fake), role = (H, r) => [...H.who.values(), ...H.bots.values()].filter(p => p.hunt === r), hiding = H => [...H.who.values()].some(p => p.hunt === "hide");
    const paths = {}, floor = (x, z, y) => modes?.feet?.(x, z, y) ?? height(x, z);
    const graph = k => (paths[k] ??= (() => { const [c, S] = ARENAS[k], N = [c, ...S].map(([x, z]) => ({ x, z, to: [] })); for (const e of LINKS[k].split(" ")) { const [a, b] = e.split(".").map(Number); N[a].to.push(b); N[b].to.push(a); } return N; })());
    const view = H => H && { st: H.st, at: H.at, a: H.a, name: name(H.a), left: live(H).length, of: H.of, bots: H.bots.size, who: [...H.who.values()].map(p => [p.id, p.name, p.hunt]), won: H.won ?? null };
    const show = T => emit(T, { e: "hunt", v: view(T.hunt) ?? null }), row = ([id, q]) => [id, q.k, r2(q.x), r2(q.z), r2(q.q), r2(q.y ?? 0)];
    /** Everything standing around, to one person or everybody. Your own is marked, and only for you. */
    const list = (T, p) => { const H = T.hunt, L = [...H.props].map(row); for (const o of p ? [p] : T.players.values()) if (!o.bot) send(o, { t: "huntprops", L, mine: [...H.props].find(([, q]) => q.pid === o.id)?.[0] ?? null }); };
    const vanish = (T, p, on) => { if (Boolean(p.hid) === on) return; p.hid = on; if (on) emit(T, { e: "leave", id: p.id, quiet: 1 }, p); else if (!p.ghost) emit(T, { e: "join", ...card(T, p), quiet: 1 }, p); };
    const hold = (p, on) => { if (Boolean(p.frozen) === on || (!on && !p.held_)) return; p.held_ = on; p.frozen = on; p.still = [p.x, p.y, p.z]; send(p, { t: "frozen", on, hunt: 1 }); };
    const move = (T, p, x, z) => { leaveRide(T, p); const y = height(x, z) + 0.8; Object.assign(p, { x, y, z, lastIn: 0, huntAt: [x, y, z], still: [x, y, z], going: { x, y, z, until: clock() + 2500 } }); send(p, { t: "warp", x, y, z }); };
    function free(T, p) { hold(p, false); vanish(T, p, false); p.hunt = null; p.huntAt = null; }
    /** Swap sides while everybody's still waiting. */
    const side = (T, p, w) => { p.huntWant = w === "hide" || w === "seek" ? w : null; if (T.hunt?.st === "wait") show(T); };
    function join(T, p) {
        const now = clock(); let H = T.hunt; if (p.hunt) return; const no = busy(p); if (no) return send(p, { t: "toast", text: no }); if (H && H.st !== "wait" && H.st !== "done") return send(p, { t: "toast", text: `They're in the middle of one at ${name(H.a)}. It'll be over in ${Math.max(1, Math.ceil((H.at - now) / 1000))} seconds.` });
        if (!H || H.st === "done") { const was = H?.a; if (H) end(T); const others = [...T.players.values()].filter(o => !o.bot && o !== p && !busy(o)).length; H = T.hunt = { st: "wait", at: now + (others ? HUNT.wait : HUNT.solo), a: pick(Object.keys(ARENAS).filter(k => k !== was)), who: new Map(), bots: new Map(), props: new Map(), of: 0 }; if (others) emit(T, { e: "say", text: `${p.name} is starting prop hunt at ${name(H.a)}. Press Join at the top of the screen` }); }
        H.who.set(p.id, p); p.hunt = "wait"; show(T);
    }
    function start(T, H, now) {
        const [c, spots] = ARENAS[H.a], P = mix([...H.who.values()]).sort((a, b) => (WANT[a.huntWant] ?? 1) - (WANT[b.huntWant] ?? 1) || (a.soughtAt ?? 0) - (b.soughtAt ?? 0)), all = modes && P.every(p => p.huntWant === "hide"), n = all ? 0 : P.length < 2 ? P.length : Math.max(1, Math.floor(P.length / 3)), S = mix(spots), ids = mix(Array.from({ length: 90 }, (_, i) => i + 1)); H.props = new Map();
        const put = (o, at) => H.props.set(ids.pop(), { x: at[0], z: at[1], y: null, q: rand() * 6.283, ...o }); P.forEach((p, i) => { p.hunt = i < n ? "seek" : "hide"; if (i < n) p.soughtAt = now; }); const people = P.slice(n);
        for (let i = 0; i < Math.max(P.length < 2 ? HUNT.hidden : 2, HUNT.hidden - people.length) && S.length; i++) put({ k: pick(KINDS), fake: true, next: now + HUNT.hide + 6000 + rand() * 14_000 }, S.pop()); while (H.props.size < HUNT.decoys + HUNT.hidden && S.length) put({ k: pick(KINDS) }, S.pop());
        P.forEach((p, i) => { const a = i / P.length * 6.283; move(T, p, c[0] + Math.cos(a) * 1.4, c[1] + Math.sin(a) * 1.4); }); for (const p of people) { put({ k: pick(KINDS), fake: true, pid: p.id }, [p.x, p.z]); vanish(T, p, true); }
        if (all) for (let i = 0; i < (P.length > 3 ? 3 : 2); i++) { const b = modes.islander(i, [...H.bots.values()].map(o => o.name)), a = 2.4 + i * 1.3; Object.assign(b, { x: c[0] + Math.cos(a) * 2, z: c[1] + Math.sin(a) * 2, hunt: "seek", at: 0, path: [], seen: new Map(), look: b.look }); b.y = floor(b.x, b.z, height(b.x, b.z) + 1); H.bots.set(b.id, b); emit(T, { e: "join", ...card(T, b), quiet: 1 }); }
        H.st = "hide"; H.at = now + (people.length ? HUNT.hide : 4000); H.of = live(H).length; for (const p of H.who.values()) if (p.hunt === "seek") hold(p, true); for (const p of people) list(T, p); show(T);
    }
    function finish(T, H, won, now) {
        H.st = "done"; H.won = won; H.at = now + HUNT.done; for (const p of H.who.values()) {
            if (won === "seek" && p.hunt === "seek") { send(p, { t: "paid", credits: addCredits(p.id, HUNT.all) }); addXp(T, p, 80); progress(T, p, "huntwins"); } if (won === "hide" && p.hunt === "hide") { send(p, { t: "paid", credits: addCredits(p.id, HUNT.lived) }); addXp(T, p, 80); progress(T, p, "huntwins"); }
            progress(T, p, "hunts"); } emit(T, { e: "huntend", won, L: live(H).length, show: [...H.props].filter(([, q]) => q.fake).map(([id]) => id) }); show(T);
    }
    function end(T) { const H = T.hunt; if (!H) return; T.hunt = null; for (const b of H.bots.values()) emit(T, { e: "leave", id: b.id, quiet: 1 }); H.bots.clear(); for (const p of H.who.values()) free(T, p); emit(T, { e: "hunt", v: null }); }
    function out(T, p) {
        const H = T.hunt; if (!H || !p.hunt) return; H.who.delete(p.id); for (const [id, q] of H.props) if (q.pid === p.id) { H.props.delete(id); emit(T, { e: "huntgone", id }); } free(T, p); if (!H.who.size) return end(T); if (["hide", "seek"].includes(H.st)) { if (!role(H, "seek").length) return finish(T, H, "hide", clock()); if (!live(H).length || (H.bots.size && !hiding(H))) return finish(T, H, "seek", clock()); } show(T);
    }
    function check(T, p, id) {
        const H = T.hunt, now = clock(), q = H.props.get(id); if (H.st !== "seek" || p.hunt !== "seek" || !q || now - (p.huntHit ?? 0) < 700 || Math.hypot(q.x - p.x, q.z - p.z) > HUNT.reach + 1.6) return; p.huntHit = now; H.props.delete(id);
        if (!q.fake) { const cost = Math.round(Math.max(2, HUNT.wrong / 1000 / Math.max(1, role(H, "seek").length) ** 0.7)); H.at -= cost * 1000; emit(T, { e: "huntno", id, by: p.id, who: p.name, cost }); return show(T); } const o = q.pid ? T.players.get(q.pid) : null; if (o) { vanish(T, o, false); o.hunt = "out"; send(o, { t: "toast", text: `${p.name} found you.` }); }
        emit(T, { e: "huntgot", id, by: p.id, who: p.name, name: o?.name ?? null }); if (p.bot) { if (!hiding(H) || !live(H).length) return finish(T, H, "seek", now); return show(T); } send(p, { t: "paid", credits: addCredits(p.id, HUNT.find) }); progress(T, p, "propfinds"); addXp(T, p, 25); if (!live(H).length) finish(T, H, "seek", now); else show(T);
    }
    /** An islander on the hunt: walks from spot to spot, pokes at things now and then, and comes running if it sees or hears one of them move. */
    function prowl(T, H, b, now, dt) {
        const N = graph(H.a), D = (q, o) => Math.hypot(q.x - o.x, q.z - o.z), here = N[b.at]; let gx = b.x, gz = b.z, face = null, speed = 0;
        if (b.eye && !H.props.has(b.eye.id)) b.eye = null; const nearest = q => N.reduce((m, o, i) => (o.to.length && D(o, q) < D(N[m], q) ? i : m), 0);
        const route = to => { const from = new Map([[b.at, -1]]), Q = [b.at]; while (Q.length && !from.has(to)) { const i = Q.shift(); for (const j of N[i].to) if (!from.has(j)) { from.set(j, i); Q.push(j); } } if (!from.has(to)) return []; const L = []; for (let i = to; i !== b.at; i = from.get(i)) L.unshift(i); return L; };
        if (now >= (b.think ?? 0) && !b.eye) { b.think = now + 400; for (const [id, q] of H.props) if (q.stir && now - q.stir < 900 && D(q, b) < 15 && rand() < 0.4) { b.eye = { id, sure: true, by: now + 9000 }; b.path = route(nearest(q)); break; } }
        if (!b.eye && !b.path.length && now >= (b.rest ?? 0)) { const far = N.map((o, i) => i).filter(i => i !== b.at && N[i].to.length).sort((i, j) => (b.seen.get(i) ?? 0) - (b.seen.get(j) ?? 0)).slice(0, 12); b.path = route(pick(far)); if (!b.path.length) b.path = here.to.length ? [pick(here.to)] : []; }
        const q = b.eye && H.props.get(b.eye.id), step = b.path[0];
        if (q && now > b.eye.by) b.eye = null; else if (q && (D(q, b) < 7 || !b.path.length)) {
            if (D(q, b) < 2) { face = Math.atan2(b.x - q.x, b.z - q.z); b.poke ??= now + 650; if (now >= b.poke) { const { id } = b.eye; b.eye = null; b.poke = null; b.huntHit = 0; b.path = [nearest(b)]; b.rest = now + 500; check(T, b, id); } }
            else if (D(q, b) > 9) b.eye = null; else { gx = q.x; gz = q.z; speed = 5; }
        } else if (step !== undefined) { const o = N[step]; if (D(o, b) < 0.45) { b.at = step; b.path.shift(); b.seen.set(step, now); if (!b.path.length) b.rest = now + 300 + rand() * 1100; if (!b.eye) for (const [id, w] of H.props) if (D(w, o) < 4.5 && rand() < (w.fake ? 0.3 : 0.035)) { b.eye = { id, by: now + 5000 }; break; } } else { gx = o.x; gz = o.z; speed = b.eye ? 5.6 : 4.2; } }
        else if (now > (b.turnAt ?? 0)) { b.turnAt = now + 900; b.want = b.yaw + (rand() - 0.5) * 2.4; } if (step === undefined && !speed) face ??= b.want ?? null;
        const l = Math.hypot(gx - b.x, gz - b.z); if (speed && l > 0.01) { const s = Math.min(l, speed * dt); b.x += (gx - b.x) / l * s; b.z += (gz - b.z) / l * s; face = Math.atan2(b.x - gx, b.z - gz); } b.y = floor(b.x, b.z, b.y + 0.9); b.go = speed; b.anim = speed ? modes.walking : modes.still; if (face !== null) b.yaw += Math.atan2(Math.sin(face - b.yaw), Math.cos(face - b.yaw)) * Math.min(1, dt * 9);
    }
    return {
        view, out, bots: T => (T.hunt ? [...T.hunt.bots.values()] : []), act(T, p, d) {
            if (d.do === "leave") return out(T, p); const H = T.hunt, now = clock(); if (d.do === "side") return side(T, p, d.side); if (!d.do) { if (!p.hunt) p.huntWant = d.side === "hide" || d.side === "seek" ? d.side : null; return join(T, p); } if (!H || !p.hunt) return; if (d.do === "check") return check(T, p, Number(d.id)); const mine = [...H.props].find(([, q]) => q.pid === p.id); if (!mine) return; const [id, q] = mine;
            if (d.do === "turn" && now - (p.huntTurn ?? 0) > 300) { p.huntTurn = now; const k = Object.hasOwn(PROPS_, d.k) ? d.k : KINDS[(KINDS.indexOf(q.k) + 1) % KINDS.length]; if (H.st === "seek" && now - (p.huntSwap ?? 0) < 20_000) return send(p, { t: "toast", text: "You can change again in a bit." }); if (H.st === "seek") p.huntSwap = now; q.k = k; send(p, { t: "huntme", k }); if (H.st === "seek") emit(T, { e: "huntis", id, k }, p); return; }
            if (d.do === "whistle" && H.st === "seek" && now - (p.huntSing ?? 0) > HUNT.whistle) { p.huntSing = now; q.stir = now; emit(T, { e: "huntsq", id, x: r1(q.x), z: r1(q.z), loud: 1 }); send(p, { t: "paid", credits: addCredits(p.id, 5) }); }
        },
        hello(T, p) { if (!T.hunt) return; send(p, { e: "hunt", v: view(T.hunt) }); if (T.hunt.st === "seek") list(T, p); },
        step(T, now = clock()) {
            const H = T.hunt; if (!H) return; for (const p of [...H.who.values()]) if (T.players.get(p.id) !== p || p.dim || p.run) out(T, p); if (T.hunt !== H) return;
            if (H.st === "wait") { if (now >= H.at) start(T, H, now); return; } if (H.st === "done") { if (now >= H.at) end(T); return; } const c = ARENAS[H.a][0];
            for (const p of H.who.values()) { if (p.hunt === "out" || p.going) continue; if (Math.hypot(p.x - c[0], p.z - c[1]) > HUNT.r) { const [x, y, z] = p.huntAt; Object.assign(p, { x, y, z, lastIn: 0 }); send(p, { t: "fix", x, y, z }); send(p, { t: "toast", text: "That's as far as it goes. Stay near the others." }); } else p.huntAt = [p.x, p.y, p.z]; }
            for (const [id, q] of H.props) { // people take their furniture with them, and the island's own ones fidget
                if (q.pid) { const p = T.players.get(q.pid); if (!p || (Math.abs(p.x - q.x) < 0.04 && Math.abs(p.z - q.z) < 0.04 && Math.abs(p.y - (q.y ?? p.y)) < 0.06 && Math.abs(p.yaw - q.q) < 0.03)) continue; if (Math.hypot(p.x - q.x, p.z - q.z) > 0.12) q.stir = now; Object.assign(q, { x: p.x, z: p.z, y: p.y, q: p.yaw }); if (H.st === "seek") emit(T, { e: "huntmv", m: [id, r2(q.x), r2(q.z), r2(q.q), r2(q.y)] }, p); }
                else if (q.fake && H.st === "seek" && now > q.next) { q.next = now + 9000 + rand() * 13_000; const seen = role(H, "seek").some(p => Math.hypot(p.x - q.x, p.z - q.z) < 9); if (!seen && rand() < 0.45) { const a = rand() * 6.283, d = 0.8 + rand() * 0.9, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; if (Math.abs(height(x, z) - height(q.x, q.z)) < 0.35) { q.x = x; q.z = z; q.q += (rand() - 0.5) * 1.4; emit(T, { e: "huntmv", m: [id, r2(x), r2(z), r2(q.q), 0] }); } } else emit(T, { e: "huntsq", id, x: r1(q.x), z: r1(q.z) }); }
            }
            if (H.st === "seek") { const dt = Math.min(0.25, (now - (H.was ?? now)) / 1000); H.was = now; for (const b of H.bots.values()) { prowl(T, H, b, now, dt); if (H.st !== "seek") return; } }
            if (H.st === "hide" && now >= H.at) { H.st = "seek"; H.at = now + HUNT.seek; for (const p of role(H, "seek")) if (!p.bot) hold(p, false); list(T); show(T); } else if (H.st === "seek" && now >= H.at) finish(T, H, "hide", now);
        }
    };
}
