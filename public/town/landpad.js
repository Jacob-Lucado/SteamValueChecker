// The ring on the ground under your ship when you're low enough to land: green when the spot's good, red when it isn't, and why.
import * as T from "/activity/three-0.187-full.js";
import { height, tide } from "./land.js";
import { planetAt } from "./planets.js";
import { boxesNear } from "./solid.js";
const { max, min, sin, cos, hypot, PI } = Math;
export function makePad(scene) {
  const u = { t: { value: 0 }, k: { value: 0 }, near: { value: 0 }, c: { value: new T.Color("#6dff8a") } }, good = new T.Color("#5dff8e"), bad = new T.Color("#ff5a4a"), R = 7.5, N = 40, g = new T.PlaneGeometry(R * 2, R * 2, N, N).rotateX(-PI / 2), P = g.attributes.position, base = P.array.slice();
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: T.AdditiveBlending, fog: false, vertexShader: "varying vec2 q; attribute vec2 o; void main(){ q = o; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `varying vec2 q; uniform float t, k, near; uniform vec3 c; float ring(float r, float w, float d){ return smoothstep(w, w * .3, abs(d - r)); }
    void main(){ float d = length(q), a = atan(q.y, q.x) / 6.28318, o = 0.; o += ring(.93, .022, d) * 1.1; o += ring(.84, .035, d) * step(.36, fract(a * 24. + t * .35)) * .8; float sw = fract(a - t * .22); o += smoothstep(.25, 0., sw) * .32 * step(d, .8); o += ring(mix(.8, .3, fract(t * .8)), .03, d) * (1. - fract(t * .8)) * .9 * (.4 + near);
      vec2 p = abs(q); float br = step(.42, max(p.x, p.y)) * step(max(p.x, p.y), .47) * step(.26, min(p.x, p.y)); o += br * 1.2; float cr = step(min(p.x, p.y), .012) * step(max(p.x, p.y), .17); o += cr * 1.3; o += step(d, .93) * .07; gl_FragColor = vec4(c * o * k, 1.); }` })); { const o = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { o[i * 2] = base[i * 3] / R; o[i * 2 + 1] = base[i * 3 + 2] / R; } g.setAttribute("o", new T.BufferAttribute(o, 2)); }
  const posts = new T.Mesh(new T.CylinderGeometry(R * 0.93, R * 0.93, 1, 48, 1, true).translate(0, 0.5, 0), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false, vertexShader: "varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 q; uniform float t, k; uniform vec3 c; void main(){ float s = smoothstep(.4, .5, abs(fract(q.x * 24. + t * .1) - .5)); gl_FragColor = vec4(c * k * pow(1. - q.y, 2.2) * (.16 + s * .5), 1.); }" })); m.frustumCulled = posts.frustumCulled = false; m.renderOrder = posts.renderOrder = 4; m.visible = posts.visible = false; scene.add(m, posts);
  let now = null, at = 0, lx = 1e9, lz = 0;
  return {
    get now() { return now; }, hide() { m.visible = posts.visible = false; now = null; u.k.value = 0; },
    /** What's under the ship. Nothing until it's low enough to matter. */
    look(r, dt, t) {
      const alt = r.alt ?? 0, show = alt > 0.8 && alt < 70 && hypot(r.speed ?? 0, r.sx ?? 0) < 60; u.t.value = t; u.k.value += ((show ? 1 : 0) - u.k.value) * min(1, dt * 6); m.visible = posts.visible = u.k.value > 0.02; if (!show) { now = null; return null; }
      if ((at -= dt) < 0 || !now) { at = 0.15; const W = planetAt(r.x), wet = W ? W.sea ?? W.lava ?? -99 : tide.y, h0 = height(r.x, r.z); let lo = 1e9, hi = -1e9; for (let i = 0; i < 8; i++) { const h = height(r.x + cos(i * PI / 4) * 4, r.z + sin(i * PI / 4) * 4); lo = min(lo, h); hi = max(hi, h); } const roof = boxesNear(r.x, r.z, 3.4).some(b => b.y1 > h0 + 0.8 && b.y0 < r.y); now = h0 < wet + 0.2 ? { ok: false, why: W?.lava !== undefined ? "That's lava" : "That's water" } : hi - lo > 3.4 ? { ok: false, why: "Too steep" } : roof ? { ok: false, why: "Something's in the way" } : { ok: true }; now.y = max(h0, wet); }
      if (hypot(r.x - lx, r.z - lz) > 0.05) { lx = r.x; lz = r.z; m.position.set(r.x, 0, r.z); for (let i = 0; i < P.count; i++) P.array[i * 3 + 1] = max(height(r.x + base[i * 3], r.z + base[i * 3 + 2]), now.y - 6) + 0.14; P.needsUpdate = true; } m.rotation.y = 0; posts.position.set(r.x, now.y, r.z); posts.scale.y = min(6, 1.5 + alt * 0.3); u.near.value = max(0, 1 - alt / 30); u.c.value.lerp(now.ok ? good : bad, min(1, dt * 8)); return now;
    }
  };
}
