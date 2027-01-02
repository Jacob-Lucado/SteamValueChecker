// Everything people put on their homesteads, from sofas to whole roofs: showing it, bumping into it, sitting on it, and doors that open as you walk up.
import * as T from "/activity/three-0.187-full.js";
import { geo, loadSet } from "/activity/stickart.js";
import { homeAt, I, homeSide, odd } from "./land.js";
import { stuff, glass } from "./stuff.js";
import { addBuilding, dropSolid } from "./solid.js";
import { packOf } from "./kits.js";
import { leafOf, isFloor, isWall, LIFT, STORY } from "./homekit.js";
import { lin, mow } from "./ground.js";
const { hypot, PI, sin, cos, min, max, abs, floor, round } = Math, SMALL = { stool: 0.3, gamechair: 0.34, campfire: 0, glowshroom: 0.3, crystal: 0.6, drums: 0.8, plantpot: 0.25, scarecrow: 0.2 }, Y = new T.Vector3(0, 1, 0), ONE = new T.Vector3(1, 1, 1);
export const LIGHT = { campfire: [0.8, "#ff8a3a", 1], lantern: [1.5, "#ffc46a"], torchpost: [1.9, "#ff9a4a", 1], floorlamp: [1.4, "#ffd9a0"], lamp: [3.4, "#ffcf8a"], lampneon: [5.4, "#bfe4ff"], glowshroom: [1, "#6fffe0"], crystal: [1.6, "#c8a0ff"], jukebox: [1.2, "#ff9ade"], hh_lamp_a: [1.5, "#ffd9a0"], hh_lamp_b: [1.5, "#ffd9a0"], hh_lamp_c: [0.4, "#ffd9a0"], hh_ceiling_light: [2.5, "#ffe6bd"], hh_wall_light: [1.8, "#ffe6bd"], gy_lightpost_single: [2.2, "#ffb45a"], gy_lightpost_double: [2.2, "#ffb45a"], gy_lightpost_all: [2.2, "#ffb45a"], gy_lantern_candle: [0.5, "#ffb45a", 1], gy_pumpkin_carved: [0.4, "#ff9a3a", 1], sv_campfire_pit: [0.6, "#ff8a3a", 1] };
export const keyOf = q => `${q[0]}|${q[1]}|${q[2]}|${q[3]}|${q[4]}`;
/** Fetches the packs a list of pieces comes from, if they aren't here yet. Gives null when they all are. */
export function need(models) { const P = new Set(); for (const k of models) { const p = packOf(k); if (p && !geo(k)) P.add(p); } return P.size ? Promise.all([...P].map(p => loadSet(`kit${p}`))) : null; }
/** How high the water stands in a pool, and how high its sides are. */
export const POOL = 0.9, RIM = 1.05; const WATER = new T.MeshPhysicalMaterial({ color: "#3cc8f2", transparent: true, opacity: 0.58, roughness: 0.06, clearcoat: 1, depthWrite: false }), SHEET = new T.BoxGeometry(2, 0.03, 2), SIDE = new T.Vector3(1, RIM / 0.3, 1); let pools = () => [];
/** The top of the water when this spot is in somebody's pool, or null. */
export function poolAt(x, y, z) { for (const o of pools(x, z)) if (abs(o.x - x) <= 1 && abs(o.z - z) <= 1 && y > o.y - 0.5 && y < o.y + POOL + 0.4) return o.y + POOL; return null; }
export function makeDecor({ scene, places, walls, me, H, pads, sound }) {
  const mat = stuff(), gm = glass(), rooms = new Map(), late = new Set(), M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), boxOf = k => (k === "hb_m_pool_edge" ? { b: [[-1, 0, -0.2, 1, RIM, 0.2]], r: [] } : null) ?? walls[k] ?? (SMALL[k] ? { b: [[-SMALL[k], 0, -SMALL[k], SMALL[k], 0.9, SMALL[k]]], r: [] } : null);
  const cut = (L, o) => { const i = L.indexOf(o); if (i >= 0) L.splice(i, 1); };
  function room(slot) { let R = rooms.get(slot); if (R) return R; const [ox, oz, oy] = homeAt(slot), g = new T.Group(); scene.add(g); R = { slot, g, ox, oy, oz, x: ox + I.homeSize / 2, z: oz + I.homeSize / 2, at: new Map(), sets: new Map(), stale: new Set(), doors: [], mown: new Set(), lamps: [], shown: true, get list() { return [...this.at.values()].map(e => e.it); } }; rooms.set(slot, R); return R; }
  function put(R, it) {
    const [k, x, y, z, q, c] = it, key = keyOf(it); if (R.at.has(key)) return; const o = { k, x: R.ox + x, y: R.oy + y, z: R.oz + z, q, c: c ?? "#ffffff", s: 1 }, e = { it, o, solid: [], bulb: null, pad: false, door: null }, w = boxOf(k); R.at.set(key, e); R.stale.add(k); places.use.push(o); if (w) e.solid = addBuilding(w, o.x, o.y, o.z, q);
    if (LIGHT[k]) { const [h, col, fire] = LIGHT[k]; e.bulb = { x: o.x, y: o.y + h, z: o.z, c: lin(col), fire: Boolean(fire), low: false, in: /^hh_/.test(k) }; places.bulbs.push(e.bulb); } if (k === "launchpad") { e.pad = true; pads.push(o); }
    const leaf = leafOf(k); if (leaf) { const a = q * PI / 2, dx = leaf[1]; e.door = { k: leaf[0], x: o.x + dx * cos(a), y: o.y, z: o.z - dx * sin(a), cx: o.x, cz: o.z, a, open: 0, c: k === "hb_m_door" ? "#3b4257" : "#ffffff" }; R.doors.push(e.door); R.stale.add(leaf[0]); }
  }
  function take(R, key) { const e = R.at.get(key); if (!e) return; R.at.delete(key); R.stale.add(e.it[0]); cut(places.use, e.o); e.solid.forEach(dropSolid); if (e.bulb) cut(places.bulbs, e.bulb); if (e.pad) cut(pads, e.o); if (e.door) { cut(R.doors, e.door); R.stale.add(e.door.k); } }
  /** Grass stays out from under floors, and every room with a floor and some walls gets a soft light of its own. */
  function settle(R) {
    const low = [...R.at.values()].filter(e => isFloor(e.it[0]) && e.it[2] < 1), want = new Set(low.flatMap(e => { const x = floor(R.ox + e.it[1]), z = floor(R.oz + e.it[3]); return [-2, -1, 0, 1].flatMap(a => [-2, -1, 0, 1].map(b => `${x + a},${z + b}`)); })), P_ = k => k.split(",").map(Number); const add = [...want].filter(k => !R.mown.has(k)), off = [...R.mown].filter(k => !want.has(k)); if (off.length) mow(off.map(P_), false); if (add.length || off.length) mow([...want].map(P_), true); R.mown = want;
    for (const b of R.lamps) cut(places.bulbs, b); R.lamps = []; const by = {}; for (const e of R.at.values()) { const l = round((e.it[2] - LIFT) / STORY); if (l < 0 || l > 5) continue; const q = (by[l] ??= { x: 0, z: 0, n: 0, w: 0 }); if (isFloor(e.it[0]) && !/pool|roof/.test(e.it[0])) { q.x += e.it[1]; q.z += e.it[3]; q.n++; } else if (isWall(e.it[0])) q.w++; }
    for (const [l, q] of Object.entries(by)) if (q.n >= 4 && q.w >= 6) { const wide = q.n > 14 ? [-2.6, 2.6] : [0]; for (const a of wide) { const o = { x: R.ox + q.x / q.n + a, y: R.oy + LIFT + l * STORY + 2.3, z: R.oz + q.z / q.n, c: lin("#ffe2b8"), fire: false, low: false, in: true }; R.lamps.push(o); places.bulbs.push(o); } }
  }
  /** Builds the pictures again for whatever changed. */
  function draw(R) {
    if (!R.stale.size) return; settle(R); const wait = need(R.stale); if (wait) { if (!R.wait) { R.wait = true; wait.then(() => { R.wait = false; draw(R); }).catch(() => { R.wait = false; }); } return; }
    for (const k of R.stale) {
      for (const m of R.sets.get(k) ?? []) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); } R.sets.delete(k); if (k === "hb_m_pool") R.pools = null; const doors = R.doors.filter(d => d.k === k), L = doors.length ? doors : [...R.at.values()].filter(e => e.it[0] === k).map(e => e.o); if (!L.length) continue; const out = [];
      for (const part of [0, 1]) { const g = geo(k, part); if (!g) continue; const im = new T.InstancedMesh(g.clone(), part ? gm : mat, L.length), pc = new Float32Array(L.length * 3); L.forEach((o, i) => { im.setMatrixAt(i, M.compose(P.set(o.x, o.y, o.z), Q.setFromAxisAngle(Y, doors.length ? o.a + o.open * 1.75 : o.q * PI / 2), k === "hb_m_pool_edge" ? SIDE : ONE)); const c = lin(o.c); pc.set([c.r, c.g, c.b], i * 3); }); im.geometry.setAttribute("iPaint", new T.InstancedBufferAttribute(pc, 3)); im.castShadow = !part; im.receiveShadow = true; if (part) im.renderOrder = 3; im.computeBoundingSphere(); im.userData.small = /^h[hs]_|^fd_/.test(k); R.g.add(im); out.push(im); } if (k === "hb_m_pool") { R.pools = L; const im = new T.InstancedMesh(SHEET.clone(), WATER, L.length); L.forEach((o, i) => im.setMatrixAt(i, M.makeTranslation(o.x, o.y + POOL, o.z))); im.renderOrder = 4; im.computeBoundingSphere(); R.g.add(im); out.push(im); } R.sets.set(k, out); if (doors.length) doors.forEach((d, i) => { d.i = i; });
    } R.stale.clear();
  }
  const api = { moved: true }, show = (slot, list) => { const R = room(slot), want = new Set((list ?? []).map(keyOf)); for (const k of [...R.at.keys()]) if (!want.has(k)) take(R, k); for (const it of list ?? []) put(R, it); late.add(R); api.moved = true; };
  const change = (slot, add, del) => { const R = room(slot); for (const k of del ?? []) take(R, k); for (const it of add ?? []) put(R, it); late.add(R); api.moved = true; };
  for (const [s, L] of Object.entries(H.more.decor)) show(Number(s), L);
  let t = 0;
  function step(dt, cam, people) {
    if (late.size) { for (const R of late) draw(R); late.clear(); } t -= dt; const look = t <= 0; if (look) t = 0.3;
    for (const R of rooms.values()) {
      const d = hypot(R.x - cam.x, R.z - cam.z); if (look) { R.g.visible = d < 230 && (homeSide(R.slot) !== 1 || Boolean(odd.neg)); const near = d < 62; if (R.near !== near || R.fresh !== R.sets.size) { R.near = near; R.fresh = R.sets.size; for (const L of R.sets.values()) for (const m of L) if (m.userData.small) m.visible = near; } }
      if (d > 46 || !R.doors.length) continue; let moved = null; for (const o of R.doors) { let to = 0; for (const p of people.values()) if (abs(p.x - o.cx) < 1.9 && abs(p.z - o.cz) < 1.9 && abs(p.y - o.y) < 2) { to = 1; break; } if (abs(to - o.open) < 0.004) continue; if (to && o.open < 0.02) sound.play("wood_creak_1", 0.16, { at: { x: o.cx, y: o.y, z: o.cz }, rate: 1.25 }); o.open += (to - o.open) * min(1, dt * 7); if (abs(to - o.open) < 0.005) o.open = to; (moved ??= new Set()).add(o.k); const L = R.sets.get(o.k); if (L) { M.compose(P.set(o.x, o.y, o.z), Q.setFromAxisAngle(Y, o.a + o.open * 1.75), ONE); for (const m of L) if (o.i < m.count) m.setMatrixAt(o.i, M); } } if (moved) for (const k of moved) for (const m of R.sets.get(k) ?? []) m.instanceMatrix.needsUpdate = true;
    }
  }
  pools = (x, z) => { for (const R of rooms.values()) if (R.pools && abs(R.x - x) < 12 && abs(R.z - z) < 12) return R.pools; return []; };
  void me; void max; return Object.assign(api, { rooms, show, change, step, room, boxOf, /** Whether you're in somebody's house: a floor under you and walls around. */ indoors(x, y, z) { for (const R of rooms.values()) if (abs(R.x - x) < 11 && abs(R.z - z) < 11) for (const e of R.at.values()) if (isFloor(e.it[0]) && abs(e.o.x - x) < 1.05 && abs(e.o.z - z) < 1.05 && y > e.o.y - 0.6 && y < e.o.y + 3) return R.lamps.length > 0; return false; }, placing: null, turn() {}, stop() {}, use: () => false });
}
