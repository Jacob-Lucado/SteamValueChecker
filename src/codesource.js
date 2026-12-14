import { steamArt } from "./art.js";
// Where limited-time game codes come from, and how a raw entry becomes something we can trust.
// SHiFT codes come from a community list on GitHub (scraped from mentalmars.com); HoYoverse codes come from two public APIs.
// Every field is checked before it is stored.

export const SHIFT_SOURCE = "https://raw.githubusercontent.com/ugoogalizer/autoshift-codes/main/shiftcodes.json";
export const SHIFT_REDEEM_URL = "https://shift.gearboxsoftware.com/rewards";

/**
 * The games a SHiFT code can belong to. The art comes from the game's own Steam page, so a code can never show another game's cover.
 * `match` is tested against the name the feed uses.
 */
export const SHIFT_GAMES = [
    { key: "bl4", title: "Borderlands 4", appid: 1285190, match: /borderlands\s*4/i },
    { key: "bl3", title: "Borderlands 3", appid: 397540, match: /borderlands\s*3/i },
    { key: "wonderlands", title: "Tiny Tina's Wonderlands", appid: 749580, match: /wonderlands/i },
    { key: "blgoty", title: "Borderlands: Game of the Year", appid: 729040, match: /game of the year|goty/i },
    { key: "bltps", title: "Borderlands: The Pre-Sequel", appid: 261640, match: /pre-?sequel/i },
    { key: "bl2", title: "Borderlands 2", appid: 49520, match: /borderlands\s*2/i }
];

/** HoYoverse games. Their lists mark a code as working or not, and carry no end date. There is no official art to link, so the dashboard uses an accent color. */
export const HOYO_GAMES = [
    { key: "genshin", title: "Genshin Impact", color: 0x4fc3b8, artFile: "/img/codes/genshin.jpg", ennead: "genshin", seria: "genshin", redeem: code => `https://genshin.hoyoverse.com/en/gift?code=${encodeURIComponent(code)}` },
    { key: "hsr", title: "Honkai: Star Rail", color: 0x8f7cf0, artFile: "/img/codes/hsr.jpg", ennead: "starrail", seria: "hkrpg", redeem: code => `https://hsr.hoyoverse.com/gift?code=${encodeURIComponent(code)}` },
    { key: "zzz", title: "Zenless Zone Zero", color: 0xf2c200, artFile: "/img/codes/zzz.jpg", ennead: "zenless", seria: "nap", redeem: code => `https://zenless.hoyoverse.com/redemption?code=${encodeURIComponent(code)}` }
].map(g => ({ ...g, provider: "hoyo", note: "Some codes only work on certain servers or regions" }));
SHIFT_GAMES.forEach(g => { g.provider = "shift"; g.color = 0xff9800; });

/**
 * Games whose codes come from community lists on guide sites (no official feed exists). The art is the game's Steam header.
 * `how` is the "How to claim" text on the post. `redeem` is where the button goes; neither site fills the code in for you.
 */
