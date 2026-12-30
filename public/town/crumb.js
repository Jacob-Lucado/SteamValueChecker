// Crumb: a town you can eat. Everything here is drawn the ordinary way until somebody bites it, and after that it's cake.
import * as T from "/activity/three-0.187-full.js";
import { geo, loadSet } from "/activity/stickart.js";
import { APPETITE, BITE_MS, CORE_I, CRUMB, LAST, OBJS, REACH, SHOWN, THINGS_, addBite, flavorOf, ptsOf, strollAt } from "./crumbplan.js";
import { biteBox, cakeify, globe, lens, nibble, through } from "./crumbart.js";
import { Beast } from "./beasts.js";
import { $, sound } from "./kit.js";
import { KIT, packOf } from "./kits.js";
import { byId, planetHeight } from "./planets.js";
import { addBuilding, addSolid, dropSolid, wallsOf } from "./solid.js";
import { glass, stuff } from "./stuff.js";
import { cAt, hollow } from "./under.js";
const { min, max, abs, sin, cos, hypot, atan2, PI, random, round } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), R_CORE = 11;
const PAINT = { house: ["#f2d9b0", "#b9d6ea", "#eab9ae", "#d3e2b4"], house2: ["#e6c7e0", "#f4e4b4", "#bfe0d2", "#e8bfa0"], sedan: ["#e0523c", "#3f7fd0", "#f0f0ee"], suv: ["#2f9a6a", "#8a8f9a"], van: ["#f0b63a", "#eef0f4"] }, CALL = { cow: "moo", sheep: "baa", pig: "oink", llama: "baa", pug: "yap" };
export function makeCrumb({ scene, cam, me, X, bits, send, wrap, people, you, toast, banner, real }) {
  let on = false, P = null, O = null, sets = [], st = { left: 1, last: 0, back: 0 }, mine = [0, 0], best = 0, who = new Map(), lastBite = 0, early = [], crumbs = [], spoonG = null, best_ = 0, sayT = 0; const g = new T.Group(); g.visible = false; scene.add(g);
  const bar = $("div", { class: "crumbbar", hidden: "" }, $("div", {}, $("b", { text: "Crumb" }), $("span")), $("i", {}, $("u")), $("div", {}, $("b", { class: "ap" }), $("span"))), yum = $("div", { class: "yum", hidden: "" }, $("b"), $("span")); wrap.append(bar, yum);
  const stage = () => (st.last ? LAST : APPETITE[who.get(you) ?? 0]), bigness = () => stage()[2];
  // ----- putting the town out -----
  function build() {
    O = OBJS.map(([k, u, v, q], i) => { const [m, s, pts, name, wide] = THINGS_[k]; return { i, k, m, s, pts, name, wide, u, v, q, live: m[0] === "@", x: P.x + u, z: v, y: planetHeight(P.x + u, v), F: flavorOf(i), bites: [], eaten: 0, gone: false, solid: [], frame: new T.Matrix4(), inv: new T.Matrix4(), lo: V(), hi: V() }; });
    const by = new Map(), gm = glass(), sm = stuff(), S = V(), Q = new T.Quaternion(); for (const o of O) {
      if (o.k === "core") { o.y += R_CORE + 2.5; o.lo.setScalar(-R_CORE * 1.06); o.hi.setScalar(R_CORE * 1.06); o.frame.makeTranslation(o.x, o.y, o.z); o.inv.copy(o.frame).invert(); continue; }
      if (o.live) { o.b = new Beast(o.m.slice(1)); o.b.root.scale.setScalar(o.s); g.add(o.b.root); o.b.root.updateMatrixWorld(true); const B = new T.Box3().setFromObject(o.b.root); if (Number.isFinite(B.min.x) && B.max.y > 0.2) { o.lo.copy(B.min); o.hi.copy(B.max); } else { o.lo.set(-0.45, 0, -1.1); o.hi.set(0.45, 1.4, 1.1); } o.b.root.traverse(n => { if (n.isMesh) n.frustumCulled = false; }); continue; }
      const ge = geo(o.m); if (!ge) { o.missing = true; continue; } if (!ge.boundingBox) ge.computeBoundingBox(); o.lo.copy(ge.boundingBox.min).multiplyScalar(o.s); o.hi.copy(ge.boundingBox.max).multiplyScalar(o.s); o.lo.y = max(o.lo.y, -0.4);
      o.frame.compose(V(o.x, o.y, o.z), Q.setFromAxisAngle(UP, o.q * PI / 2), S.setScalar(1)); o.inv.copy(o.frame).invert(); o.full = o.frame.clone().scale(S.setScalar(o.s)); o.c = new T.Color(PAINT[o.k]?.[o.i % PAINT[o.k].length] ?? KIT[o.m]?.c ?? "#ffffff"); (by.get(o.m) ?? by.set(o.m, []).get(o.m)).push(o);
    }
    for (const [m, list] of by) for (const part of [0, 1]) { const src = geo(m, part); if (!src) continue; const ge = src.clone(), im = new T.InstancedMesh(ge, part ? gm : sm, list.length); ge.setAttribute("iPaint", new T.InstancedBufferAttribute(new Float32Array(list.length * 3), 3)); im.castShadow = !part; im.receiveShadow = true; im.frustumCulled = false; g.add(im); sets.push({ im, list }); }
    for (const o of O) stand(o); lay();
  }
  /** Draws whatever nobody's touched yet. */
  function lay() { for (const { im, list } of sets) { let n = 0; const c = im.geometry.attributes.iPaint; for (const o of list) { if (o.gone || o.mesh && o.swap <= 0) continue; im.setMatrixAt(n, o.full); c.setXYZ(n++, o.c.r, o.c.g, o.c.b); } im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = true; c.needsUpdate = true; } }
  function stand(o) {
    if (o.live || o.k === "core" || o.missing || o.solid.length || !o.wide) return; const w = wallsOf(o.m); if (w?.b?.length) { o.solid = addBuilding({ b: w.b, r: w.r ?? [] }, o.x, o.y, o.z, o.q, o.s); return; }
    const t = o.q % 2 === 1, a = max(abs(o.lo.x), abs(o.hi.x)) * o.wide * 0.9, b = max(abs(o.lo.z), abs(o.hi.z)) * o.wide * 0.9, s = { t: 0, x0: o.x - (t ? b : a), x1: o.x + (t ? b : a), z0: o.z - (t ? a : b), z1: o.z + (t ? a : b), y0: o.y, y1: o.y + o.hi.y * 0.95 }; addSolid(s, s.x0, s.z0, s.x1, s.z1); o.solid = [s];
  }
  const fall = o => { for (const s of o.solid) dropSolid(s); o.solid = []; };
  /** Gives something an inside, the first time it's bitten. */
  function open(o) {
    if (o.mesh) return; const tall = o.hi.y - o.lo.y, u = o.un = biteBox(o.F, min(0.62, max(0.13, tall * 0.13)) * (o.k === "core" ? 3 : 1)); u.ckMin.value.copy(o.lo).addScalar(-0.02); u.ckMax.value.copy(o.hi).addScalar(0.02); u.ckMat.value.copy(o.frame); u.ckInv.value.copy(o.inv);
    if (o.live) { cakeify(o.b.mat, u, "beast"); o.mesh = o.b.root; o.swap = 0; return; }
    if (o.k === "core") { const m = new T.Mesh(globe(R_CORE), cakeify(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), u, "core")); m.position.set(o.x, o.y, o.z); m.castShadow = m.receiveShadow = true; g.add(m); o.mesh = m; o.swap = 0; return; }
    const m = cakeify(stuff({ solo: true }), u, "thing"); m.userData.u.uPaint.value.copy(o.c); o.mesh = new T.Mesh(geo(o.m), m); o.mesh.applyMatrix4(o.full); o.mesh.castShadow = o.mesh.receiveShadow = true; g.add(o.mesh); const G = geo(o.m, 1); if (G) { o.pane = new T.Mesh(G, nibble(glass(), u)); o.mesh.add(o.pane); } o.swap = 4;
  }
  function shut(o) { if (o.live) { if (o.un) { o.b.mat.dispose(); const n = new Beast(o.m.slice(1)); n.root.scale.setScalar(o.s); o.b.dispose(); o.b = n; g.add(n.root); } } else if (o.mesh) { o.mesh.removeFromParent(); o.mesh.material.dispose(); o.pane?.material.dispose(); if (o.k === "core") o.mesh.geometry.dispose(); } o.mesh = o.pane = o.un = null; }
  const tell = o => { const u = o.un; u.ckN.value = min(SHOWN, o.bites.length); o.bites.slice(0, SHOWN).forEach((b, i) => u.ckB.value[i].set(...b)); };
  function bitten(o, b) { if (o.gone || o.missing) return; const fresh = !o.mesh; open(o); addBite(o.bites, [...b]); o.eaten += b[3] ** 3; tell(o); if (o.eaten > o.pts * 0.5) fall(o); if (fresh) lay(); }
  function finish(o) { o.gone = true; fall(o); if (o.b) o.b.root.visible = false; if (!o.live) shut(o); lay(); }
  function reset() { for (const o of O ?? []) { shut(o); o.gone = false; o.eaten = 0; o.bites = []; if (o.b) o.b.root.visible = true; stand(o); } st = { left: 1, last: 0, back: 0 }; if (O) lay(); }
  function wake() { const o = O[CORE_I]; if (o.gone) return; open(o); o.rise = 0; }
  // ----- finding what's in front of your face -----
  const ray = new T.Raycaster(), helper = new T.Mesh(undefined, new T.MeshBasicMaterial({ side: T.DoubleSide })), lo_ = V(), ld = V(), hits = [];
  /** Where a line first meets one thing, counted from the middle of it, bites and all. */
  function meet(o, from, d, far) {
    lo_.copy(from).applyMatrix4(o.inv); ld.copy(d).transformDirection(o.inv); let a = 0, b = far; for (const k of ["x", "y", "z"]) { if (abs(ld[k]) < 1e-6) { if (lo_[k] < o.lo[k] || lo_[k] > o.hi[k]) return null; continue; } let p = (o.lo[k] - lo_[k]) / ld[k], q = (o.hi[k] - lo_[k]) / ld[k]; if (p > q) [p, q] = [q, p]; a = max(a, p); b = min(b, q); } if (a > b) return null;
    if (o.live || o.k === "core") { if (o.k === "core") { const h = lo_.dot(ld), c = lo_.lengthSq() - R_CORE ** 2, k = h * h - c; if (k < 0) return null; a = max(0, -h - Math.sqrt(k)); if (a > far) return null; } const p = through(lo_.clone().addScaledVector(ld, a + 0.06), ld, o.bites, o.lo, o.hi); return p && { o, p, t: p.distanceTo(lo_), d: ld.clone() }; }
    helper.geometry = geo(o.m); helper.matrixWorld.copy(o.full); ray.set(from, d); ray.far = far; hits.length = 0; helper.raycast(ray, hits); hits.sort((p, q) => p.distance - q.distance); for (const h of hits) { const p = through(h.point.clone().applyMatrix4(o.inv), ld, o.bites, o.lo, o.hi); if (p) return { o, p, t: p.distanceTo(lo_), d: ld.clone() }; } return null;
  }
  const solidAt = (x, y, z) => y < planetHeight(x, z) && (!hollow(x, z) || cAt(x, y, z) > 0), edible = o => !o.gone && !o.missing && (o.k === "core") === Boolean(st.last);
  function aim() {
    const big = bigness(), r = stage()[1], from = cam.position.clone(), d = cam.getWorldDirection(V()), chest = V(me.x, me.y + 1.1 * big, me.z), reach = REACH * big + r, far = from.distanceTo(chest) + reach + 1; let best = null;
    for (const o of O) { if (!edible(o) || hypot(o.x - me.x, o.z - me.z) > 30 + reach) continue; const q = meet(o, from, d, best ? best.t : far); if (q && (!best || q.t < best.t) && q.p.clone().applyMatrix4(o.frame).distanceTo(chest) < reach) best = q; }
    for (let t = 0.5; t < (best ? best.t : far); t += 0.2) { const x = from.x + d.x * t, y = from.y + d.y * t, z = from.z + d.z * t; if (!solidAt(x, y, z)) continue; if (hypot(x - me.x, y - me.y, z - me.z) < reach + 1 && (!best || best.t > t)) return { ground: V(x, y, z) }; break; }
    if (best) return best; // nothing right under the crosshair, so whatever's closest will do
    let near = null, nd = reach; for (const o of O) { if (!edible(o)) continue; const c = V(me.x, me.y + 0.8, me.z).applyMatrix4(o.inv), q = c.clone().clamp(o.lo, o.hi), k = q.distanceTo(c); if (k < nd) { nd = k; near = o; } } if (!near) return null;
    const mid = near.lo.clone().add(near.hi).multiplyScalar(0.5).applyMatrix4(near.frame); mid.y = min(mid.y, chest.y + big); for (const from2 of [chest, V(me.x, me.y + 0.5, me.z)]) { const q = meet(near, from2, mid.clone().sub(from2).normalize(), 60); if (q) return q; } const c = chest.clone().applyMatrix4(near.inv).clamp(near.lo, near.hi); return { o: near, p: c, d: V(0, 0, 0) };
  }
  function eat() {
    const now = performance.now(); if (now - lastBite < BITE_MS || st.back) return true; lastBite = now; const p = people.get(you); if (p) p.swing = 0; if (p?.body) p.body.chomp = 1; const q = aim(); if (!q) { sound.play("whoosh_1", 0.12, { rate: 1.8 }); return true; }
    if (q.ground) { send({ t: "cake", do: "ground", b: q.ground.toArray() }); return true; } const r = stage()[1], c = q.p.addScaledVector(q.d, r * 0.3); send({ t: "cake", do: "eat", i: q.o.i, b: c.toArray().map(n => round(n * 100) / 100) }); return true;
  }
  // ----- the bit in between the plate and the mouth -----
  const lump = new T.IcosahedronGeometry(1, 2); { const a = lump.attributes.position; for (let i = 0; i < a.count; i++) { const k = 0.8 + 0.25 * sin(a.getX(i) * 7 + a.getY(i) * 5) * cos(a.getZ(i) * 6); a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * k); } lump.computeVertexNormals(); }
  function serve(from, F, r, id) {
    const at = { x: from.x, y: from.y, z: from.z }, s = max(0.06, r * 0.13); bits.burst(at, [F[1], F[2], F[3]], { n: min(46, round(12 + r * 14)), v: 2.4 + r * 2.4, up: 2 + r * 1.6, s: s * 0.8, l: 0.7 }); sound.play(`eat_${1 + (round(random() * 99) % 3)}`, id === you ? 0.55 : 0.3, { at, far: 40, rate: 1.15 - min(0.45, r * 0.11) + random() * 0.12 });
    if (crumbs.length > 14) return; const u = biteBox(F, r * 0.5), m = new T.Mesh(lump, new T.MeshStandardMaterial({ color: F[1], roughness: 0.9 })), top = new T.Mesh(lump, new T.MeshStandardMaterial({ color: F[2], roughness: 0.5 })); void u; top.scale.set(0.96, 0.3, 0.96); top.position.y = 0.28; m.add(top); m.position.copy(from); m.scale.setScalar(r * 0.55); g.add(m); crumbs.push({ m, from: from.clone(), r, id, t: 0 });
  }
  const show = () => {
    const S = stage(), i = st.last ? 6 : who.get(you) ?? 0, next = APPETITE[i + 1], k = st.last ? 1 : next ? (mine[0] - S[0]) / (next[0] - S[0]) : 1; bar.children[0].lastChild.textContent = st.back ? "All gone" : st.last ? "One thing left" : `${Math.ceil(st.left * 100)}% left`; bar.children[1].firstChild.style.width = `${st.back ? 0 : st.last ? 100 : st.left * 100}%`; bar.querySelector(".ap").textContent = S[3]; bar.children[2].lastChild.textContent = `${mine[1].toLocaleString()} calories`; bar.style.setProperty("--k", `${max(0, min(1, k)) * 100}%`);
  };
  function said(F, cal) { yum.hidden = false; yum.firstChild.textContent = F; yum.lastChild.textContent = `${cal.toLocaleString()} calories`; yum.classList.remove("pop"); void yum.offsetWidth; yum.classList.add("pop"); sayT = 1.6; }
  let loading = null;
  function enter() { P = byId("crumb"); on = true; g.visible = true; bar.hidden = false; if (O) { show(); return; } loading ??= Promise.all([...new Set(OBJS.map(q => packOf(THINGS_[q[0]][0])).filter(Boolean)), "fd"].map(k => loadSet(`kit${k}`))).then(() => { build(); const L = early; early = []; L.forEach(got); show(); }).catch(e => { console.warn("Crumb:", e); loading = null; }); }
  function leave() { on = false; g.visible = false; bar.hidden = yum.hidden = true; for (const p of people.values()) if (p.fat) { p.fat = 0; p.big = 1; } for (const c of crumbs) c.m.removeFromParent(); crumbs = []; spoon(null); who.clear(); X.fat = 1; }
  function spoon(p) { if (!p) { spoonG?.removeFromParent(); const q = people.get(you); if (q?.tool && !q.limp) q.tool.visible = true; return; } if (!spoonG) { const ge = geo("fd_utensil_spoon"); if (!ge) return; const m = stuff({ solo: true }); spoonG = new T.Mesh(ge, m); spoonG.scale.setScalar(1.7); spoonG.rotation.set(0, PI / 2, PI * 0.5); spoonG.castShadow = true; } if (spoonG.parent !== p.body.grip) p.body.grip.add(spoonG); if (p.tool) p.tool.visible = false; }
  function got(m) {
    if (m.off) return; if (m.who) { const was = who.get(you) ?? 0; who = new Map(m.who); const n = who.get(you) ?? 0; if (n > was && n < 6 && on) { toast(`${APPETITE[n][3]}. You just got bigger, and so did your mouth.`, "good"); sound.play("gem_collect", 0.4); } }
    if (m.all) { best = m.best ?? 0; reset(); st.left = m.all.left; st.back = m.all.back; for (const [i, L] of Object.entries(m.all.b)) for (const b of L) bitten(O[i], b); for (const i of m.all.gone) finish(O[i]); if (m.all.last && !m.all.back) { st.last = 1; wake(); } } if (m.mine) mine = m.mine; if (m.left !== undefined) st.left = m.left;
    if (m.bit) { const [i, b, id] = m.bit, o = O[i], at = V(b[0], b[1], b[2]).applyMatrix4(o.frame); bitten(o, b); serve(at, o.F, b[3], id); }
    if (m.ate !== undefined) { const o = O[m.ate], h = (o.lo.y + o.hi.y) / 2, w = max(o.hi.x, o.hi.z), c = { x: o.x, y: (o.live ? o.b.root.position.y : o.y) + h, z: o.z }; finish(o); bits.burst(c, [o.F[1], o.F[2], o.F[3], "#ffffff"], { n: min(120, round(20 + w * 12)), v: 3 + w, up: 3 + w * 0.6, s: 0.1 + w * 0.02, l: 1.1 }); sound.play("eat_gulp", 0.6, { at: c, far: 60, rate: 1.2 - min(0.5, w * 0.05) }); if (o.pts > 30 && m.bit?.[2] === you) toast(`You ate a whole ${o.name}.`, "good"); }
    if (m.yum !== undefined) { said(m.yum < 0 ? "Turf and sponge" : O[m.yum].F[0], m.cal); if (m.yum < 0) serve(V(me.x + sin(-me.yaw || 0), me.y + 0.4, me.z), ["", "#d98f3a", "#fff0d0", "#5a9a34"], 0.4, you); }
    if (m.last) { st.last = 1; banner("There goes the town", "Now eat the rest of the planet. It's at the crossroads", "legendary"); sound.play("stone_rumble", 0.8, { rate: 0.7 }); wake(); }
    if (m.won) { st.back = real() + m.won; banner("You ate a planet", "Another one goes in the oven in a minute", "legendary"); sound.play("vibraphone_level_complete", 0.7); } if (m.new) { banner("Fresh out of the oven", "Same town, all over again", "epic"); sound.play("oven_ding", 0.7); } show();
  }
  return {
    get on() { return on; }, /** Everything there and how much of it's left, for the bench. */ get things() { return O; }, eat, aim,
    on_(m) { if (m.t !== "cake") return false; if (!O) { if (m.all) early = []; early.push(m); } else got(m); return true; },
    /** How much quicker you get about when you're that size. */
    get speed() { return on ? 1 + (bigness() - 1) * 0.36 : 1; },
    around(add) { if (!on || !O || st.back || !["foot", "swim"].includes(me.mode)) return; const q = aim(); if (q) add(0.6, q.ground ? "Take a bite of the ground" : `Take a bite of the ${q.o.name}`, eat, "food"); },
    step(dt, t) {
      const here = me.dim === CRUMB; if (here !== on) here ? enter() : leave(); if (!on) return; lens(cam); const now = real(); for (const p of people.values()) { const n = who.get(p.id ?? (p.mine ? you : null)); if (n === undefined) continue; p.fat = n; p.big = n === 6 ? LAST[2] : APPETITE[n][2]; } const self = people.get(you); if (self) spoon(self); if (!O) return; let relay = false;
      for (const o of O) {
        if (o.swap > 0 && o.mesh && o.mesh.layers.mask !== 0) { if (--o.swap <= 0) relay = true; }
        if (o.live && !o.gone) { const q = strollAt(o.i, now, o.w ??= {}), x = P.x + q.u, y = planetHeight(x, q.v), r = o.b.root; o.yaw = o.yaw === undefined ? q.yaw : o.yaw + atan2(sin(q.yaw - o.yaw), cos(q.yaw - o.yaw)) * min(1, dt * 3); r.position.set(x, y, q.v); r.rotation.y = o.yaw; o.x = x; o.y = y; o.z = q.v; const d = hypot(x - me.x, q.v - me.z); r.visible = d < 170; if (d < 90) o.b.run(q.go > 0.05 ? (o.b.has("walk") ? "walk" : "jump") : "idle", dt, 0.7 + q.go * 0.3); o.frame.makeRotationY(o.yaw).setPosition(x, y, q.v); o.inv.copy(o.frame).invert(); if (o.un) { o.un.ckMat.value.copy(o.frame); o.un.ckInv.value.copy(o.inv); } if (d < 30 && random() < dt * 0.04) sound.play(CALL[o.k], 0.3, { at: { x, y, z: q.v }, far: 40, rate: 0.9 + random() * 0.2 }); }
        if (o.rise !== undefined && o.mesh && o.rise < 1) { o.rise = min(1, o.rise + dt / 2.4); const k = 1 - (1 - o.rise) ** 3; o.mesh.scale.setScalar(max(0.001, k)); if (random() < 0.5) bits.puff({ x: o.x + (random() - 0.5) * 14, y: o.y - R_CORE, z: o.z + (random() - 0.5) * 14 }, "#f0e0c0", { n: 2, v: 5, s: 1.8, a: 0.4 }); }
      } if (relay) lay();
      for (const c of crumbs) { c.t += dt / 0.3; const p = people.get(c.id), k = min(1, c.t); if (p) { const b = p.big ?? 1; c.m.position.lerpVectors(c.from, V(p.x, p.y + 1.45 * b, p.z), k * k); c.m.position.y += sin(k * PI) * 0.5 * b; } c.m.rotation.x += dt * 7; c.m.scale.setScalar(c.r * 0.55 * (1 - k * 0.55)); if (k >= 1) { c.m.removeFromParent(); c.m.material.dispose(); c.m.children[0].material.dispose(); c.done = true; } } crumbs = crumbs.filter(c => !c.done);
      if (sayT > 0 && (sayT -= dt) <= 0) yum.hidden = true; if (now - best_ > 1000) { best_ = now; if (st.back) show(); } void t; void best;
    }
  };
}
