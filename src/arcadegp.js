// Desk Derby GP: the kart racer. Everyone drives in their own browser and says where they are twenty times a second; the
// server counts laps, drives the bots, hands out items and decides what they hit. A Grand Prix is three races.
import { careful } from "./careful.js";
import { WebSocketServer } from "ws";
import { makeTrack, TRACKS, LAPS, HALF, ahead } from "../public/activity/gpcourse.js";
import { payRace } from "./arcadederby.js";

const TICK = 20, RACES = 3, PICK = 30_000, BOARD = 13_000, LEAD = 6500, GRACE = 30_000, SEATS = 8, FIELD = 6;
export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
const DRIVERS = ["nib", "moss", "bolt", "quill"], CPU = ["Crumb", "Widget", "Socks", "Pickle", "Dongle", "Biscuit", "Toaster"];
export const ITEMS = ["can", "rocket", "key", "bubble", "magnet", "lag"];
// how likely each item is in front, in the pack and at the back
const ODDS = [[24, 0, 44, 32, 0, 0], [30, 28, 14, 14, 14, 0], [32, 18, 0, 6, 26, 18]];
const matches = new Map(); let count = 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function newMatch({ players, rand, now, db, onEnd }) {
    const m = { id: `gp${(++count).toString(36)}${Math.floor(rand() * 2 ** 30).toString(36)}`, rand, db, onEnd, karts: [], phase: "pick", until: now + PICK, race: 0, track: 0, done: [], startAt: 0, traps: [], shots: [], ids: 0, ev: [], over: false, last: now, born: now };
    for (const p of players.slice(0, SEATS)) m.karts.push(kart(p, m));
    const used = new Set(m.karts.map(k => k.name)); for (const n of CPU) if (m.karts.length < FIELD && !used.has(n)) m.karts.push(kart({ id: `cpu-${n.toLowerCase()}`, name: n, bot: true, cpu: true, skill: 0.35 + rand() * 0.5 }, m));
    m.timer = setInterval(() => { try { tick(m, Date.now()); } catch (e) { console.error("[gp]", e); } }, 1000 / TICK); m.timer.unref?.();
    matches.set(m.id, m); return m;
}
function kart(p, m) {
    const n = m.karts.length, save = p.bot ? null : m.db?.derbySave?.(p.id);
    return { id: p.id, name: p.name, avatar: p.avatar, bot: Boolean(p.bot), cpu: Boolean(p.cpu), skill: p.skill ?? 0.6, driver: p.bot ? DRIVERS[n % 4] : save?.driver ?? DRIVERS[n % 4], body: p.bot ? Math.floor(m.rand() * 5) : 0, paint: p.bot ? (n * 3 + 1) % 8 : save?.paint ?? n % 8, vote: null, ready: Boolean(p.bot), pts: 0, wins: 0, took: 0, seen: Date.now(), sock: null, ...grid(0, n, makeTrack(0)) };
}
// two by two behind the line
function grid(track, place, g) {
    const s = -5 - place * 3.4, d = place % 2 ? 2.6 : -2.6, [x, z] = g.at(s, d);
    return { x, z, y: g.ground(s, d), h: g.way(s), v: 0, d, s: ((s % g.len) + g.len) % g.len, prog: s, f: 0, item: null, uses: 0, coins: 0, fin: 0, place: 0, safeUntil: 0, shieldUntil: 0, spinUntil: 0, lagUntil: 0, boostUntil: 0, boxAt: 0, useAt: 0, lastIn: 0, line: d * 0.6, vy: 0 };
}
const say = (m, e) => m.ev.push(e);
const order = m => [...m.karts].sort((a, b) => (a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.prog - a.prog));

