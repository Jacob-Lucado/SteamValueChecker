// Who's where: people, monster homes and vehicles, after whatever the map editor has done to them.
import * as T from "/activity/three-0.187-full.js";
import { $ } from "./kit.js";
import { FOLK, DEFAULT_LOOK, COLORS, KINDS } from "./wear.js";
import { Person, bodySoon } from "./folk.js";
import { MOBS } from "./gear.js";
import { height } from "./land.js";
import { HOMES_, STILL, denKey, denWith } from "./whoplan.js";
import { planetAt } from "./planets.js";
import { VEHICLES } from "./garage.js";
const { PI, hypot, random, floor, abs } = Math, any = L => L[floor(random() * L.length)], HUE = ["#e8413c", "#3a7bf0", "#ffcf33", "#3fae5a", "#8a5cf0", "#f7f7f4", "#25c2b0", "#ff8a2b", "#ff6fae"];
/** Somebody nobody's met before. */
export const stranger = () => ({ ...DEFAULT_LOOK, suit: "none", pet: "none", frame: any(["a", "b"]), tall: 0.92 + random() * 0.16, skin: any(COLORS.skin.slice(0, 9)), hair: any(KINDS.hair.list.filter(h => h !== "none")), hairColor: any(COLORS.hairColor), shirt: any(KINDS.shirt.list), shirtColor: any(HUE), pants: any(KINDS.pants.list), pantsColor: any(["#3b4a6b", "#2b2f45", "#6a5a48", "#4a6a5a", "#8a5a34"]), hat: random() < 0.6 ? "none" : any(["cap", "beanie", "bucket", "beret", "straw"]), hatColor: any(HUE) });
export const mobPic = k => (MOBS[k].wild ? `/town/shop/i_w_${MOBS[k].wild}.webp` : `/town/shop/m_${k}.webp`);
export function makeWho({ folkN, layer, scene, tag, place, X, me, flip, rides, pathEl }) {
  void pathEl; const guides = new Map(), gone = new Set(); let homes = null, nobody = false; const get = k => layer.L.own.w[k] ?? layer.L.base.w[k] ?? null, keys = () => new Set([...Object.keys(layer.L.base.w), ...Object.keys(layer.L.own.w)]);
  const label = (t, a, b) => { const n = t.querySelector("b"), s = t.querySelector("small"); for (const c of [...n.childNodes]) if (c.nodeType === 3) c.remove(); n.append(a); if (s) s.textContent = b ?? ""; else if (b) t.append($("small", { text: b })); };
  const set = (n, q) => { const f = n.first, x = q?.x ?? f.x, y = q?.x !== undefined ? q.y ?? height(x, q.z) : f.y, z = q?.z ?? f.z; Object.assign(n, { x, y, z, yaw: q?.x !== undefined ? (q.d ?? 0) / 180 * PI : f.yaw, act: q?.act ?? null, size: q?.s ?? 1, out: Boolean(q?.off), neg: q?.x !== undefined ? Boolean(q.f) : f.neg, F: { ...f.F, ...(q?.nm ? { name: q.nm } : {}), ...(q?.jb !== undefined ? { job: q.jb } : {}), ...(q?.say ? { say: q.say } : {}), ...(q?.look ? { look: q.look } : {}) } }); n.b.root.position.set(x, y, z); n.b.root.rotation.y = n.yaw; n.b.root.scale.setScalar(n.size); if (n.b.look !== n.F.look && (q?.look || n.worn)) { n.b.wear(n.F.look); n.worn = Boolean(q?.look); } label(n.tag, n.F.name, n.F.job); if (n.out) { n.b.root.visible = false; n.tag.style.display = "none"; } };
  function person(k, q) {
    let n = folkN.find(o => (o.key ?? `n:${o.id}`) === k); if (k[0] === "u") { if (!q) { if (n) { folkN.splice(folkN.indexOf(n), 1); n.b.root.removeFromParent(); n.b.gone = true; n.tag.remove(); } return; } if (!n) { const F = { name: q.nm, job: q.jb ?? "", idle: "wave", say: ["Hi there."], look: q.look }, b = new Person(q.look); scene.add(b.root); n = { id: k.slice(2), key: k, F, b, tag: tag("npc", q.nm, q.jb ?? ""), t: random() * 20, x: q.x, y: q.y ?? 0, z: q.z, yaw: 0, neg: false }; folkN.push(n); } } if (!n) return; n.first ??= { x: n.x, y: n.y, z: n.z, yaw: n.yaw, neg: Boolean(n.neg), F: n.F }; set(n, q);
  }
  function guide(id) { const G = guides.get(id); if (!G) return; const q = get(`g:${id}`), f = G.first; G.x = q?.x ?? f.x; G.z = q?.z ?? f.z; G.y = q?.x !== undefined ? q.y ?? height(G.x, G.z) : f.y; G.out = Boolean(q?.off); G.act = q?.act ?? null; G.name = q?.nm ?? f.name; G.say = q?.say ?? null; G.job = q?.jb ?? f.job; G.b.root.position.set(G.x, G.y, G.z); G.b.root.rotation.y = q?.d !== undefined ? q.d / 180 * PI : 0.9; G.b.root.scale.setScalar(q?.s ?? 1); if (q?.look) { G.b.wear(q.look); G.worn = true; } else if (G.worn) { G.b.wear(f.look); G.worn = false; } G.b.root.visible = !G.out; label(G.tag, G.name, G.job); if (G.out) G.tag.style.display = "none"; }
  /** Something about somebody changed. No keys: go over everybody. */
  function changed(L = keys()) { for (const k of L) { const q = get(k); if (k[0] === "n" || k[0] === "u") person(k, q); else if (k[0] === "g") guide(k.slice(2)); else if (k[0] === "w") { if (k === "w:all") nobody = Boolean(q); else q ? gone.add(Number(k.slice(2))) : gone.delete(Number(k.slice(2))); } else homes = null; } }
  layer.onWho = changed; changed();
  const worldOf = q => (q.x > 900 ? planetAt(q.x)?.dim ?? 0 : q.f ? 1 : 0);
  /** Every monster home as it is now. */
  function dens() { if (homes) return homes; homes = []; for (const [, dim, d] of HOMES_) { const key = denKey(dim, d), q = get(key), e = denWith(d, q); if (!e) continue; homes.push({ key, k: e[0], n: e[1], x: e[2], z: e[3], under: q ? null : e[4], y: q?.y, r: e[5], night: Boolean(e[6]), lv: e[7] ? Math.round((e[7][0] + e[7][1]) / 2) : null, dim: q ? worldOf(q) : dim }); } for (const key of keys()) if (key[0] === "v") { const q = get(key); homes.push({ key, k: q.k, n: q.n, x: q.x, z: q.z, y: q.y, under: null, r: q.r, night: Boolean(q.night), lv: q.lv ?? null, dim: worldOf(q) }); } for (const h of homes) h.y ??= h.under ?? height(h.x, h.z); return homes; }

  // ----- what the editor sees -----
  const post = new T.CylinderGeometry(0.5, 0.75, 0.24, 20).translate(0, 0.12, 0), marks = Array.from({ length: 28 }, () => { const o = new T.Group(), m = new T.MeshBasicMaterial({ color: "#ff5a6a", fog: false, transparent: true, opacity: 0.85 }), pole = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 2.4, 6).translate(0, 1.2, 0), m), top = new T.Mesh(new T.OctahedronGeometry(0.42).translate(0, 2.6, 0), m), ring = new T.Mesh(new T.RingGeometry(0.985, 1, 56).rotateX(-PI / 2).translate(0, 0.25, 0), new T.MeshBasicMaterial({ color: "#ff5a6a", transparent: true, opacity: 0.5, side: T.DoubleSide, depthWrite: false })); o.add(new T.Mesh(post, m), pole, top, ring); o.userData.ring = ring; o.visible = false; scene.add(o); return { o, t: tag("npc", "", " ") }; }); for (const q of marks) q.t.style.display = "none";
  let seen = [], lookT = 0, was = false;
  function show(on, dt) {
    if (!on) { if (was) { was = false; for (const q of marks) { q.o.visible = false; q.t.style.display = "none"; } seen = []; } return; } was = true; lookT -= dt; if (lookT <= 0) { lookT = 0.4; const dim = me.dim ?? 0; seen = dens().filter(h => h.dim === dim && hypot(h.x - me.x, h.z - me.z) < 150 && abs(h.y - me.y) < 90).sort((a, b) => hypot(a.x - me.x, a.z - me.z) - hypot(b.x - me.x, b.z - me.z)).slice(0, marks.length); marks.forEach((q, i) => { const h = seen[i]; q.o.visible = Boolean(h); if (!h) { q.t.style.display = "none"; return; } q.o.position.set(h.x, h.y, h.z); q.o.userData.ring.scale.setScalar(h.r); label(q.t, `${MOBS[h.k].name}${h.n > 1 ? ` x ${h.n}` : ""}`, `Lives here${h.night ? ", only at night" : ""}${h.lv ? `, level ${h.lv}` : ""}`); }); }
    marks.forEach((q, i) => { const h = seen[i]; if (h) place(q.t, h.x, h.y + 3.3, h.z, 60); });
  }
  /** Everything here the editor can point at. */
  function* all() {
    const near = o => hypot(o.x - me.x, o.z - me.z) < 130, dim = me.dim ?? 0, one = (key, name, o, deg, s, wide, tall, more = {}) => ({ how: "who", key, id: key, k: "@who", name, x: o.x, y: o.y, z: o.z, deg, s, c: null, wild: [wide, tall], ...more });
    for (const n of folkN) if (!n.out && Boolean(n.neg) === flip.on && near(n)) yield one(n.key ?? `n:${n.id}`, n.F.name, n, n.yaw / PI * 180, n.size ?? 1, 0.45, 1.95);
    for (const [id, G] of guides) if (!G.out && G.b.root.parent?.visible && near(G)) yield one(`g:${id}`, G.name, G, G.b.root.rotation.y / PI * 180, G.b.root.scale.x, 0.45, 1.95);
    if (!flip.on) for (const p of X.townies?.list ?? []) if (p.b?.root.visible && near(p)) yield one(`w:${p.k}`, p.name, p, (p.b.root.rotation.y) / PI * 180, 1, 0.45, 1.95, { walker: p });
    for (const h of seen) yield one(h.key, `${MOBS[h.k].name} home`, h, 0, 1, 0.8, 3.1, { den: h }); for (const r of rides) if (!r.off && !r.by && !r.own && r.id < STILL && (r.dim ?? 0) === dim && near(r)) yield one(`r:${r.id}`, VEHICLES[r.k].name, r, r.yaw / PI * 180, 1, 1.5, 1.9, { ride: r });
  }
  /** The whole of what's known about one of them, ready to be changed and sent back. */
  function record(key, q = null) {
    const now = get(key); if (key[0] === "d" || key[0] === "v") { const h = q?.den ?? dens().find(o => o.key === key); return h && { x: h.x, y: h.y, z: h.z, k: h.k, n: h.n, r: h.r, ...(h.night ? { night: 1 } : {}), ...(h.lv ? { lv: h.lv } : {}), ...(h.dim === 1 ? { f: 1 } : {}) }; }
    if (key[0] === "r") { const r = q?.ride ?? rides.find(o => o.id === Number(key.slice(2))); return r && { x: r.x, y: r.y, z: r.z, d: r.yaw / PI * 180, ...(r.dim === 1 ? { f: 1 } : {}) }; }
    if (key[0] === "w") { const p = q?.walker; return p && { x: p.x, y: p.y, z: p.z, d: p.b.root.rotation.y / PI * 180, nm: p.name, jb: "", say: ["Nice day for it.", "You've got a good face for this town."], look: { ...p.look } }; }
    const n = key[0] === "g" ? guides.get(key.slice(2)) : folkN.find(o => (o.key ?? `n:${o.id}`) === key); if (!n) return null; return { ...(now ?? {}), x: n.x, y: n.y, z: n.z, d: (key[0] === "g" ? n.b.root.rotation.y : n.yaw) / PI * 180, s: n.b.root.scale.x, nm: key[0] === "g" ? n.name : n.F.name, jb: (key[0] === "g" ? n.job : n.F.job) ?? "", ...(n.neg ? { f: 1 } : {}) };
  }
  const lookOf = key => { const n = key[0] === "g" ? guides.get(key.slice(2)) : folkN.find(o => (o.key ?? `n:${o.id}`) === key); return n?.b.look ?? DEFAULT_LOOK; }, saysOf = key => (key[0] === "g" ? guides.get(key.slice(2))?.say ?? guides.get(key.slice(2))?.first.say : folkN.find(o => (o.key ?? `n:${o.id}`) === key)?.F.say) ?? [];
  return { get, all, record, dens, show, lookOf, saysOf, changed, isGone: k => nobody || gone.has(k), folk: id => folkN.find(n => n.id === id)?.F ?? FOLK[id], met(id, G, P) { G.first = { x: G.x, y: G.y, z: G.z, name: P.guide.name, job: P.guide.job, say: P.say, look: G.b.look }; G.name = P.guide.name; G.job = P.guide.job; guides.set(id, G); if (get(`g:${id}`)) guide(id); }, lost: id => guides.delete(id), get walking() { return !nobody; } };
}
void bodySoon;
