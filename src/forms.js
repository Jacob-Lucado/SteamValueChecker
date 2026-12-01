// Forms and applications: staff apps, event sign-up forms, anything with a few questions. A manager builds the form
// on the dashboard and posts it with an Apply button. Pressing it opens a pop-up with the questions; the answers land
// in the review channel with Accept / Deny buttons, and on the dashboard. Accepting can hand out a role, and the
// applicant gets a DM either way.
import { UserError } from "./errors.js";

export const FORM = { open: "form_open:", modal: "form_m:", ok: "form_ok:", no: "form_no:", noModal: "form_nm:" };
export const MAX_FORMS = 15, MAX_QUESTIONS = 5; // Discord fits five questions in one pop-up

export const formSchema = `
CREATE TABLE IF NOT EXISTS forms (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id       TEXT NOT NULL,
    title          TEXT NOT NULL,
    description    TEXT NOT NULL DEFAULT '',
    questions      TEXT NOT NULL,
    review_channel TEXT,
    role_id        TEXT,
    open           INTEGER NOT NULL DEFAULT 1,
    cooldown_days  INTEGER NOT NULL DEFAULT 7,
    panel_channel  TEXT,
    panel_message  TEXT,
    created_at     INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS forms_guild ON forms (guild_id);
CREATE TABLE IF NOT EXISTS form_subs (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    form_id        INTEGER NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
    guild_id       TEXT NOT NULL,
    user_id        TEXT NOT NULL,
    answers        TEXT NOT NULL,
    status         TEXT NOT NULL DEFAULT 'pending',
    note           TEXT,
    decided_by     TEXT,
    decided_at     INTEGER,
    review_channel TEXT,
    review_message TEXT,
    created_at     INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS form_subs_form ON form_subs (form_id, status, created_at);
CREATE INDEX IF NOT EXISTS form_subs_user ON form_subs (user_id);`;

export function formStore({ run, get, all }) {
    const listForms = guildId => all("SELECT * FROM forms WHERE guild_id = ? ORDER BY id", guildId);
    const getForm = id => get("SELECT * FROM forms WHERE id = ?", id) ?? null;
    const addForm = (guildId, f, at) => Number(run("INSERT INTO forms (guild_id, title, description, questions, review_channel, role_id, open, cooldown_days, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
        guildId, f.title, f.description, JSON.stringify(f.questions), f.review_channel, f.role_id, f.open ? 1 : 0, f.cooldown_days, at).lastInsertRowid);
    const saveForm = (id, f) => run("UPDATE forms SET title = ?, description = ?, questions = ?, review_channel = ?, role_id = ?, open = ?, cooldown_days = ? WHERE id = ?",
        f.title, f.description, JSON.stringify(f.questions), f.review_channel, f.role_id, f.open ? 1 : 0, f.cooldown_days, id);
    const setFormPanel = (id, channelId, messageId) => run("UPDATE forms SET panel_channel = ?, panel_message = ? WHERE id = ?", channelId, messageId, id);
    const dropForm = id => { run("DELETE FROM form_subs WHERE form_id = ?", id); run("DELETE FROM forms WHERE id = ?", id); };
    const addSub = (s, at) => Number(run("INSERT INTO form_subs (form_id, guild_id, user_id, answers, created_at) VALUES (?,?,?,?,?)", s.form_id, s.guild_id, s.user_id, JSON.stringify(s.answers), at).lastInsertRowid);
    const getSub = id => get("SELECT * FROM form_subs WHERE id = ?", id) ?? null;
    const lastSub = (formId, userId) => get("SELECT * FROM form_subs WHERE form_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1", formId, userId) ?? null;
    const formSubs = (formId, status = null, limit = 50) => (status ? all("SELECT * FROM form_subs WHERE form_id = ? AND status = ? ORDER BY id DESC LIMIT ?", formId, status, limit) : all("SELECT * FROM form_subs WHERE form_id = ? ORDER BY id DESC LIMIT ?", formId, limit));
    const subCounts = formId => get("SELECT SUM(status = 'pending') AS pending, SUM(status = 'accepted') AS accepted, SUM(status = 'denied') AS denied FROM form_subs WHERE form_id = ?", formId);
    const decideSub = (id, status, by, note, at) => Number(run("UPDATE form_subs SET status = ?, decided_by = ?, note = ?, decided_at = ? WHERE id = ? AND status = 'pending'", status, by, note ?? null, at, id).changes);
    const setSubReview = (id, channelId, messageId) => run("UPDATE form_subs SET review_channel = ?, review_message = ? WHERE id = ?", channelId, messageId, id);
    const forgetFormUser = userId => run("DELETE FROM form_subs WHERE user_id = ?", userId);
    return { listForms, getForm, addForm, saveForm, setFormPanel, dropForm, addSub, getSub, lastSub, formSubs, subCounts, decideSub, setSubReview, forgetFormUser };
}