function startRace(m, now) {
    // the track most people asked for, out of the ones not raced yet
    const left = TRACKS.map((_, i) => i).filter(i => !m.done.includes(i)), votes = left.map(i => m.karts.filter(k => k.vote === i).length), top = Math.max(...votes), pick = left.filter((_, q) => votes[q] === top); m.track = pick[Math.floor(m.rand() * pick.length)];
    m.done.push(m.track); m.race++; m.phase = "race"; m.startAt = now + LEAD; m.until = m.startAt + 8 * 60_000; m.traps = []; m.shots = []; m.finished = 0;
    const g = makeTrack(m.track); // the leader starts at the back, the way it should be
    const line = [...m.karts].sort((a, b) => a.pts - b.pts || (a.bot ? -1 : 0) - (b.bot ? -1 : 0)); line.forEach((k, i) => Object.assign(k, grid(m.track, i, g), { vote: null, ready: k.bot }));
    // no two karts in the same paint
    const taken = new Set(m.karts.filter(k => !k.bot).map(k => k.paint)); for (const k of m.karts) if (k.bot) { while (taken.has(k.paint) && taken.size < 8) k.paint = (k.paint + 1) % 8; taken.add(k.paint); }
    say(m, { e: "go", track: m.track, race: m.race, at: m.startAt });
}
function roll(m, k) { const o = order(m), at = o.indexOf(k) / Math.max(1, o.length - 1), w = ODDS[at < 0.2 ? 0 : at < 0.65 ? 1 : 2]; let r = m.rand() * w.reduce((a, b) => a + b); for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return ITEMS[i]; return "can"; }
function box(m, k, now) { if (k.item || now < k.boxAt || k.fin) return; k.boxAt = now + 1500; k.item = roll(m, k); k.uses = k.item === "can" && order(m).indexOf(k) > m.karts.length * 0.6 ? 2 : 1; k.useAt = now + 1200 + m.rand() * 5200; }
/** something hits a kart: a bubble takes it, or it spins out and drops a few coins */
function hit(m, k, by, what, now) {
    if (now < k.safeUntil || k.fin) return false;
    if (now < k.shieldUntil) { k.shieldUntil = 0; k.safeUntil = now + 700; say(m, { e: "pop", id: k.id }); return true; }
    k.spinUntil = now + 1150; k.safeUntil = now + 3000; k.coins = Math.max(0, k.coins - 3); if (k.bot) k.v *= 0.25; say(m, { e: "spin", id: k.id, by: by?.id ?? null, what }); return true;
}
function use(m, k, now) {
    if (!k.item || k.fin || now < m.startAt || now < k.spinUntil) return; const it = k.item, g = makeTrack(m.track); if (--k.uses <= 0) k.item = null; k.useAt = now + 900;
    const front = order(m).filter(o => o !== k && !o.fin && o.prog > k.prog).pop();
    if (it === "can") k.boostUntil = now + 1500;
    else if (it === "key") { const s = k.s - 3.4, [x, z] = g.at(s, k.d); m.traps.push({ id: ++m.ids, s: ((s % g.len) + g.len) % g.len, d: k.d, x, z, y: g.ground(s, k.d), by: k.id, at: now }); if (m.traps.length > 26) m.traps.shift(); }
    else if (it === "rocket") m.shots.push({ id: ++m.ids, prog: k.prog + 2.5, d: k.d, by: k.id, to: front?.id ?? null, until: now + 6500, v: Math.max(46, k.v + 16) });
    else if (it === "bubble") k.shieldUntil = now + 9000;
    else if (it === "magnet") { if (front) { k.towUntil = now + 2600; k.tow = front.id; if (k.bot) k.boostUntil = now + 2000; const c = Math.min(2, front.coins); front.coins -= c; k.coins = Math.min(10, k.coins + c); } else k.boostUntil = now + 900; }
    else if (it === "lag") for (const o of m.karts) if (o !== k && !o.fin && o.prog > k.prog) { if (now < o.shieldUntil) { o.shieldUntil = 0; say(m, { e: "pop", id: o.id }); } else { o.lagUntil = now + 3000; } }
    say(m, { e: "use", id: k.id, it, to: it === "magnet" || it === "rocket" ? front?.id ?? null : undefined });
}
/** moves someone along by where they say they are; nobody goes faster than a kart can */
function moved(m, k, s, now) { const g = makeTrack(m.track), step = ahead(k.s, s, g.len), room = 62 * clamp((now - (k.lastIn || now - 50)) / 1000, 0.03, 1.5) + 4; k.lastIn = now; if (Math.abs(step) > room) return false; k.s = s; k.prog += step; if (k.prog >= g.len * LAPS && !k.fin) finish(m, k, now - Math.max(0, (k.prog - g.len * LAPS) / Math.max(8, k.v)) * 1000); return true; }
function finish(m, k, at) {
    k.fin = at; k.place = ++m.finished; k.pts += POINTS[k.place - 1] ?? 0; if (k.place === 1) k.wins++; k.item = null;
    if (!k.bot) { const pay = payRace(m.db, k.id, { place: k.place, coins: k.took, race: m.race }, Date.now()); k.pay = pay; k.took = 0; }
    say(m, { e: "fin", id: k.id, place: k.place, ms: Math.round(at - m.startAt), pts: k.pts, pay: k.bot ? undefined : k.pay }); if (m.finished === 1) m.until = Math.min(m.until, Date.now() + GRACE * 2);
    if (!m.karts.some(o => !o.bot && !o.fin && live(o, Date.now()))) m.until = Math.min(m.until, Date.now() + 2600); else if (!k.bot) m.until = Math.min(m.until, Date.now() + GRACE);
}
const live = (k, now) => k.sock || now - k.seen < 12_000;

