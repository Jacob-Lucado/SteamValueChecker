// The public Giveaways page: every giveaway running (or about to start) in the servers that are listed in the community directory,
// and a way to enter or leave one from the website. Entering runs the very same rules as the button in Discord.
import { HttpError } from "./http.js";
import { UserError } from "../errors.js";
import { stepsOf } from "../gwpartner.js";
import { describeRegions } from "../gwregion.js";
import { roleIds } from "../gwroles.js";
import { isVideoLink } from "../gwparse.js";
import { kindInfo, theme } from "../prizes.js";
import { autoImage, onWishlist } from "../giveaway.js";

const https = u => (typeof u === "string" && /^https:\/\//i.test(u) && !isVideoLink(u) ? u : null);
const hex = n => (Number.isInteger(n) ? "#" + (n & 0xffffff).toString(16).padStart(6, "0") : null);
const createdAtOf = id => { try { return Number((BigInt(id) >> 22n) + 1420070400000n); } catch { return null; } };

export function createGiveawayPublicRoutes(ctx) {
    const { coin = () => null, clientIp, cooldown, db, directory, giveaways, guildList, itad = null, giveawayArt = null, now, rest, session, socialRead, softSession } = ctx;
    const lookArt = giveawayArt ?? (title => autoImage(itad, title));
    // Cards without their own picture get the game's Steam art. autoImage remembers what it found, so this is quick after the first look.
    const art = g => (g.image_url || !(g.game_title || g.title) ? Promise.resolve(null)
        : Promise.race([Promise.resolve(lookArt(g.game_title || g.title)).catch(() => null), new Promise(r => setTimeout(() => r(null), 2500))]).then(a => https(a?.image)));

    /** What anyone may see about a giveaway: the same things the Discord post shows, never a key or a winner. */
    function shape(g, server, userId) {
        const keys = db.listKeys(g.id), th = theme(keys);
        const steps = stepsOf(g), cross = Boolean(g.is_global && g.host_name);
        const rules = [];
        if (g.regions) rules.push({ icon: "🌍", text: `Regions: ${describeRegions(g.regions)}` });
        if (g.require_boost) rules.push({ icon: "💎", text: "Server boosters only" });
        if (g.require_steam) rules.push({ icon: "🎮", text: "Steam Verified members" });
        const need = roleIds(g.require_role_id);
        if (need.length) rules.push({ icon: "🏷️", text: need.length === 1 ? "Needs a special server role" : `Needs ${g.require_all ? "all of" : "one of"} ${need.length} server roles` });
        if (g.min_account_days) rules.push({ icon: "📅", text: `Discord account ${g.min_account_days}+ days old` });
        if (g.min_member_days) rules.push({ icon: "⏳", text: `In the server ${g.min_member_days}+ days` });
        if (roleIds(g.bonus_role_id).length && g.bonus_entries > 1) rules.push({ icon: "✨", text: `Some roles get ${g.bonus_entries} entries` });
        const mine = userId ? db.getEntry(g.id, userId) : null;
        return {
            id: g.id, title: g.title, description: String(g.description ?? "").slice(0, 600) || null, game: g.game_title ?? null,
            image: https(g.image_url) ?? g.art ?? null, thumb: https(g.thumbnail_url), wishlist: g.require_wishlist ?? null,
            wishlisted: Boolean(userId && g.require_wishlist) && onWishlist(db, userId, g.require_wishlist), color: hex(g.color) ?? hex(th.color), theme: th.name,
            status: g.status === "active" ? "active" : "soon", starts_at: g.starts_at ?? null, ends_at: g.status === "active" ? g.ends_at : null,
            entries: db.countEntries(g.id), button: String(g.button_label ?? "").slice(0, 30) || null,
            prizes: keys.slice(0, 12).map(k => ({ label: String(k.label).slice(0, 80), icon: kindInfo(k.kind).icon })), prize_count: keys.length,
            rules, steps: steps.slice(0, 6).map(s => ({ label: String(s.label).slice(0, 80), url: https(s.url) })).filter(s => s.url),
            network: cross, host: cross ? String(g.host_name).slice(0, 60) : null, host_logo: cross ? https(g.host_logo) : null,
            server: server ? { id: server.id, name: server.name, icon: server.icon ?? null, invite: server.invite ?? null } : null,
            boss: (() => { try { const b = JSON.parse(db.getMeta?.(`gwboss:${g.id}`) || "null"); return b ? { name: String(b.name).slice(0, 60), hp: b.hp, max: b.max } : null; } catch { return null; } })(),
            mine: mine ? { entries: mine.entries } : null, yours: Boolean(userId) && g.host_id === userId
        };
    }

    return {
        "GET /api/public/giveaways": async (req) => {
            const sess = softSession(req);
            if (!socialRead.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little.");
            const listed = new Set(directory().map(g => g.id)), info = new Map((guildList?.() ?? []).map(g => [g.id, g]));
            const rows = db.listPublicGiveaways(now()).filter(g => g.is_global || listed.has(g.guild_id));
            const arts = await Promise.all(rows.map(art));
            rows.forEach((g, i) => { g.art = arts[i]; });
            const out = rows.map(g => {
                const s = info.get(g.guild_id), social = db.guildSocial(g.guild_id);
                return shape(g, s ? { id: s.id, name: s.name, icon: s.icon, invite: social?.invite || null } : null, sess?.userId ?? null);
            });
            const live = out.filter(x => x.status === "active");
            // Proof the prizes are real: wins people confirmed lately, from the same servers. Never who won.
            const redeemed = (db.recentRedeemed?.(now() - 30 * 86400_000) ?? []).filter(r => r.is_global || listed.has(r.guild_id)).slice(0, 12).map(r => {
                const s = info.get(r.guild_id), net = Boolean(r.is_global && r.host_name);
                return { label: String(r.label).slice(0, 80), icon: kindInfo(r.kind).icon, at: r.confirmed_at, proof: Boolean(r.proof),
                    from: net ? String(r.host_name).slice(0, 60) : (s?.name ?? "A server"), server: !net && s ? { id: s.id, icon: s.icon ?? null } : null };
            });
            return {
                coin: coin(), redeemed, redeemedTotal: db.redeemedCount?.() ?? 0,
                signedIn: Boolean(sess), canEnter: Boolean(giveaways), now: now(),
                stats: { live: live.length, prizes: live.reduce((n, x) => n + x.prize_count, 0), entries: live.reduce((n, x) => n + x.entries, 0), servers: new Set(live.map(x => x.server?.id).filter(Boolean)).size },
                giveaways: live, upcoming: out.filter(x => x.status === "soon").slice(0, 12)
            };
        },
        // Enter, or leave when already in. Server giveaways are for people who are in that server, so that is checked first.
        "POST /api/public/giveaways/enter": async (req, body) => {
            const s = session(req);
            if (!giveaways) throw new HttpError(503, "Giveaways are not available right now.");
            cooldown(s.userId, "gwenter");
            const g = db.getGiveaway(Number(body.id));
            if (!g || g.status !== "active") throw new HttpError(404, "That giveaway isn't running.");
            const listed = directory().some(x => x.id === g.guild_id);
            if (!g.is_global && !listed) throw new HttpError(404, "That giveaway isn't running.");
            let member = null;
            if (!g.is_global) {
                try { member = await rest.getMember(g.guild_id, s.userId); } catch { throw new HttpError(502, "I couldn't check your membership just now. Try again in a moment."); }
                if (!member) {
                    const name = (guildList?.() ?? []).find(x => x.id === g.guild_id)?.name ?? "that server";
                    throw new HttpError(403, `You need to be in ${name} to enter. Join the server first, then come back.`);
                }
            }
            try {
                const r = await giveaways.enter(g.id, {
                    userId: s.userId, channelId: null, roleIds: member?.roles ?? [], boosting: Boolean(member?.premium_since),
                    joinedAt: member?.joined_at ? Date.parse(member.joined_at) : null, createdAt: createdAtOf(s.userId)
                });
                giveaways.refresh(g.id).catch(() => {}); // keep the Discord post's count fresh
                return { status: r.status, entries: r.entries ?? 0, total: r.total ?? db.countEntries(g.id), steps: (r.steps ?? []).map(x => ({ label: x.label, url: x.url })),
                    ...(r.boss ? { boss: true, hp: r.hp, max: r.max, crit: r.crit, defeated: r.defeated } : {}) };
            } catch (e) { if (e instanceof UserError) throw new HttpError(400, e.message.replace(/\*\*|`/g, "").replace(/<@&?\d+>/g, "the required role").replace(/<t:\d+:[a-zA-Z]>/g, "later")); throw e; }
        }
    };
}