const str = (v, max) => String(v ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);

export function cleanForm(f = {}) {
    const questions = (Array.isArray(f.questions) ? f.questions : []).map(q => ({ label: str(q?.label, 45), long: Boolean(q?.long), required: q?.required !== false, placeholder: str(q?.placeholder, 100) })).filter(q => q.label);
    const out = { title: str(f.title, 80), description: str(f.description, 1500), questions, review_channel: f.review_channel ? String(f.review_channel) : null,
        role_id: f.role_id ? String(f.role_id) : null, open: f.open !== false, cooldown_days: Math.max(0, Math.min(90, Math.round(Number(f.cooldown_days ?? 7)) || 0)) };
    if (!out.title) throw new UserError("Give the form a title, like Staff application.");
    if (!questions.length) throw new UserError("Add at least one question.");
    if (questions.length > MAX_QUESTIONS) throw new UserError(`Discord fits ${MAX_QUESTIONS} questions in one form.`);
    if (!out.review_channel) throw new UserError("Pick the channel where answers go for review.");
    return out;
}

const parse = r => ({ ...r, questions: JSON.parse(r.questions), open: Boolean(r.open) });

/** The post with the Apply button. */
export function panelPayload(f) {
    return { embeds: [{ color: 0x4da3ff, title: `📝 ${f.title}`, description: f.description || "Press **Apply** and answer a few questions. The team will get back to you.",
        footer: { text: f.open ? `${f.questions.length} question${f.questions.length === 1 ? "" : "s"} · takes a minute` : "Closed for now" } }],
    components: [{ type: 1, components: [{ type: 2, style: 3, label: f.open ? "Apply" : "Closed", emoji: { name: "📝" }, custom_id: `${FORM.open}${f.id}`, disabled: !f.open }] }] };
}

/** The pop-up with the questions. */
export function modalPayload(f) {
    return { custom_id: `${FORM.modal}${f.id}`, title: f.title.slice(0, 45),
        components: f.questions.map((q, i) => ({ type: 1, components: [{ type: 4, custom_id: "q" + i, label: q.label, style: q.long ? 2 : 1, required: q.required,
            max_length: q.long ? 1000 : 200, ...(q.placeholder ? { placeholder: q.placeholder } : {}) }] })) };
}

const STATUS = { pending: ["⏳", "Waiting for review", 0xf2b84b], accepted: ["✅", "Accepted", 0x3ddc97], denied: ["❌", "Denied", 0xff6b6b] };

/** The card in the review channel. */
export function reviewPayload(f, sub, { decider = null } = {}) {
    const [icon, label, color] = STATUS[sub.status];
    const answers = JSON.parse(sub.answers);
    return {
        allowedMentions: { parse: [] },
        embeds: [{ color, title: `${icon} ${f.title} · #${sub.id}`, description: `From <@${sub.user_id}> · <t:${Math.floor(sub.created_at / 1000)}:R>`,
            fields: [...f.questions.map((q, i) => ({ name: q.label, value: (answers[i] || "*No answer*").slice(0, 1024) })),
                ...(sub.status !== "pending" ? [{ name: label, value: `${decider ? `By <@${decider}>` : "Decided"}${sub.note ? `: ${sub.note.slice(0, 900)}` : ""}` }] : [])] }],
        components: sub.status === "pending" ? [{ type: 1, components: [
            { type: 2, style: 3, label: "Accept", emoji: { name: "✅" }, custom_id: `${FORM.ok}${sub.id}` },
            { type: 2, style: 4, label: "Deny", emoji: { name: "❌" }, custom_id: `${FORM.no}${sub.id}` }] }] : []
    };
}

/**
 * api: { post(channelId, payload) -> { id }, edit(channelId, messageId, payload), addRole(guildId, userId, roleId), dm(userId, payload), guildName(guildId) }
 */
