// The karts, their drivers, and the dust and sparks: shared by Desk Derby and Desk Derby GP.
import * as T from "./three-0.187-full.js";
import * as art from "./derbyart.js";

export const PAINT = ["#ff5a3c", "#2f7dff", "#25b36b", "#ffc928", "#b14cff", "#ff4fa3", "#22c9d6", "#f4f6fb"];
export const DRIVER = { nib: ["Nib", "A hamster with a headset"], moss: ["Moss", "A frog who never brakes"], bolt: ["Bolt", "A robot, slightly loose"], quill: ["Quill", "A penguin in a hurry"] };
// ---- the kart, its driver and the slingshot ----
export const FIT = [ // seat height and place, wheel size, how far out, front and back axle
  { y: 0.53, z: 0.3, w: 0.36, x: 0.84, f: -0.8, b: 0.8 }, { y: 0.47, z: 0.24, w: 0.41, x: 0.86, f: -0.8, b: 0.8 }, { y: 0.45, z: 0.24, w: 0.4, x: 0.9, f: -1, b: 0.92, bw: 0.46 }, { y: 0.97, z: 0.3, w: 0.66, x: 1.02, f: -0.8, b: 0.8 }, { y: 0.49, z: 0.28, w: 0 }
];
// the kart points down -z
export function makeKart(t, paint, who, plain = false) {
  const g = new T.Group(), body = new T.Group(), f = FIT[t], pm = art.paintMat(PAINT[paint] ?? PAINT[0]); g.add(body); if (plain) pm.clearcoat = 0;
  const part = (id, to, mat = pm) => { const m = new T.Mesh((plain && art.geo(id + "_lo")) || art.geo(id), mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  part("kart" + t, body); const ant = new T.Group(); ant.position.set(0.5, [0.62, 0.55, 0.6, 1.2, 0.75][t], [0.95, 1.0, 0.7, 1.2, 0.8][t]); part("antenna", ant); body.add(ant);
  const d = new T.Group(); d.position.set(0, f.y, f.z); d.scale.setScalar(1.12); body.add(d); part(who + "_body", d); const head = new T.Group(); head.position.set(0, 0.7, 0.02); part(who + "_head", head); if (who === "nib" && !plain) head.add(art.fur("nib_fur")); d.add(head);
  const wheels = [];
  if (f.w) for (const [x, z, r] of [[-f.x, f.f, f.w], [f.x, f.f, f.w], [-f.x, f.b, f.bw ?? f.w], [f.x, f.b, f.bw ?? f.w]]) { const w = new T.Group(), sp = new T.Group(); part("wheel" + t, sp); sp.scale.setScalar(r); w.position.set(x, r, z); w.add(sp); g.add(w); wheels.push({ w, sp, r, front: z < 0 }); }
  return { g, body, head, ant, wheels, d, hover: t === 4, top: f.y, drop() { pm.dispose(); g.traverse(o => { if (o.isInstancedMesh) { o.material.dispose(); o.dispose(); } }); } };
}
/** floor(x, z) says how high the ground is there, for bits to bounce on */
export function makeFx(scene, floor) {
  // bits: chips of whatever you just drove through, sparks and confetti
  const BITS = 240, B = Array.from({ length: BITS }, () => ({ life: 0 })), dm = new T.Object3D(), dc = new T.Color(); let bits = null, bi = 0;
  function makeBits() { bits = new T.InstancedMesh(art.geo("shard"), art.toy(), BITS); bits.frustumCulled = false; bits.castShadow = true; scene.add(bits); for (let i = 0; i < BITS; i++) { bits.setColorAt(i, dc.set("#fff")); bits.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0)); } }
  function spray(x, y, z, count, colors, { up = 5, out = 4, size = 0.25, life = 1, fz = 0, grav = 14, hot = 1 } = {}) { for (let i = 0; i < count; i++) { const b = B[bi]; Object.assign(b, { x, y, z, vx: (Math.random() - 0.5) * out * 2, vy: Math.random() * up, vz: fz + (Math.random() - 0.5) * out * 2, life: life * (0.6 + Math.random() * 0.6), max: life, size: size * (0.6 + Math.random() * 0.8), spin: Math.random() * 9, grav, grow: 0 }); bits.setColorAt(bi, dc.set(colors[Math.floor(Math.random() * colors.length)]).multiplyScalar(hot)); bi = (bi + 1) % BITS; } bits.instanceColor.needsUpdate = true; }
  // soft puffs that always face you: dust from the wheels, smoke and flame from the rocket
  const PUFF = 150, pu = Array.from({ length: PUFF }, () => ({ life: 0 })), pg = new T.InstancedBufferGeometry(), po = new Float32Array(PUFF * 4), pc = new Float32Array(PUFF * 4); let pi = 0; { const q = new T.PlaneGeometry(1, 1); pg.setAttribute("position", q.attributes.position); pg.setAttribute("uv", q.attributes.uv); pg.setIndex(q.index); } pg.setAttribute("o", new T.InstancedBufferAttribute(po, 4)); pg.setAttribute("c", new T.InstancedBufferAttribute(pc, 4)); pg.instanceCount = PUFF;
  const puffs = new T.Mesh(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: "attribute vec4 o; attribute vec4 c; varying vec4 k; varying vec2 v; varying float sd; void main(){ k = c; v = uv; sd = float(gl_InstanceID); vec4 p = viewMatrix * vec4(o.xyz, 1.); float a = sd * 1.7; p.xy += mat2(cos(a), -sin(a), sin(a), cos(a)) * position.xy * o.w; gl_Position = projectionMatrix * p; }",
    fragmentShader: "varying vec4 k; varying vec2 v; varying float sd; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); } void main(){ vec2 q = v - .5; float r = length(q) * 2., w = n(v * 3. + sd) * .6 + n(v * 7. + sd) * .4; float a = smoothstep(1., .15, r + w * .55) * k.a; if (a < .004) discard; gl_FragColor = vec4(k.rgb * (.75 + .5 * w), a); }" })); puffs.frustumCulled = false; puffs.renderOrder = 3; scene.add(puffs);
  function puff(x, y, z, color, { size = 0.6, life = 0.7, a = 0.35, vy = 0.8, vz = 0, grow = 2.4, hot = 1, wide = 0.5 } = {}) { const p = pu[pi]; dc.set(color).multiplyScalar(hot); Object.assign(p, { x, y, z, vx: (Math.random() - 0.5) * wide * 2, vy, vz, life, max: life, size: size * (0.7 + Math.random() * 0.6), a, grow, r: dc.r, g: dc.g, b: dc.b }); pi = (pi + 1) % PUFF; }
  function movePuffs(dt) { for (let i = 0; i < PUFF; i++) { const p = pu[i]; if (p.life <= 0) { pc[i * 4 + 3] = 0; po[i * 4 + 3] = 0; continue; } p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = Math.max(0, p.life / p.max); po.set([p.x, p.y, p.z, p.size * (1 + (1 - k) * p.grow)], i * 4); pc.set([p.r, p.g, p.b, p.a * k * Math.min(1, (1 - k) * 8 + 0.2)], i * 4); } pg.attributes.o.needsUpdate = pg.attributes.c.needsUpdate = true; }
  function moveBits(dt) { movePuffs(dt); for (let i = 0; i < BITS; i++) { const b = B[i]; if (b.life <= 0) { if (b.on) { b.on = false; dm.scale.setScalar(0); dm.updateMatrix(); bits.setMatrixAt(i, dm.matrix); } continue; } b.on = true; b.life -= dt; b.vy -= b.grav * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const fl = floor(b.x, b.z); if (b.y < fl) { b.y = fl; b.vy *= -0.35; b.vx *= 0.7; b.vz *= 0.7; } dm.position.set(b.x, b.y, b.z); dm.rotation.set(b.life * b.spin, b.life * b.spin * 0.7, 0); dm.scale.setScalar(Math.max(0, b.life > 0 ? b.size * Math.min(1, b.life / b.max * 2) * (1 + b.grow * (1 - b.life / b.max)) : 0)); dm.updateMatrix(); bits.setMatrixAt(i, dm.matrix); } bits.instanceMatrix.needsUpdate = true; }
  return { spray, puff, move: moveBits, start: makeBits };
}
