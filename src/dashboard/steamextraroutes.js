// Inventory value and Workshop follows, for the dashboard.
// server.js passes in the helpers it already has (ctx) and merges these routes into its table.
import { HttpError } from "./http.js";
import { INVENTORY_GAMES, gameByKey, InventoryError, loadInventory } from "../market.js";
import { followItem, followView, workshopId, WorkshopError } from "../workshop.js";

export function createSteamExtraRoutes(ctx) {
    const { db, session, managedGuild, cooldown, now } = ctx;
    const asHttp = e => (e instanceof InventoryError || e instanceof WorkshopError ? new HttpError(400, e.message) : e);
    return {
        // ----- inventory value -----
        "GET /api/inventory": async (req, _b, url) => {
            const s = session(req);
            const game = gameByKey(url.searchParams.get("game") || "cs2");
            const linked = Boolean(db.getSteamLink(s.userId)?.steamid);
            if (!linked) return { linked: false, games: INVENTORY_GAMES.map(g => ({ key: g.key, name: g.name, short: g.short })) };
            try {
                const v = await loadInventory({ db, userId: s.userId, game, now: now() });
                return { linked: true, games: INVENTORY_GAMES.map(g => ({ key: g.key, name: g.name, short: g.short })), inventory: { ...v, items: v.items.slice(0, 600) } };
            } catch (e) { throw asHttp(e); }
        },
        "POST /api/inventory/refresh": async (req, b) => {
            const s = session(req);
            const undo = cooldown?.(s.userId, "invrefresh");
            try { return { inventory: await loadInventory({ db, userId: s.userId, game: gameByKey(String(b?.game ?? "cs2")), refresh: true, now: now() }) }; }
            catch (e) { undo?.(); throw asHttp(e); }
        },
        // ----- Workshop follows -----
        "GET /api/workshop": async (req, _b, url) => {
            const s = session(req);
            const gid = url.searchParams.get("guild");
            const out = { mine: db.userWorkshopFollows(s.userId).map(followView) };
            if (gid) { managedGuild(req, gid); out.server = db.guildWorkshopFollows(gid).map(followView); }
            return out;
        },
        "POST /api/workshop/follow": async (req, b) => {
            const s = session(req);
            const gid = b?.guild ? String(b.guild) : null, ch = b?.channel ? String(b.channel) : null;
            if (gid) { managedGuild(req, gid); if (!/^\d{15,22}$/.test(ch ?? "")) throw new HttpError(400, "Pick the channel the updates should go to."); }
            const undo = cooldown?.(s.userId, "workshop");
            try { return await followItem({ db, input: b?.link, discordId: gid ? null : s.userId, guildId: gid, channelId: gid ? ch : null, addedBy: s.userId }); }
            catch (e) { undo?.(); throw asHttp(e); }
        },
        "POST /api/workshop/unfollow": async (req, b) => {
            const s = session(req);
            const gid = b?.guild ? String(b.guild) : null;
            if (gid) managedGuild(req, gid);
            let id; try { id = workshopId(b?.id); } catch (e) { throw asHttp(e); }
            return { removed: db.unfollowWorkshop({ itemId: id, discordId: gid ? null : s.userId, guildId: gid }) };
        }
    };
}
