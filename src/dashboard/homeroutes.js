// The signed-in home page's API: one call that gathers what the dashboard shows at a glance.
// Library totals, wishlist games at or near their alert price, and what's coming up in the next two weeks.
// server.js passes in the helpers it already has (ctx) and merges these routes into its table.
import { calendarEntries } from "../calendar.js";
import { libraryView } from "../library.js";
import { gapRank, viewRows } from "../wishlist.js";

/** How far along a game is toward its alert rule, 0 to 100, for the progress bars. */
export function towardTarget(r) {
    const price = r.best?.price;
    if (!r.gap || r.gap.met || !(price > 0)) return null;
    if (r.trigger_type === "price" && r.trigger_value > 0) return Math.max(0, Math.min(99, Math.round((r.trigger_value / price) * 100)));
    if (r.trigger_type === "percent" && r.trigger_value > 0) return Math.max(0, Math.min(99, Math.round(((r.discount * 100) / r.trigger_value) * 100)));
    if (r.trigger_type === "atl" && r.atl > 0) return Math.max(0, Math.min(99, Math.round((r.atl / price) * 100)));
    return null;
}
const targetText = r => (r.trigger_type === "price" ? r.trigger_value : r.trigger_type === "percent" ? `${r.trigger_value}% off` : r.trigger_type === "atl" ? "lowest ever" : null);

export function createHomeRoutes(ctx) {
    const { botGuilds, db, itad, now, session, userRow } = ctx;
    return {
        "GET /api/home": async (req) => {
            const s = session(req);
            const u = userRow(s);
            const t = now();
            // The two slow parts (prices) run side by side; either one failing just leaves its card empty.
            const [lib, wish] = await Promise.all([
                db.countLibrary(s.userId) ? libraryView(db, itad, u).catch(() => null) : null,
                db.countItems(s.userId) ? viewRows(db, itad, u).catch(() => null) : null
            ]);
            let library = null;
            if (lib?.rows?.length) {
                const tt = lib.totals;
                library = {
                    games: tt.games, worth: tt.msrp ?? null, paid: tt.paidGames ? tt.paid : null, saved: tt.paidGames ? tt.saved : null, savedPct: tt.paidGames ? Math.round(tt.savedPct) : null,
                    unplayed: lib.rows.filter(r => r.status === "backlog" && !r.minutes).length, playing: tt.playing ?? 0, currency: lib.currency
                };
            }
            let wishlist = null;
            if (wish) {
                const open = wish.rows.filter(r => !r.owned && !r.snoozed_until);
                const hit = open.filter(r => r.gap?.met || (r.trigger_type === "any" && r.discount > 0)).sort((a, b) => b.discount - a.discount);
                const near = open.filter(r => towardTarget(r) !== null).sort((a, b) => gapRank(a) - gapRank(b));
                wishlist = {
                    count: wish.rows.length, currency: wish.currency, atPrice: hit.length, close: near.filter(r => towardTarget(r) >= 75).length,
                    hits: hit.slice(0, 4).map(r => ({ itad_id: r.itad_id, appid: r.appid, title: r.title, price: r.best?.price ?? null, regular: r.regular ?? null, discount: Math.round((r.discount ?? 0) * 100), shop: r.best?.shop ?? null, url: r.best?.url ?? null, low: r.atl !== null && r.best?.price !== undefined && r.best.price <= r.atl + 0.001 })),
                    near: near.slice(0, 4).map(r => ({ itad_id: r.itad_id, title: r.title, price: r.best?.price ?? null, target: targetText(r), pct: towardTarget(r) }))
                };
            }
            const guildIds = (s.guilds ?? []).map(g => g.id).filter(id => !botGuilds || botGuilds(id));
            const soon = calendarEntries(db, s.userId, { from: t, to: t + 14 * 86400_000, guildIds, kinds: ["event", "lfg", "release", "sale"] })
                .slice(0, 4).map(e => ({ kind: e.kind, title: e.title, start: e.start, allDay: Boolean(e.allDay), guild: e.guild_id ? (s.guilds.find(g => g.id === e.guild_id)?.name ?? null) : null }));
            const reminders = db.userReminders(s.userId).filter(r => r.due_at >= t).slice(0, 3).map(r => ({ id: r.id, text: String(r.text ?? "").slice(0, 120), due: r.due_at }));
            return { library, wishlist, soon, reminders };
        }
    };
}
