// Live chat between someone on the site and the staff chat, plus the "join the team" question.
// A chat belongs to a signed-in member (their Discord ID) or to a guest (a hash of a random token their browser keeps).
import { createHash } from "node:crypto";
import { UserError } from "./errors.js";

export const liveSchema = `
CREATE TABLE IF NOT EXISTS live_chats (
    id INTEGER PRIMARY KEY AUTOINCREMENT, who TEXT NOT NULL, user_id TEXT, name TEXT NOT NULL, page TEXT, status TEXT NOT NULL DEFAULT 'open',
    started INTEGER NOT NULL, last_at INTEGER NOT NULL, last_by TEXT NOT NULL DEFAULT 'user', staff_seen INTEGER NOT NULL DEFAULT 0, agent TEXT, ticket_id INTEGER
);
CREATE INDEX IF NOT EXISTS live_chats_who ON live_chats(who, status);
CREATE TABLE IF NOT EXISTS live_msgs ( id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL REFERENCES live_chats(id) ON DELETE CASCADE, role TEXT NOT NULL, name TEXT, body TEXT NOT NULL, at INTEGER NOT NULL );
CREATE INDEX IF NOT EXISTS live_msgs_chat ON live_msgs(chat_id, id);
CREATE TABLE IF NOT EXISTS staff_apps ( user_id TEXT PRIMARY KEY, answer TEXT NOT NULL, ticket_id INTEGER, via TEXT, at INTEGER NOT NULL );
`;

export function liveStore({ run, get, all, clean, now }) {
    const liveOpen = who => clean(get("SELECT * FROM live_chats WHERE who = ? AND status = 'open' ORDER BY id DESC LIMIT 1", who)) ?? null;
    const liveLast = who => clean(get("SELECT * FROM live_chats WHERE who = ? ORDER BY id DESC LIMIT 1", who)) ?? null;
    const liveGet = id => clean(get("SELECT * FROM live_chats WHERE id = ?", Number(id))) ?? null;
    const liveStart = c => Number(run("INSERT INTO live_chats (who, user_id, name, page, started, last_at) VALUES (?,?,?,?,?,?)", c.who, c.userId ?? null, c.name, c.page ?? null, now(), now()).lastInsertRowid);
    const liveSay = (id, role, name, body) => { const m = Number(run("INSERT INTO live_msgs (chat_id, role, name, body, at) VALUES (?,?,?,?,?)", id, role, name ?? null, body, now()).lastInsertRowid); run("UPDATE live_chats SET last_at = ?, last_by = CASE WHEN ? = 'system' THEN last_by ELSE ? END WHERE id = ?", now(), role, role, id); return m; };
    const liveMessages = (id, after = 0) => all("SELECT id, role, name, body, at FROM live_msgs WHERE chat_id = ? AND id > ? ORDER BY id LIMIT 300", id, after).map(clean);
    const liveSet = (id, f) => { for (const k of Object.keys(f)) if (["status", "agent", "ticket_id", "staff_seen", "page"].includes(k)) run(`UPDATE live_chats SET ${k} = ? WHERE id = ?`, f[k], id); };
    const liveList = status => all(`SELECT c.*, (SELECT body FROM live_msgs m WHERE m.chat_id = c.id AND m.role != 'system' ORDER BY m.id DESC LIMIT 1) AS last_body, (SELECT COUNT(*) FROM live_msgs m WHERE m.chat_id = c.id AND m.role = 'user' AND m.id > c.staff_seen) AS unread
        FROM live_chats c WHERE c.status = ? ORDER BY c.last_at DESC LIMIT 60`, status).map(clean);
    const liveUnread = () => get("SELECT COUNT(*) AS n FROM live_chats c WHERE c.status = 'open' AND EXISTS (SELECT 1 FROM live_msgs m WHERE m.chat_id = c.id AND m.role = 'user' AND m.id > c.staff_seen)").n;
    /** Quiet chats end by themselves after half a day, and finished ones are deleted after 90 days. */
    const liveTidy = () => { run("UPDATE live_chats SET status = 'ended' WHERE status = 'open' AND last_at < ?", now() - 12 * 3600_000); run("DELETE FROM live_msgs WHERE chat_id IN (SELECT id FROM live_chats WHERE status = 'ended' AND last_at < ?)", now() - 90 * 86400_000); run("DELETE FROM live_chats WHERE status = 'ended' AND last_at < ?", now() - 90 * 86400_000); };
    const getStaffApp = id => clean(get("SELECT * FROM staff_apps WHERE user_id = ?", String(id))) ?? null;
    const setStaffApp = (id, answer, ticketId, via) => run("INSERT INTO staff_apps (user_id, answer, ticket_id, via, at) VALUES (?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET answer = excluded.answer, ticket_id = COALESCE(excluded.ticket_id, ticket_id), via = excluded.via, at = excluded.at", String(id), answer, ticketId ?? null, via ?? null, now());
    const staffAppCounts = () => ({ yes: get("SELECT COUNT(*) AS n FROM staff_apps WHERE answer = 'yes'").n, no: get("SELECT COUNT(*) AS n FROM staff_apps WHERE answer = 'no'").n });
    const staffAppAnswered = () => new Set(all("SELECT user_id FROM staff_apps").map(r => r.user_id));
    const clearStaffApps = () => run("DELETE FROM staff_apps WHERE answer = 'no'").changes;
    const forgetLiveUser = id => { run("DELETE FROM live_msgs WHERE chat_id IN (SELECT id FROM live_chats WHERE user_id = ?)", id); run("DELETE FROM live_chats WHERE user_id = ?", id); run("DELETE FROM staff_apps WHERE user_id = ?", id); };
    const liveExport = id => ({ live_chats: all("SELECT id, page, status, started FROM live_chats WHERE user_id = ?", id).map(c => ({ ...clean(c), messages: liveMessages(c.id) })), staff_application: getStaffApp(id) });
    return { liveOpen, liveLast, liveGet, liveStart, liveSay, liveMessages, liveSet, liveList, liveUnread, liveTidy, getStaffApp, setStaffApp, staffAppCounts, staffAppAnswered, clearStaffApps, forgetLiveUser, liveExport };
}

