// The map editor's side of the server: who may change an island, and keeping what they changed.
import { blank, change, load } from "../public/town/editdata.js";
export function makeEdit({ send, emit, db, rank, boss, note, towns, global = "" }) {
  let base = null; const everywhere = () => (base ??= load((() => { try { return JSON.parse(db.getMeta("townbase") || "null"); } catch { return null; } })())), own = T => (T.edits?.a && Object.getPrototypeOf(T.edits.a) === null ? T.edits : (T.edits = load(T.edits)));
  const may = (T, p) => rank(T, p) >= (T.gid === global ? 3 : 2) && !p.bot, wire = E => ({ a: Object.values(E.a), h: Object.keys(E.h) }), some = E => Object.keys(E.a).length + Object.keys(E.h).length > 0;
  const hello = (T, p) => { const B = everywhere(), E = own(T); if (some(B) || some(E)) send(p, { t: "edits", base: wire(B), own: wire(E) }); };
  function edit(T, p, d) {
    if (!may(T, p)) return send(p, { t: "toast", text: "Only this island's owner and admins can change the map." }); const all = d.all === true && boss(p.id);
    if (d.wipe) { if (all) { base = blank(); db.setMeta("townbase", "null"); } else { T.edits = blank(); T.dirty = true; } for (const O of all ? towns() : [T]) emit(O, { e: "edited", all, wipe: true, by: p.id }); note(T, p.name, all ? "put every island's map back the way it was" : "put this island's map back the way it was"); return; }
    const E = all ? everywhere() : own(T), r = change(E, d); if (!r.add.length && !r.del.length && !r.hide.length && !r.show.length) return send(p, { t: "editno", full: Object.keys(E.a).length >= 2500 }); if (all) db.setMeta("townbase", JSON.stringify(E)); else T.dirty = true;
    for (const O of all ? towns() : [T]) emit(O, { e: "edited", all, by: p.id, ...r });
  }
  return { hello, edit, may, own };
}
