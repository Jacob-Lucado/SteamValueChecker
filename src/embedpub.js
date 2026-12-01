// The embed publisher: managers design an embed on the dashboard (title, text, color, pictures, fields, link buttons),
// see it as Discord will show it, and the bot posts it. Saved designs can be posted again or edited in place later.
import { UserError } from "./errors.js";

export const MAX_SAVED = 50;
const L = { content: 2000, title: 256, description: 4096, author: 256, footer: 2048, fieldName: 256, fieldValue: 1024, fields: 15, buttons: 5, label: 80, total: 6000 };

export const embedSchema = `
CREATE TABLE IF NOT EXISTS embed_posts (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id   TEXT NOT NULL,
    name       TEXT NOT NULL,
    data       TEXT NOT NULL,
    channel_id TEXT,
    message_id TEXT,
    created_by TEXT,
    updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS embed_posts_guild ON embed_posts (guild_id, updated_at);`;

export function embedStore({ run, get, all }) {
    const listEmbeds = guildId => all("SELECT * FROM embed_posts WHERE guild_id = ? ORDER BY updated_at DESC LIMIT 100", guildId);
    const getEmbed = id => get("SELECT * FROM embed_posts WHERE id = ?", id) ?? null;
    const countEmbeds = guildId => get("SELECT COUNT(*) AS n FROM embed_posts WHERE guild_id = ?", guildId).n;
    const addEmbed = (guildId, name, data, userId, at) => Number(run("INSERT INTO embed_posts (guild_id, name, data, created_by, updated_at) VALUES (?,?,?,?,?)", guildId, name, data, userId, at).lastInsertRowid);
    const saveEmbed = (id, name, data, at) => run("UPDATE embed_posts SET name = ?, data = ?, updated_at = ? WHERE id = ?", name, data, at, id);
    const markEmbedPosted = (id, channelId, messageId, at) => run("UPDATE embed_posts SET channel_id = ?, message_id = ?, updated_at = ? WHERE id = ?", channelId, messageId, at, id);
    const dropEmbed = id => run("DELETE FROM embed_posts WHERE id = ?", id);
    return { listEmbeds, getEmbed, countEmbeds, addEmbed, saveEmbed, markEmbedPosted, dropEmbed };
}

const str = (v, max) => String(v ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
function url(v, what) {
    const s = String(v ?? "").trim();
    if (!s) return "";
    let u;
    try { u = new URL(s); } catch { throw new UserError(`The ${what} link isn't a web address.`); }
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new UserError(`The ${what} link has to start with https://.`);
    return u.href.slice(0, 2000);
}
function color(v) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(v ?? "").trim());
    return m ? parseInt(m[1], 16) : 0x5865f2;
}

/** Turns what the page sent into a clean design, or explains what's wrong. */
export function cleanDesign(d = {}) {
    const out = {
        content: str(d.content, L.content), title: str(d.title, L.title), url: url(d.url, "title"), description: str(d.description, L.description),
        color: `#${color(d.color).toString(16).padStart(6, "0")}`, author: str(d.author, L.author), authorIcon: url(d.authorIcon, "author picture"),
        thumbnail: url(d.thumbnail, "thumbnail"), image: url(d.image, "image"), footer: str(d.footer, L.footer), timestamp: Boolean(d.timestamp),
        pings: Boolean(d.pings),
        fields: (Array.isArray(d.fields) ? d.fields : []).slice(0, L.fields).map(f => ({ name: str(f?.name, L.fieldName), value: str(f?.value, L.fieldValue), inline: Boolean(f?.inline) })).filter(f => f.name || f.value),
        buttons: (Array.isArray(d.buttons) ? d.buttons : []).slice(0, L.buttons).map((b, n) => ({ label: str(b?.label, L.label), url: url(b?.url, `button ${n + 1}`) })).filter(b => b.label || b.url)
    };
    for (const b of out.buttons) if (!b.label || !b.url) throw new UserError("Each button needs both a label and a link.");
    const hasEmbed = out.title || out.description || out.image || out.thumbnail || out.author || out.fields.length || out.footer;
    if (!hasEmbed && !out.content) throw new UserError("Add a title, some text or a picture first.");
    const total = out.title.length + out.description.length + out.author.length + out.footer.length + out.fields.reduce((n, f) => n + f.name.length + f.value.length, 0);
    if (total > L.total) throw new UserError(`That's ${total.toLocaleString("en-US")} characters; Discord allows ${L.total.toLocaleString("en-US")} in one embed. Trim some text.`);
    return out;
}

