// Desk Derby: a slingshot, a kart and a very long desk. Each player drives their own runs in their own browser; the
// server keeps the save (coins, gems, upgrades, best runs), pays out each run and ranks everyone by their best run.
export const derbySchema = `
CREATE TABLE IF NOT EXISTS arcade_derby (
    user_id TEXT PRIMARY KEY,
    data    TEXT NOT NULL,
    updated INTEGER NOT NULL DEFAULT 0
);
`;
export function derbyStore({ run, get }) {
    return {
        derbySave: user => { try { return JSON.parse(get("SELECT data FROM arcade_derby WHERE user_id = ?", String(user))?.data ?? "null"); } catch { return null; } },
        putDerbySave: (user, save, at) => run("INSERT INTO arcade_derby (user_id, data, updated) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated = excluded.updated", String(user), JSON.stringify(save), at)
    };
}

export const WORLDS = [
    { id: "desk", name: "The Desk", len: 1200 },
    { id: "floor", name: "Arcade Floor", len: 2200 },
    { id: "fridge", name: "Fridge Raid", len: 3000 },
    { id: "pc", name: "Inside the PC", len: 4000, road: 9000 }, // past the finish the road keeps going, so there's always a farther run
    { id: "cove", name: "Saltwhistle Pier", len: 4200, look: 5 },
    { id: "sugar", name: "Sugar Rush", len: 4500, look: 6 },
    { id: "books", name: "The Backlog", len: 4800, look: 7 },
    { id: "deep", name: "Under the Reef", len: 5200, look: 8 },
    { id: "rust", name: "Rustworks", len: 5600, look: 9 },
    { id: "cloud", name: "Cloudreach", len: 6000, look: 10 },
    { id: "neon", name: "Neon Strip", len: 6500, road: 9900, look: 11 }
];
export const DRIVERS = { nib: 0, moss: 6, bolt: 10, quill: 15 }; // price in gems
const PAINTS = 8, TOP = 32;
const price = (base, grow, l) => Math.round(base * grow ** l / 5) * 5;
/** What the next level costs, or null when it's as good as it gets. */
export function derbyCost(s, what) {
    if (what === "sling") return s.sling >= TOP ? null : { coins: price(40, 1.31, s.sling) };
    if (what === "kart") return s.kart >= TOP ? null : { coins: price(50, 1.32, s.kart) };
    if (what === "income") return s.income >= TOP ? null : { coins: price(60, 1.36, s.income) };
    if (what === "rocket") return s.rocket >= 5 ? null : { gems: [3, 5, 8, 12, 16][s.rocket] };
    if (what === "magnet") return s.magnet >= 3 ? null : { gems: [4, 8, 14][s.magnet] };
    if (Object.hasOwn(DRIVERS, what)) return s.drivers.includes(what) ? null : { gems: DRIVERS[what] };
    return null;
}
const MISSIONS = {
    runs: { goals: [5, 8, 12], text: n => `Finish ${n} runs` },
    dist: { goals: [800, 2000, 4000], text: n => `Drive ${n.toLocaleString("en-US")} m in total` },
    smash: { goals: [15, 30, 50], text: n => `Smash ${n} things` },
    near: { goals: [6, 12, 20], text: n => `Get ${n} near misses` },
    air: { goals: [10, 20, 35], text: n => `Spend ${n} seconds in the air` },
    perfect: { goals: [3, 5, 8], text: n => `Launch perfectly ${n} times` },
    picked: { goals: [60, 120, 220], text: n => `Pick up ${n} coins` }
};
const dayOf = t => new Date(t).toISOString().slice(0, 10);
/** Three missions a day, the same for everyone: an easy, a middling and a hard one. */
export function missionsFor(day) {
    let a = 7; for (const c of day) a = (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0;
    const keys = Object.keys(MISSIONS), out = [];
    for (let i = 0; i < 3; i++) { a = (Math.imul(a, 1103515245) + 12345) >>> 0; const k = keys.splice((a >>> 8) % keys.length, 1)[0]; out.push({ k, goal: MISSIONS[k].goals[i], gems: [1, 2, 4][i], text: MISSIONS[k].text(MISSIONS[k].goals[i]) }); }
    return out;
}
const fresh = () => ({ coins: 0, gems: 0, sling: 0, kart: 0, income: 0, rocket: 0, magnet: 0, world: 0, open: 1, best: WORLDS.map(() => 0), marks: WORLDS.map(() => 0), drivers: ["nib"], driver: "nib", paint: 0, runs: 0, dist: 0, day: "", done: {}, paid: [] });
function load(db, id, now) {
    const s = { ...fresh(), ...((db?.derbySave && db.derbySave(id)) || {}) };
    for (const k of ["best", "marks"]) s[k] = WORLDS.map((_, i) => Number(s[k]?.[i]) || 0); // saves from when there were four worlds
    if (s.marks[s.open - 1] >= 4 && s.open < WORLDS.length) s.open++; // and whoever had finished the last one goes on
    if (s.day !== dayOf(now)) { s.day = dayOf(now); s.done = {}; s.paid = []; }
    return s;
}
/** The farthest a kart can have got: nothing on the desk goes faster than this, however many boosts it hits. */
export const derbyMax = (s, secs) => Math.min((WORLDS[s.world].road ?? WORLDS[s.world].len) + 60, (20 + s.sling * 1.9) * 1.15 * secs + 60 * Math.min(secs, 25) + 30);

const LIMIT = 10 * 60_000, SOLO = 60 * 60_000;
const num = (v, max) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0; };
const seatOf = (p, db, now) => ({ id: p.id, name: p.name, avatar: p.avatar, bot: Boolean(p.bot), skill: p.skill ?? 0.55, best: 0, live: null, x: 0, runs: 0, run: null, last: null, save: p.bot ? null : load(db, p.id, now), next: now + 4000 + Math.floor((p.skill ?? 0.5) * 9000) });
const say = (g, t) => { g.log.push(t); if (g.log.length > 12) g.log.shift(); };
const keep = (g, s, now) => { try { g.db?.putDerbySave?.(s.id, s.save, now); } catch { /* the next change saves it */ } };

