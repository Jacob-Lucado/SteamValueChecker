// Game Night Arcade: party games played together inside a Discord voice channel (a Discord Activity).
// Everyone in the same Activity shares one room (Discord's instance id). The room moves on by itself: each request
// calls tick(), which ends a question when its time is up or everyone has answered, and starts the next one after the reveal.
// Game data is the same public Steam facts the trivia and higher-or-lower games use. Nothing here is secret but the answers,
// which never leave the server until the reveal (the person drawing in Sketch It sees theirs, nobody else does).
import { POOL, maskTitle } from "./trivia.js";
import { STATS } from "./hilo.js";
import { UserError } from "./errors.js";
import { newTable, step as tableStep, act as tableAct, tableView, MAX_SEATS } from "./arcadepoker.js";
import { newPool, poolStep, shoot as poolShoot, poolView } from "./arcadepool.js";
import { TURN_GAMES } from "./arcadeturns.js";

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

// Every game, in the order the lobby shows them. `group` sorts them into the lobby's three rows.
export const GAMES = {
    price: { name: "Price Check", emoji: "💸", group: "number", blurb: "Guess what a game cost at launch. Closest guess scores the most.", seconds: 20 },
    year: { name: "Release Year", emoji: "📅", group: "number", blurb: "What year did it come out? Spot on scores big, close still counts.", seconds: 15 },
    meta: { name: "Critic Score", emoji: "⭐", group: "number", blurb: "Guess the Metacritic score. Were the critics kind?", seconds: 15 },
    hilo: { name: "Higher or Lower", emoji: "📈", group: "quick", blurb: "Two games, one stat. Is the second one higher or lower? Faster right answers score more.", seconds: 12 },
    quick: { name: "Screenshot Sprint", emoji: "⚡", group: "quick", blurb: "One screenshot, four games. Tap the right one before anyone else.", seconds: 10 },
    blurb: { name: "Description Detective", emoji: "🕵️", group: "quick", blurb: "Read the store page blurb with the name blanked out. Which game is it?", seconds: 15 },
    dev: { name: "Who Made It?", emoji: "🛠️", group: "quick", blurb: "Here's the game. Pick the studio that made it.", seconds: 12 },
    timeline: { name: "Timeline", emoji: "🧭", group: "quick", blurb: "Four games. Tap them from oldest to newest.", seconds: 25 },
    guess: { name: "Name That Game", emoji: "🔍", group: "party", blurb: "A blurry screenshot sharpens second by second. Type the game's name before everyone else.", seconds: 25 },
    zoom: { name: "Zoom Out", emoji: "🔭", group: "party", blurb: "A tiny corner of a screenshot slowly zooms out. Name the game as soon as you know it.", seconds: 25 },
    sketch: { name: "Sketch It", emoji: "🎨", group: "party", blurb: "Take turns drawing a game while everyone else guesses. Bots can guess too.", seconds: 75 },
    mix: { name: "Marathon", emoji: "🎲", group: "party", blurb: "A bit of everything: a shuffled mix of the number and quick-fire games.", seconds: 15 },
    pool8: { name: "8-Ball Pool", emoji: "🎱", group: "table", table: true, pool: true, blurb: "Solids or stripes, then sink the 8. Real table physics, follow and draw. 2 players (or you vs a bot).", seconds: 45 },
    pool9: { name: "9-Ball Pool", emoji: "🟡", group: "table", table: true, pool: true, blurb: "Always hit the lowest ball first. Whoever sinks the 9 wins, combos and all.", seconds: 45 },
    pool10: { name: "10-Ball Pool", emoji: "🔟", group: "table", table: true, pool: true, blurb: "Like 9-ball with one more ball and a tougher rack. Sink the 10 to win.", seconds: 45 },
    blackjack: { name: "Blackjack", emoji: "♠️", group: "table", table: true, turn: "blackjack", blurb: "Beat the dealer to 21 with play chips. Hit, stand or double down over 8 hands. Up to 6 players.", seconds: 20 },
    connect4: { name: "Connect Four", emoji: "🔴", group: "table", table: true, turn: "connect4", blurb: "Drop your discs and line up four in a row before the other player does. 2 players, or you against a bot.", seconds: 30 },
    fps: { name: "Voxel Strike", emoji: "🔫", group: "party", table: true, turn: "fps", blurb: "A blocky shooter for up to 8. Vote on one of seven maps, from Voxel Town to a snowed-in castle and neon rooftops, and on how to play: Team Domination, Team Deathmatch, Free-for-all, Gun Game or Snipers Only. Bots fill in if you're short.", seconds: 30 },
    crypt: { name: "Crypt Crawl", emoji: "💀", group: "party", table: true, turn: "crypt", blurb: "A co-op dungeon crawl for up to 4. Pick a hero, fight off waves of the dead room by room down through the crypt, pick up perks, and face what's waiting at the bottom. Every depth looks different and has its own boss: the Draugr, the Pumpkin King, the Watcher, the Tomb Colossus and the Greedy Chest. Bots fill out the party." },
    realm: { name: "Blocklands", emoji: "⛏️", group: "party", table: true, turn: "realm", blurb: "A blocky survival world that belongs to your server and stays saved. Explore biomes, villages, pyramids and shipwrecks, trade with villagers, tame wolves and ride horses, sail, glide, fish and craft, then hold out when the dead come at night. Under a Blood Moon, the Bone Colossus walks. Everyone in the Activity plays together." },
    wild: { name: "Wildbound", emoji: "🌿", group: "party", table: true, turn: "wild", blurb: "A retro critter-catching adventure. Pick a starter, roam a big world of towns, caves and ruins for eight minutes battling and charming wild critters, then everyone's team of three battles it out in the Showdown. Beat the rivals, look out for golden critters and fill your critter book." },
    ice: { name: "Ice Breakers", emoji: "🧊", group: "party", table: true, turn: "ice", blurb: "Four floors of hexagon tiles, stacked up, in one of six arenas. Every tile cracks when someone steps on it and drops a second later. Thick ones hold longer, and springs throw you back up a floor. Fall through to the floor below, fall off the bottom and you're out. Last one standing wins. Ice bots fill the floor.", seconds: 30 },
    stick: { name: "Stat Stick", emoji: "🪓", group: "party", table: true, turn: "stick", blurb: "Every monster you beat makes you stronger for good. Hit a snowman for damage, a gingerbread guard for health, then use it all on the boss that's guarding the next land. Twenty lands, twenty bosses, four kinds of weapon, gear to find and upgrade, golden slimes to chase. Play alone or with up to seven friends. You keep everything, every time." },
    gp: { name: "Desk Derby GP", emoji: "🏁", group: "party", table: true, turn: "gp", blurb: "Kart racing on a giant gamer's desk. Three laps, three races, up to eight karts. Drift for a boost, grab an item, fire a rocket, drop a keycap. Pick your driver and kart, vote on one of twelve tracks, and most points wins. Bots fill the grid, so it works solo too." },
    derby: { name: "Desk Derby", emoji: "🏎️", group: "quick", table: true, turn: "derby", blurb: "Pull back the slingshot and fire a hamster in a kart down a giant gamer's desk. Hit ramps, smash dice towers, grab coins, then upgrade and go farther. Eleven worlds, daily missions, and your garage stays saved. The farthest run wins." },
    hop: { name: "Hop Heroes", emoji: "⭐", group: "quick", table: true, turn: "hop", blurb: "A side-scrolling platformer race through one of six worlds. Stomp monsters, bump ? blocks for gems, bounce on springs dodge bombs and grab a star. Everyone gets the same level, and the first to the flag wins." },
    runner: { name: "Relic Rush", emoji: "🏃", group: "quick", table: true, turn: "runner", blurb: "An endless race with skeletons on your heels. Pick your hero, then dodge, jump, slide and turn at the forks. Every fork leads somewhere new, with relics to grab and shields and magnets to find. Everyone runs the same course, and the last runner standing ends the race.", seconds: 30 },
    liars: { name: "Liar's Dice", emoji: "🎲", group: "table", table: true, turn: "liars", blurb: "Everyone rolls in secret. Bid how many of a face are on the table, or call \"Liar!\" Ones are wild. 2 to 6 players.", seconds: 30 },
    poker: { name: "Texas Hold'em", emoji: "🃏", group: "table", table: true, blurb: "No-limit poker for 2 to 8 players with play chips. Blinds go up every 10 hands; last one with chips wins.", seconds: 25 }
};
export const GROUPS = { table: "Table games", number: "Guess the number", quick: "Quick-fire", party: "Big party" };
const MIX = ["price", "year", "meta", "hilo", "quick", "blurb", "dev", "timeline", "guess"];
const KIND = { price: "number", year: "number", meta: "number", hilo: "hilo", quick: "choice", blurb: "choice", dev: "choice", timeline: "order", guess: "text", zoom: "text", sketch: "draw" };
const TEXTISH = new Set(["guess", "zoom", "sketch"]);

