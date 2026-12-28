// Companions that are fully animated animals (and one robot). They stand in for the toy ones wherever a companion is shown.
import * as T from "/activity/three-0.187-full.js";
import { Beast, hasBeast } from "./beasts.js";
const { sin, abs, min, max, PI } = Math;
/** [size, how it gets about, how fast that plays]. hop: it only knows how to stand and jump, so it bounds along. */
export const BEASTS = { bolt: { s: 1, main: [255, 178, 30] }, pug: { s: 0.86, hop: 2.2 }, pig: { s: 0.36, hop: 1.7 }, sheep: { s: 0.42, hop: 1.8 }, llama: { s: 0.52, hop: 1.7 } }, BOLT = "#ffb21e";
const inks = new Map();
/** Bolt's paint is his own to change: everything yellow on him becomes the new color. */
function paint(b, color, main) { if (!color || !main) return; const key = b.k + color, was = b.mesh.geometry; let g = inks.get(key); if (!g) { g = was.clone(); const c = g.attributes.color.clone(), m = new T.Color().setRGB(main[0] / 255, main[1] / 255, main[2] / 255, T.SRGBColorSpace), n = new T.Color(color); for (let i = 0; i < c.count; i++) if (abs(c.getX(i) - m.r) + abs(c.getY(i) - m.g) + abs(c.getZ(i) - m.b) < 0.02) c.setXYZ(i, n.r, n.g, n.b); g.setAttribute("color", c); if (inks.size > 24) { const [k0, g0] = inks.entries().next().value; inks.delete(k0); g0.dispose(); } inks.set(key, g); } b.mesh.geometry = g; }
export class BeastPet {
  constructor(kind, color) { this.kind = kind; this.color = color; this.root = new T.Group(); this.body = new T.Group(); this.root.add(this.body); this.legs = []; this.t = Math.random() * 5; this.act = 0; this.mood = null; this.b = null; this.make(); }
  make() { if (this.b || !hasBeast(this.kind)) return; const q = BEASTS[this.kind]; this.b = new Beast(this.kind, { rough: this.kind === "bolt" ? 0.34 : 0.7 }); this.mat = this.b.mat; this.b.root.scale.setScalar(q.s); paint(this.b, this.color, q.main); this.body.add(this.b.root); }
  /** Plays one of his moves for a while. */
  play(n, secs = 1.6) { if (this.b?.has(n)) this.mood = { n, t: 0, secs }; }
  update(dt, go) {
    this.make(); const b = this.b; if (!b) return; this.t += dt; this.body.position.y = 0; if (this.act > 0) { this.act -= dt; if (this.kind === "bolt") { if (!this.mood) this.play("jump", 0.7); this.act = 0; } else this.body.position.y = sin((1 - max(0, this.act) / 0.5) * PI) * 0.45; }
    if (this.fly > 0.02) { this.body.position.y += sin(this.t * 5) * 0.05; }
    if (this.mood) { const m = this.mood, len = b.q.m[m.n].t; m.t += dt; b.pose(m.n, ["thumbsup", "jump", "yes", "no"].includes(m.n) ? min(1, m.t / len) : m.t / len % 1, dt); if (m.t > m.secs) this.mood = null; return; }
    const q = BEASTS[this.kind]; if (go < 0.35) return b.run("idle", dt); if (q.hop) { b.run("jump", dt, min(1.5, 0.75 + go * 0.12)); this.body.position.y += abs(sin(this.t * PI * q.hop)) * 0.1 * min(1, go / 3); } else b.run(go > 3.4 ? "running" : "walking", dt, go > 3.4 ? min(1.7, go / 5) : max(0.6, go / 1.9));
  }
  dispose() { this.b?.dispose(); this.root.removeFromParent(); }
}
