// Small repairs to building models once they're loaded.
import * as T from "/activity/three-0.187-full.js";
import { addGeo, geo } from "/activity/derbyart.js";
const { abs, min, max } = Math;
/** The big flat faces of one color at one height. */
function sheets(g, y, rgb) {
  const p = g.attributes.position, t = g.attributes.tint, I = g.index.array, L = [], same = v => abs(p.getY(v) - y) < 0.012 && [t.getX(v), t.getY(v), t.getZ(v)].every((c, i) => abs(c * 255 - rgb[i]) < 1.5);
  for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]]; if (same(a) && same(b) && same(c) && abs((p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a)) - (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a))) > 6) L.push(i); } return L;
}
/** Two floors at the same height flicker, so one of them goes up or down a touch. */
function nudge(id, y, rgb, by) { const g = geo(id); if (!g) return; const p = g.attributes.position, I = g.index.array, S = new Set(sheets(g, y, rgb).flatMap(i => [I[i], I[i + 1], I[i + 2]])); for (const v of S) p.setY(v, p.getY(v) + by); p.needsUpdate = true; }
/** A slab that covers a stairwell is cut back to a rim, w wide. */
function rim(id, y, rgb, up, w) {
  const g = geo(id), L = g && sheets(g, y, rgb); if (!L?.length) return; const p = g.attributes.position, I = g.index.array, gone = new Set(L), v0 = I[L[0]]; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const i of L) for (let j = 0; j < 3; j++) { const v = I[i + j]; x0 = min(x0, p.getX(v)); x1 = max(x1, p.getX(v)); z0 = min(z0, p.getZ(v)); z1 = max(z1, p.getZ(v)); }
  const n = p.count, spots = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0 + w, z0 + w], [x1 - w, z0 + w], [x1 - w, z1 - w], [x0 + w, z1 - w]], o = new T.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) { const s = a.itemSize, C = (a.isInterleavedBufferAttribute ? a.data.array : a.array).constructor, big = C === Float32Array ? 1 : C === Int8Array ? 127 : C === Uint8Array ? 255 : 65535, out = new C((n + 8) * s); for (let i = 0; i < n + 8; i++) for (let j = 0; j < s; j++) { const v = a.getComponent(min(i, i < n ? i : v0), j); out[i * s + j] = a.normalized ? Math.round(v * big) : v; } if (k === "position") spots.forEach(([x, z], i) => out.set([x, y, z], (n + i) * 3)); if (k === "normal") spots.forEach((_, i) => out.set([0, up ? 127 : -127, 0], (n + i) * 3)); if (k === "uv") spots.forEach(([x, z], i) => { out[(n + i) * 2] = (x - x0) / 8 * 65535 % 65535; out[(n + i) * 2 + 1] = (z - z0) / 8 * 65535 % 65535; }); o.setAttribute(k, new T.BufferAttribute(out, s, a.normalized)); }
  const J = []; for (let i = 0; i < I.length; i += 3) if (!gone.has(i)) J.push(I[i], I[i + 1], I[i + 2]); for (let q = 0; q < 4; q++) { const a = n + q, b = n + (q + 1) % 4, c = a + 4, d = b + 4; if (up) J.push(a, c, b, b, c, d); else J.push(a, b, c, b, d, c); } o.setIndex(J); o.computeBoundingSphere(); Object.assign(o.userData, g.userData); addGeo(id, o, geo(id, 1));
}
let done = false; export function mend() {
  if (done) return; done = true; const WHITE = [251, 244, 229];
  // you can see the stairs from upstairs, and the way up from downstairs
  rim("house", 3.7, WHITE, true, 0.55); rim("house", 3.48, WHITE, false, 0.55); rim("hall", 6, WHITE, true, 0.65); rim("hall", 5.6, WHITE, false, 0.65);
  nudge("boutique", 4.7, WHITE, -0.03); nudge("boutique", 4.4, WHITE, 0.03); nudge("townhall", 1.04, [168, 166, 158], -0.03); nudge("pit", 0, [229, 237, 255], -0.03); nudge("gamehall", 7.3, [117, 72, 200], 0.03);
  // the chimney hung over the stairs: it stands on the floor next to them now
  const h = geo("house")?.attributes.position; if (h) for (let i = 0; i < h.count; i++) if (h.getY(i) > 4.9 && h.getX(i) > 2.25 && h.getX(i) < 3.55 && h.getZ(i) > 2.05 && h.getZ(i) < 3.35) h.setXYZ(i, h.getX(i), h.getY(i) < 5.1 ? h.getY(i) - 1.3 : h.getY(i), h.getZ(i) - 1.9);
  // the coliseum is out in the desert, so it's cut from the same stone
  const t = geo("ar_colosseum")?.attributes.tint; if (t) for (let i = 0; i < t.count; i++) { const v = t.getX(i) * 0.3 + t.getY(i) * 0.55 + t.getZ(i) * 0.15; t.setXYZ(i, min(1, v * 1.42), v * 1.06, v * 0.72); }
}