export const COMMUNITY_GAMES = [
    { key: "destiny2", title: "Destiny 2", appid: 1085660, color: 0x4a90e2, emoji: "💠", redeemLabel: "Redeem on Bungie.net", redeemUrl: "https://www.bungie.net/7/en/Codes/Redeem",
      how: "Open Bungie.net with the button below, sign in with the Steam, PlayStation or Xbox account you play on, and paste the code. The reward lands in your Collections tab in game.",
      note: "A code can only be used once per account, and some only work on certain platforms" },
    { key: "warframe", title: "Warframe", appid: 230410, color: 0x2fbf9b, emoji: "🗡️", redeemLabel: "Redeem on Warframe.com", redeemUrl: "https://www.warframe.com/promocode",
      how: "Open Warframe.com with the button below and sign in, or redeem in game at the Orbiter's Market console, Redeem Code, bottom right.",
      note: "Some codes are limited to new accounts or one use per account" },
    // Codes you type in the game itself. The button opens the game's Steam page; "how" says where the box is.
    { key: "deltaforce", title: "Delta Force", appid: 2507950, color: 0x7cb342, emoji: "🪖", redeemLabel: "Redeem on Delta Force site", redeemUrl: "https://www.playdeltaforce.com/en/cdkgarena.html",
      source: "https://www.pcgamesn.com/delta-force/codes",
      how: "Open the Delta Force redemption page with the button below, sign in with the account you play on, and paste the code. Restart the game and the rewards show up." },
    { key: "oncehuman", title: "Once Human", appid: 2139460, color: 0xd4a017, emoji: "🧪", source: "https://www.pcgamesn.com/once-human/codes",
      how: "In game, press F3 (or open Shop Events from the main menu), click Redeem Code at the bottom right and paste it. You need to finish the Eve of Evolution quest first." },
    { key: "wuwa", title: "Wuthering Waves", appid: 3513350, color: 0x5ec8d8, emoji: "🌊", source: "https://www.pockettactics.com/wuthering-waves/codes",
      how: "In game, open the menu, then Settings (bottom right), Other Settings, Redemption Box. Paste one code at a time. You need Union Level 2." },
    { key: "infinitynikki", title: "Infinity Nikki", appid: 3164330, color: 0xf48fb1, emoji: "👗", source: "https://www.pockettactics.com/infinity-nikki/codes",
      how: "After the tutorial, open your Pear-Pal, tap the settings cog, then Other, Redeem Rewards. Paste the code and hit Apply. Codes are case sensitive." },
    { key: "endfield", title: "Arknights: Endfield", appid: 4732690, color: 0xf2d230, emoji: "🛠️", source: "https://www.pockettactics.com/arknights-endfield/codes",
      how: "In game, click the watch icon at the top right, then the settings cog, the Platform & Account tab, and Exchange Code. Rewards go to your in-game mail (it expires after 30 days)." },
    { key: "dna", title: "Duet Night Abyss", appid: 3950020, color: 0xb04a5a, emoji: "🗝️", source: "https://www.pockettactics.com/duet-night-abyss/codes",
      how: "In game, open Settings, go to the Miscellaneous tab and press Consume next to Redemption Code. Paste one code at a time." },
    { key: "afkjourney", title: "AFK Journey", appid: 4195600, color: 0x8bc34a, emoji: "🧭", source: "https://www.pcgamesn.com/afk-journey/codes",
      how: "In game, tap your profile picture, then the gear icon, the Others tab, and Promo Code under Account Services. Codes are case sensitive." },
    { key: "bluearchive", title: "Blue Archive", appid: 3557620, color: 0x4aa3ff, emoji: "📘", source: "https://www.pockettactics.com/blue-archive/codes",
      how: "From the lobby, open the menu at the top right, tap Account, then Coupon, and enter the code." },
    { key: "hi3", title: "Honkai Impact 3rd", appid: 1671200, color: 0xe85d75, emoji: "⚔️", source: "https://hoyo-codes.seria.moe/codes?game=honkai3rd", json: true,
      how: "From the Bridge, open the menu and tap Exchange, then paste the code.",
      note: "Some codes only work on certain servers or regions" }
].map(g => ({ redeemLabel: "Open on Steam", redeemUrl: `https://store.steampowered.com/app/${g.appid}/`, note: "Each code works once per account", ...g, provider: "community" }));
export const ALL_GAMES = [...SHIFT_GAMES, ...HOYO_GAMES, ...COMMUNITY_GAMES];

/** What people pick from: all the Borderlands games are one entry. Keys of the individual games still work everywhere. */
export const GAME_FAMILIES = [
    { key: "borderlands", title: "Borderlands", games: SHIFT_GAMES.map(g => g.key) },
    ...HOYO_GAMES.map(g => ({ key: g.key, title: g.title, games: [g.key] })),
    ...COMMUNITY_GAMES.map(g => ({ key: g.key, title: g.title, games: [g.key] }))
];
/** Turns a list that may hold family keys into individual game keys. Unknown keys are kept so callers can reject them. */
export const expandGames = list => [...new Set((list ?? []).flatMap(k => GAME_FAMILIES.find(f => f.key === k)?.games ?? [k]))];
export const gameByKey = key => ALL_GAMES.find(g => g.key === key) ?? null;
/** The SHiFT game a feed entry's game name belongs to. */
export const gameByName = name => SHIFT_GAMES.find(g => g.match.test(String(name ?? ""))) ?? null;
/** Steam's header for Borderlands; our own copy for the HoYoverse games. `base` is the site address ("" for the dashboard's own pages, null when there is none). */
export const gameArt = (game, base = null) => (game?.appid ? (base === "" ? `/art/header/${game.appid}.jpg` : base ? steamArt(game.appid) : `https://cdn.cloudflare.steamstatic.com/steam/apps/${game.appid}/header.jpg`) : game?.artFile && base !== null && base !== undefined ? `${base}${game.artFile}` : null);
/** Where to redeem one code. HoYoverse links fill the code in for you. */
export const redeemUrlFor = (game, code) => (game?.redeem ? game.redeem(code) : game?.redeemUrl ?? SHIFT_REDEEM_URL);

