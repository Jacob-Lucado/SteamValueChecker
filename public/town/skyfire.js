// Fireworks worth looking up for. Every spark is worked out on the graphics card, so a full sky costs next to nothing.
import * as T from "/activity/three-0.187-full.js";
import { sound } from "./kit.js";
const { sin, cos, random, floor, min, max, PI, hypot, sqrt } = Math, MAX = 42000, lin = c => new T.Color(c);

const VERT = `attribute vec3 aGo; attribute vec4 aHue; attribute vec4 aLife; uniform float uT; uniform float uPx; varying vec4 vC;
void main(){ float t = uT - aLife.x, L = aLife.y; if (t < 0. || t > L) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vC = vec4(0.); return; }
 float k = aLife.w, s = (1. - exp(-k * t)); vec3 p = position + aGo * s; float hold = max(0., t - 1.1); p.y -= aHue.w * (t * .35 + hold * hold * .9); p.x += sin(t * 2.3 + aLife.x * 40.) * hold * .25;
 float f = 1. - t / L, tw = t > L * .45 ? .55 + .45 * sin(uT * 34. + aLife.x * 977. + position.x * 3. + aGo.x * 9.) : 1.; vC = vec4(mix(aHue.rgb, vec3(1.), .55 * exp(-t * 7.)) * (1. + 2.4 * exp(-t * 5.)), pow(f, .75) * tw);
 vec4 m = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(aLife.z * uPx * (.45 + .55 * f) / max(1., -m.z), 1.2, 46.); }`;
const FRAG = `varying vec4 vC; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; float a = pow(1. - r, 2.2); gl_FragColor = vec4(vC.rgb * a * vC.a * 3.2 + vec3(1.) * pow(1. - r, 14.) * vC.a * 1.6, 1.); }`;

