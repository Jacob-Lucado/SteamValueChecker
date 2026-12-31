// The screen while the island loads. Pictures of the place, somebody hopping along the bar, and something worth knowing.
// Only transforms and fades move here, so it keeps going while the game is busy building the world.
import { $, icon } from "./kit.js";
export const VIEWS = [
  ["plaza", "Hometown Plaza", "Where everybody ends up"], ["uptown", "Uptown", "Lights on all night"], ["speedway", "Thunder Speedway", "Bring something fast"], ["cloud", "Cloudbreak", "Eleven rocks in the sky"],
  ["ember", "Ember Isle", "The volcano's still on"], ["coral", "Coral Crown", "Warm water, soft sand"], ["castle", "Kingsreach", "There's something under the castle"], ["blossom", "Blossom Ridge", "Best seat for a sunrise"]
];
const RUNNERS = ["shark", "astro", "wizard", "rook"], KEYS = [[["W", "A", "S", "D"], "Move"], [["Space"], "Jump, then glide"], [["E"], "Use things"], [["M"], "Map"], [["T"], "Chat"]];
const mix = L => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
export function waiting(app, info, { tip, word, world, phone, keys = true }) {
  const L = mix(VIEWS).slice(0, 4), small = innerWidth * devicePixelRatio < 1500, src = k => `/town/load/${k}${small ? "-s" : ""}.webp`, runner = RUNNERS[Math.floor(Math.random() * RUNNERS.length)];
  const pics = L.map(([k], i) => $("i", { class: `waitpic n${i}` })), says = L.map(([, n, t], i) => $("div", { class: `wsay n${i}` }, $("b", { text: n }), $("small", { text: t })));
  // The first picture goes up as soon as it's here, and the others wait their turn so the island gets the connection.
  const put = i => { const im = new Image(); im.onload = () => { pics[i].style.backgroundImage = `url("${im.src}")`; if (!i) { box.classList.add("on"); for (let j = 1; j < L.length; j++) put(j); } }; im.src = src(L[i][0]); };
  const fill = $("u"), man = $("span", { class: "wman" }, $("img", { src: `/town/chars/${runner}.webp`, alt: "" })), track = $("div", { class: "wtrack", role: "progressbar", "aria-label": "Loading the island", "aria-valuemin": "0", "aria-valuemax": "100" }, fill, man), pct = $("b", { class: "wpct", text: "0%" }), step = $("span", { class: "wstep", "aria-live": "polite", text: "Finding the island" }), says_ = $("p", { text: tip() });
  const face = info.icon ? $("img", { class: "waitface", src: info.icon, alt: "" }) : $("span", { class: "waitface world" }, world ? icon("sun", 46) : (info.name || "?").slice(0, 1));
  const box = $("main", { class: "wait" }, $("div", { class: "waitpics", "aria-hidden": "true" }, pics), $("div", { class: "wtop" }, word(), $("div", { class: "wsays", "aria-hidden": "true" }, says)),
    $("section", { class: "wslab" }, track, $("div", { class: "waitrow" }, face, $("div", { class: "wname" }, $("h2", { text: info.name || "Hometown" }), step), pct), $("div", { class: "waitrow low" }, $("div", { class: "wtip" }, icon("star", 20), says_), phone || !keys ? null : $("div", { class: "wkeys" }, KEYS.map(([k, t]) => $("span", {}, k.map(x => $("kbd", { text: x })), t))))));
  app.replaceChildren(box); put(0); let was = 0; const turn = setInterval(() => { says_.classList.add("off"); setTimeout(() => { says_.textContent = tip(); says_.classList.remove("off"); }, 260); }, 6500);
  const at = k => { was = Math.max(was, Math.min(1, k)); const n = Math.round(was * 100); fill.style.transform = `scaleX(${was})`; man.style.transform = `translateX(${was * 100}%)`; pct.textContent = `${n}%`; track.setAttribute("aria-valuenow", n); };
  at(0.02); return { at, say(t) { if (step.textContent !== t) step.textContent = t; }, stop() { clearInterval(turn); } };
}
