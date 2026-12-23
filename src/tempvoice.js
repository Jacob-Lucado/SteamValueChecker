// Join-to-create voice: a manager picks a "hub" voice channel. Join it and the bot makes you your own room, moves you in,
// and posts a small control panel in the room's chat (lock, hide, rename, limit, claim). The room goes away when it empties.
// Discord calls go through `vc` (made in index.js) so this file stays easy to test.
import { UserError } from "./errors.js";

export const TV = "tv:"; // tv:<action>:<channelId>
export const TV_MODAL = "tvm:"; // tvm:<rename|limit>:<channelId>
export const MAX_ROOMS = 50; // per server, so a broken hub can't flood a server with channels
const CREATE_GAP = 8_000; // one new room per person every few seconds

export const tempVoiceSchema = `
CREATE TABLE IF NOT EXISTS tempvoice_settings (
    guild_id    TEXT PRIMARY KEY,
    hub_id      TEXT NOT NULL,
    category_id TEXT,
    name_tpl    TEXT NOT NULL DEFAULT '{user}''s room',
    user_limit  INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS tempvoice_rooms (
    channel_id TEXT PRIMARY KEY,
    guild_id   TEXT NOT NULL,
    owner_id   TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    locked     INTEGER NOT NULL DEFAULT 0,
    hidden     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS tempvoice_rooms_guild ON tempvoice_rooms (guild_id);`;

export function tempVoiceStore({ run, get, all }) {
    const getTempVoice = guildId => get("SELECT * FROM tempvoice_settings WHERE guild_id = ?", guildId) ?? null;
    const setTempVoice = (guildId, s) => run(`INSERT INTO tempvoice_settings (guild_id, hub_id, category_id, name_tpl, user_limit) VALUES (?,?,?,?,?)
        ON CONFLICT(guild_id) DO UPDATE SET hub_id = excluded.hub_id, category_id = excluded.category_id, name_tpl = excluded.name_tpl, user_limit = excluded.user_limit`,
        guildId, s.hub_id, s.category_id ?? null, s.name_tpl, s.user_limit ?? 0);
    const clearTempVoice = guildId => run("DELETE FROM tempvoice_settings WHERE guild_id = ?", guildId);
    const getRoom = channelId => get("SELECT * FROM tempvoice_rooms WHERE channel_id = ?", channelId) ?? null;
    const addRoom = (channelId, guildId, ownerId, at) => run("INSERT OR REPLACE INTO tempvoice_rooms (channel_id, guild_id, owner_id, created_at) VALUES (?,?,?,?)", channelId, guildId, ownerId, at);
    const dropRoom = channelId => run("DELETE FROM tempvoice_rooms WHERE channel_id = ?", channelId);
    const roomOf = (guildId, ownerId) => get("SELECT * FROM tempvoice_rooms WHERE guild_id = ? AND owner_id = ?", guildId, ownerId) ?? null;
    const guildRooms = guildId => all("SELECT * FROM tempvoice_rooms WHERE guild_id = ?", guildId);
    const allRooms = () => all("SELECT * FROM tempvoice_rooms");
    const patchRoom = (channelId, p) => run("UPDATE tempvoice_rooms SET owner_id = COALESCE(?, owner_id), locked = COALESCE(?, locked), hidden = COALESCE(?, hidden) WHERE channel_id = ?",
        p.owner_id ?? null, p.locked ?? null, p.hidden ?? null, channelId);
    return { getTempVoice, setTempVoice, clearTempVoice, getRoom, addRoom, dropRoom, roomOf, guildRooms, allRooms, patchRoom };
}

export const roomName = (tpl, name) => (String(tpl || "{user}'s room").replaceAll("{user}", String(name || "Someone")).replace(/\s+/g, " ").trim() || "Voice room").slice(0, 100);

/** The panel posted in a new room's chat. */
export function panelPayload(room, ownerId) {
    const b = (action, label, emoji, style = 2) => ({ type: 2, style, label, emoji: { name: emoji }, custom_id: `${TV}${action}:${room}` });
    return {
        content: `<@${ownerId}>`, allowedMentions: { users: [ownerId] },
        embeds: [{ color: 0x4da3ff, title: "🎧 Your room",
            description: "It's yours until everyone leaves, then it disappears. Use the buttons to run it.\n\n🔒 **Lock** stops new people joining · 🙈 **Hide** takes it out of the channel list · ✏️ **Rename** · 👥 **Limit** how many fit · 👑 **Claim** it if the owner left." }],
        components: [
            { type: 1, components: [b("lock", "Lock", "🔒"), b("unlock", "Unlock", "🔓"), b("hide", "Hide", "🙈"), b("show", "Show", "👁️")] },
            { type: 1, components: [b("rename", "Rename", "✏️"), b("limit", "Limit", "👥"), b("claim", "Claim", "👑", 1)] }
        ]
    };
}

/**
 * vc: { create(guildId, { name, parentId, limit, ownerId }) -> channelId, move(guildId, userId, channelId), remove(channelId),
 *       humans(channelId) -> number | null (null = channel gone), edit(channelId, { name?, userLimit? }),
 *       everyone(channelId, guildId, { connect?, view? }), post(channelId, payload), parentOf(channelId) -> id | null }
 */
