// The Embed publisher page: save designs, post them to a channel, update a posted one, delete. Managers only.
import { HttpError } from "./http.js";
import { UserError } from "../errors.js";
import { createEmbedPublisher } from "../embedpub.js";

export function createEmbedRoutes(ctx) {
    const { cooldown, db, guildFor, isManager, isOwner, rest, session, now } = ctx;
    const pub = createEmbedPublisher({ db, api: rest, now });
    const must = (req, id) => {
        const s = session(req), g = guildFor(s, String(id ?? ""));
        if (!isManager(g) && !isOwner(s)) throw new HttpError(403, "You need the Manage Server permission for that.");
        return { s, g };
    };
    const textChannels = async gid => (await rest.listChannels(gid).catch(() => [])).filter(c => c.type === undefined || c.type === 0 || c.type === 5).map(c => ({ id: c.id, name: c.name }));
    const wrap = async fn => {
        try { return await fn(); } catch (e) {
            if (e instanceof UserError) throw new HttpError(400, e.message);
            if (e?.status === 403 || e?.status === 401) throw new HttpError(400, "I can't post there. Give me View Channel, Send Messages and Embed Links in that channel.");
            if (e?.status === 400) throw new HttpError(400, "Discord turned that down. Check the picture links are real images.");
            throw e;
        }
    };
    return {
        "GET /api/embeds": async (req, _b, url) => {
            const { g } = must(req, url.searchParams.get("guild"));
            return { embeds: pub.list(g.id), channels: await textChannels(g.id) };
        },
        "POST /api/embeds/save": async (req, b) => {
            const { s, g } = must(req, b.guild_id);
            return wrap(async () => ({ embed: pub.save(g.id, s.userId, { id: b.id ? Number(b.id) : null, name: b.name, design: b.design }) }));
        },
        "POST /api/embeds/post": async (req, b) => {
            const { s, g } = must(req, b.guild_id);
            if (!(await textChannels(g.id)).some(c => c.id === String(b.channel_id ?? ""))) throw new HttpError(400, "Pick a channel from this server.");
            cooldown(s.userId, "embedpost");
            return wrap(() => pub.post(g.id, Number(b.id), String(b.channel_id)));
        },
        "POST /api/embeds/update": async (req, b) => {
            const { s, g } = must(req, b.guild_id);
            cooldown(s.userId, "embedpost");
            return wrap(() => pub.update(g.id, Number(b.id)));
        },
        "POST /api/embeds/delete": async (req, b) => {
            const { g } = must(req, b.guild_id);
            return wrap(async () => { pub.remove(g.id, Number(b.id)); return { ok: true }; });
        }
    };
}
