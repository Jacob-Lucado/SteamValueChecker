// Game Night Arcade: party games played together inside a Discord voice channel (a Discord Activity).
// Everyone in the same Activity shares one room (Discord's instance id). The room moves on by itself: each request
// calls tick(), which ends a question when its time is up or everyone has answered, and starts the next one after the reveal.
// Game data is the same public Steam facts the trivia and higher-or-lower games use. Nothing here is secret but the answers,
// which never leave the server until the reveal.
import { POOL } from "./trivia.js";
import { STATS } from "./hilo.js";
import { UserError } from "./errors.js";

export const arcadeSchema = `
CREATE TABLE IF NOT EXISTS arcade_scores (
    guild_id TEXT NOT NULL,
    user_id  TEXT NOT NULL,
    name     TEXT,
    points   INTEGER NOT NULL DEFAULT 0,
    wins     INTEGER NOT NULL DEFAULT 0,
    games    INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (guild_id, user_id)
);
`;

export function arcadeStore({ run, all }) {
    return {
        noteArcade: (guild, user, name, points, won) => run(
            "INSERT INTO arcade_scores (guild_id, user_id, name, points, wins, games) VALUES (?,?,?,?,?,1) ON CONFLICT(guild_id, user_id) DO UPDATE SET name = excluded.name, points = points + excluded.points, wins = wins + excluded.wins, games = games + 1",
            String(guild), String(user), String(name ?? "").slice(0, 40), Math.max(0, Math.round(points)), won ? 1 : 0),
        arcadeTop: (guild, limit = 10) => all("SELECT user_id, name, points, wins, games FROM arcade_scores WHERE guild_id = ? ORDER BY wins DESC, points DESC LIMIT ?", String(guild), limit)
    };
}

export const GAMES = {
    price: { name: "Price Check", emoji: "💸", blurb: "Guess what a game cost at launch. Closest guess scores the most.", seconds: 20 },
    hilo: { name: "Higher or Lower", emoji: "📈", blurb: "Two games, one stat. Is the second one higher or lower? Faster right answers score more.", seconds: 12 },
    guess: { name: "Name That Game", emoji: "🔍", blurb: "A blurry screenshot sharpens second by second. Type the game's name before everyone else.", seconds: 25 }
};
export const REVEAL_MS = 7000;
export const MAX_PLAYERS = 16;
const IDLE_MS = 25_000; // a player who stops checking in this long has left
const ROOM_TTL = 30 * 60_000;

