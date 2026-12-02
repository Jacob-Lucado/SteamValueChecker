// Partners: communities, creators and tools the bot teams up with. The owner keeps the list on the Partners page itself.
import { UserError } from "./errors.js";

export const PARTNER_KINDS = { server: ["🏠", "Discord server"], creator: ["🎬", "Creator"], site: ["🌐", "Website"], tool: ["🧰", "Tool or bot"] };

export const partnerSchema = `
CREATE TABLE IF NOT EXISTS partners (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    kind        TEXT NOT NULL DEFAULT 'server',
    description TEXT NOT NULL DEFAULT '',
    url         TEXT NOT NULL,
    image       TEXT,
    banner      TEXT,
    featured    INTEGER NOT NULL DEFAULT 0,
    sort        INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL
);`;

export function partnerStore({ run, get, all }) {
    const listPartners = () => all("SELECT * FROM partners ORDER BY featured DESC, sort, id");
    const getPartner = id => get("SELECT * FROM partners WHERE id = ?", id) ?? null;
    const addPartner = (p, at) => Number(run("INSERT INTO partners (name, kind, description, url, image, banner, featured, sort, created_at) VALUES (?,?,?,?,?,?,?,?,?)", p.name, p.kind, p.description, p.url, p.image, p.banner, p.featured ? 1 : 0, p.sort, at).lastInsertRowid);
    const savePartner = (id, p) => run("UPDATE partners SET name = ?, kind = ?, description = ?, url = ?, image = ?, banner = ?, featured = ?, sort = ? WHERE id = ?", p.name, p.kind, p.description, p.url, p.image, p.banner, p.featured ? 1 : 0, p.sort, id);
    const dropPartner = id => run("DELETE FROM partners WHERE id = ?", id);
    return { listPartners, getPartner, addPartner, savePartner, dropPartner };
}

const https = (v, what, required = false) => {
    const s = String(v ?? "").trim();
    if (!s) { if (required) throw new UserError(`Add the ${what} link.`); return null; }
    let u; try { u = new URL(s); } catch { throw new UserError(`The ${what} link isn't a web address.`); }
    if (u.protocol !== "https:") throw new UserError(`The ${what} link has to start with https://.`);
    return u.href.slice(0, 500);
};
export function cleanPartner(p = {}) {
    const name = String(p.name ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
    if (!name) throw new UserError("Give the partner a name.");
    return { name, kind: PARTNER_KINDS[p.kind] ? p.kind : "server", description: String(p.description ?? "").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 500), url: https(p.url, "partner's", true),
        image: https(p.image, "logo"), banner: https(p.banner, "banner"), featured: Boolean(p.featured), sort: Math.max(-999, Math.min(999, Math.round(Number(p.sort) || 0))) };
}
