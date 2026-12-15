// Hometown's look: hand-painted block textures, the sky and its day/night cycle, wind for grass and leaves,
// and the finishing pass (bloom so lamps glow, ambient occlusion so corners and contact points read).
import * as T from "/activity/three-0.187-full.js";
import { EffectComposer } from "./fx/EffectComposer.js";
import { RenderPass } from "./fx/RenderPass.js";
import { UnrealBloomPass } from "./fx/UnrealBloomPass.js";
import { GTAOPass } from "./fx/GTAOPass.js";
import { OutputPass } from "./fx/OutputPass.js";

// ---------- little helpers ----------
export function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
const h3 = (x, y, z) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function pad(n) { const c = document.createElement("canvas"); c.width = c.height = n; return [c, c.getContext("2d")]; }
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), k = v => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${k(n >> 16)},${k((n >> 8) & 255)},${k(n & 255)})`;
}
export function texture(c, { repeat = false, nearest = true } = {}) {
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  if (nearest) t.magFilter = T.NearestFilter;
  t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
function speckle(x, n, colors, count, r, size = 1) { for (let i = 0; i < count; i++) { x.fillStyle = colors[Math.floor(r() * colors.length)]; const s = size + Math.floor(r() * size); x.fillRect(Math.floor(r() * n), Math.floor(r() * n), s, s); } }
function bevel(x, n, light = 0.22, dark = 0.28) {
  x.fillStyle = `rgba(255,255,255,${light})`; x.fillRect(0, 0, n, 1); x.fillRect(0, 0, 1, n);
  x.fillStyle = `rgba(0,0,0,${dark})`; x.fillRect(0, n - 1, n, 1); x.fillRect(n - 1, 0, 1, n);
  x.fillStyle = `rgba(0,0,0,${dark * 0.4})`; x.fillRect(1, n - 2, n - 2, 1); x.fillRect(n - 2, 1, 1, n - 2);
}

// ---------- block faces (32 px pixel art) ----------
const N = 32;
function dirtFace(x, r) { x.fillStyle = "#8a5a36"; x.fillRect(0, 0, N, N); speckle(x, N, ["#6f4529", "#9c6a42", "#7d5030", "#a8784e"], 160, r, 1); speckle(x, N, ["#8f8a84", "#6b6560"], 10, r, 1); }
function grassTop(x, r, base = "#5aa83a") { x.fillStyle = base; x.fillRect(0, 0, N, N); speckle(x, N, ["#4f9a33", "#69b847", "#7cc456", "#478f2e", "#5fae3d"], 260, r, 1); speckle(x, N, ["#8fd065"], 18, r, 1); }
function capSide(x, r, top, edge) { // dirt with a grass (or snow) fringe hanging over the top
  dirtFace(x, r);
  for (let i = 0; i < N; i++) { const hgt = 4 + Math.floor(r() * 4); x.fillStyle = top[Math.floor(r() * top.length)]; x.fillRect(i, 0, 1, hgt); x.fillStyle = edge; x.fillRect(i, hgt, 1, 1); }
}
function paintFace(id, face, r) {
  const [c, x] = pad(N);
  const B = { 12: "#f2f2f2", 13: "#2b2d33", 14: "#e5484d", 15: "#f38b3c", 16: "#f5d547", 17: "#8bd346", 18: "#2fb5a6", 19: "#3d7be0", 20: "#8c5ad8", 21: "#f08cc0" };
  switch (id) {
    case 1: if (face === "top") grassTop(x, r); else if (face === "side") capSide(x, r, ["#5aa83a", "#4f9a33", "#69b847"], "#3d7a28"); else dirtFace(x, r); break;
    case 2: dirtFace(x, r); break;
    case 3: x.fillStyle = "#9aa3ad"; x.fillRect(0, 0, N, N); speckle(x, N, ["#8a939d", "#aab3bd", "#939ca6", "#b4bcc5"], 70, r, 2);
      x.strokeStyle = "rgba(60,66,74,.45)"; x.lineWidth = 1; for (let k = 0; k < 3; k++) { x.beginPath(); let px = r() * N, py = r() * N; x.moveTo(px, py); for (let s = 0; s < 4; s++) { px += (r() - 0.5) * 9; py += (r() - 0.3) * 7; x.lineTo(px, py); } x.stroke(); } break;
    case 4: x.fillStyle = "#555c64"; x.fillRect(0, 0, N, N);
      for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) { const ox = gx * 8 + (gy % 2) * 4 - 2 + Math.floor(r() * 2), oy = gy * 8 + Math.floor(r() * 2), w = 7 + Math.floor(r() * 2), hh = 6 + Math.floor(r() * 2), g = 0.85 + r() * 0.3;
        for (const dx of [0, N, -N]) { x.fillStyle = shade("#8a929b", g); x.beginPath(); x.roundRect(ox + dx, oy, w, hh, 2); x.fill(); x.fillStyle = "rgba(255,255,255,.18)"; x.fillRect(ox + dx + 1, oy, w - 2, 1); x.fillStyle = "rgba(0,0,0,.2)"; x.fillRect(ox + dx + 1, oy + hh - 1, w - 2, 1); } } break;
    case 5: x.fillStyle = "#cbbfae"; x.fillRect(0, 0, N, N);
      for (let row = 0; row < 4; row++) for (let b = -1; b < 3; b++) { const ox = b * 16 + (row % 2) * 8, g = 0.85 + r() * 0.28; x.fillStyle = shade("#b5523b", g); x.fillRect(ox + 1, row * 8 + 1, 15, 7); x.fillStyle = "rgba(255,255,255,.12)"; x.fillRect(ox + 1, row * 8 + 1, 15, 1); x.fillStyle = "rgba(0,0,0,.15)"; x.fillRect(ox + 1, row * 8 + 7, 15, 1); }
      speckle(x, N, ["rgba(0,0,0,.12)", "rgba(255,255,255,.08)"], 60, r, 1); break;
    case 6: for (let b = 0; b < 4; b++) { const g = 0.9 + r() * 0.18; x.fillStyle = shade("#c8935a", g); x.fillRect(0, b * 8, N, 8); for (let k = 0; k < 4; k++) { x.fillStyle = shade("#a8763f", g); x.fillRect(Math.floor(r() * N), b * 8 + 1 + Math.floor(r() * 6), 4 + Math.floor(r() * 9), 1); } x.fillStyle = "#7a5232"; x.fillRect(0, b * 8 + 7, N, 1); x.fillStyle = "#6b4528"; const seam = Math.floor(r() * 24) + 4; x.fillRect(seam, b * 8, 1, 7); x.fillStyle = "#5a3a22"; x.fillRect(2, b * 8 + 3, 1, 1); x.fillRect(N - 3, b * 8 + 3, 1, 1); } break;
    case 7: if (face === "top" || face === "bottom") { x.fillStyle = "#6e4a2c"; x.fillRect(0, 0, N, N); x.fillStyle = "#c8a06a"; x.beginPath(); x.arc(16, 16, 13, 0, 7); x.fill(); x.strokeStyle = "#9a7448"; x.lineWidth = 1; for (const rr of [10, 7, 4]) { x.beginPath(); x.arc(16 + r() - 0.5, 16 + r() - 0.5, rr, 0, 7); x.stroke(); } x.fillStyle = "#8a6440"; x.fillRect(15, 15, 2, 2); }
      else { x.fillStyle = "#7a5232"; x.fillRect(0, 0, N, N); for (let i = 0; i < N; i += 2) { x.fillStyle = r() < 0.5 ? "#5e3d24" : "#8a6040"; x.fillRect(i, 0, 1, N); } for (let k = 0; k < 8; k++) { x.fillStyle = "#4e321d"; x.fillRect(Math.floor(r() * N), Math.floor(r() * N), 1, 3 + Math.floor(r() * 5)); } } break;
    case 8: x.clearRect(0, 0, N, N); for (let i = 0; i < 520; i++) { const px = Math.floor(r() * N), py = Math.floor(r() * N), s = 1 + Math.floor(r() * 3); x.fillStyle = ["#3f9a45", "#2f7d37", "#4fae52", "#5cbf5a", "#28703a"][Math.floor(r() * 5)]; x.fillRect(px, py, s, s); } break;
    case 9: x.fillStyle = "#e8d39a"; x.fillRect(0, 0, N, N); speckle(x, N, ["#d9c287", "#f2e0ad", "#cfb77a", "#f6e9c2"], 220, r, 1); break;
    case 10: if (face === "top") { x.fillStyle = "#f4f8ff"; x.fillRect(0, 0, N, N); speckle(x, N, ["#e3ecf8", "#ffffff", "#d8e4f4"], 120, r, 1); } else if (face === "side") capSide(x, r, ["#f4f8ff", "#e8f0fb"], "#c9d6e6"); else dirtFace(x, r); break;
    case 11: x.clearRect(0, 0, N, N); x.fillStyle = "rgba(190,233,255,.22)"; x.fillRect(0, 0, N, N); x.strokeStyle = "rgba(255,255,255,.95)"; x.lineWidth = 2; x.strokeRect(1, 1, N - 2, N - 2);
      x.fillStyle = "rgba(255,255,255,.55)"; for (let k = 0; k < 5; k++) x.fillRect(6 + k, 20 - k, 2, 1); for (let k = 0; k < 3; k++) x.fillRect(18 + k, 10 - k, 2, 1); break;
    case 22: x.fillStyle = "#f0bf3a"; x.fillRect(0, 0, N, N); x.fillStyle = "#f8d66a"; x.fillRect(2, 2, N - 4, 3); x.fillStyle = "#d9a21f"; x.fillRect(2, N - 6, N - 4, 3); speckle(x, N, ["#ffe28a", "#e0aa28"], 30, r, 1); bevel(x, N, 0.45, 0.35); break;
    default: { const base = B[id] ?? "#cccccc"; x.fillStyle = base; x.fillRect(0, 0, N, N); for (let yy = 0; yy < N; yy += 2) { x.fillStyle = yy % 4 ? "rgba(255,255,255,.04)" : "rgba(0,0,0,.05)"; x.fillRect(0, yy, N, 1); } speckle(x, N, ["rgba(0,0,0,.07)", "rgba(255,255,255,.07)"], 90, r, 1); }
  }
  if (id !== 8 && id !== 11 && id !== 22) bevel(x, N);
  return c;
}
/** Materials for one block type, in BoxGeometry face order: +x, -x, +y, -y, +z, -z. */
export function blockMaterials(id) {
  const r = rng(id * 977 + 13), mk = c => texture(c);
  const top = mk(paintFace(id, "top", r)), side = mk(paintFace(id, "side", r)), bottom = mk(paintFace(id, "bottom", r));
  const o = { roughness: 0.85 };
  if (id === 8) Object.assign(o, { alphaTest: 0.45, side: T.DoubleSide, roughness: 0.9 });
  if (id === 11) Object.assign(o, { transparent: true, depthWrite: false, roughness: 0.08, metalness: 0.1 });
  if (id === 22) Object.assign(o, { metalness: 0.65, roughness: 0.28, emissive: 0x4a3200, emissiveIntensity: 0.35 });
  if (id === 10) o.roughness = 1;
  const m = map => new T.MeshStandardMaterial({ map, ...o });
  const S = m(side), Tp = m(top), Bt = m(bottom);
  return [S, S, Tp, Bt, S, S];
}

/** Player-built blocks, one instanced mesh per block type so each keeps its own texture. */
export function createBlocks(scene) {
  const geo = new T.BoxGeometry(1, 1, 1), layers = [], where = new Map(), M = new T.Matrix4(), C = new T.Color();
  function make(L, b, cap) {
    const m = new T.InstancedMesh(geo, L.mats, cap); m.castShadow = b !== 11; m.receiveShadow = true; m.userData.noAO = b === 11 || b === 8; m.frustumCulled = false; m.userData.b = b;
    if (L.mesh) { for (let i = 0; i < L.mesh.count; i++) { L.mesh.getMatrixAt(i, M); m.setMatrixAt(i, M); L.mesh.getColorAt(i, C); m.setColorAt(i, C); } m.count = L.mesh.count; scene.remove(L.mesh); L.mesh.dispose(); }
    else { m.setColorAt(0, C.setRGB(1, 1, 1)); m.count = 0; }
    L.mesh = m; L.cap = cap; scene.add(m);
  }
  const layer = b => { let L = layers[b]; if (!L) { L = layers[b] = { mats: blockMaterials(b), keys: [], mesh: null, cap: 0 }; make(L, b, 256); } return L; };
  const dirty = L => { L.mesh.instanceMatrix.needsUpdate = true; if (L.mesh.instanceColor) L.mesh.instanceColor.needsUpdate = true; L.mesh.boundingSphere = null; L.mesh.boundingBox = null; };
  function remove(k) {
    const w = where.get(k); if (!w) return;
    const L = layers[w.b], last = L.mesh.count - 1;
    if (w.i !== last) { L.mesh.getMatrixAt(last, M); L.mesh.setMatrixAt(w.i, M); L.mesh.getColorAt(last, C); L.mesh.setColorAt(w.i, C); const lk = L.keys[last]; L.keys[w.i] = lk; where.get(lk).i = w.i; }
    L.keys.pop(); L.mesh.count--; where.delete(k); dirty(L);
  }
  function set(x, y, z, b) {
    const k = `${x},${y},${z}`, w = where.get(k);
    if (w && w.b === b) return;
    if (w) remove(k);
    if (!b) return;
    const L = layer(b); if (L.mesh.count >= L.cap) make(L, b, L.cap * 2);
    const i = L.mesh.count++, j = 0.9 + h3(x, y, z) * 0.13;
    M.makeTranslation(x + 0.5, y + 0.5, z + 0.5); L.mesh.setMatrixAt(i, M); L.mesh.setColorAt(i, C.setRGB(j, j, j));
    L.keys[i] = k; where.set(k, { b, i }); dirty(L);
  }
  function raycast(ray) {
    const meshes = layers.filter(L => L && L.mesh.count).map(L => L.mesh);
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit ? { key: layers[hit.object.userData.b].keys[hit.instanceId], normal: hit.face.normal, distance: hit.distance } : null;
  }
  return { set, has: k => where.has(k), raycast };
}

// ---------- ground and building textures ----------
export function groundTextures() {
  const r = rng(4242);
  const grass = (() => { const n = 128, [c, x] = pad(n); x.fillStyle = "#5aa53e"; x.fillRect(0, 0, n, n);
    for (let i = 0; i < 40; i++) { x.fillStyle = ["rgba(80,150,50,.35)", "rgba(110,180,70,.3)", "rgba(60,130,45,.3)"][i % 3]; x.beginPath(); x.arc(r() * n, r() * n, 6 + r() * 14, 0, 7); x.fill(); }
    for (let i = 0; i < 1400; i++) { const px = r() * n, py = r() * n, hgt = 2 + r() * 4; x.strokeStyle = ["#4c9632", "#6cbc4a", "#7fcb58", "#3f8a2c", "#5fb041"][Math.floor(r() * 5)]; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 2, py - hgt); x.stroke(); }
    return texture(c, { repeat: true, nearest: false }); })();
  const cobble = (() => { const n = 128, [c, x] = pad(n); x.fillStyle = "#6c6f73"; x.fillRect(0, 0, n, n);
    for (let gy = 0; gy < 8; gy++) for (let gx = -1; gx < 9; gx++) { const ox = gx * 16 + (gy % 2) * 8 + (r() - 0.5) * 3, oy = gy * 16 + (r() - 0.5) * 2, g = 0.8 + r() * 0.3, tint = r() < 0.5 ? "#b9b4aa" : "#aeb3b8";
      for (const dy of [0, n, -n]) for (const dx of [0, n, -n]) { x.fillStyle = shade(tint, g); x.beginPath(); x.roundRect(ox + dx + 1, oy + dy + 1, 14, 14, 5); x.fill(); x.fillStyle = "rgba(255,255,255,.16)"; x.fillRect(ox + dx + 4, oy + dy + 2, 8, 2); x.fillStyle = "rgba(0,0,0,.14)"; x.fillRect(ox + dx + 3, oy + dy + 13, 10, 1); } }
    return texture(c, { repeat: true, nearest: false }); })();
  const dirt = (() => { const n = 64, [c, x] = pad(n); x.fillStyle = "#86583a"; x.fillRect(0, 0, n, n); speckle(x, n, ["#6f4529", "#9c6a42", "#7d5030", "#a8784e", "#5e3b24"], 700, r, 1); speckle(x, n, ["#8f8a84"], 30, r, 2); return texture(c, { repeat: true }); })();
  const turf = (() => { const n = 32, [c, x] = pad(n); grassTop(x, r, "#62b042"); return texture(c, { repeat: true }); })();
  const plaster = (() => { const n = 64, [c, x] = pad(n); x.fillStyle = "#e9e4da"; x.fillRect(0, 0, n, n); speckle(x, n, ["#ddd7cb", "#f3efe7", "#d6cfc2"], 500, r, 1); return texture(c, { repeat: true, nearest: false }); })();
  const brick = (() => { const c = paintFace(5, "side", r); return texture(c, { repeat: true }); })();
  const shingle = (() => { const n = 64, [c, x] = pad(n); x.fillStyle = "#3d434c"; x.fillRect(0, 0, n, n);
    for (let row = 0; row < 8; row++) for (let b = -1; b < 9; b++) { const ox = b * 8 + (row % 2) * 4, g = 0.85 + r() * 0.3; x.fillStyle = shade("#5a6370", g); x.beginPath(); x.roundRect(ox + 0.5, row * 8, 7, 7.5, [0, 0, 3, 3]); x.fill(); x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(ox, row * 8 + 7, 8, 1); }
    return texture(c, { repeat: true }); })();
  const planks = texture(paintFace(6, "side", r), { repeat: true });
  return { grass, cobble, dirt, turf, plaster, brick, shingle, planks };
}

/** Maps a material's texture from world position (top faces use x/z, walls use x/y or z/y), so any size of box tiles evenly. */
export function worldUV(mat, scale = 1) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uWScale = { value: scale };
    sh.vertexShader = "varying vec3 vWPos;\nvarying vec3 vWNorm;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec4 wuvP = vec4(transformed, 1.0);
      vec3 wuvN = objectNormal;
      #ifdef USE_INSTANCING
        wuvP = instanceMatrix * wuvP; wuvN = mat3(instanceMatrix) * wuvN;
      #endif
      vWPos = (modelMatrix * wuvP).xyz; vWNorm = normalize(mat3(modelMatrix) * wuvN);`);
    sh.fragmentShader = "uniform float uWScale;\nvarying vec3 vWPos;\nvarying vec3 vWNorm;\n" + sh.fragmentShader.replace("#include <map_fragment>", `
      vec3 wuvA = abs(vWNorm);
      vec2 wuv = wuvA.y > max(wuvA.x, wuvA.z) ? vWPos.xz : (wuvA.x > wuvA.z ? vec2(vWPos.z, vWPos.y) : vWPos.xy);
      diffuseColor *= texture2D(map, wuv * uWScale);`);
  };
  mat.customProgramCacheKey = () => "wuv" + scale;
  return mat;
}

