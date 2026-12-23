// Live chat and staff applications: what visitors use on the site, and the staff's side inside the admin panel.
import { UserError } from "../errors.js";
import { FAQ_GROUPS, faqList } from "../faq.js";
import { PIC_MAX } from "../livechat.js";
import { createLimiter } from "../ratelimit.js";
import { HttpError } from "./http.js";

/** The two places a picture comes in and the two it goes out. They work with the raw request, so the server calls them itself. */
function pictureRoutes({ PIC_MAX, live, limit, clientIp, who, nice, staff, db }) {
    const take = async req => { const parts = []; let size = 0; for await (const c of req) { size += c.length; if (size > PIC_MAX) throw new HttpError(413, "That picture is too big. Try a smaller one."); parts.push(c); } return Buffer.concat(parts); };
    const show = (res, p) => { if (!p) throw new HttpError(404, "That picture isn't there anymore."); res.writeHead(200, { "Content-Type": p.mime, "Content-Length": p.data.length, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=86400", "Content-Disposition": "inline", "Content-Security-Policy": "sandbox; default-src 'none'" }); res.end(Buffer.from(p.data)); };
    return {
        "POST /api/public/live/pic": async (req, _r, url) => {
            const w = who(req); if (!limit.hit(w.userId ?? clientIp(req)).ok) throw new HttpError(429, "Slow down a little."); if (w.userId && db.isBanned(w.userId)) throw new HttpError(403, "You can't use live chat.");
            const buf = await take(req); return nice(async () => live.picture(w, { buf, name: url.searchParams.get("name"), page: url.searchParams.get("page") }));
        },
        "GET /api/public/live/pic": async (req, res, url) => show(res, live.picFor(who(req), url.searchParams.get("id") ?? "")),
        "POST /api/admin/chat/live/pic": async (req, _r, url) => { const me = staff(req), buf = await take(req); return nice(() => live.answer(url.searchParams.get("id"), { key: me.key, name: me.name, body: "", buf })); },
        "GET /api/admin/chat/live/pic": async (req, res, url) => { staff(req); show(res, live.pic(url.searchParams.get("id") ?? "")); }
    };
}

export function createLiveRoutes({ broadcaster, chatMe, chatSeen, chatSession, clientIp, cooldown, db, isOwner, keyShopOn = () => true, live, now, session, softSession, staffApps, ticketInfo }) {
    const limit = createLimiter({ windowMs: 10_000, max: 8, now }), starts = createLimiter({ windowMs: 3600_000, max: 12, now });
    const who = req => { const s = softSession(req); return { userId: s?.userId ?? null, name: s?.username ?? null, token: String(req.headers["x-chat"] ?? "") }; };
    const nice = async fn => { try { return await fn(); } catch (e) { if (e instanceof UserError) throw new HttpError(400, e.message); throw e; } };
    const staff = req => { const me = chatMe(chatSession(req)); chatSeen(me); return me; }, owner = req => { const s = session(req); if (!isOwner(s)) throw new HttpError(403, "Only the bot owner can do this."); return s; };
    const need = x => { if (!x) throw new HttpError(503, "That isn't set up here."); };
    return {
        raw: live ? pictureRoutes({ PIC_MAX, live, limit, clientIp, who, nice, staff, db }) : {},
        "GET /api/public/live": async (req, _b, url) => { need(live); const w = { ...who(req), page: String(url.searchParams.get("page") ?? "").slice(0, 60) }; return { ...live.state(w, Math.max(0, Number(url.searchParams.get("after")) || 0)), signedIn: Boolean(w.userId), name: w.name }; },
        "POST /api/public/live/send": async (req, b) => {
            need(live); const w = who(req), ip = clientIp(req); if (!limit.hit(w.userId ?? ip).ok) throw new HttpError(429, "Slow down a little.");
            if (w.userId && db.isBanned(w.userId)) throw new HttpError(403, "You can't use live chat."); if (!live.mine(w) && !starts.hit(ip).ok) throw new HttpError(429, "That's a lot of new chats. Try again later.");
            return nice(() => live.say(w, b));
        },
        "POST /api/public/live/typing": async req => { need(live); const c = live.mine(who(req)); if (c) live.type(c.id, "user"); return { ok: true }; },
        "POST /api/public/live/person": async req => { need(live); const w = who(req); if (!limit.hit(w.userId ?? clientIp(req)).ok) throw new HttpError(429, "Slow down a little."); await nice(async () => live.person(w)); return { ok: true }; },
        "GET /api/public/faq": async () => ({ groups: FAQ_GROUPS, items: faqList(x => x !== "keyshop" || keyShopOn()).map(({ id, group, top, q, a, link }) => ({ id, group, top: Boolean(top), q, a, link: link ?? null })) }),
        "POST /api/public/live/end": async req => { need(live); live.leave(who(req)); return { ok: true }; },
        // the staff chat's side
        "GET /api/admin/chat/live": async (req, _b, url) => { need(live); staff(req); return live.list(url.searchParams.get("status")); },
        "GET /api/admin/chat/live/one": async (req, _b, url) => {
            need(live); staff(req); const after = Math.max(0, Number(url.searchParams.get("after")) || 0), r = await nice(() => live.read(url.searchParams.get("id"), after));
            if (!after && r.chat.user_id && ticketInfo) r.about = await ticketInfo.about({ id: 0, user_id: r.chat.user_id, user_name: r.chat.name, guild_id: null, giveaway_id: null, tags: [], context: null, created_at: r.chat.started, live: true }, { full: true }).catch(() => null);
            return r;
        },
        "POST /api/admin/chat/live/send": async (req, b) => { need(live); const me = staff(req); return nice(() => live.answer(b.id, { key: me.key, name: me.name, body: b.body })); },
        "POST /api/admin/chat/live/typing": async (req, b) => { need(live); staff(req); live.type(Number(b.id), "staff"); return { ok: true }; },
        "POST /api/admin/chat/live/end": async (req, b) => { need(live); const me = staff(req); await nice(() => live.finish(b.id, me.name)); return { ok: true }; },
        "POST /api/admin/chat/live/ticket": async (req, b) => { need(live); const me = staff(req); return nice(() => live.toTicket(b.id, me.name)); },
        "POST /api/admin/chat/live/power": async (req, b) => { need(live); owner(req); if (!chatMe(session(req)).owner) throw new HttpError(403, "Only the owner can switch live chat on or off."); if (typeof b.on === "boolean") live.setOn(b.on); if (typeof b.bot === "boolean") live.setBot(b.bot); return { on: live.isOn(), bot: live.botOn() }; },
        // staff applications
        "GET /api/public/apply": async req => { need(staffApps); const s = softSession(req); return { ...staffApps.state(s?.userId ?? null), signedIn: Boolean(s) }; },
        "POST /api/apply": async (req, b) => { need(staffApps); const s = session(req); if (db.isBanned(s.userId)) throw new HttpError(403, "You can't apply."); return nice(() => staffApps.answer(s.userId, s.username ?? null, b.yes === true, "site")); },
        "GET /api/admin/staffapps": async req => { need(staffApps); owner(req); const done = db.staffAppAnswered(); return { ...staffApps.state(null), counts: db.staffAppCounts(), reach: db.broadcastTargets({ promo: true }).users.filter(u => !done.has(u)).length, sending: broadcaster().current() }; },
        "POST /api/admin/staffapps/save": async (req, b) => { need(staffApps); owner(req); staffApps.save({ on: typeof b.on === "boolean" ? b.on : undefined, title: b.title, body: b.body }); return staffApps.state(null); },
        "POST /api/admin/staffapps/send": async (req, b) => {
            need(staffApps); const s = owner(req), test = b.audience === "me"; if (!test && b.confirm !== "SEND") throw new HttpError(400, "Type SEND to confirm."); if (!test && !staffApps.isOn()) throw new HttpError(400, "Switch applications on first, or the buttons won't work.");
            const undo = test ? () => {} : cooldown(s.userId, "broadcast");
            try { return broadcaster().start({ audience: test ? "me" : "dm", promo: true, custom: { title: staffApps.text().title, payload: staffApps.payload(), skip: test ? null : db.staffAppAnswered() } }); } catch (e) { undo(); if (e instanceof UserError) throw new HttpError(400, e.message); throw e; }
        }
    };
}