const tidy = (v, n) => String(v ?? "").replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, n);

/** `online()` says whether anyone from the staff has the panel open. `dm` reaches people who already left the page. */
export function createLiveChat({ db, online: isOnline = () => false, tickets = null, dm = null, ownerId = null, publicUrl = "", adminUrl = "", now = () => Date.now() }) {
    let online = isOnline; const seen = new Map(), typing = new Map(), told = new Map(), nudged = new Map();
    const isOn = () => db.getMeta("live:off") !== "1";
    const whoOf = ({ userId, token }) => userId ? String(userId) : /^[a-f0-9]{32,64}$/.test(token ?? "") ? "guest:" + createHash("sha256").update(token).digest("hex").slice(0, 32) : null;
    const typingFor = (id, role) => (typing.get(`${id}:${role}`) ?? 0) > now() - 5000;
    const type = (id, role) => { typing.set(`${id}:${role}`, now()); if (typing.size > 2000) typing.clear(); };

    function state(me, after = 0) {
        const who = whoOf(me); if (!who) return { on: isOn(), online: online(), chat: null, messages: [] };
        const c = db.liveOpen(who) ?? db.liveLast(who), recent = c && (c.status === "open" || now() - c.last_at < 3600_000) ? c : null;
        if (recent) { seen.set(recent.id, now()); if (seen.size > 5000) seen.clear(); }
        return { on: isOn(), online: online(), chat: recent ? { id: recent.id, status: recent.status, ticket: recent.ticket_id } : null, messages: recent ? db.liveMessages(recent.id, after) : [], typing: Boolean(recent && typingFor(recent.id, "staff")) };
    }
    async function say(me, { body, name, page }) {
        if (!isOn()) throw new UserError("Live chat is off right now. Open a ticket instead and we'll get back to you.");
        const who = whoOf(me), text = tidy(body, 1000); if (!who) throw new UserError("Reload the page and try again."); if (!text) throw new UserError("Type a message first.");
        let c = db.liveOpen(who), fresh = false;
        if (!c) { c = db.liveGet(db.liveStart({ who, userId: me.userId ?? null, name: tidy(me.name || name, 32) || "Guest", page: tidy(page, 60) || null })); fresh = true; }
        db.liveSay(c.id, "user", c.name, text); seen.set(c.id, now()); typing.delete(`${c.id}:user`);
        // Nobody has the panel open: the owner gets one DM per chat, so a waiting visitor isn't missed.
        if (!online() && dm && ownerId && now() - (nudged.get(c.id) ?? 0) > 30 * 60_000) { nudged.set(c.id, now()); if (nudged.size > 500) nudged.clear(); dm(ownerId, { embeds: [{ color: 0x4da3ff, title: `${c.name} is waiting in live chat`, description: text.slice(0, 500), footer: { text: c.page ? `On ${c.page}` : "On the site" } }], components: adminUrl ? [{ type: 1, components: [{ type: 2, style: 5, label: "Open the staff chat", url: adminUrl }] }] : [] }).catch(() => {}); }
        return { id: c.id, fresh };
    }
    const mine = me => { const who = whoOf(me); return who ? db.liveOpen(who) : null; };
    function leave(me) { const c = mine(me); if (!c) return; db.liveSay(c.id, "system", null, `${c.name} ended the chat.`); db.liveSet(c.id, { status: "ended" }); }

    // ---- the staff side ----
    const must = id => { const c = db.liveGet(id); if (!c) throw new UserError("That chat is gone."); return c; };
    const here = c => (seen.get(c.id) ?? 0) > now() - 25_000;
    function list(status = "open") { db.liveTidy(); return { on: isOn(), waiting: db.liveUnread(), chats: db.liveList(status === "ended" ? "ended" : "open").map(c => ({ id: c.id, name: c.name, user_id: c.user_id, page: c.page, status: c.status, started: c.started, last_at: c.last_at, last: String(c.last_body ?? "").slice(0, 140), last_by: c.last_by, unread: c.unread, here: here(c), ticket: c.ticket_id })) }; }
    function read(id, after = 0) { const c = must(id), messages = db.liveMessages(c.id, after); if (messages.length) db.liveSet(c.id, { staff_seen: messages.at(-1).id }); return { chat: { ...c, here: here(c) }, messages, typing: typingFor(c.id, "user") }; }
    async function answer(id, { key, name, body }) {
        const c = must(id), text = tidy(body, 1000); if (!text) throw new UserError("Type a message first."); if (c.status !== "open") db.liveSet(c.id, { status: "open" });
        if (c.agent !== key) { db.liveSet(c.id, { agent: key }); db.liveSay(c.id, "system", null, `${name} joined the chat.`); }
        const m = db.liveSay(c.id, "staff", name, text); db.liveSet(c.id, { staff_seen: m }); typing.delete(`${c.id}:staff`);
        // They left the page: a signed-in member hears about the answer once, by DM.
        if (!here(c) && c.user_id && dm && now() - (told.get(c.id) ?? 0) > 30 * 60_000) { told.set(c.id, now()); if (told.size > 500) told.clear(); dm(c.user_id, { embeds: [{ color: 0x4da3ff, title: `${name} answered you in live chat`, description: text.slice(0, 1000) }], components: publicUrl ? [{ type: 1, components: [{ type: 2, style: 5, label: "Open the chat", url: `${publicUrl}/livechat` }] }] : [] }).catch(() => {}); }
        return { id: m };
    }
    function finish(id, name) { const c = must(id); if (c.status !== "open") return; db.liveSay(c.id, "system", null, `${name} ended the chat. Write again any time.`); db.liveSet(c.id, { status: "ended" }); }
    /** Carries the conversation over to a ticket, for things that need more time. */
    async function toTicket(id, name) {
        const c = must(id); if (c.ticket_id) return { id: c.ticket_id }; if (!c.user_id) throw new UserError("Guests can't have tickets. They need to sign in with Discord first."); if (!tickets) throw new UserError("Tickets aren't set up.");
        const talk = db.liveMessages(c.id).filter(m => m.role !== "system"), first = talk.find(m => m.role === "user")?.body ?? "Live chat";
        const r = await tickets.open({ userId: c.user_id, userName: c.name, subject: `Live chat: ${first}`.slice(0, 95), body: talk.map(m => `${m.role === "user" ? c.name : m.name}: ${m.body}`).join("\n").slice(-1450), context: { page: c.page } });
        db.liveSet(c.id, { ticket_id: r.id }); db.liveSay(c.id, "system", null, `${name} moved this to ticket #${r.id}. You'll find it on the Support page.`); return { id: r.id };
    }
    return { setOnline: fn => { online = fn; }, isOn, setOn: v => db.setMeta("live:off", v ? "0" : "1"), state, say, leave, mine, type, list, read, answer, finish, toTicket };
}

