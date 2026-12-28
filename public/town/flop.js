// Going down and getting back up. Somebody gets knocked over, goes limp, lands however they land, then finds their feet from there.
import * as T from "/activity/three-0.187-full.js";
import { B } from "./folk.js";
import { groundAt } from "./solid.js";
const { atan2, hypot, min, max, sin, cos } = Math, UP = 1.45, qa = new T.Quaternion(), va = new T.Vector3(), ONE = new T.Vector3(1, 1, 1), M = new T.Matrix4(), Y = new T.Vector3(0, 1, 0);
export const RISE = UP;
/** phys: gives the physics once it's loaded. Returns something with .step(dt), .at (where they are now) and .phase: "down", "up" or null once it's over. */
export function flop(phys, body, vel, { secs = 1.6, size = 1 } = {}) {
  const P = phys?.(); if (!P || body.gone) return null; const d = P.doll(body, vel, { size }); if (!d) return null; const f = { phase: "down", t: 0, doll: d, at: { x: body.root.position.x, y: body.root.position.y, z: body.root.position.z }, yaw: body.root.rotation.y, was: null };
  /** Lying still, or been down too long: work out which way they're facing and hand the body back. */
  function stand() {
    const b = body.bones, hip = b[0].getWorldPosition(new T.Vector3()), head = b[B.head].getWorldPosition(new T.Vector3()), local = b.map(x => x.quaternion.clone()), hq = b[0].getWorldQuaternion(new T.Quaternion()), y = groundAt(hip.x, hip.z, hip.y + 0.9), l = hypot(head.x - hip.x, head.z - hip.z);
    f.yaw = l > 0.12 ? atan2(-(hip.x - head.x), -(hip.z - head.z)) : body.root.rotation.y; Object.assign(f.at, { x: hip.x, y: y > -300 && y > hip.y - 3 ? y : hip.y - 0.2, z: hip.z }); d.stop();
    // where the hips are, said from the new spot
    body.root.position.set(f.at.x, f.at.y, f.at.z); body.root.rotation.set(0, f.yaw, 0); body.mesh.rotation.set(0, 0, 0); body.mesh.position.set(0, 0, 0); body.root.updateMatrixWorld(true); const inv = M.copy(body.mesh.matrixWorld).invert(), p = hip.clone().applyMatrix4(inv); body.mesh.getWorldQuaternion(qa); local[0] = qa.clone().invert().multiply(hq); f.was = { q: local, p }; f.phase = "up"; f.t = 0;
  }
  f.step = dt => {
    f.t += dt; if (f.phase === "down") { if (d.over) { f.phase = "up"; f.t = 0; return; } const p = d.at; f.at.x = p.x; f.at.z = p.z; const g = groundAt(p.x, p.z, p.y + 0.6); f.at.y = p.y - g < 1.1 && p.y - g > -1 ? g : p.y - 0.35; const v = f.last ? hypot(p.x - f.last[0], p.y - f.last[1], p.z - f.last[2]) / max(dt, 0.004) : 9; f.last = [p.x, p.y, p.z]; f.slow = v < 0.7 ? (f.slow ?? 0) + dt : 0; if ((f.t > secs && f.slow > 0.25) || f.t > secs + 3.5) stand(); }
    else if (f.phase === "up" && f.t > UP) f.phase = null;
  };
  /** Call after the body's been posed: eases out of however they were lying. */
  f.blend = () => { if (f.phase !== "up" || !f.was) return; const k = min(1, f.t / 0.55), w = k * k * (3 - 2 * k); if (w >= 1) return; const b = body.bones; for (let i = 0; i < b.length; i++) b[i].quaternion.copy(qa.copy(f.was.q[i]).slerp(b[i].quaternion, w)); b[0].position.copy(va.copy(f.was.p).lerp(b[0].position, w)); };
  f.stop = () => { if (!d.over) d.stop(); f.phase = null; }; return f;
}
/** Turns somebody's head to look at a spot, as far as a neck goes. Call after posing. s: a place to keep where the head is. */
export function gaze(body, s, x, y, z, dt, on = true) {
  const r = body.root, a = on ? atan2(-(x - r.position.x), -(z - r.position.z)) - r.rotation.y : 0, w = atan2(sin(a), cos(a)), can = on && Math.abs(w) < 1.9, d = hypot(x - r.position.x, z - r.position.z), k = 1 - Math.exp(-dt * 5); s.gy = (s.gy ?? 0) + ((can ? max(-1.05, min(1.05, w)) : 0) - (s.gy ?? 0)) * k; s.gx = (s.gx ?? 0) + ((can ? max(-0.5, min(0.5, atan2(y - r.position.y - 1.45, d))) : 0) - (s.gx ?? 0)) * k;
  if (Math.abs(s.gy) + Math.abs(s.gx) < 0.01) return; body.bones[B.head].quaternion.premultiply(qa.setFromEuler(new T.Euler(s.gx * 0.8, s.gy * 0.72, 0, "YXZ"))); body.bones[B.chest].quaternion.premultiply(qa.setFromAxisAngle(Y, s.gy * 0.2));
}
void ONE;
