// Games for a voice channel to play with the music bot: name that tune, boss fights, votes, a station bracket, pass the aux and
// bingo. People play from Discord (buttons, or typing next to the game), the web player's chat and a linked Twitch chat. The
// Crowd stage overlay shows it all.
import { randomUUID } from "node:crypto";
import { UserError } from "./errors.js";
import { CATEGORIES } from "./stations.js";

export const GAMES = {
    quiz: { icon: "🎵", name: "Name that tune", blurb: "I hop between stations and hide the song. Type its name first for points." },
    boss: { icon: "⚔️", name: "Boss fight", blurb: "Every message is a hit. The top fighter picks what plays next." },
    vote: { icon: "🗳️", name: "What plays next", blurb: "Three stations, thirty seconds. The one with the most votes goes on." },
    cup: { icon: "🏆", name: "Station bracket", blurb: "Eight stations go head to head until one is left, and it plays." },
    aux: { icon: "🎧", name: "Pass the aux", blurb: "Join the hat, get drawn, pick what plays. Everyone says keep or pass." },
    sing: { icon: "🎤", name: "Karaoke", blurb: "Line up for the mic. New songs on the station bring up their lyrics, and the room rates the singer." },
    bingo: { icon: "🎱", name: "Bingo", blurb: "A board of things that might happen tonight. Call them, tick them off, get a line." }
};
export const BOSSES = ["Tape Tantrum", "Static Stan", "The Endless Load", "Gulpwoofer", "Count Crackle", "Feedback Fang"]; // the overlay draws them in this order
export const SQUARES = ["Someone's mic is too loud", "\"Can you hear me?\"", "Somebody sings along", "A dog barks", "\"One more game\"", "Someone falls asleep", "\"Lag!\"", "A phone rings", "Someone eats on mic", "\"Wait, what?\"", "Somebody leaves for food", "An old song everyone knows", "\"My bad\"", "Someone joins late", "Keyboard sounds like rain", "Everybody laughs at once", "\"Who picked this?\"", "Someone forgets they're muted", "A door slams", "\"I'm lagging\"", "Someone tells a long story", "Somebody rage quits", "\"Trust me\"", "The bass drops", "Someone says goodnight and stays", "An argument about food"];

const cut = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
export const norm = s => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’]/g, "").replace(/&/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\band\b/g, " ").replace(/\s+/g, " ").trim().replace(/^(the|a) /, "");
function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
    return row[b.length];
}
/** Right, or a typo or two away from it, on its own or inside a sentence. */
export function fits(guess, answer) {
    const g = norm(guess).slice(0, 200), a = norm(answer); if (!g || !a) return false;
    if (g === a || g.replace(/ /g, "") === a.replace(/ /g, "") || (a.length >= 4 && ` ${g} `.includes(` ${a} `))) return true;
    return a.length >= 6 && Math.abs(g.length - a.length) <= 3 && distance(g, a) <= Math.max(1, Math.floor(a.length * 0.15));
}
/** The name people would type: without "(Remix)", "feat." and what else gets tacked on. */
export const plain = t => { const s = cut(String(t).replace(/[([{].*?[)\]}]/g, " ").replace(/\s+(feat\.?|ft\.?|prod\.?)\s.*$/i, ""), 120); return s || cut(t, 120); };
const lead = a => cut(String(a).split(/,| & | x | \/ | feat\.? | ft\.? | featuring /i)[0], 80);
export const slots = (t, firsts) => { let start = true; return [...t].map(c => { if (/[\p{L}\p{N}]/u.test(c)) { const out = firsts && start ? c : "_"; start = false; return out; } start = c === " "; return c === "_" ? "-" : c; }).join(""); };
const mostlyLatin = s => { const l = s.match(/\p{L}/gu) ?? []; return l.length > 0 && l.filter(c => /\p{Script=Latin}/u.test(c)).length / l.length > 0.8; };
const clean = s => ({ url: s.url, title: s.title, artist: s.artist ?? "", genre: s.genre ?? null, cat: s.cat ?? null, thumb: s.thumb ?? null, duration: s.duration ?? null, live: true, radio: true });

const ROUND_MS = 75_000, HOP_MS = 12_000, SAID_MS = 9_000, VOTE_MS = 30_000, MATCH_MS = 20_000, WON_MS = 4_500, HAT_MS = 25_000, PICK_MS = 75_000, KEEP_MS = 90_000, BOSS_MS = 180_000, STARS_MS = 9_000, WALK_MS = 6_000, WALK_AGAIN = 20 * 60_000;
const BOTTOM = { min: 1, max: 5 };

/**
 * music: the player. stations: { pick(cat) }. show(gid, state, words): keeps the game's Discord post up to date.
 * Everything runs on tick(), once a second.
 */
