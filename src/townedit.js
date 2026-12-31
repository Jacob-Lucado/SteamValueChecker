// The map editor's side of the server: who may change an island, and keeping what they changed.
import { blank, change, load } from "../public/town/editdata.js";
import { hear, say } from "./townbus.js";
import { carried } from "../public/town/planets.js";
import { CHEST_DAY, driveOf, isChest } from "../public/town/uses.js";
export function makeEdit({ send, emit, db, rank, boss, note, towns, global = "", park = () => {}, drive = () => {}, loot = () => {} }) {
  let base = null; const everywhere = () => (base ??= load((() => { try { const q = JSON.parse(db.getMeta("townbase") || "null"); /* the planets moved apart when they grew */ if (!db.getMeta("townbasev")) { for (const [k, e] of Object.entries(q?.a ?? {})) if ((e[2] = carried(e[2])) === null) delete q.a[k]; if (q) db.setMeta("townbase", JSON.stringify(q)); db.setMeta("townbasev", "2"); } return q; } catch { return null; } })())), own = T => (T.edits?.a && Object.getPrototypeOf(T.edits.a) === null ? T.edits : (T.edits = load(T.edits)));
  hear("base", m => { base = null; for (const O of towns()) emit(O, m); });
  const may = (T, p) => rank(T, p) >= (T.gid === global ? 3 : 2) && !p.bot, wire = E => ({ a: Object.values(E.a), h: Object.keys(E.h) }), some = E => Object.keys(E.a).length + Object.keys(E.h).length > 0;
  const hello = (T, p) => { const B = everywhere(), E = own(T); if (some(B) || some(E)) send(p, { t: "edits", base: wire(B), own: wire(E) }); if (T.propsOut?.size) send(p, { t: "propouts", ids: [...T.propsOut] }); };
  function edit(T, p, d) {
    if (!may(T, p)) return send(p, { t: "toast", text: "Only this island's owner and admins can change the map." }); const all = d.all === true && boss(p.id);
    const gone = d.wipe ? [...T.propsOut ?? []] : (d.del ?? []).filter?.(id => T.propsOut?.has(id)) ?? []; for (const id of gone) park(T, id);
    if (d.wipe) { if (all) { base = blank(); db.setMeta("townbase", "null"); } else { T.edits = blank(); T.dirty = true; } for (const O of all ? towns() : [T]) emit(O, { e: "edited", all, wipe: true, by: p.id }); if (all) say("base", { e: "edited", all, wipe: true, by: p.id }); note(T, p.name, all ? "put every island's map back the way it was" : "put this island's map back the way it was"); return; }
    const E = all ? everywhere() : own(T), r = change(E, d); if (!r.add.length && !r.del.length && !r.hide.length && !r.show.length) return send(p, { t: "editno", full: Object.keys(E.a).length >= 2500 }); if (all) db.setMeta("townbase", JSON.stringify(E)); else T.dirty = true;
    for (const O of all ? towns() : [T]) emit(O, { e: "edited", all, by: p.id, ...r }); if (all) say("base", { e: "edited", all, by: p.id, ...r });
  }
  /** Everything that's been put down on an island. */
  const placed = T => [...Object.values(everywhere().a), ...Object.values(own(T).a)], one = (T, id) => own(T).a[id] ?? everywhere().a[id] ?? null;
  /** Somebody uses something the server has to know about: a parked car or boat, or a chest. */
  function prop(T, p, d, P, now = Date.now()) {
    const id = String(d.id), e = Object.hasOwn(own(T).a, id) || Object.hasOwn(everywhere().a, id) ? one(T, id) : null; if (!e || p.dead || p.run || p.pit || p.dim === 2 || Math.hypot(p.x - e[2], p.z - e[4]) > 5 * Math.max(1, e[6]) + 3 || Math.abs(p.y - e[3]) > 8) return; const k = driveOf(e[1]);
    if (k) return T.propsOut?.has(id) ? send(p, { t: "toast", text: "Somebody's got that one out." }) : drive(T, p, e, k);
    if (!isChest(e[1])) return; const day = new Date(now).toISOString().slice(0, 10); if (P.boxes?.day !== day) P.boxes = { day, ids: [] }; if (P.boxes.ids.includes(id)) return send(p, { t: "toast", text: "Empty. It fills up again tomorrow." }); if (P.boxes.ids.length >= CHEST_DAY) return send(p, { t: "toast", text: "You've had your fill for today. Come back tomorrow." }); P.boxes.ids.push(id); T.dirty = true; loot(T, p, e);
  }
  const out = (T, id, on) => { T.propsOut ??= new Set(); if (on === T.propsOut.has(id)) return; on ? T.propsOut.add(id) : T.propsOut.delete(id); emit(T, { e: "propout", id, on }); };
  return { hello, edit, may, own, placed, prop, out };
}
