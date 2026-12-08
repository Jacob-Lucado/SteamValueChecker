// Voxel models and stone textures from the ruins pack, shared by Voxel Strike and Relic Rush.
// Each model is a bitset of filled voxels plus the colors of the ones on the surface; we mesh it here.
import * as T from "./three-0.187.js";

const NEAREST = 1003; // crisp pixels
let ruinsData = null;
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
