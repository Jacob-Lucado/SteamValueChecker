// The people of Hometown, and their animals. A look is put together into one body once, then bones do the moving,
// so a crowd stays cheap. The shapes come from tools/town/folk.py.
import * as T from "/activity/three-0.187-full.js";
import { geo, toy, loadSet } from "/activity/stickart.js";
import { DEFAULT_LOOK } from "./wear.js";
import { DANCES, MOVES_, EMOTES, LONG, LASTS, isDance, gait, stride, idle, plant, beatAt } from "./dances.js";
export { EMOTES, LONG, LASTS, isDance, beatAt };

export const loadFolk = () => Promise.all([loadSet("townfolk"), loadSet("townhero"), loadSet("townwear"), fetchHero("rook")]);
const V = (x, y, z) => new T.Vector3(x, y, z), lin = c => new T.Color(c);
// hips spine chest head | armL foreL handL armR foreR handR | thighL shinL footL thighR shinR footR
const AT = [[0, 0.98, 0], [0, 1.13, 0], [0, 1.27, 0], [0, 1.52, 0.012], [-0.185, 1.425, 0.005], [-0.375, 1.215, 0.015], [-0.55, 1.02, -0.005], [0.185, 1.425, 0.005], [0.375, 1.215, 0.015], [0.55, 1.02, -0.005], [-0.1, 0.925, 0], [-0.115, 0.49, -0.012], [-0.12, 0.09, 0.02], [0.1, 0.925, 0], [0.115, 0.49, -0.012], [0.12, 0.09, 0.02]];
const UP = [-1, 0, 1, 2, 2, 4, 5, 2, 7, 8, 0, 10, 11, 0, 13, 14];
export const B = { hips: 0, spine: 1, chest: 2, head: 3, armL: 4, foreL: 5, handL: 6, armR: 7, foreR: 8, handR: 9, thighL: 10, shinL: 11, footL: 12, thighR: 13, shinR: 14, footR: 15 };

