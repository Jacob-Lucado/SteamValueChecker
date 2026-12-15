// Hometown's look: the town itself (plaza, town hall, booths, trees, hills, plots) and the chibi characters.
// Everything here is drawn the same way in every browser, so no layout ever has to be sent over the wire.
import * as T from "/activity/three-0.187-full.js";
import { groundTextures, worldUV, windy } from "./look.js";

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
  L.walls = [[-10, -32, 10, -20, 9], [-3.2, -3.2, 3.2, 3.2, 1.1], [12, 19, 17, 23, 3], [-17, 19, -12, 23, 3], [-41, -3, -35, 3, 3], [33, -3, 39, 3, 3]];
  // the fishing pond on the east side, with a dock you can walk out on
  L.pond = H.pond ?? { x: 52, z: 14, r: 7.6 };
  { const P = L.pond; L.dock = { x0: P.x - P.r - 2.4, x1: P.x - 1.4, z0: P.z - 1.2, z1: P.z + 1.2 };
    L.walls.push([P.x - P.r + 0.9, P.z - P.r + 0.9, P.x + P.r - 0.9, L.dock.z0 - 0.05, 3], [P.x - P.r + 0.9, L.dock.z1 + 0.05, P.x + P.r - 0.9, P.z + P.r - 0.9, 3], [L.dock.x1 + 0.1, L.dock.z0 - 0.05, P.x + P.r - 0.9, L.dock.z1 + 0.05, 3]); }
  L.npcs = [
    { id: "maple", name: "Mayor Maple", x: 4, z: -16, yaw: Math.PI, look: { skin: "#f5cfa8", hair: "bun", hairColor: "#c96b2c", shirt: "jacket", shirtColor: "#2f6f5e", pants: "jeans", pantsColor: "#33384a", hat: "tophat", hatColor: "#2b2d33" },
      hi: "Welcome to town! I'm the mayor. Have a look around, say hello, and help folks out. Everyone here pays in credits." },
    { id: "pip", name: "Pip", x: 14.5, z: 25, yaw: Math.PI, look: { skin: "#e7b48a", hair: "spiky", hairColor: "#2d2420", shirt: "hoodie", shirtColor: "#f0bf3a", pants: "shorts", pantsColor: "#4b5a7a", hat: "cap", hatColor: "#e5484d" },
      hi: "I hand out the plots! Every member gets one 12 by 12 plot to build anything on with the Forge." },
    { id: "biscuit", name: "Biscuit", x: -38, z: 5, yaw: 0, look: { skin: "#c98c62", hair: "short", hairColor: "#1f1a17", shirt: "stripes", shirtColor: "#3d7be0", pants: "jeans", pantsColor: "#2a3550", hat: "beanie", hatColor: "#f08cc0" },
      hi: "Snowball fight! Pick the snowball tool, aim and click. Bonus points if they never see it coming." },
    { id: "juniper", name: "Juniper", x: 36, z: 5, yaw: 0, look: { skin: "#f2c6a0", hair: "long", hairColor: "#8c5ad8", shirt: "tee", shirtColor: "#f08cc0", pants: "jeans", pantsColor: "#3b4a6b", hat: "party", hatColor: "#2fb5a6", pet: "cat" },
      hi: "Looking for a new look? My wardrobe has hats, hair, clothes and even pets. Some cost credits, the basics are free." },
    { id: "fern", name: "Farmer Fern", x: (H.fern ?? [-14.5, 25])[0], z: (H.fern ?? [-14.5, 25])[1], yaw: Math.PI, look: { skin: "#f5cfa8", hair: "long", hairColor: "#e8c26a", shirt: "stripes", shirtColor: "#2fb36b", pants: "jeans", pantsColor: "#4b5a7a", hat: "cowboy", hatColor: "#c8935a", pet: "bunny" },
      hi: "Howdy! Buy seeds here, plant them on your plot with the Garden tool (press 3), and water them. Each plant needs three drinks to grow. Neighbors can water yours too! Bring me your harvest and I'll pay well." },
    { id: "rowan", name: "Captain Rowan", x: (H.rowan ?? [41.2, 17.5])[0], z: (H.rowan ?? [41.2, 17.5])[1], yaw: -Math.PI / 2, look: { skin: "#d9a27a", hair: "short", hairColor: "#e8e2d6", shirt: "jacket", shirtColor: "#f0bf3a", pants: "jeans", pantsColor: "#2a3550", hat: "beanie", hatColor: "#2f6f5e" },
      hi: "Ahoy! Grab the fishing rod (press 5), cast into the pond and click the moment the bobber dips. Bring me your bucket and I'll pay for every fish. Some only bite at night..." }
  ];
  return L;
}

