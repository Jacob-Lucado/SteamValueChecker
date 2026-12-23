// Live chat between someone on the site and the staff chat, plus the "join the team" question.
// A chat belongs to a signed-in member (their Discord ID) or to a guest (a hash of a random token their browser keeps).
import { createHash, randomBytes } from "node:crypto";
import { sniffImage } from "./profilebg.js";
import { UserError } from "./errors.js";
import { faqList, faqTop, matchFaq } from "./faq.js";

export const liveSchema = `
CREATE TABLE IF NOT EXISTS live_chats (
    id INTEGER PRIMARY KEY AUTOINCREMENT, who TEXT NOT NULL, user_id TEXT, name TEXT NOT NULL, page TEXT, status TEXT NOT NULL DEFAULT 'open',
    started INTEGER NOT NULL, last_at INTEGER NOT NULL, last_by TEXT NOT NULL DEFAULT 'user', staff_seen INTEGER NOT NULL DEFAULT 0, agent TEXT, ticket_id INTEGER
);
CREATE INDEX IF NOT EXISTS live_chats_who ON live_chats(who, status);
CREATE TABLE IF NOT EXISTS live_msgs ( id INTEGER PRIMARY KEY AUTOINCREMENT, chat_id INTEGER NOT NULL REFERENCES live_chats(id) ON DELETE CASCADE, role TEXT NOT NULL, name TEXT, body TEXT NOT NULL, at INTEGER NOT NULL );
CREATE TABLE IF NOT EXISTS live_pics ( id TEXT PRIMARY KEY, chat_id INTEGER NOT NULL REFERENCES live_chats(id) ON DELETE CASCADE, mime TEXT NOT NULL, data BLOB NOT NULL, at INTEGER NOT NULL );
CREATE INDEX IF NOT EXISTS live_pics_chat ON live_pics(chat_id);
CREATE INDEX IF NOT EXISTS live_msgs_chat ON live_msgs(chat_id, id);
CREATE TABLE IF NOT EXISTS staff_apps ( user_id TEXT PRIMARY KEY, answer TEXT NOT NULL, ticket_id INTEGER, via TEXT, at INTEGER NOT NULL );
`;