// ---------- putting a look together ----------
const FACE = { eyes: 1, mouth: 2, mouthopen: 3, lids: 4 }, piece = id => geo("h_" + id) ?? geo("w_" + id) ?? geo(id);
export const HEROES = { rook: {}, vex: {}, kestrel: {}, juno: {}, sable: { hair: 1, hat: 1, mask: 1, beard: 1 }, brine: { hat: 1, hood: 1 }, warden: { bare: 1 }, marrow: { bare: 1, cape: 1 }, taffy: { bare: 1 }, sprout: { bare: 1, cape: 1 }, cinder: { bare: 1 }, nimbus: { bare: 1 }, aurum: { bare: 1, cape: 1 }, yuki: { bare: 1 }, robot: { bare: 1 }, astro: { bare: 1 }, knight: { bare: 1 }, shark: { hood: 1, hat: 1 }, dragon: { hood: 1, hat: 1 }, wizard: { hood: 1, hat: 1, beard: 1 } };
const OWN = new Set(["rook", "vex", "kestrel", "juno", "sable", "brine", "warden", "marrow", "taffy", "sprout", "cinder", "yuki", "nimbus", "aurum"]), ready = new Set(), coming = new Map();
/** Each character's body is its own small file, fetched the first time somebody wears it. */
export const fetchHero = id => { if (!OWN.has(id) || ready.has(id)) return null; if (!coming.has(id)) coming.set(id, loadSet("h_" + id).then(() => { ready.add(id); }).catch(() => { coming.delete(id); })); return coming.get(id); };
// characters with a body of their own: { bare: they have no face to dress, hat: their hat stays on, hair: their hair doesn't show }
function wearing(l) {
  const f = l.frame === "b" ? "f" : "", H = HEROES[l.suit], back = l.back !== "none" && !(l.back === "cape" && H?.cape) ? [[l.back, l.backColor]] : [], hatOn = l.hat !== "none" && !H?.hat, hood = H?.hood || hatOn && ["beanie", "cap", "bucket", "santa", "cowboy", "tophat", "straw"].includes(l.hat);
  const face = [["head" + f, l.skin], ["eyes", l.eyeColor], ["lids", l.skin], ["lashes" + f], ["brows" + f, l.hairColor], ["mouth"], ["mouthopen"]], hair = l.hair !== "bald" && !H?.hair ? [[hood && ["spiky", "mohawk", "afro", "bun", "curls", "quiff"].includes(l.hair) ? "short" : l.hair, l.hairColor, hood]] : [], extras = [...(l.beard !== "none" && !H?.beard ? [[l.beard, l.hairColor]] : []), ...(hatOn ? [[l.hat, l.hatColor]] : []), ...(l.face !== "none" && !H?.mask ? [[l.face, l.faceColor]] : [])];
  if (l.suit && l.suit !== "none") { const c = [["c_" + l.suit, l.suitColor], ["c2_" + l.suit, l.suitColor2], ["c3_" + l.suit, l.skin]]; return H?.bare ? [...c, ...back] : [...c, ...face, ...hair, ...extras, ...back]; }
  const o = [...face, ["neck", l.skin], ["arms", l.skin]]; if (["hoodie", "jacket", "puffer", "suit"].includes(l.shirt)) o[o.length - 1] = ["hands", l.skin]; if (l.pants === "shorts" || l.pants === "skirt" || l.shirt === "dress") o.push(["legs", l.skin]);
  if (!(l.shirt === "dress")) o.push([l.pants, l.pantsColor]); o.push([l.shirt, l.shirtColor], [l.shoes === "boots" ? "boots" : "shoes", l.shoesColor], ...hair, ...extras, ...back); for (const e of l.extra ?? []) o.push([e, l.hatColor]); return o;
}
/** Body type: how wide each part is. The same clothes fit everyone, because they're reshaped with the body. */
const ARM = [[AT[4], AT[5]], [AT[5], AT[6]], [AT[7], AT[8]], [AT[8], AT[9]]], BUILD = { slim: [0.9, 0.84], fit: [1, 1], strong: [1.12, 1.26] };
function reshape(P, i, bone, fem, b) {
  const j = i * 3, x = P[j], y = P[j + 1], z = P[j + 2], [tw, aw] = b;
  if (bone >= 4 && bone <= 9) { if (bone === 6 || bone === 9) return; const [a, c] = ARM[(bone > 6 ? 2 : 0) + (bone === 5 || bone === 8 ? 1 : 0)], dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2], L = dx * dx + dy * dy + dz * dz, t = ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / L, end = bone === 5 || bone === 8 ? Math.max(0, 1 - t) : 1, k = 1 + (aw * (fem ? 0.86 : 1) - 1) * Math.min(1, end * 1.6) * Math.min(1, Math.max(0, (Math.abs(x) - 0.15) * 14)); P[j] = a[0] + dx * t + (x - a[0] - dx * t) * k; P[j + 1] = a[1] + dy * t + (y - a[1] - dy * t) * k; P[j + 2] = a[2] + dz * t + (z - a[2] - dz * t) * k; return; }
  if (bone === 3 && y > 1.53) return; const S = (a, c, v) => { const k = Math.min(1, Math.max(0, (v - a) / (c - a))); return k * k * (3 - 2 * k); };
  if (bone >= 10) { const s = x < 0 ? -1 : 1, cx = s * (y > 0.49 ? 0.1 + (0.925 - y) / 0.435 * 0.015 : 0.118), k = 1 + (tw - 1) * 0.8 * S(0.1, 0.5, y); P[j] = cx + (x - cx) * k * (fem ? 1 + 0.05 * S(0.5, 0.85, y) - 0.08 * S(0.5, 0.2, y) : 1); P[j + 2] = z * k; if (y < 0.75) return; }
  const top = S(1.5, 1.4, y) * S(0.85, 0.98, y); let kx = 1 + (tw - 1) * top, kz = kx; if (fem) { const w = Math.exp(-(((y - 1.13) / 0.11) ** 2)), h = Math.exp(-(((y - 0.93) / 0.1) ** 2)), sh = S(1.24, 1.38, y) * S(1.55, 1.46, y); kx *= 1 - 0.17 * w + 0.05 * h - 0.06 * sh; kz *= 1 - 0.13 * w + 0.03 * h - 0.05 * sh; if (z < 0) P[j + 2] -= 0.03 * Math.exp(-(((y - 1.325) / 0.055) ** 2)) * Math.exp(-(((Math.abs(x) - 0.068) / 0.05) ** 2)); }
  P[j] *= kx; P[j + 2] *= kz;
}
const made = new Map();
function bodyOf(look) {
  const l = { ...DEFAULT_LOOK, ...look }, key = JSON.stringify([l.skin, l.hair, l.hairColor, l.shirt, l.shirtColor, l.pants, l.pantsColor, l.hat, l.hatColor, l.beard, l.face, l.faceColor, l.shoes, l.shoesColor, l.back, l.backColor, l.suit, l.suitColor, l.eyeColor, l.extra, l.suitColor2, l.frame, l.build]); if (made.has(key)) { const g = made.get(key); made.delete(key); made.set(key, g); return g; }
  const parts = wearing(l).map(([id, c, squash]) => [piece(id), c, FACE[id] ?? 0, squash]).filter(p => p[0]); let n = 0, m = 0; for (const [g] of parts) { n += g.attributes.position.count; m += g.index.count; }
  const P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), O = new Uint8Array(n * 4), SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4), F = new Uint8Array(n), X = new Uint32Array(m); let a = 0, b = 0; const fem = l.frame === "b" && !HEROES[l.suit]?.bare, bd = BUILD[l.build] ?? BUILD.fit;
  for (const [g, c, face, squash] of parts) {
    const p = g.attributes.position, q = g.attributes.normal, t = g.attributes.tint.array, o = g.attributes.orm.array, u = g.attributes.uv.array, k = c ? lin(c) : null, pc = k ? [k.r, k.g, k.b].map(v => v ** (1 / 2.2)) : [1, 1, 1], cnt = p.count; P.set(p.array, a * 3);
    for (let i = 0; i < cnt; i++) {
      const j = a + i, w = o[i * 4 + 3] / 255; if (squash) { const y = P[j * 3 + 1], lim = 1.835; if (y > lim) P[j * 3 + 1] = lim + (y - lim) * 0.25; if (y > 1.76) { P[j * 3] *= 0.93; P[j * 3 + 2] = 0.022 + (P[j * 3 + 2] - 0.022) * 0.93; } }
      N[j * 4] = q.getX(i) * 127; N[j * 4 + 1] = q.getY(i) * 127; N[j * 4 + 2] = q.getZ(i) * 127; for (let h = 0; h < 3; h++) C[j * 4 + h] = t[i * 4 + h] * (1 + (pc[h] - 1) * w); C[j * 4 + 3] = t[i * 4 + 3]; O[j * 4] = o[i * 4]; O[j * 4 + 1] = o[i * 4 + 1]; O[j * 4 + 2] = o[i * 4 + 2]; O[j * 4 + 3] = 0;
      const r = u[i * 2], w1 = Math.round(u[i * 2 + 1] / 257); SI[j * 4] = r >> 8; SI[j * 4 + 1] = r & 255; SW[j * 4] = 255 - w1; SW[j * 4 + 1] = w1; F[j] = face; if (fem || bd !== BUILD.fit) reshape(P, j, w1 > 127 ? r & 255 : r >> 8, fem, bd);
    }
    const ix = g.index.array; for (let i = 0; i < ix.length; i++) X[b + i] = ix[i] + a; a += cnt; b += ix.length;
  }
  const g = new T.BufferGeometry(), set = (k, arr, s, norm = false) => g.setAttribute(k, new T.BufferAttribute(arr, s, norm)); set("position", P, 3); set("normal", N, 4, true); g.attributes.normal.itemSize = 4; set("tint", C, 4, true); set("orm", O, 4, true); set("skinIndex", SI, 4); set("skinWeight", SW, 4, true); set("face", F, 1); g.setIndex(new T.BufferAttribute(X, 1)); g.boundingSphere = new T.Sphere(V(0, 1, 0), 2.2); g.boundingBox = new T.Box3(V(-1.4, -0.4, -1.4), V(1.4, 2.6, 1.4));
  made.set(key, g); if (made.size > 60) { const [k0, g0] = made.entries().next().value; if (!g0.userData.used) { made.delete(k0); g0.dispose(); } } return g;
}
function skinMat() {
  const m = toy("#ffffff", { soft: 0.1 }), was = m.onBeforeCompile, f = m.userData.face = { uBlink: { value: 0 }, uTalk: { value: 0 } };
  m.onBeforeCompile = s => { was(s); Object.assign(s.uniforms, f); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float face; uniform float uBlink; uniform float uTalk;").replace("#include <skinning_vertex>", "if (face > .5 && face < 1.5) transformed *= step(uBlink, .5); if (face > 3.5) transformed *= step(.5, uBlink); if (face > 1.5 && face < 2.5) transformed *= step(uTalk, .1); if (face > 2.5 && face < 3.5) transformed = mix(vec3(0., 1.612, 0.), transformed, step(.1, uTalk)) + vec3(0., (position.y - 1.618) * (uTalk - 1.) * .8 * step(.1, uTalk), 0.);\n#include <skinning_vertex>"); };
  m.customProgramCacheKey = () => "townfolk"; return m;
}

// ---------- a person ----------
const TAU = Math.PI * 2, POSED = ["up", "sx", "sz", "hips", "spine", "chest", "head", "aL", "aR", "eL", "eR", "flexL", "flexR", "wL", "wR", "tL", "tR", "kL", "kR", "fL", "fR", "turn", "flip"];
const X_ = V(1, 0, 0), qa = new T.Quaternion(), qb = new T.Quaternion(), eu = new T.Euler(), va = V(0, 0, 0);
const FLEX = { [-1]: V(0.72, -0.69, 0).normalize(), 1: V(0.72, 0.69, 0).normalize() };
/** what a pose is made of: hips [lift, x, z], turns per bone, elbow and knee bends */
const rest = () => ({ up: 0, sx: 0, sz: 0, hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], aL: [0, 0, 0.55], aR: [0, 0, -0.55], eL: 0.3, eR: 0.3, wL: [0, 0, 0], wR: [0, 0, 0], tL: [0, 0, 0.02], tR: [0, 0, -0.02], kL: 0.04, kR: 0.04, fL: 0, fR: 0, flexL: 0, flexR: 0, turn: 0, flip: 0, feet: null });
const S = Math.sin, C = Math.cos, mix = (a, b, k) => a + (b - a) * k, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = k => k * k * (3 - 2 * k), bump = (t, a, b) => (t < a || t > b ? 0 : S((t - a) / (b - a) * Math.PI));

