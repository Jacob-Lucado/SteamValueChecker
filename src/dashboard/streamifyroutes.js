// The dashboard's Streamify page: link the desktop app (a token), see what's playing and the request queue,
// top songs and requesters, and a day-by-day recap of what was played on stream.
import { HttpError } from "./http.js";

const DAY = 86400_000;
const dayStart = ms => Math.floor(ms / DAY) * DAY;

export function createStreamifyRoutes({ db, session, cooldown, now = () => Date.now(), latestRelease }) {
    const top = (userId, field, since, limit) => db.streamifyTop(userId, field, since, limit).map(r => {
        if (field === "requester") return { name: r.k, plays: r.n };
        const [title, artist] = String(r.k).split("\u001f");
        return { title, artist, plays: r.n, cover: r.cover ?? null };
    });
    function overview(userId) {
        const l = db.streamifyLink(userId), t = now();
        const np = db.streamifyNow(userId);
        return {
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
            setlist: { on: db.getMeta(`sfyset:${userId}`) === "1", path: l?.uuid ? `/streamify/setlist/${l.uuid}` : null },
            chat: { on: db.getMeta(`sfychat:${userId}`) === "1", channel: (db.allStreamLinks?.() ?? []).find(x => x.user_id === String(userId) && x.platform === "twitch")?.handle ?? null },
            days: db.streamifyDays(userId, dayStart(t) - 89 * DAY).map(d => ({ day: new Date(d.day * DAY).toISOString().slice(0, 10), plays: d.plays, requests: d.requests }))
        };
    }
    return {
        "GET /api/streamify": async req => {
            const s = session(req);
            const release = await latestRelease().catch(() => null);
            return { ...overview(s.userId), release: release ? { tag: release.tag, name: release.name, url: release.url, published: release.published, download: release.exe || release.zip ? "/streamify/download" : null, size: release.size ?? null, exe: Boolean(release.exe) } : null };
        },
        /** A new token for the app. The old one stops working at once. Shown only in this answer. */
        "POST /api/streamify/token": async req => {
            const s = session(req);
            const undo = cooldown?.(s.userId, "streamifytoken");
            try { const { token } = db.createStreamifyToken(s.userId); return { token, ...overview(s.userId) }; }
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
        "POST /api/streamify/history/clear": async req => {
            const s = session(req);
            db.clearStreamifyHistory(s.userId);
            return overview(s.userId);
        },
        /** !song, !lastsong and !queue in the streamer's Twitch chat, answered by the bot from what Streamify reports. */
        "POST /api/streamify/chat": async (req, body) => {
            const s = session(req);
            db.setMeta(`sfychat:${s.userId}`, body.on ? "1" : "0");
            return overview(s.userId);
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
