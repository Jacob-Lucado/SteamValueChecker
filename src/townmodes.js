// What people do together in Hometown: storm runs with stand-in players, races, island levels, daily goals, courier
// jobs, events for the whole island, and furniture for homesteads. town.js runs the room and calls in here.
import { PLANETS, byDim, planetAt } from "../public/town/planets.js";
import { isSpace } from "../public/town/galaxy.js";
import { onPlanet } from "../public/town/worldspots.js";
import { WHY } from "../public/town/purpose.js";
import { setKits } from "../public/town/kits.js";
import * as K from "../public/town/homekit.js";
import { KIT } from "../public/town/kits.js";
import { across, spotOn, along, shipFor, SKY } from "../public/town/skylist.js";
import { readFileSync } from "node:fs";
import { I, height, homeOf, homeAt, placeAt } from "../public/town/land.js";
import * as G from "../public/town/gear.js";
import * as W from "../public/town/modes.js";
import { CHARS, DEFAULT_LOOK, SHOP } from "../public/town/wear.js";
import { BUILT, DEEP, furniture, inTheWay } from "../public/town/plan.js";
import { addBuilding, groundAt, push, clearTo } from "../public/town/solid.js";
import { hollow } from "../public/town/under.js";

// The stand-ins need to know where the walls are, the same way the browser does
let walled = false;
function putUpWalls() {
    if (walled) return; walled = true;
    const read = f => JSON.parse(readFileSync(new URL(`../public/town/world/${f}.json`, import.meta.url), "utf8")), walls = setKits(read("kits"), read("walls")), spotY = (x, z, lift) => (typeof lift === "string" ? Number(lift.slice(1)) : lift === null ? Math.max(0, height(x, z)) : height(x, z) + (lift ?? 0));
    for (const [m, x, z, q = 0, , lift, s = 1] of [...BUILT, ...DEEP, ...furniture(spotY)]) if (walls[m] && m !== "xmastree") addBuilding(walls[m], x, spotY(x, z, lift), z, q, s);
}
const A = Object.fromEntries(G.MOVES.map((m, i) => [m, i])), r1 = v => Math.round(v * 100) / 100, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pickOne = L => L[Math.floor(Math.random() * L.length)];
const SKINS = ["#ffe0c8", "#f2c6a0", "#e0a878", "#c68642", "#9a6238", "#70432a", "#4a2c1e"], BRIGHT = ["#e8413c", "#ff8a2b", "#ffcf33", "#7ccf3f", "#25c2b0", "#4da3ff", "#8a5cf0", "#ff6fae", "#f7f7f4", "#3b4257"];
const RUNNERS = Object.keys(CHARS).filter(k => !["none", "custom"].includes(k)), BOT_GUNS = ["blaster", "blaster", "scatter", "bow", "longshot"];
const feet = (x, z, y) => { const g = groundAt(x, z, y); return g < -0.9 && !hollow(x, z) ? -0.95 : g; };
/** Nothing standing there, and you can walk there. */
const clear = (x, z) => { const h = height(x, z); if (h < 1.2 || hollow(x, z) || inTheWay(x, z, 2)) return false; const p = { x, z }, o = push(p, h, 0.5, 1.8); return !o.hit && Math.abs(groundAt(x, z, h + 0.3) - h) < 0.4; };