export function buildWorld(scene, L, { icon = null } = {}) {
  const H = L;
  const TX = groundTextures();
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
  const wmat = (map, scale, c = 0xffffff, o = {}) => worldUV(new T.MeshStandardMaterial({ color: c, map, roughness: 0.9, ...o }), scale);
  const shadow = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const add = (m, x, y, z) => { m.position.set(x, y, z); scene.add(m); return m; };
  const lamps = [];
  const lampMat = new T.MeshStandardMaterial({ color: 0xfff3cf, emissive: 0xffc46b, emissiveIntensity: 0.3, roughness: 0.4 });
  const windowMat = new T.MeshStandardMaterial({ color: 0x9fd3ef, emissive: 0xffb860, emissiveIntensity: 0.05, roughness: 0.15, metalness: 0.2 });

  // light (the day/night cycle in look.js moves and colors these)
  scene.fog = new T.Fog(0xd8f0ff, 80, 250);
  const hemi = new T.HemisphereLight(0xeaf6ff, 0x5f8a52, 1.1); scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff4e0, 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 180 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  // soft puffy clouds
  const clouds = new T.Group(), cloudMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.08 });
  const puff = new T.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 22; i++) {
    const c = new T.Group(), n = 4 + Math.floor(hash(i, 7) * 5);
    for (let k = 0; k < n; k++) { const b = new T.Mesh(puff, cloudMat); const s = 3 + hash(i, k) * 4; b.scale.set(s * 1.3, s * 0.75, s); b.position.set(k * 3.6 - n * 1.8, hash(i, k + 9) * 2, hash(k, i + 4) * 3); c.add(b); }
    c.position.set((hash(i, 1) - 0.5) * 380, 62 + hash(i, 2) * 30, (hash(i, 3) - 0.5) * 380 + 50); clouds.add(c);
  }
  scene.add(clouds);

  // ground: a big lawn with patches of lighter and darker grass
  {
    const g = new T.PlaneGeometry(320, 320, 160, 160), col = [], pos = g.attributes.position, C = new T.Color();
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = -pos.getY(i) + 50, n = noise(x / 18, z / 18) * 0.6 + noise(x / 5, z / 5) * 0.4; C.setHSL(0.27 + n * 0.04, 0.42 + n * 0.12, 0.72 + n * 0.22); col.push(C.r, C.g, C.b); }
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    TX.grass.repeat.set(80, 80);
    const ground = new T.Mesh(g, new T.MeshStandardMaterial({ map: TX.grass, vertexColors: true, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 50); ground.receiveShadow = true; scene.add(ground);
  }

  // terraced hills: dirt columns with a turf cap
  {
    const cols = [];
    for (let x = L.core.x0 - 30; x <= L.core.x1 + 30; x++) for (let z = L.core.z0 - 30; z <= L.core.z1 + 30; z++) { const h = L.terrain(x, z); if (h > 0) cols.push([x, z, h]); }
    const dirt = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), wmat(TX.dirt, 0.5), cols.length);
    const cap = new T.InstancedMesh(new T.BoxGeometry(1, 0.35, 1), wmat(TX.turf, 1), cols.length);
    const M = new T.Matrix4(), C = new T.Color();
    cols.forEach(([x, z, h], i) => {
      M.makeScale(1, h - 0.3, 1); M.setPosition(x + 0.5, (h - 0.3) / 2, z + 0.5); dirt.setMatrixAt(i, M);
      M.makeTranslation(x + 0.5, h - 0.175, z + 0.5); cap.setMatrixAt(i, M);
      const v = 0.86 + hash(x, z) * 0.18; C.setRGB(v, v, v); cap.setColorAt(i, C);
    });
    shadow(dirt); shadow(cap); scene.add(dirt, cap);
  }

  // plaza, paths and plot pads
  const stone = wmat(TX.cobble, 0.5);
  const plaza = new T.Mesh(new T.CylinderGeometry(17, 17, 0.12, 64), stone); plaza.receiveShadow = true; add(plaza, 0, 0.06, -2);
  const rim = shadow(new T.Mesh(new T.TorusGeometry(17, 0.18, 6, 64), mat(0xa9adb2))); rim.rotation.x = Math.PI / 2; add(rim, 0, 0.12, -2);
  const paths = [];
  const path = (x0, z0, x1, z1) => { paths.push([x0, z0, x1, z1]); const m = new T.Mesh(new T.BoxGeometry(x1 - x0, 0.1, z1 - z0), stone); m.receiveShadow = true; add(m, (x0 + x1) / 2, 0.05, (z0 + z1) / 2); };
  path(-3, 14, 3, L.plotsZ0); path(-L.width / 2 - 3, L.plotsZ0 - 3, L.width / 2 + 3, L.plotsZ0);
  path(-34, -2, -16, 2); path(16, -2, 34, 2); path(39.5, -2, 42.5, L.pond.z - 1.2); path(-3, -20, 3, -15);
  for (let c = 0; c < L.plotCols - 1; c++) { const [ox] = L.plotOrigin(c); path(ox + L.plotSize, L.plotsZ0, ox + L.plotSize + L.plotGap, L.plotsEnd); }
  for (let r = 1; r < L.plotRows; r++) { const z = L.plotsZ0 + r * (L.plotSize + L.plotGap) - L.plotGap; path(-L.width / 2, z, L.width / 2, z + L.plotGap); }
  const pads = [], padMat = wmat(TX.turf, 1, 0xe6f5dc), padMine = wmat(TX.turf, 1, 0xfff1c9);
  const postGeo = new T.BoxGeometry(0.22, 0.75, 0.22), postMat = mat(0xf4f1ea), capGeo = new T.ConeGeometry(0.2, 0.2, 4);
  for (let s = 0; s < L.plotCols * L.plotRows; s++) {
    const [ox, oz] = L.plotOrigin(s);
    const pad = new T.Mesh(new T.BoxGeometry(L.plotSize, 0.08, L.plotSize), padMat); pad.receiveShadow = true; add(pad, ox + L.plotSize / 2, 0.04, oz + L.plotSize / 2);
    for (const [cx, cz] of [[0, 0], [L.plotSize, 0], [0, L.plotSize], [L.plotSize, L.plotSize]]) { add(shadow(new T.Mesh(postGeo, postMat)), ox + cx, 0.37, oz + cz); const c = new T.Mesh(capGeo, postMat); c.rotation.y = Math.PI / 4; add(c, ox + cx, 0.85, oz + cz); }
    pads.push(pad);
  }

  // lamps: an iron post with a glowing lantern
  const lampParts = { pole: new T.CylinderGeometry(0.07, 0.1, 3.4, 8), base: new T.CylinderGeometry(0.22, 0.28, 0.35, 8), arm: new T.BoxGeometry(0.06, 0.06, 0.5), glass: new T.BoxGeometry(0.34, 0.46, 0.34), hood: new T.ConeGeometry(0.32, 0.26, 4) };
  const iron = mat(0x23262c, { roughness: 0.5, metalness: 0.5 });
  const lamp = (x, z) => {
    const g = new T.Group();
    const base = shadow(new T.Mesh(lampParts.base, iron)); base.position.y = 0.17; g.add(base);
    const pole = shadow(new T.Mesh(lampParts.pole, iron)); pole.position.y = 1.85; g.add(pole);
    const glass = new T.Mesh(lampParts.glass, lampMat); glass.position.y = 3.72; g.add(glass);
    const hood = shadow(new T.Mesh(lampParts.hood, iron)); hood.position.y = 4.07; hood.rotation.y = Math.PI / 4; g.add(hood);
    const foot = new T.Mesh(new T.BoxGeometry(0.4, 0.06, 0.4), iron); foot.position.y = 3.47; g.add(foot);
    g.position.set(x, 0, z); scene.add(g); lamps.push(new T.Vector3(x, 3.7, z));
  };
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.26, x = Math.cos(a) * 16.2, z = -2 + Math.sin(a) * 16.2; if (Math.abs(x) < 4.5 && (z > 8 || z < -14)) continue; if (Math.abs(z + 2) < 3.5 && Math.abs(x) > 12) continue; lamp(x, z); }
  for (let z = 18; z < L.plotsZ0 - 3; z += 6) { lamp(-3.6, z); lamp(3.6, z); }
  for (let x = -L.width / 2; x <= L.width / 2; x += 15) lamp(x + 0.5, L.plotsZ0 - 3.6);
  for (const sx of [-1, 1]) for (let x = 19; x <= 31; x += 6) { lamp(sx * x, 2.8); }

  // town hall
  {
    const g = new T.Group();
    const wall = shadow(new T.Mesh(new T.BoxGeometry(18, 7, 11), wmat(TX.plaster, 0.5))); wall.position.y = 3.5; g.add(wall);
    const base = shadow(new T.Mesh(new T.BoxGeometry(18.6, 1, 11.6), wmat(TX.cobble, 0.6))); base.position.y = 0.5; g.add(base);
    const front = shadow(new T.Mesh(new T.BoxGeometry(10, 6.2, 0.4), wmat(TX.brick, 0.5))); front.position.set(0, 3.1, 5.6); g.add(front);
    for (const x of [-4, -1.4, 1.4, 4]) { const col = shadow(new T.Mesh(new T.CylinderGeometry(0.35, 0.4, 6.4, 16), mat(0xf6f4ef, { roughness: 0.6 }))); col.position.set(x, 3.2, 6.4); g.add(col); const ring = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.25, 16), mat(0xe8e4dc)); ring.position.set(x, 0.12, 6.4); g.add(ring); }
    const porch = shadow(new T.Mesh(new T.BoxGeometry(11, 0.5, 2), mat(0xeeeae2))); porch.position.set(0, 6.6, 6.4); g.add(porch);
    const roof = shadow(new T.Mesh(new T.CylinderGeometry(7.6, 7.6, 19, 3, 1), wmat(TX.shingle, 0.5, 0xffffff, { flatShading: true }))); roof.rotation.z = Math.PI / 2; roof.rotation.x = Math.PI / 2; roof.scale.set(1, 1, 0.55); roof.position.y = 9; g.add(roof);
    const door = new T.Mesh(new T.BoxGeometry(2, 3.4, 0.2), wmat(TX.planks, 1, 0x9a6a46)); door.position.set(0, 1.7, 5.85); g.add(door);
    const doorGlow = new T.Mesh(new T.BoxGeometry(1.4, 0.7, 0.22), windowMat); doorGlow.position.set(0, 3, 5.86); g.add(doorGlow);
    for (const x of [-6.5, 6.5]) for (const y of [2.5, 5]) { const w = new T.Mesh(new T.BoxGeometry(2, 1.4, 0.2), windowMat); w.position.set(x, y, 5.55); g.add(w); const sill = new T.Mesh(new T.BoxGeometry(2.3, 0.15, 0.4), mat(0xffffff)); sill.position.set(x, y - 0.78, 5.6); g.add(sill); const shutterMat = mat(0x2f6f5e); for (const sx of [-1.2, 1.2]) { const sh = new T.Mesh(new T.BoxGeometry(0.35, 1.4, 0.1), shutterMat); sh.position.set(x + sx, y, 5.6); g.add(sh); } }
    for (const x of [-8.9, 8.9]) for (const z of [-2.5, 2.5]) { const w = new T.Mesh(new T.BoxGeometry(0.2, 1.4, 1.8), windowMat); w.position.set(x, 4, z); g.add(w); }
    for (let i = 0; i < 4; i++) { const st = shadow(new T.Mesh(new T.BoxGeometry(8 - i * 0.8, 0.3, 1), wmat(TX.cobble, 0.6))); st.position.set(0, 0.15 + i * 0.3, 8.6 - i * 0.8); g.add(st); }
    g.position.set(0, 0, -26); scene.add(g);
    lamps.push(new T.Vector3(0, 4, -18.5));
  }
  // flag with the server's icon
  let flag = null;
  {
    add(shadow(new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 8.5, 10), iron)), 8, 4.25, -18);
    add(new T.Mesh(new T.SphereGeometry(0.16, 10, 8), mat(0xf0bf3a, { metalness: 0.7, roughness: 0.3 })), 8, 8.6, -18);
    const fg = new T.PlaneGeometry(2.6, 1.7, 14, 6); fg.translate(1.3, 0, 0);
    const fm = mat(0x2b2d33, { side: T.DoubleSide, roughness: 0.9 });
    flag = new T.Mesh(fg, fm); flag.castShadow = true; add(flag, 8.08, 7.6, -18);
    flag.userData.base = Float32Array.from(fg.attributes.position.array);
    if (icon) { const ld = new T.TextureLoader(); ld.setCrossOrigin("anonymous"); ld.load(icon, t => { t.colorSpace = T.SRGBColorSpace; fm.map = t; fm.color.setHex(0xffffff); fm.needsUpdate = true; }, undefined, () => {}); }
  }
  // fountain with moving water and a little spray
  let water = null, spray = null;
  {
    const marble = mat(0xe3e5e8, { roughness: 0.5 });
    add(shadow(new T.Mesh(new T.CylinderGeometry(3, 3.25, 1, 32), marble)), 0, 0.5, 0);
    add(shadow(new T.Mesh(new T.TorusGeometry(3, 0.16, 8, 40), marble)), 0, 1, 0).rotation.x = Math.PI / 2;
    const rip = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); x.fillStyle = "#3aa8f0"; x.fillRect(0, 0, 64, 64); x.strokeStyle = "rgba(255,255,255,.35)"; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(hash(i, 3) * 64, hash(i, 4) * 64, 3 + hash(i, 5) * 9, 0, 7); x.stroke(); } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.repeat.set(2, 2); return t; })();
    water = new T.Mesh(new T.CylinderGeometry(2.8, 2.8, 0.1, 32), mat(0xffffff, { map: rip, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.9, emissive: 0x0d4f80, emissiveIntensity: 0.35 })); add(water, 0, 0.92, 0); water.userData.noAO = true;
    add(shadow(new T.Mesh(new T.CylinderGeometry(0.45, 0.7, 2.4, 16), marble)), 0, 1.6, 0);
    add(shadow(new T.Mesh(new T.CylinderGeometry(1.4, 0.55, 0.5, 24), marble)), 0, 2.9, 0);
    const pg = new T.BufferGeometry(), n = 90, p = new Float32Array(n * 3); pg.setAttribute("position", new T.BufferAttribute(p, 3));
    spray = new T.Points(pg, new T.PointsMaterial({ color: 0xd8f2ff, size: 0.12, transparent: true, opacity: 0.85, depthWrite: false })); spray.frustumCulled = false; spray.userData.seed = Array.from({ length: n }, (_, i) => [hash(i, 1) * Math.PI * 2, 0.6 + hash(i, 2) * 0.6, hash(i, 3)]); add(spray, 0, 0, 0);
  }
  // fishing pond: rocks round the edge, a wooden dock, reeds and lily pads
  let pondWater = null;
  {
    const P = L.pond, D = L.dock;
    const rip = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"); const g = x.createRadialGradient(64, 64, 10, 64, 64, 90); g.addColorStop(0, "#2a86c9"); g.addColorStop(1, "#1d6aa6"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.strokeStyle = "rgba(255,255,255,.22)"; x.lineWidth = 1.5; for (let i = 0; i < 26; i++) { x.beginPath(); const cx = hash(i, 8) * 128, cy = hash(i, 9) * 128, r = 4 + hash(i, 10) * 14; x.arc(cx, cy, r, 0.3, 2.4); x.stroke(); } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.repeat.set(3, 3); return t; })();
    const bed = new T.Mesh(new T.CircleGeometry(P.r + 0.4, 48), mat(0x6f5a3e, { roughness: 1 })); bed.rotation.x = -Math.PI / 2; add(bed, P.x, 0.015, P.z);
    pondWater = new T.Mesh(new T.CircleGeometry(P.r, 48), new T.MeshStandardMaterial({ map: rip, color: 0xffffff, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.92, emissive: 0x08355a, emissiveIntensity: 0.4 }));
    pondWater.rotation.x = -Math.PI / 2; pondWater.receiveShadow = true; pondWater.userData.noAO = true; add(pondWater, P.x, 0.07, P.z);
    const rock = new T.DodecahedronGeometry(1, 0), rockMat = mat(0x8e959c, { flatShading: true });
    for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; const x = P.x + Math.cos(a) * (P.r + 0.35), z = P.z + Math.sin(a) * (P.r + 0.35); if (x < P.x - P.r + 1 && Math.abs(z - P.z) < 1.6) continue; const r = shadow(new T.Mesh(rock, rockMat)); r.scale.set(0.45 + hash(i, 1) * 0.35, 0.3 + hash(i, 2) * 0.25, 0.45 + hash(i, 3) * 0.3); r.rotation.set(hash(i, 4) * 3, hash(i, 5) * 3, 0); add(r, x, 0.12, z); }
    const wood = wmat(TX.planks, 1, 0xc9a06e), dark = mat(0x6e4a2c);
    for (let x = D.x0; x < D.x1; x += 0.6) { const pl = shadow(new T.Mesh(new T.BoxGeometry(0.56, 0.12, D.z1 - D.z0), wood)); pl.position.set(x + 0.3, 0.13 + (hash(x * 10 | 0, 2) - 0.5) * 0.03, (D.z0 + D.z1) / 2); pl.rotation.x = (hash(x * 10 | 0, 3) - 0.5) * 0.03; scene.add(pl); }
    for (let x = D.x0 + 0.4; x <= D.x1; x += 2.4) for (const z of [D.z0 + 0.1, D.z1 - 0.1]) add(shadow(new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 1.1, 8), dark)), x, 0.3, z);
    for (const z of [D.z0 + 0.1, D.z1 - 0.1]) { const rail = shadow(new T.Mesh(new T.BoxGeometry(D.x1 - D.x0 - 3.2, 0.08, 0.08), dark)); rail.position.set((D.x0 + D.x1) / 2 + 1.6, 0.8, z); scene.add(rail); for (let x = D.x0 + 3.2; x <= D.x1; x += 1.6) add(shadow(new T.Mesh(new T.BoxGeometry(0.08, 0.6, 0.08), dark)), x, 0.5, z); }
    // reeds and cattails
    const reedMat = windy(new T.MeshStandardMaterial({ color: 0x5f8f3a, roughness: 1 }), 0.12, 0), tail = mat(0x6e4a2c);
    for (let i = 0; i < 70; i++) { const a = hash(i, 21) * Math.PI * 2; if (Math.cos(a) < -0.75) continue; const rr = P.r - 0.4 - hash(i, 22) * 1.2, x = P.x + Math.cos(a) * rr, z = P.z + Math.sin(a) * rr, hgt = 0.8 + hash(i, 23) * 1; const reed = new T.Mesh(new T.CylinderGeometry(0.025, 0.04, hgt, 4), reedMat); reed.position.set(x, hgt / 2, z); reed.rotation.z = (hash(i, 24) - 0.5) * 0.25; scene.add(reed); if (hash(i, 25) < 0.35) { const c = new T.Mesh(new T.CapsuleGeometry(0.06, 0.18, 2, 6), tail); c.position.set(x, hgt, z); scene.add(c); } }
    const lily = new T.CircleGeometry(0.42, 10, 0.4, Math.PI * 1.8), lilyMat = mat(0x3f8f3d, { side: T.DoubleSide }), bloom = mat(0xf7c6dc, { emissive: 0x3a1020, emissiveIntensity: 0.2 });
    for (let i = 0; i < 14; i++) { const a = hash(i, 31) * Math.PI * 2, rr = 1.5 + hash(i, 32) * (P.r - 2.5), x = P.x + Math.cos(a) * rr, z = P.z + Math.sin(a) * rr; if (Math.abs(z - P.z) < 1.8 && x < P.x) continue; const l = new T.Mesh(lily, lilyMat); l.rotation.set(-Math.PI / 2, 0, hash(i, 33) * 6); add(l, x, 0.09, z); if (hash(i, 34) < 0.35) add(new T.Mesh(new T.IcosahedronGeometry(0.13, 0), bloom), x + 0.1, 0.18, z); }
    // a little bait shed for Rowan
    const shed = new T.Group(); const sw = shadow(new T.Mesh(new T.BoxGeometry(2.6, 2.2, 2), wmat(TX.planks, 1, 0x8fb3c9))); sw.position.y = 1.1; shed.add(sw);
    const sr = shadow(new T.Mesh(new T.ConeGeometry(2.1, 1, 4), mat(0xe5484d, { flatShading: true }))); sr.position.y = 2.7; sr.rotation.y = Math.PI / 4; shed.add(sr);
    const sign = labelSprite("Bait & Tackle", { bg: "#ffffff", fg: "#1d2f4f", w: 3 }); sign.position.set(0, 3.6, 0); shed.add(sign);
    shed.position.set((H.rowan ?? [41.2, 17.5])[0] - 2.2, 0, (H.rowan ?? [41.2, 17.5])[1] + 2.4); scene.add(shed);
    lamp(D.x0 + 0.2, D.z0 - 0.5);
  }

  // booths for Pip, Biscuit and Juniper: striped awnings
  const stripeTex = c => { const k = document.createElement("canvas"); k.width = 64; k.height = 8; const x = k.getContext("2d"); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "#ffffff" : c; x.fillRect(i * 8, 0, 8, 8); } const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; return t; };
  const booth = (x, z, color, sign) => {
    const g = new T.Group();
    const counter = shadow(new T.Mesh(new T.BoxGeometry(5, 1.2, 1.4), wmat(TX.planks, 1))); counter.position.y = 0.6; g.add(counter);
    const top = shadow(new T.Mesh(new T.BoxGeometry(5.3, 0.12, 1.6), mat(0x8a5a36))); top.position.y = 1.26; g.add(top);
    for (const sx of [-2.3, 2.3]) { const p = shadow(new T.Mesh(new T.BoxGeometry(0.2, 3, 0.2), mat(0x7a5232))); p.position.set(sx, 1.5, -0.6); g.add(p); }
    const awning = shadow(new T.Mesh(new T.BoxGeometry(5.6, 0.18, 2.2), mat(0xffffff, { map: stripeTex(color) }))); awning.position.set(0, 3.1, 0); awning.rotation.x = -0.18; g.add(awning);
    const tag = labelSprite(sign, { bg: "#ffffff", fg: "#1d2f4f", w: 3.2 }); tag.position.set(0, 3.9, 0); g.add(tag);
    for (let i = 0; i < 3; i++) { const crate = shadow(new T.Mesh(new T.BoxGeometry(0.6, 0.6, 0.6), wmat(TX.planks, 1.5))); crate.position.set(-1.6 + i * 0.7, 1.62, 0.1); crate.rotation.y = hash(i, x | 0) * 0.5; if (i === 1) g.add(crate); }
    g.position.set(x, 0, z); scene.add(g); return g;
  };
  booth(14.5, 21, "#f0bf3a", "Plots");
  booth(-14.5, 21, "#2fb36b", "Seeds");
  booth(-38, 0, "#3d7be0", "Snowballs").rotation.y = Math.PI / 2;
  booth(36, 0, "#f08cc0", "Wardrobe").rotation.y = -Math.PI / 2;
  // snowy corner for the snowball field
  { const snow = new T.Mesh(new T.CircleGeometry(12, 40), mat(0xf4f8ff, { roughness: 1 })); snow.rotation.x = -Math.PI / 2; add(snow, -42, 0.03, 10); snow.receiveShadow = true;
    for (let i = 0; i < 8; i++) { const a = hash(i, 31) * 6.3, r = 4 + hash(i, 32) * 7; const m = shadow(new T.Mesh(new T.SphereGeometry(0.5 + hash(i, 33) * 0.6, 12, 8), mat(0xffffff, { roughness: 1 }))); m.scale.y = 0.55; add(m, -42 + Math.cos(a) * r, 0.1, 10 + Math.sin(a) * r); } }
  // benches
  const bench = (x, z, r) => { const g = new T.Group(); const wood = wmat(TX.planks, 2, 0xd9a46c); for (const dz of [-0.2, 0.05, 0.3]) { const slat = shadow(new T.Mesh(new T.BoxGeometry(2.4, 0.08, 0.2), wood)); slat.position.set(0, 0.55, dz - 0.05); g.add(slat); } for (const dy of [0.85, 1.1]) { const back = shadow(new T.Mesh(new T.BoxGeometry(2.4, 0.16, 0.08), wood)); back.position.set(0, dy, -0.32); g.add(back); } for (const sx of [-1.05, 1.05]) { const leg = shadow(new T.Mesh(new T.BoxGeometry(0.1, 1.1, 0.7), iron)); leg.position.set(sx, 0.5, -0.05); g.add(leg); } g.position.set(x, 0, z); g.rotation.y = r; scene.add(g); };
  bench(-9, 10, Math.PI * 0.85); bench(9, 10, -Math.PI * 0.85); bench(-12, -10, Math.PI * 0.3); bench(12, -10, -Math.PI * 0.3); bench(-13.5, 1.5, Math.PI * 0.55); bench(13.5, 1.5, -Math.PI * 0.55);

  // keeps grass, flowers and trees off paths, plots and buildings
  const busy = (x, z, m = 0) => Math.hypot(x, z + 2) < 18.5 + m
    || (x > -L.width / 2 - 4 - m && x < L.width / 2 + 4 + m && z > L.plotsZ0 - 4.5 - m && z < L.plotsEnd + 3 + m)
    || paths.some(([x0, z0, x1, z1]) => x > x0 - 0.6 - m && x < x1 + 0.6 + m && z > z0 - 0.6 - m && z < z1 + 0.6 + m)
    || L.walls.some(([x0, z0, x1, z1]) => x > x0 - 1.5 - m && x < x1 + 1.5 + m && z > z0 - 1.5 - m && z < z1 + 1.5 + m)
    || Math.hypot(x - L.pond.x, z - L.pond.z) < L.pond.r + 1.5 + m || Math.hypot(x + 42, z - 10) < 12.5 + m || Math.hypot(x - 14.5, z - 21) < 4 + m || Math.hypot(x + 14.5, z - 21) < 4 + m || Math.hypot(x + 38, z) < 4 + m || Math.hypot(x - 36, z) < 4 + m;
  const inCore = (x, z) => x > L.core.x0 + 1 && x < L.core.x1 - 1 && z > L.core.z0 + 1 && z < L.core.z1 - 1;

  // trees: pines and round leafy trees in a few shades, swaying a little
  const pines = [0x2f6f55, 0x2a6650, 0x387a5c].map(c => windy(new T.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9 }), 0.035, 1));
  const leafy = [0x3e9a3e, 0x4caa44, 0x35883a, 0xf09ac0, 0xe0893a].map(c => windy(new T.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9 }), 0.03, 1.5));
  const bark = mat(0x6e4a2c, { roughness: 1 }), cone = new T.ConeGeometry(1, 1, 8), blob = new T.IcosahedronGeometry(1, 1), trunkG = new T.CylinderGeometry(0.7, 1, 1, 7);
  const tree = (x, z, kind, s = 1, seed = 0) => {
    const g = new T.Group(), gy = L.terrain(Math.floor(x), Math.floor(z));
    const trunk = shadow(new T.Mesh(trunkG, bark)); trunk.scale.set(0.28 * s, 1.7 * s, 0.28 * s); trunk.position.y = 0.85 * s; g.add(trunk);
    if (kind === 0) { const m = pines[seed % 3]; for (let k = 0; k < 4; k++) { const c = shadow(new T.Mesh(cone, m)); const r = (1.75 - k * 0.36) * s; c.scale.set(r, 1.7 * s, r); c.position.y = (1.75 + k * 0.95) * s; c.rotation.y = k * 0.4; g.add(c); } }
    else { const m = leafy[hash(seed, 5) < 0.12 ? 3 : hash(seed, 6) < 0.1 ? 4 : seed % 3]; const n = 4 + (seed % 3);
      for (let k = 0; k < n; k++) { const c = shadow(new T.Mesh(blob, m)); const r = (k ? 0.85 + hash(seed, k) * 0.45 : 1.45) * s, a = k * 2.4; c.scale.setScalar(r); c.position.set(k ? Math.cos(a) * 0.9 * s : 0, (k ? 2.4 + hash(k, seed) * 1.1 : 2.9) * s, k ? Math.sin(a) * 0.9 * s : 0); g.add(c); } }
    g.position.set(x, gy, z); g.rotation.y = hash(x | 0, z | 0) * 6; scene.add(g);
  };
  for (let i = 0; i < 190; i++) {
    const x = (hash(i, 11) - 0.5) * 240, z = (hash(i, 12) - 0.5) * 310 + 50;
    if (busy(x, z, 2) || (Math.abs(x) < 12 && z > -36 && z < -14)) continue;
    tree(x, z, hash(i, 13) < 0.55 ? 0 : 1, 0.9 + hash(i, 14) * 0.8, i);
  }

  // grass tufts and flowers, instanced so there can be thousands
  {
    const blades = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
      for (let i = 0; i < 26; i++) { const bx = 4 + hash(i, 1) * 56, hgt = 30 + hash(i, 2) * 32, lean = (hash(i, 3) - 0.5) * 14; x.fillStyle = ["#4c9632", "#6cbc4a", "#5aa83a", "#7fcb58"][i % 4]; x.beginPath(); x.moveTo(bx - 2.5, 64); x.quadraticCurveTo(bx + lean * 0.3, 64 - hgt * 0.6, bx + lean, 64 - hgt); x.quadraticCurveTo(bx + lean * 0.3 + 1, 64 - hgt * 0.5, bx + 2.5, 64); x.fill(); }
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
    const flowerT = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
      x.strokeStyle = "#4c9632"; x.lineWidth = 3; for (const fx of [16, 34, 50]) { x.beginPath(); x.moveTo(fx, 64); x.lineTo(fx + 2, 30); x.stroke(); }
      const cols = ["#ff6b9a", "#ffd43b", "#ffffff", "#b197fc", "#74c0fc", "#ff922b"];
      [[18, 28], [36, 22], [52, 32]].forEach(([fx, fy], i) => { x.fillStyle = cols[i * 2 % cols.length]; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; x.beginPath(); x.arc(fx + Math.cos(a) * 5, fy + Math.sin(a) * 5, 4.2, 0, 7); x.fill(); } x.fillStyle = "#ffd43b"; x.beginPath(); x.arc(fx, fy, 3, 0, 7); x.fill(); });
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
    const cross = (w, h) => { const a = new T.PlaneGeometry(w, h); a.translate(0, h / 2, 0); const b = a.clone(); b.rotateY(Math.PI / 2); const g = mergeTwo(a, b); const nrm = g.attributes.normal; for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0); return g; };
    const place = (geo, tex, count, seed, scaleMin, scaleRange, tint) => {
      const m = windy(new T.MeshStandardMaterial({ map: tex, alphaTest: 0.5, side: T.DoubleSide, roughness: 1 }), 0.22, 0);
      const mesh = new T.InstancedMesh(geo, m, count), M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(), P = new T.Vector3(), C = new T.Color(), up = new T.Vector3(0, 1, 0);
      let n = 0;
      for (let i = 0; n < count && i < count * 6; i++) {
        const x = (hash(i, seed) - 0.5) * 150, z = L.core.z0 + hash(seed, i) * (L.core.z1 - L.core.z0);
        if (!inCore(x, z) || busy(x, z)) continue;
        const s = scaleMin + hash(i, seed + 1) * scaleRange; Q.setFromAxisAngle(up, hash(i, seed + 2) * 6.28); S.set(s, s, s); P.set(x, 0, z); M.compose(P, Q, S); mesh.setMatrixAt(n, M);
        const v = tint ? 0.85 + hash(i, seed + 3) * 0.3 : 1; mesh.setColorAt(n, C.setRGB(v, v, v)); n++;
      }
      mesh.count = n; mesh.receiveShadow = true; mesh.userData.noAO = true; scene.add(mesh);
    };
    place(cross(0.9, 0.55), blades, 9000, 51, 0.7, 0.7, true);
    place(cross(0.7, 0.6), flowerT, 900, 61, 0.7, 0.5, false);
  }
  // bushes along the plaza
  { const bm = windy(new T.MeshStandardMaterial({ color: 0x3f8f3d, flatShading: true, roughness: 0.9 }), 0.02, 0);
    for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2, r = 19.4 + hash(i, 41) * 0.6, x = Math.cos(a) * r, z = -2 + Math.sin(a) * r; if (busy(x, z) && Math.hypot(x, z + 2) > 19) continue; if (Math.abs(x) < 4.5 || Math.abs(z + 2) < 3.2) continue; const b = shadow(new T.Mesh(blob, bm)); b.scale.set(0.8 + hash(i, 42) * 0.4, 0.6 + hash(i, 43) * 0.3, 0.8); add(b, x, 0.35, z); } }
  // the hidden snowman, tucked behind the trees in a far corner
  {
    const [sx, , sz] = L.snowman, g = new T.Group(), snowMat = mat(0xffffff, { roughness: 1 });
    [[0.9, 0.9], [0.65, 2.2], [0.45, 3.1]].forEach(([r, y]) => { const b = shadow(new T.Mesh(new T.SphereGeometry(r, 16, 12), snowMat)); b.position.y = y; g.add(b); });
    const nose = new T.Mesh(new T.ConeGeometry(0.09, 0.45, 8), mat(0xf38b3c)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 3.1, 0.55); g.add(nose);
    for (const ex of [-0.15, 0.15]) { const e = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), mat(0x111111)); e.position.set(ex, 3.25, 0.4); g.add(e); }
    const hat = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 0.45, 12), mat(0x2b2d33)); hat.position.y = 3.65; g.add(hat);
    g.position.set(sx, 0, sz); g.rotation.y = 0.8; scene.add(g);
  }

  /** Per-frame bits: the flag waves, the water moves, the fountain sprays. */
  function tick(t) {
    const pos = flag.geometry.attributes.position, b = flag.userData.base;
    for (let i = 0; i < pos.count; i++) { const x = b[i * 3]; pos.setZ(i, Math.sin(t * 3.2 - x * 2.2) * 0.14 * x / 2.6); }
    pos.needsUpdate = true; flag.geometry.computeVertexNormals();
    water.material.map.offset.set(Math.sin(t * 0.3) * 0.2, t * 0.04);
    pondWater.material.map.offset.set(Math.sin(t * 0.13) * 0.3, t * 0.015);
    const p = spray.geometry.attributes.position;
    spray.userData.seed.forEach(([a, sp, ph], i) => { const k = (t * 0.7 + ph) % 1; p.setXYZ(i, Math.cos(a) * sp * k * 1.6, 3.2 + k * 1.6 - k * k * 3.4, Math.sin(a) * sp * k * 1.6); });
    p.needsUpdate = true;
  }
  return { sun, hemi, clouds, pads, padMat, padMine, lamps, lampMat, windowMat, tick, waterY: 0.07 };
}

