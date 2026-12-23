// The admin page that lists every server's giveaways. Reads only; keys themselves are never sent.
import { isHidden } from "../hidden.js";
import { kindInfo } from "../prizes.js";
import { HttpError } from "./http.js";

export function createAdminGiveawayRoutes({ db, guildList, isOwner, rest, session, who = async () => null }) {
    const owner = req => { if (!isOwner(session(req))) throw new HttpError(403, "Only the bot owner can see this."); };
    const guilds = () => new Map((guildList?.() ?? []).map(g => [g.id, g]));
    const place = (m, id) => ({ id, name: m.get(id)?.name ?? "A server the bot has left", members: m.get(id)?.members ?? null });
    const person = async id => { const p = await who(id, null).catch(() => null); return { id, name: p?.name ?? null, handle: p?.handle ?? null }; };
    const count = keys => { const n = s => keys.filter(k => k.status === s).length; return { total: keys.length, claimed: n("delivered") + n("confirmed"), waiting: n("assigned"), broken: n("problem"), open: n("available") + n("expired") }; };
    const stateOf = (g, c) => g.status === "active" ? "running" : g.status === "scheduled" ? "scheduled" : g.status === "cancelled" ? "cancelled" : c.broken ? "attention" : c.waiting ? "waiting" : c.open && !c.claimed ? "empty" : "done";
    const json = s => { try { return JSON.parse(s) ?? []; } catch { return []; } };
    return {
        "GET /api/admin/giveaways/all": async req => {
            owner(req); const m = guilds(), rows = db.listAllGiveaways(500).filter(g => !isHidden(g.guild_id));
            const hosts = new Map(await Promise.all([...new Set(rows.map(g => g.host_id))].map(async id => [id, await person(id)])));
            const list = rows.map(g => { const counts = count(db.listKeys(g.id)); return { id: g.id, title: g.title, server: place(m, g.guild_id), host: hosts.get(g.host_id), network: Boolean(g.is_global), state: stateOf(g, counts), counts, entries: db.countEntries(g.id), starts_at: g.starts_at ?? null, ends_at: g.ends_at, ended_at: g.ended_at ?? null }; });
            const over = list.filter(g => !["running", "scheduled", "cancelled"].includes(g.state)), sum = (l, f) => l.reduce((a, g) => a + f(g), 0), per = new Map();
            for (const g of list) per.set(g.server.id, { id: g.server.id, name: g.server.name, n: (per.get(g.server.id)?.n ?? 0) + 1 });
            return { list, servers: [...per.values()].sort((a, b) => b.n - a.n), totals: { all: list.length, servers: per.size, running: list.filter(g => g.state === "running").length, scheduled: list.filter(g => g.state === "scheduled").length, prizes: sum(over, g => g.counts.total), claimed: sum(over, g => g.counts.claimed), unclaimed: sum(over, g => g.counts.waiting), leftover: sum(over, g => g.counts.open), broken: sum(over, g => g.counts.broken), entries: sum(list, g => g.entries) } };
        },
        "GET /api/admin/giveaways/one": async (req, _b, url) => {
            owner(req); const g = db.getGiveaway(Number(url.searchParams.get("id"))); if (!g || isHidden(g.guild_id)) throw new HttpError(404, "I can't find that giveaway.");
            const m = guilds(), names = new Map((await rest?.listChannels?.(g.guild_id).catch(() => []) ?? []).map(c => [c.id, c.name])), roles = g.require_role_id || g.override_role_id ? new Map((await rest?.listRoles?.(g.guild_id).catch(() => []) ?? []).map(r => [r.id, r.name])) : new Map();
            const entrants = db.listGiveawayEntries(g.id), mirrors = db.listMirrors(g.id), role = id => roles.get(id) ? "@" + roles.get(id) : "a role that's gone";
            const prizes = await Promise.all(db.listKeys(g.id).map(async k => ({ id: k.id, label: k.label, kind: k.kind, kindName: kindInfo(k.kind)?.name ?? k.kind, status: k.status, winner: k.winner_id ? await person(k.winner_id) : null, assigned_at: k.assigned_at, delivered_at: k.delivered_at, delivered_via: k.delivered_via, confirmed_at: k.confirmed_at, deadline: k.deadline, redraws: k.redraws, unreached: k.notify_state === "none" })));
            const rules = [g.require_role_id ? `Has the role ${role(g.require_role_id)}` : null, g.require_boost ? "Boosts the server" : null, g.require_steam ? "Has a verified Steam account" : null, g.require_wishlist ? "Has the game on their wishlist" : null, g.min_account_days ? `Discord account at least ${g.min_account_days} days old` : null, g.min_member_days ? `In the server for at least ${g.min_member_days} days` : null, g.regions ? `Region: ${g.regions}` : null, g.override_role_id ? `${role(g.override_role_id)} can skip the rules` : null, g.bonus_role_id ? `A role gets ${g.bonus_entries} entries instead of 1` : null, ...(g.steps ? json(g.steps).map(s => `Step: ${s.label || s.kind}${s.url ? ` (${s.url})` : ""}`) : [])].filter(Boolean);
            return { id: g.id, title: g.title, description: g.description ?? null, server: place(m, g.guild_id), host: await person(g.host_id), channel: names.get(g.channel_id) ?? null, network: Boolean(g.is_global), partner: g.host_kind === "partner" ? g.host_name : null, type: g.button_label && g.button_label !== "Enter" ? `Button says "${g.button_label}"` : "Standard",
                link: g.message_id ? `https://discord.com/channels/${g.guild_id}/${g.channel_id}/${g.message_id}` : null, copies: { channels: mirrors.filter(x => x.kind === "channel").length + 1, dms: mirrors.filter(x => x.kind === "dm").length },
                created_at: g.created_at, starts_at: g.starts_at ?? null, ends_at: g.ends_at, ended_at: g.ended_at ?? null, claim_hours: g.claim_hours, entries: entrants.length, tickets: entrants.reduce((a, e) => a + e.entries, 0), rules, prizes,
                people: await Promise.all(entrants.slice(0, 60).map(async e => ({ id: e.discord_id, name: (await person(e.discord_id)).name, tickets: e.entries, at: e.entered_at }))), support: db.ticketsForGiveaway(g.id) };
        }
    };
}
