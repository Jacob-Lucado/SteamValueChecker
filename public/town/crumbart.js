// What cake looks like on the inside, and how a bite gets taken out of something. Any model can wear this: until somebody bites it, it looks the way it always did.
import * as T from "/activity/three-0.187-full.js";
import { NOISE } from "./ground.js";
import { SHOWN } from "./crumbplan.js";
/** The layers: sponge, cream, sponge, with crumbs, holes and bits in it. th: how thick a layer is. */
export const LAYERS = `vec3 cake_(vec3 p, float th, float near_, vec3 A, vec3 B, vec3 C, out float cr){ float y = p.y / th + (gn(vec3(p.x, p.y * .4, p.z) * 1.6 / th * .45) - .5) * .34, f = fract(y); cr = smoothstep(.72, .765, f) * smoothstep(1., .955, f); float k = 13. / clamp(th, .12, .9), a = gn(p * k * .42), b = gn(p * k * 1.35 + 7.); vec3 s = A * (.72 + a * .34 + b * .24); s *= 1. - smoothstep(.62, .74, b) * .42 * near_; s = mix(s, A * .55, smoothstep(.07, .0, min(abs(f - .72), min(f, 1. - f) + .012)) * .35); vec3 q = p * k * .3, i = floor(q); float h = fract(sin(dot(i, vec3(12.99, 78.2, 37.7))) * 43758.5); if (h > .86 && near_ > .02) s = mix(s, C, near_ * smoothstep(.36, .24, length(fract(q) - .5 - (h - .93) * 2.))); return mix(s, B * (.93 + a * .12), cr); }\n`;
/** One clock for how far away things are, so the inside of a bite sorts right against everything else. */
export const depthOf = { value: new T.Vector2() };
export const lens = cam => { const e = cam.projectionMatrix.elements; depthOf.value.set(e[10], e[14]); };
/** What one thing needs to know about the bites in it. */
export const biteBox = (flavor, th) => ({ ckInv: { value: new T.Matrix4() }, ckMat: { value: new T.Matrix4() }, ckB: { value: Array.from({ length: SHOWN }, () => new T.Vector4()) }, ckN: { value: 0 }, ckMin: { value: new T.Vector3() }, ckMax: { value: new T.Vector3() }, ckA: { value: new T.Color(flavor[1]) }, ckC: { value: new T.Color(flavor[2]) }, ckD: { value: new T.Color(flavor[3]) }, ckT: { value: th }, ckP: depthOf });
/** Makes a material that bites can be taken out of. */
export function cakeify(m, u, key) {
  const old = m.onBeforeCompile, was = m.customProgramCacheKey?.() ?? ""; m.onBeforeCompile = (s, r) => {
    old?.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 ckW;").replace("#include <project_vertex>", "#include <project_vertex>\nckW = (modelMatrix * vec4(transformed, 1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("void main() {", `varying vec3 ckW; uniform mat4 ckInv, ckMat; uniform vec4 ckB[${SHOWN}]; uniform int ckN; uniform vec3 ckMin, ckMax, ckA, ckC, ckD; uniform float ckT; uniform vec2 ckP; ${s.fragmentShader.includes("float gn(vec3") ? "" : NOISE} ${LAYERS}
      float ckR(vec3 q, float r){ return r * (.9 + gn(q * 2.6 / max(r, .3)) * .14 + gn(q * 9. / max(r, .3)) * .06); }
      void main() {`).replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      float ckOn = 0.; vec3 ckE = vec3(0.), ckNr = vec3(0.); gl_FragDepth = gl_FragCoord.z;
      if (ckN > 0) { vec3 p = (ckInv * vec4(ckW, 1.)).xyz, o = (ckInv * vec4(cameraPosition, 1.)).xyz, d = normalize(p - o); bool bit_ = false;
        for (int s = 0; s < 7; s++) { bool in_ = false; for (int i = 0; i < ${SHOWN}; i++) { if (i >= ckN) break; vec4 b = ckB[i]; vec3 v = p - b.xyz; float l = dot(v, v); if (l >= b.w * b.w * 1.21) continue; float r = ckR(p, b.w); if (l >= r * r) continue; float h = dot(v, d), q = -h + sqrt(max(0., h * h - l + r * r)); p += d * (q + .004); vec3 v2 = p - b.xyz; p = b.xyz + normalize(v2) * max(length(v2), ckR(p, b.w) + .002); ckNr = -normalize(p - b.xyz); in_ = bit_ = true; } if (!in_) break; }
        if (bit_) { if (any_out(p)) discard; ckOn = 1.; ckE = p; vec4 w = viewMatrix * (ckMat * vec4(p, 1.)); gl_FragDepth = clamp((ckP.x * w.z + ckP.y) / -w.z * .5 + .5, 0., 1.); } }`)
      .replace("float ckR(vec3 q", "bool any_out(vec3 p){ return any(lessThan(p, ckMin)) || any(greaterThan(p, ckMax)); } float ckR(vec3 q")
      .replace("#include <lights_physical_fragment>", `if (ckOn > .5) { float cr, nr = smoothstep(26., 5., length(vViewPosition)); diffuseColor = vec4(cake_(ckE, ckT, nr, ckA, ckC, ckD, cr), 1.); roughnessFactor = mix(.95, .42, cr); metalnessFactor = 0.; totalEmissiveRadiance = diffuseColor.rgb * .07; float k = 11. / clamp(ckT, .12, .9); vec3 e = vec3(.03, 0., 0.); vec3 g = vec3(gn((ckE + e.xyy) * k), gn((ckE + e.yxy) * k), gn((ckE + e.yyx) * k)) - gn(ckE * k); normal = normalize((viewMatrix * vec4(mat3(ckMat) * normalize(ckNr - g * 2.2 * nr * (1. - cr * .8)), 0.)).xyz); }\n#include <lights_physical_fragment>`);
  }; m.customProgramCacheKey = () => `cake${key}|${was}`; m.needsUpdate = true; return m;
}
/** Glass doesn't have an inside: it's just gone where somebody bit it. */
export function nibble(m, u) {
  const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old?.call(m, s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 ckW;").replace("#include <project_vertex>", "#include <project_vertex>\nckW = (modelMatrix * vec4(transformed, 1.)).xyz;"); s.fragmentShader = s.fragmentShader.replace("void main() {", `varying vec3 ckW; uniform mat4 ckInv; uniform vec4 ckB[${SHOWN}]; uniform int ckN; void main() { { vec3 p = (ckInv * vec4(ckW, 1.)).xyz; for (int i = 0; i < ${SHOWN}; i++) { if (i >= ckN) break; if (distance(p, ckB[i].xyz) < ckB[i].w * 1.04) discard; } }`); }; m.customProgramCacheKey = () => "nibble"; return m;
}
const V = new T.Vector3();
/** The same thing worked out here: where a ray that's hit something comes out of the bites already in it. Null when it goes right through. */
export function through(p, d, L, lo, hi) {
  for (let s = 0; s < 40; s++) { let hit = false; for (const b of L) { V.set(p.x - b[0], p.y - b[1], p.z - b[2]); const l = V.lengthSq(), r = b[3] * 0.97; if (l >= r * r) continue; const h = V.dot(d); p.addScaledVector(d, -h + Math.sqrt(Math.max(0, h * h - l + r * r)) + 0.01); hit = true; } if (!hit) break; } return p.x < lo.x || p.y < lo.y || p.z < lo.z || p.x > hi.x || p.y > hi.y || p.z > hi.z ? null : p;
}
/** The whole place, small enough to finish: green icing, blue icing, and cake the rest of the way down. */
export function globe(R) {
  const g = new T.IcosahedronGeometry(R, 40), p = g.attributes.position, c = new Float32Array(p.count * 3), q = new T.Vector3(), k = new T.Color(), n = (x, y, z) => { let t = 0; for (const [f, a] of [[0.9, 0.5], [1.9, 0.3], [4.1, 0.2]]) t += (Math.sin(x * f * 2.1 + 1.3) * Math.cos(z * f * 1.7 + y * f) + Math.sin(y * f * 2.4 + x * f * 0.8)) * 0.5 * a; return t; };
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).normalize(); const h = n(q.x * 1.6, q.y * 1.6, q.z * 1.6), ice = Math.abs(q.y) + h * 0.12 > 0.86, land = h > 0.02 || ice, up = land ? 0.012 + Math.max(0, h - 0.1) * 0.09 : 0; k.set(ice ? "#fffaf2" : !land ? "#3aa0dc" : h > 0.32 ? "#c98a4a" : h > 0.06 ? "#6cb040" : "#ecd08a"); c.set([k.r, k.g, k.b], i * 3); q.multiplyScalar(R * (1 + up)); p.setXYZ(i, q.x, q.y, q.z); } g.setAttribute("color", new T.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
