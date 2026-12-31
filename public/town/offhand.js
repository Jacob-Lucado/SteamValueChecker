// What's in your other hand: a torch, a lantern or a shield, while the first hand keeps whatever it's holding.
import * as T from "/activity/three-0.187-full.js";
import * as G from "./gear.js";
import { world } from "./ground.js";
import { toolMesh } from "./fight.js";
const { sin, max, PI } = Math, NOT = new Set(["bow", "blaster", "scatter", "longshot", "crossbow", "marksman", "gatling", "arccoil", "stinger", "thumper", "frostray", "vigil", "buzzer"]);
/** Everything that can go there, best known first. */
export const OFFS = () => Object.keys(G.ITEMS).filter(k => G.ITEMS[k].off);
const metal = new T.MeshStandardMaterial({ color: "#5b6274", roughness: 0.35, metalness: 0.85 }), brass = new T.MeshStandardMaterial({ color: "#d9a441", roughness: 0.3, metalness: 0.9 }), wood = new T.MeshStandardMaterial({ color: "#9a5f34", roughness: 0.7 }), dark = new T.MeshStandardMaterial({ color: "#6e3f20", roughness: 0.75 }), light = new T.MeshBasicMaterial({ color: new T.Color("#ffd38a").multiplyScalar(2.2), toneMapped: false }), pane = new T.MeshPhysicalMaterial({ color: "#fff2d0", transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false });
/** The thing itself, in meters, held by the handle at its middle. */
export function offMesh(k) {
  if (k === "torch") return toolMesh("torch"); const g = new T.Group(), add = (ge, m, x = 0, y = 0, z = 0, r = 0) => { const o = new T.Mesh(ge, m); o.position.set(x, y, z); o.rotation.x = r; o.castShadow = m !== pane && m !== light; g.add(o); return o; };
  if (k === "lantern") { const h = new T.Group(); g.add(h); const put = (...a) => h.add(add(...a)); put(new T.TorusGeometry(0.084, 0.009, 8, 28, PI), brass, 0, -0.075); put(new T.ConeGeometry(0.085, 0.06, 8), metal, 0, -0.05); put(new T.CylinderGeometry(0.03, 0.03, 0.03, 10), brass, 0, -0.012); put(new T.CylinderGeometry(0.066, 0.066, 0.13, 8), pane, 0, -0.145); put(new T.SphereGeometry(0.03, 12, 10).scale(1, 1.5, 1), light, 0, -0.145); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; put(new T.CylinderGeometry(0.006, 0.006, 0.135, 6), metal, sin(a) * 0.066, -0.145, sin(a + PI / 2) * 0.066); } put(new T.CylinderGeometry(0.075, 0.088, 0.035, 8), metal, 0, -0.226); g.userData.hang = h; return g; }
  if (k === "buckler") { const s = new T.Group(); g.add(s); const put = (...a) => s.add(add(...a)), R = 0.25; put(new T.CylinderGeometry(R, R, 0.03, 36), wood, 0, 0, 0, PI / 2); for (let i = -2; i <= 2; i++) put(new T.BoxGeometry(0.004, Math.sqrt(R * R - (i * 0.085) ** 2) * 2 - 0.02, 0.034), dark, i * 0.085); put(new T.TorusGeometry(R, 0.018, 10, 44), metal); put(new T.SphereGeometry(0.075, 20, 12, 0, PI * 2, 0, PI / 2), brass, 0, 0, 0.014, PI / 2); put(new T.TorusGeometry(0.078, 0.009, 8, 28), metal, 0, 0, 0.018); for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; put(new T.SphereGeometry(0.013, 8, 6), brass, sin(a) * 0.2, sin(a + PI / 2) * 0.2, 0.017); } s.position.z = 0.04; return g; }
  return null;
}
const GLOW = { torch: ["#ff9a4a", 34, 19, true], lantern: ["#ffd9a0", 46, 25, false] };
export function makeOffhand({ scene, bulbs, people, me, S, send, toast, sound, redraw, X }) {
  const lamp = new T.PointLight("#ffd9a0", 0, 25, 1.5); scene.add(lamp); let mine = null, t = 0; const lit = p => (GLOW[p.off] ? p.off : p.held === "torch" ? "torch" : null);
  /** Somebody's got something new there, or nothing. */
  function wear(p, k) { p.off = G.ITEMS[k]?.off ? k : null; p.offTool?.removeFromParent(); p.offTool = null; const m = p.off && offMesh(p.off); if (m) { p.offTool = m; if (p.off === "buckler") { m.rotation.set(0, PI / 2, 0); } p.body.gripL.add(m); } show(p); if (p.mine) { mine = p; redraw(); } }
  const show = p => { if (p.offTool) p.offTool.visible = !NOT.has(p.held); };
  const has = k => (S.bag.items[k] ?? 0) > 0;
  return {
    wear, show, get k() { return mine?.off ?? null; }, has,
    pose: p => (p.off && !NOT.has(p.held) ? (p.off === "buckler" ? "shield" : "light") : null),
    /** Puts something there. The same thing again puts it away. */
    put(k) { const now_ = this.k, next = k && k !== now_ && has(k) ? k : null; if (k && !has(k)) return toast("You haven't got one of those. You can craft it."); if (mine) wear(mine, next); send({ t: "off", k: next }); sound.play(next === "torch" ? "fire_lighting" : "item_equip", 0.3); },
    /** The next thing you've got for that hand, then nothing. */
    next() { const L = [null, ...OFFS().filter(has)]; if (L.length < 2) return toast(`Nothing for your other hand yet. Craft a torch, a lantern or a shield.`); const n = L[(L.indexOf(this.k) + 1) % L.length]; if (n) this.put(n); else this.put(this.k); },
    /** Runs out along with the last one. */
    check() { if (this.k && !has(this.k)) this.put(this.k); },
    step(dt) {
      t += dt; for (const p of people.values()) { const k = p.mine || !p.body.root.visible ? null : lit(p); if (!k) { if (p.bulb) { const i = bulbs.indexOf(p.bulb); if (i >= 0) bulbs.splice(i, 1); p.bulb = null; } continue; } if (!p.bulb || p.bulb.k !== k) { if (p.bulb) bulbs.splice(bulbs.indexOf(p.bulb), 1); p.bulb = { k, x: 0, y: 0, z: 0, c: new T.Color(GLOW[k][0]), fire: true, low: false, who: p.id }; bulbs.push(p.bulb); } p.bulb.x = p.x; p.bulb.y = p.y + 1.5; p.bulb.z = p.z; }
      const k = mine && !me.dead ? lit(mine) : null, G_ = GLOW[k]; if (!G_) { lamp.intensity *= 0.8; return; } const dim = me.under || me.dim === 2 ? 1 : max(0.12, world.night.value), fl = G_[3] ? 1 + sin(t * 11) * 0.09 + sin(t * 17.3) * 0.06 : 1; lamp.color.set(G_[0]); lamp.distance = G_[2]; lamp.intensity = G_[1] * dim * fl; lamp.position.set(me.x - sin(me.yaw + 0.9) * 0.6, me.y + 1.75, me.z - sin(me.yaw + 0.9 + PI / 2) * 0.6); const h = mine.offTool?.userData.hang; if (h) h.rotation.z = sin(t * 2.6) * 0.09 * (1 + (me.go ?? 0) * 0.3); void X;
    },
    /** Somebody left: their light goes with them. */
    gone(p) { if (p?.bulb) { const i = bulbs.indexOf(p.bulb); if (i >= 0) bulbs.splice(i, 1); p.bulb = null; } }
  };
}
