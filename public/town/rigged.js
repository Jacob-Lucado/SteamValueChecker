// Big moving models that come with their own bones and their own moves, packed by tools/town/rigged.py: the clump, the Ophanim and the cosmonaut.
// Ophanim Angel by charliecatling. PigMan by Grigorii Ischenko and Cosmonaut on a rocket by Yury Misiyuk, both CC BY 4.0. The rest are named on the credits page.
import * as T from "/activity/three-0.187-full.js";
import { double, outside } from "./real.js";
const { min, max, floor, sin, PI, random } = Math, files = new Map(), SMALL = matchMedia("(pointer: coarse)").matches; let hand = null;
/** Where a picture goes once it's unpacked, so it can be sent to the graphics card a bit at a time. */
export const sendPictures = f => { hand = f; };
/** file: how tall it stands, how far off the ground, and the space it takes up: half width, height. */
export const RIGS = { wizard: { tall: 2.35, wide: 0.5, high: 2.3, turn: PI }, pirate: { here: true, tall: 24, wide: 6, high: 24, turn: 0 }, starfish: { here: true, tall: 0.3, wide: 0.5, high: 0.5, turn: PI }, smiler: { tall: 2.3, wide: 1, high: 2.2, turn: PI }, stalker: { tall: 2.9, wide: 0.9, high: 2.7, turn: PI }, flytrap: { tall: 3.4, wide: 1.1, high: 3.2, turn: PI }, pigman: { tall: 5.2, wide: 1.7, high: 5, turn: PI }, clump: { tall: 2.7, wide: 1.15, high: 2.6, turn: PI }, ophanim: { tall: 7.4, lift: 2.6, wide: 2.9, high: 9.4, turn: PI }, cosmo: { tall: 9, wide: 4, high: 8, turn: 0 } };
export const boxOfRig = k => { const r = RIGS[k]; return [-r.wide, 0, -r.wide, r.wide, r.high, r.wide]; };
const load = k => files.get(k) ?? files.set(k, fetch(`/town/world/${k}.bin`, { cache: "no-cache" }).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(k)))).then(b => {
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), D = 4 + n, W = h.bones * 8, raw = new Int16Array(b.slice(D + h.poses[0], D + h.poses[0] + h.poses[1])), P = new Float32Array(raw.length); for (let c = 0; c < W; c++) { let v = 0; const s = c % 8 < 4 ? 1 / 32000 : c % 8 < 7 ? h.k / 32000 : h.ks / 32000; for (let f = 0; f < h.frames; f++) { v = (v + raw[c * h.frames + f]) << 16 >> 16; P[f * W + c] = v * s; } }
  const pics = new Map(), due = [], tex = (at, data) => { if (!at) return null; const key = at[0]; if (pics.has(key)) return pics.get(key); const t = new T.Texture(); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (!data) t.colorSpace = T.SRGBColorSpace; pics.set(key, t); due.push(createImageBitmap(new Blob([new Uint8Array(b, D + at[0], at[1])], { type: "image/webp" }), { premultiplyAlpha: "none", colorSpaceConversion: "none" }).then(i => (SMALL && i.width > 1024 ? createImageBitmap(i, { premultiplyAlpha: "none", colorSpaceConversion: "none", resizeWidth: 1024, resizeHeight: Math.round(i.height * 1024 / i.width) }) : i)).then(i => { t.image = i; t.needsUpdate = true; return hand?.(t); })); return t; };
  const geos = h.parts.map(([m, v, i, p, nn, uv, jo, we, ix]) => { const g = new T.BufferGeometry(), A = (C, q, s, norm) => new T.BufferAttribute(new C(b.slice(D + q[0], D + q[0] + q[1])), s, norm); g.setAttribute("position", A(Float32Array, p, 3)); g.setAttribute("normal", A(Int8Array, nn, 4, true)); g.setAttribute("uv", A(Float32Array, uv, 2)); g.setAttribute("skinIndex", A(Uint16Array, jo, 4)); g.setAttribute("skinWeight", A(Uint8Array, we, 4, true)); g.setIndex(new T.BufferAttribute(v < 65536 ? new Uint16Array(b.slice(D + ix[0], D + ix[0] + i * 2)) : new Uint32Array(b.slice(D + ix[0], D + ix[0] + i * 4)), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e5); return [m, g]; });
  let warm = null; return { h, P, W, tex, geos, warm: () => (warm ??= (h.mats.forEach(m => { tex(m.tc); tex(m.te); tex(m.tn, true); tex(m.tr, true); }), Promise.all(due))) };
}).catch(e => { files.delete(k); throw e; })).get(k);
export const fetchRig = k => load(k).catch(() => null);
const I4 = new T.Matrix4(), bone = new T.Object3D(), qa = new T.Quaternion(), qb = new T.Quaternion(), va = new T.Vector3(), vb = new T.Vector3(), sc = new T.Vector3(), M = new T.Matrix4();

