// Draws the things in assets.js: whichever file they're in, they come out as shapes and paints the map editor can use.
import * as T from "/activity/three-0.187-full.js";
import { assetOf } from "./assets.js";
import { openBox } from "./farbuild.js";
import { facade } from "./facade.js";
import { SHAPES, worldMat } from "./worldart.js";
import { shipModel } from "./starart.js";
import { Rig, RIGS } from "./rigged.js";
import { screen, stage } from "./vizplay.js";
const got = new Map(), ready = new Map(), boxes = new Map(), paints = new Map(); let plant = null;
/* a few go by another name where they're drawn */ const OLD_ = { waylantern: "lantern", ember: "emberthorn", thorn: "emberthorn", bulbbloom: "bulb" };
/** [[paint, shape], ...] for one of them, once it's here. Creatures and ships have none: they're whole models. */
export function parts(k) {
  if (got.has(k)) return got.get(k); const a = assetOf(k); let p; if (!a || ["live", "ship", "viz", "rave"].includes(a.kind)) p = Promise.resolve(null);
  else if (a.kind === "art") p = Promise.resolve(!(SHAPES[a.id] ?? SHAPES[OLD_[a.id]]) ? [] : [[plant ??= worldMat(), (SHAPES[a.id] ?? SHAPES[OLD_[a.id]])(["#8a7a6a", "#5a4a44", "#b8a890"])]]); else p = openBox(a.pack).then(F => (F.items[a.id] ?? []).map(([m, g]) => { if (a.pack !== "wtitan" || !a.id.startsWith("tower")) return [m, g]; const n = Number(a.id.slice(5)); if (!paints.has(n)) paints.set(n, facade(m, n)); return [paints.get(n), g]; }));
  p = p.then(q => { ready.set(k, q); return q; }).catch(() => { got.delete(k); return null; }); got.set(k, p); return p;
}
export const partsNow = k => ready.get(k) ?? null;
/** A plain box its size, for pointing at. */
export function boxGeo(k) { const a = assetOf(k); if (!a) return null; if (!boxes.has(k)) { const g = new T.BoxGeometry(a.w * 2, a.h, a.d * 2).translate(0, a.h / 2, 0); g.computeBoundingBox(); boxes.set(k, g); } return boxes.get(k); }
/** A whole one, standing by itself. step(dt) keeps it breathing, free() puts it away. */
export function model(k) {
  const a = assetOf(k), g = new T.Group(); if (!a) return { g, step() {}, free() {} };
  if (a.kind === "viz") return screen(a.id); if (a.kind === "rave") return stage(a.id);
  if (a.kind === "live") { if (!RIGS[a.id]) return { g, step() {}, free() {} }; const r = new Rig(a.id); g.add(r.root); let n = null; return { g, step(dt, way = null, go = 0) { if (!r.moves.length) return; if (way) { const m = go ? way.walk : way.idle; if (m && r.moves.includes(m)) { r.play(m, dt, way.swims || way.flies ? 0.8 : 1); return; } } n ??= r.moves.find(m => /^(idle|motion|stand|breath|hover|fly|swim|float)/i.test(m)) ?? r.moves.find(m => /idle|fly|swim|walk/i.test(m)) ?? r.moves[0]; r.play(n, dt); }, free() { r.off = true; r.dispose?.(); g.removeFromParent(); } }; }
  if (a.kind === "ship") { const m = shipModel(a.hull, 0, 1); m.g.position.y = 1.4; m.stand?.(true); m.burn(0, 0, 0); g.add(m.g); return { g, step() {}, free() { m.free(); g.removeFromParent(); } }; }
  let off = false; parts(k).then(L => { if (off) return; for (const [m, ge] of L ?? []) { const o = new T.Mesh(ge, m); o.castShadow = o.receiveShadow = true; g.add(o); } }); return { g, step() {}, free() { off = true; g.removeFromParent(); } };
}
