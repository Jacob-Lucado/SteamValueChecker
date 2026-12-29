// Going outside. Your ship stays where you left it, you're on a line, and it's very, very quiet.
import * as T from "/activity/three-0.187-full.js";
import { $, icon, sound } from "./kit.js";
import { Person } from "./folk.js";
import { DEFAULT_LOOK } from "./wear.js";
import { ORIGIN, PAINTS } from "./galaxy.js";
import { AIR, LINE, SUIT_COST } from "./evarules.js";
const { sin, cos, min, max, hypot, random, round, PI, abs, atan2 } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), wrap_ = a => atan2(sin(a), cos(a));
export function makeEva({ scene, cam, me, X, bits, send, toast, c, O, ship, sys, bodies, boom, phone }) {
  let E = null, body = null, puff = 0, chipT = 0, warned = 0, swing = 0; const others = new Map(), out = new Map(), bar = $("div", { class: "evabar", hidden: "" }, icon("suit", 24), $("span", {}, $("b", { text: "Air" }), $("i", {}, $("u"))), $("small")); X.wrapE.append(bar);
  const rope = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ color: "#e8ecf4", roughness: 0.6 })); rope.visible = false; rope.frustumCulled = false; scene.add(rope);
  const dress = (paint, trim) => new Person({ ...DEFAULT_LOOK, suit: "astro", suitColor: PAINTS[trim] ?? "#e2402f", suitColor2: PAINTS[paint] ?? "#ffffff" });
  /** A line from the hatch to somebody's back, hanging loose when there's slack in it. */
  function line(m, a, b) { const l = a.distanceTo(b), slack = max(0, 26 - l) * 0.35 + 1.2, mid = a.clone().add(b).multiplyScalar(0.5); mid.y -= slack; mid.x += sin(performance.now() / 900) * slack * 0.5; const g = new T.TubeGeometry(new T.CatmullRomCurve3([a, mid, b]), 30, 0.03, 6); m.geometry.dispose(); m.geometry = g; m.visible = true; }
  const hatch = () => { const M = ship(); return V(1.4, 0.8, 0.4).applyQuaternion(M.g.quaternion).add(M.g.position); };
  function near() { if (!E) return null; const M = ship(), d = hypot(E.x - O.x, E.y - O.y, E.z - O.z); let best = null, bd = 9; const S = sys(), B = bodies(); if (S && B) for (let j = 0; j < S.rocks.length; j++) { const o = S.rocks[j]; if (B.gone.has(j)) continue; const q = hypot(o[0] - E.x, o[1] - E.y, o[2] - E.z) - o[3]; if (q < bd) { bd = q; best = j; } } return { home: d < (M?.size ?? 10) + 7, d, rock: best }; }
  return {
    get on() { return Boolean(E); }, get E() { return E; }, near,
    /** What the button does right now. */
    prompt() {
      if (!E) return null; const n = near(); if (n.rock !== null && !n.home) return { text: "Chip a bit off", ic: "g_pick", fn: () => { const now = performance.now(); if (now - chipT < 520) return; chipT = now; swing = 0.45; send({ t: "cosmos", do: "chip", r: n.rock }); } };
      if (n.home) return c.hull !== undefined && c.hull < c.top?.() - 1 ? { text: "Patch the hull", ic: "wrench", fn: () => { const now = performance.now(); if (now - chipT < 700) return; chipT = now; swing = 0.45; send({ t: "cosmos", do: "patch" }); } } : { text: "Get back in", ic: "up", fn: () => this.toggle() }; return n.d > 60 ? { text: "Reel yourself in", ic: "undo", fn: () => { E.reel = true; } } : null;
    },
    /** Out, or back in. The server has the last word. */
    toggle() { if (E) { if (near().home) send({ t: "cosmos", do: "in" }); else E.reel = true; } else send({ t: "cosmos", do: "out" }); },
    set(m) {
      if (m) { const M = ship(), h = hatch(); E = { x: h.x - ORIGIN.x, y: h.y - ORIGIN.y, z: h.z - ORIGIN.z, vx: 0, vy: 1.6, vz: 0, yaw: O.yaw, at: performance.now(), air: AIR }; E.vx = cos(O.yaw) * 2.4; E.vz = -sin(O.yaw) * 2.4; O.v = 0; body = dress(c.me.paint, c.me.trim); scene.add(body.root); bar.hidden = false; sound.play("whoosh_1", 0.4, { rate: 0.6 }); M.burn(0, 0, 0); toast(phone ? "You're outside. Stick to move, drag to look, jump goes up. The line goes a long way, the air doesn't." : "You're outside. W, A, S and D to move, Space and C for up and down, Shift for more push. The line goes a long way, the air doesn't."); }
      else if (E) { E = null; body?.root.removeFromParent(); body = null; rope.visible = false; bar.hidden = true; sound.play("whoosh_1", 0.3, { rate: 0.5 }); }
    },
    /** Moves you for one frame. The ship just sits there. */
    fly(dt, t, i) {
      const cp = cos(i.pitch), f = V(-sin(i.yaw) * cp, sin(i.pitch), -cos(i.yaw) * cp), push = i.run ? 26 : 13, ax = f.x * i.my + cos(i.yaw) * i.mx, ay = f.y * i.my + (i.up ? 1 : 0) - (i.down ? 1 : 0), az = f.z * i.my - sin(i.yaw) * i.mx, go = hypot(ax, ay, az);
      E.vx += ax * push * dt; E.vy += ay * push * dt; E.vz += az * push * dt; const drag = Math.exp(-(go > 0.1 ? 0.5 : 0.32) * dt); E.vx *= drag; E.vy *= drag; E.vz *= drag; const sp = hypot(E.vx, E.vy, E.vz), top = i.run ? 34 : 19; if (sp > top) { E.vx *= top / sp; E.vy *= top / sp; E.vz *= top / sp; }
      const h = hatch(), hx = h.x - ORIGIN.x - E.x, hy = h.y - ORIGIN.y - E.y, hz = h.z - ORIGIN.z - E.z, d = hypot(hx, hy, hz) || 1; if (E.reel) { const v = min(46, 12 + d); E.vx = hx / d * v; E.vy = hy / d * v; E.vz = hz / d * v; if (d < 9) { E.reel = false; E.vx = E.vy = E.vz = 0; } } else if (d > LINE) { const k = (d - LINE) * 1.4; E.vx += hx / d * k * dt * 6; E.vy += hy / d * k * dt * 6; E.vz += hz / d * k * dt * 6; }
      E.x += E.vx * dt; E.y += E.vy * dt; E.z += E.vz * dt; const S = sys(), B = bodies(), solid = (x, y, z, r) => { const u = E.x - x, v = E.y - y, w = E.z - z, l = hypot(u, v, w) || 1; if (l >= r) return; E.x = x + u / l * r; E.y = y + v / l * r; E.z = z + w / l * r; const k = (E.vx * u + E.vy * v + E.vz * w) / l; if (k < 0) { E.vx -= u / l * k * 1.3; E.vy -= v / l * k * 1.3; E.vz -= w / l * k * 1.3; } };
      for (let j = 0; j < S.rocks.length; j++) { const o = S.rocks[j]; if (!B.gone.has(j) && abs(o[0] - E.x) < 60) solid(o[0], o[1], o[2], o[3] * 1.02 + 1.1); } for (const w of S.worlds) if (!w.star) solid(...w.at, w.radius * 1.03 + 2); if (S.station) solid(...S.station.at, 112); solid(O.x, O.y, O.z, 4.2);
      me.x = ORIGIN.x + E.x; me.y = ORIGIN.y + E.y; me.z = ORIGIN.z + E.z; me.yaw = i.yaw; me.vx = me.vy = me.vz = 0; me.go = 0; me.on = false; me.moves = "idle";
      const M = ship(); M.g.position.set(ORIGIN.x + O.x, ORIGIN.y + O.y + sin(t * 0.5) * 0.3, ORIGIN.z + O.z); M.g.rotation.set(O.pit, O.yaw, O.roll *= 0.98, "YXZ"); M.g.visible = true; M.burn(0.02, dt, t); M.g.updateMatrixWorld();
      if (go > 0.1 && (puff -= dt) < 0) { puff = 0.045; const b = V(0, 1.1, 0).add(me); bits.add({ x: b.x - ax * 0.5 + (random() - 0.5) * 0.3, y: b.y - ay * 0.5, z: b.z - az * 0.5 + (random() - 0.5) * 0.3, vx: -ax * 7, vy: -ay * 7, vz: -az * 7, l: 0.7, s0: 0.1, s1: 0.45, c: [1.4, 1.6, 1.9], a: 0.5 }); }
      swing = max(0, swing - dt); body.root.position.set(me.x, me.y, me.z); const lean = body.root.rotation; lean.order = "YXZ"; lean.y += wrap_(i.yaw + PI * 0 - lean.y) * min(1, dt * 5); lean.x += (-i.my * 0.55 + i.pitch * 0.5 - lean.x) * min(1, dt * 2.4); lean.z += (-i.mx * 0.4 + sin(t * 0.6) * 0.12 - lean.z) * min(1, dt * 2.4); body.update(dt, { pose: swing > 0 ? "wave" : "idle", go: 0, air: true, clip: swing > 0 ? "Sword_Attack" : "Swim_Idle_Loop" }); line(rope, hatch(), V(0, 1.15, 0).applyEuler(lean).add(body.root.position));
      // air
      E.air = max(0, E.air - dt); const w = E.air / AIR, u = bar.querySelector("u"); u.style.width = `${w * 100}%`; bar.classList.toggle("low", w < 0.2); bar.lastChild.textContent = d > 14 ? `${round(d)} m from your ship` : "At your ship"; if (w < 0.2 && t - warned > 20) { warned = t; toast("Air's getting low. Head back."); sound.beep(880, { to: 660, type: "square", vol: 0.06, len: 0.3 }); } if (E.air <= 0 && !E.reel) { E.reel = true; toast("Out of air. The line's pulling you in."); } if (E.air <= 0 && d < 10) send({ t: "cosmos", do: "in" });
      const cd = 6.4, cx = V(-sin(i.yaw) * cp, sin(i.pitch), -cos(i.yaw) * cp); cam.rotation.set(i.pitch, i.yaw, 0, "YXZ"); cam.position.set(me.x, me.y + 1.5, me.z).addScaledVector(cx, -cd).add(V(cos(i.yaw) * 0.7, 0, -sin(i.yaw) * 0.7)); cam.updateMatrixWorld(); if (i.fire) { const p = this.prompt(); if (p && p.ic !== "up" && p.ic !== "undo") p.fn(); }
    },
    /** Everybody else who's stepped outside: them, their line, and the ship they left. q: [x, y, z, yaw]. */
    other(id, p, q, M, dt, t, paint, trim) {
      let o = others.get(id); if (!q) { if (o) { o.b.root.removeFromParent(); o.r.removeFromParent(); o.r.geometry.dispose(); others.delete(id); } return false; } if (!o) { o = { b: dress(paint, trim), r: new T.Mesh(new T.BufferGeometry(), rope.material) }; o.r.frustumCulled = false; scene.add(o.b.root, o.r); others.set(id, o); }
      M.g.position.set(q[0], q[1], q[2]); M.g.rotation.set(0, q[3], 0); M.burn(0.02, dt, t); o.b.root.position.set(p.x, p.y, p.z); o.b.root.rotation.set(p.pitch * 0.4, p.yaw, sin(t * 0.6) * 0.1, "YXZ"); o.b.update(dt, { pose: "idle", go: 0, air: true, clip: "Swim_Idle_Loop" }); line(o.r, V(1.4, 0.8, 0.4).applyQuaternion(M.g.quaternion).add(M.g.position), V(p.x, p.y + 1.15, p.z)); return true;
    },
    gone(id) { this.other(id, null, null); }, chipped(at) { if (at) { boom(at, 0.5); sound.play("stone_on_stone", 0.5); } }, cost: SUIT_COST, out
  };
}
