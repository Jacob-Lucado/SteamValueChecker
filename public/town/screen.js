// The big screens and the town radio. A video plays in a frame behind the picture, and the picture has a hole in it
// exactly where the screen hangs, so people standing in front of it cover it up like they should.
import * as T from "/activity/three-0.187-full.js";
import { $, store, icon } from "./kit.js";
import { SCREENS } from "./plan.js";
import { spotY } from "./places.js";
const W = 1280, H = 720, a = new T.Vector3();
/** Screens you can own: how wide and tall the picture is, how high its middle hangs, and how far it sits in front of the middle of the thing. */
const SETS = { tv: [1.7, 0.956, 1.14, 0.045, 13], cinema: [4.4, 2.475, 1.95, 0.075, 34] };
export function makeScreens(scene, wrap, send) {
  const list = SCREENS.map(([m, x, z, q, up, w, off, lift], i) => { const y = spotY(x, z, lift) + up, r = q * Math.PI / 2, h = w * 9 / 16, U = new T.Vector3(-Math.cos(r), 0, Math.sin(r)), N = new T.Vector3(-Math.sin(r), 0, -Math.cos(r)), C = new T.Vector3(x, y, z).addScaledVector(N, m === "stage" ? -off + 0.01 : -off + 0.02), card = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: "#0c0d18" })); card.position.copy(C); card.rotation.y = r + Math.PI; scene.add(card); return { m, key: i ? `s${i}` : "plaza", C, U, N, w, h, card, O: C.clone().addScaledVector(U, -w / 2).add(new T.Vector3(0, -h / 2, 0)) }; });
  { const back = new T.MeshStandardMaterial({ map: backing(), roughness: 0.6 }); for (const s of list) if (s.m === "bigscreen") { const o = new T.Mesh(new T.PlaneGeometry(s.w, s.h), back); o.position.copy(s.C).addScaledVector(s.N, -0.49); o.rotation.y = s.card.rotation.y + Math.PI; o.receiveShadow = true; scene.add(o); } }
  const idle = poster(), box = $("div", { class: "vid", hidden: true }), radio = new Audio(); radio.preload = "none"; for (const s of list) { s.card.material.map = idle; s.card.material.color.set("#cfd6e6"); s.card.material.needsUpdate = true; } wrap.prepend(box);
  let quiet = 1, tv = null, all = { ch: {} }, key = "plaza", last = "plaza", skew = 0, frame = null, id = null, vol = -1, info = {}, vols = { tv: store.get("tvvol", 0.8), radio: store.get("radiovol", 0.6) }, lastSync = 0, ready = false, station = null, big = false, sets = [], home = null;
  let host = 0, born = 0, knock = 0, hush = false, dead = null, away = store.get("tvmini", true), shut = null, stopped = false, was = "";
  const mini = $("div", { class: "vmini", hidden: true }, $("b", {}), $("button", { type: "button", title: "Watch it full size", "aria-label": "Watch it full size", onclick: () => full_?.() }, icon("tv", 16)), $("button", { type: "button", title: "Hide", "aria-label": "Hide the small screen", onclick: () => { shut = tv?.now?.id ?? null; say_?.("Hidden for this video. The TV button brings it back."); } }, icon("close", 16))); wrap.append(mini);
  const post = m => frame?.contentWindow?.postMessage(JSON.stringify(m), "*"), say = (func, ...args) => post({ event: "command", func, args });
  addEventListener("message", e => {
    if (!frame || e.source !== frame.contentWindow) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.event === "onError") return failed(Number(m.info)); if (m.event === "onReady" || m.event === "initialDelivery") ready = true;
    if (m.info && typeof m.info === "object") { Object.assign(info, m.info); if (m.info.playerState === 1) tries = 0; if (m.info.duration > 1 && tv?.now && tv.now.id === id && !tv.now.d) { tv.now.d = Math.round(m.info.duration); send({ t: "tv", dur: tv.now.d, id, ch: key }); } if (m.info.playerState === 0 && tv?.now?.id === id) send({ t: "tv", end: id, ch: key }); }
  });
  /** The browser only lets it make noise after a click, so the first click turns the sound on. */
  const wake = () => { if (!hush || !frame) return; hush = false; vol = -1; say("unMute"); say("playVideo"); }; for (const k of ["pointerdown", "keydown"]) addEventListener(k, wake, true);
  /** Only a video its owner has locked to YouTube gets taken off for everybody. Anything else gets another go from YouTube's other address, then you're told. */
  let tries = 0; function failed(code) { const bad = id; if ([100, 101, 150].includes(code)) { send({ t: "tv", bad, ch: key }); dead = bad; load(null); say_?.(code === 100 ? "That video's gone or private." : "Whoever made that video only lets it play on YouTube itself. Try another one."); return; } if (tries++ < 2) { host = 1 - host; return void setTimeout(() => { if (tv?.now?.id === bad) load(tv.now, where()); }, 900); } dead = bad; load(null); say_?.("YouTube won't load for you. An ad blocker or a private window can cause that."); }
  let say_ = null, full_ = null, ranAt = 0;
  function pick(k) { const q = on_(k), was_ = tv?.now?.id, at_ = tv?.at; key = q?.[0] ?? k; tv = q?.[1] ?? { now: null, at: 0, next: [] }; if (tv.now?.id !== was_ || (tv.at !== at_ && Math.abs(tv.at - at_) > 1500)) { dead = null; if (shut !== tv.now?.id) shut = null; } }
  function load(v, at) {
    if (v?.id !== id && v) tries = 0; frame?.remove(); frame = null; id = v?.id ?? null; info = {}; ready = false; vol = -1; hush = false; knock = 0; if (!v) { box.hidden = true; return; } born = performance.now(); ranAt = tv?.at ?? 0;
    frame = $("iframe", { src: `https://www.youtube${host ? "" : "-nocookie"}.com/embed/${v.id}?autoplay=1&controls=0&disablekb=1&fs=0&rel=0&playsinline=1&iv_load_policy=3&enablejsapi=1&start=${Math.max(0, Math.floor(at))}&origin=${encodeURIComponent(location.origin)}`, allow: "autoplay; encrypted-media", referrerpolicy: "strict-origin-when-cross-origin", title: v.title, tabindex: "-1" }); box.replaceChildren(frame);
  }
  /** What a screen's showing: whatever the staff put on all of them, or its own line, or else whatever's on at the plaza. */
  const on_ = k => (all.cast?.now ? ["cast", all.cast] : all.ch[k]?.now ? [k, all.ch[k]] : all.ch.plaza?.now ? ["plaza", all.ch.plaza] : null), keyOf = o => `o${Math.round(o.x)}_${Math.round(o.z)}`;
  const where = () => (tv ? (Date.now() + skew - tv.at) / 1000 : 0);
  /** Keep knocking until the player answers, get it going if the browser held it back, and keep everybody at the same second. */
  function mind(dt) {
    if (!frame) return; const now = performance.now(), age = now - born;
    if (!ready) { knock -= dt; if (knock <= 0) { knock = 0.35; post({ event: "listening", id: 1, channel: "widget" }); } if (age > 14_000) failed(-1); return; }
    lastSync += dt; if (lastSync < 2) return; lastSync = 0; const st = info.playerState, t = where(); if (st === 1) { if (info.duration > 0 && info.currentTime !== undefined && Math.abs(info.currentTime - t) > 3.5 && t < info.duration - 1) say("seekTo", t, true); return; } if (st === 3 || st === 0) return;
    if (age > 3500 && !hush) { hush = true; vol = 0; say("mute"); if (tv?.now) say_?.("Click anywhere to hear the video."); } say("playVideo");
  }
  return {
    list, get tv() { return tv; }, get key() { return key; }, get all() { return all; }, on: on_,
    /** The screen you're standing at, if there is one. */
    here(p) { let k = null, bd = 1; for (const s of list) { const d = Math.hypot(p.x - s.C.x, p.y - s.C.y, p.z - s.C.z) / 60; if (d < bd) { bd = d; k = s.key; } } for (const o of home ?? []) if (SETS[o.k]) { const d = Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) / 14; if (d < bd) { bd = d; k = keyOf(o); } } return k; }, get radio() { return station; }, vols, duck(k) { quiet = k; }, setVol(k, v) { vols[k] = v; store.set(k + "vol", v); vol = -1; }, get mini() { return away; }, setMini(on) { away = on; shut = null; store.set("tvmini", on); }, get state() { return was; },
    big(on) { big = on; if (on && dead === tv?.now?.id) dead = null; box.classList.toggle("full", on); if (on) box.style.transform = ""; }, onFull(f) { full_ = f; },
    /** Every TV in a house, as a list that can change while you play. */
    owned(L) { home = L; },
    set(v) { skew = v.t - Date.now(); all = v; pick(last); },
    tune(r) { station = r; if (!r) { radio.pause(); radio.removeAttribute("src"); radio.load(); return; } radio.src = r.url; radio.play().catch(() => {}); },
    /** The hole in the picture, where the frame goes, and how loud everything is. ears: where you are; near: how close to a radio (0 to 1). */
    draw(cam, grade, near, dt) {
      const p = cam.position, U = grade, some = Boolean(on_("plaza")) || Object.keys(all.ch).length > 0; let best = null, bs = 9, bd = 85;
      for (const s of list) { const d = p.distanceTo(s.C); if (Math.abs(p.y - s.C.y) > (s.C.y < 0 ? 14 : 45) || (p.x - s.C.x) * s.N.x + (p.z - s.C.z) * s.N.z < 0.1) continue; if (d < 85 && d / s.w < bs && on_(s.key)) { bs = d / s.w; bd = d; best = s; } }
      if (some && home) for (const o of home) { const S = SETS[o.k]; if (!S) continue; const d = Math.hypot(o.x - p.x, o.y + S[2] - p.y, o.z - p.z); if (d > S[4] || d / S[0] >= bs) continue; const s = setOf(o, S); if (!on_(s.key)) continue; if (p.clone().sub(s.C).dot(s.N) < 0.1) continue; bs = d / S[0]; bd = d; best = s; }
      if (best) last = best.key; pick(last); const now = tv?.now && tv.now.id !== dead ? tv.now : null; if (!now) best = null;
      const small = Boolean(now) && !best && !big && away && shut !== now.id, on = Boolean(now) && (best || big || small) && !stopped; U.hOn.value = 0; if (on && (id !== now.id || ranAt !== tv.at)) load(now, where()); if (!on && frame) load(null);
      for (const s of list) s.card.material.color.set(on_(s.key) ? "#8f98b0" : "#cfd6e6"); const mode = !on ? "" : big ? "big" : best ? "screen" : "mini"; if (mode !== was) { was = mode; box.classList.toggle("small", mode === "mini"); mini.hidden = mode !== "mini"; if (mode === "mini") { box.style.transform = ""; mini.firstChild.textContent = now.title; } }
      if (mode === "mini" && mini.firstChild.textContent !== now.title) mini.firstChild.textContent = now.title;
      if (mode === "screen") {
        const V = cam.matrixWorldInverse, o = a.copy(best.O).applyMatrix4(V).clone(), u = best.U.clone().transformDirection(V).multiplyScalar(best.w), v = new T.Vector3(0, 1, 0).transformDirection(V).multiplyScalar(best.h), front = p.clone().sub(best.C).dot(best.N) > 0.1, pts = [[0, 1], [1, 1], [1, 0], [0, 0]].map(([i, j]) => o.clone().addScaledVector(u, i).addScaledVector(v, j)); box.hidden = !front || pts.some(q => q.z > -0.15);
        if (!box.hidden) { U.hOn.value = 1; U.hO.value.copy(o); U.hU.value.copy(u); U.hV.value.copy(v); const w = wrap.clientWidth, h = wrap.clientHeight, s = pts.map(q => { q.applyMatrix4(cam.projectionMatrix); return [(q.x * 0.5 + 0.5) * w, (0.5 - q.y * 0.5) * h]; }); box.style.transform = square(s); }
      } else box.hidden = !on;
      const loud = on ? (mode === "big" ? 1 : mode === "mini" ? 0.55 : Math.max(0, 1 - bd / (best.reach ?? 80)) ** 1.3) * vols.tv * quiet : 0, V100 = Math.round(loud * 100); if (frame && ready && !hush && Math.abs(V100 - vol) > 1) { vol = V100; say("unMute"); say("setVolume", V100); } mind(dt);
      if (station) radio.volume = Math.max(0, Math.min(1, near * vols.radio * quiet * (1 - Math.min(1, loud * 1.6) * 0.9)));
    },
    stop() { stopped = true; radio.pause(); load(null); mini.hidden = true; }, tell(f) { say_ = f; }
  };
  function setOf(o, [w, h, up, off, reach]) { let s = sets.find(q => q.o === o); if (s) return s; const r = o.q * Math.PI / 2, U = new T.Vector3(-Math.cos(r), 0, Math.sin(r)), N = new T.Vector3(-Math.sin(r), 0, -Math.cos(r)), C = new T.Vector3(o.x, o.y + up, o.z).addScaledVector(N, off); s = { o, key: keyOf(o), w, h, U, N, C, reach: reach * 1.5, O: C.clone().addScaledVector(U, -w / 2).add(new T.Vector3(0, -h / 2, 0)) }; sets.push(s); if (sets.length > 40) sets.shift(); return s; }
}
/** The turn, tilt and stretch that lays a flat box over four corners. */
function square(s) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = s, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, k = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / k, h = (dx1 * dy3 - dx3 * dy1) / k;
  const m = [(x1 - x0 + g * x1) / W, (y1 - y0 + g * y1) / W, 0, g / W, (x3 - x0 + h * x3) / H, (y3 - y0 + h * y3) / H, 0, h / H, 0, 0, 1, 0, x0, y0, 0, 1]; return `matrix3d(${m.map(v => +v.toFixed(8)).join(",")})`;
}
function poster() {
  const c = document.createElement("canvas"), W2 = c.width = 1280, H2 = c.height = 720, g = c.getContext("2d"), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const fit = (text, font, size, max) => { do g.font = `${size}px ${font}`; while (g.measureText(text).width > max && (size -= 2) > 10); };
  const paint = () => { const l = g.createLinearGradient(0, 0, W2, H2); l.addColorStop(0, "#14205c"); l.addColorStop(0.5, "#5b2a9c"); l.addColorStop(1, "#ff5a8f"); g.fillStyle = l; g.fillRect(0, 0, W2, H2); const s = g.createRadialGradient(W2 * 0.78, H2 * 0.4, 20, W2 * 0.78, H2 * 0.4, 330); s.addColorStop(0, "#ffd98a"); s.addColorStop(0.55, "#ff9a5e"); s.addColorStop(0.56, "rgba(255,140,110,.16)"); s.addColorStop(1, "rgba(255,140,110,0)"); g.fillStyle = s; g.fillRect(0, 0, W2, H2);
    for (const [y, col, a, f] of [[0.66, "#5a2a86", 60, 0.006], [0.76, "#3a2070", 46, 0.009], [0.87, "#1d1650", 34, 0.013]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, H2); for (let x = 0; x <= W2; x += 10) g.lineTo(x, H2 * y + Math.sin(x * f + y * 20) * a + Math.sin(x * f * 2.7) * a * 0.35); g.lineTo(W2, H2); g.fill(); }
    g.fillStyle = "#fff"; g.textAlign = "left"; fit("The screen's yours", "'Lilita One', Impact, sans-serif", 116, 1080); g.fillText("The screen's yours", 78, 236); fit("Put on a video and everybody in town sees it", "Inter, sans-serif", 44, 900); g.fillText("Put on a video and everybody in town sees it", 82, 306); t.needsUpdate = true; };
  paint(); Promise.all([document.fonts.load("80px 'Lilita One'"), document.fonts.load("40px Inter")]).then(paint, () => {}); return t;
}
/** What the back of a big screen looks like. */
function backing() {
  const c = document.createElement("canvas"); c.width = 1280; c.height = 720; const g = c.getContext("2d"), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const paint = () => { g.fillStyle = "#1c2f6b"; g.fillRect(0, 0, 1280, 720); g.fillStyle = "#24408c"; for (let i = -6; i < 16; i += 2) { g.beginPath(); g.moveTo(i * 110, 720); g.lineTo(i * 110 + 110, 720); g.lineTo(i * 110 + 470, 0); g.lineTo(i * 110 + 360, 0); g.fill(); } g.strokeStyle = "#ffd23f"; g.lineWidth = 14; g.strokeRect(34, 34, 1212, 652); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "190px 'Lilita One', Impact, sans-serif"; g.fillText("HOMETOWN", 640, 400); g.fillStyle = "#ffd23f"; g.font = "700 52px Inter, sans-serif"; g.fillText("Screen's on the other side", 640, 500); t.needsUpdate = true; };
  paint(); document.fonts.load("80px 'Lilita One'").then(paint, () => {}); return t;
}

