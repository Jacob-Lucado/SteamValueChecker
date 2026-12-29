// Quarantine, while you're standing on it: the siren, the light going, what's coming, and where the crate came down. The dead themselves come from the server.
import * as T from "/activity/three-0.187-full.js";
import { $, sound } from "./kit.js";
import { HOLD_S, WIRE, inWire, siegeAt, siegeSpot } from "./quarplan.js";
import { byId, planetHeight } from "./planets.js";
import { at, build, worldMat } from "./worldart.js";
const { sin, cos, min, max, random, floor, hypot, ceil } = Math;
/** What each one does to the light: the air, the sky, how far you can see, how bright the sun's left, and how much of a night it is. */
const AIR = { calm: ["#625f50", "#c0b898", [34, 280], 2.9, 0.1], horde: ["#6e4634", "#b0704a", [14, 220], 2.1, 0.3], fast: ["#70301e", "#b04a2a", [12, 170], 1.2, 0.5], drop: ["#625f50", "#c0b898", [30, 280], 2.8, 0.1], radio: ["#525e5c", "#8a9a98", [12, 170], 1.3, 0.45], dark: ["#10161c", "#26323e", [3, 78], 0.4, 1], big: ["#5a5a30", "#94944a", [12, 190], 1.4, 0.45] };
export function makeSiege({ scene, me, wrap, X, F, bits, banner, real }) {
  const box = $("div", { class: "hushbox siege", hidden: "" }, $("b"), $("span")), red = $("div", { class: "hushred", "aria-hidden": "true" }); wrap.append(red, box); let was = "", air = null, mode = null, said = 5, note = 0, g = null, crate = null, chute = null, beam = null, smoke = 0, hold = 0, opened = -1, saved = -1, wired = null, roar = 3;
  const say = (a, b) => { box.hidden = !a; if (a) { box.firstChild.textContent = a; box.lastChild.textContent = b; } };
  function props() {
    if (g) return; g = new T.Group(); scene.add(g); const m = worldMat(), B = (w, h, d, x, y, z, a, b, k = 0) => [at(new T.BoxGeometry(w, h, d), x, y, z), a, b, k, k]; crate = new T.Mesh(build([B(1.9, 1.25, 1.4, 0, 0.63, 0, "#3e4a2e", "#6a7a4a"), B(2, 0.12, 1.5, 0, 1.28, 0, "#2c3420", "#55643a"), ...[-0.6, 0.6].map(x => B(0.14, 1.32, 1.48, x, 0.64, 0, "#1e2416", "#3a4428")), B(0.5, 0.34, 0.05, 0, 0.75, 0.72, "#e8e2c8", "#ffffff"), B(0.3, 0.1, 0.07, 0, 1.0, 0.72, "#ffb03a", "#ffd27a", 1.6)]), m); crate.castShadow = true;
    chute = new T.Mesh(new T.SphereGeometry(3.6, 22, 10, 0, 6.2832, 0, 1.25).scale(1, 0.72, 1).translate(0, 4.6, 0), new T.MeshStandardMaterial({ color: "#c86a2a", roughness: 0.9, side: T.DoubleSide })); crate.add(chute); beam = new T.Mesh(new T.CylinderGeometry(0.12, 0.7, 60, 12, 1, true).translate(0, 30, 0), new T.MeshBasicMaterial({ color: "#ff5a2a", transparent: true, opacity: 0.3, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false })); g.add(crate, beam);
  }
  const spot = i => { const [u, v] = siegeSpot(i); return [WIRE.x + u, planetHeight(WIRE.x + u, v), v]; };
  function off() { if (!mode && box.hidden) return; mode = null; air = null; was = ""; wired = null; say(null); red.style.opacity = 0; if (g) g.visible = false; sound.bed("drone", 0); sound.bed("hush", 0); }
  return {
    get on() { return mode; },
    look(P) { if (P.id !== "quar" || !mode) return P; if (air?.id !== mode) { const [fog, sky, mist, s, night] = AIR[mode]; air = { id: mode, P: { ...P, fog, sky, mist, low: fog, sun: [P.sun[0], s, P.sun[2]], night } }; } return air.P; },
    /** Something to walk towards. */
    marks() { const N = X.siegeIs ?? siegeAt(real()); if (!mode || !N.on || !["drop", "radio"].includes(N.n.id) || (N.n.id === "drop" ? opened : saved) === N.i) return []; const q = spot(N.i); return [{ x: q[0], z: q[2], c: "#ff7a3a", name: N.n.id === "drop" ? "Supply drop" : "Somebody's in there", big: true, rank: 0 }]; },
    around(add, near, send) { const N = X.siegeIs ?? siegeAt(real()); if (!mode || !N.on || N.n.id !== "drop" || opened === N.i || N.t < 7) return; const q = spot(N.i); add(near(q[0], q[1], q[2], 5) - 1, "Open the crate", () => send({ t: "why", do: "crate" }), "gift"); },
    got(m) { const i = siegeAt(real()).i; if (m.crate !== undefined) { opened = m.crate; const q = spot(opened); sound.play("chest_open", 0.8); bits.burst({ x: q[0], y: q[1] + 1.4, z: q[2] }, ["#ffd27a", "#ffffff", "#8ab05a"], { n: 60, v: 7, up: 7, s: 0.16, hot: 2, l: 1.1 }); banner("Supplies", m.loot, "epic"); } if (m.hold !== undefined) { hold = m.hold; if (hold >= 1) { saved = i; banner("They're out", "One more on our side of the wire", "epic"); sound.play("vibraphone_level_complete", 0.6); } } },
    step(dt, t) {
      if (me.dim !== WIRE.dim || X.descent?.on) { off(); return; } props(); g.visible = true; const N = X.siegeIs ?? siegeAt(real()), id = N.on ? N.n.id : "calm", safe = inWire(me.x, me.z, WIRE.r - 0.5); mode = id;
      if (was !== id) { const old = was; was = id; hold = 0; if (id !== "calm") { banner(N.n.name, N.n.sub, "legendary"); sound.play(id === "dark" ? "nm_bang" : id === "radio" ? "hu_talk_1" : "siren", 0.85, { rate: id === "dark" ? 0.8 : 0.62 }); if (id === "big") { setTimeout(() => sound.play("nm_beast", 1, { rate: 0.55 }), 900); F.shake(0.5); } } else if (old && old !== "calm") { banner("That's the all clear", "They'll be back", "epic"); sound.play("hu_gone", 0.6); } }
      sound.bed("drone", 0.18 + N.k * 0.42); sound.bed("hush", 0.3); red.style.opacity = N.k * (safe ? 0.12 : id === "horde" || id === "fast" ? 0.35 + 0.2 * sin(t * 2.6) : 0.18);
      if (wired !== null && wired !== safe) { F.shake(0.06); sound.play(safe ? "hu_latch" : "hu_door_1", 0.5); } wired = safe;
      const left = `${floor(ceil(N.left) / 60)}:${String(ceil(N.left) % 60).padStart(2, "0")}`; if (N.on) { const q = spot(N.i), d = hypot(me.x - q[0], me.z - q[2]); if (id === "drop") say(opened === N.i ? "Get back behind the wire" : N.t < 7 ? "It's coming down" : `Crate, ${d | 0} m`, opened === N.i ? left : "Look for the orange light"); else if (id === "radio") say(saved === N.i ? "They made it" : d < 8 ? "Hold here" : `Somebody's alive, ${d | 0} m`, saved === N.i ? left : d < 8 ? `${max(0, ceil(HOLD_S * (1 - hold)))} seconds` : "Look for the orange light"); else say(safe ? "It doesn't count from in there" : `Hold out, ${left}`, safe ? `${left} to go. Get out past the wire` : N.n.sub); } else say(N.next < 20 ? `Next one in ${ceil(N.next)}` : null, "Find a good spot");
      const show = N.on && (id === "drop" || id === "radio") && (id === "drop" ? true : saved !== N.i); beam.visible = show && (id === "radio" || opened !== N.i); crate.visible = show && id === "drop"; if (show) { const q = spot(N.i), h = id === "drop" ? max(0, 1 - N.t / 7) ** 1.4 * 90 : 0; crate.position.set(q[0], q[1] + h, q[2]); crate.rotation.y = N.i + sin(t * 0.8) * 0.1 * min(1, h); chute.visible = h > 0.05; beam.position.set(q[0], q[1], q[2]); beam.material.opacity = 0.24 + 0.1 * sin(t * 4); if ((smoke -= dt) < 0) { smoke = 0.14; bits.puff({ x: q[0] + (random() - 0.5), y: q[1] + 0.6, z: q[2] + (random() - 0.5) }, "#ff7a3a", { n: 1, v: 1.2, s: 1.3, a: 0.4, l: 2.4 }); } }
      // the ones you can't see yet
      if ((said -= dt) < 0) { said = (N.on ? 3 : 8) + random() * 8; const a = random() * 6.28, d = 14 + random() * 22; sound.play(["nm_beast", "hu_alert_1", "hu_alert_2", "nm_voice_1", "nm_bones", "hu_breath"][floor(random() * 6)], 0.5, { at: { x: me.x + sin(a) * d, y: me.y + 1.4, z: me.z + cos(a) * d }, far: 60, rate: 0.6 + random() * 0.3 }); } if (N.on && ["horde", "fast", "big"].includes(id) && (roar -= dt) < 0) { roar = 16; sound.play("siren", 0.7, { at: { x: WIRE.x, y: 80, z: WIRE.v }, far: 560, rate: 0.56 }); } void note;
    }
  };
}
