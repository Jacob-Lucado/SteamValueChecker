// The Reminders page: the same reminders as /tools remind, listed, added and cancelled from the dashboard.
import { HttpError } from "./http.js";
import { DEFAULT_TZ, validTimezone } from "../timeutil.js";

export function createReminderRoutes(ctx) {
    const { cooldown, db, reminders, session } = ctx;
    const need = () => { if (!reminders) throw new HttpError(503, "Reminders are not available right now."); };
    const shape = r => ({ id: r.id, text: r.text, dueAt: r.due_at, repeat: r.repeat, here: Boolean(r.here), createdAt: r.created_at });
    return {
        "GET /api/reminders": async req => {
            const s = session(req); need();
            const u = db.getUser(s.userId);
            return { reminders: reminders.list(s.userId).map(shape), tz: validTimezone(u?.tz) ? u.tz : DEFAULT_TZ };
        },
        "POST /api/reminders/add": async (req, body) => {
            const s = session(req); need();
            cooldown(s.userId, "remind");
            const u = db.ensureUser(s.userId, null), tz = validTimezone(u.tz) ? u.tz : DEFAULT_TZ;
            // the page sends either a typed time ("in 2h") or an exact moment from the date picker
            const when = Number.isFinite(body.at) ? Number(body.at) : String(body.when ?? "");
            const r = reminders.add({ userId: s.userId, when, text: body.text, repeat: body.repeat || null, tz });
            return { reminder: shape(r) };
        },
        "POST /api/reminders/cancel": async (req, body) => {
            const s = session(req); need();
            reminders.cancel(s.userId, Number(body.id));
            return { ok: true };
        }
    };
}