export class Rig {
  constructor(k) { if (k === "still_") { this.root = new T.Group(); this.mats = []; return; } this.k = k; this.own = true; this.root = new T.Group(); this.mats = []; this.t = random() * 5; this.clip = null; this.ct = 0; load(k).then(F => F.warm().then(() => F)).then(F => { if (!this.off) this.build(F); }).catch(() => {}); }
  has() { return true; }
  get moves() { return this.F ? Object.keys(this.F.h.clips) : []; }
  long(n) { return this.F?.h.clips[n]?.[2] ?? 1; }
  build(F, flat = false) {
    this.F = F; const n = F.h.bones, R = RIGS[this.k], sk = this.sk = new T.Skeleton(Array(n).fill(bone), Array(n).fill(I4)); sk.update = () => {}; sk.computeBoneTexture(); this.inner = new T.Group(); this.root.add(this.inner);
    // the file's own materials, as they came
    const mats = F.h.mats.map(m => { const glow = new T.Color(...m.e), q = new T.MeshPhysicalMaterial({ color: new T.Color().setRGB(...m.c.slice(0, 3)), map: F.tex(m.tc), normalMap: F.tex(m.tn, true), roughnessMap: F.tex(m.tr, true), metalnessMap: F.tex(m.tr, true), roughness: m.r, metalness: m.m, emissiveMap: F.tex(m.te) ?? (this.k === "ophanim" ? F.tex(m.tc) : null), emissive: glow.clone(), side: T.DoubleSide }); if (m.ao) { q.aoMap = F.tex(m.tr, true); q.aoMapIntensity = m.ao; } if (m.ns) q.normalScale.setScalar(m.ns); if (m.cc) { q.clearcoat = m.cc; q.clearcoatRoughness = 0.04; } if (m.blend) { q.transparent = true; q.opacity = m.c[3]; q.depthWrite = false; } else if (m.cut) q.alphaTest = m.at ?? 0.35; q.userData.glow = glow; this.mats.push(q); return q; });
    for (const [m, g] of F.geos) { const o = new T.SkinnedMesh(g, mats[m]); o.bindMode = "detached"; o.bind(sk, I4); o.frustumCulled = false; o.castShadow = true; o.receiveShadow = this.k !== "cosmo"; this.inner.add(o); if (!flat && !R.here) (this.twins ??= []).push(double(o, outside(mats[m]))); }
    // how big it came, so it ends up the size it should be with its feet on the ground
    this.clip = this.moves.includes("idle") ? "idle" : this.moves[0]; this.pose(this.clip, 0); let lo, hi; if (F.fit) [lo, hi] = F.fit; else { lo = [1e9, 1e9, 1e9]; hi = [-1e9, -1e9, -1e9]; const B = sk.boneMatrices; for (const [, g] of F.geos) { const p = g.attributes.position, j = g.attributes.skinIndex, w = g.attributes.skinWeight; for (let i = 0; i < p.count; i += max(5, floor(p.count / 1500))) { va.set(0, 0, 0); vb.fromBufferAttribute(p, i); for (let a = 0; a < 4; a++) { const k = w.getComponent(i, a); if (k) va.addScaledVector(sc.copy(vb).applyMatrix4(M.fromArray(B, j.getComponent(i, a) * 16)), k); } va.toArray().forEach((v, a) => { lo[a] = min(lo[a], v); hi[a] = max(hi[a], v); }); } } F.fit = [lo, hi]; }
    const s = R.tall / (hi[1] - lo[1]); this.inner.scale.setScalar(s); this.inner.position.set(-(lo[0] + hi[0]) / 2 * s, -lo[1] * s, -(lo[2] + hi[2]) / 2 * s); const turn = new T.Group(); turn.rotation.y = R.turn; this.root.remove(this.inner); turn.add(this.inner); this.root.add(turn); this.ready?.();
  }
  /** One moment of one move, 0 to 1 through it. */
  pose(name, u) {
    const F = this.F, c = F?.h.clips[name]; if (!c) return; const f = max(0, min(c[1] - 1, u * (c[1] - 1))), i = floor(f), k = f - i, W = F.W, P = F.P, a = (c[0] + i) * W, b = (c[0] + min(c[1] - 1, i + 1)) * W, out = this.sk.boneMatrices; for (let n = 0; n < F.h.bones; n++) { const x = a + n * 8, y = b + n * 8; qa.fromArray(P, x); qb.fromArray(P, y); if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w); qa.set(qa.x + (qb.x - qa.x) * k, qa.y + (qb.y - qa.y) * k, qa.z + (qb.z - qa.z) * k, qa.w + (qb.w - qa.w) * k).normalize(); va.set(P[x + 4] + (P[y + 4] - P[x + 4]) * k, P[x + 5] + (P[y + 5] - P[x + 5]) * k, P[x + 6] + (P[y + 6] - P[x + 6]) * k); const s = P[x + 7] + (P[y + 7] - P[x + 7]) * k; M.compose(va, qa, sc.set(s, s, s)).toArray(out, n * 16); } this.sk.boneTexture.needsUpdate = true;
  }
  /** Carries on with a move, round and round or just the once. */
  play(name, dt, rate = 1, once = false) { if (!this.F) return 0; if (this.clip !== name) { this.clip = name; this.ct = 0; } this.ct += dt * rate; const L = this.long(name), u = once ? min(1, this.ct / L) : this.ct / L % 1; this.pose(name, u); return u; }
  /** What it's up to, from what the server says. m: the monster it belongs to. */
  act(m, dt, go, up) {
    this.t += dt; const t = this.t;
    if (this.k === "clump") {
      if (m.st === 8 && !m.gone) { if (m.woke) this.play("awaken", dt, 1.55, true); else this.pose("awaken", 0.004 + 0.004 * sin(t * 1.4)); return; }
      if (m.gone) { this.play("death", dt, 1.25, true); return; } if (m.st === 6) { this.play("hurt", dt, 1.1, true); return; } if (m.st === 5 || m.bite < 0.7) { this.play("attack", dt, 2.1, true); return; } if (m.roar > 0) { m.roar -= dt; this.play("roar", dt, 1.4, true); return; } if (go > 0.45) this.play("run", dt, 0.62 + go * 0.4); else if (go > 0.06) this.play("walk", dt, 0.8 + go); else this.play("idle", dt); return;
    }
    if (this.k === "pigman") {
      if (m.gone) { this.play("death", dt, 1, true); return; } if (m.roar > 0) { m.roar -= dt; this.play("roar", dt, 1, true); return; } if (m.st === 6) { this.play("pig_idle", dt, 0.5); return; } if (m.st === 5 || m.st === 2 || m.bite < 0.7) { const mv = m.how === "ring" || m.how === "charge" ? "spin" : m.how === "call" ? "roar" : "attack"; this.play(mv, dt, m.how === "charge" ? 1.1 : 0.72, true); return; }
      if (go > 0.6) this.play("run_pig_one_hand", dt, 0.62); else if (go > 0.06) this.play("pig_walk_one_hand", dt, 0.4 + go); else this.play("pig_idle", dt, 0.7); return;
    }
    if (this.k === "flytrap") {
      if (m.gone) { this.pose("Attack1", 0.32); this.root.rotation.x = -min(1.1, m.gone * 1.4); this.root.position.y = -m.gone * 0.5; return; } this.root.rotation.x = 0; this.root.position.y = 0;
      if (m.st === 9) { this.nod = min(1, (this.nod ?? 1) + dt); this.pose("Attack1", 0.985 + 0.012 * sin(t * 1.1)); this.root.scale.set(1.04, 0.62 + 0.02 * sin(t * 1.1), 1.04); return; } this.nod = max(0, (this.nod ?? 0) - dt * 1.6); this.root.scale.set(1 + 0.04 * this.nod, 1 - 0.38 * this.nod, 1 + 0.04 * this.nod);
      if (m.st === 8 || m.roar > 0) { m.roar = max(0, (m.roar ?? 0) - dt); this.play("Roar", dt, 2.6, true); return; } if (m.st === 6) { this.pose("Attack1", 0.42 + 0.02 * sin(t * 13)); return; }
      if (m.st === 5 || m.st === 2 || m.bite < 0.9) { this.play("Attack1", dt, m.st === 5 ? 1.9 : 3, true); return; } this.pose("Roar", 0.88 + 0.07 * sin(t * 0.9)); return;
    }
    if (this.k === "stalker") {
      if (m.gone) { this.pose("attack", 0.75); this.root.rotation.z = min(1.5, m.gone * 2.2); return; } this.root.rotation.z = 0; if (m.st === 9) { this.play("idle", dt, 0.45); return; } if (m.st === 8) { this.play("agrro", dt, 3.6, true); return; }
      if (m.st === 5 || m.st === 2 || m.bite < 0.7) { this.play("attack", dt, 2.6, true); return; } if (go > 0.06) this.play("walk", dt, 0.7 + go * 0.9); else this.pose("agrro", 0.82 + 0.1 * sin(t * 1.2)); return;
    }
    if (this.k === "starfish") { this.play(this.moves[0], dt, 0.5 + go * 2.2); return; }
    const wild = m.second ? 1 : 0, open = m.st === 8 ? 1 : 0; this.play(this.moves[0], dt, 0.7 + wild * 0.9 + up * 1.8 + open * 4 + (m.st === 6 ? -0.5 : 0)); const y = RIGS.ophanim.lift + sin(t * 1.1) * 0.35; this.root.position.y = m.gone ? max(-6, y - m.gone * m.gone * 1.6) : y; this.root.rotation.z = m.gone ? m.gone * 0.35 : sin(t * 0.6) * 0.05; const g = (up * 0.35 + open * 0.6) * (0.8 + 0.2 * sin(t * 9)); for (const q of this.mats) q.emissive.setRGB(g * 1.4, g * (wild ? 0.6 : 1.1), g * (wild ? 0.35 : 0.6));
  }
  /** A knock lights them up for a moment. */
  flash(k, dread) { if (this.k === "ophanim") return; for (const q of this.mats) { if (k > 0.01) { q.lit = true; q.emissive.setRGB(1, dread ? 0.2 : 0.5, 0.42).multiplyScalar(k * k * 0.3).add(q.userData.glow); } else if (q.lit) { q.lit = false; q.emissive.copy(q.userData.glow); } } }
  run() {} stop() {}
  dispose() { this.off = true; for (const d of this.twins ?? []) d.off(); for (const m of this.mats) m.dispose(); this.sk?.dispose(); this.root.removeFromParent(); }
}

/** The same model standing still, as plain shapes with their looks, for things there are a lot of. */
export async function still(k) {
  const F = await load(k); await F.warm(); const r = new Rig("still_"); r.k = k; r.build(F, true); r.root.updateMatrixWorld(true); const B = r.sk.boneMatrices, m = r.inner.matrixWorld.clone(), out = F.geos.map(([mi, g]) => { const p = g.attributes.position, j = g.attributes.skinIndex, w = g.attributes.skinWeight, P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { va.set(0, 0, 0); vb.fromBufferAttribute(p, i); let all = 0; for (let a = 0; a < 4; a++) { const q = w.getComponent(i, a); if (q) { va.addScaledVector(sc.copy(vb).applyMatrix4(M.fromArray(B, j.getComponent(i, a) * 16)), q); all += q; } } va.divideScalar(all || 1).applyMatrix4(m).toArray(P, i * 3); } const n = new T.BufferGeometry(); n.setAttribute("position", new T.BufferAttribute(P, 3)); n.setAttribute("uv", g.attributes.uv.clone()); n.setIndex(g.index.clone()); n.computeVertexNormals(); return [r.mats[mi], n]; });
  r.sk.dispose(); return out;
}
