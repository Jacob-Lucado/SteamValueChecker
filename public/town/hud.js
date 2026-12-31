// What's on screen while you play. Stickers pop up when something changes and fold away again; what stays is quiet: a compass, a curve for your health, and what's in your hand.
const LETTERS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"], TAU = Math.PI * 2, SPAN = 150;
/** Which way something is, in degrees from north, clockwise. */
export const bearing = (dx, dz) => (Math.atan2(dx, -dz) * 360 / TAU + 360) % 360;
/** The same for where you're looking. */
export const heading = yaw => ((-yaw * 360 / TAU) % 360 + 360) % 360;
/** How far off to the side, from -180 to 180. */
export const aside = (b, h) => ((b - h + 540) % 360) - 180;
/** Keeps the labels that matter most and drops any that would sit on another. Each is { at, w, rank }. */
export function fitLabels(L, gap = 14) { const out = []; for (const q of [...L].sort((a, b) => a.rank - b.rank)) if (out.every(o => Math.abs(o.at - q.at) > (o.w + q.w) / 2 + gap)) out.push(q); return out; }

export function makeHud(X) {
  const { $, icon, wrap, el, me, opts, phone, sources } = X, hud = wrap.querySelector(".hud"), stk = {}, up = {};
  let dpr = 2;
  for (const [k, n] of Object.entries({ place: el.top, map: el.map, quest: el.quest, purse: el.right, you: el.vitals, bar: el.br })) { n.classList.add("stk"); n.dataset.stk = k; stk[k] = n; up[k] = 0; }
  const canvas = $("canvas", { class: "compass", "aria-hidden": "true" }), g = canvas.getContext("2d"), P = "http://www.w3.org/2000/svg", S = (t, a, ...c) => { const e = document.createElementNS(P, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...c); return e; };
  const arc = "M12 12Q150 72 288 12", arc2 = "M22 2Q150 54 278 2", bits = { hp: S("path", { d: arc, pathLength: 100, class: "hp" }), was: S("path", { d: arc, pathLength: 100, class: "was" }), sh: S("path", { d: arc2, pathLength: 100, class: "sh" }) }, curve = $("div", { class: "curve", role: "img" }, S("svg", { viewBox: "0 -6 300 62", "aria-hidden": "true" }, S("path", { d: arc, class: "back" }), bits.was, bits.hp, bits.sh));
  const hand = $("div", { class: "hand", "aria-hidden": "true" }), more = $("button", { class: "more", type: "button", "aria-label": "Show everything", onclick: () => { all(phoneUp > performance.now() ? 0 : 9000); } }, icon("grid", 22)); let phoneUp = 0; const all = ms => { phoneUp = ms ? performance.now() + ms : 0; };
  hud.append(canvas, curve, hand); if (phone) hud.append(more);
  /** Something changed: bring its sticker up for a while. */
  const wake = (k, ms = 5000) => { const t = performance.now() + ms; if (t > up[k]) up[k] = t; };
  let lastHand = "", lastHp = -1, lastSh = -1, handAt = 0, W = 0, w0 = 0, was = "";
  // The compass takes the room there is between the corners. With too little it goes on a line of its own.
  let fitAt = 0; function fit() {
    const t = performance.now(); if (t < fitAt) return; fitAt = t + 400; look_ = 0; const c = canvas.style, R = hud.querySelector(".topr"), L = hud.querySelector(".topl"); if (innerWidth <= 760 && innerHeight > innerWidth) { c.width = c.top = ""; return; }
    const mid = innerWidth / 2, box = (el, side) => { let e = side > 0 ? innerWidth : 0; for (const k of el?.classList.contains("away") ? [] : el?.children ?? []) { if (el.classList.contains("onlymap") && !k.classList.contains("mini")) continue; const r = k.getBoundingClientRect(); if (r.width && r.top < 74) e = side > 0 ? Math.min(e, r.left) : Math.max(e, r.right); } return e; };
    const z = (canvas.getBoundingClientRect().width / (canvas.offsetWidth || 1)) || 1, room = Math.min(box(R, 1) - mid, mid - box(L, -1)) - 14, own = room < 120; c.width = `${Math.round((own ? Math.min(420, innerWidth * 0.46) : Math.min(620 * z, innerWidth * (innerHeight <= 470 ? 0.3 : 0.44), room * 2)) / z)}px`; hud.classList.toggle("lowc", own); c.top = own ? `${Math.round((R?.getBoundingClientRect().bottom ?? 60) / z + 4)}px` : "";
  }
  // Never fewer dots than the screen has, whatever the browser's zoom was when the game loaded.
  let look_ = 0; function size() { if (W && look_-- > 0) return; look_ = 30; const w = canvas.clientWidth, d = Math.min(4, Math.max(2, (devicePixelRatio || 1) * (canvas.getBoundingClientRect().width / (w || 1) || 1))); if (w !== w0 || Math.abs(d - dpr) > 0.05) { dpr = d; w0 = w; W = w; canvas.width = Math.round(w * dpr); canvas.height = Math.round(62 * dpr); } }
  function compass(yaw) {
    size(); if (!W) return; const h = heading(yaw), k = W / SPAN; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, 62); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    const fade = x => Math.min(1, Math.max(0, (W / 2 - Math.abs(x - W / 2)) / (W * 0.16))), say = (t, x, y, c, f) => { g.font = f; g.lineWidth = 4; g.strokeStyle = "rgba(8,14,38,.82)"; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
    for (let a = Math.ceil((h - SPAN / 2) / 5) * 5; a <= h + SPAN / 2; a += 5) { const x = W / 2 + (a - h) * k, d = ((a % 360) + 360) % 360, big = d % 45 === 0; g.globalAlpha = fade(x); if (big) say(LETTERS[d / 45], x, 11, d === 0 ? "#ffd23f" : "#fff", `900 ${d % 90 ? 13 : 19}px Nunito, Inter, sans-serif`); else if (d % 15 === 0 || W > 420) { const q = d % 15 === 0 ? 11 : 6; g.fillStyle = "rgba(8,14,38,.7)"; g.fillRect(x - 2, 10 - q / 2 - 1, 4, q + 2); g.fillStyle = "#fff"; g.fillRect(x - 1, 10 - q / 2, 2, q); } }
    const L = []; for (const q of sources()) { const dx = q.x - me.x, dz = q.z - me.z, d = Math.hypot(dx, dz); if (d < 3) continue; const o = aside(bearing(dx, dz), h), x = W / 2 + o * k; if (Math.abs(o) > SPAN / 2) continue; g.globalAlpha = fade(x); g.beginPath(); if (q.foe) { g.moveTo(x, 34); g.lineTo(x - 5, 25); g.lineTo(x + 5, 25); g.closePath(); } else g.arc(x, 29, q.big ? 7 : 5, 0, TAU); g.lineWidth = 4; g.strokeStyle = "rgba(8,14,38,.82)"; g.stroke(); g.fillStyle = q.c; g.fill(); if (q.name) { g.font = "900 14px Nunito, Inter, sans-serif"; const t = `${q.name}, ${Math.round(d)} m`; L.push({ t, c: q.c, at: x, w: g.measureText(t).width, rank: (q.rank ?? 5) * 1000 + Math.abs(o) }); } }
    for (const q of L) q.at = Math.min(W - q.w / 2 - 4, Math.max(q.w / 2 + 4, q.at)); for (const q of fitLabels(L).slice(0, W > 420 ? 4 : 2)) { g.globalAlpha = Math.min(1, fade(q.at) * 1.2); say(q.t, Math.min(W - q.w / 2 - 4, Math.max(q.w / 2 + 4, q.at)), 48, q.c, "900 14px Nunito, Inter, sans-serif"); }
    g.globalAlpha = 1; g.beginPath(); g.moveTo(W / 2, 21); g.lineTo(W / 2 - 6, 33); g.lineTo(W / 2 + 6, 33); g.closePath(); g.lineWidth = 3; g.strokeStyle = "rgba(8,14,38,.9)"; g.stroke(); g.fillStyle = "#fff"; g.fill();
  }
  function step(now, { yaw, hp, sh, held, calm, hold, panel, busy }) {
    const every = !calm || hold || phoneUp > now || opts.stickers === "up", fold = !every, cls = `${fold}${panel}${busy}`;
    if (cls !== was) { was = cls; wrap.classList.toggle("folded", fold); wrap.classList.toggle("inmenu", panel); }
    const stay = opts.mapStay && opts.showMap && fold && !panel; el.top.classList.toggle("onlymap", stay && up.place <= now); for (const k in stk) stk[k].classList.toggle("away", !(stay && (k === "map" || k === "place")) && ( panel || !(every || up[k] > now || (k === "bar" && (busy || phone)) || (k === "you" && phone))));
    canvas.hidden = !opts.compass || panel; if (!canvas.hidden) { fit(); compass(yaw); }
    if (hp !== lastHp || sh !== lastSh) { bits.hp.setAttribute("stroke-dasharray", `${Math.max(0, hp)} 200`); bits.was.setAttribute("stroke-dasharray", `${Math.max(0, hp)} 200`); bits.sh.setAttribute("stroke-dasharray", `${Math.max(0, sh)} 200`); curve.classList.toggle("low", hp < 30); bits.hp.style.opacity = hp > 0 ? "1" : "0"; bits.sh.style.opacity = sh > 0 ? "1" : "0"; curve.setAttribute("aria-label", `Health ${Math.round(hp)}, shield ${Math.round(sh)}`); if (lastHp >= 0 && hp < lastHp) { curve.classList.remove("ouch"); void curve.offsetWidth; curve.classList.add("ouch"); } lastHp = hp; lastSh = sh; }
    if (now - handAt > 90) { handAt = now; const a = el.ammo.querySelector("b")?.textContent, m = el.ammo.querySelector("small")?.textContent ?? "", key = `${held.icon}|${held.name}|${a}|${held.n}`; if (key !== lastHand) { lastHand = key; hand.replaceChildren($("i", {}, held.face ?? icon(held.icon, 30)), $("span", {}, a !== undefined ? $("b", { text: a }) : null, $("small", { text: a !== undefined ? m : held.n ? `${held.name}, ${held.n}` : held.name }))); } }
  }
  return { wake, step, all };
}
