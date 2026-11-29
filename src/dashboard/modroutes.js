// The Moderation page's API.
// server.js passes in the helpers it already has (ctx) and merges these routes into its table.
import { HttpError } from "./http.js";
import { createSiteAppeals } from "../siteappeal.js";
import { UserError } from "../errors.js";

export function createModRoutes(ctx) {
    const { MOD_ACTION_PERM, MOD_PERMS, appealLimit, botIn, clientIp, config, cooldown, db, dm, hasGuildPerm, isManager, isOwner, md, modGuild, mod, modr, now, session, shield, guildFor } = ctx;
    const siteAppeals = createSiteAppeals({ db, config, dm, now });
    const needShield = () => { if (!shield) throw new HttpError(503, "Raid Shield is not available right now."); };
    const sh = async fn => { try { return await fn(); } catch (e) { if (e instanceof UserError) throw new HttpError(400, e.message); if (e?.status === 403 || e?.code === 50013) throw new HttpError(400, "I'm missing a permission for that. Give my role Manage Server, Manage Roles and Manage Channels, and keep it near the top."); throw e; } };
    // Changing it needs Manage Server; looking needs that or Moderate Members.
    const shieldGuild = (s, id, edit = false) => {
        needShield();
        const g = edit || hasGuildPerm(guildFor(s, String(id ?? "")), "manageGuild") ? modGuild(s, String(id ?? ""), "manageGuild") : modGuild(s, String(id ?? ""), "moderate");
        botIn(g); return g;
    };
    return {
        // Raid Shield: lockdown on a join flood, the nuke guard, and daily snapshots of roles and channels
        "GET /api/mod/shield": async (req, _b, url) => {
            const s = session(req); const g = shieldGuild(s, url.searchParams.get("guild"));
            return { ...shield.status(g.id), canEdit: hasGuildPerm(g, "manageGuild"), logChannel: Boolean(db.getCommunity(g.id).mod_log_channel ?? db.getCommunity(g.id).log_channel) };
        },
        "POST /api/mod/shield": async (req, body) => {
            const s = session(req); const g = shieldGuild(s, body.guild_id, true);
            return { settings: shield.save(g.id, body.settings ?? {}) };
        },
        "POST /api/mod/shield/action": async (req, body) => {
            const s = session(req); const g = shieldGuild(s, body.guild_id, true);
            const who = s.username || "a moderator";
            if (body.action === "lockdown") { cooldown(s.userId, "shield"); return { ok: await sh(() => shield.lockdown(g.id, { hours: Number(body.hours) || shield.get(g.id).lockdown.hours, why: `Locked down by ${who} from the website`, by: who })) }; }
            if (body.action === "lift") { cooldown(s.userId, "shield"); await sh(() => shield.lift(g.id, who)); return { ok: true }; }
            if (body.action === "snapshot") { cooldown(s.userId, "snapshot"); return await sh(() => shield.takeSnapshot(g.id)); }
            throw new HttpError(400, "Pick an action.");
        },
        "GET /api/mod/shield/missing": async (req, _b, url) => {
            const s = session(req); const g = shieldGuild(s, url.searchParams.get("guild"));
            return sh(() => shield.missing(g.id, url.searchParams.get("snapshot") || null));
        },
        "POST /api/mod/shield/restore": async (req, body) => {
            const s = session(req); const g = shieldGuild(s, body.guild_id, true);
            cooldown(s.userId, "shieldrestore");
            return sh(() => shield.restore(g.id, { snapshotId: body.snapshot || null, ids: Array.isArray(body.ids) ? body.ids.slice(0, 200) : [] }, s.username || "a moderator"));
        },
        "GET /api/mod": async (req, _b, url) => {
            const s = session(req); const g = modGuild(s, url.searchParams.get("guild"), "moderate"); botIn(g);
            return modr(() => md.overview(g.id, { manager: isManager(g), perms: Object.keys(MOD_PERMS).filter(k => hasGuildPerm(g, k)) }));
        },
        "GET /api/mod/cases": async (req, _b, url) => {
            const s = session(req); const g = modGuild(s, url.searchParams.get("guild"), "moderate");
            return modr(() => md.cases(g.id, url.searchParams.get("user"), url.searchParams.get("page")));
        },
        "POST /api/mod/action": async (req, body) => {
            const s = session(req); const action = String(body.action ?? "");
            if (!MOD_ACTION_PERM[action]) throw new HttpError(400, "Choose an action.");
            const g = modGuild(s, String(body.guild_id), MOD_ACTION_PERM[action]); botIn(g);
            const undo = cooldown(s.userId, "mod");
            try { return await modr(() => md.act(g.id, s.userId, action, body)); } catch (e) { undo(); throw e; }
        },
        "POST /api/mod/clearwarns": async (req, body) => {
            const s = session(req); const g = modGuild(s, String(body.guild_id), "moderate");
            return modr(() => md.clearWarns(g.id, body.user));
        },
        "GET /api/mod/automod": async (req, _b, url) => {
            const s = session(req); const g = modGuild(s, url.searchParams.get("guild"), "moderate"); botIn(g);
            return modr(() => md.automodGet(g.id, { canEdit: hasGuildPerm(g, "manageGuild") }));
        },
        "POST /api/mod/automod": async (req, body) => {
            const s = session(req); const g = modGuild(s, String(body.guild_id), "manageGuild"); botIn(g);
            return modr(() => md.automodSave(g.id, body.settings));
        },
        "POST /api/mod/scam/forgive": async (req, body) => {
            const s = session(req); const g = modGuild(s, String(body.guild_id), MOD_ACTION_PERM.unban); botIn(g);
            return modr(() => md.scamForgive(g.id, s.userId, String(body.user_id ?? "")));
        },
        "POST /api/mod/automod/test": async (req, body) => {
            const s = session(req); const g = modGuild(s, String(body.guild_id), "moderate"); botIn(g);
            return modr(() => md.automodTest(g.id, body.text));
        },
        "GET /api/mod/stats": async (req, _b, url) => {
            const s = session(req); const g = modGuild(s, url.searchParams.get("guild"), "moderate"); botIn(g);
            return modr(() => md.stats(g.id, url.searchParams.get("days")));
        },
        "GET /api/mod/appeals": async (req, _b, url) => {
            const s = session(req); const g = modGuild(s, url.searchParams.get("guild"), "ban"); botIn(g);
            return modr(() => md.appeals(g.id));
        },
        "POST /api/mod/appeals/decide": async (req, body) => {
            const s = session(req); const g = modGuild(s, String(body.guild_id), "ban"); botIn(g);
            return modr(() => md.decideAppeal(g.id, s.userId, body));
        },
        "POST /api/mod/settings": async (req, body) => {
            const s = session(req); const g = modGuild(s, String(body.guild_id), "manageGuild"); botIn(g);
            return modr(() => md.saveSettings(g.id, body));
        },
        // The public appeal page. No account needed, because a restricted person can't sign in. `kind` is "site" (a Steam Value Checker restriction,
        // answered in the owner's Admin panel) or "server" (a Discord ban, answered by that server's moderators on their Moderation page).
        "POST /api/public/appeal": async (req, body) => {
            if (!appealLimit.hit(clientIp(req)).ok) throw new HttpError(429, "That's a lot of appeals from one place. Try again in an hour.");
            const userId = String(body.user_id ?? "").replace(/\D/g, "");
            if (String(body.kind) === "server") {
                if (!mod) throw new HttpError(503, "Server appeals aren't available right now.");
                if (!/^\d{15,25}$/.test(userId)) throw new HttpError(400, "That doesn't look like a Discord user ID.");
                return modr(() => mod.appeal({ guildId: String(body.guild_id ?? "").replace(/\D/g, ""), userId, text: body.text, contact: body.contact, verified: false }));
            }
            return { ...siteAppeals.submit({ userId, text: body.text, contact: body.contact, verified: false }) };
        },
        "GET /api/public/appeal/status": async (req, _b, url) => {
            if (!appealLimit.hit(clientIp(req)).ok) throw new HttpError(429, "That's a lot of checks from one place. Try again in an hour.");
            return siteAppeals.status(url.searchParams.get("user_id"));
        },
        "GET /api/admin/appeals": async (req, _b, url) => {
            const s = session(req); if (!isOwner(s)) throw new HttpError(403, "Only the bot owner can see this.");
            const status = ["open", "accepted", "denied"].includes(url.searchParams.get("status")) ? url.searchParams.get("status") : "open";
            return { appeals: siteAppeals.list(status), status };
        },
        "POST /api/admin/appeals/decide": async (req, body) => {
            const s = session(req); if (!isOwner(s)) throw new HttpError(403, "Only the bot owner can do this.");
            return siteAppeals.decide({ id: body.id, accept: body.accept === true, note: body.note, actorId: s.userId });
        },
        "POST /api/appeal": async (req, body) => {
            const s = session(req);
            const undo = cooldown(s.userId, "appeal");
            try { return await modr(() => md.submitAppeal(String(body.guild_id ?? ""), s.userId, body.text)); } catch (e) { undo(); throw e; }
        },
        "POST /api/mod/log": async (req, body) => {
            const s = session(req); const g = modGuild(s, String(body.guild_id), "manageGuild"); botIn(g);
            return modr(() => md.setLog(g.id, body.channel_id));
        },
    };
}
