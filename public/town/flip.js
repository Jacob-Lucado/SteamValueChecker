// Nwotemoh: the island turned inside out. The gate you walk through, the black sun, the ash in the air, and names that read backwards.
import * as T from "/activity/three-0.187-full.js";
import { $, sound } from "./kit.js";
import { height, odd, tide } from "./land.js";
import { world } from "./ground.js";
import { GATE } from "./gear.js";
const { sin, cos, random, hypot, abs, min, max, PI } = Math;
/** A name the way they'd say it over there. */
export const turned = s => [...String(s ?? "")].reverse().join("").toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
export const spoken = s => (odd.neg ? turned(s) : s);

export function makeFlip({ scene, cam, me, bits, send, wrap, X, banner, toast, H }) {
  const y0 = height(GATE.x, GATE.z), gy = y0 + 5.75, u = { t: { value: 0 }, k: { value: 0 }, n: { value: 0 } }, g = new T.Group(); scene.add(g);
  // ----- the surface of the gate: two arms of light winding into the dark -----
  const face = new T.Mesh(new T.CircleGeometry(4.75, 72), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: u, vertexShader: "varying vec2 p; void main(){ p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: `varying vec2 p; uniform float t; uniform float k; uniform float n; float h(vec2 q){ return fract(sin(dot(q, vec2(12.99, 78.23))) * 43758.5); } float ns(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
    void main(){ float r = length(p), a = atan(p.y, p.x), dir = mix(1., -1., n), q = a * dir + log(max(r, .02)) * 3.1 - t * (1.1 + k * 3.), w = ns(vec2(r * 7. - t * .7, a * 2. + t * .2)) * .8; float arm = pow(.5 + .5 * sin(q * 2. + w * 2.4), 2.2), core = smoothstep(.34, .0, r), rim = smoothstep(.8, .985, r); vec3 c1 = mix(vec3(.12, .85, 1.), vec3(1., .2, .18), n), c2 = mix(vec3(.52, .16, 1.), vec3(1., .62, .1), n); vec3 c = mix(vec3(.012, .006, .04), mix(c2, c1, arm), arm * (.35 + r * .75)) * 1.7; c += c1 * rim * (1.4 + .6 * sin(t * 3. + a * 5.)); c = mix(c, vec3(0.), core * .92); c += vec3(1.) * pow(arm, 9.) * r * .8; c *= 1. + k * 1.4; gl_FragColor = vec4(c, smoothstep(1., .97, r) * .97); }` })); face.position.set(GATE.x, gy, GATE.z); face.renderOrder = 3; g.add(face);
  const glow = new T.PointLight("#46c8ff", 60, 34, 1.6); glow.position.set(GATE.x, gy, GATE.z); g.add(glow);
  // ----- the sun over there is a hole with fire round it -----
  const sun = new T.Group(), hole = new T.Mesh(new T.CircleGeometry(62, 64), new T.MeshBasicMaterial({ color: "#000000", fog: false })), fire = new T.Mesh(new T.PlaneGeometry(420, 420), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: u.t }, vertexShader: "varying vec2 p; void main(){ p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 p; uniform float t; float h(vec2 q){ return fract(sin(dot(q, vec2(12.99, 78.23))) * 43758.5); } float ns(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); } void main(){ float r = length(p) / .295, a = atan(p.y, p.x); float ray = ns(vec2(a * 6. + 20., t * .16)) * .6 + ns(vec2(a * 15. + 50., t * .3)) * .4; float c = smoothstep(.93, 1., r) * (exp(-(r - 1.) * (5.6 - ray * 4.2)) * 1.5 + exp(-(r - 1.) * 30.) * 3.); gl_FragColor = vec4(mix(vec3(1., .22, .08), vec3(1., .86, .72), exp(-(r - 1.) * 11.)) * c * smoothstep(1., .6, length(p)), 1.); }" })); fire.position.z = 1; sun.add(fire, hole); sun.visible = false; scene.add(sun); const SUN = new T.Vector3(-0.42, 0.36, 0.83).normalize();

  const veil = $("div", { class: "veil", "aria-hidden": "true" }, $("i"), $("i"), $("i")); wrap.append(veil); let hold = 0, rest = 0, hum = 0, told = false;
  const inside = () => abs(me.z - GATE.z) < 1.9 && abs(me.x - GATE.x) < 3.9 && me.y > y0 - 1 && me.y < y0 + 9;
  return {
    get on() { return Boolean(odd.neg); }, near: () => hypot(me.x - GATE.x, me.z - GATE.z) < 14,
    /** You've crossed over, one way or the other. */
    cross(d, quiet) {
      odd.neg = d; world.neg.value = d; u.n.value = d; tide.lava = Boolean(d); wrap.classList.toggle("neg", Boolean(d)); sun.visible = Boolean(d); glow.color.set(d ? "#ff5a3a" : "#46c8ff"); hold = 0; rest = 2.5; if (quiet) return; veil.classList.remove("on"); void veil.offsetWidth; veil.classList.add("on"); setTimeout(() => veil.classList.remove("on"), 1500); me.z = GATE.z + (me.z >= GATE.z ? 3.4 : -3.4); me.vx = me.vz = 0;
      sound.play(d ? "horror_sting" : "vibraphone_level_complete", 0.6); sound.play("whoosh_1", 0.8, { rate: 0.45 }); setTimeout(() => { banner(d ? turned("Hometown") : H.town.name, d ? "Everything's backwards, and none of it likes you" : "Back the right way round", d ? "legendary" : "epic"); if (d && !told) { told = true; toast("The sea burns here. Walk back into the gate to go home, and if you fall you wake up on the other side of it."); } }, 700);
    },
    step(dt, t) {
      u.t.value = t % 3600; const d = hypot(cam.position.x - GATE.x, cam.position.z - GATE.z); g.visible = d < 520; glow.intensity = d < 90 ? 60 + sin(t * 3.1) * 14 + hold * 90 : 0; rest -= dt; const in_ = inside() && !me.stunned && me.mode !== "ride"; hold = in_ && rest <= 0 ? hold + dt : max(0, hold - dt * 2); u.k.value = min(1, hold / 0.8); X.pull = min(1, hold / 0.8); if (hold > 0.8) { hold = 0; rest = 3; send({ t: "cross" }); }
      if (d < 60 && random() < dt * 26) { const a = random() * 6.283, r = 5.4 + random() * 3; bits.add({ x: GATE.x + cos(a) * r, y: gy + sin(a) * r, z: GATE.z + (random() - 0.5) * 3, vx: -cos(a) * 3.4 - sin(a) * 2, vy: -sin(a) * 3.4 + cos(a) * 2, vz: 0, l: 1.1, s0: 0.12, s1: 0.02, c: odd.neg ? [6, 1.6, 0.6] : [0.8, 4, 6], a: 1 }); } hum -= dt; if (d < 40 && hum < 0) { hum = 2.6; sound.play("ambient_wind", 0.5 * (1 - d / 40), { rate: 0.4 }); }
      if (!odd.neg) return; sun.position.copy(cam.position).addScaledVector(SUN, 900); sun.lookAt(cam.position); if (random() < dt * 34) bits.add({ x: me.x + (random() - 0.5) * 46, y: me.y + random() * 13, z: me.z + (random() - 0.5) * 46, vx: 1.4 + random(), vy: 0.5 - random() * 0.9, vz: 0.6, l: 4, s0: 0.075, s1: 0.04, c: random() < 0.45 ? [5, 1.3, 0.25] : [0.22, 0.17, 0.22], a: 0.9 }); void PI;
    }
  };
}
