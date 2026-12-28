// How big each part of the screen is and where it sits, and the view where you drag them about.
const { min, max, round, hypot } = Math, clamp = (v, a, b) => max(a, min(b, v));
/** Every part: its name, and what belongs to it. Parts with no boxes only change size. */
export const PARTS = {
  map: ["Map and quest", [".topl .mini", ".topl .where", ".track"]], top: ["Buttons along the top", [".topr", ".wchip"]], compass: ["Compass", [".compass"]],
  me: ["Health", [".vitals"]], bar: ["What you're carrying", [".botr"]], chat: ["Chat", [".botl .log", ".botl .chat"]],
  mini: ["Health line and hand", null], say: ["Messages and prompts", null], tags: ["Names and numbers", null], win: ["Windows and menus", null], touch: ["Touch buttons", null]
};
export const SMALL = 0.5, BIG = 2;
export const partOf = (o, k) => ({ s: 1, x: 0, y: 0, ...(o.parts?.[k] ?? {}) });
export const isPlain = o => (o.ui ?? 1) === 1 && Object.keys(o.parts ?? {}).every(k => { const p = partOf(o, k); return p.s === 1 && !p.x && !p.y; });

export function makeLayout({ $, icon, wrap, opts, phone, save, sound }) {
  let z = 1, box = null, raf = 0; const list = Object.keys(PARTS).filter(k => phone || k !== "touch"), seen = e => { const b = e.getBoundingClientRect(); return b.width > 2 && b.height > 2 ? b : null; };
  const rect = k => { let l = 1e9, t = 1e9, r = -1e9, b = -1e9; for (const s of PARTS[k][1] ?? []) for (const e of wrap.querySelectorAll(s)) { if (getComputedStyle(e).visibility === "hidden") continue; const q = seen(e); if (q) { l = min(l, q.left); t = min(t, q.top); r = max(r, q.right); b = max(b, q.bottom); } } return r > l ? { l, t, r, b, w: r - l, h: b - t } : null; };
  const shift = (k, x, y) => { wrap.style.setProperty(`--x-${k}`, `${x.toFixed(1)}px`); wrap.style.setProperty(`--y-${k}`, `${y.toFixed(1)}px`); };
  function place(k) { const p = partOf(opts, k), v = clamp(Number(p.s) || 1, SMALL, BIG); const room = k === "win" ? max(1.12, min(wrap.clientWidth / 620, wrap.clientHeight / 380)) : 9; wrap.style.setProperty(`--z-${k}`, min(room, z * v).toFixed(3)); if (PARTS[k][1]) shift(k, p.x * wrap.clientWidth, p.y * wrap.clientHeight); }
  /** Pulls a part back when a smaller window would leave it hanging off the edge. */
  function keep(k) { const p = partOf(opts, k); if (!PARTS[k][1] || (!p.x && !p.y)) return; const q = rect(k); if (!q) return; const W = innerWidth, H = innerHeight, dx = q.w > W ? 0 : max(0, 4 - q.l) - max(0, q.r - W + 4), dy = q.h > H ? 0 : max(0, 4 - q.t) - max(0, q.b - H + 4); if (dx || dy) shift(k, p.x * wrap.clientWidth + dx, p.y * wrap.clientHeight + dy); return [dx, dy]; }
  const set = (k, v) => { opts.parts = { ...(opts.parts ?? {}), [k]: { ...partOf(opts, k), ...v } }; place(k); };
  const reset = k => { if (k) { const q = { ...opts.parts }; delete q[k]; opts.parts = q; place(k); } else { opts.parts = {}; for (const q of list) place(q); } save(); };
  const api = {
    list, set, reset, get: k => partOf(opts, k), get on() { return Boolean(box); }, get host() { return box; },
    /** The size everything starts from. */
    size(v) { z = v; for (const k of list) place(k); requestAnimationFrame(() => { for (const k of list) keep(k); }); },
    /** The view where you drag things about. resize sets the size of everything; done runs when you're finished. */
    edit({ resize, done }) {
      if (box) return; const B = new Map(), all = $("output"), ui = $("input", { type: "range", min: SMALL, max: BIG, step: 0.05, "aria-label": "Everything", oninput: e => { opts.ui = Number(e.target.value); resize(); } });
      const settle = k => { const d = keep(k); if (d && (d[0] || d[1])) { const p = partOf(opts, k); set(k, { x: p.x + d[0] / wrap.clientWidth, y: p.y + d[1] / wrap.clientHeight }); } save(); }, grow = (k, s) => { set(k, { s: clamp(round(s * 20) / 20, SMALL, BIG) }); };
      for (const k of list) { if (!PARTS[k][1]) continue; const pc = $("em"), grip = $("i", { class: "grip", "aria-hidden": "true" }), n = $("div", { class: "lbox", tabindex: "0", role: "group", "aria-label": `${PARTS[k][0]}. Arrow keys move it, plus and minus resize it.` }, $("span", {}, PARTS[k][0], pc), $("button", { type: "button", class: "lundo", "aria-label": `Put ${PARTS[k][0].toLowerCase()} back`, onclick: () => { reset(k); sound.play("select_2", 0.2); } }, icon("undo", 15)), grip); let from = null;
        n.addEventListener("pointerdown", e => { if (e.button || e.target.closest(".lundo")) return; e.preventDefault(); n.focus({ preventScroll: true }); n.setPointerCapture(e.pointerId); const q = rect(k), p = partOf(opts, k); if (!q) return; const cx = q.l + q.w / 2, cy = q.t + q.h / 2; from = { big: e.target === grip, x: e.clientX, y: e.clientY, p, cx, cy, d: max(20, hypot(e.clientX - cx, e.clientY - cy)) }; n.classList.add("held"); });
        n.addEventListener("pointermove", e => { if (!from) return; if (from.big) { grow(k, from.p.s * hypot(e.clientX - from.cx, e.clientY - from.cy) / from.d); const q = rect(k); if (q) { const p = partOf(opts, k); set(k, { x: p.x + (from.cx - q.l - q.w / 2) / wrap.clientWidth, y: p.y + (from.cy - q.t - q.h / 2) / wrap.clientHeight }); } } else set(k, { x: from.p.x + (e.clientX - from.x) / wrap.clientWidth, y: from.p.y + (e.clientY - from.y) / wrap.clientHeight }); });
        const drop = () => { if (!from) return; from = null; n.classList.remove("held"); settle(k); }; n.addEventListener("pointerup", drop); n.addEventListener("pointercancel", drop);
        n.addEventListener("wheel", e => { e.preventDefault(); grow(k, partOf(opts, k).s + (e.deltaY < 0 ? 0.05 : -0.05)); settle(k); }, { passive: false });
        n.addEventListener("keydown", e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], g = { "+": 0.05, "=": 0.05, "-": -0.05, _: -0.05 }[e.key]; if (!d && !g) return; e.preventDefault(); e.stopPropagation(); const p = partOf(opts, k), s = e.shiftKey ? 30 : 8; if (d) set(k, { x: p.x + d[0] * s / wrap.clientWidth, y: p.y + d[1] * s / wrap.clientHeight }); else grow(k, p.s + g); settle(k); });
        B.set(k, [n, pc]); }
      box = $("div", { class: "lay" }, ...[...B.values()].map(q => q[0]), $("div", { class: "laybar" }, $("p", {}, $("b", { text: "Drag anything to move it" }), phone ? "Pull its corner to make it bigger or smaller." : "Pull its corner or scroll over it to resize it."), $("label", {}, "Everything", ui, all), $("div", { class: "row tight" }, $("button", { type: "button", class: "btn alt small", onclick: () => { opts.ui = 1; reset(); resize(); } }, "Put it all back"), $("button", { type: "button", class: "btn small", onclick: () => api.end() }, "Done")))); wrap.append(box); wrap.classList.add("laying");
      (function draw() { raf = requestAnimationFrame(draw); ui.value = String(opts.ui ?? 1); all.textContent = `${round((opts.ui ?? 1) * 100)}%`; for (const [k, [n, pc]] of B) { const q = rect(k), p = partOf(opts, k); n.hidden = !q; if (!q) continue; Object.assign(n.style, { left: `${q.l - 5}px`, top: `${q.t - 5}px`, width: `${q.w + 10}px`, height: `${q.h + 10}px` }); pc.textContent = `${round(p.s * 100)}%`; n.classList.toggle("low", q.t < 34); n.querySelector(".lundo").hidden = p.s === 1 && !p.x && !p.y; } })();
      api.done = done;
    },
    end(quiet) { if (!box) return; cancelAnimationFrame(raf); box.remove(); box = null; wrap.classList.remove("laying"); save(); if (!quiet) api.done?.(); }
  };
  return api;
}
