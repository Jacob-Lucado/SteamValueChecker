// The guns in the streets of Colossus, and what happens to a giant that's had enough of them.
import * as T from "/activity/three-0.187-full.js";
import { $, sound } from "./kit.js";
import { at, build, worldMat } from "./worldart.js";
import { DOWN, GIANTS, GUN, GUNS, TITAN, giantAt, lying, onDown } from "./bigplan.js";
import { byId, planetHeight } from "./planets.js";
const { sin, cos, min, max, abs, hypot, random, PI, atan2 } = Math, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

export function makeGuns({ scene, cam, me, bits, real, send, wrap, banner, toast, rumble }) {
  const mat = worldMat(), bar = $("div", { class: "boss gbar", hidden: "" }), D = V(), M = V(); wrap.append(bar); const marks = GIANTS.map(G => { const e = $("div", { class: "gmark", hidden: "" }, $("b", { text: G.name }), $("span")); wrap.append(e); return e; }); let P = null, g = null, guns = [], shells = [], rocks = [], hp = {}, last = 0, seen = 0;
  const hot = new T.MeshBasicMaterial({ color: new T.Color("#ffb040").multiplyScalar(6) }), spot = q => V(P.x + q[0], planetHeight(P.x + q[0], q[1]), q[1]);
  function up(W, group) {
    P = W; g = group; guns = GUNS.map((q, i) => {
      const p = spot(q), base = new T.Mesh(build([[at(new T.CylinderGeometry(2.3, 2.7, 0.7, 12), 0, 0.35, 0), "#33363c", "#6a6f78"], [at(new T.CylinderGeometry(1.2, 1.5, 1.1, 12), 0, 1.2, 0), "#4a4e56", "#8a909a"], [at(new T.TorusGeometry(2.2, 0.09, 8, 36), 0, 0.72, 0, PI / 2), "#ff9a3a", "#ffc06a", 1.6, 1.6], ...[0, 1, 2, 3, 4, 5, 6].map(k => [at(new T.BoxGeometry(1.7, 0.9, 0.8), sin(k * 0.45 - 1.35) * 4, 0.45, cos(k * 0.45 - 1.35) * 4), "#8a7a58", "#c8b48a"])]), mat);
      const top = new T.Group(), tilt = new T.Group(), cab = new T.Mesh(build([[at(new T.BoxGeometry(0.4, 1.9, 1.5), -0.95, 0.7, 0), "#5a5f4a", "#9aa07a"], [at(new T.BoxGeometry(0.4, 1.9, 1.5), 0.95, 0.7, 0), "#5a5f4a", "#9aa07a"], [at(new T.BoxGeometry(2.6, 1.9, 0.16), 0, 1.2, -0.9), "#4a4f3c", "#8a906c"]]), mat);
      const barrel = new T.Mesh(build([[at(new T.CylinderGeometry(0.34, 0.42, 5.4, 14), 0, 0, -2.5, PI / 2), "#3a3e44", "#8a929c"], [at(new T.CylinderGeometry(0.52, 0.52, 0.8, 14), 0, 0, -5.1, PI / 2), "#2a2c30", "#6a7078"], [at(new T.CylinderGeometry(0.62, 0.62, 1.7, 14), 0, 0, 0.3, PI / 2), "#4a4f3c", "#9aa07a"], [at(new T.CylinderGeometry(0.64, 0.64, 0.16, 14), 0, 0, -0.4, PI / 2), "#ff9a3a", "#ffc06a", 1.6, 1.6]]), mat);
      for (const o of [base, cab, barrel]) o.castShadow = o.receiveShadow = true; tilt.position.y = 1.2; tilt.add(barrel); top.add(cab, tilt); top.position.y = 1.7; const o = new T.Group(); o.add(base, top); o.position.copy(p); g.add(o); return { p, top, tilt, barrel, back: 0, i };
    }); send({ t: "big", do: "hi" });
  }
  /** At a gun you can tell where they all are, whatever's in the way. */
  function mark(now) {
    const on = guns.some(q => hypot(q.p.x - me.x, q.p.z - me.z) < 5.5), a = on ? aimed() : null; GIANTS.forEach((G, n) => { const e = marks[n], k = on && !lying(n, now / 1000) ? giantAt(n, now / 1000) : null, x = k && P.x + k.u, d = k ? hypot(x - me.x, k.v - me.z) : 1e9; if (!k || d > GUN.far) { e.hidden = true; return; } M.set(x, planetHeight(x, k.v) + G.tall * 0.62, k.v).project(cam); if (M.z > 1 || abs(M.x) > 0.98) { e.hidden = true; return; } e.hidden = false; e.classList.toggle("on", a?.n === n); e.style.left = `${(M.x * 0.5 + 0.5) * 100}%`; e.style.top = `${min(82, max(10, (0.5 - M.y * 0.5) * 100))}%`; e.lastChild.textContent = `${Math.round(d)} m`; });
  }
  function down() { for (const e of marks) e.hidden = true; bar.hidden = true; for (const s of [...shells, ...rocks]) s.o.removeFromParent(); shells = []; rocks = []; guns = []; P = null; }
  /** Whatever giant is where you're pointing, or near enough. */
  function aimed() {
    cam.getWorldDirection(D); const s = real() / 1000; let best = null; const o = cam.position; GIANTS.forEach((G, n) => { if (lying(n, s)) return; const k = giantAt(n, s), x = P.x + k.u, z = k.v, y = planetHeight(x, z), d = hypot(x - o.x, z - o.z); if (d > GUN.far) return; const f = max(0.0001, hypot(D.x, D.z)), t = ((x - o.x) * D.x + (z - o.z) * D.z) / (f * f); if (t < 0) return; const side = hypot(o.x + D.x * t - x, o.z + D.z * t - z), h = o.y + D.y * t - y; if (side > G.tall * 0.2 + 3 || h < -2 || h > G.tall * 1.06) return; if (!best || d < best.d) best = { n, d, h: h / G.tall, at: V(x, y + min(G.tall * 0.97, max(4, h)), z) }; }); return best;
  }
  function shell(q, to, quick) { const o = new T.Mesh(new T.SphereGeometry(0.42, 12, 8).scale(1, 1, 3.4), hot), a = q.p.clone(); a.y += 3; a.addScaledVector(M.copy(to).sub(a).normalize(), 5); o.position.copy(a); o.lookAt(to); scene.add(o); shells.push({ o, a, to: to.clone(), t: 0, T: max(0.25, a.distanceTo(to) / 260), quick, lob: quick ? min(110, a.distanceTo(to) * 0.24) : 0 }); q.back = 1; bits.burst(a, ["#fff0c0", "#ffb03a", "#ff7a2a"], { n: 18, v: 9, up: 3, s: 0.6, hot: 6, l: 0.35 }); bits.puff(a, "#8a847a", { n: 3, v: 4, s: 3, a: 0.5, l: 1.2 }); sound.play("boom", 0.75, { at: a, far: 380, rate: 1.25 }); rumble(a.x, a.z, 60, 0.35); }
  function fire(q) { const now = real(); if (now - last < GUN.wait) return; last = now; const a = aimed(); if (a) { shell(q, a.at, true); send({ t: "big", do: "fire", g: q.i, n: a.n, h: a.h > 0.8 ? 1 : 0 }); } else { cam.getWorldDirection(D); shell(q, q.p.clone().addScaledVector(D, 520), false); send({ t: "big", do: "miss", g: q.i }); } }
  /** A lump of somebody's office block, on its way to you. */
  function rock(m) { const k = giantAt(m.n, m.at / 1000), G = GIANTS[m.n], a = V(P.x + k.u, planetHeight(P.x + k.u, k.v) + G.tall * 0.8, k.v), b = V(m.x, planetHeight(m.x, m.z), m.z), o = new T.Group(), body = new T.Mesh(new T.DodecahedronGeometry(3.4, 1), new T.MeshStandardMaterial({ color: "#8a847c", roughness: 1, flatShading: true })), ring = new T.Mesh(new T.RingGeometry(GUN.splash - 0.7, GUN.splash, 48).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: "#ff4a3a", transparent: true, opacity: 0.8, depthWrite: false })), fill = new T.Mesh(new T.CircleGeometry(GUN.splash, 40).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: "#ff4a3a", transparent: true, opacity: 0.24, depthWrite: false })); ring.position.copy(b).y += 0.35; fill.position.copy(b).y += 0.3; o.add(body, ring, fill); scene.add(o); rocks.push({ o, body, fill, a, b, from: m.at }); sound.play("dr_roar", 0.8, { at: a, far: 700, rate: 0.5 }); if (hypot(m.x - me.x, m.z - me.z) < GUN.splash + 3) toast("Incoming! Move!"); }
  function draw(now) {
    let n = -1, bd = 420; for (const [k, q] of Object.entries(hp)) { if (now - q.at > 45_000 || lying(+k, now / 1000)) continue; const p = giantAt(+k, now / 1000), d = hypot(P.x + p.u - me.x, p.v - me.z); if (d < bd) { bd = d; n = +k; } } bar.hidden = n < 0; if (n < 0) return; const q = hp[n]; bar.replaceChildren($("b", { text: GIANTS[n].name }), $("span", {}, $("u", { css: { width: `${max(0, q.hp / q.max) * 100}%` } })));
  }
  return {
    up, down, get near() { return guns.find(q => hypot(q.p.x - me.x, q.p.z - me.z) < 5.5) ?? null; },
    around(add, near) { if (!P) return; for (const q of guns) add(near(q.p.x, q.p.y, q.p.z, 5.5) - 1.5, real() - last < GUN.wait ? "Loading..." : aimed() ? `Fire at ${GIANTS[aimed().n].name}` : "Fire", () => fire(q), "boom"); },
    on(m) {
      if (m.giants) { for (const [n, d] of Object.entries(m.giants)) onDown(+n, d); hp = Object.fromEntries(Object.entries(m.hp ?? {}).map(([n, [h, x]]) => [n, { hp: h, max: x, at: real() }])); return true; }
      if (m.e === "gunshot") { if (m.n !== undefined) hp[m.n] = { hp: m.hp, max: m.max, at: real() }; if (!P || m.id === me.id || m.mine) return true; const q = guns[m.g]; if (q && m.n !== undefined) { const k = giantAt(m.n, real() / 1000), x = P.x + k.u; shell(q, V(x, planetHeight(x, k.v) + GIANTS[m.n].tall * (m.h ? 0.9 : 0.55), k.v), true); } return true; }
      if (m.e === "rubble") { if (P) rock(m); return true; }
      if (m.e === "giantdown") { onDown(m.n, m.down); delete hp[m.n]; if (me.dim !== TITAN) return true; banner(`${GIANTS[m.n].name} is coming down`, m.names?.length ? `Brought down by ${m.names.join(", ")}` : "Get out of the way", "legendary"); sound.play("dr_roar", 1, { at: { x: P.x + m.down.u, y: me.y + 40, z: m.down.v }, far: 1400, rate: 0.28 }); return true; }
      return false;
    },
    step(dt) {
      if (!P) return; const now = real(); cam.getWorldDirection(D); mark(now); if (now - seen > 250) { seen = now; draw(now); }
      for (const q of guns) { q.back = max(0, q.back - dt * 2.6); q.barrel.position.z = q.back * 1.1; const d = hypot(q.p.x - me.x, q.p.z - me.z); if (d < 5.5) { const want = atan2(-D.x, -D.z), dy = atan2(sin(want - q.top.rotation.y), cos(want - q.top.rotation.y)); q.top.rotation.y += dy * min(1, dt * 9); q.tilt.rotation.x += (min(1.25, max(-0.06, Math.asin(D.y) + 0.05)) - q.tilt.rotation.x) * min(1, dt * 9); } }
      for (let i = shells.length - 1; i >= 0; i--) { const s = shells[i]; s.t += dt; const k = min(1, s.t / s.T); M.lerpVectors(s.a, s.to, min(1, k + 0.03)); M.y += sin(min(1, k + 0.03) * PI) * s.lob; s.o.position.lerpVectors(s.a, s.to, k); s.o.position.y += sin(k * PI) * s.lob; if (k < 0.97) s.o.lookAt(M); if (random() < 0.7) bits.puff(s.o.position, "#b8b0a4", { n: 1, v: 1, s: 1.6, a: 0.35, l: 0.8 }); if (k >= 1) { s.o.removeFromParent(); s.o.geometry.dispose(); shells.splice(i, 1); if (s.quick) { bits.burst(s.to, ["#ffb03a", "#ff6a2a", "#fff0c0"], { n: 46, v: 26, up: 10, s: 1.5, hot: 5, l: 1 }); bits.puff(s.to, "#5a5450", { n: 7, v: 7, s: 10, a: 0.5, l: 2.4 }); sound.play("boom", 0.7, { at: s.to, far: 600, rate: 0.75 }); } } }
      for (let i = rocks.length - 1; i >= 0; i--) { const r = rocks[i], k = (now - r.from) / GUN.fly; r.body.position.lerpVectors(r.a, r.b, min(1, max(0, k))); r.body.position.y += sin(min(1, max(0, k)) * PI) * 34; r.body.rotation.set(k * 7, k * 5, 0); r.fill.scale.setScalar(max(0.02, min(1, k))); if (random() < 0.5) bits.puff(r.body.position, "#a8a096", { n: 1, v: 2, s: 3, a: 0.4, l: 1 }); if (k >= 1) { r.o.removeFromParent(); rocks.splice(i, 1); sound.play("boom", 0.9, { at: r.b, far: 300, rate: 0.6 }); sound.play("stone_rumble", 0.7, { at: r.b, far: 200 }); rumble(r.b.x, r.b.z, 130, 1.1); for (let j = 0; j < 14; j++) { const a = j / 14 * TAU; bits.puff({ x: r.b.x + sin(a) * 6, y: r.b.y + 1.5, z: r.b.z + cos(a) * 6 }, "#b8ac98", { n: 1, v: 9, s: 6, a: 0.55, l: 1.8 }); } bits.burst(r.b, ["#8a847c", "#c8bca8", "#5a5450"], { n: 40, v: 15, up: 12, s: 0.8, l: 1.4 }); } }
    }
  };
}