export const POSES = {
  idle,
  jump(t, o, p) { const k = cl(t * 4); o.tL = [mix(0.2, 1.05, k), 0, 0]; o.tR = [mix(0.2, 0.15, k), 0, 0]; o.kL = mix(0.6, 1.3, k); o.kR = mix(0.6, 0.55, k); o.fL = -0.3; o.fR = -0.6; o.spine = [-0.12, 0, 0]; o.aL = [0.9, 0, 0.1]; o.aR = [-0.7, 0, -0.25]; o.eL = 0.9; o.eR = 0.7; o.head = [0.08, 0, 0]; },
  fall(t, o) { const w = S(t * 9) * 0.12; o.tL = [0.55 + w, 0, 0.1]; o.tR = [0.1 - w, 0, -0.1]; o.kL = 0.9; o.kR = 0.75; o.fL = o.fR = -0.45; o.spine = [-0.1, 0, 0]; o.aL = [0.2 + w, 0, -0.5 + w]; o.aR = [0.2 - w, 0, 0.5 + w]; o.eL = 0.55; o.eR = 0.55; o.head = [-0.18, 0, 0]; },
  glide(t, o, p) { const s = S(t * 1.6) * 0.08; o.aL = [0.12, 0, -2.0]; o.aR = [0.12, 0, 2.0]; o.eL = 0.25; o.eR = 0.25; o.hips = [-0.25 - (p.go ?? 0) * 0.35, 0, (p.lean ?? 0) * 0.3]; o.tL = [-0.15 + s, 0, 0.05]; o.tR = [0.15 - s, 0, -0.05]; o.kL = 0.5 + s; o.kR = 0.75 - s; o.fL = o.fR = -0.6; o.head = [0.2, 0, 0]; },
  dive(t, o) { const w = S(t * 14) * 0.05; o.hips = [-1.25, 0, 0]; o.up = 0; o.aL = [-0.4 + w, 0, -0.4]; o.aR = [-0.4 - w, 0, 0.4]; o.eL = 0.5; o.eR = 0.5; o.tL = [-0.25 + w, 0, -0.28]; o.tR = [-0.25 - w, 0, 0.28]; o.kL = 0.55; o.kR = 0.55; o.fL = o.fR = -0.7; o.head = [0.75, 0, 0]; o.spine = [0.2, 0, 0]; },
  swim(t, o, p) { const g = cl(p.go ?? 0), a = t * mix(2.6, 6, g), s = S(a), k = S(a * 1.6) * mix(0.3, 0.34, g); o.hips = [-1.28 * g - 0.12, S(a) * 0.12 * g, S(a) * 0.2 * g]; o.up = mix(-0.55, -0.72, g) + S(t * 2) * 0.03; o.tL = [k + 0.25 * (1 - g), 0, -0.15 * (1 - g)]; o.tR = [-k + 0.25 * (1 - g), 0, 0.15 * (1 - g)]; o.kL = 0.3 + (1 - g) * 0.5; o.kR = 0.3 + (1 - g) * 0.5; o.fL = o.fR = -0.7; const st = q => mix(0.7 + S(q) * 0.25, (q % 6.283) - 0.4, g); o.aL = [st(a), 0, mix(-0.35, 0.35, g)]; o.aR = [st(a + Math.PI), 0, mix(0.35, -0.35, g)]; o.eL = 0.4; o.eR = 0.4; o.head = [0.85 * g, S(a) * 0.3 * g, 0]; },
  slide(t, o) { const w = S(t * 22) * 0.02; o.up = -0.62; o.hips = [0.75, 0.35, 0.1]; o.spine = [-0.3, 0, 0]; o.tL = [0.75, 0, 0.05]; o.tR = [0.95, 0, -0.1]; o.kL = 0.1 + w; o.kR = 1.7; o.fL = 0.5; o.aL = [-0.6, 0, 0.1]; o.aR = [0.5, 0, 0.2]; o.eL = 0.3; o.eR = 0.9; o.head = [-0.25, -0.3, 0]; },
  sit(t, o) { const b = S(t * 1.6) * 0.015; o.up = -0.44; o.hips = [0.05, 0, 0]; o.spine = [-0.04 + b, 0, 0]; o.tL = [1.5, 0, -0.1]; o.tR = [1.5, 0, 0.1]; o.kL = 1.5; o.kR = 1.45; o.aL = [0.5, 0, 0.62]; o.aR = [0.5, 0, -0.62]; o.eL = 0.7; o.eR = 0.7; o.head = [0.02, S(t * 0.4) * 0.25, 0]; },
  floor(t, o) { POSES.sit(t, o); o.up = -0.8; o.hips = [0.2, 0, 0]; o.tL = [1.5, 0, 0.55]; o.tR = [1.5, 0, -0.55]; o.kL = 2.2; o.kR = 2.2; o.aL = [-0.35, 0, 0.2]; o.aR = [-0.35, 0, -0.2]; o.eL = 0.1; o.eR = 0.1; },
  drive(t, o, p) { const s = (p.lean ?? 0); o.up = -0.44; o.hips = [0.12, 0, 0]; o.tL = [1.35, 0, -0.08]; o.tR = [1.3, 0, 0.08]; o.kL = 1.0; o.kR = 0.95; o.aL = [1.05 - s * 0.25, 0, 0.55]; o.aR = [1.05 + s * 0.25, 0, -0.55]; o.eL = 0.7; o.eR = 0.7; o.spine = [0.04, 0, -s * 0.1]; o.head = [-0.05, -s * 0.35, 0]; },
  board(t, o, p) { const w = S(t * 3) * 0.04, s = p.lean ?? 0; o.hips = [0, -1.15, s * 0.3]; o.up = -0.16 + w * 0.4; o.tL = [0.35, 0, -0.3]; o.tR = [0.35, 0, 0.3]; o.kL = 0.75; o.kR = 0.75; o.spine = [-0.12, 0.3, 0]; o.chest = [0, 0.35, 0]; o.head = [0, 0.55, 0]; o.aL = [0.1 + w, 0, -0.35]; o.aR = [-0.1 - w, 0, 0.35]; o.eL = 0.5; o.eR = 0.5; },
  zip(t, o) { o.aL = [0.1, 0, -2.25]; o.aR = [0.1, 0, 2.25]; o.eL = 0.1; o.eR = 0.1; o.tL = [0.5, 0, 0]; o.tR = [0.25, 0, 0]; o.kL = 0.9; o.kR = 0.7; o.fL = o.fR = -0.6; o.hips = [0.2, 0, S(t * 3) * 0.08]; },
  // emotes
  worm(t, o) { const b = t * 7; o.hips = [-1.45 + S(b) * 0.28, 0, 0]; o.up = -0.72 + Math.max(0, S(b + 0.8)) * 0.2; o.spine = [S(b + 1) * 0.35, 0, 0]; o.chest = [S(b + 1.8) * 0.4, 0, 0]; o.head = [0.6 + S(b + 2) * 0.3, 0, 0]; o.tL = o.tR = [S(b - 0.9) * 0.45, 0, 0]; o.kL = o.kR = 0.5 + S(b - 1.5) * 0.45; o.aL = [1.2, 0, 0.1]; o.aR = [1.2, 0, -0.1]; o.eL = o.eR = 1.2; o.fL = o.fR = -0.8; },
  flex(t, o) { POSES.idle(t, o); const k = ease(cl(t * 4)), p = S(t * 6) * 0.08; o.aL = [0, 0, mix(0.6, -0.95, k)]; o.aR = [0, 0, mix(-0.6, 0.95, k)]; o.wL = o.wR = [0, 0, 0]; o.eL = 0; o.eR = 0; o.flexL = o.flexR = k * (1.75 + p); o.chest = [0.08, S(t * 1.5) * 0.25, 0]; o.head = [0, S(t * 1.5) * 0.4, 0]; },
  point(t, o) { POSES.idle(t, o); const k = ease(cl(t * 6)); o.aR = [1.45 * k, 0, -0.62]; o.eR = mix(0.4, 0.02, k); o.chest = [0, 0.2 * k, 0]; o.aL = [-0.1, 0, 0.4]; o.eL = 1.2 * k; },
  laugh(t, o) { POSES.idle(t, o); const h = Math.abs(S(t * 11)); o.spine = [-0.3 + h * 0.08, 0, 0]; o.chest = [-0.2 + h * 0.06, 0, 0]; o.head = [0.25 + h * 0.12, 0, 0.05]; o.aL = [0.6, 0.4, 0.55]; o.aR = [0.6, -0.4, -0.55]; o.eL = 1.65; o.eR = 1.65; o.up -= 0.04 - h * 0.015; o.kL = o.kR = 0.25; o.tL[0] = o.tR[0] = 0.18; },
  think(t, o) { POSES.idle(t, o); o.aR = [0.75, -0.2, -0.55]; o.eR = 2.15; o.aL = [0.4, 0.6, 0.6]; o.eL = 1.5; o.head = [0.05 + S(t * 0.9) * 0.05, 0.12, 0.1]; },
  pose(t, o) { POSES.idle(t, o); o.aL = [-0.15, 0, 0.05]; o.eL = 1.55; o.hips = [0, 0.15, 0.09]; o.spine = [0, 0, -0.07]; o.aR = [0.35, 0, -0.4 + S(t * 1.3) * 0.05]; o.eR = 1.7; o.head = [0, 0.2, 0.08]; },
  bow(t, o) { POSES.idle(t, o); const k = ease(cl(t * 2.5)) * (1 - ease(cl(t * 2 - 3))); o.hips = [-0.55 * k, 0, 0]; o.spine = [-0.45 * k, 0, 0]; o.chest = [-0.2 * k, 0, 0]; o.tL[0] = o.tR[0] = 0.55 * k; o.aR = [0.5 * k, -0.6 * k, -0.6]; o.eR = 0.4 + 1.2 * k; o.aL = [-0.4 * k, 0, 0.3]; },
  five(t, o) { POSES.idle(t, o); const k = ease(cl(t * 6)); o.aR = [1.6 * k, 0, 0.35 * k - 0.6 * (1 - k)]; o.eR = 0.5; o.chest = [0, 0.18 * k, 0]; o.wR = [-0.5 * k, 0, 0]; },
  fish(t, o) { POSES.idle(t, o); o.aR = [0.85, 0, -0.55]; o.eR = 0.75; o.aL = [0.75, -0.3, 0.5]; o.eL = 1.0; o.head = [-0.06, 0, 0]; },
  cast(t, o) { POSES.fish(t, o); const w = t < 0.35 ? ease(t / 0.35) : 1 - ease(cl((t - 0.35) * 5)); o.aR = [0.85 + w * 1.5, 0, -0.45]; o.eR = 0.75 + w * 0.9; o.aL = [0.75 + w * 1.3, -0.3, 0.45]; o.chest = [w * 0.2, -w * 0.25, 0]; },
  reel(t, o) { POSES.fish(t, o); o.eL = 1.1 + S(t * 16) * 0.25; o.aL = [0.8 + C(t * 16) * 0.12, -0.3, 0.5]; o.spine = [0.18, 0, S(t * 9) * 0.04]; o.kL = o.kR = 0.35; o.tL[0] = o.tR[0] = 0.25; o.up = -0.05; o.aR = [1.1, 0, -0.5]; },
  hammer(t, o) { POSES.idle(t, o); const k = Math.max(0, S(t * 9)); o.aR = [1.0 + k * 0.9, 0, -0.5]; o.eR = 1.1 - k * 0.2; o.chest = [0, -0.1 + k * 0.1, 0]; },
  hold(t, o) { o.aR = [0.7, -0.15, -0.55]; o.eR = 1.35; },
  bed(t, o) { o.hips = [1.5, 0, 0]; o.up = -0.36; o.sz = -0.55; o.head = [-0.12, 0.35, 0]; o.aL = [0.25, 0, 0.35]; o.aR = [0.35, 0, -0.5]; o.eR = 0.9; o.kL = 0.25; o.tL = [0.16, 0, 0]; },
  bath(t, o) { POSES.sit(t, o); o.up = -0.62; o.hips = [0.45, 0, 0]; o.tL = [1.15, 0, -0.05]; o.tR = [1.15, 0, 0.05]; o.kL = 0.7; o.kR = 0.9; o.aL = [0.3, 0, -0.35]; o.aR = [0.3, 0, 0.35]; o.eL = o.eR = 0.5; },
  down(t, o) { const k = ease(cl(t * 2.2)); o.hips = [1.5 * k, 0, 0.2 * k]; o.up = -0.86 * k; o.sz = 0.3 * k; o.head = [0.2, 0.3, 0]; o.aL = [0.6 * k, 0, -0.5 * k]; o.aR = [0.3, 0, 0.6 * k]; o.tL = [0.3 * k, 0, -0.1]; o.kL = 0.6 * k; o.eL = 0.4; },
  play(t, o) { POSES.sit(t, o); const a = S(t * 9), b = S(t * 11 + 1); o.aL = [0.95, -0.1 + a * 0.1, 0.55]; o.aR = [0.95, 0.1 + b * 0.1, -0.55]; o.eL = 0.95 + a * 0.12; o.eR = 0.95 + b * 0.12; o.head = [-0.15 + S(t * 3) * 0.06, S(t * 1.5) * 0.12, 0]; o.chest = [0, 0, S(t * 3) * 0.04]; },
  drink(t, o) { POSES.idle(t, o); const k = ease(cl(t * 4)) * (1 - ease(cl(t * 2 - 2.4))); o.aR = [1.15 * k, -0.35 * k, -0.6]; o.eR = 0.4 + 1.85 * k; o.head = [0.28 * k, 0, 0]; },
  kick(t, o) { POSES.idle(t, o); o.feet = null; const k = bump(t, 0, 0.4); o.tR = [1.2 * k, 0, 0]; o.kR = 0.2; o.tL = [-0.1, 0, 0]; o.aL = [0.7 * k, 0, 0.3]; o.aR = [-0.6 * k, 0, -0.3]; o.spine = [0.2 * k, 0, 0]; },
  crouch(t, o) { POSES.idle(t, o); o.up = -0.3; o.feet = [-0.13, 0, -0.18, 0, 0.1, 0.13, 0, 0.16, 0.7, -0.1]; o.spine = [-0.25, 0, 0]; o.head = [0.2, 0, 0]; },
  sleep(t, o) { o.hips = [1.5, 0, 0]; o.up = -0.84; o.head = [-0.1, 0.4, 0]; o.aL = [0.2, 0, 0.3]; o.aR = [0.3, 0, -0.5]; o.kL = 0.3; o.tL = [0.2, 0, 0]; }
};
for (const [k, d] of Object.entries(DANCES)) if (d[1]) POSES[k] = (b, o) => d[1](b, o); for (const [k, d] of Object.entries(MOVES_)) if (d[1]) POSES[k] = (t, o) => { idle(t, o); d[1](t, o); };
const SINCE = new Set(["jump", "cast", ...EMOTES.filter(e => e[2] === "move").map(e => e[0])]), BEAT = new Set(Object.keys(DANCES).filter(k => DANCES[k][1]));
/** The island's beat, set once a frame. */
export const clock = { beat: 0 };
/** Lays a pose onto a set of bones. */
function lay(b, home, c) {
  const set = (i, e) => b[i].quaternion.setFromEuler(eu.set(e[0], e[1], e[2], "XYZ")); b[0].position.set(home.x + c.sx, home.y + c.up, home.z + c.sz); set(0, c.hips); set(1, c.spine); set(2, c.chest); set(3, c.head); set(4, c.aL); set(7, c.aR); set(6, c.wL); set(9, c.wR); set(10, c.tL); set(13, c.tR);
  b[5].quaternion.setFromAxisAngle(FLEX[-1], c.eL); b[8].quaternion.setFromAxisAngle(FLEX[1], c.eR); if (Math.abs(c.flexL) > 0.01) b[5].quaternion.multiply(qa.setFromEuler(eu.set(0, 0, -c.flexL))); if (Math.abs(c.flexR) > 0.01) b[8].quaternion.multiply(qa.setFromEuler(eu.set(0, 0, c.flexR)));
  b[11].quaternion.setFromAxisAngle(X_, -c.kL); b[14].quaternion.setFromAxisAngle(X_, -c.kR); b[12].quaternion.setFromAxisAngle(X_, c.fL); b[15].quaternion.setFromAxisAngle(X_, c.fR);
}
const skeleton = () => { const bones = AT.map((p, i) => { const b = new T.Bone(), u = UP[i] < 0 ? [0, 0, 0] : AT[UP[i]]; b.position.set(p[0] - u[0], p[1] - u[1], p[2] - u[2]); return b; }); UP.forEach((u, i) => { if (u >= 0) bones[u].add(bones[i]); }); return bones; };
/** A little figure doing a dance or a gesture, drawn flat for the emote menu. */
let doll = null; export function sketch(g, k, t, w, h, color = "#fff") {
  doll ??= (() => { const b = skeleton(), r = new T.Group(); r.add(b[0]); return { b, r, home: b[0].position.clone(), p: AT.map(() => V(0, 0, 0)) }; })(); const o = rest(); (POSES[k] ?? POSES.idle)(BEAT.has(k) ? t * 118 / 60 : LASTS[k] ? t % (LASTS[k] + 0.7) : t, o, {}); plant(o); lay(doll.b, doll.home, o); doll.r.rotation.set(0, Math.PI + 0.45 + o.turn, 0); doll.r.position.set(0, 0, 0); if (o.flip) { doll.r.rotation.set(o.flip, Math.PI + 0.45, 0, "YXZ"); doll.b[0].position.y = doll.home.y; doll.r.position.set(0, 1 + o.up, 0).sub(va.set(0, 1, 0).applyEuler(doll.r.rotation)); } else doll.r.rotation.order = "YXZ"; doll.r.updateMatrixWorld(true);
  const s = h / 2.62, X = p => w / 2 + p.x * s, Y = p => h * 0.93 - (p.y + p.z * -0.12) * s, P = doll.p; doll.b.forEach((b, i) => b.getWorldPosition(P[i])); g.clearRect(0, 0, w, h); g.fillStyle = "rgba(0,0,0,.28)"; g.beginPath(); g.ellipse(w / 2 + P[0].x * s, h * 0.93, s * 0.42, s * 0.1, 0, 0, 7); g.fill(); g.lineCap = g.lineJoin = "round"; const line = (c, wd, ...n) => { g.strokeStyle = c; g.lineWidth = wd * s; g.beginPath(); n.forEach((i, q) => g[q ? "lineTo" : "moveTo"](X(P[i]), Y(P[i]))); g.stroke(); };
  const shade = "rgba(150,178,225,1)", far = P[4].z < P[7].z, limbs = [[4, 5, 6], [7, 8, 9]], legs = [[10, 11, 12], [13, 14, 15]]; line(shade, 0.15, ...legs[far ? 0 : 1]); line(shade, 0.12, ...limbs[far ? 0 : 1]); line(color, 0.17, ...legs[far ? 1 : 0]); g.strokeStyle = color; g.lineWidth = 0.3 * s; g.beginPath(); g.moveTo(X(P[0]), Y(P[0])); g.lineTo(X(P[2]), Y(P[2])); g.stroke(); line(color, 0.16, 4, 2, 7); line(color, 0.13, ...limbs[far ? 1 : 0]); const H = va.set(0, 0.17, 0).applyMatrix4(doll.b[3].matrixWorld); g.fillStyle = color; g.beginPath(); g.arc(X(H), Y(H), 0.2 * s, 0, 7); g.fill();
}