// ---- the bots ----
function drive(m, k, now, dt) {
    const g = makeTrack(m.track); if (now < k.spinUntil) { k.v *= 1 - dt * 2; k.s = (k.s + k.v * dt) % g.len; k.prog += k.v * dt; return; }
    let tight = 0; for (let q = 2; q < 26; q += 4) tight = Math.max(tight, Math.abs(g.mix(g.curv, k.s + q)));
    // a little faster when the people are ahead, a little slower when they're far behind
    const people = m.karts.filter(o => !o.bot && live(o, now)), lead = people.length ? Math.max(...people.map(o => o.prog)) : k.prog, gap = clamp((lead - k.prog) / 90, -1, 1), top = (25.4 + k.skill * 3.6 + k.coins * 0.08) * (1 + gap * (gap > 0 ? 0.13 : 0.09));
    let want = Math.min(top, Math.sqrt((13.5 + k.skill * 6) * (0.75 + g.grip * 0.25) / Math.max(0.004, tight))); if (now < k.boostUntil) want = top + 9; if (now < k.lagUntil) want *= 0.72;
    k.v += clamp(want - k.v, -30 * dt, (now < k.boostUntil ? 40 : 13) * dt);
    // the racing line: inside of the corner ahead, round anything in the way, and apart from the kart alongside
    let goal = clamp(-Math.sign(g.mix(g.curv, k.s + 14)) * -Math.min(4.6, Math.abs(g.mix(g.curv, k.s + 14)) * 170) + k.line * 0.6, -5.6, 5.6);
    for (const t of g.things) { if (t.smash || t.type === "coin") continue; const a = ahead(k.s, t.s, g.len); if (a > 0 && a < 17 && Math.abs(t.d - goal) < 2.5) goal = t.d + (k.d >= t.d ? 2.8 : -2.8); }
    for (const t of m.traps) { const a = ahead(k.s, t.s, g.len); if (a > 0 && a < 13 && Math.abs(t.d - goal) < 1.8 && k.skill > 0.45) goal = t.d + (k.d >= t.d ? 2.2 : -2.2); }
    for (const o of m.karts) if (o !== k) { const a = ahead(k.s, o.s, g.len); if (Math.abs(a) < 3.2 && Math.abs(o.d - k.d) < 2.2) goal += (k.d >= o.d ? 1 : -1) * 1.6; }
    goal = clamp(goal, -HALF + 0.9, HALF - 0.9); const side = clamp((goal - k.d) * 2.2, -5.5, 5.5) * Math.min(1, k.v / 12); k.d += side * dt; k.s = (k.s + k.v * dt) % g.len; k.prog += k.v * dt;
    const [x, z] = g.at(k.s, k.d); k.x = x; k.z = z; k.h = g.way(k.s) + Math.atan2(side, Math.max(8, k.v)) + (tight > 0.03 && k.v > 16 ? Math.sign(g.mix(g.curv, k.s + 4)) * 0.28 : 0); k.f = tight > 0.03 && k.v > 16 ? (g.mix(g.curv, k.s + 4) > 0 ? 1 : 2) : 0;
    const fl = g.ground(k.s, k.d); k.vy -= 20 * dt; k.y += k.vy * dt; if (k.y <= fl) { k.vy = Math.min(9, (fl - k.y) / dt + (g.onRamp(k.s, k.d) > 0 ? 0 : -20)); if (k.vy < 0 || g.onRamp(k.s, k.d) === 0) k.vy = 0; k.y = fl; }
    if (g.padAt(k.s, k.d) && k.y < fl + 0.5) k.boostUntil = Math.max(k.boostUntil, now + 700);
    if (!k.item && now > k.boxAt) for (const b of g.boxes) if (Math.abs(ahead(k.s, b.s, g.len)) < 1.5 && Math.abs(b.d - k.d) < 1.9) { box(m, k, now); break; }
    if (m.rand() < dt * 0.35 && k.coins < 10) k.coins++;
    if (k.item && now > k.useAt) { const near = order(m), at = near.indexOf(k); if (k.item !== "key" || (near[at + 1] && k.prog - near[at + 1].prog < 26) || now > k.useAt + 5000) use(m, k, now); }
    if (k.prog >= g.len * LAPS && !k.fin) finish(m, k, now);
}

