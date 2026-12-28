// Animals that move like animals: a skinned mesh each, with every frame of every move worked out ahead of time.
// The models are Quaternius' (CC0), baked by tools/town/beasts.py.
import * as T from "/activity/three-0.187-full.js";
const { min, max, floor } = Math; let H = null, D = null; const made = new Map();
export const loadBeasts = () => fetch("/town/world/beasts.bin", { cache: "no-cache" }).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("beasts")))).then(b => { const n = new DataView(b).getUint32(0, true); H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); D = b.slice(4 + n); }).catch(() => {});
export const hasBeast = k => Boolean(H?.[k]), boxOf = k => H?.[k]?.box ?? [-0.5, 0, -0.5, 0.5, 1, 0.5];
const get = (A, [at, n]) => new A(D, at, n);
function geoOf(k) {
  if (made.has(k)) return made.get(k); const h = H[k], g = new T.BufferGeometry(), p = get(Int16Array, h.p), P = new Float32Array(p.length), c = get(Uint8Array, h.c), C = new Float32Array(c.length), q = new T.Color(); for (let i = 0; i < p.length; i++) P[i] = p[i] * h.s; for (let i = 0; i < c.length; i += 3) { q.setRGB(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255, T.SRGBColorSpace); C[i] = q.r; C[i + 1] = q.g; C[i + 2] = q.b; }
  g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(get(Int8Array, h.n), 3, true)); g.setAttribute("color", new T.BufferAttribute(C, 3)); g.setAttribute("skinIndex", new T.BufferAttribute(get(Uint8Array, h.g), 4)); g.setAttribute("skinWeight", new T.BufferAttribute(get(Uint8Array, h.w), 4, true)); g.setIndex(new T.BufferAttribute(get(Uint16Array, h.i), 1)); g.computeBoundingSphere(); const out = { g, h, m: Object.fromEntries(Object.entries(h.m).map(([n, q]) => [n, { a: get(Int16Array, q), n: q[2], t: q[3] }])) }; made.set(k, out); return out;
}
const SAME = new T.Matrix4();
export class Beast {
  constructor(k, { rough = 0.55, shadow = true } = {}) {
    const q = this.q = geoOf(k), B = q.h.b; this.k = k; this.mat = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: rough < 0.4 ? 0.6 : 0.15, clearcoatRoughness: 0.3 }); const bones = Array.from({ length: B }, () => new T.Bone()); this.skel = new T.Skeleton(bones, bones.map(() => new T.Matrix4())); this.skel.update = () => {}; this.mesh = new T.SkinnedMesh(q.g, this.mat); this.mesh.bindMode = T.DetachedBindMode; this.mesh.bind(this.skel, SAME); this.mesh.boundingSphere = q.g.boundingSphere.clone(); this.mesh.boundingSphere.radius *= 1.5; this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; this.root = new T.Group(); this.root.add(this.mesh);
    this.now = new Float32Array(B * 12); this.from = new Float32Array(B * 12); this.w = 1; this.move = null; this.t = Math.random() * 4; this.scale = q.h.s * 2; this.pose(Object.keys(q.m).find(n => ["idle", "swim", "flying"].includes(n)), 0, 1);
  }
  has(n) { return Boolean(this.q.m[n]); }
  /** Shows a move at u, 0 to 1 through it. */
  pose(n, u, dt = 0.016) {
    const m = this.q.m[n]; if (!m) return; if (n !== this.move) { if (this.move) { this.from.set(this.now); this.w = 0; } this.move = n; } this.w = min(1, this.w + dt / 0.16); const f = max(0, min(m.n - 1, u * (m.n - 1))), i = floor(f), t = f - i, W = this.now.length, a = i * W, b = min(m.n - 1, i + 1) * W, N = this.now, A = m.a, R = 1 / 12000, S = this.scale; for (let j = 0; j < W; j++) { const v = (A[a + j] + (A[b + j] - A[a + j]) * t) * (j % 4 === 3 ? S : R); N[j] = this.w < 1 ? this.from[j] + (v - this.from[j]) * this.w : v; }
    const M = this.skel.boneMatrices; for (let k = 0, j = 0; k < M.length; k += 16, j += 12) { M[k] = N[j]; M[k + 4] = N[j + 1]; M[k + 8] = N[j + 2]; M[k + 12] = N[j + 3]; M[k + 1] = N[j + 4]; M[k + 5] = N[j + 5]; M[k + 9] = N[j + 6]; M[k + 13] = N[j + 7]; M[k + 2] = N[j + 8]; M[k + 6] = N[j + 9]; M[k + 10] = N[j + 10]; M[k + 14] = N[j + 11]; M[k + 3] = M[k + 7] = M[k + 11] = 0; M[k + 15] = 1; } if (this.skel.boneTexture) this.skel.boneTexture.needsUpdate = true;
  }
  /** Keeps a move going round. */
  run(n, dt, rate = 1) { const m = this.q.m[n]; if (!m) return; this.t += dt * rate; this.pose(n, this.t / m.t % 1, dt); }
  dispose() { this.mat.dispose(); this.skel.dispose(); this.root.removeFromParent(); }
}
