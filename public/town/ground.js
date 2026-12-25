// The ground of Hometown: hills and beaches, roads and bridges, the sea with its foam, and the grass that bends in the wind.
import * as T from "/activity/three-0.187-full.js";
import { patterns } from "/activity/stickart.js";
import { I, height } from "./land.js";
import { cAt, hollow, allChunks } from "./under.js";

export const lin = c => new T.Color(c);
const v3 = c => { const k = lin(c); return `vec3(${k.r.toFixed(4)}, ${k.g.toFixed(4)}, ${k.b.toFixed(4)})`; };
export const world = { time: { value: 0 }, wind: { value: 1 }, hero: { value: new T.Vector3() }, sunD: { value: new T.Vector3(0, 1, 0) }, sunC: { value: lin("#fff0d0") }, night: { value: 0 }, wet: { value: 0 }, snow: { value: 0 } };
export const NOISE = "float gh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float gn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y), mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }\n";

// ---------- what the shaders read: heights, slopes and what each spot is made of ----------
let tex = null;
/** kinds: the unpacked ground.bin, twelve planes of 512 by 512. */
export function readGround(kinds) {
  const n = I.n, H = new T.DataTexture(I.H, n, n, T.RedFormat, T.FloatType); H.needsUpdate = true;
  const nb = new Uint8Array(n * n * 4), S = I.step; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = (I.H[j * n + Math.max(0, i - 1)] - I.H[j * n + Math.min(n - 1, i + 1)]) / S / 2, z = (I.H[Math.max(0, j - 1) * n + i] - I.H[Math.min(n - 1, j + 1) * n + i]) / S / 2, l = Math.hypot(x, z, 1); nb[k * 4] = (x / l * 0.5 + 0.5) * 255; nb[k * 4 + 1] = (1 / l * 0.5 + 0.5) * 255; nb[k * 4 + 2] = (z / l * 0.5 + 0.5) * 255; nb[k * 4 + 3] = 255; }
  const pic = (d, w) => { const t = new T.DataTexture(d, w, w, T.RGBAFormat, T.UnsignedByteType); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; };
  const M = 512, P = [0, 1, 2].map(q => { const d = new Uint8Array(M * M * 4); for (let c = 0; c < 4; c++) { const o = (q * 4 + c) * M * M; for (let i = 0; i < M * M; i++) d[i * 4 + c] = kinds[o + i]; } return pic(d, M); });
  const cd = new Uint8Array(1024 * 1024).fill(255), cut = new T.DataTexture(cd, 1024, 1024, T.RedFormat, T.UnsignedByteType); cut.magFilter = cut.minFilter = T.LinearFilter; cut.needsUpdate = true;
  tex = { cut, cd, H, N: pic(nb, n), A: P[0], B: P[1], C: P[2], kinds }; return tex;
}
/** Notes where a tunnel or a dug hole breaks through the ground, so the grass and dirt over it aren't drawn. */
export function openGround(list) { for (const c of list ?? allChunks()) for (let j = 0; j < 17; j++) for (let i = 0; i < 17; i++) { const x = c.x * 16 + i, z = c.z * 16 + j; if (x < -512 || z < -512 || x > 511 || z > 511) continue; const h = height(x, z); if (h < c.y * 16 - 1.5 || h > c.y * 16 + 17.5) continue; tex.cd[(z + 512) * 1024 + x + 512] = Math.round((cAt(x, h, z) / 1.5 * 0.5 + 0.5) * 255); } tex.cut.needsUpdate = true; }
openGround.at = (x, z) => tex.cd[Math.min(1023, Math.max(0, Math.round(z) + 512)) * 1024 + Math.min(1023, Math.max(0, Math.round(x) + 512))] < 165;
export const kindAt = (x, z, plane) => tex.kinds[plane * 262144 + Math.min(511, Math.max(0, Math.round((z + 512) / 2))) * 512 + Math.min(511, Math.max(0, Math.round((x + 512) / 2)))] / 255;
const READ = `uniform sampler2D mA; uniform sampler2D mB; uniform sampler2D mC; uniform highp sampler2D mH; uniform sampler2D mCut; float openAt(vec2 w){ return texture2D(mCut, (w + 512.5) / 1024.).r; }
  vec2 kUv(vec2 w){ return (w + 513.) / 1024.; }
  float groundY(vec2 w){ vec2 u = clamp((w + 512.) / 2., 0., ${(1024 / 2 - 0.001).toFixed(3)}); ivec2 i = ivec2(u); vec2 f = u - vec2(i); float a = texelFetch(mH, i, 0).r, b = texelFetch(mH, i + ivec2(1, 0), 0).r, c = texelFetch(mH, i + ivec2(0, 1), 0).r, d = texelFetch(mH, i + ivec2(1, 1), 0).r; return f.x + f.y <= 1. ? a + (b - a) * f.x + (c - a) * f.y : d + (c - d) * (1. - f.x) + (b - d) * (1. - f.y); }\n`;
