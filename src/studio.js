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
CREATE INDEX IF NOT EXISTS studio_projects_user ON studio_projects (user_id, updated);`;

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
            run("UPDATE studio_projects SET name = ?, w = ?, h = ?, preset = ?, doc = ?, thumb = ?, updated = ? WHERE id = ? AND user_id = ?", name, w, h, preset, doc, thumb, t, mine.id, userId);
            return mine.id;
        }
        return Number(run("INSERT INTO studio_projects (user_id, name, w, h, preset, doc, thumb, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", userId, name, w, h, preset, doc, thumb, t, t).lastInsertRowid);
    }
    const rename = (userId, id, name) => run("UPDATE studio_projects SET name = ?, updated = ? WHERE id = ? AND user_id = ?", name, now(), Number(id), userId).changes > 0;
    const remove = (userId, id) => run("DELETE FROM studio_projects WHERE id = ? AND user_id = ?", Number(id), userId).changes > 0;
    const forgetStudioUser = userId => run("DELETE FROM studio_projects WHERE user_id = ?", userId);
    return { studioList: list, studioGet: one, studioSave: save, studioRename: rename, studioDelete: remove, forgetStudioUser };
}
