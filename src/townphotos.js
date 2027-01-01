// Pictures people share in the island's chat. The website saves the file, and the island only passes its name along. They're gone after a week.
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const NAME = /^[a-f0-9]{24}$/, WEEK = 7 * 86_400_000, ROOM = 250 * 1024 * 1024, mark = (r, uid) => createHash("sha256").update(`${r}:${uid}`).digest("hex").slice(0, 8);
export const PHOTO_MAX = 1_000_000, GIF_MAX = 4_000_000;
const fileOf = (dir, id) => join(dir, `${id}.jpg`);
/** Whose picture it is, going by its name. */
export const takenBy = (id, uid) => NAME.test(id) && id.slice(16) === mark(id.slice(0, 16), uid);
/** The size a JPEG says it is, or null when it isn't one. */
export function jpegSize(b) {
    if (b.length < 200 || b[0] !== 0xff || b[1] !== 0xd8) return null;
    for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xff) return null; const k = b[i + 1]; if (k === 0xff) { i++; continue; } if (k >= 0xc0 && k <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(k)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) }; if (k === 0xda) return null; i += 2 + b.readUInt16BE(i + 2); }
    return null;
}
/** The size a GIF says it is, or null when it isn't one. */
export const gifSize = b => (b.length > 20 && /^GIF8[79]a$/.test(b.toString("latin1", 0, 6)) ? { w: b.readUInt16LE(6), h: b.readUInt16LE(8) } : null);
/** Saves a picture and gives back its name, or says why not. */
export function savePhoto(dir, uid, image, { gif = false } = {}) {
    const mg = gif && /^data:image\/gif;base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(image ?? "")); if (mg) { const b = Buffer.from(mg[1], "base64"), s = gifSize(b); if (!s || s.w < 8 || s.h < 8 || s.w > 2000 || s.h > 2000) return { why: "That isn't a GIF I can use." }; if (b.length > GIF_MAX) return { why: "That GIF's too big. 4 MB is the most." }; mkdirSync(dir, { recursive: true }); const r = randomBytes(8).toString("hex"), id = r + mark(r, uid); writeFileSync(fileOf(dir, id), b); return { id }; }
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(image ?? "")); if (!m) return { why: "That isn't a picture I can use." }; const b = Buffer.from(m[1], "base64"), s = jpegSize(b);
    if (!s || s.w < 8 || s.h < 8 || s.w > 4096 || s.h > 4096) return { why: "That isn't a picture I can use." }; if (b.length > PHOTO_MAX) return { why: "That picture's too big." };
    mkdirSync(dir, { recursive: true }); const r = randomBytes(8).toString("hex"), id = r + mark(r, uid); writeFileSync(fileOf(dir, id), b); return { id };
}
export const photoFile = (dir, id) => (NAME.test(id) && existsSync(fileOf(dir, id)) ? fileOf(dir, id) : null);
/** Throws out the old ones, and the oldest of the rest once they take up too much room. */
export function tidyPhotos(dir, now = Date.now(), keep = WEEK, room = ROOM) {
    let L; try { L = readdirSync(dir).filter(f => NAME.test(f.slice(0, -4))).map(f => { const s = statSync(join(dir, f)); return { f, at: s.mtimeMs, n: s.size }; }).sort((a, b) => b.at - a.at); } catch { return 0; }
    let all = 0, gone = 0; for (const q of L) { all += q.n; if (now - q.at > keep || all > room) try { unlinkSync(join(dir, q.f)); gone++; } catch { /* next time */ } } return gone;
}
/** The island's side of it. */
export function makePhotos({ dir, send, emit, rank }) {
    return {
        /** The picture on a message, if there is one and they may post it. */
        ok(T, p, d) {
            if (d.pic === undefined) return null; const id = String(d.pic), no = text => (send(p, { t: "toast", text }), null), R = T.rules ?? {}; if (!dir || !takenBy(id, p.id) || !photoFile(dir, id)) return no("That picture didn't go through. Try again.");
            if (!rank(T, p)) { if (R.photos === false) return no("Photos are off in this chat."); if (d.from === "file" && R.pics === false) return no("Only photos you take in the game can go in this chat."); } return id;
        },
        drop(T, p, id) { if (!dir || !NAME.test(id) || !takenBy(id, p.id) && !rank(T, p)) return; const f = photoFile(dir, id); if (f) try { unlinkSync(f); } catch { /* already gone */ } emit(T, { e: "unpic", id }); }
    };
}
