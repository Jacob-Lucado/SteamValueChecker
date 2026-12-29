// Game Junkies: the social side. A timeline with reposts, quotes, polls and bookmarks on top of the community feed, and shelves,
// trophies and levels that fill themselves in from Steam. People only correct what Steam can't know.

export const junkiesSchema = `
CREATE TABLE IF NOT EXISTS gj_people (
    discord_id TEXT PRIMARY KEY REFERENCES users(discord_id) ON DELETE CASCADE,
    open       INTEGER NOT NULL DEFAULT 1,
    bio        TEXT NOT NULL DEFAULT '',
    pinned     INTEGER,
    badge      TEXT NOT NULL DEFAULT '',
    seen       INTEGER NOT NULL DEFAULT 0,
    page       TEXT NOT NULL DEFAULT '{}',
    views      INTEGER NOT NULL DEFAULT 0,
    joined     INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS gj_shelf (
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    appid      INTEGER NOT NULL,
    title      TEXT NOT NULL,
    shelf      TEXT NOT NULL,
    at         INTEGER NOT NULL,
    PRIMARY KEY (discord_id, appid)
);
CREATE TABLE IF NOT EXISTS gj_ratings (
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    appid      INTEGER NOT NULL,
    title      TEXT NOT NULL,
    score      INTEGER NOT NULL,
    body       TEXT NOT NULL DEFAULT '',
    minutes    INTEGER,
    hidden     INTEGER NOT NULL DEFAULT 0,
    at         INTEGER NOT NULL,
    PRIMARY KEY (discord_id, appid)
);
CREATE INDEX IF NOT EXISTS gj_ratings_game ON gj_ratings (appid);
CREATE TABLE IF NOT EXISTS gj_helpful (
    author_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    appid     INTEGER NOT NULL,
    voter_id  TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    PRIMARY KEY (author_id, appid, voter_id)
);
CREATE TABLE IF NOT EXISTS gj_reposts (
    feed_id    INTEGER NOT NULL,
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    at         INTEGER NOT NULL,
    PRIMARY KEY (feed_id, discord_id)
);
CREATE INDEX IF NOT EXISTS gj_reposts_at ON gj_reposts (at);
CREATE TABLE IF NOT EXISTS gj_saves (
    feed_id    INTEGER NOT NULL,
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    at         INTEGER NOT NULL,
    PRIMARY KEY (feed_id, discord_id)
);
CREATE TABLE IF NOT EXISTS gj_votes (
    feed_id    INTEGER NOT NULL,
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    pick       INTEGER NOT NULL,
    PRIMARY KEY (feed_id, discord_id)
);
CREATE TABLE IF NOT EXISTS gj_runs (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    appid      INTEGER NOT NULL,
    title      TEXT NOT NULL,
    goal       TEXT NOT NULL,
    minutes    INTEGER NOT NULL DEFAULT 0,
    ach        INTEGER NOT NULL DEFAULT 0,
    started    INTEGER NOT NULL,
    due        INTEGER NOT NULL,
    done       INTEGER
);
CREATE TABLE IF NOT EXISTS gj_list (
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    year       INTEGER NOT NULL,
    appid      INTEGER NOT NULL,
    title      TEXT NOT NULL,
    added      INTEGER NOT NULL,
    done       INTEGER,
    PRIMARY KEY (discord_id, year, appid)
);
CREATE INDEX IF NOT EXISTS gj_runs_user ON gj_runs (discord_id, done);
CREATE TABLE IF NOT EXISTS gj_squads (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    host_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    appid   INTEGER NOT NULL,
    title   TEXT NOT NULL,
    size    INTEGER NOT NULL,
    note    TEXT NOT NULL DEFAULT '',
    mic     INTEGER NOT NULL DEFAULT 0,
    crew_id INTEGER,
    starts  INTEGER NOT NULL,
    at      INTEGER NOT NULL,
    told    INTEGER NOT NULL DEFAULT 0,
    closed  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS gj_squads_open ON gj_squads (closed, starts);
CREATE TABLE IF NOT EXISTS gj_squad_members (
    squad_id   INTEGER NOT NULL,
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    at         INTEGER NOT NULL,
    PRIMARY KEY (squad_id, discord_id)
);
CREATE TABLE IF NOT EXISTS gj_crews (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    slug     TEXT NOT NULL UNIQUE,
    name     TEXT NOT NULL,
    about    TEXT NOT NULL DEFAULT '',
    icon     TEXT NOT NULL DEFAULT '',
    appid    INTEGER,
    game     TEXT,
    owner_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    closed   INTEGER NOT NULL DEFAULT 0,
    at       INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS gj_crew_members (
    crew_id    INTEGER NOT NULL,
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    role       TEXT NOT NULL DEFAULT 'member',
    at         INTEGER NOT NULL,
    PRIMARY KEY (crew_id, discord_id)
);
CREATE TABLE IF NOT EXISTS gj_crew_posts (
    feed_id INTEGER PRIMARY KEY,
    crew_id INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS gj_crew_posts_crew ON gj_crew_posts (crew_id);
CREATE TABLE IF NOT EXISTS gj_dms (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    from_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    to_id   TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    body    TEXT NOT NULL,
    appid   INTEGER,
    game    TEXT,
    at      INTEGER NOT NULL,
    seen    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS gj_dms_to ON gj_dms (to_id, seen);
CREATE INDEX IF NOT EXISTS gj_dms_pair ON gj_dms (from_id, to_id, id);
CREATE TABLE IF NOT EXISTS gj_dm_reports (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    author_id   TEXT NOT NULL,
    reporter_id TEXT NOT NULL,
    body        TEXT NOT NULL,
    reason      TEXT NOT NULL DEFAULT '',
    at          INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS gj_games (
    appid INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    data  TEXT NOT NULL,
    at    INTEGER NOT NULL
);`;

export const SHELVES = ["playing", "backlog", "paused", "beaten", "dropped", "wishlist"];
export const SCORES = { 5: "Hooked", 4: "One more round", 3: "Solid", 2: "Meh", 1: "Refund" };
const DAY = 86400_000, HOUR = 3600_000;
const LIB_FOR = { playing: "playing", backlog: "backlog", beaten: "finished", dropped: "dropped", paused: "played" };
const hrs = m => { const h = (m ?? 0) / 60; return h < 1 ? `${Math.round(m ?? 0)} min` : h < 10 ? `${Math.round(h * 10) / 10} h` : `${Math.round(h).toLocaleString("en-US")} h`; };
const month = t => new Date(t).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

/**
 * Where a game sits, worked out from what Steam says about it: { shelf, why, auto, ask }. `picked` is the shelf the person chose
 * themselves, which always wins. `mainHours` is how long the story takes, when known. `ask` marks a guess worth confirming.
 */
export function autoShelf(row, { now = Date.now(), picked = null, mainHours = null } = {}) {
    const m = row.minutes ?? 0, all = row.ach_total > 0 && row.ach_done === row.ach_total;
    if (picked) return { shelf: picked, why: all ? "Every achievement" : m ? `${hrs(m)} played` : "You put it here", auto: false };
    if (all) return { shelf: "beaten", why: "Every achievement", auto: true };
    if (row.status === "finished") return { shelf: "beaten", why: `${hrs(m)} played`, auto: true };
    if (row.status === "dropped") return { shelf: "dropped", why: `Stopped at ${hrs(m)}`, auto: true };
    const lately = row.min_2w > 0 || (row.last_played && now - row.last_played < 14 * DAY);
    if (lately && m >= 20) return { shelf: "playing", why: row.min_2w ? `${hrs(row.min_2w)} in the last two weeks` : "Played this week", auto: true };
    if (m < 60) return { shelf: "backlog", why: m ? `${m} min in` : "Never opened", auto: true };
    const ask = Boolean(mainHours && m >= mainHours * 60 * 0.9 && (!row.last_played || now - row.last_played > 21 * DAY));
    return { shelf: "paused", why: row.last_played ? `Last played ${month(row.last_played)}` : `${hrs(m)} played`, auto: true, ...(ask ? { ask: true } : {}) };
}

