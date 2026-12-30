// The submarine: a deep-sea explorer with a glass nose, a cage of lamps and a cabin you can see into.
// Atlantic Explorer Submarine by JosephWPugsley, CC BY 4.0.
import * as T from "/activity/three-0.187-full.js";
import { still } from "./rigged.js";
let parts = null;
/** c: what color it's painted. Yellow's how it came. */
export function subModel(c = "#ffcf33") {
  const g = new T.Group(), hold = new T.Group(); hold.position.set(0, 0, 0); g.add(hold); (parts ??= still("explorer")).then(L => { for (const [m, geo] of L) { const o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = !m.transparent; if (m.transparent) o.renderOrder = 3; hold.add(o); } }).catch(() => { parts = null; });
  const prop = new T.Group(); g.add(prop); g.userData.prop = prop; g.userData.wheels = []; void c;
  const lamp = new T.SpotLight("#fff2cc", 0, 150, 0.62, 0.6, 1); lamp.position.set(0, 2.6, -4.4); lamp.target.position.set(0, 0.2, -40); g.add(lamp, lamp.target); g.userData.lamp = lamp; return g;
}