export function createTempVoice({ db, vc, now = () => Date.now(), log = () => {} }) {
    const lastMade = new Map(), making = new Set();

    function configure(guildId, { hubId, categoryId = null, nameTpl = "{user}'s room", userLimit = 0 }) {
        if (!hubId) throw new UserError("Pick the voice channel people join to get a room.");
        const tpl = String(nameTpl || "{user}'s room").slice(0, 60);
        if (!tpl.includes("{user}") && tpl.length < 2) throw new UserError("Give rooms a name, like \"{user}'s room\".");
        const limit = Math.max(0, Math.min(99, Number(userLimit) || 0));
        db.setTempVoice(guildId, { hub_id: hubId, category_id: categoryId || null, name_tpl: tpl, user_limit: limit });
        return db.getTempVoice(guildId);
    }

    /** Someone joined, left or moved. from/to are channel ids or null. */
    async function onVoice({ guildId, userId, userName, from, to }) {
        if (from && from !== to) await maybeEmpty(from);
        const s = db.getTempVoice(guildId);
        if (!s || !to || to !== s.hub_id) return null;
        return makeRoom(s, guildId, userId, userName);
    }

    async function makeRoom(s, guildId, userId, userName) {
        const key = guildId + ":" + userId;
        if (making.has(key) || now() - (lastMade.get(key) ?? 0) < CREATE_GAP) return null;
        // already has a room that still exists? send them back to it
        const mine = db.roomOf(guildId, userId);
        if (mine) {
            if ((await vc.humans(mine.channel_id)) !== null) { await vc.move(guildId, userId, mine.channel_id).catch(() => {}); return mine.channel_id; }
            db.dropRoom(mine.channel_id);
        }
        if (db.guildRooms(guildId).length >= MAX_ROOMS) { log(`${guildId}: room limit reached`); return null; }
        making.add(key); lastMade.set(key, now());
        try {
            const parentId = s.category_id || (await vc.parentOf(s.hub_id)) || null;
            const id = await vc.create(guildId, { name: roomName(s.name_tpl, userName), parentId, limit: s.user_limit, ownerId: userId });
            db.addRoom(id, guildId, userId, now());
            try { await vc.move(guildId, userId, id); }
            catch { await drop(id); return null; } // they left the hub before we could move them
            vc.post(id, panelPayload(id, userId)).catch(() => {});
            return id;
        } catch (err) { log(`${guildId}: couldn't make a room: ${err.message}`); return null; }
        finally { making.delete(key); }
    }

    async function maybeEmpty(channelId) {
        if (!db.getRoom(channelId)) return;
        const n = await vc.humans(channelId);
        if (!n) await drop(channelId);
    }
    async function drop(channelId) {
        db.dropRoom(channelId);
        await vc.remove(channelId).catch(() => {});
    }

    /** After a restart: rooms that emptied (or were deleted) while the bot was away. */
    async function sweep() {
        let n = 0;
        for (const r of db.allRooms()) { const c = await vc.humans(r.channel_id).catch(() => null); if (!c) { await drop(r.channel_id); n++; } }
        return n;
    }

    /** A button press on a room's panel. inRoom: whether the presser is in the room; canManage: has Manage Channels. */
    async function act({ channelId, userId, action, inRoom, canManage, value = null }) {
        const room = db.getRoom(channelId);
        if (!room) throw new UserError("This room is gone.");
        const owner = room.owner_id === userId || canManage;
        if (action === "claim") {
            if (room.owner_id === userId) throw new UserError("It's already yours.");
            if (!inRoom) throw new UserError("Join the room first.");
            if (!canManage && (await vc.ownerHere?.(channelId, room.owner_id))) throw new UserError("The owner is still here.");
            db.patchRoom(channelId, { owner_id: userId });
            return { text: `<@${userId}> owns this room now.`, public: true };
        }
        if (!owner) throw new UserError("Only the room's owner can do that. If they left, press Claim.");
        if (action === "lock" || action === "unlock") {
            await vc.everyone(channelId, room.guild_id, { connect: action === "lock" ? false : null });
            db.patchRoom(channelId, { locked: action === "lock" ? 1 : 0 });
            return { text: action === "lock" ? "🔒 Locked. People already here stay; nobody new can join." : "🔓 Unlocked. Anyone can join again." };
        }
        if (action === "hide" || action === "show") {
            await vc.everyone(channelId, room.guild_id, { view: action === "hide" ? false : null });
            db.patchRoom(channelId, { hidden: action === "hide" ? 1 : 0 });
            return { text: action === "hide" ? "🙈 Hidden from the channel list." : "👁️ Everyone can see it again." };
        }
        if (action === "rename") {
            const name = String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
            if (!name) throw new UserError("Give it a name.");
            await vc.edit(channelId, { name });
            return { text: `✏️ Renamed to **${name}**. (Discord only lets a channel be renamed twice every 10 minutes.)` };
        }
        if (action === "limit") {
            const n = Math.round(Number(value));
            if (!Number.isFinite(n) || n < 0 || n > 99) throw new UserError("A number from 0 to 99. 0 means no limit.");
            await vc.edit(channelId, { userLimit: n });
            return { text: n ? `👥 Up to ${n} people.` : "👥 No limit." };
        }
        throw new UserError("That button doesn't do anything.");
    }

    return { configure, onVoice, sweep, checkEmpty: maybeEmpty, act, settings: guildId => db.getTempVoice(guildId), off: guildId => db.clearTempVoice(guildId) };
}
