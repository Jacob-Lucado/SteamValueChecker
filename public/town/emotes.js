// The emote menu: a column at the side with a little figure doing each dance, so you can see what you're picking.
import { $, icon, store } from "./kit.js";
import { EMOTES, sketch, isDance } from "./folk.js";
const NAME = Object.fromEntries(EMOTES.map(e => [e[0], e[1]]));
export function makeEmotes(host, { pick, closed, turn, phone }) {
  let tab = "dance", raf = 0, list = [], last = store.get("emotes", ["dance", "wave", "shuffle", "disco", "backflip", "airguitar", "clap", "handstand", "headbang"]).filter(k => NAME[k]).slice(0, 9), on = null;
  const card = (k, i = -1) => { const c = $("canvas", { width: 128, height: 144 }), b = $("button", { type: "button", class: on === k ? "on" : "", onclick: () => choose(k) }, c, $("span", { text: NAME[k] }), i >= 0 && !phone ? $("kbd", { text: String(i + 1) }) : null); list.push({ k, g: c.getContext("2d"), c, b }); return b; };
  function choose(k) { on = k; pick(k); const at = last.indexOf(k); if (at < 0) { last = [k, ...last].slice(0, 9); store.set("emotes", last); } for (const q of list) q.b.classList.toggle("on", q.k === k); }
  function draw() {
    list = []; const all = EMOTES.filter(e => e[2] === tab), body = $("div", { class: "ebody" }, tab === "last" ? $("p", { class: "hint", text: phone ? "The last nine you used." : "The last nine you used. While this is open, press 1 to 9." }) : null, $("div", { class: "egrid" }, tab === "last" ? last.map((k, i) => card(k, i)) : all.map(e => card(e[0]))));
    host.replaceChildren($("div", { class: "eback", onclick: close, onpointermove: e => { if (e.buttons) turn(e.movementX); } }), $("section", { class: "ebox", role: "dialog", "aria-label": "Emotes" }, $("header", {}, $("div", { class: "tabs" }, [["dance", "Dances"], ["move", "Moves"], ["last", "Recent"]].map(([k, n]) => $("button", { type: "button", class: tab === k ? "on" : "", onclick: () => { tab = k; draw(); } }, n))), $("button", { type: "button", class: "x", "aria-label": "Close", onclick: close }, icon("close", 18))), body, $("footer", {}, phone ? "Tap one. Walk to stop." : "Click one and keep browsing. Walk to stop.")));
  }
  let was = 0; function loop(now) { raf = requestAnimationFrame(loop); if (now - was < 45) return; was = now; const box = host.querySelector(".ebody")?.getBoundingClientRect(); if (!box) return; for (const q of list) { const r = q.c.getBoundingClientRect(); if (r.bottom < box.top || r.top > box.bottom) continue; sketch(q.g, q.k, now / 1000 + (isDance(q.k) ? 0 : q.k.length * 0.3), 128, 144, on === q.k ? "#0d1b3a" : "#ffffff"); } }
  function open() { if (!host.hidden) return; document.exitPointerLock?.(); host.hidden = false; draw(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); host.querySelector(".egrid button")?.focus({ preventScroll: true }); }
  function close() { if (host.hidden) return; host.hidden = true; host.replaceChildren(); cancelAnimationFrame(raf); list = []; on = null; closed(); }
  return { open, close, digit: n => { if (last[n - 1]) choose(last[n - 1]); } };
}
