// Little names that fade in when the mouse rests on a button, with the key that does the same thing.
import { $ } from "./kit.js";
const { max, min } = Math;
/** What each button's name goes with on the keyboard, and a line about it when the name alone doesn't say enough. */
const KEYS = { "Open the map": ["KeyM"], Bag: ["Tab"], Wardrobe: ["KeyO", "Clothes, characters and companions"], "Your profile": ["Quote"], Badges: [null, "What you've earned, and the ones for sale"], "Big screen and radio": ["KeyV", "Put on videos, songs and stations"], Emotes: ["KeyG"], Menu: ["Escape", "Settings, help, and things to claim"], "Full screen": ["KeyK"], "Leave full screen": ["KeyK"], "People here": [null, "Who's on the island"], "Staff tools": [null, "Pranks, rules and reports"], "Turn on voice chat": ["KeyU"], "Mute your microphone": ["KeyU"], "Unmute your microphone": ["KeyU"], Material: ["KeyF", "Wood, stone or iron"], Quests: ["KeyJ"] };
export function makeTips({ wrap, keyName, on = () => true }) {
  const box = $("div", { class: "tip", "aria-hidden": "true" }); wrap.append(box); let at = null, timer = 0, warm = 0;
  const hide = () => { clearTimeout(timer); if (at && box.classList.contains("on")) warm = performance.now(); at = null; box.classList.remove("on"); };
  function show(b) {
    if (!b.isConnected || !on()) return hide(); const name = b.dataset.tip || b.getAttribute("aria-label") || "", seen = b.textContent.trim(), num = b.matches(".slot") ? b.querySelector("kbd")?.textContent : null, [k, more] = KEYS[name] ?? [], key = num || (k ? keyName(k) : "");
    if (!name || (seen.toLowerCase().includes(name.toLowerCase()) && !key && !more)) return; box.replaceChildren($("span", {}, name), key ? $("kbd", { text: key }) : "", more ? $("small", { text: more }) : ""); box.classList.remove("on"); box.style.left = "0px"; box.style.top = "0px";
    const r = b.getBoundingClientRect(), W = wrap.getBoundingClientRect(), q = box.getBoundingClientRect(), under = r.bottom + q.height + 14 < W.bottom && r.top < W.top + W.height * 0.7, x = min(W.right - q.width - 8, max(W.left + 8, r.left + r.width / 2 - q.width / 2)), y = under ? r.bottom + 9 : max(W.top + 6, r.top - q.height - 9);
    box.style.left = `${x - W.left}px`; box.style.top = `${y - W.top}px`; box.classList.toggle("over", !under); box.classList.add("on");
  }
  wrap.addEventListener("pointerover", e => {
    if (e.pointerType === "touch") return; const b = e.target.closest?.("button[aria-label], button[data-tip], button[title], a[aria-label], a[title], [data-tip]"); if (b === at) return; hide(); if (!b || !wrap.contains(b) || b === box) return;
    if (b.title) { b.dataset.tip = b.title; b.removeAttribute("title"); } /* the browser's own yellow box would come up as well */ at = b; timer = setTimeout(() => at === b && show(b), performance.now() - warm < 500 ? 60 : 380);
  });
  wrap.addEventListener("pointerleave", hide); for (const k of ["pointerdown", "keydown", "wheel"]) addEventListener(k, hide, { capture: true, passive: true });
  wrap.addEventListener("focusin", e => { if (e.target.matches?.("button[aria-label]:focus-visible")) { hide(); at = e.target; timer = setTimeout(() => at === e.target && show(at), 380); } }); wrap.addEventListener("focusout", hide); return { hide };
}
