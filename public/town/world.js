// Hometown's look: the town itself (plaza, town hall, booths, trees, hills, plots) and the chibi characters.
// Everything here is drawn the same way in every browser, so no layout ever has to be sent over the wire.
import * as T from "/activity/three-0.187-full.js";

// ---------- blocks people build with ----------
export const BLOCKS = [null,
  { name: "Grass", c: 0x6cc24a }, { name: "Dirt", c: 0x8a5a36 }, { name: "Stone", c: 0x9aa3ad }, { name: "Cobble", c: 0x7d858e },
  { name: "Brick", c: 0xb5523b }, { name: "Planks", c: 0xc8935a }, { name: "Log", c: 0x7a5232 }, { name: "Leaves", c: 0x3f9a45 },
  { name: "Sand", c: 0xe8d39a }, { name: "Snow", c: 0xf4f8ff }, { name: "Glass", c: 0xbfe9ff }, { name: "White", c: 0xf2f2f2 },
  { name: "Black", c: 0x2b2d33 }, { name: "Red", c: 0xe5484d }, { name: "Orange", c: 0xf38b3c }, { name: "Yellow", c: 0xf5d547 },
  { name: "Lime", c: 0x8bd346 }, { name: "Teal", c: 0x2fb5a6 }, { name: "Blue", c: 0x3d7be0 }, { name: "Purple", c: 0x8c5ad8 },
  { name: "Pink", c: 0xf08cc0 }, { name: "Gold", c: 0xf0bf3a }];

// ---------- the ground: a flat town with terraced hills all around ----------
function hash(x, z) { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, s = t => t * t * (3 - 2 * t);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return (a + (b - a) * s(xf)) * (1 - s(zf)) + (c + (d - c) * s(xf)) * s(zf);
}
export function makeLayout(H) {
  const L = { ...H };
  L.width = H.plotCols * H.plotSize + (H.plotCols - 1) * H.plotGap;
  L.plotsEnd = H.plotsZ0 + H.plotRows * (H.plotSize + H.plotGap);
  L.core = { x0: -66, x1: 66, z0: -52, z1: L.plotsEnd + 8 };
  L.plotOrigin = slot => { const col = slot % H.plotCols, row = Math.floor(slot / H.plotCols); return [Math.round(-L.width / 2) + col * (H.plotSize + H.plotGap), H.plotsZ0 + row * (H.plotSize + H.plotGap)]; };
  // terrain height of a ground cell (0 inside the town)
  L.terrain = (x, z) => {
    const c = L.core, dx = Math.max(c.x0 - x, x - c.x1, 0), dz = Math.max(c.z0 - z, z - c.z1, 0), d = Math.max(dx, dz);
    if (d <= 0) return 0;
    return Math.min(14, Math.floor(Math.min(d, 26) / 3.2 * (0.55 + noise(x / 9, z / 9) * 0.9)));
  };
  // solid boxes people can't walk through: [x0, z0, x1, z1, top]
  L.walls = [[-10, -32, 10, -20, 9], [-3.2, -3.2, 3.2, 3.2, 1.1], [12, 19, 17, 23, 3], [-41, -3, -35, 3, 3], [33, -3, 39, 3, 3]];
  L.npcs = [
    { id: "maple", name: "Mayor Maple", x: 4, z: -16, yaw: Math.PI, look: { skin: "#f5cfa8", hair: "bun", hairColor: "#c96b2c", shirt: "jacket", shirtColor: "#2f6f5e", pants: "jeans", pantsColor: "#33384a", hat: "tophat", hatColor: "#2b2d33" },
      hi: "Welcome to town! I'm the mayor. Have a look around, say hello, and help folks out. Everyone here pays in credits." },
    { id: "pip", name: "Pip", x: 14.5, z: 25, yaw: Math.PI, look: { skin: "#e7b48a", hair: "spiky", hairColor: "#2d2420", shirt: "hoodie", shirtColor: "#f0bf3a", pants: "shorts", pantsColor: "#4b5a7a", hat: "cap", hatColor: "#e5484d" },
      hi: "I hand out the plots! Every member gets one 12 by 12 plot to build anything on with the Forge." },
    { id: "biscuit", name: "Biscuit", x: -38, z: 5, yaw: 0, look: { skin: "#c98c62", hair: "short", hairColor: "#1f1a17", shirt: "stripes", shirtColor: "#3d7be0", pants: "jeans", pantsColor: "#2a3550", hat: "beanie", hatColor: "#f08cc0" },
      hi: "Snowball fight! Pick the snowball tool, aim and click. Bonus points if they never see it coming." },
    { id: "juniper", name: "Juniper", x: 36, z: 5, yaw: 0, look: { skin: "#f2c6a0", hair: "long", hairColor: "#8c5ad8", shirt: "tee", shirtColor: "#f08cc0", pants: "jeans", pantsColor: "#3b4a6b", hat: "party", hatColor: "#2fb5a6" },
      hi: "Looking for a new look? My wardrobe has hats, hair and clothes. Some cost credits, the basics are free." }
  ];
  return L;
}