function pay(g, s, m, now) {
    const sv = s.save, w = WORLDS[sv.world], secs = (now - s.run.at) / 1000;
    const dist = Math.floor(Math.min(num(m.dist, 9999), derbyMax(sv, secs)));
    const finished = dist >= w.len, picked = Math.floor(num(m.coins, dist / 2 + 5)), smash = Math.floor(num(m.smash, dist / 6 + 2)), near = Math.floor(num(m.near, dist / 12 + 1)), air = Math.round(num(m.air, Math.max(0, secs)) * 10) / 10;
    const mult = 1 + sv.income * 0.15, perfect = Boolean(s.run.perfect);
    const coins = Math.round((dist * 0.6 + picked * 3 + smash * 2 + near * 4 + air * 3) * mult) + (finished ? 250 * (sv.world + 1) : 0);
    let gems = 0; const notes = [];
    // gems for getting a quarter, half and three quarters of the way, once each, and more for the finish line
    const mark = finished ? 4 : Math.floor(dist / w.len * 4);
    if (mark > sv.marks[sv.world]) { gems += Math.min(3, mark) - Math.min(3, sv.marks[sv.world]); if (mark === 4) { gems += 5; if (sv.world + 1 < WORLDS.length && sv.open < sv.world + 2) { sv.open = sv.world + 2; notes.push(`${WORLDS[sv.world + 1].name} is open!`); } } sv.marks[sv.world] = mark; }
    const record = dist > sv.best[sv.world]; if (record) sv.best[sv.world] = dist;
    sv.runs++; sv.dist += dist;
    const add = { runs: 1, dist, smash, near, air, perfect: perfect ? 1 : 0, picked };
    for (const q of missionsFor(sv.day)) {
        sv.done[q.k] = Math.round(((sv.done[q.k] ?? 0) + add[q.k]) * 10) / 10;
        if (sv.done[q.k] >= q.goal && !sv.paid.includes(q.k)) { sv.paid.push(q.k); gems += q.gems; notes.push(`Mission done: ${q.text}`); }
    }
    sv.coins += coins; sv.gems += gems;
    s.runs++; s.run = null; s.live = null;
    if (dist > s.best) { s.best = dist; if (g.seats.length > 1) say(g, `${s.name} made it ${dist.toLocaleString("en-US")} m.`); }
    s.last = { n: s.runs, dist, coins, gems, picked, smash, near, air, perfect, record, finished, notes };
    keep(g, s, now);
}

/** What a finished race in Desk Derby GP adds to the garage. */
export function payRace(db, id, { place, coins }, now) {
    if (!db?.putDerbySave) return null; const sv = load(db, id, now), won = Math.round(([260, 200, 160, 130, 105, 85, 70, 60][place - 1] ?? 50) * (1 + sv.income * 0.08)) + Math.min(200, coins) * 4, gems = place === 1 ? 1 : 0;
    sv.coins += won; sv.gems += gems; try { db.putDerbySave(id, sv, now); } catch { return null; } return { coins: won, gems };
}