function tick(m, now) {
    const dt = Math.min(0.2, (now - m.last) / 1000); m.last = now; if (m.over) return;
    if (m.phase === "pick" || m.phase === "board") {
        const people = m.karts.filter(k => !k.bot && live(k, now)); if (now >= m.until || (people.length && people.every(k => k.ready) && now > m.until - (m.phase === "pick" ? PICK : BOARD) + 2500)) { if (m.race >= RACES) return end(m, now); startRace(m, now); }
    } else {
        const g = makeTrack(m.track);
        if (now >= m.startAt) {
            for (const k of m.karts) { if (k.bot || !live(k, now)) { if (!k.bot && !k.auto) { k.auto = true; k.line = k.d * 0.5; } if (k.fin) { k.v += (17 - k.v) * dt; const f = k.fin; drive(m, k, now, dt); k.fin = f; } else drive(m, k, now, dt); } else k.auto = false; }
            // rockets follow the road, then home in
            for (const r of m.shots) { r.prog += r.v * dt; const to = m.karts.find(k => k.id === r.to); if (to) { const gap = to.prog - r.prog; r.d += clamp(to.d - r.d, -1, 1) * Math.min(1, dt * (gap < 30 ? 9 : 2)); if (gap < 1.6) { hit(m, to, { id: r.by }, "rocket", now); r.until = 0; say(m, { e: "boom", id: r.id, x: to.x, y: to.y, z: to.z }); } } else for (const k of m.karts) if (k.id !== r.by && Math.abs(k.prog - r.prog) < 2 && Math.abs(k.d - r.d) < 1.6) { hit(m, k, { id: r.by }, "rocket", now); r.until = 0; say(m, { e: "boom", id: r.id, x: k.x, y: k.y, z: k.z }); } }
            m.shots = m.shots.filter(r => now < r.until);
            for (const t of [...m.traps]) { if (now - t.at > 60_000) { m.traps.splice(m.traps.indexOf(t), 1); continue; } for (const k of m.karts) if ((k.bot || k.auto) && (k.id !== t.by || now - t.at > 1200) && Math.abs(ahead(k.s, t.s, g.len)) < 1.3 && Math.abs(k.d - t.d) < 1.3) { if (hit(m, k, { id: t.by }, "key", now)) { m.traps.splice(m.traps.indexOf(t), 1); say(m, { e: "crack", x: t.x, y: t.y, z: t.z }); } break; } }
        }
        if (now >= m.until || m.karts.every(k => k.fin)) { for (const k of order(m)) if (!k.fin) { const p = now + (g.len * LAPS - k.prog) * 38; finish(m, k, p); k.dnf = true; } m.phase = "board"; m.until = now + (m.race >= RACES ? BOARD - 3000 : BOARD); for (const k of m.karts) { k.ready = k.bot; k.dnf = false; } }
    }
    send(m, now);
}
const R = v => Math.round(v * 100) / 100;
function send(m, now) {
    const ev = m.ev; m.ev = [];
    const base = { t: "s", now, ph: m.phase, until: m.until, race: m.race, track: m.track, at: m.startAt, done: m.done,
        k: m.karts.map(k => [k.id, R(k.x), R(k.y), R(k.z), R(k.h), R(k.v), k.f, R(k.prog), k.fin ? k.place : 0, k.coins, (now < k.shieldUntil ? 1 : 0) | (now < k.spinUntil ? 2 : 0) | (now < k.lagUntil ? 4 : 0) | (now < k.boostUntil ? 8 : 0) | (now < k.safeUntil ? 16 : 0) | (k.auto ? 32 : 0), k.item ? 1 : 0]),
        tr: m.traps.map(t => [t.id, R(t.x), R(t.y), R(t.z)]), sh: m.shots.map(r => { const g = makeTrack(m.track), [x, z] = g.at(r.prog, r.d); return [r.id, R(x), R(g.ground(r.prog, r.d)), R(z), R(g.way(r.prog)), r.to]; }), ...(ev.length ? { ev } : {}),
        ...(m.phase !== "race" || now < m.startAt || ev.some(e => e.e === "in") ? { who: roster(m) } : {}) };
    const text = JSON.stringify(base); for (const k of m.karts) if (k.sock) { try { k.sock.send(text.slice(0, -1) + `,"me":${JSON.stringify({ item: k.item, uses: k.uses, coins: k.coins, pts: k.pts })}}`); } catch { /* gone */ } }
}
const roster = m => m.karts.map(k => ({ id: k.id, name: k.name, bot: k.bot, driver: k.driver, body: k.body, paint: k.paint, pts: k.pts, wins: k.wins, vote: k.vote, ready: k.ready }));
function end(m, now) {
    if (m.over) return; m.over = true; clearInterval(m.timer); const ranked = [...m.karts].sort((a, b) => b.pts - a.pts || b.wins - a.wins);
    m.onEnd(ranked.map(k => ({ id: k.id, name: k.name, avatar: k.avatar, bot: k.bot, score: k.pts * 45, wins: k.wins }))); const msg = JSON.stringify({ t: "end", now, who: ranked.map(k => ({ id: k.id, name: k.name, pts: k.pts })) }); for (const k of m.karts) { try { k.sock?.send(msg); k.sock?.close(1000, "race over"); } catch { /* gone */ } } setTimeout(() => matches.delete(m.id), 30_000).unref?.();
}

