// Stream overlays for OBS that a streamer builds on the dashboard: a goal bar, server stats and a timer.
// Each one has its own private link and its own look. The link only ever shows what the streamer chose to put on screen.
import { randomBytes } from "node:crypto";
import { upcomingSales } from "./salescal.js";

export const OVERLAY_KINDS = ["goal", "stats", "timer", "alerts", "sale", "scene", "board", "playing", "poll", "free", "deals", "price", "requests", "history", "topsongs", "chat", "socials", "counter", "ticker", "emotes", "hype", "chatvote", "screen", "wheel", "welcome", "topchat", "clock", "uptime", "twalerts", "subathon", "effects", "focus", "songvote", "boss", "hometown"];
export const SCENE_MAX_ITEMS = 8;
export const SCENE_KINDS = ["goal", "stats", "timer", "sale", "board", "playing", "free", "deals", "requests", "history", "topsongs", "socials", "counter", "clock", "uptime", "subathon", "focus"]; // what a scene may rotate through (alerts need their own live feed)
export const OVERLAY_THEMES = ["classic", "glass", "neon", "gradient", "retro", "minimal", "steam", "cyber", "sunset"];
export const OVERLAY_FONTS = ["Inter", "System", "Georgia", "Mono"];
export const SOCIALS = ["twitch", "youtube", "x", "tiktok", "instagram", "discord", "kick", "bluesky", "website"];
export const MAX_OVERLAYS = 12;
export const MAX_SUPPORTER_OVERLAYS = 24;

export const streamOverlaySchema = `
CREATE TABLE IF NOT EXISTS stream_overlays (
    token    TEXT PRIMARY KEY,
    user_id  TEXT NOT NULL,
    kind     TEXT NOT NULL,
    name     TEXT NOT NULL,
    guild_id TEXT,
    config   TEXT NOT NULL DEFAULT '{}',
    value    REAL NOT NULL DEFAULT 0,
    created  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS stream_overlays_user ON stream_overlays (user_id);
`;