/** A code with no end date is only trusted while it is fresh. Older ones in the list are almost always dead, so they are ignored. */
export const UNDATED_MAX_AGE_MS = 21 * 86400_000;

const CODE_RE = /^[A-Z0-9]{5}(-[A-Z0-9]{5}){4}$/;
/** "j9r33 ccttc..." or lowercase with stray spaces -> J9R33-CCTTC-... (null when it is not a real SHiFT code). */
export function normalizeCode(raw) {
    const flat = String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (flat.length !== 25) return null;
    const code = flat.match(/.{5}/g).join("-");
    return CODE_RE.test(code) ? code : null;
}

const PLATFORMS = { universal: "All platforms", steam: "Steam", epic: "Epic", xbox: "Xbox", playstation: "PlayStation", nintendo: "Switch", stadia: "Stadia" };
export const platformLabel = p => PLATFORMS[String(p ?? "").trim().toLowerCase()] ?? (String(p ?? "").trim() || "All platforms");

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
/**
 * "Nov 3, 2026", "Sept 29, 2026" -> the end of that day (UTC) in ms. "Unknown", garbage, or a placeholder far in the
 * future (the list uses 2030 and later for codes with no end date) -> null, which means "no end date listed".
 */
export function parseExpiry(raw, now = Date.now()) {
    const m = String(raw ?? "").trim().match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/);
    if (!m) return null;
    const mon = MONTHS[m[1].slice(0, 3).toLowerCase()];
    if (mon === undefined) return null;
    const ms = Date.UTC(Number(m[3]), mon, Number(m[2]), 23, 59, 59);
    if (!Number.isFinite(ms)) return null;
    if (ms > now + 3 * 365 * 86400_000) return null;
    return ms;
}

/** "1 Golden Key2K Japan" -> { reward: "1 Golden Key", note: "2K Japan" }; the feed glues a region note onto some rewards. */
export function cleanReward(raw) {
    let text = String(raw ?? "").replace(/\s+/g, " ").trim();
    let note = null;
    const jp = text.match(/^(.*?[a-z])(2K Japan.*)$/);
    if (jp) { text = jp[1].trim(); note = jp[2].trim(); }
    text = text.replace(/([a-z])([A-Z0-9])/g, "$1, $2").slice(0, 120);
    return { reward: text || "Unknown reward", note };
}

/**
 * One raw entry -> a clean record, or null when it cannot be trusted (bad code, unknown game, already ended).
 * Ended codes are dropped here so they never get posted.
 */
export function cleanEntry(raw, now = Date.now()) {
    if (!raw || typeof raw !== "object") return null;
    if (String(raw.type ?? "shift").toLowerCase() !== "shift") return null;
    const code = normalizeCode(raw.code);
    const game = gameByName(raw.game);
    if (!code || !game) return null;
    const expiresAt = parseExpiry(raw.expires, now);
    if (raw.expired === true || (expiresAt !== null && expiresAt < now)) return null;
    const { reward, note } = cleanReward(raw.reward);
    const seen = Date.parse(raw.archived);
    if (expiresAt === null && Number.isFinite(seen) && seen < now - UNDATED_MAX_AGE_MS) return null;
    const link = typeof raw.link === "string" && /^https:\/\//.test(raw.link) ? raw.link : null;
    return { provider: "shift", key: `shift:${code}`, code, game: game.key, platform: platformLabel(raw.platform), reward, note, expiresAt, sourceUrl: link, seenAt: Number.isFinite(seen) ? seen : now };
}

/** The whole feed -> clean records. Duplicate codes inside the feed collapse to one (the first, which is the newest). */
export function parseShiftFeed(json, now = Date.now()) {
    const lists = Array.isArray(json) ? json : [json];
    const out = new Map();
    for (const block of lists) for (const raw of block?.codes ?? []) {
        const c = cleanEntry(raw, now);
        if (c && !out.has(c.key)) out.set(c.key, c);
    }
    return [...out.values()];
}

export class CodeFeedError extends Error {}

