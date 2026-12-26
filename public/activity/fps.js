// Voxel Strike: the shooter, in the player's browser. A bright blocky town, Team Domination over A, B and C,
// chunky guns in blocky hands. Draws everything (Three.js), moves you, fires your shots and keeps a live connection
// to the match. The server decides every hit and every capture.
import * as T from "./three-0.187-full.js";
import { makeGfx, makeMotes, detail } from "./gfx.js";
import { loadSkins, makeSkinRig, SKIN_NAMES, loadWeapons, loadRuins, loadCity, cityMesh, topTex, imgTex, voxGeo, voxGeos, loadAnims, sampleClip, makeRig, poseRig, aimQ } from "./voxkit.js";
import { useMenu } from "./gamemenu.js";
import { placeScene, PLACE_LIGHT, tickPlace, makeWater } from "./fpsplaces.js";
import { MODES, gunFor, makeWorld, MAPS, MAP_BLURB, breakCells, SX, SY, SZ, B, P, WEAPONS, WEAPON_LIST, dirFrom, MAX_HP, POINTS, CAP_R, TORCHES } from "./fpsworld.js";

const NEAREST = 1003; // THREE.NearestFilter: crisp blocks
let world = makeWorld(); // swapped for the match's own map as soon as the server says which one
const touchy = () => window.matchMedia?.("(pointer: coarse)").matches;
const TEAM = { blue: "#2f8cff", red: "#ff3b4e" };

// ---- block textures, drawn in code (soft, chunky, flat colors) ----
function tex(draw, size = 32) { const c = document.createElement("canvas"); c.width = c.height = size; const g = c.getContext("2d"); draw(g, size); const t = new T.CanvasTexture(c); t.magFilter = NEAREST; t.minFilter = NEAREST; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace; return t; }
const speck = (g, s, col, n, a = 0.18) => { for (let i = 0; i < n; i++) { g.fillStyle = col; g.globalAlpha = a * Math.random(); g.fillRect(Math.floor(Math.random() * s / 2) * 2, Math.floor(Math.random() * s / 2) * 2, 2, 2); } g.globalAlpha = 1; };
const SKINS = {
  grassTop: () => tex((g, s) => { g.fillStyle = "#5cbf3f"; g.fillRect(0, 0, s, s); speck(g, s, "#2f8a1f", 90, 0.35); speck(g, s, "#8be36a", 60, 0.4); }),
  grassSide: () => tex((g, s) => { g.fillStyle = "#8a5a35"; g.fillRect(0, 0, s, s); speck(g, s, "#5e3b20", 70, 0.4); g.fillStyle = "#5cbf3f"; g.fillRect(0, 0, s, 8); for (let x = 0; x < s; x += 2) if (Math.random() < 0.5) g.fillRect(x, 8, 2, 2 + Math.floor(Math.random() * 3) * 2); }),
  dirt: () => tex((g, s) => { g.fillStyle = "#8a5a35"; g.fillRect(0, 0, s, s); speck(g, s, "#5e3b20", 70, 0.4); }),
  brick: () => tex((g, s) => { g.fillStyle = "#b5523f"; g.fillRect(0, 0, s, s); g.fillStyle = "#d9cbb8"; for (let y = 0; y < s; y += 8) { g.fillRect(0, y, s, 2); for (let x = (y / 8) % 2 ? 8 : 0; x < s; x += 16) g.fillRect(x, y, 2, 8); } speck(g, s, "#7a2e22", 60, 0.35); }),
  stone: () => tex((g, s) => { g.fillStyle = "#a9b0b8"; g.fillRect(0, 0, s, s); g.fillStyle = "#7d858f"; g.fillRect(0, 15, s, 2); g.fillRect(15, 0, 2, 15); g.fillRect(7, 17, 2, 15); g.fillRect(24, 17, 2, 15); speck(g, s, "#6a727c", 50, 0.3); }),
  planks: () => tex((g, s) => { g.fillStyle = "#c48a4f"; g.fillRect(0, 0, s, s); g.fillStyle = "#8f5c2c"; for (let y = 0; y < s; y += 8) g.fillRect(0, y, s, 2); g.fillRect(12, 2, 2, 6); g.fillRect(26, 10, 2, 6); g.fillRect(6, 18, 2, 6); g.fillRect(20, 26, 2, 6); speck(g, s, "#6e431c", 40, 0.25); }),
  crate: () => tex((g, s) => { g.fillStyle = "#d39a55"; g.fillRect(0, 0, s, s); g.fillStyle = "#7a4a1e"; g.fillRect(0, 0, s, 3); g.fillRect(0, s - 3, s, 3); g.fillRect(0, 0, 3, s); g.fillRect(s - 3, 0, 3, s); for (let i = 3; i < s - 3; i++) g.fillRect(i, i - 1, 3, 3); g.fillStyle = "#4b4f58"; for (const [x, y] of [[0, 0], [s - 5, 0], [0, s - 5], [s - 5, s - 5]]) g.fillRect(x, y, 5, 5); }),
  window: () => tex((g, s) => { g.fillStyle = "#b5523f"; g.fillRect(0, 0, s, s); g.fillStyle = "#f2efe8"; g.fillRect(4, 4, s - 8, s - 8); g.fillStyle = "#6fb6ff"; g.fillRect(6, 6, 9, 9); g.fillRect(17, 6, 9, 9); g.fillRect(6, 17, 9, 9); g.fillRect(17, 17, 9, 9); g.fillStyle = "#d4ecff"; g.fillRect(7, 7, 3, 3); g.fillRect(18, 7, 3, 3); }),
  fence: () => tex((g, s) => { g.clearRect(0, 0, s, s); g.fillStyle = "#c48a4f"; for (const x of [2, 14, 26]) g.fillRect(x, 0, 4, s); g.fillRect(0, 6, s, 4); g.fillRect(0, 20, s, 4); g.fillStyle = "#8f5c2c"; for (const x of [2, 14, 26]) g.fillRect(x + 3, 0, 1, s); }),
  logSide: () => tex((g, s) => { g.fillStyle = "#7a4e2a"; g.fillRect(0, 0, s, s); g.fillStyle = "#5a3618"; for (let x = 2; x < s; x += 6) g.fillRect(x, 0, 2, s); speck(g, s, "#3e2410", 40, 0.3); }),
  logTop: () => tex((g, s) => { g.fillStyle = "#c79a62"; g.fillRect(0, 0, s, s); g.strokeStyle = "#8f6436"; g.lineWidth = 2; for (const r of [4, 9, 14]) { g.strokeRect(s / 2 - r, s / 2 - r, r * 2, r * 2); } })
};
// which skin each block face wears: [top, side, bottom]
const LOOK = {
  [B.FLOOR]: ["grassTop", "grassSide", "dirt"], [B.WALL]: ["brick", "brick", "brick"], [B.CRATE]: ["crate", "crate", "crate"], [B.NEON]: ["planks", "planks", "planks"],
  [B.PINK]: ["brick", "window", "brick"], [B.STONE]: ["stone", "stone", "stone"], [B.GLASS]: ["fence", "fence", "fence"], [B.TRIM]: ["logTop", "logSide", "logTop"]
};

// ---- the arena as a few big meshes: only faces that touch air are drawn, each face shaded a little by its direction ----
function arenaMeshes(look = LOOK, opts = {}) {
  const by = new Map(), cache = {};
  const FACES = [[[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], 0.86], [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], 0.86], [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], 1],
    [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], 0.6], [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], 0.76], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], 0.76]];
  const UVS = { top: [0, 0, 0, 1, 1, 1, 1, 0], side: [0, 0, 0, 1, 1, 1, 1, 0] };
  for (let y = 0; y < SY; y++) for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    const b = world.at(x, y, z); if (!b || opts.skip?.has(b)) continue;
    for (const [n, quad, shade] of FACES) {
      const nb = world.at(x + n[0], y + n[1], z + n[2]);
      if (nb && !(nb === B.GLASS && b !== B.GLASS) && !opts.skip?.has(nb)) continue;
      if (x + n[0] < 0 || x + n[0] >= SX || z + n[2] < 0 || z + n[2] >= SZ) continue;
      const kind = n[1] === 1 ? 0 : n[1] === -1 ? 2 : 1, skin = (look[b] ?? look.rest)[kind];
      let d = by.get(skin); if (!d) by.set(skin, d = { pos: [], nor: [], uv: [], col: [], idx: [], glass: b === B.GLASS && !opts.solidGlass });
      const base = d.pos.length / 3;
      for (const q of quad) { d.pos.push(x + q[0], y + q[1], z + q[2]); d.nor.push(...n); const s = shade * (0.94 + 0.06 * (((x * 7 + z * 13 + y * 5) % 5) / 4)); d.col.push(s, s, s); }
      // side faces put their texture upright
      // world-aligned textures (one picture spans 6.6 m, like the stone they came from); otherwise one picture per block face
      if (opts.worldUV) { const tl = opts.tile?.[skin] ?? 6.6; for (const q of quad) { const X = x + q[0], Y = y + q[1], Z = z + q[2]; d.uv.push(...(n[1] ? [X / tl, Z / tl] : n[0] ? [Z / tl, Y / (opts.square ? tl : 6.5)] : [X / tl, Y / (opts.square ? tl : 6.5)])); } }
      else d.uv.push(...(n[1] ? UVS.top : n[0] ? [1, 0, 1, 1, 0, 1, 0, 0] : [1, 0, 1, 1, 0, 1, 0, 0]));
      d.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const out = [];
  for (const [skin, d] of by) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(d.pos, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(d.nor, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(d.uv, 2)); geo.setAttribute("color", new T.Float32BufferAttribute(d.col, 3)); geo.setIndex(d.idx);
    const mat = new T.MeshStandardMaterial({ map: (cache[skin] ??= (opts.skins ?? SKINS)[skin]()), vertexColors: true, roughness: 0.92, ...(d.glass ? { transparent: true, alphaTest: 0.5, side: T.DoubleSide } : {}) });
    opts.finish?.(mat, skin);
    const mesh = new T.Mesh(geo, mat); mesh.receiveShadow = true; mesh.castShadow = true; out.push(mesh);
  }
  return out;
}

// ---- the town around the arena: pine trees, little houses, lamp posts, clouds ----
const flat = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });
const boxM = (w, h, d, mat) => new T.Mesh(new T.BoxGeometry(w, h, d), mat);
function scenery(scene) {
  const rnd = (() => { let a = 7; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  const pineDark = flat(0x2f7d32), pineLight = flat(0x3f9a3f), trunk = flat(0x6b4426);
  const pine = (x, z, s = 1) => { const g = new T.Group(); const t = boxM(0.6 * s, 2 * s, 0.6 * s, trunk); t.position.y = s; g.add(t); [[2.8, 1.6], [2.2, 3.0], [1.5, 4.2], [0.8, 5.2]].forEach(([w, y], i) => { const c = boxM(w * s, 1.4 * s, w * s, i % 2 ? pineLight : pineDark); c.position.y = y * s + 0.6; g.add(c); }); g.position.set(x, 0, z); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); };
  const wallC = [0xf2e6d0, 0xd9e8f5, 0xf5d6c6, 0xe8f0d4], roofC = [0x9c3b2e, 0x3b5f9c, 0x6b4a2e, 0x2e6b4a];
  const house = (x, z, rot) => { const g = new T.Group(), k = Math.floor(rnd() * 4); const body = boxM(7, 5, 6, flat(wallC[k])); body.position.y = 2.5; g.add(body); for (let i = 0; i < 4; i++) { const r = boxM(7.6 - i * 1.7, 0.9, 6.6, flat(roofC[k])); r.position.y = 5.4 + i * 0.85; g.add(r); } const door = boxM(1.2, 2.2, 0.1, flat(0x6b4426)); door.position.set(0, 1.1, 3.02); g.add(door); for (const wx of [-2.2, 2.2]) { const w = boxM(1.2, 1.2, 0.1, flat(0x6fb6ff, { emissive: 0x1d3a5c })); w.position.set(wx, 3, 3.02); g.add(w); } g.position.set(x, 0, z); g.rotation.y = rot; g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(g); };
  // a grassy plain the town sits on
  const ground = new T.Mesh(new T.PlaneGeometry(400, 400), flat(0x57b33c)); ground.rotation.x = -Math.PI / 2; ground.position.set(SX / 2, -0.01, SZ / 2); ground.receiveShadow = true; scene.add(ground);
  for (let i = 0; i < 70; i++) { const a = rnd() * Math.PI * 2, r = 46 + rnd() * 70; pine(SX / 2 + Math.cos(a) * r, SZ / 2 + Math.sin(a) * r, 1 + rnd() * 0.8); }
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + rnd() * 0.2, r = 40 + rnd() * 10; house(SX / 2 + Math.cos(a) * r, SZ / 2 + Math.sin(a) * r, -a + Math.PI / 2); }
  // lamp posts on the walls (where the old torch spots were)
  const post = flat(0x2b2f3a), lampM = flat(0xfff2c4, { emissive: 0xffd27a, emissiveIntensity: 1.2 });
  for (const [x, y, z, dx, dz] of TORCHES) { const g = new T.Group(); const arm = boxM(0.12, 0.12, 0.6, post); arm.position.set(0, 0.5, 0); g.add(arm); const lamp = boxM(0.36, 0.42, 0.36, lampM); lamp.position.set(0, 0.25, 0.3); g.add(lamp); g.position.set(x, y, z); g.rotation.y = Math.atan2(dx, dz); scene.add(g); }
  // blocky clouds
  const cloudM = flat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.25 }), clouds = [];
  for (let i = 0; i < 16; i++) { const g = new T.Group(); for (let k = 0; k < 5; k++) { const b = boxM(4 + rnd() * 6, 1.6 + rnd() * 1.4, 3 + rnd() * 4, cloudM); b.position.set((rnd() - 0.5) * 8, rnd() * 1.2, (rnd() - 0.5) * 5); g.add(b); } g.position.set(rnd() * 260 - 100, 34 + rnd() * 16, rnd() * 260 - 100); scene.add(g); clouds.push(g); }
  return clouds;
}

