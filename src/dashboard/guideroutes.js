// Game guides: anyone can read them (public pages), signed-in players write and upvote them.
import { HttpError } from "./http.js";
import { UserError } from "../errors.js";
import { createGuides, rankOf } from "../gameguides.js";

export function createGuideRoutes(ctx) {
    const { authorCard, clientIp, cooldown, db, isOwner, itad, now, session, softSession } = ctx;
    const findGame = async text => {
        if (!text) return null;
        const [hit] = await itad.lookupTitles([text]).catch(() => []);
        if (!hit?.id) return null;
        const info = await itad.getTitle(hit.id).catch(() => null);
        return { id: hit.id, title: info?.title || hit.matched || text, appid: info?.appid ?? null };
    };
    const guides = createGuides({ db, findGame, now });
    const wrap = async fn => { try { return await fn(); } catch (e) { if (e instanceof UserError) throw new HttpError(400, e.message); throw e; } };
    const seen = new Map(); // ip:guide -> when, so a refresh doesn't count as another view
    const author = id => { const a = authorCard(id), r = db.authorRep(id); return { ...a, rep: r.rep, guides: r.n, rank: rankOf(r.rep) }; };
    const card = (g, voted) => ({ id: g.id, title: g.title, game: { id: g.game_id, title: g.game_title, appid: g.appid }, votes: g.votes, views: g.views, voted: voted ? voted.has(g.id) : false,
        createdAt: g.created_at, updatedAt: g.updated_at, excerpt: g.body.replace(/[#>*_`~[\]()-]/g, "").replace(/\s+/g, " ").slice(0, 180), author: author(g.author_id) });
    return {
        "GET /api/public/guides": async (req, _b, url) => {
            const s = softSession(req);
            const gameId = /^[0-9a-f-]{20,40}$/i.test(url.searchParams.get("game") ?? "") ? url.searchParams.get("game") : null;
            const sort = url.searchParams.get("sort") === "new" ? "new" : "top", q = String(url.searchParams.get("q") ?? "").slice(0, 60);
            const page = Math.max(0, Math.min(50, Number(url.searchParams.get("page")) || 0));
            const list = db.findGuides({ gameId, sort, q, limit: 24, offset: page * 24 });
            const voted = s ? db.votedIn(list.map(g => g.id), s.userId) : null;
            return { guides: list.map(g => card(g, voted)), more: list.length === 24,
                games: gameId || q ? [] : db.guideGames(12).map(x => ({ id: x.game_id, title: x.game_title, appid: x.appid, guides: x.n })),
                writers: gameId || q ? [] : db.topWriters(6).map(w => author(w.author_id)), signedIn: Boolean(s) };
        },
        "GET /api/public/guide": async (req, _b, url) => {
            const s = softSession(req), g = db.getGuide(Number(url.searchParams.get("id")));
            if (!g || (g.hidden && !(s && (isOwner(s) || s.userId === g.author_id)))) throw new HttpError(404, "That guide isn't here anymore.");
            const key = `${clientIp(req)}:${g.id}`;
            if (now() - (seen.get(key) ?? 0) > 3600_000) { seen.set(key, now()); db.viewGuide(g.id); if (seen.size > 20000) seen.clear(); }
            const more = db.findGuides({ gameId: g.game_id, limit: 6 }).filter(x => x.id !== g.id).slice(0, 4);
            return { guide: { ...card(g, s ? new Set(db.hasVoted(g.id, s.userId) ? [g.id] : []) : null), body: g.body, hidden: Boolean(g.hidden) },
                canEdit: Boolean(s && (s.userId === g.author_id || isOwner(s))), canHide: Boolean(s && isOwner(s)), signedIn: Boolean(s), mine: Boolean(s && s.userId === g.author_id),
                more: more.map(x => card(x, null)) };
        },
        "GET /api/guides/game": async (req, _b, url) => {
            const s = session(req);
            cooldown(s.userId, "guidelookup");
            const hit = await findGame(String(url.searchParams.get("q") ?? "").trim().slice(0, 120));
            if (!hit) throw new HttpError(404, "I couldn't find that game. Check the spelling, or paste its Steam store link.");
            return { game: hit };
        },
        "POST /api/guides/save": async (req, b) => {
            const s = session(req);
            cooldown(s.userId, "guidesave");
            return wrap(async () => {
                const g = b.id ? await guides.edit(s.userId, b.id, b, { owner: isOwner(s) }) : await guides.write(s.userId, b);
                return { id: g.id };
            });
        },
        "POST /api/guides/vote": async (req, b) => { const s = session(req); return wrap(async () => guides.vote(s.userId, b.id)); },
        "POST /api/guides/delete": async (req, b) => { const s = session(req); return wrap(async () => { guides.remove(s.userId, b.id, { owner: isOwner(s) }); return { ok: true }; }); },
        "POST /api/guides/hide": async (req, b) => {
            const s = session(req);
            if (!isOwner(s)) throw new HttpError(403, "Only the bot owner can hide guides.");
            if (!db.getGuide(Number(b.id))) throw new HttpError(404, "No such guide.");
            db.hideGuide(Number(b.id), Boolean(b.hidden)); return { ok: true };
        },
        "GET /api/guides/mine": async req => {
            const s = session(req);
            return { guides: db.guidesBy(s.userId).map(g => ({ ...card(g, null), hidden: Boolean(g.hidden) })), me: author(s.userId) };
        }
    };
}