export function makeModes({ emit, send, person, addCredits, hurt, tell, bagView, give, leaveRide, rideView, plotOf, spawn, card, owned, db, log, loose, openSpot, count, onFeat = () => {}, settle, market = null, cosmos = () => null }) {
    putUpWalls();
    // What somebody's done on any island: their page on Game Junkies and the stream overlay read this
    const fame = (uid, fn) => { let f; try { f = JSON.parse(db.getMeta(`townme:${uid}`) || "{}"); } catch { f = {}; } if (fn) { fn(f); db.setMeta(`townme:${uid}`, JSON.stringify(f)); } return f; };
    const feat = (p, k, d) => { try { onFeat(p.id, k, d); } catch (e) { log(`[town] ${e.message}`); } };
    // ---------- levels ----------
    const levelRow = uid => { try { const v = JSON.parse(db.getMeta(`townxp:${uid}`) || "null"); return v?.x >= 0 ? v : { x: 0, l: 1 }; } catch { return { x: 0, l: 1 }; } };
    function addXp(T, p, n, why = null) {
        if (!p || p.bot || !(n > 0)) return; p.xp ??= levelRow(p.id); if (T.event?.k === "rush" && Date.now() < T.event.end) n *= 2; if (market) { n *= market.xp(T, p); market.grew(T, p, n); } p.xp.x += Math.round(n); const now = W.levelOf(p.xp.x), got = [];
        while (p.xp.l < now.l) { p.xp.l++; const R = W.REWARDS[p.xp.l]; if (!R) continue; got.push([p.xp.l, R]); if (R.c) addCredits(p.id, R.c); if (R.own) { const have = owned(p.id); have.add(R.own); db.setMeta(`townown:${p.id}`, JSON.stringify([...have])); } if (R.m || R.i) give(T, p, { ...R.m, ...R.i }, "level", {}, true); }
        db.setMeta(`townxp:${p.id}`, JSON.stringify(p.xp));
        if (got.length) { p.lv = p.xp.l; for (const [l] of got) if (l % 10 === 0) feat(p, `lv${l}`, { what: "level", n: l, rank: W.rankOf(l) }); emit(T, { e: "level", id: p.id, l: p.xp.l, name: p.name }); }
        send(p, { t: "xp", x: p.xp.x, add: Math.round(n), why, ...(got.length ? { got, credits: Number(db.getMeta(`towncr:${p.id}`)) || 0, owned: [...owned(p.id)] } : {}) });
    }
    // ---------- three goals a day ----------
    const today = () => new Date().toISOString().slice(0, 10);
    function goalsOf(T, p) { const P = person(T, p.id), day = today(); if (P.goals?.day !== day) P.goals = { day, have: {}, done: [] }; return P.goals; }
    const goalView = (T, p) => { const g = goalsOf(T, p); return W.goalsFor(g.day).map(q => ({ ...q, have: Math.min(q.goal, g.have[q.stat] ?? 0), done: g.done.includes(q.id) })); };
    /** Called every time something is counted. */
    function counted(T, p, stat, n, set) {
        if (p.bot) return; if (!set && W.XP[stat]) addXp(T, p, W.XP[stat] * n); if (set) return;
        const g = goalsOf(T, p), q = W.goalsFor(g.day).find(k => k.stat === stat); if (!q || g.done.includes(q.id)) return; g.have[stat] = (g.have[stat] ?? 0) + n; T.dirty = true;
        if (g.have[stat] >= q.goal) { g.done.push(q.id); const c = addCredits(p.id, W.GOAL_PAY); send(p, { t: "goal", title: q.title, pay: W.GOAL_PAY, xp: W.GOAL_XP, credits: c, left: 3 - g.done.length, goals: goalView(T, p) }); addXp(T, p, W.GOAL_XP); if (g.done.length === 3) { addCredits(p.id, 60); addXp(T, p, 200); send(p, { t: "toast", text: "All three goals done. That's 60 extra credits." }); } } else send(p, { t: "goals", goals: goalView(T, p) });
    }

    // ---------- the storm run ----------
    const seats = R => [...R.who.values()], alive = R => seats(R).filter(s => !s.out), teams = R => new Set(alive(R).map(s => s.team)).size, mates = (R, o) => seats(R).filter(s => s !== o && s.team === o.team);
    const runView = R => R && { st: R.st, at: R.at, storm: R.storm ?? null, duo: Boolean(R.duo), left: R.who.size ? alive(R).length : 0, of: R.who.size, who: seats(R).map(s => [s.id, s.name, s.out ? 1 : 0, s.kills ?? 0, s.team ?? null]) };
    function joinRun(T, p, duo = false) {
        const now = Date.now(); if (p.run) return; if (p.dead) return; const R = T.run;
        if (R && R.st !== "lobby") return send(p, { t: "toast", text: `A storm run is on. ${alive(R).length} still standing. You can get into the next one.` });
        if (T.heat && T.heat.who.has(p.id)) return send(p, { t: "toast", text: "Finish your race first." });
        if (!R) { T.run = { duo, st: "lobby", at: now + W.RUN.lobby, who: new Map(), bots: new Map(), loot: [], opened: new Set() }; for (const o of T.players.values()) if (o !== p) send(o, { t: "invite", k: "run", duo, name: p.name, at: T.run.at }); }
        T.run.who.set(p.id, p); p.run = true; emit(T, { e: "run", run: runView(T.run) }); if (T.players.size === T.run.who.size) T.run.at = Math.min(T.run.at, now + 5000), emit(T, { e: "run", run: runView(T.run) });
    }
    /** One of the islanders, for games that need somebody to play against. */
    function islander(i, used = []) { const b = bot({ run: { names: W.BOTS.filter(n => !used.includes(n)) } }, i); return Object.assign(b, { run: false, anim: A.idle, held: "none" }); }
    function bot(T, i) {
        const c = pickOne(RUNNERS), id = `b${Date.now().toString(36)}${i}`, look = { ...DEFAULT_LOOK, ...CHARS[c]?.look, suit: c === "custom" ? "none" : c, skin: pickOne(SKINS), frame: Math.random() < 0.5 ? "a" : "b", backColor: pickOne(BRIGHT), gliderColor: pickOne(BRIGHT), glider: pickOne(["classic", "kite", "bat", "umbrella", "manta"]), pet: "none" };
        return { id, bot: true, name: T.run.names.splice(Math.floor(Math.random() * T.run.names.length), 1)[0] ?? "Runner", look, x: 0, y: 200, z: 0, yaw: 0, pitch: 0, anim: A.dive, go: 0, held: "pick", hp: G.HP, sh: 0, hurt: 0, dead: false, run: true, board: false, skill: 0.55 + Math.random() * 0.45, kills: 0, think: 0, next: 0, gun: null, sock: null };
    }
    function startRun(T, now) {
        const R = T.run, rand = Math.random; R.st = "play"; R.names = [...W.BOTS]; const c0 = [0, 20]; let c = [c0], r = 620; for (const [, , to] of W.PHASES) { const l = c[c.length - 1]; c.push(c.length === 1 ? W.within(0, 20, 330, 60, rand) : W.within(l[0], l[1], r, to, rand)); r = to; } R.storm = { at: now + 42_000, c };
        for (const p of [...R.who.values()]) { if (T.players.get(p.id) !== p || p.dead) { R.who.delete(p.id); p.run = false; } } if (!R.who.size) { T.run = null; return emit(T, { e: "run", run: null }); }
        // the whale flies one straight line over the island; everybody jumps off somewhere along it
        const fly = across(rand, shipFor(T.rules?.runship, now, rand), now + 400, SKY.run, SKY.run * 2), line = k => { const [x, , z] = spotOn(fly, k * fly.len); return [x, z]; };
        const humans = [...R.who.values()]; humans.forEach((p, i) => { leaveRide(T, p); if (p.job) { p.job = null; send(p, { t: "joblost" }); } Object.assign(p, { kit: { inv: { wood: 30 }, gear: { pick: 1 }, items: {} }, team: R.duo ? i >> 1 : i, place: null, home: null, out: false, kills: 0, dmg: 0, hp: G.HP, sh: 0, spar: false, back: [p.x, p.y, p.z], lastIn: 0 }); [p.x, p.y, p.z] = [fly.x, fly.y, fly.z]; tell(T, p); send(p, { t: "bag", bag: bagView(p.kit), run: true }); send(p, { t: "warp", x: p.x, y: p.y, z: p.z, sky: fly, ship: "run", seat: i }); });
        for (let i = humans.length; i < W.RUN.seats; i++) { const b = bot(T, i), off = 0.08 + rand() * 0.84, [x, z] = line(off); b.team = R.duo ? i >> 1 : i; let to = null; for (let n = 0; n < 30 && !to; n++) { const g = pickOne(I.places), q = rand() < 0.6 ? [g.x + (rand() - 0.5) * g.r * 1.4, g.z + (rand() - 0.5) * g.r * 1.4] : [(rand() - 0.5) * 560, 20 + (rand() - 0.5) * 560]; if (clear(...q)) to = q; } to ??= [0, -30]; { const m = mates(R, b)[0]; if (m?.land && rand() < 0.9) { const q = [m.land[0] + (rand() - 0.5) * 14, m.land[1] + (rand() - 0.5) * 14]; if (clear(...q)) to = q; } } Object.assign(b, { x, z, y: fly.y - 4, land: to, wait: fly.at + off * fly.len / fly.v * 1000, fly }); R.bots.set(b.id, b); R.who.set(b.id, b); emit(T, { e: "join", ...card(T, b), quiet: true }); }
        emit(T, { e: "ship", id: "run", f: fly });
        // what's lying about
        const put = (x, z, k = null) => { if (!clear(x, z)) return; k ??= roll(); const L = R.loot.length, w = Boolean(G.TOOLS[k]); R.loot.push([L, k, r1(x), r1(height(x, z)), r1(z), w ? 1 + (rand() < 0.62) + (rand() < 0.4) + (rand() < 0.22) + (rand() < 0.08) : G.MATS[k] ? 30 : k === "bandage" ? 3 : k === "bomb" ? 2 : 1]); };
        for (const g of I.places) for (let i = 0; i < 9; i++) { const q = rand() * 6.283, d = Math.sqrt(rand()) * g.r * 0.85; put(g.x + Math.cos(q) * d, g.z + Math.sin(q) * d); } for (let i = 0; i < 90; i++) { const q = rand() * 6.283, d = Math.sqrt(rand()) * 400; put(Math.cos(q) * d, 20 + Math.sin(q) * d); }
        emit(T, { e: "run", run: runView(R) }); emit(T, { e: "loot", loot: R.loot }); for (const p of humans) count(T, p, "runs");
    }
    function roll() { let r = Math.random() * W.LOOT.reduce((n, l) => n + l[1], 0); for (const [k, n] of W.LOOT) { r -= n; if (r <= 0) return k; } return "wood"; }
    function drop(T, at, k, n) { const R = T.run; if (!R) return; const a = Math.random() * 6.283, d = 0.8 + Math.random(), x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d, L = [R.loot.length, k, r1(x), r1(groundAt(x, z, at.y + 0.6)), r1(z), n]; R.loot.push(L); emit(T, { e: "lootadd", l: L }); }
    function take(T, p, L) {
        const R = T.run, [i, k, , , , n] = L; R.loot[i] = null; emit(T, { e: "lootgone", i, by: p.id }); if (p.bot) { if (G.TOOLS[k] && k !== "sword" && k !== "boomer") { p.gun = k; p.lvl = n; p.held = k; } else if (k === "potion") p.sh = Math.min(G.SHIELD, p.sh + 50); return; }
        const K = p.kit; if (G.TOOLS[k]) { const was = K.gear[k] ?? 0; K.gear[k] = Math.min(G.LEVELS.length, Math.max(n, was ? was + 1 : n)); send(p, { t: "bag", bag: bagView(K), gun: k, lv: K.gear[k] }); } else give(T, p, { [k]: n });
    }
    /** Somebody in the run is beaten: they drop what they had and go back to town. Says true when it took care of them. */
    function beaten(T, o, by) {
        const R = T.run; if (!R || !o.run || R.st !== "play" || o.out) return false; const place = teams(R); o.out = true; const done = settle(R, o, place);
        if (by && by !== o) { by.kills = (by.kills ?? 0) + 1; if (!by.bot) { count(T, by, "runkills"); addXp(T, by, 35); send(by, { t: "won", over: o.name }); } else if (by.hp < G.HP) by.hp = Math.min(G.HP, by.hp + 35); }
        if (o.bot) { if (o.gun) drop(T, o, o.gun, o.lvl ?? 1); drop(T, o, pickOne(["bandage", "potion", "wood", "stone", "bomb"]), 2); } else { const best = Object.entries(o.kit.gear).filter(([k]) => k !== "pick").sort((a, b) => b[1] - a[1])[0]; if (best) drop(T, o, best[0], best[1]); for (const k of ["potion", "bandage"]) if (o.kit.items[k]) drop(T, o, k, o.kit.items[k]); }
        emit(T, { e: "runout", id: o.id, by: by?.id ?? null, place, left: alive(R).length }); setTimeout(() => leaveRun(T, o, R), o.bot ? 2600 : 4200); void done; if (teams(R) <= 1) endRun(T); else if (!alive(R).some(s => !s.bot)) R.fast = true; return true;
    }
    /** In pairs you're only placed once both of you are out. */
    function settle(R, o, place) { if (mates(R, o).some(m => !m.out)) return false; o.place = place; for (const m of mates(R, o)) m.place = place; return true; }
    function leaveRun(T, o, R) {
        if (o.bot) { R.bots.delete(o.id); return emit(T, { e: "leave", id: o.id, quiet: true }); } if (o.home === R) return; o.home = R; o.run = false; o.kit = null; if (o.place) { pay(T, o, R); for (const m of mates(R, o)) if (!m.bot && m.home === R) pay(T, m, R); } else send(o, { t: "runwait" }); if (T.players.get(o.id) !== o) return;
        const [x, y, z] = [(Math.random() - 0.5) * 14, height(0, -20) + 0.5, -20 + Math.random() * 4]; Object.assign(o, { x, y, z, hp: G.HP, sh: 0, dead: false, lastIn: 0, safe: Date.now() + 4000 }); emit(T, { e: "up", id: o.id, x, y, z }); tell(T, o); send(o, { t: "bag", bag: bagView(person(T, o.id)), run: false });
    }
    function pay(T, o, R) {
        if (o.paid === R) return; o.paid = R;
        const place = o.place ?? 1, win = place === 1, xp = Math.round((win ? 260 : place <= 3 ? 150 : place <= 8 ? 80 : 40)), c = (win ? 60 : place <= 3 ? 25 : place <= 8 ? 10 : 4) + (o.kills ?? 0) * 3; if (win) count(T, o, "runwins"); const f0 = fame(o.id, f => { f.runs = (f.runs ?? 0) + 1; f.kills = (f.kills ?? 0) + (o.kills ?? 0); if (win) f.wins = (f.wins ?? 0) + 1; f.best = Math.min(f.best ?? 99, place); }); if (win) feat(o, f0.wins === 1 ? "win" : `win${f0.wins}`, { what: "run", n: f0.wins, kills: o.kills ?? 0, duo: Boolean(R.duo) }); const total = addCredits(o.id, c), P = person(T, o.id); P.best ??= {}; P.best.run = Math.min(P.best.run ?? 99, place); P.best.runk = Math.max(P.best.runk ?? 0, o.kills ?? 0); T.dirty = true;
        send(o, { t: "runend", place, of: R.duo ? 8 : R.who.size, live: R.st === "play" && T.run === R, duo: Boolean(R.duo), kills: o.kills ?? 0, dmg: Math.round(o.dmg ?? 0), pay: c, xp, credits: total }); addXp(T, o, xp);
    }
    function endRun(T) {
        const R = T.run; if (!R || R.st === "over") return; R.st = "over"; const L = alive(R), w = L.find(s => !s.bot) ?? L[0]; if (w) { const pair = [w, ...mates(R, w)], who = pair.map(s => s.name).join(" and "); for (const s of pair) s.place = 1; emit(T, { e: "runwin", id: w.id, ids: pair.map(s => s.id), name: who, kills: pair.reduce((n, s) => n + (s.kills ?? 0), 0) }); if (pair.some(s => !s.bot)) emit(T, { e: "say", text: `${who} won the storm run!` }); for (const s of pair) if (!s.bot && s.home === R) pay(T, s, R); }
        setTimeout(() => { for (const s of L) if (!s.bot) leaveRun(T, s, R); for (const b of R.bots.values()) emit(T, { e: "leave", id: b.id, quiet: true }); R.bots.clear(); if (T.run === R) T.run = null; emit(T, { e: "run", run: null }); }, 7500);
    }
    function quitRun(T, p) { const R = T.run; if (!R || !p.run) return; if (R.st === "lobby") { R.who.delete(p.id); p.run = false; if (!R.who.size) T.run = null; return emit(T, { e: "run", run: runView(T.run) }); } if (!p.out && R.st === "play") { const place = teams(R); p.out = true; settle(R, p, place); emit(T, { e: "runout", id: p.id, by: null, place, left: alive(R).length }); if (teams(R) <= 1) endRun(T); else if (!alive(R).some(s => !s.bot)) R.fast = true; } leaveRun(T, p, R); }
    const sees = (T, a, b) => { const e = { x: a.x, y: a.y + 1.5, z: a.z }, t = { x: b.x, y: b.y + 1.1, z: b.z }; if (clearTo(e, t) < 0.985) return null; for (const [key, q] of T.pieces) { const s = solidsOf(q); if (cut(e, t, s)) return key; } return true; };
    const solidsOf = q => { const x = q.x * 4, z = q.z * 4, y = q.y * G.RISE; return ["wall", "window", "low"].includes(q.k) ? (q.r % 2 ? [q.r === 1 ? x - 0.2 : x + 3.8, y, z, q.r === 1 ? x + 0.2 : x + 4.2, y + G.RISE, z + 4] : [x, y, q.r === 0 ? z - 0.2 : z + 3.8, x + 4, y + G.RISE, q.r === 0 ? z + 0.2 : z + 4.2]) : q.k === "door" ? [0, -999, 0, 0, -999, 0] : q.k === "floor" ? [x, y - 0.2, z, x + 4, y + 0.1, z + 4] : [x + 0.6, y, z + 0.6, x + 3.4, y + G.RISE * 0.6, z + 3.4]; };
    const cut = (a, b, [x0, y0, z0, x1, y1, z1]) => { let t0 = 0, t1 = 1; for (const [o, d, l, h] of [[a.x, b.x - a.x, x0, x1], [a.y, b.y - a.y, y0, y1], [a.z, b.z - a.z, z0, z1]]) { if (Math.abs(d) < 1e-6) { if (o < l || o > h) return false; continue; } let u = (l - o) / d, v = (h - o) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false; } return true; };
    function botStep(T, R, b, now, dt, S) {
        if (b.dead || b.out) { b.anim = A.down; return; }
        if (b.land) { // still in the air
            if (now < b.wait) { b.anim = A.sit; [b.x, b.y, b.z] = spotOn(b.fly, along(b.fly, now)); return; } const [tx, tz] = b.land, d = Math.hypot(tx - b.x, tz - b.z), g = feet(b.x, b.z, b.y), low = b.y - g; const open = low < 60; b.vy = open ? -8.5 : -24; if (d > 1.5) { const v = Math.min(d / dt, open ? 15 : 20); b.x += (tx - b.x) / d * v * dt; b.z += (tz - b.z) / d * v * dt; b.yaw = Math.atan2(-(tx - b.x), -(tz - b.z)); } b.y += b.vy * dt; b.anim = open ? A.glide : A.dive; if (b.y <= feet(b.x, b.z, b.y + 1.5)) { b.y = feet(b.x, b.z, b.y + 2); b.land = null; b.safe = 0; } return;
        }
        if (now > b.think) { // look round and make a plan
            b.think = now + 320 + Math.random() * 260; let foe = null, bd = b.gun ? 72 : 16; if (now > (b.calm ?? 0)) for (const o of R.who.values()) { if (o === b || o.team === b.team || o.out || o.dead || o.land) continue; const d = dist(o, b) + (o.id === b.foe?.id ? -8 : 0) + (o.bot ? 0 : 6); if (d < bd && Math.abs(o.y - b.y) < 22 && (o.y < feet(o.x, o.z, o.y + 0.5) + 8 || !o.bot)) { const s = sees(T, b, o); if (s === null) continue; bd = d; foe = o; b.wall = s === true ? null : s; } } if (foe && foe !== b.foe) b.react = now + 380 + (1 - b.skill) * 700; b.foe = foe;
            const safe = S.next, out = Math.hypot(b.x - safe.x, b.z - safe.z) > Math.max(4, safe.r * 0.85), late = S.closing || S.left < 16; let goal = null;
            if (out && (late || Math.hypot(b.x - S.x, b.z - S.z) > S.r * 0.9)) { if (!b.goal || !b.goal.zone || now > b.stale) { const a = Math.random() * 6.283, d = Math.random() * safe.r * 0.6; goal = { x: safe.x + Math.cos(a) * d, z: safe.z + Math.sin(a) * d, zone: true }; } else goal = b.goal; }
            else if (!b.gun || Math.random() < 0.25 || !b.goal || now > b.stale) { let best = null, m = b.gun ? 34 : 110; for (const L of R.loot) { if (!L || (b.gun && !["potion", ...(b.lvl < 3 ? BOT_GUNS : [])].includes(L[1])) || (!b.gun && (!G.TOOLS[L[1]] || ["sword", "boomer"].includes(L[1])))) continue; const d = Math.hypot(L[2] - b.x, L[4] - b.z); if (d < m) { m = d; best = L; } } if (best) goal = { x: best[2], z: best[4], loot: best }; else if (!b.goal || now > b.stale || Math.hypot(b.goal.x - b.x, b.goal.z - b.z) < 3) { const a = Math.random() * 6.283, d = 20 + Math.random() * 40; goal = { x: b.x + Math.cos(a) * d, z: b.z + Math.sin(a) * d }; if (Math.hypot(goal.x - safe.x, goal.z - safe.z) > safe.r) goal = { x: safe.x + (Math.random() - 0.5) * safe.r, z: safe.z + (Math.random() - 0.5) * safe.r }; } }
            if (R.duo && !goal?.zone) { const m = mates(R, b).find(s => !s.out && !s.land); if (m && dist(m, b) > (m.bot ? 16 : 9) && (!goal?.loot || dist(m, b) > 26)) { const a = Math.random() * 6.283; goal = { x: m.x + Math.cos(a) * 3.5, z: m.z + Math.sin(a) * 3.5 }; b.stale = 0; } }
            if (goal && (!b.goal || goal.x !== b.goal.x || goal.z !== b.goal.z)) { b.goal = goal; b.stale = now + 14_000; } if (Math.random() < 0.3) b.side = Math.random() < 0.5 ? -1 : 1;
            if (!foe && b.hp < 60 && now - b.hurt > 5000 && !out) { b.hp = Math.min(G.HP, b.hp + 12); tell(T, b); }
        }
        const f = b.foe && !b.foe.out && !b.foe.dead ? b.foe : null; let gx = b.goal?.x ?? b.x, gz = b.goal?.z ?? b.z, sp = 6.6, face = null;
        if (f) { const d = dist(f, b); face = Math.atan2(-(f.x - b.x), -(f.z - b.z)); b.pitch = Math.atan2(f.y - b.y, d); const want = !b.gun ? 1.6 : { scatter: 7, longshot: 46, bow: 26, blaster: 18 }[b.gun] ?? 16; if (!(b.goal?.zone)) { const a = Math.atan2(b.z - f.z, b.x - f.x) + (b.side ?? 1) * 0.5; gx = f.x + Math.cos(a) * want; gz = f.z + Math.sin(a) * want; sp = 5.2; } shoot(T, R, b, f, d, now); }
        const d = Math.hypot(gx - b.x, gz - b.z); let vx = 0, vz = 0; if (d > 0.8) { let a = Math.atan2(gz - b.z, gx - b.x); if (now < (b.veer ?? 0)) a += b.turn; vx = Math.cos(a) * sp; vz = Math.sin(a) * sp; }
        const p = { x: b.x + vx * dt, z: b.z + vz * dt }, hit = push(p, b.y, 0.4, 1.8); if (hit.hit && now > (b.veer ?? 0) && Math.hypot(p.x - b.x, p.z - b.z) < sp * dt * 0.6) { b.veer = now + 500 + Math.random() * 900; b.turn = (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.9); if (Math.random() < 0.4 && b.y <= feet(p.x, p.z, b.y) + 0.05) b.vy = 7.6; }
        const g = feet(p.x, p.z, b.y); if (g - b.y > 1.6) { b.veer = now + 700; b.turn = 1.6 * (Math.random() < 0.5 ? -1 : 1); } else { b.x = p.x; b.z = p.z; } if (f && d < 14 && Math.random() < dt * 0.35 && b.y <= g + 0.05) b.vy = 7.6; b.vy = (b.vy ?? 0) - 22 * dt; b.y += b.vy * dt; const on = b.y <= g; if (on) { b.y = g; b.vy = 0; }
        const go = Math.hypot(vx, vz); b.go = go; b.anim = g <= -0.9 && on ? A.swim : !on && g < b.y - 0.4 ? (b.vy > 0 ? A.jump : A.fall) : go > 0.5 ? A.move : A.idle; const yaw = face ?? (go > 0.5 ? Math.atan2(-vx, -vz) : b.yaw); b.yaw += Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw)) * Math.min(1, dt * 9);
        const L = b.goal?.loot; if (L && R.loot[L[0]] === L && Math.hypot(L[2] - b.x, L[4] - b.z) < 1.8) { take(T, b, L); b.goal = null; } else if (L && R.loot[L[0]] !== L) b.goal = null;
    }
    function shoot(T, R, b, f, d, now) {
        if (now < b.next || now < (b.react ?? 0)) return; const L = G.TOOLS[b.gun ?? "pick"]; if (d > (b.gun ? Math.min(L.range, 85) : 2.6)) return; b.shots = (b.shots ?? 0) + 1; b.next = now + L.gap * (1.15 + Math.random() * 0.5); if (L.mag && b.shots % L.mag === 0) b.next = now + L.load; if (b.gun === "blaster" && b.shots % 5 === 0) b.next = now + 500 + Math.random() * 500;
        const o = [b.x - Math.sin(b.yaw) * 0.5, b.y + 1.45, b.z - Math.cos(b.yaw) * 0.5], v = [f.x - o[0], f.y + 1 - o[1], f.z - o[2]], l = Math.hypot(...v) || 1, moving = Math.min(1, (f.go ?? 0) / 8), chance = L.melee ? 0.7 : Math.max(0.06, (0.62 - d / 150 - moving * 0.18) * b.skill * (f.bot ? 1 : 0.72)), ok = Math.random() < chance && !b.wall, off = ok ? 0.01 : 0.07;
        emit(T, { e: "fire", id: b.id, k: b.gun ?? "pick", o: o.map(r1), d: v.map(q => Math.round((q / l + (Math.random() - 0.5) * off) * 1000) / 1000) }); if (b.wall) { smash(T, b.wall, L.dmg * 1.2); b.wall = null; return; } if (!ok) return;
        const dmg = L.dmg * G.versusPlayers(b.lvl ?? 1) * (L.pellets ? Math.max(1, Math.round(L.pellets * Math.max(0.15, 0.8 - d / 28))) : 1) * (f.bot ? 1 : 0.5); setTimeout(() => { if (!b.out && !f.out && T.run === R) hurt(T, f, dmg, b, b.name); }, L.speed ? d / L.speed * 1000 : 30);
    }
    const smash = (T, key, n) => { const q = T.pieces.get(key); if (!q) return; q.hp -= n; if (q.hp <= 0) { T.pieces.delete(key); emit(T, { e: "unpiece", key, smash: true }); settle?.(T, q); } };
    function runStep(T, now, dt) {
        const R = T.run; if (!R) return; if (R.st === "lobby") { if (now >= R.at) startRun(T, now); return; } const S = W.stormAt(R.storm, now); if (R.st !== "play") return;
        const turns = R.fast ? 3 : 1; if (R.fast) R.storm.at -= dt * 2000; for (let k = 0; k < turns; k++) for (const b of R.bots.values()) botStep(T, R, b, now, dt, S);
        if (now - (R.burn ?? 0) > 1000) { R.burn = now; for (const s of R.who.values()) if (!s.out && !s.dead && !s.land && Math.hypot(s.x - S.x, s.z - S.z) > S.r) { s.storm = true; hurt(T, s, S.dmg, null, "the storm", true); } if (S.n >= W.PHASES.length && now - (R.storm.at + 330_000) > 0) { const L = alive(R).sort((a, b) => b.hp + b.sh - a.hp - a.sh); for (const s of L.filter(q => q.team !== L[0].team).reverse()) hurt(T, s, 999, null, "the storm", true); } }
        for (const p of R.who.values()) if (!p.bot && !p.out && !p.dead) for (const L of R.loot) if (L && Math.abs(L[2] - p.x) < 1.7 && Math.abs(L[4] - p.z) < 1.7 && Math.abs(L[3] - p.y) < 2 && !(L[6] === p.id && now < L[7])) { take(T, p, L); break; }
    }

    // ---------- races ----------
    const board = (T, k) => (T.boards ??= {})[k] ??= [];
    function joinRace(T, p, k) {
        const r = W.RACES[k], now = Date.now(); if (!r || p.dead || p.run) return; if (now - p.hurt < 5000) return send(p, { t: "toast", text: "Not in the middle of a fight." }); let H = T.heat; if (H?.who.has(p.id)) quitRace(T, p); H = T.heat;
        if (H && now < H.at && H.k !== k) return send(p, { t: "toast", text: `${W.RACES[H.k].name} is about to start. Give it a second.` });
        if (!H || now >= H.at) { H = T.heat = { k, at: now + (T.players.size > 1 ? 11_000 : 4500), who: new Map(), done: 0 }; (T.heats ??= []).push(H); for (const o of T.players.values()) if (o !== p && !o.run) send(o, { t: "invite", k: "race", race: k, name: p.name, at: H.at }); }
        leaveRide(T, p); const n = H.who.size, a = r.p[0], b = r.p[1], yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), back = 7 + Math.floor(n / 2) * 6, side = (n % 2 ? 1 : -1) * 2.4, x = a[0] + Math.sin(yaw) * back + Math.cos(yaw) * side, z = a[1] + Math.cos(yaw) * back - Math.sin(yaw) * side, y = r.ride === "boat" ? 0 : r.ride === "gyro" ? a[2] : groundAt(x, z, height(x, z) + 3) + 0.3;
        [p.x, p.y, p.z] = [x, y + 0.5, z]; p.lastIn = 0; let ride = null; send(p, { t: "warp", x, y: y + 0.6, z, yaw }); if (r.ride) { let id = T.rides.findIndex(q => q.gone); if (id < 0) id = T.rides.length; ride = T.rides[id] = { id, k: r.ride, c: ["#ff5a4a", "#ffcf33", "#4da3ff", "#7ccf3f", "#ff6fae", "#8a5cf0"][n % 6], x, y, z, yaw, p: 0, r: 0, by: p.id, with: null, hx: x, hz: z, left: 0, temp: true }; emit(T, { e: "ride", r: rideView(ride) }); }
        H.who.set(p.id, { p, i: 1, ride }); p.heat = H; emit(T, { e: "race", k, at: H.at, who: [...H.who.values()].map(q => q.p.id) });
    }
    function quitRace(T, p) { const H = p.heat, q = H?.who.get(p.id); if (!q) return; H.who.delete(p.id); p.heat = null; scrap(T, q.ride); send(p, { t: "raceoff" }); }
    function scrap(T, r) { if (!r || r.gone) return; r.gone = true; r.by = r.with = null; emit(T, { e: "rideoff", id: r.id }); }
    function gate(T, p, i) {
        const H = p.heat, q = H?.who.get(p.id), now = Date.now(); if (!q || now < H.at || i !== q.i) return; const r = W.RACES[H.k], g = r.p[i]; if (Math.hypot(p.x - g[0], p.z - g[1]) > r.wide + 14 || (r.ride && !T.rides.some(k => k.by === p.id))) return send(p, { t: "gate", i: q.i, no: true }); q.i++; if (q.i < r.p.length) return send(p, { t: "gate", i: q.i, ms: now - H.at });
        const ms = now - H.at; if (!loose && ms < r.long / 45 * 1000) return; const place = ++H.done; H.who.delete(p.id); p.heat = null; const P = person(T, p.id); P.best ??= {}; const was = P.best[H.k], best = !was || ms < was; if (best) P.best[H.k] = ms; const B = board(T, H.k), old = B.find(o => o[0] === p.id); if (!old) B.push([p.id, p.name, ms]); else if (ms < old[2]) { old[1] = p.name; old[2] = ms; } B.sort((a, b) => a[2] - b[2]); B.length = Math.min(B.length, 20); T.dirty = true;
        const m = r.medal.findIndex(s => ms <= s * 1000), first = m >= 0 && !(P.medals?.[H.k] <= m); if (first) (P.medals ??= {})[H.k] = m; const was0 = fame(p.id).medals?.[H.k]; fame(p.id, f => { f.races = (f.races ?? 0) + 1; f.times ??= {}; f.times[H.k] = Math.min(f.times[H.k] ?? 1e9, ms); if (m >= 0) { f.medals ??= {}; f.medals[H.k] = Math.min(f.medals[H.k] ?? 9, m); } }); if (m === 0 && was0 !== 0) feat(p, `gold:${H.k}`, { what: "race", race: r.name, time: W.clock(ms) }); const c = 6 + (m >= 0 ? [14, 8, 4][m] : 0) + (first ? [60, 35, 20][m] : 0); send(p, { t: "finish", k: H.k, ms, best, was: was ?? null, medal: m, first, place, of: H.done + H.who.size, rank: B.findIndex(o => o[0] === p.id) + 1, pay: c, credits: addCredits(p.id, c) }); count(T, p, "races"); count(T, p, `race_${H.k}`); addXp(T, p, 40 + (m >= 0 ? [60, 35, 20][m] : 0)); if (B[0][0] === p.id && best && B.length > 1) emit(T, { e: "say", text: `${p.name} set the best time on ${r.name}: ${W.clock(ms)}` }); setTimeout(() => scrap(T, q.ride), 6000);
    }

    // ---------- courier jobs ----------
    function job(T, p) {
        if (p.job) return send(p, { t: "toast", text: "You're already carrying a package." }); if (p.run || p.heat) return; const L = W.STOPS.filter(s => { const d = Math.hypot(s[1] - p.x, s[2] - p.z); return d > 90 && d < 520; }), s = pickOne(L); if (!s) return send(p, { t: "toast", text: "There's nowhere near here to take a package." }); const d = Math.hypot(s[1] - p.x, s[2] - p.z), long = W.jobTime(d); p.job = { s, end: Date.now() + long * 1000, pay: W.jobPay(d), d }; send(p, { t: "job", to: s[0], x: s[1], z: s[2], end: p.job.end, pay: p.job.pay });
    }
    function jobStep(T, p, now) { const j = p.job; if (!j) return; if (Math.hypot(p.x - j.s[1], p.z - j.s[2]) < 9 && Math.abs(p.y - height(j.s[1], j.s[2])) < 14) { p.job = null; const late = now > j.end, quick = !late && (j.end - now) / 1000 > W.jobTime(j.d) * 0.4, c = late ? Math.ceil(j.pay / 2) : j.pay + (quick ? 8 : 0); send(p, { t: "jobdone", to: j.s[0], pay: c, late, quick, credits: addCredits(p.id, c) }); count(T, p, "couriers"); addXp(T, p, late ? 25 : 55); } else if (now > j.end + 60_000) { p.job = null; send(p, { t: "joblost" }); } }

    // ---------- things that happen to the whole island ----------
    /** Starts one near somebody. by: whoever asked for it, so it happens where they are, whichever world that is. */
    function startEvent(T, k, now, by = null) {
        const can = q => !q.run && !q.pit && !q.bot && (!q.dim || onPlanet(q.dim) || isSpace(q.dim)), L0 = [...T.players.values()].filter(can), p = by && can(by) ? by : pickOne(L0); if (!p) return; const id = now, dim = p.dim ?? 0, E = { id, k, at: now, d: dim }, floor_ = dim ? (byDim(dim)?.sea ?? byDim(dim)?.lava ?? -99) + 1.2 : 1.5; if (isSpace(dim) && !["rush", "bloom", "fish"].includes(k)) return outThere(T, E, p, now);
        const nearOne = (a, b) => { for (let n = 0; n < (dim ? 220 : 160); n++) { const q = Math.random() * 6.283, d = (dim ? Math.max(18, a * 0.6) : a) + Math.random() * (b - a), x = p.x + Math.cos(q) * d, z = p.z + Math.sin(q) * d; if (dim ? planetAt(x)?.dim === dim && height(x, z) > floor_ && Math.abs(z) < 1100 && Math.abs(height(x, z) - p.y) < 40 && [[6, 0], [-6, 0], [0, 6], [0, -6]].every(([i, j]) => Math.abs(height(x + i, z + j) - height(x, z)) < 3.4) : clear(x, z) && homeOf(Math.round(x), Math.round(z)) < 0 && height(x, z) < 90 && Math.hypot(x, z - 10) > 78 && [[6, 0], [-6, 0], [0, 6], [0, -6]].every(([i, j]) => Math.abs(height(x + i, z + j) - height(x, z)) < 2.2)) return [Math.round(x), Math.round(z)]; } return dim ? [Math.round(p.x + 6), Math.round(p.z + 6)] : openSpot(90, 260); };
        if (k === "meteor") { const c = nearOne(50, 130); E.x = c[0]; E.z = c[1]; E.rocks = []; for (let i = 0; i < 40 && E.rocks.length < 9; i++) { const a = Math.random() * 6.283, d = Math.random() * 42, x = r1(c[0] + Math.cos(a) * d), z = r1(c[1] + Math.sin(a) * d); if (height(x, z) > floor_ && (dim || !hollow(x, z)) && !inTheWay(x, z, 3) && homeOf(Math.round(x), Math.round(z)) < 0) E.rocks.push([E.rocks.length, x, z, now + 6000 + E.rocks.length * 1300 + Math.floor(Math.random() * 700)]); } E.hp = E.rocks.map(() => W.ROCK_HP); E.end = now + W.ROCK_MS; }
        else if (k === "drop") { const c = nearOne(70, 170); E.x = c[0]; E.z = c[1]; E.land = now + W.BALLOON_MS; E.end = now + W.BALLOON_MS + 4 * 60_000; E.got = []; }
        else if (k === "king") { const c = nearOne(60, 140); E.x = c[0]; E.z = c[1]; E.end = now + 6 * 60_000; const m = { i: T.mid++, k: "king", dim, den: -1, r: 26, night: false, hx: c[0], hz: c[1], hy: null, tint: 0, once: true }; spawn(T, m); m.x = c[0]; m.z = c[1]; E.mob = m.i; }
        else if (k === "hide") { const c = nearOne(45, 120), names = [...W.PRETENDERS].sort(() => Math.random() - 0.5), look = [...W.DISGUISES].sort(() => Math.random() - 0.5); E.x = c[0]; E.z = c[1]; E.spots = []; for (let i = 0; i < 160 && E.spots.length < W.HIDERS; i++) { const a = Math.random() * 6.283, d = 6 + Math.random() * 40, x = r1(c[0] + Math.cos(a) * d), z = r1(c[1] + Math.sin(a) * d); if ((dim ? height(x, z) > floor_ : clear(x, z)) && !inTheWay(x, z, 3) && homeOf(Math.round(x), Math.round(z)) < 0 && Math.abs(height(x + 1, z) - height(x - 1, z)) + Math.abs(height(x, z + 1) - height(x, z - 1)) < (dim ? 1.7 : 0.9) && E.spots.every(q => Math.hypot(q[2] - x, q[3] - z) > 7)) { const n = E.spots.length; E.spots.push([n, look[n], x, z, Math.floor(Math.random() * 4), names[n]]); } } E.found = new Set(); E.end = now + W.HIDE_MS; if (E.spots.length < 4) return; }
        else if (k === "goldgoob") { const c = nearOne(45, 120), kind = "goldgoob"; E.x = c[0]; E.z = c[1]; E.end = now + 4 * 60_000; const m = { i: T.mid++, k: kind, dim, den: -1, r: 130, night: false, hx: c[0], hz: c[1], hy: null, tint: 0, once: true }; spawn(T, m); m.x = c[0]; m.z = c[1]; E.mob = m.i; }
        else if (k === "horde") { const c = nearOne(30, 80); E.x = c[0]; E.z = c[1]; E.wave = 0; E.next = now + 7000; E.end = now + 8 * 60_000; }
        else if (k === "potato") { const L = holders(T, dim); if (L.length < 2) return "Hot potato needs at least two people on the same world."; E.it = pickOne(L).id; E.held = new Set([E.it]); E.hold = now + 2500; E.end = now + W.POTATO_MS; }
        else if (k === "bloom") { E.end = now + 25_000; for (const [slot, P] of Object.entries(T.plots ?? {})) for (const [key, c] of Object.entries(P.crops ?? {})) if (c.st < 3) { c.st = 3; c.w = 0; T.dirty = true; emit(T, { e: "crop", slot: Number(slot), k: key, crop: { c: c.c, st: 3, w: 0 } }); } }
        else E.end = now + W.RUSH_MS;
        E.joined = new Set(); T.event = E; emit(T, { e: "event", ev: eventView(T) });
    }
    const holders = (T, d = T.event?.d ?? 0) => [...T.players.values()].filter(q => !q.run && !q.dead && (q.dim ?? 0) === d && !q.pit && !q.heat && !q.ghost && !q.bot);
    /** The parts of an event that change while it's on. Says when it's over. */
    function eventWork(T, E, now) {
        if (E.pir && E.more > 0 && now > E.next) { E.more--; E.next = now + 25_000; const q = [...T.players.values()].find(o => o.dim === E.d); if (q) cosmos().pirates(T, q, 4 + (2 - E.more)); } if (E.k === "horde" && !E.pir) {
            const left = T.mobs.some(m => m.den === -9 && m.st !== 3); if (left || now < E.next) return false; if (E.wave >= W.WAVES.length) { for (const id of E.joined) { const o = T.players.get(id); if (!o) continue; send(o, { t: "paid", credits: addCredits(id, 90) }); addXp(T, o, 160); } emit(T, { e: "say", text: E.joined.size ? "That's all of them. The island's quiet again." : "The pack lost interest and wandered off." }); return true; }
            const near = Math.max(0, holders(T).filter(q => Math.hypot(q.x - E.x, q.z - E.z) < 90).length - 1); for (const [kind, n, more] of W.WAVES[E.wave]) for (let i = 0; i < Math.min(9, n + more * near); i++) { const a = Math.random() * 6.283, x = E.x + Math.cos(a) * 14, z = E.z + Math.sin(a) * 14, m = { i: T.mid++, k: kind, dim: E.d ?? 0, den: -9, r: 60, night: false, hx: x, hz: z, hy: null, tint: i, once: true }; spawn(T, m); } E.wave++; E.next = now + 4000; emit(T, { e: "event", ev: eventView(T) }); emit(T, { e: "say", text: `Wave ${E.wave} of ${W.WAVES.length}` });
        }
        if (E.k === "potato") {
            const L = holders(T); let it = L.find(q => q.id === E.it); if (L.length < 2) return true; if (!it) { it = pickOne(L); E.it = it.id; E.hold = now + 2000; emit(T, { e: "event", ev: eventView(T) }); }
            if (now > E.end) { emit(T, { e: "boom", x: r1(it.x), y: r1(it.y + 0.6), z: r1(it.z), r: 2.5 }); send(it, { t: "prank", k: "launch" }); for (const q of L) if (q !== it && (E.held.has(q.id) || Math.hypot(q.x - it.x, q.z - it.z) < 90)) { send(q, { t: "paid", credits: addCredits(q.id, 40) }); joined(T, q); } emit(T, { e: "say", text: `It went off on ${it.name}. Everybody else gets 40 credits.` }); return true; }
            if (now > E.hold) { const o = L.filter(q => q !== it && Math.abs(q.y - it.y) < 2.5).map(q => [Math.hypot(q.x - it.x, q.z - it.z), q]).sort((a, b) => a[0] - b[0])[0]; if (o && o[0] < 2.3) { E.it = o[1].id; E.held.add(E.it); E.hold = now + 1600; emit(T, { e: "event", ev: eventView(T) }); } }
        }
        return false;
    }
    /** Ends whatever's going on. */
    function stopEvent(T) { const E = T.event; if (!E) return false; T.mobs = T.mobs.filter(m => m.i !== E.mob && m.den !== -9); T.event = null; T.nextEvent = Date.now() + 5 * 60_000; emit(T, { e: "event", ev: null, was: E.k }); return true; }
    const eventView = T => { const E = T.event; return E ? { id: E.id, k: E.k, d: E.d ?? 0, y: E.y ?? null, items: E.items?.filter(q => !E.took.has(q[0])) ?? null, x: E.x ?? null, z: E.z ?? null, at: E.at, end: E.end, land: E.land ?? null, rocks: E.rocks?.filter((_, i) => E.hp[i] > 0) ?? null, mob: E.mob ?? null, spots: E.spots?.filter(q => !E.found.has(q[0])) ?? null, got: E.got?.length ?? 0, wave: E.wave ?? null, it: E.it ?? null } : null; };
    const joined = (T, p) => { const E = T.event; if (E && !E.joined.has(p.id)) { E.joined.add(p.id); count(T, p, "events"); } };
    /** The same events for people who are out in their ships: things to fly into, and people to shoot at. */
    function outThere(T, E, p, now) {
        const near = (a, b) => { const q = Math.random() * 6.283, d = a + Math.random() * (b - a); return [r1(p.x + Math.cos(q) * d), r1(p.y + (Math.random() - 0.5) * d * 0.4), r1(p.z + Math.sin(q) * d)]; }, c = near(420, 700), k = E.k; [E.x, E.y, E.z] = c; E.took = new Set(); E.end = now + 5 * 60_000;
        if (k === "king" || k === "horde") { E.items = []; const n = cosmos().pirates(T, p, k === "king" ? 1 : 4, k === "king"); if (!n) return; E.end = now + 4 * 60_000; E.pir = true; E.more = k === "horde" ? 2 : 0; E.next = now + 25_000; } else if (k === "potato") return "Hot potato needs people on the ground.";
        else { const many = { meteor: 10, drop: 5, hide: W.HIDERS, goldgoob: 1 }[k] ?? 6, L = [...W.DISGUISES]; E.items = Array.from({ length: many }, (_, i) => { const a = i * 2.399, d = k === "goldgoob" ? 0 : 40 + Math.sqrt(i) * 95; return [i, k === "meteor" ? "star" : k === "drop" ? "supply" : k === "hide" ? L[i % L.length] : "star", r1(c[0] + Math.cos(a) * d), r1(c[1] + Math.sin(i * 1.7) * 90), r1(c[2] + Math.sin(a) * d)]; }); }
        E.joined = new Set(); T.event = E; emit(T, { e: "event", ev: eventView(T) });
    }
    /** Somebody's flown into one of them. */
    function scoop(T, p, i) {
        const E = T.event, q = E?.items?.[i]; if (!q || E.took.has(i) || p.dim !== E.d || p.dead) return; const now = Date.now(), at = E.k === "goldgoob" ? drift(E, now) : [q[2], q[3], q[4]]; if (Math.hypot(p.x - at[0], p.y - at[1], p.z - at[2]) > 95) return; E.took.add(i); const pay = { meteor: 14, drop: 40, hide: 18, goldgoob: 220 }[E.k] ?? 10, last = E.took.size >= E.items.length; cosmos().gain(T, p, { dust: E.k === "goldgoob" ? 200 : 25, glass: last ? 3 : 1 }); send(p, { t: "paid", credits: addCredits(p.id, pay) }); joined(T, p); addXp(T, p, 25); emit(T, { e: "scooped", i, id: p.id, name: p.name, c: pay, last });
    }
    /** The golden one never sits still. */
    const drift = (E, now) => { const s = (now - E.at) / 1000; return [E.x + Math.sin(s * 0.21) * 420 + Math.sin(s * 0.53) * 90, E.y + Math.sin(s * 0.31) * 150, E.z + Math.cos(s * 0.17) * 420]; };
    function eventStep(T, now) {
        const E = T.event; if (E) { const gone = eventWork(T, E, now) || now > E.end || (E.k === "meteor" && E.hp?.every(h => h <= 0)) || (E.mob && !T.mobs.some(m => m.i === E.mob && m.st !== 3)) || (E.k === "hide" && E.found && E.found.size >= E.spots.length) || (E.items?.length ? E.took.size >= E.items.length : E.k === "drop" && E.got?.length >= 5) || (E.pir && now > E.next + 4000 && !cosmos().pirates(T, null, 0, E.d)); if (gone) { T.mobs = T.mobs.filter(m => m.i !== E.mob && m.den !== -9); T.event = null; T.nextEvent = now + (4 + Math.random() * 3.5) * 60_000; emit(T, { e: "event", ev: null, was: E.k }); } return; }
        T.nextEvent ??= now + 100_000; if (now < T.nextEvent) return; const L = Object.keys(W.EVENTS).filter(k => k !== T.lastEvent && (k !== "potato" || holders(T).length > 1)), k = pickOne(L); T.lastEvent = k; T.nextEvent = now + 60_000; startEvent(T, k, now);
    }

    // ---------- furniture ----------
    const decorOf = P => (P.decor ??= []);
    function furnish(T, p, d) {
        const slot = plotOf(T, p.id), D = W.DECOR[d.k], x = Number(d.x), y = Number(d.y), z = Number(d.z), q = Number(d.q); if (slot === null) return send(p, { t: "toast", text: "Claim a homestead first. Walk up to any green sign." }); if (!D || ![x, y, z, q].every(Number.isFinite) || q < 0 || q > 3 || x < 0 || z < 0 || x > I.homeSize || z > I.homeSize || y < -19 || y > 24) return;
        const L = decorOf(T.plots[slot]); if (L.length >= W.DECOR_MAX) return send(p, { t: "toast", text: `That's ${W.DECOR_MAX} pieces, a full house.` }); const have = Number(db.getMeta(`towncr:${p.id}`)) || 0; if (have < D[1]) return send(p, { t: "toast", text: `That costs ${D[1]} credits.` }); const it = [d.k, r1(x), r1(y), r1(z), Math.floor(q), /^#[0-9a-f]{6}$/i.test(d.c) ? d.c : D[2]]; L.push(it); T.dirty = true; send(p, { t: "paid", credits: addCredits(p.id, -D[1]) }); emit(T, { e: "decor", slot, list: L }); count(T, p, "decor");
    }
    /** Puts pieces down and takes pieces away, all in one go. Moving something costs nothing, and taking it away pays back what it cost. */
    const pieceKey = q => `${q[0]}|${q[1]}|${q[2]}|${q[3]}|${q[4]}`, r2 = v => Math.round(v * 100) / 100;
    function build(T, p, d) {
        const slot = plotOf(T, p.id); if (slot === null) return send(p, { t: "toast", text: "Claim a homestead first. Walk up to any green sign." }); const L = decorOf(T.plots[slot]), at = new Map(L.map(q => [pieceKey(q), q])), size = I.homeSize, free = d.home && Object.hasOwn(K.HOMES, String(d.home)), del = [], add = [], back = new Map();
        for (const k of (Array.isArray(d.del) ? d.del : []).slice(0, 900)) { const q = at.get(String(k)); if (!q) continue; at.delete(String(k)); del.push(String(k)); if (!q[6]) back.set(q[0], (back.get(q[0]) ?? 0) + 1); }
        // big things like barns have to fit on the land, not just their middle, or they'd stand in the next homestead
        let spilled = false; const over = ([k, x, , z, q]) => { const b = KIT[k]?.s; if (!b) return false; const w = (q % 2 ? b[2] : b[0]) / 2, l = (q % 2 ? b[0] : b[2]) / 2; return x - w < -1 || z - l < -1 || x + w > size + 1 || z + l > size + 1; };
        let cost = 0; for (const [k, c] of back) cost -= K.priceOf(k) * c;
        for (const q of (Array.isArray(d.add) ? d.add : []).slice(0, 900)) {
            if (!Array.isArray(q) || typeof q[0] !== "string" || !K.okPiece(q[0])) continue; const [x, y, z] = [r2(Number(q[1])), r2(Number(q[2])), r2(Number(q[3]))], t = Number(q[4]); if (![x, y, z, t].every(Number.isFinite) || t < 0 || t > 3 || x < -0.6 || z < -0.6 || x > size + 0.6 || z > size + 0.6 || y < -19 || y > 26) continue;
            const it = [q[0], x, y, z, Math.floor(t), /^#[0-9a-f]{6}$/i.test(q[5] ?? "") ? q[5].toLowerCase() : null]; if (free || q[6]) it.push(1); if (over(it)) { spilled = true; continue; } const key = pieceKey(it); if (at.has(key)) continue; if (at.size >= K.PIECES_MAX) { send(p, { t: "toast", text: `That's ${K.PIECES_MAX} pieces, a full homestead.` }); break; } at.set(key, it); add.push(it); if (!it[6]) cost += K.priceOf(it[0]);
        }
        if (cost > 0 && (Number(db.getMeta(`towncr:${p.id}`)) || 0) < cost) { send(p, { t: "toast", text: `That costs ${cost} credits. Walls, floors and roofs are free, furniture isn't.` }); return send(p, { t: "decorall", slot, list: L }); }
        if (spilled) { send(p, { t: "toast", text: "That hangs over the edge of your land. Move it in a bit." }); if (!add.length) return send(p, { t: "decorall", slot, list: L }); }
        if (!add.length && !del.length) return; T.plots[slot].decor = [...at.values()]; T.dirty = true; if (cost) send(p, { t: "paid", credits: addCredits(p.id, -cost) }); emit(T, { e: "pieces", slot, add, del, by: p.id }); if (spilled) send(p, { t: "decorall", slot, list: T.plots[slot].decor }); if (add.length) count(T, p, "decor");
    }
    function unfurnish(T, p, i) { const slot = plotOf(T, p.id); if (slot === null) return; const L = decorOf(T.plots[slot]), it = L[i]; if (!it) return; L.splice(i, 1); T.dirty = true; send(p, { t: "paid", credits: addCredits(p.id, Math.floor((W.DECOR[it[0]]?.[1] ?? 0) / 2)) }); emit(T, { e: "decor", slot, list: L }); }
    function like(T, p, slot) { const P = T.plots[slot], me = person(T, p.id), day = today(); if (!P || P.owner === p.id) return; const [x, z] = I.homes[slot]; if (Math.hypot(p.x - x, p.z - z) > 24) return; if (me.liked?.day !== day) me.liked = { day, who: [] }; if (me.liked.who.includes(P.owner)) return send(p, { t: "toast", text: "You already liked this one today." }); if (me.liked.who.length >= 10) return; me.liked.who.push(P.owner); P.likes = (P.likes ?? 0) + 1; T.dirty = true; emit(T, { e: "liked", slot, n: P.likes, id: p.id }); count(T, p, "visits"); const o = T.players.get(P.owner), c = addCredits(P.owner, 3); if (o) { send(o, { t: "paid", credits: c }); send(o, { t: "toast", text: `${p.name} likes your place. That's 3 credits.` }); addXp(T, o, 15); } }

    /** One message from somebody's browser. Says true when it was one of these. */
    function heard(T, p, d, now) {
        switch (d.t) {
            case "run": d.leave ? quitRun(T, p) : joinRun(T, p, Boolean(d.duo)); return true;
            case "race": d.leave ? quitRace(T, p) : joinRace(T, p, String(d.k)); return true;
            case "gate": gate(T, p, Number(d.i)); return true;
            case "job": if (d.leave) { p.job = null; send(p, { t: "joblost" }); } else job(T, p); return true;
            case "scoop": scoop(T, p, Number(d.i)); return true; case "rock": { const E = T.event, i = Number(d.i), q = E?.rocks?.[i]; if (E?.k !== "meteor" || !q || !(E.hp[i] > 0) || now < q[3] || now - (p.lChop ?? 0) < 330 || Math.hypot(q[1] - p.x, q[2] - p.z) > 7) return true; p.lChop = now; E.hp[i]--; const last = E.hp[i] <= 0; emit(T, { e: "rockhit", i, last, id: p.id }); give(T, p, last ? { crystal: 4, gold: 1 + Math.floor(Math.random() * 2) } : { crystal: 1, stone: 2 }); joined(T, p); if (last) addXp(T, p, 20); return true; }
            case "tag": { const E = T.event, i = Number(d.i), q = E?.spots?.[i]; if (E?.k !== "hide" || !q || E.found.has(i) || Math.hypot(q[2] - p.x, q[3] - p.z) > 5) return true; E.found.add(i); const left = E.spots.length - E.found.size; give(T, p, { gold: 1 }, null, { credits: addCredits(p.id, left ? 5 : 20) }); joined(T, p); count(T, p, "tags"); addXp(T, p, left ? 20 : 60); emit(T, { e: "tagged", i, id: p.id, name: p.name, who: q[5], k: q[1], left }); return true; }
            case "supply": { const E = T.event; if (E?.k !== "drop" || !E.got || now < E.land || E.got.includes(p.id) || Math.hypot(E.x - p.x, E.z - p.z) > 6) return true; const n = E.got.push(p.id), first = n === 1; give(T, p, first ? { iron: 25, crystal: 12, gold: 5, bomb: 3, potion: 3 } : { iron: 10, crystal: 4, gold: 1, bandage: 3 }, null, { credits: addCredits(p.id, first ? 40 : 12) }); joined(T, p); addXp(T, p, first ? 90 : 35); emit(T, { e: "supplied", id: p.id, name: p.name, first, n }); return true; }
            case "furnish": furnish(T, p, d); return true; case "unfurnish": unfurnish(T, p, Number(d.i)); return true; case "pieces": build(T, p, d); return true; case "like": like(T, p, Number(d.slot)); return true;
            case "rail": if (now - (p.lRail ?? 0) > 1500 && now - p.hurt > 4000 && !p.run) { p.lRail = now; p.lastIn = 0; } return true;
            case "boards": send(p, { t: "boards", ...boards(T, p) }); return true;
        }
        return false;
    }
    const boards = (T, p) => { const top = s => Object.entries(T.people).filter(([, P]) => P.stats?.[s] > 0).sort((a, b) => b[1].stats[s] - a[1].stats[s]).slice(0, 10).map(([id, P]) => [id, P.name ?? T.players.get(id)?.name ?? "Somebody", P.stats[s]]), P = person(T, p.id); return { races: Object.fromEntries(Object.keys(W.RACES).map(k => [k, (T.boards?.[k] ?? []).slice(0, 10)])), best: P.best ?? {}, medals: P.medals ?? {}, runs: top("runwins"), kills: top("runkills") }; };
    /** How somebody's doing across every island. */
    /** Something worth telling people about: a giant brought down, a planet's boss beaten, or a planet finished. It goes on their card, their page and their stream. */
    function did(p, what, id, name, more = {}) { let n = 1; fame(p.id, f => { if (what === "giant") n = f.giants = (f.giants ?? 0) + 1; else if (what === "planet") { if (!(f.planets ??= []).includes(id)) f.planets.push(id); n = f.planets.length; } else n = (f.bosses ??= {})[id] = (f.bosses[id] ?? 0) + 1; }); feat(p, `${what}_${id}`, { what, name, n, ...more }); }
    const stamps = f => PLANETS.filter(P => WHY[P.id]).map(P => ({ name: P.name, c: [P.ground[0], P.ground[1] ?? P.ground[0]], done: (f.planets ?? []).includes(P.id) }));
    function cardOf(uid) { const x = levelRow(uid), f = fame(uid), l = W.levelOf(x.x); if (!x.x && !f.runs && !f.races) return null; return { level: l.l, rank: W.rankOf(l.l), have: l.have, need: l.need, runs: f.runs ?? 0, wins: f.wins ?? 0, kills: f.kills ?? 0, best: f.best ?? null, races: f.races ?? 0, giants: f.giants ?? 0, bosses: Object.keys(f.bosses ?? {}).length, planets: f.planets?.length ? stamps(f) : [], medals: Object.entries(f.medals ?? {}).map(([k, m]) => ({ race: W.RACES[k]?.name ?? k, m, time: f.times?.[k] ? W.clock(f.times[k]) : null })) }; }
    /** What somebody's in the middle of, for their stream. */
    function liveOf(T, p) {
        const now = Date.now(), R = T.run, q = p.heat?.who.get(p.id), c = cardOf(p.id), out = { level: p.xp?.l ?? 1, rank: W.rankOf(p.xp?.l ?? 1), have: c?.have ?? 0, need: c?.need ?? 100, wins: c?.wins ?? 0, place: placeAt(p.x, p.z)?.name ?? "The wild", hp: Math.ceil(p.hp), sh: Math.ceil(p.sh) };
        if (R && p.run && !p.out) { if (R.st === "lobby") out.run = { lobby: Math.max(0, R.at - now) }; else { const s = W.stormAt(R.storm, now); out.run = { left: alive(R).length, of: R.who.size, kills: p.kills ?? 0, next: Math.max(0, Math.round(s.left)), closing: s.closing, over: R.st === "over" }; } }
        else if (q) { const r = W.RACES[p.heat.k]; out.race = { name: r.name, start: p.heat.at, i: q.i, of: r.p.length, gold: r.medal[0] }; }
        else if (T.event) out.event = W.EVENTS[T.event.k][0];
        return out;
    }
    return {
        did, cardOf, liveOf, heard, counted, addXp, beaten, take, joined, boards,
        tick(T, now, dt) { runStep(T, now, dt); if (T.beat % 6 === 0) { eventStep(T, now); for (const p of T.players.values()) jobStep(T, p, now); if (T.heats) { T.heats = T.heats.filter(H => { if (now - H.at > 8 * 60_000) for (const q of [...H.who.values()]) quitRace(T, q.p); return H.who.size > 0 || now < H.at; }); if (T.heat && !T.heats.includes(T.heat)) T.heat = null; } } },
        bots: T => (T.run ? [...T.run.bots.values()] : []), bot: (T, id) => T.run?.bots.get(id) ?? null,
        inRun: (a, b) => Boolean(a.run && b.run && !a.out && !b.out && a.team !== b.team), left(T, p) { quitRun(T, p); quitRace(T, p); },
        chest(T, p, i) { const R = T.run; if (!R || R.opened.has(i)) { send(p, { t: "toast", text: "Somebody got here first." }); return; } R.opened.add(i); const k = pickOne(BOT_GUNS.concat("sword", "boomer")), lv = 3 + (Math.random() < 0.45) + (Math.random() < 0.18) + (Math.random() < 0.04); p.kit.gear[k] = Math.max(lv, p.kit.gear[k] ?? 0); give(T, p, { wood: 30, bandage: 2, potion: 1 }, "chest", { chest: i }); send(p, { t: "bag", bag: bagView(p.kit), gun: k, lv: p.kit.gear[k] }); emit(T, { e: "chest", i, id: p.id }, p); },
        hello(T, p) { p.xp = levelRow(p.id); p.lv = p.xp.l; person(T, p.id).name = p.name; return { xp: p.xp.x, goals: goalView(T, p), run: runView(T.run), runloot: T.run?.st === "play" ? T.run.loot.filter(Boolean) : [], event: eventView(T), boards: boards(T, p), likes: Object.fromEntries(Object.entries(T.plots).map(([s, P]) => [s, P.likes ?? 0])), decor: Object.fromEntries(Object.entries(T.plots).filter(([, P]) => P.decor?.length).map(([s, P]) => [s, P.decor])) }; },
        startEvent, stopEvent, startRun, islander, feet, still: A.idle, walking: A.move
    };
}
void homeAt; void placeAt; void SHOP;
