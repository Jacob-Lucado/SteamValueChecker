// Says what's playing when music starts near you, with a way to turn it off for yourself and nobody else.
import { $, icon } from "./kit.js";
export function makeNearMusic({ X, screens, el, opts, phone }) {
  const off = screens.off, told = new Map(); let now = null, t = 0, card = null, since = 0;
  /** Whatever's loudest where you're standing. */
  function find() {
    const L = [], tv = screens.playing(), home = X.homeradio?.playing; if (tv && (screens.level > 0.03 || off.has("tv"))) L.push({ k: "tv", id: `tv${tv.v.id}`, name: tv.v.title, by: tv.v.by, where: tv.key === "plaza" || tv.key === "cast" ? "on the plaza screen" : "on a screen nearby", v: off.has("tv") ? 0.04 : screens.level }); if (home && (home.near > 0.05)) L.push({ k: "home", id: `h${home.name}`, name: home.name, where: "on a radio next to you", v: home.near }); if (screens.radio && screens.ear.on && (screens.ear.volume > 0.03)) L.push({ k: "radio", id: `r${screens.radio.name}`, name: screens.radio.name, by: screens.radio.by, where: "on the island's radio", v: screens.ear.volume }); return L.sort((a, b) => b.v - a.v)[0] ?? null;
  }
  const shut = () => { card?.remove(); card = null; };
  function show(q, ms = 9000) {
    shut(); const quiet = off.has(q.k), n = card = $("div", { class: "toast nowp", role: "status" }, icon("note", 26), $("span", {}, $("small", { text: quiet ? "Muted, only for you" : `Playing ${q.where}` }), $("b", { text: q.name || "Music" })), $("button", { type: "button", onclick: () => toggle(q) }, quiet ? "Unmute" : "Mute", phone ? null : $("kbd", { text: X.keyName("Backslash") }))); el.toasts.append(n); setTimeout(() => n.classList.add("out"), ms); setTimeout(() => { n.remove(); if (card === n) card = null; }, ms + 500);
  }
  function toggle(q = now) { if (!q) { const k = [...off][0]; if (!k) return X.toast("There's no music near you."); off.clear(); return X.toast("You can hear the music again."); } off.has(q.k) ? off.delete(q.k) : off.add(q.k); show(q, 3500); }
  return {
    toggle,
    step(dt) { t -= dt; if (t > 0) return; t = 0.5; const q = find(); if (q?.id !== now?.id) { now = q; since = 0; if (!q) shut(); return; } if (!q) return; now = q; since += 0.5; if (since !== 1 || !opts.nowPlaying || off.has(q.k) || X.panels.open) return; const at = performance.now(); if (at - (told.get(q.id) ?? -1e9) < 240_000) return; told.set(q.id, at); if (told.size > 60) told.delete(told.keys().next().value); show(q); }
  };
}
