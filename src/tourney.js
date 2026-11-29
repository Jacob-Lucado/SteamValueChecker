// Tournaments: the bracket maths. Nothing here talks to Discord or the database, so it is easy to test.
// Two formats: single elimination (byes for a field that isn't a power of two) and round robin (everyone plays everyone).

export const FORMATS = { single: "Single elimination", robin: "Round robin" };
export const LIMITS = { single: { min: 2, max: 64 }, robin: { min: 3, max: 12 } };

/** Where each seed sits in a bracket of `size` (a power of two), so seed 1 and seed 2 can only meet in the final. */
export function seedOrder(size) {
    let order = [1];
    while (order.length < size) {
        const n = order.length * 2 + 1;
        order = order.flatMap(s => [s, n - s]);
    }
    return order;
}

const pow2 = n => { let s = 1; while (s < n) s *= 2; return s; };

/** How many rounds a single-elimination bracket of `n` players needs. */
export const roundsFor = n => Math.max(1, Math.log2(pow2(Math.max(2, n))));

/**
 * The matches for a single-elimination bracket. `players` is in seed order (best first).
 * Returns [{ round, pos, p1, p2 }]: round 1 is the first round, pos counts from 0 down the column.
 * A null opponent in round 1 is a bye; the caller settles those straight away.
 */
export function buildSingle(players) {
    const size = pow2(Math.max(2, players.length)), rounds = roundsFor(players.length);
    const order = seedOrder(size), out = [];
    for (let pos = 0; pos < size / 2; pos++) {
        const a = players[order[pos * 2] - 1] ?? null, b = players[order[pos * 2 + 1] - 1] ?? null;
        out.push({ round: 1, pos, p1: a, p2: b });
    }
    for (let r = 2; r <= rounds; r++) for (let pos = 0; pos < size / 2 ** r; pos++) out.push({ round: r, pos, p1: null, p2: null });
    return out;
}

/** Where the winner of a single-elimination match goes next, or null after the final. */
export function nextSlot(round, pos, rounds) {
    if (round >= rounds) return null;
    return { round: round + 1, pos: Math.floor(pos / 2), slot: pos % 2 === 0 ? "p1" : "p2" };
}

/** Every pairing for a round robin, grouped into rounds so nobody plays twice in one round (the circle method). */
export function buildRobin(players) {
    const list = [...players];
    if (list.length % 2) list.push(null);
    const n = list.length, out = [];
    for (let r = 0; r < n - 1; r++) {
        for (let i = 0; i < n / 2; i++) {
            const a = list[i], b = list[n - 1 - i];
            if (a !== null && b !== null) out.push({ round: r + 1, pos: out.filter(m => m.round === r + 1).length, p1: a, p2: b });
        }
        list.splice(1, 0, list.pop()); // keep the first player still and turn the rest
    }
    return out;
}

/**
 * The round-robin table: 3 points a win, 1 a draw. Ties are split by head to head, then game difference, then games won.
 * `matches` are { p1, p2, s1, s2, status }; only finished ones count.
 */
export function robinTable(players, matches) {
    const row = new Map(players.map(p => [p, { id: p, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 }]));
    const done = matches.filter(m => m.status === "done" && m.s1 != null && m.s2 != null);
    for (const m of done) {
        const a = row.get(m.p1), b = row.get(m.p2);
        if (!a || !b) continue;
        a.played++; b.played++; a.gf += m.s1; a.ga += m.s2; b.gf += m.s2; b.ga += m.s1;
        if (m.s1 > m.s2) { a.won++; b.lost++; a.points += 3; }
        else if (m.s2 > m.s1) { b.won++; a.lost++; b.points += 3; }
        else { a.drawn++; b.drawn++; a.points++; b.points++; }
    }
    const h2h = (x, y) => {
        const m = done.find(m => (m.p1 === x && m.p2 === y) || (m.p1 === y && m.p2 === x));
        if (!m || m.s1 === m.s2) return 0;
        return (m.p1 === x ? m.s1 > m.s2 : m.s2 > m.s1) ? -1 : 1;
    };
    return [...row.values()].sort((a, b) => b.points - a.points || h2h(a.id, b.id) || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
}

/** "Quarterfinal", "Semifinal", "Final", or "Round 2" for the earlier ones. */
export function roundName(round, rounds) {
    const left = rounds - round;
    return left === 0 ? "Final" : left === 1 ? "Semifinals" : left === 2 ? "Quarterfinals" : `Round ${round}`;
}

/** A fair random order (Fisher-Yates). `rand` is there so tests can pin it. */
export function shuffle(list, rand = Math.random) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
}
