// Pool for Game Night Arcade: 8-ball, 9-ball and 10-ball. The server is the table: each shot is simulated here once
// (so every player sees the same thing), the frames are sent out for everyone to replay, and the rules decide whose turn
// it is next. A bot opponent picks its shots by trying a handful in the same simulation.

export const TABLE = { L: 1000, W: 500, R: 11.5 };
const { L, W, R } = TABLE;
const POCKETS = [[0, 0, 30], [L / 2, -4, 24], [L, 0, 30], [0, W, 30], [L / 2, W + 4, 24], [L, W, 30]]; // x, y, capture radius
// Units: the table is 1000 long (about 100 inches), so one unit is about 2.5 mm and gravity is about 3860 units/s².
const G = 3860;
const MU_SLIDE = 0.2;       // cloth friction while a ball skids
const MU_ROLL = 0.038;      // rolling resistance once it rolls (much gentler)
const CUSHION = 0.76;       // bounce off a rail
const BALL_E = 0.95;        // ball-to-ball bounce
const MAX_SPEED = 3100;     // a full-power shot (about 8 m/s)
const DT = 1 / 480;
const FPS = 30;
export const SHOT_MS = 45_000;
export const VARIANTS = {
    pool8: { name: "8-Ball Pool", balls: 15, win: 8 },
    pool9: { name: "9-Ball Pool", balls: 9, win: 9 },
    pool10: { name: "10-Ball Pool", balls: 10, win: 10 }
};
const FOOT = [L * 0.74, W / 2], HEAD_X = L * 0.25;
const solid = n => n >= 1 && n <= 7, stripe = n => n >= 9 && n <= 15;

/** The rack for a variant: cue ball in the kitchen, object balls racked at the foot spot. */
export function rack(variant, rand = Math.random) {
    const d = R * 2 + 0.3, rowX = i => FOOT[0] + i * d * Math.sqrt(3) / 2;
    const spot = (i, j, rowLen) => [rowX(i), FOOT[1] + (j - (rowLen - 1) / 2) * d];
    let layout;
    if (variant === "pool8") {
        // triangle: 8 in the middle, a solid and a stripe in the back corners, the rest mixed
        const rest = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
        for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
        const pos = []; for (let i = 0; i < 5; i++) for (let j = 0; j <= i; j++) pos.push([i, j, i + 1]);
        const slots = new Array(15).fill(0);
        slots[4] = 8; // row 2, middle
        const cornerS = rest.findIndex(solid), s = rest.splice(cornerS, 1)[0];
        const cornerT = rest.findIndex(stripe), t = rest.splice(cornerT, 1)[0];
        slots[10] = s; slots[14] = t;
        let k = 0; for (let i = 0; i < 15; i++) if (!slots[i]) slots[i] = rest[k++];
        layout = pos.map(([i, j, n], idx) => [slots[idx], ...spot(i, j, n)]);
    } else if (variant === "pool9") {
        // diamond: 1 at the front, 9 in the middle
        const rows = [1, 2, 3, 2, 1], nums = [2, 3, 4, 5, 6, 7, 8];
        for (let i = nums.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [nums[i], nums[j]] = [nums[j], nums[i]]; }
        layout = []; let k = 0;
        rows.forEach((len, i) => { for (let j = 0; j < len; j++) { const n = i === 0 ? 1 : i === 2 && j === 1 ? 9 : nums[k++]; layout.push([n, ...spot(i, j, len)]); } });
    } else {
        // triangle of 10: 1 at the front, 10 in the middle of the third row
        const nums = [2, 3, 4, 5, 6, 7, 8, 9];
        for (let i = nums.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [nums[i], nums[j]] = [nums[j], nums[i]]; }
        layout = []; let k = 0;
        for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++) { const n = i === 0 ? 1 : i === 2 && j === 1 ? 10 : nums[k++]; layout.push([n, ...spot(i, j, i + 1)]); }
    }
    return [{ n: 0, x: L * 0.22, y: W / 2, in: false }, ...layout.map(([n, x, y]) => ({ n, x: x + (rand() - 0.5) * 0.2, y: y + (rand() - 0.5) * 0.2, in: false }))];
}

