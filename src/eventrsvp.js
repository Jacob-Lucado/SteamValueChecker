// Sign-ups for server events: Going / Maybe / Can't, optional role slots ("Tank 2, Healer 2, DPS 6") and a cap,
// with a waitlist that moves up by itself when someone drops out. calendar.js owns the events; this owns who's coming.
import { UserError } from "./errors.js";

export const RSVP = { going: "ev_go:", maybe: "ev_maybe:", no: "ev_no:", slot: "ev_slot:" };
export const MAX_SLOTS = 8;

export const rsvpSchema = `
CREATE TABLE IF NOT EXISTS calendar_rsvps (
    event_id   INTEGER NOT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
    discord_id TEXT NOT NULL,
    status     TEXT NOT NULL,
    slot       TEXT,
    at         INTEGER NOT NULL,
    PRIMARY KEY (event_id, discord_id)
);`;

/** "Tank 2, Healer 2, DPS" -> [{ name: "Tank", max: 2 }, { name: "Healer", max: 2 }, { name: "DPS", max: null }] */
export function parseSlots(text) {
    const parts = String(text ?? "").split(/[,\n;]+/).map(s => s.trim()).filter(Boolean);
    if (parts.length > MAX_SLOTS) throw new UserError(`Up to ${MAX_SLOTS} roles per event.`);
    const out = [];
    for (const p of parts) {
        const m = /^(.*?)(?:\s*[x:×]?\s*(\d{1,3}))?$/i.exec(p);
        const name = m[1].trim().slice(0, 24), max = m[2] ? Number(m[2]) : null;
        if (!name) throw new UserError(`"${p}" needs a name, like "Tank 2".`);
        if (max !== null && (max < 1 || max > 100)) throw new UserError("Each role can hold 1 to 100 people.");
        if (out.some(s => s.name.toLowerCase() === name.toLowerCase())) throw new UserError(`"${name}" is listed twice.`);
        out.push({ name, max });
    }
    return out;
}

export function rsvpStore({ run, get, all, now }) {
    const listRsvps = eventId => all("SELECT * FROM calendar_rsvps WHERE event_id = ? ORDER BY at", eventId);
    const getRsvp = (eventId, userId) => get("SELECT * FROM calendar_rsvps WHERE event_id = ? AND discord_id = ?", eventId, userId) ?? null;
    const setRsvp = (eventId, userId, status, slot = null, at = now()) => run(`INSERT INTO calendar_rsvps (event_id, discord_id, status, slot, at) VALUES (?,?,?,?,?)
        ON CONFLICT(event_id, discord_id) DO UPDATE SET status = excluded.status, slot = excluded.slot, at = excluded.at`, eventId, userId, status, slot, at);
    const dropRsvp = (eventId, userId) => run("DELETE FROM calendar_rsvps WHERE event_id = ? AND discord_id = ?", eventId, userId);
    const setEventSignup = (eventId, { slots, cap }) => run("UPDATE calendar_events SET rsvp = 1, slots = ?, max_going = ? WHERE id = ?", slots?.length ? JSON.stringify(slots) : null, cap ?? null, eventId);
    const forgetRsvpUser = userId => run("DELETE FROM calendar_rsvps WHERE discord_id = ?", userId);
    return { listRsvps, getRsvp, setRsvp, dropRsvp, setEventSignup, forgetRsvpUser };
}

export const slotsOf = ev => { try { return ev.slots ? JSON.parse(ev.slots) : []; } catch { return []; } };

/** Who's in, per slot, with the waitlist and maybes. */
export function roster(ev, rows) {
    const slots = slotsOf(ev), going = rows.filter(r => r.status === "going"), wait = rows.filter(r => r.status === "wait");
    return {
        slots: slots.map(s => ({ ...s, people: going.filter(r => r.slot === s.name).map(r => r.discord_id) })),
        going: going.map(r => r.discord_id), maybe: rows.filter(r => r.status === "maybe").map(r => r.discord_id),
        no: rows.filter(r => r.status === "no").map(r => r.discord_id), wait: wait.map(r => ({ id: r.discord_id, slot: r.slot })), cap: ev.max_going ?? null
    };
}

