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

const libraryCard = lib => {
    if (!lib?.rows?.length) return null;
    const tt = lib.totals;
    return {
        games: tt.games, worth: tt.msrp ?? null, paid: tt.paidGames ? tt.paid : null, saved: tt.paidGames ? tt.saved : null, savedPct: tt.paidGames ? Math.round(tt.savedPct) : null,
        unplayed: lib.rows.filter(r => r.status === "backlog" && !r.minutes).length, playing: tt.playing ?? 0, currency: lib.currency
    };
};
const wishCard = wish => {
    const open = wish.rows.filter(r => !r.owned && !r.snoozed_until);
    const hit = open.filter(r => r.gap?.met || (r.trigger_type === "any" && r.discount > 0)).sort((a, b) => b.discount - a.discount);
    const near = open.filter(r => towardTarget(r) !== null).sort((a, b) => gapRank(a) - gapRank(b));
    return {
        count: wish.rows.length, currency: wish.currency, atPrice: hit.length, close: near.filter(r => towardTarget(r) >= 75).length,
        hits: hit.slice(0, 4).map(r => ({ itad_id: r.itad_id, appid: r.appid, title: r.title, price: r.best?.price ?? null, regular: r.regular ?? null, discount: Math.round((r.discount ?? 0) * 100), shop: r.best?.shop ?? null, url: r.best?.url ?? null, low: r.atl !== null && r.best?.price !== undefined && r.best.price <= r.atl + 0.001 })),
        near: near.slice(0, 4).map(r => ({ itad_id: r.itad_id, title: r.title, price: r.best?.price ?? null, target: targetText(r), pct: towardTarget(r) }))
    };
};

const FRESH = 60_000, KEEP = 6 * 3600_000;
/** Pricing a big library takes a while. Someone who was here before gets their last numbers at once, and new ones are worked out behind them. */
export function createParts({ now = Date.now, patience = 3000 } = {}) {
    const parts = new Map();
    return async function part(key, sig, work) {
        let e = parts.get(key); if (e && e.sig !== sig) e = null;
        if (e?.has && now() - e.at < FRESH) return { value: e.value, pending: false };
        if (!e) { e = { sig, has: false, at: 0, value: null, run: null }; parts.delete(key); parts.set(key, e); if (parts.size > 4000) parts.delete(parts.keys().next().value); }
        e.run ??= Promise.resolve().then(work).then(v => { if (v !== null) { e.value = v; e.has = true; e.at = now(); } return v !== null; }, () => false).finally(() => { e.run = null; });
        if (e.has && now() - e.at < KEEP) return { value: e.value, pending: true };
        let timer; const done = await Promise.race([e.run, new Promise(r => { timer = setTimeout(r, patience, null); })]); clearTimeout(timer);
        return { value: e.has ? e.value : null, pending: done === null };
    };
}

export function createHomeRoutes(ctx) {
    const { botGuilds, db, itad, now, session, userRow } = ctx;
    const part = createParts({ now });
    return {
        "GET /api/home": async (req) => {
            const s = session(req);
            const u = userRow(s);
            const t = now();
            // The two slow parts (prices) run side by side; either one failing just leaves its card empty.
            const games = db.countLibrary(s.userId), wished = db.countItems(s.userId), who = Object.entries(u).filter(([k]) => !/_at$|seen/.test(k)).map(([, v]) => v).join("|"), none = { value: null, pending: false };
            const [L, W] = await Promise.all([games ? part(`${s.userId}:lib`, `${who}|${games}`, async () => libraryCard(await libraryView(db, itad, u, { quick: true }))) : none, wished ? part(`${s.userId}:wish`, `${who}|${wished}`, async () => wishCard(await viewRows(db, itad, u, { quick: true }))) : none]);
            const guildIds = (s.guilds ?? []).map(g => g.id).filter(id => !botGuilds || botGuilds(id));
            const soon = calendarEntries(db, s.userId, { from: t, to: t + 14 * 86400_000, guildIds, kinds: ["event", "lfg", "release", "sale"] })
                .slice(0, 4).map(e => ({ kind: e.kind, title: e.title, start: e.start, allDay: Boolean(e.allDay), guild: e.guild_id ? (s.guilds.find(g => g.id === e.guild_id)?.name ?? null) : null }));
            const reminders = db.userReminders(s.userId).filter(r => r.due_at >= t).slice(0, 3).map(r => ({ id: r.id, text: String(r.text ?? "").slice(0, 120), due: r.due_at }));
            return { library: L.value, wishlist: W.value, soon, reminders, pending: L.pending || W.pending, waiting: { library: L.pending && !L.value, wishlist: W.pending && !W.value } };
        }
    };
}