/** Downloads and parses the feed. Throws CodeFeedError so one bad fetch never takes the whole poll cycle down. */
export async function fetchShiftCodes({ fetchImpl = globalThis.fetch, now = Date.now(), url = SHIFT_SOURCE, timeoutMs = 20_000 } = {}) {
    let res;
    try { res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs), headers: { "User-Agent": "SteamValueChecker (Discord bot)" } }); }
    catch (err) { throw new CodeFeedError(`could not reach the code list (${err.name})`); }
    if (!res.ok) throw new CodeFeedError(`the code list answered ${res.status}`);
    let json;
    try { json = await res.json(); } catch { throw new CodeFeedError("the code list was not valid JSON"); }
    const codes = parseShiftFeed(json, now);
    if (!codes.length) throw new CodeFeedError("the code list had no usable codes");
    return codes;
}

// ---------- HoYoverse (Genshin Impact, Honkai: Star Rail, Zenless Zone Zero) ----------

export const HOYO_SOURCES = { ennead: "https://api.ennead.cc/mihoyo", seria: "https://hoyo-codes.seria.moe" };
const HOYO_CODE_RE = /^[A-Z0-9]{5,20}$/;

/** "Primogem ×60", "Stellar Jade x100", "Mora*10000" -> "60 Primogem". Anything else is kept as written. */
export function cleanRewardItem(raw) {
    const text = String(raw ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
    const m = text.match(/^(.*?)\s*[×x*]\s*([\d,]+)$/i);
    return m && m[1] ? `${m[2]} ${m[1]}` : text;
}
/** A list of rewards from either source (an array, or "A*1;B*2", or plain prose) -> one short line. */
export function joinRewards(input) {
    const items = (Array.isArray(input) ? input : String(input ?? "").includes(";") ? String(input).split(";") : [String(input ?? "")]).map(cleanRewardItem).filter(Boolean);
    if (!items.length) return "Free items";
    const text = items.slice(0, 6).join(", ") + (items.length > 6 ? ` and ${items.length - 6} more` : "");
    return text.slice(0, 200);
}
const hoyoCode = raw => { const c = String(raw ?? "").toUpperCase().replace(/\s+/g, ""); return HOYO_CODE_RE.test(c) ? c : null; };

async function getJson(fetchImpl, url, timeoutMs) {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs), headers: { "User-Agent": "SteamValueChecker (Discord bot)" } });
    if (!res.ok) throw new CodeFeedError(`${new URL(url).host} answered ${res.status}`);
    return res.json();
}

/**
 * Working codes for the three HoYoverse games, from two lists that are merged. Returns { codes, complete, errors }.
 * `complete` names the games where both lists answered; only for those is a code that is no longer listed treated as ended.
 */
export async function fetchHoyoCodes({ fetchImpl = globalThis.fetch, now = Date.now(), timeoutMs = 20_000 } = {}) {
    const codes = [], complete = [], errors = [];
    for (const game of HOYO_GAMES) {
        const [a, b] = await Promise.allSettled([
            getJson(fetchImpl, `${HOYO_SOURCES.ennead}/${game.ennead}/codes`, timeoutMs),
            getJson(fetchImpl, `${HOYO_SOURCES.seria}/codes?game=${game.seria}`, timeoutMs)
        ]);
        const found = new Map(); // code -> reward line; the first list's structured rewards win
        if (a.status === "fulfilled") for (const c of Array.isArray(a.value?.active) ? a.value.active : []) { const code = hoyoCode(c?.code); if (code && !found.has(code)) found.set(code, joinRewards(c.rewards)); }
        if (b.status === "fulfilled") for (const c of Array.isArray(b.value?.codes) ? b.value.codes : []) { const code = c?.status === "OK" || c?.status === undefined ? hoyoCode(c?.code) : null; if (code && !found.has(code)) found.set(code, joinRewards(c.rewards)); }
        for (const r of [a, b]) if (r.status === "rejected") errors.push(`${game.title}: ${r.reason?.message ?? r.reason}`);
        for (const [code, reward] of found) codes.push({ provider: "hoyo", key: `hoyo:${game.key}:${code}`, code, game: game.key, platform: "All platforms", reward, note: null, expiresAt: null, sourceUrl: null, seenAt: now });
        if (a.status === "fulfilled" && b.status === "fulfilled" && found.size) complete.push(game.key);
    }
    if (!codes.length && errors.length) throw new CodeFeedError(errors.join("; "));
    return { codes, complete, errors };
}

// ---------- Destiny 2 and Warframe (community lists) ----------