export function createCrowdGames({ db, music, stations, show = () => {}, humans = () => 0, lyrics = async () => ({ lines: [] }), now = () => Date.now(), random = Math.random, log = () => {} }) {
    const rooms = new Map(), feeds = new Map();
    const pickOne = a => a[Math.floor(random() * a.length)];
    const mix = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    const room = gid => { gid = String(gid); let r = rooms.get(gid); if (!r) rooms.set(gid, r = { gid, game: null, g: null, by: null, channelId: null, voiceId: null, chat: new Map(), hero: null, note: "", walks: [], walk: null, walked: new Map(), names: new Map(), last: 0, dirty: false }); return r; };
    // someone who asked not to be on stream still plays, without their name
    const dress = who => (db.getMeta?.(`crewhide:${who.id}`) === "1" ? { ...who, name: "Someone" } : who);
    const on = gid => rooms.get(String(gid))?.game ?? null;
    const style = gid => { const s = db.getMeta?.(`crowdstyle:${gid}`) ?? ""; return CATEGORIES.some(c => c[0] === s) ? s : ""; };
    const setStyle = (gid, cat) => db.setMeta(`crowdstyle:${gid}`, CATEGORIES.some(c => c[0] === cat) ? cat : "");
    const squares = gid => { try { const l = JSON.parse(db.getMeta?.(`crowdbingo:${gid}`) || "null"); return Array.isArray(l) && l.length >= 9 ? l : SQUARES; } catch { return SQUARES; } };
    function setSquares(gid, list) {
        const l = [...new Set((Array.isArray(list) ? list : []).map(s => cut(s, 40)).filter(Boolean))].slice(0, 60);
        if (!l.length) { db.delMeta(`crowdbingo:${gid}`); return SQUARES; }
        if (l.length < 9) throw new UserError("Bingo needs at least 9 squares.");
        db.setMeta(`crowdbingo:${gid}`, JSON.stringify(l)); return l;
    }
    // ---------- walk-ups ----------
    /** "" is off, "1" on, "2" on with lines people write themselves. */
    const walks = gid => { const v = db.getMeta?.(`crowdwalk:${gid}`) ?? ""; return v === "1" || v === "2" ? v : ""; };
    const setWalks = (gid, v) => (v === "1" || v === "2" ? db.setMeta(`crowdwalk:${gid}`, v) : db.delMeta(`crowdwalk:${gid}`));
    const hello = (gid, id) => cut(db.getMeta?.(`crowdhello:${gid}:${id}`) ?? "", 40);
    function setHello(gid, id, text) {
        if (walks(gid) !== "2") throw new UserError("People can't write their own line in this server.");
        const t = cut(text, 40); if (/https?:|www\.|discord\.gg|@(everyone|here)/i.test(t)) throw new UserError("No links or pings in your line, please.");
        if (t) db.setMeta(`crowdhello:${gid}:${id}`, t); else db.delMeta(`crowdhello:${gid}:${id}`); return t;
    }
    /** Somebody came into the channel the bot plays in. */
    function enter(gid, who) {
        gid = String(gid); if (!walks(gid) || !feeds.has(gid) || db.getMeta?.(`crewhide:${who.id}`) === "1") return false; const r = room(gid), t = now();
        if (t - (r.walked.get(who.id) ?? -Infinity) < WALK_AGAIN || r.walks.length > 5) return false; r.walked.set(who.id, t); if (r.walked.size > 300) r.walked.delete(r.walked.keys().next().value);
        r.last = t; r.walks.push({ id: randomUUID().slice(0, 12), name: cut(who.name, 30), hello: (walks(gid) === "2" && hello(gid, who.id)) || "Making their entrance", seconds: 5 }); return true;
    }

    const points = (gid, who, p) => { if (/^\d{15,21}$/.test(who)) try { db.addCrowd(gid, who, p); } catch (e) { log(`points: ${e.message}`); } }; // Twitch viewers only score inside the game

    // ---------- telling everyone ----------
    function changed(r, words = null) { if (words) r.note = words; r.dirty = true; push(r); }
    function push(r) { const line = `event: crowd\ndata: ${JSON.stringify(state(r.gid))}\n\n`; for (const f of feeds.get(r.gid) ?? []) f(line); }
    /** An open Crowd stage overlay. Returns what to call when it closes. */
    function watch(gid, send) { gid = String(gid); const s = feeds.get(gid) ?? new Set(); s.add(send); feeds.set(gid, s); send(`event: crowd\ndata: ${JSON.stringify(state(gid))}\n\n`); return () => { s.delete(send); if (!s.size && feeds.get(gid) === s) feeds.delete(gid); }; }

    const board = m => [...m].sort((a, b) => b[1].n - a[1].n).slice(0, 5).map(([, v]) => [cut(v.name, 30), v.n]);
    const add = (m, who, n) => { const v = m.get(who.id) ?? { name: who.name, n: 0 }; v.n += n; v.name = who.name; m.set(who.id, v); return v.n; };
    /** What the overlay draws. */
    function state(gid) {
        const r = rooms.get(String(gid)), t = now(), left = x => Math.max(0, Math.round(x - t)), out = { quiz: null, walk: null, boss: null, vote: null, bingo: null, aux: null, cup: null, note: null, theme: null, sing: null, bet: null, age: 0 };
        if (r?.walk && t - r.walk.at < WALK_MS) { const { at: _at, ...w } = r.walk; out.walk = w; }
        const g = r?.g; if (!g) return out;
        if (r.game === "sing") out.sing = singing(g, t);
        if (r.game === "quiz") {
            if (g.step === "hop") out.quiz = { round: g.round, of: g.of, blanks: "? ? ?", hint: "Finding a song…", left: 0, all: 1, board: board(g.score), said: null };
            else if (g.song) out.quiz = { round: g.round, of: g.of, blanks: slots(g.title, g.hints > 0), hint: g.hints > 1 || g.artistBy ? `${g.artistBy ? "And the title? " : ""}It's by ${g.artist}` : g.hints ? "First letters are in" : "", left: left(g.until), all: ROUND_MS, board: board(g.score), said: g.step === "said" ? { who: g.by, title: g.title, artist: g.artist, points: g.pts, cover: g.song.cover ?? "" } : null };
        }
        if (r.game === "boss") out.boss = { id: g.id, kind: g.kind, name: BOSSES[g.kind], hp: g.hp, max: g.max, left: left(g.until), top: board(g.hit), hits: g.fresh.filter(x => t - x.at < 1500).slice(-8).map(x => [cut(x.name, 30), x.d, x.big ? 1 : 0]), end: g.end, hero: g.end === "won" ? cut(r.hero?.name, 30) : "" };
        if (r.game === "vote") out.vote = { left: left(g.until), all: VOTE_MS, won: g.won, opts: g.opts.map((o, i) => ({ title: o.title, artist: o.genre ?? "", cover: o.thumb ?? "", n: [...g.votes.values()].filter(v => v === i).length })) };
        if (r.game === "cup") {
            const side = (s, i) => ({ title: s.title, artist: s.genre ?? "", cover: s.thumb ?? "", n: [...g.votes.values()].filter(v => v === i).length });
            out.cup = g.champ ? { id: g.id, champ: side(g.champ, 0), size: g.size } : { id: g.id, round: roundName(g), match: g.match + 1, of: g.line.length / 2, a: side(g.line[g.match * 2], 0), b: side(g.line[g.match * 2 + 1], 1), won: g.won, left: left(g.until), all: MATCH_MS, size: g.size, tree: g.tree };
        }
        if (r.game === "aux") out.aux = { step: g.step, who: g.who?.name ?? "", title: g.title, cover: "", keep: [...g.votes.values()].filter(v => v === 0).length, pass: [...g.votes.values()].filter(v => v === 1).length, streak: g.streak, most: 3, hat: g.hat.size, word: g.word, left: left(g.until), all: g.step === "hat" ? HAT_MS : PICK_MS };
        if (r.game === "bingo") out.bingo = { id: g.id, size: g.size, cells: g.cells.map(c => ({ t: c.t, on: c.on, n: c.called.size })), line: g.line, won: g.won };
        return out;
    }
    // ---------- karaoke ----------
    const AHEAD = 300; // the overlay is a moment behind
    const rated = m => { const l = [...m.values()]; return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; };
    function singing(g, t) {
        if (g.done && t < g.done.until) { const { until: _u, ...d } = g.done; return { id: g.id, ...d }; }
        const title = g.song?.title ?? "", out = { id: g.id, title, artist: g.song?.artist ?? "", who: g.who?.name ?? "", votes: g.marks.size, avg: Math.round(rated(g.marks) * 10) / 10, line_up: [...g.hat.values()].slice(0, 10) };
        if (!g.lines.length) return { ...out, wait: true };
        const at = t - g.since + AHEAD, i = g.lines.findLastIndex(l => l[0] <= at), next = g.lines[i + 1]?.[0] ?? (i >= 0 ? g.lines[i][0] + 6000 : 0), stops = i >= 0 ? Math.min(next, g.lines[i][0] + 8000) : 0;
        return { ...out, title: g.who ? `${cut(g.who.name, 30)} sings ${title}` : title, line: i >= 0 ? g.lines[i][1] : "", next: g.lines[i + 1]?.[1] ?? "", n: i, from: i >= 0 ? Math.max(0, at - g.lines[i][0]) : 0, length: i >= 0 ? Math.max(1, stops - g.lines[i][0]) : 1, until: i < 0 ? Math.max(1, next - at) : 0, score: g.marks.size ? `★ ${out.avg}` : "", word: "", streak: 0 };
    }
    /** Sends each line right when it's sung. */
    function follow(r, g) {
        clearTimeout(g.timer); if (r.g !== g || !g.lines.length) return; push(r); const at = now() - g.since + AHEAD, next = g.lines.find(l => l[0] > at); if (!next) return;
        g.timer = setTimeout(() => follow(r, g), Math.max(20, next[0] - at)); g.timer.unref?.();
    }
    /** The song is over: the stars, if anyone gave some. */
    function bow(r) {
        const g = r.g, { who, song } = g, n = g.marks.size, avg = rated(g.marks); let words = null; clearTimeout(g.timer);
        if (g.lines.length && n) {
            const stars = Math.max(1, Math.min(5, Math.round(avg))); g.done = { stars, score: Math.round(avg * 20), title: song.title, word: who ? `${cut(who.name, 30)}, ${song.title}` : song.title, until: now() + STARS_MS };
            words = `${who ? `**${cut(who.name, 30)}**` : "The room"} sang **${cut(song.title, 60)}** and got ${"⭐".repeat(stars)} from ${n} vote${n === 1 ? "" : "s"}.`; if (who && avg >= 4 && n > 1) points(r.gid, who.id, { wins: 1 });
        }
        Object.assign(g, { lines: [], song: null, who: null, marks: new Map() }); return words;
    }
    async function stage(r, song, track) {
        const g = r.g, before = bow(r), say = w => changed(r, [before, w].filter(Boolean).join("\n") || null); g.url = track.url; g.song = song ? { title: plain(song.title), artist: song.artist } : null; const mine = g.song;
        if (!song) { say(null); return; } if (!song.since) { say(`**${cut(song.title, 60)}** is already going. The lyrics start with the next song.`); return; }
        const l = await Promise.resolve(lyrics(song.title, song.artist, song.seconds)).catch(() => null); if (r.g !== g || g.song !== mine) return;
        const lines = (l?.lines ?? []).filter(x => x[1] && x[1] !== "♪"); if (lines.length < 4) { say(`No lyrics to follow for **${cut(song.title, 60)}**. Waiting for the next song.`); return; }
        const id = [...g.hat.keys()][0]; if (id) { g.who = { id, name: g.hat.get(id) }; g.hat.delete(id); } Object.assign(g, { lines, since: song.since, marks: new Map() }); r.last = now();
        const what = `**${cut(g.song.title, 60)}** by **${cut(song.artist, 40)}**`; say(g.who ? `**${cut(g.who.name, 30)}**, you're up! ${what}. Everyone else, give them stars.` : `${what}. Nobody's in line, so this one's for everyone!`); follow(r, g);
    }
    const starsIn = m => { const e = [...m.matchAll(/⭐|★/g)].length; if (e) return Math.min(5, e); const n = /^!?([1-5])(\s*(stars?|\/\s*5))?$/i.exec(m); return n ? Number(n[1]) : 0; };
    function rate(r, who, n) { const g = r.g; if (!g.lines.length || !(n >= 1 && n <= 5) || who.id === g.who?.id) return false; if (g.marks.get(who.id) !== n) { g.marks.set(who.id, n); changed(r); } return true; }

    const roundName = g => (g.line.length === 2 ? "The final" : g.line.length === 4 ? "Semifinals" : g.line.length === 8 ? "Quarterfinals" : `Round of ${g.line.length}`);

    // ---------- starting and stopping ----------
    const mayRun = (gid, userId) => { const a = music.access(gid, userId); return Boolean(a?.dj || a?.isManager); };
    async function start(gid, who, game, { channelId = null, size = null, rounds = null } = {}) {
        gid = String(gid); who = dress(who); if (!GAMES[game]) throw new UserError("I don't know that game.");
        if (!mayRun(gid, who.id)) throw new UserError("Only DJs and managers can start a game here.");
        const r = room(gid); if (r.game) throw new UserError(`${GAMES[r.game].name} is still going. Stop it first.`);
        if (r.starting) throw new UserError("One second, a game is already starting.");
        r.starting = true;
        try {
            const music_ = !["boss", "bingo"].includes(game); let list = [];
            if (music_) {
                if (!db.getMusicSettings(gid).radio) throw new UserError("Live radio is turned off in this server, and this game plays it. A manager can turn it on in the music settings.");
                music.who(gid, who.id);
                list = mix(await stations.pick(style(gid) || null, 60)); if (list.length < (game === "cup" ? 4 : 3)) list = mix(await stations.pick(null, 60));
                if (list.length < 3) throw new UserError("None of the stations answered just now. Try again in a minute.");
            }
            const base = { id: randomUUID().slice(0, 12) }, t = now();
            if (game === "quiz") r.g = { ...base, step: "hop", round: 1, of: Math.max(BOTTOM.min, Math.min(20, Math.round(Number(rounds)) || 5)), pool: list, tried: 0, done: new Set(), score: new Map(), until: 0, song: null, hints: 0 };
            if (game === "boss") { const n = Math.max(3, Math.min(60, humans(gid))), max = n * 30; r.g = { ...base, kind: Math.floor(random() * BOSSES.length), hp: max, max, until: t + BOSS_MS, hit: new Map(), last: new Map(), fresh: [], end: "" }; }
            if (game === "vote") r.g = { ...base, opts: spread(list, 3).map(clean), votes: new Map(), won: -1, until: t + VOTE_MS };
            if (game === "cup") { const n = list.length >= 8 && size !== 4 ? 8 : 4; r.g = { ...base, size: n, line: spread(list, n).map(clean), match: 0, next: [], votes: new Map(), won: -1, tree: [[]], champ: null, until: t + MATCH_MS }; }
            if (game === "aux") r.g = { ...base, step: "hat", who: null, title: "", hat: new Map(), votes: new Map(), streak: 0, word: "", until: t + HAT_MS };
            if (game === "sing") r.g = { ...base, hat: new Map(), who: null, song: null, lines: [], since: 0, marks: new Map(), done: null, url: "" };
            if (game === "bingo") { const n = size === 3 ? 3 : 4, all = mix(squares(gid)).slice(0, n * n); const m = all.length < 16 ? 3 : n; r.g = { ...base, size: m, cells: all.slice(0, m * m).map(x => ({ t: x, on: false, called: new Map() })), line: [], won: [] }; }
            r.game = game; r.by = who; r.hero = null; r.channelId = channelId; r.last = t; r.fresh = true;
            changed(r, `${GAMES[game].blurb}`);
            if (game === "quiz") { music.veilChanged(gid); await hop(r); }
            if (game === "sing") {
                const cur = music.tracks?.(gid)[0], had = music.song?.(gid), wait = "Line up for the mic. The lyrics start with the station's next song.";
                if (cur?.live) { r.g.url = cur.url; if (had) await stage(r, had, cur); else changed(r, wait); }
                else {
                    let ok = false; for (const s of list.slice(0, 6)) try { const c = clean(s); r.g.url = c.url; await put(r, c); ok = true; break; } catch (e) { if (e instanceof UserError && !music.status(gid).active) throw e; }
                    if (!ok) throw new UserError("None of the stations answered just now. Try again in a minute."); changed(r, wait);
                }
            }
            return state(gid);
        } catch (e) { r.game = r.g = null; throw e; } finally { r.starting = false; }
    }
    /** Different kinds of music first, so a vote isn't three of the same. */
    function spread(list, n) { const out = [], seen = new Set(); for (const s of list) if (out.length < n && !seen.has(s.cat)) { seen.add(s.cat); out.push(s); } for (const s of list) if (out.length < n && !out.includes(s)) out.push(s); return out; }
    function end(r, words) {
        const was = r.game; if (!was) return; clearTimeout(r.g?.timer); r.ended = { game: was, words, at: now() }; r.game = r.g = null; changed(r, words); if (was === "quiz") music.veilChanged(r.gid);
    }
    function stop(gid, who) {
        const r = rooms.get(String(gid)); if (!r?.game) throw new UserError("No game is running.");
        if (who.id !== r.by?.id && !mayRun(gid, who.id)) throw new UserError("Only DJs, managers and whoever started the game can stop it.");
        const g = r.g; end(r, r.game === "quiz" ? `${g.song && g.step === "guess" ? `It was ${g.title} by ${g.artist}. ` : ""}${finalScore(g)}` : `${GAMES[r.game].name} was stopped.`);
    }
    async function put(r, station) {
        const st = music.status(r.gid);
        if (st.active) await music.tune(r.gid, station);
        else await music.enqueue({ guildId: r.gid, userId: r.by.id, textChannelId: r.channelId, tracks: [station] });
    }

    // ---------- name that tune ----------
    const secret = gid => { const r = rooms.get(String(gid)); return r?.game === "quiz" && r.g.step !== "said"; };
    async function hop(r) {
        const g = r.g; g.step = "hop"; g.song = null; g.hints = 0; g.artistBy = null; g.by = ""; g.pts = 0; g.until = now() + HOP_MS; changed(r);
        while (r.g === g && g.tried < 14) {
            g.tried++; const s = g.pool.shift(); if (!s) break; g.pool.push(s); g.station = clean(s); g.until = now() + HOP_MS;
            try { await put(r, g.station); return; } catch (e) { if (e instanceof UserError && !music.status(r.gid).active) { end(r, e.message); return; } }
        }
        if (r.g === g) end(r, `I couldn't find a station that says what it's playing. ${finalScore(g)}`);
    }
    function heard(gid, song, track) {
        const r = rooms.get(String(gid)), g = r?.g; if (r?.game === "sing") { stage(r, song, track).catch(e => log(`karaoke: ${e.message}`)); return; } if (r?.game !== "quiz" || track.url !== g.station?.url) return;
        if (g.step === "guess") { if (g.song && song && song.title !== g.song.title) reveal(r, "", `The song ended. It was **${g.title}** by **${g.artist}**.`); return; }
        if (g.step !== "hop") return;
        const title = song && plain(song.title), key = song && norm(`${lead(song.artist)} ${title}`);
        // a song nobody could type, one that isn't a song after all, or one that was in this game already
        if (!song || song.found === false || !mostlyLatin(title) || norm(title).length < 2 || title.length > 45 || g.done.has(key)) { g.until = Math.min(g.until, now() + 1500); return; }
        g.done.add(key); Object.assign(g, { step: "guess", song, title, artist: lead(song.artist), since: now(), until: now() + ROUND_MS, tried: 0 }); changed(r, `Song ${g.round} of ${g.of}. What is it?`);
    }
    function guess(r, who, text) {
        const g = r.g; if (g.step !== "guess") return null;
        if (fits(text, g.title)) {
            const p = now() - g.since < 15_000 ? 5 : 3, total = add(g.score, who, p); points(r.gid, who.id, { quiz: p }); g.by = who.name; g.pts = p;
            reveal(r, who.name, `**${cut(who.name, 30)}** got it! **${g.title}** by **${g.artist}**. +${p}, that's ${total} now.`); return "title";
        }
        if (!g.artistBy && g.hints < 2 && fits(text, g.artist)) { g.artistBy = who.name; add(g.score, who, 1); points(r.gid, who.id, { quiz: 1 }); changed(r, `**${cut(who.name, 30)}** knows it's **${g.artist}**. +1. What's the song called?`); return "artist"; }
        return "";
    }
    function reveal(r, by, words) { const g = r.g; g.step = "said"; g.by = by; g.until = now() + SAID_MS; music.veilChanged(r.gid); changed(r, words); }
    function finalScore(g) { const b = [...g.score.values()].sort((x, y) => y.n - x.n); return b.length ? `**${cut(b[0].name, 30)}** wins with ${b[0].n} point${b[0].n === 1 ? "" : "s"}! ${b.slice(1, 5).map((x, i) => `${i + 2}. ${cut(x.name, 30)} ${x.n}`).join(", ")}` : "Nobody got one this time."; }

    // ---------- the boss ----------
    function strike(r, who, button) {
        const g = r.g, t = now(); if (g.end || t - (g.last.get(who.id) ?? 0) < 1500) return false; g.last.set(who.id, t);
        const big = random() < 0.12, d = Math.min(g.hp, big ? 10 : button ? 3 : 2); g.hp -= d; add(g.hit, who, d); g.fresh.push({ name: who.name, d, big, at: t }); if (g.fresh.length > 20) g.fresh.shift();
        if (g.hp <= 0) bossOver(r, "won"); else changed(r); return { d, big };
    }
    function bossOver(r, how) {
        const g = r.g; g.end = how; g.until = now() + 12_000; for (const [id, v] of g.hit) points(r.gid, id, { damage: v.n });
        const top = [...g.hit].sort((a, b) => b[1].n - a[1].n)[0];
        if (how === "won" && top) { r.hero = { id: top[0], name: top[1].name, until: now() + 120_000 }; points(r.gid, top[0], { wins: 1 }); }
        changed(r, how === "won" ? `**${BOSSES[g.kind]}** is down! **${cut(r.hero?.name, 30)}** did the most damage and picks what plays next.` : `**${BOSSES[g.kind]}** got away with ${g.hp} health left.`);
    }
    /** The boss's top fighter and whoever has the aux get to choose. */
    const mayPick = (gid, id) => { const r = rooms.get(String(gid)); return Boolean(r && ((r.hero?.id === id && now() < r.hero.until) || (r.game === "aux" && r.g.step === "pick" && r.g.who?.id === id))); };
    async function pick(gid, who, words) {
        who = dress(who); const r = rooms.get(String(gid)); if (!mayPick(gid, who.id)) throw new UserError("It isn't your turn to pick.");
        const found = (await music.find(words)).tracks[0]; if (!mayPick(gid, who.id)) throw new UserError("You ran out of time.");
        await put(r, found);
        if (r.game === "aux" && r.g.who?.id === who.id) { Object.assign(r.g, { step: "play", title: found.title, votes: new Map(), until: now() + KEEP_MS }); changed(r, `**${cut(who.name, 30)}** put on **${cut(found.title, 60)}**. Keep or pass?`); }
        else { r.hero = null; changed(r, `**${cut(who.name, 30)}** picked **${cut(found.title, 60)}**.`); }
        return found;
    }

    // ---------- votes, the bracket and the aux ----------
    const winner = (votes, n) => { const c = Array.from({ length: n }, (_, i) => [...votes.values()].filter(v => v === i).length), top = Math.max(...c); return pickOne(c.map((x, i) => [x, i]).filter(x => x[0] === top).map(x => x[1])); };
    function vote(r, who, i) {
        const g = r.g, n = r.game === "vote" ? g.opts.length : 2; if (!(i >= 0 && i < n) || (r.game !== "aux" && g.won >= 0) || g.champ || (r.game === "aux" && g.step !== "play")) return false;
        if (r.game === "aux" && who.id === g.who?.id) return false; // nobody votes for themselves
        if (g.votes.get(who.id) === i) return true; g.votes.set(who.id, i); changed(r); return true;
    }
    async function play(r, station, words) { try { await put(r, station); changed(r, words); } catch (e) { changed(r, `${words} But ${e.message.charAt(0).toLowerCase()}${e.message.slice(1)}`); } }
    function draw(r) {
        const g = r.g, ids = [...g.hat.keys()]; if (!ids.length) { end(r, "Nobody wanted the aux."); return; }
        const id = pickOne(ids), name = g.hat.get(id); g.hat.delete(id); Object.assign(g, { step: "pick", who: { id, name }, title: "", streak: 0, votes: new Map(), word: "", until: now() + PICK_MS }); changed(r, `**${cut(name, 30)}** has the aux! Press Pick and choose what plays.`);
    }

    // ---------- bingo ----------
    function call(r, who, n) { const c = r.g.cells[n]; if (!c || c.on || r.g.line.length || c.called.has(who.id)) return false; c.called.set(who.id, who.name); changed(r); return true; }
    function tickSquare(r, n) {
        const g = r.g, c = g.cells[n]; if (!c || g.line.length) return; c.on = !c.on;
        const s = g.size, lines = []; for (let i = 0; i < s; i++) { lines.push(Array.from({ length: s }, (_, k) => i * s + k), Array.from({ length: s }, (_, k) => k * s + i)); } lines.push(Array.from({ length: s }, (_, k) => k * (s + 1)), Array.from({ length: s }, (_, k) => (k + 1) * (s - 1)));
        const line = lines.find(l => l.every(i => g.cells[i].on)); if (!line) { changed(r); return; }
        const n_ = new Map(); for (const i of line) for (const [id, name] of g.cells[i].called) n_.set(id, { name, n: (n_.get(id)?.n ?? 0) + 1 }); const top = Math.max(0, ...[...n_.values()].map(v => v.n)), won = [...n_].filter(([, v]) => v.n === top);
        for (const [id] of won) points(r.gid, id, { wins: 1 }); g.line = line; g.won = won.slice(0, 4).map(([, v]) => cut(v.name, 30)); g.until = now() + 20_000; changed(r, won.length ? `**Bingo!** ${g.won.join(", ")} called it.` : "**Bingo!** Nobody saw it coming.");
    }

    // ---------- what people do ----------
    /** A message from Discord, the web player's chat or Twitch. Returns "title" or "artist" for a right answer. */
    function said(gid, who, text) {
        const r = rooms.get(String(gid)); if (!r?.game || !text) return null; who = dress(who); const m = cut(text, 200), g = r.g; r.last = now();
        const cmd = /^!(\w+)\s*(.*)$/.exec(m);
        if (r.game === "quiz") return cmd ? null : guess(r, who, m);
        if (r.game === "boss") { if (!cmd) strike(r, who, false); return null; }
        if (r.game === "sing") { if (/^!(sing|mic)$/i.test(m)) join(r, who); else { const n = starsIn(m); if (n) rate(r, who, n); } return null; }
        if (r.game === "bingo") { const n = /^!bingo\s+(\d{1,2})$/i.exec(m); if (n) call(r, who, Number(n[1]) - 1); return null; }
        if (r.game === "aux") { if (cmd?.[1].toLowerCase() === "aux") join(r, who); else if (/^(keep|pass)$/i.test(m)) vote(r, who, /^k/i.test(m) ? 0 : 1); else if (cmd && /^(pick|ssr)$/i.test(cmd[1]) && cmd[2] && mayPick(gid, who.id)) pick(gid, who, cmd[2]).catch(() => {}); return null; }
        const n = /^!?(?:vote\s+)?([1-3])$/i.exec(m); if (n) vote(r, who, Number(n[1]) - 1); return null;
    }
    function join(r, who) { const g = r.g; if (!["aux", "sing"].includes(r.game) || g.who?.id === who.id || g.hat.has(who.id) || g.hat.size >= 100) return false; g.hat.set(who.id, who.name); changed(r); return true; }
    /** A button. Returns a short answer only that person sees, or "" for nothing. */
    function press(gid, who, action, arg = "") {
        who = dress(who);
        const r = rooms.get(String(gid)); if (action === "stop") { stop(gid, who); return ""; }
        if (!r?.game) throw new UserError("That game is over."); const n = Number(arg); r.last = now();
        switch (action) {
            case "vote": if (!vote(r, who, n)) throw new UserError(r.game === "aux" && who.id === r.g.who?.id ? "Everyone else decides about your pick." : "Voting is closed."); return "";
            case "hit": { if (r.game !== "boss") throw new UserError("There's no boss here."); const h = strike(r, who, true); return h ? "" : "You need a second to swing again."; }
            case "join": if (r.game === "sing") { if (r.g.hat.has(who.id)) { r.g.hat.delete(who.id); changed(r); return "You left the line."; } return join(r, who) ? `You're number ${r.g.hat.size} in line. Press it again to leave.` : "It's your turn right now!"; } if (r.game !== "aux") throw new UserError("That game is over."); return join(r, who) ? "You're in the hat." : r.g.who?.id === who.id ? "You already have the aux." : "You're in the hat already.";
            case "rate": if (r.game !== "sing") throw new UserError("Karaoke is over."); if (!rate(r, who, n)) throw new UserError(who.id === r.g.who?.id ? "Everyone else rates you." : "Nobody's singing right now."); return "";
            case "cell": if (r.game !== "bingo") throw new UserError("That game is over."); if (mayRun(gid, who.id) || who.id === r.by?.id) { tickSquare(r, n); return ""; } return call(r, who, n) ? `You called "${r.g.cells[n].t}". The host ticks it off when it happens.` : "You called that one already.";
            case "skip": if (r.game !== "quiz") return ""; if (who.id !== r.by?.id && !mayRun(gid, who.id)) throw new UserError("Only DJs and whoever started the game can skip a song."); if (r.g.step === "guess") reveal(r, "", `Skipped. It was **${r.g.title}** by **${r.g.artist}**.`); return "";
            default: return "";
        }
    }

    // ---------- time ----------
    function tick() {
        const t = now();
        for (const r of rooms.values()) {
            const g = r.g;
            try {
                if (r.walks.length && t - (r.walk?.at ?? 0) >= WALK_MS) { r.walk = { ...r.walks.shift(), at: t }; push(r); }
                if (g) {
                    if (r.game === "sing") {
                        if (g.done && t >= g.done.until) { g.done = null; push(r); }
                        const cur = music.tracks?.(r.gid)[0]; if (g.song && cur && cur.url !== g.url) changed(r, bow(r) ?? "The station changed. The lyrics start with its next song.");
                    } else if (r.game === "quiz") {
                        if (g.step === "hop" && t >= g.until && !g.hopping) { g.hopping = true; hop(r).catch(e => log(`quiz: ${e.message}`)).finally(() => { g.hopping = false; }); }
                        else if (g.step === "guess") { const s = t - g.since; if (t >= g.until) reveal(r, "", `Nobody got it. It was **${g.title}** by **${g.artist}**.`); else if (!g.hints && s > ROUND_MS / 3) { g.hints = 1; changed(r, "Here are the first letters."); } else if (g.hints === 1 && s > ROUND_MS * 2 / 3) { g.hints = 2; changed(r, `It's by **${g.artist}**.`); } }
                        else if (g.step === "said" && t >= g.until) { if (g.round >= g.of) { const best = [...g.score].sort((a, b) => b[1].n - a[1].n)[0]; if (best) points(r.gid, best[0], { wins: 1 }); end(r, `That's the game! ${finalScore(g)}`); } else { g.round++; g.tried = 0; music.veilChanged(r.gid); hop(r).catch(e => log(`quiz: ${e.message}`)); } }
                    } else if (r.game === "boss" && t >= g.until) { if (g.end) end(r, r.note); else bossOver(r, "lost"); }
                    else if (r.game === "vote" && t >= g.until) {
                        if (g.won < 0) { g.won = winner(g.votes, g.opts.length); g.until = t + 6000; play(r, g.opts[g.won], `**${g.opts[g.won].title}** wins the vote.`); } else end(r, r.note);
                    } else if (r.game === "cup" && t >= g.until) {
                        if (g.champ) end(r, r.note);
                        else if (g.won < 0) { g.won = winner(g.votes, 2); g.next.push(g.line[g.match * 2 + g.won]); g.tree.at(-1).push(g.won); g.until = t + WON_MS; changed(r, `**${g.line[g.match * 2 + g.won].title}** goes through.`); }
                        else {
                            g.won = -1; g.votes = new Map(); g.match++; g.until = t + MATCH_MS;
                            if (g.match * 2 >= g.line.length) { g.line = g.next; g.next = []; g.match = 0; if (g.line.length === 1) { g.champ = g.line[0]; g.until = t + 12_000; play(r, g.champ, `**${g.champ.title}** wins the bracket!`); } else { g.tree.push([]); changed(r, `${roundName(g)}. Vote for the one you'd rather hear.`); } } else changed(r, "Vote for the one you'd rather hear.");
                        }
                    } else if (r.game === "aux" && t >= g.until) {
                        if (g.step === "hat" || g.step === "said") { if (g.keepOn) { Object.assign(g, { keepOn: false, step: "pick", until: t + PICK_MS, word: "", votes: new Map() }); changed(r, `**${cut(g.who.name, 30)}** keeps the aux. Pick another one.`); } else draw(r); }
                        else if (g.step === "pick") { g.step = "said"; g.word = `${g.who.name} took too long`; g.until = t + 5000; changed(r, `**${cut(g.who.name, 30)}** took too long.`); }
                        else if (g.step === "play") {
                            const c = [0, 1].map(i => [...g.votes.values()].filter(v => v === i).length), keep = c[0] >= c[1]; g.streak += keep ? 1 : 0; g.keepOn = keep && g.streak < 3; if (keep) points(r.gid, g.who.id, { wins: 1 });
                            g.step = "said"; g.until = t + 6000; g.word = !keep ? "Pass it on!" : g.streak >= 3 ? "Three in a row!" : "Keep the aux!"; if (!g.keepOn && !g.hat.size) { changed(r, `${g.word} Nobody else is in the hat.`); end(r, `${g.word} The hat is empty, so that's the game.`); } else changed(r, g.word);
                        }
                    } else if (r.game === "bingo" && g.line.length && t >= g.until) end(r, r.note);
                    if (r.g && t - r.last > 45 * 60_000) end(r, "Nobody played for a while, so I packed it up."); // a forgotten bingo board
                }
                if (r.dirty && t - (r.shown ?? 0) >= 2500) { r.dirty = false; r.shown = t; Promise.resolve(show(r.gid, { ...r, state: state(r.gid) })).catch(e => log(`post: ${e.message}`)); }
            } catch (e) { log(`${r.game}: ${e.stack ?? e.message}`); }
            if (!r.game && !r.dirty && t - r.last > 6 * 3600_000 && !feeds.has(r.gid)) rooms.delete(r.gid);
        }
    }
    music.setVeil(secret); music.onSong(heard);
    return { start, stop, said, press, pick, mayPick, mayRun, tick, state, watch, on, style, setStyle, squares, setSquares, secret, walks, setWalks, hello, setHello, enter,
        info: gid => { const r = rooms.get(String(gid)); return { game: r?.game ?? null, note: r?.note ?? "", by: r?.by?.name ?? "", hero: r?.hero && now() < r.hero.until ? r.hero : null }; },
        room: gid => rooms.get(String(gid)) ?? null, active: () => [...rooms.values()].filter(r => r.game).map(r => ({ guildId: r.gid, game: r.game, by: r.by?.id })), watched: gid => feeds.has(String(gid)) };
}