/** Points come mostly from playing, a little from joining in. */
export function xpOf(c) {
    return Math.round(Math.min(c.hours, 5000) * 2 + c.ach * 3 + c.rare * 12 + c.beaten * 30 + c.perfect * 40 + c.reviews * 20 + c.posts * 6 + c.replies * 3 + c.runs * 60);
}
export function levelOf(xp) {
    const level = Math.floor(Math.sqrt(xp / 40)) + 1, at = n => 40 * (n - 1) ** 2;
    return { level, xp, from: at(level), next: at(level + 1) };
}
/** How a page can look. "game" takes its picture and colors from a game the person owns. */
export const SKINS = ["midnight", "classic", "bubblegum", "vapor", "terminal", "sunset", "toxic", "arctic", "bloodmoon", "arcade", "game"];
export const MOODS = [["🎮", "locked in"], ["🔥", "on a streak"], ["😴", "one more turn"], ["💀", "stuck on a boss"], ["😌", "cozy"], ["😤", "tilted"], ["🤝", "looking for a squad"], ["🛒", "sale broke me"], ["👻", "ghosting my backlog"], ["🏆", "chasing 100%"], ["☕", "just browsing"], ["🫠", "should be asleep"]];
export const CREW_ICONS = ["🎮", "🔥", "🐉", "👾", "💀", "🚀", "⚔️", "🛡️", "🍄", "🦆", "👑", "🌙", "🎯", "🧱", "🐺", "☕"];
/** Things you can earn, worked out from Steam and from being here. `at` is what it takes, `v` is how far along someone is. */
export function stickersOf(c, x = {}) {
    const S = [["first", "🎉", "Moved in", "Join Game Junkies", 1, 1], ["hours1k", "⏰", "Four digits", "1,000 hours played", 1000, c.hours], ["hours5k", "🕰️", "Send help", "5,000 hours played", 5000, c.hours], ["ach500", "🏅", "Collector", "500 achievements", 500, c.ach], ["ach5k", "🏆", "Obsessed", "5,000 achievements", 5000, c.ach],
        ["rare10", "💎", "Rare taste", "10 rare achievements", 10, c.rare], ["rare100", "🦄", "One percenter", "100 rare achievements", 100, c.rare], ["perfect1", "💯", "Clean plate", "Take a game to 100%", 1, c.perfect], ["perfect25", "🧹", "Spotless", "25 games at 100%", 25, c.perfect], ["perfect75", "🫧", "Unwell", "75 games at 100%", 75, c.perfect],
        ["backlog100", "📚", "Pile of shame", "100 games never opened", 100, c.untouched], ["backlog500", "🗻", "Mount Backlog", "500 games never opened", 500, c.untouched], ["beaten25", "🏁", "Closer", "Beat 25 games", 25, c.beaten], ["post10", "💬", "Chatty", "10 posts", 10, c.posts], ["review5", "✍️", "Critic", "Write or rate 5 games", 5, c.reviews],
        ["run1", "🏃", "Kept a promise", "Finish a run", 1, c.runs], ["run10", "⚡", "Unstoppable", "Finish 10 runs", 10, c.runs], ["cup1", "🏆", "Champion", "Win a cup", 1, c.cups], ["cup5", "👑", "Dynasty", "Win 5 cups", 5, c.cups], ["friends8", "🫂", "Full Top 8", "8 followers", 8, x.followers ?? 0], ["crew", "🏴", "Crewed up", "Join a crew", 1, x.crews ?? 0], ["squad5", "🤝", "Team player", "Join 5 squads", 5, x.squads ?? 0], ["wall10", "🧱", "Popular", "10 comments on your wall", 10, x.wall ?? 0]];
    return S.map(([id, icon, name, how, at, v]) => ({ id, icon, name, how, at, v: Math.min(at, v ?? 0), got: (v ?? 0) >= at }));
}
export const tagsIn = t => [...new Set([...String(t ?? "").matchAll(/(?:^|[^\w&])#([\p{L}\p{N}_]{2,30})/gu)].map(m => m[1].toLowerCase()))];
export const mentionsIn = t => [...new Set([...String(t ?? "").matchAll(/(?:^|[^\w@])@([a-z0-9_-]{3,24})/gi)].map(m => m[1].toLowerCase()))].slice(0, 5);
/** The 11-character id in a YouTube address, or null. */
export const youtubeId = u => /^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?:[?&#/]|$)/.exec(String(u ?? "").trim())?.[1] ?? null;

/** The host site hands over its database helpers, its feed's visibility rules (LIVE, NOT_BLOCKED) and how it finds achievement pictures. */
export function junkiesStore({ run, get, all, now, clean = x => x, decorateFeed, blockedEither, LIVE, NOT_BLOCKED, achDirect = () => null }) {
    const rows = (sql, ...a) => all(sql, ...a).map(clean);
    const OPEN = col => `EXISTS (SELECT 1 FROM gj_people gp JOIN users gu ON gu.discord_id = gp.discord_id WHERE gp.discord_id = ${col} AND gp.open = 1 AND gu.profile_public = 1 AND gu.profile_slug IS NOT NULL)
        AND NOT EXISTS (SELECT 1 FROM profile_ext gx WHERE gx.discord_id = ${col} AND gx.blocked = 1) AND NOT EXISTS (SELECT 1 FROM social_bans gb WHERE gb.discord_id = ${col})`;

    // ---- people
    const gjPerson = id => clean(get("SELECT * FROM gj_people WHERE discord_id = ?", id)) ?? null;
    const gjJoin = (id, { open, bio }) => run(`INSERT INTO gj_people (discord_id, open, bio, joined) VALUES (?,?,?,?) ON CONFLICT(discord_id) DO UPDATE SET open = excluded.open, bio = excluded.bio`,
        id, open ? 1 : 0, String(bio ?? "").replace(/\s+/g, " ").trim().slice(0, 160), now());
    const gjPage = id => { try { return JSON.parse(get("SELECT page FROM gj_people WHERE discord_id = ?", id)?.page ?? "{}"); } catch { return {}; } };
    const gjSetPage = (id, page) => run("UPDATE gj_people SET page = ? WHERE discord_id = ?", JSON.stringify(page), id);
    const gjView = id => run("UPDATE gj_people SET views = views + 1 WHERE discord_id = ?", id);
    const gjPin = (id, feedId) => run("UPDATE gj_people SET pinned = ? WHERE discord_id = ?", feedId, id);
    const gjIsOpen = id => Boolean(get(`SELECT 1 WHERE ${OPEN("?")}`, id, id, id));
    function gjCounts(id) {
        const l = get(`SELECT COALESCE(SUM(minutes),0) AS m, COALESCE(SUM(ach_done),0) AS ach, SUM(status = 'finished' OR (ach_total > 0 AND ach_done = ach_total)) AS beaten,
            SUM(ach_total > 0 AND ach_done = ach_total) AS perfect, COUNT(*) AS games, SUM(COALESCE(minutes,0) < 60) AS untouched FROM library WHERE discord_id = ?`, id);
        const n = (sql, ...a) => get(sql, ...a).n;
        return { hours: Math.round(l.m / 60), ach: l.ach, beaten: l.beaten ?? 0, perfect: l.perfect ?? 0, games: l.games, untouched: l.untouched ?? 0,
            rare: n("SELECT COUNT(*) AS n FROM ach_rare WHERE discord_id = ?", id), reviews: n("SELECT COUNT(*) AS n FROM gj_ratings WHERE discord_id = ?", id),
            posts: n("SELECT COUNT(*) AS n FROM feed WHERE discord_id = ? AND kind = 'post' AND parent_id IS NULL AND hidden = 0", id),
            replies: n("SELECT COUNT(*) AS n FROM feed WHERE discord_id = ? AND parent_id IS NOT NULL AND hidden = 0", id), runs: n("SELECT COUNT(*) AS n FROM gj_runs WHERE discord_id = ? AND done > 0", id), cups: n("SELECT COUNT(*) AS n FROM gj_cups WHERE winner = ? AND state = 'done'", id) };
    }

    // ---- the timeline
    /** Adds what the plain feed doesn't know: reposts, saves, poll results and the quoted post. */
    function dress(list, viewer, deep = true) {
        const items = decorateFeed(list, viewer);
        if (!items.length) return items;
        const ids = items.map(i => i.id), q = ids.map(() => "?").join(",");
        const rp = new Map(all(`SELECT feed_id, COUNT(*) AS n, SUM(discord_id = ?) AS mine FROM gj_reposts WHERE feed_id IN (${q}) GROUP BY feed_id`, viewer ?? "", ...ids).map(r => [r.feed_id, r]));
        const sv = new Set(viewer ? all(`SELECT feed_id FROM gj_saves WHERE discord_id = ? AND feed_id IN (${q})`, viewer, ...ids).map(r => r.feed_id) : []);
        return items.map(i => {
            const d = i.data ?? {}, out = { ...i, reposts: rp.get(i.id)?.n ?? 0, reposted: Boolean(rp.get(i.id)?.mine), saved: sv.has(i.id) };
            if (Array.isArray(d.poll)) {
                const votes = d.poll.map(() => 0); let mine = null;
                for (const v of all("SELECT pick, COUNT(*) AS n, SUM(discord_id = ?) AS me FROM gj_votes WHERE feed_id = ? GROUP BY pick", viewer ?? "", i.id)) { if (v.pick < votes.length) votes[v.pick] = v.n; if (v.me) mine = v.pick; }
                const over = now() > i.at + DAY, show = over || mine !== null || i.author === viewer;
                out.poll = { options: d.poll.map((t, n) => ({ text: t, n: show ? votes[n] : null })), total: votes.reduce((a, b) => a + b, 0), mine, over, ends: i.at + DAY };
            }
            const cp = get("SELECT c.slug, c.name, c.icon FROM gj_crew_posts p JOIN gj_crews c ON c.id = p.crew_id WHERE p.feed_id = ?", i.id); if (cp) out.crew = clean(cp);
            if (d.quote && deep) out.quote = gjItem(d.quote, viewer, false);
            return out;
        });
    }
    function gjItem(id, viewer, deep = true) {
        const f = get(`SELECT f.* FROM feed f WHERE f.id = ? AND (f.hidden = 0 OR f.discord_id = ?) AND (${LIVE} OR f.discord_id = ?)${viewer ? " AND " + NOT_BLOCKED(viewer) : ""}`, Number(id), viewer ?? "", viewer ?? "", ...(viewer ? [viewer, viewer] : []));
        return f ? dress([f], viewer, deep)[0] : null;
    }
    /**
     * One page of the timeline, newest first. scope: all, following (with their reposts), user (someone's posts and reposts), replies, media,
     * saved, trophies. `before` is the time of the last thing seen.
     */
    function gjTimeline(viewer, { scope = "all", author = null, appid = null, tag = null, q = null, crew = null, before = null, limit = 20 } = {}) {
        const withReposts = scope === "following" || scope === "user", lim = Math.min(40, limit);
        const src = scope === "saved" ? "SELECT feed_id AS id, at, NULL AS who FROM gj_saves WHERE discord_id = ?"
            : withReposts ? "SELECT id, at, NULL AS who FROM feed UNION ALL SELECT feed_id, at, discord_id FROM gj_reposts" : "SELECT id, at, NULL AS who FROM feed";
        const args = scope === "saved" ? [viewer] : [];
        const where = ["f.kind <> 'gjgone'", `(f.hidden = 0 OR (f.hidden = 1 AND f.discord_id = ?))`, `(${LIVE} OR f.discord_id = ?)`]; args.push(viewer ?? "", viewer ?? "");
        if (scope === "replies") where.push("f.parent_id IS NOT NULL"); else if (scope !== "saved") where.push("f.parent_id IS NULL");
        if (viewer) { where.push(NOT_BLOCKED(viewer)); args.push(viewer, viewer); }
        if (scope === "following") { where.push("(COALESCE(x.who, f.discord_id) = ? OR COALESCE(x.who, f.discord_id) IN (SELECT followee FROM follows WHERE follower = ?))"); args.push(viewer, viewer); }
        if (scope === "trophies") where.push("f.kind IN ('rare','finished','trophy')");
        if (scope === "media") where.push("(EXISTS (SELECT 1 FROM feed_images fi WHERE fi.feed_id = f.id) OR f.data LIKE '%\"yt\"%')");
        if (author) { where.push("COALESCE(x.who, f.discord_id) = ?"); args.push(author); }
        if (appid) { where.push("f.appid = ?"); args.push(Number(appid)); }
        if (crew) { where.push("f.id IN (SELECT feed_id FROM gj_crew_posts WHERE crew_id = ?)"); args.push(crew); }
        if (tag) { where.push("f.body LIKE ? ESCAPE '\\'"); args.push(`%#${String(tag).replace(/[\\%_]/g, "\\$&")}%`); }
        if (q) { where.push("(f.body LIKE ? ESCAPE '\\' OR f.game LIKE ? ESCAPE '\\')"); const l = `%${String(q).replace(/[\\%_]/g, "\\$&")}%`; args.push(l, l); }
        if (before) { where.push("x.at < ?"); args.push(Number(before)); }
        const found = all(`SELECT f.*, x.at AS sort_at, x.who AS who FROM (${src}) x JOIN feed f ON f.id = x.id WHERE ${where.join(" AND ")} ORDER BY x.at DESC, f.id DESC LIMIT ?`, ...args, lim + 1);
        const page = found.slice(0, lim), seen = new Set(), keep = page.filter(r => (seen.has(r.id) ? false : seen.add(r.id)) && (!tag || tagsIn(r.body).includes(String(tag).toLowerCase())));
        const by = new Map(keep.map(r => [r.id, r]));
        return { items: dress(keep, viewer).map(i => ({ ...i, via: by.get(i.id).who, sort: by.get(i.id).sort_at })), more: found.length > lim, next: page.at(-1)?.sort_at ?? null };
    }
    /** What people reacted to most in the last few days. Newer posts need less to be here. */
    function gjHot(viewer, limit = 30) {
        const since = now() - 5 * DAY;
        const list = all(`SELECT f.*, (SELECT COUNT(*) FROM feed_reactions r WHERE r.feed_id = f.id) AS likes, (SELECT COUNT(DISTINCT c.discord_id) FROM feed c WHERE c.parent_id = f.id AND c.hidden = 0) AS talk,
            (SELECT COUNT(*) FROM gj_reposts p WHERE p.feed_id = f.id) AS shares FROM feed f WHERE f.parent_id IS NULL AND f.hidden = 0 AND f.at > ? AND ${LIVE}${viewer ? " AND " + NOT_BLOCKED(viewer) : ""} ORDER BY f.id DESC LIMIT 400`, since, ...(viewer ? [viewer, viewer] : []));
        const heat = f => (1 + f.likes + f.talk * 2 + f.shares * 3 + (f.kind === "post" ? 1 : 0)) / Math.pow((now() - f.at) / HOUR + 3, 0.9);
        return dress(list.sort((a, b) => heat(b) - heat(a)).slice(0, limit), viewer);
    }
    const gjNewSince = (viewer, at) => get(`SELECT COUNT(*) AS n FROM feed f WHERE f.parent_id IS NULL AND f.hidden = 0 AND f.at > ? AND f.discord_id <> ? AND ${LIVE}${viewer ? " AND " + NOT_BLOCKED(viewer) : ""}`, Number(at), viewer ?? "", ...(viewer ? [viewer, viewer] : [])).n;
    const gjSetData = (id, data) => run("UPDATE feed SET data = ? WHERE id = ?", JSON.stringify(data), Number(id));
    /** A review shows up on the timeline once; editing it doesn't post again. */
    const gjReviewPost = (id, { appid, title, score, body }) => {
        const have = get("SELECT id FROM feed WHERE discord_id = ? AND kind = 'gjreview' AND ref = ?", id, String(appid));
        if (have) return run("UPDATE feed SET body = ?, data = ? WHERE id = ?", body, JSON.stringify({ score }), have.id);
        return run("INSERT INTO feed (discord_id, kind, appid, game, body, ref, data, at) VALUES (?,?,?,?,?,?,?,?)", id, "gjreview", appid, title, body, String(appid), JSON.stringify({ score }), now());
    };
    const gjRunPost = (id, r, kind) => run("INSERT OR IGNORE INTO feed (discord_id, kind, appid, game, ref, data, at) VALUES (?,?,?,?,?,?,?)", id, kind, r.appid, r.title, String(r.id), JSON.stringify({ goal: r.goal, due: r.due, hours: r.hours ?? null, ach: r.gotAch ?? null }), now());
    function toggle(table, feedId, id) {
        if (get(`SELECT 1 FROM ${table} WHERE feed_id = ? AND discord_id = ?`, feedId, id)) { run(`DELETE FROM ${table} WHERE feed_id = ? AND discord_id = ?`, feedId, id); return false; }
        run(`INSERT INTO ${table} (feed_id, discord_id, at) VALUES (?,?,?)`, feedId, id, now()); return true;
    }
    const gjRepost = (feedId, id) => toggle("gj_reposts", feedId, id), gjSave = (feedId, id) => toggle("gj_saves", feedId, id);
    const gjVote = (feedId, id, pick) => run("INSERT OR IGNORE INTO gj_votes (feed_id, discord_id, pick) VALUES (?,?,?)", feedId, id, pick).changes > 0;
    function gjTrends(limit = 8) {
        const n = new Map();
        for (const f of all(`SELECT f.discord_id, f.body FROM feed f WHERE f.kind = 'post' AND f.hidden = 0 AND f.at > ? AND f.body LIKE '%#%' AND ${LIVE} ORDER BY f.id DESC LIMIT 1000`, now() - 7 * DAY)) for (const t of tagsIn(f.body)) { const e = n.get(t) ?? { tag: t, posts: 0, people: new Set() }; e.posts++; e.people.add(f.discord_id); n.set(t, e); }
        return [...n.values()].sort((a, b) => b.people.size - a.people.size || b.posts - a.posts).slice(0, limit).map(t => ({ tag: t.tag, posts: t.posts }));
    }

    // ---- shelves
    const gjPicks = id => new Map(all("SELECT appid, title, shelf, at FROM gj_shelf WHERE discord_id = ?", id).map(r => [r.appid, clean(r)]));
    const gjPick = (id, appid, title, shelf) => shelf
        ? run("INSERT INTO gj_shelf (discord_id, appid, title, shelf, at) VALUES (?,?,?,?,?) ON CONFLICT(discord_id, appid) DO UPDATE SET shelf = excluded.shelf, title = excluded.title, at = excluded.at", id, appid, String(title).slice(0, 160), shelf, now())
        : run("DELETE FROM gj_shelf WHERE discord_id = ? AND appid = ?", id, appid);

    // ---- ratings
    const gjRate = (id, appid, title, score, body, minutes) => run(`INSERT INTO gj_ratings (discord_id, appid, title, score, body, minutes, at) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(discord_id, appid) DO UPDATE SET score = excluded.score, body = excluded.body, minutes = excluded.minutes, at = excluded.at`, id, appid, String(title).slice(0, 160), score, body, minutes, now());
    const gjUnrate = (id, appid) => { run("DELETE FROM gj_ratings WHERE discord_id = ? AND appid = ?", id, appid); run("DELETE FROM gj_helpful WHERE author_id = ? AND appid = ?", id, appid); run("DELETE FROM feed WHERE discord_id = ? AND kind = 'gjreview' AND ref = ?", id, String(appid)); };
    const gjRatings = id => rows("SELECT appid, title, score, body, minutes, at FROM gj_ratings WHERE discord_id = ? ORDER BY at DESC", id);
    const gjRating = (id, appid) => clean(get("SELECT score, body, at FROM gj_ratings WHERE discord_id = ? AND appid = ?", id, appid)) ?? null;
    const gjReviews = (appid, viewer, limit = 20) => rows(`SELECT r.discord_id, r.score, r.body, r.minutes, r.at, (SELECT COUNT(*) FROM gj_helpful h WHERE h.author_id = r.discord_id AND h.appid = r.appid) AS helpful,
        EXISTS (SELECT 1 FROM gj_helpful h WHERE h.author_id = r.discord_id AND h.appid = r.appid AND h.voter_id = ?) AS mine,
        (SELECT id FROM feed ff WHERE ff.discord_id = r.discord_id AND ff.kind = 'gjreview' AND ff.ref = CAST(r.appid AS TEXT)) AS post
        FROM gj_ratings r WHERE r.appid = ? AND r.body <> '' AND r.hidden = 0 AND NOT EXISTS (SELECT 1 FROM feed fh WHERE fh.discord_id = r.discord_id AND fh.kind = 'gjreview' AND fh.ref = CAST(r.appid AS TEXT) AND fh.hidden = 1) AND ${OPEN("r.discord_id")} ORDER BY helpful DESC, r.at DESC LIMIT ?`, viewer ?? "", appid, limit).filter(r => !viewer || !blockedEither(viewer, r.discord_id));
    function gjHelpful(author, appid, voter) {
        if (get("SELECT 1 FROM gj_helpful WHERE author_id = ? AND appid = ? AND voter_id = ?", author, appid, voter)) { run("DELETE FROM gj_helpful WHERE author_id = ? AND appid = ? AND voter_id = ?", author, appid, voter); return false; }
        run("INSERT INTO gj_helpful (author_id, appid, voter_id) VALUES (?,?,?)", author, appid, voter); return true;
    }
    /** What everyone here makes of a game. Counts only, never who. */
    function gjGameStats(appid) {
        const l = get(`SELECT COUNT(*) AS owners, SUM(min_2w > 0) AS playing, SUM(status = 'finished' OR (ach_total > 0 AND ach_done = ach_total)) AS beaten, SUM(ach_total > 0 AND ach_done = ach_total) AS perfect,
            SUM(COALESCE(minutes,0) < 60) AS untouched, AVG(CASE WHEN minutes >= 60 THEN minutes END) AS avg FROM library WHERE appid = ?`, appid);
        const by = Object.fromEntries(all("SELECT score, COUNT(*) AS n FROM gj_ratings WHERE appid = ? AND hidden = 0 GROUP BY score", appid).map(r => [r.score, r.n])), n = Object.values(by).reduce((a, b) => a + b, 0);
        return { owners: l.owners, playing: l.playing ?? 0, beaten: l.beaten ?? 0, perfect: l.perfect ?? 0, untouched: l.untouched ?? 0, avgHours: l.avg ? Math.round(l.avg / 60) : null, wanted: get("SELECT COUNT(*) AS n FROM items WHERE appid = ?", appid).n,
            ratings: { n, by, score: n ? Math.round(Object.entries(by).reduce((a, [s, c]) => a + s * c, 0) / n * 10) / 10 : null } };
    }
    /** People you'd recognize who own it: followed first, most hours first. */
    const gjGamePeople = (appid, viewer, limit = 8) => rows(`SELECT l.discord_id, l.minutes, l.min_2w, l.ach_done, l.ach_total, EXISTS (SELECT 1 FROM follows f WHERE f.follower = ? AND f.followee = l.discord_id) AS fol
        FROM library l WHERE l.appid = ? AND l.discord_id <> ? AND l.minutes > 0 AND ${OPEN("l.discord_id")} ORDER BY fol DESC, l.minutes DESC LIMIT ?`, viewer ?? "", appid, viewer ?? "", limit);

    // ---- charts from everyone's libraries
    const gjPlaying = (limit = 12) => rows("SELECT appid, MAX(title) AS title, COUNT(DISTINCT discord_id) AS people, SUM(min_2w) AS minutes FROM library WHERE appid IS NOT NULL AND min_2w > 0 GROUP BY appid ORDER BY people DESC, minutes DESC LIMIT ?", limit);
    const gjWanted = (limit = 12) => rows("SELECT appid, MAX(title) AS title, COUNT(DISTINCT discord_id) AS people FROM items WHERE appid IS NOT NULL GROUP BY appid ORDER BY people DESC, title LIMIT ?", limit);
    const gjLoved = (limit = 12) => rows("SELECT appid, MAX(title) AS title, COUNT(*) AS n, AVG(score) AS score FROM gj_ratings WHERE hidden = 0 GROUP BY appid HAVING AVG(score) >= 3.5 ORDER BY (SUM(score) + 9.0) / (COUNT(*) + 3) DESC, n DESC LIMIT ?", limit);
    /** The people with the most to show for it. Only those who show their games. */
    const gjBoard = (limit = 10) => ({
        rare: rows(`SELECT a.discord_id, COUNT(*) AS n FROM ach_rare a WHERE ${OPEN("a.discord_id")} GROUP BY a.discord_id ORDER BY n DESC LIMIT ?`, limit),
        perfect: rows(`SELECT l.discord_id, COUNT(*) AS n FROM library l WHERE l.ach_total > 0 AND l.ach_done = l.ach_total AND ${OPEN("l.discord_id")} GROUP BY l.discord_id ORDER BY n DESC LIMIT ?`, limit),
        week: rows(`SELECT p.discord_id, SUM(p.minutes) AS n FROM playtime_log p WHERE p.day >= ? AND ${OPEN("p.discord_id")} GROUP BY p.discord_id ORDER BY n DESC LIMIT ?`, new Date(now() - 7 * DAY).toISOString().slice(0, 10), limit).map(r => ({ ...r, n: Math.round(r.n / 60) })).filter(r => r.n > 0)
    });
    /** The rarest unlocks, newest unlocks, and full-clears for one person's trophy case. */
    function gjTrophies(id) {
        const icon = a => ({ ...a, icon: achDirect(a.icon, a.appid) ?? a.icon });
        return {
            rare: rows("SELECT appid, game, name, icon, pct FROM ach_rare WHERE discord_id = ? ORDER BY pct ASC, name LIMIT 60", id).map(icon),
            recent: rows("SELECT r.appid, r.name, r.icon, r.at, (SELECT title FROM library l WHERE l.discord_id = r.discord_id AND l.appid = r.appid) AS game FROM ach_recent r WHERE r.discord_id = ? AND r.at > 0 ORDER BY r.at DESC LIMIT 24", id).map(icon).map(a => ({ ...a, at: a.at < 1e11 ? a.at * 1000 : a.at })),
            perfect: rows("SELECT appid, title, ach_total, minutes FROM library WHERE discord_id = ? AND ach_total > 0 AND ach_done = ach_total AND appid IS NOT NULL ORDER BY ach_total DESC", id),
            close: rows("SELECT appid, title, ach_done, ach_total, minutes FROM library WHERE discord_id = ? AND ach_total > 4 AND ach_done < ach_total AND ach_done * 1.0 / ach_total >= 0.5 AND appid IS NOT NULL ORDER BY (ach_total - ach_done) ASC, ach_done * 1.0 / ach_total DESC LIMIT 12", id)
        };
    }
    /** Hours per day for the last year, for the activity grid. */
    const gjDays = id => rows("SELECT day, SUM(minutes) AS m FROM playtime_log WHERE discord_id = ? AND day >= ? GROUP BY day", id, new Date(now() - 370 * DAY).toISOString().slice(0, 10));

    // ---- runs: pick a game, pick a date, and Steam keeps score
    const gjRuns = id => rows("SELECT * FROM gj_runs WHERE discord_id = ? ORDER BY done IS NOT NULL, due", id);
    const gjRunStart = (id, r) => Number(run("INSERT INTO gj_runs (discord_id, appid, title, goal, minutes, ach, started, due) VALUES (?,?,?,?,?,?,?,?)", id, r.appid, r.title, r.goal, r.minutes, r.ach, now(), r.due).lastInsertRowid);
    const gjRunEnd = (runId, done) => run("UPDATE gj_runs SET done = ? WHERE id = ?", done, runId);
    const gjRunsLive = (limit = 12) => rows(`SELECT r.* FROM gj_runs r WHERE r.done IS NULL AND r.due > ? AND ${OPEN("r.discord_id")} ORDER BY r.started DESC LIMIT ?`, now(), limit);

    // ---- the year's list: up to twelve games somebody means to finish
    const gjList = (id, year) => rows("SELECT appid, title, added, done FROM gj_list WHERE discord_id = ? AND year = ? ORDER BY added", id, year);
    const gjListAdd = (id, year, g) => run("INSERT OR IGNORE INTO gj_list (discord_id, year, appid, title, added) VALUES (?,?,?,?,?)", id, year, g.appid, g.title, now()).changes > 0;
    const gjListDrop = (id, year, appid) => run("DELETE FROM gj_list WHERE discord_id = ? AND year = ? AND appid = ?", id, year, appid);
    const gjListDone = (id, year, appid, at) => run("UPDATE gj_list SET done = ? WHERE discord_id = ? AND year = ? AND appid = ?", at, id, year, appid);
    const gjListPost = (id, kind, ref, data, g = {}) => run("INSERT OR IGNORE INTO feed (discord_id, kind, appid, game, ref, data, at) VALUES (?,?,?,?,?,?,?)", id, kind, g.appid ?? null, g.title ?? null, ref, JSON.stringify(data), now());
    /** Other people with a list this year, the ones getting on with it first. */
    const gjListers = (year, limit = 12) => rows(`SELECT l.discord_id, COUNT(*) AS n, COUNT(l.done) AS done FROM gj_list l WHERE l.year = ? AND ${OPEN("l.discord_id")} GROUP BY l.discord_id HAVING n >= 3 ORDER BY done DESC, n DESC LIMIT ?`, year, limit);

    // ---- squads: a game, a time and some open spots
    const SQUAD_OPEN = "s.closed = 0 AND s.starts > ?", over = () => now() - 3 * HOUR;
    const gjSquadMembers = sid => all("SELECT discord_id FROM gj_squad_members WHERE squad_id = ? ORDER BY at", sid).map(r => r.discord_id);
    const gjSquad = sid => { const s = clean(get("SELECT * FROM gj_squads WHERE id = ?", Number(sid))); return s ? { ...s, members: gjSquadMembers(s.id), over: Boolean(s.closed) || s.starts <= over() } : null; };
    const gjSquads = ({ crew = null, appid = null, member = null, limit = 40 } = {}) => rows(`SELECT s.* FROM gj_squads s WHERE ${SQUAD_OPEN} AND (? IS NULL OR s.crew_id = ?) AND (? IS NULL OR s.appid = ?) AND (? IS NULL OR EXISTS (SELECT 1 FROM gj_squad_members m WHERE m.squad_id = s.id AND m.discord_id = ?))
        AND NOT EXISTS (SELECT 1 FROM social_bans b WHERE b.discord_id = s.host_id) ORDER BY s.starts LIMIT ?`, over(), crew, crew, appid, appid, member, member, limit).map(s => ({ ...s, members: gjSquadMembers(s.id) }));
    function gjSquadMake(id, q) { const sid = Number(run("INSERT INTO gj_squads (host_id, appid, title, size, note, mic, crew_id, starts, at) VALUES (?,?,?,?,?,?,?,?,?)", id, q.appid, q.title, q.size, q.note, q.mic ? 1 : 0, q.crew ?? null, q.starts, now()).lastInsertRowid); run("INSERT INTO gj_squad_members (squad_id, discord_id, at) VALUES (?,?,?)", sid, id, now()); return sid; }
    /** Joins if there's still room. The count and the insert are one statement, so two people can't take the last spot. */
    const gjSquadJoin = (sid, id) => run(`INSERT OR IGNORE INTO gj_squad_members (squad_id, discord_id, at) SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM gj_squad_members WHERE squad_id = ?) < (SELECT size FROM gj_squads WHERE id = ? AND closed = 0)`, sid, id, now(), sid, sid).changes > 0;
    const gjSquadLeave = (sid, id) => run("DELETE FROM gj_squad_members WHERE squad_id = ? AND discord_id = ?", sid, id);
    const gjSquadRoom = (sid, room, url) => run("UPDATE gj_squads SET room = ?, room_url = ? WHERE id = ?", room, url, Number(sid));
    const gjSquadClose = sid => { run("UPDATE gj_squads SET closed = 1 WHERE id = ?", sid); run("DELETE FROM feed WHERE kind = 'gjsquad' AND ref = ?", String(sid)); };
    const gjSquadsSoon = () => rows("SELECT * FROM gj_squads WHERE closed = 0 AND told = 0 AND starts > at + 900000 AND starts BETWEEN ? AND ?", now(), now() + 15 * 60_000).map(s => { run("UPDATE gj_squads SET told = 1 WHERE id = ?", s.id); return { ...s, members: gjSquadMembers(s.id) }; });
    const gjAppPost = (id, kind, p) => Number(run("INSERT INTO feed (discord_id, kind, appid, game, body, data, at) VALUES (?,?,?,?,?,?,?)", id, kind, p.appid, p.game, p.body, JSON.stringify(p.data), now()).lastInsertRowid);
    const gjSquadPost = (id, s) => run("INSERT INTO feed (discord_id, kind, appid, game, body, ref, data, at) VALUES (?,?,?,?,?,?,?,?)", id, "gjsquad", s.appid, s.title, s.note, String(s.id), JSON.stringify({ squad: s.id }), now());

    // ---- crews: a name, some people and a place to talk
    const gjCrew = slug => clean(get("SELECT c.*, (SELECT COUNT(*) FROM gj_crew_members m WHERE m.crew_id = c.id) AS members FROM gj_crews c WHERE c.slug = ? OR c.id = ?", String(slug), Number(slug) || 0)) ?? null;
    const gjCrews = ({ member = null, q = "", limit = 40 } = {}) => rows(`SELECT c.*, (SELECT COUNT(*) FROM gj_crew_members m WHERE m.crew_id = c.id) AS members, (SELECT MAX(f.at) FROM gj_crew_posts p JOIN feed f ON f.id = p.feed_id WHERE p.crew_id = c.id) AS talked FROM gj_crews c
        WHERE (? IS NULL OR EXISTS (SELECT 1 FROM gj_crew_members m WHERE m.crew_id = c.id AND m.discord_id = ?)) AND (? = '' OR c.name LIKE ? OR c.game LIKE ?) ORDER BY members DESC, talked DESC LIMIT ?`, member, member, q, `%${q}%`, `%${q}%`, limit);
    function gjCrewMake(id, c) { const cid = Number(run("INSERT INTO gj_crews (slug, name, about, icon, appid, game, owner_id, closed, at) VALUES (?,?,?,?,?,?,?,?,?)", c.slug, c.name, c.about, c.icon, c.appid ?? null, c.game ?? null, id, c.closed ? 1 : 0, now()).lastInsertRowid); run("INSERT INTO gj_crew_members (crew_id, discord_id, role, at) VALUES (?,?,'owner',?)", cid, id, now()); return cid; }
    const gjCrewEdit = (cid, c) => run("UPDATE gj_crews SET name = ?, about = ?, icon = ?, appid = ?, game = ?, closed = ? WHERE id = ?", c.name, c.about, c.icon, c.appid ?? null, c.game ?? null, c.closed ? 1 : 0, cid);
    const gjCrewRole = (cid, id) => get("SELECT role FROM gj_crew_members WHERE crew_id = ? AND discord_id = ?", cid, id)?.role ?? null;
    const gjCrewJoin = (cid, id, role = "member") => run("INSERT INTO gj_crew_members (crew_id, discord_id, role, at) VALUES (?,?,?,?) ON CONFLICT(crew_id, discord_id) DO UPDATE SET role = excluded.role", cid, id, role, now());
    const gjCrewLeave = (cid, id) => run("DELETE FROM gj_crew_members WHERE crew_id = ? AND discord_id = ? AND role <> 'owner'", cid, id).changes > 0;
    const gjCrewPeople = cid => rows("SELECT m.discord_id, m.role, m.at FROM gj_crew_members m JOIN users u ON u.discord_id = m.discord_id WHERE m.crew_id = ? AND u.profile_public = 1 AND u.profile_slug IS NOT NULL ORDER BY m.role = 'owner' DESC, m.role = 'mod' DESC, m.role = 'asked', m.at LIMIT 200", cid);
    const gjCrewDrop = cid => { run("DELETE FROM gj_crew_members WHERE crew_id = ?", cid); run("DELETE FROM gj_crew_posts WHERE crew_id = ?", cid); run("UPDATE gj_squads SET crew_id = NULL WHERE crew_id = ?", cid); run("DELETE FROM gj_crews WHERE id = ?", cid); };
    const gjCrewPost = (cid, feedId) => run("INSERT OR REPLACE INTO gj_crew_posts (feed_id, crew_id) VALUES (?,?)", feedId, cid);
    /** Games most of the crew owns, most in common first, and who has put in the hours lately. Only from people who show their games. */
    const gjCrewGames = cid => rows(`SELECT l.appid, MAX(l.title) AS title, COUNT(DISTINCT l.discord_id) AS people, SUM(l.min_2w > 0) AS now FROM library l JOIN gj_crew_members m ON m.discord_id = l.discord_id AND m.crew_id = ? AND m.role <> 'asked' JOIN app_tags t ON t.appid = l.appid AND (t.cats LIKE '%co-op%' OR t.cats LIKE '%multi-player%' OR t.cats LIKE '%pvp%')
        WHERE ${OPEN("l.discord_id")} GROUP BY l.appid HAVING people >= 2 ORDER BY people DESC, now DESC, SUM(l.minutes) DESC LIMIT 14`, cid);
    const gjCrewWeek = cid => rows(`SELECT p.discord_id, SUM(p.minutes) AS n FROM playtime_log p JOIN gj_crew_members m ON m.discord_id = p.discord_id AND m.crew_id = ? AND m.role <> 'asked' WHERE p.day >= ? AND ${OPEN("p.discord_id")} GROUP BY p.discord_id ORDER BY n DESC LIMIT 5`, cid, new Date(now() - 7 * DAY).toISOString().slice(0, 10));

    // ---- your week, from Steam
    function gjWeek(id, end = now()) {
        const day = t => new Date(t).toISOString().slice(0, 10), from = day(end - 6 * DAY), prev = day(end - 13 * DAY);
        const games = rows("SELECT p.itad_id, MAX(p.title) AS title, SUM(p.minutes) AS minutes, (SELECT appid FROM library l WHERE l.discord_id = p.discord_id AND l.itad_id = p.itad_id) AS appid FROM playtime_log p WHERE p.discord_id = ? AND p.day >= ? AND p.day <= ? GROUP BY p.itad_id ORDER BY minutes DESC LIMIT 20", id, from, day(end));
        const days = new Map(all("SELECT day, SUM(minutes) AS m FROM playtime_log WHERE discord_id = ? AND day >= ? GROUP BY day", id, from).map(r => [r.day, r.m])), since = end - 7 * DAY;
        return { from, to: day(end), minutes: games.reduce((a, g) => a + g.minutes, 0), before: get("SELECT COALESCE(SUM(minutes),0) AS m FROM playtime_log WHERE discord_id = ? AND day >= ? AND day < ?", id, prev, from).m, games: games.filter(g => g.appid), days: Array.from({ length: 7 }, (_, i) => { const d = day(end - (6 - i) * DAY); return { day: d, m: days.get(d) ?? 0 }; }),
            unlocked: rows("SELECT appid, name, icon, at FROM ach_recent WHERE discord_id = ? AND at > ? ORDER BY at DESC LIMIT 12", id, Math.floor(since / 1000)).map(a => ({ ...a, icon: achDirect(a.icon, a.appid) ?? a.icon })), finished: rows("SELECT appid, game AS title FROM feed WHERE discord_id = ? AND kind = 'finished' AND at > ?", id, since),
            followers: get("SELECT COUNT(*) AS n FROM follows WHERE followee = ? AND at > ?", id, since).n, posts: get("SELECT COUNT(*) AS n FROM feed WHERE discord_id = ? AND kind = 'post' AND at > ?", id, since).n };
    }
    /** What a year held besides hours: trophies, music on stream, people you played with and the Arcade. */
    function gjYear(id, year) {
        const from = Date.UTC(year, 0, 1), to = Date.UTC(year + 1, 0, 1), n = (sql, ...a) => get(sql, ...a).n, has = t => Boolean(get("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", t));
        const got = rows("SELECT r.appid, r.name, r.icon, r.at, (SELECT title FROM library l WHERE l.discord_id = r.discord_id AND l.appid = r.appid) AS game, (SELECT pct FROM ach_rare q WHERE q.discord_id = r.discord_id AND q.appid = r.appid AND q.name = r.name) AS pct FROM ach_recent r WHERE r.discord_id = ? AND (CASE WHEN r.at < 100000000000 THEN r.at * 1000 ELSE r.at END) BETWEEN ? AND ? ORDER BY pct IS NULL, pct, r.at DESC", id, from, to - 1);
        const out = { trophies: { n: got.length, best: got.slice(0, 6).map(a => ({ appid: a.appid, name: a.name, game: a.game, pct: a.pct, icon: achDirect(a.icon, a.appid) ?? a.icon })) }, music: null, arcade: null,
            social: { posts: n("SELECT COUNT(*) AS n FROM feed WHERE discord_id = ? AND kind = 'post' AND parent_id IS NULL AND hidden = 0 AND at BETWEEN ? AND ?", id, from, to - 1), squads: n("SELECT COUNT(*) AS n FROM gj_squad_members WHERE discord_id = ? AND at BETWEEN ? AND ?", id, from, to - 1), cups: n("SELECT COUNT(*) AS n FROM gj_cup_entries WHERE discord_id = ? AND at BETWEEN ? AND ?", id, from, to - 1), won: n("SELECT COUNT(*) AS n FROM gj_cups WHERE winner = ? AND state = 'done' AND starts BETWEEN ? AND ?", id, from, to - 1), followers: n("SELECT COUNT(*) AS n FROM follows WHERE followee = ? AND at BETWEEN ? AND ?", id, from, to - 1) } };
        if (has("streamify_plays")) {
            const m = get("SELECT COUNT(*) AS plays, COUNT(NULLIF(requester, '')) AS requests, COUNT(DISTINCT lower(NULLIF(artist, ''))) AS artists FROM streamify_plays WHERE user_id = ? AND at BETWEEN ? AND ?", id, from, to - 1);
            if (m.plays >= 10) out.music = { ...m, top: rows("SELECT MAX(artist) AS name, COUNT(*) AS n FROM streamify_plays WHERE user_id = ? AND at BETWEEN ? AND ? AND artist <> '' GROUP BY lower(artist) ORDER BY n DESC, name LIMIT 5", id, from, to - 1), song: rows("SELECT MAX(title) AS title, MAX(artist) AS artist, COUNT(*) AS n FROM streamify_plays WHERE user_id = ? AND at BETWEEN ? AND ? GROUP BY lower(title), lower(artist) ORDER BY n DESC, title LIMIT 1", id, from, to - 1)[0] ?? null };
        }
        if (has("arcade_log")) {
            const m = get("SELECT COUNT(*) AS games, COALESCE(SUM(won), 0) AS wins FROM arcade_log WHERE user_id = ? AND at BETWEEN ? AND ?", id, from, to - 1), top = rows("SELECT game, COUNT(*) AS n FROM arcade_log WHERE user_id = ? AND game IS NOT NULL AND at BETWEEN ? AND ? GROUP BY game ORDER BY n DESC LIMIT 1", id, from, to - 1)[0] ?? null;
            let monsters = 0; if (has("arcade_stick")) { try { monsters = Number(JSON.parse(get("SELECT data FROM arcade_stick WHERE user_id = ?", id)?.data ?? "{}").kills) || 0; } catch { /* leave it at none */ } }
            if (m.games || monsters) out.arcade = { ...m, top, monsters };
        }
        return out;
    }
    const gjJoined = () => all("SELECT discord_id FROM gj_people").map(r => r.discord_id);
    const gjExtras = id => ({ followers: get("SELECT COUNT(*) AS n FROM follows WHERE followee = ?", id).n, crews: get("SELECT COUNT(*) AS n FROM gj_crew_members WHERE discord_id = ? AND role <> 'asked'", id).n, squads: get("SELECT COUNT(*) AS n FROM gj_squad_members WHERE discord_id = ?", id).n, wall: get("SELECT COUNT(*) AS n FROM guestbook WHERE owner_id = ?", id).n });
    /** Everyone who shows their games and was here in the last month, with their Steam if it's linked. */
    const gjAround = (n = 400) => all(`SELECT p.discord_id AS id, (SELECT steamid FROM steam_links s WHERE s.discord_id = p.discord_id) AS steamid FROM gj_people p WHERE p.seen > ? AND ${OPEN("p.discord_id")} ORDER BY p.seen DESC LIMIT ?`, now() - 30 * DAY, n);
    /** People you follow who are here right now. */
    const gjOnline = id => all(`SELECT f.followee AS id FROM follows f JOIN gj_people p ON p.discord_id = f.followee WHERE f.follower = ? AND p.seen > ? AND ${OPEN("f.followee")} ORDER BY p.seen DESC LIMIT 12`, id, now() - 7 * 60_000).map(r => r.id);

    // ---- direct messages, between people who follow each other
    const PAIR = "((from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?))";
    const gjMayDm = (a, b) => a !== b && !blockedEither(a, b) && Boolean(get("SELECT 1 FROM follows x JOIN follows y ON y.follower = x.followee AND y.followee = x.follower WHERE x.follower = ? AND x.followee = ?", a, b));
    const gjDmSend = (from, to, body, g) => Number(run("INSERT INTO gj_dms (from_id, to_id, body, appid, game, at) VALUES (?,?,?,?,?,?)", from, to, body, g?.appid ?? null, g?.title ?? null, now()).lastInsertRowid);
    const gjDmRecent = id => get("SELECT COUNT(*) AS n FROM gj_dms WHERE from_id = ? AND at > ?", id, now() - 60_000).n;
    const gjDmUnread = id => get("SELECT COUNT(DISTINCT from_id) AS n FROM gj_dms WHERE to_id = ? AND seen = 0", id).n;
    /** Everyone you've talked to, newest first, with the last thing said. */
    const gjDmList = id => rows(`SELECT m.*, CASE WHEN m.from_id = ? THEN m.to_id ELSE m.from_id END AS other, (SELECT COUNT(*) FROM gj_dms n WHERE n.to_id = ? AND n.from_id = (CASE WHEN m.from_id = ? THEN m.to_id ELSE m.from_id END) AND n.seen = 0) AS unread
        FROM gj_dms m WHERE m.id IN (SELECT MAX(id) FROM gj_dms WHERE from_id = ? OR to_id = ? GROUP BY CASE WHEN from_id = ? THEN to_id ELSE from_id END) ORDER BY m.id DESC LIMIT 100`, id, id, id, id, id, id).filter(r => !blockedEither(id, r.other));
    const gjDmThread = (me, other, { after = 0, before = null } = {}) => rows(`SELECT * FROM gj_dms WHERE ${PAIR} AND id > ? AND (? IS NULL OR id < ?) ORDER BY id DESC LIMIT 60`, me, other, other, me, after, before, before).reverse();
    const gjDmSeen = (me, other) => run("UPDATE gj_dms SET seen = ? WHERE to_id = ? AND from_id = ? AND seen = 0", now(), me, other);
    const gjDmLastSeen = (me, other) => get("SELECT MAX(id) AS id FROM gj_dms WHERE from_id = ? AND to_id = ? AND seen > 0", me, other).id ?? 0;
    const gjDmDelete = (me, dmId) => run("DELETE FROM gj_dms WHERE id = ? AND from_id = ?", dmId, me).changes > 0;
    /** Only the reported message is copied for the admins. They can't open anyone's conversations. */
    const gjDmReport = (me, dmId, reason) => { const m = get("SELECT * FROM gj_dms WHERE id = ? AND to_id = ?", dmId, me); if (!m) return false; run("INSERT INTO gj_dm_reports (author_id, reporter_id, body, reason, at) VALUES (?,?,?,?,?)", m.from_id, me, m.body, String(reason ?? "").slice(0, 200), now()); return true; };
    const gjDmReports = () => rows("SELECT * FROM gj_dm_reports ORDER BY id DESC LIMIT 100");
    const gjDmReportDone = rid => run("DELETE FROM gj_dm_reports WHERE id = ?", Number(rid));

    // ---- running the place
    const gjSeen = id => run("UPDATE gj_people SET seen = ? WHERE discord_id = ? AND seen < ?", now(), id, now() - 5 * 60_000);
    const gjBadge = (id, badge) => run("UPDATE gj_people SET badge = ? WHERE discord_id = ?", String(badge ?? "").trim().slice(0, 20), id);
    function gjAdminStats() {
        const n = (sql, ...a) => get(sql, ...a).n, t = now(), week = t - 7 * DAY, from = t - 29 * DAY, dayOf = ms => new Date(ms).toISOString().slice(0, 10);
        const days = Array.from({ length: 30 }, (_, i) => dayOf(from + i * DAY)), line = sql => { const m = new Map(); for (const r of all(sql, from - DAY)) m.set(dayOf(r.at), (m.get(dayOf(r.at)) ?? 0) + 1); return days.map(d => m.get(d) ?? 0); };
        return {
            people: n("SELECT COUNT(*) AS n FROM gj_people"), newWeek: n("SELECT COUNT(*) AS n FROM gj_people WHERE joined > ?", week), today: n("SELECT COUNT(*) AS n FROM gj_people WHERE seen > ?", t - DAY), week: n("SELECT COUNT(*) AS n FROM gj_people WHERE seen > ?", week),
            showing: n("SELECT COUNT(*) AS n FROM gj_people WHERE open = 1"), steam: n("SELECT COUNT(*) AS n FROM gj_people p JOIN steam_links s ON s.discord_id = p.discord_id"),
            posts: n("SELECT COUNT(*) AS n FROM feed WHERE kind = 'post' AND parent_id IS NULL"), replies: n("SELECT COUNT(*) AS n FROM feed WHERE parent_id IS NOT NULL"), postsWeek: n("SELECT COUNT(*) AS n FROM feed WHERE kind = 'post' AND at > ?", week),
            reviews: n("SELECT COUNT(*) AS n FROM gj_ratings WHERE body <> ''"), ratings: n("SELECT COUNT(*) AS n FROM gj_ratings"), runs: n("SELECT COUNT(*) AS n FROM gj_runs WHERE done IS NULL"), won: n("SELECT COUNT(*) AS n FROM gj_runs WHERE done > 0"), reposts: n("SELECT COUNT(*) AS n FROM gj_reposts"),
            reports: n("SELECT COUNT(DISTINCT feed_id) AS n FROM feed_reports") + n("SELECT COUNT(*) AS n FROM gj_dm_reports"), hidden: n("SELECT COUNT(*) AS n FROM feed WHERE hidden = 1"), banned: n("SELECT COUNT(*) AS n FROM social_bans"),
            days, joins: line("SELECT joined AS at FROM gj_people WHERE joined > ?"), posted: line("SELECT at FROM feed WHERE kind = 'post' AND at > ?")
        };
    }
    /** Everyone who joined, newest or most recently here first, by page name. */
    const gjAdminPeople = ({ q = "", sort = "seen", limit = 60 } = {}) => rows(`SELECT p.discord_id, p.open, p.badge, p.joined, p.seen, u.profile_slug AS slug, u.profile_public AS public, (SELECT COUNT(*) FROM feed f WHERE f.discord_id = p.discord_id AND f.kind = 'post') AS posts,
        (SELECT COUNT(*) FROM feed_reports r WHERE r.author_id = p.discord_id) AS reports, EXISTS (SELECT 1 FROM social_bans b WHERE b.discord_id = p.discord_id) AS banned, (SELECT games FROM steam_links s WHERE s.discord_id = p.discord_id) AS games
        FROM gj_people p JOIN users u ON u.discord_id = p.discord_id WHERE (? = '' OR u.profile_slug LIKE ?) ORDER BY ${{ seen: "p.seen DESC", joined: "p.joined DESC", posts: "posts DESC", reports: "reports DESC" }[sort] ?? "p.seen DESC"} LIMIT ?`, q, `%${q.replace(/[%_]/g, "")}%`, limit);
    const gjAdminPosts = ({ q = "", author = null, hidden = false, before = null, limit = 40 } = {}) => rows(`SELECT f.id, f.discord_id, f.kind, f.game, f.body, f.parent_id, f.hidden, f.at, (SELECT id FROM feed_images i WHERE i.feed_id = f.id) AS image, (SELECT COUNT(*) FROM feed_reactions r WHERE r.feed_id = f.id) AS likes
        FROM feed f WHERE f.kind IN ('post','gjreview') AND (? = '' OR f.body LIKE ?) AND (? IS NULL OR f.discord_id = ?) AND (? = 0 OR f.hidden = 1) AND (? IS NULL OR f.id < ?) ORDER BY f.id DESC LIMIT ?`, q, `%${q.replace(/[%_]/g, "")}%`, author, author, hidden ? 1 : 0, before, before, limit);
    const gjHide = (feedId, on) => run("UPDATE feed SET hidden = ? WHERE id = ?", on ? 1 : 0, Number(feedId));

    // ---- games we've looked up
    const gjGameGet = appid => { const r = get("SELECT title, data, at FROM gj_games WHERE appid = ?", appid); if (!r) return null; try { return { appid, title: r.title, at: r.at, ...JSON.parse(r.data) }; } catch { return null; } };
    const gjGameSet = (appid, title, data) => run("INSERT INTO gj_games (appid, title, data, at) VALUES (?,?,?,?) ON CONFLICT(appid) DO UPDATE SET title = excluded.title, data = excluded.data, at = excluded.at", appid, title, JSON.stringify(data), now());

    function gjPrune() {
        run("DELETE FROM gj_squad_members WHERE squad_id IN (SELECT id FROM gj_squads WHERE starts < ?)", now() - 60 * DAY); run("DELETE FROM gj_squads WHERE starts < ?", now() - 60 * DAY);
        for (const t of ["gj_reposts", "gj_saves", "gj_votes", "gj_crew_posts"]) run(`DELETE FROM ${t} WHERE feed_id NOT IN (SELECT id FROM feed)`);
        run("DELETE FROM gj_games WHERE at < ?", now() - 120 * DAY);
    }
    function gjForget(id) {
        // a crew outlives whoever started it, as long as someone's left to run it
        for (const c of all("SELECT crew_id AS id FROM gj_crew_members WHERE discord_id = ? AND role = 'owner'", id)) { const next = get("SELECT discord_id FROM gj_crew_members WHERE crew_id = ? AND discord_id <> ? AND role <> 'asked' ORDER BY role = 'mod' DESC, at LIMIT 1", c.id, id)?.discord_id; if (next) { run("UPDATE gj_crews SET owner_id = ? WHERE id = ?", next, c.id); gjCrewJoin(c.id, next, "owner"); } else gjCrewDrop(c.id); }
        for (const q of all("SELECT id FROM gj_squads WHERE host_id = ?", id)) { run("DELETE FROM gj_squad_members WHERE squad_id = ?", q.id); run("DELETE FROM gj_squads WHERE id = ?", q.id); }
        run("DELETE FROM gj_squad_members WHERE discord_id = ?", id); run("DELETE FROM gj_crew_members WHERE discord_id = ?", id);
        for (const t of ["gj_people", "gj_shelf", "gj_ratings", "gj_reposts", "gj_saves", "gj_votes", "gj_runs", "gj_list"]) run(`DELETE FROM ${t} WHERE discord_id = ?`, id);
        run("DELETE FROM gj_helpful WHERE author_id = ? OR voter_id = ?", id, id);
        run("DELETE FROM gj_dms WHERE from_id = ? OR to_id = ?", id, id); run("DELETE FROM gj_dm_reports WHERE author_id = ? OR reporter_id = ?", id, id);
    }
    const gjExport = id => ({ page: gjPerson(id), shelves: rows("SELECT appid, title, shelf, at FROM gj_shelf WHERE discord_id = ?", id), ratings: gjRatings(id), runs: gjRuns(id), crews: rows("SELECT c.name, m.role, m.at FROM gj_crew_members m JOIN gj_crews c ON c.id = m.crew_id WHERE m.discord_id = ?", id), squads: rows("SELECT s.title, s.starts, s.note FROM gj_squad_members m JOIN gj_squads s ON s.id = m.squad_id WHERE m.discord_id = ?", id), messages: rows("SELECT CASE WHEN from_id = ? THEN 'sent' ELSE 'received' END AS way, body, at FROM gj_dms WHERE from_id = ? OR to_id = ? ORDER BY id", id, id, id), reposts: rows("SELECT feed_id, at FROM gj_reposts WHERE discord_id = ?", id), saved: rows("SELECT feed_id, at FROM gj_saves WHERE discord_id = ?", id) });
    return { gjYear, gjAppPost, gjAround, gjSquad, gjSquads, gjSquadMake, gjSquadJoin, gjSquadLeave, gjSquadClose, gjSquadsSoon, gjSquadRoom, gjSquadPost, gjCrew, gjCrews, gjCrewMake, gjCrewEdit, gjCrewRole, gjCrewJoin, gjCrewLeave, gjCrewPeople, gjCrewDrop, gjCrewPost, gjCrewGames, gjCrewWeek, gjWeek, gjJoined, gjExtras, gjOnline, gjMayDm, gjDmSend, gjDmRecent, gjDmUnread, gjDmList, gjDmThread, gjDmSeen, gjDmLastSeen, gjDmDelete, gjDmReport, gjDmReports, gjDmReportDone, gjSeen, gjBadge, gjAdminStats, gjAdminPeople, gjAdminPosts, gjHide, gjPage, gjSetPage, gjView, gjPerson, gjJoin, gjPin, gjIsOpen, gjCounts, gjItem, gjTimeline, gjHot, gjNewSince, gjSetData, gjReviewPost, gjRunPost, gjRepost, gjSave, gjVote, gjTrends, gjPicks, gjPick, gjRate, gjUnrate, gjRatings, gjRating, gjReviews, gjHelpful,
        gjGameStats, gjGamePeople, gjPlaying, gjWanted, gjLoved, gjBoard, gjTrophies, gjDays, gjRuns, gjRunStart, gjList, gjListAdd, gjListDrop, gjListDone, gjListPost, gjListers, gjRunEnd, gjRunsLive, gjGameGet, gjGameSet, gjPrune, gjForget, gjExport };
}

/** Steam's public store data: names, prices, search and charts. Everything is kept a while so a busy page doesn't ask twice. */
export function createCatalog({ db, fetchImpl = globalThis.fetch, now = () => Date.now() }) {
    const mem = new Map();
    const json = async url => { const r = await fetchImpl(url, { headers: { "Accept-Language": "en" }, signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
    async function kept(key, ms, fn) {
        const hit = mem.get(key);
        if (hit && now() - hit.at < ms) return hit.v;
        if (hit?.busy) return hit.busy;
        const busy = fn().then(v => { mem.set(key, { v, at: now() }); return v; }, e => { mem.set(key, { v: hit?.v ?? null, at: now() - ms + 60_000 }); if (hit?.v) return hit.v; throw e; });
        mem.set(key, { ...(hit ?? { v: null, at: 0 }), at: -Infinity, busy });
        if (mem.size > 1500) mem.delete(mem.keys().next().value);
        return busy;
    }
    const shape = i => ({
        type: i.type ?? 0, about: String(i.basic_info?.short_description ?? "").slice(0, 400), devs: (i.basic_info?.developers ?? []).map(d => d.name).slice(0, 3), pubs: (i.basic_info?.publishers ?? []).map(d => d.name).slice(0, 2),
        released: (i.release?.original_steam_release_date || i.release?.steam_release_date || 0) * 1000 || null, soon: Boolean(i.release?.is_coming_soon), when: i.release?.custom_release_date_message || null,
        steam: i.reviews?.summary_filtered ? { pct: i.reviews.summary_filtered.percent_positive, n: i.reviews.summary_filtered.review_count, label: i.reviews.summary_filtered.review_score_label } : null,
        price: i.is_free ? { free: true } : i.best_purchase_option ? { now: i.best_purchase_option.formatted_final_price, was: i.best_purchase_option.discount_pct ? i.best_purchase_option.formatted_original_price : null, cut: i.best_purchase_option.discount_pct ?? 0 } : null,
        shots: (i.screenshots?.all_ages_screenshots ?? []).slice(0, 8).map(s => `https://shared.akamai.steamstatic.com/store_item_assets/${s.filename}`),
        adult: (i.content_descriptorids ?? []).some(d => d === 3 || d === 4)
    });
    /** Details for a batch of games, from our own copy when it's from today. Games Steam won't describe are left out. */
    async function games(ids, { freshMs = 12 * HOUR } = {}) {
        const out = new Map(), need = [];
        for (const id of [...new Set(ids.map(Number))].filter(n => Number.isInteger(n) && n > 0)) { const g = db.gjGameGet(id); if (g) out.set(id, g); if (!g || now() - g.at > freshMs) need.push(id); }
        for (let i = 0; i < need.length; i += 50) {
            const input = { ids: need.slice(i, i + 50).map(appid => ({ appid })), context: { language: "english", country_code: "US" }, data_request: { include_basic_info: true, include_release: true, include_reviews: true, include_screenshots: true } };
            try {
                for (const it of (await json(`https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`))?.response?.store_items ?? []) {
                    if (it.success !== 1 || !it.name) continue;
                    const d = shape(it); db.gjGameSet(it.appid ?? it.id, it.name, d); out.set(it.appid ?? it.id, { appid: it.appid ?? it.id, title: it.name, at: now(), ...d });
                }
            } catch { /* yesterday's copy, or nothing */ }
        }
        return out;
    }
    const game = async id => (await games([id])).get(Number(id)) ?? null;
    const nice = g => g && g.type === 0 && !g.adult;
    const search = q => kept("q:" + q.toLowerCase(), 6 * HOUR, async () => ((await json(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=english&cc=us`))?.items ?? []).filter(i => i.type === "app").slice(0, 10).map(i => ({ appid: i.id, title: i.name })));
    const charts = () => kept("charts", 30 * 60_000, async () => {
        const r = ((await json("https://api.steampowered.com/ISteamChartsService/GetMostPlayedGames/v1/"))?.response?.ranks ?? []).slice(0, 60), g = await games(r.map(x => x.appid));
        return r.filter(x => nice(g.get(x.appid))).slice(0, 50).map((x, i) => ({ appid: x.appid, title: g.get(x.appid).title, rank: i + 1, peak: x.peak_in_game, was: x.last_week_rank > 0 ? x.last_week_rank - x.rank : null }));
    });
    const shelf = key => kept("f:" + key, HOUR, async () => {
        const f = await kept("featured", HOUR, () => json("https://store.steampowered.com/api/featuredcategories?cc=us&l=english"));
        const ids = [...new Set((f?.[key]?.items ?? []).filter(i => !i.type).map(i => i.id))].slice(0, 30), g = await games(ids);
        return ids.filter(i => nice(g.get(i))).slice(0, 14).map(i => ({ appid: i, title: g.get(i).title, released: g.get(i).released, price: g.get(i).price }));
    });
    return { games, game, search, charts, soon: () => shelf("coming_soon"), fresh: () => shelf("new_releases"), kept };
}
export { LIB_FOR, hrs };
