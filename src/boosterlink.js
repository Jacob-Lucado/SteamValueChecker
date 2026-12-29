// Lucado Booster signed in to someone's account. It tells the site which game is running, how the last session went and what's in
// the PC, so a Game Junkies page and Can I run it fill themselves in. The person picks what's shared in the app.
import { createHash, randomBytes } from "node:crypto";
import { isSupporter } from "./supporters.js";

export const boosterSchema = `
CREATE TABLE IF NOT EXISTS booster_links (
    user_id    TEXT PRIMARY KEY REFERENCES users(discord_id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    created    INTEGER NOT NULL,
    seen       INTEGER,
    rig        TEXT,
    last       TEXT
);`;
const hash = t => createHash("sha256").update(String(t)).digest("hex");
const parse = t => { try { return JSON.parse(t ?? "null"); } catch { return null; } };

export function boosterStore({ run, get, now }) {
    const clean = r => (r ? { user_id: r.user_id, created: r.created, seen: r.seen ?? null, rig: parse(r.rig), last: parse(r.last) } : null);
    return {
        /** A new token for one PC. The one before it stops working. */
        boosterToken(userId) {
            const token = "lbo_" + randomBytes(24).toString("base64url");
            run("INSERT INTO booster_links (user_id, token_hash, created, seen) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET token_hash = excluded.token_hash, created = excluded.created, seen = excluded.seen", String(userId), hash(token), now(), now()); return token;
        },
        boosterBy: token => (/^lbo_[\w-]{32}$/.test(token ?? "") ? clean(get("SELECT * FROM booster_links WHERE token_hash = ?", hash(token))) : null),
        boosterOf: userId => clean(get("SELECT * FROM booster_links WHERE user_id = ?", String(userId))),
        boosterSet(userId, { rig, last }) {
            if (rig !== undefined) run("UPDATE booster_links SET rig = ? WHERE user_id = ?", rig ? JSON.stringify(rig) : null, String(userId));
            if (last !== undefined) run("UPDATE booster_links SET last = ? WHERE user_id = ?", last ? JSON.stringify(last) : null, String(userId));
            run("UPDATE booster_links SET seen = ? WHERE user_id = ?", now(), String(userId));
        },
        /** The address of someone's game card overlay. Made once, and a new one on request. */
        boosterCard(userId, fresh = false) { const had = get("SELECT card FROM booster_links WHERE user_id = ?", String(userId)); if (!had) return null; if (had.card && !fresh) return had.card; const c = randomBytes(18).toString("base64url"); run("UPDATE booster_links SET card = ? WHERE user_id = ?", c, String(userId)); return c; },
        boosterByCard: c => (/^[\w-]{24}$/.test(c ?? "") ? clean(get("SELECT * FROM booster_links WHERE card = ?", c)) : null),
        boosterDrop: userId => run("DELETE FROM booster_links WHERE user_id = ?", String(userId))
    };
}

const LIVE_MS = 5 * 60_000, SONG_MS = 10 * 60_000;
const line = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const num = (v, max) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 && n <= max ? n : null; };