/** Joins two non-indexed-compatible geometries (position, normal, uv) into one. */
function mergeTwo(a, b) {
  const g = new T.BufferGeometry(), A = a.toNonIndexed(), B = b.toNonIndexed();
  for (const k of ["position", "normal", "uv"]) { const x = A.attributes[k], y = B.attributes[k]; const arr = new Float32Array(x.array.length + y.array.length); arr.set(x.array, 0); arr.set(y.array, x.array.length); g.setAttribute(k, new T.BufferAttribute(arr, x.itemSize)); }
  return g;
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
  let petKind = null;
  const setPet = kind => {
    kind = kind && kind !== "none" && PET_LOOK[kind] ? kind : null; if (kind === petKind) return;
    if (C.pet) { C.pet.parent?.remove(C.pet); C.pet = null; }
    petKind = kind; if (kind) C.pet = makePet(kind);
  };
  const C = { root, body, rig, tag, phase: Math.random() * 6, emote: null, emoteT: 0, bubble: null, bubbleT: 0, pet: null, setLook: L => { dress(L); setPet(L.pet); }, dispose: () => { C.pet?.parent?.remove(C.pet); } };
  setPet(look.pet);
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

// ---------- pets: little friends that trot along behind you ----------
const PET_LOOK = {
  duck: { body: 0xffd43b, accent: 0xf38b3c, kind: "bird" },
  penguin: { body: 0x2b2d33, belly: 0xffffff, accent: 0xf38b3c, kind: "bird" },
  bunny: { body: 0xf4f1ea, inner: 0xf6b6c8, kind: "bunny" },
  cat: { body: 0xf0a257, kind: "cat" },
  dog: { body: 0xb5824f, ear: 0x6e4a2c, belly: 0xe8d2b4, kind: "dog" },
  fox: { body: 0xe8742c, belly: 0xffffff, kind: "fox" }
};
export function makePet(kind) {
  const P = PET_LOOK[kind]; if (!P) return null;
  const g = new T.Group(), body = new T.Group(); g.add(body);
  const M = c => new T.MeshStandardMaterial({ color: c, roughness: 0.7 });
  const sph = new T.SphereGeometry(1, 14, 10), box = new T.BoxGeometry(1, 1, 1), cone = new T.ConeGeometry(1, 1, 8), eye = M(0x111111), legs = [];
  const put = (geo, mt, x, y, z, sx, sy, sz, parent = body) => { const m = new T.Mesh(geo, mt); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m; };
  const head = new T.Group(); body.add(head);
  let tail = null;
  if (P.kind === "bird") {
    put(sph, M(P.body), 0, 0.32, 0, 0.26, 0.3, 0.26);
    if (P.belly) put(sph, M(P.belly), 0, 0.3, 0.09, 0.2, 0.25, 0.2);
    head.position.set(0, 0.62, 0.02);
    put(sph, M(P.body), 0, 0, 0, 0.17, 0.17, 0.17, head);
    put(cone, M(P.accent), 0, -0.02, 0.2, 0.06, 0.14, 0.06, head).rotation.x = Math.PI / 2;
    for (const sx of [-0.07, 0.07]) put(sph, eye, sx, 0.05, 0.14, 0.025, 0.025, 0.025, head);
    for (const sx of [-0.09, 0.09]) legs.push(put(box, M(P.accent), sx, 0.03, 0.05, 0.08, 0.04, 0.14));
    for (const sx of [-1, 1]) put(sph, M(P.body), sx * 0.24, 0.34, -0.02, 0.06, 0.18, 0.14).rotation.z = sx * 0.2;
  } else {
    const fur = M(P.body), long = P.kind !== "bunny";
    put(sph, fur, 0, 0.32, 0, 0.2, 0.19, long ? 0.32 : 0.24);
    if (P.belly) put(sph, M(P.belly), 0, 0.27, 0.05, 0.16, 0.14, 0.25);
    head.position.set(0, 0.5, long ? 0.3 : 0.2);
    put(sph, fur, 0, 0, 0, 0.17, 0.16, 0.17, head);
    if (P.kind === "dog" || P.kind === "fox") put(sph, M(P.belly ?? P.body), 0, -0.04, 0.14, 0.08, 0.07, 0.1, head);
    put(sph, eye, 0, -0.01, 0.235, 0.025, 0.022, 0.02, head);
    for (const sx of [-0.07, 0.07]) put(sph, eye, sx, 0.04, 0.14, 0.025, 0.03, 0.025, head);
    if (P.kind === "bunny") for (const sx of [-0.06, 0.06]) { put(sph, fur, sx, 0.22, -0.02, 0.045, 0.16, 0.03, head); put(sph, M(P.inner), sx, 0.22, 0.012, 0.025, 0.12, 0.02, head); }
    else if (P.kind === "dog") for (const sx of [-1, 1]) put(sph, M(P.ear), sx * 0.15, 0.02, -0.02, 0.05, 0.12, 0.08, head).rotation.z = sx * 0.3;
    else for (const sx of [-1, 1]) put(cone, fur, sx * 0.08, 0.16, 0, 0.06, 0.12, 0.04, head);
    for (const [sx, sz] of [[-0.1, 0.18], [0.1, 0.18], [-0.1, -0.18], [0.1, -0.18]]) legs.push(put(box, fur, sx, 0.08, long ? sz : sz * 0.6, 0.08, 0.16, 0.08));
    if (P.kind === "bunny") tail = put(sph, M(0xffffff), 0, 0.32, -0.25, 0.08, 0.08, 0.08);
    else { tail = new T.Group(); tail.position.set(0, 0.4, -0.3); body.add(tail); put(sph, fur, 0, 0.02, -0.12, 0.06, 0.06, P.kind === "fox" ? 0.2 : 0.16, tail); if (P.kind === "fox") put(sph, M(0xffffff), 0, 0.02, -0.3, 0.05, 0.05, 0.07, tail); tail.rotation.x = P.kind === "cat" ? -0.9 : P.kind === "dog" ? -0.5 : -0.2; }
  }
  g.userData = { kind: P.kind, body, head, legs, tail, phase: Math.random() * 6, x: 0, z: 0, yaw: 0, init: false };
  return g;
}
/** Keeps a pet trotting along just behind and beside its owner. */
export function updatePet(C, dt, now) {
  const pet = C.pet; if (!pet) return;
  if (!pet.parent && C.root.parent) C.root.parent.add(pet);
  const u = pet.userData, r = C.root, yaw = r.rotation.y;
  const tx = r.position.x - Math.sin(yaw) * 1.2 + Math.cos(yaw) * 0.8, tz = r.position.z - Math.cos(yaw) * 1.2 - Math.sin(yaw) * 0.8;
  if (!u.init) { u.x = tx; u.z = tz; u.yaw = yaw; u.init = true; }
  const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz);
  let speed = 0;
  if (d > 14) { u.x = tx; u.z = tz; }
  else if (d > 0.3) { const k = Math.min(1, dt * (d > 5 ? 6 : 3.2)); u.x += dx * k; u.z += dz * k; speed = d * 3.2; u.yaw = Math.atan2(dx, dz); }
  else u.yaw = yaw;
  pet.position.set(u.x, r.position.y, u.z);
  const turn = Math.atan2(Math.sin(u.yaw - pet.rotation.y), Math.cos(u.yaw - pet.rotation.y)); pet.rotation.y += turn * Math.min(1, dt * 7);
  const move = Math.min(1, speed / 3);
  u.phase += dt * (3 + speed * 2.2);
  if (u.kind === "bunny") u.body.position.y = Math.abs(Math.sin(u.phase * 0.8)) * 0.28 * move;
  else if (u.kind === "bird") { u.body.rotation.z = Math.sin(u.phase) * 0.16 * move; u.legs.forEach((l, i) => { l.position.z = 0.05 + Math.sin(u.phase + i * Math.PI) * 0.06 * move; }); }
  else { u.legs.forEach((l, i) => { l.rotation.x = Math.sin(u.phase + ((i === 0 || i === 3) ? 0 : Math.PI)) * 0.8 * move; }); u.body.position.y = Math.abs(Math.sin(u.phase)) * 0.035 * move; }
  u.head.rotation.y = Math.sin(now * 0.0011 + u.phase) * 0.3 * (1 - move);
  if (u.tail && u.kind !== "bunny") u.tail.rotation.y = Math.sin(now * (u.kind === "dog" ? 0.02 : 0.006)) * 0.5;
}

