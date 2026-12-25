// Furniture for your homestead: picking a spot, turning it, putting it away, and showing everybody's.
import * as T from "/activity/three-0.187-full.js";
import { geo } from "/activity/stickart.js";
import { homeAt, height, I } from "./land.js";
import { stuff, glass } from "./stuff.js";
import { addBuilding, gone, groundAt, inside } from "./solid.js";
import { DECOR } from "./modes.js";
import { lin } from "./ground.js";
const { hypot, PI, max, min, round } = Math, SMALL = { stool: 0.3, gamechair: 0.34, campfire: 0, glowshroom: 0.3, crystal: 0.6, drums: 0.8, plantpot: 0.25, scarecrow: 0.2 };
export function makeDecor({ scene, places, walls, me, S, H, send, pads }) {
  const mat = stuff(), gm = glass(), rooms = new Map(), LIGHT = { campfire: [0.8, "#ff8a3a", 1], lantern: [1.5, "#ffc46a"], torchpost: [1.9, "#ff9a4a", 1], floorlamp: [1.4, "#ffd9a0"], lamp: [3.4, "#ffcf8a"], lampneon: [5.4, "#bfe4ff"], glowshroom: [1, "#6fffe0"], crystal: [1.6, "#c8a0ff"], jukebox: [1.2, "#ff9ade"] };
  const boxOf = k => walls[k] ?? (SMALL[k] ? { b: [[-SMALL[k], 0, -SMALL[k], SMALL[k], 0.9, SMALL[k]]], r: [] } : null);
  function show(slot, list) {
    const was = rooms.get(slot); if (was) { for (const o of was.sets) { o.removeFromParent(); o.geometry.dispose(); o.dispose(); } was.solid.forEach(gone); for (const u of was.use) { const i = places.use.indexOf(u); if (i >= 0) places.use.splice(i, 1); } for (const b of was.bulbs) { const i = places.bulbs.indexOf(b); if (i >= 0) places.bulbs.splice(i, 1); } for (const p of was.pads) { const i = pads.indexOf(p); if (i >= 0) pads.splice(i, 1); } rooms.delete(slot); }
    if (!list?.length) return; const [ox, oz, oy] = homeAt(slot), R = { sets: [], solid: [], use: [], bulbs: [], pads: [], list, x: ox + I.homeSize / 2, z: oz + I.homeSize / 2 }, by = {};
    for (const [k, x, y, z, q, c] of list) { const o = { k, x: ox + x, y: oy + y, z: oz + z, q, c: c ?? "#ffffff", s: 1 }; (by[k] ??= []).push(o); R.use.push(o); places.use.push(o); const w = boxOf(k); if (w) R.solid.push(...addBuilding(w, o.x, o.y, o.z, q)); if (LIGHT[k]) { const [h, col, fire] = LIGHT[k], b = { x: o.x, y: o.y + h, z: o.z, c: lin(col), fire: Boolean(fire), low: false, in: false }; R.bulbs.push(b); places.bulbs.push(b); } if (k === "launchpad") { R.pads.push(o); pads.push(o); } }
    const M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), P = new T.Vector3(), O = new T.Vector3(1, 1, 1); for (const [k, L] of Object.entries(by)) for (const part of [0, 1]) { const g = geo(k, part); if (!g) continue; const im = new T.InstancedMesh(g.clone(), part ? gm : mat, L.length), pc = new Float32Array(L.length * 3); L.forEach((o, i) => { im.setMatrixAt(i, M.compose(P.set(o.x, o.y, o.z), Q.setFromAxisAngle(Y, o.q * PI / 2), O)); const c = lin(o.c); pc.set([c.r, c.g, c.b], i * 3); }); im.geometry.setAttribute("iPaint", new T.InstancedBufferAttribute(pc, 3)); im.castShadow = !part; im.receiveShadow = true; if (part) im.renderOrder = 3; im.computeBoundingSphere(); scene.add(im); R.sets.push(im); } rooms.set(slot, R);
  }
  for (const [s, L] of Object.entries(H.more.decor)) show(Number(s), L);
  // picking a spot
  let put = null, q = 0, ghost = null, ok = false, at = null; const gmat = new T.MeshBasicMaterial({ color: "#7fffb0", transparent: true, opacity: 0.5, depthWrite: false });
  const out = { rooms, show, get placing() { return put; }, turn() { q = (q + 1) % 4; }, start(k, c) { put = k; out.c = c ?? DECOR[k][2]; ghost?.removeFromParent(); ghost = new T.Mesh(geo(k), gmat); ghost.renderOrder = 5; scene.add(ghost); }, stop() { put = null; ghost?.removeFromParent(); ghost = null; },
    use() { if (!put || !at || !ok) return false; send({ t: "furnish", k: put, x: at[0], y: at[1], z: at[2], q, c: out.c }); return true; },
    /** What you're pointing at that's yours, for putting it away. */
    aimed(o, d) { const R = rooms.get(S.myPlot); if (!R) return -1; let b = -1, bd = 0.35; const [ox, oz, oy] = homeAt(S.myPlot); R.list.forEach(([, x, y, z], i) => { const dx = ox + x - o.x, dy = oy + y + 0.5 - o.y, dz = oz + z - o.z, l = hypot(dx, dy, dz); if (l > 11) return; const k = 1 - (dx * d.x + dy * d.y + dz * d.z) / l; if (k * 6 < bd) { bd = k * 6; b = i; } }); return b; },
    step(o, d) { if (!put) return; const s = S.myPlot; if (s === null) return out.stop(); const [ox, oz, oy] = homeAt(s); let x = o.x, y = o.y, z = o.z, t = 0.6; for (; t < 9; t += 0.12) { x = o.x + d.x * t; y = o.y + d.y * t; z = o.z + d.z * t; if (inside(x, y, z)) { t -= 0.14; break; } } x = o.x + d.x * t; z = o.z + d.z * t; const lx = round((x - ox) * 4) / 4, lz = round((z - oz) * 4) / 4, g = groundAt(ox + lx, oz + lz, max(me.y + 1.1, min(y + 0.3, me.y + 3)), 0.05); at = [lx, round((g - oy) * 100) / 100, lz]; ok = lx > 0.2 && lz > 0.2 && lx < I.homeSize - 0.2 && lz < I.homeSize - 0.2 && S.credits >= DECOR[put][1] && hypot(ox + lx - me.x, oz + lz - me.z) > 0.7; ghost.position.set(ox + lx, g, oz + lz); ghost.rotation.y = q * PI / 2; gmat.color.set(ok ? "#7fffb0" : "#ff6a5a"); ghost.visible = true; }
  }; return out;
}
void height;