const usd = cents => "$" + (cents / 100).toFixed(2);
/** Lowercase letters and numbers only, with roman numerals and "&" made plain, so "Hades II" and "hades 2" match. */
export function normName(s) {
    return String(s ?? "").toLowerCase().replace(/&/g, " and ").replace(/['’™®:]/g, "").replace(/\b(ii|iii|iv)\b/g, m => ({ ii: "2", iii: "3", iv: "4" })[m])
        .replace(/[^a-z0-9]+/g, " ").replace(/\b(the|a)\b/g, " ").replace(/\s+/g, " ").trim();
}
function lev(a, b) {
    if (a === b) return 0;
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        let prev = row[0]; row[0] = i;
        for (let j = 1; j <= b.length; j++) { const t = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
    }
    return row[b.length];
}
/** Is the guess the game's name? Close spelling counts; so does the part before a colon ("Portal 2" for "Portal 2: ..."). */
export function nameMatches(guess, name) {
    const g = normName(guess);
    if (g.length < 2) return false;
    const full = normName(name), short = normName(String(name).split(/[:\-–—]/)[0]);
    return [full, short].filter(x => x.length >= 2).some(t => g === t || (t.length >= 6 && lev(g, t) <= (t.length >= 12 ? 2 : 1)));
}

/** One game's questions, picked from the facts. Returns [] when there aren't enough usable games. */
export function buildQuestions(game, facts, count, rand = Math.random) {
    const list = [...facts.filter(Boolean)].sort(() => rand() - 0.5);
    const art = f => ({ appid: f.appid, name: f.name, header: f.header, year: f.year, genres: f.genres });
    if (game === "price") return list.filter(f => Number.isFinite(f.price) && f.price >= 299).slice(0, count).map(f => ({ kind: "price", game: art(f), answer: f.price }));
    if (game === "guess") return list.filter(f => f.shot).slice(0, count).map(f => ({ kind: "guess", shot: f.shot, hint: { year: f.year, genres: f.genres, dev: f.developer ?? null }, answer: f.name, game: art(f) }));
    if (game === "hilo") {
        const out = [];
        for (let i = 0; out.length < count && i < count * 8; i++) {
            const stat = ["price", "reviews", "meta"][Math.floor(rand() * 3)], S = STATS[stat];
            const ok = list.filter(f => S.get(f) !== null && (stat !== "price" || S.get(f) > 0));
            if (ok.length < 2) continue;
            const a = ok[Math.floor(rand() * ok.length)];
            const others = ok.filter(f => f.appid !== a.appid && !S.tooClose(S.get(a), S.get(f)) && !out.some(q => q.b.appid === f.appid));
            if (!others.length) continue;
            const b = others[Math.floor(rand() * others.length)];
            out.push({ kind: "hilo", stat, label: S.label, a: { ...art(a), value: S.fmt(S.get(a)) }, b: art(b), bValue: S.fmt(S.get(b)), answer: S.get(b) > S.get(a) ? "h" : "l" });
        }
        return out;
    }
    throw new UserError("Pick a game.");
}

export function createArcade({ db = null, loadFacts, pool = POOL, now = () => Date.now(), rand = Math.random }) {
    const rooms = new Map();

    function room(id) {
        const r = rooms.get(id);
        if (!r) throw new UserError("That game room closed. Reopen the Activity to start a new one.");
        return r;
    }
    function sweep() {
        for (const [id, r] of rooms) if (now() - r.touched > ROOM_TTL) rooms.delete(id);
    }

    /** Join (or rejoin) the room for this Activity instance. The first one in is the host. */
    function join({ instance, guildId = null, channelId = null, user }) {
        sweep();
        const id = String(instance ?? "").slice(0, 120);
        if (!id) throw new UserError("Open this from a voice channel's Activities.");
        let r = rooms.get(id);
        if (!r) { r = { id, guildId, channelId, players: new Map(), host: user.id, phase: "lobby", game: "price", rounds: 5, idx: -1, questions: [], deadline: 0, startedAt: 0, version: 0, touched: now(), last: null }; rooms.set(id, r); }
        r.guildId ??= guildId; r.channelId ??= channelId;
        const p = r.players.get(user.id);
        if (!p && r.players.size >= MAX_PLAYERS) throw new UserError(`This room is full (${MAX_PLAYERS} players).`);
        r.players.set(user.id, { id: user.id, name: String(user.name ?? "Player").slice(0, 32), avatar: user.avatar ?? null, score: p?.score ?? 0, seen: now(), answer: p?.answer ?? null, answeredAt: p?.answeredAt ?? 0, gained: p?.gained ?? 0, guesses: p?.guesses ?? 0 });
        if (!r.players.has(r.host)) r.host = user.id;
        bump(r);
        return view(r, user.id);
    }
    const bump = r => { r.version++; r.touched = now(); };
    const present = r => [...r.players.values()].filter(p => now() - p.seen < IDLE_MS);

    function tick(r) {
        // people who closed the Activity drop out; the host role moves on to someone still here
        for (const p of [...r.players.values()]) if (now() - p.seen > IDLE_MS) { r.players.delete(p.id); bump(r); }
        if (!r.players.has(r.host) && r.players.size) { r.host = [...r.players.keys()][0]; bump(r); }
        if (r.phase === "question") {
            const q = r.questions[r.idx], all = present(r);
            const done = all.length > 0 && all.every(p => (q.kind === "guess" ? p.gained > 0 : p.answer !== null));
            if (now() >= r.deadline || done) reveal(r);
        } else if (r.phase === "reveal" && now() >= r.deadline) {
            if (r.idx + 1 >= r.questions.length) finish(r); else ask(r, r.idx + 1);
        }
    }

    function ask(r, i) {
        r.idx = i; r.phase = "question"; r.startedAt = now();
        r.deadline = now() + GAMES[r.game].seconds * 1000;
        for (const p of r.players.values()) { p.answer = null; p.answeredAt = 0; p.gained = 0; p.guesses = 0; }
        bump(r);
    }

    function reveal(r) {
        const q = r.questions[r.idx], len = GAMES[r.game].seconds * 1000;
        const players = [...r.players.values()];
        if (q.kind === "price") {
            const tried = players.filter(p => Number.isFinite(p.answer));
            const off = p => Math.abs(p.answer - q.answer);
            const best = tried.length ? Math.min(...tried.map(off)) : null;
            for (const p of tried) p.gained = Math.max(0, Math.round(1000 * (1 - off(p) / Math.max(q.answer, 1)))) + (off(p) === best ? 250 : 0);
        } else if (q.kind === "hilo") {
            for (const p of players) p.gained = p.answer === q.answer ? 500 + Math.round(500 * Math.max(0, 1 - (p.answeredAt - r.startedAt) / len)) : 0;
        } // "guess" points are given when the right name comes in
        for (const p of players) p.score += p.gained;
        r.phase = "reveal"; r.deadline = now() + REVEAL_MS;
        bump(r);
    }

    function finish(r) {
        r.phase = "results"; r.deadline = 0;
        const ranked = [...r.players.values()].sort((a, b) => b.score - a.score);
        r.last = { game: r.game, ranked: ranked.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, score: p.score })) };
        if (db?.noteArcade && r.guildId) {
            const top = ranked[0]?.score ?? 0;
            for (const p of ranked) { try { db.noteArcade(r.guildId, p.id, p.name, p.score, top > 0 && p.score === top); } catch { /* the game still ends */ } }
        }
        bump(r);
    }

    /** The host picks the game and length, then starts it. Questions are drawn now so every round is ready. */
    async function start({ instance, userId, game, rounds }) {
        const r = room(instance);
        if (r.host !== userId) throw new UserError("Only the host can start the game.");
        if (r.phase === "question" || r.phase === "reveal") throw new UserError("A game is already going.");
        if (!GAMES[game]) throw new UserError("Pick a game.");
        if (r.loading) throw new UserError("Getting the games ready…");
        const n = [5, 8, 10].includes(Number(rounds)) ? Number(rounds) : 5;
        r.loading = true; bump(r);
        try {
            const ids = [...pool].sort(() => rand() - 0.5).slice(0, Math.min(pool.length, n * 4 + 8));
            const facts = (await Promise.all(ids.map(id => loadFacts(id).catch(() => null)))).filter(Boolean);
            const qs = buildQuestions(game, facts, n, rand);
            if (qs.length < Math.min(3, n)) throw new UserError("I couldn't reach Steam for game info just now. Try again in a minute.");
            Object.assign(r, { game, rounds: qs.length, questions: qs, last: null });
            for (const p of r.players.values()) p.score = 0;
            ask(r, 0);
        } finally { r.loading = false; bump(r); }
        return view(r, userId);
    }

    function answer({ instance, userId, value }) {
        const r = room(instance); tick(r);
        const p = r.players.get(userId);
        if (!p) throw new UserError("Join the game first.");
        p.seen = now();
        if (r.phase !== "question") return { view: view(r, userId) };
        const q = r.questions[r.idx];
        let result = null;
        if (q.kind === "price") {
            const cents = Math.round(Number(String(value).replace(/[$,\s]/g, "")) * 100);
            if (!Number.isFinite(cents) || cents < 0 || cents > 100_000) throw new UserError("Type a price, like 19.99.");
            if (p.answer === null) { p.answer = cents; p.answeredAt = now(); }
        } else if (q.kind === "hilo") {
            if (value !== "h" && value !== "l") throw new UserError("Pick higher or lower.");
            if (p.answer === null) { p.answer = value; p.answeredAt = now(); }
        } else {
            if (p.gained > 0) return { view: view(r, userId), result: "already" };
            if (p.guesses >= 12) throw new UserError("That's enough guesses for this one.");
            p.guesses++;
            const len = GAMES[r.game].seconds * 1000;
            if (nameMatches(value, q.answer)) {
                const first = ![...r.players.values()].some(x => x.id !== p.id && x.gained > 0);
                p.gained = 200 + Math.round(800 * Math.max(0, 1 - (now() - r.startedAt) / len)) + (first ? 150 : 0);
                p.answer = q.answer; p.answeredAt = now(); result = "right";
            } else result = "wrong";
        }
        bump(r); tick(r);
        return { view: view(r, userId), result };
    }

    function control({ instance, userId, action, game, rounds }) {
        const r = room(instance);
        if (r.host !== userId) throw new UserError("Only the host can do that.");
        if (action === "settings") { if (GAMES[game]) r.game = game; if ([5, 8, 10].includes(Number(rounds))) r.rounds = Number(rounds); }
        else if (action === "lobby") { r.phase = "lobby"; r.idx = -1; r.questions = []; for (const p of r.players.values()) { p.score = 0; p.answer = null; p.gained = 0; } }
        else if (action === "skip" && r.phase === "question") reveal(r);
        else if (action === "next" && r.phase === "reveal") { if (r.idx + 1 >= r.questions.length) finish(r); else ask(r, r.idx + 1); }
        bump(r);
        return view(r, userId);
    }

    /** What one player sees. Answers stay hidden until the reveal; during a question you see who has answered, not what. */
    function view(r, me) {
        const q = r.questions[r.idx] ?? null, open = r.phase === "question";
        const players = [...r.players.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).map(p => ({
            id: p.id, name: p.name, avatar: p.avatar, score: p.score, host: p.id === r.host,
            answered: q ? (q.kind === "guess" ? p.gained > 0 : p.answer !== null) : false,
            ...(r.phase === "reveal" ? { answer: q?.kind === "price" && Number.isFinite(p.answer) ? usd(p.answer) : q?.kind === "hilo" ? (p.answer === "h" ? "Higher" : p.answer === "l" ? "Lower" : null) : null, gained: p.gained } : {})
        }));
        let question = null;
        if (q) {
            const elapsed = (now() - r.startedAt) / (GAMES[r.game].seconds * 1000);
            if (q.kind === "price") question = { kind: "price", game: { name: q.game.name, header: q.game.header, year: q.game.year, genres: q.game.genres } };
            else if (q.kind === "hilo") question = { kind: "hilo", label: q.label, a: q.a, b: { name: q.b.name, header: q.b.header, year: q.b.year } };
            else question = { kind: "guess", shot: q.shot, hint: { year: open && elapsed < 0.35 ? null : q.hint.year, genres: open && elapsed < 0.6 ? null : q.hint.genres, dev: open && elapsed < 0.8 ? null : q.hint.dev } };
            if (!open) question.answer = q.kind === "price" ? usd(q.answer) : q.kind === "hilo" ? { dir: q.answer === "h" ? "Higher" : "Lower", value: q.bValue } : q.answer;
            if (!open && q.game) question.reveal = { name: q.game.name, header: q.game.header, appid: q.game.appid };
        }
        const mine = r.players.get(me);
        return {
            room: r.id, version: r.version, phase: r.phase, loading: Boolean(r.loading), game: r.game, games: GAMES, rounds: r.rounds,
            round: r.idx + 1, total: r.questions.length, host: r.host, me, isHost: r.host === me,
            serverNow: now(), deadline: r.deadline, startedAt: r.startedAt, seconds: GAMES[r.game].seconds,
            players, question, results: r.phase === "results" ? r.last : null,
            you: mine ? { answer: q?.kind === "price" && Number.isFinite(mine.answer) ? usd(mine.answer) : mine.answer, gained: open && q?.kind !== "guess" ? null : mine.gained, guesses: mine.guesses } : null
        };
    }

    /** A player checking in (every second or so). Keeps them in the room and moves the game along. */
    function state({ instance, userId }) {
        const r = room(instance);
        const p = r.players.get(userId);
        if (!p) throw new UserError("Join the game first.");
        p.seen = now(); r.touched = now();
        tick(r);
        return view(r, userId);
    }

    const leaderboard = guild => (db?.arcadeTop && guild ? db.arcadeTop(guild, 10) : []);
    return { join, start, answer, control, state, leaderboard, rooms: () => rooms.size, _rooms: rooms };
}
