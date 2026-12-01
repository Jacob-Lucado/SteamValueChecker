// Player-written game guides: tips, builds, 100% routes, beginner walkthroughs. Anyone signed in can write one for a game,
// everyone can read them, and the community upvotes the useful ones. Upvotes add up to the writer's reputation.
import { UserError } from "./errors.js";

export const LIMITS = { title: [6, 100], body: [80, 15000], perDay: 5, perUser: 200 };
export const RANKS = [[200, "Legend", "🏆"], [50, "Trusted writer", "🌟"], [10, "Helpful", "👍"], [0, "Writer", "✍️"]];
export const rankOf = rep => { const r = RANKS.find(([n]) => rep >= n); return { name: r[1], icon: r[2] }; };

export const guideSchema = `
CREATE TABLE IF NOT EXISTS game_guides (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id    TEXT NOT NULL,
    game_title TEXT NOT NULL,
    appid      INTEGER,
    author_id  TEXT NOT NULL,
    title      TEXT NOT NULL,
    body       TEXT NOT NULL,
    votes      INTEGER NOT NULL DEFAULT 0,
    views      INTEGER NOT NULL DEFAULT 0,
    hidden     INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS game_guides_game ON game_guides (game_id, hidden, votes);
CREATE INDEX IF NOT EXISTS game_guides_author ON game_guides (author_id);
CREATE TABLE IF NOT EXISTS guide_votes (
    guide_id INTEGER NOT NULL REFERENCES game_guides(id) ON DELETE CASCADE,
    user_id  TEXT NOT NULL,
    at       INTEGER NOT NULL,
    PRIMARY KEY (guide_id, user_id)
);`;

export function guideStore({ run, get, all }) {
    const getGuide = id => get("SELECT * FROM game_guides WHERE id = ?", id) ?? null;
    const addGuide = (g, at) => Number(run("INSERT INTO game_guides (game_id, game_title, appid, author_id, title, body, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)",
        g.game_id, g.game_title, g.appid ?? null, g.author_id, g.title, g.body, at, at).lastInsertRowid);
    const editGuide = (id, g, at) => run("UPDATE game_guides SET game_id = ?, game_title = ?, appid = ?, title = ?, body = ?, updated_at = ? WHERE id = ?", g.game_id, g.game_title, g.appid ?? null, g.title, g.body, at, id);
    const dropGuide = id => { run("DELETE FROM guide_votes WHERE guide_id = ?", id); run("DELETE FROM game_guides WHERE id = ?", id); };
    const hideGuide = (id, hidden) => run("UPDATE game_guides SET hidden = ? WHERE id = ?", hidden ? 1 : 0, id);
    const viewGuide = id => run("UPDATE game_guides SET views = views + 1 WHERE id = ?", id);
    const guidesBy = authorId => all("SELECT * FROM game_guides WHERE author_id = ? ORDER BY updated_at DESC", authorId);
    const guidesSince = (authorId, since) => get("SELECT COUNT(*) AS n FROM game_guides WHERE author_id = ? AND created_at > ?", authorId, since).n;
    /** The public list: one game or all, best or newest first, optionally matching words. */
    function findGuides({ gameId = null, sort = "top", q = "", limit = 30, offset = 0 } = {}) {
        const where = ["hidden = 0"], args = [];
        if (gameId) { where.push("game_id = ?"); args.push(gameId); }
        for (const w of String(q).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5)) { where.push("(LOWER(title) LIKE ? OR LOWER(game_title) LIKE ?)"); args.push(`%${w}%`, `%${w}%`); }
        const order = sort === "new" ? "created_at DESC" : "votes DESC, created_at DESC";
        return all(`SELECT * FROM game_guides WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT ? OFFSET ?`, ...args, limit, offset);
    }
    const guideGames = (limit = 12) => all("SELECT game_id, game_title, appid, COUNT(*) AS n, SUM(votes) AS v FROM game_guides WHERE hidden = 0 GROUP BY game_id ORDER BY v DESC, n DESC LIMIT ?", limit);
    const hasVoted = (guideId, userId) => Boolean(get("SELECT 1 AS x FROM guide_votes WHERE guide_id = ? AND user_id = ?", guideId, userId));
    const votedIn = (ids, userId) => new Set(ids.length ? all(`SELECT guide_id FROM guide_votes WHERE user_id = ? AND guide_id IN (${ids.map(() => "?").join(",")})`, userId, ...ids).map(r => r.guide_id) : []);
    function toggleGuideVote(guideId, userId, at) {
        if (hasVoted(guideId, userId)) { run("DELETE FROM guide_votes WHERE guide_id = ? AND user_id = ?", guideId, userId); run("UPDATE game_guides SET votes = votes - 1 WHERE id = ?", guideId); return false; }
        run("INSERT INTO guide_votes (guide_id, user_id, at) VALUES (?,?,?)", guideId, userId, at); run("UPDATE game_guides SET votes = votes + 1 WHERE id = ?", guideId); return true;
    }
    const authorRep = authorId => get("SELECT COALESCE(SUM(votes), 0) AS rep, COUNT(*) AS n FROM game_guides WHERE author_id = ? AND hidden = 0", authorId);
    const topWriters = (limit = 8) => all("SELECT author_id, SUM(votes) AS rep, COUNT(*) AS n FROM game_guides WHERE hidden = 0 GROUP BY author_id HAVING rep > 0 ORDER BY rep DESC LIMIT ?", limit);
    function forgetGuideUser(userId) {
        for (const g of all("SELECT guide_id FROM guide_votes WHERE user_id = ?", userId)) run("UPDATE game_guides SET votes = votes - 1 WHERE id = ?", g.guide_id);
        run("DELETE FROM guide_votes WHERE user_id = ?", userId);
        for (const g of all("SELECT id FROM game_guides WHERE author_id = ?", userId)) dropGuide(g.id);
    }
    return { getGuide, addGuide, editGuide, dropGuide, hideGuide, viewGuide, guidesBy, guidesSince, findGuides, guideGames, hasVoted, votedIn, toggleGuideVote, authorRep, topWriters, forgetGuideUser };
}

