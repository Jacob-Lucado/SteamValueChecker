// Raid Shield: three things a growing server wants before it needs them.
//  1. Lockdown: when people pour in faster than a real crowd would, Discord's own "pause invites and DMs" switch is turned on for a while.
//  2. Nuke guard: one account deleting channels or roles, or banning and kicking, many times in a minute loses its roles straight away.
//  3. Snapshots: a daily copy of the server's roles and channels, so anything deleted can be put back with its permissions.
// Discord itself is reached through the `discord` adapter that index.js passes in, so all of this can be tested without it.
import { UserError } from "./errors.js";

export const SHIELD_DEFAULTS = {
    lockdown: { on: false, joins: 10, seconds: 30, hours: 2 },
    nuke: { on: false, limit: 3, seconds: 60, action: "strip", trusted: [] },
    snapshots: { on: false }
};
// Audit log action numbers Discord sends: channel delete, member kick, ban, role delete.
export const WATCHED = { 12: "deleted a channel", 20: "kicked a member", 22: "banned a member", 32: "deleted a role" };
export const KEEP_SNAPSHOTS = 7;
const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

export const shieldSchema = `
CREATE TABLE IF NOT EXISTS shield_snapshots (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    taken_at INTEGER NOT NULL,
    data     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS shield_snapshots_guild ON shield_snapshots(guild_id, taken_at);
CREATE TABLE IF NOT EXISTS shield_incidents (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    at       INTEGER NOT NULL,
    kind     TEXT NOT NULL,
    detail   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS shield_incidents_guild ON shield_incidents(guild_id, at);`;

export function shieldStore({ run, get, all }) {
    const addShieldSnapshot = (guildId, at, data) => {
        run("INSERT INTO shield_snapshots (guild_id, taken_at, data) VALUES (?,?,?)", guildId, at, JSON.stringify(data));
        run(`DELETE FROM shield_snapshots WHERE guild_id = ? AND id NOT IN (SELECT id FROM shield_snapshots WHERE guild_id = ? ORDER BY taken_at DESC LIMIT ${KEEP_SNAPSHOTS})`, guildId, guildId);
    };
    const listShieldSnapshots = guildId => all("SELECT id, taken_at, length(data) AS size FROM shield_snapshots WHERE guild_id = ? ORDER BY taken_at DESC", guildId);
    const getShieldSnapshot = (guildId, id) => { const r = get("SELECT * FROM shield_snapshots WHERE guild_id = ? AND id = ?", guildId, Number(id)); return r ? { ...r, data: JSON.parse(r.data) } : null; };
    const latestShieldSnapshot = guildId => { const r = get("SELECT * FROM shield_snapshots WHERE guild_id = ? ORDER BY taken_at DESC LIMIT 1", guildId); return r ? { ...r, data: JSON.parse(r.data) } : null; };
    const addIncident = (guildId, at, kind, detail) => { run("INSERT INTO shield_incidents (guild_id, at, kind, detail) VALUES (?,?,?,?)", guildId, at, kind, detail); run("DELETE FROM shield_incidents WHERE at < ?", at - 90 * 86400_000); };
    const listIncidents = (guildId, limit = 20) => all("SELECT * FROM shield_incidents WHERE guild_id = ? ORDER BY at DESC LIMIT ?", guildId, limit);
    const forgetShieldGuild = guildId => { run("DELETE FROM shield_snapshots WHERE guild_id = ?", guildId); run("DELETE FROM shield_incidents WHERE guild_id = ?", guildId); };
    return { addShieldSnapshot, listShieldSnapshots, getShieldSnapshot, latestShieldSnapshot, addIncident, listIncidents, forgetShieldGuild };
}

export function cleanShield(input = {}) {
    const d = SHIELD_DEFAULTS, l = { ...d.lockdown, ...(input.lockdown ?? {}) }, n = { ...d.nuke, ...(input.nuke ?? {}) }, s = { ...d.snapshots, ...(input.snapshots ?? {}) };
    return {
        lockdown: { on: Boolean(l.on), joins: int(l.joins, 4, 100, 10), seconds: int(l.seconds, 5, 300, 30), hours: int(l.hours, 1, 24, 2) },
        nuke: { on: Boolean(n.on), limit: int(n.limit, 2, 20, 3), seconds: int(n.seconds, 10, 600, 60), action: n.action === "alert" ? "alert" : "strip",
            trusted: [...new Set((Array.isArray(n.trusted) ? n.trusted : String(n.trusted ?? "").split(/[\s,]+/)).map(x => String(x).replace(/\D/g, "")).filter(x => x.length >= 15 && x.length <= 25))].slice(0, 20) },
        snapshots: { on: Boolean(s.on) }
    };
}