export function liveStore({ run, get, all, clean, now }) {
    const liveOpen = who => clean(get("SELECT * FROM live_chats WHERE who = ? AND status = 'open' ORDER BY id DESC LIMIT 1", who)) ?? null;
    const liveLast = who => clean(get("SELECT * FROM live_chats WHERE who = ? ORDER BY id DESC LIMIT 1", who)) ?? null;
    const liveGet = id => clean(get("SELECT * FROM live_chats WHERE id = ?", Number(id))) ?? null;
    const liveStart = c => Number(run("INSERT INTO live_chats (who, user_id, name, page, started, last_at) VALUES (?,?,?,?,?,?)", c.who, c.userId ?? null, c.name, c.page ?? null, now(), now()).lastInsertRowid);
    const liveSay = (id, role, name, body, pic = null) => { const m = Number(run("INSERT INTO live_msgs (chat_id, role, name, body, at, pic) VALUES (?,?,?,?,?,?)", id, role, name ?? null, body, now(), pic).lastInsertRowid); run("UPDATE live_chats SET last_at = ?, last_by = CASE WHEN ? = 'system' THEN last_by ELSE ? END WHERE id = ?", now(), role, role, id); return m; };
    const liveMessages = (id, after = 0) => all("SELECT id, role, name, body, at, pic FROM live_msgs WHERE chat_id = ? AND id > ? ORDER BY id LIMIT 300", id, after).map(clean);
    const liveAddPic = (id, chat, mime, data) => run("INSERT INTO live_pics (id, chat_id, mime, data, at) VALUES (?,?,?,?,?)", id, chat, mime, data, now());
    const liveGetPic = id => { const p = get("SELECT * FROM live_pics WHERE id = ?", String(id)); return p ? { ...p } : null; };
    const livePicCount = (chat, since) => ({ chat: get("SELECT COUNT(*) AS n FROM live_pics WHERE chat_id = ?", chat).n, all: get("SELECT COUNT(*) AS n FROM live_pics WHERE at > ?", since).n });
    const liveSet = (id, f) => { for (const k of Object.keys(f)) if (["status", "agent", "ticket_id", "staff_seen", "page", "needs"].includes(k)) run(`UPDATE live_chats SET ${k} = ? WHERE id = ?`, f[k], id); };
    const liveList = status => all(`SELECT c.*, (SELECT CASE WHEN m.pic IS NOT NULL AND m.body = '' THEN 'Sent a picture' ELSE m.body END FROM live_msgs m WHERE m.chat_id = c.id AND m.role != 'system' ORDER BY m.id DESC LIMIT 1) AS last_body, (SELECT COUNT(*) FROM live_msgs m WHERE m.chat_id = c.id AND m.role = 'user' AND m.id > c.staff_seen) AS unread
        FROM live_chats c WHERE c.status = ? ORDER BY c.last_at DESC LIMIT 60`, status).map(clean);
    const liveUnread = () => get("SELECT COUNT(*) AS n FROM live_chats c WHERE c.status = 'open' AND c.needs = 1 AND EXISTS (SELECT 1 FROM live_msgs m WHERE m.chat_id = c.id AND m.role = 'user' AND m.id > c.staff_seen)").n;
    /** Quiet chats end by themselves after half a day, and finished ones are deleted after 90 days. */
    const liveTidy = () => { run("DELETE FROM live_pics WHERE at < ?", now() - 30 * 86400_000); run("DELETE FROM live_pics WHERE chat_id NOT IN (SELECT id FROM live_chats)"); run("UPDATE live_chats SET status = 'ended' WHERE status = 'open' AND last_at < ?", now() - 12 * 3600_000); run("DELETE FROM live_msgs WHERE chat_id IN (SELECT id FROM live_chats WHERE status = 'ended' AND last_at < ?)", now() - 90 * 86400_000); run("DELETE FROM live_chats WHERE status = 'ended' AND last_at < ?", now() - 90 * 86400_000); };
    const getStaffApp = id => clean(get("SELECT * FROM staff_apps WHERE user_id = ?", String(id))) ?? null;
    const setStaffApp = (id, answer, ticketId, via) => run("INSERT INTO staff_apps (user_id, answer, ticket_id, via, at) VALUES (?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET answer = excluded.answer, ticket_id = COALESCE(excluded.ticket_id, ticket_id), via = excluded.via, at = excluded.at", String(id), answer, ticketId ?? null, via ?? null, now());
    const staffAppCounts = () => ({ yes: get("SELECT COUNT(*) AS n FROM staff_apps WHERE answer = 'yes'").n, no: get("SELECT COUNT(*) AS n FROM staff_apps WHERE answer = 'no'").n });
    const staffAppAnswered = () => new Set(all("SELECT user_id FROM staff_apps").map(r => r.user_id));
    const clearStaffApps = () => run("DELETE FROM staff_apps WHERE answer = 'no'").changes;
    const forgetLiveUser = id => { run("DELETE FROM live_pics WHERE chat_id IN (SELECT id FROM live_chats WHERE user_id = ?)", id); run("DELETE FROM live_msgs WHERE chat_id IN (SELECT id FROM live_chats WHERE user_id = ?)", id); run("DELETE FROM live_chats WHERE user_id = ?", id); run("DELETE FROM staff_apps WHERE user_id = ?", id); };
    const liveExport = id => ({ live_chats: all("SELECT id, page, status, started FROM live_chats WHERE user_id = ?", id).map(c => ({ ...clean(c), messages: liveMessages(c.id) })), staff_application: getStaffApp(id) });
    return { liveAddPic, liveGetPic, livePicCount, liveOpen, liveLast, liveGet, liveStart, liveSay, liveMessages, liveSet, liveList, liveUnread, liveTidy, getStaffApp, setStaffApp, staffAppCounts, staffAppAnswered, clearStaffApps, forgetLiveUser, liveExport };
}

/** Game keys never belong in a chat, so anything shaped like one is hidden before it's saved. */
const noKeys = t => t.replace(/\b(?=[A-Z0-9-]*\d)[A-Z0-9]{4,6}(?:-[A-Z0-9]{4,6}){2,5}\b/gi, "[key hidden]");
const PERSON = /\b(human|real (person|human)|a person|actual person|someone real|agent|staff|jacob|(talk|speak|chat) (to|with) (someone|somebody|a|an|the) ?(person|human|agent|staff|team|owner|dev)?)\b/i;
const HELPER = "Quick answer", AI_NAME = "AI helper";
export const PIC_MAX = 2_500_000;
const tidy = (v, n) => String(v ?? "").replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, n);

