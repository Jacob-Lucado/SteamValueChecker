// The Forms page: build forms, post the Apply button, and review what comes in. Managers only.
import { HttpError } from "./http.js";
import { UserError } from "../errors.js";
import { roleIsSafe } from "../servertools.js";

export function createFormRoutes(ctx) {
    const { cooldown, db, forms, guildFor, isManager, isOwner, rest, session } = ctx;
    const need = () => { if (!forms) throw new HttpError(503, "Forms are not available right now."); };
    const must = (req, id) => {
        need();
        const s = session(req), g = guildFor(s, String(id ?? ""));
        if (!isManager(g) && !isOwner(s)) throw new HttpError(403, "You need the Manage Server permission for that.");
        return { s, g };
    };
    const textChannels = async gid => (await rest.listChannels(gid).catch(() => [])).filter(c => c.type === undefined || c.type === 0 || c.type === 5).map(c => ({ id: c.id, name: c.name }));
    const wrap = async fn => {
        try { return await fn(); } catch (e) {
            if (e instanceof UserError) throw new HttpError(400, e.message);
            if (e?.status === 403 || e?.status === 401 || /Missing (Access|Permissions)/i.test(e?.message ?? "")) throw new HttpError(400, "I can't post there. Give me View Channel, Send Messages and Embed Links in that channel.");
            throw e;
        }
    };
    const names = async (gid, ids) => Object.fromEntries(await Promise.all([...new Set(ids)].map(async id => [id, (await rest.memberName(gid, id).catch(() => null)) ?? null])));
    return {
        "GET /api/forms": async (req, _b, url) => {
            const { g } = must(req, url.searchParams.get("guild"));
            const [channels, roles] = await Promise.all([textChannels(g.id), rest.allRoles(g.id).catch(() => [])]);
            return { forms: forms.list(g.id), channels, roles: roles.filter(r => roleIsSafe(r, g.id)).sort((a, b) => (b.position ?? 0) - (a.position ?? 0)).map(r => ({ id: r.id, name: r.name })) };
        },
        "POST /api/forms/save": async (req, b) => {
            const { g } = must(req, b.guild_id);
            const chans = await textChannels(g.id);
            if (b.review_channel && !chans.some(c => c.id === String(b.review_channel))) throw new HttpError(400, "Pick a review channel from this server.");
            if (b.role_id) { const roles = await rest.allRoles(g.id).catch(() => []); if (!roles.some(r => r.id === String(b.role_id) && roleIsSafe(r, g.id))) throw new HttpError(400, "Pick a plain role from this server (not one that can moderate)."); }
            return wrap(async () => ({ form: forms.save(g.id, { id: b.id ? Number(b.id) : null, title: b.title, description: b.description, questions: b.questions, review_channel: b.review_channel, role_id: b.role_id || null, open: b.open !== false, cooldown_days: b.cooldown_days }) }));
        },
        "POST /api/forms/post": async (req, b) => {
            const { s, g } = must(req, b.guild_id);
            if (!(await textChannels(g.id)).some(c => c.id === String(b.channel_id ?? ""))) throw new HttpError(400, "Pick a channel from this server.");
            cooldown(s.userId, "embedpost");
            return wrap(() => forms.postPanel(g.id, Number(b.id), String(b.channel_id)));
        },
        "POST /api/forms/delete": async (req, b) => {
            const { g } = must(req, b.guild_id);
            return wrap(async () => { forms.remove(g.id, Number(b.id)); return { ok: true }; });
        },
        "GET /api/forms/subs": async (req, _b, url) => {
            const { g } = must(req, url.searchParams.get("guild"));
            const status = ["pending", "accepted", "denied"].includes(url.searchParams.get("status")) ? url.searchParams.get("status") : null;
            const list = await wrap(async () => forms.subs(g.id, Number(url.searchParams.get("form")), status));
            const who = await names(g.id, list.flatMap(x => [x.user_id, x.decided_by].filter(Boolean)));
            return { subs: list.map(x => ({ id: x.id, user: who[x.user_id] ?? "Someone", userId: x.user_id, answers: x.answers, status: x.status, note: x.note, decidedBy: x.decided_by ? who[x.decided_by] ?? "a manager" : null, at: x.created_at, decidedAt: x.decided_at })) };
        },
        "POST /api/forms/decide": async (req, b) => {
            const { s, g } = must(req, b.guild_id);
            if (!["accepted", "denied"].includes(b.status)) throw new HttpError(400, "Accept or deny.");
            return wrap(async () => { const r = await forms.decide(g.id, Number(b.sub_id), b.status, s.userId, b.note); return { ok: true, roleNote: r.roleNote }; });
        }
    };
}
