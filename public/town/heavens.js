// The planets you can fly to, hanging in the sky over the island and over each other, and the sun you can land on. Look at one for a moment and it tells you what it is.
import * as T from "/activity/three-0.187-full.js";
import { $ } from "./kit.js";
import { NOISE, world } from "./ground.js";
import { height } from "./land.js";
import { planetModel } from "./starart.js";
import { system } from "./galaxy.js";
import { byDim } from "./planets.js";
const { sin, cos, PI, min, max, sqrt } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
/** Where each one hangs, as [how far round, how high, how big]. */
const PLACE = { home: [0.6, 0.42, 170], pebble: [2.45, 0.5, 150], cinder: [5.35, 0.36, 96], glimmer: [3.6, 0.6, 112], spore: [1.25, 0.4, 88], hush: [4.4, 0.33, 118], scrap: [0.35, 0.56, 76], sugar: [5.95, 0.6, 80] };

export function makeHeavens({ scene, cam, me, r, wrap, X, real, mood }) {
  const L = system(0).worlds.filter(w => !w.star), all = [], g = new T.Group(), plane = new T.PlaneGeometry(1, 1), name = $("div", { class: "skyname", hidden: "" }, $("b"), $("small")); wrap.append(name); scene.add(g);
  const mat = map => new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { m: { value: map }, k: { value: 0 }, n: { value: 0 } }, vertexShader: "varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 q; uniform sampler2D m; uniform float k, n; void main(){ vec4 c = texture2D(m, q); float a = clamp(c.a, 0., 1.); gl_FragColor = vec4(min(c.rgb, vec3(4.)) * k, a * k * n); }" });
  const sunU = { t: world.time, k: { value: 0 }, c: { value: new T.Color("#ffd48a") } }, sun = new T.Mesh(plane, new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, uniforms: sunU, vertexShader: "varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 q; uniform float t, k; uniform vec3 c; ${NOISE} void main(){ float R = length(q) * 2.6, a = atan(q.y, q.x); vec3 o = vec3(0.); if (R < 1.) { float z = sqrt(1. - R * R); vec3 p = vec3(q * 2.6, z) * 3.; float n = gn(p * 1.6 + t * .05) * .55 + gn(p * 4.4 - t * .09) * .45, v = 1. - abs(n * 2. - 1.); o = mix(vec3(3.4, 1.35, .3), vec3(5., 3.6, 1.8), smoothstep(.3, .75, n)) * (.55 + .55 * z) + vec3(1.6, .9, .3) * smoothstep(.86, 1., v); o *= smoothstep(1., .965, R); } float fl = gn(vec3(cos(a) * 3., sin(a) * 3., R * 2.2 - t * .22)); float co = pow(max(0., 1. - (R - .94) / 1.66), 3.2) * step(.94, R); o += c * co * (.55 + fl * .85); gl_FragColor = vec4(o * k, 1.); }` })); sun.renderOrder = -5; g.add(sun);
  // each planet's picture is taken once, from the model you see when you fly up to it
  const todo = [...L]; let stage = null, wait = 2;
  function shoot() {
    const w = todo.shift(); if (!w) { stage = null; return; } if (!stage) { const s = new T.Scene(), c = new T.PerspectiveCamera(24, 1, 1, 4000); stage = { s, c }; } const m = planetModel(w, V(-2600, 1500, 3000)), z = w.ring ? 2.9 : 1.3, rt = new T.WebGLRenderTarget(384, 384, { type: T.HalfFloatType, samples: 4 }), cc = new T.Color(), ca = r.getClearAlpha(), was = r.getRenderTarget(); stage.s.add(m); stage.c.position.set(0, w.radius * 0.35, w.radius * z / Math.tan(12 * PI / 180)); stage.c.lookAt(0, 0, 0); r.getClearColor(cc); r.setRenderTarget(rt); r.setClearColor("#000000", 0); r.clear(); r.render(stage.s, stage.c); r.setRenderTarget(was); r.setClearColor(cc, ca); stage.s.remove(m); m.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); });
    const o = new T.Mesh(plane, mat(rt.texture)), [a, y, size] = PLACE[w.id] ?? [w.seed, 0.4, 60]; o.renderOrder = -4; o.visible = false; g.add(o); all.push({ w, o, a, y, size: size * z / 1.3 * 1.3, dir: V() });
  }
  let held = null, since = 0, k = 0; const f = V(), p = V();
  return {
    all, get sun() { return sun; },
    step(dt) {
      if (todo.length && (wait -= dt) < 0) { wait = 0.35; shoot(); } const P = me.dim ? byDim(me.dim) : null, show = !me.dim || Boolean(P) && P.id !== "hush" && P.id !== "sol", up = P || me.y > height(me.x, me.z) - 3, m = mood() ?? {}, want = show && up && !X.yellow?.on && !X.flipOn?.() && !X.descent?.on ? (1 - min(1, (m.rain ?? 0) * 1.4)) * (1 - min(1, (m.moor ?? 0) * 1.2)) * (1 - (X.nightmare?.k ?? 0)) : 0; k += (want - k) * min(1, dt * 2.5); if (X.descent?.on) k = 0; g.visible = k > 0.01; if (!g.visible) { name.hidden = true; return; }
      g.position.copy(cam.position); const D = min(cam.far * 0.93, 1500), S = D / 600, night = world.night.value, spin = real() / 3600_000 * 0.8, here = P?.id ?? "home"; cam.getWorldDirection(f); let best = null, bd = 0.9986;
      for (const q of all) { q.o.visible = q.w.id !== here; if (!q.o.visible) continue; const a = q.a + (P ? P.dim * 1.3 : 0) + sin(spin + q.a) * 0.12, c = sqrt(1 - q.y * q.y); q.dir.set(sin(a) * c, q.y, cos(a) * c); q.o.position.copy(q.dir).multiplyScalar(D); q.o.quaternion.copy(cam.quaternion); q.o.scale.setScalar(q.size * S * (here === "pebble" && q.w.id === "home" ? 1.7 : 1)); q.o.material.uniforms.k.value = k * (0.7 + night * 0.4) * (q.w.id === "hush" ? 2.2 : 1); q.o.material.uniforms.n.value = 0.25 + night * 0.75; const d = q.dir.dot(f), w = d + (q.size / 600) ** 2 * 0.1; if (w > bd) { bd = w; best = q.w; } }
      p.copy(world.sunD.value); const low = P ? 1 : max(0, min(1, (p.y + 0.04) * 6)) * (1 - max(0, min(1, (night - 0.35) * 2.5))); sun.visible = low * k > 0.01; if (sun.visible) { sun.position.copy(p).multiplyScalar(D); sun.quaternion.copy(cam.quaternion); sun.scale.setScalar(158 * S); sunU.k.value = low * k; if (p.dot(f) > 0.9965) best = { id: "sol", name: "Homelight", sub: "The sun. You can land on it, if you've got the suit" }; }
      if (best !== held) { held = best; since = 0; } since += dt; const on = Boolean(best) && since > 0.45 && me.mode !== "ride"; if (on) { const at = best.id === "sol" ? sun.position : all.find(q => q.w === best).o.position; p.copy(at).add(cam.position).project(cam); name.hidden = p.z > 1; name.firstChild.textContent = best.name; name.lastChild.textContent = best.id === "home" ? "Home" : best.sub; name.style.transform = `translate(-50%, 0) translate(${(p.x * 0.5 + 0.5) * wrap.clientWidth}px, ${min(wrap.clientHeight - 90, (0.5 - p.y * 0.5) * wrap.clientHeight + 34)}px)`; } else name.hidden = true;
    }
  };
}