export const REVEAL_MS = 7000;
export const MAX_PLAYERS = 16;
const IDLE_MS = 25_000; // a player who stops checking in this long has left
const ROOM_TTL = 30 * 60_000;
const MAX_STROKES = 1500;
export const MAX_BOTS = 5;
const BOTS = [["Byte", 0.55], ["Pixel", 0.7], ["Glitch", 0.4], ["Turbo", 0.8], ["Nova", 0.62], ["Sprocket", 0.48]];

// A wider set of well-known games than trivia's, so a long night doesn't repeat. Any id Steam doesn't answer for is skipped.
export const ARCADE_POOL = [...new Set([...POOL,
    1172470, 2050650, 1888930, 990080, 1716740, 230410, 1238810, 1517290, 1222670, 949230, 394360, 281990, 1466860, 813780, 1222140, 418370, 883710,
    952060, 1196590, 601150, 1551360, 1293830, 1259420, 2322010, 2420110, 1144200, 1145350, 1794680, 1868140, 2379780, 739630, 548430, 553850, 1203620,
    251570, 242760, 1326470, 264710, 848450, 526870, 457140, 588650, 250900, 268910, 1057090, 387290, 1240440, 976730, 782330, 379720, 12210, 204100,
    1446780, 582010, 570940, 335300, 1627720, 2215430, 1778820, 1364780, 1384160, 391540, 1150690, 753640, 1172620, 945360, 1097150, 1599340, 238960,
    2344520, 1063730, 431960, 1240440, 218620, 8870, 72850, 489830, 22380, 377160, 1716740, 1245620, 2138330, 239140, 1817190, 1328670, 1903340])];

const usd = cents => "$" + (cents / 100).toFixed(2);
const shuffle = (arr, rand) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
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
/** "Hades II" -> "_ _ _ _ _   _ _", with some letters shown as the round goes on (Sketch It's hint). */
export function wordHint(name, reveal = 0) {
    const chars = [...String(name)];
    const letters = chars.map((c, i) => (/[a-z0-9]/i.test(c) ? i : -1)).filter(i => i >= 0);
    const show = new Set(letters.filter((_, k) => k % 4 === 0).slice(0, Math.floor(reveal * Math.ceil(letters.length / 4))));
    return chars.map((c, i) => (/[a-z0-9]/i.test(c) ? (show.has(i) ? c.toUpperCase() : "_") : c === " " ? " " : c)).join(" ");
}

const art = f => ({ appid: f.appid, name: f.name, header: f.header, year: f.year, genres: f.genres });
const year = f => Number(f.year);

