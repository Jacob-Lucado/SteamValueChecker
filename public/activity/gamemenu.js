// The Arcade's game menu: Esc (or the ⚙ button) in any game opens it. Sound levels, mouse sensitivity, field of view,
// graphics and key bindings live here, are saved in this browser, and apply to every game. The game that's running
// tells the menu what it can use (its actions for key bindings, its renderer and camera for graphics). These games
// are live with other people, so the menu holds your controls off while it's open but the game itself keeps going.
const STORE = "svc_arcade_settings";
const DEFAULTS = { master: 0.8, music: 0.6, effects: 0.9, sens: 1, invertY: false, fov: 0, quality: "high", scale: 1, shadows: true, fps: false, viewDist: 0, binds: {} };
export const settings = (() => { let s = {}; try { s = JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch { s = {}; } return { ...DEFAULTS, ...s, binds: { ...(s.binds ?? {}) } }; })();
const subs = new Set();
export const onSettings = fn => { subs.add(fn); return () => subs.delete(fn); };
function save() { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* private mode */ } for (const f of subs) { try { f(settings); } catch { /* one bad listener can't stop the rest */ } } applyGraphics(); }
const QUALITY = { low: { scale: 0.6, shadows: false }, medium: { scale: 0.8, shadows: true }, high: { scale: 1, shadows: true } };

// ---- the game that's running ----
let game = null; // { id, name, actions: [{ id, label, key }], look, fov, view, renderer, scene, camera, onOpen, onClose, resume }
let h = null, panel = null, opened = false, fpsEl = null;
const touchy = () => window.matchMedia?.("(pointer: coarse)").matches;

/** A game says it's running and what the menu can do for it. Returns its handle (call .done() when it goes). */
export function useMenu(g) {
  game = { actions: [], ...g }; applyGraphics(); fpsShow();
  const handle = {
    get isOpen() { return opened && game === me; },
    open: () => open(), close: () => close(),
    /** look speed for a base sensitivity, with the player's multiplier and invert */
    sens: base => base * settings.sens, invY: () => (settings.invertY ? -1 : 1),
    /** the field of view to use: the player's choice, or the game's own */
    fov: base => (settings.fov > 0 ? settings.fov : base),
    viewDist: def => (settings.viewDist > 0 ? settings.viewDist : def),
    keyFor: action => bindOf(game.actions.find(a => a.id === action)),
    done() { if (game === me) { close(true); game = null; fpsShow(); } }
  };
  const me = game; return handle;
}
const bindOf = a => (a ? settings.binds[game.id]?.[a.id] ?? a.key : null);
// key caps from the keyboard icon set, where there's one for the key
const KEYFILE = { " ": "space", shift: "shift", control: "ctrl", alt: "alt", tab: "tab", enter: "enter", escape: "esc", arrowup: "up", arrowdown: "down", arrowleft: "left", arrowright: "right", backspace: "backspace", delete: "del", insert: "ins", home: "home", end: "end", pageup: "pageup", pagedown: "pagedown", capslock: "capslock",
  "-": "minus", "+": "plus", "/": "slash", ";": "semicolon", "[": "brackets_l", "]": "brackets_r", "`": "tilde", "'": "quotation", "*": "asterisk", "?": "question_mark" };
const keyFile = k => KEYFILE[k] ?? (/^[a-z0-9]$/.test(k ?? "") || /^f([1-9]|1[0-2])$/.test(k ?? "") ? k : null);
const keyCap = k => { const f = keyFile(k); return f ? h("img", { class: "gm-cap" + (["space", "shift", "tab", "enter", "ctrl", "alt", "backspace", "capslock"].includes(f) ? " wide" : ""), src: `./keys/${f}.png`, alt: keyName(k), title: keyName(k) }) : h("span", { class: "gm-captext", text: keyName(k) }); };
const keyName = k => (k === " " ? "Space" : k === "shift" ? "Shift" : k === "control" ? "Ctrl" : k === "alt" ? "Alt" : k === "tab" ? "Tab" : k === "enter" ? "Enter" : k?.startsWith("arrow") ? `${k.slice(5, 6).toUpperCase()}${k.slice(6)} arrow` : (k ?? "").toUpperCase());