// ---------- signs around the island ----------
export const ADS = [
  { t: "Bring this island to your own server", s: "Add Steam Value Checker to Discord. It's free.", b: "Add the bot", u: "/invite?src=town", c: ["#0d2d5e", "#4da3ff"] },
  { t: "Like it here?", s: "A vote on Top.gg helps other people find the bot.", b: "Vote", u: "/topgg", c: ["#5a1230", "#ff5f7e"] },
  { t: "Jacob builds all this", s: "He posts what's coming next on X.", b: "Follow on X", u: "https://x.com/intent/follow?screen_name=twit_user69", c: ["#101018", "#4b5068"] },
  { t: "Game Junkies", s: "A page for your games that fills itself in.", b: "Take a look", u: "/junkies", c: ["#1c0f3a", "#a855f7"] },
  { t: "More games in the Arcade", s: "Racers, shooters, dungeons and a very big stick.", b: "Play", u: "/#/arcade", c: ["#0b3b34", "#25c2b0"] },
  { t: "Streamify", s: "Now playing, song requests and overlays for streamers.", b: "Get it", u: "/streamify", c: ["#0f3a1e", "#3fdc7a"] }
];
export async function hangSigns(scene, live) {
  let face = null; try { face = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "/creator.png"; }); } catch { /* fine without */ } try { await document.fonts.load("80px 'Lilita One'"); } catch { /* fine */ }
  const made = ADS.map(d => [1024 / 480, 1024 / 760].map(r => { const w = 1024, h = Math.round(w / r), c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, d.c[0]); l.addColorStop(1, d.c[1]); g.fillStyle = l; g.fillRect(0, 0, w, h); if (face) { g.globalAlpha = 0.16; g.drawImage(face, w - h * 1.02, h * 0.02, h, h); g.globalAlpha = 1; } g.fillStyle = "#fff"; const wrapT = (t, font, x, y, max, lh) => { g.font = font; let line = ""; for (const q of t.split(" ")) { if (g.measureText(line + q).width > max) { g.fillText(line.trim(), x, y); y += lh; line = ""; } line += q + " "; } g.fillText(line.trim(), x, y); return y + lh; }; let y = wrapT(d.t, "104px 'Lilita One', Impact, sans-serif", 56, 150, 900, 104); y = wrapT(d.s, "600 44px Inter, sans-serif", 56, y - 34, 820, 54); g.font = "700 42px Inter, sans-serif"; const bw = g.measureText(d.b).width + 64; g.fillStyle = "#fff"; g.beginPath(); g.roundRect(56, h - 118, bw, 74, 37); g.fill(); g.fillStyle = d.c[0]; g.fillText(d.b, 88, h - 66); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }));
  const out = []; let n = 0; const hang = (o, w, h, y, z, k) => { const i = n++ % ADS.length, m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: made[i][k], roughness: 0.6, emissive: "#ffffff", emissiveMap: made[i][k], emissiveIntensity: 0.22 })), r = o.q * Math.PI / 2; m.position.set(o.x - Math.sin(r) * z, o.y + y, o.z - Math.cos(r) * z); m.rotation.y = r + Math.PI; scene.add(m); out.push({ x: o.x, y: o.y, z: o.z, ad: ADS[i] }); o.ad = ADS[i]; };
  for (const o of live.billboard ?? []) hang(o, 7.9, 4.1, 6.2, 0.24, 0); for (const o of live.poster ?? []) hang(o, 2.04, 1.44, 1.7, 0.07, 1); for (const o of live.kiosk ?? []) for (const q of [0, 2]) hang({ ...o, q: o.q + q }, 1.1, 0.8, 1.9, 0.7, 1); for (const o of live.kiosk ?? []) o.ad = out.find(a => a.x === o.x && a.z === o.z)?.ad; return out;
}