/** One game's questions, picked from the facts. Returns fewer (or none) when there aren't enough usable games. */
export function buildQuestions(game, facts, count, rand = Math.random) {
    const list = shuffle(facts.filter(Boolean), rand);
    const used = new Set();
    const take = (pred, n = 1) => { const out = list.filter(f => !used.has(f.appid) && pred(f)).slice(0, n); out.forEach(f => used.add(f.appid)); return out; };
    const others = (f, n, pred = () => true) => shuffle(list.filter(x => x.appid !== f.appid && pred(x)), rand).slice(0, n);
    const choices = (right, wrong) => { const all = shuffle([right, ...wrong], rand); return { choices: all, answer: all.indexOf(right) }; };
    const one = kind => {
        const sec = GAMES[kind].seconds;
        if (kind === "price") { const [f] = take(x => Number.isFinite(x.price) && x.price >= 299); return f && { kind, seconds: sec, game: art(f), answer: f.price }; }
        if (kind === "year") { const [f] = take(x => year(x) >= 1990); return f && { kind, seconds: sec, game: art(f), answer: year(f), shot: f.shot }; }
        if (kind === "meta") { const [f] = take(x => Number.isFinite(x.meta) && x.meta > 0); return f && { kind, seconds: sec, game: art(f), answer: x0(f.meta) }; }
        if (kind === "guess" || kind === "zoom") {
            const [f] = take(x => x.shot);
            return f && { kind, seconds: sec, shot: f.shot, hint: { year: f.year, genres: f.genres, dev: f.developer ?? null }, answer: f.name, game: art(f),
                ...(kind === "zoom" ? { focus: { x: Math.round(20 + rand() * 60), y: Math.round(25 + rand() * 50) } } : {}) };
        }
        if (kind === "quick") {
            const [f] = take(x => x.shot); if (!f) return null;
            const wrong = others(f, 3).map(x => x.name); if (wrong.length < 3) return null;
            return { kind, seconds: sec, shot: f.shot, game: art(f), ...choices(f.name, wrong) };
        }
        if (kind === "blurb") {
            const [f] = take(x => x.blurb && x.blurb.length >= 40); if (!f) return null;
            const wrong = others(f, 3).map(x => x.name); if (wrong.length < 3) return null;
            return { kind, seconds: sec, text: maskTitle(f.blurb, f.name), genres: f.genres, game: art(f), ...choices(f.name, wrong) };
        }
        if (kind === "dev") {
            const [f] = take(x => x.developer); if (!f) return null;
            const wrong = [...new Set(others(f, 12, x => x.developer && x.developer !== f.developer).map(x => x.developer))].slice(0, 3);
            if (wrong.length < 3) return null;
            return { kind, seconds: sec, game: art(f), ...choices(f.developer, wrong) };
        }
        if (kind === "timeline") {
            const pick = [], years = new Set();
            for (const f of list) { if (used.has(f.appid) || !(year(f) >= 1990) || years.has(year(f))) continue; pick.push(f); years.add(year(f)); if (pick.length === 4) break; }
            if (pick.length < 4) return null;
            pick.forEach(f => used.add(f.appid));
            const games = shuffle(pick, rand).map(art);
            const answer = games.map((g, i) => [i, Number(g.year)]).sort((a, b) => a[1] - b[1]).map(([i]) => i);
            return { kind, seconds: sec, games, answer };
        }
        if (kind === "hilo") {
            for (let i = 0; i < 8; i++) {
                const stat = ["price", "reviews", "meta"][Math.floor(rand() * 3)], S = STATS[stat];
                const ok = list.filter(f => S.get(f) !== null && (stat !== "price" || S.get(f) > 0));
                if (ok.length < 2) continue;
                const a = ok[Math.floor(rand() * ok.length)];
                const bs = ok.filter(f => f.appid !== a.appid && !used.has(f.appid) && !S.tooClose(S.get(a), S.get(f)));
                if (!bs.length) continue;
                const b = bs[Math.floor(rand() * bs.length)]; used.add(b.appid);
                return { kind, seconds: sec, stat, label: S.label, a: { ...art(a), value: S.fmt(S.get(a)) }, b: art(b), bValue: S.fmt(S.get(b)), answer: S.get(b) > S.get(a) ? "h" : "l" };
            }
            return null;
        }
        if (kind === "sketch") { const [f] = take(x => x.name && x.name.length <= 28 && x.header); return f && { kind, seconds: sec, answer: f.name, game: art(f) }; }
        throw new UserError("Pick a game.");
    };
    const x0 = n => Math.round(Number(n));
    if (!GAMES[game]) throw new UserError("Pick a game.");
    const out = [];
    for (let i = 0; out.length < count && i < count * 3; i++) {
        const kind = game === "mix" ? MIX[(i + Math.floor(rand() * MIX.length)) % MIX.length] : game;
        const q = one(kind);
        if (q) out.push(q);
    }
    return out;
}

