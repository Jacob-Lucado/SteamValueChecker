// Everything staff want to know when they open a ticket: who wrote it, which server it's about, and what happened with the giveaway.
// `who(userId, guildId)` asks Discord about a person, `guild(id)` gives a server's name. Both may come back empty; the card shows what it has.
import { supporterUntil } from "./supporters.js";

const KEY_STATE = { available: "Not drawn yet", pending: "Drawn, waiting for them to claim it", assigned: "Drawn, waiting for them to claim it", delivered: "Sent, waiting for them to confirm it works", confirmed: "Confirmed working", problem: "They say it doesn't work", expired: "Ran out of time to claim it" };

export function createTicketInfo({ db, who = async () => null, guild = () => null, now = () => Date.now() }) {
    const isApp = t => String(t.user_id).startsWith("app:");
    /** The server a ticket is about: where it was opened, else the one that ran the giveaway. */
    const serverOf = t => t.context?.from_server ?? t.guild_id ?? (t.giveaway_id ? db.getGiveaway(t.giveaway_id)?.guild_id : null) ?? null;
    const server = id => { if (!id) return null; const g = guild(id); return { id, name: g?.name ?? null, icon: g?.icon ?? null, members: g?.members ?? null, owner: g?.owner ?? null, since: g?.since ?? null }; };

    function giveaway(t) {
        const g = t.giveaway_id ? db.getGiveaway(t.giveaway_id) : null; if (!g) return null;
        const mine = db.listKeys(g.id).filter(k => k.winner_id === t.user_id), k = mine[0], entry = db.getEntry(g.id, t.user_id);
        const steps = [["Joined the giveaway", entry?.entered_at], ["Won it", k?.assigned_at], [k?.delivered_via === "dm" ? "Got the key by DM" : "Got the key", k?.delivered_at], ["Opened this ticket", t.created_at]].filter(x => x[1]).map(([what, at]) => ({ what, at }));
        return { id: g.id, title: g.title, status: g.status, network: Boolean(g.is_global), server: server(g.guild_id), host_id: g.host_id, entries: db.countEntries(g.id), prizes: db.listKeys(g.id).length, ends_at: g.ended_at ?? g.ends_at,
            link: g.message_id ? `https://discord.com/channels/${g.guild_id}/${g.channel_id}/${g.message_id}` : null,
            prize: k ? { label: k.label, state: KEY_STATE[k.status] ?? k.status, status: k.status, more: mine.length - 1 } : null, steps };
    }

    /** `full` is for the bot's owner. Staff of one server only see what concerns their server. */
    async function about(t, { full = false } = {}) {
        const sid = serverOf(t), p = isApp(t) ? null : await who(t.user_id, sid).catch(() => null), u = isApp(t) ? null : db.getUser(t.user_id), g = giveaway(t);
        if (g) { const h = await who(g.host_id, g.server?.id).catch(() => null); g.host = { id: g.host_id, name: h?.name ?? null, handle: h?.handle ?? null }; }
        if (p?.name && !t.user_name) db.setTicketName(t.id, p.name);
        const here = p?.servers?.find(s => s.id === sid) ?? null, others = db.listTickets({ userId: t.user_id, limit: 50 }).filter(x => x.id !== t.id && (full || x.guild_id === t.guild_id));
        const sv = server(sid); if (sv?.owner) sv.owner = { id: sv.owner, name: (await who(sv.owner, sid).catch(() => null))?.name ?? null };
        const link = full && !isApp(t) ? db.getSteamLink(t.user_id) : null, until = full && !isApp(t) ? supporterUntil(db, t.user_id) : 0;
        return {
            person: { id: t.user_id, app: isApp(t), name: p?.name ?? t.user_name ?? null, handle: p?.handle ?? null, avatar: p?.avatar ?? null, made: p?.made ?? null, joined: here?.joined ?? null, role: here?.role ?? null, here: p ? Boolean(here) : null,
                ...(full ? { since: u?.created_at ?? null, seen: u?.last_seen ?? null, region: u?.region ?? null, dms_failing: (u?.dm_failures ?? 0) > 0, supporter: until > now(), restricted: Boolean(db.isBanned?.(t.user_id)), wishlist: isApp(t) ? null : db.countItems(t.user_id), library: isApp(t) ? null : db.countLibrary(t.user_id), steam: link ? { id: link.steamid, verified: Boolean(link.verified) } : null } : {}) },
            server: sv, servers: full ? (p?.servers ?? []).map(({ id, name, icon, joined, role }) => ({ id, name, icon, joined, role })) : null,
            record: isApp(t) || !full ? null : db.giveawayRecord(t.user_id), opened: { at: t.created_at, from: t.giveaway_id ? "The \"didn't work\" button on a prize" : t.context?.app || t.tags.some(x => x.startsWith("app-")) ? "One of the apps" : t.context?.from_server ? "Discord or the site, in this server" : "The site or a DM" },
            giveaway: g, tickets: { total: others.length + 1, others: others.slice(0, 5).map(x => ({ id: x.id, subject: x.subject, status: x.status, created_at: x.created_at })) }
        };
    }

    /** Fills in names for tickets that were saved without one, and adds the server's name. For lists. */
    async function names(list) {
        return Promise.all(list.map(async t => {
            let name = t.user_name; if (!name && !isApp(t)) { name = (await who(t.user_id, null).catch(() => null))?.name ?? null; if (name) db.setTicketName(t.id, name); }
            const s = server(serverOf(t)); return { id: t.id, name, server: s ? s.name ?? "a server the bot has left" : null };
        }));
    }
    return { about, names, serverOf, who };
}