export function createShield({ db, discord, now = () => Date.now(), log = () => {} }) {
    const joins = new Map(), acts = new Map(), locked = new Map(), tripped = new Map();
    const get = guildId => { try { return cleanShield(JSON.parse(db.getMeta(`shield:${guildId}`) || "{}")); } catch { return cleanShield(); } };
    const save = (guildId, input) => { const s = cleanShield(input); db.setMeta(`shield:${guildId}`, JSON.stringify(s)); return s; };
    const incident = (guildId, kind, detail) => { db.addIncident(guildId, now(), kind, detail); log(`${guildId} ${kind}: ${detail}`); };
    const tell = async (guildId, embed, { owner = false } = {}) => {
        await discord.postLog(guildId, { embeds: [embed] }).catch(e => log(`log post failed: ${e.message}`));
        if (owner) await discord.dmOwner(guildId, { embeds: [embed] }).catch(() => {});
    };

    /** Someone joined. Returns true when this join set off a lockdown. */
    async function onJoin(guildId) {
        const s = get(guildId).lockdown;
        if (!s.on) return false;
        const t = now(), list = (joins.get(guildId) ?? []).filter(x => t - x < s.seconds * 1000);
        list.push(t); joins.set(guildId, list);
        if (list.length < s.joins || (locked.get(guildId) ?? 0) > t) return false;
        return lockdown(guildId, { hours: s.hours, why: `${list.length} people joined in ${s.seconds} seconds` });
    }

    /** Pauses invites and DMs from non-friends for a while, using Discord's own security actions. */
    async function lockdown(guildId, { hours = 2, why = "Turned on by a moderator", by = null } = {}) {
        const until = now() + Math.min(24, Math.max(1, hours)) * 3600_000;
        try { await discord.lockdown(guildId, until); }
        catch (e) { incident(guildId, "error", `Couldn't pause invites: ${e.message}`); await tell(guildId, { color: 0xff6b6b, title: "🛡️ Raid Shield couldn't lock the server", description: `${why}. I need the **Manage Server** permission to pause invites. Check my role.` }, { owner: true }); return false; }
        locked.set(guildId, until);
        incident(guildId, "lockdown", `${why}. Invites and DMs paused until ${new Date(until).toISOString()}${by ? ` (by ${by})` : ""}`);
        await tell(guildId, { color: 0xf2b84b, title: "🛡️ Raid Shield: server locked down", description: `${why}.\n\nNew invites and DMs from people who aren't friends are paused until <t:${Math.floor(until / 1000)}:t>. Existing members aren't affected. Lift it early from the Moderation page or with \`/mod shield\`.` }, { owner: !by });
        return true;
    }

    async function lift(guildId, by = null) {
        await discord.lockdown(guildId, null);
        locked.delete(guildId);
        incident(guildId, "lift", `Lockdown lifted${by ? ` by ${by}` : ""}`);
        await tell(guildId, { color: 0x3ddc97, title: "🛡️ Lockdown lifted", description: "Invites and DMs are back to normal." });
    }

    /**
     * Something destructive showed up in the audit log. Returns "stripped", "alerted" or null.
     * The server owner, the bot itself and trusted accounts are never touched.
     */
    async function onAudit(guildId, { action, executorId, ownerId = null, botId = null }) {
        const what = WATCHED[action];
        if (!what || !executorId) return null;
        const s = get(guildId).nuke;
        if (!s.on || executorId === ownerId || executorId === botId || s.trusted.includes(executorId)) return null;
        const key = `${guildId}:${executorId}`, t = now();
        const list = (acts.get(key) ?? []).filter(x => t - x.at < s.seconds * 1000);
        list.push({ at: t, what }); acts.set(key, list);
        if (list.length < s.limit || (tripped.get(key) ?? 0) > t) return null;
        tripped.set(key, t + s.seconds * 1000);
        const summary = Object.entries(list.reduce((m, x) => ({ ...m, [x.what]: (m[x.what] ?? 0) + 1 }), {})).map(([w, n]) => `${w} ×${n}`).join(", ");
        if (s.action === "strip") {
            let removed = [];
            try { removed = await discord.stripRoles(guildId, executorId, `Raid Shield: ${list.length} destructive actions in ${s.seconds}s`); }
            catch (e) { incident(guildId, "error", `Couldn't remove roles from ${executorId}: ${e.message}`); }
            incident(guildId, "nuke", `<@${executorId}> ${summary} within ${s.seconds}s. ${removed.length ? `Removed ${removed.length} role${removed.length === 1 ? "" : "s"}: ${removed.join(", ")}.` : "Their roles couldn't be removed (my role must be above theirs)."}`);
            await tell(guildId, { color: 0xff6b6b, title: "🛡️ Raid Shield stopped a possible nuke", description: `<@${executorId}> ${summary} in under ${s.seconds} seconds.\n\n${removed.length ? `I removed their roles (${removed.join(", ")}) so they can't do more. Give them back if this was a mistake.` : "**I couldn't remove their roles.** Move my role above theirs in Server Settings → Roles."}\n\nAnything deleted can be put back from the latest snapshot on the Moderation page.` }, { owner: true });
            return "stripped";
        }
        incident(guildId, "nuke", `<@${executorId}> ${summary} within ${s.seconds}s (alert only).`);
        await tell(guildId, { color: 0xff6b6b, title: "🛡️ Raid Shield: unusual activity", description: `<@${executorId}> ${summary} in under ${s.seconds} seconds. I only alert for this server, so nothing was changed.` }, { owner: true });
        return "alerted";
    }

    async function takeSnapshot(guildId) {
        const data = await discord.snapshot(guildId);
        db.addShieldSnapshot(guildId, now(), data);
        return { roles: data.roles.length, channels: data.channels.length };
    }

    /** What the snapshot has that the server doesn't any more. */
    async function missing(guildId, snapshotId = null) {
        const snap = snapshotId ? db.getShieldSnapshot(guildId, snapshotId) : db.latestShieldSnapshot(guildId);
        if (!snap) return { snapshot: null, roles: [], channels: [] };
        const live = await discord.live(guildId);
        const roleIds = new Set(live.roles), chanIds = new Set(live.channels);
        return {
            snapshot: { id: snap.id, taken_at: snap.taken_at },
            roles: snap.data.roles.filter(r => !roleIds.has(r.id)).map(r => ({ id: r.id, name: r.name, color: r.color })),
            channels: snap.data.channels.filter(c => !chanIds.has(c.id)).map(c => ({ id: c.id, name: c.name, type: c.type, parent: snap.data.channels.find(p => p.id === c.parentId)?.name ?? null }))
        };
    }

    /** Puts deleted roles and channels back. `ids` limits it to some of them; empty means everything missing. */
    async function restore(guildId, { snapshotId = null, ids = [] } = {}, by = null) {
        const snap = snapshotId ? db.getShieldSnapshot(guildId, snapshotId) : db.latestShieldSnapshot(guildId);
        if (!snap) throw new UserError("There's no snapshot to restore from yet. Take one first.");
        const gone = await missing(guildId, snap.id), want = new Set(ids.map(String));
        const pick = list => (want.size ? list.filter(x => want.has(x.id)) : list);
        const roles = snap.data.roles.filter(r => pick(gone.roles).some(x => x.id === r.id));
        const channels = snap.data.channels.filter(c => pick(gone.channels).some(x => x.id === c.id));
        if (!roles.length && !channels.length) throw new UserError("Nothing to restore: everything in the snapshot is still there.");
        const r = await discord.restore(guildId, { roles, channels, all: snap.data });
        incident(guildId, "restore", `Restored ${r.roles} role${r.roles === 1 ? "" : "s"} and ${r.channels} channel${r.channels === 1 ? "" : "s"} from the snapshot of ${new Date(snap.taken_at).toISOString().slice(0, 10)}${by ? ` (by ${by})` : ""}.`);
        return r;
    }

    /** Once a day: a fresh snapshot for every server that wants them. */
    async function daily(guildIds) {
        let taken = 0;
        for (const id of guildIds) {
            if (!get(id).snapshots.on) continue;
            const last = db.latestShieldSnapshot(id);
            if (last && now() - last.taken_at < 20 * 3600_000) continue;
            try { await takeSnapshot(id); taken++; } catch (e) { log(`snapshot of ${id} failed: ${e.message}`); }
        }
        return taken;
    }

    const status = guildId => ({ settings: get(guildId), lockedUntil: (locked.get(guildId) ?? 0) > now() ? locked.get(guildId) : null, incidents: db.listIncidents(guildId, 15), snapshots: db.listShieldSnapshots(guildId) });
    return { get, save, onJoin, onAudit, lockdown, lift, takeSnapshot, missing, restore, daily, status };
}
