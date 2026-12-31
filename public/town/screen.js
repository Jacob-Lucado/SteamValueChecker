// The big screens and the town radio. A video plays in a frame behind the picture, and the picture has a hole in it
// exactly where the screen hangs, so people standing in front of it cover it up like they should.
import * as T from "/activity/three-0.187-full.js";
import { $, store, icon } from "./kit.js";
import { SCREENS } from "./plan.js";
import { spotY } from "./places.js";
import { geo } from "/activity/stickart.js";
import { stuff } from "./stuff.js";
import { makeEar } from "./pulse.js";
const W = 1280, H = 720, a = new T.Vector3();
/** Screens you can own: how wide and tall the picture is, how high its middle hangs, and how far it sits in front of the middle of the thing. */
const SETS = { hh_tv_a: [0.62, 0.35, 0.44, -0.46, 9], bigscreen: [11.4, 6.41, 5.3, 0.28, 85], hh_tv_b: [1.92, 1.08, 0.75, 0.06, 13], tv: [1.7, 0.956, 1.14, 0.045, 13], cinema: [4.4, 2.475, 1.95, 0.075, 34] };
export function makeScreens(scene, wrap, send) {
  const list = SCREENS.map(([m, x, z, q, up, w, off, lift], i) => { const y = spotY(x, z, lift) + up, r = q * Math.PI / 2, h = w * 9 / 16, U = new T.Vector3(-Math.cos(r), 0, Math.sin(r)), N = new T.Vector3(-Math.sin(r), 0, -Math.cos(r)), C = new T.Vector3(x, y, z).addScaledVector(N, m === "stage" ? -off + 0.01 : -off + 0.06), card = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: "#0c0d18" })); card.position.copy(C); card.rotation.y = r + Math.PI; scene.add(card); return { m, key: i ? `s${i}` : "plaza", C, U, N, w, h, card, O: C.clone().addScaledVector(U, -w / 2).add(new T.Vector3(0, -h / 2, 0)) }; });
  { const back = new T.MeshStandardMaterial({ map: backing(), roughness: 0.6 }); for (const s of list) if (s.m === "bigscreen") { const o = new T.Mesh(new T.PlaneGeometry(s.w, s.h), back); o.position.copy(s.C).addScaledVector(s.N, -0.57); o.rotation.y = s.card.rotation.y + Math.PI; o.receiveShadow = true; scene.add(o); } }
  const idle = poster(), box = $("div", { class: "vid", hidden: true }), radio = makeEar(), air = makeEar(), cloud = id => id?.startsWith("sc"); for (const s of list) { s.card.material.map = idle; s.card.material.color.set("#cfd6e6"); s.card.material.needsUpdate = true; } wrap.prepend(box);
  let quiet = 1, own = 1, okay = () => true, tv = null, all = { ch: {} }, key = "plaza", last = "plaza", skew = 0, frame = null, id = null, vol = -1, info = {}, vols = { tv: store.get("tvvol", 0.8), radio: store.get("radiovol", 0.6) }, lastSync = 0, ready = false, station = null, big = false, sets = [], home = null;
  /** What you've muted for yourself: "tv", "radio" or "home". */ const off = new Set(); let level = 0; const dark = new Set(store.get("tvdark", [])); let host = 0, born = 0, knock = 0, hush = false, dead = null, away = store.get("tvmini", true), shut = null, stopped = false, was = "";
  const mini = $("div", { class: "vmini", hidden: true }, $("b", {}), $("button", { type: "button", title: "Watch it full size", "aria-label": "Watch it full size", onclick: () => full_?.() }, icon("tv", 16)), $("button", { type: "button", title: "Hide", "aria-label": "Hide the small screen", onclick: () => { shut = tv?.now?.id ?? null; say_?.("Hidden for this video. The TV button brings it back."); } }, icon("close", 16))); wrap.append(mini);
  /** A clip of our own plays in a plain video instead of YouTube's player, and answers to the same few words. */
  const clip = (func, args) => { const v = frame; if (func === "mute") v.muted = true; else if (func === "unMute") v.muted = false; else if (func === "setVolume") v.volume = args[0] / 100; else if (func === "seekTo") v.currentTime = args[0]; else if (func === "playVideo") v.play().catch(() => { v.muted = true; hush = true; v.play().catch(() => {}); }); };
  const post = m => frame?.contentWindow?.postMessage(JSON.stringify(m), "*"), say = (func, ...args) => (frame?.tagName === "VIDEO" ? clip(func, args) : cloud(id) ? tune_(func, args) : post({ event: "command", func, args }));
  /** SoundCloud's player knows its own few words. */
  const tune_ = (func, [v]) => { if (func === "mute") post({ method: "setVolume", value: 0 }); else if (func === "setVolume") post({ method: "setVolume", value: v }); else if (func === "seekTo") post({ method: "seekTo", value: v * 1000 }); else if (func === "playVideo") post({ method: "play" }); };
  function fromCloud(m) {
    const v = tv?.now, k = m.method, x = m.value; if (k === "ready") { if (!ready) { ready = true; for (const e of ["playProgress", "play", "pause", "finish", "error"]) post({ method: "addEventListener", value: e }); post({ method: "getDuration" }); post({ method: "getCurrentSound" }); const t = where(); if (t > 2) say("seekTo", t); say("playVideo"); } return; }
    if (k === "playProgress") { Object.assign(info, { currentTime: (x?.currentPosition ?? 0) / 1000, playerState: 1, seen: performance.now() }); return; } if (k === "play") info.playerState = 1; else if (k === "pause") info.playerState = 2; else if (k === "finish") { info.playerState = 0; if (v?.id === id) send({ t: "tv", end: id, ch: key }); } else if (k === "error") { send({ t: "tv", bad: id, ch: key }); dead = id; load(null); say_?.("SoundCloud won't play that one here. Try another song."); }
    else if (k === "getDuration" && x > 1000) { info.duration = x / 1000; if (v?.id === id && !v.d) { v.d = Math.round(x / 1000); send({ t: "tv", dur: v.d, id, ch: key }); } } else if (k === "getCurrentSound" && v?.id === id && v.wave === undefined) { const n = /([A-Za-z0-9]+_m)\.(?:json|png)/.exec(x?.waveform_url ?? "")?.[1]; if (n) setTimeout(() => { if (tv?.now?.id === v.id && tv.now.wave === undefined) send({ t: "tv", wave: n, id: v.id, ch: key, ms: Math.round((info.duration ?? 0) * 1000) }); }, 700 + Math.random() * 1500); }
  }
  addEventListener("message", e => {
    if (!frame || e.source !== frame.contentWindow) return; let m; try { m = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch { return; } if (cloud(id)) return fromCloud(m ?? {}); if (m.event === "onError") return failed(Number(m.info)); if (m.event === "onReady" || m.event === "initialDelivery") ready = true;
    if (m.info && typeof m.info === "object") { Object.assign(info, m.info); if (m.info.currentTime !== undefined) info.seen = performance.now(); if (m.info.playerState === 1) tries = 0; if (m.info.duration > 1 && tv?.now && tv.now.id === id && !tv.now.d) { tv.now.d = Math.round(m.info.duration); send({ t: "tv", dur: tv.now.d, id, ch: key }); } if (m.info.playerState === 0 && tv?.now?.id === id) send({ t: "tv", end: id, ch: key }); }
  });
  /** The browser only lets it make noise after a click, so the first click turns the sound on. */
  const wake = () => { radio.again(); air.again(); if (!hush || !frame) return; hush = false; vol = -1; say("unMute"); say("playVideo"); }; for (const k of ["pointerdown", "keydown"]) addEventListener(k, wake, true);
  /** Only a video its owner has locked to YouTube gets taken off for everybody. Anything else gets another go from YouTube's other address, then you're told. */
  let tries = 0; function failed(code) { const bad = id; if ([100, 101, 150].includes(code)) { send({ t: "tv", bad, ch: key }); dead = bad; load(null); say_?.(code === 100 ? "That video's gone or private." : "Whoever made that video only lets it play on YouTube itself. Try another one."); return; } if (tries++ < 2) { host = 1 - host; return void setTimeout(() => { if (tv?.now?.id === bad) load(tv.now, where()); }, 900); } dead = bad; load(null); say_?.(cloud(bad) ? "SoundCloud won't load for you. An ad blocker or a private window can cause that." : "YouTube won't load for you. An ad blocker or a private window can cause that."); }
  let say_ = null, full_ = null, ranAt = 0, told = ""; air.onBad(() => { const v = tv?.now; if (v?.radio && v.id === id) { say_?.("That station isn't answering."); send({ t: "tv", bad: v.id, ch: key }); dead = v.id; load(null); } });
  function pick(k) { const q = on_(k), was_ = tv?.now?.id, at_ = tv?.at; key = q?.[0] ?? k; tv = q?.[1] ?? { now: null, at: 0, next: [] }; if (tv.now?.id !== was_ || (tv.at !== at_ && Math.abs(tv.at - at_) > 1500)) { dead = null; if (shut !== tv.now?.id) shut = null; } }
  function load(v, at) {
    if (v?.id !== id && v) tries = 0; frame?.remove(); frame = null; air.stop(); id = v?.id ?? null; info = {}; ready = false; vol = -1; hush = false; knock = 0; if (!v) { box.hidden = true; return; } born = performance.now(); ranAt = tv?.at ?? 0;
    if (v.radio) { box.hidden = true; box.replaceChildren(); if (okay(v.radio)) air.play(v.radio.url); else if (told !== v.id) { told = v.id; say_?.(`${v.radio.by} put on a link from ${v.radio.host}. Press E at the screen if you want to hear it.`); } return; }
    if (v.file) {
      frame = $("video", { src: v.file, playsinline: true, "aria-label": v.title }); const el = frame, info_ = () => { if (frame === el) Object.assign(info, { duration: el.duration, currentTime: el.currentTime, playerState: el.ended ? 0 : el.paused ? 2 : 1 }); }; for (const k of ["timeupdate", "play", "pause"]) el.addEventListener(k, info_); el.addEventListener("ended", () => { if (frame === el) send({ t: "tv", end: v.id, ch: key }); }); el.addEventListener("error", () => { if (frame === el) { send({ t: "tv", bad: v.id, ch: key }); dead = v.id; load(null); } });
      el.addEventListener("loadedmetadata", () => { if (frame !== el) return; ready = true; if (el.duration > 1 && !v.d) { v.d = Math.round(el.duration); send({ t: "tv", dur: v.d, id: v.id, ch: key }); } const t = where(); if (t > 1 && t < el.duration) el.currentTime = t; clip("playVideo"); }); box.replaceChildren(frame); return;
    }
    if (cloud(v.id)) { frame = $("iframe", { src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(`https://api.soundcloud.com/tracks/${v.id.slice(2)}`)}&auto_play=true&visual=true&hide_related=true&show_comments=false&show_teaser=false&show_reposts=false`, allow: "autoplay; encrypted-media", title: `${v.title} on SoundCloud`, tabindex: "-1" }); box.replaceChildren(frame); return; }
    frame = $("iframe", { src: `https://www.youtube${host ? "" : "-nocookie"}.com/embed/${v.id}?autoplay=1&controls=0&disablekb=1&fs=0&rel=0&playsinline=1&iv_load_policy=3&enablejsapi=1&start=${Math.max(0, Math.floor(at))}&origin=${encodeURIComponent(location.origin)}`, allow: "autoplay; encrypted-media", referrerpolicy: "strict-origin-when-cross-origin", title: v.title, tabindex: "-1" }); box.replaceChildren(frame);
  }
  /** What a screen's showing: whatever the staff put on all of them, or its own line, or else whatever's on at the plaza. */
  const on_ = k => (all.cast?.now ? ["cast", all.cast] : all.ch[k]?.now ? [k, all.ch[k]] : all.ch.plaza?.now ? ["plaza", all.ch.plaza] : null), keyOf = o => `o${Math.round(o.x)}_${Math.round(o.z)}`;
  const where = () => (tv ? (Date.now() + skew - tv.at) / 1000 : 0);
  /** Keep knocking until the player answers, get it going if the browser held it back, and keep everybody at the same second. */
  function mind(dt) {
    if (!frame) return; const now = performance.now(), age = now - born;
    if (!ready) { knock -= dt; if (knock <= 0 && !cloud(id)) { knock = 0.35; post({ event: "listening", id: 1, channel: "widget" }); } if (age > 14_000) failed(-1); return; }
    lastSync += dt; if (lastSync < 2) return; lastSync = 0; const st = info.playerState, t = where(); if (st === 1) { if (info.duration > 0 && info.currentTime !== undefined && Math.abs(info.currentTime - t) > 3.5 && t < info.duration - 1) say("seekTo", t, true); return; } if (st === 3 || st === 0) return;
    if (age > 3500 && !hush) { hush = true; vol = 0; say("mute"); if (tv?.now) say_?.("Click anywhere to hear the video."); } say("playVideo");
  }
  return {
    list, get tv() { return tv; }, get key() { return key; }, get all() { return all; }, on: on_,
    /** The screen you're standing at, if there is one. */
    here(p) { let k = null, bd = 1; for (const s of list) { const d = Math.hypot(p.x - s.C.x, p.y - s.C.y, p.z - s.C.z) / 60; if (d < bd) { bd = d; k = s.key; } } for (const o of home ?? []) if (SETS[o.k] && !o.cutOut) { const d = Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) / (o.k === "bigscreen" ? 60 : 14); if (d < bd) { bd = d; k = keyOf(o); } } return k; }, get radio() { return station; }, get air() { return air; }, retune() { if (tv?.now?.radio) { told = ""; load(tv.now, 0); } }, vols, duck(k) { quiet = k; }, hushFor(k) { own = k; }, get quiet() { return quiet * own; }, mayPlay(f) { okay = f; }, setVol(k, v) { vols[k] = v; store.set(k + "vol", v); vol = -1; }, get mini() { return away; }, setMini(on) { away = on; shut = null; store.set("tvmini", on); }, get state() { return was; },
    big(on) { big = on; if (on && dead === tv?.now?.id) dead = null; box.classList.toggle("full", on); if (on) box.style.transform = ""; }, onFull(f) { full_ = f; },
    /** How loud the town's radio comes out of the nearest TV with nothing else on, 0 to 1. */
    speaker(p) { let v = 0; if (all.cast?.now || all.ch.plaza?.now) return 0; for (const o of home ?? []) { const S = SETS[o.k]; if (!S || o.cutOut) continue; const d = Math.hypot(o.x - p.x, (o.y - p.y) * 1.8, o.z - p.z), far = S[4] * 1.3; if (d < far && !all.ch[keyOf(o)]?.now && !dark.has(keyOf(o))) v = Math.max(v, (1 - d / far) * 0.85); } return v; },
    /** The TV you're sitting or standing in front of, close enough to reach for the remote. */
    close(p) { let k = null, bd = 7; for (const o of home ?? []) { const S = SETS[o.k]; if (!S || o.cutOut || o.k === "bigscreen") continue; const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd && Math.abs(o.y - p.y) < 2.4) { bd = d; k = keyOf(o); } } return k; },
    /** Turning one TV off is only for you. */
    dark: k => dark.has(k), setDark(k, on) { if (on) dark.add(k); else dark.delete(k); store.set("tvdark", [...dark].slice(-40)); },
    /** Every TV in a house, as a list that can change while you play. */
    owned(L) { home = L; },
    set(v) { skew = v.t - Date.now(); all = v; pick(last); },
    tune(r) { station = r; if (!r || !okay(r)) return radio.stop(); radio.play(r.url); }, ear: radio, off, get level() { return level; },
    /** The song or video that's on for you, and where it is right now. */
    playing() { const v = tv?.now; if (!v || !was || v.id === dead) return null; if (v.radio) return { v, key, at: 0, long: 0, el: null, ear: air }; const t = info.playerState === 1 && info.currentTime !== undefined && frame ? info.currentTime + Math.min(3, (performance.now() - (info.seen ?? performance.now())) / 1000) : where(); return { v, key, at: Math.max(0, t), long: info.duration || v.d || 0, el: frame?.tagName === "VIDEO" ? frame : null }; },
    /** The closest TVs in people's houses, for whatever the music puts on them. */
    nearSets(p, n) { const L = []; for (const o of home ?? []) { const S = SETS[o.k]; if (!S || o.cutOut || o.k === "bigscreen" || dark.has(keyOf(o))) continue; const d = Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z); if (d < 26) L.push([d, o, S]); } return L.sort((a, b) => a[0] - b[0]).slice(0, n).map(([, o, S]) => setOf(o, S)); },
    /** The hole in the picture, where the frame goes, and how loud everything is. ears: where you are; near: how close to a radio (0 to 1). */
    draw(cam, grade, near, dt) {
      const p = cam.position, U = grade, some = Boolean(on_("plaza")) || Object.keys(all.ch).length > 0; let best = null, bs = 9, bd = 85;
      for (const s of list) { const d = p.distanceTo(s.C); if (Math.abs(p.y - s.C.y) > (s.C.y < 0 ? 14 : 45) || (p.x - s.C.x) * s.N.x + (p.z - s.C.z) * s.N.z < 0.1) continue; if (d < 85 && d / s.w < bs && on_(s.key)) { bs = d / s.w; bd = d; best = s; } }
      if (some && home) for (const o of home) { const S = SETS[o.k]; if (!S || o.cutOut) continue; const d = Math.hypot(o.x - p.x, o.y + S[2] - p.y, o.z - p.z); if (d > S[4] || d / S[0] >= bs) continue; const s = setOf(o, S); if (!on_(s.key) || dark.has(s.key)) continue; if (p.clone().sub(s.C).dot(s.N) < 0.1) continue; bs = d / S[0]; bd = d; best = s; }
      let heard = null; if (!best) { // sound carries round corners and out of the back of the set, so walking behind a TV never cuts it off
        const near_ = (k, d, far, make) => { if (d < far && d < bd && on_(k)) { bd = d; heard = make(); } }; bd = 85; for (const q of list) if (Math.abs(p.y - q.C.y) < (q.C.y < 0 ? 14 : 45)) near_(q.key, p.distanceTo(q.C), 85, () => q); if (home) for (const o of home) { const S = SETS[o.k]; if (S && !o.cutOut && !dark.has(keyOf(o))) near_(keyOf(o), Math.hypot(o.x - p.x, (o.y - p.y) * 1.5, o.z - p.z), S[4] * 1.5, () => setOf(o, S)); }
      }
      const by = best ?? heard; if (by) last = by.key; pick(last); const now = tv?.now && tv.now.id !== dead ? tv.now : null; if (!now) best = heard = null;
      const onAir = Boolean(now?.radio), small = Boolean(now) && !onAir && !best && !big && (away || cloud(now.id)) && shut !== now.id, on = Boolean(now) && (onAir ? Boolean(by) || key === "cast" : best || heard || big || small) && !stopped; U.hOn.value = 0; if (on && (id !== now.id || ranAt !== tv.at)) load(now, where()); if (!on && (frame || (id && air.url))) load(null);
      for (const s of list) s.card.material.color.set(on_(s.key) ? "#8f98b0" : "#cfd6e6"); const mode = !on ? "" : onAir ? "air" : big ? "big" : best && !cloud(now.id) ? "screen" : small || best ? "mini" : "heard"; if (mode !== was) { was = mode; box.classList.toggle("small", mode === "mini"); mini.hidden = mode !== "mini"; wrap.classList.toggle("withmini", mode === "mini"); if (mode === "mini") { box.style.transform = ""; mini.firstChild.textContent = now.title; } }
      if (mode === "mini" && mini.firstChild.textContent !== now.title) mini.firstChild.textContent = now.title;
      if (mode === "screen") {
        const V = cam.matrixWorldInverse, o = a.copy(best.O).applyMatrix4(V).clone(), u = best.U.clone().transformDirection(V).multiplyScalar(best.w), v = new T.Vector3(0, 1, 0).transformDirection(V).multiplyScalar(best.h), front = p.clone().sub(best.C).dot(best.N) > 0.1, pts = [[0, 1], [1, 1], [1, 0], [0, 0]].map(([i, j]) => o.clone().addScaledVector(u, i).addScaledVector(v, j)); box.hidden = !front || pts.some(q => q.z > -0.15);
        if (!box.hidden) { U.hOn.value = 1; U.hO.value.copy(o); U.hU.value.copy(u); U.hV.value.copy(v); const w = wrap.clientWidth, h = wrap.clientHeight, s = pts.map(q => { q.applyMatrix4(cam.projectionMatrix); return [(q.x * 0.5 + 0.5) * w, (0.5 - q.y * 0.5) * h]; }); box.style.transform = square(s); }
      } else box.hidden = !on || onAir || mode === "heard";
      const loud = on ? (mode === "big" ? 1 : !by ? 0.55 : Math.max(0, 1 - bd / (by.reach ?? 80)) ** 1.3) * vols.tv * quiet * own * (off.has("tv") && mode !== "big" ? 0 : 1) : 0, V100 = Math.round(loud * 100); level = loud; if (frame && ready && !hush && Math.abs(V100 - vol) > 1) { vol = V100; say("unMute"); say("setVolume", V100); } if (onAir) air.volume = Math.min(1, loud); mind(dt);
      if (station) radio.volume = Math.max(0, Math.min(1, near * vols.radio * quiet * own * (off.has("radio") ? 0 : 1) * (1 - Math.min(1, loud * 1.6) * 0.9)));
    },
    stop() { stopped = true; radio.stop(); air.stop(); load(null); mini.hidden = true; }, tell(f) { say_ = f; }
  };
  function setOf(o, [w, h, up, off, reach]) { let s = sets.find(q => q.o === o); if (s) return s; { const z = o.s ?? 1; w *= z; h *= z; up *= z; off *= z; } const r = o.q * Math.PI / 2, U = new T.Vector3(-Math.cos(r), 0, Math.sin(r)), N = new T.Vector3(-Math.sin(r), 0, -Math.cos(r)), C = new T.Vector3(o.x, o.y + up, o.z).addScaledVector(N, off); s = { o, key: keyOf(o), w, h, U, N, C, reach: reach * 1.5, O: C.clone().addScaledVector(U, -w / 2).add(new T.Vector3(0, -h / 2, 0)) }; sets.push(s); if (sets.length > 40) sets.shift(); return s; }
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
/** Every billboard, poster and notice board shows an ad, and they take turns. Quiet big screens show them too. */
export async function hangSigns(scene, live, { signs: list = [], swap = 25 } = {}, screens = null) {
  if (!list.length) return []; const { paint } = await import("/ads/art.js"), SIZE = [[1280, 664], [900, 635]], made = new Map(), out = [], faces = [];
  /** One picture for each ad and shape, painted the first time a sign needs it. */
  const face = async (i, k) => { const id = `${i}.${k}`; if (!made.has(id)) made.set(id, (async () => { const c = document.createElement("canvas"); [c.width, c.height] = SIZE[k]; await paint(c, list[i]); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; })()); return made.get(id); };
  const turn = async (f, i) => { const t = await face(i, f.k); f.i = i; f.m.map = f.m.emissiveMap = t; f.m.color.set("#ffffff"); f.m.needsUpdate = !f.on; f.on = true; f.at.ad = f.o.ad = adOf(list[i]); }, adOf = a => ({ id: a.id, b: a.link ? a.button || "Take a look" : null, u: `/ads/go/${a.id}?at=town` });
  let n = 0; const hang = (o, w, h, y, z, k, at) => { const m = new T.MeshStandardMaterial({ color: "#223", roughness: 0.55, emissive: "#ffffff", emissiveIntensity: 0.34 }), q = new T.Mesh(new T.PlaneGeometry(w, h), m), r = o.q * Math.PI / 2; q.position.set(o.x - Math.sin(r) * z, o.y + y, o.z - Math.cos(r) * z); q.rotation.y = r + Math.PI; scene.add(q); const spot = at ?? { x: o.x, y: o.y, z: o.z, ad: {} }; if (!at) out.push(spot); faces.push({ mesh: q, o: at?.o ?? o, m, k, at: spot, i: n++ % list.length }); return spot; };
  for (const o of live.billboard ?? []) { const s = hang(o, 7.9, 4.1, 6.2, 0.24, 0); s.o = o; hang({ ...o, q: o.q + 2 }, 7.9, 4.1, 6.2, 0.24, 0, s); } for (const o of live.poster ?? []) hang(o, 2.04, 1.44, 1.7, 0.07, 1); for (const o of live.kiosk ?? []) { const s = hang({ ...o }, 1.1, 0.78, 1.9, 0.7, 1); s.o = o; hang({ ...o, q: o.q + 2 }, 1.1, 0.78, 1.9, 0.7, 1, s); }
  /** The same ads on another planet, for as long as that planet's loaded. g: what it hangs from. */
  out.world = (g, spots, P, signs) => { const mine = [], posts = geo("billboard"), mat = stuff({ solo: true }); mat.userData.u.uPaint.value.set("#8a5cf0"); for (const [x, y, z, a] of spots) { const o = { x, y, z, q: a / (Math.PI / 2) }, b = new T.Mesh(posts, mat), had = faces.length; b.position.set(x, y, z); b.rotation.y = a; b.castShadow = b.receiveShadow = true; g.add(b); const s = hang(o, 7.9, 4.1, 6.2, 0.24, 0); s.o = o; hang({ ...o, q: o.q + 2 }, 7.9, 4.1, 6.2, 0.24, 0, s); out.pop(); signs.push(s); mine.push([s, ...faces.slice(had)]); for (const f of faces.slice(had)) { g.add(f.mesh); if (P.night > 0.3) f.m.emissiveIntensity = 0.8; void turn(f, f.i); } }
    return () => { for (const [s, ...F] of mine) { signs.splice(signs.indexOf(s), 1); for (const f of F) { faces.splice(faces.indexOf(f), 1); f.m.dispose(); } } mat.dispose(); }; };
  for (const f of faces) await turn(f, f.i); if (screens) { const at = []; for (const [j, s] of screens.list.entries()) at.push({ s, i: j }); const idle = async () => { for (const q of at) { q.i = (q.i + 1) % list.length; const t = await face(q.i, 0); q.s.card.material.map = t; q.s.card.material.needsUpdate = true; } }; await idle(); setInterval(() => { if (!document.hidden) void idle(); }, 20_000); }
  if (swap && list.length > 1) { let c = 0; setInterval(() => { if (document.hidden) return; const f = faces[c++ % faces.length]; void turn(f, (f.i + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length); }, Math.max(400, swap * 1000 / Math.max(1, faces.length))); }
  return out;
}
