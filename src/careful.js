// One bad message, or one bad moment in a game's clock, shouldn't take the whole bot down with it. It gets written down instead.
const told = new Map();
/** Writes a problem down, at most once a minute for the same one. */
export function oops(where, err, log = console.error) { const key = `${where}:${err?.message}`, now = Date.now(); if (now - (told.get(key) ?? 0) < 60_000) return; if (told.size > 200) told.clear(); told.set(key, now); log(`[${where}] ${err?.stack ?? err}`); }
/** Runs fn and lives with it if it breaks, now or later. */
export const guard = (where, fn, log) => (...a) => { try { const r = fn(...a); if (typeof r?.catch === "function") r.catch(e => oops(where, e, log)); return r; } catch (e) { oops(where, e, log); } };
/** Everything somebody sends over this connection goes through guard. Things that aren't an object never get that far. */
export function careful(ws, where, log) { const on = ws.on.bind(ws); ws.on = (name, fn) => on(name, name === "message" || name === "close" ? guard(where, fn, log) : fn); on("error", () => { /* too big, or gone: the connection closes itself */ }); return ws; }
