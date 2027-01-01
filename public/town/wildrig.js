// How a wildling moves: hops, trots, scuttles or floats, out of a body, four legs and two wings.
import * as T from "/activity/three-0.187-full.js";
import { geo } from "/activity/stickart.js";
import { stuff } from "./stuff.js";
import { WILDS } from "./wild.js";
import { Rig } from "./rigged.js";
import { VEHICLES } from "./garage.js";
const SADDLED = new Set(), spot = new T.Vector3();
/** Measures a modeled wildling's back the first time one turns up, so whoever rides it sits on it and not in it. */
function saddle(k, rig, root) { const V = VEHICLES[`w_${k}`], L = V && rig.hull?.(); if (!V) return void SADDLED.add(k); if (!L) return; let top = -1; root.updateWorldMatrix(true, false); for (let i = 0; i < L.length; i += 4) { spot.set(L[i], L[i + 1], L[i + 2]); root.worldToLocal(spot); if (Math.abs(spot.x) < 0.45 && Math.abs(spot.z - 0.15) < 0.4) top = Math.max(top, spot.y + L[i + 3] * 0.8); } SADDLED.add(k); if (top > 0) { const y = Math.max(0.25, Math.min(WILDS[k].tall * 0.62, top - 0.62)); V.seats = V.seats.map(q => [q[0], y, q[2]]); } }
const { sin, cos, abs, min, max, PI, sqrt } = Math;