/** One message from a driver's browser. */
export function gpInput(m, k, d, now) {
    k.seen = now; if (m.over) return;
    if (d.t === "s" && m.phase === "race" && now >= m.startAt - 200) {
        const [x, y, z, h, v, s, side, f] = (Array.isArray(d.p) ? d.p : []).map(Number); if (![x, y, z, h, v, s, side].every(Number.isFinite)) return; const g = makeTrack(m.track);
        if (!moved(m, k, ((s % g.len) + g.len) % g.len, now)) { const [px, pz] = g.at(k.s, k.d); k.sock?.send(JSON.stringify({ t: "fix", x: px, z: pz, s: k.s })); return; }
        const [ex, ez] = g.at(k.s, clamp(side, -9, 9)); if (Math.hypot(ex - x, ez - z) < 6) { k.x = x; k.z = z; } else { k.x = ex; k.z = ez; } k.y = clamp(y, -5, 40); k.h = h % 100; k.v = clamp(v, -12, 60); k.d = clamp(side, -9, 9); k.f = (f | 0) & 15; k.boostUntil = f & 4 ? Math.max(k.boostUntil, now + 120) : k.boostUntil; return;
    }
    if (d.t === "box") { const b = makeTrack(m.track).boxes[d.id | 0]; if (m.phase === "race" && b && Math.abs(ahead(k.s, b.s, makeTrack(m.track).len)) < 9) box(m, k, now); return; }
    if (d.t === "use" && m.phase === "race") return use(m, k, now);
    if (d.t === "trap") { const i = m.traps.findIndex(t => t.id === d.id); if (i >= 0 && Math.hypot(m.traps[i].x - k.x, m.traps[i].z - k.z) < 9) { const t = m.traps[i]; if (hit(m, k, { id: t.by }, "key", now)) { m.traps.splice(i, 1); say(m, { e: "crack", x: t.x, y: t.y, z: t.z }); } } return; }
    if (d.t === "coin" && m.phase === "race" && now > (k.coinAt ?? 0)) { k.coinAt = now + 60; k.took++; k.coins = Math.min(10, k.coins + 1); return; }
    if (d.t === "pick" && m.phase === "pick") { if (DRIVERS.includes(d.driver)) k.driver = d.driver; if (d.body >= 0 && d.body < 5) k.body = d.body | 0; if (d.paint >= 0 && d.paint < 8) k.paint = d.paint | 0; return; }
    if (d.t === "vote" && m.phase !== "race" && TRACKS[d.i] && !m.done.includes(d.i)) { k.vote = d.i | 0; return; }
    if (d.t === "ready" && m.phase !== "race") k.ready = d.on !== false;
}
export function attachGp(server, { verify, path = "/activity/gp", log = () => {} }) {
    const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 });
    server.on("upgrade", (req, socket, head) => {
        let url; try { url = new URL(req.url, "http://x"); } catch { return; }
        if (url.pathname !== path) return;
        const user = (() => { try { return verify(url.searchParams.get("t")); } catch { return null; } })(), m = matches.get(String(url.searchParams.get("m") ?? "")); let k = user && m ? m.karts.find(q => q.id === user.id) : null;
        // came in late: take over one of the spare bots, points and all
        if (user && m && !m.over && !k && (k = m.karts.filter(q => q.cpu).sort((a, b) => a.pts - b.pts)[0])) { Object.assign(k, { id: user.id, name: user.name, avatar: user.avatar, bot: false, cpu: false, ready: m.phase === "race" }); say(m, { e: "in", id: k.id }); }
        if (!k || m.over) { socket.write("HTTP/1.1 403 Forbidden\r\n\r\n"); socket.destroy(); return; }
        wss.handleUpgrade(req, socket, head, ws => {
            try { k.sock?.close(4000, "joined again"); } catch { /* fine */ } k.sock = ws; k.seen = Date.now(); k.auto = false; k.lastIn = 0;
            ws.send(JSON.stringify({ t: "hello", you: k.id, now: Date.now(), who: roster(m), races: RACES, kart: [k.x, k.y, k.z, k.h, k.s, k.prog] }));
            careful(ws, "gp"); ws.on("message", raw => { let d; try { d = JSON.parse(raw); } catch { return; } const now = Date.now(); if (d?.t === "ping") return ws.send(JSON.stringify({ t: "pong", c: d.c, now })); if (d && typeof d === "object") gpInput(m, k, d, now); });
            ws.on("close", () => { if (k.sock === ws) { k.sock = null; k.seen = Date.now() - 9000; } });
        });
    });
    log("gp: live connections ready");
}
export const gpMatch = id => matches.get(id);
export const gpGame = {
    name: "Desk Derby GP", min: 1, max: SEATS,
    create(players, { rand, now, db = null }) { const g = { kind: "gp", match: null, over: false, ranked: null }; const m = newMatch({ players, rand, now: Date.now(), db, onEnd: r => { g.ranked = r; g.over = true; } }); g.match = m.id; return g; },
    act: () => null,
    step(g, { now, present }) {
        const m = matches.get(g.match); if (!m) { g.over = true; return true; }
        if (!m.over && Date.now() > m.born + 25_000 && !m.karts.some(k => !k.bot && (present(k.id) || live(k, Date.now())))) end(m, now);
        return g.over;
    },
    view(g, me) { const m = matches.get(g.match); return { kind: "gp", match: g.match, over: g.over, inMatch: Boolean(m && (m.karts.some(k => k.id === me) || m.karts.some(k => k.cpu))) }; },
    ranked: g => (g.over ? g.ranked ?? stop(g) : null)
};
// the host pressed End game: stop where things stand
function stop(g) { const m = matches.get(g.match); if (m && !m.over) end(m, Date.now()); return g.ranked ?? []; }
