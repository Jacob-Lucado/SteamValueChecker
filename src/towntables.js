// Table games in Hometown: pool, bowling, darts, four in a row and checkers. The server keeps the score and works out
// every shot; the browser plays the same shot back. A table forgets its game when everybody's left it.
import * as R from "../public/town/tablegames.js";
import { tables, placedTables } from "../public/town/tablelist.js";
const day = () => new Date().toISOString().slice(0, 10), clamp = (v, a, b) => Math.min(b, Math.max(a, Number.isFinite(v) ? v : 0)), HOUSE = ["The house", "Old Rusty", "Lucky Lou", "Slow Sally", "Mister Pickles"], r4 = v => Math.round(v * 1e4) / 1e4;

export function makeTables({ emit, send, person, addCredits, progress = () => {}, onWin = () => {}, placed = () => [], rand = Math.random }) {
    const ALL = new Map(tables().map(t => [t.id, t])), tableOf = (T, id) => ALL.get(id) ?? (String(id).startsWith("e:") ? placedTables(placed(T).filter(e => `e:${e[0]}` === id))[0] : undefined), games = T => (T.tables ??= new Map()), at = (T, id) => games(T).get(id), seatOf = (g, id) => g.seats.findIndex(s => s?.id === id), mine = (T, p) => { for (const g of games(T).values()) if (seatOf(g, p.id) >= 0) return g; return null; };
    const packed = g => (g.k === "pool" ? { B: g.G.B.map(b => b && [r4(b[0]), r4(b[1])]), of: g.G.of, hand: g.G.hand, broke: g.G.broke } : g.k === "darts" ? { left: g.G.left, thrown: g.G.thrown } : g.G);
    const view = g => ({ id: g.id, k: g.k, st: g.st, turn: g.turn, seats: g.seats.map(s => s && { id: s.id, name: s.name, bot: s.bot, on: !s.out }), G: packed(g), win: g.win, solo: g.solo, dl: g.dl, why: g.why ?? null }), show = (T, g) => emit(T, { e: "table", v: view(g) });
    const fresh = (g, n) => ({ pool: () => R.newPool(rand), bowl: () => R.newBowl(n), darts: () => R.newDarts(n), four: R.newFour, checkers: R.newCheckers })[g.k](), alive = g => g.seats.map((s, i) => (s && !s.out ? i : -1)).filter(i => i >= 0), humans = g => g.seats.filter(s => s && !s.bot && !s.out);
    const mayGo = (g, now) => { g.dl = now + R.GAMES[g.k].turn; g.think = now + 900 + rand() * 900; };
    function begin(T, g, now = Date.now()) { g.seats = g.seats.filter(Boolean); g.st = "play"; g.win = null; g.why = null; g.G = fresh(g, g.seats.length); g.round = (g.round ?? -1) + 1; g.turn = g.seats.length ? g.round % g.seats.length : 0; if (g.k === "bowl" || g.k === "darts") g.turn = 0; g.busy = 0; g.missed = 0; mayGo(g, now); show(T, g); }
    function pay(T, s, vsHouse) {
        const p = T.players.get(s.id); if (!p) return; const P = person(T, p.id), d = day(); if (P.games?.day !== d) P.games = { day: d, n: 0 }; P.gameWins = (P.gameWins ?? 0) + 1; T.dirty = true; onWin(T, p, s.k); progress(T, p, "tables");
        if (P.games.n < R.PAY.most) { P.games.n++; const n = vsHouse ? R.PAY.house : R.PAY.person; addCredits(p.id, n); send(p, { t: "toast", text: `You won. +${n} credits.`, credits: true }); }
    }
    function over(T, g, win, why = null) { g.st = "done"; g.win = win; g.why = why; g.dl = Date.now() + 40_000; show(T, g); if (win === null || g.solo) return; const s = g.seats[win], names = g.seats.filter(x => x !== s).map(x => x?.name).filter(Boolean); if (s && !s.bot) pay(T, { ...s, k: g.k }, g.seats.every(x => x === s || !x || x.bot)); if (s && names.length) emit(T, { e: "say", text: `${s.name} beat ${names.join(" and ")} at ${R.GAMES[g.k].name.toLowerCase()}` }); }
    const next = (T, g, wait = 0) => { const L = alive(g), i = L.findIndex(k => k > g.turn); g.turn = L[i < 0 ? 0 : i] ?? 0; mayGo(g, Date.now() + wait); };
    /** Somebody gets up. The rest play on when there are enough of them. */
    function leave(T, p, g = mine(T, p)) {
        if (!g) return; const i = seatOf(g, p.id), was = g.turn === i; if (g.st === "play") { g.seats[i].out = true; if (!humans(g).length) { games(T).delete(g.id); return emit(T, { e: "tablegone", id: g.id }); } const L = alive(g); if (L.length < 2 && !g.solo) return over(T, g, L[0] ?? null, `${p.name} left`); if (was) next(T, g); }
        else { g.seats.splice(i, 1); if (!humans(g).length) { games(T).delete(g.id); return emit(T, { e: "tablegone", id: g.id }); } if (g.st === "done") g.why = `${p.name} left`; }
        show(T, g);
    }
    const shot = (T, g, s) => emit(T, { e: "tableshot", id: g.id, who: g.turn, ...s });

    /** One go, from a person or the house. Returns false when it isn't allowed. */
    function go(T, g, d) {
        const now = Date.now(), who = g.turn, s = g.G, name = g.seats[who].name; g.missed = 0;
        if (g.k === "pool") {
            if (d.at) { const x = clamp(d.at[0], -R.POOL.x, R.POOL.x), z = clamp(d.at[1], -R.POOL.z, R.POOL.z); if (s.hand && R.freeSpot(s.B, x, z) && (s.broke || x <= -0.55)) s.B[0] = [x, z]; } if (!s.B[0]) s.B[0] = R.backOn(s.B);
            const dx = Number(d.dx), dz = Number(d.dz); if (!Number.isFinite(dx) || !Number.isFinite(dz) || dx * dx + dz * dz < 1e-6) return false; const q = { dx, dz, power: clamp(d.power, 0.03, 1), spin: clamp(d.spin, -1, 1) }, from = s.B.map(b => b && b.slice()), r = R.poolSim(s.B, q), z = R.poolRule(s, who, r); shot(T, g, { from, q, say: z.say ? `${name}: ${z.say}` : "", foul: Boolean(z.foul) }); const ms = r.t * 1000 + 700; g.busy = now + ms;
            if (z.win !== null) { g.st = "done"; g.dl = now + ms + 40_000; g.after = () => over(T, g, z.win, z.say); } else { if (!z.keep) next(T, g, ms); else mayGo(g, now + ms); g.after = () => show(T, g); } return true;
        }
        if (g.k === "bowl") {
            const q = { x: clamp(d.x, -0.42, 0.42), aim: clamp(d.aim, -1.2, 1.2), power: clamp(d.power, 0, 1), hook: clamp(d.hook, -1, 1) }, R_ = s.rolls[who], up = s.up.slice(), r = R.bowlSim(up, q), last = () => s.rolls[who].length === R.LANE.frames; if (!R_.length || (R.frameDone(R_.at(-1), last()) && !last())) R_.push([]); const F = R_.at(-1); F.push(r.n); s.up = r.up; const done = R.frameDone(F, last()), left = r.up.filter(Boolean).length, strike = r.n === 10 && up.every(Boolean), say = strike ? "Strike!" : !left && F.length > 1 ? "Spare!" : r.gut && !r.n ? "Gutter ball" : `${r.n} down`; shot(T, g, { up, q, say, n: r.n, big: strike || !left }); const ms = r.t * 1000 + 1700; g.busy = now + ms; if (done || !left) s.up = Array(10).fill(true);
            if (done) { const L = alive(g); if (L.every(i => s.rolls[i].length === R.LANE.frames && R.frameDone(s.rolls[i].at(-1), true))) { const sums = s.rolls.map((x, i) => (g.seats[i].out ? -1 : R.bowlTotal(x))), top = Math.max(...sums), win = sums.filter(v => v === top).length > 1 ? null : sums.indexOf(top); g.st = "done"; g.dl = now + ms + 40_000; g.after = () => over(T, g, win, win === null ? `A tie at ${top}` : `${g.seats[win].name}: ${top}`); for (const i of L) if (sums[i] >= 100) onWin(T, T.players.get(g.seats[i].id), "bowl100"); return true; } next(T, g, ms); } else mayGo(g, now + ms); g.after = () => show(T, g); return true;
        }
        if (g.k === "darts") {
            const x = clamp(d.x, -0.4, 0.4), y = clamp(d.y, -0.4, 0.4), hit = R.dartAt(x, y); if (!s.thrown.length) s.from = s.left[who]; s.thrown.push([r4(x), r4(y), hit.n]); const left = s.left[who] - hit.n, bust = left < 0; if (!bust) s.left[who] = left; shot(T, g, { x: r4(x), y: r4(y), say: bust ? "Too many. That turn doesn't count" : hit.name, n: hit.n, big: hit.n >= 50 }); g.busy = now + 900; if (hit.n === 50) onWin(T, T.players.get(g.seats[who].id), "bull");
            if (left === 0) { g.st = "done"; g.dl = now + 41_000; g.after = () => over(T, g, who, `${name} checked out`); return true; } if (bust) s.left[who] = s.from; if (bust || s.thrown.length >= 3) { g.busy = now + 2100; next(T, g, 2100); g.after = () => { s.thrown = []; show(T, g); }; } else { mayGo(g, now + 900); g.after = () => show(T, g); } return true;
        }
        if (g.k === "four") { const x = Math.floor(Number(d.x)); if (!(x >= 0 && x < 7) || s.C[x].length >= 6) return false; s.C[x].push(who); shot(T, g, { x, y: s.C[x].length - 1 }); g.busy = now + 650; const w = R.fourWin(s.C); if (w) { s.L = w.L; g.st = "done"; g.dl = now + 41_000; g.after = () => over(T, g, w.who, w.who === null ? "The board's full" : null); return true; } next(T, g, 650); g.after = () => show(T, g); return true; }
        const m = R.checkMoves(s.S, who, s.chain).find(q => q.from === Number(d.from) && q.to === Number(d.to)); if (!m) return false; const { again } = R.checkDo(s.S, m, who); s.still = m.over === null ? s.still + 1 : 0; s.chain = again ? m.to : null; shot(T, g, { from: m.from, to: m.to, over: m.over }); g.busy = now + 420; const you = again ? who : 1 - who;
        if (!again && !R.checkMoves(s.S, you).length) { g.st = "done"; g.dl = now + 41_000; g.after = () => over(T, g, who, "Nothing left to move"); return true; } if (s.still >= 60) { g.st = "done"; g.after = () => over(T, g, null, "Nobody's getting anywhere. It's a draw"); return true; } if (again) mayGo(g, now + 420); else next(T, g, 420); g.after = () => show(T, g); return true;
    }
    function house(T, g) {
        const s = g.G, who = g.turn, skill = g.seats[who].skill; if (g.k === "pool") return go(T, g, R.poolBot(s, who, skill, rand)); if (g.k === "bowl") { const x = (rand() - 0.5) * 0.2, up = R.PINS.filter((_, i) => s.up[i]), mid = up.reduce((a, q) => a + q[0], 0) / (up.length || 1), all = up.length === 10; return go(T, g, { x, aim: (all ? 0.09 : mid) - x + (rand() + rand() - 1) * (1.2 - skill) * 0.42, power: 0.5 + rand() * 0.35, hook: 0 }); }
        if (g.k === "darts") { const [x, y] = R.dartBot(s.left[who], skill, rand); return go(T, g, { x, y }); } if (g.k === "four") return go(T, g, { x: rand() > 0.55 + skill * 0.5 ? [0, 1, 2, 3, 4, 5, 6].filter(x => s.C[x].length < 6)[Math.floor(rand() * 7) % s.C.filter(c => c.length < 6).length] : R.fourBot(s.C, who, 4, rand) }); return go(T, g, R.checkBot(s.S, who, s.chain, 3 + Math.round(skill * 2), rand) ?? {});
    }
    /** Runs every tick: finished shots, the house's turn, people who wandered off or fell asleep. */
    function step(T, now) {
        if (!T.tables?.size) return; for (const g of [...T.tables.values()]) {
            const t = tableOf(T, g.id); if (!t) { games(T).delete(g.id); emit(T, { e: "tablegone", id: g.id }); continue; } for (const s of [...g.seats]) if (s && !s.bot && !s.out) { const p = T.players.get(s.id); if (!p || p.dim || p.run || Math.hypot(p.x - t.x, p.z - t.z) > 22) leave(T, p ?? { id: s.id, name: s.name }, g); } if (!T.tables.has(g.id)) continue;
            if (g.busy) { if (now < g.busy) continue; g.busy = 0; const f = g.after; g.after = null; f?.(); continue; } if (g.st === "done") { if (now > g.dl) { T.tables.delete(g.id); emit(T, { e: "tablegone", id: g.id }); } continue; } if (g.st === "wait" && g.call && now > g.call && g.seats[0]) { g.call = 0; emit(T, { e: "say", text: `${g.seats[0].name} wants a game of ${R.GAMES[g.k].name.toLowerCase()}. Come and join` }); } if (g.st !== "play") continue;
            const s = g.seats[g.turn]; if (!s || s.out) { next(T, g); show(T, g); continue; } if (s.bot) { if (now > g.think && !house(T, g)) { next(T, g); show(T, g); } continue; }
            if (now > g.dl) { if (g.solo) { mayGo(g, now); continue; } s.slow = (s.slow ?? 0) + 1; if (s.slow >= 2) { const p = T.players.get(s.id); if (p) { send(p, { t: "toast", text: "You ran out of time twice, so you're up from the table." }); send(p, { t: "tableup" }); } leave(T, p ?? { id: s.id, name: s.name }, g); continue; } if (g.k === "pool") { g.G.hand = true; next(T, g); show(T, g); } else { s.skill = 0.1; house(T, g); } }
        }
    }
    function act(T, p, d) {
        const now = Date.now(), have = mine(T, p); if (d.do === "leave") return leave(T, p);
        if (d.do === "sit") {
            const t = tableOf(T, String(d.id)); if (!t || p.dead || p.dim === 2 || p.run || Math.hypot(p.x - t.x, p.z - t.z) > 9) return; if (have) { if (have.id === t.id) return send(p, { t: "tablesit", v: view(have) }); leave(T, p, have); } let g = at(T, t.id); if (g && g.st !== "wait") return send(p, { t: "toast", text: "There's a game going. You can watch, or wait for the next one." }); if (!g) games(T).set(t.id, g = { id: t.id, k: t.k, st: "wait", seats: [], turn: 0, win: null, G: null }); if (g.seats.length >= R.GAMES[g.k].seats) return; g.G ??= fresh(g, 2); g.seats.push({ id: p.id, name: p.name, bot: false }); send(p, { t: "tablesit", v: view(g) });
            if (g.seats.length === R.GAMES[g.k].seats) return begin(T, g, now); show(T, g); g.call = now + 5000; return;
        }
        const g = have; if (!g) return; const i = seatOf(g, p.id);
        if (d.do === "start" && g.st === "wait") { if (d.house) { if (g.seats.length < R.GAMES[g.k].seats) g.seats.push({ id: `house${g.seats.length}`, name: HOUSE[Math.floor(rand() * HOUSE.length)], bot: true, skill: clamp(Number(d.skill ?? 0.6), 0.1, 1) }); } g.solo = g.seats.length === 1; return begin(T, g, now); }
        if (d.do === "again" && g.st === "done" && !g.busy) { const n = g.seats.filter(s => s && !s.out).length; g.seats = g.seats.filter(s => s && !s.out); if (n < 2 && !g.solo) { g.st = "wait"; g.win = null; g.why = null; g.G = fresh(g, 2); return show(T, g); } return begin(T, g, now); }
        if (d.do === "go" && g.st === "play" && !g.busy && g.turn === i) { g.seats[i].slow = 0; if (!go(T, g, d)) send(p, { t: "tableno" }); return; }
        if (d.do === "aim" && g.st === "play" && g.turn === i && !g.busy) { const L = (Array.isArray(d.v) ? d.v : []).slice(0, 5).map(Number); if (L.length && L.every(Number.isFinite)) emit(T, { e: "tableaim", id: g.id, v: L.map(r4) }, p); }
    }
    return { act, step, leave, playing: (T, p) => Boolean(mine(T, p)), hello: T => [...games(T).values()].map(view), ALL, view };
}
