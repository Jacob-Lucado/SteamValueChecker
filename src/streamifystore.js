// Streamify: the streamer's desktop music app (now playing, Twitch song requests) and its online side on Steam Value Checker.
// Here: the link between someone's account and their copy of the app, what's playing right now, the open request queue,
// a play history for stats and the stream recap, and saved copies of their app settings (cloud sync).
import { createHash, randomBytes } from "node:crypto";

export const streamifySchema = `
CREATE TABLE IF NOT EXISTS streamify_links (
    user_id    TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    token_hint TEXT NOT NULL,
    uuid       TEXT NOT NULL UNIQUE,
    twitch_id  TEXT,
    created    INTEGER NOT NULL,
    last_seen  INTEGER
);
CREATE TABLE IF NOT EXISTS streamify_now (
    user_id   TEXT PRIMARY KEY,
    title     TEXT NOT NULL DEFAULT '',
    artist    TEXT NOT NULL DEFAULT '',
    cover     TEXT,
    song_id   TEXT,
    player    TEXT,
    requester TEXT,
    next      TEXT,
    at        INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS streamify_queue (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    TEXT NOT NULL,
    trackid    TEXT,
    artist     TEXT NOT NULL DEFAULT '',
    title      TEXT NOT NULL DEFAULT '',
    length     TEXT,
    requester  TEXT,
    albumcover TEXT,
    player     TEXT,
    stream_id  TEXT,
    played     INTEGER NOT NULL DEFAULT 0,
    added      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS streamify_queue_open ON streamify_queue(user_id, played, id);
CREATE TABLE IF NOT EXISTS streamify_plays (
    user_id   TEXT NOT NULL,
    at        INTEGER NOT NULL,
    title     TEXT NOT NULL,
    artist    TEXT NOT NULL DEFAULT '',
    requester TEXT,
    cover     TEXT,
    player    TEXT
);
CREATE INDEX IF NOT EXISTS streamify_plays_user ON streamify_plays(user_id, at);
CREATE TABLE IF NOT EXISTS streamify_settings (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id  TEXT NOT NULL,
    schema   INTEGER NOT NULL DEFAULT 0,
    settings TEXT NOT NULL,
    created  INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS streamify_looks (
    user_id  TEXT PRIMARY KEY,
    looks    TEXT NOT NULL,
    state    TEXT NOT NULL DEFAULT '{}',
    at       INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS streamify_settings_user ON streamify_settings(user_id, id);
CREATE TABLE IF NOT EXISTS streamify_webreq (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id   TEXT NOT NULL,
    by_id     TEXT NOT NULL,
    by_name   TEXT NOT NULL,
    track     TEXT NOT NULL,
    label     TEXT,
    status    TEXT NOT NULL DEFAULT 'pending',
    message   TEXT,
    created   INTEGER NOT NULL,
    done_at   INTEGER
);
CREATE INDEX IF NOT EXISTS streamify_webreq_user ON streamify_webreq(user_id, status, id);
CREATE INDEX IF NOT EXISTS streamify_webreq_by ON streamify_webreq(by_id, created);
CREATE TABLE IF NOT EXISTS streamify_viewers (
    user_id  TEXT NOT NULL,
    name_key TEXT NOT NULL,
    note     TEXT,
    tags     TEXT,
    updated  INTEGER NOT NULL,
    PRIMARY KEY (user_id, name_key)
);
CREATE INDEX IF NOT EXISTS streamify_plays_req ON streamify_plays(user_id, requester);
`;

export const STREAMIFY_MAX_QUEUE = 200;      // open requests kept per streamer
export const STREAMIFY_KEEP_PLAYS_DAYS = 400; // a bit over a year of history, for "this time last year"
export const STREAMIFY_KEEP_SETTINGS = 10;    // cloud-sync copies kept per streamer

