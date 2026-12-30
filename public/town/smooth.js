// Keeps the picture moving: anything new gets its shaders and pictures ready in the background and only shows up once it is.
// Without this the first look at a new place stops the game while the graphics card works it all out.
import * as T from "/activity/three-0.187-full.js";
const now = () => performance.now(), SLOTS = ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap", "alphaMap", "bumpMap"];
let gate = null; const plainAdd = T.Object3D.prototype.add;
T.Object3D.prototype.add = function (...kids) { const r = plainAdd.apply(this, kids); if (gate) gate(this, kids); return r; };

export function makeSmooth(r, scene, cam) {
  // the game draws into a picture first and shaders are different for that, so they have to be made for one of those
  const into = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: true }), known = new WeakMap(), waiting = [], pics = [], sent = new WeakSet(); let loading = true, done = null; const ready = new Promise(k => { done = k; });
  r.debug.checkShaderErrors = false; // asking for the errors makes the game wait for every shader
  const kind = o => `${o.isInstancedMesh ? (o.instanceColor ? 2 : 1) : 0}${o.isSkinnedMesh ? 1 : 0}${o.isPoints ? 1 : 0}${o.receiveShadow ? 1 : 0}${o.geometry?.attributes.color ? 1 : 0}${o.geometry?.morphAttributes?.position ? 1 : 0}`;
  const mats = o => (Array.isArray(o.material) ? o.material : [o.material]), isNew = o => { const k = kind(o); return mats(o).some(m => m && !known.get(m)?.has(k)); }, learn = o => { const k = kind(o); for (const m of mats(o)) if (m) (known.get(m) ?? known.set(m, new Set()).get(m)).add(k); };
  const drawn = o => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material;
  const pic = t => { if (!t?.isTexture || t.isRenderTargetTexture || sent.has(t) || !t.image || (t.image.width ?? 0) < 128) return; sent.add(t); return new Promise(ok => pics.push([t, ok])); };
  async function get(list, world) {
    const was = r.getRenderTarget(); r.setRenderTarget(into); let p; try { p = r.compileAsync({ traverse(f) { list.forEach(f); }, traverseVisible() {} }, cam, world); } finally { r.setRenderTarget(was); }
    const L = []; for (const o of list) for (const m of mats(o)) { for (const s of SLOTS) { const q = pic(m?.[s]); if (q) L.push(q); } for (const t of m?.userData.pics ?? []) L.push(Promise.resolve(t.userData.ready).then(() => pic(t))); } await Promise.race([Promise.all([p, ...L]), new Promise(k => setTimeout(k, 6000))]); list.forEach(learn);
  }
  // Shaders are built for an exact number of lights, so one lamp more or less would mean making them all again.
  // The number never changes: the strongest ones near you are on, and lights that do nothing make up the rest.
  const lamps = new Set(), PHONE = matchMedia("(pointer: coarse)").matches, SETS = [["isPointLight", PHONE ? 6 : 10, () => new T.PointLight("#000000", 0, 1)], ["isSpotLight", PHONE ? 1 : 2, () => new T.SpotLight("#000000", 0, 1)]].map(([is, n, make]) => ({ is, n, spare: Array.from({ length: n }, () => { const l = make(); l.userData.spare = true; plainAdd.call(scene, l); return l; }) })), at = new T.Vector3();
  const find = o => o.traverse(l => { if ((l.isPointLight || l.isSpotLight) && !l.userData.spare) lamps.add(l); }), lit = l => { for (let o = l; o; o = o.parent) { if (!o.visible) return false; if (o === scene) return true; } return false; };
  function light() {
    for (const S of SETS) { const L = []; for (const l of lamps) { if (!l[S.is]) continue; const e = l.matrixWorld.elements, d = Math.hypot(e[12] - at.x, e[13] - at.y, e[14] - at.z), far = l.distance || 60, k = l.intensity > 0.001 && lit(l) && d < far + 160 ? l.intensity * far / (6 + Math.max(0, d - far * 0.5)) * (l.layers.mask ? 1.25 : 1) : 0; if (k > 0) L.push([k, l]); else l.layers.mask = 0; } L.sort((a, b) => b[0] - a[0]); L.forEach((q, i) => { q[1].layers.mask = i < S.n ? 1 : 0; }); const on = Math.min(L.length, S.n); S.spare.forEach((l, i) => { l.visible = i < S.n - on; }); }
  }
  gate = (to, kids) => {
    for (const k of kids) if (k?.isObject3D && !k.isMesh) find(k);
    if (loading) return; let top = to; while (top.parent) top = top.parent; if (top !== scene) return;
    for (const k of kids) k?.traverse?.(o => { if (drawn(o) && !o.userData.wait_ && isNew(o)) { o.userData.wait_ = o.layers.mask; o.layers.mask = 0; if (o.userData.first) waiting.unshift(o); else waiting.push(o); } });
  };
  const show = o => { if (o.userData.wait_ !== undefined) { o.layers.mask = o.userData.wait_; delete o.userData.wait_; } };
  return {
    ready, get loading() { return loading; }, get left() { return waiting.length + pics.length; },
    /** Everything that's there at the start, while the loading screen is up. */
    async all(most = 9000) { find(scene); at.copy(cam.position); light(); const L = []; scene.traverse(o => { if (drawn(o)) L.push(o); }); const t = now(), one = new Map(); for (const o of L) for (const m of mats(o)) if (m) { const k = m.uuid + kind(o); if (!one.has(k)) one.set(k, o); } const some = [...new Set(one.values())]; try { for (let i = 0; i < some.length && now() - t < most; i += 60) await get(some.slice(i, i + 60), scene); } catch (e) { console.warn("Warming up:", e); } L.forEach(learn); loading = false; done(); },
    /** Gets these ready in a world of their own, then says so. */
    prepare: (list, world) => get(list, world),
    /** Sends a picture to the graphics card, one a frame. */
    picture: t => pic(t) ?? Promise.resolve(),
    step() {
      at.copy(cam.position); light();
      const p = pics.shift(); if (p) { try { r.initTexture(p[0]); } catch { /* it goes up when it's drawn */ } p[1](); }
      if (loading || !waiting.length) return; const list = [], fresh = new Set(); while (waiting.length && fresh.size < 4) { const o = waiting.shift(); if (!isNew(o)) { show(o); continue; } mats(o).forEach(m => fresh.add(m)); list.push(o); }
      if (list.length) get(list, scene).catch(() => {}).then(() => list.forEach(show));
    },
    destroy() { gate = null; into.dispose(); }
  };
}