// ---------- staff applications ----------
export const SA = { yes: "sa_yes", no: "sa_no" };
export const STAFF_TAG = "staff-app";
export const STAFF_TEXT = { title: "Want to join the team?", body: "Steam Value Checker is growing and I'm looking for a few people to help out: answering questions, keeping an eye on things and testing new stuff.\n\nInterested? Press the thumbs up and we'll talk. No long form to fill in." };

export function createStaffApps({ db, tickets, publicUrl = "" }) {
    const isOn = () => db.getMeta("staffapp:on") === "1";
    const text = () => { try { return { ...STAFF_TEXT, ...JSON.parse(db.getMeta("staffapp:text") || "{}") }; } catch { return STAFF_TEXT; } };
    const save = ({ on, title, body }) => { if (on !== undefined) db.setMeta("staffapp:on", on ? "1" : "0"); if (title !== undefined || body !== undefined) db.setMeta("staffapp:text", JSON.stringify({ title: tidy(title, 100) || STAFF_TEXT.title, body: tidy(body, 1500) || STAFF_TEXT.body })); };
    const payload = () => { const t = text(); return { embeds: [{ color: 0x4da3ff, title: t.title, description: t.body, footer: { text: "From the maker of Steam Value Checker. You'll only be asked once." } }], components: [{ type: 1, components: [{ type: 2, style: 3, emoji: { name: "👍" }, label: "I'm in", custom_id: SA.yes }, { type: 2, style: 2, emoji: { name: "👎" }, label: "No thanks", custom_id: SA.no }, ...(publicUrl ? [{ type: 2, style: 5, label: "See it on the site", url: `${publicUrl}/apply` }] : [])] }], allowed_mentions: { parse: [] } }; };
    /** One tap from Discord or the site. A yes opens a ticket where the conversation carries on. */
    async function answer(userId, name, yes, via) {
        const had = db.getStaffApp(userId);
        if (had?.answer === "yes") return { ok: true, already: true, ticket: had.ticket_id, text: `You already applied. Your ticket is #${had.ticket_id}, and we'll talk there.` };
        if (!isOn()) return { ok: false, text: "Applications are closed right now. Thanks for the interest!" };
        if (!yes) { db.setStaffApp(userId, "no", null, via); return { ok: true, text: "No problem at all. You won't be asked again." }; }
        const r = await tickets.open({ userId, userName: name, subject: "Staff application", body: "👍 I'd like to join the team.", tags: [STAFF_TAG], context: { from: via === "discord" ? "The question in their DMs" : "The apply page" } });
        db.setStaffApp(userId, "yes", r.id, via);
        return { ok: true, ticket: r.id, text: `Nice, thank you! That's ticket #${r.id}. We'll write to you there soon. Until then, tell us a bit about yourself: your time zone, how often you're around and what you'd like to help with.` };
    }
    return { isOn, text, save, payload, answer, state: userId => ({ on: isOn(), ...text(), mine: userId ? db.getStaffApp(userId) : null }) };
}
