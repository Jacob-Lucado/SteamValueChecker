// What a fight feels like: rolling, guarding, swings that carry you forward, warnings on the ground, things thrown at you, and who's nearly down.
import * as T from "/activity/three-0.187-full.js";
import { $, sound } from "./kit.js";
import { height, odd } from "./land.js";
import { groundAt } from "./solid.js";
import * as G from "./gear.js";
const { sin, cos, atan2, min, max, abs, hypot, random, PI } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), lin = c => new T.Color(c);

export function makeCombat({ scene, X, S, H, me, F, bits, send, el, place, people, shakeBy, rumble, toastOnce, setCredits }) {
  let stam = 100, tired = 0, guard = false, chainT = 0, swings = 0, swingAt = 0; const bolts = new Map(), rings = [], arcs = [], bars = new Map(), here = d => (d ?? 0) === (X.dimNow?.() ?? (odd.neg ? 1 : 0));
  const bar = $("div", { class: "stam", "aria-hidden": "true" }, $("i")), chain = $("div", { class: "chain", hidden: true, "aria-live": "polite" }); el.vitals.append(bar); el.tags.parentNode.append(chain);
  const flat = (r0, r1, c, o) => { const m = new T.Mesh(new T.RingGeometry(r0, r1, 56).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: lin(c), transparent: true, opacity: o, depthWrite: false, depthTest: false, side: T.DoubleSide })); m.renderOrder = 5; scene.add(m); return m; }, ballG = new T.SphereGeometry(1, 14, 10);
  /** A curved streak where the blade went. */
  function arc(p, yaw, big, left, c = "#dff4ff") { const m = new T.Mesh(new T.RingGeometry(big ? 1.5 : 1.25, big ? 2.75 : 2.15, 26, 1, -0.35, big ? 3.8 : 2.5).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: lin(c).multiplyScalar(big ? 2.4 : 1.5), transparent: true, opacity: 0.75, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); m.position.set(p.x, p.y + 1.15, p.z); m.rotation.set(left ? 0.32 : -0.3, yaw, left ? 0.4 : -0.35, "YXZ"); scene.add(m); arcs.push({ m, t: 0, l: big ? 0.24 : 0.17, dir: left ? -1 : 1 }); }
  return {
    get guarding() { return guard; }, get stam() { return stam; },
    /** Rolling costs breath. True when you've got enough. */
    roll() { if (stam < 22 || S.hp <= 0) { bar.classList.remove("no"); void bar.offsetWidth; bar.classList.add("no"); return false; } stam -= 24; tired = 0.55; send({ t: "roll" }); sound.play("whoosh_1", 0.4, { rate: 1.25 }); return true; },
    hold(on) { on = on && stam > 4; if (on === guard) return; guard = on; send({ t: "guard", on }); if (on) sound.play("sword_unsheath", 0.18, { rate: 1.3 }); },
    /** One swing: every third is the big one, and they step you towards whoever you're after. */
    swing(k, yaw) { const L = G.TOOLS[k], now = performance.now(); swings = now - swingAt < L.gap + 650 ? swings + 1 : 1; swingAt = now; const big = swings % 3 === 0; if (k !== "pick") arc(me, yaw, big, swings % 2 === 0, L.arc); let best = null, bd = 6; for (const m of F.mobs.values()) { if (m.st === 3) continue; const dx = m.at.x - me.x, dz = m.at.z - me.z, d = hypot(dx, dz); if (d < bd && (dx * -sin(yaw) + dz * -cos(yaw)) / (d || 1) > 0.55 && abs(m.at.y - me.y) < 2.5) { bd = d; best = m; } } if (best && bd > 1.9 && me.on && me.mode === "foot") { const v = min(9, bd * 2.6) * (big ? 1.25 : 1); me.vx = (best.at.x - me.x) / bd * v; me.vz = (best.at.z - me.z) / bd * v; } if (big) shakeBy(0.1); return big; },
    other(p, k) { const L = G.TOOLS[k]; if (L?.melee && k !== "pick") arc(p, p.yaw, false, random() < 0.5, L.arc); },
    /** Everything the server says about a fight. True when it was one of ours. */
    on(m) {
      switch (m.e ?? m.t) {
        case "bolt": { if (!here(m.d)) return true; const o = new T.Mesh(ballG, new T.MeshBasicMaterial({ color: lin(m.c).multiplyScalar(3.4) })); o.scale.setScalar(m.r); o.position.set(m.x, m.y, m.z); scene.add(o); bolts.set(m.i, { o, v: V(m.vx, m.vy, m.vz), c: bits.rgb(m.c, 2.6), t: 0, r: m.r }); sound.shot?.("blaster", o.position); return true; }
        case "boltgone": { const b = bolts.get(m.i); if (b) { bits.burst(b.o.position, new T.Color(b.c[0], b.c[1], b.c[2]), { n: 12, v: 4, s: 0.1, l: 0.4, hot: 1.4 }); scene.remove(b.o); b.o.material.dispose(); bolts.delete(m.i); } return true; }
        case "warn": { if (!here(m.d)) return true; const y = max(m.y, height(m.x, m.z) > m.y + 3 ? m.y : height(m.x, m.z)) + 0.14, a = flat(m.r - 0.14, m.r, "#ff2f3f", 0.95), b = flat(0, m.r, "#ff2f3f", 0.26); a.position.set(m.x, y, m.z); b.position.set(m.x, y, m.z); b.material.depthTest = true; b.scale.setScalar(0.01); rings.push({ a, b, t: 0, l: m.ms / 1000 }); return true; }
        case "slam": { if (!here(m.d)) return true; const a = flat(0.82, 1, m.c, 0.9); a.position.set(m.x, m.y + 0.2, m.z); rings.push({ a, t: 0, l: 0.45, grow: m.r * 1.25 }); const p = V(m.x, m.y + 0.3, m.z); for (let i = 0; i < 22; i++) { const q = i / 22 * 6.283; bits.add({ x: m.x + cos(q) * m.r * 0.5, y: m.y + 0.2, z: m.z + sin(q) * m.r * 0.5, vx: cos(q) * 7, vy: 1.5 + random() * 2, vz: sin(q) * 7, drag: 3, l: 0.8, s0: 0.5, s1: 1.7, c: [0.4, 0.34, 0.32], a: 0.5 }); } sound.play("explosion_medium", 0.7, { at: p, far: 90, rate: 0.7 }); shakeBy(max(0, 0.5 * (1 - hypot(me.x - m.x, me.z - m.z) / 26))); return true; }
        case "stagger": { const q = F.mobs.get(m.i); if (q) { sound.play("metal_clang", 0.4, { at: q.at, rate: 0.8 }); bits.burst(q.at.clone().setY(q.at.y + 1.8), "#ffe27a", { n: 12, v: 3, s: 0.09, hot: 3, l: 0.6 }); } return true; }
        case "saved": { const p = people.get(m.id), mine = m.id === H.you; if (!p) return true; const at = { x: p.x - sin(p.yaw) * 0.7, y: p.y + 1.2, z: p.z - cos(p.yaw) * 0.7 }; if (m.k === "dodge") { if (mine) { X.slow = 0.28; toastOnce("slip", "Nice dodge. Your next hit does more."); sound.play("dodge", 0.5); } } else { sound.play("metal_clang", m.k === "parry" ? 0.9 : 0.45, { at: mine ? null : at, rate: m.k === "parry" ? 1.35 : 1 }); bits.burst(at, m.k === "parry" ? "#fff3a8" : "#bcd3ff", { n: m.k === "parry" ? 26 : 9, v: 5, s: 0.08, hot: 4, l: 0.4 }); if (mine) { if (m.k === "parry") { X.slow = 0.22; stam = min(100, stam + 25); shakeBy(0.2); rumble(0.9); toastOnce("parry", "Parried! They're wide open for a second."); } else { stam -= 16; tired = 0.9; shakeBy(0.08); rumble(0.4); } } } return true; }
        case "roll": { const p = people.get(m.id); if (p) p.rollT = 0.45; return true; } case "guard": { const p = people.get(m.id); if (p) p.guard = m.on; return true; }
        case "chain": { chain.replaceChildren($("b", { text: `x${m.n}` }), $("small", { text: m.extra ? `+${m.extra} credits` : m.n >= 5 ? "On a roll" : "In a row" })); chain.hidden = false; chain.classList.remove("on"); void chain.offsetWidth; chain.classList.add("on"); chainT = 6; if (m.credits) setCredits(m.credits); sound.beep(420 + min(12, m.n) * 60, { to: 700 + min(12, m.n) * 60, type: "triangle", vol: 0.08, len: 0.12 }); return true; }
      } return false;
    },
    /** You connected: a beat of stillness makes it land. */
    hit(d, crit, melee) { if (melee) X.halt = crit ? 0.085 : 0.045; if (crit) shakeBy(0.09); void d; },
    step(dt, t) {
      tired -= dt; if (guard) stam = max(0, stam - dt * 5); else if (tired < 0) stam = min(100, stam + dt * 30); if (guard && stam < 4) this.hold(false); bar.firstChild.style.transform = `scaleX(${stam / 100})`; bar.classList.toggle("full", stam > 99); if (chainT > 0 && (chainT -= dt) <= 0) chain.hidden = true;
      for (const [i, b] of bolts) { b.t += dt; const p = b.o.position; p.addScaledVector(b.v, dt); b.o.scale.setScalar(b.r * (1 + sin(t * 40) * 0.12)); bits.add({ x: p.x, y: p.y, z: p.z, l: 0.32, s0: b.r * 1.5, s1: 0.02, c: b.c, a: 0.8 }); if (b.t > 4.2) { scene.remove(b.o); bolts.delete(i); } }
      for (let i = rings.length; i--;) { const r = rings[i]; r.t += dt; const k = min(1, r.t / r.l); if (r.b) { r.b.scale.setScalar(max(0.01, k)); r.a.material.opacity = 0.6 + 0.4 * sin(r.t * 22); } else { r.a.scale.setScalar(0.4 + r.grow * k); r.a.material.opacity = 0.9 * (1 - k); } if (r.t > r.l + 0.04) { for (const o of [r.a, r.b]) if (o) { scene.remove(o); o.geometry.dispose(); o.material.dispose(); } rings.splice(i, 1); } }
      for (let i = arcs.length; i--;) { const a = arcs[i]; a.t += dt; const k = a.t / a.l; a.m.material.opacity = 0.75 * (1 - k) ** 1.4; a.m.rotateY(a.dir * dt * 9); if (k > 1) { scene.remove(a.m); a.m.geometry.dispose(); a.m.material.dispose(); arcs.splice(i, 1); } }
      // names and health over whoever's in it with you
      const now = performance.now(), L = [...F.mobs.values()].filter(m => m.st !== 3 && !m.d.boss && (now - (m.struck ?? -1e9) < 7000 || (m.el && m.at.distanceTo(V(me.x, me.y, me.z)) < 24))).slice(0, 10), keep = new Set(L); for (const [m, e] of bars) if (!keep.has(m)) { e.remove(); bars.delete(m); }
      for (const m of L) { let e = bars.get(m); if (!e) { e = $("div", { class: "mbar" + (m.el ? " el" : "") }, $("small", { text: m.el ? `Savage ${m.d.name}` : m.d.name }), $("span", {}, $("s"), $("u"))); el.tags.append(e); bars.set(m, e); } const k = max(0, m.hp / (m.d.hp * (m.el ? 2.2 : 1))); e.querySelector("u").style.transform = `scaleX(${k})`; e.querySelector("s").style.transform = `scaleX(${k})`; e.classList.toggle("off", m.st === 6); place(e, m.at.x, m.at.y + m.tall + 0.45, m.at.z, 40); }
    }, floor: (x, y, z) => groundAt(x, z, y), clear() { for (const b of bolts.values()) scene.remove(b.o); bolts.clear(); }, atan2
  };
}
