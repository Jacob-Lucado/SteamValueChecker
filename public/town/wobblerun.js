// Wobblewalk while you're near it: the course itself, everything on it that moves, and your clock.
import * as T from "/activity/three-0.187-full.js";
import { geo } from "/activity/stickart.js";
import { stuff } from "./stuff.js";
import { need } from "./decor.js";
import { KIT } from "./kits.js";
import { $, icon, sound } from "./kit.js";
import { addSolid, dropSolid } from "./solid.js";
import { clock } from "./modes.js";
import { WOB, PARTS, course, weekOf, nextWeek, swing, shown, leaving } from "./wobble.js";
const { sin, cos, hypot, min, max, abs, floor, PI, sign } = Math, lin = c => new T.Color(c), MEDAL = ["Gold", "Silver", "Bronze"];
const spun = ([a, b, c, d, e, f], q) => { const t = (x, z) => (q === 1 ? [z, -x] : q === 2 ? [-x, -z] : q === 3 ? [-z, x] : [x, z]), p = t(a, c), r = t(d, f); return [min(p[0], r[0]), b, min(p[1], r[1]), max(p[0], r[0]), e, max(p[1], r[1])]; };
const till = ms => { const m = max(0, floor(ms / 60_000)), d = floor(m / 1440), h = floor(m / 60) % 24; return d ? `${d} day${d === 1 ? "" : "s"}` : h ? `${h} hour${h === 1 ? "" : "s"}` : `${max(1, m)} min`; };

