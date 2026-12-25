// The big screens and the town radio. A video plays in a frame behind the picture, and the picture has a hole in it
// exactly where the screen hangs, so people standing in front of it cover it up like they should.
import * as T from "/activity/three-0.187-full.js";
import { $, store } from "./kit.js";
import { SCREENS } from "./plan.js";
import { spotY } from "./places.js";
const W = 1280, H = 720, a = new T.Vector3();
export function makeScreens(scene, wrap, send) {
  const list = SCREENS.map(([m, x, z, q, up, w, off, lift]) => { const y = spotY(x, z, lift) + up, r = q * Math.PI / 2, h = w * 9 / 16, U = new T.Vector3(-Math.cos(r), 0, Math.sin(r)), N = new T.Vector3(-Math.sin(r), 0, -Math.cos(r)), C = new T.Vector3(x, y, z).addScaledVector(N, m === "stage" ? -off + 0.01 : -off + 0.02), card = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: "#0c0d18" })); card.position.copy(C); card.rotation.y = r + Math.PI; scene.add(card); return { m, C, U, N, w, h, card, O: C.clone().addScaledVector(U, -w / 2).add(new T.Vector3(0, -h / 2, 0)) }; });
  const idle = poster(), box = $("div", { class: "vid", hidden: true }), radio = new Audio(); radio.preload = "none"; for (const s of list) { s.card.material.map = idle; s.card.material.color.set("#cfd6e6"); s.card.material.needsUpdate = true; } wrap.prepend(box);
  let tv = null, skew = 0, frame = null, id = null, vol = -1, info = {}, vols = { tv: store.get("tvvol", 0.8), radio: store.get("radiovol", 0.6) }, lastSync = 0, ready = false, station = null, big = false;
  const say = (func, ...args) => frame?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
  addEventListener("message", e => { if (!frame || e.source !== frame.contentWindow) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.event === "onError") return send({ t: "tv", bad: id }); if (m.event === "onReady" || m.event === "initialDelivery") ready = true; if (m.info) { Object.assign(info, m.info); if (m.info.duration > 1 && tv?.now && !tv.now.d) { tv.now.d = Math.round(m.info.duration); send({ t: "tv", dur: tv.now.d, id }); } if (m.info.playerState === 0 && tv?.now?.id === id) send({ t: "tv", end: id }); } });
  function load(v, at) { frame?.remove(); frame = null; id = v?.id ?? null; info = {}; ready = false; vol = -1; if (!v) { box.hidden = true; return; } frame = $("iframe", { src: `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&controls=0&disablekb=1&fs=0&rel=0&playsinline=1&iv_load_policy=3&enablejsapi=1&start=${Math.max(0, Math.floor(at))}&origin=${encodeURIComponent(location.origin)}`, allow: "autoplay; encrypted-media", title: v.title, tabindex: "-1" }); frame.addEventListener("load", () => frame?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*")); box.replaceChildren(frame); }
  const where = () => (tv ? (Date.now() + skew - tv.at) / 1000 : 0);
  return {
    list, get tv() { return tv; }, get radio() { return station; }, vols, setVol(k, v) { vols[k] = v; store.set(k + "vol", v); vol = -1; }, big(on) { big = on; box.classList.toggle("full", on); if (on) box.style.transform = ""; },
    set(v) { skew = v.t - Date.now(); const same = tv?.now?.id === v.now?.id && tv?.at === v.at; tv = v; if (!same && (id !== null || v.now)) { if (id !== null || big) load(v.now, where()); } },
    tune(r) { station = r; if (!r) { radio.pause(); radio.removeAttribute("src"); radio.load(); return; } radio.src = r.url; radio.play().catch(() => {}); },
    /** The hole in the picture, where the frame goes, and how loud everything is. ears: where you are; near: how close to a radio (0 to 1). */
    draw(cam, grade, near, dt) {
      const p = cam.position; let best = null, bd = 85; for (const s of list) { const d = p.distanceTo(s.C); if (d < bd) { bd = d; best = s; } } const on = Boolean(tv?.now) && (best || big), U = grade; U.hOn.value = 0; if (tv?.now && on && id !== tv.now.id) load(tv.now, where()); if (!on && frame) load(null);
      for (const s of list) s.card.material.color.set(tv?.now ? "#8f98b0" : "#cfd6e6");
      if (on && best && !big) {
        const V = cam.matrixWorldInverse, o = a.copy(best.O).applyMatrix4(V).clone(), u = best.U.clone().transformDirection(V).multiplyScalar(best.w), v = new T.Vector3(0, 1, 0).transformDirection(V).multiplyScalar(best.h), front = p.clone().sub(best.C).dot(best.N) > 0.1, pts = [[0, 1], [1, 1], [1, 0], [0, 0]].map(([i, j]) => o.clone().addScaledVector(u, i).addScaledVector(v, j)); box.hidden = !front || pts.some(q => q.z > -0.15);
        if (!box.hidden) { U.hOn.value = 1; U.hO.value.copy(o); U.hU.value.copy(u); U.hV.value.copy(v); const w = wrap.clientWidth, h = wrap.clientHeight, s = pts.map(q => { q.applyMatrix4(cam.projectionMatrix); return [(q.x * 0.5 + 0.5) * w, (0.5 - q.y * 0.5) * h]; }); box.style.transform = square(s); }
      } else if (!big) box.hidden = true; else box.hidden = !tv?.now;
      const loud = on ? (big ? 1 : Math.max(0, 1 - bd / 80) ** 1.3) * vols.tv : 0, V100 = Math.round(loud * 100); if (frame && ready && Math.abs(V100 - vol) > 1) { vol = V100; say("unMute"); say("setVolume", V100); } lastSync += dt; if (frame && ready && lastSync > 6) { lastSync = 0; const t = where(); if (info.currentTime !== undefined && info.playerState === 1 && Math.abs(info.currentTime + 0 - t) > 3 && t < (tv.now?.d || 1e9)) say("seekTo", t, true); if (info.playerState === 2 || info.playerState === 5 || info.playerState === -1) say("playVideo"); frame.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*"); }
      if (station) radio.volume = Math.max(0, Math.min(1, near * vols.radio * (1 - loud * 0.9)));
    },
    stop() { radio.pause(); load(null); }
  };
}
/** The turn, tilt and stretch that lays a flat box over four corners. */
function square(s) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = s, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, k = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / k, h = (dx1 * dy3 - dx3 * dy1) / k;
  const m = [(x1 - x0 + g * x1) / W, (y1 - y0 + g * y1) / W, 0, g / W, (x3 - x0 + h * x3) / H, (y3 - y0 + h * y3) / H, 0, h / H, 0, 0, 1, 0, x0, y0, 0, 1]; return `matrix3d(${m.map(v => +v.toFixed(8)).join(",")})`;
}
function poster() { const c = document.createElement("canvas"); c.width = 1024; c.height = 576; const g = c.getContext("2d"), l = g.createLinearGradient(0, 0, 1024, 576); l.addColorStop(0, "#1b1446"); l.addColorStop(0.55, "#5a1f7a"); l.addColorStop(1, "#ff4d8d"); g.fillStyle = l; g.fillRect(0, 0, 1024, 576); for (let i = 0; i < 26; i++) { const h = 60 + Math.abs(Math.sin(i * 1.7) * 190); g.fillStyle = `rgba(255,255,255,${0.1 + (i % 3) * 0.05})`; g.fillRect(30 + i * 38, 576 - h, 26, h); } g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "120px 'Lilita One', Impact, sans-serif"; g.fillText("NOTHING ON", 512, 250); g.font = "46px Inter, sans-serif"; g.fillText("Walk up and put on a video for everybody", 512, 330); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }

// ---------- signs around the island ----------
export const ADS = [
  { t: "Bring this island to your own server", s: "Add Steam Value Checker to Discord. It's free.", b: "Add the bot", u: "/invite?src=town", c: ["#0d2d5e", "#4da3ff"] },
  { t: "Like it here?", s: "A vote on Top.gg helps other people find the bot.", b: "Vote", u: "/vote", c: ["#5a1230", "#ff5f7e"] },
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