/** Simulates one shot. Returns the balls at rest, what happened, and frames for the replay. */
export function simulate(balls, { angle, power, spin = 0 }, { frames: keep = true } = {}) {
    // Each ball has a velocity (v) and the velocity its spin would roll it at (s, "roll"). While they differ the ball skids
    // and cloth friction pulls them together (the spin changes 2.5 times as fast as the speed, as for a solid sphere);
    // once they match it rolls and only rolling resistance slows it. Follow and draw fall out of this on their own.
    const b = balls.map(x => ({ ...x, vx: 0, vy: 0, sx: 0, sy: 0 }));
    const cue = b.find(x => x.n === 0);
    const p = Math.max(0.02, Math.min(1, power));
    const speed = MAX_SPEED * Math.pow(p, 1.35);
    const dx0 = Math.cos(angle), dy0 = Math.sin(angle);
    const sp = Math.max(-1, Math.min(1, Number(spin) || 0));
    cue.vx = dx0 * speed; cue.vy = dy0 * speed;
    cue.sx = dx0 * speed * sp * 1.6; cue.sy = dy0 * speed * sp * 1.6; // top spin rolls it forward, back spin backward
    const ev = { first: null, pocketed: [], scratch: false, railAfter: false, cueRail: false };
    const frames = [], sounds = [];
    // what everyone should hear, and when (seconds into the shot): the strike, clacks, cushions and pockets
    const hear = (k, v = 0) => { if (keep && sounds.length < 160) sounds.push([Math.round(t * 1000) / 1000, k, Math.round(v)]); };
    let t = 0;
    hear("c", speed);
    const snap = () => { const f = []; for (const x of b) if (!x.in) f.push(x.n, Math.round(x.x * 10) / 10, Math.round(x.y * 10) / 10); frames.push(f); };
    if (keep) snap();
    let nextFrame = 1 / FPS;
    const near = (x, y) => POCKETS.some(([px, py, pr]) => Math.hypot(x - px, y - py) < pr + 6);
    const slideDv = MU_SLIDE * G * DT, rollDv = MU_ROLL * G * DT;
    for (let step = 0; step < 20 / DT; step++) {
        t += DT;
        let moving = false;
        for (const x of b) {
            if (x.in) continue;
            const ux = x.vx - x.sx, uy = x.vy - x.sy, u = Math.hypot(ux, uy); // how fast the ball skids over the cloth
            const v = Math.hypot(x.vx, x.vy);
            if (v < 1.5 && u < 1.5) { x.vx = x.vy = x.sx = x.sy = 0; continue; }
            moving = true;
            if (u > 3.5 * slideDv) {
                // skidding: friction slows the ball along the slip and spins it up the other way
                x.vx -= (ux / u) * slideDv; x.vy -= (uy / u) * slideDv;
                x.sx += (ux / u) * slideDv * 2.5; x.sy += (uy / u) * slideDv * 2.5;
            } else {
                // rolling: speed and spin match and fade together
                x.sx = x.vx; x.sy = x.vy;
                const dv = Math.min(v, rollDv);
                if (v > 0) { x.vx -= (x.vx / v) * dv; x.vy -= (x.vy / v) * dv; }
                x.sx = x.vx; x.sy = x.vy;
            }
            x.x += x.vx * DT; x.y += x.vy * DT;
            // pockets
            for (const [px, py, pr] of POCKETS) if (Math.hypot(x.x - px, x.y - py) < pr) { hear("p", v); x.in = true; x.vx = x.vy = x.sx = x.sy = 0; ev.pocketed.push(x.n); if (x.n === 0) ev.scratch = true; break; }
            if (x.in) continue;
            // rails (left open at the pocket mouths): the bounce takes some speed, and the rail scrubs some spin
            if (!near(x.x, x.y)) {
                let hit = false;
                if (x.x < R) { x.x = R; x.vx = -x.vx * CUSHION; x.sx = -x.sx * 0.5; x.sy *= 0.85; hit = true; }
                if (x.x > L - R) { x.x = L - R; x.vx = -x.vx * CUSHION; x.sx = -x.sx * 0.5; x.sy *= 0.85; hit = true; }
                if (x.y < R) { x.y = R; x.vy = -x.vy * CUSHION; x.sy = -x.sy * 0.5; x.sx *= 0.85; hit = true; }
                if (x.y > W - R) { x.y = W - R; x.vy = -x.vy * CUSHION; x.sy = -x.sy * 0.5; x.sx *= 0.85; hit = true; }
                if (hit && v > 40) hear("r", v);
                if (hit && ev.first !== null) ev.railAfter = true;
                if (hit && x.n === 0) ev.cueRail = true;
            } else if (x.x < -20 || x.x > L + 20 || x.y < -20 || x.y > W + 20) { x.in = true; ev.pocketed.push(x.n); if (x.n === 0) ev.scratch = true; }
        }
        // ball against ball: equal masses swap the speed along the line between them; spin stays with each ball
        for (let i = 0; i < b.length; i++) {
            const pb = b[i]; if (pb.in) continue;
            for (let j = i + 1; j < b.length; j++) {
                const q = b[j]; if (q.in) continue;
                const dx = q.x - pb.x, dy = q.y - pb.y, d2 = dx * dx + dy * dy;
                if (d2 >= 4 * R * R || d2 === 0) continue;
                const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
                const rel = (pb.vx - q.vx) * nx + (pb.vy - q.vy) * ny;
                const overlap = 2 * R - d;
                pb.x -= nx * overlap / 2; pb.y -= ny * overlap / 2; q.x += nx * overlap / 2; q.y += ny * overlap / 2;
                if (rel <= 0) continue;
                const imp = rel * (1 + BALL_E) / 2;
                if (rel > 15) hear("b", rel);
                pb.vx -= imp * nx; pb.vy -= imp * ny; q.vx += imp * nx; q.vy += imp * ny;
                if (ev.first === null && (pb.n === 0 || q.n === 0)) ev.first = pb.n === 0 ? q.n : pb.n;
            }
        }
        if (keep && t >= nextFrame) { snap(); nextFrame += 1 / FPS; }
        if (!moving && step > 10) break;
    }
    if (keep) snap();
    return { balls: b.map(({ vx, vy, sx, sy, ...x }) => x), ev, frames, sounds };
}

