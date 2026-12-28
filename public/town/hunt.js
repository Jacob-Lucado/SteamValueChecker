// Prop hunt, as you see it: the furniture standing about, the clock, what you've turned into, and the blindfold while people hide.
import * as T from "/activity/three-0.187-full.js";
import { geo } from "/activity/stickart.js";
import { stuff } from "./stuff.js";
import { $, icon, sound } from "./kit.js";
import { height } from "./land.js";
import { groundAt } from "./solid.js";
import { ARENAS, PROPS_, HUNT } from "./huntlist.js";
const { sin, cos, hypot, min, max, abs, ceil, floor, random, atan2 } = Math, HUES = ["#e8573c", "#4da3ff", "#ffcf33", "#7ccf3f", "#ff6fae", "#8a5cf0"];

export function makeHunt({ scene, me, people, send, X, H, real, wrap, bits, toast, banner, pranks, flip, phone }) {
  let want = "seek", v = null, mine = null, k = null, whistled = 0; const props = new Map(), root = new T.Group(); scene.add(root);
  const big = $("b"), small = $("span"), act = $("button", { type: "button", class: "btn small" }), quit = $("button", { type: "button", class: "btn small alt", text: "Leave", onclick: () => send({ t: "hunt", do: "leave" }) }), strip = $("div", { class: "arstrip huntbar", hidden: true, role: "status" }, icon("eye", 22), $("div", {}, big, small), act, quit), blind = $("div", { class: "blind", hidden: true }, $("b"), $("span", { text: "No peeking. They're finding somewhere to hide." })); wrap.append(blind, strip);
  const role = () => v?.who.find(w => w[0] === H.you)?.[2] ?? null, say = n => PROPS_[n].toLowerCase(), an = w => (/^[aeiou]/.test(w) ? "an" : "a");
  function drop(id) { const o = props.get(id); if (!o) return null; props.delete(id); o.g.removeFromParent(); return o; }
  function wear(o) { o.m?.removeFromParent(); const mt = stuff({ solo: true }); mt.userData.u.uPaint.value.set(HUES[o.id % HUES.length]); mt.userData.u.uHot.value = 1; o.m = new T.Mesh(geo(o.k), mt); o.m.castShadow = o.m.receiveShadow = true; o.g.add(o.m); }
  function put([id, kind, x, z, q, y]) { const o = { id, k: kind, g: new T.Group(), x, z, q, tx: x, tz: z, tq: q, wob: 0 }; o.y = o.ty = floorAt(x, z, y); o.g.position.set(x, o.y, z); o.g.rotation.y = q; root.add(o.g); wear(o); props.set(id, o); }
  const floorAt = (x, z, y) => groundAt(x, z, max(height(x, z) + 1.2, (y || -99) + 0.6), 0.2), puff = (o, c) => { bits.puff({ x: o.x, y: o.y + 0.8, z: o.z }, c, { n: 16, v: 3, s: 0.9 }); };
  function clear() { for (const id of [...props.keys()]) drop(id); mine = null; }
  /** What you've turned into. Only you see it from here; everybody else sees one more piece of furniture. */
  function dress(n) { const p = people.get(H.you); if (!p) return; k = n; p.trick = n ? { prop: n } : null; pranks.dress(p); }
  function strips() {
    const on = Boolean(v) && !flip.on, r = role(); strip.hidden = !on || (!r && v.st !== "wait" && hypot(me.x - ARENAS[v.a][0][0], me.z - ARENAS[v.a][0][1]) > 80); if (!on) { blind.hidden = true; return; } const left = max(0, ceil((v.at - real()) / 1000)), t = `${floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    blind.hidden = !(v.st === "hide" && r === "seek" && v.who.some(w => w[2] === "hide")); if (!blind.hidden) blind.firstChild.textContent = String(left);
    big.textContent = v.st === "wait" ? `Prop hunt at ${v.name}` : v.st === "done" ? (v.won === "seek" ? "The hunters found everybody" : "The hiders got away with it") : v.st === "hide" ? (r === "hide" ? `Hide! ${left}` : `Starting in ${left}`) : `${t}, ${v.left} of ${v.of} still hidden`;
    small.textContent = v.st === "wait" ? `${v.who.length} in. Starts in ${left}. ${r ? (want === "hide" ? "You asked to hide" : want === "seek" ? "You asked to look" : "") : ""}`.trim() : v.st === "done" ? "Another one?" : r === "hide" ? `You're ${an(say(k ?? "barrel"))} ${say(k ?? "barrel")}. ${v.st === "hide" ? "Blend in" : "Keep still when they're close"}` : r === "seek" ? "Some of this furniture is breathing. Wrong guesses cost time" : r === "out" ? "They found you. Watch the rest" : "In progress";
    const go = v.st === "wait" && !r ? ["Join", () => { want = null; send({ t: "hunt" }); }] : v.st === "wait" ? [want === "hide" ? "Look instead" : "Hide instead", () => { want = want === "hide" ? "seek" : "hide"; send({ t: "hunt", do: "side", side: want }); }] : v.st === "done" ? ["Play again", () => send({ t: "hunt", side: want })] : null; act.hidden = !go; if (go) { act.textContent = go[0]; act.onclick = go[1]; } quit.hidden = !r || v.st === "done";
  }
  return {
    get on() { return Boolean(role()); }, get v() { return v; }, get hiding() { return role() === "hide" && ["hide", "seek"].includes(v.st); },
    join: side => { want = side ?? null; send({ t: "hunt", side }); }, leave: () => send({ t: "hunt", do: "leave" }),
    on_(m) {
      const e = m.e ?? m.t;
      if (e === "hunt") {
        const was = v, r0 = role(); v = m.v; const r = role(); if (!v) { clear(); if (k) dress(null); return strips(); } if (v.st === "hide" && was?.st !== "hide") { clear(); if (r) { banner(r === "seek" ? "You're looking" : "You're hiding", r === "seek" ? "Walk up to anything suspicious and check it" : "Change what you are, then find a good spot", "epic"); sound.play("jump_roll", 0.4); } }
        if (v.st === "seek" && was?.st === "hide" && r) { sound.play("bell", 0.5); if (r === "seek") toast("Go! Find them."); else if (r === "hide") toast("They're coming."); } if (k && r !== "hide") { dress(null); if (r0 === "hide" && r === "out") sound.play("vibraphone_defeated", 0.4); } return strips();
      }
      if (e === "huntprops") { clear(); mine = m.mine; for (const q of m.L) { if (q[0] === mine) { if (k !== q[1]) dress(q[1]); continue; } put(q); } return; }
      if (e === "huntme") { dress(m.k); sound.play("whoosh_1", 0.35, { rate: 1.5 }); return strips(); }
      if (e === "huntend") { const r = role(); for (const id of m.show) { const o = props.get(id); if (o) { o.wob = 9; o.glow = true; } } if (r) { const won = (m.won === "seek") === (r === "seek"); banner(m.won === "seek" ? "All found" : "Time's up", m.won === "seek" ? (r === "seek" ? `${HUNT.all} credits for everyone who was looking` : "Better luck next time") : `${m.L} never got found`, won ? "legendary" : ""); sound.play(won && r !== "out" ? "vibraphone_level_complete" : "vibraphone_defeated", 0.6); } return; }
      const o = props.get(m.id ?? m.m?.[0]);
      if (e === "huntmv") { if (o) { [, o.tx, o.tz, o.tq] = m.m; o.ty = floorAt(o.tx, o.tz, m.m[4]); if (m.m[4] && m.m[4] > o.ty + 0.3) o.ty = m.m[4]; } return; }
      if (e === "huntsq") { if (o) o.wob = 0.9; sound.play("elastic_twang", m.loud ? 0.6 : 0.34, { at: { x: m.x, y: height(m.x, m.z) + 0.6, z: m.z }, rate: m.loud ? 2.1 : 2.6, far: 46 }); return; }
      if (e === "huntis") { if (o) { o.k = m.k; wear(o); puff(o, "#ffffff"); } return; }
      if (e === "huntgot") { const q = drop(m.id); if (q) { puff(q, "#ffe27a"); bits.burst({ x: q.x, y: q.y + 1, z: q.z }, ["#ffcf33", "#ff6fae", "#4de3ff"], { n: 40, v: 5, up: 5, s: 0.12, hot: 1.8 }); } sound.play("coin_collect", 0.5); if (role()) toast(m.name ? `${m.who} found ${m.name}` : `${m.who} found one`, m.by === H.you ? "good" : undefined); return; }
      if (e === "huntno") { const q = drop(m.id); if (q) { puff(q, "#b9a68a"); bits.burst({ x: q.x, y: q.y + 0.6, z: q.z }, ["#8a6238", "#c9a27a"], { n: 24, v: 4, up: 3, s: 0.14 }); sound.play("wood_small_drop", 0.6, { at: q }); } if (m.by === H.you) toast(`Just ${an(say(q?.k ?? "crate"))} ${say(q?.k ?? "crate")}. That cost ${m.cost ?? 6} seconds.`); return; }
      if (e === "huntgone") drop(m.id);
    },
    around(add, near) {
      const r = role(); if (!v || !r || me.mode !== "foot") return; if (r === "seek" && v.st === "seek") for (const o of props.values()) if (abs(o.x - me.x) < 4 && abs(o.z - me.z) < 4) add(near(o.x, me.y, o.z, HUNT.reach) - 1.6, `Check the ${say(o.k)}`, () => send({ t: "hunt", do: "check", id: o.id }), "eye");
      if (r === "hide" && v.st === "hide") add(-1.5, "Turn into something else", () => send({ t: "hunt", do: "turn" }), "swap"); else if (r === "hide" && v.st === "seek" && real() - whistled > HUNT.whistle) add(-1.5, "Whistle for 5 credits, if you dare", () => { whistled = real(); send({ t: "hunt", do: "whistle" }); sound.play("elastic_twang", 0.5, { rate: 2.1 }); }, "note");
    },
    step(dt, t) {
      if (!v) { if (!strip.hidden) strips(); return; } strips(); for (const o of props.values()) {
        const q = 1 - Math.exp(-dt * 12); o.x += (o.tx - o.x) * q; o.z += (o.tz - o.z) * q; o.y += (o.ty - o.y) * q; o.q += atan2(sin(o.tq - o.q), cos(o.tq - o.q)) * q; o.g.position.set(o.x, o.y, o.z); o.g.rotation.y = o.q; o.wob = max(0, o.wob - dt); const w = min(1, o.wob * 2); o.m.rotation.z = w ? sin(t * 26) * 0.09 * w : 0; o.m.scale.set(1 + w * 0.05 * sin(t * 31), 1 - w * 0.06 * sin(t * 31), 1 + w * 0.05 * sin(t * 31));
        if (o.glow && random() < dt * 14) bits.add({ x: o.x + (random() - 0.5) * 1.4, y: o.y + random() * 1.8, z: o.z + (random() - 0.5) * 1.4, vy: 1.2, l: 0.8, s0: 0.12, s1: 0.02, c: [6, 4.4, 1.2], a: 1 });
      } void phone;
    }
  };
}
