// Ice Breakers: everyone starts on the top of four stacked floors of hexagon ice. A tile cracks the moment someone stands on it
// and drops a second later, so every step eats the floor. Fall through and you land on the floor below; fall off the bottom and
// you're out. Last one standing wins.
// The server owns the ice (which tile cracked when) and runs the bots. Each browser runs its own player and says where it is a
// few times a second, plus the tiles it stood on, so everyone sees the same holes open up at the same moment.

import { ARENAS, HOLD, TILE, boardOf } from "../public/activity/icemap.js";

export const ICE_LAYERS = 4, ICE_RADIUS = 7, ICE_SIZE = 1.0, ICE_GAP = 7, ICE_FALL_MS = 1000;
const MELT = 75_000; // after this the floors start going by themselves, faster and faster
const LEAD = 6000, LIMIT = 6 * 60_000, SILENT = 10_000, CROWD = 8, MAX = 12;
const SQ3 = Math.sqrt(3);
const FILLERS = ["Frosty", "Slushie", "Popsicle", "Igloo", "Blizzard", "Snowball", "Flurry", "Icicle", "Penguin", "Yeti"];

/** Axial hex (pointy top) to world x/z, and back. The same maths runs in the browser. */
export const hexToXZ = (q, r) => [ICE_SIZE * SQ3 * (q + r / 2), ICE_SIZE * 1.5 * r];
export function xzToHex(x, z) {
    const qf = (SQ3 / 3 * x - z / 3) / ICE_SIZE, rf = (2 / 3 * z) / ICE_SIZE, sf = -qf - rf;
    let q = Math.round(qf), r = Math.round(rf); const s = Math.round(sf);
    const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - sf);
    if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s;
    return [q, r];
}
export const onBoard = (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r)) <= ICE_RADIUS;
export const layerY = l => -l * ICE_GAP;
const key = (l, q, r) => `${l}:${q}:${r}`;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Start spots: a ring around the middle of the top floor, spread out. */
function spawn(i, n) {
    const a = (i / Math.max(1, n)) * Math.PI * 2, rad = ICE_SIZE * SQ3 * 4.2;
    return [Math.cos(a) * rad, Math.sin(a) * rad];
}

const kindAt = (g, l, q, r) => (l < 0 || l >= ICE_LAYERS ? 0 : boardOf(g.arena, g.seed, ICE_RADIUS)(l, q, r));
const survived = (g, s) => Math.max(0, ((s.outAt ?? Math.min(g.endAt ?? Date.now(), g.limit)) - g.startAt) / 1000);
/** Points: the winner gets the most; everyone else by how long they lasted and how deep they got. */
const iceScore = (g, s) => Math.round(survived(g, s) * 10) + (s.out ? 0 : 1000) + s.layer * 50;

