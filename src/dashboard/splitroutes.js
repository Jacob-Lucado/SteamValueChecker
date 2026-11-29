// The Bundle split page: start a split, claim games, see shares, and the buyer's buttons.
import { HttpError } from "./http.js";
import { UserError } from "../errors.js";
import { currencyOfRegion } from "../alertwins.js";

export function createSplitRoutes(ctx) {
    const { cooldown, db, guildFor, isManager, rest, session, splits } = ctx;
    const need = () => { if (!splits) throw new HttpError(503, "Bundle splits are not available right now."); };
    const wrap = async fn => { try { return await fn(); } catch (e) { if (e instanceof UserError) throw new HttpError(400, e.message); throw e; } };
    const own = (s, id) => { const sp = db.getSplit(Number(id)); if (!sp) throw new HttpError(404, "That split doesn't exist."); const g = guildFor(s, sp.guild_id); return { sp, g }; };
    return {
        "GET /api/splits": async (req, _b, url) => {
            const s = session(req); need();
            const g = guildFor(s, String(url.searchParams.get("guild") ?? ""));
            return { splits: db.listSplits(g.id, 20).map(sp => splits.view(sp.id, s.userId)) };
        },
        "POST /api/splits": async (req, body) => {
            const s = session(req); need();
            const g = guildFor(s, String(body.guild_id));
            let channels;
            try { channels = await rest.listChannels(g.id); } catch { throw new HttpError(400, "The bot is not in that server yet. Invite it first."); }
            if (!channels.some(c => c.id === String(body.channel_id ?? ""))) throw new HttpError(400, "Pick one of the server's text channels.");
            const sp = await wrap(() => splits.create({ guildId: g.id, channelId: String(body.channel_id), buyerId: s.userId, title: body.title, price: body.price, games: body.games, url: body.url || null, currency: currencyOfRegion(db.getUser(s.userId)?.region) }));
            cooldown(s.userId, "split");
            return { id: sp.id };
        },
        "POST /api/splits/act": async (req, body) => {
            const s = session(req); need();
            const { sp, g } = own(s, body.id);
            cooldown(s.userId, "splitact");
            const a = String(body.action ?? "");
            if (a === "claim") return wrap(async () => ({ ...(await splits.claim(sp.id, s.userId, Array.isArray(body.games) ? body.games : [])), split: splits.view(sp.id, s.userId) }));
            if (a === "drop") return wrap(async () => { await splits.drop(sp.id, s.userId); return { split: splits.view(sp.id, s.userId) }; });
            if (a === "paid" || a === "unpaid") return wrap(async () => { await splits.paid(sp.id, s.userId, a === "paid"); return { split: splits.view(sp.id, s.userId) }; });
            if (a === "bought") return wrap(async () => { await splits.bought(sp.id, s.userId); return { split: splits.view(sp.id, s.userId) }; });
            if (a === "close") return wrap(async () => { await splits.close(sp.id, s.userId, { canManage: isManager(g) }); return { split: splits.view(sp.id, s.userId) }; });
            throw new HttpError(400, "Pick an action.");
        }
    };
}