// ---- blocky people: a pixel face, team shirt, random hair and skin ----
function faceTex(seed, hair, skin) {
  return tex((g, s) => { g.fillStyle = skin; g.fillRect(0, 0, s, s); g.fillStyle = hair; g.fillRect(0, 0, s, 8); g.fillRect(0, 8, 4, 4); g.fillRect(s - 4, 8, 4, 4); g.fillStyle = "#ffffff"; g.fillRect(6, 14, 6, 5); g.fillRect(20, 14, 6, 5); g.fillStyle = seed % 3 ? "#2a3b8f" : "#3c6b2a"; g.fillRect(9, 14, 3, 5); g.fillRect(23, 14, 3, 5); g.fillStyle = "#7a3b2e"; g.fillRect(11, 24, 10, 2); });
}
let skinList = null;
function avatar(team, seed, look = 0) {
  // a chosen skin (1-12) rides the same rig, with the gun in the right hand and team bands on the arms
  if (look > 0 && skinList?.[look - 1]) {
    const rig = makeSkinRig(skinList, look - 1, new T.Color(TEAM[team] ?? TEAM.blue));
    const gun = boxM(0.12, 0.75, 0.14, flat(0x2b2f3a)); gun.position.set(0, -rig.o.arm[1] - 0.15, -0.04); gun.castShadow = true; rig.armR.add(gun);
    rig.root.userData = { rig }; return rig.root;
  }
  const hairs = ["#3b2414", "#1b1b1b", "#c99a4a", "#7a3b1e", "#e8d8a8"], skins = ["#f1c27d", "#d8a26b", "#a26b40", "#ffdbac", "#7a4a2a"];
  const hair = hairs[seed % hairs.length], skinC = skins[Math.floor(seed / 7) % skins.length];
  // a jointed figure (it plays the animation pack's run, idle, hit and death), gun in the right hand
  const rig = makeRig({ hip: 0.7, torso: [0.5, 0.66, 0.28], head: 0.5, arm: [0.2, 0.62], leg: [0.24, 0.7],
    mats: { skin: flat(skinC), shirt: flat(TEAM[team] ?? TEAM.blue), pants: flat(0x2b3550), hair: flat(hair), face: new T.MeshStandardMaterial({ map: faceTex(seed, hair, skinC), roughness: 0.9 }), boots: flat(0x1e1e24) } });
  const gun = boxM(0.12, 0.75, 0.14, flat(0x2b2f3a)); gun.position.set(0, -0.78, -0.04); gun.castShadow = true; rig.armR.add(gun);
  rig.root.userData = { rig };
  return rig.root;
}

// ---- chunky guns, each with its own paint job, held by a blocky arm in your team's color ----
function paintTex(kind) {
  return tex((g, s) => {
    if (kind === "rainbow") { const c = ["#ff3b4e", "#ff9f1a", "#ffe14d", "#3ddc57", "#2f8cff", "#8b5cf6"]; for (let i = 0; i < s; i += 4) { g.fillStyle = c[(i / 4) % 6]; g.fillRect(0, i, s, 4); } }
    if (kind === "camo") { g.fillStyle = "#4e7a3a"; g.fillRect(0, 0, s, s); for (let i = 0; i < 26; i++) { g.fillStyle = ["#2f4f23", "#8aa85a", "#3b2a1a"][i % 3]; g.fillRect(Math.floor(Math.random() * 8) * 4, Math.floor(Math.random() * 8) * 4, 8, 4); } }
    if (kind === "gold") { g.fillStyle = "#2a2016"; g.fillRect(0, 0, s, s); g.fillStyle = "#f5c542"; for (let i = 0; i < 10; i++) g.fillRect(Math.floor(Math.random() * 7) * 4 + 2, Math.floor(Math.random() * 7) * 4 + 2, 6, 6); }
  });
}
// ---- real voxel guns (the Silenced Pistol and the Hand Cannon), built voxel by voxel from their model files ----
const voxModels = {};
function loadVox(name) {
  return (voxModels[name] ??= fetch(`./models/${name}.json`).then(r => r.json()).then(buildVox).catch(() => null));
}
// only faces that touch air are drawn; glowing voxels get their own unlit mesh so they shine
function buildVox(d) {
  const has = new Set(d.v.map(([x, y, z]) => `${x},${y},${z}`)), cols = d.pal.map(([hex]) => new T.Color(hex));
  const FACES = [[[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], 0.85], [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], 0.85], [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], 1],
    [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], 0.55], [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], 0.72], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], 0.72]];
  const parts = [{ pos: [], nor: [], col: [], idx: [] }, { pos: [], nor: [], col: [], idx: [] }];
  for (const [x, y, z, c] of d.v) {
    const part = parts[d.pal[c][1] ? 1 : 0], col = cols[c];
    for (const [n, quad, shade] of FACES) {
      if (has.has(`${x + n[0]},${y + n[1]},${z + n[2]}`)) continue;
      const base = part.pos.length / 3;
      for (const q of quad) { part.pos.push(x + q[0], y + q[1], z + q[2]); part.nor.push(...n); part.col.push(col.r * shade, col.g * shade, col.b * shade); }
      part.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const [W, H, D] = d.dims, g = new T.Group();
  parts.forEach((p, i) => {
    if (!p.idx.length) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(p.pos, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(p.nor, 3)); geo.setAttribute("color", new T.Float32BufferAttribute(p.col, 3)); geo.setIndex(p.idx);
    // the grip sits at the origin: about a fifth of the way back from the muzzle end, just under the slide
    geo.translate(-W * 0.17, -H * 0.55, -D / 2);
    const mat = i ? new T.MeshBasicMaterial({ vertexColors: true, color: 0xbfefff }) : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 });
    g.add(new T.Mesh(geo, mat));
  });
  g.userData.len = W * 0.83; // grip to muzzle, in voxels
  return g;
}

function viewModel(w, team) {
  const g = new T.Group(), dark = flat(0x23262f), metal = flat(0x3a3f4b, { metalness: 0.3, roughness: 0.5 });
  const paint = new T.MeshStandardMaterial({ map: paintTex(w === "rifle" ? "rainbow" : w === "shotgun" ? "gold" : "camo"), roughness: 0.7 });
  const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  // the Voxel Weapons pack: grip at the hand, barrel (or blade tip) forward; drawn when the pack has loaded
  const PACK = { rifle: ["Rifle", 0.0105, 0.62], sniper: ["Sniper", 0.0105, 0.72], bow: ["BowArrow", 0.0095, 0.5], blade: [team === "red" ? "Sword" : "Sword2", 0.0092, 0.9] };
  if (PACK[w]) {
    const [model, sz, grip] = PACK[w];
    loadWeapons().then(data => {
      const m = data?.[model]; if (!m) return;
      const geo = voxGeo(`weapon-${model}`, m), [, H, D] = m.d, mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }));
      // a touch of glow for the packs' lit-up details
      if (m.pal.some(p => p[1])) mesh.material.emissive = new T.Color(0x1a2233);
      mesh.scale.setScalar(sz); mesh.renderOrder = 5;
      if (w === "bow") { mesh.rotation.y = Math.PI; mesh.position.set(-0.04, -0.17 - (H * sz) / 2, -0.25); }
      else if (w === "blade") { mesh.position.set(0.02, -0.2, 0.1 - (grip * D - D / 2) * sz); mesh.rotation.x = 0.45; }
      else mesh.position.set(0, -0.17 - H * sz * 0.35, 0.08 - (grip * D - D / 2) * sz);
      g.add(mesh); g.userData.flash.position.set(0, mesh.position.y + H * sz * 0.6, mesh.position.z - (D / 2) * sz - 0.05);
      g.userData.packed = true;
    });
  }
  if (w === "shotgun") { add(boxM(0.18, 0.2, 0.86, paint), 0, 0, -0.34); add(boxM(0.1, 0.1, 0.46, metal), 0, 0.06, -0.92); add(boxM(0.14, 0.11, 0.3, dark), 0, -0.1, -0.62); add(boxM(0.14, 0.26, 0.18, paint), 0, -0.12, 0.14); }
  if (w === "pistol" || w === "revolver") {
    // the model's barrel points along +x; turn it to point forward (-z) and size it to fit the hand
    const size = w === "pistol" ? 0.0085 : 0.0105;
    loadVox(w).then(m => { if (!m) return; const c = m.clone(); c.rotation.y = Math.PI / 2; c.scale.setScalar(size); c.position.set(0.02, -0.11, 0.06); c.traverse(o => { if (o.isMesh) o.renderOrder = 5; }); g.add(c); g.userData.flash.position.set(0, -0.02, 0.06 - m.userData.len * size - 0.05); });
  }
  // the arm: sleeve in team color, a skin-colored hand on the grip
  const sleeve = flat(TEAM[team] ?? TEAM.blue), hand = flat(0xf1c27d);
  const arm = add(boxM(0.2, 0.2, 0.62, sleeve), 0.07, -0.2, 0.42); arm.rotation.x = 0.25;
  add(boxM(0.17, 0.17, 0.17, hand), 0.02, -0.17, 0.08);
  const cuff = add(boxM(0.21, 0.21, 0.06, flat(0xffffff)), 0.06, -0.19, 0.12); void cuff;
  const flash = new T.Mesh(new T.PlaneGeometry(0.45, 0.45), new T.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
  flash.position.set(0, 0.03, w === "sniper" ? -1.5 : w === "shotgun" ? -1.18 : w === "pistol" ? -0.9 : w === "revolver" ? -0.6 : -1.06); g.add(flash); g.userData.flash = flash;
  g.traverse(o => { if (o.isMesh) o.renderOrder = 5; });
  return g;
}

