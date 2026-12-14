// Steam Workshop: follow a mod (or a whole collection, like a server's modpack) and hear about it when it updates.
// Steam's public Workshop API needs no key. Details come back a hundred items at a time.
import { MAX_GUILD_FOLLOWS, MAX_USER_FOLLOWS } from "./workshopstore.js";
import { steamArt } from "./art.js";

const API = "https://api.steampowered.com/ISteamRemoteStorage";
export class WorkshopError extends Error {}

/** A Workshop link (…/filedetails/?id=123) or just the number -> "123". */
export function workshopId(input) {
    const s = String(input ?? "").trim();
    const m = s.match(/[?&]id=(\d{4,20})/) || s.match(/^(\d{4,20})$/) || s.match(/filedetails\/(?:changelog\/)?(\d{4,20})/);
    if (!m) throw new WorkshopError("Paste a Steam Workshop link (it has `?id=` and a number in it) or just the item's number.");
    return m[1];
}
export const pageUrl = id => `https://steamcommunity.com/sharedfiles/filedetails/?id=${id}`;
export const changesUrl = id => `https://steamcommunity.com/sharedfiles/filedetails/changelog/${id}`;

async function post(path, form, fetchImpl) {
    const res = await fetchImpl(`${API}/${path}/v1/`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "SteamValueChecker/1.0 (+workshop updates)" }, body: new URLSearchParams(form).toString(), signal: AbortSignal.timeout?.(20_000) });
    if (!res.ok) throw new WorkshopError(`Steam's Workshop didn't answer (${res.status}). Try again in a bit.`);
    return res.json();
}

