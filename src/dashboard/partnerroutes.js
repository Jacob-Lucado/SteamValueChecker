// The Partners page: public list, edited by the bot owner from the page itself.
import { HttpError } from "./http.js";
import { UserError } from "../errors.js";
import { cleanPartner, PARTNER_KINDS } from "../partners.js";

export function createPartnerRoutes(ctx) {
    const { config, db, isOwner, now, session, softSession } = ctx;
    const owner = req => { const s = session(req); if (!isOwner(s)) throw new HttpError(403, "Only the bot owner can change partners."); return s; };
    const wrap = fn => { try { return fn(); } catch (e) { if (e instanceof UserError) throw new HttpError(400, e.message); throw e; } };
    const shape = p => ({ id: p.id, name: p.name, kind: p.kind, kindLabel: PARTNER_KINDS[p.kind]?.[1] ?? "Partner", emoji: PARTNER_KINDS[p.kind]?.[0] ?? "🤝", description: p.description, url: p.url, image: p.image, banner: p.banner ?? null, featured: Boolean(p.featured), sort: p.sort });
    return {
        "GET /api/public/partners": async req => {
            const s = softSession(req);
            return { partners: db.listPartners().map(shape), canEdit: Boolean(s && isOwner(s)), apply: config.mainGuild?.inviteUrl?.() ?? null,
                kinds: Object.entries(PARTNER_KINDS).map(([id, [emoji, label]]) => ({ id, emoji, label })) };
        },
        "POST /api/partners/save": async (req, b) => {
            owner(req);
            return wrap(() => {
                const p = cleanPartner(b);
                if (b.id) { if (!db.getPartner(Number(b.id))) throw new HttpError(404, "No such partner."); db.savePartner(Number(b.id), p); return { id: Number(b.id) }; }
                if (db.listPartners().length >= 60) throw new UserError("That's 60 partners. Remove one first.");
                return { id: db.addPartner(p, now()) };
            });
        },
        "POST /api/partners/delete": async (req, b) => { owner(req); db.dropPartner(Number(b.id)); return { ok: true }; }
    };
}
