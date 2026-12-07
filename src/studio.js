// Creator Studio: designs people make on the site, saved to their account so they follow them to any device.
export const STUDIO_MAX_PROJECTS = 60;
export const STUDIO_MAX_DOC = 4_000_000;        // one design, pictures included
export const STUDIO_MAX_TOTAL = 40_000_000;     // everything one person keeps
export const STUDIO_MAX_THUMB = 90_000;

export const studioSchema = `
CREATE TABLE IF NOT EXISTS studio_projects (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id  TEXT NOT NULL,
    name     TEXT NOT NULL,
    w        INTEGER NOT NULL,
    h        INTEGER NOT NULL,
    preset   TEXT,
    doc      TEXT NOT NULL,
    thumb    TEXT,
    created  INTEGER NOT NULL,
    updated  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS studio_projects_user ON studio_projects (user_id, updated);
CREATE TABLE IF NOT EXISTS studio_gallery (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id  TEXT NOT NULL,
    author   TEXT NOT NULL,
    avatar   TEXT,
    name     TEXT NOT NULL,
    tags     TEXT,
    w        INTEGER NOT NULL,
    h        INTEGER NOT NULL,
    preset   TEXT,
    doc      TEXT NOT NULL,
    thumb    TEXT NOT NULL,
    animated INTEGER NOT NULL DEFAULT 0,
    likes    INTEGER NOT NULL DEFAULT 0,
    remixes  INTEGER NOT NULL DEFAULT 0,
    reports  INTEGER NOT NULL DEFAULT 0,
    hidden   INTEGER NOT NULL DEFAULT 0,
    created  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS studio_gallery_new ON studio_gallery (hidden, created);
CREATE INDEX IF NOT EXISTS studio_gallery_user ON studio_gallery (user_id);
CREATE TABLE IF NOT EXISTS studio_brand (
    user_id TEXT PRIMARY KEY,
    data    TEXT NOT NULL,
    updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS studio_versions (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    user_id    TEXT NOT NULL,
    doc        TEXT NOT NULL,
    thumb      TEXT,
    saved      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS studio_versions_project ON studio_versions (project_id, saved);
CREATE TABLE IF NOT EXISTS studio_schedule (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id   TEXT NOT NULL,
    guild_id  TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    name      TEXT NOT NULL,
    message   TEXT,
    data      TEXT NOT NULL,
    thumb     TEXT,
    at        INTEGER NOT NULL,
    repeat    TEXT NOT NULL DEFAULT 'once',
    fails     INTEGER NOT NULL DEFAULT 0,
    last_sent INTEGER,
    created   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS studio_schedule_due ON studio_schedule (at);
CREATE TABLE IF NOT EXISTS studio_hosted (
    token   TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name    TEXT,
    mime    TEXT NOT NULL,
    data    BLOB NOT NULL,
    size    INTEGER NOT NULL,
    created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS studio_hosted_user ON studio_hosted (user_id, created);
CREATE TABLE IF NOT EXISTS studio_gallery_votes (
    gallery_id INTEGER NOT NULL,
    user_id    TEXT NOT NULL,
    kind       TEXT NOT NULL,
    PRIMARY KEY (gallery_id, user_id, kind)
);`;
export const GALLERY_MAX_PER_USER = 40;
export const BRAND_MAX = 6_000_000;
export const SCHEDULE_MAX = 12;
export const HOSTED_KEEP = 60; // pictures with a link, per person (oldest go first)
export const VERSIONS_KEPT = 25;
export const VERSION_EVERY_MS = 4 * 60_000; // a new version at most every few minutes while you work
export const GALLERY_MAX_THUMB = 360_000; // characters of the data URL (about 260 KB of picture)