/** A new game between two players. */
export function newPool(variant, players, { rand = Math.random, now = Date.now() } = {}) {
    if (!VARIANTS[variant]) throw new Error("unknown variant");
    return {
        variant, players: players.slice(0, 2).map(p => ({ id: p.id, name: p.name, avatar: p.avatar ?? null, bot: Boolean(p.bot), skill: p.skill ?? 0.5, group: null, fouls: 0 })),
        balls: rack(variant, rand), turn: Math.floor(rand() * 2), inHand: "kitchen", breakShot: true, shot: 0, anim: null, animUntil: now, deadline: now + SHOT_MS,
        msg: "Break!", winner: null, over: false, botAt: 0, log: []
    };
}

const onTable = g => g.balls.filter(b => !b.in && b.n !== 0);
const lowest = g => Math.min(...onTable(g).map(b => b.n));
/** The balls this player may hit first. */
export function targets(g, seat) {
    const p = g.players[seat];
    if (g.variant !== "pool8") return [lowest(g)];
    const mine = onTable(g).filter(b => (p.group === "solids" ? solid(b.n) : p.group === "stripes" ? stripe(b.n) : b.n !== 8)).map(b => b.n);
    return mine.length ? mine : [8];
}
const fits = (g, x, y, kitchen) => x >= R && x <= (kitchen ? HEAD_X : L - R) && y >= R && y <= W - R && !g.balls.some(b => !b.in && b.n !== 0 && Math.hypot(b.x - x, b.y - y) < 2 * R + 0.5)
    && !POCKETS.some(([px, py, pr]) => Math.hypot(x - px, y - py) < pr + R);