/**
 * Someone answers. Returns { status, promoted } where promoted is anyone who moved off the waitlist because a place opened.
 * A full slot or a full event puts them on the waitlist instead of turning them away.
 */
export function answer(db, ev, userId, choice, slot = null) {
    if (!ev.rsvp) throw new UserError("This event doesn't take sign-ups.");
    const slots = slotsOf(ev);
    if (choice === "going" && slots.length) {
        if (!slot) throw new UserError("Pick a role first.");
        if (!slots.some(s => s.name === slot)) throw new UserError("That role isn't on this event.");
    } else if (choice !== "going") slot = null;
    const before = db.getRsvp(ev.id, userId);
    const freedSlot = before && before.status === "going" ? before.slot ?? "" : null;
    let status = choice;
    if (choice === "going") {
        const rows = db.listRsvps(ev.id).filter(r => r.discord_id !== userId && r.status === "going");
        const s = slots.find(x => x.name === slot);
        const slotFull = s?.max && rows.filter(r => r.slot === slot).length >= s.max;
        const capFull = ev.max_going && rows.length >= ev.max_going;
        if (slotFull || capFull) status = "wait";
    }
    db.setRsvp(ev.id, userId, status, slot);
    const promoted = freedSlot !== null && !(status === "going" && (slot ?? "") === freedSlot) ? promote(db, ev, freedSlot) : [];
    return { status, slot, promoted };
}

/** Moves the first people waiting for a freed place up to going. */
function promote(db, ev, freedSlot) {
    const slots = slotsOf(ev), out = [];
    for (const w of db.listRsvps(ev.id).filter(r => r.status === "wait")) {
        const going = db.listRsvps(ev.id).filter(r => r.status === "going");
        const s = slots.find(x => x.name === w.slot);
        if (ev.max_going && going.length >= ev.max_going) break;
        if (s?.max && going.filter(r => r.slot === w.slot).length >= s.max) continue;
        db.setRsvp(ev.id, w.discord_id, "going", w.slot, w.at);
        out.push({ id: w.discord_id, slot: w.slot });
        if (freedSlot !== undefined) break; // one place opened, one person moves up
    }
    return out;
}

const list = ids => (ids.length ? ids.map(id => `<@${id}>`).join(", ").slice(0, 1000) : "—");

/** The sign-up part of the event card. */
export function rsvpFields(ev, rows) {
    const r = roster(ev, rows), f = [];
    if (r.slots.length) for (const s of r.slots) f.push({ name: `${s.name} · ${s.people.length}${s.max ? `/${s.max}` : ""}`, value: list(s.people), inline: true });
    else f.push({ name: `✅ Going · ${r.going.length}${r.cap ? `/${r.cap}` : ""}`, value: list(r.going), inline: true });
    if (r.maybe.length) f.push({ name: `❔ Maybe · ${r.maybe.length}`, value: list(r.maybe), inline: true });
    if (r.wait.length) f.push({ name: `⏳ Waitlist · ${r.wait.length}`, value: r.wait.map(w => `<@${w.id}>${w.slot ? ` (${w.slot})` : ""}`).join(", ").slice(0, 1000), inline: false });
    if (r.no.length) f.push({ name: `❌ Can't make it · ${r.no.length}`, value: String(r.no.length) + " " + (r.no.length === 1 ? "person" : "people"), inline: true });
    return f;
}

export function rsvpComponents(ev) {
    const slots = slotsOf(ev), rows = [];
    if (slots.length) rows.push({ type: 1, components: [{ type: 3, custom_id: RSVP.slot + ev.id, placeholder: "I'm going as…", options: slots.map(s => ({ label: s.name, value: s.name, description: s.max ? `Up to ${s.max}` : undefined })) }] });
    rows.push({ type: 1, components: [
        ...(slots.length ? [] : [{ type: 2, style: 3, label: "Going", emoji: { name: "✅" }, custom_id: RSVP.going + ev.id }]),
        { type: 2, style: 2, label: "Maybe", emoji: { name: "❔" }, custom_id: RSVP.maybe + ev.id },
        { type: 2, style: 2, label: "Can't make it", custom_id: RSVP.no + ev.id }] });
    return rows;
}
