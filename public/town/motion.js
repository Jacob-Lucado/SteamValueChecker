// Moves recorded from real people, laid over the bodies we pose by hand. The file comes from tools/town/motion.py.
// Motion capture: Universal Animation Library 1 and 2 by Quaternius (CC0).
import * as T from "/activity/three-0.187-full.js";
const { min, max, floor, exp } = Math, W = 67, HEAD = new Map(); let D = null;
// The second file: KayKit Character Animations by Kay Lousberg, Human Animations by Kevin Iglesias, and the Mythic Dragon Games animation library (tools/town/motion2.py).
const take = f => fetch(`/town/world/${f}.bin`, { cache: "no-cache" }).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(f)))).then(b => {
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), a = new Int16Array(b.slice(4 + n)), F = a.length / W, d = new Float32Array(a.length); for (let c = 0; c < W; c++) { let v = 0; for (let f_ = 0; f_ < F; f_++) { v = (v + a[c * F + f_]) << 16 >> 16; d[f_ * W + c] = v / (c < 64 ? 32000 : 10000); } } for (const [k, q] of Object.entries(h)) HEAD.set(k, [...q, d]); D ??= d;
}).catch(() => {});
export const loadMotion = () => take("motion").then(() => { void take("motionb"); });
export const hasMove = k => HEAD.has(k), longOf = k => HEAD.get(k)?.[2] ?? 1;
const qa = new T.Quaternion(), qb = new T.Quaternion(), va = new T.Vector3();
/** Reads one move at a moment into sixteen turns and where the hips are. u: 0 to 1 through it. */
function read(k, u, Q, P) { const [at, n, , D] = HEAD.get(k), f = max(0, min(n - 1, u * (n - 1))), i = floor(f), t = f - i, a = (at + i) * W, b = (at + min(n - 1, i + 1)) * W; for (let j = 0; j < 16; j++) { qa.fromArray(D, a + j * 4); qb.fromArray(D, b + j * 4); Q[j].copy(qa).slerp(qb, t); } P.set(D[a + 64] + (D[b + 64] - D[a + 64]) * t, D[a + 65] + (D[b + 65] - D[a + 65]) * t, D[a + 66] + (D[b + 66] - D[a + 66]) * t); }
const LEGS = new Set([10, 11, 12, 13, 14, 15]), TOP = new Set([2, 3, 4, 5, 6, 7, 8, 9]), four = () => Array.from({ length: 16 }, () => new T.Quaternion());
/** Sits on one body: what it's doing underneath, and what its arms are doing on top. */
export class Mover {
  constructor(bones, home) { this.b = bones; this.home = home; this.now = null; this.k = null; this.w = 0; this.from = four(); this.fromP = new T.Vector3(); this.out = four(); this.outP = new T.Vector3(); this.first = true; this.Q = four(); this.P = new T.Vector3(); this.top = null; this.Q2 = four(); this.P2 = new T.Vector3(); }
  /** base: { k, u, legs, dy } or null for the hand-made pose already on the bones. over: { k, u, w, all } or null. */
  apply(dt, base, over, quick = 0.17) {
    if (!D) return; const b = this.b, id = base ? base.k + (base.legs ? "/" : "") : null; if (this.first) { this.first = false; this.k = id; this.w = 1; } else if (id !== this.k) { this.k = id; this.w = 0; for (let i = 0; i < 16; i++) this.from[i].copy(this.out[i]); this.fromP.copy(this.outP); }
    this.w = min(1, this.w + dt / quick); const w = this.w * this.w * (3 - 2 * this.w); if (base) { read(base.k, base.u, this.Q, this.P); for (let i = 0; i < 16; i++) if (!base.legs || LEGS.has(i) || i === 0) b[i].quaternion.copy(this.Q[i]); b[0].position.set(this.home.x + this.P.x, this.home.y + this.P.y + (base.dy ?? 0), this.home.z + this.P.z * (base.still ?? 1)); }
    if (w < 1) { for (let i = 0; i < 16; i++) { qa.copy(this.from[i]).slerp(b[i].quaternion, w); b[i].quaternion.copy(qa); } va.copy(this.fromP).lerp(b[0].position, w); b[0].position.copy(va); }
    for (let i = 0; i < 16; i++) this.out[i].copy(b[i].quaternion); this.outP.copy(b[0].position);
    if (over && over.w > 0.001) { read(over.k, over.u, this.Q2, this.P2); for (let i = 0; i < 16; i++) if (over.all || TOP.has(i)) b[i].quaternion.slerp(this.Q2[i], over.w); else if (i === 1) b[i].quaternion.slerp(this.Q2[i], over.w * 0.5); if (over.all) b[0].position.lerp(va.set(this.home.x + this.P2.x, this.home.y + this.P2.y, this.home.z + this.P2.z), over.w); }
  }
}
/** In fast, out slow: how much of an overlay shows at t seconds of its length. */
export const swell = (t, len, a = 0.07, z = 0.16) => max(0, min(1, t / a, (len - t) / z));
void exp;