/** A shot from the player whose turn it is: { angle, power 0..1, spin -1..1, and x,y when they have ball in hand }. */
export function shoot(g, id, m, { now = Date.now(), rand = Math.random } = {}) {
    if (g.over) return "The game is over.";
    const seat = g.players.findIndex(p => p.id === id);
    if (seat !== g.turn) return "It's not your turn.";
    if (now < g.animUntil) return "Wait for the balls to stop.";
    const angle = Number(m?.angle), power = Number(m?.power);
    if (!Number.isFinite(angle) || !(power > 0 && power <= 1)) return "Aim, then pick a power.";
    const cue = g.balls[0];
    if (g.inHand) {
        const x = Number(m.x), y = Number(m.y);
        if (Number.isFinite(x) && Number.isFinite(y)) {
            if (!fits(g, x, y, g.inHand === "kitchen")) return g.inHand === "kitchen" ? "Place the cue ball behind the line, clear of the other balls." : "Place the cue ball on the table, clear of the other balls.";
            Object.assign(cue, { x, y, in: false });
        } else if (cue.in) return "Place the cue ball first.";
    }
    const before = { turn: g.turn, groups: g.players.map(p => p.group) };
    const r = simulate(g.balls, { angle, power, spin: m.spin });
    g.balls = r.balls; g.shot++;
    g.anim = { shot: g.shot, frames: r.frames, sounds: r.sounds, at: now };
    g.animUntil = now + (r.frames.length / FPS) * 1000 + 300;
    judge(g, r.ev, before, rand);
    g.deadline = g.animUntil + SHOT_MS;
    return null;
}

function spotBall(g, n) {
    const b = g.balls.find(x => x.n === n);
    let x = FOOT[0];
    while (!fits(g, x, FOOT[1], false) && x < L - R) x += 2 * R;
    Object.assign(b, { x, y: FOOT[1], in: false });
}

/** The rules: fouls, whose turn it is, who won. */
function judge(g, ev, before, rand) {
    const seat = g.turn, me = g.players[seat], them = g.players[1 - seat];
    const wasBreak = g.breakShot; g.breakShot = false;
    const potted = ev.pocketed.filter(n => n !== 0);
    let foul = null;
    if (ev.scratch) foul = "Scratch";
    else if (ev.first === null) foul = "Didn't hit a ball";
    g.inHand = null;
    const V = VARIANTS[g.variant];
    if (g.variant === "pool8") {
        // what counted as "your group" when the shot started, and whether you'd already cleared it
        const ownBefore = before.groups[seat] ? (before.groups[seat] === "solids" ? solid : stripe) : null;
        const clearedBefore = ownBefore ? g.balls.filter(b => ownBefore(b.n)).every(b => b.in && !potted.includes(b.n)) : false;
        const legalFirst = n => wasBreak || (ownBefore ? (clearedBefore ? n === 8 : ownBefore(n)) : n !== 8);
        if (!foul && !legalFirst(ev.first)) foul = `Hit the ${ev.first === 8 ? "8" : ownBefore && !ownBefore(ev.first) ? "other group's ball" : "wrong ball"} first`;
        if (!foul && !wasBreak && !potted.length && !ev.railAfter) foul = "No rail after contact";
        if (potted.includes(8)) {
            if (wasBreak && !foul) { spotBall(g, 8); g.msg = "The 8 went down on the break. It's back on the spot."; }
            else if (!foul && clearedBefore) return win(g, seat, `${me.name} sinks the 8!`);
            else return win(g, 1 - seat, foul ? `${me.name} sank the 8 on a foul (${foul.toLowerCase()})` : `${me.name} sank the 8 too early`);
        }
        // groups are decided by the first legal pot on an open table
        if (!foul && !me.group && !wasBreak) {
            const s = potted.filter(solid), t = potted.filter(stripe);
            if (s.length || t.length) {
                const first = potted.find(n => solid(n) || stripe(n));
                me.group = solid(first) ? "solids" : "stripes"; them.group = me.group === "solids" ? "stripes" : "solids";
                g.msg = `${me.name} is ${me.group}.`;
            }
        }
        const ownNow = me.group ? (me.group === "solids" ? solid : stripe) : null;
        const keep = !foul && potted.length > 0 && (wasBreak || !ownNow || potted.some(ownNow));
        return next(g, keep, foul, me, them);
    }
    // 9-ball and 10-ball: hit the lowest ball first; the money ball wins whenever it drops on a legal shot
    const low = Math.min(...g.balls.filter(b => b.n !== 0 && (!b.in || potted.includes(b.n))).map(b => b.n));
    if (!foul && ev.first !== low) foul = `Hit the ${ev.first} first (the ${low} was the lowest)`;
    if (!foul && !wasBreak && !potted.length && !ev.railAfter) foul = "No rail after contact";
    if (potted.includes(V.win)) {
        if (!foul) return win(g, seat, `${me.name} sinks the ${V.win}!`);
        spotBall(g, V.win);
    }
    return next(g, !foul && potted.length > 0, foul, me, them);
}
function next(g, keep, foul, me, them) {
    if (foul) {
        me.fouls++;
        g.turn = 1 - g.turn; g.inHand = "anywhere";
        const cue = g.balls[0]; if (cue.in) { cue.in = false; cue.x = L * 0.25; cue.y = W / 2; }
        g.msg = `Foul: ${foul}. ${them.name} has ball in hand.`;
    } else if (keep) { g.msg = `${me.name} keeps shooting.`; }
    else { g.turn = 1 - g.turn; g.msg = `${them.name}'s turn.`; }
    g.log.push(g.msg); if (g.log.length > 6) g.log.shift();
}
function win(g, seat, text) {
    g.winner = g.players[seat].id; g.over = true; g.msg = text;
    g.log.push(text);
}