/** The Discord message for a design. */
export function designPayload(d, at = Date.now()) {
    const hasEmbed = d.title || d.description || d.image || d.thumbnail || d.author || d.fields.length || d.footer;
    const embed = !hasEmbed ? null : {
        ...(d.title ? { title: d.title } : {}), ...(d.url && d.title ? { url: d.url } : {}), ...(d.description ? { description: d.description } : {}), color: color(d.color),
        ...(d.author ? { author: { name: d.author, ...(d.authorIcon ? { icon_url: d.authorIcon } : {}) } } : {}),
        ...(d.thumbnail ? { thumbnail: { url: d.thumbnail } } : {}), ...(d.image ? { image: { url: d.image } } : {}),
        ...(d.footer ? { footer: { text: d.footer } } : {}), ...(d.timestamp ? { timestamp: new Date(at).toISOString() } : {}),
        ...(d.fields.length ? { fields: d.fields.map(f => ({ name: f.name || "​", value: f.value || "​", inline: f.inline })) } : {})
    };
    return {
        content: d.content || "", embeds: embed ? [embed] : [],
        // never @everyone/@here; role and member pings only if the manager ticked the box
        allowed_mentions: { parse: d.pings ? ["roles", "users"] : [] },
        components: d.buttons.length ? [{ type: 1, components: d.buttons.map(b => ({ type: 2, style: 5, label: b.label, url: b.url })) }] : []
    };
}

/**
 * api: the dashboard's Discord client (sendMessage, editMessage). Everything here assumes the caller already checked
 * the person manages the server and the channel belongs to it.
 */
export function createEmbedPublisher({ db, api, now = () => Date.now() }) {
    const shape = r => ({ id: r.id, name: r.name, design: JSON.parse(r.data), channelId: r.channel_id, messageId: r.message_id, updatedAt: r.updated_at });
    function own(guildId, id) { const r = db.getEmbed(Number(id)); if (!r || r.guild_id !== guildId) throw new UserError("That saved embed isn't in this server."); return r; }

    function save(guildId, userId, { id = null, name, design }) {
        const d = cleanDesign(design), n = str(name, 80) || d.title.slice(0, 80) || "Untitled embed";
        if (id) { own(guildId, id); db.saveEmbed(Number(id), n, JSON.stringify(d), now()); return shape(db.getEmbed(Number(id))); }
        if (db.countEmbeds(guildId) >= MAX_SAVED) throw new UserError(`This server has ${MAX_SAVED} saved embeds. Delete one first.`);
        return shape(db.getEmbed(db.addEmbed(guildId, n, JSON.stringify(d), userId, now())));
    }
    /** Posts a saved design as a new message in a channel. */
    async function post(guildId, id, channelId) {
        const r = own(guildId, id), d = JSON.parse(r.data);
        const m = await api.sendMessage(channelId, designPayload(d, now()));
        db.markEmbedPosted(r.id, channelId, m?.id ?? null, now());
        return { messageId: m?.id ?? null, link: m?.id ? `https://discord.com/channels/${guildId}/${channelId}/${m.id}` : null };
    }
    /** Changes the message it was last posted as, so a rules or info post can be kept up to date. */
    async function update(guildId, id) {
        const r = own(guildId, id);
        if (!r.message_id) throw new UserError("Post it first, then you can update it.");
        try { await api.editMessage(r.channel_id, r.message_id, designPayload(JSON.parse(r.data), now())); }
        catch (e) { if (e?.status === 404) throw new UserError("The posted message was deleted. Post it again instead."); throw e; }
        return { link: `https://discord.com/channels/${guildId}/${r.channel_id}/${r.message_id}` };
    }
    const remove = (guildId, id) => { own(guildId, id); db.dropEmbed(Number(id)); };
    const list = guildId => db.listEmbeds(guildId).map(shape);
    return { save, post, update, remove, list };
}