/** `online()` says whether anyone from the staff has the panel open. `dm` reaches people who already left the page. */
export function createLiveChat({ db, online: isOnline = () => false, tickets = null, dm = null, ownerId = null, publicUrl = "", adminUrl = "", now = () => Date.now(), ai = null, desk = null, has = () => true }) {
    const list_ = () => faqList(has), thinking = new Map(); // chat -> true when another message came in while the AI was busy
    const botOn = () => db.getMeta("live:nobot") !== "1";
    let online = isOnline; const seen = new Map(), typing = new Map(), told = new Map(), nudged = new Map();
    const isOn = () => db.getMeta("live:off") !== "1";
    const whoOf = ({ userId, token }) => userId ? String(userId) : /^[a-f0-9]{32,64}$/.test(token ?? "") ? "guest:" + createHash("sha256").update(token).digest("hex").slice(0, 32) : null;
    const typingFor = (id, role) => (typing.get(`${id}:${role}`) ?? 0) > now() - 5000;
    const type = (id, role) => { typing.set(`${id}:${role}`, now()); if (typing.size > 2000) typing.clear(); };

    function state(me, after = 0) {
        const who = whoOf(me); if (!who) return { on: isOn(), online: online(), chat: null, messages: [] };
        const c = db.liveOpen(who) ?? db.liveLast(who), recent = c && (c.status === "open" || now() - c.last_at < 3600_000) ? c : null;
        if (recent) { seen.set(recent.id, now()); if (seen.size > 5000) seen.clear(); }
        return { on: isOn(), online: online(), chat: recent ? { id: recent.id, status: recent.status, ticket: recent.ticket_id } : null, messages: recent ? db.liveMessages(recent.id, after) : [], typing: Boolean(recent && (typingFor(recent.id, "staff") || thinking.has(recent.id))), bot: botOn(), ai: Boolean(ai?.available), waiting: Boolean(recent?.needs), agent: Boolean(recent?.agent), suggest: botOn() && !recent?.agent ? faqTop(me.page, list_()) : [] };
    }
    // ---- the first answer, before a person steps in ----
    const answered = (id, f) => db.liveMessages(id).some(m => m.role === "bot" && m.body.startsWith(f.a.slice(0, 60)));
    const quick = (id, f) => db.liveSay(id, "bot", HELPER, f.a + (f.link ? `\n\n${f.link[0]}: ${publicUrl}${f.link[1]}` : ""));
    function callPerson(c, text) {
        if (!c.needs) db.liveSet(c.id, { needs: 1 });
        // Nobody has the panel open: the owner gets one DM per chat, so a waiting visitor isn't missed.
        if (!online() && dm && ownerId && now() - (nudged.get(c.id) ?? 0) > 30 * 60_000) { nudged.set(c.id, now()); if (nudged.size > 500) nudged.clear(); dm(ownerId, { embeds: [{ color: 0x4da3ff, title: `${c.name} is waiting in live chat`, description: text.slice(0, 500), footer: { text: c.page ? `On ${c.page}` : "On the site" } }], components: adminUrl ? [{ type: 1, components: [{ type: 2, style: 5, label: "Open the staff chat", url: adminUrl }] }] : [] }).catch(() => {}); }
    }
    /** Puts the chat in the staff's queue and tells the visitor what happens next. */
    function handOver(c, text) {
        if (!c.needs) db.liveSay(c.id, "system", null, online() ? "Someone from the team is on the way." : c.user_id ? "Nobody's at the desk right now, but we've been told. The answer comes here and to your Discord DMs." : "Nobody's at the desk right now, but we've been told. Check back here for the answer.");
        callPerson(c, text);
    }
    /** Runs on its own so the visitor's message goes through at once. A person who joins in the meantime always wins. */
    async function think(id, me) {
        if (thinking.has(id)) { thinking.set(id, true); return; }
        thinking.set(id, false);
        try {
            for (;;) {
                const c = db.liveGet(id), before = db.liveMessages(id), r = await ai.answer({ who: c.who, userId: me.userId ?? null, page: c.page, messages: before, online: online() }).catch(() => null);
                const cur = db.liveGet(id); if (!cur || cur.status !== "open" || cur.agent || cur.needs) return;
                if (thinking.get(id)) { thinking.set(id, false); continue; } // they added something, so read it all again
                const last = before.filter(m => m.role === "user").at(-1)?.body ?? "";
                if (r?.text) db.liveSay(id, "bot", AI_NAME, r.text);
                if (r?.unsure || !r) desk?.miss(last, r ? "The AI wasn't sure" : "The AI couldn't answer");
                if (!r || r.person) handOver(cur, last);
                return;
            }
        } finally { thinking.delete(id); }
    }
    /** Whether the last answer helped. A no goes on the list of things to answer better, and brings a person in. */
    function rate(me, id, yes) {
        const c = mine(me) ?? db.liveLast(whoOf(me) ?? ""), list = c ? db.liveMessages(c.id) : [], m = list.find(x => x.id === Number(id) && x.role === "bot"); if (!m || rated.has(m.id)) return; rated.add(m.id); if (rated.size > 5000) rated.clear();
        const f = faqList(has).find(x => m.body.startsWith(x.a.slice(0, 60))); desk?.vote(f?.id ?? "ai", yes); if (yes) return;
        const asked = list.filter(x => x.role === "user" && x.id < m.id).at(-1)?.body ?? ""; desk?.miss(asked, f ? `"${f.q}" didn't help` : "The AI's answer didn't help"); if (c.status === "open" && !c.agent && !c.needs) handOver(c, asked);
    }
    const rated = new Set();
    function person(me) { const c = mine(me); if (!c) throw new UserError("Write a message first, then we'll get someone."); if (!c.needs && !c.agent) handOver(c, db.liveMessages(c.id).filter(m => m.role === "user").at(-1)?.body ?? "They'd like to talk to a person."); }

    async function say(me, { body, name, page }) {
        if (!isOn()) throw new UserError("Live chat is off right now. Open a ticket instead and we'll get back to you.");
        const who = whoOf(me), text = noKeys(tidy(body, 1000)); if (!who) throw new UserError("Reload the page and try again."); if (!text) throw new UserError("Type a message first.");
        let c = db.liveOpen(who), fresh = false;
        if (!c) { c = db.liveGet(db.liveStart({ who, userId: me.userId ?? null, name: tidy(me.name || name, 32) || "Guest", page: tidy(page, 60) || null })); fresh = true; }
        db.liveSay(c.id, "user", c.name, text); seen.set(c.id, now()); typing.delete(`${c.id}:user`);
        if (text.includes("[key hidden]")) db.liveSay(c.id, "system", null, "We hid a game key in your message. Keep keys to yourself: anyone who sees one can use it.");
        if (c.agent || c.needs || !botOn()) callPerson(c, text);
        else if (PERSON.test(text) && text.length < 160) handOver(c, text);
        else {
            const f = matchFaq(text, list_());
            if (!f && !ai?.available) desk?.miss(text, "No answer in the FAQ");
            if (f && !answered(c.id, f)) { quick(c.id, f); if (f.human) handOver(c, text); }
            else if (ai?.available) think(c.id, me);
            else handOver(c, text);
        }
        return { id: c.id, fresh };
    }
    /** Keeps a picture and returns its id. The type comes from the file itself, never from what the browser says. */
    function keep(chat, buf) {
        const mime = sniffImage(buf); if (!mime) throw new UserError("That isn't a picture I can show. Use PNG, JPG or WebP."); if (buf.length > PIC_MAX) throw new UserError("That picture is too big. Try a smaller one.");
        const n = db.livePicCount(chat, now() - 86400_000); if (n.chat >= 10) throw new UserError("That's the limit of 10 pictures per chat."); if (n.all >= 300) throw new UserError("We can't take more pictures today. Describe it in words, or open a ticket.");
        const id = randomBytes(16).toString("hex"); db.liveAddPic(id, chat, mime, buf); return id;
    }
    /** A picture from the visitor. The helper can't see pictures, so a person gets this one. */
    function picture(me, { buf, name, page }) {
        if (!isOn()) throw new UserError("Live chat is off right now."); const who = whoOf(me); if (!who) throw new UserError("Reload the page and try again."); if (!sniffImage(buf)) throw new UserError("That isn't a picture I can show. Use PNG, JPG or WebP.");
        const c = db.liveOpen(who) ?? db.liveGet(db.liveStart({ who, userId: me.userId ?? null, name: tidy(me.name || name, 32) || "Guest", page: tidy(page, 60) || null }));
        db.liveSay(c.id, "user", c.name, "", keep(c.id, buf)); seen.set(c.id, now()); if (c.agent || c.needs) callPerson(c, "Sent a picture."); else handOver(c, "Sent a picture."); return { id: c.id };
    }
    /** The picture, when this visitor may see it. */
    const picFor = (me, id) => { const p = db.liveGetPic(id), who = whoOf(me); return p && who && db.liveGet(p.chat_id)?.who === who ? p : null; };
    const mine = me => { const who = whoOf(me); return who ? db.liveOpen(who) : null; };
    function leave(me) { const c = mine(me); if (!c) return; db.liveSay(c.id, "system", null, `${c.name} ended the chat.`); db.liveSet(c.id, { status: "ended" }); }

    // ---- the staff side ----
    const must = id => { const c = db.liveGet(id); if (!c) throw new UserError("That chat is gone."); return c; };
    const here = c => (seen.get(c.id) ?? 0) > now() - 25_000;
    function list(status = "open") { db.liveTidy(); return { on: isOn(), bot: botOn(), ai: Boolean(ai?.available), badKey: Boolean(ai?.badKey), waiting: db.liveUnread(), chats: db.liveList(status === "ended" ? "ended" : "open").map(c => ({ id: c.id, name: c.name, user_id: c.user_id, page: c.page, status: c.status, started: c.started, last_at: c.last_at, last: String(c.last_body ?? "").slice(0, 140), last_by: c.last_by, unread: c.unread, here: here(c), ticket: c.ticket_id, needs: Boolean(c.needs), helped: !c.agent })) }; }
    function read(id, after = 0) { const c = must(id), messages = db.liveMessages(c.id, after); if (messages.length) db.liveSet(c.id, { staff_seen: messages.at(-1).id }); return { chat: { ...c, here: here(c) }, messages, typing: typingFor(c.id, "user") }; }
    async function answer(id, { key, name, body, buf = null }) {
        const c = must(id), text = tidy(body, 1000), pic = buf ? keep(c.id, buf) : null; if (!text && !pic) throw new UserError("Type a message first."); if (c.status !== "open") db.liveSet(c.id, { status: "open" });
        if (c.agent !== key) { db.liveSet(c.id, { agent: key, needs: 0 }); db.liveSay(c.id, "system", null, `${name} joined the chat.`); }
        const m = db.liveSay(c.id, "staff", name, text, pic); db.liveSet(c.id, { staff_seen: m, needs: 0 }); typing.delete(`${c.id}:staff`);
        // They left the page: a signed-in member hears about the answer once, by DM.
        if (!here(c) && c.user_id && dm && now() - (told.get(c.id) ?? 0) > 30 * 60_000) { told.set(c.id, now()); if (told.size > 500) told.clear(); dm(c.user_id, { embeds: [{ color: 0x4da3ff, title: `${name} answered you in live chat`, description: text.slice(0, 1000) || "Sent you a picture." }], components: publicUrl ? [{ type: 1, components: [{ type: 2, style: 5, label: "Open the chat", url: `${publicUrl}/livechat` }] }] : [] }).catch(() => {}); }
        return { id: m };
    }
    function finish(id, name) { const c = must(id); if (c.status !== "open") return; db.liveSay(c.id, "system", null, `${name} ended the chat. Write again any time.`); db.liveSet(c.id, { status: "ended" }); }
    /** Carries the conversation over to a ticket, for things that need more time. */
    async function toTicket(id, name) {
        const c = must(id); if (c.ticket_id) return { id: c.ticket_id }; if (!c.user_id) throw new UserError("Guests can't have tickets. They need to sign in with Discord first."); if (!tickets) throw new UserError("Tickets aren't set up.");
        const talk = db.liveMessages(c.id).filter(m => m.role !== "system"), first = talk.find(m => m.role === "user")?.body ?? "Live chat";
        const r = await tickets.open({ userId: c.user_id, userName: c.name, subject: `Live chat: ${first}`.slice(0, 95), body: talk.map(m => `${m.role === "user" ? c.name : m.name}: ${m.body || "(sent a picture)"}`).join("\n").slice(-1450), context: { page: c.page } });
        db.liveSet(c.id, { ticket_id: r.id }); db.liveSay(c.id, "system", null, `${name} moved this to ticket #${r.id}. You'll find it on the Support page.`); return { id: r.id };
    }
    return { picture, picFor, pic: id => db.liveGetPic(id), setOnline: fn => { online = fn; }, isOn, setOn: v => db.setMeta("live:off", v ? "0" : "1"), setBot: v => db.setMeta("live:nobot", v ? "0" : "1"), botOn, person, rate, state, say, leave, mine, type, list, read, answer, finish, toTicket };
}

