// How Stat Stick looks: the materials, the ground, everything that stands on it, and the bodies that walk around.
// The shapes come from tools/stick/models.py; people and monsters are pieces hung from joints and swung in code.
import * as T from "./three-0.187-full.js";
import { loadSet, geo } from "./derbyart.js";
import { AREAS, LEN, STEP, bossAt, edge, height, layout, metalOf, pathX, rng } from "./stickworld.js";

export { geo };
export const load = () => loadSet("stick");
const TAU = Math.PI * 2, lin = c => new T.Color(c), HASH = "float gh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float gn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y), mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }\n";
export const env = { time: { value: 0 }, rim: { value: lin("#bcd8ff") }, rimK: { value: 0.35 }, glow: { value: 2.2 }, hero: { value: new T.Vector3() }, wind: { value: 1 } };

/** The toy material every model wears. Paint, a white flash when hit and crumbling away belong to each body. */
export function toy(paint = "#ffffff", { inst = false, seen = false, sway = 0, soft = 0 } = {}) {
  const m = new T.MeshStandardMaterial({ roughness: 0.6, metalness: 0 }), u = m.userData.u = { uPaint: { value: lin(paint) }, uFlash: { value: 0 }, uDie: { value: 0 }, uHeat: { value: lin("#ffffff") } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, { uTime: env.time, uRim: env.rim, uRimK: env.rimK, uGlow: env.glow, uHero: env.hero, uWind: env.wind });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute vec4 tint; attribute vec4 orm; varying vec4 vTint; varying vec4 vOrm; varying vec3 vL; varying vec3 vW; uniform float uTime; uniform float uWind;${inst ? "attribute vec3 iPaint; varying vec3 vPaint;" : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvTint = tint; vOrm = orm; vL = position;${inst ? "vPaint = iPaint;" : ""}${sway ? `{ vec4 o = instanceMatrix * vec4(0., 0., 0., 1.); float k = position.y * position.y * ${sway.toFixed(4)} * uWind; transformed.x += sin(uTime * 1.3 + o.x * .4 + o.z * .3) * k; transformed.z += cos(uTime * 1.1 + o.z * .5) * k * .7; }` : ""}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n{ vec4 wp = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwp = instanceMatrix * wp;\n#endif\nvW = (modelMatrix * wp).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec4 vTint; varying vec4 vOrm; varying vec3 vL; varying vec3 vW; uniform vec3 uPaint; uniform float uFlash; uniform float uDie; uniform vec3 uHeat; uniform vec3 uRim; uniform float uRimK; uniform float uGlow; uniform vec3 uHero; uniform float uTime;${inst ? "varying vec3 vPaint;" : ""}\n${HASH}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
${seen ? "{ vec3 a = uHero + vec3(0., .8, 0.) - cameraPosition, b = vW - cameraPosition; float l = length(a), t = dot(b, a / l); if (t < l - 1.2) { float d = length(b - a / l * t); float k = smoothstep(2.1, .9, d) * .82; if (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) < k) discard; } }" : ""}
float cr = 0.; if (uDie > 0.) { float n = gn(vL * 7.) * .7 + gn(vL * 17.) * .3; if (n < uDie * 1.08) discard; cr = smoothstep(.12, 0., n - uDie * 1.08); }
vec3 tC = pow(vTint.rgb, vec3(2.2)) * mix(vec3(1.), ${inst ? "vPaint" : "uPaint"}, vOrm.w); float tA = vTint.a; float gr = gn(vL * 26.) * .6 + gn(vL * 61.) * .4;`)
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = tC * (.9 + gr * .2);")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vOrm.x + (gr - .5) * .16, .04, 1.);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vOrm.y;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n{ float q = max(0., vOrm.x - .35) * ${(0.34 + soft).toFixed(2)}; vec3 e = vec3(.012, 0., 0.); vec3 g = vec3(gn((vL + e.xyy) * 26.), gn((vL + e.yxy) * 26.), gn((vL + e.yyx) * 26.)) - gn(vL * 26.); normal = normalize(normal - (viewMatrix * vec4(g, 0.)).xyz * q); }`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += tC * vOrm.z * uGlow + uHeat * cr * 6.;")
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= tA * tA * .85 + .15; reflectedLight.indirectSpecular *= tA; reflectedLight.directDiffuse *= .5 + .5 * tA;")
      .replace("#include <opaque_fragment>", "{ float f = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 3.); outgoingLight += uRim * f * uRimK * tA * (.35 + max(0., dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz))); outgoingLight = mix(outgoingLight, uHeat * 1.6, uFlash); }\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => `st${+inst}${+seen}${sway}${soft}`; return m;
}

// ---- two patterns drawn once and repeated: cobbles and grain. Each holds a slope (xy, packed into 0 to 1), one extra and a mask.
// They're plain 8-bit pictures: some phones quietly hand back an empty one when it's made of half floats, and the ground goes flat ----
const PACK = 5, plainRt = size => new T.WebGLRenderTarget(size, size, { type: T.UnsignedByteType, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: 8 });
function paint(renderer, rt, frag, uniforms = {}) {
  const s = new T.Scene(), c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: frag })); s.add(q); q.frustumCulled = false;
  const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(s, c); renderer.setRenderTarget(was); q.geometry.dispose(); q.material.dispose();
}
function bake(renderer, body, slow, size = 1024) {
  const rt = plainRt(size); paint(renderer, rt, `varying vec2 v; vec2 h2(vec2 p, float n){ p = mod(p, n); return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); } float h1(vec2 p, float n){ return h2(p, n).x; }
    float vn(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i, n), h1(i + vec2(1, 0), n), f.x), mix(h1(i + vec2(0, 1), n), h1(i + vec2(1, 1), n), f.x), f.y); } float fb(vec2 p, float n){ return vn(p, n) * .5 + vn(p * 2., n * 2.) * .27 + vn(p * 4., n * 4.) * .15 + vn(p * 8., n * 8.) * .08; }
    ${body} void main(){ float e = 1. / ${size}.; vec3 a = f(v), b = f(v + vec2(e, 0.)), c = f(v + vec2(0., e)); gl_FragColor = vec4((a.x - b.x) / e / ${PACK}. + .5, (a.x - c.x) / e / ${PACK}. + .5, a.y, a.z); }`);
  // look at it the way the ground does, small and far away. An empty or even picture means this phone couldn't draw it
  try {
    const t = new T.WebGLRenderTarget(16, 16, { depthBuffer: false }), px = new Uint8Array(1024); paint(renderer, t, "varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor = vec4(texture2D(t, v * .9).a, texture2D(t, v * 3.).a, 0., 1.); }", { t: { value: rt.texture } }); renderer.readRenderTargetPixels(t, 0, 0, 16, 16, px); t.dispose();
    let lo = 255, hi = 0; for (let i = 0; i < 1024; i += 4) { lo = Math.min(lo, px[i]); hi = Math.max(hi, px[i]); } if (hi - lo > 18) return rt.texture;
  } catch { /* drawn below instead */ }
  rt.dispose(); return byHand(slow);
}
/** The same patterns worked out in plain code, a bit smaller. */
function byHand(f, N = 512) {
  const H = new Float32Array(N * N), out = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, r = f(x / N, y / N); H[i] = r[0]; out[i * 4 + 2] = clamp1(r[1]) * 255; out[i * 4 + 3] = clamp1(r[2]) * 255; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, h = H[i]; out[i * 4] = clamp1((h - H[y * N + (x + 1) % N]) * N / PACK + 0.5) * 255; out[i * 4 + 1] = clamp1((h - H[((y + 1) % N) * N + x]) * N / PACK + 0.5) * 255; }
  const t = new T.DataTexture(out, N, N, T.RGBAFormat, T.UnsignedByteType); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const clamp1 = v => Math.max(0, Math.min(1, v)), DICE = (() => { const r = rng(9), a = new Float32Array(8192); for (let i = 0; i < 8192; i++) a[i] = r(); return a; })(), roll1 = (x, y, n, k = 0) => { x = ((x % n) + n) % n; y = ((y % n) + n) % n; return DICE[(x * 73 + y * 179 + (x * y) * 31 + k * 911 + n * 17) & 8191]; };