/** The bot looks for a shot: aim at each target ball into each pocket, try it, keep the best. */
export function botShot(g, { rand = Math.random } = {}) {
    const seat = g.turn, p = g.players[seat];
    const want = targets(g, seat);
    const cue0 = g.balls[0];
    const cands = [];
    const place = g.inHand ? (target, pocket) => {
        // stand behind the ghost ball, along the line to the pocket
        const dx = pocket[0] - target.x, dy = pocket[1] - target.y, d = Math.hypot(dx, dy);
        for (const back of [140, 90, 200, 60]) { const x = target.x - dx / d * (2 * R + back), y = target.y - dy / d * (2 * R + back); if (fits(g, x, y, g.inHand === "kitchen")) return [x, y]; }
        return null;
    } : null;
    for (const n of want) {
        const tb = g.balls.find(b => b.n === n && !b.in); if (!tb) continue;
        for (const pk of POCKETS) {
            let cx = cue0.x, cy = cue0.y;
            if (place) { const at = place(tb, pk); if (!at) continue; [cx, cy] = at; }
            const dx = pk[0] - tb.x, dy = pk[1] - tb.y, d = Math.hypot(dx, dy);
            const gx = tb.x - dx / d * 2 * R, gy = tb.y - dy / d * 2 * R;
            const a = Math.atan2(gy - cy, gx - cx);
            const cut = Math.abs(((Math.atan2(dy, dx) - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
            if (cut > 1.25) continue;
            const dist = Math.hypot(gx - cx, gy - cy) + d;
            for (const pw of [0.28, 0.42, 0.62]) cands.push({ angle: a, power: Math.min(1, pw + dist / 4000), x: cx, y: cy, cut });
        }
    }
    if (g.breakShot) cands.unshift({ angle: Math.atan2(FOOT[1] - cue0.y + (rand() - 0.5) * 6, FOOT[0] - cue0.x), power: 0.95 + rand() * 0.05, x: cue0.x, y: cue0.y });
    cands.sort((a, b) => (a.cut ?? 0) - (b.cut ?? 0));
    let best = null, bestScore = -Infinity;
    for (const c of cands.slice(0, 26)) {
        const test = { ...g, balls: g.balls.map(b => ({ ...b })), players: g.players.map(x => ({ ...x })), log: [] };
        if (g.inHand) Object.assign(test.balls[0], { x: c.x, y: c.y, in: false });
        const r = simulate(test.balls, c, { frames: false });
        const potted = r.ev.pocketed.filter(n => n !== 0);
        let sc = 0;
        if (r.ev.scratch) sc -= 60;
        if (r.ev.first === null) sc -= 50; else if (!want.includes(r.ev.first) && !(g.variant !== "pool8")) sc -= 40;
        if (g.variant !== "pool8" && r.ev.first !== want[0]) sc -= 40;
        const winBall = VARIANTS[g.variant].win;
        if (potted.includes(winBall)) sc += want.includes(winBall) || g.variant !== "pool8" ? 200 : -300;
        sc += potted.filter(n => g.variant !== "pool8" || want.includes(n) || (!p.group && n !== 8)).length * 30;
        sc -= potted.filter(n => g.variant === "pool8" && p.group && !want.includes(n) && n !== 8).length * 10;
        sc += rand() * 4;
        if (sc > bestScore) { bestScore = sc; best = c; }
    }
    if (!best) {
        // nothing good: just hit the target ball solidly
        const tb = g.balls.find(b => b.n === want[0] && !b.in) ?? onTable(g)[0];
        let cx = cue0.x, cy = cue0.y;
        if (g.inHand) { for (const [x, y] of [[L * 0.2, W / 2], [L * 0.15, W * 0.3], [L * 0.15, W * 0.7]]) if (fits(g, x, y, g.inHand === "kitchen")) { cx = x; cy = y; break; } }
        best = { angle: Math.atan2(tb.y - cy, tb.x - cx), power: 0.5, x: cx, y: cy };
    }
    // a less skilled bot is a little off
    const wobble = (1 - p.skill) * 0.035 * (rand() - 0.5) * 2;
    return { angle: best.angle + wobble, power: Math.min(1, best.power * (0.94 + rand() * 0.12)), spin: 0, ...(g.inHand ? { x: best.x, y: best.y } : {}) };
}

/** Bots shoot and turn timers run out. Returns true when something changed. */
export function poolStep(g, { now = Date.now(), rand = Math.random, present = () => true } = {}) {
    if (g.over || now < g.animUntil) return false;
    const p = g.players[g.turn];
    if (p.bot) {
        if (!g.botAt) { g.botAt = now + 900 + rand() * 900; return false; }
        if (now < g.botAt) return false;
        g.botAt = 0;
        const m = botShot(g, { rand });
        if (shoot(g, p.id, m, { now, rand })) {
            // the spot it wanted is taken: use the first open one, and hit something from there
            const kitchen = g.inHand === "kitchen", spots = [];
            for (let x = L * 0.06; x < L * (kitchen ? 0.25 : 0.95); x += L * 0.03) for (let y = W * 0.1; y < W * 0.95; y += W * 0.08) if (fits(g, x, y, kitchen)) spots.push([x, y]);
            const [x, y] = spots[Math.floor(rand() * spots.length)] ?? [m.x, m.y], tb = g.balls.find(b => b.n === targets(g, g.turn)[0] && !b.in) ?? onTable(g)[0];
            if (shoot(g, p.id, { angle: Math.atan2(tb.y - y, tb.x - x) || 0, power: 0.6, spin: 0, x, y }, { now, rand })) { g.turn = 1 - g.turn; g.inHand = "anywhere"; g.deadline = now + SHOT_MS; }
        }
        return true;
    }
    if (!present(p.id)) { win(g, 1 - g.turn, `${p.name} left the table.`); return true; }
    if (now >= g.deadline) {
        // out of time counts as a foul
        g.turn = 1 - g.turn; g.inHand = "anywhere"; g.deadline = now + SHOT_MS;
        g.msg = `${p.name} ran out of time. ${g.players[g.turn].name} has ball in hand.`; g.log.push(g.msg);
        return true;
    }
    return false;
}

/** What players see. Frames for the last shot only go to someone who hasn't seen that shot yet. */
export function poolView(g, me, seenShot = -1) {
    const seat = g.players.findIndex(p => p.id === me);
    return {
        variant: g.variant, name: VARIANTS[g.variant].name, balls: g.balls.filter(b => !b.in).map(b => [b.n, Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10]),
        sunk: g.balls.filter(b => b.in && b.n !== 0).map(b => b.n),
        players: g.players.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, bot: p.bot, group: p.group, fouls: p.fouls })),
        turn: g.turn, yourTurn: seat === g.turn && !g.over, inHand: g.inHand, breakShot: g.breakShot, targets: g.over ? [] : targets(g, g.turn),
        shot: g.shot, anim: g.anim && g.anim.shot !== Number(seenShot) ? g.anim : g.anim ? { shot: g.anim.shot, at: g.anim.at, frames: null, sounds: null, length: g.anim.frames.length } : null,
        animUntil: g.animUntil, deadline: g.deadline, msg: g.msg, log: g.log.slice(-4), winner: g.winner, over: g.over, table: TABLE, pockets: POCKETS
    };
}
