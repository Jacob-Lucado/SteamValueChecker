// The owner's phone app: everything that's waiting for an answer, in one list. The app holds the request open and gets the answer the
// moment something changes, so a visitor in live chat reaches the phone in a couple of seconds.
import { createHash } from "node:crypto";
import { createSiteAppeals } from "../siteappeal.js";
import { HttpError } from "./http.js";

/** All the desk app may open. A lost phone never reaches accounts, backups or broadcasts. */
export const DESK_PATHS = /^\/api\/admin\/(phone\/wait|chat\/[\w/-]+|tickets\/(reply|status|nudge)|help|requests\/status|junkies\/reports?|profiles|appeals(\/decide)?|stats|attention|system|errors|giveaways\/(all|one|end)|ban)$/;
const HOLD_MS = 45_000, STEP_MS = 2000;
const short = (s, n = 160) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

export function createAdminPhone({ chatMe, config, chatSeen, db, health = null, isOwner, live, now, ops = null, session, holdMs = HOLD_MS, stepMs = STEP_MS }) {
    const appeals = createSiteAppeals({ db, config, now });
    /** What needs a person. Each thing has a key that changes when there's something new in it. */
    function waiting(me) {
        const out = [], add = (kind, id, key, title, body, at, more = {}) => out.push({ kind, id: String(id), key: `${kind}:${id}:${key}`, title, body: short(body), at, ...more }), safe = fn => { try { fn(); } catch { /* one list that fails doesn't hide the others */ } };
        safe(() => { for (const c of db.liveList("open")) if (c.last_by === "user" && (c.needs || c.agent)) add("live", c.id, c.last_at, c.name, c.last_body, c.last_at, { page: c.page ?? null, n: c.unread }); });
        safe(() => {
            for (const t of db.listTickets({ all: true, status: "active", limit: 80 })) {
                const m = db.listTicketMessages(t.id).filter(x => x.role !== "system").at(-1);
                if (!m || m.role !== "user") continue; // the ball is in their court
                const tags = [].concat(t.tags ?? []).join(",").split(",");
                add(tags.includes("staff-app") ? "apply" : tags.includes("bug") ? "bug" : "ticket", t.id, m.id, `${t.subject}`, m.body, m.at, { who: t.user_name ?? null });
            }
        });
        safe(() => { for (const r of db.listRequests(me.key, { status: "open", sort: "new" })) if (r.created_at > now() - 30 * 86400_000) add("idea", r.id, 1, r.title, r.body, r.created_at, { who: r.user_name ?? null }); });
        safe(() => { for (const r of db.listReports()) add("report", r.feed_id, r.reports, r.reports > 1 ? `A post was reported ${r.reports} times` : "A post was reported", r.snapshot || r.reasons, r.last_at); });
        safe(() => { for (const m of db.gjDmReports()) add("report", "dm" + m.id, 1, "A message was reported", m.body, m.at); });
        safe(() => { for (const r of db.listProfileReports()) if (!out.some(x => x.id === "p" + r.slug)) add("report", "p" + r.slug, r.at, `The page ${r.slug} was reported`, r.reason, r.at); });
        safe(() => { for (const a of appeals.list("open")) add("appeal", a.id, 1, "Someone asked to be let back in", a.text ?? a.body, a.created_at ?? a.at ?? now()); });
        safe(() => {
            const rooms = [...db.staffChannels().map(c => c.id), ...db.staffDmRooms(me.key)], names = Object.fromEntries(db.staffChannels().map(c => [c.id, "#" + c.name]));
            for (const [room, n] of Object.entries(db.staffUnread(me.key, rooms))) { const m = n ? db.lastStaffMsg(room) : null; if (m) add("team", room, m.id, room.startsWith("dm:") ? m.name : `${m.name} in ${names[room] ?? room}`, m.body || "Sent a picture or clip", m.at, { n }); }
        });
        safe(() => { if (health && !health()) add("down", "discord", 1, "The bot lost Discord", "It isn't connected right now. It reconnects by itself, and you'll see here when it's back.", now()); });
        safe(() => { const bad = Object.entries(ops?.snapshot()?.jobs ?? {}).filter(([, j]) => j.lastError && j.failures >= 3); if (bad.length) add("down", "jobs", bad.map(([n]) => n).join(), `${bad.length === 1 ? "A background job keeps" : `${bad.length} background jobs keep`} failing`, bad.map(([n, j]) => `${n}: ${j.lastError}`).join(". "), now()); });
        return out.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
    }
    const mark = list => createHash("sha1").update(list.map(x => x.key).sort().join("|")).digest("hex").slice(0, 16);

    return {
        "GET /api/admin/phone/wait": async (req, _b, url) => {
            const s = session(req); if (!isOwner(s)) throw new HttpError(403, "Only the bot owner can use this.");
            const me = chatMe(s), had = url.searchParams.get("v") ?? "", duty = url.searchParams.get("duty") === "1", until = Date.now() + (had ? holdMs : 0); let gone = false; req.on?.("close", () => { gone = true; });
            for (;;) {
                if (duty) chatSeen(me); // on duty: visitors are told someone is here
                const items = waiting(me), v = mark(items);
                if (v !== had || gone || Date.now() >= until) return { v, items, live: live ? { on: live.isOn(), bot: live.botOn() } : null };
                await new Promise(r => setTimeout(r, stepMs));
            }
        }
    };
}
