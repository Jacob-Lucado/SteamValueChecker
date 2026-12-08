// Voxel models and stone textures from the ruins pack, shared by Voxel Strike and Relic Rush.
// Each model is a bitset of filled voxels plus the colors of the ones on the surface; we mesh it here.
import * as T from "./three-0.187-full.js";

const NEAREST = 1003; // crisp pixels
let ruinsData = null;
let weaponData = null;
/** The Voxel Weapons pack: rifle, sniper, bow and two blades, each laid out barrel (or tip) toward -z, top up. */
export const loadWeapons = () => (weaponData ??= fetch("./models/weapons.json").then(r => r.json()).catch(() => null));
export const loadRuins = () => (ruinsData ??= fetch("./models/ruins.json").then(r => r.json()));
export function imgTex(url) {
  const img = new Image(), t = new T.CanvasTexture(img);
  img.onload = () => { t.needsUpdate = true; }; img.src = url;
  t.magFilter = NEAREST; t.minFilter = NEAREST; t.generateMipmaps = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace;
  return t;
}
// one geometry per model: faces between neighbors are dropped, and flat runs of one color are merged into big quads
export const voxGeos = {};
export function voxGeo(name, m) {
  if (voxGeos[name]) return voxGeos[name];
  const [W, H, D] = m.d, bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0)), occ = bytes(m.occ), col = bytes(m.col);
  const dims = [W, H, D], idx = (x, y, z) => x + W * (y + H * z);
  const full = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D && (occ[idx(x, y, z) >> 3] >> (idx(x, y, z) & 7) & 1) === 1;
  const color = new Int16Array(W * H * D).fill(-1); let k = 0;
  for (let z = 0; z < D; z++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!full(x, y, z)) continue;
    if (full(x + 1, y, z) && full(x - 1, y, z) && full(x, y + 1, z) && full(x, y - 1, z) && full(x, y, z + 1) && full(x, y, z - 1)) continue;
    color[idx(x, y, z)] = col[k++];
  }
  const pal = m.pal.map(([hex]) => new T.Color(hex)), pos = [], nor = [], cols = [], ind = [];
  const p = [0, 0, 0], q = [0, 0, 0];
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, U = dims[u], V = dims[v], shade = ax === 1 ? null : ax === 0 ? 0.85 : 0.72;
    for (const dir of [1, -1]) for (let sl = 0; sl < dims[ax]; sl++) {
      const mask = new Int16Array(U * V).fill(-1);
      for (let b = 0; b < V; b++) for (let a = 0; a < U; a++) {
        p[ax] = sl; p[u] = a; p[v] = b; if (!full(p[0], p[1], p[2])) continue;
        q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; q[ax] += dir; if (full(q[0], q[1], q[2])) continue;
        mask[a + b * U] = color[idx(p[0], p[1], p[2])];
      }
      for (let b = 0; b < V; b++) for (let a = 0; a < U;) {
        const c = mask[a + b * U]; if (c < 0) { a++; continue; }
        let w = 1; while (a + w < U && mask[a + w + b * U] === c) w++;
        let h = 1; grow: while (b + h < V) { for (let i = 0; i < w; i++) if (mask[a + i + (b + h) * U] !== c) break grow; h++; }
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) mask[a + i + (b + j) * U] = -1;
        const plane = sl + (dir > 0 ? 1 : 0), base = pos.length / 3, corners = [[a, b], [a + w, b], [a + w, b + h], [a, b + h]];
        if (dir < 0) corners.reverse();
        const sh = shade ?? (dir > 0 ? 1 : 0.55), cc = pal[c] ?? pal[0];
        for (const [ca, cb] of corners) { const r = [0, 0, 0]; r[ax] = plane; r[u] = ca; r[v] = cb; pos.push(r[0] - W / 2, r[1], r[2] - D / 2); const nn = [0, 0, 0]; nn[ax] = dir; nor.push(...nn); cols.push(cc.r * sh, cc.g * sh, cc.b * sh); }
        ind.push(base, base + 1, base + 2, base, base + 2, base + 3);
        a += w;
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); geo.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); geo.setIndex(ind);
  geo.userData = { W, H, D };
  return (voxGeos[name] = geo);
}

