// Inventory value and Workshop follows, for the dashboard.
// server.js passes in the helpers it already has (ctx) and merges these routes into its table.
import { HttpError } from "./http.js";
import { INVENTORY_GAMES, gameByKey, InventoryError, loadInventory, toUsdCents, userCurrency } from "../market.js";
import { MAX_MARKET_WATCHES } from "../marketstore.js";
import { followItem, followView, workshopGamesFor, workshopId, WorkshopError } from "../workshop.js";

export function createSteamExtraRoutes(ctx) {
    const { db, session, managedGuild, cooldown, now } = ctx;
    const asHttp = e => (e instanceof InventoryError || e instanceof WorkshopError ? new HttpError(400, e.message) : e);
    const alertList = userId => db.userMarketWatches(userId).map(w => ({ appId: w.app_id, name: w.name, label: w.label ?? w.name, below: w.below, above: w.above, cents: w.cents ?? null,
        game: INVENTORY_GAMES.find(g => g.appId === w.app_id)?.short ?? "Steam", url: `https://steamcommunity.com/market/listings/${w.app_id}/${encodeURIComponent(w.name)}` }));
    return {
        // ----- inventory value -----
        "GET /api/inventory": async (req, _b, url) => {
            const s = session(req);
            const game = gameByKey(url.searchParams.get("game") || "cs2");
            const linked = Boolean(db.getSteamLink(s.userId)?.steamid);
            const alerts = alertList(s.userId), currency = await userCurrency(db, s.userId);
            if (!linked) return { linked: false, alerts, currency, games: INVENTORY_GAMES.map(g => ({ key: g.key, name: g.name, short: g.short })) };
            try {
                const v = await loadInventory({ db, userId: s.userId, game, now: now() });
                return { linked: true, alerts, currency, appId: game.appId, games: INVENTORY_GAMES.map(g => ({ key: g.key, name: g.name, short: g.short })), inventory: { ...v, items: v.items.slice(0, 600) } };
            } catch (e) { throw asHttp(e); }
        },
        "POST /api/inventory/refresh": async (req, b) => {
            const s = session(req);
            const undo = cooldown?.(s.userId, "invrefresh");
            try { return { inventory: await loadInventory({ db, userId: s.userId, game: gameByKey(String(b?.game ?? "cs2")), refresh: true, now: now() }) }; }
            catch (e) { undo?.(); throw asHttp(e); }
        },
        // ----- Market price alerts -----
        "POST /api/pricealerts": async (req, b) => {
            const s = session(req);
            const appId = Number(b?.appId), name = String(b?.name ?? "").trim().slice(0, 300);
            if (!INVENTORY_GAMES.some(g => g.appId === appId) || !name) throw new HttpError(400, "That item isn't one I can price.");
            // Typed in the member's own currency, stored in US cents like every Market price
            const cur = await userCurrency(db, s.userId);
            const cents = v => (v === "" || v == null ? null : toUsdCents(Number(v), cur));
            const below = cents(b?.below), above = cents(b?.above);
            for (const c of [below, above]) if (c != null && (!Number.isFinite(c) || c < 3 || c > 10_000_000)) throw new HttpError(400, "That price is out of range.");
            if (below == null && above == null) throw new HttpError(400, "Set a below price, an above price, or both.");
            if (below != null && above != null && below >= above) throw new HttpError(400, "The below price has to be lower than the above price.");
            const mine = db.userMarketWatches(s.userId);
            if (mine.length >= MAX_MARKET_WATCHES && !mine.some(w => w.app_id === appId && w.name === name)) throw new HttpError(400, `You're at the limit of ${MAX_MARKET_WATCHES} price alerts. Remove one first.`);
            const label = b?.label ? String(b.label).slice(0, 120) : null;
            db.setMarketWatch({ discordId: s.userId, appId, name, label, below, above });
            db.queueMarketPrice(appId, name, 1_000_000);
            return { alerts: alertList(s.userId) };
        },
        "POST /api/pricealerts/remove": async (req, b) => {
            const s = session(req);
            db.removeMarketWatch(s.userId, Number(b?.appId), String(b?.name ?? ""));
            return { alerts: alertList(s.userId) };
        },
        // ----- Workshop follows -----
        "GET /api/workshop/games": async req => {
            const s = session(req);
            return workshopGamesFor({ db, userId: s.userId });
        },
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
