// Playtest reminders. The first alert says a test exists; this is the nudge that it is about to start or about to end, so a wishlist
// game's window doesn't slip by. Only sources that know real dates can feed it (today that is player.gg), and only for games on the member's wishlist.
import { sameGame } from "./abgfeed.js";
import { steamArt, safeUrl } from "./render.js";
import { isQuiet } from "./timeutil.js";

export const REMIND_WITHIN_MS = 30 * 3600_000;
const unix = ms => Math.floor(ms / 1000);

export function reminderEmbed(item, phase) {
    const opens = phase === "open", when = opens ? item.start : item.end;
    return {
        color: opens ? 0x57f287 : 0xfaa61a,
        title: `⏰ ${item.game} ${opens ? "playtest opens soon" : "playtest closes soon"}`.slice(0, 250),
        description: `${opens ? "Starts" : "Ends"} <t:${unix(when)}:R> (<t:${unix(when)}:f>).${item.summary ? `\n${item.summary}` : ""}`.slice(0, 600),
        thumbnail: Number.isInteger(item.appid) ? { url: steamArt(item.appid) } : undefined,
        footer: { text: `${item.sourceName ?? "Playtests"} · you get this because it's on your wishlist` }
    };
}

/** "open" for a test that starts within the window, "close" for one that is running and ends within it, else null. */
export function phaseOf(item, now) {
    if (!Number.isFinite(item.start) || !Number.isFinite(item.end)) return null;
    if (item.start > now && item.start - now <= REMIND_WITHIN_MS) return "open";
    if (item.start <= now && item.end > now && item.end - now <= REMIND_WITHIN_MS) return "close";
    return null;
}

export async function runPlaytestReminders({ db, abg, notifier, now = () => Date.now(), log = () => {} }) {
    const stats = { checked: 0, found: 0, delivered: 0, failed: 0, deferred: 0 };
    const users = db.playtestUsers();
    if (!abg || !users.length) return stats;
    let items = [];
    try { items = await abg.latest(); } catch (err) { log(`playtest reminders: lookup failed: ${err.code ?? err.name ?? err.message}`); return stats; }
    const t = now();
    const due = items.map(item => ({ item, phase: phaseOf(item, t) })).filter(x => x.phase);
    if (!due.length) return stats;
    for (const user of users) {
        const id = user.discord_id;
        const skipped = new Set(String(user.playtest_skip ?? "").split(",").filter(Boolean));
        const owned = new Set(db.listLibrary(id).map(l => l.itad_id));
        const list = db.listItems(id).filter(i => i.source !== "watch" && !owned.has(i.itad_id)).slice(0, 200);
        const appids = new Set(list.map(i => i.appid).filter(Number.isInteger));
        stats.checked++;
        const hits = due.filter(({ item, phase }) => !skipped.has(item.source) && !db.hasSeen(id, `ptrem:${phase}:${item.id}`)
            && (list.some(i => sameGame(i.title, item.game)) || (item.appid != null && appids.has(item.appid))));
        if (!hits.length) continue;
        stats.found += hits.length;
        if (isQuiet(user, t)) { stats.deferred += hits.length; continue; }
        const part = hits.slice(0, 4);
        const res = await notifier.deliver(user, { embeds: part.map(h => reminderEmbed(h.item, h.phase)), components: part.length === 1 ? [{ type: 1, components: [{ type: 2, style: 5, label: "Open the page", url: safeUrl(part[0].item.url) }] }] : [] }, "playtest");
        if (!res.ok) { stats.failed += part.length; continue; }
        stats.delivered += part.length;
        for (const h of part) db.markSeen(id, `ptrem:${h.phase}:${h.item.id}`);
        db.logAlert({ discord_id: id, title: `${part[0].item.game}${part.length > 1 ? ` +${part.length - 1} more` : ""}`, kind: "playtest", price: 0, shop: "Playtest reminder", via: res.via });
    }
    return stats;
}
