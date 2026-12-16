// Giveaway logic with no Discord or HTTP code in it. Discord is passed in as `discord`:
//   post(channelId, payload) -> { id }     edit(channelId, messageId, payload)     dm(userId, payload) throws on failure
//   memberOk(guildId, userId) -> boolean (false only when the person has left)    findChannelByName(guildId, name) -> id | null
// Prize keys are encrypted by the vault and wiped when the winner confirms, the giveaway is canceled, or they go unused for too long.

import { randomInt } from "node:crypto";
import { steamArt } from "./art.js";
import { stepsOf } from "./gwpartner.js";
import { isCode, kindInfo } from "./prizes.js";
import { UserError } from "./errors.js";
import { explain } from "./feedhealth.js";
// "403 50001 Missing Access. The bot can't see that channel...": what Discord said and why, for the log.
const whyFailed = e => { const x = explain(e); return `${x.short}. ${x.why}`; };
import { regionCheck, parseRegions } from "./gwregion.js";
import { resolveRegionLink, regionsFromShare } from "./gwregionlink.js";
import { VIDEO_TYPES, MEDIA_MAX_BYTES } from "./gwmedia.js";
import { reportProblem as reportGuildProblem } from "./guildproblems.js";
import { MAX_ACTIVE_GIVEAWAYS } from "./gwstore.js";
import { cleanText, clampInt } from "./gwparse.js";
import { roleIds, roleList, hasAnyRole, hasAllRoles } from "./gwroles.js";
import { buildRoyale, royaleFrame } from "./gwroyale.js";
import { want as wantTwitch, onEvent as onTwitchEvent } from "./twitchevents.js";
import { readBoss, writeBoss, newBoss, withBoss, BOSS_COOLDOWN_MS, BOSS_MAX_ENTRIES, CRIT_CHANCE } from "./gwboss.js";
import { ID, giveawayPayload, winnersPayload, confirmPayload, vouchPayload, proofPayload, leftoverMessage, hostNote, winnerNudge, leftText } from "./gwrender.js";

const CONFIRM_FIRST_MS = 10 * 60_000;
const CONFIRM_REMINDER_MS = 24 * 3600_000;
const MAX_REDRAWS = 3;

const closed = g => g.status !== "active";
const isCrate = v => v === "1" || v === "town";
const cancellable = g => g.status === "active" || g.status === "scheduled";
const MAX_ROUNDS = 12;

/** The prize artwork Steam publishes for an app id. */
export const steamHeader = appid => steamArt(appid);

const artCache = new Map(); // game name -> { at, art }
const ART_TTL_MS = 6 * 3600_000;

