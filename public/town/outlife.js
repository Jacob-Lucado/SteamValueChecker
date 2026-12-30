// Puts up what's been built out in the open country as you come over the hill, and keeps the animals moving. Also the notebook: where you've been and what you've seen.
import * as T from "/activity/three-0.187-full.js";
import { geo, loadSet } from "/activity/stickart.js";
import { stuff, glass } from "./stuff.js";
import { KIT, packOf } from "./kits.js";
import { lin } from "./ground.js";
import { model, parts } from "./assetview.js";
import { USE } from "./places.js";
import { placedUse } from "./uses.js";
import { assetOf } from "./assets.js";
import { beast } from "./lifeforms.js";
import { $, icon, sound } from "./kit.js";
import { HALF, around_, byDim } from "./planets.js";
import { HERD, chestsOf, flies, grazer, herdAt, lifeOf, sitesOf } from "./outskirts.js";
import { RIGS, Rig, WAYS } from "./rigged.js";
import { KINDS } from "./wildkin.js";
const { hypot, floor, min, max, atan2, random, PI, sin } = Math, Y = new T.Vector3(0, 1, 0), V = new T.Vector3(), S = new T.Vector3(), Q = new T.Quaternion(), wrapA = a => atan2(sin(a), Math.cos(a));

const NOUSE = /^cr_|^wc_|^fd_|chest|coffin/;
export function makeOutlife({ scene, me, X, send, phone, wrap, bits, banner }) {
  const FAR_ = phone ? 420 : 700, SMALL = phone ? 90 : 170, up = new Map(), herds = new Map(); const opened = new Set(); let P = null, book = { at: null, s: [], k: [] }, lookT = 0, G = null;
  const card = $("div", { class: "outcard", hidden: "" }); wrap.append(card); let cardT = 0;
  /** A small card at the side: what you've found, and how much of the planet that makes. */
  const show = (ic, title, text, extra) => { card.replaceChildren(icon(ic, 30), $("div", {}, $("b", { text: title }), $("p", { text }), extra ? $("small", { text: extra }) : null)); card.hidden = false; card.classList.remove("in"); void card.offsetWidth; card.classList.add("in"); cardT = 6.5; };

  // ---------- the places ----------
  function build(s) {
    const g = new T.Group(), B = { s, g, small: [], live: [], use: [], off: false }, by = new Map(); up.set(s.i, B); G.add(g); g.position.set(s.x, 0, s.z);
    for (const q of s.at) { const n = q[6] ? `${q[0]}|${q[6]}` : q[0]; (by.get(n) ?? by.set(n, []).get(n)).push(q); if (X.use && q[0][0] !== "@" && placedUse(q[0], USE) && !NOUSE.test(q[0])) { const u = { k: q[0], x: q[1], y: q[2], z: q[3], q: q[4] / (PI / 2), s: q[5], open: true, c: q[6] ?? "#ffffff" }; B.use.push(u); X.use.push(u); } } const mat = list => list.map(([, x, y, z, a, k]) => new T.Matrix4().compose(V.set(x - s.x, y, z - s.z), Q.setFromAxisAngle(Y, a), S.setScalar(k)));
    const put = (ge, m, L, tall, paint) => { const im = new T.InstancedMesh(ge, m, L.length); L.forEach((q, i) => im.setMatrixAt(i, q)); if (paint) ge.setAttribute("iPaint", new T.InstancedBufferAttribute(new Float32Array(L.flatMap(() => paint)), 3)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); if (tall < 3) B.small.push(im); return im; };
    const kits = [...by].filter(([k]) => k[0] !== "@"); Promise.all([...new Set(kits.map(([k]) => packOf(k.split("|")[0])))].map(k => loadSet(`kit${k}`))).then(() => { if (B.off) return; for (const [n, list] of kits) for (const part of [0, 1]) { const [k, tint] = n.split("|"), src = geo(k, part); if (!src) continue; const c = lin(tint ?? KIT[k]?.c ?? "#ffffff"), im = put(src.clone(), part ? glass() : stuff(), mat(list), (KIT[k]?.s?.[1] ?? 1) * list[0][5], c.isColor ? [c.r, c.g, c.b] : [...c]); im.own = true; if (part) { im.renderOrder = 3; im.clear_ = true; im.castShadow = false; } } }).catch(e => console.warn("Outskirts:", e));
    for (const [k, list] of by) if (k[0] === "@") { const a = assetOf(k); if (a.kind === "live" || a.kind === "ship") { for (const [, x, y, z, t, z_] of list) { const m = model(k); m.g.position.set(x - s.x, y, z - s.z); m.g.rotation.y = t; m.g.scale.setScalar(z_); g.add(m.g); B.live.push(m); } } else parts(k).then(L => { if (B.off) return; for (const [m, ge] of L ?? []) put(ge, m, mat(list), a.h * list[0][5]); }); }
  }
  function take(B) { B.off = true; for (const u of B.use) { const i = X.use.indexOf(u); if (i >= 0) X.use.splice(i, 1); } for (const m of B.live) m.free(); B.g.traverse(o => { if (o.isInstancedMesh) { if (o.own) o.geometry.dispose(); o.dispose(); } }); B.g.removeFromParent(); up.delete(B.s.i); }

  // ---------- the animals ----------
  /** One of the real ones. The further off it is, the fewer times a second it moves. */
  function real_(A, n) { const r = new Rig(A.rig), W = WAYS[A.rig], q = KINDS[A.rig]; let w = 0, slow = n * 0.02; return { g: r.root, rig: r, A, tall: RIGS[A.rig].high, step(dt, go, near, d = 0) { slow += dt; if (d > 45 && slow < (d > 110 ? 0.09 : 0.045)) return; const e = slow; slow = 0; w += (go - w) * min(1, e * 4); const still = W.idle !== W.walk && w < 0.25; r.play(still ? W.idle : W.walk, e, still ? 1 : q.gait ? max(0.35, min(1.8, w / q.gait)) : 0.7 + min(0.8, w * 0.06)); void near; } }; }
  /** Everything's in the way: you walk round an animal, not through it. */
  const solid = b => { if (!X.others) return; const s = b.H_.A.size, L = new Float32Array(4); X.others.add(b.body_ = b.rig ?? { root: b.g, hull() { const p = b.g.position; L[0] = p.x; L[1] = p.y + 0.6 * s; L[2] = p.z; L[3] = 0.62 * s; return L; } }); };
  function herd(i, j) { const H = herdAt(P, i, j), key = `${i}:${j}`; if (!H) return herds.set(key, { none: true, i, j }); const L = Array.from({ length: phone ? min(2, H.n) : H.n }, (_, n) => { const b = H.A.body === "rig" ? real_(H.A, n) : beast(H.A), s = H.A.size * (n && n === H.n - 1 ? 0.55 : 0.9 + (n * 0.37) % 0.25); b.g.scale.setScalar(s); G.add(b.g); const o = { ...b, n, at: {}, d: 1e9, H_: H }; solid(o); return o; }); herds.set(key, { H, L, i, j }); }
  const loose = q => { for (const b of q.L ?? []) { if (b.body_) { b.body_.off = true; X.others?.delete(b.body_); } b.rig?.dispose(); b.g.removeFromParent(); } };
  function leave() { for (const B of [...up.values()]) take(B); for (const q of herds.values()) loose(q); herds.clear(); G?.removeFromParent(); G = P = null; }
  const seenKind = A => (P.wild ? X.cosmosMe?.()?.world?.sc?.includes(P.fauna.indexOf(A)) : book.at === P.id && book.k.includes(lifeOf(P).indexOf(A)));
  const unseen = () => (P && book.at === P.id ? sitesOf(P).filter(s => !book.s.includes(s.i)).map(s => ({ s, x: me.x + around_(s.x - me.x), z: me.z + around_(s.z - me.z) })) : []);
  return {
    step(dt, t) {
      if (cardT > 0 && (cardT -= dt) <= 0) { card.classList.remove("in"); setTimeout(() => { if (cardT <= 0) card.hidden = true; }, 350); }
      const W = me.dim > 2 && me.dim < 100 ? byDim(me.dim) : null; if (W !== P) { leave(); if (!W) return; P = W; G = new T.Group(); scene.add(G); lookT = 0; } if (!P) return;
      if ((lookT -= dt) < 0) { // what's come into view, and what's dropped out of it. One of each at a time, so nothing hitches
        lookT = 0.18; let best = null, bd = FAR_; for (const s of sitesOf(P)) { const d = hypot(around_(s.x - me.x), around_(s.z - me.z)), B = up.get(s.i); if (B && d > FAR_ + 160) take(B); else if (!B && d < bd) { bd = d; best = s; } } if (best && X.space?.settled !== false) build(best);
        for (const B of up.values()) { B.g.position.set(me.x + around_(B.s.x - me.x), 0, me.z + around_(B.s.z - me.z)); const d = hypot(B.g.position.x - me.x, B.g.position.z - me.z); for (const o of B.small) o.visible = d < SMALL; if (B.close !== d < 150) { B.close = d < 150; for (const o of B.g.children) if (o.isInstancedMesh) o.castShadow = B.close && !o.clear_; } }
        const ci = floor((me.x - P.x + HALF) / HERD), cj = floor((me.z + HALF) / HERD), N = floor(HALF * 2 / HERD); let made = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i > N || j > N || herds.has(`${i}:${j}`) || made) continue; made++; herd(i, j); } for (const [k, q] of herds) if (Math.abs(q.i - ci) > 2 || Math.abs(q.j - cj) > 2) { loose(q); herds.delete(k); }
      }
      const now = X.realNow?.() ?? Date.now(); for (const q of herds.values()) for (const b of q.L ?? []) { grazer(P, q.H, b.n, now, b.at); const d = b.d = hypot(b.at.x - me.x, b.at.z - me.z); b.g.visible = d < (phone ? 110 : b.rig ? 150 + b.tall * 14 : 190); if (!b.g.visible) continue; b.g.position.set(b.at.x, b.at.y, b.at.z); b.g.rotation.y = !b.rig && d < 7 && b.at.go < 1.2 ? b.g.rotation.y + wrapA(atan2(-(me.x - b.at.x), -(me.z - b.at.z)) - b.g.rotation.y) * min(1, dt * 3) : b.at.yaw; b.step(dt, b.at.go, d < 10, d); if (d < 26 && random() < dt * 0.06) sound.beep(180 + 500 / q.H.A.size + (q.H.A.seed % 90), { to: 120 + 380 / q.H.A.size, type: ["triangle", "sine", "square"][q.H.A.seed % 3], vol: 0.07, len: 0.18 + (q.H.A.seed % 5) * 0.07, at: b.at, far: 40 }); }
      for (const B of up.values()) for (const m of B.live) m.step(dt); void t; void PI; void max;
    },
    around(add) { if (!P || !["foot", "swim"].includes(me.mode)) return; for (const B of up.values()) if (hypot(B.g.position.x - me.x, B.g.position.z - me.z) < 45) chestsOf(B.s).forEach(([x, y, z], n) => { const d = hypot(x - me.x, z - me.z); if (d < 2.4 && Math.abs(y - me.y) < 2) add(d - 0.5, opened.has(`${P.id}:${B.s.i}:${n}`) ? "Empty until tomorrow" : "Open the chest", () => send({ t: "trek", do: "open", i: B.s.i, n }), "star"); }); for (const q of herds.values()) { if (!q.L || seenKind(q.H.A)) continue; const fly = flies(q.H.A); for (const b of q.L) if (b.d < 15 + b.tall && (q.H.A.sea ? Math.abs(b.at.y - me.y) < 18 + b.tall : fly || Math.abs(b.at.y - me.y) < 8)) add(b.d + 2, P.wild ? "Scan this animal" : "Take notes on this animal", () => { bits.burst({ x: b.at.x, y: b.at.y + 1, z: b.at.z }, ["#8affe0", "#ffffff"], { n: 26, v: 3, up: 2, s: 0.08, hot: 2 }); send({ t: "trek", do: "study", i: q.i, j: q.j, n: b.n }); }, "eye"); } },
    on(m) {
      if (m.t !== "trek") return false; if (m.chest) { opened.add(`${m.at}:${m.chest[0]}:${m.chest[1]}`); if (m.pay) { sound.play("wood_creak_1", 0.5); sound.play("chime_a", 0.45); show("star", "You opened the chest", `${m.pay} credits, and something for your bag.`); bits.burst({ x: me.x, y: me.y + 1.2, z: me.z }, ["#ffd84a", "#ffffff"], { n: 30, v: 4, up: 3, s: 0.09, hot: 2 }); } else show("star", "Nothing in it", "You had this one today. There\u2019s more tomorrow."); return true; } if (m.s) book = { at: m.at, s: m.s, k: m.k }; const W = byDim(me.dim); if (!W || W.id !== m.at) return true;
      if (m.new !== undefined) { const s = sitesOf(W)[m.new]; sound.play("chime_a", 0.45); show("map", `You found a ${s.name}`, `${m.pay} credits for turning up.`, W.wild ? null : `${m.n} of ${m.total} places on ${W.name}`); }
      if (m.clear !== undefined) { sound.play("ui_confirm", 0.6); show("trophy", `The ${sitesOf(W)[m.clear]?.name ?? "place"}'s clear`, `You ran them all off. ${m.pay} credits and some gold.`); }
      if (m.kind !== undefined) { const A = lifeOf(W)[m.kind]; sound.play("chime_a", 0.5, { rate: 1.2 }); show("eye", A.name, A.say, m.full ? `That's everything that lives on ${W.name}. ${m.pay} credits` : `${m.k.length} of ${lifeOf(W).length} animals, ${m.pay} credits`); } return true;
    },
    /** What the compass points at: the nearest couple of places nobody's shown you yet. */
    marks() { return unseen().map(q => ({ ...q, d: hypot(q.x - me.x, q.z - me.z) })).filter(q => q.d > 40 && q.d < 620).sort((a, b) => a.d - b.d).slice(0, 2).map(q => ({ x: q.x, z: q.z, c: "#ffb0d8", name: q.d < 260 ? q.s.name[0].toUpperCase() + q.s.name.slice(1) : "Something built", big: true, rank: 1 })); },
    dots() { return unseen().map(q => [q.x, q.z, "#ffb0d8", 4.5]); }, get book() { return book; }
  };
}
