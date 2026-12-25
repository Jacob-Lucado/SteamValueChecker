// The Loop: a train that runs round the whole island, over the treetops. Everybody sees it in the same place.
import * as T from "/activity/three-0.187-full.js";
import { geo } from "/activity/stickart.js";
import { height, I } from "./land.js";
import { stuff, glass } from "./stuff.js";
import { railPath, trainAt, CARS, GAP } from "./railpath.js";
import { groundAt } from "./solid.js";
import { sound } from "./kit.js";
const { hypot, sin, cos, max, min, abs, round, PI } = Math, Y = new T.Vector3(0, 1, 0);
export function makeRail({ scene, me, mover, send, real, toast }) {
  const P = railPath(), N = P.length, g = new T.Group(), mat = stuff(), Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, "YXZ"), M = new T.Matrix4(), V = new T.Vector3(), S = new T.Vector3(1, 1, 1); scene.add(g);
  const many = (id, list, paint = "#22dcff") => { const im = new T.InstancedMesh(geo(id).clone(), mat, list.length), c = new T.Color(paint), a = new Float32Array(list.length * 3); list.forEach((o, i) => { im.setMatrixAt(i, M.compose(V.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.p ?? 0, o.yaw ?? 0, 0)), S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1))); a.set([c.r, c.g, c.b], i * 3); }); im.geometry.setAttribute("iPaint", new T.InstancedBufferAttribute(a, 3)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); return im; };
  // the beam goes up in pieces, so the parts behind you aren't drawn
  const seg = 3; for (let c = 0; c < N; c += 300) { const L = []; for (let i = c; i < min(N, c + 300); i += seg) { const p = P[(i + seg / 2 | 0) % N]; L.push({ ...p, p: p.pitch, sz: seg * 1.06 / max(0.75, cos(p.pitch)) }); } many("railbeam", L); }
  const posts = []; for (let i = 0; i < N; i += 24) { let q = P[i], ok = null; for (const d of [0, 3, -3, 6, -6, 9, -9]) { const o = P[(i + d + N) % N], on = I.roads.some(r => r.p.some(a => hypot(a[0] - o.x, a[1] - o.z) < r.w / 2 + 1.6)); if (!on) { ok = o; break; } } if (ok && !P.stops.some(s => hypot(s.x - ok.x, s.z - ok.z) < 9)) posts.push(ok); void q; }
  many("railhead", posts.map(p => ({ ...p, p: 0 }))); many("railpost", posts.map(p => ({ x: p.x, y: p.y - 2.3, z: p.z, yaw: p.yaw, sy: max(1, p.y - 2.3 - Math.min(height(p.x, p.z), 999) + 1.2) })));
  const stops = P.stops.map(s => { const y = groundAt(s.x, s.z, height(s.x, s.z) + 1), o = { ...s, y, yaw: P[s.i].yaw + PI / 2 }; return o; }); many("station", stops.map(s => ({ x: s.x, y: s.y, z: s.z, yaw: s.yaw })), "#ff8a2b"); const beamM = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 u; uniform float t; void main(){ float s = fract(u.y * 9. - t * .9); float a = (.10 + .22 * smoothstep(.75, 1., s)) * (1. - u.y * .8); gl_FragColor = vec4(.35, .85, 1., 1.) * a; }" }); for (const s of stops) { const h = P[s.i].y - s.y, m = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, h, 28, 1, true).translate(0, h / 2, 0), beamM); m.position.set(s.x, s.y + 0.2, s.z); g.add(m); }
  // the trains
  const COL = ["#ff5263", "#38b6ff", "#ffc93c"], gm = glass(), trains = COL.map((c, k) => Array.from({ length: CARS }, (_, i) => { const id = i === 0 || i === CARS - 1 ? "trainnose" : "traincar", m = stuff({ solo: true }), o = new T.Group(), b = new T.Mesh(geo(id), m); m.userData.u.uPaint.value.set(c); b.castShadow = b.receiveShadow = true; o.add(b); if (geo(id, 1)) { const w = new T.Mesh(geo(id, 1), gm); w.renderOrder = 3; o.add(w); } if (i === CARS - 1) b.rotation.y = PI, o.children[1] && (o.children[1].rotation.y = PI); g.add(o); return { o, k, i, at: 0 }; }));
  const at = d => { d = ((d % N) + N) % N; const i = d | 0, a = P[i], b = P[(i + 1) % N], k = d - i; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, yaw: a.yaw + Math.atan2(sin(b.yaw - a.yaw), cos(b.yaw - a.yaw)) * k, pitch: a.pitch + (b.pitch - a.pitch) * k }; };
  let on = null, hum = 0; const out = { stops, path: P, trains, get on() { return on; },
    /** The stop you're standing at, and how long until a train comes by. */
    here() { const s = stops.find(s => hypot(s.x - me.x, s.z - me.z) < 2.6 && abs(s.y - me.y) < 3); if (!s) return null; let best = 1e9, who = 0; for (let t = 0; t < 3; t++) { const mid = trainAt(t, real(), N) - GAP * 1.5, away = ((s.i - mid) % N + N) % N, a = away > N - 34 ? 0 : away; if (a < best) { best = a; who = t; } } return { s, wait: Math.ceil(max(0, best - 26) / 17), t: who, ready: best < 26 }; },
    board() { const h = out.here(); if (!h) return; if (!h.ready) return toast(`The next train's here in ${h.wait} seconds. Stay on the pad.`); send({ t: "rail" }); on = { t: h.t, car: 1 + round(Math.random()), side: Math.random() < 0.5 ? -1 : 1, z: [-2.4, -1.2, 0, 1.2, 2.4][Math.floor(Math.random() * 5)] }; sound.play("whoosh_1", 0.6); sound.chime(4); toast("Hop off any time. Your glider will catch you."); },
    leave() { if (!on) return; const c = trains[on.t][on.car].o.position, a = trains[on.t][on.car].o.rotation.y, s = on.side; on = null; mover.put(c.x + cos(a) * 2.6 * s, c.y + 1.2, c.z - sin(a) * 2.6 * s); me.mode = "sky"; me.vy = 1; },
    step(dt, t) { beamM.uniforms.t.value = t; let near = 1e9; for (const [k, L] of trains.entries()) { const d0 = trainAt(k, real(), N); for (const c of L) { const p = at(d0 - c.i * GAP); c.o.position.set(p.x, p.y, p.z); c.o.rotation.set(p.pitch, p.yaw, 0, "YXZ"); near = min(near, hypot(p.x - me.x, p.y - me.y, p.z - me.z)); } } hum = near < 90 ? (1 - near / 90) ** 2 * 0.34 : 0; sound.bed("ambient_wind", hum);
      if (on) { const c = trains[on.t][on.car].o; V.set(on.side * 0.98, 1.28, on.z).applyEuler(c.rotation).add(c.position); mover.sit(V.x, V.y, V.z, c.rotation.y + on.side * PI / 2, "sit", V.y); me.seat.y = V.y; } }
  }; return out;
}
void Y;