const vnoise = (x, y, n) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const p = roll1(i, j, n), q = roll1(i + 1, j, n), r = roll1(i, j + 1, n), s = roll1(i + 1, j + 1, n); return (p + (q - p) * a) * (1 - b) + (r + (s - r) * a) * b; }, fbm = (x, y, n) => vnoise(x, y, n) * 0.5 + vnoise(x * 2, y * 2, n * 2) * 0.27 + vnoise(x * 4, y * 4, n * 4) * 0.15 + vnoise(x * 8, y * 8, n * 8) * 0.08;
const cobbleBy = (u, w) => { let x = u * 8, y = w * 8; const wx = fbm(x, y, 8), wy = fbm(x + 3, y + 3, 8); x += (wx - 0.5) * 0.5; y += (wy - 0.5) * 0.5; const i = Math.floor(x), j = Math.floor(y); let d1 = 9, d2 = 9, id = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const d = Math.hypot(i + a + roll1(i + a, j + b, 8, 1) * 0.78 + 0.11 - x, j + b + roll1(i + a, j + b, 8, 2) * 0.78 + 0.11 - y); if (d < d1) { d2 = d1; d1 = d; id = roll1(i + a, j + b, 8, 3); } else if (d < d2) d2 = d; } let k = clamp1((d2 - d1 - 0.02) / 0.28); k = k * k * (3 - 2 * k); return [(k * (0.75 + id * 0.5) + fbm(u * 32, w * 32, 32) * 0.14) * 0.05, id, k * 0.5 + (k >= 0.5 ? 0.3 : 0)]; };
const grainBy = (u, w) => { const n = fbm(u * 8, w * 8, 8), r = 1 - Math.abs(fbm(u * 12 + 2, w * 12 + 2, 12) * 2 - 1), h = n * 0.7 + r * r * 0.3; return [h * 0.06, h, fbm(u * 5 + 9, w * 5 + 9, 5)]; };
const COBBLE = "vec3 f(vec2 p){ p *= 8.; p += (vec2(fb(p, 8.), fb(p + 3., 8.)) - .5) * .5; vec2 i = floor(p), q = fract(p); float d1 = 9., d2 = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = h2(i + g, 8.) * .78 + .11; float d = length(g + o - q); if (d < d1) { d2 = d1; d1 = d; id = h1(i + g + 5., 8.); } else if (d < d2) d2 = d; } float k = smoothstep(.02, .3, d2 - d1); return vec3((k * (.75 + id * .5) + fb(p * 4., 32.) * .14) * .05, id, k * .5 + step(.5, k) * .3); }", GRAIN = "vec3 f(vec2 p){ float n = fb(p * 8., 8.), r = 1. - abs(fb(p * 12. + 2., 12.) * 2. - 1.), h = n * .7 + r * r * .3; return vec3(h * .06, h, fb(p * 5. + 9., 5.)); }";

