// The music visualizers, standing in the world: a real stage for the ones with somebody on it, and giant screens for the rest.
import * as T from "/activity/three-0.187-full.js";
import { DEEP, FLAT, SCREENS, STAGES, WORLDS } from "./vizlist.js";
const { sin, min, max, floor, hypot, random, PI } = Math, HOLD = 26, isWorld = id => WORLDS.some(q => q[0] === id) || STAGES.some(q => q[0] === id), TURNS = [...STAGES, ...SCREENS], isFlat = id => FLAT.some(q => q[0] === id);
/** What it needs from the game: the beat, where you are, the song's colors, and how much movement you want. */
export const link = { pulse: null, me: null, opts: {}, colors: null, wrap: null, phone: false };
const S = { cur: new Float32Array(24), a: "#ff3f8e", b: "#39d5ff", e: 0, bass: 0, beat: 0, title: "", img: null, live: false, drop: false }; let clock = 0, kicked = false, loud = 0.4;
/** The beat the way the visualizers want it. With nothing playing they idle along quietly. */
function listen(dt) {
  clock += dt; const P = link.pulse, calm = link.opts.calm || link.opts.music === "soft" ? 0.45 : 1; S.live = Boolean(P?.on) && link.opts.music !== "off"; kicked = false;
  if (S.live) { let peak = 0; for (let i = 0; i < 24; i++) peak = max(peak, S.cur[i] = P.bars[min(31, floor(i * 32 / 24))]); loud = max(0.12, peak, loud * Math.exp(-dt * 0.25)); /* quiet songs should move as much as loud ones */ const k = 0.95 / loud; for (let i = 0; i < 24; i++) S.cur[i] = min(1, S.cur[i] * k); S.e = min(1, P.level * k * 1.15); S.bass = min(1, P.bass * k); S.beat = P.beat * calm; S.title = P.title ?? ""; kicked = P.kick; const c = link.colors; if (c) { S.a = `#${c[0].getHexString()}`; S.b = `#${c[1].getHexString()}`; } }
  else { const b = clock * 1.5, f = b - floor(b); for (let i = 0; i < 24; i++) S.cur[i] = 0.16 + 0.12 * sin(clock * 1.3 + i * 0.7) + 0.08 * sin(clock * 2.9 + i * 1.9); const was = S.beat; S.beat = Math.exp(-f * 5) * 0.85 * calm; kicked = S.beat > was + 0.3; S.e = 0.22; S.bass = 0.2 + S.beat * 0.2; S.title = ""; S.a = "#ff3f8e"; S.b = "#39d5ff"; }
}