export function makeWobble({ scene, cam, me, send, wrap, real, banner, toast, bits, setCredits, X }) {
  const g = new T.Group(); scene.add(g); g.visible = false; let C = null, live = [], hazards = [], flags = [], gates = [], solid = [], loading = false, v = null, board = null, sent = 0, knocked = 0, was = 0, end = null; const mats = new Map();
  const big = $("b"), small = $("span"), again = $("button", { type: "button", class: "btn small", onclick: () => send({ t: "wob", do: "again" }) }, "Start over"), quit = $("button", { type: "button", class: "btn small alt", text: "Leave", onclick: () => send({ t: "wob", do: "leave" }) }), strip = $("div", { class: "arstrip huntbar", hidden: true, role: "status" }, icon("flag", 22), $("div", {}, big, small), again, quit); wrap.append(strip);
  const matOf = c => mats.get(c) ?? mats.set(c, (() => { const m = stuff({ solo: true }); m.userData.u.uPaint.value.set(c); return m; })()).get(c), mesh = (k, c, to = g) => { const o = new T.Mesh(geo(k), matOf(c)); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  function wipe() { for (const o of solid) dropSolid(o); solid = []; for (const o of [...g.children]) { if (o.isInstancedMesh) { o.geometry.dispose(); o.dispose(); } o.removeFromParent(); } live = []; hazards = []; flags = []; gates = []; C = null; }
  function build(week) {
    if (loading) return; const w = need(["pf_star"]); if (w) { loading = true; w.then(() => { loading = false; }).catch(() => { loading = false; }); return; }
    wipe(); C = course(week, X.wobParts ?? null); const still = new Map(), keep = (k, x, y, z, q, c, s = 1) => { const id = k; (still.get(id) ?? still.set(id, []).get(id)).push([x, y, z, q, c, s]); };
    for (const o of C.things) {
      if (o.k === "bar") { const b = mesh("pf_barrier_3x1x1", "#ff5a4a"); b.scale.set(o.R * 2 / 3, 0.46, 0.5); b.position.set(o.x, o.top + 0.34, o.z); keep("pf_pillar_1x1x1", o.x, o.top - 0.02, o.z, 0, "#ffffff"); hazards.push({ ...o, m: b }); continue; }
      if (o.k === "ball" || o.k === "roll") { const m = mesh("pf_ball", o.c); if (o.k === "ball") { m.scale.setScalar(0.95); const rope = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 9, 8), new T.MeshStandardMaterial({ color: "#7d8597", metalness: 0.6, roughness: 0.4 })); g.add(rope); hazards.push({ ...o, m, rope }); } else hazards.push({ ...o, m }); continue; }
      const moves = o.go || o.drop || o.blink !== undefined; if (moves) live.push({ ...o, m: mesh(o.k, o.c), ox: 0, oy: 0, oz: 0, t0: 0 }); else keep(o.k, o.x, o.y, o.z, o.q, o.c); const L = moves ? live[live.length - 1] : null; if (L) { L.m.position.set(o.x, o.y, o.z); L.m.rotation.y = o.q * PI / 2; L.box = []; }
      const reach = o.go ? o.go.v.map(abs) : [0, 0, 0]; for (const b of o.spring ? [[-0.7, 0, -0.7, 0.7, 0.98, 0.7]] : KIT[o.k]?.b ?? []) { const [a, h0, c, d, h1, e] = spun(b, o.q), s = { t: 0, x0: o.x + a, x1: o.x + d, z0: o.z + c, z1: o.z + e, y0: o.y + h0, y1: o.y + h1 }; addSolid(s, s.x0 - reach[0], s.z0 - reach[2], s.x1 + reach[0], s.z1 + reach[2]); solid.push(s); if (L) L.box.push({ s, b: [s.x0, s.y0, s.z0, s.x1, s.y1, s.z1], reach }); }
      for (const [a, b, d, e, h0, h1, ax] of KIT[o.k]?.r ?? []) { const [x0, , z0, x1, , z1] = spun([a, 0, b, d, 0, e], o.q), t = (x, z) => (o.q === 1 ? [z, -x] : o.q === 2 ? [-x, -z] : o.q === 3 ? [-z, x] : [x, z]), p = t(a, b), r = t(d, e), along = (ax === 0) === (o.q % 2 === 0) ? 0 : 1, s = { t: 1, x0: o.x + x0, x1: o.x + x1, z0: o.z + z0, z1: o.z + z1, ax: along, a: along ? o.z + p[1] : o.x + p[0], b: along ? o.z + r[1] : o.x + r[0], h0: o.y + h0, h1: o.y + h1 }; addSolid(s, s.x0, s.z0, s.x1, s.z1); solid.push(s); }
      if (o.spring || o.belt) hazards.push({ ...o, m: null });
    }
    C.stops.forEach((s, i) => { const [fx, fz] = [[0, -1], [-1, 0], [0, 1], [1, 0]][s.q], at = (f, r) => [s.x + fx * f - fz * r, s.z + fz * f + fx * r], last = i === C.stops.length - 1; const [ax, az] = at(last ? -1.6 : 2.6, 0); { const o = mesh(last ? "pf_signage_finish" : "pf_arch_wide", i ? s.c : "#5fd068"); o.position.set(ax, s.y, az); o.rotation.y = s.q * PI / 2; gates.push({ o, x: ax, y: s.y, z: az, fx, fz }); } const [px, pz] = at(-2.2, 2.4), f = mesh("pf_flag_b", "#ffffff"); f.position.set(px, s.y, pz); f.rotation.y = s.q * PI / 2; flags.push(f); for (const r of [-2.85, 2.85]) { const [rx, rz] = at(0, r); keep("pf_railing_straight_single", rx, s.y, rz, (s.q + 1) % 4, s.c); } keep("pf_structure_b", s.x, s.y - 3.1, s.z, 0, "#ffffff", 1.4); if (last) for (const [f_, r, c, z] of [[0, 0, "#ffc93c", 1.7]]) { const [x, y] = at(f_, r), m = mesh("pf_star", c); m.position.set(x, s.y + 6.4, y); m.scale.setScalar(z); C.star = m; } });
    const M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), mat = stuff(); for (const [k, L] of still) { const src = geo(k); if (!src) continue; const ge = src.clone(), im = new T.InstancedMesh(ge, mat, L.length), pc = new Float32Array(L.length * 3); L.forEach(([x, y, z, q, c, s], i) => { im.setMatrixAt(i, M.compose(new T.Vector3(x, y, z), Q.setFromAxisAngle(Y, q * PI / 2), new T.Vector3(s, s, s))); const p = lin(c); pc.set([p.r, p.g, p.b], i * 3); }); ge.setAttribute("iPaint", new T.InstancedBufferAttribute(pc, 3)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im); }
    was = 0;
  }
  const off = () => hypot(me.x - WOB.x, me.z - WOB.z), here = () => off() < WOB.half + 26 && me.y > WOB.y - 14 && me.y < WOB.y + 80, on = o => me.on && me.x > o.x0 - 0.24 && me.x < o.x1 + 0.24 && me.z > o.z0 - 0.24 && me.z < o.z1 + 0.24 && abs(me.y - o.y1) < 0.16;
  function knock(dx, dz, up, t) { if (t - knocked < 0.45) return; knocked = t; const l = hypot(dx, dz) || 1; me.vx = dx / l * 11; me.vz = dz / l * 11; me.vy = up; me.on = false; me.slideT = 0; sound.play("impact_heavy_dull", 0.5); sound.play("elastic_twang", 0.35); bits.puff({ x: me.x, y: me.y + 1, z: me.z }, "#ffffff", { n: 10, v: 3, s: 0.6 }); X.shake?.(0.25); }
  function moving(dt, t) {
    for (const o of live) {
      let ox = 0, oy = 0, oz = 0, there = true, look = 1; if (o.go) { const k = swing(o.go, t); [ox, oy, oz] = o.go.v.map(n => n * k); }
      if (o.blink !== undefined) { there = shown(o.blink, t); look = there ? leaving(o.blink, t) ? 0.86 + 0.14 * sin(t * 40) : 1 : 0.001; }
      if (o.drop) { if (!o.t0 && o.box.some(b => on(b.s)) && v) { o.t0 = t; sound.play("wood_small_drop", 0.3); } if (o.t0) { const a = t - o.t0; if (a > 3.2) o.t0 = 0; else if (a > 0.5) { oy = -14 * (a - 0.5) ** 2; there = a < 0.72; look = a > 2.7 ? (a - 2.7) * 2 : max(0.001, 1 - max(0, a - 1) * 1.6); if (a > 2.7) oy = 0; } else { ox = sin(t * 60) * 0.04; oz = cos(t * 53) * 0.04; } } }
      const dx = ox - o.ox, dy = oy - o.oy, dz = oz - o.oz; o.ox = ox; o.oy = oy; o.oz = oz; const ride = was && abs(dx) + abs(dy) + abs(dz) > 1e-6 && abs(dx) < 1.5 && me.mode === "foot" && o.go && !o.go.snap && o.box.some(b => on(b.s));
      for (const { s, b } of o.box) { const y = there ? 0 : -900; s.x0 = b[0] + ox; s.x1 = b[3] + ox; s.z0 = b[2] + oz; s.z1 = b[5] + oz; s.y0 = b[1] + oy + y; s.y1 = b[4] + oy + y; } if (ride) { me.x += dx; me.y += dy; me.z += dz; }
      o.m.position.set(o.x + ox, o.y + oy, o.z + oz); o.m.scale.setScalar(look); o.m.visible = look > 0.01;
    }
    const r = 0.34; for (const o of hazards) {
      if (o.spring) { if (me.on && abs(me.x - o.x) < 0.95 && abs(me.z - o.z) < 0.95 && abs(me.y - o.y - 0.98) < 0.3) { me.vy = o.spring; me.on = false; me.air = 0; sound.play("elastic_twang", 0.6); sound.play("whoosh_1", 0.4); bits.puff({ x: o.x, y: me.y, z: o.z }, "#ffffff", { n: 8, v: 3, s: 0.6 }); } continue; }
      if (o.belt) { if (me.on && abs(me.y - o.top) < 0.12 && abs(me.x - o.x) < 2.1 && abs(me.z - o.z) < 2.1) { me.x += o.belt[0] * dt; me.z += o.belt[1] * dt; } continue; }
      if (o.k === "bar") { const a = o.o + t * o.w; o.m.rotation.y = a; const dx = me.x - o.x, dz = me.z - o.z, u = dx * cos(a) - dz * sin(a), w = dx * sin(a) + dz * cos(a); if (abs(u) < o.R + r && abs(w) < 0.26 + r && me.y < o.top + 0.78 && me.y > o.top - 0.6) knock(sin(a) * sign(w || 1) + dx * 0.12, cos(a) * sign(w || 1) + dz * 0.12, 6.5, t); continue; }
      let bx, by, bz, R = 1; if (o.k === "ball") { const k = sin((t / o.T + o.o) * PI * 2), [fx, fz] = o.dir, ang = k * 0.52, s = sin(ang) * 9, up = 9 - cos(ang) * 9; bx = o.x - fz * s; bz = o.z + fx * s; by = o.top + 1.15 + up; R = 0.95; const px = o.x, py = o.top + 10.15, pz = o.z; o.rope.position.set((bx + px) / 2, (by + py) / 2, (bz + pz) / 2); o.rope.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(px - bx, py - by, pz - bz).normalize()); o.m.rotation.set(0, 0, ang); o.v = [-fz * cos((t / o.T + o.o) * PI * 2), fx * cos((t / o.T + o.o) * PI * 2)]; }
      else { const P = o.path, L = P.slice(1).map((q, i) => hypot(q[0] - P[i][0], q[1] - P[i][1], q[2] - P[i][2])), all = L.reduce((a, b) => a + b, 0), u = ((t / o.T + o.o) % 1 + 1) % 1; let d = u * all, i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++]; const k = min(1, d / L[i]), a = P[i], b = P[i + 1]; bx = a[0] + (b[0] - a[0]) * k; by = a[1] + (b[1] - a[1]) * k; bz = a[2] + (b[2] - a[2]) * k; const [fx, fz] = o.dir; o.m.rotation.set(-fz * -u * all, 0, fx * u * all); o.m.scale.setScalar(min(1, u * 12, (1 - u) * 12) + 0.001); o.v = [-fx, -fz]; }
      o.m.position.set(bx, by, bz); const cy = max(me.y + 0.3, min(me.y + 1.5, by)), dx = me.x - bx, dz = me.z - bz; if (hypot(dx, cy - by, dz) < R + r) knock(dx * 0.7 + o.v[0] * 1.2, dz * 0.7 + o.v[1] * 1.2, 5.5, t);
    }
    was = t;
  }
  return {
    here, get on() { return Boolean(v); }, get v() { return v; }, get board() { return board; }, get course() { return C; }, join: () => send({ t: "wob", do: "join" }), left: () => till(nextWeek(real()) - real()),
    on_(m) {
      if (m.t === "wobtop") { board = m; return; } if (m.t === "wobend") { end = m; setCredits(m.credits); const got = m.medal >= 0 ? `${MEDAL[m.medal]}, ` : ""; banner(clock(m.ms), `${got}${m.was && m.best ? `${clock(m.was - m.ms)} faster than before` : m.falls ? `${m.falls} fall${m.falls === 1 ? "" : "s"}` : "not a single fall"}. ${m.pay} credits`, "legendary"); sound.play("vibraphone_level_complete", 0.7); const s = C?.stops.at(-1); if (s) for (let i = 0; i < 3; i++) setTimeout(() => bits.burst({ x: s.x, y: s.y + 4, z: s.z }, ["#ffcf33", "#ff6fae", "#4de3ff", "#7ccf3f"], { n: 60, v: 7, up: 7, s: 0.16, hot: 1.6 }), i * 350); return; }
      const old = v; v = m.v; me.tight = Boolean(v) && v.done === null; if (v && !old) { end = null; banner(WOB.name, "Get to the end. If you fall, you're back at the last flag", "epic"); } if (v && old && v.i > old.i && v.done === null) { const s = C?.stops[v.i]; sound.play("coin_collect", 0.6); if (s) { bits.burst({ x: s.x, y: s.y + 2, z: s.z }, ["#ffffff", s.c], { n: 30, v: 5, up: 5, s: 0.13, hot: 1.5 }); toast(`Next: ${PARTS[s.part]?.name ?? "the finish"}`); } } if (v && (!old || v.at === null)) end = v.done === null ? null : end; if (!v) end = null; sent = 0;
    },
    around(add, near) { if (!C || me.mode !== "foot") return; if (!v && here() && me.y > WOB.y - 1) add(1.4, "Take it from the start", () => send({ t: "wob", do: "join" }), "flag"); void near; },
    /** Before you move, so whatever you're standing on takes you along. */
    step(dt) {
      const near = off() < 520, w = weekOf(real()); g.visible = near && Boolean(C); if (near && (!C || C.week !== (v?.week ?? w))) build(v?.week ?? w); if (!C || !near) { if (!strip.hidden) strip.hidden = true; return; } const t = real() / 1000 % 86400; moving(min(dt, 0.1), t); if (C.star) C.star.rotation.y = t;
      for (const q of gates) { const p = cam.position; q.o.visible = !(abs((p.x - q.x) * q.fx + (p.z - q.z) * q.fz) < 1.3 && hypot(p.x - q.x, p.z - q.z) < 4 && p.y > q.y + 1.4 && p.y < q.y + 6); } // never look out from inside an arch
      flags.forEach((f, i) => { const c = v && i <= v.i && i ? "#ffc93c" : i ? C.stops[i].c : "#5fd068"; if (f.userData.c !== c) { f.userData.c = c; f.material = matOf(c); } });
      strip.hidden = !v; if (!v) return; const ms = v.done ?? (v.at === null ? 0 : real() - v.at), n = C.stops.length - 1; big.textContent = v.at === null ? WOB.name : clock(ms); small.textContent = v.done !== null ? `Done. ${end?.rank ? `You're number ${end.rank} this week` : ""}` : v.at === null ? "The clock starts when you step off" : `Flag ${v.i} of ${n}${v.falls ? `, ${v.falls} fall${v.falls === 1 ? "" : "s"}` : ""}`; again.hidden = v.at === null;
      const now = performance.now(), s0 = C.stops[0], tell = (d, gap = 500) => { if (now - sent < gap) return; sent = now; send({ t: "wob", ...d }); }; if (v.done !== null) { if (!here()) tell({ do: "leave", stay: 1 }, 3000); return; }
      if (v.at === null && max(abs(me.x - s0.x), abs(me.z - s0.z)) > 3.05 && here()) tell({ do: "go" }); const q = C.stops[v.i + 1]; if (q && v.at !== null && me.on && max(abs(me.x - q.x), abs(me.z - q.z)) < 3.2 && abs(me.y - q.y) < 0.6) tell({ do: "stop", i: v.i + 1 });
      const low = min(C.stops[v.i].y, q?.y ?? 1e9) - WOB.fall; if (me.y < low && me.y > low - 60) { if (now - sent > 700) { sound.play("whoosh_1", 0.4, { rate: 0.7 }); tell({ do: "fall" }, 0); } }
    }
  };
}