/** Makes a body bend instead of sliding about like a toy: it breathes, looks around, wags what's at the back and rolls through its spine when it runs. */
function limber(m, g, amp = 1) {
  g.computeBoundingBox(); const b = g.boundingBox, u = { uL: { value: new T.Vector4() }, uM: { value: new T.Vector4() }, uB: { value: new T.Vector4(b.min.z, b.max.z, b.max.y, amp) } }, was = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (s, r) => { was?.call(m, s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform vec4 uL, uM, uB; // look: turn, nod, wag, lag. move: time, stride, how fast, roll").replace("#include <begin_vertex>", `#include <begin_vertex>
    { vec3 q = transformed; float H = max(uB.z, .1), f = clamp(q.z / min(uB.x, -.05), 0., 1.), t_ = clamp(q.z / max(uB.y, .05), 0., 1.), h = clamp(q.y / H, 0., 1.);
      float hd = smoothstep(.12, .8, f * .7 + h * .45 - .1) * smoothstep(.3, .62, h), tl = t_ * t_ * smoothstep(.05, .5, t_);
      float br = sin(uM.x * 2.3) * .016 * (1. - uM.z * .6); q.xz *= 1. + br * smoothstep(.1, .5, h) * (1. - hd); q.y *= 1. + br * .4;
      float a = uL.x * hd, c = cos(a), n = sin(a); vec2 o = vec2(0., uB.x * .3), p = q.xz - o; q.xz = o + vec2(c * p.x + n * p.y, -n * p.x + c * p.y); float e = uL.y * hd; q.y += -(q.z - o.y) * e; q.z += (q.y - H * .5) * e * .5;
      q.x += sin(uM.x * (3.4 + uM.z * 7.) - q.z * 5. / max(uB.y, .2)) * uL.z * tl * uB.y * .42 * uB.w; q.y += sin(uM.y * 2. + q.z * 3.2) * .035 * H * uM.z * uB.w * (.4 + .6 * abs(q.z) / max(uB.y, -uB.x)); q.x += sin(uM.y + q.z * 2.4) * .03 * H * uM.z * uB.w; q.z += uL.w * h * h * H * .16; transformed = q; }`); }; m.customProgramCacheKey = () => `${key?.() ?? ""}|limber`; return u;
}
export class WildRig {
  constructor(k, shiny = false) {
    if (WILDS[k].rig) { this.d = WILDS[k]; this.k = k; this.shiny = shiny; this.root = new T.Group(); this.lean = new T.Group(); this.root.add(this.lean); this.rig = new Rig(this.d.rig); this.body = this.rig.root; this.lean.add(this.body); this.mat = new T.MeshStandardMaterial({ emissiveIntensity: 0 }); this.legs = []; this.wings = []; this.t = Math.random() * 9; this.go = 0; return; }
    const d = this.d = WILDS[k], m = this.mat = stuff({ solo: true }); this.k = k; m.userData.u.uPaint.value.set(shiny ? d.shiny : d.color); this.shiny = shiny; this.root = new T.Group(); this.lean = new T.Group(); this.root.add(this.lean); const add = (id, x, y, z, s = 1) => { const o = new T.Mesh(geo(id), m); o.position.set(x, y, z); o.scale.x = s; o.castShadow = true; this.lean.add(o); return o; };
    this.body = add(`w_${k}`, 0, 0, 0); { const b = this.bodyM = stuff({ solo: true }); b.userData.u.uPaint.value.copy(m.userData.u.uPaint.value); this.body.material = b; this.lim = limber(b, this.body.geometry, d.big ? 0.8 : 1); this.look = [0, 0, 0, 0, 1]; this.vy = 0; } this.legs = d.legs ? [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([s, b]) => add(d.legs[0], s * d.legs[1], d.legs[2], d.legs[3 + b])) : []; this.wings = d.wing ? [1, -1].map(s => add(d.wing[0], s * d.wing[1], d.wing[2], d.wing[3], s)) : []; this.t = Math.random() * 9; this.go = 0;
  }
  /** Where its body is right now, for whatever's trying to hit it. */
  hull() { return this.rig?.hull?.() ?? null; }
  /** go: 0 standing to 1 flat out. up: winding up. bite: 0 to 1 and back through a hit. */
  update(dt, { go = 0, up = 0, bite = 0, daze = 0, air = false } = {}) {
    this.go += (go - this.go) * (1 - Math.exp(-dt * 8)); const g = this.go, d = this.d, big = d.big ? 0.62 : 1; this.t += dt * (0.7 + g * 0.6); const t = this.t, b = this.lean, way = d.way; let y = 0, sq = 1 + sin(t * 2.4) * 0.014, rx = 0, rz = daze;
    if (way === "hop") { const h = abs(sin(t * 6.4)); y = h * 0.24 * g; sq += (h - 0.5) * 0.16 * g; rx = cos(t * 6.4) * 0.08 * g; } else if (way === "leap") { const h = max(0, sin(t * 4.4)); y = h * 0.42 * g; sq += (h - 0.35) * 0.22 * g; rx = -h * 0.16 * g; }
    else if (way === "waddle") { rz += sin(t * 9) * 0.13 * g; y = abs(sin(t * 9)) * 0.05 * g; } else if (way === "scuttle") { rz += sin(t * 15) * 0.07 * g; y = abs(sin(t * 15)) * 0.04 * g; b.position.x = sin(t * 7.5) * 0.06 * g; }
    else if (way === "float") { y = d.sea ? 0.5 + sin(t * 0.8) * 0.44 : 0.12 + sin(t * 1.9) * 0.09; rx = -0.14 * g; rz += sin(t * 1.3) * 0.05; } else { const w = t * 10 * big; y = abs(sin(w)) * 0.05 * g; this.legs.forEach((l, i) => { l.userData.y ??= l.position.y; l.position.y = l.userData.y + (air ? 0 : max(0, cos(w + (i === 0 || i === 3 ? 0 : PI))) * 0.07 * g * (d.big ? 2.2 : 1)); l.rotation.x = air ? 0.7 * (i < 2 ? -1 : 1) : sin(w + (i === 0 || i === 3 ? 0 : PI)) * 0.72 * g; }); rx = sin(w * 2) * 0.02 * g; }
    const w2 = way === "float" ? (d.big ? 2.4 : 13) : 6 + g * 16; this.wings.forEach((o, i) => { const s = i ? -1 : 1; o.rotation.z = s * (way === "float" ? sin(t * w2) * (d.big ? 0.32 : 0.75) + 0.1 : (g > 0.15 || air ? abs(sin(t * w2)) * 1.1 : sin(t * 1.7) * 0.05)); });
    b.position.y = y + bite * 0.22; b.position.z = -bite * 0.42 + up * 0.16; b.rotation.set(rx + up * 0.2 - bite * 0.42, 0, rz); const k = sq * (1 - up * 0.1); b.scale.set(1 / sqrt(k), k, 1 / sqrt(k));
    if (this.lim) { // where it's looking, what's wagging, and whatever's still catching up with the last hop
      const L = this.look, { uL, uM } = this.lim; if ((L[4] -= dt) < 0) { L[4] = 1.2 + Math.random() * 3.4; L[2] = g > 0.3 ? 0 : (Math.random() - 0.5) * 1.5; L[3] = g > 0.3 ? 0 : (Math.random() - 0.4) * 0.5; } const e = 1 - Math.exp(-dt * 5), v = (y - (this.y0 ?? y)) / max(dt, 0.001); this.y0 = y; this.vy += (max(-3, min(3, v)) - this.vy) * (1 - Math.exp(-dt * 11)); L[0] += (L[2] * (1 - up) - L[0]) * e; L[1] += (L[3] - up * 0.4 + bite * 0.3 - L[1]) * e; uL.value.set(L[0], L[1], 0.55 + g * 0.5, this.vy * 0.5 + g * 0.5); uM.value.set(t, t * 10 * big, g, 0); this.bodyM.emissive.copy(this.mat.emissive); this.bodyM.emissiveIntensity = this.mat.emissiveIntensity;
    }
    if (this.rig) { this.rig.act(this.m_ = Object.assign(this.m_ ?? {}, { st: up > 0.25 ? 5 : bite > 0.05 ? 2 : 0, bite: bite > 0.05 ? 0.35 : 9 }), dt, g, up); this.rig.flash(this.mat.emissiveIntensity > 0.02 ? 0.8 : 0); if (!SADDLED.has(this.k)) saddle(this.k, this.rig, this.root); if (this.shiny && !this.dyed && this.rig.mats.length) { this.dyed = true; for (const q of this.rig.mats) q.color.set(d.shiny); } b.scale.setScalar(1); }
    if (this.shiny && this.glow) this.glow(this, dt);
  }
  dispose() { this.rig?.dispose(); this.mat.dispose(); this.bodyM?.dispose(); this.root.removeFromParent(); }
}
