// Two things to do together: "Tonight" picks a game you can all play, and cups are tournaments anyone can run.
import { hrs } from "./store.js";

const HOUR = 3600_000, DAY = 86400_000, SIZES = [4, 8, 16, 32], BEST = [1, 3, 5], AUTO_OK = 20 * 60_000;

export const cupsSchema = `
CREATE TABLE IF NOT EXISTS gj_cups (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    host_id  TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    name     TEXT NOT NULL,
    appid    INTEGER NOT NULL,
    title    TEXT NOT NULL,
    size     INTEGER NOT NULL,
    team     INTEGER NOT NULL DEFAULT 1,
    best_of  INTEGER NOT NULL DEFAULT 1,
    note     TEXT NOT NULL DEFAULT '',
    crew_id  INTEGER,
    starts   INTEGER NOT NULL,
    state    TEXT NOT NULL DEFAULT 'open',
    winner   TEXT,
    told     INTEGER NOT NULL DEFAULT 0,
    at       INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS gj_cups_state ON gj_cups (state, starts);
CREATE TABLE IF NOT EXISTS gj_cup_entries (
    cup_id     INTEGER NOT NULL,
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    team       TEXT NOT NULL DEFAULT '',
    gone       INTEGER NOT NULL DEFAULT 0,
    at         INTEGER NOT NULL,
    PRIMARY KEY (cup_id, discord_id)
);
CREATE TABLE IF NOT EXISTS gj_cup_matches (
    cup_id  INTEGER NOT NULL,
    round   INTEGER NOT NULL,
    slot    INTEGER NOT NULL,
    a       TEXT,
    b       TEXT,
    sa      INTEGER,
    sb      INTEGER,
    said_by TEXT,
    said_at INTEGER,
    winner  TEXT,
    PRIMARY KEY (cup_id, round, slot)
);`;

/** Where each seed sits, so the first two can only meet in the final. seeds(8) is [0,7,3,4,1,6,2,5]. */
export function seeds(n) { let l = [0]; while (l.length < n) { const m = l.length * 2; l = l.flatMap(s => [s, m - 1 - s]); } return l; }