// ---------- staff applications ----------
export const SA = { yes: "sa_yes", no: "sa_no" };
export const STAFF_TAG = "staff-app";
export const STAFF_TEXT = { title: "Want to join the team?", body: "Steam Value Checker is growing and I'm looking for a few people to help out: answering questions, keeping an eye on things and testing new stuff.\n\nInterested? Press the thumbs up and we'll talk. No long form to fill in." };

/** `places` knows the servers and channels: list(guildId), post(channelId, payload) and remove(channelId, messageId). */
export function createStaffApps({ db, tickets, publicUrl = "", places = null }) {
    const isOn = () => db.getMeta("staffapp:on") === "1";
    const text = () => { try { return { ...STAFF_TEXT, ...JSON.parse(db.getMeta("staffapp:text") || "{}") }; } catch { return STAFF_TEXT; } };
    const save = ({ on, title, body }) => { if (on !== undefined) db.setMeta("staffapp:on", on ? "1" : "0"); if (title !== undefined || body !== undefined) db.setMeta("staffapp:text", JSON.stringify({ title: tidy(title, 100) || STAFF_TEXT.title, body: tidy(body, 1500) || STAFF_TEXT.body })); };
    const payload = (open = false) => { const t = text(); return { embeds: [{ color: 0x4da3ff, title: t.title, description: t.body, footer: { text: open ? "From the maker of Steam Value Checker. Only you see the answer to your press." : "From the maker of Steam Value Checker. You'll only be asked once." } }], components: [{ type: 1, components: [{ type: 2, style: 3, emoji: { name: "👍" }, label: "I'm in", custom_id: SA.yes }, { type: 2, style: 2, emoji: { name: "👎" }, label: "No thanks", custom_id: SA.no }, ...(publicUrl ? [{ type: 2, style: 5, label: "See it on the site", url: `${publicUrl}/apply` }] : [])] }], allowed_mentions: { parse: [] } }; };
    const posts = () => { try { return JSON.parse(db.getMeta("staffapp:posts") || "[]"); } catch { return []; } };
    const channels = async guildId => { if (!places) throw new UserError("Posting to a server isn't set up here."); const l = await places.list(String(guildId)); if (!l) throw new UserError("The bot isn't in that server."); return l; };
    /** Puts the question in a channel, where anyone can press a button. */
    async function post(guildId, channelId) {
        if (!isOn()) throw new UserError("Open applications first, or the buttons won't work.");
        const c = (await channels(guildId)).find(x => x.id === String(channelId)); if (!c) throw new UserError("Pick a channel from the list."); if (c.missing.length) throw new UserError(`I can't post in #${c.name} yet. I need ${c.missing.join(", ")} there.`);
        let id; try { id = await places.post(c.id, payload(true)); } catch { throw new UserError(`Discord didn't let me post in #${c.name}. Check my permissions there.`); }
        const p = { guild: String(guildId), channel: c.id, name: c.name, id, at: Date.now() }; db.setMeta("staffapp:posts", JSON.stringify([p, ...posts()].slice(0, 20))); return p;
    }
    async function unpost(id) { const p = posts().find(x => x.id === String(id)); if (!p) return; await places?.remove(p.channel, p.id).catch(() => {}); db.setMeta("staffapp:posts", JSON.stringify(posts().filter(x => x !== p && x.id !== p.id))); }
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
    return { isOn, text, save, payload, answer, posts, channels, post, unpost, state: userId => ({ on: isOn(), ...text(), mine: userId ? db.getStaffApp(userId) : null }) };
}
