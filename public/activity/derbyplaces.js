// The places past the desk: seven more worlds for Desk Derby and Desk Derby GP. The models come from Stat Stick's lands, the
// ground is worked out by the graphics card as you drive over it, and the skies are painted here when a race loads.
import * as T from "./three-0.187-full.js";
import * as art from "./derbyart.js";
import { PROPS } from "./derbyworld.js";

const NOISE = `float ph(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float pn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(ph(i), ph(i + vec2(1, 0)), f.x), mix(ph(i + vec2(0, 1)), ph(i + vec2(1, 1)), f.x), f.y); }
float pf(vec2 x){ return pn(x) * .5 + pn(x * 2.1 + 7.) * .28 + pn(x * 4.3 + 3.) * .15 + pn(x * 9.1) * .07; }
float caus(vec2 w){ float c = 0.; for (int q = 0; q < 3; q++) { w += vec2(sin(w.y * 1.9 + uTime * .7), cos(w.x * 1.7 - uTime * .6)) * .6; c += .33 * pow(1. - abs(sin(w.x + cos(w.y))), 5.); } return c; }\n`;
/** A surface from a few lines of shader: w is where you are in meters, u is across and along the road. It sets col, rough, hgt and glow. */
function made(key, code, o = {}) {
  const m = new T.MeshPhysicalMaterial({ roughness: 1, clearcoat: o.coat ?? 0, clearcoatRoughness: 0.12, metalness: o.metal ?? 0, envMapIntensity: o.env ?? 1 });
  return art.surface(m, "pl" + key, s => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float shade; varying float vShade; varying vec3 vAt; varying vec2 vU;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvShade = shade; vAt = position; vU = uv;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vShade; varying vec3 vAt; varying vec2 vU;").replace("void main() {", NOISE + "vec3 col = vec3(.5), glow = vec3(0.); float rough = .8, hgt = 0.;\nvoid main() {")
      .replace("#include <color_fragment>", `#include <color_fragment>\n{ vec2 w = vAt.xz, u = vU; float px = max(length(dFdx(w)), length(dFdy(w))), near = 1. - smoothstep(.05, .35, px); ${code} }\ndiffuseColor.rgb = col;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = rough;")
      .replace("#include <normal_fragment_maps>", "{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det) * (clamp(dFdx(hgt), -.2, .2) * r1 + clamp(dFdy(hgt), -.2, .2) * r2); normal = normalize(abs(det) * normal - gr); }")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += glow;")
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= vShade; reflectedLight.indirectSpecular *= vShade * vShade; reflectedLight.directDiffuse *= mix(.55, 1., vShade);");
  });
}
const PLANKS = (dir, wide, long, a, b) => `vec2 q = ${dir ? "w.yx" : "w"}; float pr = floor(q.x / ${wide}), po = q.y / ${long} + ph(vec2(pr, 1.)) * 5.; float ed = max(smoothstep(.455, .485, abs(fract(q.x / ${wide}) - .5)), smoothstep(.493, .497, abs(fract(po) - .5))), id = ph(vec2(pr, floor(po))); float gr = pn(vec2(q.x * 8. + id * 40., q.y * .9)) * .6 + pn(vec2(q.x * 24., q.y * 1.7 + id * 9.)) * .4;
  col = mix(vec3(${a}), vec3(${b}), id) * (.7 + gr * .55); col = mix(col, col * .12, ed); hgt = (gr * .012 - ed * .05) * near; rough = .5 + gr * .25;`;
const PLACE = {
  cove: {
    lane: [PLANKS(1, "1.15", "7.", ".50,.33,.19", ".72,.52,.33") + " float sd = smoothstep(.56, .72, pf(w * .35)); col = mix(col, vec3(.86, .68, .42), sd * .9); rough = mix(rough, .95, sd); hgt = mix(hgt, .03 * pn(w * 3.), sd);", {}],
    side: ["float n = pf(w * .028 + 4.); float sea = smoothstep(.5, .56, n); float rp = sin(w.y * 2.6 + sin(w.x * .4) * 1.6 + pn(w * .6) * 5.); col = mix(vec3(.80, .58, .32), vec3(.93, .74, .47), pn(w * .5)) * (1. + rp * .05); hgt = rp * .02 * (1. - sea) * near; float dp = smoothstep(.54, .74, n); vec3 wt = mix(vec3(.10, .62, .62), vec3(.02, .22, .42), dp); float wv = pf(w * .5 + uTime * .22); float fo = smoothstep(.03, .0, abs(n - .535 - .012 * sin(uTime * .8 + w.x * .2))); col = mix(col, wt, sea); col = mix(col, vec3(.95), max(fo, smoothstep(.02, .0, abs(wv - .5)) * sea * .35 * near)); rough = mix(.92, .08, sea * (1. - fo)); hgt += sea * wv * .12; glow = vec3(.05, .35, .35) * caus(w * .35) * sea * (1. - dp) * .5;", {}]
  },
  sugar: {
    lane: ["vec2 q = w / 1.9; vec2 f = fract(q) - .5; float e = max(abs(f.x), abs(f.y)); float bar = smoothstep(.47, .40, e), in_ = smoothstep(.36, .33, e); col = mix(vec3(.045, .014, .007), vec3(.145, .05, .022), bar) * (.92 + .16 * ph(floor(q))); hgt = (bar * .10 - in_ * .03) * near; rough = .32; float cr = smoothstep(.55, .62, pf(w * .22)); col = mix(col, vec3(.98, .80, .86), cr); hgt = mix(hgt, .06 + .02 * pn(w * 2.), cr); float edge_ = smoothstep(.44, .49, abs(u.x - .5)); col = mix(col, vec3(1., .93, .88), edge_);", { coat: 0.7 }],
    side: ["float sw = pf(w * .12); vec2 c = fract(w / 9.) - .5; float an = sin(length(c) * 34. - atan(c.y, c.x) * 2. + ph(floor(w / 9.)) * 9.); float dk = smoothstep(.46, .40, length(c)) * step(.35, ph(floor(w / 9.) + 2.)); col = mix(vec3(.86, .26, .46), vec3(.96, .5, .66), sw); col = mix(col, vec3(1., .94, .95), smoothstep(-.1, .3, an) * dk * .8); hgt = (.05 * sw + an * .015 * dk); rough = .45; vec2 sp = fract(w * 1.3) - .5; float sa = ph(floor(w * 1.3)) * 6.28; float br = smoothstep(.09, .06, abs(dot(sp, vec2(cos(sa), sin(sa))))) * smoothstep(.27, .23, length(sp)) * step(.5, ph(floor(w * 1.3) + 5.)); col = mix(col, .5 + .5 * cos(vec3(0., 2.1, 4.2) + sa * 2.), br * near); hgt += br * .03 * near;", { coat: 0.4 }]
  },
  books: {
    lane: ["float x = abs(u.x - .5) * 2.; vec2 d = vec2((u.x - .5) * 14.4, w.y * 0. + u.y * 14.4); vec2 r = abs(fract(d / 2.4) - .5); float di = smoothstep(.055, .02, abs(r.x + r.y - .5)); float bo = smoothstep(.02, .008, abs(x - .80)) + smoothstep(.014, .006, abs(x - .74)); float tuft = pn(d * 26.) * .5 + pn(d * 60.) * .5; col = mix(vec3(.20, .012, .025), vec3(.62, .34, .08), clamp(di * step(x, .72) * .8 + bo + smoothstep(.93, .95, x), 0., 1.)) * (.72 + tuft * .5); hgt = tuft * .02 * near; rough = .96;", { env: 0.5 }],
    side: [PLANKS(0, "2.4", "17.", ".24,.11,.05", ".40,.21,.10") + " rough *= .62;", { coat: 0.35 }]
  },
  deep: {
    lane: ["vec2 q = w / vec2(2.3, 1.5); q.x += .5 * mod(floor(q.y), 2.); vec2 f = abs(fract(q) - .5); float g = max(smoothstep(.44, .49, f.x), smoothstep(.42, .485, f.y)); float id = ph(floor(q)); col = mix(vec3(.20, .42, .45), vec3(.42, .62, .60), id) * (.75 + .4 * pf(w * 1.2)); col = mix(col, vec3(.05, .14, .16), g); float mo = smoothstep(.5, .66, pf(w * .4 + 9.)); col = mix(col, vec3(.10, .36, .26), mo * .7); hgt = (-g * .08 + .02 * pn(w * 4.)) * near; rough = .55; glow = vec3(.12, .5, .6) * caus(w * .55) * .55;", {}],
    side: ["float n = pf(w * .07); float rp = sin(w.y * 2. + sin(w.x * .5) * 2. + pn(w * .5) * 5.); col = mix(vec3(.07, .24, .33), vec3(.24, .44, .46), n) * (1. + rp * .06); float al = smoothstep(.55, .7, pf(w * .16 + 5.)); col = mix(col, vec3(.05, .26, .22), al); hgt = rp * .02 * near; rough = .85; glow = vec3(.08, .42, .55) * caus(w * .32) * .6;", {}]
  },
  rust: {
    lane: ["vec2 q = w / vec2(3.6, 3.6); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float e = max(abs(f.x), abs(f.y)); float ga = smoothstep(.478, .488, e), rv = smoothstep(.035, .02, length(abs(f) - .43)); float ru = smoothstep(.42, .72, pf(w * .45)); vec2 dd = fract(w * 2.4) - .5; float dm = smoothstep(.09, .05, abs(abs(dd.x) - abs(dd.y))) * near; col = mix(vec3(.34, .33, .33) * (1. + dm * .3), vec3(.44, .17, .06), ru) * (.8 + .35 * ph(floor(q))); col = mix(col, vec3(.02), ga); float x = abs(u.x - .5) * 2.; float hz = step(.5, fract((w.x + w.y) * .28)); col = mix(col, mix(vec3(.05), vec3(.95, .62, .06), hz), smoothstep(.88, .9, x)); hgt = (rv * .03 + dm * .02 - ga * .06) * near; rough = mix(.38, .9, ru);", { metal: 0.45 }],
    side: ["vec2 q = w / 7.; q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float e = max(abs(f.x), abs(f.y)); float ga = smoothstep(.484, .49, e); float ru = smoothstep(.3, .75, pf(w * .16)); col = mix(vec3(.20, .17, .15), vec3(.33, .13, .05), ru) * (.7 + .4 * ph(floor(q))); col = mix(col, vec3(.015), ga); hgt = -ga * .08 * near; rough = .75; glow = vec3(1., .33, .05) * ga * step(.72, ph(floor(q) + 3.)) * (1.2 + .5 * sin(uTime * 1.3 + w.x * .3)); float oil = smoothstep(.62, .66, pf(w * .09 + 30.)); col = mix(col, vec3(.012, .01, .014), oil); rough = mix(rough, .06, oil); glow *= 1. - oil;", { metal: 0.3 }]
  },
  cloud: {
    lane: ["vec2 q = w / vec2(4.8, 3.2); q.x += .5 * mod(floor(q.y), 2.); vec2 f = abs(fract(q) - .5) * vec2(4.8, 3.2); float g = max(smoothstep(2.32, 2.36, f.x), smoothstep(1.52, 1.56, f.y)); float v = pf(w * .5); float ve = smoothstep(.04, .0, abs(v - .5)); col = mix(vec3(.52, .49, .45), vec3(.40, .41, .48), ph(floor(q)) * .8) - ve * .18; col = mix(col, vec3(.75, .42, .09), g); float x = abs(u.x - .5) * 2.; col = mix(col, vec3(.75, .42, .09), smoothstep(.02, .01, abs(x - .82))); rough = .18; hgt = -g * .02 * near;", { coat: 0.6 }],
    side: ["float t = uTime * .05; float n = pf(w * .035 + t) * .7 + pf(w * .12 - t * 1.7) * .3; col = mix(vec3(.38, .55, .92), vec3(1.), smoothstep(.3, .62, n)); hgt = n * 2.4; rough = 1.; glow = vec3(.10, .09, .10) * smoothstep(.4, .7, n);", { env: 1.2 }]
  },
  neon: {
    lane: ["float wet = smoothstep(.45, .6, pf(w * .12)); float gr = pn(w * 14.) * .5 + pn(w * 33.) * .5; col = vec3(.022, .021, .035) * (.7 + gr * .7); rough = mix(.62, .05, wet); hgt = gr * .012 * near * (1. - wet); float x = (u.x - .5) * 2.; float da = step(.45, fract(u.y * 4.)); float ln = smoothstep(.016, .008, abs(abs(x) - .34)) * da; float ed = smoothstep(.02, .01, abs(abs(x) - .93)); float pu = .6 + .8 * pow(.5 + .5 * sin(u.y * 9. - uTime * 6.), 6.); glow = vec3(.1, 1.1, 1.6) * ln * pu + vec3(1.7, .12, .9) * ed * pu;", { coat: 1 }],
    side: ["vec2 q = abs(fract(w / 6.) - .5); float d = max(q.x, q.y); float px2 = px / 6.; float ln = smoothstep(.485 - px2, .497, d); float wet = smoothstep(.4, .62, pf(w * .06)); col = vec3(.016, .014, .035); rough = mix(.5, .07, wet); vec2 c = floor(w / 6.); float bl = step(.95, ph(c + floor(uTime * .7 + ph(c) * 5.))); vec3 a = mix(vec3(1.4, .1, .9), vec3(.1, .8, 1.5), .5 + .5 * sin(w.x * .02 + w.y * .013)); glow = a * (ln * .7 + bl * .22 * step(d, .46));", { coat: 0.7 }]
  }
};
export const PLACES = ["cove", "sugar", "books", "deep", "rust", "cloud", "neon"], FIRST = 5; // where they start in LOOK

// ---- models: the same ones as in Stat Stick, painted once and kept ----
const TINT = { coral_a: ["coral", "#ff5f6f"], coral_b: ["coral", "#b06bff"], coral_c: ["coral", "#ffae3f"], lolly_a: ["lolly", "#ff4f8b"], lolly_b: ["lolly", "#4fc3ff"], drops: ["gumdrops", "#ff5f8f"], drops_b: ["gumdrops", "#8fdc4a"], book_a: ["books", "#a83a3a"], book_b: ["books", "#2f6a9a"], blocks_a: ["blocks", "#3a8fe0"], blocks_b: ["blocks", "#ffb52a"], sign_a: ["sign", "#ff3fa8"], sign_b: ["sign", "#27e0ff"], cryst_a: ["crystals", "#27e0ff"], cryst_b: ["crystals", "#ffd06a"], cactus: ["cactus_tall", "#5aa04a"], tower: ["spire", "#5f7090"], shroom_a: ["shroom_big", "#d8432f"], alien_a: ["alien", "#6bffd0"] };
function paint(id) {
  if (art.geo(id)) return; const [from, hex] = TINT[id] ?? [], src = art.geo(from); if (!src) return; const g = new T.BufferGeometry(), c = new T.Color(hex).convertLinearToSRGB(), k = [c.r, c.g, c.b], a = src.attributes.tint, o = src.attributes.orm, t = new Uint8Array(a.array); for (let i = 0; i < a.count; i++) { const p = o.array[i * 4 + 3] / 255; if (p) for (let j = 0; j < 3; j++) t[i * 4 + j] *= 1 + (k[j] - 1) * p; }
  for (const [n, q] of Object.entries(src.attributes)) g.setAttribute(n, n === "tint" ? new T.BufferAttribute(t, 4, true) : q); g.setIndex(src.index); g.boundingSphere = src.boundingSphere; g.userData.keep = true; art.addGeo(id, g);
}
const R = (r, h, more = {}) => ({ r, h, ...more });
Object.assign(PROPS, { palm: R(0.6, 3), coral_a: R(0.8, 1.5), coral_b: R(0.8, 1.5), coral_c: R(0.8, 1.5), kelp: R(0.6, 3), lolly_a: R(0.55, 2.8), lolly_b: R(0.55, 2.8), drops: R(1, 0.9), drops_b: R(1, 0.9), cactus: R(0.7, 2.6), bones: R(1, 1), tomb: R(0.8, 1.2), pumpkins: R(0.9, 0.9), pillar: R(0.65, 2.6), cloudpuff: R(1.1, 1.1), gears: R(1.1, 1.6), pipes: R(0.9, 1.8), book_a: R(0.9, 1), book_b: R(0.9, 1), candles: R(0.7, 1), tower: R(1, 3), blocks_a: R(1.2, 1.6), blocks_b: R(1.2, 1.6), sign_a: R(0.6, 2.5), sign_b: R(0.6, 2.5), hoard: R(1.1, 0.8), lantern: R(0.6, 1.4), cryst_a: R(0.9, 1.6), cryst_b: R(0.9, 1.6), rocks: R(1, 1), gifts: R(1.1, 1.1), tree_cherry: R(0.7, 3), shroom_a: R(1, 2), alien_a: R(0.6, 2.2), monolith: R(0.8, 2.4) });

// ---- skies ----
const hex = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), sat = v => Math.max(0, Math.min(1, v)), ease = (a, b, v) => { const k = sat((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const TAB = (() => { let a = 5; return Float32Array.from({ length: 65536 }, () => (a = (Math.imul(a, 1103515245) + 12345) >>> 0) / 4294967296); })(), at = (x, y, z) => TAB[(Math.imul(x, 73) ^ Math.imul(y, 1931) ^ Math.imul(z, 28411)) & 65535];
function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), l = (a, b, t) => a + (b - a) * t; return l(l(l(at(i, j, k), at(i + 1, j, k), u), l(at(i, j + 1, k), at(i + 1, j + 1, k), u), v), l(l(at(i, j, k + 1), at(i + 1, j, k + 1), u), l(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), v), w); }
const cloud = (x, y, z) => noise(x, y, z) * 0.52 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.27 + noise(x * 4.4, y * 4.4, z * 4.4) * 0.14 + noise(x * 9, y * 9, z * 9) * 0.07;
const SKY = {
  cove: { top: "#1f7fd0", mid: "#7fd0ee", low: "#fff0cf", floor: "#d8b981", puff: ["#ffffff", 0.5], sun: ["#fff0c8", 0.9] },
  sugar: { top: "#ff86bd", mid: "#ffc4de", low: "#fff2dd", floor: "#f0a6c6", puff: ["#ffffff", 0.46], sun: ["#fff3e0", 0.5] },
  books: { top: "#140b07", mid: "#3a2113", low: "#a8672f", floor: "#24130a", sun: ["#ffc070", 0.3], shelf: 1 },
  deep: { top: "#1c8fb0", mid: "#0b4a70", low: "#0f5f7c", floor: "#062a42", rays: 1, sun: ["#bff6ff", 0.8] },
  rust: { top: "#3a2c28", mid: "#8a5a3c", low: "#f0a860", floor: "#3a2a20", puff: ["#c98a5a", 0.42], sun: ["#ffb060", 0.6], town: "#2a1d18" },
  cloud: { top: "#1f62d8", mid: "#7fb4ff", low: "#ffe9c4", floor: "#a9c6f6", puff: ["#ffffff", 0.42], sun: ["#fff2cc", 1] },
  neon: { top: "#05041a", mid: "#170c48", low: "#c0247c", floor: "#07060f", stars: 1, town: "#090614", lit: 1, sun: ["#ff5fc0", 0.4] }
};
function sky(id, sunAt) {
  const S = SKY[id], c = Object.fromEntries(["top", "mid", "low", "floor"].map(k => [k, hex(S[k])])), L = Math.hypot(...sunAt), sn = sunAt.map(v => v / L), sc = hex(S.sun[0]), pc = S.puff && hex(S.puff[0]), tc = S.town && hex(S.town);
  return (x, y, z, sharp) => {
    let o = y < 0 ? mix(c.low, c.floor, ease(0, -0.12, y)) : y < 0.28 ? mix(c.low, c.mid, ease(0, 0.28, y)) : mix(c.mid, c.top, ease(0.28, 0.95, y)); const s = Math.max(0, x * sn[0] + y * sn[1] + z * sn[2]), a = Math.atan2(z, x);
    if (S.puff && y > -0.02) { const h = 1 / (y + 0.16), n = cloud(x * h * 1.2 + 9, 3.1, z * h * 1.2), k = ease(S.puff[1], S.puff[1] + 0.2, n) * ease(0.0, 0.12, y) * 0.92; o = mix(o, mix(pc, c.mid, ease(0.62, 0.85, n) * 0.35), k); }
    if (S.rays && y > 0) { const n = noise(a * 9, 1, 2) * 0.6 + noise(a * 23, 4, 1) * 0.4; o = o.map((v, i) => v + [0.25, 0.75, 0.85][i] * n * ease(0.05, 0.9, y) * 0.55); }
    if (S.stars && sharp && y > 0.05) { const q = 150, i = Math.floor(x * q), j = Math.floor(y * q), k = Math.floor(z * q); if (at(i, j, k) > 0.9965) o = o.map(v => v + at(k, i, j) * 1.6); }
    if (S.shelf && y > -0.02) { const col = Math.floor((a + 3.1416) * 28), row = Math.floor(y * 9), f = (y * 9) % 1, tall = 0.55 + at(col, row, 3) * 0.36, bay = Math.floor((a + 3.1416) * 3.5), fr = ((a + 3.1416) * 3.5) % 1; if (y < 0.72) { const b = [[0.3, 0.06, 0.05], [0.06, 0.13, 0.25], [0.08, 0.2, 0.1], [0.3, 0.2, 0.08], [0.2, 0.08, 0.22]][Math.floor(at(col, row, bay) * 5)]; o = fr < 0.05 || f < 0.1 ? [0.11, 0.05, 0.022] : f < tall ? b.map(v => v * (0.6 + at(col, 9, row) * 0.7)) : [0.018, 0.008, 0.004]; const g = ease(0.7, 0, y) * 0.5 + 0.45; o = o.map((v, i) => v * g * [1.25, 1, 0.8][i]); } }
    if (S.town && y > -0.03) { const col = Math.floor((a + 3.1416) * 17), hgt = 0.05 + at(col, 1, 2) * (S.lit ? 0.3 : 0.13), hh = Math.max(hgt, S.lit ? 0 : 0.04 + noise(a * 6, 1, 1) * 0.06); if (y < hh) { o = mix(tc, c.low, S.lit ? 0.05 : 0.22); if (S.lit && sharp) { const wx = Math.floor((a + 3.1416) * 17 * 6), wy = Math.floor(y * 95), fx = ((a + 3.1416) * 102) % 1, fy = (y * 95) % 1; if (fx > 0.25 && fx < 0.8 && fy > 0.25 && fy < 0.75 && at(wx, wy, 7) > 0.62) o = [[1.1, 0.75, 0.3], [0.15, 0.9, 1.2], [1.2, 0.15, 0.75]][Math.floor(at(wx, wy, col) * 3)].map(v => v * (0.3 + at(wy, wx, 1) * 0.7)); } else if (S.lit) o = [0.16, 0.08, 0.16]; } }
    const g = S.sun[1]; return o.map((v, i) => v + sc[i] * g * (s ** 24 * 0.35 + s ** 380 * 3));
  };
}
/** The picture behind everything, and the same sky again as light. */
export async function room(i, sunAt) {
  const f = sky(PLACES[i - FIRST], sunAt), W = 1024, H = 512, px = new Uint8Array(W * H * 4); await new Promise(r => setTimeout(r));
  for (let b = 0; b < H; b++) { const v = b / (H - 1) * Math.PI, y = Math.cos(v), q = Math.sin(v); for (let a = 0; a < W; a++) { const u = (a + 0.5) / W * 2 * Math.PI - Math.PI, c = f(Math.cos(u) * q, y, Math.sin(u) * q, true), o = (b * W + a) * 4; for (let k = 0; k < 3; k++) px[o + k] = Math.min(255, Math.sqrt(Math.sqrt(Math.max(0, c[k]) / 4)) * 255); px[o + 3] = 255; } if (b % 64 === 63) await new Promise(r => setTimeout(r)); }
  const back = new T.DataTexture(px, W, H); back.wrapS = T.RepeatWrapping; back.minFilter = T.LinearMipmapLinearFilter; back.magFilter = T.LinearFilter; back.generateMipmaps = true; back.needsUpdate = true;
  const w = 128, hh = 64, d = new Uint16Array(w * hh * 4), hf = T.DataUtils.toHalfFloat; for (let b = 0; b < hh; b++) for (let a = 0; a < w; a++) { const v = (0.5 - (b + 0.5) / hh) * -Math.PI, y = Math.sin(v), q = Math.cos(v), u = (a + 0.5) / w * 2 * Math.PI - Math.PI, c = f(Math.cos(u) * q, y, Math.sin(u) * q, false), o = (b * w + a) * 4; for (let k = 0; k < 3; k++) d[o + k] = hf(Math.min(30, c[k])); d[o + 3] = hf(1); }
  const light = new T.DataTexture(d, w, hh, T.RGBAFormat, T.HalfFloatType); light.mapping = T.EquirectangularReflectionMapping; light.minFilter = light.magFilter = T.LinearFilter; light.wrapS = T.RepeatWrapping; light.needsUpdate = true; return { back, k: 4, light };
}
export async function ground(i) { await Promise.all([art.loadSet("stick"), art.loadSet("stick2")]); for (const id of Object.keys(TINT)) paint(id); const id = PLACES[i - FIRST], p = PLACE[id]; return { lane: made(id + "l", ...p.lane), side: made(id + "s", ...p.side) }; }
