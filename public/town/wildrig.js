// How a wildling moves: hops, trots, scuttles or floats, out of a body, four legs and two wings.
import * as T from "/activity/three-0.187-full.js";
import { geo } from "/activity/stickart.js";
import { stuff } from "./stuff.js";
import { WILDS } from "./wild.js";
import { Rig } from "./rigged.js";
const { sin, cos, abs, min, max, PI, sqrt } = Math;

export class WildRig {
  constructor(k, shiny = false) {
    if (WILDS[k].rig) { this.d = WILDS[k]; this.k = k; this.shiny = shiny; this.root = new T.Group(); this.lean = new T.Group(); this.root.add(this.lean); this.rig = new Rig(this.d.rig); this.body = this.rig.root; this.lean.add(this.body); this.mat = new T.MeshStandardMaterial({ emissiveIntensity: 0 }); this.legs = []; this.wings = []; this.t = Math.random() * 9; this.go = 0; return; }
    const d = this.d = WILDS[k], m = this.mat = stuff({ solo: true }); this.k = k; m.userData.u.uPaint.value.set(shiny ? d.shiny : d.color); this.shiny = shiny; this.root = new T.Group(); this.lean = new T.Group(); this.root.add(this.lean); const add = (id, x, y, z, s = 1) => { const o = new T.Mesh(geo(id), m); o.position.set(x, y, z); o.scale.x = s; o.castShadow = true; this.lean.add(o); return o; };
    this.body = add(`w_${k}`, 0, 0, 0); this.legs = d.legs ? [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([s, b]) => add(d.legs[0], s * d.legs[1], d.legs[2], d.legs[3 + b])) : []; this.wings = d.wing ? [1, -1].map(s => add(d.wing[0], s * d.wing[1], d.wing[2], d.wing[3], s)) : []; this.t = Math.random() * 9; this.go = 0;
  }
  /** go: 0 standing to 1 flat out. up: winding up. bite: 0 to 1 and back through a hit. */
  update(dt, { go = 0, up = 0, bite = 0, daze = 0, air = false } = {}) {
    this.go += (go - this.go) * (1 - Math.exp(-dt * 8)); const g = this.go, d = this.d, big = d.big ? 0.62 : 1; this.t += dt * (0.7 + g * 0.6); const t = this.t, b = this.lean, way = d.way; let y = 0, sq = 1 + sin(t * 2.4) * 0.014, rx = 0, rz = daze;
    if (way === "hop") { const h = abs(sin(t * 6.4)); y = h * 0.24 * g; sq += (h - 0.5) * 0.16 * g; rx = cos(t * 6.4) * 0.08 * g; } else if (way === "leap") { const h = max(0, sin(t * 4.4)); y = h * 0.42 * g; sq += (h - 0.35) * 0.22 * g; rx = -h * 0.16 * g; }
    else if (way === "waddle") { rz += sin(t * 9) * 0.13 * g; y = abs(sin(t * 9)) * 0.05 * g; } else if (way === "scuttle") { rz += sin(t * 15) * 0.07 * g; y = abs(sin(t * 15)) * 0.04 * g; b.position.x = sin(t * 7.5) * 0.06 * g; }
    else if (way === "float") { y = d.sea ? 0.5 + sin(t * 0.8) * 0.44 : 0.12 + sin(t * 1.9) * 0.09; rx = -0.14 * g; rz += sin(t * 1.3) * 0.05; } else { const w = t * 10 * big; y = abs(sin(w)) * 0.05 * g; this.legs.forEach((l, i) => { l.rotation.x = air ? 0.7 * (i < 2 ? -1 : 1) : sin(w + (i === 0 || i === 3 ? 0 : PI)) * 0.72 * g; }); rx = sin(w * 2) * 0.02 * g; }
    const w2 = way === "float" ? (d.big ? 2.4 : 13) : 6 + g * 16; this.wings.forEach((o, i) => { const s = i ? -1 : 1; o.rotation.z = s * (way === "float" ? sin(t * w2) * (d.big ? 0.32 : 0.75) + 0.1 : (g > 0.15 || air ? abs(sin(t * w2)) * 1.1 : sin(t * 1.7) * 0.05)); });
    b.position.y = y + bite * 0.22; b.position.z = -bite * 0.42 + up * 0.16; b.rotation.set(rx + up * 0.2 - bite * 0.42, 0, rz); const k = sq * (1 - up * 0.1); b.scale.set(1 / sqrt(k), k, 1 / sqrt(k));
    if (this.rig) { this.rig.act({ st: 0 }, dt, g, up); this.rig.flash(this.mat.emissiveIntensity > 0.02 ? 0.8 : 0); if (this.shiny && !this.dyed && this.rig.mats.length) { this.dyed = true; for (const q of this.rig.mats) q.color.set(d.shiny); } b.scale.setScalar(1); }
    if (this.shiny && this.glow) this.glow(this, dt);
  }
  dispose() { this.rig?.dispose(); this.mat.dispose(); this.root.removeFromParent(); }
}