export const COMMUNITY_SOURCES = {
    destiny2: "https://www.ggrecon.com/guides/destiny-2-promo-codes",
    warframe: "https://progameguides.com/warframe/warframe-promo-codes/"
};
const decodeText = t => String(t ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&#8217;|&rsquo;/g, "'").replace(/&#8211;|&ndash;/g, "-").replace(/&#8212;|&mdash;/g, "-").replace(/&quot;|&#8220;|&#8221;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
const tidyReward = r => { const t = decodeText(r).replace(/^(redeem|use|enter|get)( this code)?( for| to get| to unlock)?:?\s*/i, "").replace(/^[-:\u2013\u2014\s]+/, "").trim(); return t ? t[0].toUpperCase() + t.slice(1, 200) : "Free in-game item"; };

const D2_CODE = /^[A-Z0-9]{3}-[A-Z0-9]{3}-[A-Z0-9]{3}$/;
/** The Destiny 2 guide is a two column table: code, then reward. The same code can appear twice with different rewards; the first wins. */
export function parseDestinyCodes(html) {
    const out = new Map();
    for (const row of String(html ?? "").split(/<tr[\s>]/i).slice(1)) {
        const cells = row.split(/<\/t[dh]>/i).map(decodeText).filter(Boolean);
        const code = cells.find(c => D2_CODE.test(c.toUpperCase()))?.toUpperCase();
        if (!code || out.has(code)) continue;
        const reward = cells.find(c => c.toUpperCase() !== code && !D2_CODE.test(c.toUpperCase()));
        out.set(code, tidyReward(reward));
    }
    return out;
}

const WF_CODE = /^[A-Za-z0-9][A-Za-z0-9-]{3,29}$/;
/** The Warframe guide lists "CODE - Redeem for ..." under an Active Codes heading and stops at the Expired one. */
export function parseWarframeCodes(html) {
    const text = String(html ?? "");
    const start = text.search(/>\s*Active\s+(Warframe\s+)?(Promo\s+)?Codes/i);
    if (start < 0) return new Map();
    const rest = text.slice(start + 1);
    const end = rest.slice(20).search(/>\s*(Expired|Old|Inactive)[^<]{0,30}Codes/i);
    const block = end < 0 ? rest : rest.slice(0, end + 20);
    const out = new Map();
    for (const li of block.split(/<li[\s>]/i).slice(1)) {
        const line = decodeText(li.split(/<\/li>/i)[0]);
        const m = /^([A-Za-z0-9-]{4,30})\s+[-:\u2013\u2014]\s+(.+)$/.exec(line);
        if (!m || !WF_CODE.test(m[1])) continue;
        const code = m[1].toUpperCase();
        if (!out.has(code)) out.set(code, tidyReward(m[2]));
    }
    return out;
}

const GUIDE_CODE = /^[A-Za-z0-9][A-Za-z0-9-]{3,29}$/;
/** Guide pages older than this are skipped: their "working" codes are mostly dead by then. */
export const GUIDE_MAX_AGE_MS = 120 * 86400_000;
/** At most this many codes per game, newest first as the page lists them. Some pages keep hundreds. */
export const GUIDE_MAX_CODES = 25;

/**
 * PCGamesN and Pocket Tactics guides. Working codes are a list ("<li><strong>CODE</strong> - reward") or a table
 * (code cell, reward cell), and everything after the "Expired" heading is ignored. Codes keep their case: some games care.
 */
export function parseGuideCodes(html, { now = Date.now(), maxAgeMs = GUIDE_MAX_AGE_MS, max = GUIDE_MAX_CODES } = {}) {
    const text = String(html ?? "");
    const modified = Date.parse(/"dateModified"\s*:\s*"([^"]+)"/.exec(text)?.[1] ?? "");
    if (Number.isFinite(modified) && now - modified > maxAgeMs) throw new CodeFeedError(`the list hasn't been updated since ${new Date(modified).toISOString().slice(0, 10)}`);
    const starts = [text.search(/<li>\s*<strong>/i), text.search(/<tr>\s*<td>\s*<strong>(?!\s*Code\s*<)/i)].filter(i => i >= 0);
    if (!starts.length) return new Map();
    const rest = text.slice(Math.min(...starts));
    const end = rest.search(/<(?:h[2-4]|p|strong)[^>]*>\s*(?:<strong>)?[^<]{0,40}\b(?:Expired|Inactive)\b/i);
    const block = end < 0 ? rest : rest.slice(0, end);
    const out = new Map();
    const add = (rawCode, rawReward) => {
        const code = decodeText(rawCode).replace(/\s+/g, "");
        if (!GUIDE_CODE.test(code) || out.has(code) || out.size >= max) return;
        out.set(code, tidyReward(decodeText(rawReward).replace(/\s*\((?:new|NEW)!?\)\s*$/, "").replace(/^[-:\u2013\u2014\s]+/, "")));
    };
    for (const m of block.matchAll(/<li>\s*<strong>([^<]{3,40})<\/strong>([\s\S]*?)<\/li>/gi)) add(m[1], m[2]);
    for (const m of block.matchAll(/<tr>\s*<td>\s*<strong>([^<]{3,40})<\/strong>[\s\S]*?<\/td>\s*<td>([\s\S]*?)<\/td>/gi)) add(m[1], m[2]);
    return out;
}

