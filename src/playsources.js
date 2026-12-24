// Where playtests, betas and demos are found, other than a game's own Steam announcements. Each source turns its feed into the same
// small shape, and one merged list goes to the alerts, the server channels and the dashboard page:
//   { id, source, sourceName, game, type, kind, label?, url, date, summary, image, appid?, wishlistOnly? }
// `kind` is one of signup, playtest, demo, alpha, beta (the same words the Alpha Beta Gamer reader uses).
//
// Sources: Alpha Beta Gamer (abgfeed.js), player.gg's playtest list, Playtester's feed, GamerPower's beta and playtest key listings, itch.io's playtest, beta, alpha and demo tags, and Steam's own
// list of new demos. Steam gets dozens of demos a day, so those only count for games someone has on a wishlist (`wishlistOnly`).
// Looked at and left out: BetaBound (gadgets and apps, not games), GamingOnLinux (about one relevant article in thirty), Reddit and
// IndieDB (both refuse bots).
import { createAbgFeed, decodeEntities, normName, sameGame } from "./abgfeed.js";
import { steamArt, safeUrl } from "./render.js";

const UA = "SteamValueChecker/1.0 (+https://steamvaluechecker.com)";
const DAY = 86400_000;
const cdata = s => String(s ?? "").replace(/^\s*<!\[CDATA\[/, "").replace(/\]\]>\s*$/, "");
const tag = (xml, name) => { const m = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i").exec(xml); return m ? cdata(m[1]) : ""; };

/** "Zero King (Beta) Steam Key Giveaway" -> "Zero King"; "STRANDED: The Ashen Relics (Playtest)" -> "STRANDED: The Ashen Relics". */
export function cleanGame(title) {
    const t = decodeEntities(title).replace(/\s+/g, " ").trim();
    const m = /^(.*?)\s*[:\-–—(\[]?\s*\b(?:(?:open|closed|private|public|steam)\s+)?(?:beta|playtest|play\s*test|demo|alpha)\b/i.exec(t);
    const game = (m && m[1].trim().replace(/[:\-–—(\[\s]+$/, "")) || t.replace(/\s*(?:Steam\s+)?Key Giveaway\s*$/i, "");
    return (game || t).slice(0, 100);
}
/** playtest / demo / beta / alpha from the words in a title. */
export function kindFromText(text) {
    const t = String(text ?? "");
    if (/play\s*-?\s*tests?/i.test(t)) return "playtest";
    if (/\balpha\b/i.test(t)) return "alpha";
    if (/\bdemo\b/i.test(t)) return "demo";
    return "beta";
}
/** What a post counts as, for not announcing the same thing twice: a demo, a free weekend, or a test (playtest, sign-up, alpha, beta). */
export const kindGroup = kind => (kind === "demo" ? "demo" : kind === "weekend" ? "weekend" : "test");

export { PLAYTEST_SOURCES, cleanSkipList } from "./playskip.js";

// ---------- GamerPower: https://www.gamerpower.com/api/giveaways?type=beta ----------
export const GAMERPOWER_URL = "https://www.gamerpower.com/api/giveaways?type=beta";
export function parseGamerPower(json, { now = Date.now() } = {}) {
    let list = json;
    if (typeof json === "string") { try { list = JSON.parse(json); } catch { return []; } }
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const x of list) {
        const date = Date.parse(String(x.published_date ?? "").replace(" ", "T") + "Z");
        const url = safeUrl(x.gamerpower_url) ?? safeUrl(x.open_giveaway_url);
        if (!x.title || !url || !Number.isFinite(date)) continue;
        if (String(x.status ?? "Active") !== "Active") continue;
        const end = Date.parse(String(x.end_date ?? "").replace(" ", "T") + "Z");
        if (Number.isFinite(end) && end < now) continue;
        if (!/\b(?:beta|playtest|play\s*test|alpha|demo)\b/i.test(x.title)) continue;
        out.push({ id: `gp:${x.id}`, source: "gamerpower", sourceName: "GamerPower", game: cleanGame(x.title), type: "", kind: kindFromText(x.title), url, date, summary: decodeEntities(String(x.description ?? "")).replace(/\s+/g, " ").trim().slice(0, 300), image: safeUrl(x.image) ?? safeUrl(x.thumbnail) ?? null });
    }
    return out.sort((a, b) => b.date - a.date);
}

// ---------- itch.io: https://itch.io/games/newest/tag-playtest.xml ----------
export const ITCH_URL = "https://itch.io/games/newest/tag-playtest.xml";
// itch.io gives every browse page a feed (add .xml). Playtests, betas and alphas are announced as they are; demos there number in the
// hundreds a day, so they only count for games somebody has on a wishlist, like Steam's.
export const ITCH_FEEDS = [
    { tag: "playtest", kind: "playtest" }, { tag: "beta", kind: "beta" }, { tag: "alpha", kind: "alpha" }, { tag: "demo", kind: "demo", wishlistOnly: true }
];
export const itchFeedUrl = tag => `https://itch.io/games/newest/tag-${tag}.xml`;
export function parseItch(xml, { kind = "playtest" } = {}) {
    const out = [];
    for (const m of String(xml ?? "").matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
        const it = m[1];
        const title = decodeEntities(tag(it, "plainTitle") || tag(it, "title").replace(/\s*\[[^\]]*\]/g, "")).replace(/\s+/g, " ").trim();
        const url = safeUrl(tag(it, "link").trim()), date = Date.parse(tag(it, "createDate") || tag(it, "pubDate"));
        if (!title || !url || !Number.isFinite(date)) continue;
        const desc = decodeEntities(tag(it, "description").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
        out.push({ id: `itch:${tag(it, "guid").trim() || url}`, source: "itch", sourceName: "itch.io", game: cleanGame(title), type: "", kind, url, date, summary: desc.slice(0, 300), image: safeUrl(tag(it, "imageurl")) ?? null });
    }
    return out.sort((a, b) => b.date - a.date);
}

// ---------- Steam's list of new demos ----------
export const STEAM_DEMOS_URL = "https://store.steampowered.com/search/results/?query&start=0&count=100&category1=10&sort_by=Released_DESC&json=1&infinite=1";
export function parseSteamDemos(json) {
    let d = json;
    if (typeof json === "string") { try { d = JSON.parse(json); } catch { return []; } }
    const out = [];
    // The link goes to the full game's page when there is one, so its id is the game's, not the demo's.
    for (const m of String(d?.results_html ?? "").matchAll(/<a href="https:\/\/store\.steampowered\.com\/app\/(\d+)\/[^"]*"[^>]*?data-ds-appid="(\d+)"[\s\S]*?<span class="title">([\s\S]*?)<\/span>[\s\S]*?search_released[^>]*>\s*([^<]*?)\s*</gi)) {
        const [, linkApp, demoApp, rawTitle, released] = m;
        const date = Date.parse(`${released} UTC`);
        const title = decodeEntities(rawTitle).replace(/\s+/g, " ").trim();
        if (!title || !Number.isFinite(date)) continue;
        const fullGame = linkApp !== demoApp;
        const game = title.replace(/\s*[-:–]?\s*\bdemo\b\s*$/i, "").trim() || title;
        out.push({ id: `steamdemo:${demoApp}`, source: "steamdemo", sourceName: "the Steam store", game: game.slice(0, 100), type: "", kind: "demo", label: "Demo", url: `https://store.steampowered.com/app/${linkApp}/`, date, summary: fullGame ? "A free demo is on the Steam store page." : "A free demo is on Steam.", image: steamArt(linkApp), appid: Number(linkApp), wishlistOnly: true });
    }
    return out.sort((a, b) => b.date - a.date);
}

// ---------- Playtester: https://playtester.io/rss.xml ----------
// A site that collects indie alphas, betas, playtests and demos across Steam and the consoles. Titles read "Game - Beta" or "Game - Demo".
export const PLAYTESTER_URL = "https://playtester.io/rss.xml";
// Every feed is capped at the 50 newest, so to see everything the site lists we read the main feed, the demo and playtest feeds, and one feed per genre.
export const PLAYTESTER_FEEDS = ["https://playtester.io/rss/type/demo", "https://playtester.io/rss/type/playtest"];
export const playtesterGenreUrl = slug => `https://playtester.io/rss/category/${encodeURIComponent(slug)}`;
/** The genre slugs the site offers, read from the page that describes its feeds. */
export function parsePlaytesterGenres(html) {
    return [...new Set([...String(html ?? "").matchAll(/\\?"slug\\?":\\?"([a-z0-9-]{1,40})\\?",\\?"name\\?"/g)].map(m => m[1]))];
}
/** Joins the lists by item, keeping every genre tag any of them gave. */
export function mergePlaytester(lists) {
    const by = new Map();
    for (const it of lists.flat()) {
        const have = by.get(it.id);
        if (!have) by.set(it.id, it);
        else if (it.tags?.length > (have.tags?.length ?? 0)) by.set(it.id, { ...have, tags: it.tags });
    }
    return [...by.values()].sort((a, b) => b.date - a.date);
}
export function parsePlaytester(xml) {
    const out = [];
    for (const m of String(xml ?? "").matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
        const it = m[1];
        const raw = decodeEntities(tag(it, "title")).replace(/\s+/g, " ").trim();
        const url = safeUrl(tag(it, "link").trim()), date = Date.parse(tag(it, "pubDate"));
        if (!raw || !url || !Number.isFinite(date)) continue;
        const cut = raw.lastIndexOf(" - "), game = (cut > 0 ? raw.slice(0, cut) : raw).trim().slice(0, 100), type = cut > 0 ? raw.slice(cut + 3).trim() : "";
        // Playtester has two kinds, demo and playtest, and it writes "Beta" in the title of every playtest, so a title that isn't a demo is a playtest.
        const kind = /\bdemo\b/i.test(type || raw) ? "demo" : "playtest";
        const shownType = kind === "demo" ? "Demo" : "Playtest";
        const image = safeUrl(/<media:content[^>]+url="(https:\/\/[^"]+)"/i.exec(it)?.[1] ?? "");
        const summary = decodeEntities(tag(it, "description").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 300);
        // Like Steam's and itch.io's, the demos come by the dozen, so they only count for games someone has on a wishlist.
        const tags = [...it.matchAll(/<category>([\s\S]*?)<\/category>/gi)].map(c => decodeEntities(c[1]).replace(/<!\[CDATA\[|\]\]>/g, "").trim()).filter(Boolean).slice(0, 12);
        out.push({ id: `pt:${tag(it, "guid").trim() || url}`, source: "playtester", sourceName: "Playtester", game, type: shownType, kind, url, date, summary, image, tags, ...(kind === "demo" ? { wishlistOnly: true, label: "Demo" } : {}) });
    }
    return out.sort((a, b) => b.date - a.date);
}

// ---------- player.gg: https://player.gg/playtests?upcoming=1 ----------
// A hand-curated list of playtests with dates, the studio and whether sign-ups are open. The page is built with Astro and hands its list to a
// script as the props of an "island", so there is no feed: we read those props. The format wraps every value as [0, value] (or [1, [..]] for lists).
export const PLAYERGG_URL = "https://player.gg/playtests?upcoming=1";
const unwrapAstro = v => (Array.isArray(v) ? (v[0] === 0 ? unwrapAstro(v[1]) : v[0] === 1 ? v[1].map(unwrapAstro) : v) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unwrapAstro(x)])) : v);
const attrText = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
/** The island that holds the listing, as { items, total, perPage }. Throws when the page no longer has one, so a redesign shows up as a failing source, not as "no playtests". */
export function readPlayerGgPage(html) {
    for (const m of String(html ?? "").matchAll(/<astro-island[^>]*?\sprops="([^"]*)"/g)) {
        if (!m[1].includes("initialItems")) continue;
        let props;
        try { props = unwrapAstro(JSON.parse(attrText(m[1]))); } catch { continue; }
        if (Array.isArray(props.initialItems)) return { items: props.initialItems, total: Number(props.initialTotal) || props.initialItems.length, perPage: Number(props.perPage) || props.initialItems.length };
    }
    throw new Error("player.gg: no playtest list on the page");
}
const shortDate = ms => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
export function parsePlayerGg(items, { now = Date.now() } = {}) {
    const out = [];
    for (const g of items ?? []) {
        const ev = g?.nextEvent, start = Date.parse(ev?.start), end = Date.parse(ev?.end);
        const url = safeUrl(g?.href ? `https://player.gg${g.href}` : "");
        if (!g?.title || !url || g.confidential || !Number.isFinite(start)) continue;
        if (Number.isFinite(end) && end < now) continue;
        const signup = g.status === "waitlist";
        const when = `${shortDate(start)}${Number.isFinite(end) ? ` to ${shortDate(end)}` : ""}`;
        const summary = [`${ev.title ? ev.title + ", " : ""}${when}${g.companies ? `, by ${g.companies}` : ""}.`, String(g.shortDescription ?? "").replace(/\s+/g, " ").trim()].filter(Boolean).join(" ").slice(0, 300);
        const image = safeUrl(g.imageUrl ?? ""), steamApp = /\/steam\/apps\/(\d+)\//.exec(g.imageUrl ?? "")?.[1];
        out.push({ id: `pgg:${g.slug}:${ev.event_id ?? ev.start}`, source: "playergg", sourceName: "player.gg", game: String(g.title).slice(0, 100), type: "", kind: "playtest", label: signup ? "Playtest sign-up" : "Playtest", url,
            date: Math.min(start, now), start, ...(Number.isFinite(end) ? { end } : {}), summary, image, tags: (g.genres ?? []).filter(x => typeof x === "string").slice(0, 12), ...(steamApp ? { appid: Number(steamApp) } : {}) });
    }
    return out.sort((a, b) => b.date - a.date);
}