const clean = s => String(s ?? "").replace(/\r\n/g, "\n").replace(/[​-‏‪-‮]/g, "").replace(/\n{4,}/g, "\n\n\n").trim();

/**
 * findGame(text): { id, title, appid } for a game the writer typed, or null (the dashboard passes ITAD's lookup).
 */
export function createGuides({ db, findGame, now = () => Date.now() }) {
    async function resolveGame(game) {
        if (game?.id && /^[0-9a-f-]{20,40}$/i.test(game.id) && game.title) return { id: game.id, title: String(game.title).slice(0, 120), appid: Number(game.appid) || null };
        const hit = await findGame(String(game?.title ?? game ?? "").trim().slice(0, 120));
        if (!hit?.id) throw new UserError("I couldn't find that game. Check the spelling, or use its full name.");
        return hit;
    }
    function check(title, body) {
        title = clean(title).replace(/\s+/g, " "); body = clean(body);
        if (title.length < LIMITS.title[0]) throw new UserError("Give it a title that says what it helps with, like \"Beginner tips for the first 10 hours\".");
        if (title.length > LIMITS.title[1]) throw new UserError(`Keep the title under ${LIMITS.title[1]} characters.`);
        if (body.length < LIMITS.body[0]) throw new UserError(`A guide needs a bit more to it: at least ${LIMITS.body[0]} characters.`);
        if (body.length > LIMITS.body[1]) throw new UserError(`That's over ${LIMITS.body[1].toLocaleString("en-US")} characters. Split it into two guides.`);
        return { title, body };
    }
    async function write(userId, { game, title, body }) {
        const t = check(title, body);
        if (db.guidesSince(userId, now() - 86400_000) >= LIMITS.perDay) throw new UserError(`That's ${LIMITS.perDay} guides today. Come back tomorrow for more.`);
        if (db.guidesBy(userId).length >= LIMITS.perUser) throw new UserError("You've written a lot of guides! Delete an old one to add another.");
        const g = await resolveGame(game);
        return db.getGuide(db.addGuide({ game_id: g.id, game_title: g.title, appid: g.appid, author_id: userId, ...t }, now()));
    }
    async function edit(userId, id, { game, title, body }, { owner = false } = {}) {
        const cur = db.getGuide(Number(id));
        if (!cur || (cur.author_id !== userId && !owner)) throw new UserError("That guide isn't yours to edit.");
        const t = check(title, body), g = game ? await resolveGame(game) : { id: cur.game_id, title: cur.game_title, appid: cur.appid };
        db.editGuide(cur.id, { game_id: g.id, game_title: g.title, appid: g.appid, ...t }, now());
        return db.getGuide(cur.id);
    }
    function remove(userId, id, { owner = false } = {}) {
        const cur = db.getGuide(Number(id));
        if (!cur || (cur.author_id !== userId && !owner)) throw new UserError("That guide isn't yours to delete.");
        db.dropGuide(cur.id);
    }
    function vote(userId, id) {
        const g = db.getGuide(Number(id));
        if (!g || g.hidden) throw new UserError("That guide isn't here anymore.");
        if (g.author_id === userId) throw new UserError("You can't upvote your own guide, but others can.");
        const on = db.toggleGuideVote(g.id, userId, now());
        return { voted: on, votes: db.getGuide(g.id).votes };
    }
    const rep = authorId => { const r = db.authorRep(authorId); return { rep: r.rep, guides: r.n, rank: rankOf(r.rep) }; };
    return { write, edit, remove, vote, rep };
}