function applyGraphics() {
  const r = game?.renderer; if (!r) return;
  const q = QUALITY[settings.quality] ?? { scale: settings.scale, shadows: settings.shadows };
  const cap = touchy() ? 1.5 : 2, base = Math.min(cap, window.devicePixelRatio || 1);
  try { r.setPixelRatio(Math.max(0.4, base * (settings.quality === "custom" ? settings.scale : q.scale))); } catch { /* fine */ }
  const sh = settings.quality === "custom" ? settings.shadows : q.shadows;
  if (game.shadows !== false && r.shadowMap && r.shadowMap.enabled !== (sh && !game.noShadows)) {
    r.shadowMap.enabled = sh && !game.noShadows;
    game.scene?.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
  }
  if (game.camera && game.fov && !game.fovLive) { game.camera.fov = settings.fov > 0 ? settings.fov : game.fov; game.camera.updateProjectionMatrix(); }
}

// ---- key bindings: your key is turned into the one the game was written for ----
const isField = t => t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
const down = new Set();
function translate(k) {
  if (!game?.actions?.length) return k;
  const acts = game.actions;
  const mine = acts.find(a => bindOf(a) === k); if (mine) return mine.key;
  // a game key that's been moved to something else does nothing now (unless it's an arrow, which always works)
  if (!k.startsWith("arrow") && acts.some(a => a.key === k && bindOf(a) !== k)) return null;
  return k;
}
let listening = null; // the binding row waiting for a key
function onKey(e) {
  if (e.__menu) return;
  const k = (e.key ?? "").toLowerCase();
  // Inside the open menu the keyboard works the menu (Tab, Enter, Space, arrows on sliders) and never reaches the game.
  if (opened && panel?.contains(e.target) && !listening) {
    e.stopImmediatePropagation();
    if (e.type !== "keydown") return;
    if (k === "escape") { e.preventDefault(); if (game) resume(); else close(); }
    else if (k === "tab") trapTab(e);
    return;
  }
  if (isField(e.target)) return;
  if (listening && e.type === "keydown") { e.preventDefault(); e.stopImmediatePropagation(); const a = listening; listening = null; if (k !== "escape") rebind(a, k); else drawPanel(); return; }
  if (!game) { if (opened && e.type === "keydown" && k === "escape") { e.preventDefault(); close(); } return; }
  if (e.type === "keydown" && k === "escape" && !document.pointerLockElement) { e.preventDefault(); e.stopImmediatePropagation(); if (opened) resume(); else if (!game.escape?.()) open(); return; }
  if (opened) { e.stopImmediatePropagation(); if (e.type === "keydown" && !e.metaKey) e.preventDefault(); return; }
  const to = translate(k);
  if (e.type === "keydown") down.add(to); else down.delete(to);
  if (to === k) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (to) window.dispatchEvent(Object.assign(new KeyboardEvent(e.type, { key: to === " " ? " " : to.length === 1 ? to : to[0].toUpperCase() + to.slice(1), bubbles: true, cancelable: true }), { __menu: true }));
}
window.addEventListener("keydown", onKey, true); window.addEventListener("keyup", onKey, true);
function rebind(a, k) {
  const b = (settings.binds[game.id] ??= {});
  const clash = game.actions.find(o => o !== a && bindOf(o) === k);
  if (clash) b[clash.id] = bindOf(a); // swap the two
  b[a.id] = k; save(); drawPanel();
}

