// Things that don't belong here. They're drawn after everything else, in plain light of their own and with none of the island's colors,
// so they look exactly like what they are and nothing like where they are.
import * as T from "/activity/three-0.187-full.js";
const world = new T.Scene(); world.matrixWorldAutoUpdate = false; const all = new Set(), U = { dz: { value: null }, px: { value: new T.Vector2() } };
let prepare = null;
export const NOTHING = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide, fog: false });
/** Only what's in front of the island shows. */
export function outside(m) {
  if (m.userData.outside) return m; m.userData.outside = true;
  const more = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m); m.fog = false; m.onBeforeCompile = (s, r) => { more?.call(m, s, r); s.uniforms.uDz = U.dz; s.uniforms.uPx = U.px; s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform highp sampler2D uDz; uniform vec2 uPx;\nvoid main() {\n  if (gl_FragCoord.z > texture2D(uDz, gl_FragCoord.xy * uPx).x) discard;"); }; const was = more ? key() : ""; m.customProgramCacheKey = () => `outside${was}`; return m;
}
/** Gives a shape on the island a double out here. The one on the island only casts the shadow. */
export function double(o, m) {
  const d = o.isInstancedMesh ? new T.InstancedMesh(o.geometry, m, o.instanceMatrix.count) : o.isSkinnedMesh ? new T.SkinnedMesh(o.geometry, m) : new T.Mesh(o.geometry, m); if (o.isInstancedMesh) d.instanceMatrix = o.instanceMatrix; if (o.isSkinnedMesh) { d.bindMode = "detached"; d.bind(o.skeleton, o.bindMatrix); }
  d.matrixAutoUpdate = d.matrixWorldAutoUpdate = d.frustumCulled = false; d.visible = false; d.renderOrder = m.transparent ? 1 : 0; o.material = NOTHING; let ready = false; world.add(d); all.add(d);
  o.onBeforeRender = () => { if (!ready) return; d.matrixWorld.copy(o.matrixWorld); if (o.isInstancedMesh) d.count = o.count; d.visible = true; };
  Promise.resolve(prepare?.([d], world)).catch(() => {}).then(() => { ready = true; }); return { off() { d.removeFromParent(); all.delete(d); o.onBeforeRender = () => {}; } };
}
/** Something of its own that lives out here too, like fire. Call what comes back on every frame it should show. */
export function beside(o, uniforms) { Object.assign(uniforms, { uDz: U.dz, uPx: U.px }); o.frustumCulled = o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; o.renderOrder = 5; o.visible = false; let ready = false; world.add(o); all.add(o); Promise.resolve(prepare?.([o], world)).catch(() => {}).then(() => { ready = true; }); return () => { o.visible = ready; }; }
/** An evenly lit room, like the ones models get shown in. */
function room() {
  const s = new T.Scene(), box = new T.BoxGeometry(), put = (m, p, q) => { const o = new T.Mesh(box, m); o.position.set(...p); o.scale.set(...q); s.add(o); }, lamp = k => new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide });
  put(new T.MeshBasicMaterial({ color: "#8d8d8d", side: T.BackSide }), [0, 0, 0], [30, 16, 30]); put(lamp(0.16), [0, -7.9, 0], [30, 0.2, 30]); put(lamp(17), [-14.6, 3, 4], [0.2, 5, 6]); put(lamp(17), [-14.6, 3, -7], [0.2, 5, 5]); put(lamp(12), [14.6, 2, 2], [0.2, 6, 9]); put(lamp(14), [3, 1, 14.6], [8, 6, 0.2]); put(lamp(9), [-3, 1, -14.6], [8, 6, 0.2]); put(lamp(16), [0, 7.8, 0], [9, 0.2, 9]); return s;
}
export function makeReal(r, cam, grade, smooth) {
  prepare = smooth.prepare; const pm = new T.PMREMGenerator(r), light = room(); world.environment = pm.fromScene(light, 0.04).texture; world.environmentIntensity = 0.5; pm.dispose(); const key = new T.DirectionalLight("#ffffff", 1.25); key.matrixAutoUpdate = true; world.add(key, key.target); let rt = null;
  const tri = new T.BufferGeometry(); tri.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const lay = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: "varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `varying vec2 v; uniform sampler2D t; uniform float k; vec3 film(vec3 x){ const mat3 A = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), B = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); x = A * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(B * x, 0., 1.); }
    void main(){ vec4 c = texture2D(t, v); float a = clamp(c.a, 0., 1.); if (!(a > .002)) discard; vec3 q = film(min(c.rgb / a, vec3(60.)) * k / .6); q = mix(q * 12.92, 1.055 * pow(max(q, vec3(0.)), vec3(.41666)) - .055, step(.0031308, q)); gl_FragColor = vec4(q * a, a); }` }), flat = new T.Scene(), oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(tri, lay); quad.frustumCulled = false; flat.add(quad);
  return {
    /** k: how bright it is where you are. */
    draw(k = 1) {
      let any = false; for (const d of all) if (d.visible) { any = true; break; } if (!any) return; const s = r.getDrawingBufferSize(new T.Vector2()); if (!rt || rt.width !== s.x || rt.height !== s.y) { rt?.dispose(); rt = new T.WebGLRenderTarget(s.x, s.y, { type: T.HalfFloatType, samples: 4 }); }
      key.position.copy(cam.position).add(new T.Vector3(3, 6, 2).applyQuaternion(cam.quaternion)); key.target.position.copy(cam.position).add(new T.Vector3(0, 0, -6).applyQuaternion(cam.quaternion)); key.updateMatrixWorld(true); key.target.updateMatrixWorld(true);
      U.dz.value = grade.dz.value; U.px.value.set(1 / s.x, 1 / s.y); lay.uniforms.k.value = k; lay.uniforms.t.value = rt.texture; const auto = r.autoClear, sh = r.shadowMap.enabled, up = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; void sh; r.setRenderTarget(rt); r.render(world, cam); r.autoClear = false; r.setRenderTarget(null); r.render(flat, oc); r.autoClear = auto; r.shadowMap.autoUpdate = up; for (const d of all) d.visible = false;
    },
    destroy() { rt?.dispose(); lay.dispose(); tri.dispose(); world.environment?.dispose(); key.removeFromParent(); key.target.removeFromParent(); }
  };
}