export function createForms({ db, api, now = () => Date.now(), log = () => {} }) {
    const own = (guildId, id) => { const r = db.getForm(Number(id)); if (!r || r.guild_id !== guildId) throw new UserError("That form isn't in this server."); return parse(r); };

    function save(guildId, { id = null, ...data }) {
        const f = cleanForm(data);
        if (id) { own(guildId, id); db.saveForm(Number(id), f); refreshPanel(Number(id)).catch(() => {}); return parse(db.getForm(Number(id))); }
        if (db.listForms(guildId).length >= MAX_FORMS) throw new UserError(`A server can have ${MAX_FORMS} forms. Delete one first.`);
        return parse(db.getForm(db.addForm(guildId, f, now())));
    }
    async function postPanel(guildId, id, channelId) {
        const f = own(guildId, id);
        const m = await api.post(channelId, panelPayload(f));
        db.setFormPanel(f.id, channelId, m?.id ?? null);
        return { link: m?.id ? `https://discord.com/channels/${guildId}/${channelId}/${m.id}` : null };
    }
    /** Keeps the posted Apply button in step with the form (title, open or closed). */
    async function refreshPanel(id) {
        const f = parse(db.getForm(id));
        if (f.panel_channel && f.panel_message) await api.edit(f.panel_channel, f.panel_message, panelPayload(f));
    }
    const remove = (guildId, id) => { own(guildId, id); db.dropForm(Number(id)); };

    /** Someone pressed Apply: the form to show them, or why they can't. */
    function startApply(formId, userId) {
        const r = db.getForm(Number(formId));
        if (!r) throw new UserError("This form was deleted.");
        const f = parse(r);
        if (!f.open) throw new UserError("This form is closed right now.");
        const last = db.lastSub(f.id, userId);
        if (last?.status === "pending") throw new UserError("You already applied. The team will get back to you.");
        if (last && f.cooldown_days && now() - last.created_at < f.cooldown_days * 86400_000) {
            const days = Math.ceil((last.created_at + f.cooldown_days * 86400_000 - now()) / 86400_000);
            throw new UserError(`You can apply again in ${days} day${days === 1 ? "" : "s"}.`);
        }
        return f;
    }
    /** The pop-up came back with answers. */
    async function submit(formId, userId, answers) {
        const f = startApply(formId, userId);
        const clean = f.questions.map((q, i) => str(answers[i], q.long ? 1000 : 200));
        if (f.questions.some((q, i) => q.required && !clean[i])) throw new UserError("Answer every required question.");
        const id = db.addSub({ form_id: f.id, guild_id: f.guild_id, user_id: userId, answers: clean }, now());
        const sub = db.getSub(id);
        try { const m = await api.post(f.review_channel, reviewPayload(f, sub)); if (m?.id) db.setSubReview(id, f.review_channel, m.id); }
        catch (err) { log(`form ${f.id}: couldn't post to the review channel: ${err.message}`); }
        return sub;
    }
    /** Accept or deny. Anyone who can review (checked by the caller) can; the first decision wins. */
    async function decide(guildId, subId, status, by, note = null) {
        const sub = db.getSub(Number(subId));
        if (!sub || sub.guild_id !== guildId) throw new UserError("That application isn't in this server.");
        if (!db.decideSub(sub.id, status, by, str(note, 500) || null, now())) throw new UserError("Someone already decided this one.");
        const f = parse(db.getForm(sub.form_id)), done = db.getSub(sub.id);
        let roleNote = null;
        if (status === "accepted" && f.role_id) await api.addRole(guildId, sub.user_id, f.role_id).catch(err => { roleNote = `I couldn't give the role (${err.message}). Check my role is above it.`; });
        if (done.review_message) api.edit(done.review_channel, done.review_message, reviewPayload(f, done, { decider: by })).catch(() => {});
        const server = (await api.guildName?.(guildId)) ?? "the server";
        api.dm(sub.user_id, { embeds: [{ color: STATUS[status][2], title: status === "accepted" ? `✅ You're in: ${f.title}` : `${f.title}: not this time`,
            description: (status === "accepted" ? `Your application in **${server}** was accepted.${f.role_id && !roleNote ? " You've got the role." : ""}` : `Your application in **${server}** wasn't accepted this time.${f.cooldown_days ? ` You can apply again in ${f.cooldown_days} day${f.cooldown_days === 1 ? "" : "s"}.` : ""}`)
                + (done.note ? `\n\n> ${done.note}` : "") }] }).catch(() => {});
        return { sub: done, roleNote };
    }
    const list = guildId => db.listForms(guildId).map(r => ({ ...parse(r), counts: db.subCounts(r.id) }));
    const subs = (guildId, formId, status = null) => { own(guildId, formId); return db.formSubs(Number(formId), status).map(s => ({ ...s, answers: JSON.parse(s.answers) })); };
    return { save, postPanel, refreshPanel, remove, startApply, submit, decide, list, subs, form: own };
}
