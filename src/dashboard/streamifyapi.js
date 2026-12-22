// Streamify's online side. The desktop app talks to /api/streamify/v1/* (same shapes the app has always used), and a few
// public pages live under /streamify/* (Twitch login fallback, the update feed, the download, the logo).
// Everything here is outside the dashboard's normal route table because the app isn't a browser: it sends PATCH requests,
// a Bearer token instead of a cookie, and no dashboard headers.
import { findLyrics } from "../lyrics.js";
import { UserError } from "../errors.js";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { HttpError } from "./http.js";
import { createStreamifyHelp } from "../streamifyhelp.js";

const REPO = "Jacob-Lucado/Streamify";
const ACCESS_TTL_S = 3600;
const MAX_SETTINGS_CHARS = 600_000; // base64 YAML of the app's settings; real ones are a few KB
// What the app asks Twitch for (kept in step with Streamify's TwitchOAuth/Scopes.cs)
export const STREAMIFY_TWITCH_SCOPES = ["bits:read", "channel:bot", "channel:manage:polls", "channel:manage:redemptions", "channel:moderate", "channel:read:polls", "channel:read:redemptions",
    "channel:read:subscriptions", "channel:read:vips", "chat:edit", "chat:read", "moderation:read", "moderator:manage:announcements", "moderator:manage:automod", "moderator:manage:automod_settings",
    "moderator:manage:banned_users", "moderator:manage:blocked_terms", "moderator:manage:chat_settings", "moderator:read:automod_settings", "moderator:read:blocked_terms", "moderator:read:chat_settings",
    "moderator:read:chatters", "moderator:read:followers", "user:bot", "user:read:chat", "user:write:chat"];

const pick = (o, ...keys) => { for (const k of keys) { const v = o?.[k]; if (v !== undefined && v !== null) return v; } return undefined; };
const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** One open request the way the app reads it back (its RequestObject; the app matches names without caring about case). */
export const requestView = (r, uuid) => ({ queueid: r.id, uuid, trackid: r.trackid ?? "", artist: r.artist, title: r.title, length: r.length ?? "", requester: r.requester ?? "",
    albumcover: r.albumcover ?? "", playerType: r.player ?? "", streamId: r.stream_id ?? "" });