// a small canvas texture with darker edges, so blocks read as blocks
function edgeTexture(base = "#ffffff", edge = "rgba(0,0,0,.22)", grain = 0.06) {
  const c = document.createElement("canvas"); c.width = c.height = 32; const x = c.getContext("2d");
  x.fillStyle = base; x.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * grain})`; x.fillRect(Math.random() * 32, Math.random() * 32, 2, 2); }
  x.strokeStyle = edge; x.lineWidth = 2; x.strokeRect(1, 1, 30, 30);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; return t;
}

export function buildWorld(scene, L) {
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
  const shadow = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const add = (m, x, y, z) => { m.position.set(x, y, z); scene.add(m); return m; };

  // sky, clouds, light
  {
    const c = document.createElement("canvas"); c.width = 4; c.height = 256; const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#2f86e6"); g.addColorStop(0.5, "#7cc4ff"); g.addColorStop(0.8, "#d8f0ff"); g.addColorStop(1, "#eef8ff");
    x.fillStyle = g; x.fillRect(0, 0, 4, 256); const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    scene.add(new T.Mesh(new T.SphereGeometry(500, 24, 16), new T.MeshBasicMaterial({ map: tex, side: T.BackSide, depthWrite: false, fog: false })));
  }
  scene.fog = new T.Fog(0xd8f0ff, 90, 260);
  scene.add(new T.HemisphereLight(0xeaf6ff, 0x5f8a52, 1.15));
  const sun = new T.DirectionalLight(0xfff4e0, 2.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 160 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const clouds = new T.Group(), cloudMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
  for (let i = 0; i < 18; i++) {
    const c = new T.Group(), n = 3 + Math.floor(hash(i, 7) * 4);
    for (let k = 0; k < n; k++) { const b = new T.Mesh(new T.BoxGeometry(6 + hash(i, k) * 6, 2 + hash(k, i) * 2, 4 + hash(i + k, 3) * 4), cloudMat); b.position.set(k * 4 - n * 2, hash(i, k + 9) * 1.5, hash(k, i + 4) * 3); c.add(b); }
    c.position.set((hash(i, 1) - 0.5) * 360, 55 + hash(i, 2) * 25, (hash(i, 3) - 0.5) * 360 + 50); clouds.add(c);
  }
  scene.add(clouds);

  // ground
  const grassTex = edgeTexture("#ffffff", "rgba(0,0,0,0)", 0.08); grassTex.wrapS = grassTex.wrapT = T.RepeatWrapping; grassTex.repeat.set(140, 140);
  const ground = new T.Mesh(new T.PlaneGeometry(300, 300), mat(0x5fb744, { map: grassTex }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 50); ground.receiveShadow = true; scene.add(ground);

  // terraced hills: a column of dirt with a grass cap per cell
  {
    const cols = [];
    for (let x = L.core.x0 - 30; x <= L.core.x1 + 30; x++) for (let z = L.core.z0 - 30; z <= L.core.z1 + 30; z++) { const h = L.terrain(x, z); if (h > 0) cols.push([x, z, h]); }
    const dirt = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat(0x8a5a36, { map: edgeTexture("#ffffff", "rgba(0,0,0,.15)", 0.1) }), cols.length);
    const cap = new T.InstancedMesh(new T.BoxGeometry(1, 0.35, 1), mat(0x63bf47, { map: edgeTexture("#ffffff", "rgba(0,0,0,.18)", 0.06) }), cols.length);
    const M = new T.Matrix4(), C = new T.Color();
    cols.forEach(([x, z, h], i) => {
      M.makeScale(1, h - 0.3, 1); M.setPosition(x + 0.5, (h - 0.3) / 2, z + 0.5); dirt.setMatrixAt(i, M);
      M.makeTranslation(x + 0.5, h - 0.175, z + 0.5); cap.setMatrixAt(i, M);
      C.setHSL(0.29 + hash(x, z) * 0.02, 0.5, 0.48 + hash(z, x) * 0.05); cap.setColorAt(i, C);
    });
    shadow(dirt); shadow(cap); scene.add(dirt, cap);
  }

  // plaza, paths and plot pads
  const stone = mat(0xb9bec4, { map: edgeTexture("#ffffff", "rgba(0,0,0,.12)", 0.06) });
  const plaza = new T.Mesh(new T.CylinderGeometry(17, 17, 0.12, 48), stone); plaza.receiveShadow = true; add(plaza, 0, 0.06, -2);
  const path = (x0, z0, x1, z1) => { const m = new T.Mesh(new T.BoxGeometry(x1 - x0, 0.1, z1 - z0), stone); m.receiveShadow = true; add(m, (x0 + x1) / 2, 0.05, (z0 + z1) / 2); };
  path(-3, 14, 3, L.plotsZ0); path(-L.width / 2 - 3, L.plotsZ0 - 3, L.width / 2 + 3, L.plotsZ0);
  path(-34, -2, -16, 2); path(16, -2, 34, 2); path(-3, -20, 3, -15);
  for (let c = 0; c < L.plotCols - 1; c++) { const [ox] = L.plotOrigin(c); path(ox + L.plotSize, L.plotsZ0, ox + L.plotSize + L.plotGap, L.plotsEnd); }
  for (let r = 1; r < L.plotRows; r++) { const z = L.plotsZ0 + r * (L.plotSize + L.plotGap) - L.plotGap; path(-L.width / 2, z, L.width / 2, z + L.plotGap); }
  const pads = [], padMat = mat(0x7fd35a), padMine = mat(0x9fe07a);
  for (let s = 0; s < L.plotCols * L.plotRows; s++) {
    const [ox, oz] = L.plotOrigin(s);
    const pad = new T.Mesh(new T.BoxGeometry(L.plotSize, 0.08, L.plotSize), padMat); pad.receiveShadow = true; add(pad, ox + L.plotSize / 2, 0.04, oz + L.plotSize / 2);
    for (const [cx, cz] of [[0, 0], [L.plotSize, 0], [0, L.plotSize], [L.plotSize, L.plotSize]]) { const post = shadow(new T.Mesh(new T.BoxGeometry(0.25, 0.7, 0.25), mat(0xf2f2f2))); add(post, ox + cx, 0.35, oz + cz); }
    pads.push(pad);
  }

  // town hall
  {
    const g = new T.Group();
    const wall = shadow(new T.Mesh(new T.BoxGeometry(18, 7, 11), mat(0xc9ccd1, { map: edgeTexture("#ffffff", "rgba(0,0,0,.08)", 0.05) }))); wall.position.y = 3.5; g.add(wall);
    const front = shadow(new T.Mesh(new T.BoxGeometry(10, 6.2, 0.4), mat(0xa9493a))); front.position.set(0, 3.1, 5.6); g.add(front);
    for (const x of [-4, -1.4, 1.4, 4]) { const col = shadow(new T.Mesh(new T.CylinderGeometry(0.35, 0.4, 6.4, 12), mat(0xf4f4f4))); col.position.set(x, 3.2, 6.4); g.add(col); }
    const porch = shadow(new T.Mesh(new T.BoxGeometry(11, 0.5, 2), mat(0xe9e9e9))); porch.position.set(0, 6.6, 6.4); g.add(porch);
    const roof = shadow(new T.Mesh(new T.CylinderGeometry(7.6, 7.6, 19, 3, 1), mat(0x5e6670, { flatShading: true }))); roof.rotation.z = Math.PI / 2; roof.rotation.x = Math.PI / 2; roof.scale.set(1, 1, 0.55); roof.position.y = 9; g.add(roof);
    const door = new T.Mesh(new T.BoxGeometry(2, 3.4, 0.2), mat(0x6b3a22)); door.position.set(0, 1.7, 5.85); g.add(door);
    for (const x of [-6.5, 6.5]) for (const y of [2.5, 5]) { const w = new T.Mesh(new T.BoxGeometry(2, 1.4, 0.2), mat(0x9fd8ff, { emissive: 0x3a6a8a, emissiveIntensity: 0.3 })); w.position.set(x, y, 5.55); g.add(w); }
    for (let i = 0; i < 4; i++) { const st = shadow(new T.Mesh(new T.BoxGeometry(8 - i * 0.8, 0.3, 1), mat(0xdedede))); st.position.set(0, 0.15 + i * 0.3, 8.6 - i * 0.8); g.add(st); }
    g.position.set(0, 0, -26); scene.add(g);
    const flagPole = shadow(new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 8, 8), mat(0x444a52))); add(flagPole, 8, 4, -18);
    const flag = new T.Mesh(new T.PlaneGeometry(2.4, 1.6), mat(0x2b2d33, { side: T.DoubleSide })); add(flag, 9.2, 7.2, -18); flag.userData.wave = true;
  }
  // fountain
  {
    const basin = shadow(new T.Mesh(new T.CylinderGeometry(3, 3.2, 1, 24), mat(0xd7dbe0))); add(basin, 0, 0.5, 0);
    const water = new T.Mesh(new T.CylinderGeometry(2.7, 2.7, 0.1, 24), mat(0x4fb8ff, { roughness: 0.15, transparent: true, opacity: 0.85, emissive: 0x1a5f8f, emissiveIntensity: 0.2 })); add(water, 0, 0.95, 0);
    const mid = shadow(new T.Mesh(new T.CylinderGeometry(0.5, 0.7, 2.4, 12), mat(0xd7dbe0))); add(mid, 0, 1.6, 0);
    const bowl = shadow(new T.Mesh(new T.CylinderGeometry(1.4, 0.6, 0.5, 16), mat(0xd7dbe0))); add(bowl, 0, 2.9, 0);
  }
  // booths for Pip, Biscuit and Juniper
  const booth = (x, z, color, sign) => {
    const g = new T.Group();
    const counter = shadow(new T.Mesh(new T.BoxGeometry(5, 1.2, 1.4), mat(0xc8935a))); counter.position.y = 0.6; g.add(counter);
    for (const sx of [-2.3, 2.3]) { const p = shadow(new T.Mesh(new T.BoxGeometry(0.2, 3, 0.2), mat(0x7a5232))); p.position.set(sx, 1.5, -0.6); g.add(p); }
    const awning = shadow(new T.Mesh(new T.BoxGeometry(5.6, 0.25, 2.2), mat(color))); awning.position.set(0, 3.1, 0); awning.rotation.x = -0.18; g.add(awning);
    const tag = labelSprite(sign, { bg: "#ffffff", fg: "#1d2f4f", w: 3.2 }); tag.position.set(0, 3.9, 0); g.add(tag);
    g.position.set(x, 0, z); scene.add(g); return g;
  };
  booth(14.5, 21, 0xf0bf3a, "Plots");
  booth(-38, 0, 0x3d7be0, "Snowballs").rotation.y = Math.PI / 2;
  booth(36, 0, 0xf08cc0, "Wardrobe").rotation.y = -Math.PI / 2;
  // snowy corner for the snowball field
  { const snow = new T.Mesh(new T.CircleGeometry(12, 32), mat(0xf4f8ff, { roughness: 1 })); snow.rotation.x = -Math.PI / 2; add(snow, -42, 0.03, 10); snow.receiveShadow = true; }
  // lamps, benches, trees, flowers
  const lampGlow = new T.MeshStandardMaterial({ color: 0xfff6d6, emissive: 0xffe9a8, emissiveIntensity: 1.2 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3, x = Math.cos(a) * 16.5, z = -2 + Math.sin(a) * 16.5;
    if (Math.abs(x) < 4 && z > 0) continue;
    const pole = shadow(new T.Mesh(new T.CylinderGeometry(0.1, 0.14, 3.2, 8), mat(0x2b2d33))); add(pole, x, 1.6, z);
    add(new T.Mesh(new T.SphereGeometry(0.42, 14, 10), lampGlow), x, 3.4, z);
  }
  const bench = (x, z, r) => { const g = new T.Group(); const seat = shadow(new T.Mesh(new T.BoxGeometry(2.4, 0.18, 0.7), mat(0xa8713f))); seat.position.y = 0.55; g.add(seat); const back = shadow(new T.Mesh(new T.BoxGeometry(2.4, 0.6, 0.12), mat(0xa8713f))); back.position.set(0, 0.95, -0.3); g.add(back); for (const sx of [-1, 1]) { const leg = new T.Mesh(new T.BoxGeometry(0.12, 0.55, 0.6), mat(0x2b2d33)); leg.position.set(sx, 0.27, 0); g.add(leg); } g.position.set(x, 0, z); g.rotation.y = r; scene.add(g); };
  bench(-9, 10, Math.PI * 0.85); bench(9, 10, -Math.PI * 0.85); bench(-12, -10, Math.PI * 0.3); bench(12, -10, -Math.PI * 0.3);
  const pine = new T.MeshStandardMaterial({ color: 0x2f6f55, flatShading: true, roughness: 0.9 }), leafy = new T.MeshStandardMaterial({ color: 0x3e9a3e, flatShading: true, roughness: 0.9 }), bark = mat(0x6e4a2c);
  const tree = (x, z, kind, s = 1) => {
    const g = new T.Group();
    const trunk = shadow(new T.Mesh(new T.CylinderGeometry(0.2 * s, 0.28 * s, 1.6 * s, 7), bark)); trunk.position.y = 0.8 * s; g.add(trunk);
    if (kind === 0) for (let k = 0; k < 3; k++) { const c = shadow(new T.Mesh(new T.ConeGeometry((1.7 - k * 0.42) * s, 2 * s, 8), pine)); c.position.y = (1.8 + k * 1.15) * s; g.add(c); }
    else { const c = shadow(new T.Mesh(new T.IcosahedronGeometry(1.6 * s, 0), leafy)); c.position.y = 2.6 * s; g.add(c); const c2 = shadow(new T.Mesh(new T.IcosahedronGeometry(1.1 * s, 0), leafy)); c2.position.set(0.8 * s, 3.2 * s, 0.3 * s); g.add(c2); }
    g.position.set(x, L.terrain(Math.floor(x), Math.floor(z)), z); g.rotation.y = hash(x | 0, z | 0) * 6; scene.add(g);
  };
  for (let i = 0; i < 140; i++) {
    const x = (hash(i, 11) - 0.5) * 230, z = (hash(i, 12) - 0.5) * 300 + 50;
    const inPlaza = Math.hypot(x, z + 2) < 21, inPlots = x > -L.width / 2 - 5 && x < L.width / 2 + 5 && z > L.plotsZ0 - 5 && z < L.plotsEnd + 3;
    const nearBooths = (Math.abs(z) < 14 && Math.abs(Math.abs(x) - 37) < 9) || (Math.abs(x) < 12 && z > -36 && z < -14) || (Math.abs(x) < 6 && z > 10 && z < L.plotsZ0);
    if (inPlaza || inPlots || nearBooths) continue;
    tree(x, z, hash(i, 13) < 0.6 ? 0 : 1, 0.9 + hash(i, 14) * 0.7);
  }
  const flowerCols = [0xff6b9a, 0xffd43b, 0x74c0fc, 0xffffff, 0xb197fc];
  for (let i = 0; i < 70; i++) {
    const a = hash(i, 21) * Math.PI * 2, r = 18 + hash(i, 22) * 8, x = Math.cos(a) * r, z = -2 + Math.sin(a) * r;
    if (Math.abs(x) < 5 && z > 8) continue;
    const f = new T.Mesh(new T.IcosahedronGeometry(0.28, 0), new T.MeshStandardMaterial({ color: flowerCols[i % flowerCols.length], flatShading: true })); add(f, x, 0.3, z);
    const bush = new T.Mesh(new T.IcosahedronGeometry(0.45, 0), leafy); add(bush, x + 0.25, 0.25, z + 0.2);
  }
  // the hidden snowman, tucked behind the trees in a far corner
  {
    const [sx, , sz] = L.snowman, g = new T.Group(), snowMat = mat(0xffffff, { roughness: 1 });
    [[0.9, 0.9], [0.65, 2.2], [0.45, 3.1]].forEach(([r, y]) => { const b = shadow(new T.Mesh(new T.SphereGeometry(r, 16, 12), snowMat)); b.position.y = y; g.add(b); });
    const nose = new T.Mesh(new T.ConeGeometry(0.09, 0.45, 8), mat(0xf38b3c)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 3.1, 0.55); g.add(nose);
    for (const ex of [-0.15, 0.15]) { const e = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), mat(0x111111)); e.position.set(ex, 3.25, 0.4); g.add(e); }
    const hat = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 0.45, 12), mat(0x2b2d33)); hat.position.y = 3.65; g.add(hat);
    g.position.set(sx, 0, sz); g.rotation.y = 0.8; scene.add(g);
  }
  return { sun, clouds, pads, padMat, padMine };
}

// ---------- labels ----------
export function labelSprite(text, { bg = "rgba(12,30,60,.72)", fg = "#ffffff", w = 2.4, size = 30 } = {}) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 96; const x = c.getContext("2d");
  x.font = `800 ${size * 1.6}px Inter, system-ui, sans-serif`; const tw = Math.min(500, x.measureText(text).width + 52);
  x.fillStyle = bg; x.beginPath(); x.roundRect((512 - tw) / 2, 14, tw, 68, 34); x.fill();
  x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, 256, 50);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); s.scale.set(w, w * 96 / 512, 1); s.renderOrder = 20; return s;
}
export function bubbleSprite(text) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 160; const x = c.getContext("2d");
  x.font = "700 34px Inter, system-ui, sans-serif";
  const words = String(text).split(" "), lines = []; let line = "";
  for (const w of words) { const t = line ? line + " " + w : w; if (x.measureText(t).width > 440 && line) { lines.push(line); line = w; } else line = t; if (lines.length >= 2) break; }
  if (line && lines.length < 3) lines.push(line);
  const tw = Math.min(490, Math.max(...lines.map(l => x.measureText(l).width)) + 40), th = lines.length * 40 + 26;
  x.fillStyle = "#ffffff"; x.beginPath(); x.roundRect((512 - tw) / 2, 4, tw, th, 22); x.fill();
  x.beginPath(); x.moveTo(246, th + 4); x.lineTo(266, th + 4); x.lineTo(256, th + 20); x.fill();
  x.fillStyle = "#1d2f4f"; x.textAlign = "center"; x.textBaseline = "top"; lines.forEach((l, i) => x.fillText(l, 256, 18 + i * 40));
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); s.scale.set(3.4, 3.4 * 160 / 512, 1); s.renderOrder = 21; return s;
}

// ---------- chibi characters ----------
const stripes = (() => { let t = null; return () => { if (t) return t; const c = document.createElement("canvas"); c.width = 8; c.height = 32; const x = c.getContext("2d"); x.fillStyle = "#ffffff"; x.fillRect(0, 0, 8, 32); x.fillStyle = "rgba(255,255,255,.35)"; for (let i = 0; i < 32; i += 8) { x.fillStyle = "#e9e9e9"; x.fillRect(0, i, 8, 4); } t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 3); t.colorSpace = T.SRGBColorSpace; return t; }; })();

export function makeCharacter(look, name, { mine = false, npc = false } = {}) {
  const root = new T.Group(), body = new T.Group(); root.add(body);
  const parts = {};
  const m = (c, o) => new T.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
  function dress(L) {
    for (const k of Object.keys(parts)) { body.remove(parts[k]); parts[k].traverse(o => { o.geometry?.dispose?.(); }); delete parts[k]; }
    const skin = m(L.skin), shirt = m(L.shirtColor, L.shirt === "stripes" ? { map: stripes() } : {}), pants = m(L.pantsColor), hair = m(L.hairColor), hat = m(L.hatColor);
    const g = new T.Group();
    // legs and shoes
    const legs = [];
    for (const sx of [-0.14, 0.14]) {
      const leg = new T.Group(); leg.position.set(sx, 0.55, 0);
      const up = new T.Mesh(new T.CapsuleGeometry(0.11, L.pants === "shorts" ? 0.12 : 0.28, 4, 10), pants); up.position.y = L.pants === "shorts" ? -0.1 : -0.18; up.castShadow = true; leg.add(up);
      if (L.pants === "shorts") { const low = new T.Mesh(new T.CapsuleGeometry(0.09, 0.16, 4, 8), skin); low.position.y = -0.33; leg.add(low); }
      const shoe = new T.Mesh(new T.SphereGeometry(0.13, 10, 8), m(0x2b2d33)); shoe.scale.set(1, 0.7, 1.4); shoe.position.set(0, -0.48, 0.04); shoe.castShadow = true; leg.add(shoe);
      g.add(leg); legs.push(leg);
    }
    // body
    const torso = new T.Mesh(new T.CapsuleGeometry(0.26, 0.3, 6, 14), shirt); torso.position.y = 0.88; torso.castShadow = true; g.add(torso);
    if (L.shirt === "hoodie") { const hood = new T.Mesh(new T.TorusGeometry(0.22, 0.08, 8, 16), shirt); hood.rotation.x = Math.PI / 2; hood.position.y = 1.18; g.add(hood); }
    if (L.shirt === "jacket") { const zip = new T.Mesh(new T.BoxGeometry(0.08, 0.5, 0.02), m(0xf2f2f2)); zip.position.set(0, 0.9, 0.27); g.add(zip); }
    // arms
    const arms = [];
    for (const sx of [-0.33, 0.33]) {
      const arm = new T.Group(); arm.position.set(sx, 1.08, 0);
      const sleeve = new T.Mesh(new T.CapsuleGeometry(0.08, 0.24, 4, 8), shirt); sleeve.position.y = -0.18; sleeve.castShadow = true; arm.add(sleeve);
      const hand = new T.Mesh(new T.SphereGeometry(0.085, 10, 8), skin); hand.position.y = -0.38; arm.add(hand);
      g.add(arm); arms.push(arm);
    }
    // head: big and round, with a simple face
    const head = new T.Group(); head.position.y = 1.62;
    const skull = new T.Mesh(new T.SphereGeometry(0.42, 22, 16), skin); skull.scale.set(1.05, 0.98, 1); skull.castShadow = true; head.add(skull);
    for (const ex of [-0.14, 0.14]) { const e = new T.Mesh(new T.CapsuleGeometry(0.045, 0.06, 4, 8), m(0x1d1d22, { roughness: 0.3 })); e.position.set(ex, 0.02, 0.39); head.add(e); const shine = new T.Mesh(new T.SphereGeometry(0.016, 6, 6), m(0xffffff)); shine.position.set(ex + 0.015, 0.06, 0.43); head.add(shine); }
    const mouth = new T.Mesh(new T.TorusGeometry(0.06, 0.015, 6, 12, Math.PI), m(0x7a3b2e)); mouth.rotation.z = Math.PI; mouth.position.set(0, -0.11, 0.4); head.add(mouth);
    for (const ex of [-0.24, 0.24]) { const blush = new T.Mesh(new T.CircleGeometry(0.06, 12), m(0xff9c9c, { transparent: true, opacity: 0.45 })); blush.position.set(ex, -0.06, 0.37); blush.rotation.y = ex > 0 ? 0.5 : -0.5; head.add(blush); }
    // hair
    if (L.hair !== "bald") {
      const cap = new T.Mesh(new T.SphereGeometry(0.45, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hair); cap.position.y = 0.04; cap.rotation.x = -0.25; cap.castShadow = true; head.add(cap);
      if (L.hair === "spiky") for (let i = 0; i < 7; i++) { const s = new T.Mesh(new T.ConeGeometry(0.1, 0.28, 6), hair); const a = (i / 7) * Math.PI * 2; s.position.set(Math.cos(a) * 0.22, 0.38, Math.sin(a) * 0.22 - 0.05); s.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); head.add(s); }
      if (L.hair === "long") { const back = new T.Mesh(new T.CapsuleGeometry(0.3, 0.35, 6, 12), hair); back.scale.set(1.25, 1, 0.55); back.position.set(0, -0.25, -0.22); head.add(back); }
      if (L.hair === "bun") { const bun = new T.Mesh(new T.SphereGeometry(0.17, 12, 10), hair); bun.position.set(0, 0.45, -0.15); head.add(bun); }
      if (L.hair === "mohawk") for (let i = 0; i < 5; i++) { const s = new T.Mesh(new T.BoxGeometry(0.1, 0.24, 0.12), hair); s.position.set(0, 0.46 - Math.abs(i - 2) * 0.03, 0.2 - i * 0.12); head.add(s); }
    }
    // hats
    const H = L.hat;
    if (H === "beanie") { const b = new T.Mesh(new T.SphereGeometry(0.46, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hat); b.position.y = 0.08; head.add(b); const pom = new T.Mesh(new T.SphereGeometry(0.1, 10, 8), m(0xffffff)); pom.position.y = 0.55; head.add(pom); }
    if (H === "cap") { const c = new T.Mesh(new T.SphereGeometry(0.45, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), hat); c.position.y = 0.1; head.add(c); const brim = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 0.04, 16, 1, false, 0, Math.PI), hat); brim.position.set(0, 0.22, 0.28); brim.rotation.y = -Math.PI / 2; head.add(brim); }
    if (H === "party") { const c = new T.Mesh(new T.ConeGeometry(0.22, 0.55, 14), hat); c.position.set(0.08, 0.62, 0); c.rotation.z = -0.2; head.add(c); const t = new T.Mesh(new T.SphereGeometry(0.06, 8, 6), m(0xffd43b)); t.position.set(0.14, 0.92, 0); head.add(t); }
    if (H === "cowboy") { const br = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 0.05, 20), hat); br.position.y = 0.32; head.add(br); const cr = new T.Mesh(new T.CylinderGeometry(0.3, 0.36, 0.38, 16), hat); cr.position.y = 0.5; head.add(cr); }
    if (H === "headphones") { const band = new T.Mesh(new T.TorusGeometry(0.46, 0.05, 8, 20, Math.PI), hat); band.position.y = 0.05; head.add(band); for (const sx of [-0.45, 0.45]) { const cup = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 0.12, 14), hat); cup.rotation.z = Math.PI / 2; cup.position.set(sx, 0, 0); head.add(cup); } }
    if (H === "tophat") { const br = new T.Mesh(new T.CylinderGeometry(0.48, 0.48, 0.05, 20), hat); br.position.y = 0.36; head.add(br); const cr = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.55, 16), hat); cr.position.y = 0.65; head.add(cr); }
    if (H === "crown") { const c = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.2, 16, 1, true), m(0xf0bf3a, { metalness: 0.6, roughness: 0.3, side: T.DoubleSide })); c.position.y = 0.42; head.add(c); for (let i = 0; i < 6; i++) { const s = new T.Mesh(new T.ConeGeometry(0.06, 0.16, 6), m(0xf0bf3a, { metalness: 0.6, roughness: 0.3 })); const a = (i / 6) * Math.PI * 2; s.position.set(Math.cos(a) * 0.29, 0.6, Math.sin(a) * 0.29); head.add(s); } }
    if (H === "halo") { const h = new T.Mesh(new T.TorusGeometry(0.28, 0.04, 8, 24), m(0xffe066, { emissive: 0xffd43b, emissiveIntensity: 1 })); h.rotation.x = Math.PI / 2; h.position.y = 0.68; head.add(h); h.userData.spin = true; }
    g.add(head);
    body.add(g); parts.all = g;
    Object.assign(rig, { legs, arms, head, torso });
  }
  const rig = { legs: [], arms: [], head: null, torso: null };
  dress(look);
  const tag = labelSprite(name, { bg: mine ? "rgba(255,150,40,.9)" : npc ? "rgba(255,255,255,.92)" : "rgba(12,30,60,.72)", fg: npc ? "#1d2f4f" : "#ffffff", w: 2.4 });
  tag.position.y = 2.55; root.add(tag);
  const C = { root, body, rig, tag, phase: Math.random() * 6, emote: null, emoteT: 0, bubble: null, bubbleT: 0, setLook: L => dress(L) };
  return C;
}

/** Moves a character's arms and legs: walking, running, jumping, or one of the emotes. */
export function animate(C, { speed = 0, air = false, dt, now }) {
  const r = C.rig; if (!r.head) return;
  C.phase += dt * (5 + speed * 1.5);
  const run = Math.min(1, speed / 4.5), sw = Math.sin(C.phase) * 0.9 * run;
  let la = sw, ra = -sw, ll = -sw, rl = sw, bob = Math.abs(Math.sin(C.phase)) * 0.06 * run, twist = 0, lift = 0, sit = 0;
  if (air) { la = -2.6; ra = -2.6; ll = 0.4; rl = -0.4; bob = 0; }
  if (C.emote) {
    C.emoteT += dt; const t = C.emoteT;
    if (C.emote === "wave") { ra = -2.8 + Math.sin(t * 12) * 0.35; }
    if (C.emote === "cheer") { la = ra = -2.9; lift = Math.abs(Math.sin(t * 7)) * 0.3; }
    if (C.emote === "dance") { la = -2 + Math.sin(t * 8) * 0.8; ra = -2 - Math.sin(t * 8) * 0.8; twist = Math.sin(t * 4) * 0.6; bob = Math.abs(Math.sin(t * 8)) * 0.12; ll = Math.sin(t * 8) * 0.4; rl = -ll; }
    if (C.emote === "clap") { const k = Math.abs(Math.sin(t * 10)); la = ra = -1.3; r.arms[0].rotation.z = -0.6 * k - 0.2; r.arms[1].rotation.z = 0.6 * k + 0.2; }
    if (C.emote === "sit") { sit = 1; ll = rl = -1.5; la = ra = -0.3; }
    if ((C.emote !== "sit" && t > 3) || speed > 0.5 || air) { C.emote = null; r.arms[0].rotation.z = 0; r.arms[1].rotation.z = 0; }
  }
  r.arms[0].rotation.x = la; r.arms[1].rotation.x = ra; r.legs[0].rotation.x = ll; r.legs[1].rotation.x = rl;
  C.body.position.y = bob + lift - sit * 0.38; C.body.rotation.y = twist;
  r.head.rotation.z = Math.sin(now * 0.0015 + C.phase) * 0.03;
  r.head.traverse(o => { if (o.userData.spin) o.rotation.z += dt * 1.5; });
}