// ---- Ancient Ruins: models and stone textures from the ruins pack, as voxels ----
const RUINS_LOOK = { [B.FLOOR]: ["mossTop", "wallSide", "stoneTop"], [B.CRATE]: ["crackTop", "wallSide", "crackTop"], rest: ["stoneTop", "wallSide", "stoneTop"] };
function ruinsScene(grp, data) {
  const skins = Object.fromEntries(Object.entries(data.tex).map(([k, url]) => [k, () => imgTex(url)]));
  for (const m of arenaMeshes(RUINS_LOOK, { worldUV: true, skip: new Set([B.TRIM, B.RUIN]), skins })) grp.add(m);
  const stone = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), glow = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xffb050, emissiveIntensity: 0.5 });
  const spin = [];
  // put a model down: (x, z) is its middle, y its bottom; s is metres per voxel (the pack's own scale is 0.1)
  const put = (name, x, y, z, { s = 0.1, sy, rot = 0, mat = stone, shadow = true } = {}) => {
    const geo = voxGeo(name, data.models[name]), mesh = new T.Mesh(geo, mat);
    mesh.scale.set(s, sy ?? s, s); mesh.rotation.y = rot; mesh.position.set(x, y, z); mesh.castShadow = shadow; mesh.receiveShadow = true; grp.add(mesh); return mesh;
  };
  const four = (x, z, fn) => { for (const [a, b] of [[x, z], [SX - x, z], [x, SZ - z], [SX - x, SZ - z]]) fn(a, b); };
  const rnd = (() => { let a = 11; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  // a carved pillar over every pillar column the map has
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) for (let y = 1; y < SY; y++) {
    if (world.at(x, y, z) !== B.TRIM || world.at(x, y - 1, z) === B.TRIM || world.at(x - 1, y, z) === B.TRIM || world.at(x, y, z - 1) === B.TRIM) continue;
    let w = 1, d = 1, h = 1; while (world.at(x + w, y, z) === B.TRIM) w++; while (world.at(x, y, z + d) === B.TRIM) d++; while (world.at(x, y + h, z) === B.TRIM) h++;
    const tall = h >= 5, name = tall ? "PillarSquare" : "PillarRoundCut", g = voxGeo(name, data.models[name]);
    put(name, x + w / 2, y, z + d / 2, { s: Math.min(w, d) / g.userData.W, sy: h / g.userData.H });
  }
  // the altar at B with a ruby coin turning over it
  put("Altar", 27.5, 2, 27.5, { s: 0.09 });
  spin.push(put("CoinRuby", 27.5, 2 + 15 * 0.09 + 0.25, 27.5, { s: 0.07, mat: glow }));
  // each side's loot: a gold chest on the ledge, vases by the walls, old skulls in the corners
  four(7.6, 3.7, (x, z) => { const r = Math.PI / 2; put("ChestBaseGold", x, 3, z, { s: 0.055, rot: r }); put("ChestCover", x, 3 + 15 * 0.055, z, { s: 0.055, rot: r }); });
  four(1.8, 6.9, (x, z) => put("Vase", x, 1, z, { s: 0.07, rot: rnd() * 6 }));
  four(1.9, 8.3, (x, z) => put("Vase", x, 1, z, { s: 0.06, rot: rnd() * 6 }));
  four(13.7, 25.4, (x, z) => put("Vase", x, 1, z, { s: 0.065, rot: rnd() * 6 }));
  four(2.2, 19.5, (x, z) => put(rnd() < 0.5 ? "Skull" : "SkullCracked", x, 1, z, { s: 0.06, rot: rnd() * 6 }));
  // lamps on the walls (only where there's wall behind them), moss hanging off the tops
  for (const [x, y, z, dx, dz] of TORCHES) if (world.at(Math.floor(x - dx * 0.7), Math.floor(y), Math.floor(z - dz * 0.7))) put("WallLight", x, y - 0.3, z, { s: 0.06, rot: Math.atan2(dx, dz), mat: glow, shadow: false });
  for (let i = 3; i < SX - 3; i += 5) {
    const hang = (x, z, rot, top) => { if (top >= 4) put(rnd() < 0.6 ? "MossXL" : "MossMD", x, top - (rnd() < 0.5 ? 2.4 : 1.6), z, { s: 0.08, rot }); };
    const top = (x, z) => { let y = 1; while (world.at(x, y, z)) y++; return y; };
    if (rnd() < 0.7) hang(1.3, i + 0.5, 0, top(0, i)); if (rnd() < 0.7) hang(SX - 1.3, i + 0.5, Math.PI, top(SX - 1, i));
    if (rnd() < 0.7) hang(i + 0.5, 1.3, Math.PI / 2, top(i, 0)); if (rnd() < 0.7) hang(i + 0.5, SZ - 1.3, -Math.PI / 2, top(i, SZ - 1));
  }
  // tufts of moss on open floor
  for (let i = 0; i < 60; i++) { const x = Math.floor(rnd() * SX), z = Math.floor(rnd() * SZ); if (world.at(x, 1, z) || !world.at(x, 0, z)) continue; put(rnd() < 0.6 ? "GroundMossXS" : "GroundMossMD", x + rnd(), 1, z + rnd(), { s: 0.07, rot: rnd() * 6, shadow: false }); }
  // outside the walls: sealed gates, fallen blocks, broken walls and lone pillars, then a dark pine wood
  put("Gate", SX / 2, 0, -0.5, { rot: Math.PI / 2 }); put("Gate", SX / 2, 0, SZ + 0.5, { rot: Math.PI / 2 });
  const outside = ["WallBrokenXL", "WallBrokenMD", "WallNormalMD", "PillarRound", "PillarRoundCut", "BlockMossMD", "BlockCrackMD", "WallEnd", "StairsXL", "WallEnd2", "PillarSquareCut"];
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + rnd() * 0.15, r = 44 + rnd() * 22, name = outside[i % outside.length];
    put(name, SX / 2 + Math.cos(a) * r, name.startsWith("Block") ? -0.6 - rnd() * 0.6 : 0, SZ / 2 + Math.sin(a) * r, { rot: -a + (rnd() - 0.5) * 0.6 });
  }
  const ground = new T.Mesh(new T.PlaneGeometry(400, 400), flat(0x4f7a34)); ground.rotation.x = -Math.PI / 2; ground.position.set(SX / 2, -0.01, SZ / 2); ground.receiveShadow = true; grp.add(ground);
  const dark = flat(0x23512b), light = flat(0x2f6a35), trunk = flat(0x4b3020);
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2, r = 70 + rnd() * 70, s = 1.2 + rnd() * 0.9, g = new T.Group(), t = boxM(0.6 * s, 2 * s, 0.6 * s, trunk); t.position.y = s; g.add(t);
    [[2.8, 1.6], [2.2, 3.0], [1.5, 4.2], [0.8, 5.2]].forEach(([w, y], k) => { const c = boxM(w * s, 1.4 * s, w * s, k % 2 ? light : dark); c.position.y = y * s + 0.6; g.add(c); });
    g.position.set(SX / 2 + Math.cos(a) * r, 0, SZ / 2 + Math.sin(a) * r); grp.add(g);
  }
  const cloudM = flat(0xfff3e4, { emissive: 0xffe2c0, emissiveIntensity: 0.25 }), clouds = [];
  for (let i = 0; i < 12; i++) { const g = new T.Group(); for (let k = 0; k < 5; k++) { const b = boxM(4 + rnd() * 6, 1.6 + rnd() * 1.4, 3 + rnd() * 4, cloudM); b.position.set((rnd() - 0.5) * 8, rnd() * 1.2, (rnd() - 0.5) * 5); g.add(b); } g.position.set(rnd() * 260 - 100, 38 + rnd() * 14, rnd() * 260 - 100); grp.add(g); clouds.push(g); }
  // breakable walls: each is the pack's pre-cut pieces, fitted to its blocks
  const walls = (MAPS.ruins.breakables ?? []).map(w => {
    const model = data.breakable?.[w.model]; if (!model) return null;
    // the model is 10 voxels thick, its height up y and its length along z: squeeze it onto the wall's blocks
    const [, MH, MD] = model.d, wg = new T.Group();
    wg.scale.set(1 / 10, w.h / MH, w.len / MD);
    if (w.axis === "x") { wg.rotation.y = Math.PI / 2; wg.position.set(w.x, 1, w.z + 1); } else wg.position.set(w.x, 1, w.z);
    const parts = model.parts.map((pt, i) => { const g = voxGeo(`${w.model}#${i}`, pt), mesh = new T.Mesh(g, stone); mesh.position.set(pt.off[0] + pt.d[0] / 2, pt.off[1], pt.off[2] + pt.d[2] / 2); mesh.castShadow = mesh.receiveShadow = true; mesh.userData.home = mesh.position.clone(); wg.add(mesh); return mesh; });
    wg.userData.base = wg.position.clone(); grp.add(wg);
    return { ...w, grp: wg, parts, down: false, frac: 1, shake: 0, rise: 0 };
  }).filter(Boolean);
  return { clouds, spin, walls };
}
// ---- Downtown ----
function cityScene(grp, data, def) {
  const skins = { road: () => topTex(data.Road_Chunk_5), walk: () => topTex(data.Sidewalk_Tile_1), wall: () => topTex(data.Sidewalk_Chunk_2) };
  const look = { [B.FLOOR]: ["road", "wall", "wall"], [B.PINK]: ["walk", "wall", "wall"], rest: ["walk", "wall", "wall"] };
  for (const m of arenaMeshes(look, { worldUV: true, skip: new Set([B.NEON, B.CRATE]), skins, tile: { road: 2, walk: 4, wall: 2 } })) grp.add(m);
  const put = (name, x, y, z, rot, sx, sy, sz) => { const m = cityMesh(name, data[name]); m.position.set(x, y, z); m.rotation.y = rot; m.scale.set(sx, sy, sz); grp.add(m); return m; };
  const rnd = (() => { let a = 5; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  // every building: its storeys stacked, stretched to its blocks, front facing the street; a roof cap and maybe a dish on top
  for (const b of def.buildings) {
    const m = data[b.model], [mw, mh, md] = m.size, along = b.axis === "x" ? b.w : b.d, deep = b.axis === "x" ? b.d : b.w;
    const rot = b.axis === "x" ? (b.face > 0 ? 0 : Math.PI) : (b.face > 0 ? Math.PI / 2 : -Math.PI / 2), cx = b.x + b.w / 2, cz = b.z + b.d / 2;
    for (let i = 0; i < b.storeys; i++) put(b.model, cx, 1 + i * def.storey, cz, rot, along / mw, def.storey / mh, deep / md);
    const top = 1 + b.storeys * def.storey;
    const cap = data.BuildingBlock_24; put("BuildingBlock_24", cx, top, cz, rot, along / cap.size[0], 0.5, deep / cap.size[2]);
    if (rnd() < 0.45) put("SateliteDish", cx + (rnd() - 0.5) * (b.w - 1), top + 0.8, cz + (rnd() - 0.5) * (b.d - 1), rnd() * 6, 1, 1, 1);
  }
  // news stands where the cover blocks are, billboards on the pavements
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    if (world.at(x, 1, z) !== B.CRATE || world.at(x - 1, 1, z) === B.CRATE || world.at(x, 1, z - 1) === B.CRATE) continue;
    const alongX = world.at(x + 1, 1, z) === B.CRATE, s = data.Advertising_7.size;
    put("Advertising_7", alongX ? x + 1 : x + 0.5, 1, alongX ? z + 0.5 : z + 1, alongX ? 0 : Math.PI / 2, 2 / s[0], 1 / s[1], 1 / s[2]);
  }
  for (let i = 0; i < 26; i++) { const x = Math.floor(rnd() * SX), z = Math.floor(rnd() * SZ); if (world.at(x, 0, z) !== B.PINK || world.at(x, 1, z) || world.at(x, 2, z)) continue; put(rnd() < 0.5 ? "Advertising_6" : "Advertising_5", x + 0.5, 1, z + 0.5, Math.floor(rnd() * 4) * Math.PI / 2, 0.8, 0.8, 0.8); }
  // the skyline: towers all round the outside
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, r = 40 + (i % 3) * 7 + rnd() * 4, s = 1 + rnd() * 0.8; put("Building_3", SX / 2 + Math.cos(a) * r, 0, SZ / 2 + Math.sin(a) * r, -a - Math.PI / 2, 1.6 * s, 1 + rnd() * 0.9, 1.6 * s); }
  const ground = new T.Mesh(new T.PlaneGeometry(400, 400), detail(flat(0x5c606c), { scale: 1.4, bump: 0.8, tint: 0.3 })); ground.rotation.x = -Math.PI / 2; ground.position.set(SX / 2, -0.01, SZ / 2); grp.add(ground);
  return { clouds: [], spin: [], walls: [] };
}
// how each map is lit: the sky, fog, the light from above and below, and the sun
const LIGHT = {
  town: { dome: { top: "#1f6fdc", mid: "#6fbaff", low: "#dff1ff", floor: "#6f9a58", sunColor: "#fff0cc", clouds: 0.72 }, env: 0.75, fog: [0xbfe6ff, 70, 190], hemi: [0xdff2ff, 0x5a8a3a, 1.5], sun: [0xfff4e0, 2.4, SX * 0.85, 46, SZ * 0.15] },
  city: { dome: { top: "#2f62b8", mid: "#86aee6", low: "#ffe4cc", floor: "#5a5a66", sunColor: "#ffe2b8", clouds: 0.6 }, env: 2.3, fog: [0xc9d8ea, 60, 180], hemi: [0xe6f0ff, 0x4a4a52, 1.4], sun: [0xfff1dc, 2.3, SX * 0.2, 48, SZ * 1.1] },
  ruins: { dome: { top: "#2b4f9c", mid: "#8f9fd0", low: "#ffbe7d", floor: "#5a4a34", sunColor: "#ffc27c", clouds: 0.62 }, env: 2.1, fog: [0xe6c9a3, 55, 170], hemi: [0xffe7c9, 0x46532e, 1.25], sun: [0xffcf9a, 2.6, SX * 1.1, 26, SZ * -0.2] }
};

Object.assign(LIGHT, PLACE_LIGHT);