// ---------- the merge, and the filter against duplicates ----------
/** Lower number wins when two sources list the same thing. Alpha Beta Gamer writes its own excerpt for each post, so it comes first. */
const PRIORITY = { abg: 0, playergg: 1, gamerpower: 2, playtester: 3, itch: 4, steamdemo: 5 };
const SAME_WINDOW = 7 * DAY;

/**
 * One entry per game and kind of announcement. Two items are the same when the game names match (sameGame, so a subtitle or a
 * trailing "Demo" doesn't make a difference), they are in the same group (demo or test) and they are within a week of each other.
 * The one from the higher-priority source stays, ties go to the newest.
 */
export function dedupeItems(items) {
    const ranked = [...items].sort((a, b) => (PRIORITY[a.source ?? "abg"] ?? 9) - (PRIORITY[b.source ?? "abg"] ?? 9) || b.date - a.date);
    const kept = [];
    for (const it of ranked) {
        const g = kindGroup(it.kind);
        const twin = kept.find(k => kindGroup(k.kind) === g && Math.abs(k.date - it.date) <= SAME_WINDOW && sameGame(k.game, it.game));
        if (twin) { if (it.tags?.length && !twin.tags?.length) twin.tags = it.tags; continue; }
        kept.push(it);
    }
    return kept.sort((a, b) => b.date - a.date);
}