export function studioStore({ run, get, all, now = Date.now }) {
    const list = userId => all("SELECT id, name, w, h, preset, thumb, created, updated, length(doc) AS size FROM studio_projects WHERE user_id = ? ORDER BY updated DESC", userId);
    const one = (userId, id) => get("SELECT id, name, w, h, preset, doc, created, updated FROM studio_projects WHERE user_id = ? AND id = ?", userId, Number(id)) ?? null;
    const used = (userId, skipId = 0) => get("SELECT COALESCE(SUM(length(doc)), 0) AS n, COUNT(*) AS c FROM studio_projects WHERE user_id = ? AND id != ?", userId, Number(skipId) || 0);
    /** Saves a design and returns its id. Throws a plain message when it can't be kept. */
    function save(userId, { id = null, name, w, h, preset = null, doc, thumb = null }) {
        const t = now();
        const mine = id ? one(userId, id) : null;
        if (id && !mine) throw new Error("That design isn't yours, or it was deleted.");
        const u = used(userId, mine?.id ?? 0);
        if (!mine && u.c >= STUDIO_MAX_PROJECTS) throw new Error(`You can keep ${STUDIO_MAX_PROJECTS} designs. Delete one you don't need first.`);
        if (u.n + doc.length > STUDIO_MAX_TOTAL) throw new Error("Your saved designs are full. Delete a few, or use smaller pictures.");
        if (mine) {
            // keep the older copy as a version, at most one every few minutes, and only the last few dozen
            const last = get("SELECT saved FROM studio_versions WHERE project_id = ? ORDER BY saved DESC LIMIT 1", mine.id);
            if (mine.doc !== doc && (!last || t - last.saved >= VERSION_EVERY_MS)) {
                const old = get("SELECT thumb FROM studio_projects WHERE id = ?", mine.id);
                run("INSERT INTO studio_versions (project_id, user_id, doc, thumb, saved) VALUES (?, ?, ?, ?, ?)", mine.id, userId, mine.doc, old?.thumb ?? null, mine.updated);
                run(`DELETE FROM studio_versions WHERE project_id = ? AND id NOT IN (SELECT id FROM studio_versions WHERE project_id = ? ORDER BY saved DESC LIMIT ${VERSIONS_KEPT})`, mine.id, mine.id);
            }
            run("UPDATE studio_projects SET name = ?, w = ?, h = ?, preset = ?, doc = ?, thumb = ?, updated = ? WHERE id = ? AND user_id = ?", name, w, h, preset, doc, thumb, t, mine.id, userId);
            return mine.id;
        }
        return Number(run("INSERT INTO studio_projects (user_id, name, w, h, preset, doc, thumb, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", userId, name, w, h, preset, doc, thumb, t, t).lastInsertRowid);
    }
    const rename = (userId, id, name) => run("UPDATE studio_projects SET name = ?, updated = ? WHERE id = ? AND user_id = ?", name, now(), Number(id), userId).changes > 0;
    const remove = (userId, id) => { run("DELETE FROM studio_versions WHERE project_id = ? AND user_id = ?", Number(id), userId); return run("DELETE FROM studio_projects WHERE id = ? AND user_id = ?", Number(id), userId).changes > 0; };
    const versions = (userId, projectId) => all("SELECT id, thumb, saved, length(doc) AS size FROM studio_versions WHERE project_id = ? AND user_id = ? ORDER BY saved DESC", Number(projectId), userId);
    const version = (userId, id) => get("SELECT id, project_id, doc, saved FROM studio_versions WHERE id = ? AND user_id = ?", Number(id), userId) ?? null;
    // scheduled posts: the bot posts a design to a channel later (once, every day or every week)
    const schedList = userId => all("SELECT id, guild_id, channel_id, name, message, thumb, at, repeat, fails, last_sent FROM studio_schedule WHERE user_id = ? ORDER BY at", userId);
    const schedAdd = (userId, r) => {
        if ((get("SELECT COUNT(*) AS n FROM studio_schedule WHERE user_id = ?", userId)?.n ?? 0) >= SCHEDULE_MAX) throw new Error(`You can have ${SCHEDULE_MAX} scheduled posts. Cancel one first.`);
        return Number(run("INSERT INTO studio_schedule (user_id, guild_id, channel_id, name, message, data, thumb, at, repeat, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", userId, r.guild, r.channel, r.name, r.message, r.data, r.thumb, r.at, r.repeat, now()).lastInsertRowid);
    };
    const schedCancel = (userId, id) => run("DELETE FROM studio_schedule WHERE id = ? AND user_id = ?", Number(id), userId).changes > 0;
    const schedDue = t => all("SELECT * FROM studio_schedule WHERE at <= ? ORDER BY at LIMIT 10", t);
    const schedDone = (id, next) => (next ? run("UPDATE studio_schedule SET at = ?, last_sent = ?, fails = 0 WHERE id = ?", next, now(), id) : run("DELETE FROM studio_schedule WHERE id = ?", id));
    const schedFail = (id, retryAt) => { run("UPDATE studio_schedule SET fails = fails + 1, at = ? WHERE id = ?", retryAt, id); return get("SELECT fails FROM studio_schedule WHERE id = ?", id)?.fails ?? 0; };
    // pictures with a public link (for embeds, partner pages and anything else that needs a URL)
    const hostAdd = (userId, { token, name, mime, data }) => {
        run("INSERT INTO studio_hosted (token, user_id, name, mime, data, size, created) VALUES (?, ?, ?, ?, ?, ?, ?)", token, userId, name, mime, data, data.length, now());
        run(`DELETE FROM studio_hosted WHERE user_id = ? AND token NOT IN (SELECT token FROM studio_hosted WHERE user_id = ? ORDER BY created DESC LIMIT ${HOSTED_KEEP})`, userId, userId);
    };
    const hostGet = token => get("SELECT mime, data FROM studio_hosted WHERE token = ?", String(token)) ?? null;
    const hostList = userId => all("SELECT token, name, mime, size, created FROM studio_hosted WHERE user_id = ? ORDER BY created DESC", userId);
    const hostDelete = (userId, token) => run("DELETE FROM studio_hosted WHERE token = ? AND user_id = ?", String(token), userId).changes > 0;
    const brandGet = userId => { const r = get("SELECT data FROM studio_brand WHERE user_id = ?", userId); try { return r ? JSON.parse(r.data) : null; } catch { return null; } };
    const brandSet = (userId, data) => run("INSERT INTO studio_brand (user_id, data, updated) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated = excluded.updated", userId, data, now());
    const forgetStudioUser = userId => {
        run("DELETE FROM studio_projects WHERE user_id = ?", userId);
        run("DELETE FROM studio_versions WHERE user_id = ?", userId);
        run("DELETE FROM studio_brand WHERE user_id = ?", userId);
        run("DELETE FROM studio_schedule WHERE user_id = ?", userId);
        run("DELETE FROM studio_hosted WHERE user_id = ?", userId);
        for (const g of all("SELECT id FROM studio_gallery WHERE user_id = ?", userId)) run("DELETE FROM studio_gallery_votes WHERE gallery_id = ?", g.id);
        run("DELETE FROM studio_gallery WHERE user_id = ?", userId);
        run("DELETE FROM studio_gallery_votes WHERE user_id = ?", userId);
    };

    // The community gallery: designs people chose to share so others can remix them.
    const COLS = "id, user_id, author, avatar, name, tags, w, h, preset, thumb, animated, likes, remixes, created";
    function galleryList({ sort = "top", q = "", kind = "", limit = 48, offset = 0, viewer = null } = {}) {
        const where = ["hidden = 0"], args = [];
        if (q) { where.push("(name LIKE ? OR tags LIKE ? OR author LIKE ?)"); const like = `%${q.replace(/[%_]/g, "")}%`; args.push(like, like, like); }
        if (kind === "animated") where.push("animated = 1");
        else if (kind === "square") where.push("w = h");
        else if (kind === "wide") where.push("w > h");
        else if (kind === "tall") where.push("h > w");
        const order = sort === "new" ? "created DESC" : sort === "remixed" ? "remixes DESC, created DESC" : "(likes * 3 + remixes) DESC, created DESC";
        const rows = all(`SELECT ${COLS} FROM studio_gallery WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT ? OFFSET ?`, ...args, Math.min(96, limit), Math.max(0, offset));
        if (viewer && rows.length) {
            const mine = new Set(all(`SELECT gallery_id FROM studio_gallery_votes WHERE user_id = ? AND kind = 'like' AND gallery_id IN (${rows.map(() => "?").join(",")})`, viewer, ...rows.map(r => r.id)).map(r => r.gallery_id));
            rows.forEach(r => { r.liked = mine.has(r.id); });
        }
        return rows;
    }
    const galleryGet = id => get(`SELECT ${COLS}, doc, hidden FROM studio_gallery WHERE id = ?`, Number(id)) ?? null;
    function galleryPublish(userId, { author, avatar, name, tags, w, h, preset, doc, thumb, animated }) {
        if ((get("SELECT COUNT(*) AS n FROM studio_gallery WHERE user_id = ?", userId)?.n ?? 0) >= GALLERY_MAX_PER_USER) throw new Error(`You can share ${GALLERY_MAX_PER_USER} designs. Remove an older one first.`);
        return Number(run("INSERT INTO studio_gallery (user_id, author, avatar, name, tags, w, h, preset, doc, thumb, animated, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            userId, author, avatar, name, tags, w, h, preset, doc, thumb, animated ? 1 : 0, now()).lastInsertRowid);
    }
    /** Like or un-like. Returns the new count and whether it's liked now. */
    function galleryLike(userId, id) {
        const row = get("SELECT id FROM studio_gallery WHERE id = ? AND hidden = 0", Number(id));
        if (!row) return null;
        const had = run("DELETE FROM studio_gallery_votes WHERE gallery_id = ? AND user_id = ? AND kind = 'like'", row.id, userId).changes > 0;
        if (!had) run("INSERT INTO studio_gallery_votes (gallery_id, user_id, kind) VALUES (?, ?, 'like')", row.id, userId);
        run("UPDATE studio_gallery SET likes = (SELECT COUNT(*) FROM studio_gallery_votes WHERE gallery_id = ? AND kind = 'like') WHERE id = ?", row.id, row.id);
        return { liked: !had, likes: get("SELECT likes FROM studio_gallery WHERE id = ?", row.id).likes };
    }
    const galleryRemix = id => run("UPDATE studio_gallery SET remixes = remixes + 1 WHERE id = ?", Number(id));
    /** Three reports from different people hide a design until the bot owner looks at it. */
    function galleryReport(userId, id) {
        const row = get("SELECT id FROM studio_gallery WHERE id = ?", Number(id));
        if (!row) return false;
        try { run("INSERT INTO studio_gallery_votes (gallery_id, user_id, kind) VALUES (?, ?, 'report')", row.id, userId); } catch { return true; }
        run("UPDATE studio_gallery SET reports = reports + 1, hidden = CASE WHEN reports + 1 >= 3 THEN 1 ELSE hidden END WHERE id = ?", row.id);
        return true;
    }
    const galleryRemove = (id, userId, any = false) => {
        const ok = run(`DELETE FROM studio_gallery WHERE id = ?${any ? "" : " AND user_id = ?"}`, ...(any ? [Number(id)] : [Number(id), userId])).changes > 0;
        if (ok) run("DELETE FROM studio_gallery_votes WHERE gallery_id = ?", Number(id));
        return ok;
    };
    const galleryHidden = () => all(`SELECT ${COLS}, reports FROM studio_gallery WHERE hidden = 1 ORDER BY created DESC LIMIT 50`);
    const galleryRestore = id => run("UPDATE studio_gallery SET hidden = 0, reports = 0 WHERE id = ?", Number(id)).changes > 0;
    const galleryMine = userId => all(`SELECT ${COLS}, hidden FROM studio_gallery WHERE user_id = ? ORDER BY created DESC`, userId);
    return { studioHostAdd: hostAdd, studioHostGet: hostGet, studioHostList: hostList, studioHostDelete: hostDelete, studioSchedList: schedList, studioSchedAdd: schedAdd, studioSchedCancel: schedCancel, studioSchedDue: schedDue, studioSchedDone: schedDone, studioSchedFail: schedFail, studioVersions: versions, studioVersion: version, studioBrandGet: brandGet, studioBrandSet: brandSet, studioList: list, studioGet: one, studioSave: save, studioRename: rename, studioDelete: remove, forgetStudioUser,
        galleryList, galleryGet, galleryPublish, galleryLike, galleryRemix, galleryReport, galleryRemove, galleryHidden, galleryRestore, galleryMine };
}
