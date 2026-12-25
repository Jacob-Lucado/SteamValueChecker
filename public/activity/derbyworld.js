// Desk Derby's four worlds: the course itself, and everything standing along it. A world is always laid out the same
// way, so learning it pays off. The models and surfaces come from derbyart.js.
import * as T from "./three-0.187-full.js";

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function canvasTex(w, hh, draw, repeat = true) { const c = document.createElement("canvas"); c.width = w; c.height = hh; draw(c.getContext("2d"), w, hh); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
// what each thing is: r = how wide it is to hit, h = how tall, smash = breaks when you drive through it, roll = rolls (and its radius)
export const PROPS = {
  dice: { r: 1, h: 2 }, dicered: { r: 1.15, h: 2.3 }, soda: { r: 0.75, h: 2.2 }, sodag: { r: 0.75, h: 2.2 }, sodan: { r: 0.75, h: 2.2 }, mug: { r: 1.2, h: 2.2 }, pad: { r: 1.5, h: 1.1 }, book: { r: 1.6, h: 1 },
  keys: { r: 0.7, h: 2, smash: true, colors: ["#ff3f7f", "#19c8e8", "#ffc61a"] }, keys2: { r: 0.7, h: 0.7, smash: true, colors: ["#27c281", "#e9fff5"] }, domino: { r: 0.6, h: 1.6, smash: true, colors: ["#f6f2e6", "#15171d"] },
  cup: { r: 1, h: 2.8 }, popcorn: { r: 1, h: 2.4 }, tokens: { r: 0.9, h: 1.7 }, stick: { r: 0.9, h: 2.6 }, steel: { r: 1.1, h: 2.2, roll: 1.1 }, pin: { r: 0.5, h: 1.9, smash: true, colors: ["#fbf9f3", "#e02237"] }, ghosty: { r: 0.65, h: 1.4, smash: true, colors: ["#9b6cff", "#ffffff"] },
  ice: { r: 1.1, h: 2 }, cheese: { r: 1.3, h: 1.4 }, milk: { r: 0.9, h: 3 }, carrot: { r: 0.7, h: 3 }, sauce: { r: 0.75, h: 3 }, melon: { r: 1.2, h: 2.4, roll: 1.2 }, egg: { r: 0.6, h: 1.3, smash: true, colors: ["#f7e3c8", "#ffb01e"] }, jelly: { r: 0.8, h: 1.1, smash: true, colors: ["#ff2f62", "#ff9db5"] },
  capac: { r: 0.8, h: 2.3 }, chip: { r: 1.4, h: 0.8 }, sink: { r: 1.4, h: 2.3 }, ram: { r: 1.6, h: 1.8 }, fan: { r: 1.6, h: 0.8, spin: true }, bug: { r: 0.7, h: 0.9, smash: true, colors: ["#25d68a", "#10201b"] }, popup: { r: 0.8, h: 1.7, smash: true, colors: ["#e9edf8", "#2b62f0"] }
};
// light and color for each world: key = the strong light and where it comes from, rim = a colored one from behind
export const LOOK = [
  { set: "desk", key: [0xffd2a0, 7.5, [18, 26, -3]], rim: [0x8f6bff, 1.5, [-14, 9, -30]], env: 1.35, room: 0.85, expo: 1.2, lift: [0.018, 0.0, 0.03], gain: [1.03, 1.0, 0.97], sat: 1.1, solid: ["dice", "dicered", "soda", "sodag", "sodan", "mug", "pad", "book"], smash: ["keys", "keys2", "domino"], roller: "dicered", side: ["soda", "mug", "dice", "book", "pad", "sodag", "keys", "sodan"], ramp: ["#17181f", "#ffb01e"], trim: ["#ff3bd0", "#7a5cff", "#22c8ff"], smoke: "#c9a98c", grip: 5.5 },
  { set: "floor", key: [0xffb0e0, 4.2, [-16, 26, -14]], rim: [0x22d8ff, 2.6, [18, 8, -26]], env: 1.5, room: 0.85, expo: 1.18, lift: [0.02, 0.0, 0.05], gain: [1.02, 1.0, 1.04], sat: 1.14, solid: ["cup", "popcorn", "tokens", "stick"], smash: ["pin", "ghosty"], roller: "steel", side: ["popcorn", "cup", "stick", "tokens"], ramp: ["#1a0f45", "#22d8ff"], trim: ["#ff2f92", "#ffc531", "#22d8ff"], smoke: "#a98be0", grip: 6 },
  { set: "fridge", key: [0xf4fbff, 3.4, [-10, 30, -12]], rim: [0xffc08a, 1.4, [10, 8, 26]], env: 0.95, room: 0.7, expo: 1.08, lift: [0.0, 0.012, 0.03], gain: [0.99, 1.0, 1.03], sat: 1.12, solid: ["ice", "cheese", "milk", "carrot", "sauce"], smash: ["egg", "jelly"], roller: "melon", side: ["milk", "carrot", "sauce", "cheese", "ice"], ramp: ["#0b2f6b", "#8fe4ff"], trim: ["#7fe3ff", "#ffffff", "#7fe3ff"], smoke: "#eaf7ff", grip: 2.6 },
  { set: "pc", key: [0xd6fff4, 3.6, [12, 28, -14]], rim: [0xff3bd0, 2.8, [-18, 7, -22]], env: 1.5, room: 0.9, expo: 1.2, lift: [0.0, 0.02, 0.028], gain: [1.0, 1.02, 1.0], sat: 1.12, solid: ["capac", "chip", "sink", "ram", "fan"], smash: ["bug", "popup"], roller: "steel", side: ["sink", "ram", "capac", "chip"], ramp: ["#101420", "#ff3bd0"], trim: ["#1ef0c0", "#22b8ff", "#ff2fb9"], smoke: "#8fd8cc", grip: 5.5 },
  // Desk Derby GP only: the rainbow in space
  { set: "desk", key: [0xe6e4ff, 4.4, [16, 28, -12]], rim: [0xff5ad0, 2.6, [-18, 6, -24]], env: 1.5, room: 1, expo: 1.18, lift: [0.012, 0.0, 0.04], gain: [1.0, 1.0, 1.04], sat: 1.16, side: ["pad", "dice", "dicered", "keys", "mug", "pad"], ramp: ["#0d0a2a", "#ff4fd8"], trim: ["#ff3b6b", "#ffd23f", "#35f0a0", "#35b8ff", "#b14cff"], smoke: "#d9c8ff", grip: 5.5 },
  // the places past the desk, see derbyplaces.js
  { set: "core", key: [0xfff0cc, 6.4, [16, 26, -8]], rim: [0x8fe8ff, 1.2, [-14, 9, -28]], env: 0.68, room: 0.9, expo: 0.98, lift: [0, 0.004, 0.012], gain: [1.02, 1, 0.97], sat: 1.12, solid: ["rocks", "coral_a", "coral_c", "bones"], smash: ["keys2", "jelly"], roller: "melon", side: ["palm", "palm", "coral_a", "coral_b", "rocks", "palm", "bones"], ramp: ["#0c4a5c", "#7ff0e4"], trim: ["#ffd25a", "#3fe0d8", "#ff8a5a"], smoke: "#ecd6a4", grip: 5.2 },
  { set: "core", key: [0xfff0ea, 5.2, [-14, 28, -8]], rim: [0xff9ad0, 1.6, [16, 8, -26]], env: 0.6, room: 0.85, expo: 0.96, lift: [0.0, 0, 0.0], gain: [1.01, 1, 1], sat: 1.1, solid: ["drops", "lolly_a", "drops_b", "lolly_b"], smash: ["jelly", "egg"], roller: "melon", side: ["lolly_a", "lolly_b", "drops", "drops_b", "lolly_a", "gifts"], ramp: ["#5a1f3a", "#fff0f6"], trim: ["#ff4f8b", "#fff2dc", "#4fc3ff"], smoke: "#ffd3e4", grip: 5.5 },
  { set: "core", key: [0xffc88a, 7.2, [-12, 26, -6]], rim: [0x8fa8ff, 1.1, [16, 8, -24]], env: 1.5, room: 1, expo: 1.3, lift: [0.012, 0.004, 0], gain: [1.04, 1, 0.94], sat: 1.1, solid: ["book_a", "book_b", "candles", "lantern"], smash: ["domino", "keys"], roller: "dicered", side: ["book_a", "book_b", "candles", "book_b", "lantern", "book_a"], ramp: ["#241008", "#ffc76a"], trim: ["#ffb84a", "#fff0c8", "#ff7a3a"], smoke: "#c9a37a", grip: 5.6 },
  { set: "core", key: [0xb8f6ff, 4.2, [6, 30, -8]], rim: [0x7a6bff, 2.4, [-16, 8, -24]], env: 1.5, room: 1, expo: 1.2, lift: [0, 0.01, 0.03], gain: [0.98, 1.01, 1.03], sat: 1.14, solid: ["coral_a", "rocks", "coral_b", "coral_c"], smash: ["bug", "jelly"], roller: "steel", side: ["coral_a", "kelp", "coral_b", "kelp", "rocks", "coral_c", "bones"], ramp: ["#06283f", "#5ff0ff"], trim: ["#3ff0e0", "#6f9bff", "#ff7fd0"], smoke: "#9fe4e8", grip: 4.6 },
  { set: "core", key: [0xffc890, 6.4, [14, 22, -10]], rim: [0xff6a2a, 2.0, [-16, 7, -22]], env: 1.2, room: 1, expo: 1.18, lift: [0.014, 0.006, 0], gain: [1.03, 1, 0.95], sat: 1.1, solid: ["gears", "pipes", "rocks", "gears"], smash: ["bug", "keys2"], roller: "steel", side: ["gears", "pipes", "gears", "tower", "pipes"], ramp: ["#1c1410", "#ff9a3a"], trim: ["#ff8a2a", "#ffd24a", "#ff4a2a"], smoke: "#c99a70", grip: 5.4 },
  { set: "core", key: [0xfff2d6, 6.0, [12, 26, -10]], rim: [0x9fc4ff, 1.4, [-14, 9, -26]], env: 0.65, room: 0.9, expo: 0.98, lift: [0, 0.002, 0.012], gain: [1.01, 1, 1], sat: 1.1, solid: ["pillar", "cloudpuff", "cryst_b", "pillar"], smash: ["egg", "domino"], roller: "melon", side: ["cloudpuff", "pillar", "cloudpuff", "cryst_b", "cloudpuff"], ramp: ["#7a5a1e", "#fff2c8"], trim: ["#ffd97a", "#ffffff", "#8fc4ff"], smoke: "#ffffff", grip: 5.2 },
  { set: "core", key: [0xc9b0ff, 3.4, [-12, 26, -10]], rim: [0xff3fa8, 3.4, [16, 7, -24]], env: 1.9, room: 1, expo: 1.35, lift: [0.016, 0, 0.04], gain: [1.02, 1, 1.05], sat: 1.16, solid: ["cryst_a", "sign_b", "monolith", "sign_a"], smash: ["popup", "ghosty"], roller: "steel", side: ["sign_a", "sign_b", "monolith", "tower", "cryst_a", "sign_a"], ramp: ["#0c0620", "#ff4fd0"], trim: ["#ff3fa8", "#27e0ff", "#b8ff3a"], smoke: "#b89adf", grip: 5.5 }
];

export function labelSprite(text, color = "#ffffff") {
  const t = canvasTex(256, 64, g => { g.font = "800 34px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 8; g.strokeStyle = "rgba(10,14,26,.85)"; g.lineJoin = "round"; g.strokeText(text, 128, 34, 246); g.fillStyle = color; g.fillText(text, 128, 34, 246); }, false);
  const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(3.6, 0.9, 1); return s;
}

// ---- the course ----
const HALF = 9.6; // how far out you can drive
export function makeCourse(wi, len, road = len, look = wi) {
  const r = rng(4200 + wi * 97), L = LOOK[look], a = r() * 6, b = r() * 6, items = [], ramps = [], pads = [];
  const hills = [1, 0.8, 0.9, 1.1, 1, 0.8, 1.05, 0.75, 1.15, 0.9, 1.25, 0.85][look];
  // the plain ground, without ramps: rolling hills, with sides that curl up like a half pipe
  const H = (s, x) => {
    const k = smooth(18, 80, s) * (1 - smooth(road - 40, road + 5, s)), side = Math.max(0, Math.abs(x) - 5.5);
    return -0.035 * s + k * hills * (Math.sin(s / 17 + a) * 0.8 + Math.sin(s / 43 + b) * 2.1) + (side < 7 ? side * side * 0.055 : 2.695 + (side - 7) * 0.12);
  };
  const put = (type, s, x, more = {}) => items.push({ type, s, x, ...more });
  const coins = (s, x, n, dx = 0, up = 0) => { for (let i = 0; i < n; i++) put("coin", s + i * 2.2, Math.max(-8, Math.min(8, x + dx * i)), { y: up ? 0.8 + Math.sin((i + 0.5) / n * Math.PI) * up : 0.8 }); };
  const pick = l => l[Math.floor(r() * l.length)];
  let s = 34, last = "";
  coins(20, 0, 5);
  while (s < road - 25) {
    if (Math.abs(s - len) < 12) { s = len + 14; continue; } // nothing right under the finish gate
    const hard = Math.min(1, s / len * 0.8 + wi * 0.12); let k; do k = r(), k = k < 0.2 ? "ramp" : k < 0.36 ? "pad" : k < 0.6 ? "solid" : k < 0.8 ? "smash" : k < 0.9 && s > 90 ? "roll" : "coins"; while (k === last && k !== "solid");
    last = k; const x = (r() - 0.5) * 11;
    if (k === "ramp") { const w = 4.6, ln = 7, hh = 1.3 + r() * 0.8; ramps.push({ s0: s, s1: s + ln, x, w, h: hh }); coins(s + ln + 3, x, 6, 0, 3); if (r() < 0.5) put(pick(L.solid), s + ln + 9, x); s += 34; }
    else if (k === "pad") { pads.push({ s0: s, s1: s + 5, x, w: 3.4 }); coins(s + 8, x, 4, (r() - 0.5) * 0.9); s += 24; }
    else if (k === "solid") { const n = 1 + Math.floor(r() * (1.6 + hard * 1.8)); let px = -7 + r() * 3; for (let i = 0; i < n; i++) { put(pick(L.solid), s + r() * 5, px); px += 4.6 + r() * 2.4; if (px > 8) break; } coins(s, Math.max(-7, Math.min(7, px + 1)), 3); s += 19 - hard * 5; }
    else if (k === "smash") { const ty = pick(L.smash), n = 3 + Math.floor(r() * 4); if (r() < 0.5) for (let i = 0; i < n; i++) put(ty, s + i * 2.4, x + Math.sin(i) * 0.8); else for (let i = 0; i < n; i++) put(ty, s + (i % 2) * 1.6, Math.max(-8, Math.min(8, x + (i - n / 2) * 1.5))); s += 20; }
    else if (k === "roll") { put(L.roller, s, 0, { move: 6.2, speed: 0.7 + r() * 0.6 + hard * 0.4, ph: r() * 6 }); s += 20; }
    else { coins(s, x, 7, (r() - 0.5) * 1.2); s += 18; }
  }
  for (const q of [0.25, 0.5, 0.75]) put("gate", len * q, 0);
  // nothing to hit right where a gate is: you should get to enjoy it
  for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (it.type !== "coin" && it.type !== "gate" && !PROPS[it.type].smash && [0.25, 0.5, 0.75].some(q => Math.abs(it.s - len * q) < 15)) items.splice(i, 1); }
  items.sort((p, q) => p.s - q.s);
  const rampAt = (s0, x) => { for (const q of ramps) { if (q.s0 > s0) break; if (s0 <= q.s1 && Math.abs(x - q.x) < q.w / 2) return q.h * ((s0 - q.s0) / (q.s1 - q.s0)) ** 1.35; } return 0; };
  return { len, road, wi, L, H, items, ramps, pads, HALF, rampAt, ground: (s0, x) => H(s0, x) + rampAt(s0, x), padAt: (s0, x) => pads.find(q => s0 >= q.s0 && s0 <= q.s1 && Math.abs(x - q.x) < q.w / 2 + 0.4) };
}

// ---- drawing it, a stretch at a time ----
const CH = 40, WIDE = 36, LANE = 5.6, CAP = 72;
const tex = (w, hh, fn, repeat) => canvasTex(w, hh, fn, repeat);
export const chev = (a, b) => tex(128, 256, (g, w, hh) => { g.fillStyle = a; g.fillRect(0, 0, w, hh); g.fillStyle = b; for (let i = 0; i < 3; i++) { const y = i * 85.33 + 10; g.beginPath(); g.moveTo(16, y + 52); g.lineTo(64, y + 8); g.lineTo(112, y + 52); g.lineTo(112, y + 72); g.lineTo(64, y + 28); g.lineTo(16, y + 72); g.fill(); } }, true);
/** a glowing cord along a line on the ground, its color drifting from one shade to the next */
export function cord(pts, r, colors, glow = 1) {
  const N = 7, n = pts.length, P = new Float32Array(n * N * 3), Q = new Float32Array(n * N * 3), C = new Uint8Array(n * N * 4), O = new Uint8Array(n * N * 4), V = new Float32Array(n * N * 2).fill(2024 / 2048), I = [], c = new T.Color(), d = new T.Color(), L = colors.map(x => new T.Color(x));
  pts.forEach(([x, y, z, k], i) => { const q = (k ?? i / n) * L.length, a = Math.floor(q) % L.length; c.copy(L[a]).lerp(d.copy(L[(a + 1) % L.length]), q % 1).convertLinearToSRGB(); for (let j = 0; j < N; j++) { const t = j / N * 6.2832, o = i * N + j; P.set([x + Math.cos(t) * r, y + Math.sin(t) * r, z], o * 3); Q.set([Math.cos(t), Math.sin(t), 0], o * 3); C.set([c.r * 255, c.g * 255, c.b * 255, 255], o * 4); O.set([90, 0, glow * 255, 0], o * 4); if (i < n - 1) { const e = i * N + (j + 1) % N; I.push(o, e, o + N, e, e + N, o + N); } } });
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(Q, 3)); g.setAttribute("uv", new T.BufferAttribute(V, 2)); g.setAttribute("tint", new T.BufferAttribute(C, 4, true)); g.setAttribute("orm", new T.BufferAttribute(O, 4, true)); g.setIndex(I); return g;
}
export function buildWorld(scene, course, art, ground) {
  const { L, H, len } = course, root = new T.Group(); scene.add(root);
  const own = [], mine = x => { own.push(x); return x; };
  const padT = mine(chev("#04110e", "#46ffd0")), padM = mine(art.plain(new T.MeshStandardMaterial({ map: padT, emissive: 0xffffff, emissiveMap: padT, emissiveIntensity: 2.6, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -2 }), "pad"));
  const rampT = mine(chev(L.ramp[0], L.ramp[1])), rampM = mine(art.plain(new T.MeshPhysicalMaterial({ map: rampT, emissive: 0xffffff, emissiveMap: rampT, emissiveIntensity: 0.32, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.2, side: T.DoubleSide }), "ramp")), sideM = mine(art.plain(new T.MeshStandardMaterial({ color: 0x1a1c24, roughness: 0.5, side: T.DoubleSide }), "rs"));
  const lineM = mine(art.plain(new T.MeshStandardMaterial({ color: 0, emissive: 0x4dffe0, emissiveIntensity: 2.4, polygonOffset: true, polygonOffsetFactor: -3 }), "line"));
  const checkM = mine(art.plain(new T.MeshStandardMaterial({ map: mine(tex(256, 64, g => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? "#0c0e14" : "#ffffff"; g.fillRect(x * 16, y * 16, 16, 16); } }, false)), roughness: 0.7, side: T.DoubleSide }), "chk"));
  const blobM = mine(art.plain(new T.MeshStandardMaterial({ color: 0, roughness: 1, envMapIntensity: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, alphaMap: mine(tex(128, 128, g => { const b = g.createRadialGradient(64, 64, 14, 64, 64, 63); b.addColorStop(0, "#c8c8c8"); b.addColorStop(0.45, "#6a6a6a"); b.addColorStop(1, "#000000"); g.fillStyle = b; g.fillRect(0, 0, 128, 128); }, false)) }), "blob"));
  // one instanced mesh for each kind of thing, filled in every frame with whatever is close enough to see
  const kinds = new Map(), dummy = new T.Object3D(), nil = new T.Matrix4().makeScale(0, 0, 0);
  function kind(id) { let k = kinds.get(id); if (!k) { k = { n: 0, m: [0, 1].map(g => { const ge = art.geo(id, g); if (!ge) return null; const m = new T.InstancedMesh(ge, g ? art.glass() : art.toy(), CAP); m.frustumCulled = false; m.castShadow = !g; m.receiveShadow = !g; if (g) m.renderOrder = 2; root.add(m); return m; }) }; kinds.set(id, k); } return k; }
  const put = (id, x, y, z, ry = 0, sc = 1, rz = 0, rx = 0) => { const k = kind(id); if (k.n >= CAP) return; dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.setScalar(sc); dummy.updateMatrix(); for (const m of k.m) m?.setMatrixAt(k.n, dummy.matrix); k.n++; };
  const blobs = mine(new T.InstancedMesh(mine(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)), blobM, 150)); blobs.frustumCulled = false; root.add(blobs); let nb = 0;
  const under = (x, s, r) => { if (nb >= 150) return; dummy.position.set(x, H(s, x) + 0.05, -s); dummy.rotation.set(Math.atan2(H(s + 0.5, x) - H(s - 0.5, x), 1), 0, Math.atan2(H(s, x + 0.5) - H(s, x - 0.5), 1)); dummy.scale.set(r * 1.7, 1, r * 1.7); dummy.updateMatrix(); blobs.setMatrixAt(nb++, dummy.matrix); };
  const chunks = new Map();
  function strip(s0, s1, x, w, mat, lift, seg = 6) {
    const g = new T.PlaneGeometry(w, s1 - s0, 6, seg), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const px = x + P.getX(i), s = (s0 + s1) / 2 + P.getY(i); P.setXYZ(i, px, lift(s, px), -s); }
    g.computeVertexNormals(); return new T.Mesh(g, mat);
  }
  // the ground: smooth normals come from the hill itself, so stretches join without a seam
  function sheet(s0, x0, x1, nx, mat, uv, dy, shade) {
    const ns = 26, n = (nx + 1) * (ns + 1), P = new Float32Array(n * 3), N = new Float32Array(n * 3), V = new Float32Array(n * 2), S = new Float32Array(n), I = [], v = new T.Vector3();
    for (let j = 0, o = 0; j <= ns; j++) for (let i = 0; i <= nx; i++, o++) { const s = s0 + CH * j / ns, x = x0 + (x1 - x0) * i / nx, y = H(s, x) + dy; P.set([x, y, -s], o * 3); v.set(-(H(s, x + 0.2) - H(s, x - 0.2)) / 0.4, 1, (H(s + 0.2, x) - H(s - 0.2, x)) / 0.4).normalize(); N.set([v.x, v.y, v.z], o * 3); V.set(uv(x, s), o * 2); S[o] = shade(x); if (i < nx && j < ns) { const a = o, b = o + 1, c = o + nx + 1, d = c + 1; I.push(a, b, c, b, d, c); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("normal", new T.BufferAttribute(N, 3)); g.setAttribute("uv", new T.BufferAttribute(V, 2)); g.setAttribute("shade", new T.BufferAttribute(S, 1)); g.setIndex(I); const m = new T.Mesh(g, mat); m.receiveShadow = true; return m;
  }
  const sideShade = x => { const d = Math.abs(x) - LANE; return 1 - 0.62 * Math.exp(-d / 0.32) - 0.2 * Math.exp(-Math.abs(d - 5) / 3); };
  function build(n) {
    const g = new T.Group(), s0 = n * CH - 20, s1 = s0 + CH, geos = [], add = m => { geos.push(m.geometry); g.add(m); return m; };
    add(sheet(s0, -LANE, LANE, 16, ground.lane, (x, s) => [(x + LANE) / (LANE * 2), -s / (course.wi ? LANE * 2 : LANE * 4)], 0, x => 1 - 0.25 * Math.exp(-(LANE - Math.abs(x)) / 0.3)));
    for (const sd of [-1, 1]) { add(sheet(s0, sd < 0 ? -WIDE : LANE - 0.05, sd < 0 ? -LANE + 0.05 : WIDE, 26, ground.side, (x, s) => (course.wi ? [x / 12, -s / 12] : [x / 15, -s / 22]), -0.07, sideShade)); const p = []; for (let i = 0; i <= 40; i++) { const s = s0 + CH * i / 40; p.push([sd * (LANE + 0.02), H(s, sd * LANE) + 0.02, -s, (s / 34) % 1 + 1]); } add(new T.Mesh(cord(p, 0.085, L.trim, 0.75), art.toy())); }
    for (const q of course.pads) if (q.s0 >= s0 && q.s0 < s1) { add(strip(q.s0, q.s1, q.x, q.w, padM, (s, x) => H(s, x) + 0.06)); const p = [[-1, 0], [1, 0], [1, 1], [-1, 1], [-1, 0]].map(([a, b]) => { const x = q.x + a * q.w / 2, s = q.s0 + b * (q.s1 - q.s0); return [x, H(s, x) + 0.06, -s, 0]; }); for (let i = 0; i < 4; i++) add(new T.Mesh(cord([p[i], p[i + 1]], 0.07, ["#46ffd0"], 0.9), art.toy())); }
    for (const q of course.ramps) if (q.s0 >= s0 && q.s0 < s1) {
      const lift = (s, x) => H(s, x) + q.h * ((s - q.s0) / (q.s1 - q.s0)) ** 1.35 + 0.04, m = add(strip(q.s0, q.s1, q.x, q.w, rampM, lift, 12)); m.castShadow = m.receiveShadow = true;
      for (const sd of [-1, 1]) { const x = q.x + sd * q.w / 2, v = [], p = []; for (let i = 0; i <= 12; i++) { const a = q.s0 + (q.s1 - q.s0) * i / 12, b = q.s0 + (q.s1 - q.s0) * (i + 1) / 12; p.push([x, lift(a, x), -a, 0.2]); if (i < 12) v.push(x, H(a, x) - 0.2, -a, x, H(b, x) - 0.2, -b, x, lift(b, x), -b, x, H(a, x) - 0.2, -a, x, lift(b, x), -b, x, lift(a, x), -a); } const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.Float32BufferAttribute(v, 3)); sg.computeVertexNormals(); add(new T.Mesh(sg, sideM)).castShadow = true; add(new T.Mesh(cord(p, 0.09, [L.ramp[1]], 0.6), art.toy())); }
      const e = q.s1, back = []; for (let i = 0; i < 6; i++) { const a = q.x - q.w / 2 + q.w * i / 6, b = a + q.w / 6; back.push(a, H(e, a) - 0.2, -e, b, H(e, b) - 0.2, -e, b, lift(e, b), -e, a, H(e, a) - 0.2, -e, b, lift(e, b), -e, a, lift(e, a), -e); } const bg = new T.BufferGeometry(); bg.setAttribute("position", new T.Float32BufferAttribute(back, 3)); bg.computeVertexNormals(); add(new T.Mesh(bg, sideM)).castShadow = true;
    }
    for (const it of course.items) if (it.s >= s0 && it.s < s1) {
      if (it.type === "coin") { it.at = H(it.s, it.x) + it.y; continue; }
      if (it.type === "gate") { add(strip(it.s, it.s + 0.3, 0, 11.2, lineM, (s, x) => H(s, x) + 0.05, 1)); const p = []; for (let i = 0; i <= 24; i++) { const a = Math.PI * i / 24; p.push([Math.cos(a) * 6.2, H(it.s, 6.2) - 0.2 + Math.sin(a) * 6.6, -it.s, i / 24]); } add(new T.Mesh(cord(p, 0.12, ["#22b8ff", "#4dffe0", "#22b8ff"], 0.95), art.toy())); continue; }
      const p = PROPS[it.type]; it.r = p.r; it.h = p.h; it.smash = p.smash; it.colors = p.colors; it.ry ??= p.roll ? 0 : ((it.s * 7.13) % 1 - 0.5) * 1.2; it.rz = 0; it.on = true;
    }
    // the scenery up on the sides: the same things, but enormous
    const r = rng(n * 131 + course.wi * 7 + 3), big = []; for (let i = 0; i < 5; i++) { const sd = i % 2 ? 1 : -1, x = sd * (17 + r() * 13), s = s0 + (i + r()) * CH / 5, id = L.side[Math.floor(r() * L.side.length)]; big.push([id, x, H(s, x) - 0.12, -s, r() * 6.3, 2.2 + r() * 2.4]); }
    if (n % 3 === 1) { const sd = n % 2 ? 1 : -1, x = sd * 14.2, s = s0 + 22; big.push(["sign" + Math.floor(n / 3) % 5, x, H(s, x) - 0.1, -s, -sd * 0.55, 1.05]); }
    g.userData = { geos, big }; root.add(g); chunks.set(n, g);
  }
  { const gate = new T.Group(); for (const x of [-10.4, 10.4]) { const p = new T.Mesh(art.geo("sling0"), art.toy()); p.position.set(x, H(len, x) - 0.2, -len); p.scale.setScalar(2.5); p.castShadow = true; gate.add(p); } const bg = mine(new T.PlaneGeometry(20.6, 2.7, 40, 6)), P = bg.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin(P.getX(i) * 0.9) * 0.16 * (1.4 - P.getY(i))); bg.computeVertexNormals(); const ban = new T.Mesh(bg, checkM); ban.position.set(0, H(len, 0) + 7.4, -len); ban.castShadow = true; gate.add(ban); root.add(gate); }
  return {
    /** keeps the stretch around s built, and everything on it moving */
    update(s, t, far = 200) {
      const a = Math.max(0, Math.floor((s - 25 + 20) / CH)), b = Math.floor((s + far + 20) / CH);
      let built = 0; for (let n = a; n <= b; n++) if (!chunks.has(n) && built < 2) { build(n); built++; }
      for (const [n, g] of chunks) if (n < a - 1 || n > b + 1) { root.remove(g); for (const x of g.userData.geos) x.dispose(); chunks.delete(n); }
      padT.offset.y = 1 - (t * 1.6 % 1); for (const k of kinds.values()) k.n = 0; nb = 0;
      for (const g of chunks.values()) for (const q of g.userData.big) { if (-q[3] < s - 26) continue; put(...q); if (!q[0].startsWith("sign")) under(q[1], -q[3], (PROPS[q[0]]?.r ?? 1) * q[5]); }
      for (const it of course.items) {
        if (it.s < s - 25 || it.gone) continue; if (it.s > s + far) break;
        if (it.type === "coin") { if (it.at !== undefined) put("coin", it.px ?? it.x, it.py ?? it.at, -(it.ps ?? it.s), t * 3 + it.s * 0.3); continue; }
        if (it.type === "gate") { put("gem", 0, H(it.s, 0) + 4.4 + Math.sin(t * 2) * 0.15, -it.s, t * 1.6, 1.25); continue; }
        if (!it.on) continue; const p = PROPS[it.type]; if (it.move) { const x = Math.sin(t * it.speed + it.ph) * it.move; it.rz -= (x - it.x) / p.r; it.x = x; }
        const lift = p.roll ? p.roll : it.type === "dicered" && it.move ? 1.15 : 0; if (it.type === "dicered" && it.move) { const q = 1.15 * Math.SQRT2 * Math.abs(Math.sin((it.rz % (Math.PI / 2)) + Math.PI / 4)); put(it.type, it.x + Math.sin(it.rz) * 1.15, H(it.s, it.x) + 1.15 + Math.max(0, q - 1.15) - Math.cos(it.rz) * 1.15, -it.s, 0, 1, it.rz); } else put(it.type, it.x, H(it.s, it.x) + lift - 0.02, -it.s, p.spin ? t * 7 : it.ry, 1, p.roll ? it.rz : 0);
        under(it.x, it.s, p.r);
      }
      for (const k of kinds.values()) for (const m of k.m) if (m) { m.count = k.n; m.visible = k.n > 0; m.instanceMatrix.needsUpdate = true; } blobs.count = nb; blobs.instanceMatrix.needsUpdate = true;
    },
    /** puts back everything you broke or picked up */
    reset() { for (const it of course.items) { it.gone = it.passed = false; it.px = it.py = it.ps = undefined; } },
    destroy() { scene.remove(root); for (const g of chunks.values()) for (const x of g.userData.geos) x.dispose(); for (const k of kinds.values()) for (const m of k.m) m?.dispose(); for (const x of own) x.dispose(); chunks.clear(); kinds.clear(); }
  };
}
