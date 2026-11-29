// The Tournaments page: list, create, join, start, report and the live bracket. The bracket page is public for servers
// listed in the community directory, so a link can be shared; everything else needs a sign-in and membership.
import { HttpError } from "./http.js";
import { UserError } from "../errors.js";

export function createTourneyRoutes(ctx) {
    const { cooldown, db, directory, guildFor, isManager, rest, session, softSession, socialRead, clientIp, tourney } = ctx;
    const need = () => { if (!tourney) throw new HttpError(503, "Tournaments are not available right now."); };
    const wrap = async fn => { try { return await fn(); } catch (e) { if (e instanceof UserError) throw new HttpError(400, e.message); throw e; } };
    const own = (s, id) => {
        const t = db.getTourney(Number(id));
        if (!t) throw new HttpError(404, "That tournament doesn't exist.");
        const g = guildFor(s, t.guild_id); // throws if they aren't in the server
        return { t, g };
    };
    return {
        "GET /api/tournaments": async (req, _b, url) => {
            const s = session(req); need();
            const g = guildFor(s, String(url.searchParams.get("guild") ?? ""));
            return { manage: isManager(g), tournaments: db.listTourneys(g.id, 20).map(t => ({ id: t.id, title: t.title, game: t.game, format: t.format, status: t.status, prize: t.prize,
                players: db.tourneyPlayers(t.id).length, max: t.max_players, created_at: t.created_at, mine: db.tourneyPlayers(t.id).some(p => p.discord_id === s.userId), host: t.host_id === s.userId })) };
        },
        // One bracket. Anyone may look when the server is in the directory; otherwise only its members.
        "GET /api/tournament": async (req, _b, url) => {
            need();
            if (!socialRead.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little.");
            const t = db.getTourney(Number(url.searchParams.get("id")));
            if (!t) throw new HttpError(404, "That tournament doesn't exist.");
            const s = softSession(req);
            const member = s ? s.guilds?.some(g => g.id === t.guild_id) : false;
            const listed = directory().find(g => g.id === t.guild_id);
            if (!member && !listed) throw new HttpError(404, "That tournament doesn't exist.");
            const g = (member ? s.guilds.find(x => x.id === t.guild_id) : null) ?? listed;
            return { ...tourney.view(t.id, { viewerId: s?.userId ?? null }), server: { id: t.guild_id, name: g?.name ?? "A server" }, signedIn: Boolean(s), member, manage: member && isManager(s.guilds.find(x => x.id === t.guild_id)) };
        },
        "POST /api/tournaments": async (req, body) => {
            const s = session(req); need();
            const g = guildFor(s, String(body.guild_id));
            let channels;
            try { channels = await rest.listChannels(g.id); } catch { throw new HttpError(400, "The bot is not in that server yet. Invite it first."); }
            if (!channels.some(c => c.id === String(body.channel_id ?? ""))) throw new HttpError(400, "Pick one of the server's text channels.");
            const t = await wrap(() => tourney.create({ guildId: g.id, channelId: String(body.channel_id), hostId: s.userId, title: body.title, game: body.game, format: body.format, max: body.max, prize: body.prize }));
            cooldown(s.userId, "tourney");
            return { id: t.id };
        },
        "POST /api/tournament/join": async (req, body) => {
            const s = session(req); need(); own(s, body.id);
            const name = String(s.globalName || s.username || "Player").slice(0, 40);
            return wrap(async () => ({ ok: true, ...(body.leave ? (await tourney.leave(Number(body.id), s.userId), {}) : await tourney.join(Number(body.id), s.userId, name)) }));
        },
        "POST /api/tournament/start": async (req, body) => {
            const s = session(req); need(); const { g } = own(s, body.id);
            await wrap(() => tourney.start(Number(body.id), s.userId, { canManage: isManager(g) }));
            return { ok: true };
        },
        "POST /api/tournament/report": async (req, body) => {
            const s = session(req); need();
            const m = db.getMatch(Number(body.match));
            if (!m) throw new HttpError(404, "That match doesn't exist.");
            const { t, g } = own(s, m.tournament_id);
            cooldown(s.userId, "tourneyreport");
            // the host fixes a result from player one's side; a player reports from their own side
            const r = await wrap(() => tourney.report(m.id, s.userId, Number(body.mine), Number(body.theirs), { canManage: isManager(g) }));
            return { result: r.result, tournament: t.id };
        },
        "POST /api/tournament/confirm": async (req, body) => {
            const s = session(req); need();
            const m = db.getMatch(Number(body.match));
            if (!m) throw new HttpError(404, "That match doesn't exist.");
            own(s, m.tournament_id);
            await wrap(() => (body.dispute ? tourney.dispute(m.id, s.userId) : tourney.confirm(m.id, s.userId)));
            return { ok: true };
        },
        "POST /api/tournament/cancel": async (req, body) => {
            const s = session(req); need(); const { g } = own(s, body.id);
            await wrap(() => tourney.cancel(Number(body.id), s.userId, { canManage: isManager(g) }));
            return { ok: true };
        }
    };
}
