// The submarine: a round hull, a big window to look out of, two lamps and a propeller.
import * as T from "/activity/three-0.187-full.js";
import { at, build, worldMat } from "./worldart.js";
const PI = Math.PI; let mat = null, glass = null;
/** c: what color it's painted. */
export function subModel(c = "#ffcf33") {
  mat ??= worldMat(); glass ??= new T.MeshPhysicalMaterial({ color: "#bfe9ff", transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0, depthWrite: false, side: T.DoubleSide }); if (!/^#[0-9a-f]{6}$/i.test(c)) c = "#ffcf33";
  const dark = "#" + new T.Color(c).multiplyScalar(0.45).getHexString(), lite = "#" + new T.Color(c).lerp(new T.Color("#ffffff"), 0.06).getHexString(), steel = ["#4a525c", "#aab4c0"], g = new T.Group(), P = [];
  P.push([at(new T.SphereGeometry(1.42, 36, 22, 0, PI, 0, PI).scale(1, 0.96, 1.05), 0, 1.3, 1.15), dark, lite]); // the back
  P.push([at(new T.CylinderGeometry(1.43, 1.43, 1.7, 40, 1, true), 0, 1.3, 0.35, PI / 2), dark, lite]);
  P.push([at(new T.CylinderGeometry(1.36, 1.36, 0.06, 36), 0, 1.3, 1.1, PI / 2), "#1c222c", "#3a4452"]);
  for (const z of [-0.52, 0.35, 1.2]) P.push([at(new T.TorusGeometry(1.44, z < 0 ? 0.15 : 0.07, 10, 44), 0, 1.3, z), ...steel]);
  P.push([at(new T.CylinderGeometry(0.58, 0.72, 0.62, 24), 0, 2.86, 0.55), dark, lite], [at(new T.TorusGeometry(0.6, 0.07, 8, 28), 0, 3.17, 0.55, PI / 2), ...steel], [at(new T.CylinderGeometry(0.56, 0.56, 0.07, 24), 0, 3.18, 0.55), "#1c222c", "#5a6674"]); // the hatch
  P.push([at(new T.CylinderGeometry(0.07, 0.07, 1.5, 10), 0.28, 3.7, 0.86), ...steel], [at(new T.BoxGeometry(0.2, 0.18, 0.42), 0.28, 4.4, 0.72), ...steel]); // the periscope
  for (const s of [-1, 1]) {
    P.push([at(new T.CapsuleGeometry(0.27, 2.4, 6, 16), s * 1.42, 0.42, 0.45, PI / 2), ...steel], [at(new T.CylinderGeometry(0.08, 0.08, 0.7, 8), s * 1.22, 0.75, -0.3), ...steel], [at(new T.CylinderGeometry(0.08, 0.08, 0.7, 8), s * 1.22, 0.75, 1.1), ...steel]);
    P.push([at(new T.CylinderGeometry(0.26, 0.2, 0.42, 18), s * 1.18, 2.28, -0.72, PI / 2), ...steel], [at(new T.CircleGeometry(0.22, 20), s * 1.18, 2.28, -0.94, 0, PI), "#fff6d8", "#ffffff", 3.4, 3.4]); // lamps
    P.push([at(new T.BoxGeometry(1.15, 0.12, 0.8), s * 0.95, 1.3, 2.35), dark, c]);
    for (const z of [0, 0.75]) P.push([at(new T.TorusGeometry(0.27, 0.06, 8, 22), s * 1.42, 1.5, z, 0, PI / 2), ...steel], [at(new T.CircleGeometry(0.25, 20), s * 1.45, 1.5, z, 0, s * PI / 2), "#9fe4ff", "#d8f6ff", 0.9, 0.9]); // portholes
  }
  P.push([at(new T.BoxGeometry(0.12, 1.5, 0.8), 0, 1.45, 2.35), dark, c], [at(new T.ConeGeometry(0.5, 1.1, 20), 0, 1.3, 2.75, PI / 2), dark, c]);
  P.push([at(new T.BoxGeometry(0.72, 0.14, 0.7), 0, 0.72, -0.3), "#3a2a22", "#7a5a46"], [at(new T.BoxGeometry(0.72, 0.8, 0.14), 0, 1.1, 0.08), "#3a2a22", "#7a5a46"], [at(new T.BoxGeometry(1.5, 0.34, 0.34), 0, 0.92, -1.02), "#232a36", "#56627a"], [at(new T.TorusGeometry(0.2, 0.035, 8, 20), 0, 1.22, -0.92, -0.5), "#1c222c", "#8a96a6"], ...[-0.45, -0.15, 0.15, 0.45].map((x, i) => [at(new T.SphereGeometry(0.05, 8, 6), x, 1.1, -0.95), ["#ff5a4a", "#5affa0", "#ffd23f", "#5fd0ff"][i], ["#ff5a4a", "#5affa0", "#ffd23f", "#5fd0ff"][i], 2.4, 2.4]));
  const hull = new T.Mesh(build(P), mat); hull.castShadow = hull.receiveShadow = true; g.add(hull);
  const nose = new T.Mesh(new T.SphereGeometry(1.4, 40, 24, PI, PI, 0, PI).scale(1, 0.98, 0.92), glass); nose.position.set(0, 1.3, -0.5); nose.renderOrder = 3; g.add(nose);
  const prop = new T.Mesh(build([[at(new T.CylinderGeometry(0.16, 0.16, 0.34, 14), 0, 0, 0, PI / 2), ...steel], ...[0, 1, 2, 3].map(i => { const b = new T.BoxGeometry(0.34, 0.95, 0.06); b.rotateY(0.55); b.translate(0, 0.56, 0); b.rotateZ(i * PI / 2); return [b, "#8a5a2a", "#e0a860"]; })]), mat); prop.position.set(0, 1.3, 3.4); g.add(prop); g.userData.prop = prop; g.userData.wheels = [];
  const lamp = new T.SpotLight("#fff2cc", 0, 70, 0.5, 0.6, 1.1); lamp.position.set(0, 2.1, -1.2); lamp.target.position.set(0, 0.4, -20); g.add(lamp, lamp.target); g.userData.lamp = lamp; return g;
}