/** Points for a drawing or some words, about one unit tall, found by drawing it and seeing where the ink went. */
const seen = new Map();
function dots(key, w, h, draw, want) {
  if (seen.has(key)) return seen.get(key); const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = g.strokeStyle = "#fff"; g.lineCap = g.lineJoin = "round"; draw(g, w, h); const D = g.getImageData(0, 0, w, h).data, on = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (D[(y * w + x) * 4 + 3] > 120) on.push([x, y]);
  const gap = sqrt(on.length / want), took = new Map(), out = []; for (let i = on.length; i--;) { const j = floor(random() * (i + 1)); [on[i], on[j]] = [on[j], on[i]]; } const cell = max(1, gap); for (const [x, y] of on) { const a = floor(x / cell), b = floor(y / cell), k = a + b * 4096; if (took.has(k)) continue; took.set(k, 1); out.push([(x - w / 2) / h, (h / 2 - y) / h]); } if (seen.size > 60) seen.clear(); seen.set(key, out); return out;
}
const line = (g, w, pts) => { g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }, starPts = (n, r, q, cx, cy) => Array.from({ length: n * 2 + 1 }, (_, i) => { const a = i / (n * 2) * PI * 2 - PI / 2, d = i % 2 ? q : r; return [cx + cos(a) * d, cy + sin(a) * d]; });
const DRAW = {
  heart: [g => { g.lineWidth = 9; g.beginPath(); for (let i = 0; i <= 80; i++) { const t = i / 80 * PI * 2, x = 100 + 5.4 * 16 * sin(t) ** 3, y = 92 - 5.4 * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }, 210],
  star: [g => line(g, 9, starPts(5, 92, 38, 100, 106)), 210],
  smile: [g => { g.lineWidth = 8; g.beginPath(); g.arc(100, 100, 88, 0, 7); g.stroke(); g.beginPath(); g.arc(100, 104, 52, 0.25, PI - 0.25); g.stroke(); for (const x of [68, 132]) { g.beginPath(); g.arc(x, 76, 11, 0, 7); g.fill(); } }, 270],
  cat: [g => { line(g, 8, [[34, 96], [30, 22], [72, 48], [128, 48], [170, 22], [166, 96]]); g.lineWidth = 8; g.beginPath(); g.ellipse(100, 112, 70, 64, 0, -0.25, PI + 0.25); g.stroke(); for (const x of [72, 128]) { g.beginPath(); g.arc(x, 100, 10, 0, 7); g.fill(); } line(g, 6, [[88, 132], [100, 140], [112, 132]]); for (const [a, b] of [[[52, 122], [4, 112]], [[52, 134], [6, 142]], [[148, 122], [196, 112]], [[148, 134], [194, 142]]]) line(g, 5, [a, b]); }, 300],
  crown: [g => { line(g, 9, [[24, 160], [16, 56], [62, 104], [100, 34], [138, 104], [184, 56], [176, 160], [24, 160]]); for (const [x, y] of [[16, 44], [100, 22], [184, 44]]) { g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); } }, 260],
  spiral: [g => { g.lineWidth = 8; g.beginPath(); for (let i = 0; i <= 160; i++) { const a = i / 160 * PI * 6, r = 6 + i / 160 * 86, x = 100 + cos(a) * r, y = 100 + sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }, 280]
};
export function pointsOf(k, words) {
  if (k === "words" || k === "year") { const t = k === "year" ? "2027" : words; return dots("w" + t, 70 + t.length * 132, 200, (g, w, h) => { g.font = "400 168px 'Lilita One', Arial, sans-serif"; g.letterSpacing = "20px"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 6; g.strokeText(t, w / 2 + 10, h / 2 + 8, w - 30); }, 95 * max(3, t.length)); }
  const [draw, n] = DRAW[k]; return dots(k, 200, 200, draw, n);
}

export function makeSkyfire({ scene, cam }) {
  const G = new T.BufferGeometry(), F = n => { const a = new T.BufferAttribute(new Float32Array(MAX * n), n); a.setUsage(T.DynamicDrawUsage); return a; }, at = F(3), go = F(3), hue = F(4), life = F(4); G.setAttribute("position", at); G.setAttribute("aGo", go); G.setAttribute("aHue", hue); G.setAttribute("aLife", life); life.array.fill(-99);
  const mat = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uT: { value: 0 }, uPx: { value: 900 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }), pts = new T.Points(G, mat); pts.frustumCulled = false; pts.renderOrder = 9; pts.visible = false; scene.add(pts);
  const light = new T.PointLight("#ffffff", 0, 300, 1.35); scene.add(light); let glow = 0, head = 0, now = 0, until = 0, lo = MAX, hi = 0; const jobs = [];
  function spark(p, v, c, k, { l = 2.6, s = 1.6, drag = 2.6, g = 1, wait = 0 } = {}) { const i = head; head = (head + 1) % MAX; at.setXYZ(i, p.x, p.y, p.z); go.setXYZ(i, v.x, v.y, v.z); hue.setXYZW(i, c.r * k, c.g * k, c.b * k, g); life.setXYZW(i, now + wait, l, s, drag); lo = min(lo, i); hi = max(hi, i); until = max(until, now + wait + l); }
  const v = new T.Vector3(), R = new T.Vector3(), U = new T.Vector3(0, 1, 0);
  /** Opens a firework at p. Shapes face whoever is looking. */
  function open(p, k, { c = "#ffcf4a", c2 = "#ffffff", size = 1, words = "" } = {}) {
    const A = lin(c), B = lin(c2), far = cam.position.distanceTo(p); light.color.set(c); light.position.copy(p); glow = min(10000, glow * 0.6 + 7000 * size); for (let i = 0; i < 14; i++) spark(p, v.set((random() - 0.5) * 2, (random() - 0.5) * 2, (random() - 0.5) * 2), B, 2, { l: 0.4, s: 24 * size, drag: 9, g: 0 });
    if (k !== "burst") {
      const L = pointsOf(k, words), tall = (k === "words" || k === "year" ? 15 : 26) * size; R.set(cam.position.z - p.z, 0, -(cam.position.x - p.x)).normalize(); for (const [x, y] of L) for (let j = 0; j < 2; j++) { v.copy(R).multiplyScalar(x * tall).addScaledVector(U, y * tall); v.x += (random() - 0.5) * 0.5; v.y += (random() - 0.5) * 0.5; v.z += (random() - 0.5) * 0.5; spark(p, v, j ? B : A, j ? 0.8 : 1.5, { l: 3.6 + random() * 1.1, s: (j ? 0.7 : 1.25) * size, drag: 3.4, g: 0.55, wait: j * 0.05 }); }
    } else { // a round one: a ring, a willow, two shells in one, or a palm
      const kind = floor(random() * 5), n = floor(300 * size); for (let i = 0; i < n; i++) { const u = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, s = sqrt(1 - u * u), inner = kind === 1 && i % 3 === 0, r = (kind === 0 ? 24 + random() * 3 : inner ? 11 : kind === 2 ? 15 + random() * 13 : 21 + random() * 2.5) * size; v.set(cos(a) * s, u, sin(a) * s); if (kind === 3) { v.y *= 0.16; v.normalize(); } if (kind === 4) { const q = floor(random() * 9) / 9 * 6.283; v.set(cos(q) * 0.8, 0.45 + random() * 0.12, sin(q) * 0.8).normalize(); } v.multiplyScalar(kind === 4 ? r * (0.25 + random() * 0.95) : r); const willow = kind === 2; const tails = willow || kind === 4 ? 6 : 4, l = (willow ? 4 : 2.5) + random() * 0.8, C = inner ? B : A; for (let j = 0; j < tails; j++) spark(p, v, j ? C : i % 5 ? C : B, j ? 0.95 - j * 0.12 : 2, { l: l - j * 0.05, s: (j ? 1.7 - j * 0.16 : 2.7) * size, drag: willow ? 1.7 : 2.6, g: willow ? 2.1 : 1.1, wait: j * (willow ? 0.075 : 0.05) }); }
      if (random() < 0.45) setTimeout(() => { for (let i = 0; i < 70; i++) { v.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(44 * size); spark(p.clone().addScaledVector(v, 0.6), v.set(0, 0, 0), B, 2.4, { l: 0.25 + random() * 0.4, s: 2, g: 0, wait: random() * 0.9 }); } }, 900);
    }
    sound.play(random() < 0.5 ? "explosion_medium" : "explosion_large", min(0.75, 0.5 * size), { at: p, far: 420, rate: (1.25 + random() * 0.4) / max(1, size) }); void far;
  }
  /** Sends one up from the ground. */
  function send(from, top, k, o = {}) { const y0 = from.y; sound.play("whoosh_1", 0.35, { at: from, far: 240, rate: 0.75 + random() * 0.4 }); let t = 0; const c = lin("#ffd9a0"), L = 1 + random() * 0.25, p = from.clone(); jobs.push(dt => { t += dt; const q = min(1, t / L), e = 1 - (1 - q) ** 2; p.set(from.x + (top.x - from.x) * e, y0 + (top.y - y0) * e, from.z + (top.z - from.z) * e); for (let i = 0; i < 3; i++) spark(p, v.set((random() - 0.5) * 0.8, -1.5 - random() * 2, (random() - 0.5) * 0.8), c, 1.6, { l: 0.6 + random() * 0.5, s: 1.1, drag: 3, g: 2 }); if (q < 1) return false; open(p.clone(), k, o); return true; }); }
  return {
    open, send, get busy() { return until > now; },
    step(dt) {
      now += dt; for (let i = jobs.length; i--;) if (jobs[i](dt)) jobs.splice(i, 1); glow *= Math.exp(-dt * 1.7); light.intensity += (glow - light.intensity) * (1 - Math.exp(-dt * 14)); pts.visible = until > now; mat.uniforms.uT.value = now; mat.uniforms.uPx.value = innerHeight * min(2, devicePixelRatio || 1) * 0.42; if (hi >= lo && lo < MAX) { for (const a of [at, go, hue, life]) { a.addUpdateRange(lo * a.itemSize, (hi - lo + 1) * a.itemSize); a.needsUpdate = true; } lo = MAX; hi = 0; } void hypot;
    }
  };
}