// ---- capture point markers: a ring on the ground, a beam of light and a floating letter ----
function letterTex(id, color) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.fillStyle = color; g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fill(); g.lineWidth = 8; g.strokeStyle = "#fff"; g.stroke(); g.fillStyle = "#fff"; g.font = "900 72px Inter, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(id, 64, 70); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
// ---- sound, synthesized ----
function makeSound() {
  let ctx = null;
  const ac = () => { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); } if (ctx.state === "suspended") ctx.resume().catch(() => {}); return ctx; };
  const noise = (a, t, dur, freq, gain, q = 1) => { const n = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; const s = a.createBufferSource(); s.buffer = n; const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq; f.Q.value = q; const g = a.createGain(); g.gain.value = gain; s.connect(f).connect(g).connect(a.destination); s.start(t); };
  const tone = (a, t, f0, f1, dur, gain, type = "sine") => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02); };
  return {
    unlock: ac,
    shot(w, far = 0) { const a = ac(); if (!a) return; const t = a.currentTime, v = 1 / (1 + far / 12); if (w === "sniper") { noise(a, t, 0.5, 2600, 0.7 * v); tone(a, t, 140, 40, 0.4, 0.5 * v); } else if (w === "bow") { noise(a, t, 0.18, 2600, 0.35 * v); tone(a, t, 520, 160, 0.12, 0.15 * v, "triangle"); } else if (w === "blade") { noise(a, t, 0.22, 3800, 0.3 * v); tone(a, t, 900, 300, 0.18, 0.08 * v, "sawtooth"); } else if (w === "pistol") { noise(a, t, 0.09, 1400, 0.3 * v); tone(a, t, 320, 120, 0.06, 0.12 * v, "triangle"); } else if (w === "revolver") { noise(a, t, 0.4, 2200, 0.75 * v); tone(a, t, 110, 38, 0.35, 0.55 * v); } else if (w === "shotgun") { noise(a, t, 0.35, 1800, 0.8 * v); tone(a, t, 90, 35, 0.3, 0.6 * v); } else { noise(a, t, 0.14, 3200, 0.45 * v); tone(a, t, 220, 70, 0.1, 0.3 * v, "square"); } },
    hit(head) { const a = ac(); if (!a) return; tone(a, a.currentTime, head ? 1800 : 1200, head ? 1500 : 900, 0.07, 0.18, "triangle"); },
    kill() { const a = ac(); if (!a) return; const t = a.currentTime; tone(a, t, 880, 880, 0.09, 0.2, "triangle"); tone(a, t + 0.09, 1320, 1320, 0.16, 0.2, "triangle"); },
    hurt() { const a = ac(); if (!a) return; tone(a, a.currentTime, 180, 90, 0.12, 0.25, "sawtooth"); },
    reload() { const a = ac(); if (!a) return; const t = a.currentTime; noise(a, t, 0.05, 4000, 0.25); noise(a, t + 0.35, 0.05, 3000, 0.3); },
    empty() { const a = ac(); if (!a) return; noise(a, a.currentTime, 0.03, 5000, 0.2); },
    step() { const a = ac(); if (!a) return; noise(a, a.currentTime, 0.06, 600, 0.06); },
    crumble(far = 0) { const a = ac(); if (!a) return; const t = a.currentTime, v = 1 / (1 + far / 10); noise(a, t, 1.1, 500, 0.8 * v); noise(a, t + 0.05, 0.6, 1400, 0.4 * v); tone(a, t, 70, 30, 0.6, 0.5 * v); for (let i = 1; i < 5; i++) noise(a, t + 0.15 * i + Math.random() * 0.1, 0.12, 900, 0.25 * v); }
  };
}