export function cupsStore({ run, get, all, now, clean = x => x }) {
    const rows = (sql, ...a) => all(sql, ...a).map(clean);
    const gjCupEntries = id => rows("SELECT discord_id, team, gone FROM gj_cup_entries WHERE cup_id = ? ORDER BY at, rowid", id), gjCupMatches = id => rows("SELECT * FROM gj_cup_matches WHERE cup_id = ? ORDER BY round, slot", id);
    const gjCup = id => clean(get("SELECT * FROM gj_cups WHERE id = ?", Number(id))) ?? null;
    const gjCups = ({ states = ["open", "live"], crew = null, member = null, limit = 40 } = {}) => rows(`SELECT c.*, (SELECT COUNT(*) FROM gj_cup_entries e WHERE e.cup_id = c.id) AS n FROM gj_cups c WHERE c.state IN (${states.map(() => "?").join(",")}) AND (? IS NULL OR c.crew_id = ?)
        AND (? IS NULL OR c.host_id = ? OR EXISTS (SELECT 1 FROM gj_cup_entries e WHERE e.cup_id = c.id AND e.discord_id = ?)) AND NOT EXISTS (SELECT 1 FROM social_bans b WHERE b.discord_id = c.host_id) ORDER BY c.state = 'live' DESC, CASE WHEN c.state = 'done' THEN -c.at ELSE c.starts END LIMIT ?`, ...states, crew, crew, member, member, member, limit);
    const gjCupMake = (host, c) => Number(run("INSERT INTO gj_cups (host_id, name, appid, title, size, team, best_of, note, crew_id, starts, at) VALUES (?,?,?,?,?,?,?,?,?,?,?)", host, c.name, c.appid, c.title, c.size, c.team, c.bestOf, c.note, c.crew ?? null, c.starts, now()).lastInsertRowid);
    const gjCupJoin = (id, who, team) => run("INSERT OR IGNORE INTO gj_cup_entries (cup_id, discord_id, team, at) SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM gj_cup_entries WHERE cup_id = ?) < (SELECT size FROM gj_cups WHERE id = ? AND state = 'open')", id, who, team, now(), id, id).changes > 0;
    const gjCupLeave = (id, who) => run("DELETE FROM gj_cup_entries WHERE cup_id = ? AND discord_id = ?", id, who);
    const gjCupGone = (id, who) => run("UPDATE gj_cup_entries SET gone = 1 WHERE cup_id = ? AND discord_id = ?", id, who);
    const gjCupState = (id, state, winner = null) => run("UPDATE gj_cups SET state = ?, winner = COALESCE(?, winner) WHERE id = ?", state, winner, id);
    const gjCupTold = id => run("UPDATE gj_cups SET told = 1 WHERE id = ?", id);
    const gjCupPut = (id, m) => run(`INSERT INTO gj_cup_matches (cup_id, round, slot, a, b, sa, sb, said_by, said_at, winner) VALUES (?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(cup_id, round, slot) DO UPDATE SET a = excluded.a, b = excluded.b, sa = excluded.sa, sb = excluded.sb, said_by = excluded.said_by, said_at = excluded.said_at, winner = excluded.winner`, id, m.round, m.slot, m.a ?? null, m.b ?? null, m.sa ?? null, m.sb ?? null, m.said_by ?? null, m.said_at ?? null, m.winner ?? null);
    const gjCupPost = (who, c, kind) => Number(run("INSERT INTO feed (discord_id, kind, appid, game, body, ref, data, at) VALUES (?,?,?,?,?,?,?,?)", who, kind, c.appid, c.title, kind === "gjcup" ? c.note : "", String(c.id), JSON.stringify({ cup: c.id, name: c.name }), now()).lastInsertRowid);
    const gjCupUnpost = id => run("DELETE FROM feed WHERE kind = 'gjcup' AND ref = ?", String(id));
    const gjCupWins = who => get("SELECT COUNT(*) AS n FROM gj_cups WHERE winner = ? AND state = 'done'", who).n;
    const gjCupsDue = () => ({ soon: rows("SELECT * FROM gj_cups WHERE state = 'open' AND told = 0 AND starts > at + 900000 AND starts BETWEEN ? AND ?", now(), now() + 15 * 60_000), start: rows("SELECT * FROM gj_cups WHERE state = 'open' AND starts <= ?", now()), said: rows("SELECT m.* FROM gj_cup_matches m JOIN gj_cups c ON c.id = m.cup_id WHERE c.state = 'live' AND m.winner IS NULL AND m.said_at IS NOT NULL AND m.said_at < ?", now() - AUTO_OK) });
    const drop = id => { for (const t of ["gj_cup_entries", "gj_cup_matches"]) run(`DELETE FROM ${t} WHERE cup_id = ?`, id); run("DELETE FROM feed WHERE kind IN ('gjcup','gjcupwon') AND ref = ?", String(id)); run("DELETE FROM gj_cups WHERE id = ?", id); };
    const gjCupsPrune = () => { for (const c of all("SELECT id FROM gj_cups WHERE state = 'off' AND starts < ?", now() - 7 * DAY)) drop(c.id); };
    const gjCupsForget = who => { for (const c of all("SELECT id FROM gj_cups WHERE host_id = ?", who)) drop(c.id); run("DELETE FROM gj_cup_entries WHERE discord_id = ?", who); run("UPDATE gj_cup_matches SET a = CASE WHEN a = ? THEN NULL ELSE a END, b = CASE WHEN b = ? THEN NULL ELSE b END, winner = CASE WHEN winner = ? THEN NULL ELSE winner END, said_by = CASE WHEN said_by = ? THEN NULL ELSE said_by END", who, who, who, who); run("UPDATE gj_cups SET winner = NULL WHERE winner = ?", who); };
    const gjCupsExport = who => rows("SELECT c.name, c.title, c.starts, e.team, c.winner = e.discord_id AS won FROM gj_cup_entries e JOIN gj_cups c ON c.id = e.cup_id WHERE e.discord_id = ?", who);
    return { gjCup, gjCups, gjCupEntries, gjCupMatches, gjCupMake, gjCupJoin, gjCupLeave, gjCupGone, gjCupState, gjCupTold, gjCupPut, gjCupPost, gjCupUnpost, gjCupWins, gjCupsDue, gjCupsPrune, gjCupsForget, gjCupsExport };
}

const MULTI = /multi-?player|co-?op|pvp|lan |shared\/split|mmo/i, SOLO_TOOLS = /utilities|design|education|animation|software|video production|audio production/i;
const QUICK = /casual|racing|sports|action/i, LONG = /rpg|strategy|simulation|massively/i;