export const iceGame = {
    name: "Ice Breakers", min: 1, max: MAX,
    create(players, { rand, now }) {
        const seats = players.slice(0, MAX).map(p => ({ id: p.id, name: p.name, avatar: p.avatar ?? null, bot: Boolean(p.bot), skill: p.skill ?? 0.55, filler: false }));
        // It's a crowd game: top it up with ice bots so there are always a few others on the floor
        for (let i = 0; seats.length < CROWD; i++) seats.push({ id: `ice:${i}`, name: FILLERS[i % FILLERS.length], avatar: null, bot: true, skill: 0.35 + rand() * 0.5, filler: true });
        const startAt = now + LEAD;
        seats.forEach((s, i) => {
            const [x, z] = spawn(i, seats.length);
            Object.assign(s, { x, y: layerY(0), z, layer: 0, out: false, outAt: null, at: startAt, hue: Math.floor(rand() * 360),
                // bots: where they're heading, how fast, and a little hesitation so they don't all play perfectly
                tx: x, tz: z, speed: s.bot ? 3.6 + s.skill * 2.4 : 0, think: 0, fallT: 0 });
        });
        return { kind: "ice", arena: Math.floor(rand() * ARENAS.length) % ARENAS.length, seed: Math.floor(rand() * 2 ** 31), startAt, limit: startAt + LIMIT, over: false, endAt: null, log: [], seats,
            cracked: {}, // "layer:q:r" -> when it cracked (it drops ICE_FALL_MS later)
            last: startAt };
    },

    /** A tile is solid until a second after it cracked, or longer for the thick ones. */
    solid(g, l, q, r, at) { const c = g.cracked[key(l, q, r)], k = kindAt(g, l, q, r); return k > 0 && (c === undefined || at < c + HOLD[k]); },

    crack(g, l, q, r, at) {
        if (!kindAt(g, l, q, r)) return false;
        const k = key(l, q, r);
        if (g.cracked[k] !== undefined) return false;
        g.cracked[k] = at; return true;
    },

    act(g, id, m, { now }) {
        const s = g.seats.find(x => x.id === id);
        if (!s) return "You're not in this round.";
        if (s.out || g.over || now < g.startAt) return null;
        const x = Number(m.x), y = Number(m.y), z = Number(m.z);
        if ([x, y, z].every(Number.isFinite)) {
            const span = Math.hypot(x - s.x, z - s.z), dt = Math.max(0.05, (now - s.at) / 1000);
            // nobody moves faster than a dive allows (with room for a slow connection)
            if (span <= 14 * dt + 3) { s.x = Math.max(-40, Math.min(40, x)); s.z = Math.max(-40, Math.min(40, z)); }
            s.y = Math.max(layerY(ICE_LAYERS) - 30, Math.min(8, y));
            s.layer = Math.max(s.layer, Math.min(ICE_LAYERS - 1, Math.round(-Math.min(0, s.y) / ICE_GAP)));
        }
        // the tiles they stood on since the last report: only ones near where they are now count
        if (Array.isArray(m.cells)) {
            for (const c of m.cells.slice(0, 16)) {
                const [l, q, r] = Array.isArray(c) ? c.map(Number) : [];
                if (![l, q, r].every(Number.isInteger)) continue;
                const [cx, cz] = hexToXZ(q, r);
                if (Math.hypot(cx - s.x, cz - s.z) <= 4.5) this.crack(g, l, q, r, now);
            }
        }
        s.at = now;
        if (m.type === "ti-out") this.knockOut(g, s, now, ARENAS[g.arena].fell);
        return null;
    },

    knockOut(g, s, now, why) {
        if (s.out) return;
        s.out = true; s.outAt = now;
        const left = g.seats.filter(x => !x.out).length;
        g.log.push(`👋 ${s.name} ${why}. ${left} left.`); if (g.log.length > 6) g.log.shift();
    },

    /** Bots walk tile to tile, always looking for solid ice nearby, and fall when it goes. */
    stepBot(g, s, now, dt, rand) {
        if (s.fallT > 0) { // dropping to the floor below
            s.fallT -= dt; s.y -= dt * ICE_GAP / 0.7;
            if (s.fallT <= 0) {
                const l = s.layer + 1;
                if (l >= ICE_LAYERS) { this.knockOut(g, s, now, ARENAS[g.arena].fell); return; }
                const [q, r] = xzToHex(s.x, s.z);
                if (!this.solid(g, l, q, r, now)) { // nothing to land on: keep falling
                    s.layer = l; s.fallT = 0.7; return;
                }
                s.layer = l; s.y = layerY(l); s.tx = s.x; s.tz = s.z; s.think = 0.3;
            }
            return;
        }
        const l = s.layer;
        // walk toward the target, cracking every tile on the way
        const step = s.speed * dt, d = Math.hypot(s.tx - s.x, s.tz - s.z), ux = d > 0.01 ? (s.tx - s.x) / d : 0, uz = d > 0.01 ? (s.tz - s.z) / d : 0;
        const go = Math.min(step, d), n = Math.max(1, Math.ceil(go / 0.5));
        for (let i = 0; i < n; i++) {
            s.x += ux * go / n; s.z += uz * go / n;
            const [q, r] = xzToHex(s.x, s.z);
            if (s.hop && Math.hypot(s.tx - s.x, s.tz - s.z) > 0.7) continue; // in the air
            if (!this.solid(g, l, q, r, now)) { s.fallT = 0.7; s.hop = false; return; } // the floor went: fall
            this.crack(g, l, q, r, now);
            // a spring: up to the floor above, if there's something to land on
            if (kindAt(g, l, q, r) === TILE.spring && l > 0 && this.solid(g, l - 1, q, r, now)) { s.layer = l - 1; s.y = layerY(l - 1); s.tx = s.x; s.tz = s.z; s.think = 0.2; return; }
        }
        s.think -= dt;
        if (s.think <= 0 || Math.hypot(s.tx - s.x, s.tz - s.z) < 0.3) {
            // one tile at a time, onto fresh ice, toward wherever there's most of it left. A hop over a gap if there's nothing next to it
            const [q0, r0] = xzToHex(s.x, s.z), NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
            const fresh = (q, r) => kindAt(g, l, q, r) > 0 && g.cracked[key(l, q, r)] === undefined, room = (q, r, deep) => { let n = 0; for (const [a, b] of NEXT) if (fresh(q + a, r + b)) n += deep ? 1 + 0.35 * room(q + a, r + b, deep - 1) : 1; return n; };
            let best = null, bestV = -Infinity; s.hop = false;
            for (const far of [1, 2]) {
                if (best || (far === 2 && rand() > 0.35 + s.skill * 0.6)) break;
                for (const [a, b] of NEXT) { const q = q0 + a * far, r = r0 + b * far; if (!fresh(q, r)) continue; const [x, z] = hexToXZ(q, r), v = room(q, r, 2) * (0.4 + s.skill) - Math.hypot(x, z) * 0.05 + rand() * (4.5 - s.skill * 3.5); if (v > bestV) { bestV = v; best = [x, z]; s.hop = far === 2; } }
            }
            if (best) { s.tx = best[0]; s.tz = best[1]; }
            s.think = 0.45 + rand() * (0.9 - s.skill * 0.6);
        }
        s.y = layerY(l) + (s.hop ? Math.sin(Math.min(1, Math.hypot(s.tx - s.x, s.tz - s.z) / 3.4) * Math.PI) * 1.1 : 0);
    },

    step(g, { now, present, rand }) {
        if (g.over) return false;
        if (now < g.startAt) return false;
        const dt = Math.min(1.5, Math.max(0, (now - g.last) / 1000)); g.last = now;
        const hot = now - g.startAt - MELT;
        if (hot > 0) {
            if (!g.melting) { g.melting = true; g.meltAt = now; g.log.push("🔥 Time's nearly up. The floors are going by themselves!"); if (g.log.length > 6) g.log.shift(); }
            const top = Math.min(...g.seats.filter(s => !s.out).map(s => s.layer), ICE_LAYERS - 1), R = rand ?? Math.random;
            for (; g.meltAt < now; g.meltAt += Math.max(110, 700 - hot / 90)) for (let l = top; l < ICE_LAYERS; l++) this.crack(g, l, Math.floor(R() * (ICE_RADIUS * 2 + 1)) - ICE_RADIUS, Math.floor(R() * (ICE_RADIUS * 2 + 1)) - ICE_RADIUS, now);
        }
        // bots move in small slices so a slow tick doesn't let them skip over holes
        const slices = Math.max(1, Math.ceil(dt / 0.1));
        for (let i = 0; i < slices; i++) for (const s of g.seats) if (s.bot && !s.out) this.stepBot(g, s, now, dt / slices, rand ?? Math.random);
        for (const s of g.seats) if (!s.bot && !s.out && (!present(s.id) || now - s.at > SILENT)) this.knockOut(g, s, now, "left the round");
        const alive = g.seats.filter(s => !s.out);
        const people = g.seats.filter(s => !s.bot);
        // last one standing wins; on your own (just you and the ice bots), the round ends when the last person is out too
        if (alive.length <= 1 || !people.some(s => !s.out) && people.length > 0 || now >= g.limit) {
            g.over = true; g.endAt = now;
            const w = alive[0];
            g.log.push(w ? `🏆 ${w.name} is the last one standing!` : "Everyone fell in!"); if (g.log.length > 6) g.log.shift();
        }
        return true;
    },

    view(g, me) {
        const now = Date.now();
        return { kind: "ice", arena: g.arena, seed: g.seed, startAt: g.startAt, limit: g.limit, over: g.over, log: g.log.slice(-4),
            layers: ICE_LAYERS, radius: ICE_RADIUS, fallMs: ICE_FALL_MS, gap: ICE_GAP,
            // "layer:q:r" -> ms after the start it cracked (kept small: this goes out several times a second)
            cracked: Object.fromEntries(Object.entries(g.cracked).map(([k, t]) => [k, t - g.startAt])),
            alive: g.seats.filter(s => !s.out).length,
            players: g.seats.map(s => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, hue: s.hue, me: s.id === me,
                x: Math.round(s.x * 100) / 100, y: Math.round(s.y * 100) / 100, z: Math.round(s.z * 100) / 100, layer: s.layer, out: s.out,
                time: Math.round(survived(g, { ...s, outAt: s.outAt ?? (g.over ? g.endAt : now) }) * 10) / 10 })) };
    },

    ranked(g) {
        if (!g.over) return null;
        return [...g.seats].sort((a, b) => iceScore(g, b) - iceScore(g, a))
            .map(s => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, score: iceScore(g, s), time: Math.round(survived(g, s) * 10) / 10 }));
    }
};