// base, second base, path stone, between the stones, far side of the edge, glow
const DIRT = [["#dfeaf8", "#b9cfec", "#a9a39c", "#8e8a8c", "#9fb4d6", "#000000"], ["#8fae4a", "#5f8f3a", "#c2b596", "#7a6844", "#3f6a30", "#000000"], ["#7c6a64", "#574b4b", "#a4938a", "#3b3233", "#5a4644", "#ff5a14"], ["#5a5a9c", "#43447f", "#a3a9dc", "#34356a", "#383a74", "#8a6cff"], ["#34408a", "#262e6a", "#6f7fd0", "#1a2050", "#222a5e", "#27e0ff"]];
let tiles = null;
/** One land's ground, camp included for the first. */
export function makeGround(renderer, i) {
  tiles ??= { c: bake(renderer, COBBLE, cobbleBy), g: bake(renderer, GRAIN, grainBy) }; const z0 = i ? -i * STEP + 6 : 32, z1 = -(i + 1) * STEP + 6 - (i === AREAS.length - 1 ? 14 : 0), nx = 104, nz = Math.round((z0 - z1) * 1.15), W = 90, P = new Float32Array((nx + 1) * (nz + 1) * 3), E = new Float32Array((nx + 1) * (nz + 1)), I = [];
  for (let b = 0; b <= nz; b++) for (let a = 0; a <= nx; a++) { const k = b * (nx + 1) + a, x = (a / nx - 0.5) * W, z = z0 + (z1 - z0) * b / nz; P[k * 3] = x; P[k * 3 + 1] = height(x, z); P[k * 3 + 2] = z; E[k] = edge(x, z); if (a < nx && b < nz) I.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("rimv", new T.BufferAttribute(E, 1)); g.setIndex(I); g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ roughness: 0.9 }), B = bossAt(i), arr = k => ({ value: DIRT.map(d => { const c = lin(d[k]); return new T.Vector3(c.r, c.g, c.b); }) });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tC: { value: tiles.c }, tG: { value: tiles.g }, cA: arr(0), cB: arr(1), cS: arr(2), cG: arr(3), cF: arr(4), cL: arr(5), uTime: env.time, boss: { value: new T.Vector2(B.x, B.z) } });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float rimv; varying float vE; varying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvE = rimv; vW = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying float vE; varying vec3 vW; uniform sampler2D tC; uniform sampler2D tG; uniform vec3 cA[5]; uniform vec3 cB[5]; uniform vec3 cS[5]; uniform vec3 cG[5]; uniform vec3 cF[5]; uniform vec3 cL[5]; uniform float uTime; uniform vec2 boss; vec4 slopeOf(vec4 t){ t.xy = (t.xy - .5) * ${PACK}.; return t; } ${HASH}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float li = ${i}.; float mx = smoothstep(${(-(i + 1) * STEP + 11).toFixed(1)}, ${(-(i + 1) * STEP + 3).toFixed(1)}, vW.z + (gn(vec3(vW.xz * .4, 1.)) - .5) * 5.); int A = ${i}, Bq = ${Math.min(4, i + 1)};
        vec2 w = vW.xz; vec4 g1 = slopeOf(texture2D(tG, w * .043)), g2 = slopeOf(texture2D(tG, w * .16)), co = slopeOf(texture2D(tC, w * .108)); float stone = step(.5, co.w) , km = clamp((co.w > .5 ? co.w - .3 : co.w) * 2., 0., 1.);
        float px = sin(w.y * .05) * 6. + sin(w.y * .021 + 1.) * 4.; float path = smoothstep(2.9, 1.1, abs(w.x - px) + (g1.w - .5) * 5.) * step(w.y, 26.); if (w.y > -1.) path = max(path * smoothstep(5., 0., w.y), smoothstep(6.4, 4.6, length(w - vec2(${pathX(8).toFixed(3)}, 8.5)) + (g1.w - .5) * 5.));
        float ring = length(w - boss), arena = smoothstep(9.8, 8.8, ring + (g1.w - .5) * 2.); path = max(path, arena * .9);
        vec3 a = mix(cA[A], cA[Bq], mx), b = mix(cB[A], cB[Bq], mx), sC = mix(cS[A], cS[Bq], mx), gC = mix(cG[A], cG[Bq], mx), fC = mix(cF[A], cF[Bq], mx), lC = mix(cL[A], cL[Bq], mx);
        float n = clamp(g1.w * 1.5 - .25 + (g2.w - .5) * .6, 0., 1.); vec3 base = mix(a, b, n); float cover = path * smoothstep(.2, .55, g2.w * .6 + path * .6); float st = cover * smoothstep(.05, .55, km);
        vec3 ground = mix(base, mix(gC, base, .35), cover * .85); ground = mix(ground, sC * (.62 + co.z * .3 + km * .28), st); float far = smoothstep(.1, 3.2, vE + (g2.w - .5) * 2.); ground = mix(ground, fC * (.7 + g2.z * .36), far * .85);
        diffuseColor.rgb = ground; float snowy = ${i === 0 ? "1. - mx" : "0."}; float hot = ${i === 2 ? "1. - mx" : i === 1 ? "mx" : "0."}; float neon = ${i === 4 ? "1." : i === 3 ? "mx" : "0."}; float gem = ${i === 3 ? "1. - mx" : i === 2 ? "mx" : "0."};
        vec4 cr = texture2D(tC, w * .021 + .3); float crack = smoothstep(.12, .0, clamp((cr.w > .5 ? cr.w - .3 : cr.w) * 2., 0., 1.) + (g2.w - .5) * .1) * (1. - st) * smoothstep(.4, .58, g1.w); vec3 lit = lC * crack * hot * (2.2 + sin(uTime * 1.4 + w.x * .5 + w.y * .3) * .9);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .01, .008), crack * hot * .7); vec2 gf_ = abs(fract(w / 2.) - .5); float line = smoothstep(.488, .498, max(gf_.x, gf_.y)); float blink = step(.93, gh(vec3(floor(w / 2.), floor(uTime * 1.5)))); lit += lC * neon * (line * .55 + blink * .16) * (1. - far * .7); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, .1, .4), blink * neon * .25);
        float spark = step(.9965, gh(floor(vec3(w * 22., 3.)))) * pow(max(0., sin(dot(w, vec2(3.1, 5.3)) + uTime * .8 + vViewPosition.x * .7)), 6.); lit += vec3(1.) * spark * (snowy * 2.4 + gem * 1.2) * (1. - st); lit += lC * gem * smoothstep(.62, .8, g1.w) * .22 * (1. - st);
        float rr = smoothstep(.28, .1, abs(ring - 9.6 - sin(atan(w.y - boss.y, w.x - boss.x) * 24.) * .07)); lit += mix(lC, vec3(.2, .5, 1.), snowy + ${i === 1 ? "1. - mx" : "0."}) * rr * .8; vec3 slope = vec3(0.); slope.xy = g2.xy * .75 * (1. - st) + g1.xy * .5 + co.xy * cover * .62; if (snowy > .5) slope.xy *= mix(.75, 1., cover);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(.94, .62, st), .5, (neon + gem) * .5 * (1. - far));")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{ vec3 wn = normalize(vec3(slope.x, 1.25, slope.y)); vec3 nv = (viewMatrix * vec4(wn, 0.)).xyz, up = (viewMatrix * vec4(0., 1., 0., 0.)).xyz; normal = normalize(normal + (nv - up)); }")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += lit;")
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix(1., .55 + km * .45, cover) * (1. - smoothstep(-.6, .5, vE) * smoothstep(1.8, .5, vE) * .4);");
  };
  m.customProgramCacheKey = () => "stg" + i; const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; return mesh;
}

