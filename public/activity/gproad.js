// Desk Derby GP: draws a circuit from gpcourse.js, with everything standing on it and round it.
import * as T from "./three-0.187-full.js";
import * as art from "./derbyart.js";
import { LOOK, PROPS, canvasTex, chev, rng } from "./derbyworld.js";
import { HALF, WALL } from "./gpcourse.js";

const W0 = 2024 / 2048, CAP = 90, EDGE = WALL + 0.25; // W0 is the plain white corner of the picture every model shares
export function buildRoad(scene, G, ground) {
  const L = LOOK[G.look], sky = G.air, rain = G.id === "sky", root = new T.Group(), own = [], mine = x => { own.push(x); return x; }, n = G.n, st = G.step; scene.add(root);
  const mesh = (g, m, cast = false, recv = true) => { const q = new T.Mesh(mine(g), m); q.castShadow = cast; q.receiveShadow = recv; root.add(q); return q; };
  const spot = (k, d, up = 0) => { const q = ((k % n) + n) % n; return [G.x[q] - G.tz[q] * d, G.y[q] + G.bank[q] * d + up, G.z[q] + G.tx[q] * d]; };
  const open = k => G.edge(((k % n) + n) % n * st);
  // collects corners into one shape; color and shine come along with each corner
  function shape() { const P = [], Q = [], V = [], C = [], O = [], S = [], I = []; return { P, I, add(p, no, uv, c, o, sh = 1) { P.push(...p); Q.push(...no); V.push(...uv); C.push(...c); O.push(...o); S.push(sh); return P.length / 3 - 1; }, done(simple) { const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute("position", f(P, 3)); g.setAttribute("normal", f(Q, 3)); g.setAttribute("uv", f(V, 2)); if (simple) g.setAttribute("shade", f(S, 1)); else { g.setAttribute("tint", new T.BufferAttribute(new Uint8Array(C), 4, true)); g.setAttribute("orm", new T.BufferAttribute(new Uint8Array(O), 4, true)); } g.setIndex(I); g.computeBoundingSphere(); return g; } }; }
  const rgb = h => { const c = new T.Color(h).convertLinearToSRGB(); return [c.r * 255, c.g * 255, c.b * 255]; }, vx = new T.Vector3(), vz = new T.Vector3();
  const NO = [0, 0, 0, 0];
  const upAt = (k, tilt = 0) => { const q = ((k % n) + n) % n, dy = (G.y[(q + 1) % n] - G.y[(q - 1 + n) % n]) / (2 * st); vx.set(-G.tz[q], G.bank[q] + tilt, G.tx[q]); vz.set(G.tx[q], dy, G.tz[q]); vx.cross(vz).normalize(); return [vx.x, vx.y, vx.z]; };
  /** a strip along the road from d0 to d1, for steps a to b */
  function strip(a, b, d0, d1, nx, up0, up1, uv, look, mat, { shade = null, cast = false, skip = null, under = false } = {}) {
    const s = shape(); for (let k = a; k <= b; k++) { const no = upAt(k, (up1 - up0) / (d1 - d0)); if (under) no.forEach((v, i) => { no[i] = -v; }); for (let i = 0; i <= nx; i++) { const t = i / nx, d = d0 + (d1 - d0) * t; s.add(spot(k, d, up0 + (up1 - up0) * t), no, uv(d, k * st), look ? look(d, k) : NO, look ? [110, 0, 0, 0] : NO, shade ? shade(d) : 1); if (i < nx && k < b && !skip?.(k)) { const e = (k - a) * (nx + 1) + i, f = e + 1, g = e + nx + 1, h = g + 1; under ? s.I.push(e, g, f, f, g, h) : s.I.push(e, f, g, f, h, g); } } }
    return mesh(s.done(!look), mat, cast);
  }
  const white = () => [W0, W0], laps = Math.max(1, Math.round(G.len / (G.i ? HALF * 2 : HALF * 4)));
  const lane = strip(0, n, -HALF, HALF, 14, 0, 0, rain ? (d, s) => [(d + HALF) / (HALF * 2), s / G.len * Math.round(G.len / (HALF * 2))] : (d, s) => [(d + HALF) / (HALF * 2), -s / G.len * laps], null, ground.lane, { shade: d => 1 - 0.3 * Math.exp(-(HALF - Math.abs(d)) / 0.4) });
  // striped curbs, then the side of the deck and its underside
  const red = rgb(L.trim[0]), thick = sky ? 0.55 : 1.3; let k0 = rain ? [26, 24, 52] : sky ? [214, 204, 184] : [46, 48, 62];
  for (const sd of [-1, 1]) {
    const a = sd * HALF, b = sd * EDGE; strip(0, n, Math.min(a, b), Math.max(a, b), 1, sd < 0 ? 0.16 : 0.02, sd < 0 ? 0.02 : 0.16, white, (d, k) => (Math.floor(k * st / 2.2) % 2 ? [246, 244, 238, 240] : [...red, 240]), art.toy());
    const s = shape(), r = shape(); for (let k = 0; k <= n; k++) {
      const q = k % n, N = [-G.tz[q] * sd, 0, G.tx[q] * sd], top = spot(k, b, 0.16), bot = [top[0], sky ? top[1] - thick : Math.max(-0.3, top[1] - thick), top[2]], e = s.P.length / 3; s.add(top, N, [W0, W0], [...k0, 230], [90, 60, 0, 0]); s.add(bot, N, [W0, W0], [...k0.map(v => v * 0.5), 170], [120, 0, 0, 0]);
      if (k < n) sd > 0 ? s.I.push(e, e + 1, e + 2, e + 1, e + 3, e + 2) : s.I.push(e, e + 2, e + 1, e + 1, e + 2, e + 3);
      // the rail: a dark band you can see over
      const f = r.P.length / 3, I = [-N[0], 0, -N[2]]; for (const y of [0.45, 1.0]) r.add(spot(k, b, y), I, [W0, W0], [40, 42, 60, 240], [70, 110, 0, 0]); if (k < n && !open(k) && !open(k + 1)) r.I.push(f, f + 1, f + 2, f + 1, f + 3, f + 2, f, f + 2, f + 1, f + 1, f + 2, f + 3);
    }
    mesh(s.done(), art.toy(), true); mesh(r.done(), art.toy(), true); glowLine(sd);
  }
  strip(0, n, -EDGE, EDGE, 1, -thick + 0.16, -thick + 0.16, white, () => [30, 30, 44, 160], art.toy(), { under: true, skip: k => !sky && G.y[k % n] < 1.6 });
  /** a glowing round cord through some points */
  function tube(pts, r, color, glow = 200) {
    const s = shape(), N = 6; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, rx = -(b[2] - a[2]) / l, rz = (b[0] - a[0]) / l, c = rgb(typeof color === "function" ? color(i) : color); for (let j = 0; j < N; j++) { const t = j / N * 6.2832, u = Math.cos(t), v = Math.sin(t), e = i * N + j, f = i * N + (j + 1) % N; s.add([p[0] + rx * u * r, p[1] + v * r, p[2] + rz * u * r], [rx * u, v, rz * u], [W0, W0], [...c, 255], [90, 0, glow, 0]); if (i < pts.length - 1) s.I.push(e, e + N, f, f, e + N, f + N); } });
    return mesh(s.done(), art.toy(), false, false);
  }
  function glowLine(sd) {
    const cols = L.trim.map(c => new T.Color(c)), c = new T.Color(), at = k => { const q = (k * st / 50) % 1 * cols.length, i = Math.floor(q); return "#" + c.copy(cols[i % cols.length]).lerp(cols[(i + 1) % cols.length], q % 1).getHexString(); };
    let run = [], from = 0; const flush = () => { if (run.length > 1) { const f = from; tube(run, 0.09, i => at((f + i * 2) % n)); } run = []; };
    for (let k = 0; k <= n; k += 2) { const o = open(k), y = o ? 0.2 : 1.08; if (run.length && open(k - 2) !== o) flush(); if (!run.length) from = k; run.push(spot(k, sd * EDGE, y)); } flush();
  }
  // posts under the rail, and legs under anything high up
  const cyl = mine(new T.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0)), steel = mine(art.plain(new T.MeshStandardMaterial({ color: 0x3a3d4c, roughness: 0.35, metalness: 0.7 }), "post")), o3 = new T.Object3D(), posts = [];
  for (let k = 0; k < n; k += 5) for (const sd of [-1, 1]) if (!open(k)) posts.push([...spot(k, sd * EDGE, 0.1), 0.07, 0.9]);
  if (!sky) for (let k = 0; k < n; k += 14) if (G.y[k] > 2) for (const sd of [-1, 1]) { const p = spot(k, sd * 5.4), low = G.x.findIndex((x, q) => Math.min(Math.abs(q - k), n - Math.abs(q - k)) > 30 && Math.hypot(x - p[0], G.z[q] - p[2]) < WALL + 1.4) >= 0; if (!low) posts.push([p[0], -0.2, p[2], 0.42, p[1] - 0.6]); }
  const pm = mine(new T.InstancedMesh(cyl, steel, posts.length)); posts.forEach(([x, y, z, r, h], i) => { o3.position.set(x, y, z); o3.rotation.set(0, 0, 0); o3.scale.set(r, h, r); o3.updateMatrix(); pm.setMatrixAt(i, o3.matrix); }); pm.castShadow = pm.receiveShadow = true; pm.frustumCulled = false; root.add(pm);
  // the desk, rug, shelf or board underneath it all
  if (ground.side) { const g = new T.PlaneGeometry(1400, 1400, 1, 1).rotateX(-Math.PI / 2), uv = g.attributes.uv, p = g.attributes.position, m = G.i ? 12 : 15, mm = G.i ? 12 : 22; for (let i = 0; i < 4; i++) uv.setXY(i, p.getX(i) / m, p.getZ(i) / mm); g.setAttribute("shade", new T.BufferAttribute(new Float32Array(4).fill(1), 1)); g.translate(0, sky ? -16 : -0.12, 0); mesh(g, ground.side); }
  // ---- pads, ramps, the start line ----
  const padT = mine(chev("#04110e", "#46ffd0")), padM = mine(art.plain(new T.MeshStandardMaterial({ map: padT, emissive: 0xffffff, emissiveMap: padT, emissiveIntensity: 2.6, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -2 }), "pad"));
  const rampT = mine(chev(L.ramp[0], L.ramp[1])), rampM = mine(art.plain(new T.MeshPhysicalMaterial({ map: rampT, emissive: 0xffffff, emissiveMap: rampT, emissiveIntensity: 0.4, roughness: 0.4, clearcoat: 0.6, side: T.DoubleSide }), "ramp")), sideM = mine(art.plain(new T.MeshStandardMaterial({ color: 0x1a1c24, roughness: 0.5, side: T.DoubleSide }), "rs"));
  const checkM = mine(art.plain(new T.MeshStandardMaterial({ map: mine(canvasTex(512, 64, g => { for (let x = 0; x < 32; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? "#0c0e14" : "#ffffff"; g.fillRect(x * 16, y * 16, 16, 16); } }, false)), roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -3 }), "chk"));
  const lay = (s0, s1, d, w, mat, up, nx = 4, ns = 8, cast = false) => { const g = new T.PlaneGeometry(w, s1 - s0, nx, ns), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const dd = d + p.getX(i), s = (s0 + s1) / 2 + p.getY(i), [x, z] = G.at(s, dd); p.setXYZ(i, x, G.road(s, dd) + up(s, dd), z); } g.computeVertexNormals(); return mesh(g, mat, cast); };
  const at3 = (s, d, up = 0) => { const [x, z] = G.at(s, d); return [x, G.road(s, d) + up, z]; };
  lay(-0.9, 0.9, 0, HALF * 2, checkM, () => 0.03, 14, 2);
  for (const q of G.pads) { lay(q.s0, q.s1, q.d, q.w, padM, () => 0.05); for (const sd of [-1, 1]) tube([0, 1, 2, 3, 4, 5].map(i => at3(q.s0 + i, q.d + sd * q.w / 2, 0.06)), 0.07, "#46ffd0", 230); }
  for (const q of G.ramps) {
    const ln = q.s1 - q.s0, rise = s => q.h * Math.max(0, (s - q.s0) / ln) ** 1.35 + 0.04; lay(q.s0, q.s1, q.d, q.w, rampM, rise, 4, 12, true); const v = [], quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (const sd of [-1, 1]) { const d = q.d + sd * q.w / 2, line = []; for (let i = 0; i <= 12; i++) { const a = q.s0 + ln * i / 12, b = q.s0 + ln * (i + 1) / 12; line.push(at3(a, d, rise(a))); if (i < 12) quad(at3(a, d, -0.1), at3(b, d, -0.1), at3(b, d, rise(b)), at3(a, d, rise(a))); } tube(line, 0.09, L.ramp[1], 180); }
    quad(at3(q.s1, q.d - q.w / 2, -0.1), at3(q.s1, q.d + q.w / 2, -0.1), at3(q.s1, q.d + q.w / 2, rise(q.s1)), at3(q.s1, q.d - q.w / 2, rise(q.s1))); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); mesh(g, sideM, true);
  }
  { const g = new T.Mesh(art.geo("gantry"), art.toy()), [x, z] = G.at(1.5, 0); g.position.set(x, G.road(1.5, 0) - 0.3, z); g.rotation.y = -G.way(1.5) + Math.PI; g.castShadow = true; root.add(g); }
  // arrows on the outside of the sharper corners
  const arrow = mine(canvasTex(128, 128, g => { g.fillStyle = "#0b0d16"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#ffffff"; g.lineWidth = 22; g.lineJoin = "round"; g.beginPath(); g.moveTo(44, 26); g.lineTo(84, 64); g.lineTo(44, 102); g.stroke(); }, false)), arrowM = mine(art.plain(new T.MeshStandardMaterial({ map: arrow, emissive: new T.Color(L.trim[0]), emissiveMap: arrow, emissiveIntensity: 2.2, roughness: 0.4, side: T.DoubleSide }), "arrow")), boards = [];
  for (let k = 0; k < n; k += 7) { const c = G.curv[k]; if (Math.abs(c) < 0.024) continue; const sd = -Math.sign(c), p = spot(k, sd * (EDGE + 1.1), 1.7); boards.push([p, Math.atan2(G.tz[k] * sd - G.tx[k] * 0.8, -G.tx[k] * sd - G.tz[k] * 0.8), c < 0]); }
  if (boards.length) { const bm = mine(new T.InstancedMesh(mine(new T.PlaneGeometry(2.3, 2.3)), arrowM, boards.length)); boards.forEach(([p, ry, left], i) => { o3.position.set(...p); o3.rotation.set(0, ry, left ? Math.PI : 0); o3.scale.setScalar(1); o3.updateMatrix(); bm.setMatrixAt(i, o3.matrix); }); bm.frustumCulled = false; root.add(bm); }
  // ---- things: one instanced mesh of each kind, filled with whatever is near ----
  const kinds = new Map(), dummy = new T.Object3D(); dummy.rotation.order = "YXZ";
  function kind(id) { let k = kinds.get(id); if (!k) { k = { n: 0, m: [0, 1].map(g => { const ge = art.geo(id, g); if (!ge) return null; const m = new T.InstancedMesh(ge, g ? art.glass() : art.toy(), CAP); m.frustumCulled = false; m.castShadow = !g; m.receiveShadow = !g; if (g) m.renderOrder = 2; root.add(m); return m; }) }; kinds.set(id, k); } return k; }
  const put = (id, x, y, z, ry = 0, sc = 1, rx = 0, rz = 0) => { const k = kind(id); if (k.n >= CAP) return; dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.setScalar(sc); dummy.updateMatrix(); for (const m of k.m) m?.setMatrixAt(k.n, dummy.matrix); k.n++; };
  const blobM = mine(art.plain(new T.MeshStandardMaterial({ color: 0, roughness: 1, envMapIntensity: 0, transparent: true, opacity: sky ? 0.5 : 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, alphaMap: mine(canvasTex(128, 128, g => { const b = g.createRadialGradient(64, 64, 14, 64, 64, 63); b.addColorStop(0, "#c8c8c8"); b.addColorStop(0.45, "#6a6a6a"); b.addColorStop(1, "#000000"); g.fillStyle = b; g.fillRect(0, 0, 128, 128); }, false)) }), "blob"));
  const blobs = mine(new T.InstancedMesh(mine(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)), blobM, 120)); blobs.frustumCulled = false; root.add(blobs); let nb = 0;
  /** a soft shadow under something */
  const under = (x, y, z, r, s = null) => { if (nb >= 120) return; dummy.position.set(x, y + 0.05, z); dummy.rotation.set(s === null ? 0 : Math.atan2(G.mix(G.y, s + 1) - G.mix(G.y, s - 1), 2), s === null ? 0 : -G.way(s), s === null ? 0 : Math.atan(G.mix(G.bank, s))); dummy.scale.set(r * 1.6, 1, r * 1.6); dummy.updateMatrix(); blobs.setMatrixAt(nb++, dummy.matrix); };
  for (const t of G.things) { const [x, z] = G.at(t.s, t.d); Object.assign(t, { x, z, y: G.ground(t.s, t.d), ry: t.s * 7.13 % 6.28 }, t.type === "coin" ? {} : { r: PROPS[t.type].r, h: PROPS[t.type].h, colors: PROPS[t.type].colors, spin: PROPS[t.type].spin }); }
  for (const b of G.boxes) { const [x, z] = G.at(b.s, b.d); Object.assign(b, { x, z, y: G.road(b.s, b.d) + 1.35 }); }
  // the scenery: the same things, but enormous, wherever there's room beside the road
  const r = rng(900 + G.i * 17), big = [], clear = (x, z, m) => { for (let k = 0; k < n; k += 3) if ((G.x[k] - x) ** 2 + (G.z[k] - z) ** 2 < m * m) return false; return big.every(b => (b.x - x) ** 2 + (b.z - z) ** 2 > (b.r + 3) ** 2); };
  for (let i = 0; i < 500 && big.length < (sky ? 60 : 84); i++) { const k = Math.floor(r() * n), sd = r() < 0.5 ? -1 : 1, d = sd * (15 + r() * r() * (sky ? 50 : 34)), id = L.side[Math.floor(r() * L.side.length)], sc = 2.2 + r() * 2.8, x = G.x[k] - G.tz[k] * d, z = G.z[k] + G.tx[k] * d, w = (PROPS[id]?.r ?? 1) * sc; if (clear(x, z, WALL + 2 + w)) big.push({ id, x, z, y: sky ? G.y[k] + (r() - 0.45) * 26 : -0.16, ry: r() * 6.3, sc, r: w, tx: r() * 6, sp: (r() - 0.5) * 0.5 }); }
  for (let i = 0; i < 5; i++) { const s = (0.08 + i * 0.19) * G.len, k = Math.round(s / st) % n; for (const sd of [1, -1]) { const d = sd * 13.5, x = G.x[k] - G.tz[k] * d, z = G.z[k] + G.tx[k] * d; if (!sky && clear(x, z, 12)) { big.push({ id: "sign" + i, x, z, y: -0.14, ry: -G.way(s) - sd * 0.55, sc: 1.25 + G.y[k] * 0.12, r: 2, sign: true }); break; } } }
  const seen = (x, z, c, far) => { const dx = x - c.x, dz = z - c.z, q = dx * dx + dz * dz; return q < 900 || (q < far * far && dx * c.fx + dz * c.fz > -6); };
  return {
    G, put, under, lane,
    /** c: where the camera is and which way it looks */
    begin(c, t) {
      padT.offset.y = 1 - (t * 1.6 % 1); for (const k of kinds.values()) k.n = 0; nb = 0;
      for (const b of big) if (seen(b.x, b.z, c, 210)) { if (sky) put(b.id, b.x, b.y + Math.sin(t * 0.5 + b.tx) * 1.2, b.z, b.ry + t * b.sp, b.sc, b.tx + t * b.sp * 0.7, 0); else { put(b.id, b.x, b.y, b.z, b.ry, b.sc); if (!b.sign) under(b.x, -0.1, b.z, b.r); } }
      for (const o of G.things) { if (o.gone || !seen(o.x, o.z, c, 130)) continue; if (o.type === "coin") put("coin", o.x, o.y + 0.85, o.z, t * 3 + o.s * 0.3); else { put(o.type, o.x, o.y - 0.02, o.z, o.spin ? t * 7 : o.ry); under(o.x, o.y, o.z, o.r, o.s); } }
      for (const b of G.boxes) { if (b.back && t < b.back) continue; if (!seen(b.x, b.z, c, 150)) continue; const k = b.back ? Math.min(1, (t - b.back) * 3) : 1; put("ibox", b.x, b.y + Math.sin(t * 2 + b.d) * 0.12, b.z, t * 1.1 + b.d, 0.8 * k, 0.1, 0.07); }
    },
    end() { for (const k of kinds.values()) for (const m of k.m) if (m) { m.count = k.n; m.visible = k.n > 0; m.instanceMatrix.needsUpdate = true; } blobs.count = nb; blobs.instanceMatrix.needsUpdate = true; },
    reset() { for (const o of G.things) o.gone = 0; for (const b of G.boxes) b.back = 0; },
    destroy() { scene.remove(root); for (const k of kinds.values()) for (const m of k.m) m?.dispose(); for (const x of own) x.dispose(); kinds.clear(); }
  };
}