export function createStreamifyApi({ db, readJson, send, json, clientIp, limiter, square = null, tickets = null, now = () => Date.now(), publicDir, twitchClientId = process.env.TWITCH_CLIENT_ID ?? "", fetchImpl = globalThis.fetch, origin = "https://steamvaluechecker.com" }) {
    // Short-lived access tokens handed out by /auth. Memory only: after a restart the app gets a 401 and signs in again by itself.
    const access = new Map();
    // sign-ins have their own allowance, so a burst of them can't use up the one song updates rely on
    const authHits = new Map();
    // new reports: 5 in ten minutes for one person (or one address when they aren't signed in)
    const helpHits = new Map();
    const helpLimit = { hit(who) { const k = who ?? "?", t = now(), arr = (helpHits.get(k) ?? []).filter(x => t - x < 600_000); if (arr.length >= 5) return { ok: false }; arr.push(t); helpHits.set(k, arr); if (helpHits.size > 5000) helpHits.clear(); return { ok: true }; } };
    const authLimit = { hit(ip) { const t = now(), arr = (authHits.get(ip) ?? []).filter(x => t - x < 60_000); arr.push(t); authHits.set(ip, arr); if (authHits.size > 5000) authHits.clear(); return arr.length > 30 ? { ok: false, retryAfterS: 30 } : { ok: true }; } };
    // A signed-in app is counted per account, not per address: the streamer's OBS overlays and the app share one address,
    // and overlay reconnects used to use up the allowance song changes need. Overlay feeds get their own per-address one.
    const windowed = (max, retryS) => { const hits = new Map(); return { hit(k) { const t = now(), arr = (hits.get(k) ?? []).filter(x => t - x < 60_000); arr.push(t); hits.set(k, arr); if (hits.size > 5000) hits.clear(); return arr.length > max ? { ok: false, retryAfterS: retryS } : { ok: true }; } }; };
    // a signed-in app gets 600 calls a minute (it normally uses well under 100); supporters get three times that. Song changes are never counted.
    const appLimit = windowed(600, 10), proLimit = windowed(1800, 10), feedLimit = windowed(120, 10);
    const isPro = uid => Number(db.getMeta?.("supporter:" + uid)) > now();
    const help = createStreamifyHelp({ publicDir });
    const sweep = () => { const t = now(); for (const [k, v] of access) if (v.exp < t) access.delete(k); };

    // ----- the now-playing overlay feed: the same "np" events the music bot's overlay reads, so every overlay look works with it -----
    const watchers = new Map(); // user id -> set of push functions, one per open overlay
    let openFeeds = 0;
    // the names the little "from" box can show; anything else stays off the overlays
    const SOURCES = ["Spotify", "YouTube Music", "YouTube", "SoundCloud", "Apple Music", "TIDAL", "Deezer", "Amazon Music", "Qobuz", "VLC", "foobar2000", "MusicBee", "AIMP", "Winamp"];
    // the app has always called YouTube Music "YouTube"; a video somebody asked to see is "Video"
    const fromOf = p => { const v = String(p ?? ""), k = v === "YouTube" ? "YouTube Music" : v === "Video" ? "YouTube" : v; return SOURCES.find(s => s.toLowerCase() === k.toLowerCase()) ?? ""; };
    function npFor(userId) {
        const r = db.streamifyNow(userId);
        if (!r?.title) return { on: false, playing: false, pro: isPro(userId) };
        const t = now(), dur = (Number(r.duration_ms) || 0) / 1000, from = (Number(r.progress_ms) || 0) / 1000, playing = r.playing !== 0;
        // The app only checks in when the song changes, so once a song should have ended a good while ago, the music has stopped
        const quiet = dur ? t - r.at > Math.max(0, dur - from) * 1000 + 90_000 : t - r.at > 10 * 60_000;
        if (quiet) return { on: false, playing: false, pro: isPro(userId) };
        const next = r.next?.title ? (r.next.artist ? `${r.next.title} by ${r.next.artist}` : r.next.title) : "";
        return { on: true, playing, paused: !playing, id: `${r.title}|${r.artist}`, title: r.title.slice(0, 150), artist: r.artist.slice(0, 80), thumb: r.cover ?? "",
            pro: isPro(userId), duration: dur, live: false, position: dur ? Math.min(dur, from + (playing ? (t - r.at) / 1000 : 0)) : 0, next: next.slice(0, 200), auto: false, requester: String(r.requester ?? "").slice(0, 40), source: fromOf(r.player) };
    }
    const pushNow = userId => { for (const f of watchers.get(userId) ?? []) f(); };
    // Sound levels from the app (24 bands, about 47 frames a second), passed straight on to overlays that draw a visualizer.
    // The app only sends them while someone is watching, which it learns from the answer to each batch.
    const vizWatchers = new Map(); // user id -> set of send functions
    const pushViz = (userId, msg) => { const line = `event: viz\ndata: ${JSON.stringify(msg)}\n\n`; for (const f of vizWatchers.get(userId) ?? []) f(line); };
    // What the Crowd page in the app is up to (the music quiz, a walk-up, a boss fight), for the Crowd stage overlay. Kept in memory only.
    const crowds = new Map(); // user id -> { at, s }
    const crowdWatchers = new Map(); // user id -> set of send functions
    const cut = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").slice(0, n), whole = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
    const ranks = v => (Array.isArray(v) ? v.slice(0, 5).map(x => [cut(x?.[0], 30), whole(x?.[1], 1e7)]) : []);
    function cleanCrowd(b) {
        const s = { quiz: null, walk: null, boss: null, vote: null, bingo: null, video: null, aux: null, cup: null, note: null, theme: null }, x = b?.aux, k = b?.cup, m = b?.note, vid = b?.video, g = b?.bingo, q = b?.quiz, w = b?.walk, o = b?.boss, v = b?.vote;
        const pic = u => (/^https:\/\//.test(u ?? "") ? cut(u, 400) : "");
        if (v && Array.isArray(v.opts)) s.vote = { left: whole(v.left, 600_000), all: whole(v.all, 600_000), won: Math.max(-1, Math.min(2, Math.round(Number(v.won ?? -1)))), opts: v.opts.slice(0, 3).map(x => ({ title: cut(x?.title, 120), artist: cut(x?.artist, 80), cover: pic(x?.cover), n: whole(x?.n, 1e6) })) };
        if (g && Array.isArray(g.cells)) { const size = g.size === 3 ? 3 : 4; s.bingo = { id: cut(g.id, 40), size, cells: g.cells.slice(0, size * size).map(c => ({ t: cut(c?.t, 40), on: c?.on === true, n: whole(c?.n, 1e5) })), line: (Array.isArray(g.line) ? g.line.slice(0, 4) : []).map(n => whole(n, 15)), won: (Array.isArray(g.won) ? g.won.slice(0, 4) : []).map(n => cut(n, 30)) }; }
        if (vid && /^[A-Za-z0-9_-]{11}$/.test(vid.id ?? "")) s.video = { id: vid.id, at: whole(vid.at, 6 * 3600_000), playing: vid.playing === true, title: cut(vid.title, 120), who: cut(vid.who, 30), song: vid.song === true };
        if (x) s.aux = { step: ["hat", "pick", "queued", "play", "said"].includes(x.step) ? x.step : "hat", who: cut(x.who, 30), title: cut(x.title, 120), cover: pic(x.cover), keep: whole(x.keep, 1e5), pass: whole(x.pass, 1e5), streak: whole(x.streak, 99), most: whole(x.most, 99), hat: whole(x.hat, 1e4), word: cut(x.word, 60), left: whole(x.left, 600_000), all: whole(x.all, 600_000) };
        if (k) {
            const song = v => ({ title: cut(v?.title, 120), artist: cut(v?.artist, 80), cover: pic(v?.cover), n: whole(v?.n, 1e6) });
            s.cup = k.champ ? { id: cut(k.id, 20), champ: song(k.champ), size: whole(k.size, 16) } : { id: cut(k.id, 20), round: cut(k.round, 30), match: whole(k.match, 8), of: whole(k.of, 8), a: song(k.a), b: song(k.b), won: Math.max(-1, Math.min(1, Math.round(Number(k.won ?? -1)) || 0)), left: whole(k.left, 600_000), all: whole(k.all, 600_000), size: whole(k.size, 16), tree: (Array.isArray(k.tree) ? k.tree.slice(0, 4) : []).map(r => (Array.isArray(r) ? r.slice(0, 8) : []).map(v => (v === 1 ? 1 : 0))) };
        }
        if (m && m.text) s.note = { id: cut(m.id, 40), who: cut(m.who, 30), text: cut(m.text, 130), title: cut(m.title, 120), cover: pic(m.cover) };
        if (b?.theme?.name) s.theme = { name: cut(b.theme.name, 60) };
        if (q) s.quiz = { round: whole(q.round, 99), of: whole(q.of, 99), blanks: cut(q.blanks, 160), hint: cut(q.hint, 80), left: whole(q.left, 600_000), all: whole(q.all, 600_000), board: ranks(q.board),
            said: q.said ? { who: cut(q.said.who, 30), title: cut(q.said.title, 120), artist: cut(q.said.artist, 80), points: whole(q.said.points, 99), cover: pic(q.said.cover) } : null };
        if (w) s.walk = { id: cut(w.id, 40), name: cut(w.name, 30), hello: cut(w.hello, 120), seconds: Math.max(3, whole(w.seconds, 30)) };
        if (o) s.boss = { id: cut(o.id, 40), kind: whole(o.kind, 9), name: cut(o.name, 40), hp: whole(o.hp, 1e7), max: Math.max(1, whole(o.max, 1e7)), left: whole(o.left, 1_200_000), top: ranks(o.top), hits: (Array.isArray(o.hits) ? o.hits.slice(0, 8) : []).map(x => [cut(x?.[0], 30), whole(x?.[1], 1e6), whole(x?.[2], 1)]), end: ["won", "lost"].includes(o.end) ? o.end : "", hero: cut(o.hero, 30) };
        return s;
    }
    const crowdLine = userId => { const c = crowds.get(userId), s = c && now() - c.at < 10 * 60_000 ? c.s : { quiz: null, walk: null, boss: null, vote: null, bingo: null, video: null, aux: null, cup: null, note: null, theme: null }; return `event: crowd\ndata: ${JSON.stringify({ ...s, age: c ? now() - c.at : 0 })}\n\n`; };
    function setCrowd(userId, body) {
        const was = crowds.get(userId);
        if (was && now() - was.at < 150) return false; // the app sends the latest a moment later
        crowds.set(userId, { at: now(), s: cleanCrowd(body) });
        if (crowds.size > 5000) for (const [k, v] of crowds) if (now() - v.at > 10 * 60_000) crowds.delete(k);
        const line = crowdLine(userId); for (const f of crowdWatchers.get(userId) ?? []) f(line);
        return true;
    }
    function overlayFeed(req, res, url) {
        const sid = url.searchParams.get("sid") ?? "", l = db.streamifyByUuid(sid);
        if (!l) throw new HttpError(404, "This overlay link isn't valid any more. Copy it again from Overlay studio.");
        const lim = feedLimit.hit(clientIp(req));
        if (!lim.ok) throw new HttpError(429, `Too many tries. Try again in ${lim.retryAfterS}s.`);
        const mine = watchers.get(l.user_id) ?? new Set();
        if (openFeeds >= 1500 || mine.size >= 24) throw new HttpError(429, "This overlay is open in too many places.");
        res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" });
        res.write("retry: 3000\n\n");
        const born = now();
        let over = false, timer = 0;
        const push = () => { try { res.write(`event: np\ndata: ${JSON.stringify(npFor(l.user_id))}\n\n`); } catch { end(); } };
        const wantsViz = url.searchParams.get("viz") === "1", vizSend = line => { try { res.write(line); } catch { end(); } };
        const end = () => {
            if (over) return; over = true; clearInterval(timer); openFeeds--;
            mine.delete(push); if (!mine.size && watchers.get(l.user_id) === mine) watchers.delete(l.user_id);
            const vz = vizWatchers.get(l.user_id); if (vz) { vz.delete(vizSend); if (!vz.size) vizWatchers.delete(l.user_id); }
            const cw = crowdWatchers.get(l.user_id); if (cw) { cw.delete(vizSend); if (!cw.size) crowdWatchers.delete(l.user_id); }
            try { res.end(); } catch { /* already gone */ }
        };
        openFeeds++; mine.add(push); watchers.set(l.user_id, mine);
        if (wantsViz) { const vz = vizWatchers.get(l.user_id) ?? new Set(); vz.add(vizSend); vizWatchers.set(l.user_id, vz); }
        push();
        if (url.searchParams.get("crowd") === "1") { const cw = crowdWatchers.get(l.user_id) ?? new Set(); cw.add(vizSend); crowdWatchers.set(l.user_id, cw); vizSend(crowdLine(l.user_id)); }
        timer = setInterval(() => { if (now() - born > 12 * 3600_000 || db.streamifyByUuid(sid)?.user_id !== l.user_id) return end(); push(); }, 5000);
        req.on("close", end); res.on("error", end);
        return true;
    }

    function bearer(req) {
        const m = /^Bearer\s+(\S{10,200})$/i.exec(String(req.headers.authorization ?? ""));
        return m ? m[1] : null;
    }
    // Access tokens are signed rather than kept in memory, so a deploy or restart doesn't sign every app out at once
    // (which used to make them all sign in again together and trip the rate limit).
    let secret = db.getMeta?.("sfy_token_secret");
    if (!secret) { secret = randomBytes(32).toString("base64url"); db.setMeta?.("sfy_token_secret", secret); }
    const sign = data => createHmac("sha256", secret).update(data).digest("base64url");
    function issue(l) {
        const data = Buffer.from(JSON.stringify({ u: String(l.user_id), d: l.uuid, e: now() + ACCESS_TTL_S * 1000 })).toString("base64url");
        return `${data}.${sign(data)}`;
    }
    function readToken(tok) {
        const dot = tok?.indexOf(".") ?? -1;
        if (dot > 0) {
            const data = tok.slice(0, dot), mac = Buffer.from(tok.slice(dot + 1)), want = Buffer.from(sign(data));
            if (mac.length !== want.length || !timingSafeEqual(mac, want)) return null;
            try { const p = JSON.parse(Buffer.from(data, "base64url").toString()); return p.e > now() ? { userId: p.u, uuid: p.d, exp: p.e } : null; } catch { return null; }
        }
        const a = tok ? access.get(tok) : null; // tokens handed out before this change, until they run out
        return a && a.exp > now() ? a : null;
    }
    function who(req) {
        const a = readToken(bearer(req));
        if (!a) throw new HttpError(401, "Sign in again.");
        return a;
    }
    const ok = (res, body = {}) => json(res, 200, body);

    // ----- signing the app in: it gets a short code, you approve it on the site, it picks up its own token -----
    // (like signing a TV or console into an account). Codes last ten minutes and work once.
    const logins = new Map(); // code -> { device, name, at, token, who }
    const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const newCode = () => { let c = ""; const b = randomBytes(8); for (let i = 0; i < 8; i++) c += LETTERS[b[i] % LETTERS.length]; return c.slice(0, 4) + "-" + c.slice(4); };
    const sweepLogins = () => { const t = now(); for (const [k, v] of logins) if (t - v.at > 10 * 60_000) logins.delete(k); };
    const appLogin = {
        info(code) { sweepLogins(); const l = logins.get(String(code ?? "").toUpperCase()); return l && !l.token ? { device: l.name } : null; },
        approve(code, userId, who, makeToken) {
            sweepLogins();
            const l = logins.get(String(code ?? "").toUpperCase());
            if (!l || l.token) throw new HttpError(404, "That code has run out or was already used. Click Sign in in Streamify again for a new one.");
            l.token = makeToken(); l.who = String(who || "").slice(0, 60);
            if (l.who) db.setMeta?.(`sfyname:${userId}`, l.who);
            return { device: l.name };
        }
    };

    // ----- the latest release on GitHub, for the update feed and the download button -----
    let rel = { at: 0, data: null };
    // Mac builds finish a few minutes after Windows. Until then the Mac button hands out the newest release that has one.
    async function olderMac(repo, app) {
        try {
            const r = await fetchImpl(`https://api.github.com/repos/${repo}/releases?per_page=8`, { headers: { Accept: "application/vnd.github+json", "User-Agent": "SteamValueChecker" }, signal: AbortSignal.timeout(10_000) });
            const list = r.ok ? await r.json() : [];
            for (const d of Array.isArray(list) ? list : []) {
                const find = arch => d.assets?.find(a => a.name === `${app}-mac-${arch}.dmg`) ?? null, arm = find("arm64"), intel = find("intel");
                if (!d.draft && !d.prerelease && arm && intel) return { arm: arm.browser_download_url, intel: intel.browser_download_url, size: arm.size ?? null };
            }
        } catch { /* the button says to try again */ }
        return null;
    }
    async function latestRelease() {
        // Five minutes: a new release should reach the app's update check quickly, without asking GitHub on every request.
        if (now() - rel.at < 5 * 60_000) return rel.data;
        try {
            const r = await fetchImpl(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json", "User-Agent": "SteamValueChecker" }, signal: AbortSignal.timeout(10_000) });
            const d = r.ok ? await r.json() : null;
            const find = name => d?.assets?.find(a => a.name === name) ?? null;
            const exe = find("Streamify.exe"), zip = find("Streamify.zip"), macArm = find("Streamify-mac-arm64.dmg"), macIntel = find("Streamify-mac-intel.dmg");
            rel = { at: now(), data: d ? { tag: d.tag_name, name: d.name, url: d.html_url, exe: exe?.browser_download_url ?? null, zip: zip?.browser_download_url ?? null,
                macArm: macArm?.browser_download_url ?? null, macIntel: macIntel?.browser_download_url ?? null, macSize: macArm?.size ?? null,
                size: (exe ?? zip)?.size ?? null, updateXml: find("update.xml")?.browser_download_url ?? null, published: d.published_at } : rel.data };
            if (d && !macArm) { rel.data.oldMac = await olderMac(REPO, "Streamify"); rel.at -= 4 * 60_000; } // look again in a minute
        } catch { rel = { at: now() - 4 * 60_000, data: rel.data }; } // try again in a minute, keep what we had
        return rel.data;
    }
    // ----- synced lyrics for the lyrics overlay, from LRCLIB (free and open, no key). Only ever for the song an overlay's
    // streamer is playing right now, so this can't be used as a general lyrics lookup. -----
    const lyricCache = new Map(); // "title|artist" -> { at, data }
    const lrclib = (title, artist, dur) => findLyrics(title, artist, dur, fetchImpl);
    async function lyricsFor(req, res, url) {
        const l = db.streamifyByUuid(url.searchParams.get("sid") ?? "");
        if (!l) throw new HttpError(404, "This overlay link isn't valid any more.");
        const lim = feedLimit.hit(clientIp(req));
        if (!lim.ok) throw new HttpError(429, `Too many tries. Try again in ${lim.retryAfterS}s.`);
        json(res, 200, await lyricsForNp(npFor(l.user_id)));
        return true;
    }
    // ----- end-of-stream credits: every song from this stream (plays with no gap over 90 minutes), with the totals -----
    function recapFor(req, res, url) {
        const l = db.streamifyByUuid(url.searchParams.get("sid") ?? "");
        if (!l) throw new HttpError(404, "This overlay link isn't valid any more.");
        const lim = feedLimit.hit(clientIp(req));
        if (!lim.ok) throw new HttpError(429, `Too many tries. Try again in ${lim.retryAfterS}s.`);
        const recent = db.streamifyRecent(l.user_id, 300), songs = [];
        for (let i = 0; i < recent.length; i++) { if (i && recent[i - 1].at - recent[i].at > 90 * 60_000) break; songs.push(recent[i]); }
        if (songs.length && now() - songs[0].at > 12 * 3600_000) songs.length = 0; // last stream was ages ago: nothing to roll
        songs.reverse();
        const count = (key, f) => { const m = new Map(); for (const x of songs) { const k = f(x); if (k) m.set(k, (m.get(k) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, n]) => ({ name, n })); };
        json(res, 200, {
            songs: songs.map(x => ({ title: String(x.title ?? "").slice(0, 150), artist: String(x.artist ?? "").slice(0, 80), requester: String(x.requester ?? "").slice(0, 40), cover: typeof x.cover === "string" && x.cover.startsWith("https://") ? x.cover : null, at: x.at })),
            requesters: count("r", x => x.requester), artists: count("a", x => x.artist), requested: songs.filter(x => x.requester).length,
            from: songs[0]?.at ?? null, to: songs.at(-1)?.at ?? null
        });
        return true;
    }
    /** Lyrics for whatever a now-playing object says is on. The music bot's overlays use this too. */
    async function lyricsForNp(np) {
        if (!np?.on || !np.title) return { id: "", lines: [] };
        let c = lyricCache.get(np.id);
        if (!c || now() - c.at > 6 * 3600_000) {
            c = { at: now(), data: await lrclib(np.title, np.artist, np.duration) };
            lyricCache.set(np.id, c); if (lyricCache.size > 800) lyricCache.delete(lyricCache.keys().next().value);
        }
        return { id: np.id, ...c.data, source: "LRCLIB" };
    }

    // ----- Lucado Booster: its update check and download, so the app never needs to know where releases live -----
    let boost = { at: 0, data: null };
    async function boosterRelease(force = false) {
        if (!force && now() - boost.at < 5 * 60_000) return boost.data;
        try {
            const r = await fetchImpl("https://api.github.com/repos/Jacob-Lucado/LucadoBooster/releases/latest", { headers: { Accept: "application/vnd.github+json", "User-Agent": "SteamValueChecker" }, signal: AbortSignal.timeout(10_000) });
            const d = r.ok ? await r.json() : null;
            const find = test => d?.assets?.find(a => test.test(a.name)) ?? null;
            const exe = find(/^LucadoBooster\.exe$/), sum = find(/^LucadoBooster\.exe\.sha256$/), zip = find(/win64\.zip$/) ?? find(/\.zip$/);
            const macArm = find(/^LucadoBooster-mac-arm64\.dmg$/), macIntel = find(/^LucadoBooster-mac-intel\.dmg$/);
            boost = { at: now(), data: d ? { version: String(d.tag_name ?? "").replace(/^v/, ""), name: d.name ?? "", notes: String(d.body ?? "").slice(0, 4000), published: d.published_at,
                exe: exe?.browser_download_url ?? null, sha256: sum?.browser_download_url ?? null, zip: zip?.browser_download_url ?? null, size: exe?.size ?? null,
                mac_arm64: macArm?.browser_download_url ?? null, mac_intel: macIntel?.browser_download_url ?? null, macSize: macArm?.size ?? null } : boost.data };
            if (d && !macArm) { boost.data.oldMac = await olderMac("Jacob-Lucado/LucadoBooster", "LucadoBooster"); boost.at -= 4 * 60_000; }
        } catch { boost = { at: now() - 4 * 60_000, data: boost.data }; }
        return boost.data;
    }
    async function boosterRoute(req, res, path) {
        if (req.method === "POST" && path === "/booster/release-published") { await boosterRelease(now() - boost.at > 30_000); ok(res, { version: boost.data?.version ?? null }); return true; }
        if (req.method !== "GET") return false;
        if (path === "/booster/latest") {
            const d = await boosterRelease();
            send(res, d ? 200 : 503, JSON.stringify(d ?? { error: "Couldn't check right now." }), { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }); return true;
        }
        if (path === "/booster/download/mac") { // Apple Silicon unless ?arch=intel
            const d = await boosterRelease(), to = new URL(req.url, "http://x").searchParams.get("arch") === "intel" ? d?.mac_intel ?? d?.oldMac?.intel : d?.mac_arm64 ?? d?.oldMac?.arm;
            if (!to) throw new HttpError(503, "The Mac download isn't available right now. Try again in a minute.");
            res.writeHead(302, { Location: to, "Cache-Control": "no-store" }); res.end(); return true;
        }
        if (path === "/booster/download") {
            const d = await boosterRelease(), to = d?.exe ?? d?.zip;
            if (!to) throw new HttpError(503, "The download isn't available right now. Try again in a minute.");
            res.writeHead(302, { Location: to, "Cache-Control": "no-store" }); res.end(); return true;
        }
        return false;
    }

    let xmlCache = { at: 0, body: null }, lastPing = 0;
    // The last few releases' notes, as GitHub renders them (already sanitized HTML), for the updater's "Release notes" box.
    let notesCache = { at: 0, list: null };
    async function releaseNotes() {
        if (notesCache.list && now() - notesCache.at < 5 * 60_000) return notesCache.list;
        try {
            const r = await fetchImpl(`https://api.github.com/repos/${REPO}/releases?per_page=6`, { headers: { Accept: "application/vnd.github.html+json", "User-Agent": "SteamValueChecker" }, signal: AbortSignal.timeout(10_000) });
            const d = r.ok ? await r.json() : null;
            if (Array.isArray(d)) notesCache = { at: now(), list: d.filter(x => !x.draft).map(x => ({ tag: x.tag_name, date: x.published_at, html: String(x.body_html ?? "").slice(0, 40_000) })) };
        } catch { notesCache.at = now() - 4 * 60_000; }
        return notesCache.list ?? [];
    }
    const tipHits = new Map();
    function supportPage(thanks, err) {
        const amounts = [3, 5, 10, 25];
        const body = thanks
            ? `<h1>Thank you! 💙</h1><p>Your support keeps Streamify running and getting better. It means a lot.</p>`
            : `<h1>Support Streamify</h1><p>Streamify is free and always will be. If it makes your streams better, you can chip in toward hosting and the time that goes into new features. Nothing gets unlocked; it's just a thank-you.</p>
${err ? `<p class="err">${escHtml(err)}</p>` : ""}<div class="amts">${amounts.map(a => `<a class="amt" href="/streamify/support/go?amount=${a}">$${a}</a>`).join("")}</div>
<form method="get" action="/streamify/support/go"><label for="a">Or pick your own</label><div class="row"><span>$</span><input id="a" name="amount" type="number" min="1" max="500" step="1" placeholder="15" required><button type="submit">Chip in</button></div></form>
<p class="fine">Payments are handled by Square. This site never sees your card.</p>`;
        return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Support Streamify</title><meta name="robots" content="noindex"><link rel="icon" href="/streamify/logo.png">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(1000px 520px at 20% -10%,#1d2a44 0,#0b0f17 60%);color:#e6edf6;font:15px/1.55 "Segoe UI",system-ui,sans-serif}main{width:min(480px,calc(100vw - 32px));background:#111826;border:1px solid #233049;border-radius:18px;padding:28px}img{width:56px;height:56px;border-radius:14px}h1{margin:12px 0 6px;font-size:22px}p{color:#a9b4c6;margin:0 0 14px}.amts{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0}.amt{display:block;text-align:center;padding:14px 0;border-radius:12px;background:#1a2740;border:1px solid #2d4470;color:#fff;font-weight:800;font-size:18px;text-decoration:none}.amt:hover{background:#25385c;border-color:#6f9cf6}label{display:block;color:#a9b4c6;font-size:13px;margin-bottom:6px}.row{display:flex;gap:8px;align-items:center}.row span{color:#a9b4c6}input{flex:1;background:#0b111c;border:1px solid #233049;border-radius:10px;color:#fff;padding:10px;font:inherit}button{background:#6f9cf6;color:#06121e;border:0;border-radius:10px;padding:10px 16px;font-weight:800;font:inherit;font-weight:800;cursor:pointer}.err{background:#2a1d12;border:1px solid #5a3a1a;color:#f5c58a;border-radius:10px;padding:10px 12px}.fine{font-size:12px;color:#7f8ba0;margin:16px 0 0}</style></head>
<body><main><img src="/streamify/logo.png" alt="">${body}</main></body></html>`;
    }
    function notesPage(list) {
        const day = d => { try { return new Date(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }); } catch { return ""; } };
        // Older releases were published with only a "Full Changelog" line; those just say there are small fixes.
        const body = h => (!h || /^\s*<p>\s*<strong>Full Changelog<\/strong>/i.test(h) || !h.replace(/<[^>]+>/g, "").trim()) ? "<p>Small fixes and improvements.</p>" : h.replace(/<a [^>]*href="https:\/\/github\.com[^"]*"[^>]*>(.*?)<\/a>/gi, "$1");
        const items = list.length ? list.map((r, i) => `<section${i ? "" : ' class="new"'}><h2>${escHtml(r.tag)}${i ? "" : ' <span class="tag">Latest</span>'}</h2><div class="date">${escHtml(day(r.date))}</div>${body(r.html)}</section>`).join("")
            : "<p>Release notes aren't available right now.</p>";
        return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>What's new in Streamify</title>
<style>body{margin:0;padding:18px 22px;background:#111826;color:#d7e0ee;font:14px/1.55 "Segoe UI",system-ui,sans-serif}h1{font-size:18px;margin:0 0 14px;color:#fff}section{border:1px solid #233049;border-radius:12px;padding:12px 16px;margin:0 0 12px;background:#0d1420}section.new{border-color:#4f7fd6}h2{font-size:16px;margin:0;color:#fff}.tag{font-size:11px;background:#4f7fd6;color:#fff;border-radius:999px;padding:2px 8px;vertical-align:middle;margin-left:6px}.date{color:#7f8ba0;font-size:12px;margin:2px 0 8px}h3{font-size:14px;color:#9fc7ff;margin:12px 0 4px}ul{margin:4px 0 8px;padding-left:20px}li{margin:3px 0}strong{color:#fff}a{color:#7cb7ff}code{background:#1b2638;border-radius:4px;padding:1px 5px}p{margin:6px 0}</style></head>
<body><h1>What's new in Streamify</h1>${items}</body></html>`;
    }
    async function updateXml() {
        if (xmlCache.body && now() - xmlCache.at < 5 * 60_000) return xmlCache.body;
        const r = await latestRelease();
        let body = null;
        if (r?.updateXml) {
            try { const x = await fetchImpl(r.updateXml, { signal: AbortSignal.timeout(10_000) }); if (x.ok) body = (await x.text()).slice(0, 20_000); } catch { /* fall through */ }
            // The updater reads <version> as a plain 1.2.3(.4) number. Builds stamp "1.0.4+<commit>", which it can't read,
            // so it silently gave up and never offered the update. Keep only the numbers.
            // Download that exact release's zip. "latest/download" can still hand out the previous zip for a few minutes
            // after a release, and then the checksum (which belongs to the new one) fails.
            if (body && r.zip) body = body.replace(/<url>[^<]*<\/url>/i, `<url>${r.zip}</url>`);
            // Release notes open the Streamify page on our site, not the code host.
            if (body) body = body.replace(/<changelog>[^<]*<\/changelog>/i, `<changelog>${origin}/streamify/notes</changelog>`);
            if (body) body = body.replace(/<version>\s*v?([\d.]+)[^<]*<\/version>/i, (_, v) => `<version>${v.split(".").concat(["0", "0", "0"]).slice(0, Math.max(3, v.split(".").length)).join(".")}</version>`);
        }
        // No release yet: a version nobody is below, so the app never offers an update that isn't there
        body ??= `<?xml version="1.0" encoding="UTF-8"?>\n<item>\n    <version>0.0.0.0</version>\n    <url>https://github.com/${REPO}/releases</url>\n    <mandatory>false</mandatory>\n</item>\n`;
        xmlCache = { at: now(), body };
        return body;
    }

    // ----- the manual Twitch login page (for when the app's own login can't open a local port) -----
    function twitchLoginPage() {
        const redirect = origin + "/streamify/twitch-login";
        const auth = twitchClientId ? `https://id.twitch.tv/oauth2/authorize?response_type=token&client_id=${encodeURIComponent(twitchClientId)}&redirect_uri=${encodeURIComponent(redirect)}&scope=${encodeURIComponent(STREAMIFY_TWITCH_SCOPES.join(" "))}&force_verify=true` : "";
        return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Streamify · Twitch login</title><link rel="icon" href="/streamify/logo.png">
<style>
:root{color-scheme:dark}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(1200px 600px at 20% -10%,#1d2a44 0,#0b0f17 55%);color:#e6edf6;font:15px/1.5 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
.card{width:min(520px,calc(100vw - 32px));background:#111826;border:1px solid #233049;border-radius:18px;padding:28px;box-shadow:0 20px 60px #0008}
.brand{display:flex;align-items:center;gap:12px;margin-bottom:18px}.brand img{width:40px;height:40px;border-radius:10px}.brand b{font-size:20px;letter-spacing:.01em}
p{color:#a9b4c6;margin:0 0 14px}.btn{display:inline-flex;align-items:center;gap:8px;background:#66c0f4;color:#06121e;border:0;border-radius:10px;padding:11px 18px;font-weight:800;font-size:15px;text-decoration:none;cursor:pointer}
.btn.twitch{background:#9146ff;color:#fff}.tok{display:flex;gap:8px;margin:14px 0}.tok input{flex:1;background:#0b111c;border:1px solid #233049;border-radius:10px;color:#e6edf6;padding:10px;font:13px ui-monospace,Consolas,monospace}
.warn{background:#2a1d12;border:1px solid #5a3a1a;color:#f5c58a;border-radius:10px;padding:10px 12px;font-size:13px}.small{font-size:13px;color:#7f8ba0}[hidden]{display:none!important}
</style></head><body><main class="card">
<div class="brand"><img src="/streamify/logo.png" alt=""><b>Streamify</b></div>
<section id="start"><p>Use this if Streamify's normal Twitch login doesn't open. Log in with Twitch here, then paste the code into Streamify's <b>Manual login</b> window.</p>
${auth ? `<a class="btn twitch" href="${escHtml(auth)}">Log in with Twitch</a>` : `<div class="warn">Twitch login isn't set up on this site yet.</div>`}</section>
<section id="done" hidden><p>Copy this code and paste it into Streamify. Treat it like a password: anyone with it can act as your Twitch account in chat.</p>
<div class="tok"><input id="code" type="password" readonly aria-label="Your Twitch code"><button class="btn" id="copy" type="button">Copy</button></div>
<p class="small">The code is only shown here, in your browser. Steam Value Checker never sees or stores it.</p></section>
<section id="fail" hidden><div class="warn" id="why"></div></section>
</main><script>
(function(){var h=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search),t=h.get("access_token");
if(t){document.getElementById("start").hidden=true;document.getElementById("done").hidden=false;var i=document.getElementById("code");i.value=t;history.replaceState(null,"",location.pathname);
document.getElementById("copy").onclick=function(){i.type="text";i.select();try{navigator.clipboard.writeText(t)}catch(e){document.execCommand("copy")}this.textContent="Copied";i.type="password"}}
else if(q.get("error")){document.getElementById("start").hidden=true;document.getElementById("fail").hidden=false;document.getElementById("why").textContent="Twitch said: "+(q.get("error_description")||q.get("error"))+". Try again."}})();
</script></body></html>`;
    }

    /** Handles Streamify's addresses. Returns true when it answered. */
    async function handle(req, res, url) {
        const path = url.pathname;
        if (path.startsWith("/booster/")) return boosterRoute(req, res, path);
        if (!path.startsWith("/api/streamify/v1/") && !path.startsWith("/streamify/") && path !== "/api/premium-status") return false;

        // ----- public pages -----
        if (req.method === "GET" && path === "/streamify/twitch-login") { send(res, 200, twitchLoginPage(), { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" }); return true; }
        if (req.method === "GET" && (path === "/streamify/logo.png" || path === "/streamify/twitch.png")) {
            const buf = await readFile(join(publicDir, "streamify-logo.png")).catch(() => null);
            if (!buf) throw new HttpError(404, "Not found.");
            send(res, 200, buf, { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" }); return true;
        }
        // The release workflow pings this right after publishing, so the update feed switches to the new version at once.
        // It only makes us re-read GitHub's public release info (at most every 20 seconds), so it needs no secret.
        // ----- tips: a small page with amounts, each one opens a Square checkout -----
        if (req.method === "GET" && path === "/streamify/support") {
            const html = supportPage(url.searchParams.get("thanks") === "1", url.searchParams.get("err") || "");
            send(res, 200, html, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": pageCsp(html) + "; form-action 'self'" }); return true;
        }
        if (req.method === "GET" && path === "/streamify/support/go") {
            const ip = clientIp(req) ?? "?", t = now(), hits = (tipHits.get(ip) ?? []).filter(x => t - x < 60_000);
            const back = m => { res.writeHead(303, { Location: `/streamify/support?err=${encodeURIComponent(m)}` }); res.end(); };
            if (hits.length >= 8) return back("Slow down a little and try again in a minute."), true;
            hits.push(t); tipHits.set(ip, hits); if (tipHits.size > 5000) tipHits.clear();
            const dollars = Number(String(url.searchParams.get("amount") ?? "").replace(/[^0-9.]/g, ""));
            try {
                if (!square?.enabled) throw new Error("Tips aren't switched on right now. Thanks for thinking of it!");
                const go = await square.donate({ cents: dollars * 100, project: "Streamify", redirectUrl: `${origin}/streamify/support?thanks=1` });
                res.writeHead(303, { Location: go }); res.end();
            } catch (e) { back(String(e?.message ?? "Square couldn't start the checkout.").slice(0, 120)); }
            return true;
        }
        if (req.method === "GET" && path === "/streamify/notes") {
            const html = notesPage(await releaseNotes());
            send(res, 200, html, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": pageCsp(html) }); return true;
        }
        if (req.method === "POST" && path === "/streamify/release-published") {
            if (now() - lastPing > 20_000) { lastPing = now(); rel = { at: 0, data: rel.data }; xmlCache = { at: 0, body: null }; notesCache = { at: 0, list: notesCache.list }; }
            const r = await latestRelease();
            json(res, 200, { ok: true, tag: r?.tag ?? null }); return true;
        }
        if (req.method === "GET" && /^\/streamify\/update(-beta|-dev)?\.xml$/.test(path)) { send(res, 200, await updateXml(), { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=600" }); return true; }
        if (req.method === "GET" && path === "/streamify/latest.json") { // the Mac app's update check
            const r = await latestRelease();
            send(res, r ? 200 : 503, JSON.stringify(r ? { tag: r.tag, mac_arm64: r.macArm, mac_intel: r.macIntel, windows: r.exe ?? r.zip } : { error: "Couldn't check right now." }), { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
            return true;
        }
        if (req.method === "GET" && path === "/streamify/download/mac") { // Apple Silicon unless ?arch=intel
            const r = await latestRelease(), to = url.searchParams.get("arch") === "intel" ? r?.macIntel ?? r?.oldMac?.intel : r?.macArm ?? r?.oldMac?.arm;
            if (!to) throw new HttpError(503, "The Mac download isn't available right now. Try again in a minute.");
            res.writeHead(302, { Location: to, "Cache-Control": "no-store" }); res.end(); return true;
        }
        if (req.method === "GET" && path === "/streamify/download") {
            const r = await latestRelease();
            // The single Streamify.exe when the release has one; older releases only had the zip
            res.writeHead(302, { Location: r?.exe ?? r?.zip ?? `https://github.com/${REPO}/releases`, "Cache-Control": "no-store" }); res.end(); return true;
        }
        if (req.method === "GET" && path === "/streamify/live") return overlayFeed(req, res, url);
        if (req.method === "GET" && path === "/streamify/lyrics") return lyricsFor(req, res, url);
        if (req.method === "GET" && path === "/streamify/recap") return recapFor(req, res, url);
        // Help pages the app links to (public, no sign-in)
        const helpAt = path.match(/^\/streamify\/help(?:\/([a-z0-9-]*))?\/?$/i);
        if (req.method === "GET" && helpAt) {
            const html = await help.render(helpAt[1] || "index");
            if (!html) { res.writeHead(302, { Location: "/streamify/help/", "Cache-Control": "no-store" }); res.end(); return true; }
            send(res, 200, html, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": pageCsp(html) }); return true;
        }
        if (req.method === "GET" && path === "/streamify/queue") { send(res, 200, QUEUE_PAGE, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": QUEUE_CSP, "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex" }); return true; }
        if (req.method === "GET" && /^\/streamify\/request\/[A-Za-z0-9-]{8,64}$/.test(path)) { send(res, 200, REQUEST_PAGE, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": REQUEST_CSP, "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" }); return true; }
        const setAt = path.match(/^\/streamify\/setlist\/([A-Za-z0-9-]{8,64})$/);
        if (req.method === "GET" && setAt) {
            const link = db.streamifyByUuid(setAt[1]);
            const on = link && db.getMeta?.(`sfyset:${link.user_id}`) === "1";
            const html = on ? setlistPage(db, link, url.searchParams.get("day"), setAt[1]) : setlistPage(null);
            send(res, on ? 200 : 404, html, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": pageCsp(html), "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" });
            return true;
        }
        if (path.startsWith("/streamify/")) return false; // anything else under /streamify is the dashboard page itself

        // ----- the app's API -----
        const key = `${req.method} ${path.slice("/api/streamify/v1".length) || "/"}`;
        // sound levels come several times a second from a signed-in app, so they skip the per-address limit (they're checked against the token instead)
        const signedIn = key === "POST /levels" || key === "POST /crowd" || key === "POST /auth" ? null : readToken(bearer(req));
        // song changes never wait: a signed-in app's song upload isn't counted at all
        const lim = key === "POST /levels" || key === "POST /crowd" || (key === "POST /song" && signedIn) ? null : key === "POST /auth" ? authLimit.hit(clientIp(req)) : signedIn ? (isPro(signedIn.userId) ? proLimit : appLimit).hit(signedIn.userId) : limiter?.hit(clientIp(req));
        if (lim && !lim.ok) throw new HttpError(429, `Slow down. Try again in ${lim.retryAfterS}s.`);
        const body = ["POST", "PATCH", "PUT"].includes(req.method) ? await readJson(req, path.endsWith("/user_settings") ? MAX_SETTINGS_CHARS + 10_000 : 64_000) : {};

        if (path === "/api/premium-status") { // the app's "is my account linked" check, with the account token itself
            const l = db.streamifyByToken(bearer(req));
            if (!l) throw new HttpError(401, "That Streamify token isn't valid. Make a new one on your Streamify page.");
            ok(res, { isPremium: true }); return true;
        }

        // ----- help from inside the apps: reports, questions and the answers to them -----
        if (key.endsWith(" /help") || key.endsWith(" /help/reply") || key.endsWith(" /help/close")) {
            if (!tickets) throw new HttpError(503, "The help desk isn't available right now.");
            // Signed in, it's their account. Otherwise a secret only that copy of the app knows, so a broken sign-in can still be reported.
            const secret = String(req.headers["x-help-key"] ?? "");
            const me = signedIn ? { id: signedIn.userId, name: db.getMeta?.(`sfyname:${signedIn.userId}`) || null }
                : /^[a-f0-9]{32,64}$/.test(secret) ? { id: "app:" + createHash("sha256").update(secret).digest("hex").slice(0, 24), name: null } : null;
            if (!me) throw new HttpError(401, "Update the app and try again.");
            // what they sent before signing in still belongs to them
            const ids = [me.id, ...(signedIn && /^[a-f0-9]{32,64}$/.test(secret) ? ["app:" + createHash("sha256").update(secret).digest("hex").slice(0, 24)] : [])];
            const own = id => { const t = db.getTicket(Number(id) || 0); if (!t || !ids.includes(t.user_id)) throw new HttpError(404, "I can't find that one."); return t; };
            const line = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").slice(0, n);
            const lines = (v, n, w) => (Array.isArray(v) ? v.slice(-n).map(x => line(x, w)) : []);
            try {
                if (key === "GET /help") {
                    const mine = ids.flatMap(id => db.listTickets({ userId: id, limit: 30 })).sort((a, b) => b.updated_at - a.updated_at).slice(0, 30);
                    ok(res, { tickets: mine.map(t => ({ id: t.id, subject: t.subject, status: t.status, kind: t.tags.includes("bug") ? "bug" : t.tags.includes("idea") ? "idea" : "help", updated_at: t.updated_at,
                        messages: db.listTicketMessages(t.id).filter(m => m.role !== "system").slice(-60).map(m => ({ id: m.id, staff: m.role === "staff", body: m.body, at: m.at })) })) }); return true;
                }
                if (key === "POST /help") {
                    const l = helpLimit.hit(signedIn ? me.id : clientIp(req));
                    if (!l.ok) throw new HttpError(429, "That's a lot of reports in a row. Try again in a few minutes.");
                    const app = ["streamify", "booster"].includes(body?.app) ? body.app : "streamify", i = body?.info ?? {};
                    const context = body?.details === false ? { version: line(i.version, 30) } : {
                        version: line(i.version, 30), system: line(i.system, 120), player: line(i.player, 60), page: line(i.page, 60), uptime: line(i.uptime, 40), signedIn: signedIn ? "Yes" : "No",
                        trail: lines(body?.trail, 60, 200), log: lines(body?.log, 120, 300) };
                    const r = await tickets.open({ userId: me.id, userName: me.name ?? (line(body?.name, 40).trim() || "App user"), subject: body?.subject, body: body?.body, kind: ["bug", "idea"].includes(body?.kind) ? body.kind : "help", source: app, context });
                    ok(res, { id: r.id }); return true;
                }
                if (key === "POST /help/reply") { const t = own(body?.id); await tickets.reply(t.id, { authorId: t.user_id, role: "user", body: body?.body }); ok(res, {}); return true; }
                if (key === "POST /help/close") { const t = own(body?.id); await tickets.close(t.id, { by: t.user_id }); ok(res, {}); return true; }
            } catch (e) { throw e instanceof UserError ? new HttpError(400, e.message) : e; }
        }

        switch (key) {
            case "GET /config": ok(res, { twitchClientId, dashboardUrl: origin + "/streamify" }); return true;
            case "GET /status": ok(res, { maintenance: false, message: "", until: null }); return true;
            case "GET /motd": ok(res, []); return true;
            case "POST /telemetry": ok(res, {}); return true;
            case "POST /login/start": { // the app asks for a sign-in code
                sweepLogins();
                if (logins.size > 5000) throw new HttpError(503, "Too many sign-ins at once. Try again in a minute.");
                let code = newCode(); while (logins.has(code)) code = newCode();
                const device = randomBytes(24).toString("base64url");
                logins.set(code, { device, name: String(body?.device_name ?? "Streamify").replace(/[\u0000-\u001f]/g, "").slice(0, 60) || "Streamify", at: now(), token: null, who: "" });
                ok(res, { code, device, url: `${origin}/link-app?code=${encodeURIComponent(code)}`, interval: 2, expires_in: 600 }); return true;
            }
            case "POST /login/poll": { // and checks every couple of seconds whether you've approved it
                sweepLogins();
                const dev = String(body?.device ?? "");
                const hit = [...logins].find(([, v]) => v.device === dev && dev.length > 20);
                if (!hit) throw new HttpError(410, "This sign-in ran out. Start again.");
                if (!hit[1].token) { ok(res, { pending: true }); return true; }
                logins.delete(hit[0]);
                ok(res, { token: hit[1].token, name: hit[1].who }); return true;
            }
            case "POST /auth": {
                const l = db.streamifyByToken(String(body?.token ?? ""));
                if (!l) throw new HttpError(401, "That Streamify token isn't valid. Make a new one on your Streamify page.");
                db.noteStreamifySeen(l.user_id, body?.twitch_id ? String(body.twitch_id) : null);
                sweep();
                const t = issue(l);
                ok(res, { access_token: t, token_type: "Bearer", expires_in: ACCESS_TTL_S, uuid: l.uuid, name: db.getMeta?.(`sfyname:${l.user_id}`) ?? "", supporter: isPro(l.user_id) }); return true;
            }
            case "POST /webrequests/take": { // the app asks for new requests from the web request page every few seconds
                const a = who(req);
                if (db.getMeta?.(`sfyreq:${a.userId}`) !== "1") { ok(res, { requests: [] }); return true; }
                ok(res, { requests: db.takeWebRequests(a.userId, 5).map(r => ({ id: r.id, track: r.track, requester: r.by_name })) }); return true;
            }
            case "POST /webrequests/result": {
                const a = who(req);
                db.reportWebRequest(a.userId, Number(body?.id) || 0, Boolean(body?.ok), body?.message);
                ok(res, {}); return true;
            }
            case "POST /song": {
                const a = who(req), n = body?.next;
                db.setStreamifyNow(a.userId, {
                    title: pick(body, "Title", "title") ?? "", artist: pick(body, "Artists", "artists", "artist") ?? "", cover: body?.cover, songId: body?.song_id,
                    player: body?.playertype, requester: pick(body, "Requester", "requester"),
                    next: n && (n.title || n.artist) ? { title: n.title, artist: n.artist, requester: n.requester, cover: n.albumcover } : null,
                    durationMs: body?.duration_ms, progressMs: body?.progress_ms, playing: body?.playing
                });
                pushNow(a.userId);
                ok(res, {}); return true;
            }
            case "POST /levels": { // a batch of sound levels; the answer tells the app whether anyone wants them
                // never answers "sign in again": sound levels are optional, and a 401 here made older apps re-sign-in several times a second
                const a = readToken(bearer(req));
                if (!a) { ok(res, { watch: false }); return true; }
                const d = String(body?.d ?? ""), f = Number(body?.f), m = Number(body?.m);
                const watching = (vizWatchers.get(a.userId)?.size ?? 0) > 0;
                if (watching && d.length <= 1200 && /^[A-Za-z0-9+/=]*$/.test(d) && Number.isFinite(f) && Number.isFinite(m)) pushViz(a.userId, { d, f: Math.floor(f), m: Math.floor(m) });
                ok(res, { watch: watching }); return true;
            }
            case "POST /crowd": { // what's happening on the Crowd page; says whether the overlay is open anywhere
                const a = readToken(bearer(req));
                if (!a) { ok(res, { watch: false }); return true; }
                ok(res, { taken: setCrowd(a.userId, body), watch: (crowdWatchers.get(a.userId)?.size ?? 0) > 0 }); return true;
            }
            case "GET /queue": { // public by the widget id, as it always was (overlays read it)
                const l = db.streamifyByUuid(url.searchParams.get("uuid") ?? "");
                ok(res, l ? db.streamifyQueue(l.user_id).map(r => ({ ...requestView(r, l.uuid), Titel: r.title, played: 0 })) : []); return true;
            }
            case "POST /queue": {
                const a = who(req), q = body?.queueItem ?? body?.queueitem ?? {};
                const id = db.addStreamifyRequest(a.userId, {
                    trackid: pick(q, "Trackid", "trackid"), artist: pick(q, "Artist", "artist"), title: pick(q, "Title", "title"), length: pick(q, "Length", "length"),
                    requester: pick(q, "Requester", "requester"), albumcover: pick(q, "Albumcover", "albumcover"), player: pick(q, "PlayerType", "playerType"), streamId: pick(q, "StreamId", "streamId") ?? body?.streamId
                });
                const row = db.streamifyQueue(a.userId).find(r => r.id === id);
                // Always hand back the full request, even if it already rolled out of the open queue.
                ok(res, requestView(row ?? { id, trackid: pick(q, "Trackid", "trackid"), artist: pick(q, "Artist", "artist") ?? "", title: pick(q, "Title", "title") ?? "", length: pick(q, "Length", "length"),
                    requester: pick(q, "Requester", "requester"), albumcover: pick(q, "Albumcover", "albumcover"), player: pick(q, "PlayerType", "playerType"), stream_id: pick(q, "StreamId", "streamId") }, a.uuid)); return true;
            }
            case "PATCH /queue": {
                const a = who(req), id = Number(pick(body, "queueid", "Queueid"));
                if (Number.isInteger(id) && id > 0) db.markStreamifyPlayed(a.userId, id);
                ok(res, {}); return true;
            }
            case "POST /queue_delete": { const a = who(req); db.clearStreamifyQueue(a.userId); ok(res, {}); return true; }
            case "GET /user_settings": {
                const a = who(req);
                ok(res, { revisions: db.streamifySettings(a.userId).map(r => ({ id: r.id, schemaVersion: r.schema, createdAt: new Date(r.created).toISOString(), settings: r.settings })) }); return true;
            }
            case "POST /user_settings": {
                const a = who(req), s = String(body?.settings ?? "");
                if (!s || s.length > MAX_SETTINGS_CHARS || !/^[A-Za-z0-9+/=]+$/.test(s)) throw new HttpError(400, "Those settings don't look right.");
                db.saveStreamifySettings(a.userId, s, body?.schemaVersion);
                ok(res, {}); return true;
            }
            case "POST /youtube/meta": {
                who(req);
                const id = String(body?.videoId ?? "");
                if (!/^[A-Za-z0-9_-]{11}$/.test(id)) throw new HttpError(400, "That isn't a YouTube video id.");
                const r = await fetchImpl(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent("https://www.youtube.com/watch?v=" + id)}`, { signal: AbortSignal.timeout(8000) }).catch(() => null);
                if (!r?.ok) throw new HttpError(404, "YouTube didn't know that video.");
                const d = await r.json();
                ok(res, { Title: String(d.title ?? ""), VideoId: id, Artists: [String(d.author_name ?? "").replace(/\s+-\s+Topic$/, "")].filter(Boolean), Album: "", Duration: "", ThumbnailUrl: d.thumbnail_url ?? "", Views: "" });
                return true;
            }
        }
        if (req.method === "GET" && path.startsWith("/api/streamify/v1/canvas/")) throw new HttpError(404, "No canvas.");
        throw new HttpError(404, "Not found.");
    }

    return { handle, latestRelease, lyricsForNp, appLogin };
}

/** A tight policy for our own self-contained pages: only their exact inline script and style may run. */
const hashes = (html, tag) => [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map(m => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`).join(" ");
export const pageCsp = html => `default-src 'none'; script-src ${hashes(html, "script") || "'none'"}; style-src ${hashes(html, "style") || "'none'"}; img-src 'self' https:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;

/** A stream's setlist for viewers: every song played that day, with who asked for it and links to find it. Only when the streamer turned it on. */
function setlistPage(db, link, dayParam, uuid) {
    const head = title => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHtml(title)}</title><meta name="robots" content="noindex">
<link rel="icon" type="image/png" href="/streamify/logo.png"><style>
:root{--bg:#0f1724;--panel:#162134;--line:rgba(148,176,214,.14);--text:#cdd9e8;--muted:#8396ad;--accent:#4da3ff;--accent2:#7c6cff;--head:#eef4fb}
@media (prefers-color-scheme:light){:root{--bg:#e4eaf3;--panel:#f4f7fb;--line:rgba(20,40,80,.2);--text:#1f2d44;--muted:#4a5c75;--accent:#165fc0;--accent2:#6a55ec;--head:#0f1b2d}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:760px;margin:0 auto;padding:28px 18px}h1{display:flex;align-items:center;gap:12px;margin:0 0 4px;color:var(--head);font-size:26px}h1 img{width:34px;height:34px;border-radius:9px}
p.sub{margin:0 0 16px;color:var(--muted)}.days{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px}.days a{padding:6px 12px;border-radius:999px;border:1px solid var(--line);color:var(--text);text-decoration:none;font-size:13.5px}.days a.on{background:var(--accent);border-color:var(--accent);color:#fff}
.stats{display:flex;gap:10px;margin:0 0 18px;flex-wrap:wrap}.stats div{flex:1;min-width:120px;padding:12px;border-radius:14px;background:var(--panel);border:1px solid var(--line)}.stats b{display:block;font-size:22px;color:var(--head)}.stats span{color:var(--muted);font-size:13px}
ol{list-style:none;margin:0;padding:0;display:grid;gap:8px}li{display:grid;grid-template-columns:58px 48px 1fr auto;gap:12px;align-items:center;padding:8px 12px;background:var(--panel);border:1px solid var(--line);border-radius:14px}
li time{color:var(--muted);font-size:13px;font-variant-numeric:tabular-nums}li img,li .ph{width:48px;height:48px;border-radius:9px;object-fit:cover;background:linear-gradient(135deg,var(--accent),var(--accent2))}
li>div{min-width:0}li b{display:block;color:var(--head);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}li span{color:var(--muted);font-size:13.5px}li .req{color:var(--accent);font-size:12.5px}
li .rate{font-size:12.5px;color:var(--muted)}.fav{margin:0 0 16px;padding:12px 14px;border-radius:14px;background:var(--panel);border:1px solid var(--accent)}.fav b{color:var(--head)}.fav span{color:var(--muted)}li .find{display:flex;gap:6px}li .find a{font-size:12px;padding:4px 8px;border-radius:8px;border:1px solid var(--line);color:var(--text);text-decoration:none}
.empty{padding:28px;text-align:center;color:var(--muted);background:var(--panel);border:1px dashed var(--line);border-radius:14px}footer{margin-top:24px;color:var(--muted);font-size:13px;text-align:center}footer a{color:var(--accent)}
@media (max-width:560px){li{grid-template-columns:48px 1fr}li time,li .find{display:none}}
</style></head><body><main>`;
    const foot = `<footer>Made with <a href="https://steamvaluechecker.com/streamify">Streamify</a></footer></main></body></html>`;
    if (!db) return head("Setlist · Streamify") + `<h1><img src="/streamify/logo.png" alt="">Setlist</h1><div class="empty">This setlist isn't public.</div>` + foot;
    const DAY = 86400_000, days = db.streamifyDays(link.user_id, Date.now() - 60 * DAY).slice(0, 14);
    const picked = /^\d{4}-\d{2}-\d{2}$/.test(dayParam ?? "") ? dayParam : days[0] ? new Date(days[0].day * DAY).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
    const from = Date.parse(picked + "T00:00:00Z"), plays = Number.isFinite(from) ? db.streamifyPlaysBetween(link.user_id, from, from + DAY, 400) : [];
    const people = new Set(plays.filter(p => p.requester).map(p => p.requester)), reqs = plays.filter(p => p.requester).length;
    const fav = plays.filter(p => p.likes > 0).sort((a, b) => (b.likes - b.dislikes) - (a.likes - a.dislikes))[0] ?? null;
    const pretty = d => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
    const q = p => encodeURIComponent(`${p.title} ${p.artist ?? ""}`.trim());
    const rows = plays.map(p => `<li><time data-at="${p.at}">${new Date(p.at).toISOString().slice(11, 16)}</time>${p.cover && /^https:\/\//.test(p.cover) ? `<img src="${escHtml(p.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<div class="ph"></div>`}<div><b>${escHtml(p.title)}</b><span>${escHtml(p.artist ?? "")}</span>${p.requester ? `<div class="req">requested by ${escHtml(p.requester)}</div>` : ""}${p.likes || p.dislikes ? `<div class="rate">👍 ${p.likes} · 👎 ${p.dislikes}</div>` : ""}</div><div class="find"><a href="https://open.spotify.com/search/${q(p)}" target="_blank" rel="noopener">Spotify</a><a href="https://music.youtube.com/search?q=${q(p)}" target="_blank" rel="noopener">YouTube</a></div></li>`).join("");
    const dayLinks = days.map(d => { const iso = new Date(d.day * DAY).toISOString().slice(0, 10); return `<a href="/streamify/setlist/${escHtml(uuid)}?day=${iso}"${iso === picked ? ' class="on"' : ""}>${escHtml(pretty(iso))}</a>`; }).join("");
    return head(`Setlist for ${pretty(picked)} · Streamify`) + `<h1><img src="/streamify/logo.png" alt="">Stream setlist</h1><p class="sub">Every song played on ${escHtml(pretty(picked))}, in order.</p>`
        + (dayLinks ? `<nav class="days">${dayLinks}</nav>` : "")
        + `<div class="stats"><div><b>${plays.length}</b><span>songs</span></div><div><b>${reqs}</b><span>requests</span></div><div><b>${people.size}</b><span>people requested</span></div></div>`
        + (fav ? `<div class="fav">🏆 Chat's favorite: <b>${escHtml(fav.title)}</b>${fav.artist ? " · " + escHtml(fav.artist) : ""} <span>(👍 ${fav.likes})</span></div>` : "")
        + (rows ? `<ol>${rows}</ol>` : `<div class="empty">No songs that day.</div>`)
        + `<script>document.querySelectorAll("time[data-at]").forEach(function(t){var d=new Date(Number(t.dataset.at));t.textContent=d.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});});</script>` + foot;
}

/** The app's "open the queue in a browser" page: the open song requests, refreshed every few seconds. */
function queuePage() {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Song requests · Streamify</title>
<link rel="icon" type="image/png" href="/streamify/logo.png"><style>
:root{--bg:#0f1724;--panel:#162134;--panel2:#1b2a40;--line:rgba(148,176,214,.14);--text:#cdd9e8;--muted:#8396ad;--accent:#4da3ff;--accent2:#7c6cff;--head:#eef4fb}
@media (prefers-color-scheme:light){:root{--bg:#e4eaf3;--panel:#f4f7fb;--panel2:#e6edf6;--line:rgba(20,40,80,.2);--text:#1f2d44;--muted:#4a5c75;--accent:#165fc0;--accent2:#6a55ec;--head:#0f1b2d}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:720px;margin:0 auto;padding:28px 18px}h1{display:flex;align-items:center;gap:12px;margin:0 0 4px;color:var(--head);font-size:26px}h1 img{width:34px;height:34px;border-radius:9px}
p.sub{margin:0 0 20px;color:var(--muted)}ol{list-style:none;margin:0;padding:0;display:grid;gap:10px}
li{display:grid;grid-template-columns:34px 56px 1fr auto;gap:12px;align-items:center;padding:10px 14px;background:var(--panel);border:1px solid var(--line);border-radius:14px}
li .n{font-weight:700;color:var(--muted);text-align:center}li img,li .ph{width:56px;height:56px;border-radius:10px;object-fit:cover;background:linear-gradient(135deg,var(--accent),var(--accent2))}
li b{display:block;color:var(--head);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}li span{color:var(--muted);font-size:13.5px}li .who{font-size:13px;color:var(--muted);text-align:right}
li:first-child{border-color:var(--accent)}.empty{padding:28px;text-align:center;color:var(--muted);background:var(--panel);border:1px dashed var(--line);border-radius:14px}
li>div{min-width:0}
</style></head><body><main><h1><img src="/streamify/logo.png" alt="">Song requests</h1><p class="sub" id="sub">Loading the queue…</p><ol id="q"></ol></main>
<script>
const id=new URLSearchParams(location.search).get("id")||"",q=document.getElementById("q"),sub=document.getElementById("sub");
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
async function load(){
  if(!/^[0-9a-f]{32}$/i.test(id)){sub.textContent="This link is missing its queue id. Open it again from Streamify.";return}
  try{
    const r=await fetch("/api/streamify/v1/queue?uuid="+encodeURIComponent(id),{cache:"no-store"});const list=r.ok?await r.json():[];
    sub.textContent=list.length?list.length+(list.length===1?" song":" songs")+" waiting. Updates by itself.":"Updates by itself.";
    q.replaceChildren(...(list.length?list.map((s,i)=>{const li=el("li");li.append(el("span","n",String(i+1)));
      if(/^https:/.test(s.albumcover||"")){const im=el("img");im.src=s.albumcover;im.alt="";im.referrerPolicy="no-referrer";li.append(im)}else li.append(el("div","ph"));
      const d=el("div");d.append(el("b",null,s.title||"Unknown song"),el("span",null,s.artist||""));li.append(d,el("div","who",s.requester?"Requested by "+s.requester:""));return li})
      :[el("div","empty","No song requests right now.")]));
  }catch{sub.textContent="Couldn't load the queue. Trying again…"}
}
load();setInterval(load,8000);
</script></body></html>`;
}
const QUEUE_PAGE = queuePage(), QUEUE_CSP = pageCsp(QUEUE_PAGE);

/** The page viewers use to send the streamer a song request. Everything on it comes from /api/streamify/request. */
function requestPage() {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Request a song · Streamify</title><meta name="robots" content="noindex">
<link rel="icon" type="image/png" href="/streamify/logo.png"><style>
:root{--bg:#0f1724;--panel:#162134;--panel2:#1b2a40;--line:rgba(148,176,214,.14);--text:#cdd9e8;--muted:#8396ad;--accent:#4da3ff;--accent2:#7c6cff;--head:#eef4fb;--ok:#34d399;--bad:#f87171}
@media (prefers-color-scheme:light){:root{--bg:#e4eaf3;--panel:#f4f7fb;--panel2:#e6edf6;--line:rgba(20,40,80,.2);--text:#1f2d44;--muted:#4a5c75;--accent:#165fc0;--accent2:#6a55ec;--head:#0f1b2d;--ok:#047857;--bad:#b91c1c}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:640px;margin:0 auto;padding:28px 18px 40px}h1{display:flex;align-items:center;gap:12px;margin:0 0 4px;color:var(--head);font-size:26px}h1 img{width:36px;height:36px;border-radius:10px}
.sub{margin:0 0 18px;color:var(--muted)}.sub a{color:var(--accent)}.chip{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12.5px;font-weight:700;margin-left:6px;vertical-align:middle}
.chip.on{background:rgba(52,211,153,.15);color:var(--ok)}.chip.off{background:rgba(248,113,113,.15);color:var(--bad)}
.card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:16px;margin:0 0 14px}.card h2{margin:0 0 10px;font-size:15px;color:var(--head)}
.np{display:flex;gap:14px;align-items:center}.np img,.np .ph{width:72px;height:72px;border-radius:12px;object-fit:cover;flex:none;background:linear-gradient(135deg,var(--accent),var(--accent2))}
.np b{display:block;color:var(--head);font-size:17px}.np span{color:var(--muted)}.np .req{color:var(--accent);font-size:13px}
form{display:flex;gap:8px}input{flex:1;min-width:0;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:var(--head);font:inherit}input:focus{outline:2px solid var(--accent);border-color:transparent}
button,.btn{padding:12px 18px;border-radius:12px;border:0;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font:700 15px/1 inherit;cursor:pointer;text-decoration:none;display:inline-block}button:disabled{opacity:.6;cursor:wait}
.hint{color:var(--muted);font-size:13px;margin:8px 0 0}.msg{margin:10px 0 0;font-size:14px}.msg.ok{color:var(--ok)}.msg.bad{color:var(--bad)}
ol,ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}.q{display:grid;grid-template-columns:44px 1fr;gap:10px;align-items:center}.q img,.q .ph{width:44px;height:44px;border-radius:8px;object-fit:cover;background:linear-gradient(135deg,var(--accent),var(--accent2))}
.q b{display:block;color:var(--head);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.q span{color:var(--muted);font-size:13px}.q>div{min-width:0}
.mine li{display:flex;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:10px;background:var(--panel2)}.mine .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.mine .s{flex:none;font-size:13px;font-weight:700}
.s.ok{color:var(--ok)}.s.failed{color:var(--bad)}.s.pending,.s.taken{color:var(--muted)}.why{display:block;color:var(--muted);font-size:12.5px;font-weight:400}
.fhint{margin:-4px 0 10px}.favs{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px}.fav{display:grid;grid-template-columns:40px 1fr;gap:10px;align-items:center;text-align:left;padding:8px;border-radius:12px;background:var(--panel2);border:1px solid var(--line);color:var(--text);font:inherit;cursor:pointer}
.fav:hover:not(:disabled){border-color:var(--accent)}.fav:disabled{cursor:default;opacity:.55}.fav img,.fav .ph{width:40px;height:40px;border-radius:8px;object-fit:cover}.fav>div{min-width:0}.fav b{display:block;color:var(--head);font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fav span{color:var(--muted);font-size:12.5px}
.bar{height:5px;border-radius:5px;background:var(--panel2);margin:12px 0 0;overflow:hidden}.bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--accent),var(--accent2));transition:width .5s linear}
.times{display:flex;justify-content:space-between;color:var(--muted);font-size:12px;margin-top:4px;font-variant-numeric:tabular-nums}
.lyr{margin:14px 0 0;padding:14px;border-radius:12px;background:var(--panel2);text-align:center}.lyr p{margin:0;transition:all .35s}.lyr .p,.lyr .n{color:var(--muted);font-size:14px}.lyr .c{color:var(--head);font-size:19px;font-weight:800;margin:6px 0}
.lyr small{display:block;margin-top:8px;color:var(--muted);font-size:11px}
.empty{color:var(--muted);text-align:center;padding:10px}footer{margin-top:22px;color:var(--muted);font-size:13px;text-align:center}footer a{color:var(--accent)}
</style></head><body><main>
<h1><img src="/streamify/logo.png" alt="">Request a song <span id="state"></span></h1><p class="sub" id="sub">Loading…</p>
<div class="card" id="nowcard" hidden><h2>Now playing</h2><div class="np" id="now"></div><div class="bar"><i id="pbar"></i></div><div class="times"><span id="tpos"></span><span id="tdur"></span></div><div class="lyr" id="lyr" hidden><p class="p" id="lp"></p><p class="c" id="lc"></p><p class="n" id="ln"></p><small>Sing along · lyrics from LRCLIB</small></div></div>
<div class="card"><h2>Your request</h2><div id="ask"></div></div>
<div class="card" id="minecard" hidden><h2>Your requests</h2><ul class="mine" id="mine"></ul></div>
<div class="card"><h2>Up next</h2><ol id="queue"></ol></div>
<div class="card" id="favcard" hidden><h2>Crowd favorites</h2><p class="hint fhint">The songs played most here lately. Tap one to request it.</p><div class="favs" id="favs"></div></div>
<div class="card" id="recentcard" hidden><h2>Just played</h2><ol id="recent"></ol></div>
<footer>Requests go straight to the streamer's <a href="https://steamvaluechecker.com/streamify">Streamify</a> app.</footer>
</main><script>
(function(){
var id=location.pathname.split("/").pop(),$=function(i){return document.getElementById(i)},busy=false,last=null;
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function art(u,c){if(u&&/^https:\\/\\//.test(u)){var i=el("img",c);i.src=u;i.alt="";i.loading="lazy";i.referrerPolicy="no-referrer";i.onerror=function(){i.replaceWith(el("div","ph"))};return i}return el("div","ph")}
var STATUS={pending:"Waiting",taken:"Sending…",ok:"Added ✓",failed:"Didn't make it"};
function hint(p){p=String(p||"").toLowerCase();if(p.indexOf("soundcloud")>=0)return "Paste a SoundCloud link. Spotify and YouTube Music links can work too.";if(p.indexOf("youtube")>=0||p.indexOf("pear")>=0||p.indexOf("ytm")>=0)return "Paste a YouTube link, or type the song and artist. Spotify and SoundCloud links can work too.";return "Paste a Spotify link, or type the song and artist. YouTube Music and SoundCloud links can work too."}
function draw(d){
  last=d;$("state").replaceChildren();var st=el("span","chip "+(d.open&&d.live?"on":"off"),d.open?(d.live?"Open":"Paused"):"Closed");$("state").append(st);
  $("sub").textContent="";
  if(d.channel){var a=el("a",null,"twitch.tv/"+d.channel);a.href="https://twitch.tv/"+d.channel;a.target="_blank";a.rel="noopener";$("sub").append("Send a song to ",a,". ")}
  $("sub").append(d.open?(d.live?(d.note||"Pick something good!"):"Requests open again when the streamer starts playing music."):"The streamer has requests turned off right now.");
  if(d.now){$("nowcard").hidden=false;var w=el("div");w.append(el("b",null,d.now.title),el("span",null,d.now.artist||""));if(d.now.requester)w.append(el("div","req","requested by "+d.now.requester));$("now").replaceChildren(art(d.now.cover),w)}else $("nowcard").hidden=true;
  if(!busy){var ask=$("ask");ask.replaceChildren();
    if(!d.signedIn){var p=el("p","hint","Sign in with Discord so the streamer knows who asked (and to keep spam out).");var b=el("a","btn","Sign in with Discord");b.href="/auth/login?next=sfyreq-"+id;ask.append(b,p)}
    else{var f=el("form"),i=el("input");i.type="text";i.maxLength=300;i.placeholder="Song link, or song and artist";i.required=true;var s=el("button",null,"Request");s.type="submit";if(!(d.open&&d.live)){i.disabled=true;s.disabled=true}f.append(i,s);
      var m=el("p","msg");var h=el("p","hint",hint(d.player)+" Up to "+d.limit+" an hour. Signed in as "+d.me+".");
      f.addEventListener("submit",function(e){e.preventDefault();busy=true;s.disabled=true;m.className="msg";m.textContent="Sending…";
        fetch("/api/streamify/request",{method:"POST",headers:{"Content-Type":"application/json","X-Requested-With":"dashboard"},body:JSON.stringify({id:id,track:i.value})}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})}).then(function(x){if(x.ok){m.className="msg ok";m.textContent="Sent! Streamify picks it up in a few seconds.";i.value=""}else{m.className="msg bad";m.textContent=(x.j&&x.j.error)||"That didn't go through."}}).catch(function(){m.className="msg bad";m.textContent="Couldn't reach the server."}).then(function(){busy=false;s.disabled=false;load()})});
      ask.append(f,h,m)}}
  var mine=$("mine");mine.replaceChildren();(d.mine||[]).forEach(function(r){var li=el("li"),t=el("span","t",r.track),s=el("span","s "+r.status,STATUS[r.status]||r.status);if(r.status==="failed"&&r.message)s.append(el("span","why",r.message));li.append(t,s);mine.append(li)});$("minecard").hidden=!(d.mine||[]).length;
  var can=d.signedIn&&d.open&&d.live,fv=$("favs");fv.replaceChildren();(d.favorites||[]).forEach(function(r){var b=el("button","fav"),w=el("div");b.type="button";w.append(el("b",null,r.title),el("span",null,(r.artist||"")+" · played "+r.plays+"×"));b.append(art(r.cover),w);b.disabled=!can;b.title=can?"Request this":(d.signedIn?"Requests are paused right now":"Sign in to request");
    b.addEventListener("click",function(){var i=document.querySelector("#ask input");if(!i||busy)return;i.value=r.title+(r.artist?" "+r.artist:"");i.form.requestSubmit()});fv.append(b)});$("favcard").hidden=!(d.favorites||[]).length;
  var rc=$("recent");rc.replaceChildren();(d.recent||[]).forEach(function(r){var li=el("li","q"),w=el("div");w.append(el("b",null,r.title),el("span",null,r.artist||""));li.append(art(r.cover),w);rc.append(li)});$("recentcard").hidden=!(d.recent||[]).length;
  var q=$("queue");q.replaceChildren();(d.queue||[]).forEach(function(r){var li=el("li","q"),w=el("div");w.append(el("b",null,r.title),el("span",null,(r.artist||"")+(r.requester?" · "+r.requester:"")));li.append(art(r.cover),w);q.append(li)});if(!(d.queue||[]).length)q.append(el("li","empty","Nothing waiting. Yours could be next!"));
}
function load(){fetch("/api/streamify/request?id="+encodeURIComponent(id),{cache:"no-store"}).then(function(r){if(!r.ok)throw r;return r.json()}).then(draw).catch(function(){$("sub").textContent="This request page doesn't exist."})}
load();setInterval(function(){if(!document.hidden&&!busy)load()},6000);
// the song's progress and the lyrics, live from the same feed the stream overlays use
var song=null,at=0,lines=[],lid="";
function fmt(x){x=Math.max(0,Math.floor(x));return Math.floor(x/60)+":"+("0"+x%60).slice(-2)}
function lyrics(sid){lid=sid;lines=[];$("lyr").hidden=true;fetch("/streamify/lyrics?sid="+encodeURIComponent(id),{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(d){if(!d||lid!==sid)return;lines=d.lines||[];$("lyr").hidden=!lines.length}).catch(function(){})}
if(window.EventSource){var es=new EventSource("/streamify/live?sid="+encodeURIComponent(id));es.addEventListener("np",function(ev){try{var n=JSON.parse(ev.data);song=n.on?n:null;at=performance.now();if(song&&song.id!==lid)lyrics(song.id);if(!song){lid="";lines=[];$("lyr").hidden=true}}catch(e){}})}
setInterval(function(){if(!song||!song.duration)return;var pos=(Number(song.position)||0)+(song.playing&&!song.paused?(performance.now()-at)/1000:0);pos=Math.min(pos,song.duration);
  $("pbar").style.width=(pos/song.duration*100).toFixed(1)+"%";$("tpos").textContent=fmt(pos);$("tdur").textContent=fmt(song.duration);
  if(lines.length){var ms=pos*1000,i=-1;for(var k=0;k<lines.length;k++){if(lines[k][0]<=ms)i=k;else break}
    $("lp").textContent=i>0?lines[i-1][1]:"";$("lc").textContent=i>=0?(lines[i][1]||"♪"):"♪";$("ln").textContent=lines[i+1]?lines[i+1][1]:""}},250);
})();
</script></body></html>`;
}
const REQUEST_PAGE = requestPage(), REQUEST_CSP = pageCsp(REQUEST_PAGE);