// ---- everything that stands still ----
const PAINTED = { shroom_big: ["#d8432f", "#8c3fd1", "#e08a2a"], crystals: { 2: ["#ff8a3a"], 3: ["#9a6bff", "#4fb8ff", "#ff7bd0"], 4: ["#27e0ff", "#ff4fa3"] }, gate: ["#59c8ff"] }, LEAFY = { tree_oak: 0.012, tree_pine: 0.004, tree_xmas: 0.003, shroom_big: 0.006 };
const mats = {}, propMat = k => (mats[k] ??= toy("#ffffff", { inst: true, seen: true, sway: LEAFY[k] ?? 0 }));
function group(k, list, land) {
  const g = geo(k).clone(), im = new T.InstancedMesh(g, propMat(k), list.length), M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), pc = new Float32Array(list.length * 3), pal = PAINTED[k] ? PAINTED[k][land] && Array.isArray(PAINTED[k][land]) ? PAINTED[k][land] : Array.isArray(PAINTED[k]) ? PAINTED[k] : ["#9a6bff"] : ["#ffffff"];
  list.forEach((p, i) => { Q.setFromAxisAngle(Y, p.h); im.setMatrixAt(i, M.compose(new T.Vector3(p.x, height(p.x, p.z) - (p.sink ?? 0.05), p.z), Q, new T.Vector3(p.s, p.s, p.s))); const c = lin(p.c ?? pal[Math.abs(Math.floor(p.x * 7 + p.z * 3)) % pal.length]); pc.set([c.r, c.g, c.b], i * 3); }); g.setAttribute("iPaint", new T.InstancedBufferAttribute(pc, 3)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); return im;
}
/** Everything in one land, in strips so what's off screen isn't drawn. */
export function makeLand(renderer, i) {
  const out = new T.Group(), R = rng(400 + i), z0 = i ? -i * STEP + 6 : 40, z1 = -(i + 1) * STEP + 6 - (i === AREAS.length - 1 ? 20 : 0), here = layout().props.filter(p => p.z <= z0 && p.z > z1 && p.k !== "chest"), by = {}; out.add(makeGround(renderer, i)); for (const p of here) (by[`${p.k}|${Math.floor(p.z / 18)}`] ??= []).push(p);
  const extra = [["pebble", 130, ["#c9d3e4", "#8f8a7a", "#5b2f28", "#5a5f98", "#39427c"][i]], ...(i === 1 ? [["flower", 120, null]] : [])]; for (const [k, n, c] of extra) for (let q = 0; q < n; q++) { const x = (R() - 0.5) * 52, z = z0 - R() * (z0 - z1), d = edge(x, z); if (d > 0.4 || (k === "flower" && Math.abs(x - pathX(z)) < 2.6)) continue; (by[`${k}|${Math.floor(z / 18)}`] ??= []).push({ x, z, h: R() * 6.28, s: 0.7 + R() * 0.8, sink: 0, c: c ?? ["#ff7ba8", "#ffd34a", "#8fb8ff", "#ffffff"][Math.floor(R() * 4)] }); }
  for (const [k, l] of Object.entries(by)) out.add(group(k.split("|")[0], l, i)); out.add(...blades(i, z0, z1, R)); return out;
}
const GRASS = [["#9db98a", "#dbe6dc", 1300], ["#5f8f30", "#cfe67a", 7600], ["#6a4a3a", "#f0a04a", 1100], ["#3a4690", "#7fd6ff", 2200], ["#1c2a5e", "#27e0ff", 900]];
let bladeG = null; const bladeM = {};
function blades(i, z0, z1, R) {
  if (!bladeG) { const P = [], K = []; for (let b = 0; b < 6; b++) { const a = b / 6 * TAU + b, l = 0.55 + (b % 3) * 0.25, ox = Math.sin(a) * 0.07, oz = Math.cos(a) * 0.07, w = 0.035, sx = Math.cos(a) * w, sz = -Math.sin(a) * w, tip = [ox + Math.sin(a) * 0.17, l, oz + Math.cos(a) * 0.17], mid = [ox + Math.sin(a) * 0.05, l * 0.55, oz + Math.cos(a) * 0.05]; const v = [[ox - sx, 0, oz - sz], [ox + sx, 0, oz + sz], [mid[0] + sx * 0.8, mid[1], mid[2] + sz * 0.8], [mid[0] - sx * 0.8, mid[1], mid[2] - sz * 0.8], tip]; for (const q of [0, 1, 2, 0, 2, 3, 3, 2, 4]) { P.push(...v[q]); K.push(v[q][1]); } } bladeG = new T.BufferGeometry(); bladeG.setAttribute("position", new T.Float32BufferAttribute(P, 3)); bladeG.setAttribute("normal", new T.Float32BufferAttribute(P.map((_, q) => (q % 3 === 1 ? 1 : 0)), 3)); }
  const [c0, c1, n] = GRASS[i], m = (bladeM[i] ??= (() => { const x = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.75 }); x.onBeforeCompile = s => { Object.assign(s.uniforms, { uTime: env.time, a: { value: lin(c0) }, b: { value: lin(c1) }, uHero: env.hero }); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vk; varying float vr; uniform float uTime; uniform vec3 uHero;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvk = position.y; vec4 o = instanceMatrix * vec4(0., 0., 0., 1.); vr = fract(o.x * 3.7 + o.z * 1.9); float s1 = sin(uTime * 1.8 + o.x * .5 + o.z * .4) * .1 + sin(uTime * 3.1 + o.x) * .03; transformed.x += s1 * vk * vk; vec2 dv = o.xz - uHero.xz; float dl = length(dv); transformed.xz += dv / max(dl, .1) * smoothstep(1.2, .2, dl) * vk * .7; transformed.y *= mix(.45, 1., smoothstep(.2, 1., dl));"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vk; varying float vr; uniform vec3 a; uniform vec3 b;").replace("#include <color_fragment>", `#include <color_fragment>\ndiffuseColor.rgb = mix(a, b, clamp(vk * 1.1, 0., 1.)) * (.8 + vr * .4);`); if (i > 2) s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += b * smoothstep(.55, 1., vk) * .7;"); }; x.customProgramCacheKey = () => "stb" + i; return x; })());
  const strips = {}; for (let q = 0; q < n; q++) { let x = (R() - 0.5) * 56, z = z0 - R() * (z0 - z1); for (let t = 0; t < 6; t++) { const d = edge(x, z); if (d < 2.5 && Math.abs(x - pathX(z)) > 2 + R() && !(z > 3 && Math.hypot(x - pathX(8), z - 8.5) < 5)) break; x = (R() - 0.5) * 56; z = z0 - R() * (z0 - z1); } const near = 2 + Math.floor(R() * 6); for (let c = 0; c < near && q < n; c++, q++) (strips[Math.floor(z / 14)] ??= []).push([x + (R() - 0.5) * 1.1, z + (R() - 0.5) * 1.1, 0.5 + R() * 0.55, R() * 6.28]); }
  return Object.values(strips).map(l => { const im = new T.InstancedMesh(bladeG, m, l.length), M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0); l.forEach(([x, z, s, a], k) => im.setMatrixAt(k, M.compose(new T.Vector3(x, height(x, z), z), Q.setFromAxisAngle(Y, a), new T.Vector3(s, s, s)))); im.receiveShadow = true; im.computeBoundingSphere(); return im; });
}