const hex = (v, d) => (/^#[0-9a-fA-F]{6}$/.test(String(v ?? "")) ? String(v).toLowerCase() : d);
const num = (v, d, lo, hi) => { const n = Number(v); return Number.isFinite(n) && v !== "" && v !== null && v !== undefined ? Math.max(lo, Math.min(hi, n)) : d; };
const text = (v, d, max) => { const s = String(v ?? "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max); return s || d; };
const flag = (v, d) => (v === undefined || v === null ? d : v === true || v === 1 || v === "1" || v === "true");
const pick = (v, list, d) => (list.includes(v) ? v : d);

const LOOK_DEFAULTS = { accent: "#5865f2", text: "#ffffff", muted: "#94a3b8", bg: "#0b0e14", border: "#1e2638", bgOpacity: 85, font: "Inter", radius: 16, padding: 20, scale: 1, showBorder: true, shadow: true, refresh: 10 };

/** Turns whatever the browser sent into a safe, complete settings object for that kind. Unknown fields are dropped. */
export function cleanConfig(kind, input = {}) {
    const c = input && typeof input === "object" ? input : {};
    const look = {
        accent: hex(c.accent, LOOK_DEFAULTS.accent), text: hex(c.text, LOOK_DEFAULTS.text), muted: hex(c.muted, LOOK_DEFAULTS.muted), bg: hex(c.bg, LOOK_DEFAULTS.bg), border: hex(c.border, LOOK_DEFAULTS.border),
        bgOpacity: num(c.bgOpacity, LOOK_DEFAULTS.bgOpacity, 0, 100), font: pick(c.font, OVERLAY_FONTS, LOOK_DEFAULTS.font), radius: num(c.radius, LOOK_DEFAULTS.radius, 0, 40),
        padding: num(c.padding, LOOK_DEFAULTS.padding, 4, 48), scale: num(c.scale, LOOK_DEFAULTS.scale, 0.5, 3), showBorder: flag(c.showBorder, true), shadow: flag(c.shadow, true), refresh: num(c.refresh, LOOK_DEFAULTS.refresh, 5, 120), theme: pick(c.theme, OVERLAY_THEMES, "classic")
    };
    if (kind === "goal") return { ...look, label: text(c.label, "Goal", 40), target: Math.round(num(c.target, 100, 1, 1_000_000_000)), source: pick(c.source, ["manual", "members", "boosts", "twsubs", "twbits"], "manual"), channel: /^[a-z0-9_]{3,25}$/.test(String(c.channel ?? "").toLowerCase().replace(/^@/, "")) ? String(c.channel).toLowerCase().replace(/^@/, "") : "", celebrate: flag(c.celebrate, true), unit: text(c.unit, "", 12), showPercent: flag(c.showPercent, true), doneText: text(c.doneText, "Goal reached!", 40) };
    if (kind === "stats") return { ...look, label: text(c.label, "", 40), showMembers: flag(c.showMembers, true), showBoosts: flag(c.showBoosts, true), membersLabel: text(c.membersLabel, "Members", 20), boostsLabel: text(c.boostsLabel, "Boosts", 20) };
    if (kind === "timer") return { ...look, label: text(c.label, "Starting soon", 40), mode: pick(c.mode, ["countdown", "countup"], "countdown"), at: Math.round(num(c.at, 0, 0, 4_102_444_800_000)), endText: text(c.endText, "We're live!", 40) };
    if (kind === "alerts") return { ...look, refresh: num(c.refresh, 5, 5, 60), showJoins: flag(c.showJoins, true), showBoosts: flag(c.showBoosts, true), showLevels: flag(c.showLevels, false), sound: pick(c.sound, ["off", "chime", "pop", "coin", "fanfare"], "off"), volume: Math.round(num(c.volume, 60, 0, 100)), levelText: text(c.levelText, "{name} reached level {count}!", 60), showNames: flag(c.showNames, true), hold: num(c.hold, 6, 3, 20), joinText: text(c.joinText, "Welcome {name}! We're at {count}", 60), boostText: text(c.boostText, "{name} boosted the server! {count} boosts", 60), position: pick(c.position, ["top", "bottom"], "top") };
    if (kind === "sale") return { ...look, label: text(c.label, "", 40), includeFests: flag(c.includeFests, false), showDate: flag(c.showDate, true), endText: text(c.endText, "The sale is on!", 40) };
    // Streamify: the streamer's own music app reports what's playing and the request queue
    if (kind === "song") return { ...look, label: text(c.label, "Now playing", 40), showArt: flag(c.showArt, true), showRequester: flag(c.showRequester, true), showNext: flag(c.showNext, false), hideIdle: flag(c.hideIdle, true) };
    if (kind === "requests") return { ...look, label: text(c.label, "Song requests", 40), limit: Math.round(num(c.limit, 5, 3, 10)), showRequester: flag(c.showRequester, true) };
    if (kind === "history") return { ...look, label: text(c.label, "Recently played", 40), limit: Math.round(num(c.limit, 5, 3, 10)), showRequester: flag(c.showRequester, true), showArt: flag(c.showArt, true), showTime: flag(c.showTime, true) };
    if (kind === "topsongs") return { ...look, label: text(c.label, "", 40), limit: Math.round(num(c.limit, 5, 3, 10)), range: pick(c.range, ["stream", "week", "month"], "stream"), what: pick(c.what, ["songs", "artists", "requesters"], "songs"), showCount: flag(c.showCount, true) };
    if (kind === "chat") return { ...look, refresh: 120, channel: /^[a-z0-9_]{3,25}$/.test(String(c.channel ?? "").toLowerCase().replace(/^@/, "")) ? String(c.channel).toLowerCase().replace(/^@/, "") : "", limit: Math.round(num(c.limit, 12, 3, 30)), fade: Math.round(num(c.fade, 0, 0, 300)), hideCommands: flag(c.hideCommands, true), hideBots: text(c.hideBots, "nightbot, streamelements, moobot, fossabot, streamlabs, wizebot", 200), showBadges: flag(c.showBadges, true), showEmotes: flag(c.showEmotes, true), nameColors: flag(c.nameColors, true), bubbles: flag(c.bubbles, false) };
    const channel = /^[a-z0-9_]{3,25}$/.test(String(c.channel ?? "").toLowerCase().replace(/^@/, "")) ? String(c.channel).toLowerCase().replace(/^@/, "") : "";
    if (kind === "emotes") return { ...look, refresh: 120, channel, size: Math.round(num(c.size, 56, 24, 112)), max: Math.round(num(c.max, 40, 10, 80)), duration: Math.round(num(c.duration, 5, 2, 12)), style: pick(c.style, ["rain", "rise", "bounce"], "rain"), emoji: flag(c.emoji, true) };
    if (kind === "hype") return { ...look, refresh: 120, channel, label: text(c.label, "Hype meter", 40), window: Math.round(num(c.window, 60, 30, 300)), goal: Math.round(num(c.goal, 60, 5, 2000)), showRate: flag(c.showRate, true), celebrate: flag(c.celebrate, true) };
    if (kind === "chatvote") return { ...look, refresh: 5, channel, question: text(c.question, "", 120), options: (Array.isArray(c.options) ? c.options : []).slice(0, 6).map(x => text(x, "", 60)).filter(Boolean), open: flag(c.open, true), started: Math.round(num(c.started, 0, 0, 4_102_444_800_000)), showPercent: flag(c.showPercent, true), ctl: /^[A-Za-z0-9]{20}$/.test(String(c.ctl ?? "")) ? String(c.ctl) : "" };
    if (kind === "screen") return { ...look, refresh: 15, preset: pick(c.preset, ["starting", "brb", "ending"], "starting"), kicker: text(c.kicker, "", 40), title: text(c.title, "", 60), subtitle: text(c.subtitle, "", 120), footer: text(c.footer, "", 120), at: Math.round(num(c.at, 0, 0, 4_102_444_800_000)), endText: text(c.endText, "", 40), bg: pick(c.bg, ["aurora", "stars", "waves", "grid"], "aurora"), accent2: hex(c.accent2, "#7c6cff"), showSong: flag(c.showSong, true), ctl: /^[A-Za-z0-9]{20}$/.test(String(c.ctl ?? "")) ? String(c.ctl) : "" };
    if (kind === "wheel") return { ...look, refresh: 3, channel, mode: pick(c.mode, ["chat", "list"], "chat"), keyword: /^!?[a-z0-9]{1,20}$/i.test(String(c.keyword ?? "")) ? (String(c.keyword).startsWith("!") ? String(c.keyword) : "!" + c.keyword).toLowerCase() : "!join", options: (Array.isArray(c.options) ? c.options : []).slice(0, 40).map(x => text(x, "", 40)).filter(Boolean), title: text(c.title, "", 60), spinAt: Math.round(num(c.spinAt, 0, 0, 4_102_444_800_000)), seed: Math.round(num(c.seed, 0, 0, 2_000_000_000)), resetAt: Math.round(num(c.resetAt, 0, 0, 4_102_444_800_000)), removeWinner: flag(c.removeWinner, true), ctl: /^[A-Za-z0-9]{20}$/.test(String(c.ctl ?? "")) ? String(c.ctl) : "" };
    if (kind === "welcome") return { ...look, refresh: 120, channel, text: text(c.text, "Welcome {name}!", 80), hold: Math.round(num(c.hold, 4, 2, 15)), position: pick(c.position, ["top", "bottom"], "top"), sound: pick(c.sound, ["off", "chime", "pop", "coin", "fanfare"], "pop"), volume: Math.round(num(c.volume, 50, 0, 100)), hideBots: text(c.hideBots, "nightbot, streamelements, moobot, fossabot, streamlabs, wizebot", 200) };
    if (kind === "topchat") return { ...look, refresh: 120, channel, label: text(c.label, "Top chatters", 40), limit: Math.round(num(c.limit, 5, 3, 10)), hideCommands: flag(c.hideCommands, true), hideBots: text(c.hideBots, "nightbot, streamelements, moobot, fossabot, streamlabs, wizebot", 200) };
    if (kind === "twalerts") return { ...look, refresh: 4, channel, showSubs: flag(c.showSubs, true), showGifts: flag(c.showGifts, true), showRaids: flag(c.showRaids, true), showBits: flag(c.showBits, true), minBits: Math.round(num(c.minBits, 1, 1, 100000)), showMessage: flag(c.showMessage, true),
        subText: text(c.subText, "{name} just subscribed!", 80), resubText: text(c.resubText, "{name} resubscribed for {months} months!", 80), giftText: text(c.giftText, "{name} gifted {amount} subs!", 80), raidText: text(c.raidText, "{name} is raiding with {amount} viewers!", 80), bitsText: text(c.bitsText, "{name} cheered {amount} bits!", 80),
        hold: Math.round(num(c.hold, 6, 3, 20)), position: pick(c.position, ["top", "center", "bottom"], "top"), sound: pick(c.sound, ["off", "chime", "pop", "coin", "fanfare"], "fanfare"), volume: Math.round(num(c.volume, 60, 0, 100)), confetti: flag(c.confetti, true) };
    if (kind === "subathon") return { ...look, refresh: 5, channel, label: text(c.label, "Subathon", 40), perSub: num(c.perSub, 5, 0, 120), per100Bits: num(c.per100Bits, 1, 0, 120), perRaid: num(c.perRaid, 0, 0, 120), capHours: num(c.capHours, 0, 0, 720), endText: text(c.endText, "The subathon is over! Thank you!", 60), paused: flag(c.paused, false), left: Math.round(num(c.left, 0, 0, 1e11)), showRules: flag(c.showRules, true), ctl: /^[A-Za-z0-9]{20}$/.test(String(c.ctl ?? "")) ? String(c.ctl) : "" };
    if (kind === "effects") return { ...look, refresh: 120, channel, cooldown: Math.round(num(c.cooldown, 20, 0, 600)), who: pick(c.who, ["everyone", "subs", "vips", "mods"], "everyone"), size: Math.round(num(c.size, 48, 24, 120)), sound: flag(c.sound, true),
        commands: (Array.isArray(c.commands) ? c.commands : [{ cmd: "!confetti", fx: "confetti" }, { cmd: "!hearts", fx: "hearts" }, { cmd: "!hype", fx: "fireworks" }]).slice(0, 12).map(x => ({ cmd: (/^!?[a-z0-9]{1,20}$/i.test(String(x?.cmd ?? "")) ? (String(x.cmd).startsWith("!") ? String(x.cmd) : "!" + x.cmd) : "").toLowerCase(), fx: pick(x?.fx, ["confetti", "hearts", "fireworks", "emoji", "flash", "text"], "confetti"), emoji: text(x?.emoji, "🎉", 8), text: text(x?.text, "{name} says hi!", 60) })).filter(x => x.cmd) };
    if (kind === "focus") return { ...look, refresh: 5, label: text(c.label, "", 40), work: Math.round(num(c.work, 25, 1, 180)), short: Math.round(num(c.short, 5, 1, 60)), long: Math.round(num(c.long, 15, 1, 120)), every: Math.round(num(c.every, 4, 2, 12)), startedAt: Math.round(num(c.startedAt, 0, 0, 4_102_444_800_000)), paused: flag(c.paused, false), pausedAt: Math.round(num(c.pausedAt, 0, 0, 4_102_444_800_000)), skip: Math.round(num(c.skip, 0, 0, 1e9)), sound: flag(c.sound, true), workText: text(c.workText, "Focus", 30), breakText: text(c.breakText, "Break", 30), ctl: /^[A-Za-z0-9]{20}$/.test(String(c.ctl ?? "")) ? String(c.ctl) : "" };
    if (kind === "songvote") return { ...look, refresh: 8, channel, label: text(c.label, "Rate this song", 40), likeWords: text(c.likeWords, "!like, +1, 🔥", 80), dislikeWords: text(c.dislikeWords, "!dislike, -1, 💩", 80), showArt: flag(c.showArt, true), hideIdle: flag(c.hideIdle, true) };
    if (kind === "clock") return { ...look, refresh: 120, label: text(c.label, "", 40), tz: /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(String(c.tz ?? "")) ? String(c.tz) : "", hour12: flag(c.hour12, true), seconds: flag(c.seconds, false), showDate: flag(c.showDate, true) };
    if (kind === "hometown") return { ...look, refresh: 2, label: text(c.label, "", 40), showLevel: flag(c.showLevel, true), hideIdle: flag(c.hideIdle, true) };
    if (kind === "boss") return { ...look, refresh: 3, label: text(c.label, "", 40), hint: text(c.hint, "Type !attack in chat or hit Attack in Discord", 80), hideIdle: flag(c.hideIdle, true), showTimer: flag(c.showTimer, true) };
    if (kind === "uptime") return { ...look, refresh: 30, label: text(c.label, "Live for", 40), showTitle: flag(c.showTitle, false), showGame: flag(c.showGame, true), offline: pick(c.offline, ["hide", "text"], "text"), offlineText: text(c.offlineText, "Offline", 40) };
    if (kind === "socials") return { ...look, refresh: 120, seconds: Math.round(num(c.seconds, 6, 3, 30)), layout: pick(c.layout, ["rotate", "row", "column"], "rotate"), items: (Array.isArray(c.items) ? c.items : []).slice(0, 8).map(x => ({ p: pick(x?.p, SOCIALS, "twitch"), h: text(x?.h, "", 40) })).filter(x => x.h) };
    if (kind === "counter") return { ...look, refresh: num(c.refresh, 5, 2, 60), label: text(c.label, "Deaths", 30), icon: text(c.icon, "💀", 8), ctl: /^[A-Za-z0-9]{20}$/.test(String(c.ctl ?? "")) ? String(c.ctl) : "" };
    if (kind === "ticker") return { ...look, label: text(c.label, "", 16), messages: (Array.isArray(c.messages) ? c.messages : []).slice(0, 10).map(m => text(m, "", 160)).filter(Boolean), speed: Math.round(num(c.speed, 70, 20, 200)), withSong: flag(c.withSong, true) };
    if (kind === "board") return { ...look, label: text(c.label, "Top members", 40), limit: Math.round(num(c.limit, 5, 3, 10)), showLevel: flag(c.showLevel, true) };
    if (kind === "poll") return { ...look, refresh: num(c.refresh, 5, 5, 60), pollId: /^\d{5,25}$/.test(String(c.pollId ?? "")) ? String(c.pollId) : "", showPercent: flag(c.showPercent, true) };
    if (kind === "price") return { ...look, appid: /^\d{1,9}$/.test(String(c.appid ?? "")) ? String(c.appid) : "", gameName: text(c.gameName, "", 80), showVerdict: flag(c.showVerdict, true) };
    if (kind === "deals") return { ...look, label: text(c.label, "Best deals right now", 40), limit: Math.round(num(c.limit, 4, 2, 8)) };
    if (kind === "free") return { ...look, label: text(c.label, "Free right now", 40), limit: Math.round(num(c.limit, 4, 2, 8)), showDlc: flag(c.showDlc, false) };
    if (kind === "playing") return { ...look, label: text(c.label, "Playing now", 40), limit: Math.round(num(c.limit, 4, 2, 8)) };
    if (kind === "scene") return { ...look, seconds: Math.round(num(c.seconds, 10, 4, 120)), transition: pick(c.transition, ["fade", "slide"], "fade"), items: (Array.isArray(c.items) ? c.items : []).map(x => String(x)).filter(x => /^svcx_[A-Za-z0-9_-]{32}$/.test(x)).filter((x, i, a) => a.indexOf(x) === i).slice(0, SCENE_MAX_ITEMS) };
    return look;
}

/** Where a focus (pomodoro) timer is: work, short break or long break, and how long is left. Null before it starts. */
export function focusPhase(c, at = Date.now()) {
    if (!c?.startedAt) return null;
    const el = (c.paused ? c.pausedAt : at) - c.startedAt, every = c.every || 4;
    let t = 0;
    for (let i = 0; i < 10000; i++) {
        const kind = i % 2 === 0 ? "work" : ((i + 1) / 2) % every === 0 ? "long" : "short";
        const len = (kind === "work" ? c.work : kind === "long" ? c.long : c.short) * 60_000;
        if (t + len > el) return { i, kind, start: c.startedAt + t, end: c.startedAt + t + len, left: t + len - el, cycle: Math.floor(i / 2) + 1, len };
        t += len;
    }
    return null;
}

export function streamOverlayStore({ run, get, all, now }) {
    const row = r => {
        if (!r) return null;
        let config = {}; try { config = JSON.parse(r.config); } catch { /* fall back to the defaults below */ }
        return { token: r.token, user_id: r.user_id, kind: r.kind, name: r.name, guild_id: r.guild_id, value: r.value, created: r.created, config: cleanConfig(r.kind, config) };
    };
    return {
        listOvs: userId => all("SELECT * FROM stream_overlays WHERE user_id = ? ORDER BY created", String(userId)).map(row),
        ovById: (userId, token) => row(get("SELECT * FROM stream_overlays WHERE token = ? AND user_id = ?", String(token), String(userId))),
        ovByToken: token => /^svcx_[A-Za-z0-9_-]{32}$/.test(String(token ?? "")) ? row(get("SELECT * FROM stream_overlays WHERE token = ?", String(token))) : null,
        createOv(userId, kind, { name, guildId = null, config = {}, max = MAX_OVERLAYS } = {}) {
            if (!OVERLAY_KINDS.includes(kind)) throw new Error("Unknown overlay type.");
            if (get("SELECT COUNT(*) AS n FROM stream_overlays WHERE user_id = ?", String(userId)).n >= max) throw new Error(`You can have up to ${max} overlays. Delete one first.${max === MAX_OVERLAYS ? " Supporters get more." : ""}`);
            const token = "svcx_" + randomBytes(24).toString("base64url");
            if (["counter", "wheel", "chatvote", "screen", "subathon", "focus"].includes(kind)) config = { ...config, ctl: randomBytes(30).toString("base64").replace(/[^A-Za-z0-9]/g, "").slice(0, 20).padEnd(20, "x") };
            run("INSERT INTO stream_overlays (token, user_id, kind, name, guild_id, config, value, created) VALUES (?,?,?,?,?,?,0,?)", token, String(userId), kind, text(name, ({ goal: "Goal", stats: "Server stats", timer: "Timer", alerts: "Alerts", sale: "Sale countdown", scene: "Scene", board: "Leaderboard", playing: "Who is playing", poll: "Poll", free: "Free games", deals: "Best deals", price: "Game price", requests: "Song requests", history: "Recently played", topsongs: "Top songs", chat: "Twitch chat", socials: "Socials", counter: "Counter", ticker: "Ticker", emotes: "Emote wall", hype: "Hype meter", chatvote: "Chat vote", screen: "Stream screen", wheel: "Wheel", welcome: "Chat welcome", topchat: "Top chatters", clock: "Clock", uptime: "Uptime", twalerts: "Twitch alerts", subathon: "Subathon timer", effects: "Chat effects", focus: "Focus timer", songvote: "Song rating", boss: "Boss fight", hometown: "Hometown" })[kind], 40), guildId, JSON.stringify(cleanConfig(kind, config)), now());
            return token;
        },
        updateOv(userId, token, { name, guildId, config, value }) {
            const o = get("SELECT * FROM stream_overlays WHERE token = ? AND user_id = ?", String(token), String(userId));
            if (!o) return false;
            run("UPDATE stream_overlays SET name = ?, guild_id = ?, config = ?, value = ? WHERE token = ?", name === undefined ? o.name : text(name, o.name, 40), guildId === undefined ? o.guild_id : guildId, config === undefined ? o.config : JSON.stringify(cleanConfig(o.kind, config)), value === undefined ? o.value : num(value, o.value, 0, 1_000_000_000), String(token));
            return true;
        },
        /** A new link; the old one stops working at once. */
        resetOvToken(userId, token) {
            const next = "svcx_" + randomBytes(24).toString("base64url");
            run("UPDATE stream_overlays SET token = ? WHERE token = ? AND user_id = ?", next, String(token), String(userId));
            return get("SELECT token FROM stream_overlays WHERE token = ?", next) ? next : null;
        },
        ovsOfKinds: kinds => all(`SELECT * FROM stream_overlays WHERE kind IN (${kinds.map(() => "?").join(",")})`, ...kinds).map(row),
        removeOv: (userId, token) => run("DELETE FROM stream_overlays WHERE token = ? AND user_id = ?", String(token), String(userId)),
        removeUserOvs: userId => run("DELETE FROM stream_overlays WHERE user_id = ?", String(userId))
    };
}

/** The numbers an overlay shows right now. `guild` is { members, boosts } for the overlay's server, or null when the bot can't see it. */
export function overlayData(o, guild, at = Date.now()) {
    const c = o.config;
    if (o.kind === "goal") {
        const current = c.source === "members" ? guild?.members ?? 0 : c.source === "boosts" ? guild?.boosts ?? 0 : o.value;
        return { current: Math.round(current), target: c.target, pct: Math.max(0, Math.min(100, Math.round((current / c.target) * 100))) };
    }
    if (o.kind === "stats") return { members: guild?.members ?? null, boosts: guild?.boosts ?? null };
    if (o.kind === "counter") return { value: Math.round(o.value) };
    if (o.kind === "timer") {
        const ms = c.mode === "countdown" ? c.at - at : at - c.at;
        return { at: c.at, mode: c.mode, remainingMs: Math.max(0, ms), done: c.mode === "countdown" && c.at > 0 && ms <= 0, set: c.at > 0 };
    }
    if (o.kind === "sale") {
        const ev = upcomingSales(at, { limit: 1, salesOnly: !c.includeFests })[0] ?? null;
        return ev ? { name: ev.name, start: ev.start, end: ev.end, live: ev.live, note: ev.note ?? "" } : { name: null };
    }
    return {};
}
