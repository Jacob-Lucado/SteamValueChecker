// Ice Breakers: four stacked floors of hexagon ice in a snowy arena. Every tile cracks when someone stands on it and drops a
// second later. Fall through to the floor below; fall off the bottom and you're out. Last one standing wins.
// This browser runs your bean (moving, jumping, diving, landing) and tells the server where you are and which tiles you stood
// on. The server owns the ice and the bots, so everyone sees the same holes open at the same moment.
import * as T from "./three-0.187-full.js";
import * as models from "./stickart.js";
import { ARENAS, HOLD, TILE, boardOf } from "./icemap.js";
import { makeMist, makeGfx, makeSun, makeWater, makeMotes, detail } from "./gfx.js";

const SQ3 = Math.sqrt(3), SIZE = 1.0, TILE_H = 0.5;
const RUN = 6.2, ACCEL = 38, AIR = 0.55, JUMP_V = 8.4, GRAV = 24, DIVE_V = 11.5, DIVE_UP = 3.2, DIVE_REST = 0.55;
const hexToXZ = (q, r) => [SIZE * SQ3 * (q + r / 2), SIZE * 1.5 * r];
function xzToHex(x, z) {
  const qf = (SQ3 / 3 * x - z / 3) / SIZE, rf = (2 / 3 * z) / SIZE, sf = -qf - rf;
  let q = Math.round(qf), r = Math.round(rf); const s = Math.round(sf);
  const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - sf);
  if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s;
  return [q, r];
}
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// how each arena looks: the sky and the light, what's down below, the tiles, and what stands round the edge
const LOOKS = {
  ice: { fog: ["#bfe0ff", 60, 230], hemi: ["#cfe6ff", "#4b7fc0", 0.35], sun: ["#ffe2b8", 4, [22, 24, 14]], sky: { top: "#1552b8", mid: "#5fa8f0", low: "#ffe0c4", floor: "#7fb4dd", sun: [22, 14, 14], sunColor: "#ffdca8", clouds: 0.55 }, expo: 1.2, env: 0.8, sat: 1.14, shafts: 0.3, motes: { color: "#ffffff", hot: 1, size: 0.07, count: 700, fall: 1.1, drift: 0.7 }, tile: ["#86d4f5", "#3f9fe0", "#eafaff", "#e9fbff"], mat: { roughness: 0.16, clearcoat: 1, emissive: 0x1c78c0, emissiveIntensity: 0.22 }, label: "ICE" },
  lava: { fog: ["#5a2418", 40, 190], hemi: ["#ffd0b0", "#ff7a3a", 1.5], sun: ["#ffc08a", 3.4, [18, 24, -10]], sky: { top: "#160a14", mid: "#5c1f1c", low: "#ff7a2a", floor: "#3a120a", sun: [18, 12, -10], sunColor: "#ff9a4a", clouds: 0.7 }, expo: 1.3, env: 0.9, sat: 1.12, motes: { color: "#ff8a3a", hot: 3.4, size: 0.06, count: 700, fall: -1.4, drift: 0.9 }, tile: ["#8a7f86", "#5f4a50", "#ff8a3a", "#a89aa0"], thick: "#3b343f", mat: { roughness: 0.6, clearcoat: 0.2, emissive: 0x401004, emissiveIntensity: 0.5 }, below: "lava", ground: ["#4a3a3c", 0.95], wall: "#8a4a38", props: [["spire", 9, 2.4], ["rocks_red", 18, 2.4], ["tree_dead", 10, 2]], paint: { spire: "#6a5560" }, label: "DECK" },
  candy: { fog: ["#ffd3e4", 60, 220], hemi: ["#fff0f6", "#e88ab4", 0.5], sun: ["#fff0dc", 3.8, [20, 24, 12]], sky: { top: "#ff8fc4", mid: "#ffc6de", low: "#fff2dd", floor: "#f3a8c8", sun: [20, 14, 12], sunColor: "#fff0d0", clouds: 0.6 }, expo: 1.08, env: 0.7, sat: 1.12, motes: { color: "#ffffff", hot: 1, size: 0.06, count: 360, fall: 0.5, drift: 0.8 }, tile: ["#e3a85a", "#b9743a", "#fff0d0", "#5a2f18"], spring: "#ff3f86", mat: { roughness: 0.75, clearcoat: 0.12, emissive: 0x3a1c08, emissiveIntensity: 0.12 }, below: ["#f3e4d2", "#fffaf0"], ground: ["#ff9ec4", 0.55], wall: "#d86a98", props: [["lolly", 16, 3.4], ["gumdrops", 14, 2.8], ["cane", 12, 3], ["gifts", 6, 2.4]], paint: { lolly: ["#ff4f8b", "#4fc3ff", "#8fe04a"], gumdrops: ["#ff5f8f", "#ffb52a", "#6fdc6a"] }, label: "SHELF" },
  neon: { fog: ["#140c34", 40, 200], hemi: ["#d8d0ff", "#ff7ac8", 1.5], sun: ["#efe8ff", 4.2, [-16, 26, 10]], sky: { top: "#05041a", mid: "#1c1352", low: "#b0246e", floor: "#0a0820", sun: [-16, 8, 10], sunColor: "#ff5fc0", clouds: 0.25 }, expo: 1.35, env: 1.1, sat: 1.2, motes: { color: "#ff4fd0", hot: 3, size: 0.05, count: 500, fall: -0.7, drift: 0.4 }, tile: ["#38b8e8", "#c85af0", "#ffffff", "#0c0a26"], thick: "#ffb52a", mat: { roughness: 0.2, clearcoat: 1, emissive: 0x3a2a9a, emissiveIntensity: 0.18 }, below: "void", ground: ["#17132e", 0.35], wall: "#2a1a5c", props: [["sign", 14, 3.2], ["monolith", 16, 3.6], ["crystals", 10, 2.6]], paint: { sign: ["#ff3fa8", "#27e0ff", "#b8ff3a"], crystals: ["#27e0ff", "#ff4fa3"] }, label: "LAYER" },
  cloud: { fog: ["#cfe2ff", 70, 260], hemi: ["#ffffff", "#9cc0ff", 0.5], sun: ["#fff0d0", 4.2, [16, 26, 12]], sky: { top: "#2f74e0", mid: "#8fbfff", low: "#fff0d4", floor: "#cfe0fb", sun: [16, 14, 12], sunColor: "#fff0c8", clouds: 0.8 }, expo: 1.08, env: 0.75, sat: 1.12, shafts: 0.3, motes: { color: "#ffffff", hot: 1, size: 0.08, count: 320, fall: 0.15, drift: 1 }, tile: ["#f4ead2", "#cdd6ee", "#ffffff", "#ffd97a"], thick: "#d8a84a", mat: { roughness: 0.3, clearcoat: 0.6, emissive: 0x6a5a30, emissiveIntensity: 0.08 }, below: "clouds", open: 1, props: [["pillar", 14, 3.4], ["cloudpuff", 26, 3.6], ["crystals", 8, 2.4]], paint: { crystals: ["#ffe08a", "#8fd0ff"] }, label: "ISLAND" },
  pond: { fog: ["#bfe4c4", 50, 200], hemi: ["#e4ffd8", "#3f7a4a", 0.5], sun: ["#fff2c8", 3.8, [-18, 22, 12]], sky: { top: "#3f8fd0", mid: "#a8dcd8", low: "#f6f2cc", floor: "#4a7a4a", sun: [-18, 14, 12], sunColor: "#fff0b8", clouds: 0.5 }, expo: 1.14, env: 0.65, sat: 1.14, shafts: 0.3, motes: { color: "#f4ffb0", hot: 2.2, size: 0.05, count: 420, fall: -0.1, drift: 0.9 }, tile: ["#6fc25a", "#3f9a5c", "#e4ffb0", "#a4e078"], thick: "#2f7a3a", spring: "#ff7fb8", mat: { roughness: 0.5, clearcoat: 0.5, emissive: 0x103a10, emissiveIntensity: 0.2 }, below: ["#0c3a34", "#3f9a7a"], ground: ["#6a9a4a", 0.95], wall: "#8aa870", props: [["tree_cherry", 12, 2.4], ["tree_oak", 12, 2.2], ["shroom_big", 10, 1.8], ["lantern", 10, 2], ["rocks", 14, 2]], paint: { tree_cherry: ["#ff9fc6", "#ffb8d6"], shroom_big: ["#d8432f", "#e08a2a"], lantern: ["#ff5a3a"] }, label: "PADS" }
};
export function mountIce(host, { h, getGame, clock, report, sfx }) {
  const g0 = getGame();
  const LAYERS = g0?.layers ?? 4, RADIUS = g0?.radius ?? 7, GAP = g0?.gap ?? 7, arena = ARENAS[g0?.arena] ?? ARENAS[0], LOOK = LOOKS[arena.id], board = boardOf(g0?.arena ?? 0, g0?.seed ?? 0, RADIUS), snowy = arena.id === "ice";
  const layerY = l => -l * GAP, topY = l => layerY(l) + TILE_H / 2, WATER = layerY(LAYERS - 1) - 7;
  const onBoard = (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r)) <= RADIUS;
  const startAt = g0?.startAt ?? clock() + 3000;

  // ---------- page bits ----------
  const canvas = document.createElement("canvas"); canvas.className = "rr-canvas";
  const layerEl = h("b", { class: "ib-chip", text: `${LOOK.label} 1 / ${LAYERS}` }), aliveEl = h("b", { class: "ib-chip", text: "👥 –" }), timeEl = h("b", { class: "ib-chip ib-time", text: "0:00" });
  const big = h("div", { class: "ib-big" }), feed = h("div", { class: "ib-feed" }), banner = h("div", { class: "ib-banner", hidden: true });
  const coarse = Boolean(window.matchMedia?.("(pointer: coarse)").matches);
  const stick = h("div", { class: "ib-stick" }, h("div", { class: "ib-knob" }));
  const jumpBtn = h("button", { class: "ib-btn ib-jump", type: "button", text: "JUMP" }), diveBtn = h("button", { class: "ib-btn ib-dive", type: "button", text: "DIVE" });
  const legend = h("div", { class: "ib-legend" }, ...(coarse ? [h("span", { text: "Drag the left side to move" }), h("span", { text: "Drag the right side to look" })]
    : [["WASD", "Move"], ["Space", "Jump"], ["Shift", "Dive"], ["Drag", "Look"]].map(([k, v]) => h("span", {}, h("kbd", { text: k }), " " + v))));
  const hud = h("div", { class: "rr-hud ib-hud" },
    h("div", { class: "ib-top" }, h("div", { class: "ib-left" }, aliveEl, layerEl), timeEl), big, banner, feed, legend,
    coarse ? h("div", { class: "ib-touch" }, stick, h("div", { class: "ib-btns" }, diveBtn, jumpBtn)) : null);
  host.replaceChildren(canvas, hud);

  // ---------- 3D ----------
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }); }
  catch { host.replaceChildren(h("div", { class: "rr-loading", text: "Ice Breakers needs 3D graphics, which this device can't do right now." })); return { destroy() {} }; }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(55, 1, 0.1, 600);

  scene.fog = new T.Fog(...LOOK.fog);
  scene.add(new T.HemisphereLight(...LOOK.hemi));
  const sun = makeSun(scene, { color: LOOK.sun[0], power: LOOK.sun[1], from: LOOK.sun[2], size: 20, far: 100 });
  const gfx = makeGfx(renderer, scene, camera, { sky: LOOK.sky, env: LOOK.env, expo: LOOK.expo, lift: snowy ? [0, 0.006, 0.03] : [0, 0, 0], gain: snowy ? [1, 1, 1.02] : [1, 1, 1], sat: LOOK.sat, shafts: LOOK.shafts ?? 0, ao: { reach: 0.7, power: 1.5 }, dof: 0.16 }), motes = makeMotes(scene, { ...LOOK.motes, box: [46, 30, 46], soft: 0.8 });

  const toys = {}; let destroyed = false;
  // water far below
  const wet = !LOOK.below || Array.isArray(LOOK.below), water = wet ? makeWater(gfx.sky, { size: 240, deep: LOOK.below?.[0] ?? "#04283f", shallow: LOOK.below?.[1] ?? "#1b8fb0", scale: 0.45, foam: arena.id === "pond" ? 0.05 : 0.25 }) : makeMist({ lava: { size: 240, color: "#ffb03a", dark: "#8a1604", scale: 0.16, glow: 3.2 }, void: { size: 300, color: "#c02fb0", dark: "#0a0626", scale: 0.05, glow: 0.8 }, clouds: { size: 700, color: "#ffffff", dark: "#8fb4ee", scale: 0.03, glow: 0.3 } }[LOOK.below]); water.position.y = WATER; scene.add(water);

  // the other arenas: the same bowl in other colors, with that place's own things standing round it
  if (!snowy) {
    const R0 = RADIUS * 2.2 + 3;
    if (!LOOK.open) {
      const gm = detail(new T.MeshStandardMaterial({ color: LOOK.ground[0], roughness: LOOK.ground[1] }), { scale: 0.7, bump: 1.6, tint: 0.2 }), sh = new T.Mesh(new T.RingGeometry(R0, 120, 64), gm); sh.rotation.x = -Math.PI / 2; sh.position.y = 1.2; sh.receiveShadow = true; scene.add(sh);
      const wl = new T.Mesh(new T.CylinderGeometry(R0, R0, layerY(LAYERS - 1) - WATER + 1.2 + 24, 48, 1, true), detail(new T.MeshStandardMaterial({ color: LOOK.wall, roughness: 0.7, side: T.BackSide }), { scale: 0.45, bump: 2.4, tint: 0.35 })); wl.position.y = 1.2 - (layerY(LAYERS - 1) - WATER + 1.2 + 24) / 2; scene.add(wl);
    }
    Promise.all([models.load(), models.loadMore()]).then(() => {
      if (destroyed) return; let q = (g0?.seed ?? 5) >>> 0; const rr = () => (q = (Math.imul(q, 1103515245) + 12345) >>> 0) / 4294967296;
      for (const [k, n, s] of LOOK.props) for (let i = 0; i < n; i++) { const a = rr() * 6.283, d = R0 + 3 + rr() * (LOOK.open ? 26 : 30), pc = LOOK.paint?.[k], c = Array.isArray(pc) ? pc[i % pc.length] : pc ?? "#ffffff", m = new T.Mesh(models.geo(k), (toys[c] ??= models.toy(c))), z = s * (0.75 + rr() * 0.6); m.scale.setScalar(z); m.position.set(Math.cos(a) * d, LOOK.open ? -rr() * 22 - 1 : 1.1, Math.sin(a) * d); m.rotation.y = rr() * 6.283; m.castShadow = m.receiveShadow = d < R0 + 14; scene.add(m); }
    }).catch(e => console.error("[ice]", e));
  }
  // snowy ground, mountains, pines and a candy arch around the arena
  const rnd = (() => { let a = (g0?.seed ?? 7) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
  if (snowy) {
  const snowMat = detail(new T.MeshStandardMaterial({ color: 0xeaf3ff, roughness: 0.8 }), { scale: 0.9, bump: 1.5, tint: 0.08 });
  const rim = new T.Mesh(new T.CylinderGeometry(70, 90, 26, 48, 1, true), snowMat); rim.position.y = WATER - 2; scene.add(rim);
  const shelf = new T.Mesh(new T.RingGeometry(RADIUS * 2.2 + 3, 90, 64), snowMat); shelf.rotation.x = -Math.PI / 2; shelf.position.y = 1.2; shelf.receiveShadow = true; scene.add(shelf);
  const wall = new T.Mesh(new T.CylinderGeometry(RADIUS * 2.2 + 3, RADIUS * 2.2 + 3, layerY(LAYERS - 1) - WATER + 1.2 + 4, 48, 1, true), detail(new T.MeshPhysicalMaterial({ color: 0x7fc4ea, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2, side: T.BackSide }), { scale: 0.55, bump: 2.2, tint: 0.35, rough: 0.3 }));
  wall.position.y = (1.2 + WATER) / 2; scene.add(wall);
  // mountains: cones pushed in and out until they look like rock, with snow lying wherever it's flat enough
  const rockMat = detail(new T.MeshStandardMaterial({ color: 0x6c7f9c, roughness: 0.95, flatShading: true }), { scale: 0.22, bump: 1.6, tint: 0.3, snow: 0.72 });
  const peak = (w, hh) => { const g = new T.ConeGeometry(w, hh, 26, 12), p = g.attributes.position, s = rnd() * 99; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x), t = 0.5 - y / hh, f = 1 + (Math.sin(a * 3 + s) * 0.18 + Math.sin(a * 7 + s * 2 + y * 0.3) * 0.12 + Math.sin(a * 13 + y * 0.7 + s) * 0.07) * Math.min(1, t * 2.4); p.setXYZ(k, x * f, y + Math.sin(a * 5 + s + t * 9) * hh * 0.035 * t, z * f); } g.computeVertexNormals(); return g; };
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rnd() * 0.2, d = 95 + rnd() * 50, hgt = 26 + rnd() * 38;
    const m = new T.Mesh(peak(16 + rnd() * 14, hgt * 1.15), rockMat);
    m.position.set(Math.cos(a) * d, hgt / 2 - 4, Math.sin(a) * d); m.rotation.y = rnd() * 3; scene.add(m);
  }
  const pineMat = detail(new T.MeshStandardMaterial({ color: 0x1f6b4c, roughness: 0.95 }), { scale: 5, bump: 1.6, tint: 0.4, snow: 0.62 }), capMat = detail(new T.MeshStandardMaterial({ color: 0xf5faff, roughness: 0.75 }), { scale: 3, bump: 1, tint: 0.05 });
  for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2, d = RADIUS * 2.2 + 6 + rnd() * 30, s = 1 + rnd() * 1.4, tree = new T.Group();
    for (let k = 0; k < 3; k++) { const c = new T.Mesh(new T.ConeGeometry((1.4 - k * 0.35) * s, 1.8 * s, 16), pineMat); c.position.y = (1 + k * 1.1) * s; c.castShadow = true; tree.add(c);
      const cap = new T.Mesh(new T.ConeGeometry((0.62 - k * 0.12) * s, 0.62 * s, 16), capMat); cap.position.y = (1.75 + k * 1.1) * s; tree.add(cap); }
    tree.position.set(Math.cos(a) * d, 1.2, Math.sin(a) * d); scene.add(tree);
  }
  {
    const arch = new T.Group(), cols = [0xff5c7a, 0xffa94d, 0xffe066, 0x69db7c, 0x4dabf7, 0x9775fa];
    cols.forEach((c, i) => { const t = new T.Mesh(new T.TorusGeometry(15 - i * 0.9, 0.48, 18, 72, Math.PI), new T.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 })); arch.add(t); });
    arch.position.set(0, 1, -(RADIUS * 2.2 + 12)); scene.add(arch);
  }
  }
  // ---------- the ice ----------
  // a hexagon with its edges rounded off, so every tile catches the sun
  function hexGeo(rad, hh) { const b = Math.min(0.09, hh * 0.3), s = new T.Shape(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 2, r = rad - b; s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: hh - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, -hh / 2 + b, 0); return g; }
  const cells = [];
  for (let q = -RADIUS; q <= RADIUS; q++) for (let r = -RADIUS; r <= RADIUS; r++) if (onBoard(q, r)) cells.push([q, r]);
  const iceGeo = hexGeo(SIZE * 0.97, TILE_H), capGeo = new T.CylinderGeometry(SIZE * 0.8, SIZE * 0.88, 0.06, 6);
  const iceMat = detail(new T.MeshPhysicalMaterial({ color: 0xffffff, clearcoatRoughness: 0.05, envMapIntensity: snowy ? 1.4 : 1, ...LOOK.mat }), { scale: 1.6, bump: 0.7, tint: 0.35, rough: 0.12, key: "ice" });
  const capMat2 = detail(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, transparent: true, opacity: 0.55, depthWrite: false }), { scale: 4, bump: 0.9, tint: 0.1 });
  const [BASE, DEEP, CRACK, CAP] = LOOK.tile.map(c => new T.Color(c)), THICK = new T.Color(LOOK.thick ?? "#6f7f96"), SPRING = new T.Color(LOOK.spring ?? "#ffd34a"), NONE = new T.Matrix4().makeScale(0, 0, 0);
  const coils = [], coilM = new T.MeshStandardMaterial({ color: SPRING, emissive: SPRING, emissiveIntensity: 0.9, roughness: 0.3 }), coilG = [new T.TorusGeometry(0.62, 0.09, 10, 28).rotateX(Math.PI / 2), new T.SphereGeometry(0.42, 24, 14, 0, 6.283, 0, 1.5).scale(1, 0.75, 1)];
  const floors = [], tileOf = new Map(); // "l:q:r" -> { l, i, x, z, state, t }
  for (let l = 0; l < LAYERS; l++) {
    const m = new T.InstancedMesh(iceGeo, iceMat, cells.length), cap = new T.InstancedMesh(capGeo, capMat2, cells.length);
    m.castShadow = true; m.receiveShadow = true; cap.receiveShadow = true;
    const tint = BASE.clone().lerp(DEEP, l / Math.max(1, LAYERS - 1));
    cells.forEach(([q, r], i) => {
      const kind = board(l, q, r); if (!kind) { m.setMatrixAt(i, NONE); cap.setMatrixAt(i, NONE); m.setColorAt(i, BASE); cap.setColorAt(i, CAP); return; }
      const [x, z] = hexToXZ(q, r), t = { l, i, q, r, x, z, kind, hold: HOLD[kind], crackAt: null, gone: false, tint: (kind === TILE.thick ? THICK : kind === TILE.spring ? SPRING : tint).clone().offsetHSL(arena.id === "neon" && (q + r * 2) % 3 === 0 ? 0.2 : 0, 0, (rnd() - 0.5) * 0.05) };
      tileOf.set(`${l}:${q}:${r}`, t);
      if (kind === TILE.spring) { t.coil = new T.Group(); for (const g of coilG) { const c = new T.Mesh(g, coilM); c.castShadow = true; t.coil.add(c); } t.coil.position.set(x, topY(l) + 0.02, z); scene.add(t.coil); coils.push(t); }
      m.setColorAt(i, t.tint); cap.setColorAt(i, CAP);
    });
    floors.push({ m, cap }); scene.add(m, cap);
  }
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S1 = new T.Vector3(1, 1, 1);
  function placeTile(t, now) {
    let y = layerY(t.l), sx = 1, rx = 0, rz = 0, dx = 0, dz = 0;
    if (t.crackAt !== null) {
      const age = now - t.crackAt;
      if (age >= t.hold) { const f = (age - t.hold) / 1000; y -= 9 * f * f + f * 2; rx = f * 2.2 * (t.i % 2 ? 1 : -1); rz = f * 1.6; sx = Math.max(0, 1 - f * 1.1); }
      else { const k = age / t.hold, j = 0.02 + k * 0.06; dx = Math.sin(now * 0.09 + t.i) * j; dz = Math.cos(now * 0.11 + t.i) * j; y -= k * 0.06; }
      if (sx <= 0.001) t.gone = true;
    }
    E.set(rx, 0, rz); Q.setFromEuler(E); V.set(t.x + dx, y, t.z + dz); S1.set(sx, sx, sx);
    if (t.coil) { t.coil.position.y = y + TILE_H / 2 + 0.02; t.coil.visible = !t.gone; }
    M.compose(V, Q, S1); floors[t.l].m.setMatrixAt(t.i, M);
    V.y += TILE_H / 2 + 0.01; M.compose(V, Q, S1); floors[t.l].cap.setMatrixAt(t.i, M);
  }
  const live = new Set(); // tiles that are cracking or falling (redrawn every frame)
  for (const t of tileOf.values()) placeTile(t, 0);
  floors.forEach(f => { f.m.instanceMatrix.needsUpdate = true; f.cap.instanceMatrix.needsUpdate = true; f.m.instanceColor.needsUpdate = true; f.cap.instanceColor.needsUpdate = true; });
  let lastCrackSound = 0;
  function crackTile(t, at, mine) {
    if (!t || t.crackAt !== null && t.crackAt <= at) return;
    const fresh = t.crackAt === null;
    t.crackAt = at; live.add(t);
    floors[t.l].m.setColorAt(t.i, CRACK); floors[t.l].m.instanceColor.needsUpdate = true;
    if (fresh && (mine || Math.hypot(t.x - me.x, t.z - me.z) < 9) && performance.now() - lastCrackSound > 70) { lastCrackSound = performance.now(); sfx?.sample(mine ? "glass_ping_small" : "crunch_quick", { vol: mine ? 0.35 : 0.18, rate: 0.9 + Math.random() * 0.35 }); }
  }
  const solid = (l, q, r, now) => { const t = tileOf.get(`${l}:${q}:${r}`); return Boolean(t) && (t.crackAt === null || now < t.crackAt + t.hold); };

  // ---------- beans ----------
  function nameTag(text, mine) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 64; const x = c.getContext("2d");
    x.font = "800 30px Inter, system-ui, sans-serif"; const w = Math.min(240, x.measureText(text).width + 28);
    x.fillStyle = mine ? "rgba(255,170,40,.92)" : "rgba(10,30,60,.72)"; x.beginPath(); x.roundRect((256 - w) / 2, 10, w, 44, 22); x.fill();
    x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text.slice(0, 14), 128, 33);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); s.scale.set(2.2, 0.55, 1); s.renderOrder = 10; return s;
  }
  const eyeWhite = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), pupil = new T.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 });
  function bean(p) {
    const grp = new T.Group(), body = new T.Group(); grp.add(body);
    const col = new T.Color().setHSL(((p.hue ?? 200) % 360) / 360, 0.75, 0.6);
    const skin = new T.MeshPhysicalMaterial({ color: col, roughness: 0.38, clearcoat: 0.9, clearcoatRoughness: 0.12, sheen: 0.4 }), belly = new T.MeshPhysicalMaterial({ color: col.clone().lerp(new T.Color(0xffffff), 0.62), roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.15 }), knit = detail(new T.MeshStandardMaterial({ color: col.clone().offsetHSL(0.45, 0.05, -0.08), roughness: 0.95 }), { scale: 14, bump: 2, tint: 0.3 });
    const torso = new T.Mesh(new T.CapsuleGeometry(0.42, 0.5, 6, 16), skin); torso.position.y = 0.72; torso.castShadow = true; body.add(torso);
    const tum = new T.Mesh(new T.SphereGeometry(0.34, 28, 20), belly); tum.scale.set(0.95, 1.05, 0.55); tum.position.set(0, 0.52, 0.24); body.add(tum);
    // a bobble hat and a scarf, in a color that goes with the rest
    const hat = new T.Mesh(new T.SphereGeometry(0.4, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), knit); hat.position.y = 1.02; hat.scale.set(1.06, 1.1, 1.06); hat.castShadow = true; const band = new T.Mesh(new T.TorusGeometry(0.405, 0.065, 12, 36), belly); band.rotation.x = Math.PI / 2; band.position.y = 1.16; const bob = new T.Mesh(new T.SphereGeometry(0.12, 18, 14), belly); bob.position.y = 1.5; body.add(hat, band, bob);
    const scarf = new T.Mesh(new T.TorusGeometry(0.4, 0.085, 12, 36), knit); scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.76; scarf.castShadow = true; const tail = new T.Mesh(new T.CapsuleGeometry(0.075, 0.3, 4, 10), knit); tail.position.set(0.24, 0.58, -0.36); tail.rotation.set(0.3, 0, 0.2); body.add(scarf, tail);
    const visor = new T.Mesh(new T.SphereGeometry(0.3, 20, 14), eyeWhite); visor.scale.set(1.15, 0.72, 0.55); visor.position.set(0, 0.98, 0.3); body.add(visor);
    for (const sx of [-0.1, 0.1]) { const e = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), pupil); e.scale.set(0.8, 1.25, 0.6); e.position.set(sx, 1.0, 0.45); body.add(e); }
    const feet = [];
    for (const sx of [-0.18, 0.18]) { const f = new T.Mesh(new T.SphereGeometry(0.17, 12, 8), skin); f.scale.set(1, 0.6, 1.4); f.position.set(sx, 0.1, 0.04); f.castShadow = true; body.add(f); feet.push(f); }
    const arms = [];
    for (const sx of [-0.47, 0.47]) { const a = new T.Mesh(new T.SphereGeometry(0.12, 10, 8), skin); a.scale.set(0.9, 1.4, 0.9); a.position.set(sx, 0.7, 0); body.add(a); arms.push(a); }
    const tag = nameTag(p.me ? "You" : p.name, p.me); tag.position.y = 2.05; grp.add(tag);
    scene.add(grp);
    return { grp, body, feet, arms, phase: Math.random() * 6 };
  }
  function animateBean(b, speed, air, dive, dt) {
    b.phase += dt * (6 + speed * 1.6);
    const run = Math.min(1, speed / RUN), bob = air ? 0 : Math.abs(Math.sin(b.phase)) * 0.09 * run;
    b.body.position.y = bob;
    b.body.rotation.x = dive ? lerp(b.body.rotation.x, 1.35, Math.min(1, dt * 12)) : lerp(b.body.rotation.x, run * 0.12, Math.min(1, dt * 10));
    b.feet[0].position.z = 0.04 + Math.sin(b.phase) * 0.18 * run; b.feet[1].position.z = 0.04 - Math.sin(b.phase) * 0.18 * run;
    b.arms[0].position.y = 0.7 + (air ? 0.25 : Math.sin(b.phase) * 0.06 * run); b.arms[1].position.y = 0.7 + (air ? 0.25 : -Math.sin(b.phase) * 0.06 * run);
  }

  // splashes
  const splashes = [];
  function splash(x, z) {
    const n = 26, pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos[i * 3] = x; pos[i * 3 + 1] = WATER; pos[i * 3 + 2] = z; const a = Math.random() * 6.28, s = 1.5 + Math.random() * 3; vel.push([Math.cos(a) * s, 5 + Math.random() * 6, Math.sin(a) * s]); }
    const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    const p = new T.Points(geo, new T.PointsMaterial({ color: { lava: "#ff8a2a", neon: "#ff4fd0", candy: "#fff6ea" }[arena.id] ?? "#e8fbff", size: 0.35, transparent: true, opacity: 1, depthWrite: false })); scene.add(p);
    const ring = new T.Mesh(new T.RingGeometry(0.3, 0.5, 32), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: T.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, WATER + 0.05, z); scene.add(ring);
    splashes.push({ p, pos, vel, ring, t: 0 });
  }

  // ---------- you ----------
  const g1 = getGame(), meInfo = g1?.players?.find(p => p.me);
  const me = { x: meInfo?.x ?? 0, y: topY(0), z: meInfo?.z ?? 0, vx: 0, vy: 0, vz: 0, ground: true, layer: 0, out: Boolean(meInfo?.out), spectator: !meInfo, face: 0,
    dive: 0, diveRest: 0, jumpQ: 0, coyote: 0, pend: [], lastSent: 0, b: null };
  if (meInfo) me.b = bean({ ...meInfo, me: true });
  const others = new Map(); // id -> { b, x, y, z, tx, ty, tz, out, face, speed }
  let camYaw = Math.atan2(-(meInfo?.x ?? 0), -(meInfo?.z ?? 1)) + Math.PI, camPitch = 0.5, camDist = 10.5;
  const camPos = new T.Vector3(me.x, me.y + 8, me.z + 10);
  let spectate = null;

  // ---------- input ----------
  const keys = new Set();
  const down = e => {
    if (e.target?.tagName === "INPUT" || e.target?.tagName === "TEXTAREA") return;
    const k = e.key.toLowerCase();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "shift"].includes(k)) { e.preventDefault(); keys.add(k); }
    if (k === " ") me.jumpQ = 0.15;
    if (k === "shift") wantDive = true;
  };
  const up = e => keys.delete(e.key.toLowerCase());
  addEventListener("keydown", down); addEventListener("keyup", up);
  const blur = () => keys.clear(); addEventListener("blur", blur);
  let wantDive = false, drag = null, joy = null;
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  canvas.addEventListener("pointerdown", e => {
    canvas.setPointerCapture?.(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    if (coarse && e.clientX - rect.left < rect.width * 0.45) joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 };
    else drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener("pointermove", e => {
    if (joy && e.pointerId === joy.id) { const dx = e.clientX - joy.x0, dy = e.clientY - joy.y0, m = Math.hypot(dx, dy), lim = 60; joy.x = (m > lim ? dx / m * lim : dx) / lim; joy.y = (m > lim ? dy / m * lim : dy) / lim; stick.style.transform = ""; stick.firstChild.style.transform = `translate(${joy.x * 34}px, ${joy.y * 34}px)`; }
    else if (drag && e.pointerId === drag.id) { camYaw -= (e.clientX - drag.x) * 0.006; camPitch = clamp(camPitch + (e.clientY - drag.y) * 0.004, 0.15, 1.2); drag.x = e.clientX; drag.y = e.clientY; }
  });
  const release = e => { if (joy && e.pointerId === joy.id) { joy = null; stick.firstChild.style.transform = ""; } if (drag && e.pointerId === drag.id) drag = null; };
  canvas.addEventListener("pointerup", release); canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("wheel", e => { e.preventDefault(); camDist = clamp(camDist + Math.sign(e.deltaY) * 0.8, 6, 18); }, { passive: false });
  jumpBtn.addEventListener("pointerdown", e => { e.preventDefault(); me.jumpQ = 0.15; });
  diveBtn.addEventListener("pointerdown", e => { e.preventDefault(); wantDive = true; });

  // ---------- server state ----------
  let seenLog = "", endShown = false;
  function sync() {
    const g = getGame(); if (!g) return;
    // the ice
    for (const [k, dt] of Object.entries(g.cracked ?? {})) crackTile(tileOf.get(k), g.startAt + dt, false);
    // everyone else
    for (const p of g.players ?? []) {
      if (p.me) {
        if (p.out && !me.out) { me.out = true; } // the server says you're out (left, or timed out)
        continue;
      }
      let o = others.get(p.id);
      if (!o) { o = { b: bean(p), x: p.x, y: p.y + TILE_H / 2, z: p.z, tx: p.x, ty: p.y, tz: p.z, out: p.out, face: 0, speed: 0, name: p.name }; others.set(p.id, o); o.b.grp.position.set(o.x, o.y, o.z); }
      o.tx = p.x; o.tz = p.z; o.ty = p.y + TILE_H / 2;
      if (p.out && !o.out) { o.out = true; if (o.y > WATER) splash(o.x, o.z); setTimeout(() => { o.b.grp.visible = false; }, 400); }
    }
    aliveEl.textContent = `👥 ${g.alive ?? "–"}`;
    const lines = (g.log ?? []).slice(-3), key = lines.join("|");
    if (key !== seenLog) { seenLog = key; feed.replaceChildren(...lines.map(t => h("div", { class: "ib-line", text: t }))); }
    if (g.over && !endShown) { endShown = true; finish(g); }
  }
  function finish(g) {
    const ranked = [...(g.players ?? [])].sort((a, b) => (a.out === b.out ? b.time - a.time : a.out ? 1 : -1));
    const place = ranked.findIndex(p => p.me) + 1, winner = ranked[0];
    const won = winner?.me && !winner.out;
    banner.hidden = false;
    banner.replaceChildren(h("div", { class: "ib-btitle", text: won ? "🏆 Last one standing!" : winner && !winner.out ? `${winner.name} wins!` : "Everyone fell in!" }),
      me.spectator ? null : h("div", { class: "ib-bsub", text: won ? "You outlasted everyone." : `You came ${ordinal(place)} of ${ranked.length}.` }));
    sfx?.play(won ? "win" : "lose");
  }
  const ordinal = n => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");

  // ---------- your movement ----------
  const fwd = new T.Vector3(), right = new T.Vector3();
  function stepMe(dt, now) {
    if (me.spectator) return;
    if (me.out) return;
    const started = now >= startAt;
    // input in camera space
    let ix = 0, iz = 0;
    if (keys.has("w") || keys.has("arrowup")) iz += 1;
    if (keys.has("s") || keys.has("arrowdown")) iz -= 1;
    if (keys.has("a") || keys.has("arrowleft")) ix -= 1;
    if (keys.has("d") || keys.has("arrowright")) ix += 1;
    if (joy) { ix += joy.x; iz -= joy.y; }
    const im = Math.hypot(ix, iz); if (im > 1) { ix /= im; iz /= im; }
    fwd.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)); right.set(-fwd.z, 0, fwd.x);
    let wx = fwd.x * iz + right.x * ix, wz = fwd.z * iz + right.z * ix;
    if (!started) { wx = 0; wz = 0; me.jumpQ = 0; wantDive = false; }
    me.diveRest = Math.max(0, me.diveRest - dt); me.jumpQ = Math.max(0, me.jumpQ - dt); me.coyote = Math.max(0, me.coyote - dt);
    if (me.dive <= 0) {
      const ctl = me.ground ? 1 : AIR, tx = wx * RUN, tz = wz * RUN, k = Math.min(1, ACCEL * ctl * dt / RUN);
      me.vx = lerp(me.vx, tx, k); me.vz = lerp(me.vz, tz, k);
      if (Math.hypot(wx, wz) > 0.1) me.face = Math.atan2(wx, wz);
    } else { me.dive -= dt; if (me.ground) { me.vx *= Math.max(0, 1 - dt * 6); me.vz *= Math.max(0, 1 - dt * 6); } }
    if (me.jumpQ > 0 && (me.ground || me.coyote > 0) && me.dive <= 0) { me.vy = JUMP_V; me.ground = false; me.coyote = 0; me.jumpQ = 0; sfx?.sample("pop_2", { vol: 0.25, rate: 1.1 }); }
    if (wantDive && started && me.diveRest <= 0 && me.dive <= 0) {
      wantDive = false; me.dive = 0.6; me.diveRest = 0.6 + DIVE_REST;
      me.vx = Math.sin(me.face) * DIVE_V; me.vz = Math.cos(me.face) * DIVE_V; me.vy = Math.max(me.vy, DIVE_UP); me.ground = false;
      sfx?.sample("whoosh_1", { vol: 0.3 });
    }
    wantDive = false;
    me.vy -= GRAV * dt;
    const py = me.y;
    me.x += me.vx * dt; me.y += me.vy * dt; me.z += me.vz * dt;
    // land on a floor: the highest solid tile we passed down onto this frame
    const wasGround = me.ground; me.ground = false;
    const [q, r] = xzToHex(me.x, me.z);
    for (let l = 0; l < LAYERS; l++) {
      const top = topY(l);
      if (py >= top - 0.05 && me.y <= top && me.vy <= 0 && solid(l, q, r, now)) {
        me.y = top; me.vy = 0; me.ground = true;
        if (!wasGround && py - top > 1.5) sfx?.sample("splat_quick", { vol: 0.2, rate: 1.4 });
        if (me.layer !== l) { me.layer = l; layerEl.textContent = `${LOOK.label} ${l + 1} / ${LAYERS}`; }
        break;
      }
    }
    if (wasGround && !me.ground && me.vy <= 0) me.coyote = 0.08;
    // standing on a tile cracks it, right away here, and the server hears about it in the next report
    if (me.ground && started) {
      const t = tileOf.get(`${me.layer}:${q}:${r}`);
      if (t && t.crackAt === null) { crackTile(t, now, true); me.pend.push([me.layer, q, r]); if (t.kind === TILE.spring && me.layer) { me.vy = Math.sqrt(2 * GRAV * (GAP + 1.6)); me.ground = false; me.coyote = 0; me.y += 0.06; me.dive = 0; sfx?.sample("pop_2", { vol: 0.6, rate: 0.7 }); sfx?.sample("whoosh_1", { vol: 0.35, rate: 1.3 }); } }
    }
    if (me.y < WATER + 0.2) {
      me.out = true; splash(me.x, me.z); sfx?.sample("splash_quick", { vol: 0.6 });
      report({ type: "ti-out", x: me.x, y: me.y, z: me.z, cells: me.pend.splice(0) });
      big.textContent = arena.word; big.className = "ib-big show out"; setTimeout(() => { if (!endShown) { big.className = "ib-big"; } }, 1600);
      setTimeout(() => { if (me.b) me.b.grp.visible = false; }, 300);
      return;
    }
    if (now - me.lastSent > 150 && started) {
      me.lastSent = now;
      report({ type: "ti-pos", x: Math.round(me.x * 100) / 100, y: Math.round((me.y - TILE_H / 2) * 100) / 100, z: Math.round(me.z * 100) / 100, cells: me.pend.splice(0, 16) });
    }
  }

  // ---------- loop ----------
  let raf = 0, last = performance.now(), lastSync = 0, count = -1, wind = null;
  function resize() { const w = host.clientWidth || 800, hgt = host.clientHeight || 500; renderer.setSize(w, hgt, false); camera.aspect = w / hgt; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  sfx?.preload?.(["glass_ping_small", "crunch_quick", "splash_quick", "whoosh_1", "pop_2", "splat_quick", "xylophone_chime_quick"]);
  try { wind = sfx?.loop?.("ambient_wind", 0.12) ?? null; } catch { wind = null; }

  function frame() {
    if (destroyed) return;
    raf = requestAnimationFrame(frame);
    const pnow = performance.now(), dt = Math.min(0.05, (pnow - last) / 1000); last = pnow;
    const now = clock();
    if (pnow - lastSync > 120) { lastSync = pnow; sync(); }

    // countdown
    const left = Math.ceil((startAt - now) / 1000);
    if (left !== count) {
      count = left;
      if (left > 0 && left <= 3) { big.textContent = String(left); big.className = "ib-big show"; sfx?.sample("xylophone_chime_quick", { vol: 0.35, rate: 0.8 }); }
      else if (left === 0) { big.textContent = "GO!"; big.className = "ib-big show go"; sfx?.sample("xylophone_chime_quick", { vol: 0.45, rate: 1.3 }); setTimeout(() => { if (!me.out && !endShown) big.className = "ib-big"; }, 900); }
      else if (left > 3) { big.replaceChildren(h("span", { text: arena.name }), h("small", { text: arena.about })); big.className = "ib-big show small"; }
    }
    const el = Math.max(0, (now - startAt) / 1000); timeEl.textContent = `${Math.floor(el / 60)}:${String(Math.floor(el % 60)).padStart(2, "0")}`;

    stepMe(dt, now);
    if (me.b && !me.out) {
      me.b.grp.position.set(me.x, me.y, me.z);
      me.b.grp.rotation.y = lerp(me.b.grp.rotation.y, me.b.grp.rotation.y + angDiff(me.b.grp.rotation.y, me.face), Math.min(1, dt * 14));
      animateBean(me.b, Math.hypot(me.vx, me.vz), !me.ground, me.dive > 0, dt);
    }
    // others glide toward where they last said they were
    for (const o of others.values()) {
      if (o.out && !o.b.grp.visible) continue;
      const k = Math.min(1, dt * 10), nx = lerp(o.x, o.tx, k), nz = lerp(o.z, o.tz, k), ny = lerp(o.y, o.ty, Math.min(1, dt * 12));
      const sp = Math.hypot(nx - o.x, nz - o.z) / Math.max(dt, 1e-3);
      if (sp > 0.3) o.face = Math.atan2(nx - o.x, nz - o.z);
      o.speed = lerp(o.speed, sp, 0.2); o.x = nx; o.z = nz; o.y = o.out ? o.y - dt * 12 : ny;
      o.b.grp.position.set(o.x, o.y, o.z);
      o.b.grp.rotation.y += angDiff(o.b.grp.rotation.y, o.face) * Math.min(1, dt * 10);
      animateBean(o.b, Math.min(RUN * 1.4, o.speed), o.ty < o.y - 0.4, false, dt);
    }
    // the ice that's cracking or falling
    if (live.size) {
      const touched = new Set();
      for (const t of live) { placeTile(t, now); touched.add(t.l); if (t.gone) live.delete(t); }
      for (const l of touched) { floors[l].m.instanceMatrix.needsUpdate = true; floors[l].cap.instanceMatrix.needsUpdate = true; }
    }
    // splashes
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i]; s.t += dt;
      for (let j = 0; j < s.vel.length; j++) { s.vel[j][1] -= 18 * dt; s.pos[j * 3] += s.vel[j][0] * dt; s.pos[j * 3 + 1] = Math.max(WATER, s.pos[j * 3 + 1] + s.vel[j][1] * dt); s.pos[j * 3 + 2] += s.vel[j][2] * dt; }
      s.p.geometry.attributes.position.needsUpdate = true; s.p.material.opacity = Math.max(0, 1 - s.t / 1.3);
      s.ring.scale.setScalar(1 + s.t * 6); s.ring.material.opacity = Math.max(0, 0.8 - s.t * 0.7);
      if (s.t > 1.4) { scene.remove(s.p, s.ring); s.p.geometry.dispose(); s.ring.geometry.dispose(); splashes.splice(i, 1); }
    }
    if (water.material.uniforms?.time && !wet) water.material.uniforms.time.value = pnow / 1000 % 1000; for (const t of coils) t.coil.scale.set(1, 1 + Math.sin(pnow * 0.006 + t.i) * 0.12, 1); models.env.time.value = pnow / 1000 % 1000; water.position.y = WATER + Math.sin(pnow * 0.0012) * 0.08;

    // camera: behind you, or watching someone still standing once you're out
    let fx = me.x, fy = me.y, fz = me.z;
    if (me.out || me.spectator) {
      if (!spectate || spectate.out) spectate = [...others.values()].find(o => !o.out) ?? null;
      if (spectate) { fx = spectate.x; fy = spectate.y; fz = spectate.z; } else { fx = 0; fy = 0; fz = 0; }
      if (!drag) camYaw += dt * 0.12;
    }
    const tx = fx + Math.sin(camYaw) * Math.cos(camPitch) * camDist, ty = fy + 1 + Math.sin(camPitch) * camDist, tz = fz + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
    camPos.x = lerp(camPos.x, tx, Math.min(1, dt * 8)); camPos.y = lerp(camPos.y, ty, Math.min(1, dt * 6)); camPos.z = lerp(camPos.z, tz, Math.min(1, dt * 8));
    camera.position.copy(camPos); camera.lookAt(fx, fy + 0.9, fz);
    sun.at(fx, fy, fz); motes.step(pnow / 1000 % 1000, camera, canvas.height);
    gfx.draw({ now: pnow, focus: camera.position.distanceTo(V.set(fx, fy + 0.9, fz)) });
  }
  const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  raf = requestAnimationFrame(frame);

  return {
    destroy() {
      destroyed = true; cancelAnimationFrame(raf); ro.disconnect();
      removeEventListener("keydown", down); removeEventListener("keyup", up); removeEventListener("blur", blur);
      try { wind?.stop(); } catch { /* fine */ }
      gfx.destroy(); renderer.dispose();
      scene.traverse(o => { if (!o.geometry?.userData?.keep) o.geometry?.dispose?.(); const m = o.material; if (Array.isArray(m)) m.forEach(x => { x.map?.dispose?.(); x.dispose(); }); else if (m) { m.map?.dispose?.(); m.dispose(); } });
    }
  };
}