/** Details for up to a hundred items: [{ id, ok, title, appId, updated (ms), preview, size }]. */
export async function fetchDetails(ids, { fetchImpl = globalThis.fetch } = {}) {
    const out = [];
    for (let i = 0; i < ids.length; i += 100) {
        const part = ids.slice(i, i + 100), form = { itemcount: String(part.length) };
        part.forEach((id, k) => { form[`publishedfileids[${k}]`] = String(id); });
        const d = await post("GetPublishedFileDetails", form, fetchImpl);
        for (const f of d?.response?.publishedfiledetails ?? []) {
            out.push({ id: String(f.publishedfileid), ok: f.result === 1, title: String(f.title || "Workshop item").slice(0, 200), appId: Number(f.consumer_app_id || f.creator_app_id) || null,
                updated: (Number(f.time_updated) || 0) * 1000, preview: /^https:\/\//.test(f.preview_url ?? "") ? f.preview_url : null, size: Number(f.file_size) || 0 });
        }
    }
    return out;
}

/** The mods inside a collection (or [] when it isn't one). */
export async function fetchChildren(id, { fetchImpl = globalThis.fetch } = {}) {
    const d = await post("GetCollectionDetails", { collectioncount: "1", "publishedfileids[0]": String(id) }, fetchImpl);
    const c = d?.response?.collectiondetails?.[0];
    return c?.result === 1 ? (c.children ?? []).map(x => String(x.publishedfileid)).filter(Boolean) : [];
}

/** Looks the item up, saves it (and a collection's mods), and adds the follow. Returns what was followed. */
export async function followItem({ db, input, discordId = null, guildId = null, channelId = null, addedBy = null, fetchImpl = globalThis.fetch }) {
    const id = workshopId(input);
    const limit = guildId ? MAX_GUILD_FOLLOWS : MAX_USER_FOLLOWS;
    if (db.countWorkshopFollows({ discordId, guildId }) >= limit) throw new WorkshopError(`That's the limit of ${limit} followed items. Unfollow something first.`);
    const [info] = await fetchDetails([id], { fetchImpl });
    if (!info?.ok) throw new WorkshopError("I couldn't find that Workshop item. It may be private, hidden or deleted.");
    const children = await fetchChildren(id, { fetchImpl }).catch(() => []);
    db.saveWorkshopItem({ ...info, isCollection: children.length > 0 });
    if (children.length) {
        db.setWorkshopChildren(id, children);
        for (const c of await fetchDetails(children.slice(0, 400), { fetchImpl })) if (c.ok) db.saveWorkshopItem(c);
    }
    const added = db.followWorkshop({ itemId: id, discordId, guildId, channelId, addedBy });
    return { id, title: info.title, isCollection: children.length > 0, mods: children.length, added, updated: info.updated, preview: info.preview };
}

const decode = t => t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ");

/**
 * The newest entry of an item's change notes page: { at (ms), text }. The entry's id is the update's time in seconds.
 * Returns null when the author left no notes (or Steam's page didn't load).
 */
export function parseChangeNotes(html) {
    const m = /class="[^"]*changeLogCtn[^"]*"[\s\S]*?<p id="(\d+)"[^>]*>([\s\S]*?)<\/p>/.exec(String(html ?? ""));
    if (!m) return null;
    const text = decode(m[2].replace(/<br\s*\/?>/gi, "\n").replace(/<li[^>]*>/gi, "\n• ").replace(/<[^>]+>/g, ""))
        .split("\n").map(l => l.trim()).filter(Boolean).join("\n").trim();
    return text ? { at: Number(m[1]) * 1000, text } : null;
}

export async function fetchChangeNotes(id, { fetchImpl = globalThis.fetch } = {}) {
    try {
        const res = await fetchImpl(changesUrl(id), { headers: { "Accept-Language": "en" }, signal: AbortSignal.timeout(10_000) });
        return res.ok ? parseChangeNotes(await res.text()) : null;
    } catch { return null; }
}

/** Short enough for an embed, cut at a line break when it can be. */
function clip(text, max = 900) {
    if (text.length <= max) return text;
    const cut = text.slice(0, max), nl = cut.lastIndexOf("\n");
    return (nl > max * 0.5 ? cut.slice(0, nl) : cut.replace(/\s+\S*$/, "")) + "\n…";
}

export function updateEmbed(it, via = null, notes = null) {
    const when = it.updated ? `<t:${Math.floor(it.updated / 1000)}:R>` : "just now";
    return {
        embeds: [{ color: 0x1b9aaa, author: { name: "Steam Workshop update" }, title: `🔧 ${it.title} was updated`, url: changesUrl(it.id),
            description: [`Updated ${when}.`, via ? `It's part of **${via.title}**, which you follow.` : null, it.size ? `Size: ${(it.size / 1048576).toFixed(it.size > 104857600 ? 0 : 1)} MB.` : null].filter(Boolean).join("\n"),
            ...(notes ? { fields: [{ name: "What the author says changed", value: clip(notes.text) }] } : {}),
            ...(it.preview ? { thumbnail: { url: it.preview } } : {}), footer: { text: "Steam Value Checker · /games workshop" } }],
        components: [{ type: 1, components: [{ type: 2, style: 5, label: "What changed", url: changesUrl(it.id) }, { type: 2, style: 5, label: "Workshop page", url: pageUrl(it.id) }] }],
        allowed_mentions: { parse: [] }
    };
}

/**
 * The check: re-read every followed item, and tell its followers about anything newer than last time.
 * The first look at an item only records it, so following something never sends an old update.
 */
export async function pollWorkshop({ db, discord, fetchImpl = globalThis.fetch, log = () => {} }) {
    const ids = db.watchedWorkshopIds();
    if (!ids.length) return { checked: 0, updated: 0, sent: 0 };
    const fresh = await fetchDetails(ids, { fetchImpl });
    let updated = 0, sent = 0;
    for (const f of fresh) {
        if (!f.ok) continue;
        const was = db.workshopItem(f.id);
        db.saveWorkshopItem({ ...f, isCollection: Boolean(was?.is_collection) });
        if (!was || !was.updated || f.updated <= was.updated) continue;
        updated++;
        // a collection's own page changing (a mod added or removed) refreshes its list instead of pinging anyone
        if (was.is_collection) { db.setWorkshopChildren(f.id, await fetchChildren(f.id, { fetchImpl }).catch(() => db.workshopChildren(f.id))); continue; }
        const told = new Set();
        // The author's note for this update, if they wrote one (an entry from within an hour of the update time).
        let notes = await fetchChangeNotes(f.id, { fetchImpl });
        if (notes && Math.abs(notes.at - f.updated) > 3600_000) notes = null;
        for (const a of db.workshopAudience(f.id)) {
            const key = a.guild_id ? `g${a.guild_id}` : `u${a.discord_id}`;
            if (told.has(key)) continue; told.add(key);
            const payload = updateEmbed(f, a.via ? db.workshopItem(a.via) : null, notes);
            try {
                if (a.guild_id && a.channel_id) await discord.sendChannel(a.channel_id, payload);
                else if (a.discord_id) await discord.sendDm(a.discord_id, payload);
                sent++;
            } catch (e) { log(`couldn't post an update for ${f.id} to ${key}: ${String(e?.message ?? e).slice(0, 80)}`); }
        }
    }
    return { checked: fresh.length, updated, sent };
}

export const followView = f => ({ id: f.item_id, title: f.title ?? "Workshop item", preview: f.preview ?? null, updated: f.updated ?? 0, collection: Boolean(f.is_collection),
    channelId: f.channel_id ?? null, url: pageUrl(f.item_id), changes: changesUrl(f.item_id) });

// ----- the member's own games that have a Workshop -----
const WORKSHOP_CATEGORY = 30; // Steam's "Steam Workshop" store feature
const FLAG_TTL_MS = 30 * 86400_000;

/** Asks Steam's store which of these apps have a Workshop, 100 at a time. Returns appid -> true/false for the ones it answered. */
export async function fetchWorkshopFlags(appids, { fetchImpl = globalThis.fetch } = {}) {
    const out = new Map();
    for (let i = 0; i < appids.length; i += 100) {
        const ids = appids.slice(i, i + 100);
        const input = { ids: ids.map(appid => ({ appid })), context: { language: "english", country_code: "US" }, data_request: { include_basic_info: true } };
        const res = await fetchImpl(`https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`, { signal: AbortSignal.timeout(15_000) });
        if (res.status === 429) break; // keep what we have; the rest gets asked next time
        if (!res.ok) throw new WorkshopError(`Steam's store answered with HTTP ${res.status}.`);
        const items = (await res.json())?.response?.store_items ?? [];
        for (const it of items) {
            const id = Number(it?.appid ?? it?.id);
            if (!Number.isInteger(id)) continue;
            // An app Steam doesn't sell any more comes back without data; it gets "no" so it isn't asked about every time.
            out.set(id, (it?.categories?.feature_categoryids ?? []).includes(WORKSHOP_CATEGORY));
        }
    }
    return out;
}

export const workshopUrls = (appid, steamid = null) => ({
    workshop: `https://steamcommunity.com/app/${appid}/workshop/`,
    trending: `https://steamcommunity.com/workshop/browse/?appid=${appid}&browsesort=trend&section=readytouseitems&actualsort=trend&days=7`,
    subscribed: steamid ? `https://steamcommunity.com/profiles/${steamid}/myworkshopfiles/?appid=${appid}&browsefilter=mysubscriptions` : null
});

/**
 * The member's Steam games that have a Workshop, most played first, with links and how many of their follows are for each.
 * Looks up at most `maxLookups` unknown games per call (cached for everyone for 30 days), so a huge library fills in over a few visits.
 */
export async function workshopGamesFor({ db, userId, fetchImpl = globalThis.fetch, maxLookups = 1000 }) {
    const lib = db.libraryApps(userId);
    if (!lib.length) return { synced: false, games: [], pending: 0 };
    const flags = db.workshopFlags(lib.map(g => g.appid), FLAG_TTL_MS);
    const unknown = lib.map(g => g.appid).filter(id => !flags.has(id));
    if (unknown.length) {
        try {
            const got = await fetchWorkshopFlags(unknown.slice(0, maxLookups), { fetchImpl });
            for (const [id, has] of got) { db.saveWorkshopFlag(id, has); flags.set(id, has); }
        } catch { /* show what's known; the rest is asked about next time */ }
    }
    const steamid = db.getSteamLink(userId)?.steamid ?? null;
    const follows = new Map();
    for (const f of db.userWorkshopFollows(userId)) if (f.app_id) follows.set(f.app_id, (follows.get(f.app_id) ?? 0) + 1);
    const games = lib.filter(g => flags.get(g.appid)).map(g => ({ appid: g.appid, title: g.title, hours: Math.round((g.minutes ?? 0) / 6) / 10, lastPlayed: g.last_played ?? null,
        art: steamArt(g.appid), follows: follows.get(g.appid) ?? 0, ...workshopUrls(g.appid, steamid) }));
    return { synced: true, games, pending: lib.filter(g => !flags.has(g.appid)).length };
}