/** Fast path: Steam's own store search (one request, no API key, no shared rate limit). Returns an app id or null. */
async function steamSearch(title, fetchFn) {
    const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(title)}&l=english&cc=us`;
    const res = await fetchFn(url, { signal: AbortSignal.timeout(4000), headers: { accept: "application/json" } });
    if (!res.ok) return null;
    const items = (await res.json())?.items ?? [];
    const norm = t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, "");
    const want = norm(title);
    const hit = items.find(i => i?.type === "app" && norm(i.name) === want) ?? items.find(i => i?.type === "app");
    return hit?.id ?? null;
}

/**
 * Picks box art for a game when the host did not provide an image: Steam's store search first (fast), IsThereAnyDeal as the
 * fallback. Results are cached for a few hours so repeat looks, including the dashboard's live preview, cost nothing.
 * Returns { image, thumbnail } or null.
 */
const norm = t => String(t ?? "").toLowerCase().replace(/[™®©]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
/** True when a game is on someone's wishlist, matched by its name the way people usually type it. */
export function onWishlist(db, userId, title) {
    const want = norm(title);
    if (!want) return true;
    return db.listItems(userId).some(it => { const have = norm(it.title); return have === want || (want.length >= 4 && (have.startsWith(want + " ") || want.startsWith(have + " "))); });
}

export async function autoImage(itad, gameTitle, { fetchFn = globalThis.fetch, nowFn = Date.now } = {}) {
    const title = String(gameTitle ?? "").trim().slice(0, 100);
    if (!title) return null;
    const key = title.toLowerCase();
    const hit = artCache.get(key);
    if (hit && nowFn() - hit.at < ART_TTL_MS) return hit.art;
    let art = null;
    try { const appid = fetchFn ? await steamSearch(title, fetchFn) : null; if (appid) art = { image: steamHeader(appid), thumbnail: null }; } catch { /* fall through */ }
    if (!art && itad) {
        try {
            const [found] = await itad.lookupTitles([title]);
            if (found?.id) {
                const info = await itad.getTitle(found.id);
                if (info?.appid) art = { image: steamHeader(info.appid), thumbnail: null };
                else if (info?.image && /^https:\/\//i.test(info.image)) art = { image: info.image, thumbnail: null };
            }
        } catch { /* artwork is optional */ }
    }
    if (artCache.size > 500) artCache.clear();
    if (art) artCache.set(key, { at: nowFn(), art }); // misses are not cached, so a later try can still succeed
    return art;
}

/** A title made from the prize names when the host did not type one. */
export function titleFromKeys(keys) {
    const labels = [...new Set(keys.map(k => k.label).filter(Boolean))];
    if (!labels.length) return "Giveaway";
    return (labels.length === 1 ? labels[0] : `${labels[0]} + ${labels.length - 1} more`).slice(0, 100);
}

/** Weighted random pick without replacement. pool: [{ id, w }]. */
function pickOne(pool, rand) {
    const total = pool.reduce((t, p) => t + p.w, 0);
    let n = rand(total);
    for (let i = 0; i < pool.length; i++) { n -= pool[i].w; if (n < 0) return pool.splice(i, 1)[0]; }
    return pool.pop();
}

const PROOF_WINDOW_MS = 30 * 60_000, PROOF_MAX_BYTES = 10 * 1024 * 1024;
const PROOF_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };

export function createGiveawayService({ db, tickets = null, vault, discord, itad = null, countryLookup = null, multiBannerUrl = null, now = () => Date.now(), rand = max => randomInt(max), log = () => {} }) {
    /**
     * Posts to a channel. The host's video goes along as a file, which needs the Attach Files permission and a file under that
     * server's upload limit; when Discord refuses because of the file, the giveaway still goes out without it.
     */
    async function sendPost(channelId, payload, how = discord.post) {
        try { return { ...(await how(channelId, payload)), videoDropped: false }; }
        catch (e) {
            if (!payload.files?.length) throw e;
            const { files: _files, ...bare } = payload;
            log(`giveaway video not attached in ${channelId}: ${e?.message ?? e}`);
            return { ...(await how(channelId, bare)), videoDropped: true };
        }
    }
    /** The post for a giveaway, with the boss's health bar when it's a boss fight. */
    const payloadOf = (g, keys, count, state) => { const p = giveawayPayload(g, keys, count, state); const b = readBoss(db, g.id); return b ? withBoss(p, b, state) : p; };
    /** The giveaway post, with the host's uploaded video attached when there is one. Edits leave the attachment alone. */
    const postable = (row, keys) => {
        const payload = payloadOf(row, keys, 0, "active");
        const v = db.getVideo(row.id);
        if (v) payload.files = [{ attachment: v.buffer, name: `giveaway.${VIDEO_TYPES[v.type] ?? "mp4"}` }];
        return payload;
    };
    const must = id => {
        const g = db.getGiveaway(Number(id));
        if (!g) throw new UserError("I can't find that giveaway.");
        return g;
    };
    const entryCount = id => db.countEntries(id);

    /** Re-draws the giveaway post and the winners post from the database. Failures (deleted message and so on) are ignored. */
    async function refresh(id) {
        const g = db.getGiveaway(id);
        if (!g) return;
        const keys = db.listKeys(id);
        if (g.message_id) {
            try { await discord.edit(g.channel_id, g.message_id, payloadOf(g, keys, entryCount(id), g.status)); } catch (e) { log(`giveaway edit failed: ${e?.name ?? "error"}`); reportGuildProblem(db, g.guild_id, "giveaway", "update a giveaway post", e); }
        }
        // Copies in other servers and DMs show the same live entry count as the home post.
        if (g.status === "active") {
            for (const m of db.listMirrors(id)) {
                try { await discord.edit(m.channel_id, m.message_id, payloadOf(g, keys, entryCount(id), g.status)); } catch { /* a deleted copy is fine */ }
            }
        }
        if (g.announce_id) {
            try { const wp = winnersPayload(g, keys); await discord.edit(g.channel_id, g.announce_id, { ...wp, content: wp.content ?? "" }); } catch (e) { log(`winners edit failed: ${e?.name ?? "error"}`); reportGuildProblem(db, g.guild_id, "giveaway", "update the winners post", e); }
        }
    }

    // ---------- global giveaways: the same giveaway shown in every server's giveaway channel and in DMs ----------
    const spreads = new Map(); // giveaway id -> { total, sent, failed, done }
    /**
     * Copies a running giveaway's entry post to other servers' channels and to members' DMs. Entries from every copy count toward
     * the same giveaway. Runs in the background (DMs go out slowly); `spreadStatus` shows progress.
     */
    async function spread(id, { channelIds = [], dmUsers = [], labels = new Map(), includeHost = true, delayMs = 1100, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
        const g = must(id);
        if (g.status !== "active") throw new UserError("Only a running giveaway can be sent out.");
        db.markGlobal(g.id);
        const channels = [...new Set(channelIds)].filter(c => c && c !== g.channel_id);
        // The host gets their own copy too, so they can see exactly what everyone else sees.
        const users = [...new Set(dmUsers)].filter(u => u && (includeHost || u !== g.host_id));
        const job = { total: channels.length + users.length, sent: 0, failed: 0, errors: [], done: false };
        const why = (e, what) => { job.failed++; if (job.errors.length < 40) job.errors.push({ what, reason: String(e?.message ?? e ?? "unknown").replace(/\s+/g, " ").slice(0, 140) }); };
        spreads.set(g.id, job);
        (async () => {
            const row = db.getGiveaway(g.id);
            const payload = () => postable(row, db.listKeys(g.id));
            for (const c of channels) {
                try { const m = await sendPost(c, payload()); db.addMirror(g.id, "channel", c, m.id); job.sent++; } catch (e) { why(e, labels.get(c) || "a server channel"); }
                await sleep(Math.min(delayMs, 400));
            }
            for (const u of users) {
                try { const m = await sendPost(u, payload(), discord.dm); if (m?.id && m?.channelId) db.addMirror(g.id, "dm", m.channelId, m.id); job.sent++; } catch (e) { why(e, "a member DM"); }
                await sleep(delayMs);
            }
        })().catch(() => {}).finally(() => { job.done = true; });
        return { total: job.total };
    }
    const spreadStatus = id => spreads.get(Number(id)) ?? null;

    /** When a global giveaway ends: close every copy, and tell each server who won. */
    async function closeMirrors(g, keys, hadWinners) {
        for (const m of db.listMirrors(g.id)) {
            try { await discord.edit(m.channel_id, m.message_id, payloadOf(g, keys, entryCount(g.id), "ended")); } catch { /* a deleted copy is fine */ }
        }
        if (!hadWinners) return;
        for (const m of db.listMirrors(g.id).filter(x => x.kind === "channel")) {
            try { await discord.post(m.channel_id, winnersPayload(g, keys)); } catch { /* ignore */ }
        }
    }

    // ---------- create ----------
    /**
     * Starts a giveaway now or later. `start_in_ms` delays the start; `rounds` with `repeat_ms` makes a weekly-style series:
     * the prizes are split across the rounds, each one starts `repeat_ms` after the last, and all are scheduled up front.
     */
    async function create(input) {
        const rounds = Math.min(MAX_ROUNDS, Math.max(1, Math.trunc(Number(input.rounds)) || 1));
        const first = Math.max(0, Number(input.start_in_ms) || 0);
        if (rounds === 1) return createOne(input, first ? now() + first : null);
        if (!input.repeat_ms || input.repeat_ms < input.duration_ms) throw new UserError("For repeating giveaways, the repeat gap must be at least as long as each giveaway runs.");
        if (input.keys.length < rounds) throw new UserError(`You need at least one prize per round (${rounds} rounds).`);
        const per = Math.ceil(input.keys.length / rounds);
        const ids = [];
        let firstResult = null;
        for (let n = 0; n < rounds; n++) {
            const chunk = input.keys.slice(n * per, (n + 1) * per);
            if (!chunk.length) break;
            const startAt = now() + first + n * input.repeat_ms;
            const r = await createOne({ ...input, keys: chunk, title: `${cleanText(input.title, 80) ?? titleFromKeys(input.keys)} (round ${n + 1} of ${rounds})` }, first || n ? startAt : null);
            ids.push(r.id); firstResult ??= r;
        }
        return { ...firstResult, ids, rounds: ids.length };
    }

    async function createOne(input, startAt = null) {
        if (!input.keys?.length) throw new UserError("Add at least one prize key.");
        const title = cleanText(input.title, 100) ?? titleFromKeys(input.keys);
        if (db.countActiveGiveaways(input.guild_id) >= MAX_ACTIVE_GIVEAWAYS) throw new UserError(`This server already has ${MAX_ACTIVE_GIVEAWAYS} running giveaways. End one first.`);

        const video = input.video ?? null;
        if (video && (!Object.hasOwn(VIDEO_TYPES, video.type) || !video.buffer?.length || video.buffer.length > MEDIA_MAX_BYTES)) throw new UserError("Use an MP4, WebM or MOV video under 10 MB.");
        let image = input.image_url ?? null, thumbnail = input.thumbnail_url ?? null, imageSource = image ? "custom" : "none";
        let gallery = null;
        if (!image && input.auto_image !== false) {
            const given = cleanText(input.game_title, 100);
            const gameKeys = input.keys.filter(k => (k.kind ?? "key") === "key"); // Nitro, money and the like have no box art
            const names = given ? [given] : gameKeys.length ? [...new Set(gameKeys.map(k => k.label))].slice(0, 4) : [];
            const found = (await Promise.all(names.map(n => autoImage(itad, n)))).filter(Boolean).map(a => a.image);
            const unique = [...new Set(found)];
            if (names.length > 1 && unique.length < 2 && multiBannerUrl) { image = multiBannerUrl; imageSource = "auto"; } // one picture can't stand for several games
            else if (unique.length) { image = unique[0]; if (unique.length > 1) gallery = JSON.stringify(unique.slice(1)); imageSource = "auto"; }
        }
        const regionLink = resolveRegionLink(db, input.region_link);
        const g = {
            guild_id: input.guild_id, channel_id: input.channel_id, host_id: input.host_id, title,
            description: cleanText(input.description, 1500), game_title: cleanText(input.game_title, 100),
            image_url: image, thumbnail_url: thumbnail, gallery, color: input.color ?? null, button_label: cleanText(input.button_label, 40),
            ping_role_id: input.ping_role_id ?? db.getCommunity?.(input.guild_id)?.ping_giveaway ?? null, require_role_id: roleList(input.require_role_ids ?? input.require_role_id), bonus_role_id: roleList(input.bonus_role_ids ?? input.bonus_role_id), override_role_id: roleList(input.override_role_ids ?? input.override_role_id), require_all: input.require_all ? 1 : 0,
            bonus_entries: clampInt(input.bonus_entries, 1, 10, 1), min_account_days: clampInt(input.min_account_days, 0, 3650, 0),
            min_member_days: clampInt(input.min_member_days, 0, 3650, 0), claim_hours: clampInt(input.claim_hours, 1, 168, 48),
            regions: parseRegions(input.regions) ?? (regionLink ? regionsFromShare(regionLink.share) : null), region_link: regionLink?.link ?? null, vouch_channel_id: input.vouch_channel_id ?? null, require_boost: input.require_boost ? 1 : 0, require_steam: input.require_steam ? 1 : 0, require_wishlist: cleanText(input.require_wishlist, 100), duration_ms: input.duration_ms,
            is_global: input.is_global ? 1 : 0, host_name: input.host?.host_name ?? null, host_kind: input.host?.host_kind ?? null, host_links: input.host?.host_links ?? null, host_logo: input.host?.host_logo ?? null, steps: input.steps?.length ? JSON.stringify(input.steps) : null,
            status: startAt ? "scheduled" : "active", starts_at: startAt, ends_at: (startAt ?? now()) + input.duration_ms
        };
        if (regionLink) db.extendRegionShare?.(regionLink.share.id, g.ends_at + 3 * 86400_000); // keep the page up for the whole giveaway and the claim window
        const id = db.createGiveaway(g, input.keys.map(k => ({ label: k.label, kind: k.kind ?? "key", enc: vault.encrypt(k.key) })));
        if (video) db.saveVideo(id, video);
        if (input.boss) writeBoss(db, id, newBoss(input.boss.max, input.boss.name, rand));
        if (input.trigger) { db.setMeta?.(`gwtrigger:${id}`, JSON.stringify(input.trigger)); wantTwitch(input.trigger.channel, now()); }
        if (input.crate) db.setMeta?.(`gwcrate:${id}`, input.crate === "town" ? "town" : "1");
        if (startAt) return { id, ends_at: g.ends_at, starts_at: startAt, prizes: input.keys.length, imageSource, scheduled: true };
        let videoDropped = false;
        try {
            const row = db.getGiveaway(id);
            const msg = await sendPost(g.channel_id, postable(row, db.listKeys(id)));
            db.setGiveawayMessage(id, msg.id);
            videoDropped = msg.videoDropped;
        } catch (e) {
            log(`Giveaway post failed in server ${g.guild_id}, channel ${g.channel_id}: ${whyFailed(e)}`);
            db.deleteGiveaway(id); // nothing was announced, so no keys are kept
            const why = ({ 10003: "that channel no longer exists", 50001: "the bot can't see that channel", 50013: "the bot is missing a permission there", 50035: "Discord refused the post" })[e?.code] ?? null;
            const said = String(e?.message ?? e ?? "").replace(/\s+/g, " ").slice(0, 160);
            const err = new UserError(`I could not post in <#${g.channel_id}>${why ? ` (${why})` : ""}${said ? `. Discord said: ${said}` : ""}. Give the bot View Channel, Send Messages, Embed Links and Attach Files there, then try again.`);
            err.postFailed = g.channel_id;
            throw err;
        }
        return { id, ends_at: g.ends_at, prizes: input.keys.length, imageSource, videoDropped };
    }

    // ---------- repost a finished giveaway ----------
    /**
     * Runs an ended (or canceled) giveaway again with the same look and rules. New keys are optional: without them, any prize
     * keys that were never handed out are carried over. opts: { host_id, keys, duration_ms, channel_id }.
     */
    async function repost(id, { host_id, keys = null, duration_ms = null, channel_id = null } = {}) {
        const g = must(id);
        if (!["ended", "cancelled"].includes(g.status)) throw new UserError("That giveaway hasn't finished yet. You can repost it once it's over.");
        let prizes = keys?.length ? keys : null, carried = [];
        if (!prizes) {
            carried = db.listKeys(g.id).filter(k => k.status === "available" && k.has_key)
                .map(k => ({ id: k.id, label: k.label, kind: k.kind, key: vault.decrypt(db.getKeyEnc(k.id)) })).filter(k => k.key);
            prizes = carried.map(({ label, kind, key }) => ({ label, kind, key }));
        }
        if (!prizes.length) throw new UserError("All the old keys were handed out or sent back to you, so add the new key(s) to repost it.");
        const sameGame = !keys?.length || keys.every(k => db.listKeys(g.id).some(o => o.label === k.label));
        let steps = null; try { steps = g.steps ? JSON.parse(g.steps) : null; } catch { /* old data */ }
        const length = duration_ms || g.duration_ms || Math.max(3600_000, (g.ends_at ?? 0) - (g.starts_at ?? g.created_at ?? g.ends_at ?? 0));
        const r = await createOne({
            guild_id: g.guild_id, channel_id: channel_id || g.channel_id, host_id: host_id || g.host_id,
            title: g.title.replace(/\s*\(round \d+ of \d+\)$/, ""), description: g.description, game_title: g.game_title,
            // A different game gets fresh box art; the same game keeps its picture.
            image_url: sameGame ? g.image_url : null, thumbnail_url: g.thumbnail_url, color: g.color, button_label: g.button_label,
            ping_role_id: g.ping_role_id, require_role_id: g.require_role_id, bonus_role_id: g.bonus_role_id, override_role_id: g.override_role_id,
            require_all: g.require_all, bonus_entries: g.bonus_entries, min_account_days: g.min_account_days, min_member_days: g.min_member_days,
            claim_hours: g.claim_hours, regions: g.regions, region_link: g.region_link, vouch_channel_id: g.vouch_channel_id,
            require_boost: g.require_boost, require_steam: g.require_steam, require_wishlist: g.require_wishlist, duration_ms: length,
            host: { host_name: g.host_name, host_kind: g.host_kind, host_links: g.host_links, host_logo: g.host_logo }, steps,
            video: db.getVideo?.(g.id) ?? null, keys: prizes, boss: (b => b ? { max: b.max, name: b.name } : null)(readBoss(db, g.id)), crate: (v => v === "town" ? "town" : v === "1")(db.getMeta?.(`gwcrate:${g.id}`))
        }, null);
        // Carried-over keys now live in the new giveaway, so the old copies are dropped.
        for (const k of carried) db.wipeKey(k.id, "reposted");
        return { ...r, carried: carried.length, from: g.id };
    }

    // ---------- change the entry rules of a running giveaway ----------
    /** patch: { clear, require_role_ids, require_all, override_role_ids, bonus_role_ids, bonus_entries, require_steam }. Only what is given changes. */
    async function updateRules(id, patch) {
        const g = must(id);
        if (closed(g) || g.ends_at <= now()) throw new UserError("That giveaway has ended.");
        if (g.is_global) throw new UserError("Cross-server giveaways can't be changed once they are out in other servers.");
        const next = {};
        if (patch.regions !== undefined) next.regions = parseRegions(patch.regions);
        if (patch.region_link !== undefined) {
            const rl = resolveRegionLink(db, patch.region_link);
            next.region_link = rl?.link ?? null;
            if (rl) {
                db.extendRegionShare?.(rl.share.id, g.ends_at + 3 * 86400_000);
                if (!g.regions && !next.regions) next.regions = regionsFromShare(rl.share);
            }
        }
        if (patch.clear) Object.assign(next, { regions: null, require_role_id: null, require_all: 0, require_steam: 0, override_role_id: null, bonus_role_id: null });
        if (patch.require_role_ids?.length) next.require_role_id = roleList(patch.require_role_ids);
        if (patch.require_all !== undefined) next.require_all = patch.require_all ? 1 : 0;
        if (patch.override_role_ids?.length) next.override_role_id = roleList(patch.override_role_ids);
        if (patch.bonus_role_ids?.length) next.bonus_role_id = roleList(patch.bonus_role_ids);
        if (patch.bonus_entries) next.bonus_entries = clampInt(patch.bonus_entries, 1, 10, 2);
        if (patch.require_steam !== undefined) next.require_steam = patch.require_steam ? 1 : 0;
        if (patch.require_wishlist !== undefined) next.require_wishlist = cleanText(patch.require_wishlist, 100) || null;
        if (patch.clear && patch.require_wishlist === undefined) next.require_wishlist = null;
        db.setGiveawayRules(g.id, next);
        await refresh(g.id);
        return db.getGiveaway(g.id);
    }

    // ---------- enter ----------
    /** who: { userId, roleIds, joinedAt, createdAt }. Pressing the button again leaves the giveaway. */
    // ---------- armed crates: a crate that drops when something happens on the host's Twitch stream ----------
    const TRIGGERS = { raid: "raided the stream", sub: "subscribed", gift: "gifted subs", bits: "cheered" };
    const armed = () => (db.listMetaPrefix?.("gwtrigger:") ?? []).map(r => { try { return { id: Number(r.key.slice(10)), ...JSON.parse(r.value) }; } catch { return null; } }).filter(Boolean);
    /** Keep listening to the chats of streamers who have a crate waiting. */
    const keepListening = () => { for (const a of armed()) wantTwitch(a.channel, now()); };
    function eventMatches(a, e) {
        if (a.type === "raid") return e.type === "raid" && (e.amount ?? 0) >= (a.min || 0);
        if (a.type === "sub") return ["sub", "resub", "gift"].includes(e.type);
        if (a.type === "bits") return e.type === "bits" && (e.amount ?? 0) >= (a.min || 100);
        return false;
    }
    onTwitchEvent((channel, e) => {
        if (e.test) return;
        for (const a of armed()) {
            if (a.channel !== channel || !eventMatches(a, e)) continue;
            db.setMeta?.(`gwtrigger:${a.id}`, ""); // one drop per crate
            (async () => {
                const g = db.getGiveaway(a.id);
                if (!g || g.status !== "scheduled") return;
                if (await launch(g.id)) await announceNew(g, `🚨 **${String(e.name ?? "Someone").slice(0, 40)}** ${TRIGGERS[e.type === "resub" ? "sub" : e.type] ?? "showed up"} and knocked a supply crate loose! First to grab it wins.`);
            })().catch(err => log(`armed crate ${a.id} failed: ${err?.message ?? err}`));
        }
    });

    // ---------- boss fights ----------
    const bossCooldown = new Map(), bossRefresh = new Map();
    /** One press of Attack: a hit (sometimes a crit), an entry for each hit, and the draw the moment the boss goes down. */
    function hitBoss(g, userId) {
        const b = readBoss(db, g.id);
        if (!b || b.hp <= 0) throw new UserError("The boss is already down. The winners are on their way!");
        const k = `${g.id}:${userId}`, t = now(), ready = bossCooldown.get(k) ?? 0;
        if (t < ready) throw new UserError(`You're catching your breath. Attack again <t:${Math.ceil(ready / 1000)}:R>.`);
        if (bossCooldown.size > 5000) bossCooldown.clear();
        bossCooldown.set(k, t + BOSS_COOLDOWN_MS);
        const crit = rand(100) < CRIT_CHANCE, dmg = crit ? 3 : 1;
        b.hp = Math.max(0, b.hp - dmg); b.hits += 1;
        writeBoss(db, g.id, b);
        const before = db.getEntry(g.id, userId)?.entries ?? 0, entries = Math.min(BOSS_MAX_ENTRIES, before + dmg);
        db.addEntry(g.id, userId, entries, db.getEntry(g.id, userId)?.entry_channel ?? null);
        const defeated = b.hp <= 0;
        if (defeated) setTimeout(() => end(g.id, { by: "boss" }).catch(e => log(`boss end failed: ${e?.message}`)), 400);
        else if (t - (bossRefresh.get(g.id) ?? 0) > 4000) { bossRefresh.set(g.id, t); refresh(g.id).catch(() => {}); }
        return { status: "entered", boss: true, name: b.name, hit: dmg, crit, hp: b.hp, max: b.max, entries, defeated, total: entryCount(g.id), steps: stepsOf(g) };
    }
    /** Time ran out with the boss still standing: it gets away, and the keys go back to the host. */
    async function bossEscaped(g, b) {
        db.setGiveawayStatus(g.id, "cancelled");
        db.dropVideo(g.id);
        const unused = await returnUnused(g, ["available", "assigned"], `${b.name} escaped, so nobody won.`);
        await refresh(g.id);
        await announceNew(g, `💨 **${b.name}** escaped with ${b.hp.toLocaleString()} HP left. Nobody gets the loot from **${g.title}** this time.`);
        await dmHost(g, hostNote(g, `${b.name} escaped (${b.hp}/${b.max} HP left after ${b.hits} hits).${unused ? ` ${unused} key${unused === 1 ? " was" : "s were"} sent back to you.` : ""} Try a smaller HP pool next time, or run it again.`), { repost: true });
        return { winners: [], unused, escaped: true };
    }

    async function enter(id, who) {
        const g = must(id);
        if (closed(g) || g.ends_at <= now()) throw new UserError("This giveaway has ended.");
        if (who.userId === g.host_id) throw new UserError("You are hosting this giveaway, so you can't enter it.");
        // A Hometown crate has to be found in the 3D town; the Discord button just points the way.
        if (db.getMeta?.(`gwcrate:${g.id}`) === "town" && who.channelId !== "town") throw new UserError(`This crate is hidden somewhere in your server's Hometown. Go find it and walk right into it to grab it: https://steamvaluechecker.com/town/${g.guild_id}`);
        if (db.getEntry(g.id, who.userId)) {
            if (readBoss(db, g.id)) return hitBoss(g, who.userId);
            if (isCrate(db.getMeta?.(`gwcrate:${g.id}`))) throw new UserError("You already grabbed one. Hang tight, the winners go out the moment it's empty.");
            db.removeEntry(g.id, who.userId);
            return { status: "left", total: entryCount(g.id) };
        }
        // A host can bar someone from every giveaway in their server. Nothing, not even an override role, skips it.
        if (g.guild_id && db.isBlocked?.(g.guild_id, who.userId)) throw new UserError("You can't enter giveaways in this server.");
        // Some servers keep recent winners out so the prizes get spread around.
        const cool = g.guild_id ? Number(db.getGiveawaySettings?.(g.guild_id)?.win_cooldown_days) || 0 : 0;
        if (cool) {
            const won = db.lastWinAt?.(g.guild_id, who.userId);
            if (won && now() - won < cool * 86400_000) {
                const back = Math.floor((won + cool * 86400_000) / 1000);
                throw new UserError(`This server asks winners to sit out for ${cool} day${cool === 1 ? "" : "s"} after a prize. You can enter again <t:${back}:R>.`);
            }
        }
        const have = who.roleIds ?? [];
        // A region lock is about where the prize can be used, so no role skips it.
        if (g.regions) {
            let link = db.getSteamLink(who.userId);
            // A verified account whose country we haven't read yet: ask Steam once, now, and remember the answer.
            if (link?.verified && !link.country && countryLookup) {
                const cc = await countryLookup(link.steamid).catch(() => null);
                if (cc) { db.setSteamCountry?.(who.userId, cc); link = { ...link, country: cc }; }
            }
            const v = regionCheck(g.regions, { steam: link, userRegion: db.getUser?.(who.userId)?.region, strict: Boolean(g.require_steam) });
            if (!v.ok) throw new UserError(v.reason);
        }
        // A wishlist raffle: the game has to be on their wishlist (added here or synced from Steam). Like regions, no role skips it.
        if (g.require_wishlist && !onWishlist(db, who.userId, g.require_wishlist)) {
            throw new UserError(`This is a wishlist raffle: add **${g.require_wishlist}** to your wishlist first, then enter again. Use \`/me wishlist add\`, the Wishlist page, or sync your Steam wishlist.`);
        }
        // Someone with an override role (usually the booster role) skips every entry rule below.
        if (!hasAnyRole(have, g.override_role_id)) {
            if (g.require_boost && !who.boosting) throw new UserError("This giveaway is for server boosters only.");
            // Steam Verified is about the person, not a server role, so it works the same in cross-server giveaways, in DMs and from Twitch chat.
            if (g.require_steam && !db.getSteamLink(who.userId)?.verified) throw new UserError("This giveaway is for Steam Verified members. Sign in through Steam on the dashboard (or use `/me steam verify`), then press Enter again.");
            const need = roleIds(g.require_role_id);
            if (need.length && !(g.require_all ? hasAllRoles(have, need) : hasAnyRole(have, need))) {
                const list = need.map(r => `<@&${r}>`).join(", ");
                throw new UserError(need.length === 1 ? `You need the ${list} role to enter.` : g.require_all ? `You need all of these roles to enter: ${list}` : `You need one of these roles to enter: ${list}`);
            }
            if (g.min_account_days && who.createdAt && (now() - who.createdAt) / 86400_000 < g.min_account_days) throw new UserError(`Your Discord account must be at least ${g.min_account_days} days old to enter.`);
            if (g.min_member_days && who.joinedAt && (now() - who.joinedAt) / 86400_000 < g.min_member_days) throw new UserError(`You need to have been in this server for at least ${g.min_member_days} days to enter.`);
        }
        const entries = hasAnyRole(have, g.bonus_role_id) ? g.bonus_entries : 1;
        db.addEntry(g.id, who.userId, entries, who.channelId ?? null);
        if (readBoss(db, g.id)) { db.addEntry(g.id, who.userId, 0, who.channelId ?? null); return hitBoss(g, who.userId); }
        const out = { status: "entered", entries, total: entryCount(g.id), steps: stepsOf(g), hostName: g.host_name ?? null };
        // Supply crates: the first people to grab one win it outright, so the crate closes as soon as every prize has a taker.
        if (isCrate(db.getMeta?.(`gwcrate:${g.id}`))) {
            out.crate = true;
            if (out.total >= db.listKeys(g.id).length) setTimeout(() => end(g.id, { by: "crate" }).catch(e => log(`crate close failed: ${e?.message}`)), 250);
        }
        return out;
    }

    /** Posts a scheduled giveaway when its time comes. If the channel can't be used it is canceled and the host gets the keys back. */
    async function launch(id) {
        const g = must(id);
        if (g.status !== "scheduled") return false;
        if (!db.startGiveaway(g.id, now() + (g.duration_ms ?? 24 * 3600_000))) return false;
        try {
            const row = db.getGiveaway(g.id);
            const msg = await sendPost(row.channel_id, postable(row, db.listKeys(g.id)));
            db.setGiveawayMessage(g.id, msg.id);
            return true;
        } catch (e) {
            log(`scheduled giveaway ${g.id} could not start in ${g.channel_id}: ${e?.message ?? e}`);
            db.setGiveawayStatus(g.id, "cancelled");
            await returnUnused(g, ["available"], "It could not be posted in the channel (check the bot's permissions there).");
            await dmHost(g, hostNote(g, "A scheduled giveaway could not start because I could not post in its channel. Its keys were returned to you."));
            return false;
        }
    }

    // ---------- drawing ----------
    /** Picks a winner for one prize. Skips people who left, anyone already holding a prize, and anyone who forfeited this giveaway. */
    async function drawOne(g, keyId, taken) {
        const out = new Set([...taken, ...db.excludedFor(keyId)]);
        const pool = db.listEntries(g.id).filter(e => !out.has(e.discord_id)).map(e => ({ id: e.discord_id, w: e.entries }));
        while (pool.length) {
            const p = pickOne(pool, rand);
            if (g.is_global || await discord.memberOk(g.guild_id, p.id) !== false) return p.id; // a global giveaway has entrants from every server and DMs
        }
        return null;
    }

    const claimDeadline = g => now() + g.claim_hours * 3600_000;
    const holders = id => new Set(db.listKeys(id).filter(k => k.winner_id && ["assigned", "delivered", "problem", "confirmed"].includes(k.status)).map(k => k.winner_id));

    async function dmHost(g, payload, { repost = false } = {}) {
        if (!g.host_id || g.host_id === "deleted") return false;
        // The end-of-giveaway note gets a one-tap way to run it again.
        if (repost) payload = { ...payload, components: [{ type: 1, components: [{ type: 2, style: 2, emoji: { name: "🔁" }, label: "Run it again", custom_id: `${ID.repostHost}:${g.id}` }] }] };
        try { await discord.dm(g.host_id, payload); return true; } catch { return false; }
    }

    /** Sends unused prizes back to the host and deletes the bot's copy. If the DM fails the keys are kept for 7 days. */
    async function returnUnused(g, statuses, why) {
        const rows = db.listKeys(g.id).filter(k => statuses.includes(k.status) && k.has_key);
        if (!rows.length) return 0;
        const plain = rows.map(k => ({ label: k.label, kind: k.kind, plain: vault.decrypt(db.getKeyEnc(k.id)), id: k.id })).filter(r => r.plain);
        if (!plain.length) return 0;
        if (!await dmHost(g, leftoverMessage(g, plain, why))) return 0;
        for (const r of plain) db.wipeKey(r.id, "returned");
        return plain.length;
    }

    async function announceNew(g, text, extra = {}) {
        try { await discord.post(g.channel_id, { content: text, allowedMentions: { users: extra.users ?? [] }, components: extra.components }); } catch { /* the channel may be gone */ }
    }

    /**
     * Tells a winner about their prize by DM, with the Claim prize button in it: stage 0 when they are drawn, 1 halfway through the
     * window, 2 near the end. If their DMs are closed it is posted in the giveaway channel with a mention instead.
     */
    async function nudgeWinner(g, k, stage) {
        const key = db.getKey(k.id ?? k.keyId);
        if (!key || key.status !== "assigned" || !key.winner_id) return false;
        const payload = winnerNudge(g, key, { stage, left: (key.deadline ?? now()) - now() });
        let state = "none";
        try { await discord.dm(key.winner_id, payload); state = "dm"; }
        catch {
            // DMs are closed. Try the channel they entered from (in a cross-server giveaway that is a channel in their own server), then the giveaway's own.
            const text = { ...payload, content: `<@${key.winner_id}> ${stage === 0 ? "you won a prize" : "you haven't claimed your prize yet"}.`, allowedMentions: { users: [key.winner_id] } };
            for (const ch of [...new Set([db.entryChannel(g.id, key.winner_id), g.channel_id].filter(Boolean))]) {
                try { await discord.post(ch, text); state = "channel"; break; } catch { /* try the next one */ }
            }
        }
        // Keep the best result: a DM that worked once stays "dm" even if a later reminder had to go to a channel.
        if (stage === 0 || state === "dm" || key.notify_state !== "dm") db.setNotifyState(key.id, state);
        if (stage === 0 && state !== "dm") {
            await dmHost(g, hostNote(g, state === "channel"
                ? `<@${key.winner_id}> won **${key.label}**, but their DMs are closed, so I pinged them in a channel instead. Keep an eye on it, or message them yourself.`
                : `<@${key.winner_id}> won **${key.label}**, but I couldn't reach them: their DMs are closed and I couldn't post in a channel they can see (they may not have finished setting the bot up in their server). Message them directly, or reroll if they don't respond.`));
        }
        return state !== "none";
    }

    /** Ends a giveaway: draws one winner per prize, posts the winners, and tells the host. */
    async function end(id, { by = null } = {}) {
        let g = must(id);
        if (closed(g)) throw new UserError("That giveaway is already over.");
        const boss = readBoss(db, g.id);
        if (boss && boss.hp > 0) return bossEscaped(g, boss);
        db.setGiveawayStatus(g.id, "ended");
        db.dropVideo(g.id); // the post already carries the file
        g = db.getGiveaway(g.id);

        const taken = new Set();
        const won = [];
        for (const k of db.listKeys(g.id)) {
            const winner = await drawOne(g, k.id, taken);
            if (!winner) continue;
            taken.add(winner);
            db.assignKey(k.id, winner, claimDeadline(g));
            won.push({ keyId: k.id, label: k.label, userId: winner });
        }
        const keys = db.listKeys(g.id);
        if (g.message_id) { try { await discord.edit(g.channel_id, g.message_id, payloadOf(g, keys, entryCount(g.id), "ended")); } catch (e) { reportGuildProblem(db, g.guild_id, "giveaway", "mark a giveaway post as ended", e); } }
        const announce = async () => {
            if (won.length) {
                try {
                    const m = await discord.post(g.channel_id, winnersPayload(g, db.listKeys(g.id)));
                    db.setAnnounceMessage(g.id, m.id);
                } catch (e) { log(`Giveaway winners post failed in server ${g.guild_id}, channel ${g.channel_id}: ${whyFailed(e)}`); reportGuildProblem(db, g.guild_id, "giveaway-winners", "announce the giveaway winners", e); }
            } else {
                await announceNew(g, `**${g.title}** ended with no valid entries.`);
            }
            for (const w of won) await nudgeWinner(g, w, 0);
        };
        const entrants = won.length ? db.listEntries(g.id).map(e => e.discord_id) : [];
        if (won.length && db.getMeta?.(`gwshow:${g.guild_id}`) === "royale" && entrants.length >= 3 && !readBoss(db, g.id) && !isCrate(db.getMeta?.(`gwcrate:${g.id}`))) {
            // The show takes about half a minute, so it plays on its own and nobody's command waits for it.
            royaleShow(g, entrants, won.map(w => w.userId)).catch(e => log(`royale show failed: ${e?.message}`)).finally(() => announce().catch(() => {}));
        } else await announce();
        if (g.is_global) await closeMirrors(g, keys, won.length > 0);
        const unused = await returnUnused(g, ["available"], won.length ? "Fewer people entered than there were prizes, so these prizes had no winner." : "Nobody entered.");
        await dmHost(g, hostNote(g, `Ended${by ? "" : " on schedule"}: ${won.length} of ${keys.length} prizes have a winner (${entryCount(g.id)} entries).` +
            (unused ? `\n${unused} unused prize key${unused === 1 ? " was" : "s were"} sent to you in a separate message.` : "") +
            (won.length ? `\nWinners have ${g.claim_hours} hours to press **Claim prize**.` : "")), { repost: true });
        return { winners: won, unused };
    }

    /** Draws again. With a user: that person's prize is taken from them. Without: any prize that has no winner yet. */
    async function reroll(id, { userId = null } = {}) {
        const g = must(id);
        if (g.status !== "ended") throw new UserError("You can only reroll a giveaway that has ended.");
        let targets;
        if (userId) {
            const k = db.keyForWinner(g.id, userId);
            if (!k) throw new UserError("That person did not win a prize in this giveaway.");
            if (k.status === "confirmed") throw new UserError("That winner already redeemed their prize.");
            for (const key of db.listKeys(g.id)) db.excludeFor(key.id, userId);
            db.releaseKey(k.id);
            targets = [k];
        } else {
            targets = db.listKeys(g.id).filter(k => k.status === "available" && k.has_key);
            if (!targets.length) throw new UserError("Every prize already has a winner.");
        }
        const taken = holders(g.id);
        const won = [];
        for (const k of targets) {
            const winner = await drawOne(g, k.id, taken);
            if (!winner) continue;
            taken.add(winner);
            db.assignKey(k.id, winner, claimDeadline(g));
            won.push({ keyId: k.id, label: k.label, userId: winner });
        }
        if (!won.length) throw new UserError("There is nobody else left to draw.");
        await postReplacement(g, won, userId);
        return { winners: won };
    }

    /** Plays the battle royale reveal in the giveaway channel, then hands back so the normal winners post goes out. */
    async function royaleShow(g, entrants, winners) {
        const frames = buildRoyale(entrants, [...new Set(winners)], rand);
        const history = [];
        let msg = null;
        for (const [n, f] of frames.entries()) {
            history.push(...f.log);
            const body = royaleFrame(g, f, history, [...new Set(winners)]);
            if (!msg) msg = await discord.post(g.channel_id, body);
            else await discord.edit(g.channel_id, msg.id, body).catch(() => {});
            if (n < frames.length - 1) await new Promise(r => setTimeout(r, n === 0 ? 3500 : 4200));
        }
    }

    async function postReplacement(g, won, previous) {
        await refresh(g.id);
        const lines = won.map(w => `**${w.label}** → <@${w.userId}>`).join("\n");
        await announceNew(g, `🎉 New winner${won.length > 1 ? "s" : ""} for **${g.title}**${previous ? ` (<@${previous}> did not claim)` : ""}:\n${lines}\nPress **Claim prize** on the winners message above within ${g.claim_hours} hours.`, { users: won.map(w => w.userId) });
        for (const w of won) await nudgeWinner(g, w, 0);
    }

    // ---------- cancel ----------
    async function cancel(id) {
        const g = must(id);
        if (!cancellable(g)) throw new UserError("That giveaway is already over.");
        db.setGiveawayStatus(g.id, "cancelled");
        db.dropVideo(g.id);
        const unused = await returnUnused(g, ["available", "assigned"], "The giveaway was canceled.");
        await refresh(g.id);
        return { unused };
    }

    // ---------- claim, deliver, confirm ----------
    /** Checks that this person won and returns the prize to hand over. Throws UserError with a friendly reason otherwise. */
    function prepareClaim(id, userId) {
        const g = must(id);
        const k = db.keyForWinner(g.id, userId);
        if (!k) throw new UserError("You are not a winner of this giveaway.");
        if (k.status === "confirmed") throw new UserError("You already confirmed this prize. For safety the bot has deleted the key.");
        if (k.status === "problem") throw new UserError("You reported a problem with this key. The host has been told and will send a new one.");
        if (!["assigned", "delivered"].includes(k.status) || !k.has_key) throw new UserError("This prize is no longer available. Contact the host.");
        const plain = vault.decrypt(db.getKeyEnc(k.id));
        if (!plain) throw new UserError("I can't read that key any more. Please contact the host.");
        return { giveaway: g, key: k, plain };
    }

    /** Call after the key reached the winner. `via` is "dm" or "channel". Schedules the "did it work?" follow-up. */
    async function delivered(keyId, via) {
        db.markDelivered(keyId, via, now() + CONFIRM_FIRST_MS);
        const k = db.getKey(keyId);
        await refresh(k.giveaway_id);
        // Money and other prizes are sent by the host, so they are told who is waiting.
        if (!isCode(k.kind)) {
            const g = db.getGiveaway(k.giveaway_id);
            const note = vault.decrypt(db.getKeyEnc(k.id));
            if (g) await dmHost(g, hostNote(g, `<@${k.winner_id}> claimed **${k.label}**. Please send it to them now (message them directly).${note && note !== "-" ? `\nYour note to them: ${note}` : ""}\nThey will be asked to confirm when it arrives.`));
        }
    }

    /** The winner says the key worked. Wipes the key and posts to the vouches channel. */
    async function confirm(keyId, userId) {
        const k = db.getKey(Number(keyId));
        if (!k || k.winner_id !== userId) throw new UserError("This confirmation is not for you.");
        if (k.status === "confirmed") throw new UserError("You already confirmed this one. Thank you!");
        if (!["delivered", "problem"].includes(k.status)) throw new UserError("Press **Claim prize** on the winners message first, then confirm once you have redeemed it.");
        const g = must(k.giveaway_id);
        db.markConfirmed(k.id);
        await refresh(g.id);
        const channelId = await vouchChannel(g);
        db.openProof(k.id, now() + PROOF_WINDOW_MS);
        let vouched = false;
        if (channelId) { try { await discord.post(channelId, vouchPayload(g, k, userId)); vouched = true; } catch (e) { log(`Giveaway vouch post failed in server ${g.guild_id}, channel ${channelId}: ${whyFailed(e)}`); } }
        await dmHost(g, hostNote(g, `<@${userId}> confirmed that **${k.label}** redeemed successfully.${vouched ? "" : "\nI could not post it in a vouches channel. Set one with `/server giveaway setup`."}`));
        return { vouched, proofMinutes: PROOF_WINDOW_MS / 60_000 };
    }

    // Looked up by name only when nothing was chosen, and then remembered for the server so later confirmations don't depend on
    // another round trip to Discord that might hiccup.
    const vouchChannel = async g => {
        const chosen = g.vouch_channel_id || db.getGiveawaySettings(g.guild_id).vouch_channel_id;
        if (chosen) return chosen;
        const found = await discord.findChannelByName(g.guild_id, "vouches");
        if (found) { try { db.setGiveawaySettings(g.guild_id, { vouch_channel_id: found }); } catch { /* still usable this time */ } }
        else log(`no vouches channel found for server ${g.guild_id}`);
        return found;
    };

    // ---------- the hidden vouch command ----------
    const LOOKUP_STATUSES = ["assigned", "delivered", "problem", "confirmed"];
    /** This person's recent wins (never the keys), newest first. */
    const vouchLookup = userId => db.prizesFor(userId).filter(p => LOOKUP_STATUSES.includes(p.status));

    /** Opens the screenshot window again on a prize they already confirmed, so a vouch can get (new) proof. */
    function reopenProof(keyId, userId) {
        const k = db.getKey(Number(keyId));
        if (!k || k.winner_id !== userId) throw new UserError("That prize isn't yours.");
        if (k.status !== "confirmed") throw new UserError("Confirm the prize first, then you can add a screenshot.");
        db.reopenProof(k.id, now() + PROOF_WINDOW_MS);
        return { minutes: PROOF_WINDOW_MS / 60_000 };
    }

    /** A claimed prize still waiting on the winner's "it worked", newest first. */
    const unconfirmedPrize = userId => vouchLookup(userId).find(p => p.status === "delivered") ?? null;

    /** The winner skipped the button and just sent a screenshot. That's a yes: confirm it, post the vouch, then attach the picture. */
    async function confirmWithProof(userId, file) {
        const p = unconfirmedPrize(userId);
        if (!p) return null;
        const r = await confirm(p.id, userId);
        const proof = await addProof(userId, file);
        return { ...r, label: p.label, link: proof.link };
    }


    /** Does this person have a recent confirmation that is still waiting for an optional screenshot? */
    /** Bars a member from a server's giveaways (or lets them back in). Returns "added", "already", "full" or, when unblocking, "removed" / "none". */
    function setBlocked(guildId, userId, on, by = null) {
        if (!userId) throw new UserError("Pick a member.");
        if (on) { const r = db.blockUser(guildId, userId, by, now()); if (r === "added") { for (const g of db.listGiveaways?.(guildId) ?? []) if (!closed(g) && db.getEntry(g.id, userId)) { db.removeEntry(g.id, userId); refresh?.(g.id).catch?.(() => {}); } } return r; }
        return db.unblockUser(guildId, userId) ? "removed" : "none";
    }
    const blockedList = guildId => db.listBlocked(guildId);

    const awaitingProof = userId => Boolean(db.keyAwaitingProof(userId, now()));

    /** A winner's screenshot after confirming. One per prize, only inside the short window, only real image files. */
    async function addProof(userId, { buffer, type, name }) {
        const k = db.keyAwaitingProof(userId, now());
        if (!k) throw new UserError("I'm not waiting for a screenshot from you. You can add one for 30 minutes after you confirm a prize.");
        const ext = PROOF_TYPES[String(type).toLowerCase()];
        if (!ext) throw new UserError("Send a PNG, JPG, WebP or GIF image, or an MP4, WebM or MOV video.");
        if (!buffer?.length || buffer.length > PROOF_MAX_BYTES) throw new UserError("That file is too big. Keep it under 10 MB.");
        const g = must(k.giveaway_id), channelId = (await vouchChannel(g)) || g.channel_id; // no vouches channel: it goes under the giveaway itself
        if (!channelId) throw new UserError("I couldn't find a channel to post it in.");
        const m = await discord.post(channelId, proofPayload(g, k, userId, `proof.${ext}`, buffer, String(type).startsWith("video/"))).catch(() => { throw new UserError("I couldn't post in the vouches channel. Ask the host to check my permissions there."); });
        const link = `https://discord.com/channels/${g.guild_id}/${channelId}/${m.id}`;
        db.setProof(k.id, link);
        await dmHost(g, hostNote(g, `<@${userId}> added proof for **${k.label}**: ${link}`));
        return { link };
    }

    /** The winner says the key did not work. The host is told and can send a replacement. */
    async function reportProblem(keyId, userId) {
        const k = db.getKey(Number(keyId));
        if (!k || k.winner_id !== userId) throw new UserError("This is not for you.");
        if (k.status !== "delivered") throw new UserError("There is nothing to report yet. Press **Claim prize** first.");
        const g = must(k.giveaway_id);
        db.markProblem(k.id);
        await refresh(g.id);
        // Also opens a support ticket (the key itself is never copied into it)
        if (tickets) {
            try { await tickets.open({ userId, guildId: g.guild_id, subject: `Key problem: ${k.label} (giveaway #${g.id})`, body: `The key for ${k.label} did not work. Giveaway #${g.id}.`, giveawayId: g.id }); }
            catch (e) { log(`could not open a ticket for a key problem: ${e?.message}`); }
        }
        const told = await dmHost(g, hostNote(g, `<@${userId}> says ${isCode(k.kind) ? `the key for **${k.label}** did not work.\nSend a new one with the replace command: choose giveaway #${g.id} and the winner.` : `**${k.label}** has not reached them yet. Please check and message them.`}`));
        return { hostTold: told };
    }

    /** Host swaps in a new key for a winner. The winner is told to press Claim prize again. */
    async function replaceKey(id, userId, newKey) {
        const g = must(id);
        const k = db.keyForWinner(g.id, userId);
        if (!k) throw new UserError("That person did not win a prize in this giveaway.");
        if (k.status === "confirmed") throw new UserError("That winner already redeemed their prize.");
        if (!isCode(k.kind)) throw new UserError(`${kindInfo(k.kind).name} prizes have no code to replace. You send those yourself.`);
        const clean = String(newKey ?? "").trim();
        if (!clean || /\s/.test(clean) || clean.length > 200) throw new UserError("Send a single key with no spaces.");
        db.replaceKeyEnc(k.id, vault.encrypt(clean), claimDeadline(g));
        await refresh(g.id);
        let told = true;
        try { await discord.dm(userId, hostNote(g, `The host replaced your key for **${k.label}**. Press **Claim prize** on the winners message to get it.`)); } catch { told = false; }
        if (!told) await announceNew(g, `<@${userId}> your key for **${k.label}** was replaced. Press **Claim prize** on the winners message.`, { users: [userId] });
        return { told };
    }

    // ---------- scheduled work ----------
    async function forfeit(k) {
        const g = db.getGiveaway(k.giveaway_id);
        if (!g) return;
        const previous = k.winner_id;
        for (const key of db.listKeys(g.id)) db.excludeFor(key.id, previous);
        db.bumpRedraw(k.id);
        db.releaseKey(k.id);
        if (k.redraws + 1 >= MAX_REDRAWS) {
            await refresh(g.id);
            await dmHost(g, hostNote(g, `<@${previous}> never claimed **${k.label}**, and it has now been drawn ${MAX_REDRAWS} times without a taker. I've stopped redrawing. The key is still held safely: use the reroll command or the dashboard to pick again, or cancel to get it back.`));
            return;
        }
        const winner = await drawOne(g, k.id, holders(g.id));
        if (!winner) {
            await refresh(g.id);
            await dmHost(g, hostNote(g, `<@${previous}> never claimed **${k.label}** and nobody else is left to draw. The key is still held safely: cancel the giveaway to get it back, or reroll if more people enter.`));
            return;
        }
        db.assignKey(k.id, winner, claimDeadline(g));
        await postReplacement(g, [{ keyId: k.id, label: k.label, userId: winner }], previous);
        await dmHost(g, hostNote(g, `<@${previous}> never claimed **${k.label}** within ${g.claim_hours} hours, so I drew a new winner: <@${winner}>. They have ${g.claim_hours} hours.`));
    }

    async function sendPrompt(k) {
        const g = db.getGiveaway(k.giveaway_id);
        if (!g) return;
        const payload = confirmPayload(g, k, { reminder: k.prompts > 0 });
        try { await discord.dm(k.winner_id, payload); }
        catch {
            // DMs are closed: ask in the giveaway channel instead. Only the winner can use the buttons.
            try { await discord.post(g.channel_id, { ...payload, content: `<@${k.winner_id}> please confirm your prize.`, allowedMentions: { users: [k.winner_id] } }); } catch { /* channel gone */ }
        }
        db.setConfirmAt(k.id, k.prompts === 0 ? now() + CONFIRM_REMINDER_MS : null, k.prompts + 1);
    }

    const HOUR = 3600_000;
    /** Which reminder a waiting prize is due: 1 once half the window is gone (windows of 6 hours or more), 2 in the last quarter (at most the last 6 hours). */
    function reminderDue(k) {
        const total = (k.deadline ?? 0) - (k.assigned_at ?? 0), left = (k.deadline ?? 0) - now();
        if (!(total > 0) || left <= 0) return 0;
        if (k.remind_stage < 2 && left <= Math.min(6 * HOUR, total / 4)) return 2;
        if (k.remind_stage < 1 && total >= 6 * HOUR && left <= total / 2) return 1;
        return 0;
    }

    async function remindIfDue(k) {
        const stage = reminderDue(k);
        if (!stage) return false;
        const g = db.getGiveaway(k.giveaway_id);
        if (!g || g.status === "cancelled") return false;
        db.setRemindStage(k.id, stage);
        await nudgeWinner(g, k, stage);
        if (stage === 2) await dmHost(g, hostNote(g, `<@${k.winner_id}> still hasn't claimed **${k.label}** and has ${leftText(k.deadline - now())} left. I've sent them a last reminder. If they don't claim in time I'll draw someone else and tell you.`));
        return true;
    }

    /** The host (or the owner) nudges a slow winner right now. */
    async function remind(keyId) {
        const k = db.getKey(Number(keyId));
        if (!k || k.status !== "assigned" || !k.winner_id) throw new UserError("That prize isn't waiting on a winner.");
        const g = must(k.giveaway_id);
        const left = (k.deadline ?? now()) - now(), total = (k.deadline ?? 0) - (k.assigned_at ?? 0);
        const ok = await nudgeWinner(g, k, total > 0 && left <= total / 4 ? 2 : 1);
        if (!ok) throw new UserError("I couldn't reach that winner by DM or in the giveaway channel.");
        return { winner: k.winner_id, left };
    }

    /** Run about once a minute. */
    async function tick() {
        const done = { ended: 0, forfeited: 0, prompts: 0, purged: 0, started: 0, reminded: 0 };
        try { keepListening(); } catch { /* listening is best effort */ }
        for (const g of db.dueScheduled(now())) {
            try { if (await launch(g.id)) done.started++; } catch (e) { log(`giveaway start failed: ${e?.name ?? "error"}`); }
        }
        for (const g of db.dueGiveaways(now())) {
            try { await end(g.id); done.ended++; } catch (e) { log(`giveaway end failed: ${e?.name ?? "error"}`); }
        }
        for (const k of db.expiredClaims(now())) {
            try { await forfeit(k); done.forfeited++; } catch (e) { log(`forfeit failed: ${e?.name ?? "error"}`); }
        }
        for (const k of db.pendingClaims({ limit: 500 })) {
            try { if (await remindIfDue(k)) done.reminded++; } catch (e) { log(`claim reminder failed: ${e?.name ?? "error"}`); }
        }
        for (const k of db.duePrompts(now())) {
            try { await sendPrompt(k); done.prompts++; } catch (e) { log(`prompt failed: ${e?.name ?? "error"}`); }
        }
        done.purged = db.purgeKeys() + db.purgeGiveaways();
        return done;
    }

    return { spread, spreadStatus, create, repost, launch, updateRules, enter, end, reroll, cancel, prepareClaim, delivered, confirm, awaitingProof, addProof, vouchLookup, reopenProof, unconfirmedPrize, confirmWithProof, setBlocked, blockedList, reportProblem, replaceKey, remind, tick, refresh };
}
