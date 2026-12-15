// Personal reminders: "/tools remind set in 2h check the Steam sale". They arrive by DM (or in the channel, if asked),
// with snooze buttons, and can repeat daily or weekly. The dashboard's Reminders page shows and edits the same list.
import { UserError } from "./errors.js";
import { parseWhen } from "./lfg.js";
import { DEFAULT_TZ } from "./timeutil.js";

export const MAX_ACTIVE = 25, MAX_AHEAD = 366 * 86400_000, MAX_TEXT = 300;
export const REM = { snooze: "rem_snz:", done: "rem_done:" };
const REPEAT = { daily: 86400_000, weekly: 7 * 86400_000 };

export const reminderSchema = `
CREATE TABLE IF NOT EXISTS reminders (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id TEXT NOT NULL,
    text       TEXT NOT NULL,
    due_at     INTEGER NOT NULL,
    repeat     TEXT,
    channel_id TEXT,
    guild_id   TEXT,
    here       INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    done       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS reminders_due ON reminders (done, due_at);
CREATE INDEX IF NOT EXISTS reminders_user ON reminders (discord_id, done);`;

export function reminderStore({ run, get, all }) {
    const addReminder = r => Number(run("INSERT INTO reminders (discord_id, text, due_at, repeat, channel_id, guild_id, here, created_at) VALUES (?,?,?,?,?,?,?,?)",
        r.userId, r.text, r.dueAt, r.repeat ?? null, r.channelId ?? null, r.guildId ?? null, r.here ? 1 : 0, r.createdAt).lastInsertRowid);
    const getReminder = id => get("SELECT * FROM reminders WHERE id = ?", id) ?? null;
    const userReminders = userId => all("SELECT * FROM reminders WHERE discord_id = ? AND done = 0 ORDER BY due_at LIMIT 100", userId);
    const countReminders = userId => get("SELECT COUNT(*) AS n FROM reminders WHERE discord_id = ? AND done = 0", userId).n;
    const dueReminders = at => all("SELECT * FROM reminders WHERE done = 0 AND due_at <= ? ORDER BY due_at LIMIT 50", at);
    const moveReminder = (id, dueAt) => run("UPDATE reminders SET due_at = ?, done = 0 WHERE id = ?", dueAt, id);
    const finishReminder = id => run("UPDATE reminders SET done = 1 WHERE id = ?", id);
    const dropReminder = (id, userId) => Number(run("DELETE FROM reminders WHERE id = ? AND discord_id = ?", id, userId).changes);
    const pruneReminders = before => run("DELETE FROM reminders WHERE done = 1 AND due_at < ?", before);
    const forgetReminderUser = userId => run("DELETE FROM reminders WHERE discord_id = ?", userId);
    return { addReminder, getReminder, userReminders, countReminders, dueReminders, moveReminder, finishReminder, dropReminder, pruneReminders, forgetReminderUser };
}

const UNIT = { m: 60_000, min: 60_000, mins: 60_000, minute: 60_000, minutes: 60_000, h: 3600_000, hr: 3600_000, hrs: 3600_000, hour: 3600_000, hours: 3600_000,
    d: 86400_000, day: 86400_000, days: 86400_000, w: 7 * 86400_000, wk: 7 * 86400_000, week: 7 * 86400_000, weeks: 7 * 86400_000 };

/**
 * When a reminder is due: "30m", "in 2 hours", "1h30m", "in 3 days", "2 weeks", plus everything the LFG parser reads
 * ("8pm", "tomorrow 9am", "friday 7:30pm", "2026-12-24 18:00") in the person's time zone. UTC ms, or null.
 */
export function parseRemindWhen(text, { tz = DEFAULT_TZ, now = Date.now() } = {}) {
    const s = String(text ?? "").trim().toLowerCase().replace(/^in\s+/, "").replace(/\s+/g, " ").replace(/ and /g, " ");
    if (/^(\d+(?:\.\d+)? ?[a-z]+ ?)+$/.test(s)) {
        let ms = 0;
        for (const [, n, u] of s.matchAll(/(\d+(?:\.\d+)?) ?([a-z]+)/g)) { if (!UNIT[u]) { ms = 0; break; } ms += Number(n) * UNIT[u]; }
        if (ms) return now + Math.round(ms);
    }
    return parseWhen(text, { tz, now });
}