export class Person {
  constructor(look, { shadow = true } = {}) {
    this.root = new T.Group(); this.mat = skinMat(); const bones = skeleton(); this.bones = bones; this.home = bones[0].position.clone();
    const inv = AT.map(p => new T.Matrix4().makeTranslation(-p[0], -p[1], -p[2])); this.skel = new T.Skeleton(bones, inv); this.mesh = new T.SkinnedMesh(bodyOf(this.now(look)), this.mat); this.mesh.add(bones[0]); this.mesh.bind(this.skel, new T.Matrix4()); this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; this.mesh.geometry.userData.used = (this.mesh.geometry.userData.used ?? 0) + 1; this.root.add(this.mesh);
    this.grip = new T.Group(); this.grip.position.set(0.055, -0.065, -0.012); this.grip.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0.72, 0.69, 0).normalize(), V(0, 0, -1), V(-0.69, 0.72, 0).normalize())); this.gripL = new T.Group(); this.gripL.position.set(-0.055, -0.065, -0.012); this.gripL.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0.72, -0.69, 0).normalize(), V(0, 0, -1), V(0.69, 0.72, 0).normalize())); bones[B.handL].add(this.gripL); bones[B.handR].add(this.grip); this.t = Math.random() * 9; this.step = 0; this.pose = "idle"; this.since = 0; this.blink = 1 + Math.random() * 3; this.talk = 0; this.cur = rest(); this.o = rest(); this.swing = -1; this.look = look; this.squash = 0; this.size();
  }
  /** What can be shown right away: until a character's file is here, their everyday clothes. */
  now(look) { const w = fetchHero(look?.suit); if (!w) return look; w.then(() => { if (this.look === look && !this.gone) this.wear(look); }); return { ...look, suit: "none" }; }
  wear(look) { const g = bodyOf(ready.has(look?.suit) || !OWN.has(look?.suit) ? look : this.now(look)), was = this.mesh.geometry; if (g !== was) { was.userData.used--; g.userData.used = (g.userData.used ?? 0) + 1; this.mesh.geometry = g; } this.look = look; this.size(); }
  /** Heads are a little bigger than life, and how tall you are is yours to pick. */
  size() { const l = this.look ?? {}, bare = HEROES[l.suit]?.bare; this.bones[B.head].scale.setScalar(bare ? 1.06 : 1.13); this.mesh.scale.setScalar(Math.min(1.1, Math.max(0.88, Number(l.tall) || 1))); }
  /** st: { pose, go: meters a second, lean, throw: seconds since a throw, hold } */
  update(dt, st) {
    this.t += dt; if (st.pose !== this.pose) { this.pose = st.pose; this.since = 0; } this.since += dt; const o = this.o; Object.assign(o, rest()); const go = st.go ?? 0;
    const known = BEAT.has(st.pose); if (st.pose === "move") { this.step = (this.step + dt / stride(go)) % 1; if (go > 0.25) gait(this.step, go, st.dir ?? 0, o); else idle(this.t, o); } else (POSES[st.pose] ?? POSES.idle)(known ? clock.beat : SINCE.has(st.pose) ? this.since : this.t, o, st);
    if (st.carry) { const b = go > 0.25 && st.pose === "move" ? S(this.step * 6.283) * Math.min(1, go / 5) : 0; o.aR = [0.42 + b * 0.32, -0.12, -0.42]; o.eR = 1.12 + b * 0.18; o.wR = [0, 0, 0]; }
    if (st.hold) POSES.hold(this.t, o);
    if (st.aim) { const a = cl(st.up ?? 0, -1.3, 1.3); o.chest = [o.chest[0] + a * 0.3, st.aim === "bow" ? -0.75 : -0.28, 0]; o.spine = [o.spine[0] + a * 0.25, o.spine[1] * 0.3, 0]; if (st.aim === "gun") { o.aR = [1.42 + a * 0.5, 0.12, -0.62]; o.eR = 0.28; o.aL = [1.3 + a * 0.5, -0.62, 0.5]; o.eL = 0.55; o.wR = [0, 0, 0]; } else if (st.aim === "low") { o.aR = [0.62, -0.1, -0.5]; o.eR = 0.95; o.aL = [0.72, -0.62, 0.55]; o.eL = 0.95; } else if (st.aim === "bow") { o.aL = [1.5 + a * 0.5, 0.65, 0.62]; o.eL = 0.05; o.aR = [1.45 + a * 0.5, 0.35, -0.35]; o.eR = 2.0; } o.head = [a * 0.45, -o.chest[1] * 0.9, 0]; if (st.kick) { o.aR[0] += st.kick * 0.3; o.eR += st.kick * 0.25; o.chest[0] += st.kick * 0.06; } }
    if (st.swing >= 0 && st.swing < 0.5) { const k = st.swing / 0.5, w = k < 0.32 ? ease(k / 0.32) : 1 - ease(cl((k - 0.32) / 0.22)), f = ease(cl((k - 0.32) / 0.2)) * (1 - ease(cl((k - 0.7) / 0.3))), side = st.swing2 ? -1 : 1; o.aR = [0.5 + w * 1.9 + f * 0.7, side * (0.5 * w - 0.9 * f), -0.4]; o.eR = 0.5 + w * 1.1; o.chest = [o.chest[0] + w * 0.15 - f * 0.3, side * (-0.55 * w + 0.6 * f), 0]; o.spine[0] -= f * 0.2; o.aL = [0.4 + f * 0.4, 0, 0.35]; o.eL = 0.9; } if (st.fire >= 0 && st.fire < 0.45) { const k = st.fire / 0.45, w = k < 0.4 ? ease(k / 0.4) : 1 - ease((k - 0.4) / 0.6), f = bump(k, 0.35, 1); o.aR = [mix(2.4 * w, 1.6, f) - 0.2, 0, mix(0.2, -0.5, f)]; o.eR = mix(1.5, 0.2, f); o.chest = [o.chest[0], -w * 0.5 + f * 0.45, 0]; }
    if (st.up !== undefined) { o.head[0] += cl(st.up, -0.7, 0.7) * 0.6; } this.squash = Math.max(0, this.squash - dt * 4); if (this.squash) { const q = S(this.squash * Math.PI) * 0.16; o.up -= q; o.kL += q * 5; o.kR += q * 5; o.tL[0] += q * 2.6; o.tR[0] += q * 2.6; }
    plant(o); const c = this.cur, settle = Math.min(1, this.since * 3.2), quick = known || o.flip ? mix(12, 34, settle) : st.pose === "move" ? mix(14, 32, settle) : 14, f = 1 - Math.exp(-dt * Math.max(st.snap ?? 0, quick)), b = this.bones, near = (w, v) => (Math.abs(v - w) > Math.PI ? v - TAU * Math.round((v - w) / TAU) : v);
    for (const k of POSED) { const v = o[k], w = c[k]; if (typeof v === "number") c[k] = mix(w ?? 0, k === "turn" || k === "flip" ? near(w ?? 0, v) : v, f); else for (let i = 0; i < 3; i++) w[i] = mix(w[i], near(w[i], v[i]), f); }
    lay(b, this.home, c); c.flip = o.flip ? o.flip : near(0, c.flip); const over = Math.abs(c.flip) > 0.001; this.mesh.rotation.set(c.flip, c.turn, 0, "YXZ"); this.mesh.position.set(0, 0, 0); if (over) { b[0].position.y = this.home.y; this.mesh.position.set(0, 1 + c.up, 0).sub(va.set(0, 1, 0).applyEuler(this.mesh.rotation)); }
    this.blink -= dt; if (this.blink < 0) this.blink = 2 + Math.random() * 3.5; const F = this.mat.userData.face; F.uBlink.value = st.pose === "sleep" ? 1 : this.blink < 0.13 ? S(this.blink / 0.13 * Math.PI) : 0; this.talk = Math.max(0, this.talk - dt); F.uTalk.value = this.talk > 0 ? 0.35 + Math.abs(S(this.t * 13) * S(this.t * 7.3)) * 0.9 : ["laugh", "cheer", "victory", "headbang", "yes"].includes(st.pose) ? 1 : 0;
  }
  dispose() { this.gone = true; this.mesh.geometry.userData.used--; this.mat.dispose(); this.skel.dispose(); this.root.removeFromParent(); }
}

