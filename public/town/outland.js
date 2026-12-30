// The open country round every planet: miles of ground that joins up with itself, built a piece at a time as you get near it, with rocks, plants and things to find standing on it.
import * as T from "/activity/three-0.187-full.js";
import { addSolid, dropSolid } from "./solid.js";
import { model } from "./assetview.js";
import { FINDS, findsOf } from "./finds.js";
import { growth, skin } from "./farland.js";
import { FINE, FLORA_, HALF, ROUND, around_, layout, places, planetHeight, rng, sizeOf, spots, wideAt, wideTable } from "./planets.js";
const { min, max, abs, hypot, floor, PI, sin, sqrt } = Math, TAU = PI * 2, SIDE = 400, ROWS = ROUND / SIDE, CELLS = SIDE / FINE, V = (x, y, z) => new T.Vector3(x, y, z), ease = (a, b, v) => { const k = min(1, max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
import { assetOf } from "./assets.js";
/* the big packs are kept one meter tall, and say how big they really are */ const scale_ = k => assetOf(k)?.size ?? 1;
const ice = new T.Color("#e8f8ff");

/** The whole grid as a picture for the graphics card, which fills in as pieces are built. */
export function wideMap(P) { const n = ROUND / FINE, t = new T.DataTexture(wideTable(P), n, n, T.RedFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.unpackAlignment = 4; t.needsUpdate = true; return t; }

export function makeOutland(P, { phone, mat, shapeOf, far = null }) {
  const g = new T.Group(), { R } = sizeOf(P), H2 = far ?? wideMap(P), ground = skin(P), chunks = [], L = layout(P), KINDS = FLORA_(P), wet = P.sea ? P.sea + 0.4 : P.lava ? P.lava + 1.2 : P.ice ? P.ice + 0.3 : 0; let map = null, dead = false;
  /** One square of ground. st: how many grid steps to a tile. */
  function sheet(c, st) {
    const N = CELLS / st + 1, S = FINE * st, i0 = c.i * CELLS, j0 = c.j * CELLS, all = N * N + (N - 1) * 4, pos = new Float32Array(all * 3), nor = new Float32Array(all * 3), tint = new Float32Array(all * 4), glow = new Float32Array(all), id = [], drop = st > 1 ? 4 : 1.6, col = new T.Color();
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const k = b * N + a, i = i0 + a * st, j = j0 + b * st, u = i * FINE - HALF, v = j * FINE - HALF, y = wideAt(P, i, j), dx = (wideAt(P, i + st, j) - wideAt(P, i - st, j)) / (S * 2), dz = (wideAt(P, i, j + st) - wideAt(P, i, j - st)) / (S * 2), l = 1 / hypot(dx, 1, dz), in_ = abs(u) < R && abs(v) < R; pos[k * 3] = a * S - SIDE / 2; pos[k * 3 + 1] = in_ ? y - drop : y; pos[k * 3 + 2] = b * S - SIDE / 2; nor[k * 3] = -dx * l; nor[k * 3 + 1] = l; nor[k * 3 + 2] = -dz * l; if (P.ice) { const e = ease(P.ice + 1.6, P.ice, y); if (e > 0) { col.copy(ice); tint.set([col.r, col.g, col.b, e * 0.8], k * 4); } }
      if (a < N - 1 && b < N - 1 && !(u > -R + 0.1 && v > -R + 0.1 && u + S < R - 0.1 && v + S < R - 0.1)) id.push(k, k + N, k + 1, k + 1, k + N, k + N + 1); }
    // a curtain round the edge, so there's never a gap where a fine piece meets a rough one
    let q = N * N; const rim = []; for (let a = 0; a < N - 1; a++) rim.push(a); for (let b = 0; b < N - 1; b++) rim.push(b * N + N - 1); for (let a = N - 1; a > 0; a--) rim.push((N - 1) * N + a); for (let b = N - 1; b > 0; b--) rim.push(b * N); rim.forEach((k, n) => { for (let e = 0; e < 3; e++) { pos[(q + n) * 3 + e] = pos[k * 3 + e]; nor[(q + n) * 3 + e] = nor[k * 3 + e]; } pos[(q + n) * 3 + 1] -= 6 * st; tint.set(tint.subarray(k * 4, k * 4 + 4), (q + n) * 4); const m = (n + 1) % rim.length; id.push(k, rim[m], q + n, rim[m], q + m, q + n); });
    const o = new T.BufferGeometry(); for (const [n, arr, w] of [["position", pos, 3], ["normal", nor, 3], ["tint", tint, 4], ["glow", glow, 1]]) o.setAttribute(n, new T.BufferAttribute(arr, w)); o.setIndex(id); o.computeBoundingSphere(); const m = new T.Mesh(o, ground); m.receiveShadow = st === 1; m.renderOrder = st === 1 ? 0 : 1; g.add(m); return m;
  }
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < ROWS; i++) chunks.push({ i, j, u: (i + 0.5) * SIDE - HALF, v: (j + 0.5) * SIDE - HALF, inside: abs((i + 0.5) * SIDE - HALF) + SIDE / 2 < R && abs((j + 0.5) * SIDE - HALF) + SIDE / 2 < R, rough: null, fine: null, row: 0, sx: 0, sz: 0, d: 0 });
  // ----- what grows out there -----
  function plant(c) {
    const r = rng((P.seed ?? P.dim * 31) * 1009 + c.j * ROWS + c.i + 3), list = [], core = PI * sizeOf(P).edge ** 2, have = plant.n ??= L.items.reduce((m, o) => m.set(o[0], (m.get(o[0]) ?? 0) + 1), new Map()), S_ = spots(P).concat(places(P).filter(q => !q[3]).map(q => [q[0], q[1], 9])), wall = [], groves = Array.from({ length: 5 }, () => [c.u + (r() - 0.5) * SIDE, c.v + (r() - 0.5) * SIDE, 26 + r() * 34]);
    for (const [k, n] of have) { const F = KINDS[k]; if (!F || n < 6 || k === "hoard") continue; const [, a, b, , wide, tall, steep] = F, want = min(phone ? 55 : 170, n * SIDE * SIDE / core * (phone ? 0.45 : 0.95)), m = floor(want) + (r() < want % 1 ? 1 : 0); for (let i = 0; i < m; i++) { const G_ = i % 2 ? groves[floor(r() * 5)] : null, ga = r() * TAU, gd = G_ ? r() * G_[2] : 0, /* half of it stands about in clumps, the way things grow */ u = G_ ? G_[0] + sin(ga) * gd : c.u + (r() - 0.5) * SIDE, v = G_ ? G_[1] + sin(ga + PI / 2) * gd : c.v + (r() - 0.5) * SIDE, s = a + (b - a) * r() ** 1.6, turn = r() * TAU; if (max(abs(u), abs(v)) < R + 4 || S_.some(q => hypot(q[0] - u, q[1] - v) < (q[2] === 9 ? 33 : 24))) continue; const x = P.x + u, y = planetHeight(x, v); if (y < wet) continue; if (hypot(planetHeight(x + 1.5, v) - y, planetHeight(x, v + 1.5) - y) / 1.5 > steep * 1.1) continue; list.push([k, x, y, v, s, turn]); if (wide) { const w = wide * s * 0.82; wall.push({ t: 0, x0: x - w, x1: x + w, z0: v - w, z1: v + w, y0: y - 1, y1: y + tall * s }); } } }
    c.g = new T.Group(); g.add(c.g); c.grown = growth(P, list, c.g, phone, null, true); const by = new Map(), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color(); for (const o of c.grown.left) (by.get(o[0]) ?? by.set(o[0], []).get(o[0])).push(o);
    for (const [k, L_] of by) { const geo = shapeOf(k); if (!geo) continue; const m = new T.InstancedMesh(geo, c.grown.rocky(k) ?? mat, L_.length); m.position.x = P.x; L_.forEach(([, x, y, z, s, a], i) => { m.setMatrixAt(i, M.compose(V(x - P.x, y - 0.06 * s, z), q.setFromEuler(e.set(0, a, 0)), V(s, s, s))); const v = 0.86 + ((i * 37) % 10) * 0.028; m.setColorAt(i, col.setRGB(v, v, v)); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); c.g.add(m); }
    for (const o of wall) addSolid(o, o.x0, o.z0, o.x1, o.z1); c.wall = wall;
  }
  function clear(c) { c.grown?.end(); c.grown = null; for (const o of c.wall ?? []) dropSolid(o); c.wall = null; c.g?.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); c.g?.removeFromParent(); c.g = null; }
  // ----- things to find -----
  const finds = findsOf(P).map(f => ({ ...f, K: FINDS[f.k], g: null, on: null }));
  function put(f) { f.g = new T.Group(); f.on = f.K.at.map(([k, a, b, up, s, turn, tilt]) => { const m = model(k), x = f.x + a, z = f.z + b; m.g.position.set(x, planetHeight(x, z) + up, z); m.g.rotation.set(tilt, turn, tilt * 0.6, "YXZ"); m.g.scale.setScalar(s * scale_(k)); f.g.add(m.g); return m; }); const c = f.K.glow ?? "#ffe9a8"; f.beam = new T.Mesh(new T.CylinderGeometry(0.5, 2.6, 240, 18, 1, true).translate(0, 120, 0), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(1.4), transparent: true, opacity: 0.16, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); f.beam.position.set(f.x, f.y, f.z); f.g.add(f.beam); g.add(f.g);
    f.wall = f.K.at.filter(q => q[0].startsWith("@wport") || q[0] === "@ruins.shack").map(([k, a, b, , s]) => { const w = k === "@wport.hauler" ? 8 * s : k === "@wport.fighter" ? 3 : k === "@ruins.shack" ? 0 : k === "@wport.pod" ? 3 : 0.5; return w ? { t: 0, x0: f.x + a - w, x1: f.x + a + w, z0: f.z + b - w, z1: f.z + b + w, y0: f.y - 1, y1: f.y + w } : null; }).filter(Boolean); for (const o of f.wall) addSolid(o, o.x0, o.z0, o.x1, o.z1); }
  function lift(f) { for (const m of f.on) m.free(); for (const o of f.wall) dropSolid(o); f.beam.geometry.dispose(); f.beam.material.dispose(); f.g.removeFromParent(); f.g = null; }
  // ----- a map of the whole world, once the rough shape of it's known -----
  function chart() {
    const n = 200, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), im = x.createImageData(n, n), A = P.ground.map(q => new T.Color(q)), S = new T.Color(P.seaC ?? "#1e76c8"), lava = new T.Color("#ff6a2a"), k = CELLS / (SIDE / (ROUND / n)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const s = 4, a = floor(i * k / s) * s, b = floor(j * k / s) * s, y = wideAt(P, a, b), dx = wideAt(P, a + s, b) - y, dz = wideAt(P, a, b + s) - y, sh = max(0.45, min(1.45, 1 - (dx + dz) * 0.03)), q = P.sea && y < P.sea ? S : P.lava && y < P.lava ? lava : hypot(dx, dz) > 26 ? A[1] : A[0], z = (j * n + i) * 4, m = q === S || q === lava ? 1 : sh; im.data[z] = min(255, sqrt(q.r) * 255 * m); im.data[z + 1] = min(255, sqrt(q.g) * 255 * m); im.data[z + 2] = min(255, sqrt(q.b) * 255 * m); im.data[z + 3] = 255; } x.putImageData(im, 0, 0); return c;
  }
  const NEAR = phone ? 430 : 640, GROW = phone ? 300 : 460; let ready = 0;
  return {
    g, H2, finds, get map() { return map; }, get ready() { return ready / chunks.length; },
    /** Keeps up with wherever you are. has: which finds you've already been to. */
    step(x, z, has, dt, t) {
      if (dead) return; const u = x - P.x, end = performance.now() + (map ? (phone ? 2.5 : 4) : 9); let want = null, wd = 1e9, rough = null, rd = 1e9;
      for (const c of chunks) { c.sx = Math.round((u - c.u) / ROUND) * ROUND; c.sz = Math.round((z - c.v) / ROUND) * ROUND; c.d = hypot(c.u + c.sx - u, c.v + c.sz - z); const m = c.fine ?? c.rough; if (m) m.position.set(P.x + c.u + c.sx, 0, c.v + c.sz); if (c.g) { c.g.position.set(c.sx, 0, c.sz); c.grown.step(x - c.sx, z - c.sz); if (c.d > GROW + 260) clear(c); }
        if (c.inside) continue; if (!c.rough && c.d < rd) { rd = c.d; rough = c; } if (!c.fine && c.d < NEAR + 200 && c.d < wd) { wd = c.d; want = c; } if (c.fine && c.d > NEAR + 560) { c.fine.geometry.dispose(); c.fine.removeFromParent(); c.fine = null; c.row = 0; c.rough.visible = true; } }
      while (rough && performance.now() < end) { rough.rough = sheet(rough, 4); ready++; rough.rough.position.set(P.x + rough.u + rough.sx, 0, rough.v + rough.sz); rough = null; rd = 1e9; for (const c of chunks) if (!c.rough && !c.inside && c.d < rd) { rd = c.d; rough = c; } }
      if (rough) return; if (!map) { map = chart(); return; }
      if (want) { const i0 = want.i * CELLS - 1, j0 = want.j * CELLS - 1; while (want.row <= CELLS + 2 && performance.now() < end) { for (let a = 0; a <= CELLS + 2; a++) wideAt(P, i0 + a, j0 + want.row); want.row++; } if (want.row > CELLS + 2 && performance.now() < end) { want.fine = sheet(want, 1); want.fine.position.set(P.x + want.u + want.sx, 0, want.v + want.sz); want.rough.visible = false; H2.needsUpdate = true; } }
      else for (const c of chunks) if (!c.g && c.d < GROW && max(abs(c.u), abs(c.v)) + SIDE / 2 > R) { plant(c); break; }
      for (const f of finds) { const d = hypot(around_(f.x - x), around_(f.z - z)); if (d < 900 && !f.g && f.K) put(f); else if (d > 1100 && f.g) lift(f); if (!f.g) continue; f.g.position.set(Math.round((u - (f.x - P.x)) / ROUND) * ROUND, 0, Math.round((z - f.z) / ROUND) * ROUND); f.beam.visible = !has?.includes(f.i); f.beam.material.opacity = (0.13 + sin(t * 1.7 + f.i) * 0.04) * (0.12 + 0.88 * ease(16, 90, d)); if (d < 300) for (const m of f.on) m.step(dt); }
    },
    /** You've gone somewhere else: lets go of everything but the rough shape, so it doesn't pile up. */
    rest() { for (const c of chunks) { clear(c); if (c.fine) { c.fine.geometry.dispose(); c.fine.removeFromParent(); c.fine = null; c.row = 0; c.rough.visible = true; } } for (const f of finds) if (f.g) lift(f); },
    free() { dead = true; for (const c of chunks) { clear(c); c.fine?.geometry.dispose(); c.rough?.geometry.dispose(); } for (const f of finds) if (f.g) lift(f); H2.dispose(); ground.dispose(); g.removeFromParent(); }
  };
}