// ---- bodies ----
const piece = (k, m) => { const o = new T.Mesh(geo(k), m); o.castShadow = true; o.receiveShadow = true; return o; };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
export const COATS = ["#4b83e0", "#4fae5e", "#dd6a35", "#e6dcc8", "#9a5fe0", "#4a4f5e"];
/** Your hero, and everybody else's. */
/** A Santa hat, built here: a cone that flops to one side, a fur brim and a bobble. */
const HAT_Y = 0.53, HAT_S = 0.98; let hatG = null;
function hatGeo() {
  if (hatG) return hatG; const P = [], N = [], C = [], O = [], add = (g, col, rough, bend, fuzz) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, c = lin(col).convertLinearToSRGB(); for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i), ao = 1; if (bend) { const k = Math.max(0, y); ao = 0.62 + Math.min(1, k * 2.2) * 0.38; x += k * k * 0.95; y -= k * k * k * 1.15; z += k * k * 0.2; } if (fuzz) { const f = 1 + (Math.sin(x * 71) * Math.sin(y * 63 + 1) * Math.sin(z * 67 + 2)) * fuzz; x = bend ? x : x * f; z *= f; } P.push(x, y, z); C.push(c.r, c.g, c.b, ao); O.push(rough, 0, 0, 0); } };
  const cone = new T.CylinderGeometry(0.035, 0.27, 0.62, 28, 14, true); cone.translate(0, 0.31, 0); add(cone, "#c9202f", 0.82, true, 0); const brim = new T.TorusGeometry(0.265, 0.062, 14, 40); brim.rotateX(Math.PI / 2); brim.translate(0, 0.01, 0); add(brim, "#f6f3ee", 0.95, false, 0.09); const k = 0.62, bob = new T.IcosahedronGeometry(0.092, 4); bob.translate(k * k * 0.95, k - k * k * k * 1.15 - 0.01, k * k * 0.2); add(bob, "#f6f3ee", 0.95, false, 0.03);
  hatG = new T.BufferGeometry(); hatG.setAttribute("position", new T.Float32BufferAttribute(P, 3)); hatG.setAttribute("tint", new T.Float32BufferAttribute(C, 4)); hatG.setAttribute("orm", new T.Float32BufferAttribute(O, 4)); const key = i => `${P[i * 3].toFixed(3)},${P[i * 3 + 1].toFixed(3)},${P[i * 3 + 2].toFixed(3)}`; hatG.computeVertexNormals(); const n = hatG.attributes.normal, sum = new Map(); for (let i = 0; i < n.count; i++) { const q = key(i), v = sum.get(q) ?? sum.set(q, [0, 0, 0]).get(q); v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); } for (let i = 0; i < n.count; i++) { const v = sum.get(key(i)), l = Math.hypot(...v) || 1; n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); } return hatG;
}
export function makeHero(look) {
  const root = new T.Group(), body = new T.Group(), skin = toy(COATS[look.coat] ?? COATS[0], { soft: 0.3 }), hips = at(new T.Group(), 0, 0.86, 0), chest = new T.Group(); root.add(body); body.add(hips); hips.add(chest); chest.add(piece("hero_torso", skin)); const head = at(new T.Group(), 0, 0.97, -0.1); head.add(piece("hero_head", skin)); chest.add(head);
  const arm = sd => { const u = at(new T.Group(), sd * 0.43, 0.8, 0), l = at(new T.Group(), sd * 0.01, -0.36, 0), hand = at(new T.Group(), 0, -0.47, -0.04), a = piece("hero_armu", skin), b = piece("hero_arml", skin); a.scale.x = b.scale.x = sd; u.add(a, l); l.add(b, hand); chest.add(u); return { u, l, hand }; }, leg = sd => { const u = at(new T.Group(), sd * 0.17, 0.02, 0), l = at(new T.Group(), 0, -0.39, 0), a = piece("hero_leg", skin), b = piece("hero_shin", skin); a.scale.x = b.scale.x = sd; u.add(a, l); l.add(b); hips.add(u); return { u, l }; };
  const R = arm(1), L = arm(-1), RL = leg(1), LL = leg(-1), gear = [], held = new T.Group(); R.hand.add(held); held.rotation.set(-1.45, 0, 0); let kind = "axe"; const metals = [];
  const me = { root, body, hips, chest, head, R, L, RL, LL, held, skin, kind, size: 1, wear(l) {
    skin.userData.u.uPaint.value.set(COATS[l.coat] ?? COATS[0]); for (const g of gear) g.parent?.remove(g); gear.length = 0; for (const m of metals) m.dispose(); metals.length = 0; const put = (k, it, to, s = 1) => { const m = toy(metalOf(it)); metals.push(m); const o = piece(k, m); o.scale.setScalar(s); to.add(o); gear.push(o); return o; };
    if (l.on?.weapon) { me.kind = l.on.weapon.k; put(me.kind, l.on.weapon, held, me.kind === "spear" ? 1.1 : 1.22); } if (l.hat) { const m = toy("#ffffff", { soft: 0.25 }), o = new T.Mesh(hatGeo(), m); metals.push(m); o.castShadow = o.receiveShadow = true; o.position.set(0, HAT_Y, 0.02); o.rotation.set(0.1, 0.35, -0.08); o.scale.setScalar(HAT_S); head.add(o); gear.push(o); } else if (l.on?.helm) put("helm", l.on.helm, head).position.set(0, 0.02, 0.02); if (l.on?.armor) put("armor", l.on.armor, chest); if (l.on?.charm) { const c = put("charm", l.on.charm, chest, 0.55); c.position.set(0, 0.36, -0.43); c.rotation.x = 0.12; }
  }, drop() { root.parent?.remove(root); skin.dispose(); for (const m of metals) m.dispose(); } }; me.wear(look); return me;
}
const mix = (a, b, k) => a + (b - a) * k, ez = k => k * k * (3 - 2 * k), key = (k, ...p) => { for (let i = 1; i < p.length; i++) if (k <= p[i][0]) return mix(p[i - 1][1], p[i][1], ez((k - p[i - 1][0]) / (p[i][0] - p[i - 1][0]))); return p.at(-1)[1]; };
/** Puts a hero into a pose. go: how fast it runs, 0 to 1. swing/roll/slam: how far through, or -1. */
export function poseHero(h, { t, go = 0, step = 0, swing = -1, side = 0, roll = -1, slam = -1, down = 0, hurt = 0 }) {
  const { hips, chest, head, R, L, RL, LL, body, held } = h, s = Math.sin(step), c = Math.cos(step), br = Math.sin(t * 2.1) * 0.03; body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); body.scale.setScalar(1);
  hips.position.y = 0.86 - go * 0.05 + Math.abs(c) * 0.09 * go; hips.rotation.set(-0.2 * go - 0.06, s * 0.16 * go, 0); chest.rotation.set(0.04 + br * 0.6 - go * 0.08, -s * 0.3 * go, s * 0.04 * go); head.rotation.set(0.12 + go * 0.2 - br, s * 0.12 * go, 0);
  RL.u.rotation.set(s * 0.95 * go - 0.02 + go * 0.2, 0, 0.07); LL.u.rotation.set(-s * 0.95 * go - 0.02 + go * 0.2, 0, -0.07); RL.l.rotation.x = -Math.max(0, -c) * 1.25 * go - 0.12; LL.l.rotation.x = -Math.max(0, c) * 1.25 * go - 0.12;
  R.u.rotation.set(-s * 0.7 * go + 0.18 + br, 0, 0.3 - go * 0.05); L.u.rotation.set(s * 0.85 * go + 0.1 - br, 0, -0.32 + go * 0.05); R.l.rotation.set(0.5 + go * 0.45, 0, 0); L.l.rotation.set(0.35 + go * 0.7, 0, 0); held.rotation.set(-1.25, 0, 0);
  if (swing >= 0) {
    const k = swing, w = h.kind;
    if (w === "hammer") { const a = key(k, [0, 0.6], [0.32, 3], [0.5, 0.7], [0.72, 0.75], [1, 0.5]); R.u.rotation.set(a, 0, 0.12); L.u.rotation.set(a * 0.94, 0, -0.1); R.l.rotation.x = L.l.rotation.x = key(k, [0, 0.4], [0.32, 1], [0.5, 0.1], [1, 0.4]); chest.rotation.x = key(k, [0, 0], [0.32, 0.38], [0.5, -0.6], [0.75, -0.5], [1, 0]); held.rotation.x = -1.5; hips.position.y -= key(k, [0, 0], [0.32, -0.12], [0.5, 0.16], [0.75, 0.14], [1, 0]); }
    else if (w === "spear") { const a = key(k, [0, 0], [0.26, -1], [0.46, 1], [0.62, 0.9], [1, 0]); R.u.rotation.set(1.15 + a * 0.4, 0, 0.1); R.l.rotation.x = 0.5 - a * 0.5; L.u.rotation.set(1.1 + a * 0.3, 0, -0.1); L.l.rotation.x = 0.9 - a * 0.4; chest.rotation.y = -a * 0.65; held.rotation.x = -1.45 - a * 0.1; body.position.z = -a * 0.22; }
    else { const d = side ? -1 : 1, a = key(k, [0, 0], [0.24, 1], [0.48, -1], [0.66, -1.12], [1, 0]) * d, up = w === "axe" ? 1.35 : 1.5; R.u.rotation.set(key(k, [0, 0.2], [0.24, up + 0.35], [0.48, up - 0.2], [0.66, up - 0.35], [1, 0.2]), 0, key(k, [0, 0.3], [0.24, 0.5 + a * 0.5], [1, 0.3])); R.u.rotation.order = "YXZ"; R.u.rotation.y = -a * 0.9; R.l.rotation.x = key(k, [0, 0.5], [0.24, 1], [0.48, 0.12], [0.7, 0.2], [1, 0.5]); chest.rotation.y = -a * 0.75; hips.rotation.y = -a * 0.25; held.rotation.set(-1.5, 0, d * key(k, [0, 0], [0.24, 0.5], [0.5, -0.4], [1, 0])); L.u.rotation.set(0.5 + a * 0.5, 0, -0.6); }
  } else { R.u.rotation.order = "XYZ"; }
  if (slam >= 0) { const k = slam, y = key(k, [0, 0], [0.4, 1.5], [0.58, 0], [1, 0]); body.position.y = y; R.u.rotation.set(key(k, [0, 0.4], [0.35, 3.1], [0.58, 0.8], [1, 0.4]), 0, 0.15); L.u.rotation.set(key(k, [0, 0.4], [0.35, 3.1], [0.58, 0.8], [1, 0.4]), 0, -0.15); RL.u.rotation.x = LL.u.rotation.x = key(k, [0, 0], [0.4, 1], [0.58, 0.9], [1, 0]); RL.l.rotation.x = LL.l.rotation.x = key(k, [0, 0], [0.4, -1.6], [0.58, -1.5], [1, 0]); chest.rotation.x = key(k, [0, 0], [0.4, 0.4], [0.58, -0.7], [1, 0]); hips.position.y -= key(k, [0, 0], [0.5, 0], [0.6, 0.35], [1, 0]); }
  if (roll >= 0) { body.position.y = 0.62; body.rotation.x = -ez(roll) * TAU; for (const o of [hips]) o.position.y = 0.05; hips.rotation.x = -0.5; chest.rotation.x = -0.75; head.rotation.x = -0.5; RL.u.rotation.x = LL.u.rotation.x = 1.9; RL.l.rotation.x = LL.l.rotation.x = -2; R.u.rotation.set(1.3, 0, 0.1); L.u.rotation.set(1.3, 0, -0.1); R.l.rotation.x = L.l.rotation.x = 1.4; }
  if (down > 0) { const k = ez(Math.min(1, down * 1.8)); body.rotation.x = k * 1.45; body.position.y = k * 0.24; R.u.rotation.set(-0.3 + k, 0, 1.1 * k); L.u.rotation.set(-0.3 + k, 0, -1.1 * k); RL.u.rotation.z = 0.25; LL.u.rotation.z = -0.25; }
  if (hurt > 0) { chest.rotation.x += hurt * 0.35; body.position.z += hurt * 0.08; }
}
// where each monster's limbs hang, how it moves, how tall it is and how big it's drawn
const BODY = {
  snowman: { l: [[0.24, 0.9, 0]], go: "hop", top: 1.72, s: 1 }, ginger: { l: [[0.27, 0.8, 0], [0.13, 0.36, 0]], go: "walk", top: 1.6, s: 1 }, slime: { l: [], go: "slime", top: 0.75, s: 1 }, mimic: { lid: [0, 0.47, 0.31], go: "bite", top: 0.95, s: 1 }, shroom: { l: [[0.27, 0.5, 0]], go: "hop", top: 1.2, s: 1 }, boar: { l: [[0.2, 0.37, -0.3], [0.2, 0.37, 0.42]], go: "walk", top: 1.1, s: 1 },
  beetle: { l: [[0.3, 0.3, 0.02]], go: "crawl", top: 0.75, s: 1.05 }, imp: { l: [[0.19, 0.68, 0]], one: true, go: "hop", top: 1.3, s: 1 }, golem: { l: [[0.54, 1.02, 0]], go: "stomp", top: 1.5, s: 1 }, crab: { l: [[0.48, 0.42, -0.22]], go: "crawl", top: 1.05, s: 1 }, bat: { l: [[0.17, 0.98, 0.04]], go: "fly", top: 1.4, s: 1 }, cube: { l: [[0.52, 0.62, 0]], go: "glitch", top: 1.2, s: 1 }, popup: { l: [[0.52, 0.72, -0.1]], one: true, go: "hop", top: 1.25, s: 1 }, eye: { lid: [0, 0.95, 0], go: "float", top: 1.45, s: 1 }
};
export function makeMob(k, paint, { size = 1, boss = false, gold = false } = {}) {
  const d = BODY[k], root = new T.Group(), body = new T.Group(), skin = toy(gold ? "#ffcf3a" : paint, { seen: boss, soft: k === "boar" || k === "bat" ? 0.4 : 0 }), limbs = []; root.add(body); body.add(piece(k + "_body", skin));
  if (gold) skin.userData.u.uHeat.value.set("#fff0b0"); for (const [x, y, z] of d.l ?? []) for (const sd of d.one ? [1] : [1, -1]) { const g = at(new T.Group(), x * sd, y, z), o = piece(k + "_limb", skin); o.scale.x = sd; g.add(o); body.add(g); limbs.push({ g, sd }); } let lid = null; if (d.lid) { lid = at(new T.Group(), ...d.lid); lid.add(piece(k + "_limb", skin)); body.add(lid); }
  if (boss) { const c = piece("crown", skin); c.position.set(0, { snowman: 1.8, shroom: 1.2, golem: 1.42, crab: 1.1, cube: 1.08 }[k], k === "golem" ? -0.12 : k === "crab" ? 0.05 : 0); c.scale.setScalar({ shroom: 1.1, cube: 1.15, snowman: 0.75, golem: 0.85, crab: 0.75 }[k] ?? 1); body.add(c); } root.scale.setScalar(size * d.s); return { root, body, skin, limbs, lid, k, go: d.go, top: d.top * size * d.s, size: size * d.s, drop() { root.parent?.remove(root); skin.dispose(); } };
}
/** go: moving or not, wind: how far through winding up a hit (0 to 1), hit: how hard it was just hit, bite: 0 to 1 right after it strikes. */
export function poseMob(m, { t, go = 0, wind = 0, hit = 0, bite = 0, stun = false, slow = 1 }) {
  const b = m.body, f = (m.k === "slime" ? 5.5 : 9) * slow, s = Math.sin(t * f), a = Math.abs(s), idle = Math.sin(t * 2 * slow); b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); let sy = 1 + idle * 0.02, lean = 0; const L = m.limbs;
  switch (m.go) {
    case "hop": b.position.y = a * 0.16 * go; sy += (a - 0.5) * 0.14 * go; b.rotation.z = s * 0.07 * go; L.forEach((l, i) => { l.g.rotation.z = l.sd * (0.12 + idle * 0.08 + a * 0.4 * go); l.g.rotation.x = wind * 1.2 - bite * 1.4 + (m.k === "imp" ? 0.9 - bite * 0.4 : 0); }); break;
    case "walk": b.position.y = a * 0.05 * go; L.forEach((l, i) => { const leg = m.k === "boar" || i > 1, ph = (l.sd > 0 ? 1 : -1) * (m.k === "boar" && i > 1 ? -1 : 1); l.g.rotation.x = s * ph * (leg ? 0.8 : -0.7) * go + (leg ? 0 : wind * 1.9 - bite * 0.8); if (!leg) l.g.rotation.z = l.sd * 0.35; }); lean = m.k === "boar" ? 0.1 : 0; break;
    case "slime": b.position.y = Math.max(0, s) * 0.34 * go; sy = 1 + (go ? s * 0.22 : idle * 0.06) - wind * 0.35 + bite * 0.3; break;
    case "bite": b.position.y = a * 0.2 * go; b.rotation.z = s * 0.06 * go; break;
    case "crawl": b.position.y = a * 0.03 * go; b.rotation.z = s * 0.03 * go; L.forEach(l => { if (m.k === "crab") { l.g.rotation.y = l.sd * (0.15 + idle * 0.08 - bite * 0.9); l.g.rotation.x = wind * 0.9; } else { l.g.rotation.y = s * l.sd * 0.25 * go; l.g.rotation.z = Math.cos(t * f) * 0.12 * go; } }); break;
    case "stomp": b.rotation.z = Math.sin(t * f * 0.55) * 0.11 * go; b.position.y = Math.abs(Math.cos(t * f * 0.55)) * 0.07 * go; L.forEach(l => { l.g.rotation.x = Math.sin(t * f * 0.55) * l.sd * 0.5 * go + wind * 2.6 - bite * 0.6; l.g.rotation.z = l.sd * 0.12; }); break;
    case "fly": b.position.y = 0.25 + Math.sin(t * 3) * 0.12; L.forEach(l => { l.g.rotation.z = l.sd * (0.2 + Math.sin(t * 15) * 0.75); l.g.rotation.y = l.sd * 0.2; }); break;
    case "float": b.position.y = 0.12 + Math.sin(t * 2.2) * 0.1; break;
    case "glitch": b.position.y = 0.06 + Math.sin(t * 2.4) * 0.05; if (gate(t, 0.93)) b.position.x = Math.sin(t * 91) * 0.09; L.forEach((l, i) => { l.g.position.set(Math.cos(t * 2 + i * Math.PI) * 0.62, 0.62 + Math.sin(t * 3 + i) * 0.14, Math.sin(t * 2 + i * Math.PI) * 0.62); l.g.rotation.y = -t * 2; }); break;
  }
  if (m.lid) m.lid.rotation.x = m.k === "eye" ? -0.55 - 0.9 * (Math.sin(t * 1.3) > 0.96 ? 0 : 1) + (stun ? 0.7 : 0) : go || wind || bite ? -(0.25 + a * 0.35 * go + wind * 0.8) * (1 - bite) : -0.02 - Math.max(0, idle) * 0.03;
  b.rotation.x = lean * go + wind * 0.32 - bite * 0.5 - hit * 0.3; b.position.z = wind * 0.14 - bite * 0.45 + hit * 0.1; if (stun) b.rotation.z += Math.sin(t * 12) * 0.12; const w = 1 / Math.sqrt(Math.max(0.3, sy)); b.scale.set(w, sy, w);
}
const gate = (t, k) => { const q = Math.sin(Math.floor(t * 9) * 12.9898) * 43758.5; return q - Math.floor(q) > k; };