// ---------- animals ----------
const HEAD = { cat: [0, 0.43, -0.23], dog: [0, 0.47, -0.27], fox: [0, 0.42, -0.25], bunny: [0, 0.3, -0.1], duck: [0, 0.31, -0.1], penguin: [0, 0.38, 0], dragon: [0, 0.42, -0.24] }, LEGS = { cat: [0.19, 0.055, 0.15], dog: [0.2, 0.06, 0.17], fox: [0.19, 0.05, 0.16], dragon: [0.18, 0.06, 0.15] };
export const PETCOLOR = { duck: "#ffd84a", bunny: "#e9ddd0", cat: "#f0a04a", dog: "#c98a4e", fox: "#ee7430", penguin: "#3a4666", frog: "#6fc24a", dragon: "#46b8a0" };
export class Pet {
  constructor(kind, color) { this.kind = kind; this.root = new T.Group(); this.body = new T.Group(); this.root.add(this.body); const m = this.mat = toy(color ?? PETCOLOR[kind], { soft: 0.2 }), add = (id, p, to = this.body) => { const o = new T.Mesh(geo(id), m); o.position.set(...p); o.castShadow = true; to.add(o); return o; }; add(`p_${kind}`, [0, 0, 0]); this.head = HEAD[kind] ? add(`p_${kind}_head`, HEAD[kind]) : null; const L = LEGS[kind]; this.legs = L ? [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => add("w_leg_", [x * L[1], L[0] + 0.03, z * L[2]])) : []; this.t = Math.random() * 9; this.root.scale.setScalar(kind === "dragon" ? 1.25 : 1.12); this.mode = "sit"; }
  update(dt, go) { this.t += dt * (go > 0.3 ? 1 + go * 0.16 : 1); const t = this.t, run = cl(go / 2), hop = this.legs.length ? Math.abs(S(t * 9)) * 0.045 * run : Math.abs(S(t * (this.kind === "frog" ? 5 : 8))) * (this.kind === "frog" ? 0.3 : this.kind === "penguin" ? 0.03 : 0.13) * run; this.body.position.y = hop; this.body.rotation.set(S(t * 9) * 0.05 * run, 0, this.kind === "penguin" || this.kind === "duck" ? S(t * 9) * 0.14 * run : 0); const sq = 1 + S(t * 2.3) * 0.012; this.body.scale.set(1 / sq, sq, 1 / sq); this.legs.forEach((l, i) => { l.rotation.x = S(t * 9 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.75 * run; }); if (this.head) this.head.rotation.set(S(t * 1.1) * 0.06 - run * 0.05, S(t * 0.6) * 0.35 * (1 - run), S(t * 0.9) * 0.08); }
  dispose() { this.mat.dispose(); this.root.removeFromParent(); }
}
