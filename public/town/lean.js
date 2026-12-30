// Work the game can leave out without anybody seeing it. A town has thousands of things in it, and most of them are hidden, or a long way off.
import * as T from "/activity/three-0.187-full.js";
const base = T.Object3D.prototype.updateMatrixWorld, hits = T.Frustum.prototype.intersectsObject, ball = new T.Sphere(), at = new T.Vector3();
let whole = false, near = null, shade = null, on = false;
/** When the whole scene is being moved along, hidden things wait until they're back. Then everything in them is worked out again. */
T.Object3D.prototype.updateMatrixWorld = function (force) {
  if (this.isScene) { const was = whole; whole = true; try { return base.call(this, force); } finally { whole = was; } }
  if (whole) { if (!this.visible) { this.late_ = true; return; } if (this.late_) { this.late_ = false; force = true; } }
  return base.call(this, force);
};
/** Things only a few dots across aren't drawn, and neither are shadows too small to make out. */
T.Frustum.prototype.intersectsObject = function (o) {
  if (!on || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh) return hits.call(this, o);
  const g = o.geometry; if (!g) return hits.call(this, o); if (g.boundingSphere === null) g.computeBoundingSphere(); ball.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
  const d = ball.center.distanceTo(at) - ball.radius; if (d > 25 && ball.radius < d * (this === shade ? 0.012 : near)) return false;
  return this.intersectsSphere(ball);
};
/** How big somebody is, from a couple of hundred points on them. Going through all of them, which is what happens otherwise, stops the game for a moment each time a new face turns up. */
T.SkinnedMesh.prototype.computeBoundingSphere = function () {
  const own = this.geometry.boundingSphere; if (own?.radius > 1e4) { (this.boundingSphere ??= new T.Sphere()).copy(own); return; } // it said it should always be drawn
  const n = this.geometry.attributes.position.count, step = Math.max(1, Math.floor(n / 240)), box = new T.Box3(), v = new T.Vector3(); for (let i = 0; i < n; i += step) box.expandByPoint(this.getVertexPosition(i, v));
  box.getBoundingSphere(this.boundingSphere ??= new T.Sphere()); this.boundingSphere.radius *= 1.2;
};
/** Shadows are drawn again on every other picture. They're worked out from where the sun was then, so they never slip. */
export function makeLean(r, scene, cam, sun) {
  let n = 0; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
  scene.onBeforeRender = (_, s, c) => { if (c !== cam) return; at.setFromMatrixPosition(cam.matrixWorld); shade = sun.shadow.getFrustum(); near = 0.0045 * Math.tan(cam.fov * Math.PI / 360) / 0.7; on = true; }; scene.onAfterRender = () => { on = false; };
  return { step(all = false) { if (all || ++n % 2 === 0) r.shadowMap.needsUpdate = true; } };
}
