// Little pictures of pieces, taken with the island's own camera and light, a few each frame so nothing stutters.
import * as T from "/activity/three-0.187-full.js";
import { geo } from "/activity/stickart.js";
import { stuff, glass } from "./stuff.js";
import { need } from "./decor.js";
import { leafOf, home } from "./homekit.js";
const PX = 112, { max, hypot } = Math;
export function makeThumbs(r) {
  const done = new Map(), queue = []; let on = false, S = null; const paint = (cv, src) => { cv.getContext("2d").drawImage(src, 0, 0, cv.width, cv.height); };
  function stage() { if (S) return S; const s = new T.Scene(), c = new T.OrthographicCamera(-1, 1, 1, -1, -40, 40), sun = new T.DirectionalLight("#fff1d8", 3.1), rim = new T.DirectionalLight("#a8c6ff", 1); sun.position.set(-2.4, 4, 5); rim.position.set(4, 1, -3); s.add(new T.HemisphereLight("#ffffff", "#8b93b0", 2.3), sun, rim); return (S = { s, c, g: glass({ solo: true }), rt: new T.WebGLRenderTarget(PX * 2, PX * 2, { samples: 4 }), buf: new Uint8Array(PX * PX * 16), mats: new Map() }); }
  const matOf = c => { const q = stage(); let m = q.mats.get(c); if (!m) { m = stuff({ solo: true }); m.userData.u.uPaint.value.set(c); q.mats.set(c, m); } return m; };
  function shoot(list) {
    const q = stage(), g = new T.Group(), b = new T.Box3(); for (const [k, x, y, z, t, c] of list) for (const part of [0, 1]) { const ge = geo(k, part); if (!ge) continue; const o = new T.Mesh(ge, part ? q.g : matOf(c ?? "#ffffff")); o.position.set(x, y, z); o.rotation.y = t * Math.PI / 2; g.add(o); }
    g.updateMatrixWorld(true); b.setFromObject(g); if (b.isEmpty()) return null; const m = b.getCenter(new T.Vector3()), d = b.getSize(new T.Vector3()), k = 1.9 / max(0.02, hypot(d.x, d.y, d.z)), w = new T.Group(), v = new T.Group(); g.position.copy(m).negate(); v.add(g); v.rotation.y = Math.PI + 0.62; w.add(v); w.rotation.x = 0.42; w.scale.setScalar(k * 1.06); q.s.add(w);
    const old = r.getRenderTarget(), al = r.getClearAlpha(), tone = r.toneMapping, sh = r.shadowMap.enabled; r.shadowMap.enabled = false; r.toneMapping = T.NoToneMapping; r.setClearAlpha(0); r.setRenderTarget(q.rt); r.clear(); r.render(q.s, q.c); r.readRenderTargetPixels(q.rt, 0, 0, PX * 2, PX * 2, q.buf); r.setRenderTarget(old); r.setClearAlpha(al); r.toneMapping = tone; r.shadowMap.enabled = sh; q.s.remove(w);
    const W = PX * 2, cv = document.createElement("canvas"); cv.width = cv.height = W; const x2 = cv.getContext("2d"), im = x2.createImageData(W, W), G = (makeThumbs.G ??= Uint8Array.from({ length: 256 }, (_, i) => 255 * (i / 255) ** (1 / 2.2))); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const a = ((W - 1 - y) * W + x) * 4, i = (y * W + x) * 4; im.data[i] = G[q.buf[a]]; im.data[i + 1] = G[q.buf[a + 1]]; im.data[i + 2] = G[q.buf[a + 2]]; im.data[i + 3] = q.buf[a + 3]; } x2.putImageData(im, 0, 0); return cv;
  }
  const partsOf = (k, c) => { if (k.startsWith("home:")) return home(k.slice(5)).list; const L = [[k, 0, 0, 0, 0, c]], leaf = leafOf(k); if (leaf) L.push([leaf[0], leaf[1], 0, 0, 0, null]); return L; };
  function tick() { on = false; const t0 = performance.now(); while (queue.length && performance.now() - t0 < 9) { const [key, k, c, cv] = queue.shift(); if (!cv.isConnected && cv.dataset.keep !== "1") continue; if (!done.has(key)) { const L = partsOf(k, c), w = need(L.map(q => q[0])); if (w) { w.then(() => { queue.push([key, k, c, cv]); go(); }).catch(() => {}); continue; } const p = shoot(L); if (!p) continue; done.set(key, p); if (done.size > 900) done.delete(done.keys().next().value); } paint(cv, done.get(key)); cv.classList.add("in"); } if (queue.length) go(); }
  const go = () => { if (!on) { on = true; requestAnimationFrame(tick); } };
  /** A small canvas that fills itself in. k: a piece, or "home:cottage". */
  return function thumb(k, c, cls = "th") { const cv = document.createElement("canvas"); cv.width = cv.height = k.startsWith("home:") ? PX * 2 : PX; cv.className = cls; cv.setAttribute("aria-hidden", "true"); const key = `${k}|${c ?? ""}`; if (done.has(key)) { paint(cv, done.get(key)); cv.classList.add("in"); } else { queue.push([key, k, c, cv]); go(); } return cv; };
}