const hashToken = t => createHash("sha256").update(String(t)).digest("hex");
const clip = (v, n) => (v == null ? null : String(v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n) || null);
const httpsOrNull = v => (typeof v === "string" && /^https:\/\/[^\s"<>]{4,500}$/.test(v) ? v : null);

export function streamifyStore({ run, get, all, clean, now }) {
    const link = userId => clean(get("SELECT * FROM streamify_links WHERE user_id = ?", String(userId))) ?? null;
    return {
        // ----- linking the app -----
        streamifyLink: link,
        /** Makes (or replaces) the account's Streamify token. The token itself is only ever returned here, once. */
        createStreamifyToken(userId) {
            const token = "sfy_" + randomBytes(24).toString("base64url");
            const old = link(userId);
            const uuid = old?.uuid ?? randomBytes(16).toString("hex");
            run(`INSERT INTO streamify_links (user_id, token_hash, token_hint, uuid, created) VALUES (?, ?, ?, ?, ?)
                 ON CONFLICT(user_id) DO UPDATE SET token_hash = excluded.token_hash, token_hint = excluded.token_hint, created = excluded.created`,
            String(userId), hashToken(token), token.slice(-4), uuid, now());
            return { token, uuid };
        },
        revokeStreamifyToken(userId) { run("DELETE FROM streamify_links WHERE user_id = ?", String(userId)); },
        /** The account behind a token the app sent, or null. */
        streamifyByToken(token) {
            if (typeof token !== "string" || token.length < 10 || token.length > 200) return null;
            return clean(get("SELECT * FROM streamify_links WHERE token_hash = ?", hashToken(token))) ?? null;
        },
        streamifyByUuid(uuid) {
            if (typeof uuid !== "string" || !/^[A-Za-z0-9-]{8,64}$/.test(uuid)) return null;
            return clean(get("SELECT * FROM streamify_links WHERE uuid = ?", uuid)) ?? null;
        },
        noteStreamifySeen(userId, twitchId = null) {
            run("UPDATE streamify_links SET last_seen = ?, twitch_id = COALESCE(?, twitch_id) WHERE user_id = ?", now(), clip(twitchId, 30), String(userId));
        },

        // ----- now playing -----
        /** Saves what's on right now. A new song (not the same one again) also goes into the play history. Returns true when it changed. */
        setStreamifyNow(userId, s) {
            const title = clip(s.title, 200) ?? "", artist = clip(s.artist, 200) ?? "";
            const was = clean(get("SELECT title, artist FROM streamify_now WHERE user_id = ?", String(userId)));
            const ms = v => Math.max(0, Math.min(24 * 3600_000, Math.round(Number(v) || 0)));
            run(`INSERT INTO streamify_now (user_id, title, artist, cover, song_id, player, requester, next, at, duration_ms, progress_ms, playing) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                 ON CONFLICT(user_id) DO UPDATE SET title = excluded.title, artist = excluded.artist, cover = excluded.cover, song_id = excluded.song_id,
                 player = excluded.player, requester = excluded.requester, next = excluded.next, at = excluded.at,
                 duration_ms = excluded.duration_ms, progress_ms = excluded.progress_ms, playing = excluded.playing`,
            String(userId), title, artist, httpsOrNull(s.cover), clip(s.songId, 200), clip(s.player, 60), clip(s.requester, 60),
            s.next ? JSON.stringify({ title: clip(s.next.title, 200) ?? "", artist: clip(s.next.artist, 200) ?? "", requester: clip(s.next.requester, 60), cover: httpsOrNull(s.next.cover) }) : null, now(),
            ms(s.durationMs), ms(s.progressMs), s.playing === false ? 0 : 1);
            const changed = Boolean(title) && (!was || was.title !== title || was.artist !== artist);
            // while a round of name that tune is on, the app sends a stand-in, which isn't a song anyone played. Neither is a radio station's own name
            if (changed && s.songId !== "guess" && !String(s.songId ?? "").startsWith("radio:")) run("INSERT INTO streamify_plays (user_id, at, title, artist, requester, cover, player) VALUES (?, ?, ?, ?, ?, ?, ?)",
                String(userId), now(), title, artist, clip(s.requester, 60), httpsOrNull(s.cover), clip(s.player, 20));
            return changed;
        },
        streamifyNow(userId) {
            const r = clean(get("SELECT * FROM streamify_now WHERE user_id = ?", String(userId)));
            if (!r) return null;
            let next = null; try { next = r.next ? JSON.parse(r.next) : null; } catch { next = null; }
            return { ...r, next };
        },

        // ----- the request queue -----
        addStreamifyRequest(userId, q) {
            const open = Number(get("SELECT COUNT(*) AS n FROM streamify_queue WHERE user_id = ? AND played = 0", String(userId))?.n ?? 0);
            if (open >= STREAMIFY_MAX_QUEUE) run("UPDATE streamify_queue SET played = 1 WHERE id = (SELECT MIN(id) FROM streamify_queue WHERE user_id = ? AND played = 0)", String(userId));
            const r = run(`INSERT INTO streamify_queue (user_id, trackid, artist, title, length, requester, albumcover, player, stream_id, added) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                String(userId), clip(q.trackid, 200), clip(q.artist, 200) ?? "", clip(q.title, 200) ?? "", clip(q.length, 20), clip(q.requester, 60), httpsOrNull(q.albumcover), clip(q.player, 20), clip(q.streamId, 60), now());
            return Number(r.lastInsertRowid);
        },
        streamifyQueue(userId, limit = STREAMIFY_MAX_QUEUE) {
            return all("SELECT * FROM streamify_queue WHERE user_id = ? AND played = 0 ORDER BY id LIMIT ?", String(userId), limit).map(clean);
        },
        markStreamifyPlayed(userId, id) { return Number(run("UPDATE streamify_queue SET played = 1 WHERE user_id = ? AND id = ?", String(userId), Number(id)).changes) > 0; },
        clearStreamifyQueue(userId) { run("UPDATE streamify_queue SET played = 1 WHERE user_id = ? AND played = 0", String(userId)); },

        // ----- history, stats and the recap -----
        streamifyTop(userId, field, sinceMs, limit = 10) {
            const col = field === "requester" ? "requester" : "title || char(31) || artist";
            return all(`SELECT ${col} AS k, COUNT(*) AS n, MAX(cover) AS cover FROM streamify_plays WHERE user_id = ? AND at >= ? ${field === "requester" ? "AND requester IS NOT NULL AND requester != ''" : ""}
                        GROUP BY k ORDER BY n DESC, MAX(at) DESC LIMIT ?`, String(userId), sinceMs, limit).map(clean);
        },
        streamifyDays(userId, sinceMs) {
            return all("SELECT CAST(at / 86400000 AS INTEGER) AS day, COUNT(*) AS plays, COUNT(requester) AS requests FROM streamify_plays WHERE user_id = ? AND at >= ? GROUP BY day ORDER BY day DESC", String(userId), sinceMs).map(clean);
        },
        streamifyPlaysBetween(userId, from, to, limit = 300) {
            return all("SELECT at, title, artist, requester, cover, player, likes, dislikes FROM streamify_plays WHERE user_id = ? AND at >= ? AND at < ? ORDER BY at LIMIT ?", String(userId), from, to, limit).map(clean);
        },
        /** Saves chat's votes on the most recent play of a song. */
        rateStreamifyPlay(userId, title, likes, dislikes) { run("UPDATE streamify_plays SET likes = ?, dislikes = ? WHERE rowid = (SELECT rowid FROM streamify_plays WHERE user_id = ? AND title = ? ORDER BY at DESC LIMIT 1)", Math.max(0, Math.min(100000, likes | 0)), Math.max(0, Math.min(100000, dislikes | 0)), String(userId), String(title).slice(0, 300)); },
        streamifyRecent(userId, limit = 5) { return all("SELECT at, title, artist, requester, cover FROM streamify_plays WHERE user_id = ? ORDER BY at DESC LIMIT ?", String(userId), limit).map(clean); },
        /** Numbers for the Stats tab. offsetMin is the streamer's own clock, so "busiest hour" means their hour. */
        streamifyInsights(userId, sinceMs, offsetMin = 0) {
            const u = String(userId), shift = Math.max(-840, Math.min(840, offsetMin | 0)) * 60_000;
            const t = get("SELECT COUNT(*) AS plays, COUNT(NULLIF(requester, '')) AS requests, COUNT(DISTINCT lower(title) || char(31) || lower(artist)) AS songs, COUNT(DISTINCT lower(NULLIF(requester, ''))) AS people, COUNT(DISTINCT CAST((at + ?) / 86400000 AS INTEGER)) AS days FROM streamify_plays WHERE user_id = ? AND at >= ?", shift, u, sinceMs);
            const hours = new Array(24).fill(0), weekdays = new Array(7).fill(0);
            for (const r of all("SELECT CAST((at + ?) / 3600000 AS INTEGER) % 24 AS h, COUNT(*) AS n FROM streamify_plays WHERE user_id = ? AND at >= ? GROUP BY h", shift, u, sinceMs)) hours[r.h] = r.n;
            for (const r of all("SELECT (CAST((at + ?) / 86400000 AS INTEGER) + 4) % 7 AS d, COUNT(*) AS n FROM streamify_plays WHERE user_id = ? AND at >= ? GROUP BY d", shift, u, sinceMs)) weekdays[r.d] = r.n; // day 0 was a Thursday
            return {
                ...clean(t), hours, weekdays,
                artists: all("SELECT MAX(artist) AS name, COUNT(*) AS plays FROM streamify_plays WHERE user_id = ? AND at >= ? AND artist <> '' GROUP BY lower(artist) ORDER BY plays DESC LIMIT 10", u, sinceMs).map(clean),
                loved: all("SELECT MAX(title) AS title, MAX(artist) AS artist, MAX(cover) AS cover, SUM(likes) AS likes, SUM(dislikes) AS dislikes FROM streamify_plays WHERE user_id = ? AND at >= ? GROUP BY lower(title), lower(artist) HAVING SUM(likes) > 0 ORDER BY SUM(likes) - SUM(dislikes) DESC LIMIT 5", u, sinceMs).map(clean)
            };
        },
        streamifyPlayCount(userId, sinceMs = 0) { return Number(get("SELECT COUNT(*) AS n FROM streamify_plays WHERE user_id = ? AND at >= ?", String(userId), sinceMs)?.n ?? 0); },
        clearStreamifyHistory(userId) { run("DELETE FROM streamify_plays WHERE user_id = ?", String(userId)); },
        // ----- song requests from the web request page: the app takes them, adds them, and reports back -----
        addWebRequest(userId, byId, byName, track, label = "") { return Number(run("INSERT INTO streamify_webreq (user_id, by_id, by_name, track, label, created) VALUES (?,?,?,?,?,?)", String(userId), String(byId), String(byName).slice(0, 40), String(track).slice(0, 300), label || null, now()).lastInsertRowid); },
        takeWebRequests(userId, limit = 5) {
            const rows = all("SELECT id, track, by_name FROM streamify_webreq WHERE user_id = ? AND status = 'pending' ORDER BY id LIMIT ?", String(userId), limit);
            for (const r of rows) run("UPDATE streamify_webreq SET status = 'taken' WHERE id = ?", r.id);
            run("UPDATE streamify_webreq SET status = 'failed', message = ?, done_at = ? WHERE user_id = ? AND status = 'taken' AND created < ?", "Streamify didn't answer in time.", now(), String(userId), now() - 10 * 60_000);
            return rows;
        },
        reportWebRequest(userId, id, ok, message) { run("UPDATE streamify_webreq SET status = ?, message = ?, done_at = ? WHERE id = ? AND user_id = ?", ok ? "ok" : "failed", String(message ?? "").slice(0, 200), now(), Number(id), String(userId)); },
        webRequestsBy(userId, byId, limit = 6) { return all("SELECT id, track, label, status, message, created FROM streamify_webreq WHERE user_id = ? AND by_id = ? ORDER BY id DESC LIMIT ?", String(userId), String(byId), limit); },
        webRequestCountSince(userId, byId, since) { return Number(get("SELECT COUNT(*) AS n FROM streamify_webreq WHERE user_id = ? AND by_id = ? AND created >= ?", String(userId), String(byId), since).n); },
        // ----- viewer memory: everyone who requested songs, what they like, and the streamer's own notes on them -----
        streamifyViewers(userId, q = "", limit = 60) {
            const like = `%${String(q).toLowerCase().replace(/[%_]/g, "")}%`;
            const rows = all(`SELECT lower(requester) AS k, MAX(requester) AS name, COUNT(*) AS n, MIN(at) AS first, MAX(at) AS last FROM streamify_plays
                WHERE user_id = ? AND requester IS NOT NULL AND requester <> '' AND lower(requester) LIKE ? GROUP BY lower(requester) ORDER BY n DESC, last DESC LIMIT ?`, String(userId), like, limit).map(clean);
            const notes = new Map(all("SELECT name_key, note, tags FROM streamify_viewers WHERE user_id = ?", String(userId)).map(r => [r.name_key, r]));
            return rows.map(r => ({ ...r, note: notes.get(r.k)?.note ?? "", tags: (notes.get(r.k)?.tags ?? "").split(",").filter(Boolean) }));
        },
        streamifyViewer(userId, name) {
            const k = String(name ?? "").toLowerCase().trim().slice(0, 60);
            if (!k) return null;
            const stats = get(`SELECT MAX(requester) AS name, COUNT(*) AS n, MIN(at) AS first, MAX(at) AS last, COUNT(DISTINCT CAST(at / 86400000 AS INTEGER)) AS days, SUM(likes) AS likes
                FROM streamify_plays WHERE user_id = ? AND lower(requester) = ?`, String(userId), k);
            if (!stats?.n) return null;
            const top = all(`SELECT title, artist, COUNT(*) AS n, MAX(cover) AS cover FROM streamify_plays WHERE user_id = ? AND lower(requester) = ? GROUP BY lower(title), lower(artist) ORDER BY n DESC, MAX(at) DESC LIMIT 5`, String(userId), k).map(clean);
            const artists = all(`SELECT artist, COUNT(*) AS n FROM streamify_plays WHERE user_id = ? AND lower(requester) = ? AND artist <> '' GROUP BY lower(artist) ORDER BY n DESC LIMIT 3`, String(userId), k).map(clean);
            const recent = all(`SELECT at, title, artist, cover FROM streamify_plays WHERE user_id = ? AND lower(requester) = ? ORDER BY at DESC LIMIT 15`, String(userId), k).map(clean);
            const memo = get("SELECT note, tags FROM streamify_viewers WHERE user_id = ? AND name_key = ?", String(userId), k);
            return { key: k, ...clean(stats), top, artists, recent, note: memo?.note ?? "", tags: (memo?.tags ?? "").split(",").filter(Boolean) };
        },
        setStreamifyViewerNote(userId, name, note, tags) {
            const k = String(name ?? "").toLowerCase().trim().slice(0, 60);
            if (!k) return;
            const t = [...new Set((tags ?? []).map(x => String(x).trim().slice(0, 20)).filter(Boolean))].slice(0, 8).join(",");
            run(`INSERT INTO streamify_viewers (user_id, name_key, note, tags, updated) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(user_id, name_key) DO UPDATE SET note = excluded.note, tags = excluded.tags, updated = excluded.updated`, String(userId), k, String(note ?? "").slice(0, 1000), t, now());
        },
        /** The latest requests from the web page, for the streamer, with whether each one made it. */
        webRequestLog(userId, limit = 25) { return all("SELECT id, by_id, by_name, COALESCE(label, track) AS track, status, message, created FROM streamify_webreq WHERE user_id = ? ORDER BY id DESC LIMIT ?", String(userId), limit).map(clean); },
        dropWebRequestsBy(userId, byId) { run("DELETE FROM streamify_webreq WHERE user_id = ? AND by_id = ? AND status = 'pending'", String(userId), String(byId)); },
        pendingWebRequests(userId) { return Number(get("SELECT COUNT(*) AS n FROM streamify_webreq WHERE user_id = ? AND status IN ('pending', 'taken')", String(userId)).n); },
        clearWebRequests(userId) { run("DELETE FROM streamify_webreq WHERE user_id = ? AND status IN ('pending', 'taken')", String(userId)); },
        pruneStreamify(at = now()) {
            run("DELETE FROM streamify_webreq WHERE created < ?", at - 2 * 86400_000);
            run("DELETE FROM streamify_plays WHERE at < ?", at - STREAMIFY_KEEP_PLAYS_DAYS * 86400_000);
            run("DELETE FROM streamify_queue WHERE played = 1 AND added < ?", at - 7 * 86400_000);
        },

        // ----- cloud sync of the app's settings -----
        saveStreamifySettings(userId, settings, schema = 0) {
            run("INSERT INTO streamify_settings (user_id, schema, settings, created) VALUES (?, ?, ?, ?)", String(userId), Number(schema) || 0, String(settings), now());
            run(`DELETE FROM streamify_settings WHERE user_id = ? AND id NOT IN (SELECT id FROM streamify_settings WHERE user_id = ? ORDER BY id DESC LIMIT ${STREAMIFY_KEEP_SETTINGS})`, String(userId), String(userId));
        },
        streamifySettings(userId) { return all("SELECT id, schema, settings, created FROM streamify_settings WHERE user_id = ? ORDER BY id DESC", String(userId)).map(clean); },

        // ----- overlay looks, for links that follow the studio. Someone's Discord music bot looks are kept under "bot:<their id>".
        // looks: { "/visualizer": { q: "scene=heart", at } } -----
        streamifyLooks(userId) {
            const r = get("SELECT looks, state, at FROM streamify_looks WHERE user_id = ?", String(userId));
            return r ? { looks: JSON.parse(r.looks), state: JSON.parse(r.state), at: Number(r.at) } : { looks: {}, state: {}, at: 0 };
        },
        saveStreamifyLooks(userId, looks, state) {
            const old = this.streamifyLooks(userId), at = Math.max(now(), old.at + 1), next = { ...old.looks }, changed = [];
            for (const [page, q] of Object.entries(looks)) if (next[page]?.q !== q) { next[page] = { q, at }; changed.push(page); }
            run("INSERT INTO streamify_looks (user_id, looks, state, at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET looks = excluded.looks, state = excluded.state, at = excluded.at", String(userId), JSON.stringify(next), JSON.stringify(state ?? old.state), at);
            return { at, changed };
        },

        forgetStreamifyUser(userId) {
            run("DELETE FROM streamify_looks WHERE user_id = ?", "bot:" + userId); // the looks of their Discord music bot overlays
            for (const t of ["streamify_links", "streamify_now", "streamify_queue", "streamify_plays", "streamify_settings", "streamify_looks", "streamify_webreq", "streamify_viewers"]) run(`DELETE FROM ${t} WHERE user_id = ?`, String(userId));
        }
    };
}