/** The routes. `x` is what routes.js shares: its helpers, the catalog and how it draws people. */
export function playRoutes(ctx, x) {
    const { HttpError, authorCard, db, isOwner, log = () => {}, mayPost, notifySocial, now, slugOwner } = ctx, { read, write, card, cat, id, line, joined, crewOf, mainHours, gamesOf, isGame } = x;
    const names = l => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`), nameOf = who => authorCard(who).name;

    // ---------- tonight ----------
    const friendsOf = me => db.listFollowing(me).filter(f => f.slug && f.open && !db.blockedEither(me, f.discord_id) && db.gjIsOpen(f.discord_id));
    function party(me, slugs) {
        const out = []; for (const s of [...new Set(slugs)].slice(0, 7)) { const o = slugOwner(s).discord_id; if (o === me) continue; if (!db.gjIsOpen(o) || db.blockedEither(me, o)) throw new HttpError(403, `${nameOf(o)} keeps their games to themselves.`); if (!db.isFollowing(me, o)) throw new HttpError(403, `Follow ${nameOf(o)} first.`); out.push(o); } return out;
    }
    /** Ranks everything you could play. Every pick says why, in words. */
    function pickFor(me, who, { time, mood }) {
        const all = [me, ...who], libs = all.map(p => new Map(gamesOf(p).map(g => [g.appid, g]))), group = who.length > 0, mine = libs[0], count = new Map(); for (const l of libs) for (const [a, g] of l) { const c = count.get(a) ?? { g, n: 0 }; c.n++; count.set(a, c); }
        const tags = db.getAppTags([...count.keys()]), full = [], near = [];
        for (const [appid, { g, n }] of count) {
            const t = tags.get(appid), genres = (t?.genres ?? []).join(" "), cats = (t?.cats ?? []).join("|"), multi = MULTI.test(cats); if (SOLO_TOOLS.test(genres)) continue; if (group && (t ? !multi : n < all.length)) continue;
            if (n < all.length) { if (group && n === all.length - 1 && all.length > 1) near.push({ appid, title: g.title, missing: all[libs.findIndex(l => !l.has(appid))], hours: libs.reduce((s, l) => s + (l.get(appid)?.minutes ?? 0), 0) / 60 }); continue; }
            const m = mine.get(appid), min = m.minutes ?? 0, days = m.last_played ? (now() - m.last_played) / DAY : null, main = mainHours(appid), pct = m.ach_total > 4 ? m.ach_done / m.ach_total : 0, fin = m.status === "finished" || (pct === 1 && m.ach_total > 0), togetherH = libs.reduce((s, l) => s + (l.get(appid)?.minutes ?? 0), 0) / 60;
            let score = 1, why = "";
            if (group) { const fresh = libs.filter(l => !((l.get(appid).minutes ?? 0) > 60)).length; score = 2 + Math.min(4, Math.sqrt(togetherH) / 4) + (t ? 0 : -1.5); why = fresh === all.length ? "You all own it and nobody's really played it" : fresh === 0 ? `You all know it. ${hrs(Math.round(togetherH * 60))} between you` : `${fresh === 1 ? nameOf(all[libs.findIndex(l => !((l.get(appid).minutes ?? 0) > 60))]) + " is" : `${fresh} of you are`} new to it`; if (mood === "new") score *= fresh === all.length ? 4 : fresh ? 1.4 : 0.15; if (mood === "comfort") score *= fresh ? 0.3 : 3; }
            else if (min < 30) { score = mood === "new" ? 6 : mood === "any" ? 1.6 : 0.05; why = min ? "You barely touched it" : "You own it and never opened it"; }
            else if (pct >= 0.7 && pct < 1) { score = mood === "close" ? 9 : mood === "unfinished" ? 3 : mood === "any" ? 3 : 0.3; why = `${m.ach_total - m.ach_done} ${m.ach_total - m.ach_done === 1 ? "achievement" : "achievements"} from 100%`; }
            else if (!fin && main && min / 60 < main && min > 45) { const left = Math.max(1, Math.round(main - min / 60)); score = mood === "unfinished" ? 7 : mood === "any" ? 3 : 0.3; why = `About ${left} ${left === 1 ? "hour" : "hours"} left in the story`; if (left <= 3) score *= 1.6; }
            else if (!fin && days !== null && days > 45 && min > 60) { score = mood === "unfinished" ? 5 : mood === "comfort" && min > 1200 ? 5 : mood === "any" ? 2 : 0.4; why = `You put ${hrs(min)} in, then stopped ${days > 365 ? `${Math.floor(days / 365) === 1 ? "a year" : `${Math.floor(days / 365)} years`} ago` : `${Math.round(days / 30)} months ago`}`; }
            else { score = mood === "comfort" ? 2 + Math.sqrt(min / 60) : mood === "any" ? 1.4 : 0.15; why = `${hrs(min)} in, and you keep coming back`; }
            if (time === "short") { if (QUICK.test(genres)) score *= 1.7; if (LONG.test(genres) || (main && main > 25)) score *= 0.35; if (main && main <= 6) score *= 1.6; } else if (time === "long") { if (LONG.test(genres) || (main && main > 15)) score *= 1.8; if (main && main < 4) score *= 0.4; }
            if (days !== null && days < 2 && mood !== "comfort") score *= 0.5; full.push({ appid, title: m.title, why, score, minutes: min, main: main ?? null });
        }
        return { full, near };
    }
    /** A weighted draw without putting anything back, so good fits come up first but it's never the same list twice. */
    const draw = (l, n) => l.map(g => ({ g, k: Math.random() ** (1 / Math.max(0.01, g.score)) })).sort((a, b) => b.k - a.k).slice(0, n).map(({ g: { score: _s, ...g } }) => g);

    // ---------- cups ----------
    const DB = db, link = c => `/junkies/cups/${c.id}`;
    function view(c, me, whole = true) {
        const list = DB.gjCupEntries(c.id), at = new Map(list.map((e, i) => [e.discord_id, i])), ms = whole ? DB.gjCupMatches(c.id) : [], rounds = [], host = c.host_id === me;
        for (const m of ms) (rounds[m.round] ??= [])[m.slot] = { slot: m.slot, a: at.get(m.a) ?? null, b: at.get(m.b) ?? null, sa: m.sa, sb: m.sb, win: m.winner ? at.get(m.winner) ?? null : null, done: Boolean(m.winner), bye: Boolean(m.winner) && (!m.a || !m.b), waiting: m.said_by && !m.winner ? at.get(m.said_by) ?? null : null, say: c.state === "live" && Boolean(m.a && m.b) && (host || (!m.winner && (m.a === me || m.b === me))), ok: c.state === "live" && Boolean(m.said_by) && !m.winner && m.said_by !== me && (host || m.a === me || m.b === me) };
        return { id: c.id, name: c.name, appid: c.appid, title: c.title, size: c.size, team: c.team, bestOf: c.best_of, note: c.note, starts: c.starts, state: c.state, host: card(c.host_id), mine: host, inIt: at.has(me), out: list.some(e => e.discord_id === me && e.gone), entries: (whole ? list : list.slice(0, 12)).map(e => ({ by: card(e.discord_id), team: e.team, gone: Boolean(e.gone) })), n: list.length, rounds, champion: c.winner ? { by: card(c.winner), team: list.find(e => e.discord_id === c.winner)?.team ?? "" } : null, crew: c.crew_id ? (k => k && { slug: k.slug, name: k.name, icon: k.icon })(DB.gjCrew(c.crew_id)) : null };
    }
    const tell = (who, title, body, c) => { if (who) notifySocial(who, { title, body, url: link(c) }); };
    const opp = (c, m, who) => { const o = m.a === who ? m.b : m.a, e = DB.gjCupEntries(c.id).find(q => q.discord_id === o); return e?.team || (o ? nameOf(o) : "someone"); };
    function start(c) {
        const list = DB.gjCupEntries(c.id); if (list.length < 2) { DB.gjCupState(c.id, "off"); DB.gjCupUnpost(c.id); for (const p of new Set([c.host_id, ...list.map(e => e.discord_id)])) tell(p, `${c.name} is off`, "Not enough people signed up this time", c); return false; }
        const mix = list.map(e => e.discord_id); for (let i = mix.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [mix[i], mix[j]] = [mix[j], mix[i]]; }
        const n = 2 ** Math.ceil(Math.log2(mix.length)), order = seeds(n), rounds = Math.log2(n); DB.gjCupState(c.id, "live");
        for (let r = 0; r < rounds; r++) for (let s = 0; s < n / 2 ** (r + 1); s++) DB.gjCupPut(c.id, { round: r, slot: s, ...(r ? {} : { a: mix[order[s * 2]] ?? null, b: mix[order[s * 2 + 1]] ?? null }) });
        // an empty seat sends whoever's across from it straight through
        for (const m of DB.gjCupMatches(c.id).filter(q => q.round === 0)) { if (m.a && m.b) for (const p of [m.a, m.b]) tell(p, `${c.name} is on`, `You're up against ${opp(c, m, p)}`, c); else { tell(m.a ?? m.b, `${c.name} is on`, "You go straight to the second round", c); settle(c, m, m.a ?? m.b, true); } }
        return true;
    }
    /** Someone won a match: move them on, or crown them. */
    function settle(c, m, winner, quiet = false) {
        DB.gjCupPut(c.id, { ...m, winner }); const ms = DB.gjCupMatches(c.id), next = ms.find(q => q.round === m.round + 1 && q.slot === m.slot >> 1);
        if (!next) { DB.gjCupState(c.id, "done", winner); const cup = DB.gjCup(c.id), f = DB.gjCupPost(winner, cup, "gjcupwon"); if (c.crew_id) DB.gjCrewPost(c.crew_id, f); for (const e of DB.gjCupEntries(c.id)) tell(e.discord_id, e.discord_id === winner ? `You won ${c.name}` : `${nameOf(winner)} won ${c.name}`, null, c); return; }
        if (next.winner) return; const side = m.slot % 2 ? "b" : "a", now2 = { ...next, [side]: winner, sa: null, sb: null, said_by: null, said_at: null }; DB.gjCupPut(c.id, now2); if (!now2.a || !now2.b) return;
        const gone = DB.gjCupEntries(c.id).filter(e => e.gone).map(e => e.discord_id), away = gone.includes(now2.a) ? now2.a : gone.includes(now2.b) ? now2.b : null; if (away) return settle(c, now2, away === now2.a ? now2.b : now2.a, true);
        for (const p of [now2.a, now2.b]) tell(p, `Next up in ${c.name}`, `You're up against ${opp(c, now2, p)}`, c);
    }
    const tick = setInterval(() => { try { const d = DB.gjCupsDue(); for (const c of d.soon) { DB.gjCupTold(c.id); for (const e of DB.gjCupEntries(c.id)) tell(e.discord_id, `${c.name} starts soon`, "The bracket gets drawn when it does", c); } for (const c of d.start) start(c); for (const m of d.said) { const c = DB.gjCup(m.cup_id); settle(c, m, m.sa > m.sb ? m.a : m.b); } } catch (e) { log(`[junkies] cups: ${e.message}`); } }, 30_000); tick.unref?.();
    const cupOf = v => { const c = DB.gjCup(id(v)); if (!c || c.state === "off") throw new HttpError(404, "That cup is gone."); return c; };

    return { cupView: (cid, me) => { const c = DB.gjCup(cid); return c && c.state !== "off" ? view(c, me, false) : null; }, start, routes: {
        "GET /api/junkies/tonight": async (req, _b, url) => {
            const me = read(req); if (!me) throw new HttpError(401, "Please sign in."); const q = k => url.searchParams.get(k), who = party(me, (q("with") ?? "").split(",").filter(Boolean)), pick = (v, l) => (l.includes(v) ? v : l[0]), mood = pick(q("mood"), ["any", "new", "unfinished", "comfort", "close"]), time = pick(q("time"), ["any", "short", "long"]);
            const { full, near } = pickFor(me, who, { mood, time }), fit = full.filter(g => g.score > 0.3), l = draw(fit.length >= 3 ? fit : full, 14);
            return { friends: friendsOf(me).slice(0, 60).map(f => card(f.discord_id)), picks: l, of: full.length, near: near.sort((a, b) => b.hours - a.hours).slice(0, 6).map(g => ({ appid: g.appid, title: g.title, missing: card(g.missing) })), steam: Boolean(db.getSteamLink(me)) };
        },
        "POST /api/junkies/tonight": async (req, body) => { // everyone gets asked at once, and it becomes a squad
            const s = write(req); mayPost(s); joined(s); const who = party(s.userId, Array.isArray(body.with) ? body.with.map(String) : []), g = await cat.game(id(body.appid)); if (!g) throw new HttpError(400, "Pick a game first."); if (!who.length) throw new HttpError(400, "Pick who to ask first.");
            if (db.gjSquads({ member: s.userId }).filter(q => q.host_id === s.userId).length >= 3) throw new HttpError(400, "You're already hosting three squads.");
            const q = { appid: g.appid, title: g.title, size: who.length + 1, note: "", mic: false, crew: null, starts: now() }, sid = db.gjSquadMake(s.userId, q); db.gjSquadPost(s.userId, { ...q, id: sid }); for (const p of who) notifySocial(p, { title: `${nameOf(s.userId)} wants to play ${g.title} tonight`, body: `With ${names(who.filter(o => o !== p).map(nameOf).concat("you"))}. Press to say you're in`, url: "/junkies/squads" }); return { squad: sid };
        },
        "GET /api/junkies/cups": async (req, _b, url) => { const me = read(req), c = url.searchParams.get("crew") ? crewOf(url.searchParams.get("crew")) : null, l = db.gjCups({ crew: c?.id ?? null }).filter(q => !me || !db.blockedEither(me, q.host_id)); return { sizes: SIZES, bests: BEST, cups: l.map(q => view(q, me, false)), done: db.gjCups({ states: ["done"], crew: c?.id ?? null, limit: 8 }).map(q => view(q, me, false)) }; },
        "GET /api/junkies/cup": async (req, _b, url) => { const me = read(req); return { cup: view(cupOf(url.searchParams.get("id")), me) }; },
        "POST /api/junkies/cup": async (req, body) => {
            const s = write(req); mayPost(s); joined(s); const g = await cat.game(id(body.appid)); if (!g || !isGame(g.appid)) throw new HttpError(400, "Pick a game first."); const name = line(s, body.name, 48, "Name"); if (name.length < 3) throw new HttpError(400, "Give it a name with at least three letters.");
            const size = Number(body.size), best = Number(body.bestOf) || 1, team = Math.round(Number(body.team) || 1), starts = Number(body.starts); if (!SIZES.includes(size)) throw new HttpError(400, "A cup is for 4, 8, 16 or 32."); if (!BEST.includes(best)) throw new HttpError(400, "Matches are best of 1, 3 or 5."); if (!(team >= 1 && team <= 8)) throw new HttpError(400, "Teams are one to eight people."); if (!(starts >= now() + 5 * 60_000 && starts <= now() + 30 * DAY)) throw new HttpError(400, "Start it at least five minutes from now, and within a month.");
            if (db.gjCups({ member: s.userId }).filter(c => c.host_id === s.userId).length >= 3) throw new HttpError(400, "You're already running three cups."); const crew = body.crew ? crewOf(body.crew) : null; if (crew && !["owner", "mod"].includes(db.gjCrewRole(crew.id, s.userId))) throw new HttpError(403, "Only the crew's owner and mods can start a crew cup.");
            const c = { name, appid: g.appid, title: g.title, size, team, bestOf: best, note: line(s, body.note, 280, "Rules"), crew: crew?.id ?? null, starts }, cid = db.gjCupMake(s.userId, c), f = db.gjCupPost(s.userId, { ...c, id: cid }, "gjcup"); if (crew) { db.gjCrewPost(crew.id, f); for (const m of db.gjCrewPeople(crew.id)) if (m.discord_id !== s.userId && m.role !== "asked") notifySocial(m.discord_id, { title: `${crew.name} has a ${g.title} cup`, body: name, url: `/junkies/cups/${cid}` }); }
            return { cup: view(db.gjCup(cid), s.userId) };
        },
        "POST /api/junkies/cup/join": async (req, body) => {
            const s = write(req); joined(s); const c = cupOf(body.id); if (db.blockedEither(s.userId, c.host_id)) throw new HttpError(403, "You can't join this one.");
            if (body.on === false) { if (c.state === "open") db.gjCupLeave(c.id, s.userId); else if (c.state === "live") quit(c, s.userId); }
            else { if (c.state !== "open") throw new HttpError(409, "The bracket's already drawn."); if (c.crew_id && !["owner", "mod", "member"].includes(db.gjCrewRole(c.crew_id, s.userId))) throw new HttpError(403, "This one's for the crew. Join them first."); const team = c.team > 1 ? line(s, body.team, 24, "Team name") : ""; if (c.team > 1 && team.length < 2) throw new HttpError(400, "Your team needs a name."); if (!db.gjCupEntries(c.id).some(e => e.discord_id === s.userId) && !db.gjCupJoin(c.id, s.userId, team)) throw new HttpError(409, "Someone took the last spot."); const n = db.gjCupEntries(c.id).length; if (n === c.size && c.host_id !== s.userId) tell(c.host_id, `${c.name} is full`, "You can draw the bracket whenever you like", c); }
            return { cup: view(db.gjCup(c.id), s.userId) };
        },
        "POST /api/junkies/cup/run": async (req, body) => { // the host's buttons
            const s = write(req), c = cupOf(body.id); if (c.host_id !== s.userId && !isOwner(s)) throw new HttpError(403, "Only the host can do that.");
            if (body.action === "draw") { if (c.state !== "open") throw new HttpError(409, "It's already drawn."); if (db.gjCupEntries(c.id).length < 2) throw new HttpError(400, "You need at least two in it first."); start(c); }
            else if (body.action === "off") { db.gjCupState(c.id, "off"); db.gjCupUnpost(c.id); for (const e of db.gjCupEntries(c.id)) if (e.discord_id !== s.userId) tell(e.discord_id, `${c.name} was called off`, null, c); return { off: true }; }
            else if (body.action === "remove") { const who = slugOwner(body.slug).discord_id; if (c.state === "open") db.gjCupLeave(c.id, who); else if (c.state === "live") quit(c, who); } else throw new HttpError(400, "Pick what to do.");
            return { cup: view(db.gjCup(c.id), s.userId) };
        },
        "POST /api/junkies/cup/score": async (req, body) => {
            const s = write(req), c = cupOf(body.id), m = db.gjCupMatches(c.id).find(q => q.round === Number(body.round) && q.slot === Number(body.slot)), host = c.host_id === s.userId; if (c.state !== "live" || !m?.a || !m.b) throw new HttpError(409, "That match isn't on."); if (!host && m.a !== s.userId && m.b !== s.userId) throw new HttpError(403, "That's not your match.");
            if (body.ok) { if (!m.said_by || m.winner) throw new HttpError(409, "There's no score to agree with."); if (m.said_by === s.userId && !host) throw new HttpError(403, "The other side has to agree."); settle(c, m, m.sa > m.sb ? m.a : m.b); return { cup: view(db.gjCup(c.id), s.userId) }; }
            const need = Math.ceil(c.best_of / 2), a = Number(body.a), b = Number(body.b); if (![a, b].every(v => Number.isInteger(v) && v >= 0 && v <= 999) || a === b) throw new HttpError(400, "Someone has to win. Check the score."); if (c.best_of > 1 && (Math.max(a, b) !== need || Math.min(a, b) >= need)) throw new HttpError(400, `Best of ${c.best_of} is first to ${need}.`);
            if (m.winner) { // the host fixing a mistake, as long as the next match hasn't been played
                if (!host) throw new HttpError(409, "That one's settled."); const next = db.gjCupMatches(c.id).find(q => q.round === m.round + 1 && q.slot === m.slot >> 1); if (next?.winner || next?.said_by) throw new HttpError(409, "The next match already has a score.");
            }
            const now2 = { ...m, sa: a, sb: b, said_by: s.userId, said_at: now(), winner: null }; if (host) settle(c, now2, a > b ? m.a : m.b);
            else { db.gjCupPut(c.id, now2); tell(m.a === s.userId ? m.b : m.a, `${nameOf(s.userId)} put in your score`, `${a} to ${b}. Agree or fix it. After 20 minutes it counts`, c); if (m.said_by && m.said_by !== s.userId) tell(c.host_id, `Two scores in ${c.name}`, `${opp(c, m, m.b)} and ${opp(c, m, m.a)} don't agree. You decide`, c); }
            return { cup: view(db.gjCup(c.id), s.userId) };
        }
    } };
    /** Dropping out after the draw gives the other side the win. */
    function quit(c, who) { db.gjCupGone(c.id, who); const m = db.gjCupMatches(c.id).find(q => !q.winner && (q.a === who || q.b === who)); if (m?.a && m.b) settle(c, m, m.a === who ? m.b : m.a); }
}
