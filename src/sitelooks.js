// The site's themes. The looks themselves are in public/looks.css and the list people pick from is in public/looksui.js.
// `true` means it comes with a supporter pass.
import { isSupporter } from "./supporters.js";

export const SITE_LOOKS = { road: true, woods: false, lava: true, snow: false, neon: false, crystal: false, setlist: false, desk: false, pit: false, crt: true, bubble: false, vinyl: true, midnight: false, blueprint: false, holo: true, beige: false };
export const LOOK_KEY = "sitelook:";

/** The theme a member saved, or "" for the classic one. A supporter theme rests while there's no pass, and comes back with the next one. */
export function lookOf(db, userId, now = Date.now()) {
    const id = db.getMeta(LOOK_KEY + userId) || "";
    return Object.hasOwn(SITE_LOOKS, id) && (!SITE_LOOKS[id] || isSupporter(db, userId, now)) ? id : "";
}

/** Saves a theme. Returns an error message when that isn't possible. */
export function saveLook(db, userId, id, now = Date.now()) {
    if (id !== "" && !Object.hasOwn(SITE_LOOKS, id)) return "Unknown theme.";
    if (id && SITE_LOOKS[id] && !isSupporter(db, userId, now)) return "That theme comes with a supporter pass.";
    db.setMeta(LOOK_KEY + userId, id); return null;
}