export const derby = {
    name: "Desk Derby", min: 1, max: 8,
    create(players, { rand, now, db = null }) {
        const g = { kind: "derby", match: Math.floor(rand() * 2 ** 31), seed: Math.floor(rand() * 2 ** 31), startAt: now, over: false, log: [], seats: players.slice(0, 8).map(p => seatOf(p, db, now)) };
        Object.defineProperty(g, "db", { value: db, enumerable: false });
        g.limit = now + (g.seats.length > 1 ? LIMIT : SOLO);
        return g;
    },
    act(g, id, m, { now, who = null }) {
        let s = g.seats.find(x => x.id === id);
        if (!s) { // came in late: there's always room for one more kart
            if (!who || g.over) return null;
            if (g.seats.length >= 8) return "All eight karts are taken. You'll be in the next one.";
            g.seats.push(s = seatOf({ ...who, bot: false }, g.db, now)); say(g, `${s.name} rolled up.`);
            return null;
        }
        if (g.over) return null;
        const sv = s.save;
        if (m.type === "dd-launch") { s.run = { at: now, perfect: m.perfect === true }; s.live = 0; s.last = null; return null; }
        if (m.type === "dd-live") { if (s.run) { s.live = Math.floor(Math.min(num(m.dist, 9999), derbyMax(sv, (now - s.run.at) / 1000))); s.x = Math.round(Math.max(-12, Math.min(12, Number(m.x) || 0)) * 10) / 10; } return null; }
        if (m.type === "dd-end") { if (s.run) pay(g, s, m, now); return null; }
        if (s.run) return null; // no shopping in the middle of a run
        if (m.type === "dd-buy") {
            const what = String(m.what ?? ""), c = derbyCost(sv, what);
            if (!c) return "That's as good as it gets.";
            if (c.coins > sv.coins) return "Not enough coins yet.";
            if (c.gems > sv.gems) return "Not enough gems yet.";
            sv.coins -= c.coins ?? 0; sv.gems -= c.gems ?? 0;
            if (Object.hasOwn(DRIVERS, what)) { sv.drivers.push(what); sv.driver = what; } else sv[what]++;
            keep(g, s, now); return null;
        }
        if (m.type === "dd-set") {
            const n = Math.floor(Number(m.to));
            if (m.what === "world" && n >= 0 && n < sv.open) sv.world = n;
            else if (m.what === "paint" && n >= 0 && n < PAINTS) sv.paint = n;
            else if (sv.drivers.includes(m.what)) sv.driver = m.what;
            else return null;
            keep(g, s, now);
        }
        return null;
    },
    step(g, { now, rand }) {
        if (g.over) return false;
        let changed = false;
        for (const s of g.seats) if (s.bot && now >= s.next) {
            s.runs++; const d = Math.floor((70 + s.runs * 28 * (0.6 + s.skill)) * (0.7 + rand() * 0.6));
            if (d > s.best) { s.best = d; say(g, `${s.name} made it ${d.toLocaleString("en-US")} m.`); }
            s.next = now + 14000 + rand() * 9000; changed = true;
        }
        if (now >= g.limit) { g.over = true; changed = true; }
        return changed;
    },
    view(g, me) {
        const s = g.seats.find(x => x.id === me), sv = s?.save;
        return { kind: "derby", match: g.match, seed: g.seed, startAt: g.startAt, limit: g.limit, over: g.over, log: g.log.slice(-4), worlds: WORLDS,
            you: sv ? { save: sv, last: s.last, missions: missionsFor(sv.day).map(q => ({ text: q.text, goal: q.goal, gems: q.gems, have: Math.min(q.goal, sv.done[q.k] ?? 0), done: sv.paid.includes(q.k) })),
                cost: Object.fromEntries(["sling", "kart", "income", "rocket", "magnet", ...Object.keys(DRIVERS)].map(k => [k, derbyCost(sv, k)])) } : null,
            players: g.seats.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, bot: p.bot, best: p.best, live: p.live, x: p.x, runs: p.runs, world: p.save?.world ?? 0, driver: p.save?.driver ?? "nib", paint: p.save?.paint ?? 3, me: p.id === me })) };
    },
    ranked: g => (g.over ? [...g.seats].sort((a, b) => b.best - a.best).map(s => ({ id: s.id, name: s.name, avatar: s.avatar, bot: s.bot, score: s.best, dist: s.best })) : null)
};
