// Elevators in the towers: one in the lobby, one on the roof. Where they go is worked out from the building, so a new tower gets one too.
import * as T from "/activity/three-0.187-full.js";
import { sound } from "./kit.js";
import { height } from "./land.js";
import { BUILT, furniture } from "./plan.js";
import { spotY } from "./places.js";
import { addSolid, groundAt, inside, push } from "./solid.js";
const { sin, cos, hypot, min, max, abs, PI } = Math, TOWERS = new Set(["tower_a", "tower_b", "tower_c"]);

export function makeLifts({ scene, me, look, banner, flip }) {
  const lifts = [], steel = new T.MeshStandardMaterial({ color: "#c9d2de", metalness: 0.75, roughness: 0.32 }), frame = new T.MeshStandardMaterial({ color: "#2b2f45", metalness: 0.4, roughness: 0.5 }), glow = new T.MeshStandardMaterial({ color: "#ffe9a8", emissive: "#ffc94a", emissiveIntensity: 2.4 }), dark = new T.MeshStandardMaterial({ color: "#0d1020", roughness: 1 });
  const box = (g, m, w, h, d, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  /** The doors face -z at yaw 0, with the back against the wall. */
  function doors(x, y, z, yaw, shed) {
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = yaw; if (shed) box(g, frame, 2.5, 2.75, 1.9, 0, 1.375, 0.98);
    box(g, frame, 0.24, 2.6, 0.26, -1.02, 1.3, -0.02); box(g, frame, 0.24, 2.6, 0.26, 1.02, 1.3, -0.02); box(g, frame, 2.28, 0.32, 0.28, 0, 2.6, -0.02); box(g, dark, 1.8, 2.44, 0.04, 0, 1.22, 0.05); const a = box(g, steel, 0.9, 2.42, 0.07, -0.45, 1.21, -0.03), b = box(g, steel, 0.9, 2.42, 0.07, 0.45, 1.21, -0.03);
    box(g, glow, 0.5, 0.12, 0.05, 0, 2.6, -0.17); box(g, glow, 0.09, 0.09, 0.05, 1.02, 1.25, -0.17); scene.add(g); return { g, a, b, x, y, z, yaw, open: 0, out: [x - sin(yaw) * 1.1, y, z - cos(yaw) * 1.1] };
  }
  const clear = (x, z, y, r, h = 1.8) => { const p = { x, z }; push(p, y, r, h); return hypot(p.x - x, p.z - z) < 0.02; };
  function build() {
    const things = furniture(spotY).map(f => [f[1], f[2], Number(f[5].slice(1))]);
    for (const [k, x, z, , , lift, s = 1] of BUILT) {
      if (!TOWERS.has(k)) continue; const base = spotY(x, z, lift), gap = (a, b, y) => things.reduce((m, t) => (abs(t[2] - y) < 2 ? min(m, hypot(t[0] - a, t[1] - b)) : m), 9), floor = groundAt(x, z, base + 1.2); let best = null;
      for (let q = 0; q < 4; q++) { const yaw = q * PI / 2, bx = sin(yaw), bz = cos(yaw), sx = cos(yaw), sz = -sin(yaw), wall = o => { for (let d = 2; d < 8 * s; d += 0.05) if (inside(x + sx * o + bx * d, floor + 2, z + sz * o + bz * d) && inside(x + sx * o + bx * d, floor + 0.6, z + sz * o + bz * d)) return d; return 0; };
        for (let o = -5; o <= 5; o += 0.5) { const d = wall(o); if (!d || abs(wall(o - 1.05) - d) > 0.08 || abs(wall(o + 1.05) - d) > 0.08) continue; const a = x + sx * o + bx * (d - 0.12), c = z + sz * o + bz * (d - 0.12), fx = a - bx * 1.1, fz = c - bz * 1.1; if (!clear(fx, fz, floor, 0.5)) continue; const n = min(gap(a, c, floor), gap(fx, fz, floor), 3.2) - abs(o) * 0.02; if (n > 1.35 && (!best || n > best.n)) best = { n, x: a, z: c, yaw }; } }
      if (!best) continue; let roof = null; const tops = new Map(); for (let a = -6; a <= 6; a++) for (let c = -6; c <= 6; c++) { const g = Math.round(groundAt(x + a, z + c, base + 90) * 10) / 10; if (g > base + 8) tops.set(g, (tops.get(g) ?? 0) + 1); } const top = [...tops].sort((a, b) => b[1] - a[1])[0]?.[0]; if (top === undefined) continue;
      for (let q = 0; q < 4; q++) for (let a = -5; a <= 5; a += 0.5) for (let c = -5; c <= 5; c += 0.5) { const yaw = q * PI / 2, X = x + a, Z = z + c, fx = X - sin(yaw) * 1.5, fz = Z - cos(yaw) * 1.5, mx = X + sin(yaw) * 0.95, mz = Z + cos(yaw) * 0.95; if (sin(yaw) * a + cos(yaw) * c < 1) continue; if ([[X, Z], [fx, fz], [mx + 1.1, mz + 0.9], [mx - 1.1, mz - 0.9], [mx + 0.9, mz - 1.1], [mx - 0.9, mz + 1.1], [fx + 0.5, fz + 0.5], [fx - 0.5, fz - 0.5]].some(p => abs(groundAt(p[0], p[1], top + 6) - top) > 0.12)) continue; if (!clear(mx, mz, top, 1.25, 2.6) || !clear(fx, fz, top, 0.6)) continue; const n = min(gap(mx, mz, top), gap(fx, fz, top), 4) + hypot(mx - x, mz - z) * 0.08; if (n > 2 && (!roof || n > roof.n)) roof = { n, x: X, z: Z, yaw, mx, mz }; }
      if (!roof) continue; const low = doors(best.x, floor, best.z, best.yaw, false), high = doors(roof.x, top, roof.z, roof.yaw, true), w = abs(cos(roof.yaw)) > 0.5 ? [1.25, 0.95] : [0.95, 1.25], o = { t: 0, x0: roof.mx - w[0], x1: roof.mx + w[0], z0: roof.mz - w[1], z1: roof.mz + w[1], y0: top, y1: top + 2.75 }; addSolid(o, o.x0, o.z0, o.x1, o.z1); lifts.push({ low, high });
    }
  }
  let ready = false; const ride = to => { sound.play("ui_switch", 0.4); me.x = to.out[0]; me.y = to.out[1] + 0.05; me.z = to.out[2]; me.vx = me.vy = me.vz = 0; me.air = 0; look?.(to.yaw); to.open = 1; setTimeout(() => sound.play("bell", 0.3), 200); banner?.(to.y > height(to.x, to.z) + 7 ? "Rooftop" : "Lobby", ""); };
  return {
    lifts,
    around(add, near) { if (flip.on || me.mode !== "foot") return; for (const l of lifts) { if (abs(l.low.x - me.x) > 14 || abs(l.low.z - me.z) > 14) continue; add(near(...l.low.out, 1.7), "Take the elevator up", () => ride(l.high), "up"); add(near(...l.high.out, 1.7), "Take the elevator down", () => ride(l.low), "up"); } },
    step(dt) { if (!ready) { ready = true; build(); } for (const l of lifts) for (const d of [l.low, l.high]) { const n = hypot(d.x - me.x, d.z - me.z); d.g.visible = n < 220; if (n > 30) continue; const want = n < 2.4 && abs(d.y - me.y) < 2 ? 1 : 0; d.open += (want - d.open) * min(1, dt * 5); d.a.position.x = -0.45 - d.open * 0.62; d.b.position.x = 0.45 + d.open * 0.62; d.a.scale.x = d.b.scale.x = max(0.3, 1 - d.open * 0.6); } }
  };
}