// ---------- crops: a model for each crop at each of its four stages ----------
const cropMats = {}, CG = { sph: new T.SphereGeometry(1, 10, 8), cone: new T.ConeGeometry(1, 1, 6), cyl: new T.CylinderGeometry(1, 1, 1, 6) }, soilMat = new T.MeshStandardMaterial({ color: 0x6e4a2c, roughness: 1 });
const cm = (c, o = {}) => (cropMats[c + JSON.stringify(o)] ??= windy(new T.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true, ...o }), 0.08, 0));
export function cropModel(c, st) {
  const g = new T.Group(), leaf = cm(0x4caa44), dark = cm(0x2f7d37), soil = soilMat;
  const put = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
  const { sph, cone, cyl } = CG;
  put(sph, soil, 0.5, 0.02, 0.5, 0.36, 0.08, 0.36).castShadow = false;
  if (st === 0) { put(sph, cm(0xe0c47a), 0.5, 0.08, 0.5, 0.05, 0.04, 0.05); return g; }
  const h = st === 1 ? 0.25 : st === 2 ? 0.5 : 0.7;
  const leaves = (n, len, y = 0.08) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const l = put(sph, i % 2 ? leaf : dark, 0.5 + Math.cos(a) * len * 0.5, y + len * 0.35, 0.5 + Math.sin(a) * len * 0.5, 0.06, len * 0.45, 0.14); l.rotation.set(Math.sin(a) * 0.7, -a, Math.cos(a) * -0.7); } };
  if (st === 1) { leaves(2, 0.25); return g; }
  switch (c) {
    case "carrot": leaves(st === 2 ? 4 : 6, h * 0.9); if (st === 3) put(cone, cm(0xf38b3c), 0.5, 0.06, 0.5, 0.09, 0.14, 0.09).rotation.x = Math.PI; break;
    case "sunflower": { put(cyl, leaf, 0.5, h * 1.2 / 2 + 0.05, 0.5, 0.035, h * 1.2, 0.035); leaves(4, 0.3, 0.1); if (st === 3) { const y = h * 1.2 + 0.1; put(cyl, cm(0x6e4a2c), 0.5, y, 0.56, 0.12, 0.05, 0.12).rotation.x = Math.PI / 2 - 0.3; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; put(sph, cm(0xffd43b), 0.5 + Math.cos(a) * 0.17, y + Math.sin(a) * 0.17 * 0.95, 0.59, 0.07, 0.035, 0.02).rotation.z = a; } } else put(sph, leaf, 0.5, h * 1.2 + 0.08, 0.5, 0.07, 0.07, 0.07); break; }
    case "tomato": case "strawberry": { leaves(st === 2 ? 5 : 7, c === "tomato" ? h : h * 0.7); if (c === "tomato") put(cyl, cm(0x8a6440), 0.5, h * 0.6, 0.5, 0.02, h * 1.2, 0.02);
      if (st === 3) for (let i = 0; i < (c === "tomato" ? 4 : 6); i++) { const a = i * 1.7; const fr = put(c === "tomato" ? sph : cone, cm(0xe5484d, { emissive: 0x3a0505 }), 0.5 + Math.cos(a) * 0.2, c === "tomato" ? 0.25 + (i % 3) * 0.16 : 0.08, 0.5 + Math.sin(a) * 0.2, c === "tomato" ? 0.08 : 0.05, c === "tomato" ? 0.08 : 0.07, c === "tomato" ? 0.08 : 0.05); if (c === "strawberry") fr.rotation.x = Math.PI; } break; }
    case "pumpkin": { leaves(st === 2 ? 4 : 5, 0.45); if (st === 3) { const pm = cm(0xf38b3c); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; put(sph, pm, 0.5 + Math.cos(a) * 0.1, 0.24, 0.5 + Math.sin(a) * 0.1, 0.22, 0.2, 0.22); } put(cyl, cm(0x5e7a2a), 0.5, 0.48, 0.5, 0.035, 0.12, 0.035); } else put(sph, cm(0x8fbf4a), 0.5, 0.1, 0.5, 0.1, 0.09, 0.1); break; }
    case "goldcorn": { const stalkH = st === 2 ? 0.9 : 1.5; put(cyl, cm(0x7fb34a), 0.5, stalkH / 2 + 0.04, 0.5, 0.04, stalkH, 0.04); for (let i = 0; i < 4; i++) { const l = put(sph, i % 2 ? leaf : dark, 0.5 + (i % 2 ? 0.14 : -0.14), 0.3 + i * stalkH * 0.18, 0.5, 0.04, 0.3, 0.08); l.rotation.z = i % 2 ? -0.7 : 0.7; }
      if (st === 3) for (const sx of [-1, 1]) { const cob = put(sph, cm(0xffd43b, { emissive: 0xffb800, emissiveIntensity: 0.6, metalness: 0.4, roughness: 0.35 }), 0.5 + sx * 0.1, stalkH * 0.62, 0.5, 0.06, 0.16, 0.06); cob.rotation.z = sx * -0.35; } break; }
    default: leaves(4, h);
  }
  return g;
}