// ---------- wind: grass, leaves and flags move a little ----------
export const wind = { value: 0 };
export function windy(mat, amp = 0.15, from = 0) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = wind; sh.uniforms.uAmp = { value: amp }; sh.uniforms.uFrom = { value: from };
    sh.vertexShader = "uniform float uTime;\nuniform float uAmp;\nuniform float uFrom;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec4 wdP = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wdP = instanceMatrix * wdP;
      #endif
      wdP = modelMatrix * wdP;
      float wdH = max(wdP.y - uFrom, 0.0);
      float wdS = (sin(uTime * 1.6 + wdP.x * 0.31 + wdP.z * 0.23) + 0.45 * sin(uTime * 3.3 + wdP.x * 0.9)) * uAmp * wdH;
      transformed.x += wdS; transformed.z += wdS * 0.55;`);
  };
  mat.customProgramCacheKey = () => "wind" + amp + ":" + from;
  return mat;
}

// ---------- sky ----------
function makeSky(scene) {
  const u = { top: { value: new T.Color() }, hor: { value: new T.Color() }, low: { value: new T.Color(0x9fb0a0) }, sunDir: { value: new T.Vector3(0, 1, 0) }, sunCol: { value: new T.Color() }, disc: { value: 1 } };
  const mat = new T.ShaderMaterial({ uniforms: u, side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }",
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 low; uniform vec3 sunDir; uniform vec3 sunCol; uniform float disc; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float h = d.y;
        vec3 c = mix(hor, top, pow(clamp(h, 0.0, 1.0), 0.55));
        c = mix(c, hor * 0.92, smoothstep(0.0, -0.25, h));
        float s = max(dot(d, normalize(sunDir)), 0.0);
        c += sunCol * (pow(s, 2200.0) * 9.0 * disc + pow(s, 40.0) * 0.25 + pow(s, 6.0) * 0.12);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const dome = new T.Mesh(new T.SphereGeometry(450, 32, 16), mat); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
  const r = rng(77), pos = [];
  for (let i = 0; i < 1400; i++) { const a = r() * Math.PI * 2, y = 0.08 + r() * 0.92, rad = Math.sqrt(1 - y * y); pos.push(Math.cos(a) * rad * 420, y * 420, Math.sin(a) * rad * 420); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  const stars = new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); stars.frustumCulled = false; scene.add(stars);
  return { u, dome, stars };
}

// ---------- the day/night cycle ----------
const NIGHT = { top: 0x070d22, hor: 0x1b2852, sun: 0x8fa6ff, sunI: 0.42, hs: 0x3a4f86, hg: 0x161e26, hi: 0.6, fog: 0x141d3a, exp: 1.08, lamps: 1, stars: 1, bloom: 0.95 };
const DAY = { top: 0x2a7fe0, hor: 0xcfeeff, sun: 0xfff3dc, sunI: 2.7, hs: 0xe4f2ff, hg: 0x6b8f55, hi: 1.05, fog: 0xcfe7ff, exp: 1.0, lamps: 0, stars: 0, bloom: 0.22 };
const KEYS = [
  [0, NIGHT], [5, NIGHT],
  [6.5, { top: 0x3e5f9e, hor: 0xffa47a, sun: 0xffb07a, sunI: 1.3, hs: 0x9fb4d8, hg: 0x4a5a44, hi: 0.8, fog: 0xe9b49a, exp: 1.0, lamps: 0.3, stars: 0.1, bloom: 0.5 }],
  [8.5, DAY], [16.5, DAY],
  [18.5, { top: 0x456fc0, hor: 0xffbe85, sun: 0xffaf68, sunI: 2.0, hs: 0xc8c6e0, hg: 0x5c6b48, hi: 0.85, fog: 0xf2c3a0, exp: 1.0, lamps: 0.2, stars: 0, bloom: 0.4 }],
  [19.8, { top: 0x1e2a5e, hor: 0xe2795f, sun: 0xff8a5c, sunI: 0.7, hs: 0x5a5f99, hg: 0x262a33, hi: 0.6, fog: 0x4e3f5e, exp: 1.05, lamps: 0.9, stars: 0.4, bloom: 0.8 }],
  [21, NIGHT], [24, NIGHT]
];
export const TIMES = [["auto", "🕒 Auto"], [12, "☀️ Day"], [18.6, "🌇 Sunset"], [23, "🌙 Night"]];

export function makeAtmosphere(scene, renderer, W) {
  const sky = makeSky(scene);
  const hemi = W.hemi, sun = W.sun, cA = new T.Color(), cB = new T.Color();
  const pool = []; for (let i = 0; i < 6; i++) { const p = new T.PointLight(0xffc77a, 0, 16, 1.6); scene.add(p); pool.push(p); }
  let mode = "auto", poolT = 0, state = null;
  try { const m = localStorage.getItem("town:time"); if (m) mode = m === "auto" ? "auto" : Number(m); } catch { /* no storage */ }
  const hourNow = () => { if (mode !== "auto") return mode; const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  function sample(hr) {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= hr) i++;
    const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1], t = h1 > h0 ? Math.min(1, Math.max(0, (hr - h0) / (h1 - h0))) : 0, out = {};
    for (const k of Object.keys(a)) out[k] = (k === "top" || k === "hor" || k === "sun" || k === "hs" || k === "hg" || k === "fog") ? cA.setHex(a[k]).lerp(cB.setHex(b[k]), t).getHex() : a[k] + (b[k] - a[k]) * t;
    return out;
  }
  const sunDir = new T.Vector3();
  function update(dt, me, post) {
    const hr = hourNow(), s = sample(hr); state = s;
    if (hr > 5.6 && hr < 19.6) { const az = ((hr - 6) / 12) * Math.PI; sunDir.set(Math.cos(az) * 0.85, Math.max(Math.sin(az), 0.1), 0.35 + Math.sin(az) * 0.25).normalize(); sky.u.disc.value = 1; }
    else { sunDir.set(-0.35, 0.75, -0.45).normalize(); sky.u.disc.value = 0.35; }
    sky.u.top.value.setHex(s.top); sky.u.hor.value.setHex(s.hor); sky.u.sunCol.value.setHex(s.sun).multiplyScalar(Math.min(1.5, s.sunI * 0.6 + 0.2)); sky.u.sunDir.value.copy(sunDir);
    sky.dome.position.set(me.x, 0, me.z); sky.stars.position.set(me.x, 0, me.z); sky.stars.material.opacity = s.stars;
    sun.color.setHex(s.sun); sun.intensity = s.sunI; sun.position.set(me.x + sunDir.x * 60, me.y + sunDir.y * 60, me.z + sunDir.z * 60); sun.target.position.set(me.x, me.y, me.z);
    hemi.color.setHex(s.hs); hemi.groundColor.setHex(s.hg); hemi.intensity = s.hi;
    scene.fog.color.setHex(s.fog); renderer.toneMappingExposure = s.exp;
    W.lampMat.emissiveIntensity = 0.25 + s.lamps * 3.2; W.windowMat.emissiveIntensity = 0.05 + s.lamps * 1.6;
    if (post?.bloom) post.bloom.strength = s.bloom;
    poolT -= dt;
    if (poolT <= 0) {
      poolT = 0.4;
      const near = W.lamps.map(p => [p, (p.x - me.x) ** 2 + (p.z - me.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, pool.length);
      pool.forEach((l, i) => { const n = near[i]; if (!n) { l.intensity = 0; return; } l.position.copy(n[0]); l.intensity = s.lamps * 14; });
    } else if (state) pool.forEach(l => { if (l.intensity) l.intensity = s.lamps * 14; });
  }
  return {
    update,
    get mode() { return mode; },
    cycle() { const i = TIMES.findIndex(t => t[0] === mode); mode = TIMES[(i + 1) % TIMES.length][0]; try { localStorage.setItem("town:time", String(mode)); } catch { /* no storage */ } return TIMES.find(t => t[0] === mode)[1]; },
    label() { return (TIMES.find(t => t[0] === mode) ?? TIMES[0])[1]; }
  };
}

// ---------- the finishing pass ----------
export const QUALITIES = [["high", "✨ High"], ["medium", "Medium"], ["low", "Low"]];
export function makePost(renderer, scene, camera, quality) {
  renderer.setPixelRatio(Math.min(quality === "high" ? 2 : quality === "medium" ? 1.5 : 1, devicePixelRatio || 1));
  if (quality === "low") return null;
  const rt = new T.WebGLRenderTarget(innerWidth, innerHeight, { type: T.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (quality === "high") {
    gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
    gtao.blendIntensity = 0.8;
    gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 12 });
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new T.Vector2(innerWidth / 2, innerHeight / 2), 0.4, 0.55, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const setSize = () => { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); };
  setSize();
  return { composer, bloom, gtao, setSize, render: () => composer.render(), dispose: () => { composer.dispose(); rt.dispose(); gtao?.dispose?.(); bloom.dispose?.(); } };
}
