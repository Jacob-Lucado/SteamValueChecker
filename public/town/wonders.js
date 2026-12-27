// The odd things out on the islands: warm air that lifts you, cannons, the lava lake, waterfalls off the sky islands, and buried treasure.
import * as T from "/activity/three-0.187-full.js";
import { height, I } from "./land.js";
import { $, icon, sound } from "./kit.js";
import { DRAFTS, CANNONS, LANDINGS, LAVA, ROCKS, FAR_ICON } from "./far.js";
import { lin } from "./ground.js";
const { sin, cos, min, max, hypot, random, PI } = Math;
const NOISE = "float h2(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); } float fb(vec2 p){ return n2(p) * .55 + n2(p * 2.1 + 3.) * .3 + n2(p * 4.3 + 7.) * .15; }";

export function makeWonders({ scene, cam, me, mover, send, bits, toast, banner, panels, play, X, S, shake }) {
  const g = new T.Group(), time = { value: 0 }, night = { value: 0 }, spun = []; scene.add(g);
  const mat = (vertexShader, fragmentShader, more = {}) => new T.ShaderMaterial({ uniforms: { t: time, n: night, ...(more.uniforms ?? {}) }, vertexShader, fragmentShader: NOISE + fragmentShader, transparent: true, depthWrite: false, ...Object.fromEntries(Object.entries(more).filter(([k]) => k !== "uniforms")) });
  const add = (geo, m, x, y, z, r = 60) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); spun.push([o, r]); return o; };
  const VUV = "varying vec2 q; varying vec3 w; void main(){ q = uv; w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";

  // ----- the lake of lava: dark crust drifting on something very bright -----
  add(new T.CircleGeometry(LAVA[2] + 3, 64).rotateX(-PI / 2), mat(VUV, "uniform float t; varying vec3 w; void main(){ vec2 p = w.xz * .16; vec2 d = vec2(fb(p + t * .035), fb(p + 5. - t * .03)); float a = fb(p * 1.3 + d * 2.2 + t * .02), b = abs(fb(p * 2.4 + d * 1.6 - t * .015) - .5) * 2.; float crust = smoothstep(.42, .62, a), vein = smoothstep(.16, .0, b); vec3 c = mix(vec3(5.2, 1.5, .16), vec3(2.6, .34, .03), smoothstep(.2, .5, a)); c = mix(c, vec3(.05, .03, .035), crust * .92); c += vec3(4.6, 1.1, .1) * vein * crust; gl_FragColor = vec4(c, 1.); }", { transparent: false, depthWrite: true }), LAVA[0], LAVA[3], LAVA[1], 700);
  const glow = new T.PointLight("#ff6a1a", 0, 90, 1.4); glow.position.set(LAVA[0], LAVA[3] + 9, LAVA[1]); g.add(glow);

  // ----- warm air: faint streaks going up -----
  const drafts = DRAFTS.map(([x, z, r, y0, y1], i) => { const H = y1 - y0, warm = i > 0 && i < 6, m = mat(VUV, "uniform float t; uniform vec3 c; uniform float hi; varying vec2 q; void main(){ float a = q.x * 6.2832, y = q.y * hi, s = 0.; for (int k = 0; k < 2; k++) { float f = float(k), l = floor(q.x * (18. + f * 9.)), o = h2(vec2(l, f)), x = abs(fract(q.x * (18. + f * 9.)) - .5); float yy = fract(y / 26. - t * (.32 + o * .3) + o * 7.); s += smoothstep(.3, .0, x) * smoothstep(0., .5, yy) * smoothstep(1., .75, yy) * step(.45, o); } float e = smoothstep(0., .06, q.y) * smoothstep(1., .72, q.y); gl_FragColor = vec4(c * (s * .2 + .02 + fb(vec2(q.x * 9., q.y * hi * .05 - t * .5)) * .09) * e, 1.); }", { uniforms: { c: { value: lin(warm ? "#ffb060" : "#c9f0ff") }, hi: { value: H } }, side: T.DoubleSide, blending: T.AdditiveBlending }); const o = add(new T.CylinderGeometry(r * 1.25, r, H, 40, 1, true), m, x, y0 + H / 2, z, 420); o.renderOrder = 5; return { x, z, r, y0, y1, c: warm ? [2.6, 1.3, 0.4] : [1.6, 1.9, 2.2] }; });

  // ----- water pouring off the sky islands, into nothing -----
  const fallM = mat(VUV, "uniform float t; varying vec2 q; void main(){ float e = smoothstep(0., .18, q.x) * smoothstep(1., .82, q.x), a = fb(vec2(q.x * 9., q.y * 7. + t * 1.7)), b = fb(vec2(q.x * 22., q.y * 13. + t * 2.6)); float k = smoothstep(.25, .75, a * .6 + b * .5); float fade = smoothstep(0., .62, q.y + (a - .5) * .4); gl_FragColor = vec4(mix(vec3(.42, .78, 1.), vec3(1.25), k), e * fade * (.45 + k * .5)); }", { side: T.DoubleSide });
  for (const [i, a, w] of [[0, 2.3, 5], [4, 0.6, 3.6], [6, 3.6, 5.5], [1, 5.1, 3.4], [10, 1.2, 3.6]]) { const [k, x, z, y] = ROCKS[i], r = { a: 16, b: 10.5, c: 6.2 }[k] * 0.98, h = 46, o = add(new T.PlaneGeometry(w, h, 1, 10), fallM, x + sin(a) * r, y - h / 2 + 0.1, z + cos(a) * r, 620), p = o.geometry.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, Math.pow(0.5 - p.getY(j) / h, 0.6) * 2.4); o.rotation.y = a; }

  // ----- soft cloud banks round the sky islands and smoke off the volcano -----
  const puffM = c => mat("varying vec2 q; varying float a; attribute float k; void main(){ q = uv; a = k; vec4 c = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float s = length(instanceMatrix[0].xyz); c.xy += position.xy * s * vec2(1., instanceMatrix[1].y / max(instanceMatrix[0].x, .001)); gl_Position = projectionMatrix * c; }", "uniform float n; uniform vec3 c; varying vec2 q; varying float a; void main(){ vec2 p = q - .5; float r = length(p) * 2., d = fb(q * 3.2 + a * 9.); float k = smoothstep(1., .15, r + (d - .5) * .75); vec3 l = mix(c * .72, c, smoothstep(.2, .85, q.y + (d - .5) * .4)); gl_FragColor = vec4(l * mix(1., .22, n), k * fract(a) * .9); }", { uniforms: { c: { value: lin(c) } } });
  const bank = (n, c, fn) => { const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), puffM(c), n), k = new Float32Array(n), M = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(); m.geometry.setAttribute("k", new T.InstancedBufferAttribute(k, 1)); m.frustumCulled = false; m.renderOrder = 4; g.add(m); return { m, k, put(i, x, y, z, w, h, a) { m.setMatrixAt(i, M.compose(p.set(x, y, z), q, s.set(w, h, 1))); k[i] = floorA(i) + min(0.98, max(0, a)); }, done() { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.k.needsUpdate = true; }, fn }; };
  const floorA = i => i % 7, white = bank(34, "#ffffff"); for (let i = 0; i < 34; i++) { const R = ROCKS[i % ROCKS.length], a = i * 2.4, d = { a: 19, b: 14, c: 10 }[R[0]] + (i % 3) * 5; white.put(i, R[1] + cos(a) * d, R[3] - 7 - (i % 4) * 3, R[2] + sin(a) * d, 20 + (i % 5) * 4, 9 + (i % 3) * 2, 0.62); } white.done();
  const smoke = bank(22, "#5a4d55"), vents = [[540, -556], [618, -486], [622, -566], [556, -482]]; let next = 14;
  function eruption() { next = 34 + random() * 40; const d = hypot(me.x - LAVA[0], me.z - LAVA[1]); if (d > 420) return; for (let i = 0; i < 46; i++) { const a = random() * 6.283, v = 5 + random() * 15; bits.add({ x: LAVA[0], y: LAVA[3] + 1, z: LAVA[1], vx: cos(a) * v, vy: 22 + random() * 22, vz: sin(a) * v, g: 15, l: 3 + random() * 1.6, s0: 0.9 + random(), s1: 0.25, c: [6, 1.9, 0.3], a: 1, hard: 1 }); } sound.play("stone_rumble", 0.9, { at: { x: LAVA[0], y: LAVA[3], z: LAVA[1] }, far: 420, rate: 0.7 }); sound.play("explosion_large", 0.7, { at: { x: LAVA[0], y: LAVA[3], z: LAVA[1] }, far: 420, rate: 0.6 }); shake?.(max(0, 0.7 - d / 420)); }

  // ----- northern lights over the ice -----
  const au = new T.PlaneGeometry(420, 70, 90, 1); { const p = au.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, sin(p.getX(i) * 0.021) * 34 + sin(p.getX(i) * 0.053) * 11); }
  const auM = mat(VUV, "uniform float t; uniform float n; varying vec2 q; void main(){ float r = fb(vec2(q.x * 26. + t * .1, t * .06)), s = fb(vec2(q.x * 7. - t * .05, 2.)), y = q.y; float k = smoothstep(0., .12, y) * pow(max(0., 1. - y), 1.6) * (.35 + r * 1.1) * smoothstep(.25, .6, s) * smoothstep(0., .1, q.x) * smoothstep(1., .9, q.x); vec3 c = mix(vec3(.1, 1.5, .75), vec3(.7, .25, 1.6), smoothstep(.1, .8, y + (s - .5) * .5)); gl_FragColor = vec4(c * k * n * .75, 1.); }", { side: T.DoubleSide, blending: T.AdditiveBlending });
  for (const [x, z, r] of [[-455, -860, 0.12], [-760, -640, 1.2], [-250, -800, -0.5]]) { const o = add(au, auM, x, 128, z, 900); o.rotation.y = r; o.userData.night = true; }

  // ----- the X where something's buried -----
  const xm = new T.Mesh(new T.PlaneGeometry(2.6, 2.6).rotateX(-PI / 2), mat(VUV, "varying vec2 q; uniform float t; void main(){ vec2 p = q - .5; p += (vec2(n2(q * 9.), n2(q * 9. + 4.)) - .5) * .05; float a = abs(p.x - p.y), b = abs(p.x + p.y), k = max(smoothstep(.13, .09, a), smoothstep(.13, .09, b)) * smoothstep(.5, .4, max(abs(p.x), abs(p.y))); gl_FragColor = vec4(vec3(1.1, .12, .08) * (.8 + .2 * sin(t * 4.)), k * .92); }", { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); xm.visible = false; g.add(xm);
  let buried = null, digging = 0;
  function setMap(m) { buried = m; X.treasure = m; play.mark("treasure", m ? { x: m.x, z: m.z, icon: "chest_", c: "#ff6a5a", name: "Buried treasure" } : null); xm.visible = Boolean(m); if (m) { const y = max(height(m.x, m.z), height(m.x + 1, m.z), height(m.x - 1, m.z), height(m.x, m.z + 1), height(m.x, m.z - 1)); xm.position.set(m.x, y + 0.07, m.z); } }

  // ----- cannons -----
  const names = Object.fromEntries(I.places.map(p => [p.id, p.name]));
  function fire(from, to) { const [x, z] = LANDINGS[to], y = height(from.x, from.z) + 3.2; panels.close(); mover.fire(from.x, y, from.z, x, height(x, z), z); sound.play("explosion_medium", 0.8); shake?.(0.8); X.face(Math.atan2(-(x - from.x), -(z - from.z))); bits.burst({ x: from.x, y, z: from.z }, "#ffd9a0", { n: 34, v: 11, up: 6, s: 0.2, l: 0.8, hot: 3 }); bits.puff({ x: from.x, y, z: from.z }, "#e9edf5", { n: 22, s: 1.5, v: 7, l: 1.4 }); banner(`Off to ${names[to]}`, "Your glider opens on the way down. Jump opens it early.", "epic"); send({ t: "cannon" }); }
  function pick(c) { const seen = new Set(S.places ?? []); panels.show("cannon", "Where to?", $("div", { class: "cannons" }, $("p", { class: "hint", text: "Climb in, hold on, and don't look down. Every island has a cannon that brings you back." }), $("div", { class: "blocks" }, Object.keys(LANDINGS).filter(k => k !== "plaza" && k !== c.id).map(k => $("button", { type: "button", onclick: () => fire(c, k) }, icon(FAR_ICON[k] ?? "star", 24), names[k], $("small", { text: seen.has(k) ? `${Math.round(hypot(LANDINGS[k][0] - c.x, LANDINGS[k][1] - c.z))} m away` : "You haven't been here yet" })))), c.hub ? null : $("button", { type: "button", class: "btn", onclick: () => fire(c, "plaza") }, icon("home", 18), "Back to the plaza"))); }

  let burn = 0;
  return { setMap, fire,
    around(addTo, near) {
      if (play.inRun()) return; for (const c of CANNONS) { const d = hypot(c.x - me.x, c.z - me.z); if (d < 4.4) addTo(d * 0.3, "Climb into the cannon", () => (play.race ? toast("Finish your race first.") : pick(c)), "up"); }
      if (buried && !digging) { const d = hypot(buried.x - me.x, buried.z - me.z); if (d < 3) addTo(-3, "Dig here", () => { digging = 1.5; sound.play("shovel_dig", 0.5); }, "g_pick"); }
      void near;
    },
    burned() { if (burn > 0) return; burn = 0.6; sound.play("fire_lighting", 0.6); bits.burst({ x: me.x, y: me.y + 0.3, z: me.z }, "#ff7a1a", { n: 20, v: 7, up: 7, s: 0.2, l: 0.8, hot: 4 }); },
    step(dt, t, dark) {
      time.value = t % 4000; night.value = dark; burn = max(0, burn - dt); for (const [o, r] of spun) o.visible = hypot(o.position.x - cam.position.x, o.position.z - cam.position.z) < r && !(o.userData.night && dark < 0.05);
      const v = hypot(LAVA[0] - cam.position.x, LAVA[1] - cam.position.z) < 620; glow.intensity = v ? 900 * (0.85 + sin(t * 2.1) * 0.08 + sin(t * 5.7) * 0.05) : 0; smoke.m.visible = v; if (v) { for (let i = 0; i < 22; i++) { const a = i < 12 ? null : vents[(i - 12) % 4], sp = a ? 0.13 : 0.045, u = (t * sp + i * 0.619) % 1, w = a ? 3 + u * 9 : 16 + u * 46, x = (a ? a[0] : LAVA[0] + sin(i * 2.4) * 8) + u * u * (a ? 9 : 55), z = (a ? a[1] : LAVA[1] + cos(i * 2.4) * 8) + u * (a ? 2 : 14), y = (a ? height(a[0], a[1]) + 2 : LAVA[3] + 3) + u * (a ? 26 : 120); smoke.put(i, x, y, z, w, w * 0.9, min(1, u * 6) * (1 - u) * (a ? 0.5 : 0.62)); } smoke.done(); next -= dt; if (next < 0) eruption(); }
      white.m.visible = hypot(-575 - cam.position.x, 530 - cam.position.z) < 800;
      for (const d of drafts) if (hypot(d.x - me.x, d.z - me.z) < 90 && random() < dt * 14) { const a = random() * 6.283, r = Math.sqrt(random()) * d.r, y = max(d.y0, me.y - 14) + random() * 26; bits.add({ x: d.x + cos(a) * r, y, z: d.z + sin(a) * r, vy: 13, l: 1.1, s0: 0.05, s1: 0.16, c: d.c, a: 0.6 }); }
      if (me.mode === "glide" && (me.gv ?? 0) > 20 && random() < dt * 40) for (const s of [-1, 1]) bits.add({ x: me.x + cos(me.yaw) * 1.5 * s, y: me.y + 2.5, z: me.z - sin(me.yaw) * 1.5 * s, l: 0.5, s0: 0.1, s1: 0.02, c: [1.3, 1.4, 1.5], a: 0.5 });
      if (me.mode === "shot" && random() < dt * 60) bits.add({ x: me.x, y: me.y + 0.6, z: me.z, l: 0.9, s0: 0.5, s1: 1.4, c: [1.1, 1.05, 1], a: 0.35 });
      if (digging) { digging -= dt; me.vx = me.vz = 0; if (random() < dt * 24) bits.burst({ x: me.x + sin(-me.yaw) * 0.8, y: me.y + 0.2, z: me.z - cos(me.yaw) * 0.8 }, "#a87a4a", { n: 3, v: 4, up: 4, s: 0.12, l: 0.5 }); if (digging <= 0) { digging = 0; if (buried && hypot(buried.x - me.x, buried.z - me.z) < 5) send({ t: "treasure" }); } }
      xm.visible = Boolean(buried) && hypot(xm.position.x - me.x, xm.position.z - me.z) < 120;
    }
  };
}