export function createArcade({ db = null, loadFacts, pool = ARCADE_POOL, now = () => Date.now(), rand = Math.random, rewards = null }) {
    const rooms = new Map();

    function room(id) {
        const r = rooms.get(id);
        if (!r) throw new UserError("That game room closed. Reopen the Activity to start a new one.");
        return r;
    }
    function sweep() {
        for (const [id, r] of rooms) if (now() - r.touched > ROOM_TTL) rooms.delete(id);
    }
    const qlen = r => (r.questions[r.idx]?.seconds ?? GAMES[r.game].seconds) * 1000;

    /** Join (or rejoin) the room for this Activity instance. The first one in is the host. */
    function join({ instance, guildId = null, channelId = null, user }) {
        sweep();
        const id = String(instance ?? "").slice(0, 120);
        if (!id) throw new UserError("Open this from a voice channel's Activities.");
        let r = rooms.get(id);
        if (!r) { r = { id, guildId, channelId, players: new Map(), host: user.id, phase: "lobby", game: "price", rounds: 5, idx: -1, questions: [], deadline: 0, startedAt: 0, version: 0, touched: now(), last: null, strokes: [], gen: 0, turn: 0 }; rooms.set(id, r); }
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
    const answered = (q, p) => (TEXTISH.has(q.kind) ? p.gained > 0 : p.answer !== null);

    function tick(r) {
        // people who closed the Activity drop out; the host role moves on to someone still here
        for (const p of [...r.players.values()]) if (p.bot) p.seen = now(); else if (now() - p.seen > IDLE_MS) { r.players.delete(p.id); bump(r); }
        // with no people left, the bots go home too
        if (![...r.players.values()].some(p => !p.bot)) { for (const p of [...r.players.values()]) r.players.delete(p.id); return; }
        if (!r.players.has(r.host) || r.players.get(r.host)?.bot) { const h = [...r.players.values()].find(p => !p.bot); if (h && h.id !== r.host) { r.host = h.id; bump(r); } }
        if (r.phase === "table" && r.tg) {
            const G = TURN_GAMES[r.tg.kind];
            if (G.step(r.tg, { now: now(), rand, present: id => { const p = r.players.get(id); return Boolean(p && (p.bot || now() - p.seen < IDLE_MS)); } })) bump(r);
            const ranked = G.ranked(r.tg);
            if (ranked) finishTurn(r, ranked);
            return;
        }
        if (r.phase === "table" && r.pool) {
            if (poolStep(r.pool, { now: now(), rand, present: id => { const p = r.players.get(id); return Boolean(p && (p.bot || now() - p.seen < IDLE_MS)); } })) bump(r);
            if (r.pool.over && now() >= r.pool.animUntil + 2500) finishPool(r);
            return;
        }
        if (r.phase === "table") {
            if (r.table && tableStep(r.table, { now: now(), rand, present: id => { const p = r.players.get(id); return Boolean(p && (p.bot || now() - p.seen < IDLE_MS)); } })) bump(r);
            if (r.table?.over) finishTable(r);
            return;
        }
        if (r.phase === "question") {
            const q = r.questions[r.idx];
            botMoves(r, q);
            const all = present(r).filter(p => p.id !== q.drawer);
            if (q.kind === "sketch" && !r.players.has(q.drawer)) return reveal(r); // the artist left
            if (now() >= r.deadline || (all.length > 0 && all.every(p => answered(q, p)))) reveal(r);
        } else if (r.phase === "reveal" && now() >= r.deadline) {
            if (r.idx + 1 >= r.questions.length) finish(r); else ask(r, r.idx + 1);
        }
    }

    function ask(r, i) {
        r.idx = i; r.phase = "question"; r.startedAt = now();
        const q = r.questions[i];
        if (q.kind === "sketch") {
            // the next artist in turn, among the people still here
            const ids = [...r.players.values()].filter(p => !p.bot).map(p => p.id);
            q.drawer = ids[r.turn % ids.length]; r.turn++;
            r.strokes = []; r.gen++;
        }
        r.deadline = now() + qlen(r);
        for (const p of r.players.values()) {
            p.answer = null; p.answeredAt = 0; p.gained = 0; p.guesses = 0;
            // a bot decides now when it'll answer and whether it knows this one; better bots answer sooner and right more often
            if (p.bot) {
                const text = TEXTISH.has(q.kind);
                p.plan = { at: r.startedAt + qlen(r) * (text ? 0.3 + rand() * 0.55 : 0.15 + rand() * (0.75 - p.skill * 0.45)), knows: rand() < (text ? p.skill * (q.kind === "sketch" ? 0.55 : 0.85) : p.skill), done: false };
            }
        }
        bump(r);
    }

    /** Bots answer when their planned moment comes, a little off when they "don't know". */
    function botMoves(r, q) {
        for (const p of r.players.values()) {
            if (!p.bot || !p.plan || p.plan.done || now() < p.plan.at) continue;
            p.plan.done = true;
            const k = p.plan.knows, wobble = (spread) => (rand() - 0.5) * 2 * spread * (k ? 0.25 : 1);
            let v = null;
            if (q.kind === "price") v = Math.max(99, Math.round(q.answer * (1 + wobble(0.6)) / 100) * 100 - 1);
            else if (q.kind === "year") v = Math.max(1990, Math.min(2026, q.answer + Math.round(wobble(6))));
            else if (q.kind === "meta") v = Math.max(20, Math.min(100, q.answer + Math.round(wobble(15))));
            else if (q.kind === "hilo") v = k ? q.answer : (q.answer === "h" ? "l" : "h");
            else if (KIND[q.kind] === "choice") v = k ? q.answer : [0, 1, 2, 3].filter(i => i !== q.answer)[Math.floor(rand() * 3)];
            else if (q.kind === "timeline") { v = q.answer.slice(); if (!k) { const i = Math.floor(rand() * 3); [v[i], v[i + 1]] = [v[i + 1], v[i]]; } }
            if (v !== null) { p.answer = v; p.answeredAt = now(); bump(r); continue; }
            if (TEXTISH.has(q.kind) && k) {
                const first = ![...r.players.values()].some(x => x.id !== p.id && x.id !== q.drawer && x.gained > 0);
                p.gained = 200 + Math.round(800 * Math.max(0, 1 - (now() - r.startedAt) / qlen(r))) + (first ? 150 : 0);
                p.answer = q.answer; p.answeredAt = now(); bump(r);
            }
        }
    }

    const speed = (r, p) => Math.max(0, 1 - (p.answeredAt - r.startedAt) / qlen(r));
    function closest(players, off, base) {
        const tried = players.filter(p => Number.isFinite(p.answer));
        const best = tried.length ? Math.min(...tried.map(off)) : null;
        for (const p of tried) p.gained = Math.max(0, Math.round(base(off(p)))) + (off(p) === best ? 250 : 0);
    }
    function reveal(r) {
        const q = r.questions[r.idx];
        const players = [...r.players.values()];
        if (q.kind === "price") closest(players, p => Math.abs(p.answer - q.answer), d => 1000 * (1 - d / Math.max(q.answer, 1)));
        else if (q.kind === "year") closest(players, p => Math.abs(p.answer - q.answer), d => 1000 - d * 150);
        else if (q.kind === "meta") closest(players, p => Math.abs(p.answer - q.answer), d => 1000 - d * 40);
        else if (q.kind === "hilo" || KIND[q.kind] === "choice") for (const p of players) p.gained = p.answer === q.answer ? 500 + Math.round(500 * speed(r, p)) : 0;
        else if (q.kind === "timeline") for (const p of players) {
            if (!Array.isArray(p.answer)) continue;
            const right = p.answer.filter((v, i) => v === q.answer[i]).length;
            p.gained = right * 200 + (right === 4 ? 200 + Math.round(400 * speed(r, p)) : 0);
        } else if (q.kind === "sketch") {
            const art = r.players.get(q.drawer);
            if (art) art.gained = Math.min(1000, 150 * players.filter(p => p.id !== q.drawer && p.gained > 0).length);
        } // name-the-game points are given when the right name comes in
        for (const p of players) p.score += p.gained;
        r.phase = "reveal"; r.deadline = now() + REVEAL_MS;
        bump(r);
    }

    /** A table game ends: everyone is ranked by the chips they finished with. */
    function finishTable(r) {
        const seats = r.table?.seats ?? [];
        const ranked = [...seats].sort((a, b) => b.stack - a.stack).map(s => ({ id: s.id, name: s.name, avatar: s.avatar, score: s.stack, bot: s.bot }));
        r.phase = "results"; r.deadline = 0;
        r.last = { game: r.game, ranked };
        if (rewards) { try { r.last.rewards = rewards.onFinish({ guildId: r.guildId, game: r.game, ranked }); } catch { /* the game still ends */ } }
        if (db?.noteArcade && r.guildId) { const top = ranked[0]?.score ?? 0; for (const p of ranked) { if (p.bot) continue; try { db.noteArcade(r.guildId, p.id, p.name, Math.max(0, p.score - 1000), top > 0 && p.score === top); } catch { /* fine */ } } }
        bump(r);
    }

    /** Blackjack, Connect Four or Liar's Dice is over. */
    function finishTurn(r, ranked) {
        r.phase = "results"; r.deadline = 0;
        r.last = { game: r.game, ranked, note: r.tg.log?.at(-1) ?? null };
        if (r.tg.kind === "connect4" && ranked.length === 2) { const l = ranked[1]; r.queue = [...(r.queue ?? []).filter(id => id !== l.id), l.id]; }
        if (rewards) { try { r.last.rewards = rewards.onFinish({ guildId: r.guildId, game: r.game, ranked }); } catch { /* fine */ } }
        if (db?.noteArcade && r.guildId) { for (const p of ranked) { if (p.bot) continue; try { db.noteArcade(r.guildId, p.id, p.name, p.score, p.id === ranked[0].id && p.score > 0); } catch { /* fine */ } } }
        r.tg = null; bump(r);
    }

    /** A pool game ends: the winner stays on, the other player goes to the back of the line. */
    function finishPool(r) {
        const g = r.pool, w = g.players.find(p => p.id === g.winner), l = g.players.find(p => p.id !== g.winner);
        const ranked = [w, l].filter(Boolean).map((p, i) => ({ id: p.id, name: p.name, avatar: p.avatar, bot: p.bot, score: i === 0 ? 2000 : 400 }));
        r.queue = [...(r.queue ?? []).filter(id => id !== l?.id), ...(l ? [l.id] : [])];
        r.phase = "results"; r.deadline = 0;
        r.last = { game: r.game, ranked, note: g.msg };
        if (rewards) { try { r.last.rewards = rewards.onFinish({ guildId: r.guildId, game: r.game, ranked }); } catch { /* fine */ } }
        if (db?.noteArcade && r.guildId) for (const p of ranked) { if (p.bot) continue; try { db.noteArcade(r.guildId, p.id, p.name, p.score, p.id === w?.id); } catch { /* fine */ } }
        bump(r);
    }

    /** A move at a table game: a poker action or a pool shot. */
    function move({ instance, userId, move: m }) {
        const r = room(instance); tick(r);
        const p = r.players.get(userId); if (p) p.seen = now();
        if (r.phase === "table" && r.tg) {
            const err = TURN_GAMES[r.tg.kind].act(r.tg, userId, m, { now: now(), rand, who: p ? { id: p.id, name: p.name, avatar: p.avatar } : null });
            if (err) throw new UserError(err);
            bump(r); tick(r);
            return view(r, userId);
        }
        if (r.phase === "table" && r.pool) {
            const err = poolShoot(r.pool, userId, m, { now: now(), rand });
            if (err) throw new UserError(err);
            bump(r);
            return view(r, userId);
        }
        if (r.phase !== "table" || !r.table) throw new UserError("There's no table game going.");
        const err = tableAct(r.table, userId, m, { now: now(), rand });
        if (err) throw new UserError(err);
        bump(r); tick(r);
        return view(r, userId);
    }

    function finish(r) {
        r.phase = "results"; r.deadline = 0;
        const ranked = [...r.players.values()].sort((a, b) => b.score - a.score);
        r.last = { game: r.game, ranked: ranked.map(p => ({ id: p.id, name: p.name, avatar: p.avatar, score: p.score, bot: Boolean(p.bot) })) };
        // XP for everyone who played, and any prize someone just won
        if (rewards) { try { r.last.rewards = rewards.onFinish({ guildId: r.guildId, game: r.game, ranked: r.last.ranked }); } catch { /* the game still ends */ } }
        if (db?.noteArcade && r.guildId) {
            const top = ranked[0]?.score ?? 0;
            for (const p of ranked) { if (p.bot) continue; try { db.noteArcade(r.guildId, p.id, p.name, p.score, top > 0 && p.score === top); } catch { /* the game still ends */ } }
        }
        bump(r);
    }

    /** The host picks the game and length, then starts it. Questions are drawn now so every round is ready. */
    async function start({ instance, userId, game, rounds }) {
        const r = room(instance);
        if (r.host !== userId) throw new UserError("Only the host can start the game.");
        if (r.phase === "question" || r.phase === "reveal" || r.phase === "table") throw new UserError("A game is already going.");
        if (!GAMES[game]) throw new UserError("Pick a game.");
        // On your own in a game for two or more? A bot takes the other seat, so Start always starts something.
        const cards = GAMES[game].table && !GAMES[game].turn && !GAMES[game].pool; // poker is no fun against one
        const least = cards ? (present(r).length < 2 ? 4 : 2) : game === "sketch" || GAMES[game].pool ? 2 : GAMES[game].turn ? TURN_GAMES[GAMES[game].turn].min ?? 1 : 1;
        while (!r.loading && present(r).length < least && [...r.players.values()].filter(p => p.bot).length < MAX_BOTS) control({ instance, userId, action: "addbot" });
        if (game === "sketch" && present(r).length < 2) throw new UserError("Sketch It needs at least 2 players: someone has to guess!");
        if (r.loading) throw new UserError("Getting the games ready…");
        if (GAMES[game].turn) {
            const G = TURN_GAMES[GAMES[game].turn], here = present(r);
            // two-player games seat the last winner and whoever has waited longest; the others fill up to the table size
            const q = (r.queue ?? []).filter(id => here.some(p => p.id === id));
            let order = [...here.filter(p => !q.includes(p.id)), ...q.map(id => here.find(p => p.id === id))];
            const lastWinner = r.last?.game === game ? r.last.ranked?.[0]?.id : null;
            if (lastWinner && order.some(p => p.id === lastWinner)) order.unshift(...order.splice(order.findIndex(p => p.id === lastWinner), 1));
            if (order.length < G.min) throw new UserError(`${GAMES[game].name} needs ${G.min} players. Add a bot to play against.`);
            if (G.max === 2) order = order.slice(0, 2); else if (order.length > G.max) throw new UserError(`${GAMES[game].name} seats ${G.max}. Take a bot or two out first.`);
            Object.assign(r, { game, phase: "table", tg: G.create(order, { rand, now: now(), guildId: r.guildId, instance: r.id, db }), pool: null, table: null, questions: [], idx: -1, last: null });
            r.queue = here.filter(p => !order.includes(p)).map(p => p.id);
            bump(r);
            return view(r, userId);
        }
        if (GAMES[game].pool) {
            // two at the table: the winner of the last game (if still here) and whoever has waited longest
            const here = present(r), q = (r.queue ?? []).filter(id => here.some(p => p.id === id));
            const order = [...here.filter(p => !q.includes(p.id)), ...q.map(id => here.find(p => p.id === id))];
            const lastWinner = r.last?.game === game ? r.last.ranked?.[0]?.id : null;
            if (lastWinner && order.some(p => p.id === lastWinner)) order.unshift(...order.splice(order.findIndex(p => p.id === lastWinner), 1));
            if (order.length < 2) throw new UserError(`${GAMES[game].name} needs 2 players. Add a bot to play against.`);
            Object.assign(r, { game, phase: "table", tg: null, pool: newPool(game, order.slice(0, 2), { rand, now: now() }), table: null, questions: [], idx: -1, last: null });
            r.queue = order.slice(2).map(p => p.id);
            bump(r);
            return view(r, userId);
        }
        if (GAMES[game].table) {
            const seated = present(r);
            if (seated.length < 2) throw new UserError(`${GAMES[game].name} needs at least 2 players. Add a bot to play on your own.`);
            if (seated.length > MAX_SEATS) throw new UserError(`The table seats ${MAX_SEATS}. Take a bot or two out first.`);
            Object.assign(r, { game, phase: "table", table: newTable(seated, { rand, now: now() }), pool: null, tg: null, questions: [], idx: -1, last: null });
            for (const p of r.players.values()) p.score = 0;
            bump(r);
            return view(r, userId);
        }
        let n = [5, 8, 10].includes(Number(rounds)) ? Number(rounds) : 5;
        if (game === "sketch") n = Math.min(n, Math.max(2, present(r).length * 2)); // everyone draws once or twice
        r.loading = true; bump(r);
        try {
            const per = game === "timeline" ? 5 : game === "mix" ? 3 : 2;
            const ids = shuffle(pool, rand).slice(0, Math.min(pool.length, n * per + 12));
            const facts = (await Promise.all(ids.map(id => loadFacts(id).catch(() => null)))).filter(Boolean);
            const qs = buildQuestions(game, facts, n, rand);
            if (qs.length < Math.min(3, n)) throw new UserError("I couldn't reach Steam for game info just now. Try again in a minute.");
            Object.assign(r, { game, rounds: qs.length, questions: qs, last: null, turn: Math.floor(rand() * 100) });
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
        const lock = v => { if (p.answer === null) { p.answer = v; p.answeredAt = now(); } };
        if (q.kind === "price") {
            const cents = Math.round(Number(String(value).replace(/[$,\s]/g, "")) * 100);
            if (!Number.isFinite(cents) || cents < 0 || cents > 100_000) throw new UserError("Type a price, like 19.99.");
            lock(cents);
        } else if (q.kind === "year") {
            const y = Math.round(Number(value));
            if (!(y >= 1970 && y <= 2035)) throw new UserError("Pick a year.");
            lock(y);
        } else if (q.kind === "meta") {
            const m = Math.round(Number(value));
            if (!(m >= 0 && m <= 100)) throw new UserError("Pick a score from 0 to 100.");
            lock(m);
        } else if (q.kind === "hilo") {
            if (value !== "h" && value !== "l") throw new UserError("Pick higher or lower.");
            lock(value);
        } else if (KIND[q.kind] === "choice") {
            const i = Number(value);
            if (!Number.isInteger(i) || i < 0 || i >= q.choices.length) throw new UserError("Pick one of the answers.");
            lock(i);
        } else if (q.kind === "timeline") {
            const order = Array.isArray(value) ? value.map(Number) : [];
            if (order.length !== 4 || new Set(order).size !== 4 || order.some(i => !(i >= 0 && i < 4))) throw new UserError("Put all four games in order.");
            lock(order);
        } else {
            if (q.kind === "sketch" && p.id === q.drawer) throw new UserError("You're the one drawing!");
            if (p.gained > 0) return { view: view(r, userId), result: "already" };
            if (p.guesses >= 15) throw new UserError("That's enough guesses for this one.");
            p.guesses++;
            if (nameMatches(value, q.answer)) {
                const first = ![...r.players.values()].some(x => x.id !== p.id && x.id !== q.drawer && x.gained > 0);
                p.gained = 200 + Math.round(800 * Math.max(0, 1 - (now() - r.startedAt) / qlen(r))) + (first ? 150 : 0);
                p.answer = q.answer; p.answeredAt = now(); result = "right";
            } else {
                result = "wrong";
                // so everyone can see the guesses fly by (never a right one)
                if (q.kind === "sketch") { q.feed = [...(q.feed ?? []), { name: p.name, text: String(value).slice(0, 40) }].slice(-12); }
            }
        }
        bump(r); tick(r);
        return { view: view(r, userId), result };
    }

    /** Sketch It: the artist sends new strokes, clears the canvas or takes the last stroke back. */
    function draw({ instance, userId, strokes = [], action = null }) {
        const r = room(instance); tick(r);
        const q = r.questions[r.idx];
        if (r.phase !== "question" || q?.kind !== "sketch" || q.drawer !== userId) throw new UserError("It's not your turn to draw.");
        const p = r.players.get(userId); if (p) p.seen = now();
        if (action === "clear") { r.strokes = []; r.gen++; }
        else if (action === "undo") { r.strokes.pop(); r.gen++; }
        for (const s of (Array.isArray(strokes) ? strokes : []).slice(0, 40)) {
            if (r.strokes.length >= MAX_STROKES) break;
            const pts = (Array.isArray(s?.p) ? s.p : []).slice(0, 400).map(n => Math.max(0, Math.min(1000, Math.round(Number(n) || 0))));
            if (pts.length < 2) continue;
            const c = /^#[0-9a-f]{6}$/i.test(String(s.c)) ? String(s.c) : "#ffffff";
            const w = [4, 10, 24, 60].includes(Number(s.w)) ? Number(s.w) : 10;
            r.strokes.push({ c, w, p: pts });
        }
        bump(r);
        return { gen: r.gen, count: r.strokes.length };
    }

    /** What one player sees. Answers stay hidden until the reveal; during a question you see who has answered, not what. */
    function view(r, me, opts = {}) {
        const { since = 0, gen = -1 } = opts;
        const q = r.questions[r.idx] ?? null, open = r.phase === "question";
        const fmtAns = (p) => {
            if (!q || p.answer === null || p.answer === undefined) return null;
            if (q.kind === "price") return usd(p.answer);
            if (q.kind === "year") return String(p.answer);
            if (q.kind === "meta") return String(p.answer);
            if (q.kind === "hilo") return p.answer === "h" ? "Higher" : "Lower";
            if (KIND[q.kind] === "choice") return q.choices[p.answer] ?? null;
            if (q.kind === "timeline") return `${p.answer.filter((v, i) => v === q.answer[i]).length} of 4 in place`;
            return null;
        };
        const players = [...r.players.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).map(p => ({
            id: p.id, name: p.name, avatar: p.avatar, score: p.score, host: p.id === r.host, bot: Boolean(p.bot), drawing: q?.kind === "sketch" && q.drawer === p.id,
            answered: q ? answered(q, p) : false,
            ...(r.phase === "reveal" ? { answer: fmtAns(p), pick: KIND[q?.kind] === "choice" ? p.answer : undefined, gained: p.gained } : {})
        }));
        let question = null;
        if (q) {
            const elapsed = (now() - r.startedAt) / qlen(r);
            const base = { kind: q.kind, title: GAMES[q.kind].name, emoji: GAMES[q.kind].emoji };
            const g = q.game ? { name: q.game.name, header: q.game.header, year: q.game.year, genres: q.game.genres } : null;
            if (q.kind === "price" || q.kind === "meta") question = { ...base, game: g };
            else if (q.kind === "year") question = { ...base, game: { name: g.name, header: g.header, genres: g.genres } };
            else if (q.kind === "hilo") question = { ...base, label: q.label, a: q.a, b: { name: q.b.name, header: q.b.header, year: q.b.year } };
            else if (q.kind === "quick") question = { ...base, shot: q.shot, choices: q.choices };
            else if (q.kind === "blurb") question = { ...base, text: q.text, genres: q.genres, choices: q.choices };
            else if (q.kind === "dev") question = { ...base, game: g, choices: q.choices };
            else if (q.kind === "timeline") question = { ...base, games: q.games.map(x => ({ name: x.name, header: x.header, ...(open ? {} : { year: x.year }) })) };
            else if (q.kind === "guess" || q.kind === "zoom") question = { ...base, shot: q.shot, focus: q.focus ?? null, hint: { year: open && elapsed < 0.35 ? null : q.hint.year, genres: open && elapsed < 0.6 ? null : q.hint.genres, dev: open && elapsed < 0.8 ? null : q.hint.dev } };
            else if (q.kind === "sketch") {
                const mine = q.drawer === me;
                const fresh = gen !== r.gen;
                question = { ...base, drawer: q.drawer, drawerName: r.players.get(q.drawer)?.name ?? "Someone", word: mine || !open ? q.answer : null,
                    hint: wordHint(q.answer, open ? Math.max(0, (elapsed - 0.4) / 0.6) : 1), ref: mine && open ? q.game.header : null, feed: q.feed ?? [],
                    gen: r.gen, total: r.strokes.length, from: fresh ? 0 : Math.min(since, r.strokes.length), strokes: mine && open ? [] : r.strokes.slice(fresh ? 0 : Math.min(since, r.strokes.length)) };
            }
            if (!open) {
                question.answer = q.kind === "price" ? usd(q.answer) : q.kind === "hilo" ? { dir: q.answer === "h" ? "Higher" : "Lower", value: q.bValue }
                    : KIND[q.kind] === "choice" ? q.answer : q.kind === "timeline" ? q.answer : q.answer;
                if (q.kind === "meta") question.answer = `${q.answer} / 100`;
                if (q.game) question.reveal = { name: q.game.name, header: q.game.header, appid: q.game.appid, year: q.game.year };
                if (q.kind === "year") question.reveal.shot = q.shot;
            }
        }
        const mine = r.players.get(me);
        return {
            room: r.id, version: r.version, phase: r.phase, loading: Boolean(r.loading), game: r.game, games: GAMES, groups: GROUPS, rounds: r.rounds,
            round: r.idx + 1, total: r.questions.length, host: r.host, me, isHost: r.host === me,
            serverNow: now(), deadline: r.deadline, startedAt: r.startedAt, seconds: q ? q.seconds : GAMES[r.game].seconds,
            players, question, table: r.phase === "table" && r.table ? tableView(r.table, me) : null,
            pool: r.phase === "table" && r.pool ? poolView(r.pool, me, opts.seenShot) : null,
            turn: r.phase === "table" && r.tg ? TURN_GAMES[r.tg.kind].view(r.tg, me) : null,
            results: r.phase === "results" && r.last ? { game: r.last.game, note: r.last.note ?? null, ranked: r.last.ranked, mine: r.last.rewards?.players?.[me] ?? null, prizes: r.last.rewards?.prizes ?? [] } : null,
            level: rewards && !String(me).startsWith("bot:") ? rewards.level(me) : null,
            daily: (r.phase === "lobby" || r.phase === "results") && !String(me).startsWith("bot:") ? rewards?.daily?.(me) ?? null : null,
            prizes: r.phase === "lobby" || r.phase === "results" ? (rewards?.showcase(r.guildId) ?? []) : [],
            you: mine ? { answer: mine.answer === null ? null : fmtAns(mine) ?? mine.answer, raw: mine.answer, gained: open && !TEXTISH.has(q?.kind) ? null : mine.gained, guesses: mine.guesses } : null
        };
    }

    function control({ instance, userId, action, game, rounds }) {
        const r = room(instance);
        if (r.host !== userId) throw new UserError("Only the host can do that.");
        if (action === "settings") { if (GAMES[game]) r.game = game; if ([5, 8, 10].includes(Number(rounds))) r.rounds = Number(rounds); }
        else if (action === "addbot") {
            if (r.phase === "question" || r.phase === "reveal" || r.phase === "table") throw new UserError("Add bots between games.");
            const bots = [...r.players.values()].filter(p => p.bot);
            if (bots.length >= MAX_BOTS) throw new UserError(`Up to ${MAX_BOTS} bots.`);
            if (r.players.size >= MAX_PLAYERS) throw new UserError(`This room is full (${MAX_PLAYERS} players).`);
            const [name, skill] = BOTS.find(([n]) => !bots.some(b => b.name === n)) ?? ["Bot", 0.5];
            const id = `bot:${name.toLowerCase()}`;
            r.players.set(id, { id, name, avatar: null, bot: true, skill, score: 0, seen: now(), answer: null, answeredAt: 0, gained: 0, guesses: 0 });
        } else if (action === "removebot") {
            const id = String(game ?? "");
            if (r.players.get(id)?.bot) r.players.delete(id);
        }
        else if (action === "lobby") { r.phase = "lobby"; r.idx = -1; r.questions = []; r.table = null; r.pool = null; r.tg = null; for (const p of r.players.values()) { p.score = 0; p.answer = null; p.gained = 0; } }
        else if (action === "skip" && r.phase === "question") reveal(r);
        else if (action === "end" && r.phase === "table" && r.tg) { r.tg.over = true; if (r.tg.kind === "connect4" && (r.tg.winner === null || r.tg.winner === undefined)) r.tg.winner = -1; finishTurn(r, TURN_GAMES[r.tg.kind].ranked(r.tg)); }
        else if (action === "end" && r.phase === "table") { if (r.pool) { const g = r.pool; if (!g.over) { const lead = g.players[0]; g.winner = lead.id; g.over = true; g.msg = "The host ended the game."; } finishPool(r); } else finishTable(r); }
        else if (action === "next" && r.phase === "reveal") { if (r.idx + 1 >= r.questions.length) finish(r); else ask(r, r.idx + 1); }
        bump(r);
        return view(r, userId);
    }

    /** A player checking in (every second or so). Keeps them in the room and moves the game along. */
    function state({ instance, userId, since = 0, gen = -1, seenShot = -1 }) {
        const r = room(instance);
        const p = r.players.get(userId);
        if (!p) throw new UserError("Join the game first.");
        p.seen = now(); r.touched = now();
        tick(r);
        return view(r, userId, { since: Number(since) || 0, gen: Number.isFinite(Number(gen)) ? Number(gen) : -1, seenShot: seenShot === null || seenShot === undefined ? -1 : Number(seenShot) });
    }

    const leaderboard = guild => (db?.arcadeTop && guild ? db.arcadeTop(guild, 10) : []);
    const standings = (guild, me) => (rewards?.standings && guild ? rewards.standings(guild, me) : []);
    return { join, start, answer, draw, move, control, state, leaderboard, standings, rooms: () => rooms.size, _rooms: rooms };
}
