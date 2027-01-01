// Bug reports: what somebody typed, a picture, and what the page knew at the time. They become tickets, so they land on the
// admin panel's help desk, and the owner can read them in Hometown's staff panel too.
import { createHash } from "node:crypto";
import { join } from "node:path";
import { PHOTO_MAX, photoFile, savePhoto, tidyPhotos } from "./townphotos.js";

const KEEP = 120 * 86_400_000, ROOM = 400 * 1024 * 1024;
export const APPS = { hometown: "Hometown", site: "The website" };
export const AREAS = { stuck: "Stuck", looks: "Looks wrong", slow: "Slow", sound: "Sound", controls: "Controls", lost: "Lost something", crash: "Crash or error", other: "Something else" };
/** Takes out anything that could sign somebody in, and anything that isn't plain text. */
export const scrub = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").replace(/([?&#][\w.-]*(?:token|key|code|secret|auth|sig|pass)[\w.-]*=)[^\s&#"']+/gi, "$1…").replace(/\b(?:Bearer|Bot)\s+[\w.~+/-]{12,}=*/gi, "…").replace(/\b[A-Za-z0-9_-]{20,}\.[\w-]{4,}\.[\w-]{20,}\b/g, "…").replace(/\b[a-f0-9]{32,}\b/gi, "…").slice(0, n);
const lines = (v, n, w) => (Array.isArray(v) ? v.slice(-n).map(x => scrub(x, w)).filter(Boolean) : []), num = v => (Number.isFinite(Number(v)) ? Math.round(Number(v) * 10) / 10 : 0);
/** The same error has the same mark, whoever it happened to. */
const markOf = errors => { const e = errors[0]?.replace(/^\S+ /, "").replace(/[\d.]+/g, "#"); return e ? createHash("sha1").update(e).digest("hex").slice(0, 12) : null; };

/** What the staff panel in the game needs to know, straight from the database. gid: only what came from that island. */
export function bugList(db, { gid = null, limit = 60 } = {}) {
    return db.listBugs({ limit: 200 }).filter(t => !gid || t.context?.place?.gid === gid).slice(0, limit).map(t => ({ id: t.id, title: t.subject, text: String(t.first).slice(0, 280), by: t.user_name ?? "Somebody", at: t.created_at, open: ["open", "waiting"].includes(t.status), waiting: t.status === "waiting", app: t.context?.app ?? null, shot: t.context?.shot ?? null, where: t.context?.place?.name ?? null, go: Boolean(t.context?.place?.gid), gid: t.context?.place?.gid ?? null }));
}
export function bugOne(db, id, { full = false } = {}) {
    const t = db.getTicket(Number(id) || 0); if (!t?.tags.includes("bug")) return null; const c = t.context ?? {};
    return { id: t.id, title: t.subject, by: t.user_name ?? "Somebody", at: t.created_at, status: t.status, shot: c.shot ?? null, place: c.place ?? null, said: db.listTicketMessages(t.id).filter(m => m.role !== "system").slice(-20).map(m => ({ staff: m.role === "staff", body: m.body, at: m.at })), ...(full ? { facts: c.facts ?? [], errors: c.errors ?? [], trail: c.trail ?? [], log: c.log ?? [], version: c.version ?? null } : {}) };
}
/** How many others hit the same error. */
export const sameAs = (db, t) => (t.context?.mark ? db.listBugs({ limit: 300 }).filter(x => x.id !== t.id && x.context?.mark === t.context.mark).map(x => ({ id: x.id, subject: x.subject, status: x.status })).slice(0, 12) : []);

export function createBugs({ db, tickets, dir, version, started = Date.now(), onNew = () => {} }) {
    const shots = join(dir, "bug-shots"); tidyPhotos(shots, Date.now(), KEEP, ROOM); setInterval(() => tidyPhotos(shots, Date.now(), KEEP, ROOM), 6 * 3_600_000).unref?.();
    return {
        max: Math.ceil(PHOTO_MAX * 1.4) + 120_000, file: id => photoFile(shots, id),
        /** who: { id, name, signedIn }. Gives back the number, or says why not. */
        async add(who, b = {}) {
            const text = scrub(b.text, 1400).trim(), area = Object.hasOwn(AREAS, b.area) ? b.area : "other", app = Object.hasOwn(APPS, b.app) ? b.app : "site"; if (text.length < 3) return { why: "Say what went wrong first. A few words is enough." };
            let shot = null; if (b.shot) { const q = savePhoto(shots, who.id, b.shot); if (q.why) return { why: q.why }; shot = q.id; }
            const log = b.details === false ? null : b, errors = lines(log?.errors, 12, 600), up = Number(b.up) || 0, p = b.place && typeof b.place === "object" ? b.place : null;
            const place = p && /^\d{1,25}$/.test(String(p.gid ?? "")) ? { gid: String(p.gid), name: scrub(p.name, 80), x: num(p.x), y: num(p.y), z: num(p.z), dim: Math.round(num(p.dim)) } : null;
            const facts = (Array.isArray(log?.facts) ? log.facts : []).slice(0, 40).filter(Array.isArray).map(([k, v]) => [scrub(k, 40), scrub(v, 200)]).filter(q => q[0] && q[1]); if (up && Date.now() - up < started) facts.unshift(["Old page", "Yes, opened before the last update"]);
            const first = text.split(/\n|(?<=[.!?])\s/)[0].slice(0, 62), subject = `${AREAS[area] === "Something else" ? "" : AREAS[area] + ": "}${first}`;
            const r = await tickets.open({ userId: who.id, userName: who.name, subject, body: text, kind: "bug", source: app, roomy: true, context: { app, area, version: version(), page: scrub(b.page, 120), signedIn: who.signedIn ? "Yes" : "No", ...(shot ? { shot } : {}), ...(place ? { place } : {}), facts, errors, mark: markOf(errors), trail: lines(log?.trail, 60, 200), log: lines(log?.log, 120, 400) } });
            try { onNew({ id: r.id, title: subject, by: who.name ?? "Somebody", gid: place?.gid ?? null }); } catch { /* it's saved either way */ } return { id: r.id };
        },
        /** The owner, answering from inside the game. */
        async act(id, what, text, by) {
            const t = db.getTicket(Number(id) || 0); if (!t?.tags.includes("bug")) throw new Error("I can't find that one.");
            if (what === "reply") await tickets.reply(t.id, { authorId: by, role: "staff", body: text }); else if (what === "fixed") await tickets.resolve(t.id, { by, note: text || null }); else if (what === "reopen") await tickets.reopen(t.id, { by }); return true;
        }
    };
}