/** Keys that remember "this game was announced in this group", for people and servers. A bucket is three weeks; the last two count. */
const BUCKET_MS = 21 * DAY;
export function gameKeys(item, now = Date.now()) {
    const base = `pg:${normName(cleanGame(item.game))}:${kindGroup(item.kind)}`, b = Math.floor(now / BUCKET_MS);
    return { mark: `${base}:${b}`, check: [`${base}:${b}`, `${base}:${b - 1}`] };
}

/** A source that is read on demand, remembered for a while, and still answers from the last good copy when the site is down. */
function cached({ name, ttlMs, load, now }) {
    let cache = null;
    return {
        name,
        async get() {
            if (cache && now() - cache.at < ttlMs) return cache.items;
            try { cache = { at: now(), items: await load() }; }
            catch (err) { if (!cache) throw err; cache.at = now() - ttlMs + 5 * 60_000; }
            return cache.items;
        },
        health: () => (cache ? { at: cache.at, count: cache.items.length } : null)
    };
}

/**
 * Everything in one list: `latest()` has the same shape the Alpha Beta Gamer reader gave, so the checks that used it keep working.
 * A source that fails costs only itself; the merge throws only when every source fails with nothing remembered.
 */
export function createPlaytestSources({ fetchImpl = globalThis.fetch, now = () => Date.now(), abg = null, log = () => {}, ttlMs = 30 * 60_000 } = {}) {
    const get = async (url, as) => {
        const res = await fetchImpl(url, { signal: AbortSignal.timeout(10_000), headers: { "User-Agent": UA, Accept: as === "json" ? "application/json" : "application/xml, text/xml, */*" } });
        if (!res.ok) throw new Error(`${new URL(url).hostname} ${res.status}`);
        return as === "json" ? res.json() : res.text();
    };
    // The per-genre feeds are a lot of requests, so they are read once in a while and the last copy is reused in between.
    let genreCache = { at: 0, items: [] };
    async function playtesterGenres() {
        if (now() - genreCache.at < 6 * 3600_000) return genreCache.items;
        try {
            const slugs = parsePlaytesterGenres(await get("https://playtester.io/rss", "text"));
            const items = [];
            for (let i = 0; i < slugs.length; i += 8) {
                const part = await Promise.allSettled(slugs.slice(i, i + 8).map(async sl => parsePlaytester(await get(playtesterGenreUrl(sl), "text"))));
                for (const r of part) if (r.status === "fulfilled") items.push(...r.value);
            }
            genreCache = { at: now(), items };
        } catch { genreCache.at = now() - 6 * 3600_000 + 15 * 60_000; } // try again in 15 minutes, keep what we have
        return genreCache.items;
    }
    const abgFeed = abg ?? createAbgFeed({ fetchImpl, now, ttlMs });
    const sources = [
        { name: "Alpha Beta Gamer", get: () => abgFeed.latest().then(list => list.map(x => ({ ...x, source: "abg", sourceName: "Alpha Beta Gamer" }))), health: () => null },
        cached({ name: "GamerPower", ttlMs, now, load: async () => parseGamerPower(await get(GAMERPOWER_URL, "json"), { now: now() }) }),
        cached({ name: "itch.io", ttlMs: Math.max(ttlMs, 60 * 60_000), now, load: async () => {
            const lists = await Promise.allSettled(ITCH_FEEDS.map(async f => parseItch(await get(itchFeedUrl(f.tag), "text"), { kind: f.kind }).map(x => (f.wishlistOnly ? { ...x, wishlistOnly: true, label: "Demo" } : x))));
            if (lists.every(r => r.status === "rejected")) throw lists[0].reason; // one tag failing only costs that tag
            return lists.flatMap(r => (r.status === "fulfilled" ? r.value : []));
        } }),
        cached({ name: "Playtester", ttlMs, now, load: async () => {
            const main = parsePlaytester(await get(PLAYTESTER_URL, "text")); // this one has to work
            const extra = await Promise.allSettled(PLAYTESTER_FEEDS.map(async u => parsePlaytester(await get(u, "text"))));
            return mergePlaytester([main, ...extra.map(r => (r.status === "fulfilled" ? r.value : [])), await playtesterGenres()]);
        } }),
        cached({ name: "player.gg", ttlMs: Math.max(ttlMs, 60 * 60_000), now, load: async () => {
            const first = readPlayerGgPage(await get(PLAYERGG_URL, "text"));
            const items = [...first.items];
            // A long list comes in pages; the list is short today, but follow it a few pages in case it grows.
            for (let page = 2; items.length < first.total && page <= 5; page++) {
                try { items.push(...readPlayerGgPage(await get(`${PLAYERGG_URL}&page=${page}`, "text")).items); } catch { break; }
            }
            return parsePlayerGg(items, { now: now() });
        } }),
        cached({ name: "Steam demos", ttlMs, now, load: async () => parseSteamDemos(await get(STEAM_DEMOS_URL, "json")) })
    ];
    const quietLog = new Map(), missed = new Map();
    async function latest() {
        const settled = await Promise.allSettled(sources.map(s => s.get()));
        const items = [];
        let ok = 0, firstErr = null;
        settled.forEach((r, i) => {
            if (r.status === "fulfilled") { ok++; missed.delete(sources[i].name); items.push(...r.value); return; }
            firstErr ??= r.reason;
            // Say what actually went wrong (it used to print just "Error" or "23"), and only once an hour per source,
            // since one flaky site would otherwise fill the log every cycle.
            const name = sources[i].name, e = r.reason;
            const why = e?.name === "TimeoutError" || e?.code === 23 ? "timed out" : (e?.message || e?.code || e?.name || "failed");
            // One miss is normal, these sites are slow or busy now and then. Three in a row is worth a line.
            missed.set(name, (missed.get(name) ?? 0) + 1); if (missed.get(name) < 3) return;
            if (now() - (quietLog.get(name) ?? 0) > 3600_000) { quietLog.set(name, now()); log(`playtest source ${name}: ${String(why).slice(0, 120)}`); }
        });
        if (!ok) throw firstErr ?? new Error("no playtest source answered");
        return dedupeItems(items);
    }
    return { latest, health: () => Object.fromEntries(sources.map(s => [s.name, s.health?.() ?? null])) };
}