/** What people are up to this minute, kept in memory: the game Booster sees, and songs from apps that aren't Streamify. */
export function createLiveNow({ now = () => Date.now() } = {}) {
    const games = new Map(), songs = new Map(), looks = new Map(), trim = m => { if (m.size > 5000) for (const [k, v] of m) if (now() - v.at > SONG_MS) m.delete(k); };
    return {
        setGame(id, g) { id = String(id); if (!g) { games.delete(id); return; } const had = games.get(id); games.set(id, { ...g, since: had?.title === g.title ? had.since : now(), at: now() }); trim(games); },
        game(id) { const g = games.get(String(id)); return g && now() - g.at < LIVE_MS ? { appid: g.appid, title: g.title, since: g.since, fps: g.fps, low: g.low ?? null, temp: g.temp ?? null } : null; },
        /** An open game card asks often, and Booster then sends fresh numbers more often. */
        look(id) { looks.set(String(id), now()); if (looks.size > 2000) looks.clear(); }, looked: id => now() - (looks.get(String(id)) ?? 0) < 60_000,
        setSong(id, s) { if (s) songs.set(String(id), { ...s, at: now() }); else songs.delete(String(id)); trim(songs); },
        song(id) { const s = songs.get(String(id)); return s && now() - s.at < SONG_MS ? { title: s.title, artist: s.artist, cover: s.cover, from: s.from } : null; },
        songFrom: b => { const title = line(b?.title, 150); return title ? { title, artist: line(b.artist, 80), from: line(b.from, 40), cover: /^https:\/\/[^\s"'<>]{5,300}$/.test(b.cover ?? "") ? b.cover : "" } : null; }
    };
}

/** Booster's side of the site: /api/booster/*. */
export function createBoosterApi({ db, live, login, readJson, json, HttpError, limit, clientIp, people = async () => [], squads = () => [], chatReady = () => false, share = null, list = null, freeGames = async () => [], now = () => Date.now() }) {
    const who = req => { const l = db.boosterBy(/^Bearer (\S+)$/.exec(req.headers.authorization ?? "")?.[1]); if (!l) throw new HttpError(401, "This PC isn't linked anymore. Sign in again in Lucado Booster."); if (!limit.hit("lbo" + l.user_id).ok) throw new HttpError(429, "Slow down a little."); return l.user_id; };
    const twitch = id => (db.allStreamLinks?.() ?? []).find(l => l.platform === "twitch" && l.user_id === id)?.handle ?? null, seen = new Map();
    const alive = id => { if (now() - (seen.get(id) ?? 0) > 5 * 60_000) { seen.set(id, now()); db.boosterSet(id, {}); if (seen.size > 5000) seen.clear(); } };
    return async function handle(req, res, url) {
        // what the game card overlay shows. The address is the key, and it holds nothing but the game and the PC
        if (req.method === "GET" && url.pathname === "/api/public/gamecard") {
            if (!limit.hit("gc" + clientIp(req)).ok) { json(res, 429, { error: "Slow down a little." }); return true; }
            const l = db.boosterByCard(url.searchParams.get("k")); if (!l) { json(res, 404, { error: "This overlay's link was changed. Copy the new one in Lucado Booster." }); return true; }
            live.look(l.user_id); const g = live.game(l.user_id); json(res, 200, { game: g ? { title: g.title, appid: g.appid, for: now() - g.since, fps: g.fps, low: g.low, temp: g.temp } : null, rig: l.rig, last: l.last && now() - l.last.at < 12 * 3600_000 ? l.last : null }, { "Cache-Control": "no-store" }); return true;
        }
        if (!url.pathname.startsWith("/api/booster/")) return false;
        // Free games for the Pit board. The same list for everybody, so it needs no sign-in.
        if (req.method === "GET" && url.pathname === "/api/booster/free") {
            if (!limit.hit("fr" + clientIp(req)).ok) { json(res, 429, { error: "Slow down a little." }); return true; }
            try { json(res, 200, { games: await freeGames() }, { "Cache-Control": "public, max-age=900" }); } catch { json(res, 503, { error: "The list isn't loading right now." }); }
            return true;
        }
        const what = `${req.method} ${url.pathname.slice(13)}`;
        try {
            if (what.startsWith("POST login") && !limit.hit("ip" + clientIp(req)).ok) throw new HttpError(429, "Slow down a little.");
            const body = req.method === "POST" ? await readJson(req) : null;
            switch (what) {
                case "POST login/start": json(res, 200, login.start("booster", body?.device_name)); return true;
                case "POST login/poll": json(res, 200, login.poll(body?.device)); return true;
                case "GET me": { const id = who(req); alive(id); const u = db.getUser(id); json(res, 200, { name: db.getMeta(`sfyname:${id}`) ?? "", supporter: isSupporter(db, id, now()), page: u?.profile_public && u.profile_slug ? `/junkies/u/${u.profile_slug}` : null, people: (await people(id)).map(p => ({ name: p.by.name, slug: p.by.slug, game: p.game?.title ?? "", song: p.song ? `${p.song.title}${p.song.artist ? " by " + p.song.artist : ""}` : "" })), squads: squads(id), chat: { on: db.getMeta(`boostchat:${id}`) === "1", channel: twitch(id), ready: chatReady() } }); return true; }
                case "POST now": { // the game that's running, every couple of minutes. Nothing when it closed
                    const id = who(req), title = line(body?.title, 100); alive(id); live.setGame(id, title ? { title, appid: num(body.appid, 1e10), fps: num(body.fps, 2000), low: num(body.low, 2000), temp: num(body.temp, 130) } : null); json(res, 200, { watched: live.looked(id) }); return true;
                }
                case "POST session": { // how the last one went
                    const id = who(req), title = line(body?.title, 100), minutes = num(body?.minutes, 48 * 60); live.setGame(id, null);
                    if (title && minutes) db.boosterSet(id, { last: { title, minutes, appid: num(body.appid, 1e10), fps: num(body.fps, 2000), low: num(body.low, 2000), at: now() } }); json(res, 200, {}); return true;
                }
                case "POST share": { const id = who(req); if (!share) throw new HttpError(503, "Posting is off right now."); json(res, 200, share(id, body ?? {})); return true; }
                case "GET list": { const id = who(req); json(res, 200, list ? list.get(id) : { year: 0, games: [] }); return true; } // the games they mean to finish this year
                case "POST list": { const id = who(req), appid = num(body?.appid, 1e10); if (!list || !appid) throw new HttpError(400, "Which game?"); json(res, 200, list.tick(id, appid, body.done === true)); return true; }
                case "POST rig": { // the parts, or nothing to take them off the page
                    const id = who(req), rig = body?.cpu || body?.gpu ? { cpu: line(body.cpu, 80), gpu: line(body.gpu, 80), ramGB: num(body.ramGB, 4096), screen: line(body.screen, 40) } : null;
                    db.boosterSet(id, { rig, ...(body?.clear ? { last: null } : {}) }); if (rig) db.updateUser(id, { pc_specs: JSON.stringify({ cpu: rig.cpu, gpu: rig.gpu, ramGB: rig.ramGB }) }); json(res, 200, {}); return true;
                }
                case "POST card": { const id = who(req); json(res, 200, { key: db.boosterCard(id, body?.fresh === true) }); return true; }
                case "POST chat": { // !specs and !game in their Twitch chat
                    const id = who(req); if (body?.on) db.setMeta(`boostchat:${id}`, "1"); else db.delMeta(`boostchat:${id}`); json(res, 200, {}); return true;
                }
                case "POST unlink": { const id = who(req); live.setGame(id, null); db.boosterDrop(id); json(res, 200, {}); return true; }
                default: throw new HttpError(404, "Not found.");
            }
        } catch (e) { if (!(e instanceof HttpError)) throw e; json(res, e.status ?? 400, { error: e.message }); return true; }
    };
}