const reads = () => ({ mA: { value: tex.A }, mB: { value: tex.B }, mC: { value: tex.C }, mH: { value: tex.H }, mCut: { value: tex.cut } });
// the greens and what replaces them: the blades and the lawn under them have to agree
const GREEN = `vec3 lawn(vec2 w, vec4 b, vec4 c, float n){ vec3 g = mix(${v3("#4c9a2a")}, ${v3("#8ac43a")}, n); g = mix(g, ${v3("#b7cf4a")}, smoothstep(.55, .9, gn(vec3(w * .021, 3.))) * .55); g = mix(g, mix(${v3("#b39a2c")}, ${v3("#e2c654")}, n), c.y * .85); g = mix(g, mix(${v3("#6fa83a")}, ${v3("#a8d060")}, n), b.z * .7); return mix(g, mix(${v3("#1f6a5c")}, ${v3("#3aa28a")}, n), b.y * .92); }\n`;

export function makeTerrain(renderer) {
  const P = patterns(renderer), m = new T.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, reads(), { mN: { value: tex.N }, tC: { value: P.c }, tG: { value: P.g }, uTime: world.time, uWet: world.wet, uNight: world.night, uSnow: world.snow });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW; uniform sampler2D mN; uniform sampler2D tC; uniform sampler2D tG; uniform float uTime; uniform float uWet; uniform float uNight; uniform float uSnow; ${NOISE}${READ}${GREEN} vec4 sl(vec4 t){ t.xy = (t.xy - .5) * 5.; return t; } vec2 bump = vec2(0.); float shine = .92; vec3 lit = vec3(0.);`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 w = vW.xz, k = kUv(w); if (openAt(w) < .49) discard; vec4 a = texture2D(mA, k), b = texture2D(mB, k), c = texture2D(mC, k); vec3 N0 = normalize(texture2D(mN, k).xyz * 2. - 1.); float dist = length(cameraPosition - vW), close = smoothstep(90., 20., dist);
        vec4 g1 = sl(texture2D(tG, w * .031)), g2 = sl(texture2D(tG, w * .13)), g3 = sl(texture2D(tG, w * .011 + .37)), co = sl(texture2D(tC, w * .085)); float stone = clamp((co.w > .5 ? co.w - .3 : co.w) * 2., 0., 1.); float n = clamp(g1.w * .8 + g3.w * .55 - .2 + (g2.w - .5) * .35, 0., 1.);
        vec3 col = lawn(w, b, c, n) * (.82 + g2.z * .3); bump = g2.xy * .35 + g1.xy * .35;
        // petals under the cherry trees
        { vec2 pw = w * 1.7, pc = fract(pw) - .5 - (vec2(gh(vec3(floor(pw), 1.)), gh(vec3(floor(pw), 2.))) - .5) * .5; float pa = gh(vec3(floor(pw), 3.)) * 6.28; pc = mat2(cos(pa), -sin(pa), sin(pa), cos(pa)) * pc; col = mix(col, mix(${v3("#ff8fbd")}, ${v3("#ffd3e4")}, gh(vec3(floor(pw), 7.))), smoothstep(.2, .16, length(pc * vec2(1., 1.75))) * step(gh(vec3(floor(pw), 9.)), b.z * .75) * close); col = mix(col, ${v3("#f0a3c4")}, b.z * .32 * smoothstep(.4, .7, g1.w)); }
        // bare earth on the trails, with pebbles trodden in
        { float d = smoothstep(.25, .75, a.w + (g2.w - .5) * .7); vec3 e = mix(${v3("#8f6238")}, ${v3("#c49a62")}, g1.w * .6 + g2.w * .4); e = mix(e, ${v3("#cfc2ae")} * (.75 + co.z * .4), smoothstep(.55, .9, stone) * step(.72, co.z) * close); col = mix(col, e, d); bump = mix(bump, g2.xy * .6 + co.xy * .25 * close, d); }
        // sand: ripples, and dark where the sea has just been
        { float d = smoothstep(.3, .7, a.x + (g2.w - .5) * .4); float rp = sin(w.y * 3.1 + sin(w.x * .5) * 1.7 + g1.w * 8.); vec3 e = mix(${v3("#e8c98c")}, ${v3("#ffe9bd")}, g1.w * .7 + rp * .06 + .15); e *= mix(.62, 1., smoothstep(.15, .95, vW.y + (g1.w - .5) * .7)); col = mix(col, e, d); bump = mix(bump, g2.xy * .22 + vec2(.05, .24) * rp * close, d); shine = mix(shine, mix(.35, .9, smoothstep(.1, .8, vW.y)), d); }
        // the desert, cracked dry in places
        { float d = smoothstep(.3, .7, b.x + (g2.w - .5) * .3); vec3 e = mix(${v3("#c8713a")}, ${v3("#eeb06a")}, n); vec4 cr = texture2D(tC, w * .03); float ck = clamp((cr.w > .5 ? cr.w - .3 : cr.w) * 2., 0., 1.); e *= mix(1., .8 + .2 * smoothstep(.0, .22, ck), smoothstep(.55, .75, g3.w)); col = mix(col, e, d); bump = mix(bump, g2.xy * .5, d); }
        // rock where it's steep: broad bands, chipped edges, lighter where it faces the sky
        { float st = clamp(a.y, 0., 1.); st = smoothstep(.3, .62, st + (g1.w - .5) * .45); vec2 q = abs(N0.x) > abs(N0.z) ? vW.zy : vW.xy; vec4 r1 = sl(texture2D(tG, q * vec2(.045, .09))), r2 = sl(texture2D(tC, q * vec2(.05, .11))); float band = sin(vW.y * .85 + r1.w * 5. + g3.w * 4.) * .5 + .5, chip = clamp((r2.w > .5 ? r2.w - .3 : r2.w) * 2., 0., 1.); vec3 e = mix(mix(${v3("#6d7488")}, ${v3("#a6aab6")}, band * .55 + r1.w * .45), mix(${v3("#a5502c")}, ${v3("#e59a5c")}, band * .65 + r1.w * .35), b.x); e *= .84 + .16 * smoothstep(.0, .3, chip); e *= .82 + .3 * smoothstep(.25, .75, r1.w); e *= .86 + .3 * smoothstep(.4, .9, N0.y); col = mix(col, e, st); bump = mix(bump, r1.xy * .9 + r2.xy * .16, st); shine = mix(shine, .8, st); }
        // paving: flagstones in the square, a grid of slabs in the city and on the quay
        if (c.x > .01) { float d = smoothstep(.4, .6, c.x); vec2 pw = w - vec2(0., 10.); float R = length(pw), city = step(150., w.x); vec3 e; vec2 pb;
          if (city < .5) { float ring = floor(R / 1.6), an = atan(pw.y, pw.x) / 6.2832 * floor(ring * 5. + 6.) + ring * .37, id = gh(vec3(ring, floor(an), 2.)); vec2 f = vec2(fract(R / 1.6) - .5, fract(an) - .5), ed = abs(f); float gap = max(smoothstep(.45, .485, ed.x), smoothstep(.46, .49, ed.y)); e = mix(${v3("#b8a68e")}, ${v3("#dccdb2")}, id * .8 + g2.w * .3); e = mix(e, ${v3("#c4775a")} * (.85 + id * .3), step(.5, fract(ring / 6.)) * step(fract(ring / 6.), .67)); e = mix(e, ${v3("#7c6f60")}, gap * close); pb = f * smoothstep(.4, .48, max(ed.x, ed.y)) * 1.1 + g2.xy * .16; }
          else { vec2 q = w / 4., f = fract(q) - .5, ed = abs(f); float id = gh(vec3(floor(q), 3.)), gap = smoothstep(.475, .49, max(ed.x, ed.y)); e = mix(${v3("#6b7080")}, ${v3("#8c91a0")}, id * .6 + g2.w * .35) * (w.x > 366. ? 1.12 : 1.); e = mix(e, ${v3("#3c404c")}, gap * close); pb = f * smoothstep(.44, .485, max(ed.x, ed.y)) * .9 + g2.xy * .12; shine = mix(shine, .5, d); if (w.x < 366.) { float ln = smoothstep(.06, .02, abs(length(w - vec2(226., 24.)) - 72.)); lit += mix(${v3("#ff3aa8")}, ${v3("#2be0ff")}, .5 + .5 * sin(atan(w.y - 24., w.x - 226.) * 3. + uTime * .6)) * ln * (.5 + uNight * 3.) * d; } }
          col = mix(col, e, d); bump = mix(bump, pb, d); }
        // snow, smooth and blue in the dips
        { float d = smoothstep(.35, .65, a.z + uSnow * N0.y * .8 * smoothstep(2.4, 5., vW.y) + (g2.w - .5) * .4); vec3 e = mix(${v3("#c9ddf4")}, ${v3("#ffffff")}, g1.w * .6 + .4); col = mix(col, e, d); bump = mix(bump, g1.xy * .3 + g2.xy * .12, d); shine = mix(shine, .75, d); lit += vec3(1.6) * step(.9965, gh(floor(vec3(w * 14., 3.)))) * pow(max(0., sin(dot(w, vec2(3.1, 5.3)) + dist)), 6.) * d * close; }
        if (vW.y < .25) col *= mix(vec3(.3, .62, .72), vec3(1.), smoothstep(-3.5, .25, vW.y));
        // the grove glows faintly along its roots after dark
        lit += ${v3("#3affc8")} * b.y * uNight * smoothstep(.06, .0, abs(g3.w - .5)) * .5;
        shine = mix(shine, .3, uWet * .7); diffuseColor.rgb = col * (1. - uWet * .22);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = shine;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{ vec3 wn = normalize(N0 + vec3(bump.x, 0., bump.y) * (.25 + .75 * close)); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += lit;");
  };
  const g = new T.Group(), CH = 64, near = 32, far = 8, tiles = [];
  function tile(cx, cz, q) { // one square of land, with a skirt so the coarse ones don't leave gaps
    const st = CH / q, V = [], ix = []; for (let j = -1; j <= q + 1; j++) for (let i = -1; i <= q + 1; i++) { const x = cx + Math.min(q, Math.max(0, i)) * st, z = cz + Math.min(q, Math.max(0, j)) * st, sk = i < 0 || j < 0 || i > q || j > q; V.push(x, height(x, z) - (sk ? (q === near ? 1.2 : 5) : 0), z); }
    const w = q + 3; for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(V, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(new Float32Array(V.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); geo.setIndex(ix); geo.computeBoundingSphere(); const o = new T.Mesh(geo, m); o.receiveShadow = true; return o;
  }
  for (let z = -512; z < 512; z += CH) for (let x = -512; x < 512; x += CH) { let top = -99; for (let b = 0; b <= CH; b += 8) for (let a = 0; a <= CH; a += 8) top = Math.max(top, height(x + a, z + b)); if (top < -13) continue; const lo = tile(x, z, far); g.add(lo); tiles.push({ x: x + CH / 2, z: z + CH / 2, lo, hi: null, k: [x, z] }); }
  /** The fine version of what's close by. Builds a few at a time, so walking never hitches. */
  g.userData.near = (x, z, reach = 190, budget = 2) => { for (const t of tiles) { const d = Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) - 32; const want = d < reach; if (want && !t.hi && budget > 0) { t.hi = tile(...t.k, near); t.hi.castShadow = false; g.add(t.hi); budget--; } if (t.hi) { t.hi.visible = want; t.lo.visible = !want; if (d > reach + 260) { g.remove(t.hi); t.hi.geometry.dispose(); t.hi = null; t.lo.visible = true; } } } };
  return g;
}

// ---------- roads, laid on the ground, and bridges where they meet the river ----------
export const bridges = [];
export function makeRoads() {
  const g = new T.Group(), mat = new T.MeshStandardMaterial({ roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -24 }); bridges.length = 0;
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, { uWet: world.wet }); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 lane; varying vec2 vL; varying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvL = lane; vW = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec2 vL; varying vec3 vW; uniform float uWet; ${NOISE}`).replace("#include <color_fragment>", `#include <color_fragment>
      float x = abs(vL.x), n = gn(vW * 1.3) * .6 + gn(vW * 4.7) * .4, e = x + (n - .5) * .35; if (e > 3.55) discard; float fine = gn(vW * 19.); vec3 c = mix(${v3("#4b4d59")}, ${v3("#696b77")}, n * .7 + fine * .3); float wear = smoothstep(.25, .6, gn(vW * 2.3 + 9.));
      c = mix(c, ${v3("#ffc93c")}, smoothstep(.13, .09, x) * step(fract(vL.y / 7.), .55) * (.45 + wear * .55)); c = mix(c, ${v3("#f1efe6")}, smoothstep(.09, .05, abs(x - 3.05)) * (.4 + wear * .6)); c = mix(c, ${v3("#8d7a5c")}, smoothstep(3.1, 3.6, e) * .7); diffuseColor.rgb = c * (1. - uWet * .3);`).replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.86, .22, uWet);"); };
  for (const r of I.roads) {
    const p = r.p, S = [0]; for (let i = 1; i < p.length; i++) S.push(S[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const y = p.map(q => height(q[0], q[1]));
    // over water: a deck from bank to bank, with a gentle arch
    for (let i = 1; i < p.length - 1; i++) if (y[i] < 2) { let a = i, b = i; while (a > 0 && y[a] < 2.6) a--; while (b < p.length - 1 && y[b] < 2.6) b++; if (b - a < 2) { i = b; continue; } const y0 = y[a], y1 = y[b], L = S[b] - S[a]; for (let q = a; q <= b; q++) { const t = (S[q] - S[a]) / L; y[q] = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * Math.min(1.8, L * 0.05); } bridges.push({ p: p.slice(a, b + 1), y: y.slice(a, b + 1), w: r.k === "road" ? 4.1 : 2.2, kind: r.k }); i = b; }
    if (r.k !== "road") continue; const V = [], Ln = [], ix = [], ac = [-3.7, -1.8, 0, 1.8, 3.7];
    for (let i = 0; i < p.length; i++) for (let sub = 0; sub < (i < p.length - 1 ? 3 : 1); sub++) { const t = sub / 3, a = p[i], b = p[i + 1] ?? a, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, q0 = p[Math.max(0, i - (sub ? 0 : 1))], q1 = p[Math.min(p.length - 1, i + 1)], dx = q1[0] - q0[0], dz = q1[1] - q0[1], l = Math.hypot(dx, dz) || 1, yy = y[i] + ((y[i + 1] ?? y[i]) - y[i]) * t; for (const o of ac) { const X = x - dz / l * o, Z = z + dx / l * o; V.push(X, Math.max(height(X, Z), yy - 0.35) + 0.07, Z); Ln.push(o, S[i] + ((S[i + 1] ?? S[i]) - S[i]) * t); } }
    const rows = V.length / 15; for (let j = 0; j < rows - 1; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; ix.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(V, 3)); geo.setAttribute("lane", new T.Float32BufferAttribute(Ln, 2)); geo.setIndex(ix); geo.computeVertexNormals(); if (geo.attributes.normal.getY(0) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; geo.setIndex(ix); geo.computeVertexNormals(); }
    const o = new T.Mesh(geo, mat); o.receiveShadow = true; g.add(o);
  }
  // the bridges themselves: planks or concrete, rails and posts
  for (const b of bridges) {
    const stone = b.kind === "road", M1 = new T.MeshStandardMaterial({ color: stone ? "#b9b4ad" : "#a8733f", roughness: 0.85 }), M2 = new T.MeshStandardMaterial({ color: stone ? "#d9563c" : "#7a4e29", roughness: 0.7 }), box = new T.BoxGeometry(1, 1, 1), deck = [], rail = []; const put = (l, x, y, z, sx, sy, sz, a, p = 0) => l.push(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, a, p, "YXZ")), new T.Vector3(sx, sy, sz)));
    for (let i = 0; i < b.p.length - 1; i++) { const [x0, z0] = b.p[i], [x1, z1] = b.p[i + 1], dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), a = -Math.atan2(dz, dx), y0 = b.y[i], y1 = b.y[i + 1], pt = Math.atan2(y1 - y0, l), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, my = (y0 + y1) / 2; put(deck, mx, my - 0.27, mz, l * 1.04, 0.6, b.w * 2 + 0.5, a, pt); for (const s of [-1, 1]) { const ox = -dz / l * s * b.w, oz = dx / l * s * b.w; put(rail, mx + ox, my + 1.0, mz + oz, l * 1.05, 0.16, 0.2, a, pt); put(rail, mx + ox, my + 0.55, mz + oz, l * 1.05, 0.1, 0.12, a, pt); put(rail, x0 + ox, y0 + 0.5, z0 + oz, 0.24, 1.3, 0.24, a); if (stone && i % 3 === 1) put(deck, x0 + ox * 0.75, y0 - 4, z0 + oz * 0.75, 1, 7.4, 1, a); else if (!stone) put(rail, x0 + ox * 0.9, y0 - 2, z0 + oz * 0.9, 0.3, 4, 0.3, a); } }
    for (const [l, m] of [[deck, M1], [rail, M2]]) { const im = new T.InstancedMesh(box, m, l.length); l.forEach((q, i) => im.setMatrixAt(i, q)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); }
  }
  return g;
}
/** The top of a bridge at a spot, or -99. */
export function bridgeAt(x, z) { for (const b of bridges) for (let i = 0; i < b.p.length - 1; i++) { const [ax, az] = b.p[i], [bx, bz] = b.p[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = ((x - ax) * dx + (z - az) * dz) / l2; if (t < -0.05 || t > 1.05) continue; if (Math.hypot(x - ax - dx * t, z - az - dz * t) < b.w) return b.y[i] + (b.y[i + 1] - b.y[i]) * t + 0.05; } return -99; }

// ---------- the sea, the lake and the river: one sheet of water, colored by how deep it is ----------
export function makeSea(sky) {
  const U = { ...sky.u, ...reads(), uNight: world.night, fogC: { value: lin("#cfe8ff") } };
  const m = new T.Mesh(new T.PlaneGeometry(3600, 3600, 60, 60).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: "varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }", fragmentShader: `varying vec3 w; uniform float time; uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 sunD; uniform vec3 sunC; uniform float uNight; uniform vec3 fogC; ${NOISE}${READ}
    float wave(vec2 p){ return gn(vec3(p + time * .3, time * .28)) * .6 + gn(vec3(p * 2.3 - time * .36, time * .35 + 5.)) * .3 + gn(vec3(p * 5.3 + time * .45, 9.)) * .12; }
    vec2 cell(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float q = gh(vec3(i + g, 1.)), r = gh(vec3(i + g, 2.)); vec2 o = .5 + .42 * sin(time * .55 + 6.283 * vec2(q, r)); float d = length(g + o - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return vec2(a, b); }
    void main(){ vec3 v = normalize(cameraPosition - w); float dist = length(cameraPosition - w), out_ = step(511., max(abs(w.x), abs(w.z))); float deep = out_ > .5 ? 14. : max(0., -groundY(w.xz)); if (deep <= 0.) discard; float k = 1. / (1. + dist * .012); vec2 p = w.xz * .32; float e = .08, a = wave(p); vec3 n = normalize(vec3(-(wave(p + vec2(e, 0.)) - a) / e * .3 * k, 1., -(wave(p + vec2(0., e)) - a) / e * .3 * k));
      vec3 c = mix(${v3("#62e6d6")}, ${v3("#1fa8d8")}, smoothstep(.2, 4., deep)); c = mix(c, ${v3("#0f62b8")}, smoothstep(3.5, 13., deep)); vec3 day = c * (.42 + .5 * max(sunD.y, 0.) + dot(low, vec3(.16))); c = mix(day, c * vec3(.1, .15, .28), uNight * .9);
      float f = .02 + .98 * pow(1. - max(dot(n, v), 0.), 5.); vec3 r = reflect(-v, n); r.y = abs(r.y); vec3 s = mix(low, mix(mid, top, smoothstep(.12, .75, r.y)), smoothstep(0., .22, r.y)); c = mix(c, s, clamp(f, 0., .72));
      vec2 q = cell(w.xz * .34 + (a - .5) * .5); float web = smoothstep(.09, .02, q.y - q.x) * smoothstep(120., 30., dist) * (.25 + .5 * smoothstep(5., .5, deep)); float lap = sin(deep * 5.5 + time * 1.5 + gn(vec3(w.xz * .25, 2.)) * 5.), foam = smoothstep(.55, .9, lap) * smoothstep(1.35, .25, deep) + smoothstep(.34, .1, deep + (a - .5) * .3); vec3 white = vec3(.95) * (1. - uNight * .75); c = mix(c, white, clamp(foam * .85 + web * .5, 0., .92));
      c += sunC * pow(max(dot(r, sunD), 0.), 380.) * 10.; c = mix(c, fogC, smoothstep(260., 1500., dist)); float al = mix(.5, .94, smoothstep(.1, 3.2, deep)); al = max(al, max(foam, f)); gl_FragColor = vec4(c, clamp(al, 0., 1.) * smoothstep(0., .06, deep)); }` }));
  m.renderOrder = 2; m.frustumCulled = false; m.userData.u = U; return m;
}

