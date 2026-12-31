// What the browser is drawing with, and what to do when it can't keep up.
import { $ } from "./kit.js";
let known = null;
/** The graphics card the browser says it's using: { name, kind }. kind is soft (none at all), light (built into the processor), small (not much memory), or fine. */
export function card() {
  if (known) return known; let name = ""; try { const gl = document.createElement("canvas").getContext("webgl2", { powerPreference: "high-performance" }), x = gl?.getExtension("WEBGL_debug_renderer_info"); name = String(gl?.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ""); gl?.getExtension("WEBGL_lose_context")?.loseContext(); } catch { /* it'll say so itself soon enough */ }
  const short = name.replace(/^ANGLE \([^,]+,\s*/, "").replace(/\s*(\(0x[0-9a-f]+\)|Direct3D|vs_|ps_|D3D|OpenGL|, or similar).*$/i, "").replace(/\((R|TM)\)/gi, "").replace(/\)$/, "").trim();
  const kind = /swiftshader|llvmpipe|software|basic render/i.test(name) ? "soft" : /intel/i.test(name) && !/arc/i.test(name) || /radeon(\(tm\))? (graphics|vega \d+ graphics)|radeon(\(tm\))? r[2-7] graphics/i.test(name) ? "light" : /geforce (mx|gt |gtx (9[0-6]0|1050|1650)|rtx (2050|3050))|radeon (rx (4[56]0|5[56]0|6[45]00)|pro)/i.test(name) ? "small" : "fine";
  return known = { name: short, kind };
}
/** Where to start on a PC nobody's set up yet. */
export const startAt = () => ({ soft: "fast", light: /iris|radeon/i.test(card().name) ? "balanced" : "fast", small: "balanced", fine: "best" })[card().kind];
const NAMES = { fast: "Fast", balanced: "Balanced", best: "Best", ultra: "Ultra" }, DOWN = { ultra: "best", best: "balanced", balanced: "fast" };
/** Watches how it's running. step(now) goes in every picture. set(k) changes the quality. */
export function makeRescue({ opts, set, toast, wrap, busy }) {
  let t0 = 0, n = 0, last = 0, calm = 0, low = 0, told = false;
  function note() {
    if (told) return; told = true; const c = card(), soft = c.kind === "soft", out = $("div", { class: "bigmsg" }), shut = () => out.remove(); if (document.pointerLockElement) document.exitPointerLock();
    out.append($("div", { class: "msgcard" }, $("h2", { text: soft ? "Your graphics card isn't helping" : "This is running slowly" }), $("p", { text: soft ? "Your browser is drawing the whole island without a graphics card, so it'll be slow whatever you pick. In Chrome, Edge or Opera, open Settings, search for \"graphics acceleration\", turn it on, and start the browser again." : `Your browser is using ${c.name || "the graphics built into your PC"}. If your PC has a stronger card too, tell Windows to use it: Settings, System, Display, Graphics, pick your browser, Options, High performance. Then start the browser again.` }), $("p", { text: "On a laptop, plugging it in helps a lot as well." }), $("button", { type: "button", class: "btn", onclick: shut, text: "Got it" }))); wrap.append(out);
  }
  return { note, step(now) {
    const d = now - last; last = now; if (busy() || document.hidden || d > 4000) { t0 = 0; calm = now + 7000; return; } if (now < calm) return; if (!t0) { t0 = now; n = 0; return; } n++; const took = now - t0; if (took < 5000) return; const fps = n * 1000 / took; t0 = 0; low = fps < 24 ? low + 1 : 0; if (low < 2 && fps > 10) return; low = 0; calm = now + 9000; const at = opts.preset;
    const to = at === "own" ? null : fps < 11 ? (at === "fast" ? null : "fast") : DOWN[at] ?? null; if (to && !opts.picked) { set(to); toast(`It was running slowly, so the picture's on ${NAMES[to]} now. You can change it under Settings, Picture.`, "good"); if (card().kind === "light" && fps < 11) note(); return; }
    if (to && !told) { told = true; toast("It's running slowly. Settings, Picture, then Fast or Balanced will help a lot."); } else if (!to && ["soft", "light"].includes(card().kind)) note();
  } };
}