const seedOf = id => { let x = 7; for (const ch of String(id)) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x; };
const clockText = ms => `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

export function mountFps(host, { h, match, token, clock, onLeave }) {
  void clock;
  const sfx = makeSound();
  let anims = null; loadAnims().then(a => { anims = a; });
  // your look: classic or one of the twelve skins, remembered between matches
  let myLook = (() => { try { return Math.max(0, Math.min(12, Number(localStorage.getItem("vs-skin")) || 0)); } catch { return 0; } })();
  loadSkins().then(d => { skinList = d; });
  // ---- page bits ----
  const canvas = document.createElement("canvas"); canvas.className = "vs-canvas"; canvas.tabIndex = 0;
  const el = (cls, text = "") => h("div", { class: cls, text });
  const cross = el("vs-cross"), hitm = el("vs-hit"), vign = el("vs-vign"), arrow = el("vs-dmg"), scope = el("vs-scope");
  // top left: time and the player list
  const timer = el("px-time", "05:00"), list = el("px-list");
  // top middle: both team scores, your side marked, and the three points
  const blueN = h("b", { text: "0" }), redN = h("b", { text: "0" }), youTag = el("px-you", "YOU");
  const scores = h("div", { class: "px-scores" }, h("div", { class: "px-team blue" }, blueN), h("div", { class: "px-team red" }, redN));
  const ptsRow = h("div", { class: "px-pts" }, POINTS.map(p => h("span", { "data-pt": p.id, text: p.id })));
  const top = h("div", { class: "px-top" }, scores, youTag, ptsRow);
  // top right: the mode, coins and the kill feed
  const modeL = el("px-mode", "Team Domination on Voxel Town"), pingL = el("px-ping", ""), coinN = h("b", { text: "0" });
  const coins = h("div", { class: "px-coins" }, h("i", {}), coinN), feed = el("px-feed");
  // capture progress, ammo by the crosshair, health bottom right, chat bottom left
  const capT = h("b", { text: "" }), capFill = el("px-capfill"), capBox = h("div", { class: "px-cap" }, capT, h("div", { class: "px-capbar" }, capFill));
  const ammo = el("px-ammo", "30/30"), elim = el("px-elim"), toast = el("px-toast");
  const hpFill = el("px-hpfill"), hpNum = h("b", { text: "100" }), wname = el("px-wname");
  const slots = h("div", { class: "px-slots" }, WEAPON_LIST.map(w => h("span", { "data-w": w, text: `${WEAPONS[w].slot}` })));
  const hpBox = h("div", { class: "px-hp" }, wname, slots, h("div", { class: "px-hprow" }, h("i", {}), h("div", { class: "px-hpbar" }, hpFill), hpNum));
  const chatLog = el("px-chatlog"), chatIn = h("input", { class: "px-chatin", placeholder: "Enter message…", maxlength: "90", spellcheck: "false" });
  const chat = h("div", { class: "px-chat" }, chatLog, chatIn);
  const center = el("vs-center"), board = el("vs-board"), streak = el("px-streak"), voteBox = el("px-vote");
  const touch = h("div", { class: "vs-touch" + (touchy() ? " on" : "") });
  const hud = h("div", { class: "vs-hud px" }, vign, scope, cross, hitm, arrow, ammo,
    h("div", { class: "px-tl" }, h("small", { text: "Time Left:" }), timer, list), top,
    h("div", { class: "px-tr" }, modeL, pingL, coins, feed), capBox, streak, toast, elim, center, chat, hpBox, board, voteBox, touch);
  host.replaceChildren(canvas, hud);

  // ---- scene: a bright day over a blocky town ----
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(touchy() ? 1.5 : 2, window.devicePixelRatio || 1));
  const scene = new T.Scene(); scene.fog = new T.Fog(0xbfe6ff, 70, 190);
  const camera = new T.PerspectiveCamera(80, 16 / 9, 0.05, 400); camera.rotation.order = "YXZ"; scene.add(camera);
  const hemi = new T.HemisphereLight(0xdff2ff, 0x5a8a3a, 1.5); scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff4e0, 2.4); sun.position.set(SX * 0.85, 46, SZ * 0.15); sun.target.position.set(SX / 2, 0, SZ / 2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 140 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = 2.5; if (!touchy()) sun.shadow.mapSize.set(4096, 4096);
  scene.add(sun, sun.target);
  const gfx = makeGfx(renderer, scene, camera, { sky: LIGHT.town.dome, env: 0.95, expo: 1.55, sat: 1.12, shafts: 0.3, ao: { reach: 0.75, power: 1.45 }, lift: [0.008, 0.008, 0.02] }), motes = makeMotes(scene, { color: "#fff0c8", hot: 1.8, size: 0.035, count: 220, box: [26, 9, 26] });

  // ---- the three points ----
  const OWN = { 0: 0xffffff, 1: 0xff3b4e, "-1": 0x2f8cff };
  const makeMarks = (pts, grp) => pts.map(p => {
    const ring = new T.Mesh(new T.RingGeometry(CAP_R - 0.35, CAP_R, 48), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, p.y + 0.03, p.z);
    const fill = new T.Mesh(new T.CircleGeometry(CAP_R - 0.35, 48), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, side: T.DoubleSide, depthWrite: false }));
    fill.rotation.x = -Math.PI / 2; fill.position.set(p.x, p.y + 0.02, p.z);
    const beam = new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 9, 12, 1, true), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide }));
    beam.position.set(p.x, p.y + 4.5, p.z);
    const icons = Object.fromEntries(Object.entries({ 0: "#8a93a6", 1: TEAM.red, "-1": TEAM.blue }).map(([k, c]) => [k, letterTex(p.id, c)]));
    const icon = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.MeshBasicMaterial({ map: icons[0], transparent: true, depthTest: false, fog: false }));
    icon.renderOrder = 9; icon.position.set(p.x, p.y + 3.4, p.z);
    grp.add(ring, fill, beam, icon);
    return { ...p, ring, fill, beam, icon, icons, own: 0, cap: 0 };
  });

  // ---- the map: built when the server says which one this match is on ----
  let sea = null, mode = "dom";
  let mapId = null, mapName = MAPS.town.name, mapGroup = null, marks = [], clouds = [], spin = [], walls = [];

  // ---- breaking things: walls crumble into their pieces, players burst into blocks, everything tumbles and fades ----
  const debris = [];
  const setCells = (w, b) => { for (const [x, y, z] of breakCells(w)) world.grid[(y * SZ + z) * SX + x] = b; };
  function fling(mesh, v, life, spinRate = 6) { debris.push({ o: mesh, v, w: [(Math.random() - 0.5) * spinRate, (Math.random() - 0.5) * spinRate, (Math.random() - 0.5) * spinRate], life, max: life, s0: mesh.scale.clone(), bounced: 0 }); }
  const dustMat = new T.MeshStandardMaterial({ color: 0x9a8f80, roughness: 1, transparent: true });
  function puff(x, y, z, n, color, spread = 3) {
    for (let i = 0; i < n; i++) { const c = boxM(0.12 + Math.random() * 0.16, 0.12 + Math.random() * 0.16, 0.12 + Math.random() * 0.16, color ? flat(color, { transparent: true }) : dustMat.clone()); c.position.set(x + (Math.random() - 0.5) * 0.6, y + Math.random() * 0.6, z + (Math.random() - 0.5) * 0.6); scene.add(c); fling(c, [(Math.random() - 0.5) * spread, 1 + Math.random() * spread, (Math.random() - 0.5) * spread], 0.7 + Math.random() * 0.8, 10); }
  }
  let shakeT = 0;
  function breakWall(w, dir, animate) {
    if (w.down) return; w.down = true; setCells(w, B.AIR);
    if (!animate) { w.grp.visible = false; return; }
    w.grp.updateMatrixWorld(true);
    const mid = new T.Vector3(); w.grp.getWorldPosition(mid);
    const cx = w.axis === "x" ? w.x + w.len / 2 : w.x + 0.5, cz = w.axis === "x" ? w.z + 0.5 : w.z + w.len / 2;
    for (const part of w.parts) {
      // each piece leaves the wall where it was, then flies off along the shot that broke it
      const m = new T.Mesh(part.geometry, part.material), wp = new T.Vector3(), wq = new T.Quaternion(), ws = new T.Vector3();
      part.matrixWorld.decompose(wp, wq, ws); m.position.copy(wp); m.quaternion.copy(wq); m.scale.copy(ws); m.castShadow = true; m.userData.shared = true; scene.add(m);
      const out = [wp.x - cx, wp.z - cz], d = Math.hypot(...out) || 1, push = 3 + Math.random() * 3;
      fling(m, [(dir?.[0] ?? 0) * push + out[0] / d * 1.5, 2.5 + Math.random() * 3, (dir?.[1] ?? 0) * push + out[1] / d * 1.5], 3.8 + Math.random(), 3);
    }
    w.grp.visible = false;
    for (const [x, y, z] of breakCells(w)) if (Math.random() < 0.5) puff(x + 0.5, y, z + 0.5, 2);
    const near = Math.hypot(cx - me.x, cz - me.z); if (near < 14) shakeT = Math.max(shakeT, 0.35 * (1 - near / 14));
    sfx.crumble?.(near);
  }
  function raiseWall(w) {
    if (!w.down) return; w.down = false; w.frac = 1; setCells(w, B.RUIN);
    for (const p of w.parts) { p.position.copy(p.userData.home); p.rotation.set(0, 0, 0); }
    w.grp.visible = true; w.rise = 1;
  }
  // the server's list of damaged and fallen walls: catch up with anything missed (a late join, a dropped event)
  function syncWalls(wl, animate) {
    const st = new Map(wl);
    for (const w of walls) {
      const f = st.has(w.id) ? st.get(w.id) : 1;
      if (f === 0 && !w.down) breakWall(w, null, animate);
      else if (f > 0 && w.down) raiseWall(w);
      if (f > 0 && f < w.frac - 0.001) w.shake = 0.15; // it was just hit
      w.frac = f > 0 ? f : 0;
    }
  }
  async function setMap(id) {
    const def = MAPS[id] ?? MAPS.town; if (def.id === mapId) return; mapId = def.id;
    world = makeWorld(def.id); mapName = def.name;
    const grp = new T.Group(); let built = { clouds: [], spin: [], walls: [] };
    if (def.id === "city") { let data = null; try { data = await loadCity(); } catch { /* falls back below */ } if (destroyed || mapId !== def.id) return; if (data) built = cityScene(grp, data, def); else for (const m of arenaMeshes()) grp.add(m); }
    else if (def.id === "ruins") { let data = null; try { data = await loadRuins(); } catch { /* falls back below */ } if (destroyed || mapId !== def.id) return; if (data) built = ruinsScene(grp, data); else for (const m of arenaMeshes()) grp.add(m); }
    else if (def.place) {
      try { built = await placeScene(grp, def, arenaMeshes, world); } catch (e) { console.error(e); for (const m of arenaMeshes()) grp.add(m); } if (destroyed || mapId !== def.id) return;
      if (built.sea) { gfx.sky.set({ ...LIGHT[def.id].dome }); sea = makeWater(gfx.sky, { size: 420, deep: "#0a5a86", shallow: "#3fd0c4", scale: 0.4, foam: 0.35 }); sea.position.set(SX / 2, -0.12, SZ / 2); grp.add(sea); } else sea = null;
    } else { for (const m of arenaMeshes()) grp.add(m); built.clouds = scenery(grp); }
    if (mapGroup) { scene.remove(mapGroup); mapGroup.traverse(o => { if (o.isMesh && !o.userData.shared && !Object.values(voxGeos).includes(o.geometry)) o.geometry.dispose(); }); }
    mapGroup = grp; scene.add(grp); clouds = built.clouds; spin = built.spin; walls = built.walls ?? [];
    if (lastSnap?.wl) syncWalls(lastSnap.wl, false);
    const own = new Map(marks.map(k => [k.id, [k.own, k.cap]])); marks = makeMarks(def.points, grp); showMarks();
    for (const k of marks) { const [o, c] = own.get(k.id) ?? [0, 0]; paintMark(k, o); k.cap = c; }
    const L = LIGHT[def.id] ?? LIGHT.town;
    gfx.sky.set({ ...L.dome, sun: [L.sun[2] - SX / 2, L.sun[3], L.sun[4] - SZ / 2] }); { const q = gfx.sky.u.sunC.value; gfx.grade.shaftC.value.set(q.r, q.g, q.b); } scene.fog = new T.Fog(...L.fog); scene.environmentIntensity = L.env; motes.mesh.material.uniforms.col.value.set(L.motes ?? L.dome.sunColor).multiplyScalar(1.6);
    hemi.color.setHex(L.hemi[0]); hemi.groundColor.setHex(L.hemi[1]); hemi.intensity = L.hemi[2] * 0.62;
    sun.color.setHex(L.sun[0]); sun.intensity = L.sun[1] * 1.75; sun.position.set(L.sun[2], L.sun[3], L.sun[4]);
  }
  // the three points only matter in Domination
  function showMarks() { const on = mode === "dom"; for (const k of marks) for (const o of [k.ring, k.fill, k.beam, k.icon]) o.visible = on; ptsRow.hidden = !on; }
  function setMode(id) { if (!MODES[id] || id === mode) return; mode = id; showMarks(); hud.dataset.solo = MODES[id].solo ? "1" : ""; }
  const mustUse = () => gunFor(mode, myRow?.[16] ?? 0);
  function paintMark(k, own) { k.own = own; const c = OWN[own]; k.ring.material.color.setHex(c); k.fill.material.color.setHex(c); k.beam.material.color.setHex(c); k.icon.material.map = k.icons[own]; k.icon.material.needsUpdate = true; }

  // ---- me ----
  const me = { x: 28, y: 1, z: 28, vx: 0, vy: 0, vz: 0, ground: true, crouch: false, yaw: 0, pitch: 0, alive: false, hp: MAX_HP, weapon: "rifle", ammo: Object.fromEntries(WEAPON_LIST.map(w => [w, WEAPONS[w].mag])), reloadUntil: 0, nextShot: 0, aiming: false, bloom: 0, kick: 0, team: "blue", coins: 0 };
  const view = new T.Group(); camera.add(view);
  let guns = {};
  function arm(team) {
    for (const g of Object.values(guns)) view.remove(g);
    guns = Object.fromEntries(WEAPON_LIST.map(w => { const g = viewModel(w, team); g.visible = w === me.weapon; view.add(g); return [w, g]; }));
  }
  arm("blue");
  const muzzle = new T.PointLight(0xffd27a, 0, 6); camera.add(muzzle); muzzle.position.set(0.3, -0.18, -1);

  // ---- everyone else ----
  const people = new Map(); // id -> { g, tag, buf: [[t, x, y, z, yaw, pitch, alive, crouch, weapon, hp]] }
  let roster = new Map(), myId = null;
  const name = id => roster.get(id)?.name ?? "Player";
  const teamOf = id => (lastSnap?.pl.find(r => r[0] === id)?.[13] ? "red" : roster.get(id)?.team === "red" ? "red" : "blue");
  function drawTag(p, hpv) {
    const c = p.tagC, x = c.getContext("2d"), foe = p.team !== me.team, col = foe ? TEAM.red : TEAM.blue;
    x.clearRect(0, 0, c.width, c.height);
    x.font = "800 30px Inter, Arial, sans-serif"; x.textAlign = "center"; x.lineWidth = 6; x.strokeStyle = "#000c"; x.strokeText(name(p.id).slice(0, 16), 128, 34); x.fillStyle = col; x.fillText(name(p.id).slice(0, 16), 128, 34);
    x.fillStyle = "#000b"; x.fillRect(48, 46, 160, 14); x.fillStyle = foe ? "#ff4d5e" : "#3ddc57"; x.fillRect(50, 48, 156 * Math.max(0, hpv) / MAX_HP, 10);
    p.tagT.needsUpdate = true; p.tagHp = hpv;
  }
  function person(id, team, look = 0) {
    let p = people.get(id);
    if (look && !skinList) look = 0; // the skins are still loading: classic for now, the real look once they're in
    if (p && (p.team !== team || p.look !== look)) { scene.remove(p.g, p.tag); people.delete(id); p = null; } // switched sides or looks: redress them
    if (p) return p;
    const g = avatar(team, seedOf(id), look); scene.add(g);
    const tagC = document.createElement("canvas"); tagC.width = 256; tagC.height = 64;
    const tagT = new T.CanvasTexture(tagC); tagT.colorSpace = T.SRGBColorSpace;
    const tag = new T.Mesh(new T.PlaneGeometry(1.5, 0.375), new T.MeshBasicMaterial({ map: tagT, transparent: true, depthTest: team === me.team ? false : true, fog: false }));
    tag.renderOrder = 10; scene.add(tag);
    p = { id, g, tag, tagC, tagT, team, look, buf: [], tagHp: -1 }; people.set(id, p); drawTag(p, MAX_HP); return p;
  }

  // ---- effects: tracers, sparks, block chips ----
  const fx = [];
  function tracer(o, d, len, color = 0xfff1b8) {
    const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(...o), new T.Vector3(o[0] + d[0] * len, o[1] + d[1] * len, o[2] + d[2] * len)]);
    const line = new T.Line(geo, new T.LineBasicMaterial({ color, transparent: true, opacity: 0.9 })); scene.add(line); fx.push({ o: line, life: 0.08, max: 0.08 });
    const end = [o[0] + d[0] * len, o[1] + d[1] * len, o[2] + d[2] * len];
    if (len < 150) for (let i = 0; i < 6; i++) { const s = boxM(0.07, 0.07, 0.07, new T.MeshBasicMaterial({ color: i % 2 ? 0xffe08a : 0x9a8a78, transparent: true })); s.position.set(...end); s.userData.v = [(Math.random() - 0.5) * 4, Math.random() * 3.5, (Math.random() - 0.5) * 4]; scene.add(s); fx.push({ o: s, life: 0.4, max: 0.4, spark: true }); }
  }

  // ---- connection ----
  let ws = null, offset = 0, lastSnap = null, ended = null, myRow = null;
  const wsUrl = () => `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${location.pathname.replace(/[^/]*$/, "")}ws?m=${encodeURIComponent(match)}&t=${encodeURIComponent(token())}`;
  let tries = 0, rtt = 80;
  function connect() {
    try { ws = new WebSocket(wsUrl()); } catch { return; }
    ws.onopen = () => { tries = 0; if (myLook) ws.send(JSON.stringify({ t: "look", v: myLook })); };
    ws.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } onMsg(d); };
    ws.onclose = () => { if (!ended && !destroyed && tries++ < 8) setTimeout(connect, 600 * tries); };
  }
  const send = d => { if (ws?.readyState === 1) ws.send(JSON.stringify(d)); };
  const pinger = setInterval(() => send({ t: "ping", c: performance.now() }), 2000);
  function onMsg(d) {
    if (d.t === "hello" || d.you) {
      myId = d.you; roster = new Map((d.roster ?? []).map(r => [r.id, r]));
      for (const [id, p] of people) if (id === myId) { scene.remove(p.g, p.tag); people.delete(id); } // never draw yourself
      for (const p of people.values()) drawTag(p, p.tagHp);
      if (d.mode) setMode(d.mode);
      if (d.team && !MODES[mode].solo && d.team !== me.team) { me.team = d.team; arm(me.team); }
      youTag.className = "px-you " + me.team; hud.dataset.team = me.team;
    }
    if (d.t === "pong") { rtt = performance.now() - d.c; send({ t: "rtt", v: rtt }); pingL.textContent = `${Math.round(rtt)} ms`; return; }
    if (d.t === "fix") { [me.x, me.y, me.z] = d.p; me.vx = me.vy = me.vz = 0; return; }
    if (d.t === "end") { ended = d; if (document.pointerLockElement === canvas) document.exitPointerLock?.(); showBoard(true); return; }
    if (d.t !== "s" && d.t !== "hello") return;
    if (d.map && d.map !== mapId) setMap(d.map);
    if (d.wl && walls.length) queueMicrotask(() => syncWalls(d.wl, false)); // after this update's events, which animate
    offset = d.now - Date.now(); lastSnap = d; if (d.mode) setMode(d.mode);
    if (MODES[mode].solo) for (const r of d.pl) r[13] = r[0] === myId ? 0 : 1; // no teams: you're blue, everybody else is red
    for (const r of d.pl) {
      if (r[0] === myId) continue;
      if (!roster.has(r[0])) roster.set(r[0], { id: r[0], name: "Player", team: r[13] ? "red" : "blue" });
      const p = person(r[0], r[13] ? "red" : "blue", r[15] ?? 0); p.buf.push([d.now, r[1], r[2], r[3], r[4], r[5], r[6], r[9], r[8], r[7]]); if (p.buf.length > 30) p.buf.shift();
    }
    for (const ev of d.ev ?? []) event(ev); // first, so a death screen already knows who did it
    if (d.me) {
      const was = me.alive; me.hp = d.me.hp; me.alive = d.me.alive; me.respawnAt = d.me.respawnAt;
      // ammo is counted here as you shoot; the server can only ever lower it (a shot it refused), never top it up mid-magazine
      if (!me.reloadUntil) for (const w of WEAPON_LIST) me.ammo[w] = Math.min(me.ammo[w], d.me.ammo[w]);
      if (was && !me.alive) died();
    }
    myRow = d.pl.find(r => r[0] === myId);
    if (myRow) { const t = myRow[13] ? "red" : "blue"; if (t !== me.team) { me.team = t; arm(t); youTag.className = "px-you " + t; hud.dataset.team = t; } me.coins = myRow[14] ?? me.coins; }
    if (d.pts) for (const [id, own, cap] of d.pts) { const k = marks.find(x => x.id === id); if (!k) continue; if (k.own !== own) paintMark(k, own); k.cap = cap; }
  }
  let killer = null;
  function event(ev) {
    if (ev.e === "gun" && ev.id === myId) { me.weapon = ev.w; me.reloadUntil = 0; me.ammo[ev.w] = WEAPONS[ev.w].mag; me.aiming = false; me.swapAt = performance.now(); toastSay(WEAPONS[ev.w].name, "good"); }
    if (ev.e === "spawn" && ev.id === myId) { [me.x, me.y, me.z] = ev.p; me.vx = me.vy = me.vz = 0; me.yaw = Math.atan2(me.x - 28, me.z - 28); me.pitch = 0; me.alive = true; { const w = mustUse(); if (w) me.weapon = w; } me.ammo = Object.fromEntries(WEAPON_LIST.map(w => [w, WEAPONS[w].mag])); me.reloadUntil = 0; center.textContent = ""; killer = null; }
    if (ev.e === "shot" && ev.id !== myId) { if (ev.w !== "blade") tracer(ev.o, ev.d, ev.len, 0xfff1b8); const far = Math.hypot(ev.o[0] - me.x, ev.o[2] - me.z); sfx.shot(ev.w, far); }
    if (ev.e === "hit") {
      if (ev.by === myId) { sfx.hit(ev.head); flashHit(ev.hp <= 0, ev.head); popDamage(ev.dmg, ev.head, ev.to); }
      const hp = people.get(ev.to); if (hp) { hp.flashT = 0.12; hp.hitT = 0.4; }
      if (ev.to === myId) { sfx.hurt(); hurtFrom(ev.from); }
    }
    if (ev.e === "kill") {
      addFeed(ev);
      { const v = people.get(ev.to); if (v && ev.to !== myId) { v.dieAt = performance.now(); v.burst = false; } else burst(ev.to); }
      if (ev.by === myId) { sfx.kill(); elimSay(name(ev.to), ev.head); if (ev.streak >= 3) streakSay(ev.streak); }
      if (ev.to === myId) killer = ev.by;
    }
    if (ev.e === "cap") { const ours = ev.team === me.team; toastSay(`${ours ? "Your team" : "Enemy team"} captured ${ev.pt}`, ours ? "good" : "bad"); sfx.kill(); }
    if (ev.e === "chat") addChat(ev.id, ev.text);
    if (ev.e === "wall") { const w = walls.find(x => x.id === ev.id); if (w) breakWall(w, ev.d, true); }
    if (ev.e === "wallup") { const w = walls.find(x => x.id === ev.id); if (w) raiseWall(w); }
  }

  // ---- input ----
  const keys = new Set(); let firing = false, locked = false, typing = false;
  const menu = useMenu({ id: "fps", name: "Voxel Strike", look: true, fov: 80, fovLive: true, renderer, scene, camera, noShadows: touchy(),
    actions: [{ id: "fwd", label: "Move forward", key: "w" }, { id: "back", label: "Move back", key: "s" }, { id: "left", label: "Move left", key: "a" }, { id: "right", label: "Move right", key: "d" },
      { id: "jump", label: "Jump", key: " " }, { id: "run", label: "Sprint", key: "shift" }, { id: "crouch", label: "Crouch", key: "c" }, { id: "reload", label: "Reload", key: "r" },
      { id: "swap", label: "Next weapon", key: "q" }, { id: "board", label: "Scoreboard", key: "tab" }, { id: "chat", label: "Chat", key: "enter" }],
    mouse: [["mouse_left", "Shoot"], ["mouse_right", "Aim down sights"], ["mouse_scroll", "Change weapon"], ["mouse_xy", "Look around"]],
    onOpen: () => { firing = false; me.aiming = false; keys.clear(); },
    resume: () => { if (!touchy() && !ended) canvas.requestPointerLock?.()?.catch?.(() => {}); } });
  const lookSens = () => menu.sens(me.aiming ? 0.0022 / WEAPONS[me.weapon].zoom : 0.0022);
  canvas.addEventListener("click", () => { sfx.unlock(); if (!touchy() && !locked && !ended && !lastSnap?.vote) canvas.requestPointerLock?.()?.catch?.(() => {}); });
  document.addEventListener("pointerlockchange", onLock);
  function onLock() {
    locked = document.pointerLockElement === canvas;
    if (!locked) { firing = false; me.aiming = false; keys.clear(); if (me.alive && !ended && !touchy() && !typing) { center.textContent = "Click to play"; if (!menu.isOpen && !lastSnap?.vote) menu.open(); } }
    else if (center.textContent === "Click to play") center.textContent = "";
  }
  const onMove = e => { if (!locked || !me.alive) return; me.yaw -= e.movementX * lookSens(); me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch - e.movementY * lookSens() * menu.invY())); };
  const onDown = e => { if (!locked) return; if (e.button === 0) { firing = true; shoot(true); } if (e.button === 2) me.aiming = true; };
  const onUp = e => { if (e.button === 0) firing = false; if (e.button === 2) me.aiming = false; };
  // chat: Enter opens the box, Enter again sends, Escape drops it
  function openChat() { typing = true; keys.clear(); firing = false; chat.classList.add("on"); if (document.pointerLockElement === canvas) document.exitPointerLock?.(); chatIn.focus(); }
  function closeChat(sendIt) {
    const text = chatIn.value.trim(); if (sendIt && text) send({ t: "chat", text: text.slice(0, 90) });
    chatIn.value = ""; chatIn.blur(); typing = false; chat.classList.remove("on");
    if (!touchy() && !ended) canvas.requestPointerLock?.()?.catch?.(() => {});
  }
  chatIn.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); closeChat(true); } if (e.key === "Escape") { e.preventDefault(); closeChat(false); } });
  chatIn.addEventListener("blur", () => { if (typing) { typing = false; chat.classList.remove("on"); } });
  const kd = e => {
    if (/input|textarea|select/i.test(e.target?.tagName ?? "")) return;
    const k = e.key.toLowerCase();
    if (k === "enter") { e.preventDefault(); openChat(); return; }
    keys.add(k);
    if (/^[1-9]$/.test(k)) swap(WEAPON_LIST[Number(k) - 1]);
    if (k === "q") swap(WEAPON_LIST[(WEAPON_LIST.indexOf(me.weapon) + 1) % WEAPON_LIST.length]);
    if (k === "r") reload();
    if (k === "tab") { e.preventDefault(); showBoard(true); }
    if (k === " ") e.preventDefault();
  };
  const ku = e => { const k = e.key.toLowerCase(); keys.delete(k); if (k === "tab" && !ended) showBoard(false); };
  const wheel = e => { if (!locked) return; swap(WEAPON_LIST[(WEAPON_LIST.indexOf(me.weapon) + (e.deltaY > 0 ? 1 : WEAPON_LIST.length - 1)) % WEAPON_LIST.length]); };
  document.addEventListener("mousemove", onMove); canvas.addEventListener("mousedown", onDown); window.addEventListener("mouseup", onUp);
  canvas.addEventListener("contextmenu", e => e.preventDefault()); window.addEventListener("keydown", kd); window.addEventListener("keyup", ku); canvas.addEventListener("wheel", wheel, { passive: true });

  // touch: left half moves (virtual stick), right half looks; buttons for fire, jump, scope, swap, reload, chat
  const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, look = { id: null, x: 0, y: 0 };
  if (touchy()) {
    const btn = (cls, text, down, up) => { const b = h("button", { class: "vs-tb " + cls, text }); b.addEventListener("touchstart", e => { e.preventDefault(); e.stopPropagation(); sfx.unlock(); down(); }, { passive: false }); if (up) b.addEventListener("touchend", e => { e.preventDefault(); up(); }); return b; };
    touch.append(h("div", { class: "vs-stick" }, h("i", {})),
      btn("fire", "🔫", () => { firing = true; shoot(true); }, () => { firing = false; }), btn("jump", "⤒", () => jump()), btn("aim", "◎", () => { me.aiming = !me.aiming; }),
      btn("swap", "⇄", () => swap(WEAPON_LIST[(WEAPON_LIST.indexOf(me.weapon) + 1) % WEAPON_LIST.length])), btn("reload", "↻", () => reload()), btn("talk", "💬", () => openChat()));
    canvas.addEventListener("touchstart", e => { sfx.unlock(); for (const t of e.changedTouches) { if (t.clientX < innerWidth / 2 && stick.id === null) Object.assign(stick, { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 }); else if (look.id === null) Object.assign(look, { id: t.identifier, x: t.clientX, y: t.clientY }); } }, { passive: true });
    canvas.addEventListener("touchmove", e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { stick.dx = Math.max(-1, Math.min(1, (t.clientX - stick.x) / 50)); stick.dy = Math.max(-1, Math.min(1, (t.clientY - stick.y) / 50)); } if (t.identifier === look.id) { const s = menu.sens(me.aiming ? 0.005 / WEAPONS[me.weapon].zoom : 0.005); me.yaw -= (t.clientX - look.x) * s; me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch - (t.clientY - look.y) * s * menu.invY())); look.x = t.clientX; look.y = t.clientY; } } }, { passive: true });
    canvas.addEventListener("touchend", e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) Object.assign(stick, { id: null, dx: 0, dy: 0 }); if (t.identifier === look.id) look.id = null; } });
  }

  function jump() { if (me.alive && me.ground) { me.vy = P.jump; me.ground = false; } }
  function swap(w) { const only = mustUse(); if (only) w = only; if (!w || w === me.weapon || !me.alive) return; me.weapon = w; me.reloadUntil = 0; me.nextShot = Math.max(me.nextShot, Date.now() + offset + 220); me.aiming = me.aiming && touchy(); me.swapAt = performance.now(); }
  function reload() { const W = WEAPONS[me.weapon]; if (!me.alive || me.reloadUntil || me.ammo[me.weapon] >= W.mag) return; me.reloadUntil = Date.now() + offset + W.reload; me.reloadW = me.weapon; send({ t: "reload", w: me.weapon }); sfx.reload(); }
  function shoot(click) {
    const now = Date.now() + offset, W = WEAPONS[me.weapon];
    if (!me.alive || !lastSnap || now < lastSnap.start || ended || typing) return;
    if (!W.auto && !click) return;
    if (now < me.nextShot || (me.reloadUntil && now < me.reloadUntil)) return;
    if (me.ammo[me.weapon] <= 0) { sfx.empty(); reload(); return; }
    me.nextShot = now + 60_000 / W.rpm; me.ammo[me.weapon]--;
    const moving = Math.hypot(me.vx, me.vz) > 1, spread = (me.aiming ? W.aim : W.spread) * (moving ? 1.6 : 1) * (me.ground ? 1 : 2) + me.bloom;
    const dirs = Array.from({ length: W.pellets }, () => dirFrom(me.yaw + (Math.random() - 0.5) * 2 * spread, me.pitch + (Math.random() - 0.5) * 2 * spread));
    send({ t: "fire", w: me.weapon, dirs: dirs.map(d => d.map(v => +v.toFixed(4))) });
    const eye = [me.x, me.y + (me.crouch ? P.eyec : P.eye), me.z];
    // tracers start at the barrel, a little right and down (a blade just swings)
    if (W.melee) me.swing = 0.28;
    else for (const d of dirs) { const r = world.ray(eye[0], eye[1], eye[2], d[0], d[1], d[2], 160); const o = [eye[0] + d[0] * 0.9 + Math.cos(me.yaw) * 0.22, eye[1] - 0.16 + d[1] * 0.9, eye[2] + d[2] * 0.9 - Math.sin(me.yaw) * 0.22]; tracer(o, d, Math.max(0, r.t - 0.9)); }
    me.bloom = Math.min(0.05, me.bloom + W.bloom); me.kick = Math.min(1, me.kick + 0.55);
    me.pitch = Math.min(1.5, me.pitch + W.recoil * (me.aiming ? 0.5 : 1)); me.yaw += (Math.random() - 0.5) * W.recoil * 0.4;
    sfx.shot(me.weapon); if (!W.melee) { muzzle.intensity = 6; const fl = guns[me.weapon].userData.flash; fl.material.opacity = 1; fl.rotation.z = Math.random() * 3; }
    if (me.ammo[me.weapon] === 0) setTimeout(reload, 220);
  }

  // ---- HUD helpers ----
  let hitT = 0, dmgT = 0, elimT = 0, streakT = 0, toastT = 0, listAt = 0;
  const v3 = new T.Vector3();
  function flashHit(kill, head) { hitm.className = "vs-hit on" + (kill ? " kill" : head ? " head" : ""); hitT = 0.18; }
  // big yellow numbers that pop off whoever you hit
  function popDamage(dmg, head, to) {
    const n = h("div", { class: "px-dmg" + (head ? " head" : ""), text: String(Math.round(dmg)) });
    const p = people.get(to); let x = 50 + (Math.random() - 0.5) * 8, y = 42;
    if (p?.g.visible) { v3.set(p.g.position.x, p.g.position.y + 1.9, p.g.position.z).project(camera); if (v3.z < 1) { x = (v3.x * 0.5 + 0.5) * 100 + (Math.random() - 0.5) * 4; y = (-v3.y * 0.5 + 0.5) * 100; } }
    n.style.setProperty("left", `${x}%`); n.style.setProperty("top", `${y}%`); hud.append(n); setTimeout(() => n.remove(), 800);
  }
  // the red arrow points at whoever hit you: 0 is straight ahead, turning clockwise toward your right
  function hurtFrom(from) { dmgT = 1; if (!from) return; const vx = from[0] - me.x, vz = from[1] - me.z, fwd = vx * -Math.sin(me.yaw) + vz * -Math.cos(me.yaw), right = vx * Math.cos(me.yaw) + vz * -Math.sin(me.yaw); arrow.style.setProperty("transform", `translate(-50%,-50%) rotate(${Math.atan2(right, fwd)}rad)`); arrow.className = "vs-dmg on"; }
  function elimSay(who, head) { elim.replaceChildren(h("span", { text: head ? "Headshot " : "Eliminated " }), h("b", { text: who }), h("em", { text: head ? " +15" : " +10" })); elim.className = "px-elim on"; elimT = 2; }
  function streakSay(n) { streak.textContent = n >= 10 ? `Unstoppable! ×${n}` : n >= 7 ? `Rampage! ×${n}` : n >= 5 ? `On fire! ×${n}` : `Killing spree! ×${n}`; streak.className = "px-streak on"; streakT = 2; }
  function toastSay(text, kind) { toast.textContent = text; toast.className = "px-toast on " + kind; toastT = 2.4; }
  function addFeed(ev) {
    const tb = teamOf(ev.by), tt = teamOf(ev.to);
    const row = h("div", { class: "px-feedrow" + (ev.by === myId || ev.to === myId ? " me" : "") }, h("b", { class: tb, text: ev.by === myId ? "You" : name(ev.by) }), h("span", { class: "px-gunic", "data-w": ev.w ?? "rifle", text: ev.head ? "✜" : "" }), h("b", { class: tt, text: ev.to === myId ? "You" : name(ev.to) }));
    feed.append(row); while (feed.children.length > 5) feed.firstChild.remove(); setTimeout(() => row.remove(), 6000);
  }
  function addChat(id, text) {
    const row = h("div", { class: "px-line" }, h("b", { class: teamOf(id), text: `${id === myId ? "You" : name(id)}: ` }), h("span", { text }));
    chatLog.append(row); while (chatLog.children.length > 6) chatLog.firstChild.remove(); setTimeout(() => row.classList.add("old"), 9000);
  }
  // someone eliminated breaks into blocks of their skin, shirt and trousers
  function burst(id) {
    const p = people.get(id), at = p ? p.g.position : id === myId ? new T.Vector3(me.x, me.y, me.z) : null; if (!at) return;
    const team = p ? p.team : me.team, cols = [0xf1c27d, TEAM[team] === TEAM.red ? 0xff3b4e : 0x2f8cff, 0x2b3550];
    for (let i = 0; i < 18; i++) { const sz = 0.14 + Math.random() * 0.14, c = boxM(sz, sz, sz, flat(cols[i % 3], { transparent: true })); c.position.set(at.x + (Math.random() - 0.5) * 0.5, at.y + 0.3 + Math.random() * 1.5, at.z + (Math.random() - 0.5) * 0.5); scene.add(c); fling(c, [(Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6], 1.4 + Math.random() * 0.6, 12); }
    if (p) p.g.visible = false;
  }
  function died() { center.replaceChildren(h("b", { text: killer ? `Eliminated by ${name(killer)}` : "Eliminated" }), h("span", { id: "vs-resp", text: "" })); firing = false; me.aiming = false; }
  function drawList() {
    if (!lastSnap) return;
    const rows = lastSnap.pl.slice().sort((a, b) => (b[14] ?? 0) - (a[14] ?? 0) || b[10] - a[10]).slice(0, 10);
    list.replaceChildren(...rows.map(r => h("div", { class: "px-lrow" + (r[0] === myId ? " me" : "") }, h("b", { class: r[13] ? "red" : "blue", text: name(r[0]) + (r[0] === myId ? " (You)" : "") }), h("span", { text: String((r[14] ?? 0) * 10) }))));
  }
  function showBoard(on) {
    board.className = "vs-board px-board" + (on ? " on" : "");
    if (!on || !lastSnap) return;
    if (MODES[mode].solo) { // one list, best first
      const rows = (ended ? ended.ranked.map(r => [r.id, r.mark ?? r.kills, r.kills, r.deaths]) : lastSnap.pl.map(r => [r[0], r[16] ?? r[10], r[10], r[11]])).sort((a, b) => b[1] - a[1] || a[3] - b[3]), at = rows.findIndex(r => r[0] === myId) + 1;
      board.replaceChildren(h("h3", { class: ended ? (at === 1 ? "win" : "lose") : "", text: !ended ? "Scoreboard" : at === 1 ? "You won!" : `${name(ended.winner)} won. You came ${["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"][at - 1] ?? "last"}` }),
        h("div", { class: "px-sides solo" }, h("div", { class: "px-side blue" }, ...rows.map(([id, m, k, d]) => h("div", { class: "vs-row" + (id === myId ? " me" : "") }, h("b", { text: name(id) }), h("span", { text: mode === "gun" ? `${m} of ${lastSnap.goal}` : `${k} K` }), h("span", { text: `${d} D` }))))),
        h("p", { text: ended ? "Back to the Arcade in a moment…" : `${MODES[mode].help} First to ${lastSnap.goal} wins.` })); return;
    }
    const sc = ended?.score ?? lastSnap.score ?? { blue: 0, red: 0 };
    const side = t => {
      const rows = ended ? ended.ranked.filter(r => (r.team ?? teamOf(r.id)) === t).map(r => [r.id, r.kills, r.deaths]) : lastSnap.pl.filter(r => (r[13] ? "red" : "blue") === t).map(r => [r.id, r[10], r[11]]);
      rows.sort((a, b) => b[1] - a[1] || a[2] - b[2]);
      return h("div", { class: "px-side " + t }, h("h4", { text: `${t === "blue" ? "Blue" : "Red"} · ${sc[t] ?? 0}` }), ...rows.map(([id, k, d]) => h("div", { class: "vs-row" + (id === myId ? " me" : "") }, h("b", { text: name(id) }), h("span", { text: `${k} K` }), h("span", { text: `${d} D` }))));
    };
    const won = ended?.winner, title = !ended ? "Scoreboard" : !won ? "It's a draw" : won === me.team ? "Victory!" : "Defeat";
    board.replaceChildren(h("h3", { class: ended ? (won === me.team ? "win" : won ? "lose" : "") : "", text: title }), h("div", { class: "px-sides" }, side("blue"), side("red")),
      ended ? h("p", { text: "Back to the Arcade in a moment…" }) : h("p", { text: `${MODES[mode].help} First to ${lastSnap.goal ?? 400} wins.` }));
  }

  // ---- the map vote at the start of a match ----
  let myVote = null, myMode = null, voteKey = "";
  const revote = () => { voteKey = ""; drawVote(lastSnap?.vote, Date.now() + offset); };
  function drawVote(v, now) {
    if (!v) { if (voteBox.className.includes("on")) voteBox.className = "px-vote"; return; }
    const counts = Object.fromEntries(v.maps), left = Math.max(0, Math.ceil((v.end - now) / 1000)), key = JSON.stringify([v.maps, v.modes, myVote, myMode, left]), modeCounts = Object.fromEntries(v.modes ?? []);
    voteBox.className = "px-vote on"; if (key === voteKey) return; voteKey = key;
    voteBox.replaceChildren(h("h3", { text: "Pick a map and a mode" }), h("p", { text: `Starting in ${left}s. The most votes win.` }),
      h("div", { class: "px-modes" }, Object.keys(modeCounts).map(id => { const b = h("button", { class: "px-modeb" + (myMode === id ? " on" : ""), type: "button" }, h("b", { text: MODES[id].short }), h("span", { text: MODES[id].blurb }), modeCounts[id] ? h("em", { text: String(modeCounts[id]) }) : null); b.addEventListener("click", e => { e.stopPropagation(); myMode = id; send({ t: "mode", mode: id }); revote(); }); return b; })),
      h("div", { class: "px-cards" }, v.maps.map(([id]) => {
        const card = h("button", { class: `px-card ${id}${myVote === id ? " on" : ""}`, type: "button" }, h("i", {}), h("b", { text: MAPS[id].name }), h("span", { text: MAP_BLURB[id] ?? "" }), h("em", { text: `${counts[id]} vote${counts[id] === 1 ? "" : "s"}` }));
        card.addEventListener("click", e => { e.stopPropagation(); myVote = id; send({ t: "vote", map: id }); voteKey = ""; drawVote(lastSnap?.vote, Date.now() + offset); });
        return card;
      })),
      h("h4", { text: "Your look" }),
      h("div", { class: "px-looks" }, ["Classic", ...SKIN_NAMES].map((n, i) => {
        const b = h("button", { class: "px-look" + (myLook === i ? " on" : ""), type: "button", text: n });
        b.addEventListener("click", e => { e.stopPropagation(); myLook = i; try { localStorage.setItem("vs-skin", String(i)); } catch { /* fine */ } send({ t: "look", v: i }); voteKey = ""; drawVote(lastSnap?.vote, Date.now() + offset); });
        return b;
      })));
  }

  // ---- the loop ----
  function size() { const w = canvas.clientWidth || 800, hh = canvas.clientHeight || 450; renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(size); ro.observe(canvas); size();
  let last = performance.now(), raf = 0, sendAt = 0, stepAt = 0, destroyed = false, gone = 0;
  const lerpAng = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  function frame(nowP) {
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) { if (++gone > 30) api.destroy(); return; } gone = 0;
    const dt = Math.min(0.05, (nowP - last) / 1000); last = nowP;
    const now = Date.now() + offset, started = lastSnap && now >= lastSnap.start;
    // countdown, clock and scores
    drawVote(lastSnap?.vote, now);
    if (lastSnap?.vote) { center.className = "vs-center"; center.textContent = ""; }
    else if (lastSnap && !started && !ended) { center.className = "vs-center count"; center.textContent = String(Math.ceil((lastSnap.start - now) / 1000)); }
    else if (center.classList.contains("count")) { center.className = "vs-center"; center.textContent = locked || touchy() ? "" : "Click to play"; }
    if (lastSnap) {
      timer.textContent = clockText(Math.max(0, lastSnap.endAt - now));
      const sc = MODES[mode].solo ? { blue: myRow?.[16] ?? 0, red: Math.max(0, ...lastSnap.pl.filter(r => r[0] !== myId).map(r => r[16] ?? 0)) } : lastSnap.score ?? { blue: 0, red: 0 }; blueN.textContent = String(sc.blue); redN.textContent = String(sc.red);
      modeL.textContent = `${MODES[mode].name} on ${mapName} (${lastSnap.pl.length}/8)`;
      if (nowP > listAt) { listAt = nowP + 300; drawList(); }
    }
    coinN.textContent = String(me.coins);
    for (const k of marks) { const s = ptsRow.querySelector(`[data-pt="${k.id}"]`); if (s) { s.className = k.own === 1 ? "red" : k.own === -1 ? "blue" : ""; s.style.setProperty("--cap", String(Math.abs(k.cap))); s.dataset.lean = k.cap > 0 ? "red" : k.cap < 0 ? "blue" : ""; } }
    if (!me.alive && me.respawnAt) { const r = document.getElementById("vs-resp"); if (r) r.textContent = `Respawning in ${Math.max(0, Math.ceil((me.respawnAt - now) / 1000))}`; }
    // standing on a point: show how far along it is, from your side
    const on = me.alive && mode === "dom" ? marks.find(k => Math.hypot(me.x - k.x, me.z - k.z) < CAP_R && Math.abs(me.y - k.y) < 3) : null;
    if (on) {
      const mine = me.team === "red" ? 1 : -1, prog = Math.max(0, Math.min(1, (on.cap * mine + 1) / 2)), owned = on.own === mine;
      const foeHere = [...people.values()].some(p => p.team !== me.team && p.g.visible && Math.hypot(p.g.position.x - on.x, p.g.position.z - on.z) < CAP_R);
      capT.textContent = foeHere ? `${on.id} is contested` : owned ? `Defending ${on.id}` : `Capturing ${on.id}`;
      capFill.style.setProperty("width", `${(owned ? 1 : prog) * 100}%`); capBox.className = "px-cap on " + me.team + (foeHere ? " fight" : "");
    } else capBox.className = "px-cap";
    // movement
    if (me.alive && started && !ended && !typing) {
      const fwd = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - stick.dy, side = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0) + stick.dx;
      me.crouch = keys.has("control") || keys.has("c") ? true : me.crouch && world.blocked(me.x, me.y, me.z, P.h);
      const run = keys.has("shift") && fwd > 0 && !me.aiming && !firing, speed = me.crouch ? P.crouch : me.aiming ? P.walk * 0.65 : run ? P.run : P.walk;
      const len = Math.hypot(fwd, side) || 1, mx = (-Math.sin(me.yaw) * fwd + Math.cos(me.yaw) * side) / len, mz = (-Math.cos(me.yaw) * fwd - Math.sin(me.yaw) * side) / len;
      const acc = me.ground ? 16 : 4, k = Math.min(1, acc * dt);
      me.vx += (mx * speed * Math.min(1, Math.hypot(fwd, side)) - me.vx) * k; me.vz += (mz * speed * Math.min(1, Math.hypot(fwd, side)) - me.vz) * k;
      if (keys.has(" ")) jump();
      world.move(me, dt);
      if (me.ground && Math.hypot(me.vx, me.vz) > 3 && nowP > stepAt) { sfx.step(); stepAt = nowP + (run ? 260 : 340); }
      if (firing) shoot(false);
    } else if (me.alive && started && !ended) { me.vx *= 0.8; me.vz *= 0.8; world.move(me, dt); }
    if (sea?.material.uniforms.time) sea.material.uniforms.time.value = nowP / 1000 % 1000; if (MAPS[mapId]?.place) tickPlace(nowP / 1000 % 1000);
    if (me.reloadUntil && now >= me.reloadUntil) { me.ammo[me.reloadW] = WEAPONS[me.reloadW].mag; me.reloadUntil = 0; }
    if (me.alive && started && !ended && nowP > sendAt) { sendAt = nowP + 1000 / 30; send({ t: "in", p: [+me.x.toFixed(3), +me.y.toFixed(3), +me.z.toFixed(3)], yaw: +me.yaw.toFixed(4), pitch: +me.pitch.toFixed(4), c: me.crouch ? 1 : 0, w: me.weapon }); }
    me.bloom = Math.max(0, me.bloom - dt * 0.06); me.kick = Math.max(0, me.kick - dt * 6);
    // camera
    const eyeH = me.crouch ? P.eyec : P.eye;
    camera.position.set(me.x, me.y + (me.alive ? eyeH : 2.6), me.z);
    camera.rotation.set(me.pitch, me.yaw, 0);
    const W = WEAPONS[me.weapon], zoom = me.aiming && me.alive ? W.zoom : 1;
    const fov = menu.fov(80) / zoom; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 14); camera.updateProjectionMatrix(); }
    scope.className = "vs-scope" + (me.aiming && me.weapon === "sniper" && camera.fov < 30 ? " on" : "");
    // the gun in your hands: bob, sway, kick, reload dip
    const moving = Math.hypot(me.vx, me.vz), bob = me.ground ? Math.sin(nowP / 105) * Math.min(1, moving / 5) : 0;
    for (const w of WEAPON_LIST) guns[w].visible = w === me.weapon && me.alive && !(scope.className.includes("on"));
    const g = guns[me.weapon], ads = me.aiming ? 1 : 0, rel = me.reloadUntil && now < me.reloadUntil ? Math.sin(Math.min(1, 1 - (me.reloadUntil - now) / W.reload) * Math.PI) : 0;
    const sw = me.swapAt ? Math.max(0, 1 - (nowP - me.swapAt) / 220) : 0;
    g.position.set(0.3 * (1 - ads) + bob * 0.02, -0.26 + ads * 0.1 - Math.abs(bob) * 0.016 - rel * 0.25 - sw * 0.35 - (me.ground ? 0 : 0.02), -0.5 + me.kick * 0.09);
    g.rotation.set(me.kick * 0.16 + rel * 0.9, ads ? 0 : 0.06, rel * 0.35 + bob * 0.02);
    if (me.swing > 0) { me.swing -= dt; const k = 1 - me.swing / 0.28, arc = Math.sin(k * Math.PI); g.rotation.y += 0.9 - k * 1.8; g.rotation.z -= arc * 0.9; g.rotation.x -= arc * 0.5; g.position.x -= arc * 0.15; }
    const fl = g.userData.flash.material; fl.opacity = Math.max(0, fl.opacity - dt * 22); muzzle.intensity = Math.max(0, muzzle.intensity - dt * 90);
    // crosshair spread and the ammo count beside it
    const spread = (me.aiming ? W.aim : W.spread) * (moving > 1 ? 1.6 : 1) * (me.ground ? 1 : 2) + me.bloom, gap = Math.max(4, Math.min(60, spread * (canvas.clientHeight / 2) / Math.tan((camera.fov * Math.PI / 180) / 2)));
    cross.style.setProperty("--gap", `${gap}px`); cross.style.setProperty("display", me.alive && !scope.className.includes("on") ? "" : "none");
    const reloading = me.reloadUntil && now < me.reloadUntil;
    ammo.textContent = W.melee ? "∞" : reloading ? "Reloading…" : `${me.ammo[me.weapon]}/${W.mag}`; ammo.className = "px-ammo" + (!W.melee && !reloading && me.ammo[me.weapon] <= Math.ceil(W.mag / 4) ? " low" : "") + (me.alive ? "" : " gone");
    if (hitT > 0) { hitT -= dt; if (hitT <= 0) hitm.className = "vs-hit"; }
    if (dmgT > 0) { dmgT -= dt * 1.3; vign.style.setProperty("opacity", String(Math.max(0, dmgT * 0.8 + (me.hp < 35 ? 0.35 : 0)))); if (dmgT <= 0) arrow.className = "vs-dmg"; } else vign.style.setProperty("opacity", me.hp < 35 ? "0.35" : "0");
    if (elimT > 0) { elimT -= dt; if (elimT <= 0) elim.className = "px-elim"; }
    if (streakT > 0) { streakT -= dt; if (streakT <= 0) streak.className = "px-streak"; }
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) toast.className = "px-toast"; }
    hpFill.style.setProperty("width", `${Math.max(0, me.hp)}%`); hpFill.className = "px-hpfill" + (me.hp < 35 ? " low" : ""); hpNum.textContent = String(Math.max(0, Math.ceil(me.hp)));
    wname.textContent = W.name;
    for (const s of slots.children) s.className = s.dataset.w === me.weapon ? "on" : "";
    // everyone else, drawn 100 ms in the past so their movement is smooth
    const rt = now - 100;
    for (const [, p] of people) {
      const b = p.buf; let s = b[b.length - 1];
      for (let i = b.length - 1; i > 0; i--) if (b[i - 1][0] <= rt) { const A = b[i - 1], Bq = b[i], k = Math.min(1, (rt - A[0]) / Math.max(1, Bq[0] - A[0])); s = [rt, A[1] + (Bq[1] - A[1]) * k, A[2] + (Bq[2] - A[2]) * k, A[3] + (Bq[3] - A[3]) * k, lerpAng(A[4], Bq[4], k), A[5] + (Bq[5] - A[5]) * k, Bq[6], Bq[7], Bq[8], Bq[9]]; break; }
      if (!s) continue;
      const alive = Boolean(s[6]);
      if (alive) { p.dieAt = 0; p.burst = false; }
      // the fall plays out before they break apart into blocks
      const dying = !alive && p.dieAt && nowP - p.dieAt < 1100 && !p.burst;
      if (!alive && p.dieAt && !dying && !p.burst) { p.burst = true; p.g.visible = true; burst(p.id); }
      p.g.visible = alive || dying; p.tag.visible = alive;
      const moved = Math.hypot(s[1] - (p.lx ?? s[1]), s[3] - (p.lz ?? s[3])) / Math.max(dt, 0.001); p.lx = s[1]; p.lz = s[3];
      p.g.position.set(s[1], s[2] - (s[7] ? 0.35 : 0), s[3]); p.g.rotation.y = s[4];
      // animation: the death clip while they fall, else run or idle by speed, a flinch when hit, arms always holding the gun up
      p.spd = (p.spd ?? 0) + (moved - (p.spd ?? 0)) * Math.min(1, dt * 8);
      const rig = p.g.userData.rig, pitch = s[5];
      if (dying) poseRig(rig, sampleClip(anims, "Death", (nowP - p.dieAt) / 1000 * 1.7, false), Math.min(1, dt * 20));
      else {
        const run = p.spd > 1.5; p.animT = (p.animT ?? 0) + dt * (run ? p.spd / 6.5 : 1);
        const over = { armR: aimQ(0.05, Math.sin(pitch), -Math.cos(pitch)), armL: aimQ(0.45, Math.sin(pitch) + 0.05, -Math.cos(pitch)) };
        if (p.hitT > 0) { p.hitT -= dt; const hp = sampleClip(anims, "Hit", 0.4 - p.hitT, false); if (hp) { over.torso = hp[0].q; over.head = hp[1].q; } }
        poseRig(rig, sampleClip(anims, run ? "Run" : "Idle", p.animT), Math.min(1, dt * 12), over);
      }
      p.tag.position.set(s[1], s[2] + 2.25 - (s[7] ? 0.35 : 0), s[3]); p.tag.quaternion.copy(camera.quaternion);
      if (Math.abs((s[9] ?? MAX_HP) - p.tagHp) > 0.5) drawTag(p, s[9] ?? MAX_HP);
    }
    // the points: letters face you, beams breathe
    for (const k of marks) { k.icon.quaternion.copy(camera.quaternion); k.icon.position.y = k.y + 3.4 + Math.sin(nowP / 500 + k.x) * 0.12; k.beam.material.opacity = 0.16 + Math.sin(nowP / 400 + k.x) * 0.06; k.fill.material.opacity = 0.1 + Math.abs(k.cap) * 0.18; }
    for (const c of clouds) { c.position.x += dt * 0.8; if (c.position.x > 180) c.position.x = -120; }
    for (const c of spin) { c.rotation.y += dt * 1.6; c.position.y += Math.sin(nowP / 400) * dt * 0.15; }
    // tumbling debris: gravity, one bounce off the floor, then shrink away
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i], o = d.o; d.life -= dt; d.v[1] -= 20 * dt;
      o.position.x += d.v[0] * dt; o.position.y += d.v[1] * dt; o.position.z += d.v[2] * dt;
      o.rotation.x += d.w[0] * dt; o.rotation.y += d.w[1] * dt; o.rotation.z += d.w[2] * dt;
      const floor = world.at(Math.floor(o.position.x), Math.floor(o.position.y - 0.05), Math.floor(o.position.z)) ? Math.floor(o.position.y - 0.05) + 1 : -50;
      if (o.position.y < floor && d.v[1] < 0) { o.position.y = floor; d.v[1] *= d.bounced++ ? 0 : -0.3; d.v[0] *= 0.5; d.v[2] *= 0.5; d.w = d.w.map(x => x * 0.4); }
      const k = d.life / d.max; if (k < 0.3) o.scale.copy(d.s0).multiplyScalar(Math.max(0.001, k / 0.3));
      if (o.material?.transparent && !o.userData.shared) o.material.opacity = Math.min(1, k * 2);
      if (d.life <= 0) { scene.remove(o); if (!o.userData.shared) { o.geometry.dispose(); o.material.dispose(); } debris.splice(i, 1); }
    }
    // walls: rattle when hit, open up along their cracks as they weaken, and rise back out of the floor
    for (const w of walls) {
      if (w.down) continue;
      const open = (1 - w.frac) ** 1.5;
      w.parts.forEach((p, i) => { const h = p.userData.home, side = i % 2 ? 1 : -1; p.position.set(h.x + side * open * 1.2, h.y - open * (i % 3) * 0.8, h.z + (i - (w.parts.length - 1) / 2) * open * 2.2); p.rotation.set(0, 0, side * open * 0.04); });
      if (w.shake > 0) w.shake -= dt;
      if (w.rise > 0) w.rise = Math.max(0, w.rise - dt / 0.8);
      const b = w.grp.userData.base;
      w.grp.position.set(b.x + (w.shake > 0 ? (Math.random() - 0.5) * 0.06 : 0), b.y - w.h * w.rise ** 2, b.z + (w.shake > 0 ? (Math.random() - 0.5) * 0.06 : 0));
    }
    // a hit makes the player flash white for a moment
    for (const p of people.values()) { if (!p.flashT && !p.flashOn) continue; p.flashT = Math.max(0, (p.flashT ?? 0) - dt); const on = p.flashT > 0; if (on !== p.flashOn) { p.flashOn = on; p.g.traverse(o => { if (o.isMesh && !Array.isArray(o.material)) { o.material.emissive?.setHex(on ? 0xffffff : 0); o.material.emissiveIntensity = on ? 0.6 : 1; } }); } }
    if (shakeT > 0) { shakeT -= dt; camera.position.x += (Math.random() - 0.5) * shakeT * 0.5; camera.position.y += (Math.random() - 0.5) * shakeT * 0.5; }
    // effects
    for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.life -= dt; if (f.spark) { const v = f.o.userData.v; v[1] -= 12 * dt; f.o.position.x += v[0] * dt; f.o.position.y += v[1] * dt; f.o.position.z += v[2] * dt; } f.o.material.opacity = Math.max(0, f.life / f.max); if (f.life <= 0) { scene.remove(f.o); f.o.geometry.dispose(); f.o.material.dispose(); fx.splice(i, 1); } }
    motes.step(performance.now() / 1000 % 1000, camera, canvas.height); gfx.draw({ focus: 14 });
  }
  connect();
  center.textContent = touchy() ? "" : "Click to play";
  raf = requestAnimationFrame(frame);

  const api = {
    destroy() {
      if (destroyed) return; destroyed = true;
      cancelAnimationFrame(raf); clearInterval(pinger); ro.disconnect(); menu.done();
      document.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); document.removeEventListener("pointerlockchange", onLock);
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      try { ws?.close(1000, "left"); } catch { /* fine */ }
      gfx.destroy(); renderer.dispose(); host.replaceChildren(); onLeave?.();
    }
  };
  return api;
}