// ---- blocky characters that play the animation pack's clips (Run, Idle, Hit, Attack, Death) ----
// The clips were recorded off a full humanoid rig as, for each frame: the hips' height and drift, and which way the
// torso, head, arms and legs point. Our figures keep their own proportions and just copy those directions.
let animData = null;
export const loadAnims = () => (animData ??= fetch("./models/anims.json").then(r => r.json()).catch(() => null));
const PARTS = ["torso", "head", "armL", "armR", "legL", "legR"];
/** One frame of a clip at time t (seconds): [{ p: [x, y, z], q: Quaternion }] per part, blended between frames. */
export function sampleClip(anims, name, t, loop = true) {
  const c = anims?.[name]; if (!c) return null;
  const n = c.frames.length, f = t * c.fps, i = loop ? ((Math.floor(f) % n) + n) % n : Math.min(n - 1, Math.max(0, Math.floor(f))), j = loop ? (i + 1) % n : Math.min(n - 1, i + 1), k = Math.min(1, Math.max(0, f - Math.floor(f)));
  const A = c.frames[i], Bf = c.frames[j];
  return PARTS.map((_, p) => {
    const o = p * 7, qa = new T.Quaternion(A[o + 4], A[o + 5], A[o + 6], A[o + 3]), qb = new T.Quaternion(Bf[o + 4], Bf[o + 5], Bf[o + 6], Bf[o + 3]);
    return { p: [0, 1, 2].map(m => A[o + m] + (Bf[o + m] - A[o + m]) * k), q: qa.slerp(qb, k) };
  });
}
/**
 * A figure built from six pivots (hips, neck, shoulders, hip joints), each holding its box, so a part turns about its joint.
 * o: { hip, torso: [w, h, d], head, arm: [w, len], leg: [w, len], mats: { skin, shirt, pants, hair, face, boots? } }
 */
export function makeRig(o) {
  const root = new T.Group(), box = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
  const pivot = (mesh, y) => { const g = new T.Group(); mesh.position.y = y; g.add(mesh); root.add(g); return g; };
  const [tw, th, td] = o.torso, M = o.mats;
  const torso = pivot(box(tw, th, td, M.shirt), th / 2);
  const headMesh = new T.Mesh(new T.BoxGeometry(o.head, o.head, o.head), [M.skin, M.skin, M.hair ?? M.skin, M.skin, M.skin, M.face ?? M.skin]);
  const head = pivot(headMesh, o.head / 2);
  const limb = (w, len, m, end) => { const g = new T.Group(), mesh = box(w, len, w, m); mesh.position.y = -len / 2; g.add(mesh); if (end) { const e = box(w + 0.02, 0.14, w + 0.04, end); e.position.set(0, -len + 0.07, -0.01); g.add(e); } root.add(g); return g; };
  const armL = limb(o.arm[0], o.arm[1], M.shirt, M.skin), armR = limb(o.arm[0], o.arm[1], M.shirt, M.skin);
  const legL = limb(o.leg[0], o.leg[1], M.pants, M.boots), legR = limb(o.leg[0], o.leg[1], M.pants, M.boots);
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  const rig = { root, torso, head, armL, armR, legL, legR, o, q: PARTS.map(() => new T.Quaternion()), hipY: o.hip, drift: [0, 0] };
  poseRig(rig, null, 1);
  return rig;
}
const _v = new T.Vector3(), _down = new T.Vector3(0, -1, 0);
/** Aim an arm along a direction (in the figure's own frame), e.g. holding a gun out in front. */
export const aimQ = (dx, dy, dz) => new T.Quaternion().setFromUnitVectors(_down, _v.set(dx, dy, dz).normalize());
/**
 * Pose the figure. pose: a sampleClip result (or null for standing straight); k: how far to move toward it this frame (1 = snap).
 * over: { torso?, head?, armL?, armR?, legL?, legR? } quaternions that replace the clip's for those parts.
 */
export function poseRig(rig, pose, k = 1, over = {}) {
  const o = rig.o;
  PARTS.forEach((name, i) => { const want = over[name] ?? pose?.[i].q ?? new T.Quaternion(); rig.q[i].slerp(want, k); rig[name].quaternion.copy(rig.q[i]); });
  const hy = pose ? pose[0].p[1] * o.hip : o.hip, dx = pose ? pose[0].p[0] * o.hip : 0, dz = pose ? pose[0].p[2] * o.hip : 0;
  rig.hipY += (hy - rig.hipY) * k; rig.drift[0] += (dx - rig.drift[0]) * k; rig.drift[1] += (dz - rig.drift[1]) * k;
  const hips = new T.Vector3(rig.drift[0], rig.hipY, rig.drift[1]);
  rig.torso.position.copy(hips);
  const at = (x, y) => _v.set(x, y, 0).applyQuaternion(rig.q[0]).add(hips);
  rig.head.position.copy(at(0, o.torso[1]));
  rig.armL.position.copy(at(-(o.torso[0] / 2 + o.arm[0] / 2), o.torso[1] - 0.06)); rig.armR.position.copy(at(o.torso[0] / 2 + o.arm[0] / 2, o.torso[1] - 0.06));
  rig.legL.position.set(hips.x - o.leg[0] / 2 - 0.01, hips.y, hips.z); rig.legR.position.set(hips.x + o.leg[0] / 2 + 0.01, hips.y, hips.z);
}