export function createReminders({ db, deliver, notify = () => {}, now = () => Date.now(), log = () => {} }) {
    function add({ userId, when, text, repeat = null, channelId = null, guildId = null, here = false, tz = DEFAULT_TZ }) {
        text = String(text ?? "").replace(/@(everyone|here)/gi, "@​$1").trim().slice(0, MAX_TEXT);
        if (!text) throw new UserError("What should I remind you about?");
        const dueAt = typeof when === "number" ? when : parseRemindWhen(when, { tz, now: now() });
        if (!dueAt) throw new UserError("I couldn't read that time. Try \"in 30m\", \"in 2 hours\", \"tomorrow 9am\" or \"friday 8pm\".");
        if (dueAt < now() + 30_000) throw new UserError("That's already passed. Pick a time at least a minute away.");
        if (dueAt > now() + MAX_AHEAD) throw new UserError("Reminders can be up to a year ahead.");
        if (repeat && !REPEAT[repeat]) repeat = null;
        if (db.countReminders(userId) >= MAX_ACTIVE) throw new UserError(`You have ${MAX_ACTIVE} reminders waiting. Cancel one first.`);
        const id = db.addReminder({ userId, text, dueAt, repeat, channelId, guildId, here: here && Boolean(channelId), createdAt: now() });
        return db.getReminder(id);
    }
    function cancel(userId, id) {
        if (!db.dropReminder(Number(id), userId)) throw new UserError("That reminder isn't yours, or it's already gone.");
    }
    /** Push a reminder back. Only its owner can, and it comes back even if it already went off. */
    function snooze(userId, id, ms) {
        const r = db.getReminder(Number(id));
        if (!r || r.discord_id !== userId) throw new UserError("That reminder isn't yours.");
        const at = now() + Math.min(Math.max(ms, 60_000), 7 * 86400_000);
        if (r.repeat && !r.done) db.addReminder({ userId, text: r.text, dueAt: at, channelId: r.channel_id, guildId: r.guild_id, here: r.here, createdAt: now() }); // the repeat keeps its own schedule
        else db.moveReminder(r.id, at);
        return at;
    }
    function done(userId, id) {
        const r = db.getReminder(Number(id));
        if (!r || r.discord_id !== userId) throw new UserError("That reminder isn't yours.");
        if (!r.repeat) db.finishReminder(r.id);
    }
    /** Sends everything that's due. A repeating one moves to its next time; the rest are marked done. */
    async function tick() {
        let sent = 0;
        for (const r of db.dueReminders(now())) {
            if (r.repeat) { let next = r.due_at; while (next <= now()) next += REPEAT[r.repeat]; db.moveReminder(r.id, next); }
            else db.finishReminder(r.id);
            try { await deliver(r); sent++; } catch (err) { log(`reminder ${r.id}: ${err.message}`); }
            try { notify(r); } catch { /* the dashboard note is a nicety */ }
        }
        if (Math.random() < 0.02) db.pruneReminders(now() - 30 * 86400_000);
        return sent;
    }
    const list = userId => db.userReminders(userId);
    return { add, cancel, snooze, done, tick, list };
}

/** What a reminder looks like when it goes off. */
export function reminderPayload(r, { mention = false } = {}) {
    const late = Date.now() - r.due_at > 5 * 60_000;
    return {
        ...(mention ? { content: `<@${r.discord_id}>`, allowedMentions: { users: [r.discord_id] } } : { allowedMentions: { parse: [] } }),
        embeds: [{ color: 0xf2b84b, title: "⏰ Reminder", description: r.text,
            fields: [{ name: "Set", value: `<t:${Math.floor(r.created_at / 1000)}:R>`, inline: true },
                ...(r.repeat ? [{ name: "Repeats", value: r.repeat === "daily" ? "Every day" : "Every week", inline: true }] : []),
                ...(late ? [{ name: "Running late", value: "I was offline when this was due, sorry.", inline: true }] : [])],
            footer: { text: "Snooze it, or see all your reminders with /tools remind list" } }],
        components: [{ type: 1, components: [
            { type: 2, style: 2, label: "10 min", emoji: { name: "💤" }, custom_id: `${REM.snooze}${r.id}:10` },
            { type: 2, style: 2, label: "1 hour", custom_id: `${REM.snooze}${r.id}:60` },
            { type: 2, style: 2, label: "Tomorrow", custom_id: `${REM.snooze}${r.id}:1440` },
            { type: 2, style: 3, label: "Done", emoji: { name: "✅" }, custom_id: `${REM.done}${r.id}` }] }]
    };
}
