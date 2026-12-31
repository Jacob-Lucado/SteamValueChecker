// Islands can run in more than one process. When something changes that they all share, like the ship market or where the coin is, this is how the others hear.
const ears = new Map(); let out = null;
/** What to do when another process says something. */
export const hear = (what, fn) => { (ears.get(what) ?? ears.set(what, new Set()).get(what)).add(fn); };
/** Tells every other process. With only one, nothing happens. */
export const say = (what, data = null) => { out?.(what, data); };
/** Something another process said. */
export const heard = (what, data) => { for (const fn of ears.get(what) ?? []) { try { fn(data); } catch (e) { console.error("[islands]", e?.stack ?? e); } } };
export const connect = fn => { out = fn; };
export const alone = () => !out;
