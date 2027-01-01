// Bags on the ground: what somebody dropped, bobbing about until it's picked up.
import * as T from "/activity/three-0.187-full.js";
import * as G from "./gear.js";
const { sin, hypot } = Math;
export const goodsName = k => (k.startsWith("g:") ? G.TOOLS[k.slice(2)]?.name : G.MATS[k]?.[0] ?? G.ITEMS[k]?.name) ?? "Something";
export function makeSacks({ scene, me, send, bits, sound }) {
  const L = new Map(), cloth = new T.MeshStandardMaterial({ color: "#b98a52", roughness: 0.9 }), rope = new T.MeshStandardMaterial({ color: "#ffd21f", roughness: 0.6 }), body = new T.SphereGeometry(0.3, 18, 14).scale(1, 0.86, 1).translate(0, 0.25, 0), neck = new T.ConeGeometry(0.17, 0.22, 14, 1, true).rotateX(Math.PI).translate(0, 0.6, 0), tie = new T.TorusGeometry(0.1, 0.03, 8, 18).rotateX(Math.PI / 2).translate(0, 0.51, 0);
  const off = id => { const s = L.get(id); if (s) { scene.remove(s.o); L.delete(id); } };
  function on(s, fresh) { off(s.id); const o = new T.Group(); for (const [g, m] of [[body, cloth], [neck, cloth], [tie, rope]]) { const q = new T.Mesh(g, m); q.castShadow = true; o.add(q); } o.position.set(s.x, s.y, s.z); scene.add(o); L.set(s.id, { ...s, o }); if (fresh && hypot(s.x - me.x, s.z - me.z) < 30) { sound.play("foley_footstep_gravel_2", 0.4, { at: o.position }); bits.burst({ x: s.x, y: s.y + 0.3, z: s.z }, ["#ffe9b0", "#b98a52"], { n: 10, v: 2, s: 0.08 }); } }
  return {
    on_(m) { if (m.e === "sack") on(m.s, true); else if (m.e === "sackgone") off(m.id); else if (m.e === "sacks") { for (const id of [...L.keys()]) off(id); for (const s of m.L) on(s); } else return false; return true; },
    /** What's close enough to pick up. */
    close: () => [...L.values()].filter(s => s.d === (me.dim ?? 0) && hypot(s.x - me.x, s.z - me.z) < 2.6 && Math.abs(s.y - me.y) < 3).map(s => ({ x: s.x, y: s.y, z: s.z, text: `Pick up ${s.n > 1 ? `${s.n} ` : ""}${goodsName(s.k).toLowerCase()}`, fn: () => send({ t: "sack", do: "take", id: s.id }) })),
    step(t) { for (const s of L.values()) { s.o.visible = s.d === (me.dim ?? 0) && hypot(s.x - me.x, s.z - me.z) < 90; if (s.o.visible) { s.o.position.y = s.y + 0.06 + sin(t * 2.2 + s.id) * 0.05; s.o.rotation.y = t * 0.6 + s.id; } } }
  };
}