// ---- the panel ----
// Tab stays inside the menu while it's open, and focus goes back where it was when it closes.
const focusables = () => [...panel.querySelectorAll("button, input, select, [tabindex]:not([tabindex='-1'])")].filter(el => !el.disabled && el.offsetParent !== null);
function trapTab(e) {
  const f = focusables(); if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
let backTo = null;
function show() {
  if (!panel.classList.contains("open")) backTo = document.activeElement;
  panel.classList.add("open");
  if (!panel.contains(document.activeElement)) (panel.querySelector(".gm-foot .btn:not(.ghost)") ?? focusables()[0])?.focus({ preventScroll: true });
}
function open() {
  if (!game || !h) return; opened = true;
  // let go of everything you were holding, so nobody keeps running while you're in the menu
  for (const k of down) if (k) window.dispatchEvent(Object.assign(new KeyboardEvent("keyup", { key: k, bubbles: true }), { __menu: true }));
  down.clear(); game.onOpen?.();
  if (document.pointerLockElement) document.exitPointerLock?.();
  drawPanel(); show();
}
function close(silent) {
  if (!opened) return; opened = false; listening = null; panel?.classList.remove("open");
  if (backTo?.isConnected && !document.pointerLockElement) backTo.focus?.({ preventScroll: true }); backTo = null;
  if (!silent) game?.onClose?.();
}
function resume() { close(); game?.resume?.(); }
/** For screens without a 3D game (the tables, the lobby): just the sound settings. */
export function openSettings() { if (!h) return; if (!game) { opened = true; drawPanel(); show(); } else open(); }

export function mountMenu(hh) {
  h = hh; panel = h("div", { class: "gm", role: "dialog", "aria-modal": "true", "aria-labelledby": "gm-title" }); document.body.append(panel);
  panel.addEventListener("pointerdown", e => { if (e.target === panel) resume(); });
  fpsEl = h("div", { class: "gm-fps" }); document.body.append(fpsEl); fpsShow();
}
function fpsShow() { if (fpsEl) fpsEl.classList.toggle("on", Boolean(settings.fps && game?.renderer)); }
// a frame counter (counted here, so it works for every game)
{ let n = 0, t0 = performance.now(); const tick = () => { n++; const t = performance.now(); if (t - t0 >= 500) { if (fpsEl?.classList.contains("on")) fpsEl.textContent = `${Math.round((n * 1000) / (t - t0))} FPS`; n = 0; t0 = t; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }

function drawPanel() {
  if (!panel) return;
  const had = panel.contains(document.activeElement) ? document.activeElement.dataset.f : null;
  const row = (label, ctl, note) => h("label", { class: "gm-row" }, h("span", {}, label, note ? h("small", { text: note }) : null), ctl);
  const slider = (key, min, max, step, fmt) => {
    const out = h("b", { text: fmt(settings[key]), "aria-hidden": "true" }), i = h("input", { type: "range", min: String(min), max: String(max), step: String(step), value: String(settings[key]), "aria-valuetext": fmt(settings[key]), "data-f": key });
    i.addEventListener("input", () => { settings[key] = Number(i.value); out.textContent = fmt(settings[key]); i.setAttribute("aria-valuetext", out.textContent); save(); });
    return h("div", { class: "gm-slide" }, i, out);
  };
  const check = (key, onFlip) => { const i = h("input", { type: "checkbox", "data-f": key }); i.checked = Boolean(settings[key]); i.addEventListener("change", () => { settings[key] = i.checked; onFlip?.(); save(); }); return i; };
  const choose = (key, opts, then) => { const s = h("select", { "data-f": key }, ...opts.map(([v, t]) => { const o = h("option", { value: v, text: t }); if (String(settings[key]) === String(v)) o.selected = true; return o; })); s.addEventListener("change", () => { settings[key] = typeof DEFAULTS[key] === "number" ? Number(s.value) : s.value; then?.(); save(); drawPanel(); }); return s; };
  const pct = v => `${Math.round(v * 100)}%`;
  const g = game;
  const sections = [
    h("section", {}, h("h4", { text: "Sound" }),
      row("Master volume", slider("master", 0, 1, 0.05, pct)),
      row("Sound effects", slider("effects", 0, 1, 0.05, pct)),
      row("Music and ambience", slider("music", 0, 1, 0.05, pct)))
  ];
  if (g?.look) sections.push(h("section", {}, h("h4", { text: "Controls" }),
    row("Mouse sensitivity", slider("sens", 0.2, 3, 0.05, v => `${v.toFixed(2)}×`)),
    row("Invert looking up and down", check("invertY"))));
  if (g?.renderer) sections.push(h("section", {}, h("h4", { text: "Graphics" }),
    row("Quality", choose("quality", [["low", "Low (fastest)"], ["medium", "Medium"], ["high", "High"], ["custom", "Custom"]], () => { const q = QUALITY[settings.quality]; if (q) { settings.scale = q.scale; settings.shadows = q.shadows; } })),
    settings.quality === "custom" ? row("Render resolution", slider("scale", 0.4, 1, 0.05, pct), "Lower is faster") : null,
    settings.quality === "custom" && !g.noShadows ? row("Shadows", check("shadows")) : null,
    g.fov ? row("Field of view", slider("fov", 0, 110, 1, v => (v > 0 ? `${Math.max(50, v)}°` : `Game default (${g.fov}°)`)), "Slide all the way left for the game's own") : null,
    g.view ? row("View distance", choose("viewDist", [[0, "Game default"], [3, "Short"], [5, "Medium"], [7, "Far"], [9, "Very far (slower)"]])) : null,
    row("Show frames per second", check("fps", () => setTimeout(fpsShow))),
    // game-specific picks (e.g. Blocklands' camera), kept by the game itself
    ...(g.options?.() ?? []).map(o => { const sel = h("select", { "data-f": "opt-" + o.label }, ...o.choices.map(([v, t]) => { const op = h("option", { value: String(v), text: t }); if (String(o.value) === String(v)) op.selected = true; return op; })); sel.addEventListener("change", () => o.set(sel.value)); return row(o.label, sel, o.hint); })));
  if (g?.actions?.length && !touchy()) sections.push(h("section", {}, h("h4", { text: "Keys" }), h("p", { class: "gm-note", text: "Click a key, then press the one you want. Arrow keys always work too." }),
    h("div", { class: "gm-keys" }, ...g.actions.map(a => {
      const b = h("button", { class: "gm-key" + (listening === a ? " wait" : ""), "data-f": "key-" + a.id,
        "aria-label": listening === a ? `${a.label}: press the new key, or Esc to cancel` : `${a.label}: ${keyName(bindOf(a))}. Change key` }, listening === a ? "Press a key…" : keyCap(bindOf(a)));
      b.addEventListener("click", e => { e.preventDefault(); listening = a; drawPanel(); });
      return h("div", { class: "gm-krow" }, h("span", { text: a.label }), b);
    })),
    g.mouse?.length ? h("div", { class: "gm-keys mouse" }, ...g.mouse.map(([icon, label]) => h("div", { class: "gm-krow" }, h("span", { text: label }), h("span", { class: "gm-key fixed" }, h("img", { class: "gm-cap", src: `./keys/${icon}.png`, alt: "(mouse)" }))))) : null,
    h("button", { class: "btn ghost small", "data-f": "resetkeys", text: "Reset keys", onclick: () => { delete settings.binds[g.id]; save(); drawPanel(); } })));
  // chat commands the game offers (a list per group; clicking one puts it in the chat box)
  for (const grp of g?.commands?.() ?? []) sections.push(h("section", {}, h("h4", { text: grp.title }), grp.note ? h("p", { class: "gm-note", text: grp.note }) : null,
    h("div", { class: "gm-cmds" }, ...grp.list.map(([cmd, what]) => h("button", { class: "gm-cmd", "data-f": "cmd-" + cmd, title: "Put this in the chat box",
      onclick: () => { resume(); g.onCommand?.(cmd.split(" ")[0] + " "); } }, h("code", { text: cmd }), h("span", { text: what }))))));
  const live = g?.live !== false && g;
  panel.replaceChildren(h("div", { class: "gm-box" },
    h("div", { class: "gm-head" }, h("h3", { id: "gm-title", text: g ? `${g.name} settings` : "Settings" }), live ? h("span", { class: "gm-live", text: "● Live: the game keeps going while this is open" }) : null),
    h("div", { class: "gm-body" }, ...sections),
    h("div", { class: "gm-foot" },
      h("button", { class: "btn ghost small", "data-f": "resetall", text: "Reset everything", onclick: () => { const keep = settings.binds; Object.assign(settings, DEFAULTS, { binds: keep }); save(); drawPanel(); } }),
      h("button", { class: "btn", text: g ? "Back to the game" : "Done", onclick: () => (g ? resume() : close()) }))));
  if (had) panel.querySelector(`[data-f="${had}"]`)?.focus({ preventScroll: true });
  else if (opened) panel.querySelector(".gm-foot .btn:not(.ghost)")?.focus({ preventScroll: true });
}