// ---- Voxel City pieces (Downtown): low-poly shapes wearing small pixel-art atlases ----
let cityData = null;
export const loadCity = () => (cityData ??= fetch("./models/city.json").then(r => r.json()));
const cityGeos = {}, cityMats = {};
/** A city model as a mesh: its origin is the middle of its base, its front faces +z. */
export function cityMesh(name, m) {
  const geo = (cityGeos[name] ??= (() => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(m.pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(m.nor, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(m.uv, 2)); return g; })());
  const mat = (cityMats[name] ??= (() => { const t = imgTex(m.tex); t.flipY = false; t.wrapS = t.wrapT = 1001; return new T.MeshStandardMaterial({ map: t, roughness: 0.85 }); })()); // 1001: clamp at the edges
  const mesh = new T.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; return mesh;
}
/** Just the top face of a city model (a road chunk, a pavement slab) as its own repeating picture. */
export function topTex(m) {
  const c = document.createElement("canvas"), t = new T.CanvasTexture(c);
  t.magFilter = NEAREST; t.minFilter = NEAREST; t.generateMipmaps = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace;
  let u0 = 1, v0 = 1, u1 = 0, v1 = 0;
  for (let i = 0; i < m.nor.length; i += 3) if (m.nor[i + 1] > 0.9) { const u = m.uv[(i / 3) * 2], v = m.uv[(i / 3) * 2 + 1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const img = new Image();
  img.onload = () => { const x = Math.round(u0 * img.width), y = Math.round(v0 * img.height), w = Math.max(1, Math.round((u1 - u0) * img.width)), h = Math.max(1, Math.round((v1 - v0) * img.height)); c.width = w; c.height = h; c.getContext("2d").drawImage(img, x, y, w, h, 0, 0, w, h); t.needsUpdate = true; };
  img.src = m.tex;
  return t;
}

// ---- dungeon-crawler skins: twelve characters cut at the joints so they ride the same rig and play the same clips ----
let skinData = null;
export const loadSkins = () => (skinData ??= fetch("./models/skins.json").then(r => r.json()).catch(() => null));
export const SKIN_NAMES = ["Ranger", "Rogue", "Knight", "Knight Captain", "Knight Errant", "Crimson Mage", "Shade", "Plague Doctor", "Barbarian", "Hunter", "Woodsman", "Shadow"];
const skinGeos = new Map();
function partGeo(key, tris) {
  if (skinGeos.has(key)) return skinGeos.get(key);
  const pos = [], col = [];
  for (const t of tris) { pos.push(...t.slice(0, 9)); for (let k = 0; k < 3; k++) col.push(t[9], t[10], t[11]); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  skinGeos.set(key, g); return g;
}
/** A skin on the standard rig (poseRig works on it), with a band of the team's color round each upper arm. */
export function makeSkinRig(skins, i, teamColor) {
  const s = skins[i], root = new T.Group(), mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
  const band = new T.MeshStandardMaterial({ color: teamColor, emissive: teamColor, emissiveIntensity: 0.35, roughness: 0.6 });
  const pivot = name => { const g = new T.Group(); const m = new T.Mesh(partGeo(`${i}:${name}`, s.parts[name]), mat); m.castShadow = true; g.add(m); root.add(g); return g; };
  const rig = { root, torso: pivot("torso"), head: pivot("head"), armL: pivot("armL"), armR: pivot("armR"), legL: pivot("legL"), legR: pivot("legR") };
  for (const a of [rig.armL, rig.armR]) { const b = new T.Mesh(new T.BoxGeometry(0.24, 0.1, 0.24), band); b.position.y = -0.12; a.add(b); }
  rig.o = { hip: s.hip, torso: [Math.max(0.1, s.shoulder * 2 - 0.2), s.neck, 0.28], head: 0.45, arm: [0.2, s.armLen], leg: [Math.max(0.1, s.legX * 2 - 0.02), s.hip] };
  rig.q = Array.from({ length: 6 }, () => new T.Quaternion()); rig.hipY = s.hip; rig.drift = [0, 0];
  poseRig(rig, null, 1);
  return rig;
}
