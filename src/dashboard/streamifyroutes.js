// The dashboard's Streamify page: link the desktop app (a token), see what's playing and the request queue,
// top songs and requesters, and a day-by-day recap of what was played on stream.
import { HttpError } from "./http.js";
import { TAP } from "./streamifypage.js";

const DAY = 86400_000;
const dayStart = ms => Math.floor(ms / DAY) * DAY;

const MAX_BLOCKED = 200;

export function createStreamifyRoutes({ db, session, cooldown, now = () => Date.now(), latestRelease, readLooks, saveLooks, appLogin = null, page = null, playing = () => false, townKey = () => null }) {
    // viewers kept off the web request page: [{ id, name }]
    const blocked = userId => { try { const v = JSON.parse(db.getMeta(`sfyreqblock:${userId}`) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
    const requestNote = userId => db.getMeta(`sfyreqnote:${userId}`) || "";
    const top = (userId, field, since, limit) => db.streamifyTop(userId, field, since, limit).map(r => {
        if (field === "requester") return { name: r.k, plays: r.n };
        const [title, artist] = String(r.k).split("\u001f");
        return { title, artist, plays: r.n, cover: r.cover ?? null };
    });
    function overview(userId) {
        const l = db.streamifyLink(userId), t = now();
        const np = db.streamifyNow(userId);
        return {
            supporter: Number(db.getMeta("supporter:" + userId)) > t,
            linked: Boolean(l),
            link: l ? { hint: l.token_hint, created: l.created, lastSeen: l.last_seen ?? null, twitch: Boolean(l.twitch_id) } : null,
            // Ties the now-playing overlay to this account. It's the same id the app's song request widget has always used.
            overlayId: l?.uuid ?? null,
            // "live" = the app reported a song in the last 10 minutes
            now: np && np.title ? { title: np.title, artist: np.artist, cover: np.cover, requester: np.requester, player: np.player, next: np.next, at: np.at, live: t - np.at < 10 * 60_000 } : null,
            queue: db.streamifyQueue(userId, 50).map(r => ({ id: r.id, title: r.title, artist: r.artist, requester: r.requester, cover: r.albumcover, length: r.length, player: r.player })),
            stats: {
                plays30: db.streamifyPlayCount(userId, t - 30 * DAY), playsAll: db.streamifyPlayCount(userId, 0),
                songs: top(userId, "song", t - 30 * DAY, 10), requesters: top(userId, "requester", t - 30 * DAY, 10)
            },
            webreq: { on: db.getMeta(`sfyreq:${userId}`) === "1", limit: Number(db.getMeta(`sfyreqlim:${userId}`)) || 3, path: l?.uuid ? `/streamify/request/${l.uuid}` : null, pending: db.pendingWebRequests(userId), note: requestNote(userId), log: db.webRequestLog(userId, 25).map(r => ({ id: r.id, by: r.by_id, name: r.by_name.replace(/ \(web\)$/, ""), track: r.track, status: r.status, message: r.message, at: r.created })), blocked: blocked(userId) },
            setlist: { on: db.getMeta(`sfyset:${userId}`) === "1", path: l?.uuid ? `/streamify/setlist/${l.uuid}` : null },
            chat: { on: db.getMeta(`sfychat:${userId}`) === "1", channel: (db.allStreamLinks?.() ?? []).find(x => x.user_id === String(userId) && x.platform === "twitch")?.handle ?? null },
            days: db.streamifyDays(userId, dayStart(t) - 89 * DAY).map(d => ({ day: new Date(d.day * DAY).toISOString().slice(0, 10), plays: d.plays, requests: d.requests }))
        };
    }
    return {
        // ----- viewer memory -----
        "GET /api/streamify/viewers": async (req, body, url) => {
            const s = session(req);
            return { viewers: db.streamifyViewers(s.userId, String(url.searchParams.get("q") ?? "").slice(0, 40)) };
        },
        "GET /api/streamify/viewer": async (req, body, url) => {
            const s = session(req);
            const v = db.streamifyViewer(s.userId, url.searchParams.get("name"));
            if (!v) throw new HttpError(404, "No songs from that viewer yet.");
            return { viewer: v };
        },
        "POST /api/streamify/viewer": async (req, body) => {
            const s = session(req);
            db.setStreamifyViewerNote(s.userId, body?.name, body?.note, Array.isArray(body?.tags) ? body.tags : []);
            return { viewer: db.streamifyViewer(s.userId, body?.name) };
        },
        /** For visitors who aren't signed in: just the latest release, for the download button. */
        "GET /api/streamify/public": async () => {
            const release = await latestRelease().catch(() => null);
            return { release: release ? { tag: release.tag, name: release.name, published: release.published, download: release.exe || release.zip ? "/streamify/download" : null, exe: Boolean(release.exe), size: release.size ?? null, mac: Boolean(release.macArm ?? release.oldMac), macSize: release.macSize ?? release.oldMac?.size ?? null } : null };
        },
        "GET /api/streamify": async req => {
            const s = session(req);
            const release = await latestRelease().catch(() => null);
            return { ...overview(s.userId), release: release ? { tag: release.tag, name: release.name, url: release.url, published: release.published, download: release.exe || release.zip ? "/streamify/download" : null, size: release.size ?? null, exe: Boolean(release.exe), mac: Boolean(release.macArm ?? release.oldMac), macSize: release.macSize ?? release.oldMac?.size ?? null } : null };
        },
        // the studio's settings, for links that follow it and for opening the studio somewhere else
        "GET /api/streamify/looks": async (req, _b, url) => readLooks(session(req).userId, url.searchParams.get("kind") === "bot"),
        "POST /api/streamify/looks": async (req, body) => saveLooks(session(req).userId, body),
        /** A new token for the app. The old one stops working at once. Shown only in this answer. */
        "POST /api/streamify/token": async req => {
            const s = session(req);
            const undo = cooldown?.(s.userId, "streamifytoken");
            try { const { token } = db.createStreamifyToken(s.userId); return { token, ...overview(s.userId) }; }
            catch (e) { undo?.(); throw e; }
        },
        // signing the Streamify app in from the site (it shows a code, you approve it here)
        "GET /api/streamify/link-app": async (req, _b, url) => {
            session(req);
            const i = appLogin?.info(url.searchParams.get("code"));
            if (!i) throw new HttpError(404, "That code has run out or was already used. Press Sign in in the app again for a new one.");
            return i;
        },
        "POST /api/streamify/link-app": async (req, body) => {
            const s = session(req);
            // a used or expired code says so, rather than "slow down" from the token cooldown
            if (!appLogin?.info(body?.code)) throw new HttpError(404, "That code has run out or was already used. Press Sign in in the app again for a new one.");
            const booster = appLogin.info(body.code).app === "booster", undo = cooldown?.(s.userId, "streamifytoken");
            try { const r = appLogin.approve(body?.code, s.userId, s.globalName || s.username || "", () => (booster ? db.boosterToken(s.userId) : db.createStreamifyToken(s.userId).token)); return { ...r, ...overview(s.userId) }; }
            catch (e) { undo?.(); throw e; }
        },
        "POST /api/streamify/unlink": async req => {
            const s = session(req);
            db.revokeStreamifyToken(s.userId);
            return overview(s.userId);
        },
        "GET /api/streamify/recap": async (req, _b, url) => {
            const s = session(req);
            const d = String(url.searchParams.get("day") ?? "");
            if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new HttpError(400, "Pick a day.");
            const from = Date.parse(d + "T00:00:00Z");
            if (!Number.isFinite(from)) throw new HttpError(400, "Pick a day.");
            const plays = db.streamifyPlaysBetween(s.userId, from, from + DAY, 400);
            const people = new Map();
            for (const p of plays) if (p.requester) people.set(p.requester, (people.get(p.requester) ?? 0) + 1);
            return { day: d, plays, requesters: [...people].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, n]) => ({ name, plays: n })) };
        },
        "GET /api/streamify/stats": async (req, _b, url) => {
            const s = session(req), days = Number(url.searchParams.get("days"));
            const since = [7, 30, 90].includes(days) ? now() - days * DAY : 0;
            return { ...db.streamifyInsights(s.userId, since, Number(url.searchParams.get("tz")) || 0), top: top(s.userId, "song", since, 15), requesters: top(s.userId, "requester", since, 15) };
        },
        "POST /api/streamify/history/clear": async req => {
            const s = session(req);
            db.clearStreamifyHistory(s.userId);
            return overview(s.userId);
        },
        /** !song, !lastsong and !queue in the streamer's Twitch chat, answered by the bot from what Streamify reports. */
        // The game card overlay for the studio. Its link belongs to Lucado Booster, so there's one only after signing in there.
        "POST /api/streamify/gamecard": async req => ({ key: db.boosterCard(session(req).userId) }),
        // The Hometown card works for anybody with an island.
        "POST /api/streamify/towncard": async req => ({ key: townKey(session(req).userId) }),
        "POST /api/streamify/chat": async (req, body) => {
            const s = session(req);
            db.setMeta(`sfychat:${s.userId}`, body.on ? "1" : "0");
            return overview(s.userId);
        },
        "POST /api/streamify/requests": async (req, body) => {
            const s = session(req);
            if (body.on !== undefined) db.setMeta(`sfyreq:${s.userId}`, body.on ? "1" : "0");
            if (body.limit !== undefined) db.setMeta(`sfyreqlim:${s.userId}`, String([1, 2, 3, 5, 10].includes(Number(body.limit)) ? Number(body.limit) : 3));
            if (body.clear) db.clearWebRequests(s.userId);
            if (body.note !== undefined) db.setMeta(`sfyreqnote:${s.userId}`, String(body.note ?? "").replace(/\s+/g, " ").trim().slice(0, 200));
            if (body.block !== undefined) {
                // only someone who has actually sent a request here can be blocked, so the name comes from us and not the browser
                const who = db.webRequestLog(s.userId, 200).find(r => r.by_id === String(body.block));
                if (!who) throw new HttpError(404, "That viewer hasn't sent a request lately.");
                const list = blocked(s.userId).filter(b => b.id !== who.by_id);
                if (list.length >= MAX_BLOCKED) throw new HttpError(400, `You can block up to ${MAX_BLOCKED} viewers. Unblock someone first.`);
                list.push({ id: who.by_id, name: who.by_name.replace(/ \(web\)$/, "") });
                db.setMeta(`sfyreqblock:${s.userId}`, JSON.stringify(list));
                db.dropWebRequestsBy(s.userId, who.by_id);
            }
            if (body.unblock !== undefined) db.setMeta(`sfyreqblock:${s.userId}`, JSON.stringify(blocked(s.userId).filter(b => b.id !== String(body.unblock))));
            return overview(s.userId);
        },
        /** The public request page: what's playing, the queue, and (signed in) the viewer's own requests and whether they made it. */
        "GET /api/streamify/request": async (req, _b, url) => {
            const link = db.streamifyByUuid(String(url.searchParams.get("id") ?? ""));
            if (!link) throw new HttpError(404, "This request page doesn't exist.");
            let s = null; try { s = session(req); } catch { s = null; }
            const visitor = String(url.searchParams.get("v") ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 24); if (visitor) page?.look(link.user_id, visitor);
            // the app knows the real order: what's in the database is only the order requests came in
            const line = page?.queue(link.user_id) ?? db.streamifyQueue(link.user_id, 30).map(r => ({ title: r.title, artist: r.artist, requester: r.requester, cover: r.albumcover, length: r.length ?? "" }));
            const t = now(), np = db.streamifyNow(link.user_id), live = Boolean(np && np.title && t - np.at < 15 * 60_000);
            const channel = (db.allStreamLinks?.() ?? []).find(x => x.user_id === link.user_id && x.platform === "twitch")?.handle ?? null;
            return {
                open: db.getMeta(`sfyreq:${link.user_id}`) === "1", note: requestNote(link.user_id), live, channel, player: np?.player ?? null,
                limit: Number(db.getMeta(`sfyreqlim:${link.user_id}`)) || 3,
                now: live ? { title: np.title, artist: np.artist, cover: np.cover ?? null, requester: np.requester ?? null } : null,
                queue: line, here: page?.watching(link.user_id) ?? 0, lookup: page?.book(link.user_id).lookup ?? true, songs: page?.book(link.user_id).songs.length ?? 0,
                // The songs this stream plays most, so viewers can ask for a crowd favorite in one tap.
                favorites: (db.streamifyTop?.(link.user_id, "song", t - 30 * 86400_000, 6) ?? []).filter(r => r.n > 1).map(r => { const [title, artist] = String(r.k ?? "").split("\u001f"); return { title, artist: artist || "", cover: r.cover ?? null, plays: r.n }; }).filter(r => r.title),
                recent: (db.streamifyRecent?.(link.user_id, 6) ?? []).filter(r => !live || r.title !== np.title).slice(0, 5).map(r => ({ title: r.title, artist: r.artist, cover: r.cover ?? null, at: r.at })),
                signedIn: Boolean(s), me: s ? s.username : null,
                mine: s ? db.webRequestsBy(link.user_id, s.userId).map(r => ({ track: r.label || r.track, status: r.status, message: r.message, at: r.created })) : []
            };
        },
        /** The streamer's own songs, for viewers to look through. It rarely changes, so it's asked for once. */
        "GET /api/streamify/request/songs": async (req, _b, url) => {
            const link = db.streamifyByUuid(String(url.searchParams.get("id") ?? ""));
            if (!link || db.getMeta(`sfyreq:${link.user_id}`) !== "1") throw new HttpError(404, "This request page doesn't exist.");
            return { songs: page?.book(link.user_id).songs ?? [] };
        },
        /** A vote or a bet from the page. The app treats it like that viewer typed it in chat. */
        "POST /api/streamify/request/tap": async (req, body) => {
            const s = session(req), link = db.streamifyByUuid(String(body.id ?? "")), say = String(body.say ?? "");
            if (!link || db.getMeta(`sfyreq:${link.user_id}`) !== "1") throw new HttpError(404, "This request page doesn't exist.");
            if (!TAP.test(say)) throw new HttpError(400, "That button doesn't do anything here.");
            if (blocked(link.user_id).some(b => b.id === s.userId)) throw new HttpError(403, "This streamer turned this off for you.");
            if (!playing(link.user_id)) throw new HttpError(400, "That game just ended.");
            if (!page?.tap(link.user_id, s.userId, `${String(s.username || "viewer").slice(0, 24)} (web)`, say)) throw new HttpError(429, "Not so fast.");
            return { ok: true };
        },
        "POST /api/streamify/request": async (req, body) => {
            const s = session(req);
            const link = db.streamifyByUuid(String(body.id ?? ""));
            if (!link) throw new HttpError(404, "This request page doesn't exist.");
            if (db.getMeta(`sfyreq:${link.user_id}`) !== "1") throw new HttpError(400, "Song requests are closed right now.");
            if (blocked(link.user_id).some(b => b.id === s.userId)) throw new HttpError(403, "This streamer isn't taking requests from you.");
            const np = db.streamifyNow(link.user_id);
            if (!np || now() - np.at > 15 * 60_000) throw new HttpError(400, "The streamer isn't playing music right now, so requests are paused.");
            const track = String(body.track ?? "").replace(/\s+/g, " ").trim();
            if (track.length < 2 || track.length > 300) throw new HttpError(400, "Paste a song link or type the song and artist.");
            const limit = Number(db.getMeta(`sfyreqlim:${link.user_id}`)) || 3;
            if (link.user_id !== s.userId && db.webRequestCountSince(link.user_id, s.userId, now() - 3600_000) >= limit) throw new HttpError(429, `That's ${limit} request${limit === 1 ? "" : "s"} this hour. Try again a bit later.`);
            if (db.pendingWebRequests(link.user_id) >= 25) throw new HttpError(429, "Lots of requests are waiting. Try again in a minute.");
            const label = String(body.label ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
            db.addWebRequest(link.user_id, s.userId, `${String(s.username || "viewer").slice(0, 24)} (web)`, track, label);
            return { ok: true };
        },
        "POST /api/streamify/setlist": async (req, body) => {
            const s = session(req);
            db.setMeta(`sfyset:${s.userId}`, body.on ? "1" : "0");
            return overview(s.userId);
        },
        "POST /api/streamify/queue/clear": async req => {
            const s = session(req);
            db.clearStreamifyQueue(s.userId);
            return overview(s.userId);
        }
    };
}
