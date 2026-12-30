// Digging on other planets: the hole in the ground, and the rock you see once you're in it.
import * as T from "/activity/three-0.187-full.js";
import { allChunks, cAt } from "./under.js";
import { planetAt, planetHeight, sizeOf } from "./planets.js";
import { NOISE, world } from "./ground.js";
import { LAYERS } from "./crumbart.js";
const { round, max, min, hypot } = Math, cuts = new Map(), rocks = new Map(), M4 = new T.Matrix4(), V3 = new T.Vector3();
/** The picture that says where a planet's ground is missing. One for each planet you've been to. */
export function cutFor(P) {
  const k = `${P.id}|${P.x}`; let q = cuts.get(k); if (q) return q; if (cuts.size > 5) for (const [n, o] of cuts) { if (o.P.wild && o.P !== P) { o.tex.dispose(); cuts.delete(n); } }
  const { R } = sizeOf(P), per = R > 300 ? 1.5 : 2, n = round(R * 2 * per), d = new Uint8Array(n * n).fill(255), tex = new T.DataTexture(d, n, n, T.RedFormat, T.UnsignedByteType); tex.magFilter = tex.minFilter = T.LinearFilter; tex.unpackAlignment = 1; q = { P, R, per, n, d, tex, small: [] }; cuts.set(k, q); mark(q, [...allChunks()]); tex.needsUpdate = true; return q;
}
function mark(q, list) {
  const { P, R, per, n, d } = q; let any = false; for (const c of list) { const X = c.x * 16, Z = c.z * 16; if (X > P.x + R || X + 16 < P.x - R || Z > R || Z + 16 < -R) continue; any = true; for (let j = max(0, round((Z - 0.5 + R) * per)); j <= min(n - 1, (Z + 16.5 + R) * per); j++) for (let i = max(0, round((X - 0.5 - P.x + R) * per)); i <= min(n - 1, (X + 16.5 - P.x + R) * per); i++) { const x = P.x - R + (i + 0.5) / per, z = -R + (j + 0.5) / per, h = planetHeight(x, z); if (h < c.y * 16 - 1.5 || h > c.y * 16 + 17.5) continue; d[j * n + i] = round((cAt(x, h, z) / 3 + 0.5) * 255); } }
  if (any) { q.tex.needsUpdate = true; for (const s of q.small) thin(q, s); } return any;
}
/** Somebody dug, or a hole got filled in. */
export function cutGround(list) { for (const q of cuts.values()) mark(q, list); }
export const holeAt = (q, x, z) => { const i = round((x - q.P.x + q.R) * q.per - 0.5), j = round((z + q.R) * q.per - 0.5); return i >= 0 && j >= 0 && i < q.n && j < q.n && q.d[j * q.n + i] < 150; };
/** Small plants over a hole go away, and come back when it's filled. */
export function thin(q, s) {
  const a = s.im.instanceMatrix, L = s.at ??= Array.from({ length: s.im.count }, (_, i) => { s.im.getMatrixAt(i, M4); V3.setFromMatrixPosition(M4); return [V3.x, V3.z, hypot(M4.elements[0], M4.elements[1], M4.elements[2]), 0]; }); let hit = false;
  for (let i = 0; i < L.length; i++) { const p = L[i], gone = holeAt(q, p[0], p[1]) ? 1 : 0; if (gone === p[3]) continue; hit = true; if (gone) { s.im.getMatrixAt(i, M4); p[4] = M4.clone(); s.im.setMatrixAt(i, M4.makeScale(0, 0, 0)); p[3] = 1; } else { s.im.setMatrixAt(i, p[4]); p[3] = 0; } } if (hit) a.needsUpdate = true;
}
/** What the inside of a planet looks like: its own steep color, in layers, darker the further down you go. */
function rockOf(P) {
  const k = `${P.id}|${P.x}`; if (rocks.has(k)) return rocks.get(k); const c = P.ground.map(q => new T.Color(q)), hot = P.lava ? new T.Color("#ff6a1e") : P.id === "glimmer" || P.biome === "prism" || P.biome === "frost" ? new T.Color("#8fd8ff") : P.id === "hush" ? new T.Color("#a01a1a") : new T.Color("#ffd27a");
  const m = new T.MeshStandardMaterial({ roughness: 0.92, side: T.DoubleSide }), u = { cA: { value: c[0] }, cB: { value: c[1] }, cC: { value: c[2] }, cH: { value: hot }, hk: { value: P.lava ? 1 : 0.35 }, uTime: world.time, x0: { value: P.x - 400 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aTop; varying float vTop; varying vec3 vW, vN_;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvTop = aTop; vW = position; vN_ = normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying float vTop; varying vec3 vW, vN_; uniform vec3 cA, cB, cC, cH; uniform float hk, uTime, x0; ${NOISE} ${P.cake ? LAYERS : ""} vec3 q_, em_; float deep_; float ro(vec3 p){ return gn(p) * .5 + gn(p * 2.3 + 4.) * .3 + gn(p * 5.1 + 9.) * .2; }`)
      .replace("#include <color_fragment>", "#include <color_fragment>\nif (vW.y > vTop + .1) discard; q_ = vec3(vW.x - x0, vW.y, vW.z); deep_ = max(0., vTop - vW.y); float a_ = ro(q_ * .6), b_ = ro(q_ * 2.2), ly = sin(vW.y * 1.7 + a_ * 6.) * .5 + .5; vec3 c_ = mix(cB * 1.15, cA * .85, smoothstep(.35, .7, ly * .6 + b_ * .4)); c_ = mix(mix(cA, cC, .25) * .8, c_, smoothstep(.25, 1.1, deep_ + (a_ - .5) * .7)); c_ *= .74 + b_ * .42; c_ = mix(c_, c_ * vec3(1.15, 1.1, 1.05), smoothstep(.55, .85, vN_.y)); float vn = 1. - abs(ro(q_ * .5 + 11.) * 2. - 1.); em_ = cH * smoothstep(.94, .99, vn) * smoothstep(2., 6., deep_) * hk * (.8 + .4 * sin(uTime * 1.3 + vW.x)); vec3 cell = floor(q_ * 2.2); float rr = fract(sin(dot(cell, vec3(12.99, 78.2, 37.7))) * 43758.5); if (rr > .982) em_ += mix(cC, cH, .5) * smoothstep(.34, .08, length(fract(q_ * 2.2) - .5)) * .9; " + (P.cake ? "float cr_; c_ = cake_(q_, .62, smoothstep(40., 6., length(vViewPosition)), vec3(.86, .56, .2), vec3(1., .93, .82), vec3(.7, .03, .07), cr_); c_ = mix(vec3(.17, .4, .06), c_, smoothstep(.05, .2, deep_)); em_ = c_ * .06;" : "") + "diffuseColor.rgb = c_;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{ float e = .07, a = ro(q_ * 1.4); vec3 b = vec3(ro((q_ + vec3(e, 0., 0.)) * 1.4), ro((q_ + vec3(0., e, 0.)) * 1.4), ro((q_ + vec3(0., 0., e)) * 1.4)) - a; normal = normalize(normal - (viewMatrix * vec4(b / e, 0.)).xyz * .16 * smoothstep(40., 6., length(vViewPosition))); }")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += em_;").replace("#include <aomap_fragment>", "#include <aomap_fragment>\n{ float s_ = .3 + .7 * smoothstep(8., .4, deep_); reflectedLight.indirectDiffuse *= s_; reflectedLight.indirectSpecular *= s_ * .5; }"); };
  m.customProgramCacheKey = () => `farrock${P.cake ? "c" : ""}`; if (rocks.size > 8) rocks.clear(); rocks.set(k, m); return m;
}
/** Gets a piece of dug-out rock ready for the planet it's on. Says nothing when it's on the island. */
export function farRock(geo, x) { const P = planetAt(x + 8); if (!P) return null; const p = geo.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = planetHeight(p.getX(i), p.getZ(i)); geo.setAttribute("aTop", new T.BufferAttribute(a, 1)); return rockOf(P); }
