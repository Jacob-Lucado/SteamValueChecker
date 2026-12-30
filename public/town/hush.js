// Hush, while you're standing on it: the sky, the lights, the sounds and whatever's going on tonight. What's hunting you comes from the server.
import * as T from "/activity/three-0.187-full.js";
import { $, sound } from "./kit.js";
import { HUSH, flareAt, gazeAt, nightAt } from "./farplan.js";
import { byId, planetHeight } from "./planets.js";
import { boxesNear } from "./solid.js";
const { sin, cos, min, max, random, floor, hypot } = Math;
/** What each night does to the light: the air, the sky, how far you can see, and how bright the sun's left. */
const AIR = { calm: ["#56565c", "#83838c", [24, 330], 1.9], still: ["#5c2c30", "#8a3c3a", [22, 320], 1.9], dark: ["#14141c", "#23232c", [6, 95], 0.4], march: ["#62645c", "#8e9088", [12, 175], 1.45], fair: ["#523660", "#8e5c9e", [24, 340], 1.6], siren: ["#742424", "#a83c2c", [14, 220], 1.45], rain: ["#4c2428", "#7c3436", [14, 200], 1.15], guests: ["#524634", "#84745a", [18, 230], 1.55] };

export function makeHush({ scene, cam, me, wrap, X, F, banner, real }) {
  const box = $("div", { class: "hushbox", hidden: "" }, $("b"), $("span")), red = $("div", { class: "hushred", "aria-hidden": "true" }); wrap.append(red, box); let mode = null, was = "", air = null, said = 6, gaze = 0, fairT = 0, note = 0, roof = false, roofT = 0, site = null, dark = 0, busy = 0;
  const RN = 420, rainG = new T.BufferGeometry(), rp = new Float32Array(RN * 6), drops = Array.from({ length: RN }, () => [(random() - 0.5) * 44, random() * 26, (random() - 0.5) * 44, 15 + random() * 9]); rainG.setAttribute("position", new T.BufferAttribute(rp, 3)); const rain = new T.LineSegments(rainG, new T.LineBasicMaterial({ color: "#a01820", transparent: true, opacity: 0.6, fog: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const say = (a, b) => { box.hidden = !a; if (a) { box.firstChild.textContent = a; box.lastChild.textContent = b; } }, TUNE = [0, 4, 7, 12, 11, 7, 4, 7, 2, 5, 9, 14, 12, 9, 5, 2], voices = ["hu_talk_1", "hu_talk_2", "hu_whisper", "nm_voice_1", "nm_voice_2", "nm_bones", "hu_breath", "nm_beast", "hu_chime"];
  function off() { if (!mode && box.hidden) return; mode = null; air = null; was = ""; say(null); red.style.opacity = 0; rain.visible = false; sound.bed("hush", 0); sound.bed("drone", 0); sound.bed("crowd", 0); dark = busy = 0; }
  return {
    get mode() { return mode; }, get roof() { return roof; }, get night() { return mode ? was : null; },
    /** The planet the way it looks tonight. Handed to whatever paints the sky. */
    look(P) { if (P.id !== "hush" || !mode) return P; const id = mode.id; if (air?.id !== id) { const [fog, sky, mist, s] = AIR[id]; air = { id, P: { ...P, fog, sky, mist, low: fog, sun: [id === "siren" ? "#ff6a4a" : id === "rain" || id === "still" ? "#d87a6a" : P.sun[0], s, P.sun[2]], night: id === "dark" ? 0.85 : 0.5 } }; } return air.P; },
    step(dt, t) {
      const on = me.dim === 7 && !X.descent?.on; if (!on) { off(); return; } const P = byId("hush"), N = X.nightIs ?? nightAt(real()), id = N.on ? N.n.id : "calm"; site = X.space.on?.site; mode = { id, k: 0.14 + N.k * 0.24, lid: id === "still" ? [0.12, 0.45, 1][gazeAt(N.t)] : 0, furn: id === "guests", doll: id === "dark" || id === "guests", smile: id === "dark" };
      if (was !== id) { const old = was; was = id; if (id !== "calm") { banner(N.n.name, N.n.sub, "legendary"); sound.play(id === "siren" ? "siren" : id === "fair" ? "hu_chime" : "nm_horn", 0.8, { rate: id === "siren" ? 0.55 : 0.8 }); if (id === "dark") { setTimeout(() => sound.play("nm_bang", 0.9), 300); F.shake(0.4); } } else if (old && old !== "calm") { banner("It's over", "For now", "epic"); sound.play("hu_gone", 0.6); } }
      if ((roofT -= dt) < 0) { roofT = 0.25; roof = boxesNear(me.x, me.z, 0.3).some(o => o.t === 0 && o.y0 > me.y + 1.6 && o.y0 < me.y + 26); }
      sound.bed("hush", 0.55); sound.bed("drone", 0.25 + N.k * 0.4); dark += ((id === "dark" ? 1 : 0) - dark) * min(1, dt * 5); busy += ((id === "fair" ? 1 : 0) - busy) * min(1, dt); site?.step(dt, t, me.x, me.y, me.z, dark, busy); red.style.opacity = N.k * (id === "still" && gazeAt(N.t) ? 0.55 : id === "siren" ? 0.22 + 0.16 * sin(t * 3.2) : id === "rain" ? 0.14 : 0);
      // now and then, somebody's behind you
      if ((said -= dt) < 0) { said = (id === "calm" ? 11 : 6) + random() * 13; const a = random() * 6.28, d = 7 + random() * 12; sound.play(voices[floor(random() * voices.length)], 0.55, { at: { x: me.x + sin(a) * d, y: me.y + 1.4, z: me.z + cos(a) * d }, far: 50, rate: 0.85 + random() * 0.25 }); if (random() < 0.3 && roof) sound.play(random() < 0.5 ? "hu_door_1" : "hu_door_2", 0.7, { at: { x: me.x - sin(a) * 6, y: me.y + 1, z: me.z - cos(a) * 6 }, far: 30 }); }
      if (id === "still") { const g = gazeAt(N.t); if (g !== gaze) { gaze = g; if (g === 1) { sound.play("hu_breath", 0.8); } if (g === 2) { sound.play("nm_string", 0.7); F.shake(0.2); } } say(g ? (g === 2 ? "Don't move" : "Get ready to stop") : null, g === 2 ? "It's looking right at you" : "It's about to look"); }
      else if (id === "rain") { say(N.t < 7 ? "Get under something" : roof ? null : "You're in the rain", N.t < 7 ? "Rain's coming, and it isn't water" : "Find a roof. Any roof"); }
      else if (id === "march" && (note -= dt) < 0) { note = 3.4; sound.play("/town/sfx/bellh_1", 0.5, { at: { x: P.x, y: 60, z: 60 }, far: 420, rate: 0.42 }); say(null); }
      else if (id === "siren" && (note -= dt) < 0) { note = 9; sound.play("siren", 0.8, { at: { x: P.x, y: 60, z: 60 }, far: 520, rate: 0.5 }); say(null); }
      else if (!["march", "siren"].includes(id)) say(null);
      // the fair plays its one song, a little out of tune
      if (id === "fair") { const [u, v] = HUSH.fair, d = hypot(me.x - P.x - u, me.z - v); sound.bed("crowd", max(0, 1 - d / 110) * 0.5); if ((fairT -= dt) < 0 && d < 170) { fairT = 0.27; note = (note + 1) % 16 | 0; sound.play("chime_a", 0.34, { at: { x: P.x + u + 20, y: planetHeight(P.x + u, v) + 3, z: v - 10 }, far: 170, rate: 0.62 * 2 ** (TUNE[note] / 12) * (1 + sin(t * 1.3) * 0.02) }); } } else sound.bed("crowd", 0);
      rain.visible = id === "rain" && N.k > 0.1; if (rain.visible) { rain.position.set(cam.position.x, cam.position.y - 12, cam.position.z); rain.material.opacity = 0.6 * N.k * (roof ? 0.35 : 1); drops.forEach((q, i) => { q[1] -= q[3] * dt * 1.7; if (q[1] < 0) q[1] += 26; rp.set([q[0], q[1], q[2], q[0] + 0.06, q[1] + 0.75, q[2]], i * 6); }); rainG.attributes.position.needsUpdate = true; }
    }
  };
}
/** The sun while you're standing on it: when it flares, everything goes white. */
export function makeSunside({ wrap, me, X, F, bits, real }) {
  const flash = $("div", { class: "sunflash", "aria-hidden": "true" }), box = $("div", { class: "hushbox sunny", hidden: "" }, $("b"), $("span")); wrap.append(flash, box); let was = 0;
  return { step(dt, t) { if (me.dim !== 40 || X.descent?.on) { if (!box.hidden || was) { box.hidden = true; flash.style.opacity = 0; was = 0; sound.bed("lava", 0); } return; } const f = flareAt(real()); sound.bed("lava", 0.4 + f * 0.25); if (f !== was) { was = f; if (f === 1) sound.play("stone_rumble", 0.8, { rate: 0.6 }); if (f === 2) { sound.play("/town/sfx/boom_2", 0.8, { rate: 0.5 }); F.shake(0.8); } box.hidden = !f; box.firstChild.textContent = f === 2 ? "Flare" : "It's about to flare"; box.lastChild.textContent = f === 2 ? "Stay under the blue roof" : "Get under a blue roof"; } const w = f === 2 ? 0.55 + 0.2 * sin(t * 9) : 0; flash.style.opacity = X.why?.cold ? w * 0.4 : w; if (f && random() < dt * 40) { const a = random() * 6.28, d = 6 + random() * 30, x = me.x + sin(a) * d, z = me.z + cos(a) * d; bits.burst({ x, y: planetHeight(x, z) + 0.5, z }, ["#fff4c0", "#ffb03a", "#ff6a1a"], { n: 5, v: 4, up: 14 + f * 6, s: 0.22, hot: 4, l: 1.2 }); } } };
}
