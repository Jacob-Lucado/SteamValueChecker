// The Server shop page: members see their points and buy; managers open the shop, stock it and hand out points.
import { HttpError } from "./http.js";
import { UserError } from "../errors.js";

export function createShopRoutes(ctx) {
    const { cooldown, db, guildFor, isManager, managerGuild, rest, session, shop } = ctx;
    const need = () => { if (!shop) throw new HttpError(503, "The server shop isn't available right now."); };
    const wrap = async fn => { try { return await fn(); } catch (e) { if (e instanceof UserError) throw new HttpError(400, e.message); throw e; } };
    return {
        "GET /api/shop": async (req, _b, url) => {
            const s = session(req); need();
            const g = guildFor(s, String(url.searchParams.get("guild") ?? ""));
            const v = shop.view(g.id, s.userId), manage = isManager(g);
            const names = new Map(await Promise.all(v.top.map(async r => [r.id, (await rest.memberName(g.id, r.id).catch(() => null)) || "Member " + r.id.slice(-4)])));
            const out = { ...v, top: v.top.map(r => ({ name: names.get(r.id), earned: r.earned, you: r.id === s.userId })), manage, vault: Boolean(shop.canKeys),
                mine: db.shopOrders(g.id, { userId: s.userId, limit: 20 }).map(o => ({ id: o.id, title: o.title, kind: o.kind, price: o.price, status: o.status, at: o.at, hasCode: Boolean(o.code_id) })) };
            if (manage) {
                out.allItems = db.shopItems(g.id, { all: true }).map(it => ({ id: it.id, kind: it.kind, title: it.title, description: it.description, price: it.price, active: Boolean(it.active), left: it.kind === "key" ? it.codes_left : it.stock, sold: it.sold }));
                out.orders = await Promise.all(db.shopOrders(g.id, { limit: 30 }).map(async o => ({ id: o.id, title: o.title, kind: o.kind, price: o.price, status: o.status, at: o.at, buyer: (await rest.memberName(g.id, o.discord_id).catch(() => null)) || "Member " + String(o.discord_id).slice(-4) })));
                out.roles = (await rest.listRoles(g.id).catch(() => [])).filter(r => r.name !== "@everyone" && !r.managed).map(r => ({ id: r.id, name: r.name }));
            }
            return out;
        },
        "POST /api/shop/buy": async (req, body) => {
            const s = session(req); need();
            const g = guildFor(s, String(body.guild_id));
            cooldown(s.userId, "shopbuy");
            const r = await wrap(() => shop.buy(g.id, s.userId, Number(body.item)));
            return { title: r.order.title, kind: r.order.kind, code: r.code, balance: db.wallet(g.id, s.userId).balance };
        },
        "POST /api/shop/code": async (req, body) => {
            const s = session(req); need();
            const g = guildFor(s, String(body.guild_id));
            cooldown(s.userId, "shopcode");
            return { code: await wrap(() => shop.myCode(g.id, s.userId, Number(body.order))) };
        },
        "POST /api/shop/settings": async (req, body) => {
            const s = session(req); need();
            const g = managerGuild(s, String(body.guild_id));
            return { settings: shop.save(g.id, body) };
        },
        "POST /api/shop/items": async (req, body) => {
            const s = session(req); need();
            const g = managerGuild(s, String(body.guild_id));
            cooldown(s.userId, "shopitem");
            if (body.kind === "role" && !(await rest.listRoles(g.id).catch(() => [])).some(r => r.id === String(body.role_id))) throw new HttpError(400, "Pick one of the server's roles.");
            const it = await wrap(() => shop.addItem(g.id, { kind: body.kind, title: body.title, description: body.description, price: body.price, codes: body.codes, roleId: body.role_id, stock: body.stock }));
            return { id: it.id };
        },
        "POST /api/shop/items/edit": async (req, body) => {
            const s = session(req); need();
            const g = managerGuild(s, String(body.guild_id));
            if (body.codes) return { item: await wrap(() => shop.restock(g.id, Number(body.id), body.codes)).then(it => ({ id: it.id, left: it.codes_left })) };
            const it = await wrap(() => shop.editItem(g.id, Number(body.id), { price: body.price, active: body.active, stock: body.stock }));
            return { item: { id: it.id, active: Boolean(it.active), price: it.price } };
        },
        "POST /api/shop/give": async (req, body) => {
            const s = session(req); need();
            const g = managerGuild(s, String(body.guild_id));
            const who = String(body.user ?? "").replace(/\D/g, "");
            if (!/^\d{15,25}$/.test(who)) throw new HttpError(400, "Paste their Discord user ID or @mention.");
            const w = await wrap(() => shop.grant(g.id, who, body.points, { reason: body.reason, by: s.userId }));
            return { balance: w.balance };
        },
        "POST /api/shop/deliver": async (req, body) => {
            const s = session(req); need();
            const g = managerGuild(s, String(body.guild_id));
            await wrap(() => shop.deliver(g.id, Number(body.order)));
            return { ok: true };
        }
    };
}
