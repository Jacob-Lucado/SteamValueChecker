// Shows what staff have added to the island, and takes away what they've removed.
import { leafOf } from "./homekit.js";
import * as T from "/activity/three-0.187-full.js";
import { geo } from "/activity/stickart.js";
import { stuff, glass } from "./stuff.js";
import { lin } from "./ground.js";
import { addBuilding, addSolid, dropSolid } from "./solid.js";
import { need, LIGHT } from "./decor.js";
import { KIT } from "./kits.js";
import { blank, change, markOf } from "./editdata.js";
import { assetOf, wallsOf } from "./assets.js";
import { model, parts, partsNow } from "./assetview.js";
import { clearOff } from "./planets.js";
const { PI, sin, cos, max, min, hypot, ceil, abs, round } = Math, Y = new T.Vector3(0, 1, 0);
/** Walls and floors for something turned any which way: quarter turns are exact, the rest is made of small upright blocks. */
export function solidsFor(w, x, y, z, deg, s) {
  if (!w) return []; const q = deg / 90; if (abs(q - round(q)) < 0.04) return addBuilding(w, x, y, z, round(q), s); const a = q * PI / 2, C = cos(a), S = sin(a), out = [], put = (cx, cz, h, y0, y1) => { const px = x + cx * C + cz * S, pz = z - cx * S + cz * C, o = { t: 0, x0: px - h, x1: px + h, z0: pz - h, z1: pz + h, y0, y1 }; addSolid(o, o.x0, o.z0, o.x1, o.z1); out.push(o); };
  for (const [a0, b0, d0, a1, b1, d1] of w.b) { const L = (a1 - a0) * s, W = (d1 - d0) * s, g = max(0.3, min(1.6, max(min(L, W), Math.sqrt(L * W / 60)))), n = max(1, ceil(L / g)), m = max(1, ceil(W / g)), h = max(L / n, W / m) * 0.54; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) put(a0 * s + (i + 0.5) * L / n, d0 * s + (j + 0.5) * W / m, h, y + b0 * s, y + b1 * s); }
  for (const [a0, d0, a1, d1, h0, h1, ax] of w.r ?? []) { const n = 8, L = (ax === 0 ? a1 - a0 : d1 - d0) * s, W = (ax === 0 ? d1 - d0 : a1 - a0) * s, m = max(1, ceil(abs(W) / 0.7)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = (i + 0.5) / n, v = (j + 0.5) / m, cx = ax === 0 ? a0 * s + L * u : a0 * s + W * v, cz = ax === 0 ? d0 * s + W * v : d0 * s + L * u; put(cx, cz, max(abs(L) / n, abs(W) / m) * 0.54, y + min(h0, h1) * s, y + (h0 + (h1 - h0) * (i + 1) / n) * s); } }
  return out;
}
export function makeEditLayer({ view, places, walls, pads = [], people = new Map(), me = null, sound = null }) {
  const L = { base: blank(), own: blank() }, live = new Map(), sets = new Map(), stale = new Set(), g = new T.Group(), mat = stuff(), gm = glass(), M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), Sc = new T.Vector3(); view.scene.add(g); const whole = new Set(), doors = new Set(), gone = new Set(), leafM = new Map(); let at = [1e9, 0], waiting = false; const cut = (A, o) => { const i = A.indexOf(o); if (i >= 0) A.splice(i, 1); };
  const marks = new Map(); for (const list of Object.values(places.live)) if (Array.isArray(list)) for (const o of list) if (o?.k && o.x !== undefined) marks.set(markOf(o.k, o.x, o.y, o.z), o);
  function put(e) { take(e[0]); const [id, k, x, y, z, deg, s, c] = e, o = { k, x, y, z, q: deg / 90, c: c ?? KIT[k]?.c ?? "#ffffff", s, edit: id }, v = { e, o, solid: solidsFor(walls[k] ?? wallsOf(k), x, y, z, deg, s), bulb: null }; live.set(id, v); places.use.push(o); if (o.k === "launchpad" || o.k === "bouncecloud") pads.push(o); const leaf = leafOf(k); if (leaf) { const a = deg / 180 * PI, dx = leaf[1] * s; v.door = { k: leaf[0], x: x + dx * cos(a), y, z: z - dx * sin(a), cx: x, cz: z, a, s, open: 0, o: null, c: k === "hb_m_door" ? "#3b4257" : "#ffffff" }; doors.add(v.door); } L.changed = true; if (LIGHT[k]) { const [h, col, fire] = LIGHT[k]; v.bulb = { x, y: y + h * s, z, c: lin(col), fire: Boolean(fire), low: false }; places.bulbs.push(v.bulb); } stale.add(k); }
  function take(id) { const v = live.get(id); if (!v) return; live.delete(id); v.whole?.free(); v.whole = null; whole.delete(v); v.solid.forEach(dropSolid); cut(places.use, v.o); cut(pads, v.o); if (v.door) { v.door.o?.removeFromParent(); doors.delete(v.door); } gone.delete(id); L.changed = true; if (v.bulb) cut(places.bulbs, v.bulb); stale.add(v.e[1]); }
  function hide(m, on) { if (m.startsWith("p:")) { const [, id, i] = m.split(":"), o = clearOff(id, Number(i), on); if (o) { dropSolid(o); if (!on) addSolid(o, o.x0, o.z0, o.x1, o.z1); } return; } if (m.startsWith("t:")) { const i = Number(m.slice(2)); on ? view.things.fell(i) : view.things.back(i); return; } const o = marks.get(m); if (o && Boolean(o.cutOut) !== on) { o.cutOut = on; places.lift(o, on); places.blot(o, on); } }
  function redo() { // builds each changed kind again
    const w = need(stale); if (w) { if (!waiting) { waiting = true; w.then(() => { waiting = false; at = [1e9, 0]; }).catch(() => { waiting = false; }); } return; }
    for (const k of [...stale]) if (assetOf(k)) { // the big library: buildings and plants are drawn in one go, creatures and ships are each their own
      const a = assetOf(k), list = [...live.values()].filter(v => v.e[1] === k); for (const m of sets.get(k)?.ims ?? []) { m.removeFromParent(); m.dispose(); } sets.delete(k); if (["live", "ship", "viz", "rave"].includes(a.kind)) { stale.delete(k); for (const v of list) whole.add(v); continue; } const L_ = partsNow(k); if (!L_) { if (list.length) parts(k).then(q => { if (q) { stale.add(k); at = [1e9, 0]; } }); stale.delete(k); continue; } stale.delete(k); if (!list.length) continue;
      const big = Math.max(a.h, a.w * 2) * max(...list.map(v => v.e[6])), ims = L_.map(([m, ge]) => { const im = new T.InstancedMesh(ge, m, list.length); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im); return im; }); sets.set(k, { ims, list, end: big > 20 ? 1e9 : big > 6 ? 420 : 170, bare: true }); at = [1e9, 0];
    }
    for (const k of stale) { for (const m of sets.get(k)?.ims ?? []) { m.removeFromParent(); if (!sets.get(k).plant || sets.get(k).own) m.geometry.dispose(); m.dispose(); } sets.delete(k); const list = [...live.values()].filter(v => v.e[1] === k); if (!list.length) continue; const plant = geo(k) || geo(k, 1) ? null : view.things.all.find(o => o.k === k); if (plant) { const p = view.things.part(plant), im = new T.InstancedMesh(p.geo, p.mat, list.length); if (p.dep) im.customDepthMaterial = p.dep; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; if (p.paint) { im.geometry = p.geo.clone(); im.geometry.setAttribute("iPaint", new T.InstancedBufferAttribute(new Float32Array(list.length * 3), 3)); } g.add(im); sets.set(k, { ims: [im], list, end: 700, plant: p, own: Boolean(p.paint) }); continue; } const size = max(1, ...(KIT[k]?.s ?? [6])) * max(...list.map(v => v.e[6])), ims = []; for (const part of [0, 1]) { const ge = geo(k, part); if (!ge) continue; const im = new T.InstancedMesh(ge.clone(), part ? gm : mat, list.length); im.geometry.setAttribute("iPaint", new T.InstancedBufferAttribute(new Float32Array(list.length * 3), 3)); im.castShadow = !part; im.receiveShadow = true; im.frustumCulled = false; if (part) im.renderOrder = 3; g.add(im); ims.push(im); } sets.set(k, { ims, list, end: size < 1 ? 80 : size < 3 ? 200 : size < 8 ? 420 : 1400 }); } stale.clear(); at = [1e9, 0];
  }
  return {
    L, live, marks,
    set(which, list, hides, who = []) { const had = Object.keys(L[which].w), E = L[which] = blank(); for (const [k, q] of who) E.w[k] = q; this.onWho?.([...new Set([...had, ...Object.keys(E.w)])]); for (const e of list) { E.a[e[0]] = e; put(e); } for (const m of hides) { E.h[m] = 1; hide(m, true); } },
    /** One change, from here or from the server. */
    apply(which, op) { const E = L[which], r = change(E, op); for (const id of r.del) take(id); for (const e of r.add) put(e); for (const m of r.hide) hide(m, true); for (const m of r.show) if (!L.base.h[m] && !L.own.h[m]) hide(m, false); if (r.who.length) this.onWho?.(r.who.map(q => q[0])); return r; },
    /** Told about it when people, monster homes or vehicles change. */ onWho: null,
    wipe(which) { const E = L[which]; for (const id of Object.keys(E.a)) take(id); const h = Object.keys(E.h), w = Object.keys(E.w); L[which] = blank(); if (w.length) this.onWho?.(w); for (const m of h) if (!L.base.h[m] && !L.own.h[m]) hide(m, false); },
    /** What came with the island and stands close to a line of sight. */
    boxOf: k => { const ge = geo(k) ?? geo(k, 1); if (!ge) return null; if (!ge.boundingBox) ge.computeBoundingBox(); return ge.boundingBox; },
    /** Everything that's been put down, for whoever needs to know what's there now. */
    list: () => [...live.values()].map(v => v.e),
    /** Somebody's driving it, so it isn't parked there. */
    out(id, on) { const v = live.get(id); on ? gone.add(id) : gone.delete(id); if (v) { v.o.out = on; v.solid.forEach(dropSolid); v.solid = on ? [] : solidsFor(walls[v.e[1]] ?? wallsOf(v.e[1]), ...v.e.slice(2, 7)); } at = [1e9, 0]; },
    /** Doors swing open for whoever's close. */
    swing(dt) {
      for (const v of whole) { const [, k, x, y, z, deg, s] = v.e, d = me ? hypot(x - me.x, z - me.z) : 0, a = assetOf(k), end = max(110, a.h * s * 14); if (d > end + 20) { if (v.whole) { v.whole.free(); v.whole = null; } continue; } if (d > end || !v.whole && whole.size > 60 && d > end * 0.5) continue; if (!v.whole) { v.whole = model(k); v.whole.g.position.set(x, y, z); v.whole.g.rotation.y = deg / 180 * PI; v.whole.g.scale.setScalar(s); g.add(v.whole.g); } if (d < end * 0.7) v.whole.step(dt); }
      for (const d of doors) { if (me && hypot(d.x - me.x, d.z - me.z) > 90) { if (d.o) d.o.visible = false; continue; } if (!d.o) { const w = need([d.k]); if (w) continue; const m = leafM.get(d.c) ?? stuff({ solo: true }); if (!leafM.has(d.c)) { m.userData.u.uPaint.value.set(d.c); leafM.set(d.c, m); } d.o = new T.Group(); for (const p of [0, 1]) if (geo(d.k, p)) { const q = new T.Mesh(geo(d.k, p), p ? glass() : m); q.castShadow = !p; d.o.add(q); } d.o.position.set(d.x, d.y, d.z); d.o.scale.setScalar(d.s); g.add(d.o); } d.o.visible = true; let to = 0; for (const p of people.values()) if (abs(p.x - d.cx) < 1.9 && abs(p.z - d.cz) < 1.9 && abs(p.y - d.y) < 2) { to = 1; break; } if (to && d.open < 0.02) sound?.play("wood_creak_1", 0.16, { at: { x: d.cx, y: d.y, z: d.cz }, rate: 1.25 }); d.open += (to - d.open) * min(1, dt * 7); d.o.rotation.y = d.a + d.open * 1.75; }
    },
    step(x, z) { if (stale.size) redo(); if (hypot(x - at[0], z - at[1]) < 10) return; at = [x, z]; for (const s of sets.values()) { let n = 0; for (const v of s.list) { const [, , ex, ey, ez, deg, sc] = v.e; if (gone.has(v.e[0]) || hypot(ex - x, ez - z) > s.end) continue; M.compose(P.set(ex, ey, ez), Q.setFromAxisAngle(Y, deg / 180 * PI), s.plant ? Sc.copy(s.plant.scale).multiplyScalar(sc / s.plant.s) : Sc.setScalar(sc)); const c = s.plant?.paint ?? lin(v.o.c); for (const im of s.ims) { im.setMatrixAt(n, M); if (s.plant?.col) im.setColorAt(n, s.plant.col); if (!s.bare) im.geometry.attributes.iPaint?.setXYZ(n, c.r, c.g, c.b); } n++; } for (const im of s.ims) { im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; if (!s.bare && im.geometry.attributes.iPaint) im.geometry.attributes.iPaint.needsUpdate = true; } } }
  };
}