// ---------- giant screens ----------
const W = () => (link.phone ? 640 : 1024), feeds = new Map(); let gl = null, glWait = null, flatWait = null, Worlds = null, wWait = null, dead = false, noWorlds = false, turn = 0, nowAll = DEEP[floor(random() * DEEP.length)][0], paced = 0, next = 0, home = null;
const hidden = () => { if (!home) { home = document.createElement("div"); Object.assign(home.style, { position: "absolute", left: "-4000px", top: "0", width: `${W()}px`, height: `${W() * 9 / 16}px`, pointerEvents: "none" }); home.setAttribute("aria-hidden", "true"); (link.wrap ?? document.body).append(home); } const c = document.createElement("canvas"); Object.assign(c.style, { position: "absolute", inset: "0", width: "100%", height: "100%" }); home.append(c); return c; };
/** The full screen scenes all share one canvas, fetched the first time a screen's in sight. */
function classics() { if (gl || dead) return gl; glWait ??= new Promise((ok, no) => { if (window.VizGL) return ok(); const s = document.createElement("script"); s.src = "/vizgl.js"; s.onload = ok; s.onerror = no; document.head.append(s); }).then(() => { const c = hidden(), v = window.VizGL.create(c, { max: W(), quality: 1, steady: true }); if (v) gl = { v, c }; else dead = true; }).catch(e => { console.error("[visualizer]", e); glWait = null; }); return null; }
/** Our own worlds each need a canvas to themselves, or two screens showing different ones would keep throwing each other out. A few at most: they're heavy. */
const places = new Map(), MOST = () => (link.phone ? 1 : 3);
function arcade(id) {
  if (noWorlds) return null; if (!Worlds) { wWait ??= import("/activity/vizworlds.js").then(m => { Worlds = m.createWorlds; }).catch(e => { console.error("[visualizer]", e); noWorlds = true; }); return null; }
  let w = places.get(id); if (!w) { const T0 = performance.now(); if (places.size >= MOST()) { const [k, o] = [...places].sort((a, b) => a[1].at - b[1].at)[0]; if (T0 - o.at < 1500) return null; places.delete(k); places.set(id, w = o); } else { const c = hidden(); places.set(id, w = { c, v: Worlds(c, { quality: 0.8, max: W(), steady: true }), at: 0 }); } } w.at = performance.now(); return w;
}
/** The flat ones draw straight onto their screen. */
function flat(f, id) { if (!window.VizFlat) { flatWait ??= ["/vizkit.js", "/vizflat.js"].reduce((p, u) => p.then(() => new Promise((ok, no) => { if (u === "/vizkit.js" && window.VizKit) return ok(); const s = document.createElement("script"); s.src = u; s.onload = ok; s.onerror = no; document.head.append(s); })), Promise.resolve()).catch(e => { console.error("[visualizer]", e); }); return; } f.flat ??= window.VizFlat.create(f.c); if (f.flat.render(id, { ...S, t: Date.now() / 1000 % 86400, dpr: f.c.width / 1600 })) f.tex.needsUpdate = f.drawn = true; }
function feed(id) { let f = feeds.get(id); if (!f) { const c = document.createElement("canvas"); c.width = W(); c.height = W() * 9 / 16; const g = c.getContext("2d", { alpha: false }), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = T.LinearFilter; f = { id, c, g, tex, mat: new T.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }), n: 0, d: 1e9, seen: 0 }; feeds.set(id, f); } return f; }
const copy = (f, c) => { f.g.fillStyle = "#000"; f.g.fillRect(0, 0, f.c.width, f.c.height); f.g.drawImage(c, 0, 0, f.c.width, f.c.height); f.tex.needsUpdate = f.drawn = true; };
/** Whoever's next on the screens that swap: everything gets a go before anything comes round again. */
let queue = [], strain = 0.016; function nextUp() { if (!queue.length) { queue = TURNS.map(q => [random(), q[0]]).sort((a, b) => a[0] - b[0]).map(q => q[1]); if (queue[0] === nowAll) queue.push(queue.shift()); } let n = queue.shift(); while (n && (link.phone || noWorlds || strain > 0.026) && isWorld(n)) n = queue.shift(); if (n) nowAll = n; }
/** The one that swaps, for screens that were already there. Say how far away you are every frame it's in sight. */
export function channel() { const f = feed("all"); f.n++; return { mat: f.mat, get ready() { return Boolean(f.drawn); }, near(d) { f.d = min(f.d, d); f.seen = performance.now(); } }; }
/** Draws what the screens near you are showing. The closest few take turns, so three screens cost the same as one. */
export function tick(dt) {
  listen(dt); strain += (min(0.2, dt) - strain) * 0.02; /* on a slower PC the pictures move a little less often and the heaviest ones sit it out */ turn += dt; if (turn > HOLD && (kicked || turn > HOLD + 4)) { turn = 0; nextUp(); }
  paced += dt; if (paced < (strain > 0.026 ? 0.06 : 0.031)) return; paced = 0; const T0 = performance.now(), near = [...feeds.values()].filter(f => f.n > 0 && T0 - f.seen < 500).sort((a, b) => a.d - b.d).slice(0, 3); for (const f of near) f.d = 1e9; if (!near.length) return; const f = near[next++ % near.length], id = f.id === "all" ? nowAll : f.id;
  if (isFlat(id)) return flat(f, id); f.flat?.wipe();
  if (isWorld(id)) { const w = arcade(id); if (w && w.v.render(id, S) === false) noWorlds = true; else if (w && w.v.ready === id) copy(f, w.c); if (!noWorlds) return; }
  const v = classics(); if (!v) return; if (v.v.render(isWorld(id) ? "wormhole" : id, S)) copy(f, v.c);
}
const frameM = new T.MeshStandardMaterial({ color: "#17131f", roughness: 0.5, metalness: 0.5 }), frameG = new T.BoxGeometry(1.8, 1.04, 0.07).translate(0, 0.52, -0.012), faceG = new T.PlaneGeometry(1.7778, 1).translate(0, 0.52, 0.026), here = new T.Vector3();
/** One giant screen, a meter tall until it's made bigger. id: which one, or "all". */
export function screen(id) {
  const g = new T.Group(), f = feed(id), b = new T.Mesh(frameG, frameM); b.castShadow = b.receiveShadow = true; g.add(b, new T.Mesh(faceG, f.mat)); f.n++; let off = false;
  return { g, step() { g.getWorldPosition(here); const m = link.me; f.d = min(f.d, m ? hypot(here.x - m.x, here.z - m.z) : 50); f.seen = performance.now(); }, free() { if (off) return; off = true; f.n--; g.removeFromParent(); if (f.n <= 0) { feeds.delete(id); f.tex.dispose(); f.mat.dispose(); } } };
}

// ---------- on stage ----------
/** A stage with somebody on it, one unit tall until it's made bigger. "all" swaps who's on every so often. */
export function stage(id) {
  const g = new T.Group(), in_ = new T.Group(); in_.scale.setScalar(1 / 15); g.add(in_); let set = null, coming = null, off = false, n = id === "all" ? floor(random() * STAGES.length) : max(0, STAGES.findIndex(q => q[0] === id)), t = 0;
  async function load(k) { if (coming) return; coming = true; try { const { raveSet } = await import("/activity/vizrave.js"); if (off) return; const s = raveSet(k, { small: link.phone }); s.g.visible = false; in_.add(s.g); if (!set) { s.g.visible = true; set = s; } await s.ready; if (off) return s.free(); s.g.visible = true; if (set !== s) { set?.free(); set = s; } t = 0; } catch (e) { console.error("[stage]", e); } finally { coming = null; } }
  void load(n);
  return { g, step(dt) { if (!set) return; t += dt; if (id === "all" && t > 48 && kicked) { t = -1e9; n = (n + 1 + floor(random() * (STAGES.length - 1))) % STAGES.length; void load(n); } set.update(clock % 3600, min(0.1, dt), S); }, free() { off = true; set?.free(); set = null; g.removeFromParent(); } };
}
void PI;
