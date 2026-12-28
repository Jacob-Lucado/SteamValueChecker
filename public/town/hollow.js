// The hollow hound, drawn the way it was made: chunky points, hard pixels, and a new pose fifteen times a second.
// Model by G@mingAssets (PSX Horror Monsters II), packed by tools/town/yellow.py.
import * as T from "/activity/three-0.187-full.js";
const { floor, min, max } = Math; let P = null, D = null, bin = null, asked = null; const made = {};
/** The packed file, fetched the first time anybody needs it. */
export const loadYellow = () => (asked ??= fetch("/town/world/yellow.bin", { cache: "no-cache" }).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("yellow")))).then(b => { const n = new DataView(b).getUint32(0, true); P = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); D = 4 + n; bin = b; return P; }).catch(e => { asked = null; throw e; }));
export const pack = () => P, floats = ([at, n]) => new Float32Array(bin, D + at, n / 4), bytes = ([at, n]) => new Uint8Array(bin, D + at, n);
const texs = new Map(); export function tex(k, { near = false, data = false } = {}) { if (texs.has(k)) return texs.get(k); const t = new T.Texture(); t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = false; if (!data) t.colorSpace = T.SRGBColorSpace; if (near) { t.magFilter = T.NearestFilter; t.minFilter = T.NearestMipmapLinearFilter; } else t.anisotropy = 8; texs.set(k, t); createImageBitmap(new Blob([bytes(P.tex[k])], { type: "image/webp" }), { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" }).then(i => { t.image = i; t.needsUpdate = true; }); return t; }
/** Points jump to a coarse grid on the screen, like they did in 1997. */
const wobble = m => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n{ vec3 q = gl_Position.xyz / gl_Position.w; vec2 r = vec2(426., 240.); if (gl_Position.w > 0.) { q.xy = floor(q.xy * r + .5) / r; gl_Position.xyz = q * gl_Position.w; } }"); }; m.customProgramCacheKey = () => "hollow"; return m; };
export const HOLLOW = [-0.5, 0, -0.6, 0.55, 1.15, 0.6];

export class Hollow {
  constructor() { this.root = new T.Group(); this.mats = []; this.parts = []; this.t = Math.random() * 3; this.move = "idle"; this.last = ""; loadYellow().then(() => { if (!this.off) this.build(); }).catch(() => {}); }
  build() {
    const H = P.hound; for (const [name, n, a, b] of H.parts) { const src = floats(a), own = bytes(b), at = new Float32Array(n * 3), nn = new Float32Array(n * 3), uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = src[i * 8 + 6]; uv[i * 2 + 1] = src[i * 8 + 7]; } const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(at, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute("normal", new T.BufferAttribute(nn, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute("uv", new T.BufferAttribute(uv, 2)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.7, 0), 2.2);
      const m = wobble(new T.MeshStandardMaterial({ map: tex(name, { near: true }), roughness: 1, metalness: 0, envMapIntensity: 0.3 })), o = new T.Mesh(g, m); o.castShadow = true; this.mats.push(m); this.parts.push({ src, own, at, nn, g, n }); o.rotation.y = Math.PI; this.root.add(o); }
    this.show(this.move, 0);
  }
  has(n) { return ["idle", "walk", "run", "attack", "death", "pounce", "hit"].includes(n); }
  show(n, u) { this.move = n; if (!P || !this.parts.length) return; const c = P.hound.clips[n], f = max(0, min(c[0], floor(u * c[0] + 1e-4))), key = n + f; if (key === this.last) return; this.last = key; const M = (made[n] ??= floats([c[2], c[3]])), W = P.hound.bones * 12 * f; for (const p of this.parts) { const { src, own, at, nn, n: N } = p; for (let i = 0, a = 0, v = 0; i < N; i++, a += 8, v += 3) { const k = W + own[i] * 12, x = src[a], y = src[a + 1], z = src[a + 2], X = src[a + 3], Y = src[a + 4], Z = src[a + 5]; at[v] = M[k] * x + M[k + 1] * y + M[k + 2] * z + M[k + 3]; at[v + 1] = M[k + 4] * x + M[k + 5] * y + M[k + 6] * z + M[k + 7]; at[v + 2] = M[k + 8] * x + M[k + 9] * y + M[k + 10] * z + M[k + 11]; nn[v] = M[k] * X + M[k + 1] * Y + M[k + 2] * Z; nn[v + 1] = M[k + 4] * X + M[k + 5] * Y + M[k + 6] * Z; nn[v + 2] = M[k + 8] * X + M[k + 9] * Y + M[k + 10] * Z; } p.g.attributes.position.needsUpdate = p.g.attributes.normal.needsUpdate = true; } }
  pose(n, u) { this.show(n === "attack" ? "pounce" : n, u); }
  run(n, dt, rate = 1) { const c = P?.hound.clips[n]; if (!c) return; this.t += dt * rate; this.show(n, this.t / c[1] % 1); }
  dispose() { this.off = true; for (const m of this.mats) m.dispose(); for (const p of this.parts) p.g.dispose(); this.root.removeFromParent(); }
}