// ---------- grass: a patch that travels with you, planted from the same map as the ground ----------
export function makeGrass(phone) {
  const g = new T.Group(), sets = [];
  const blade = (n, spread, tall, wide, seed) => { const P = [], K = []; let a = seed; const r = () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; for (let i = 0; i < n; i++) { const an = r() * 6.283, d = Math.sqrt(r()) * spread, x = Math.cos(an) * d, z = Math.sin(an) * d, t = r() * 6.283, c = Math.cos(t), s = Math.sin(t), h = tall * (0.6 + r() * 0.6), w = wide * (0.7 + r() * 0.6), lean = (r() - 0.3) * h * 0.55, L = [[-w, 0], [w, 0], [-w * 0.72, h * 0.5], [w * 0.72, h * 0.5], [0, h]], q = [0, 1, 2, 2, 1, 3, 2, 3, 4]; for (const k of q) { const [u, y] = L[k], b = lean * (y / h) ** 2; P.push(x + u * c - b * s, y, z + u * s + b * c); K.push(y / h); } } return [P, K]; };
  function patch({ count, size, n, spread, tall, wide, flower = 0, seed = 5 }) {
    const [P, K] = blade(n, spread, tall, wide, seed), geo = new T.InstancedBufferGeometry(), off = new Float32Array(count * 4); let a = seed * 77; const r = () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; for (let i = 0; i < off.length; i++) off[i] = r();
    geo.setAttribute("position", new T.Float32BufferAttribute(P, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(new Float32Array(P.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); geo.setAttribute("up", new T.Float32BufferAttribute(K, 1)); geo.setAttribute("spot", new T.InstancedBufferAttribute(off, 4)); geo.instanceCount = count;
    const m = new T.MeshStandardMaterial({ roughness: 0.75, side: T.DoubleSide }), ctr = { value: new T.Vector2() };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, reads(), { mN: { value: tex.N }, uTime: world.time, uWind: world.wind, uHero: world.hero, uCtr: ctr, uSunD: world.sunD, uSunC: world.sunC, uSnow: world.snow });
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute float up; attribute vec4 spot; varying float vUp; varying vec3 vCol; varying vec3 vPos; uniform float uTime; uniform float uWind; uniform vec3 uHero; uniform vec2 uCtr; uniform float uSnow; uniform sampler2D mN; ${NOISE}${READ}${GREEN}`)
        .replace("#include <beginnormal_vertex>", `vec2 sp = spot.xy * ${size.toFixed(1)}; sp += floor((uCtr - sp) / ${size.toFixed(1)} + .5) * ${size.toFixed(1)}; vec4 kb = texture2D(mB, kUv(sp)), kc = texture2D(mC, kUv(sp)); vec3 gN = normalize(texture2D(mN, kUv(sp)).xyz * 2. - 1.); vec3 objectNormal = normalize(gN + vec3(0., .4, 0.));`)
        .replace("#include <begin_vertex>", `float far_ = length(sp - uCtr) / ${(size / 2).toFixed(1)}; float n = clamp(gn(vec3(sp * .09, 1.)) * .7 + gn(vec3(sp * .4, 4.)) * .3, 0., 1.); float keep = smoothstep(.25, .75, kb.w + (spot.z - .5) * .5) * smoothstep(1., .78, far_); ${flower ? `keep *= step(.56, gn(vec3(sp * .05, 8.)) + spot.w * .12);` : ""} keep *= step(.6, openAt(sp)); float hh = keep * (.62 + n * .75) * mix(1., 1.5, kc.y) * (1. - uSnow * .6);
          float an = spot.w * 6.283; mat2 R = mat2(cos(an), -sin(an), sin(an), cos(an)); vec3 transformed = position; transformed.xz = R * transformed.xz * (.6 + keep * .5); transformed.y *= hh; float b2 = up * up * hh;
          float gust = gn(vec3(sp * .045 - uTime * vec2(.55, .25), uTime * .1)); vec2 wd = vec2(.85, .5) * (gust * 1.1 - .2 + sin(uTime * 2.6 + sp.x * .9 + sp.y * .7) * .1) * uWind * .42; transformed.xz += wd * b2; transformed.y -= dot(wd, wd) * b2 * .6; vec2 aw = sp - uHero.xz; float hd = length(aw); transformed.xz += normalize(aw + .001) * smoothstep(1.1, .2, hd) * b2 * .75 * step(abs(uHero.y - groundY(sp)), 1.2); transformed.y *= 1. - smoothstep(.9, .1, hd) * .5;
          transformed += vec3(sp.x, groundY(sp) - .03, sp.y); if (keep < .05) transformed = vec3(0., -99., 0.); vUp = up; vPos = transformed; vCol = lawn(sp, kb, kc, clamp(n + (spot.z - .5) * .3, 0., 1.)); ${flower ? "vCol = mix(vCol, spot.z < .3 ? vec3(1., .32, .4) : spot.z < .55 ? vec3(1., .82, .15) : spot.z < .8 ? vec3(1.) : vec3(.5, .4, 1.), smoothstep(.6, .7, up));" : ""} vCol = mix(vCol, vec3(.9, .95, 1.), uSnow * .7 * up);`)
        .replace("#include <project_vertex>", "vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;").replace("#include <worldpos_vertex>", "vec4 worldPosition = vec4(transformed, 1.);");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vUp; varying vec3 vCol; varying vec3 vPos; uniform vec3 uSunD; uniform vec3 uSunC;").replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = vCol * mix(.62, 1.32, vUp);").replace("#include <normal_fragment_begin>", T.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, "float faceDirection = 1.0;"))
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{ vec3 e = normalize(cameraPosition - vPos); totalEmissiveRadiance += vCol * uSunC * pow(max(0., dot(-e, uSunD)), 3.) * vUp * .35; }");
    };
    m.customProgramCacheKey = () => `grass${size}${flower}`; const o = new T.Mesh(geo, m); o.frustumCulled = false; o.receiveShadow = true; g.add(o); sets.push(ctr);
  }
  const q = phone ? 0.36 : 1;
  patch({ count: Math.round(15000 * q), size: 46, n: 6, spread: 0.34, tall: 0.46, wide: 0.034, seed: 5 }); patch({ count: Math.round(17000 * q), size: 128, n: 4, spread: 0.6, tall: 0.56, wide: 0.075, seed: 8 }); patch({ count: Math.round(2600 * q), size: 90, n: 3, spread: 0.3, tall: 0.62, wide: 0.05, flower: 1, seed: 11 });
  g.userData.at = (x, z) => { for (const c of sets) c.value.set(x, z); }; return g;
}

// ---------- the walls underground ----------
export function caveMat(renderer) {
  const P = patterns(renderer), m = new T.MeshStandardMaterial({ roughness: 0.9, side: T.DoubleSide }); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, reads(), { tC: { value: P.c }, tG: { value: P.g }, uNight: world.night, uTime: world.time });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec3 vWn;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = position; vWn = normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW; varying vec3 vWn; uniform sampler2D tC; uniform sampler2D tG; uniform float uNight; uniform float uTime; ${NOISE}${READ} vec4 sl(vec4 t){ t.xy = (t.xy - .5) * 5.; return t; } vec3 nb; vec3 lit = vec3(0.); float sky_ = 1.;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float gy = groundY(vW.xz); if (vW.y > gy + .02) discard; float deep = gy - vW.y; vec3 N = normalize(vWn), W = pow(abs(N), vec3(4.)); W /= W.x + W.y + W.z;
        vec4 gx = sl(texture2D(tG, vW.zy * .12)), gt = sl(texture2D(tG, vW.xz * .12)), gz = sl(texture2D(tG, vW.xy * .12)), cx = sl(texture2D(tC, vW.zy * vec2(.07, .1))), ct = sl(texture2D(tC, vW.xz * .09)), cz = sl(texture2D(tC, vW.xy * vec2(.07, .1))); float g = gx.w * W.x + gt.w * W.y + gz.w * W.z; vec3 st = vec3(cx.w, ct.w, cz.w); st = clamp(mix(st, st - .3, step(.5, st)) * 2., 0., 1.); float chip = dot(st, W); vec2 b2 = (cx.xy * W.x + cz.xy * W.z) * .45 + (gx.xy * W.x + gz.xy * W.z) * .7;
        float n = gn(vW * .11), band = sin(vW.y * 1.3 + g * 4. + n * 5.) * .5 + .5; vec3 c = mix(${v3("#6a6472")}, ${v3("#a79d9c")}, g * .7 + band * .3);
        float mesa = smoothstep(120., 60., length(vW.xz - vec2(250., 272.))), glow = smoothstep(75., 40., length(vW.xz - vec2(256., -232.))), old = smoothstep(60., 30., length(vW.xz - vec2(-380., 74.))), ice = smoothstep(80., 45., length(vW.xz - vec2(-110., -225.))); c = mix(c, mix(${v3("#8a4a30")}, ${v3("#d08a58")}, g * .6 + band * .4), mesa); c = mix(c, mix(${v3("#2f5470")}, ${v3("#6a7fb8")}, g), glow * .85); c = mix(c, mix(${v3("#8f8468")}, ${v3("#cfc09a")}, g), old * .8); c = mix(c, mix(${v3("#7fb0d8")}, ${v3("#e8f6ff")}, g), ice * .85);
        c *= .72 + .28 * smoothstep(.05, .4, chip); float fl = smoothstep(.55, .85, N.y); vec3 dirt = mix(${v3("#6b4c34")}, ${v3("#b08a5e")}, gt.w * .7 + n * .3); dirt = mix(dirt, mix(${v3("#8fc4b8")}, ${v3("#4a8f7a")}, gt.w), glow * .6); dirt = mix(dirt, ${v3("#eaf6ff")}, ice * .7); c = mix(c, dirt, fl * .8); c = mix(c, mix(${v3("#4c7a2a")}, ${v3("#86b84a")}, g), smoothstep(3.4, .6, deep) * smoothstep(.1, .5, N.y + g * .5));
        { vec3 q = vW * 2.4; vec3 i = floor(q); float r = gh(i); if (r > .972) { vec3 f = fract(q) - .5; float k = smoothstep(.34, .1, length(f)) * (.5 + .5 * sin(uTime * 1.5 + r * 900.)); vec3 oc = r > .991 ? vec3(1., .78, .25) : mix(vec3(1., .6, .42), vec3(.35, 1., .85), glow); c = mix(c, oc, k); lit += oc * k * .35; } }
        lit += vec3(.2, 1., .8) * glow * smoothstep(.055, .0, abs(gn(vW * .22) - .5)) * .5; sky_ = smoothstep(7., .3, deep); nb = vec3(b2.x * W.z, b2.y * (W.x + W.z), b2.x * W.x) + vec3(gt.x, 0., gt.y) * W.y * .8; diffuseColor.rgb = c;`)
      .replace("#include <normal_fragment_begin>", T.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, "float faceDirection = 1.0;")).replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(normalize(N + nb * .5), 0.)).xyz);").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += lit;")
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= .25 + .75 * sky_; reflectedLight.indirectSpecular *= sky_;");
  }; return m;
}