/** The HoYoverse code list (JSON), for games the main feeds don't carry, like Honkai Impact 3rd. */
export function parseSeriaCodes(text) {
    const out = new Map();
    let data; try { data = JSON.parse(text); } catch { throw new CodeFeedError("the list wasn't readable"); }
    for (const c of Array.isArray(data?.codes) ? data.codes : []) {
        const code = c?.status === "OK" || c?.status === undefined ? hoyoCode(c?.code) : null;
        if (code && !out.has(code) && out.size < GUIDE_MAX_CODES) out.set(code, c.rewards ? tidyReward(joinRewards(c.rewards)) : "Free in-game items");
    }
    return out;
}

async function getText(fetchImpl, url, timeoutMs) {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs), headers: { "User-Agent": "Mozilla/5.0 (compatible; SteamValueChecker Discord bot)", Accept: "text/html" } });
    if (!res.ok) throw new CodeFeedError(`${new URL(url).host} answered ${res.status}`);
    return res.text();
}

/** Codes for Destiny 2 and Warframe. `complete` lists a game only when its page answered with at least one code. */
export async function fetchCommunityCodes({ fetchImpl = globalThis.fetch, now = Date.now(), timeoutMs = 20_000 } = {}) {
    const codes = [], complete = [], errors = [];
    const parsers = { destiny2: parseDestinyCodes, warframe: parseWarframeCodes };
    const one = async game => {
        const url = game.source ?? COMMUNITY_SOURCES[game.key];
        try {
            const text = await getText(fetchImpl, url, timeoutMs);
            const found = game.json ? parseSeriaCodes(text) : (parsers[game.key] ?? (t => parseGuideCodes(t, { now })))(text);
            if (!found.size) throw new CodeFeedError("the page had no codes I could read");
            for (const [code, reward] of found) codes.push({ provider: "community", key: `community:${game.key}:${code}`, code, game: game.key, platform: "All platforms", reward, note: null, expiresAt: null, sourceUrl: game.json ? null : url, seenAt: now });
            complete.push(game.key);
        } catch (err) { errors.push(`${game.title}: ${err.message ?? err}`); }
    };
    for (let i = 0; i < COMMUNITY_GAMES.length; i += 4) await Promise.all(COMMUNITY_GAMES.slice(i, i + 4).map(one)); // 4 pages at a time
    return { codes, complete, errors };
}

/** Every provider at once. One being down never hides the others. Throws only when nothing at all could be read. */
export async function fetchAllCodes(opts = {}) {
    const [shift, hoyo, community] = await Promise.allSettled([fetchShiftCodes(opts), fetchHoyoCodes(opts), fetchCommunityCodes(opts)]);
    const codes = [], complete = [], errors = [];
    if (shift.status === "fulfilled") codes.push(...shift.value); else errors.push(`SHiFT: ${shift.reason?.message ?? shift.reason}`);
    if (hoyo.status === "fulfilled") { codes.push(...hoyo.value.codes); complete.push(...hoyo.value.complete.map(k => `hoyo:${k}`)); errors.push(...hoyo.value.errors); }
    else errors.push(`HoYoverse: ${hoyo.reason?.message ?? hoyo.reason}`);
    if (community.status === "fulfilled") { codes.push(...community.value.codes); complete.push(...community.value.complete.map(k => `community:${k}`)); errors.push(...community.value.errors); }
    else errors.push(`Community lists: ${community.reason?.message ?? community.reason}`);
    if (!codes.length) throw new CodeFeedError(errors.join("; ") || "no codes");
    return { codes, complete, errors };
}
