// Blocklands in the player's browser. The terrain is built right here from the world's seed (the same way the server
// builds it), cut into 16 x 16 chunks and turned into meshes a few at a time so the game never stalls. You move
// yourself; everyone else, the monsters and their arrows come from the server ten times a second.
import * as T from "./three-0.187-full.js";
import { voxGeo } from "./voxkit.js";
import { useMenu, onSettings } from "./gamemenu.js";
import { makeWorld, moveBody, boxHits, raycast, solid, opaque, placeable, ANIMALS, CHEST_SLOTS, ARROW, needsFloor, digTime, damageOf, itemName, stackOf, daylight, isNight,
  BLOCKS, ITEMS, RECIPES, MOBS, ARMOR_SLOTS, B, CH, H, REACH, MAX_HP, PLAYER, LOOT, RARITY, ckey } from "./realmworld.js";

const touchy = () => window.matchMedia?.("(pointer: coarse)").matches;
// The block textures ride along in this file (they're tiny), so they can never be held up or blocked on the way in.
const ATLAS = "data:image/png;base64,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";
const loader = new T.GLTFLoader(), glbs = {};
const glb = name => (glbs[name] ??= new Promise((ok, no) => loader.load(`./models/kaykit/${name}.glb`, ok, undefined, no)));
let realmData = null;
const loadRealm = () => (realmData ??= fetch("./models/realm.json").then(r => r.json()));
const SHADE = [0.8, 0.8, 1, 0.55, 0.68, 0.68]; // +x -x +y -y +z -z
// each face: its normal and its corners as seen from outside (bottom-left, bottom-right, top-right, top-left)
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] }
];
const CORNER_UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
const AO = [0.5, 0.66, 0.83, 1];
const tileUV = (c, r, du, dv) => [(c + 0.002 + du * 0.996) / 16, 1 - (r + 1 - 0.002 - dv * 0.996) / 16];
const iconOf = s => { if (!s) return null; if (s.id === "w") return { icon: LOOT[s.key]?.kind === "blade" ? "broadsword" : "sword", color: RARITY[s.r]?.color }; const b = BLOCKS[s.id]; if (b) return { tex: b.id === B.GRASS ? b.top : b.cross ? b.tex : b.tex }; const it = ITEMS[s.id]; return it?.icon ? { icon: it.icon, color: it.iconColor ?? "#ff6b8a" } : { tex: it?.tex }; };
// the sounds a block makes
const MAT = { stone: { brk: ["stone_on_stone", "brick_on_brick"], put: "bricks_place", step: "foley_footstep_concrete_" }, dirt: { brk: ["shovel_dig", "land_in_dirt"], put: "land_in_dirt", step: "foley_footstep_gravel_" },
  grass: { brk: ["grass_shuffle", "land_in_grass"], put: "land_in_grass", step: "foley_footstep_gravel_" }, sand: { brk: ["land_in_sand"], put: "land_in_sand", step: "foley_footstep_gravel_" },
  wood: { brk: ["wood", "wood_2", "wood_on_wood"], put: "wood_small_drop", step: "foley_footstep_vinyl_" }, leaves: { brk: ["leaf_scrunch_1", "leaf_scrunch_2", "leaf_scrunch_3"], put: "leaf_scrunch_2", step: "foley_footstep_gravel_" },
  glass: { brk: ["glass_ping_small"], put: "glass_ping_small", step: "foley_footstep_concrete_" } };
const matOf = id => MAT[BLOCKS[id]?.sound] ?? MAT.stone;
const pick = a => a[Math.floor(Math.random() * a.length)];

export function mountRealm(host, { h, match, token, sfx, onLeave, races = null }) {
  const snd = (name, o) => sfx?.sample?.(name, o);
  sfx?.preload?.(["stone_on_stone", "brick_on_brick", "bricks_place", "shovel_dig", "land_in_dirt", "grass_shuffle", "land_in_grass", "land_in_sand", "wood", "wood_2", "wood_on_wood", "wood_small_drop",
    "leaf_scrunch_1", "leaf_scrunch_2", "leaf_scrunch_3", "glass_ping_small", "punch", "punch_2", "sword_slice", "swipe", "crunch_quick", "bone_snap", "splat_quick", "whoosh_1", "cork_stabbed", "munching_food",
    "item_equip", "weapon_equip", "wood_small_gather", "pop_2", "chest_open", "creaky_door_short", "coin_collect", "gem_collect", "splash_quick", "human_breathe_out", "horror_sting", "harpsichord_chime_positive",
    ...[1, 2, 3, 4].flatMap(i => [`foley_footstep_gravel_${i}`, `foley_footstep_concrete_${i}`]), "foley_footstep_vinyl_1", "foley_footstep_vinyl_2"]);

  // ---- page ----
  const canvas = document.createElement("canvas"); canvas.className = "vs-canvas bl-canvas"; canvas.tabIndex = 0;
  const el = (cls, text = "") => h("div", { class: cls, text });
  const ico = (name, color) => { const i = h("i", { class: "bl-ico" }); i.style.setProperty("--ico", `url(./icons/${name}.png)`); if (color) i.style.color = color; return i; };
  const tile = (c, r) => { const i = h("i", { class: "bl-tile" }); i.style.backgroundPosition = `${(c * 100) / 15}% ${(r * 100) / 15}%`; return i; };
  const slotIcon = s => { const k = iconOf(s); if (!k) return null; return k.tex ? tile(...k.tex) : ico(k.icon, k.color); };
  const hot = el("bl-hot"), hearts = el("bl-hearts"), armorEl = el("bl-armor"), clock = el("bl-clock"), killsEl = el("bl-kills"), toasts = el("bl-toasts"), center = el("bl-center"), ring = el("bl-ring"), cross = el("bl-cross"), label = el("bl-label");
  const pack = el("bl-pack"), chatLog = el("bl-chatlog"), chatIn = h("input", { class: "bl-chatin", maxlength: "140", placeholder: "Say something…" }), help = el("bl-help"), water = el("bl-water"), dmgFlash = el("bl-flash"), pad = el("bl-pad" + (touchy() ? " on" : ""));
  const compass = el("bl-compass"), raceEl = el("bl-race");
  const hud = h("div", { class: "vs-hud bl" }, water, dmgFlash, cross, ring, h("div", { class: "bl-top" }, clock, killsEl, compass, raceEl), label, hearts, armorEl, hot, toasts, center, chatLog, chatIn, help, pack, pad);
  host.replaceChildren(canvas, hud); host.style.setProperty("--atlas", `url("${ATLAS}")`);

  // ---- scene ----
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(touchy() ? 1.25 : 1.75, window.devicePixelRatio || 1)); renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(); const skyCol = new T.Color(0x8ec8ff); scene.background = skyCol.clone();
  const camera = new T.PerspectiveCamera(72, 16 / 9, 0.05, 400); scene.add(camera);
  const hemi = new T.HemisphereLight(0xffffff, 0x4a4030, 1.4); scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff1d8, 1.4); scene.add(sun, sun.target);
  let RD = touchy() ? 4 : 6, FAR = RD * CH;
  const uni = { map: { value: null }, uSky: { value: new T.Color(1, 1, 1) }, uFog: { value: skyCol.clone() }, uNear: { value: FAR * 0.55 }, uFar: { value: FAR - 6 }, uAlpha: { value: 1 } };
  const VERT = `attribute vec3 aL; varying vec2 vUv; varying vec3 vL; varying float vFog;
    void main() { vUv = uv; vL = aL; vec4 mv = modelViewMatrix * vec4(position, 1.0); vFog = length(mv.xyz); gl_Position = projectionMatrix * mv; }`;
  const FRAG = cut => `uniform sampler2D map; uniform vec3 uSky; uniform vec3 uFog; uniform float uNear; uniform float uFar; uniform float uAlpha; varying vec2 vUv; varying vec3 vL; varying float vFog;
    void main() { vec4 c = texture2D(map, vUv); ${cut ? "if (c.a < 0.5) discard;" : ""}
      vec3 light = max(vL.y * uSky, vL.z * vec3(1.0, 0.8, 0.55)) + 0.03;
      vec3 col = c.rgb * vL.x * light; col = mix(col, uFog, smoothstep(uNear, uFar, vFog));
      gl_FragColor = vec4(col, ${cut ? "1.0" : "uAlpha * max(c.a, 0.55)"});
      #include <colorspace_fragment>
    }`;
  const solidMat = new T.ShaderMaterial({ uniforms: uni, vertexShader: VERT, fragmentShader: FRAG(true), side: T.FrontSide });
  const crossMat = new T.ShaderMaterial({ uniforms: uni, vertexShader: VERT, fragmentShader: FRAG(true), side: T.DoubleSide });
  const waterMat = new T.ShaderMaterial({ uniforms: { ...uni, uAlpha: { value: 0.78 } }, vertexShader: VERT, fragmentShader: FRAG(false), transparent: true, depthWrite: false, side: T.DoubleSide });
  // the sun, the moon and the stars
  const sunMesh = new T.Mesh(new T.PlaneGeometry(26, 26), new T.MeshBasicMaterial({ color: 0xfff3c0, fog: false, depthWrite: false })); const moonMesh = new T.Mesh(new T.PlaneGeometry(18, 18), new T.MeshBasicMaterial({ color: 0xdfe6ff, fog: false, depthWrite: false }));
  const starGeo = new T.BufferGeometry(); { const p = []; for (let i = 0; i < 1400; i++) { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u); p.push(s * Math.cos(a) * 300, Math.abs(u) * 300, s * Math.sin(a) * 300); } starGeo.setAttribute("position", new T.Float32BufferAttribute(p, 3)); }
  const stars = new T.Points(starGeo, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  const sky = new T.Group(); sky.add(sunMesh, moonMesh, stars); scene.add(sky);
  [sunMesh, moonMesh, stars].forEach(o => { o.renderOrder = -1; o.frustumCulled = false; });
  // what you're pointing at
  const outline = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.004, 1.004, 1.004)), new T.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 })); outline.visible = false; scene.add(outline);

  // ---- the game menu (Esc): sound, look speed, field of view, view distance, keys ----
  const menu = useMenu({ id: "realm", name: "Blocklands", look: true, fov: 72, view: true, renderer, scene, camera, noShadows: true,
    actions: [{ id: "fwd", label: "Move forward", key: "w" }, { id: "back", label: "Move back", key: "s" }, { id: "left", label: "Move left", key: "a" }, { id: "right", label: "Move right", key: "d" },
      { id: "jump", label: "Jump / swim up", key: " " }, { id: "run", label: "Sprint", key: "shift" }, { id: "pack", label: "Pack and crafting", key: "e" }, { id: "chat", label: "Chat", key: "enter" }],
    mouse: [["mouse_left", "Dig and fight (hold)"], ["mouse_right", "Place, eat, wear, hoe, plant, sleep"], ["mouse_scroll", "Pick a hotbar slot"], ["mouse_xy", "Look around"]],
    escape: () => { if (pack.classList.contains("open")) { togglePack(false); return true; } return false; },
    onOpen: () => { keys.clear(); mouseL = mouseR = false; help.classList.remove("show"); },
    resume: () => lockSoon() });
  const viewDist = () => { RD = menu.viewDist(touchy() ? 4 : 6); FAR = RD * CH; };
  viewDist(); const offSettings = onSettings(viewDist);

  // ---- world and chunks ----
  let world = null, data = null, clips = null, gear = null, atlas = null, tileColors = null;
  const meshes = new Map();   // chunk key -> { s, w } (solid mesh, water mesh)
  const dirty = new Set();    // chunks to rebuild because a block changed
  const lightCache = new Map(); // chunk key -> list of light blocks in it
  function lightsIn(cx, cz) {
    const k = ckey(cx, cz); let L = lightCache.get(k); if (L) return L;
    L = []; const d = world.chunk(cx, cz);
    for (let i = 0; i < d.length; i++) if (d[i] === B.TORCH) L.push([cx * CH + (i % CH) + 0.5, Math.floor(i / (CH * CH)) + 0.6, cz * CH + (Math.floor(i / CH) % CH) + 0.5]);
    lightCache.set(k, L); return L;
  }
  function buildChunk(cx, cz) {
    const nb = []; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) nb.push(world.chunk(cx + dx, cz + dz));
    const at = (x, y, z) => { if (y < 0) return B.BEDROCK; if (y >= H) return 0; const ix = x < 0 ? 0 : x >= CH ? 2 : 1, iz = z < 0 ? 0 : z >= CH ? 2 : 1; return nb[ix + iz * 3][(x - (ix - 1) * CH) + (z - (iz - 1) * CH) * CH + y * CH * CH]; };
    // how far down daylight reaches in each column (leaves count as shade)
    const tops = new Int16Array(18 * 18);
    for (let z = -1; z <= CH; z++) for (let x = -1; x <= CH; x++) { let y = H - 1; while (y > 0) { const b = at(x, y, z); if (b && (opaque(b) || BLOCKS[b]?.see) && !BLOCKS[b].cross) break; y--; } tops[(x + 1) + (z + 1) * 18] = y; }
    const skyAt = (x, y, z) => { const t = tops[(x + 1) + (z + 1) * 18]; return y > t ? 1 : Math.max(0.06, 1 - (t - y) * 0.13); };
    const lights = []; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) lights.push(...lightsIn(cx + dx, cz + dz));
    const ox = cx * CH, oz = cz * CH;
    const blockLight = (x, y, z) => { let best = 0; for (const [lx, ly, lz] of lights) { const d = Math.hypot(lx - x, ly - y, lz - z); if (d < 9) best = Math.max(best, 1 - d / 9); } return best; };
    const S = { p: [], u: [], l: [], i: [] }, Wt = { p: [], u: [], l: [], i: [] }, X = { p: [], u: [], l: [], i: [] };
    const quad = (G, corners, uvs, ls, flip) => {
      const base = G.p.length / 3;
      for (let k = 0; k < 4; k++) { G.p.push(...corners[k]); G.u.push(...uvs[k]); G.l.push(...ls[k]); }
      if (flip) G.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base); else G.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    const occ = (x, y, z) => (opaque(at(x, y, z)) ? 1 : 0);
    for (let y = 0; y < H; y++) for (let z = 0; z < CH; z++) for (let x = 0; x < CH; x++) {
      const id = nb[4][x + z * CH + y * CH * CH]; if (!id) continue; const b = BLOCKS[id]; if (!b) continue;
      const wx = ox + x, wz = oz + z;
      if (b.cross) {
        const sk = skyAt(x, y, z), bl = blockLight(wx + 0.5, y + 0.5, wz + 0.5), L = [1, sk, b.light ? 1.2 : bl], [c, r] = b.tex;
        const uv = CORNER_UV.map(([du, dv]) => tileUV(c, r, du, dv)), lit = [L, L, L, L];
        const s = id === B.TORCH ? 0.44 : 0.12;
        quad(X, [[wx + s, y, wz + s], [wx + 1 - s, y, wz + 1 - s], [wx + 1 - s, y + 1, wz + 1 - s], [wx + s, y + 1, wz + s]], uv, lit);
        quad(X, [[wx + 1 - s, y, wz + s], [wx + s, y, wz + 1 - s], [wx + s, y + 1, wz + 1 - s], [wx + 1 - s, y + 1, wz + s]], uv, lit);
        continue;
      }
      if (b.panel) {
        const sk = skyAt(x, y, z), L = [0.9, sk, blockLight(wx + 0.5, y + 0.5, wz + 0.5)], [c, r] = b.tex, lit = [L, L, L, L];
        const uv = CORNER_UV.map(([du, dv]) => tileUV(c, r, du, dv)), px = wx + 0.08;
        quad(X, [[px, y, wz], [px, y, wz + 1], [px, y + 1, wz + 1], [px, y + 1, wz]], uv, lit);
        continue;
      }
      const liquid = b.liquid, G = liquid && !b.glow ? Wt : S;
      for (let f = 0; f < 6; f++) {
        const F = FACES[f], [nx, ny, nz] = F.n, n = at(x + nx, y + ny, z + nz);
        if (liquid) { if (n === id || (opaque(n) && f !== 2)) continue; if (f !== 2 && BLOCKS[n]?.liquid) continue; }
        else { if (opaque(n)) continue; if (n === id && b.see) continue; }
        const [c, r] = f === 2 ? b.top : f === 3 ? b.bottom : f === 4 && b.front ? b.front : b.tex;
        const sk = skyAt(x + nx, y + ny, z + nz), bl = b.glow ? 1.3 : blockLight(wx + 0.5 + nx * 0.6, y + 0.5 + ny * 0.6, wz + 0.5 + nz * 0.6), shade = SHADE[f] * (b.tint ?? 1);
        const na = nx ? 0 : ny ? 1 : 2, ta = [0, 1, 2].filter(a => a !== na);
        const fx = x + nx, fy = y + ny, fz = z + nz, aos = [];
        const corners = F.c.map(cc => {
          let px = wx + cc[0], py = y + cc[1], pz = wz + cc[2];
          if (liquid && f !== 3 && cc[1] === 1 && at(x, y + 1, z) !== id) py -= 0.12;
          return [px, py, pz];
        });
        const ls = F.c.map(cc => {
          if (liquid || b.glow) { aos.push(3); return [shade, sk, bl]; }
          const o = [fx, fy, fz], s1 = [...o], s2 = [...o];
          s1[ta[0]] += cc[ta[0]] ? 1 : -1; s2[ta[1]] += cc[ta[1]] ? 1 : -1;
          const cr = [...o]; cr[ta[0]] += cc[ta[0]] ? 1 : -1; cr[ta[1]] += cc[ta[1]] ? 1 : -1;
          const a1 = occ(...s1), a2 = occ(...s2), a = a1 && a2 ? 0 : 3 - (a1 + a2 + occ(...cr)); aos.push(a);
          return [shade * AO[a], sk, bl];
        });
        const uvs = CORNER_UV.map(([du, dv]) => tileUV(c, r, du, dv));
        quad(G, corners, uvs, ls, aos[0] + aos[2] < aos[1] + aos[3]);
      }
    }
    const geo = G => { if (!G.i.length) return null; const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(G.p, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(G.u, 2)); g.setAttribute("aL", new T.Float32BufferAttribute(G.l, 3)); g.setIndex(G.i); g.computeBoundingSphere(); return g; };
    return { s: geo(S), w: geo(Wt), x: geo(X) };
  }
  function placeChunk(cx, cz) {
    const k = ckey(cx, cz), old = meshes.get(k);
    const g = buildChunk(cx, cz), entry = { cx, cz, list: [] };
    for (const [geo, mat] of [[g.s, solidMat], [g.x, crossMat], [g.w, waterMat]]) if (geo) { const m = new T.Mesh(geo, mat); m.matrixAutoUpdate = false; scene.add(m); entry.list.push(m); }
    if (old) for (const m of old.list) { scene.remove(m); m.geometry.dispose(); }
    meshes.set(k, entry);
  }
  function dropMesh(k) { const e = meshes.get(k); if (!e) return; for (const m of e.list) { scene.remove(m); m.geometry.dispose(); } meshes.delete(k); }
  // change a block here and redraw what it touches
  function setBlock(x, y, z, id) {
    const before = world.get(x, y, z); if (before === id) return;
    world.set(x, y, z, id);
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH), lx = x - cx * CH, lz = z - cz * CH;
    if (id === B.TORCH || before === B.TORCH) { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { lightCache.delete(ckey(cx + dx, cz + dz)); dirty.add(ckey(cx + dx, cz + dz)); } }
    dirty.add(ckey(cx, cz));
    if (lx === 0) dirty.add(ckey(cx - 1, cz)); if (lx === CH - 1) dirty.add(ckey(cx + 1, cz));
    if (lz === 0) dirty.add(ckey(cx, cz - 1)); if (lz === CH - 1) dirty.add(ckey(cx, cz + 1));
    if (lx === 0 && lz === 0) dirty.add(ckey(cx - 1, cz - 1)); if (lx === CH - 1 && lz === CH - 1) dirty.add(ckey(cx + 1, cz + 1));
    if (lx === 0 && lz === CH - 1) dirty.add(ckey(cx - 1, cz + 1)); if (lx === CH - 1 && lz === 0) dirty.add(ckey(cx + 1, cz - 1));
  }
  // a few chunks a frame, nearest first; changed ones before new ones
  function streamChunks(budgetMs) {
    const t0 = performance.now(), pcx = Math.floor(me.x / CH), pcz = Math.floor(me.z / CH);
    for (const k of [...dirty]) { dirty.delete(k); const e = meshes.get(k); if (e) placeChunk(e.cx, e.cz); if (performance.now() - t0 > budgetMs) return; }
    for (let r = 0; r <= RD; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || dx * dx + dz * dz > (RD + 0.5) ** 2) continue;
      const cx = pcx + dx, cz = pcz + dz; if (meshes.has(ckey(cx, cz))) continue;
      placeChunk(cx, cz); if (performance.now() - t0 > budgetMs) return;
    }
    // far away: let go of the meshes, and the terrain data too
    for (const [k, e] of meshes) if (Math.hypot(e.cx - pcx, e.cz - pcz) > RD + 2) { dropMesh(k); }
    if (world.chunks.size > (RD * 2 + 6) ** 2) for (const k of world.chunks.keys()) { const [cx, cz] = k.split(",").map(Number); if (Math.hypot(cx - pcx, cz - pcz) > RD + 4) { world.chunks.delete(k); lightCache.delete(k); } }
  }

  // ---- you ----
  const me = { x: 0, y: 40, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, ground: false, hp: MAX_HP, dead: false, fallFrom: null, airTime: 0, stepAcc: 0, inWater: false, headWet: 0, lavaAt: 0, kills: 0 };
  let inv = Array(36).fill(null), armor = {}, held = 0, look = "Knight";
  let invSendT = 0; const invChanged = () => { clearTimeout(invSendT); invSendT = setTimeout(() => send({ t: "inv", inv, armor, held }), 350); drawHot(); if (pack.classList.contains("open")) drawPack(); };
  const heldItem = () => inv[held];
  function addItem(s) {
    if (s.id !== "w") {
      let n = s.n ?? 1; const max = stackOf(s.id);
      for (let i = 0; i < 36 && n > 0; i++) { const o = inv[i]; if (o && o.id === s.id && o.n < max) { const k = Math.min(n, max - o.n); o.n += k; n -= k; } }
      for (let i = 0; i < 36 && n > 0; i++) if (!inv[i]) { const k = Math.min(n, max); inv[i] = { id: s.id, n: k }; n -= k; }
      if (n > 0) toast("Your pack is full", "bad");
    } else { const i = inv.findIndex(o => !o); if (i >= 0) inv[i] = { id: "w", key: s.key, r: s.r }; else toast("Your pack is full", "bad"); }
    invChanged();
  }
  const count = id => inv.reduce((s, o) => s + (o && o.id === id ? o.n : 0), 0);
  function take(id, n) { for (let i = 35; i >= 0 && n > 0; i--) { const o = inv[i]; if (o && o.id === id) { const k = Math.min(n, o.n); o.n -= k; n -= k; if (!o.n) inv[i] = null; } } }
  const needsOf = R => [R.need, ...(R.alt ?? [])].find(list => list.every(([id, n]) => count(id) >= n));
  function craft(R) {
    const list = needsOf(R); if (!list) return;
    for (const [id, n] of list) take(id, n);
    const [oid, on, key, r] = R.out; addItem(oid === "w" ? { id: "w", key, r } : { id: oid, n: on });
    snd(oid === "w" || ITEMS[oid]?.armor ? "weapon_equip" : "wood_small_gather"); toast(`Made ${oid === "w" ? itemName({ id: "w", key, r }) : `${on > 1 ? `${on} × ` : ""}${itemName({ id: oid })}`}`);
  }

  // ---- HUD ----
  function drawHot() {
    hot.replaceChildren(...inv.slice(0, 9).map((s, i) => { const d = h("div", { class: "bl-slot" + (i === held ? " on" : "") }, slotIcon(s), s && s.n > 1 ? h("b", { text: String(s.n) }) : null, h("u", { text: String(i + 1) })); d.addEventListener("pointerdown", e => { e.stopPropagation(); selectSlot(i); }); return d; }));
    const s = heldItem(); label.textContent = s ? itemName(s) : ""; label.classList.remove("show"); void label.offsetWidth; if (s) label.classList.add("show");
  }
  function drawHearts() {
    const hp = Math.max(0, me.hp);
    hearts.replaceChildren(...Array.from({ length: MAX_HP / 2 }, (_, i) => { const v = hp - i * 2; const d = h("i", { class: "bl-heart" + (v >= 2 ? "" : v === 1 ? " half" : " empty") }); return d; }));
    const def = ARMOR_SLOTS.reduce((s, k) => s + (ITEMS[armor[k]]?.def ?? 0), 0);
    armorEl.replaceChildren(...(def > 0 ? [ico("warrior-chestplate-lv2", "#cfd8e8"), h("span", { text: `${Math.round(def * 100)}%` })] : []));
  }
  function selectSlot(i) { held = i; drawHot(); send({ t: "inv", inv, armor, held }); swingT = 0; buildHand(); }
  let picked = null; // the slot you tapped in the pack
  let chest = null;   // the chest you have open: { x, y, z, items }
  function drawPack() {
    const slot = i => {
      const s = inv[i], d = h("div", { class: "bl-slot" + (picked === i ? " picked" : "") + (i < 9 ? " hb" : "") }, slotIcon(s), s && s.n > 1 ? h("b", { text: String(s.n) }) : null);
      d.title = s ? itemName(s) : ""; d.addEventListener("click", () => tapSlot(i)); return d;
    };
    const a = picked !== null ? inv[picked] : null, it = a && a.id !== "w" ? ITEMS[a.id] : null;
    const actions = a ? h("div", { class: "bl-acts" }, h("b", { text: itemName(a) }),
      it?.armor ? btn("Wear it", () => { const was = armor[it.armor]; armor[it.armor] = a.id; inv[picked] = was ? { id: was, n: 1 } : null; picked = null; snd("weapon_equip"); invChanged(); drawHearts(); }) : null,
      it?.food ? btn("Eat", () => eat(picked)) : null,
      btn("Throw away", () => { inv[picked] = null; picked = null; invChanged(); })) : h("div", { class: "bl-acts" }, h("span", { text: "Tap an item, then another slot to move it." }));
    const worn = h("div", { class: "bl-worn" }, ...ARMOR_SLOTS.map(k => { const id = armor[k], d = h("div", { class: "bl-slot" }, id ? slotIcon({ id }) : h("span", { class: "bl-ghost", text: { head: "Head", chest: "Chest", legs: "Legs", feet: "Feet" }[k] })); d.title = id ? `${itemName({ id })}: tap to take off` : ""; d.addEventListener("click", () => { if (!id) return; const i = inv.findIndex(o => !o); if (i < 0) return toast("Your pack is full", "bad"); inv[i] = { id, n: 1 }; armor[k] = null; invChanged(); drawHearts(); }); return d; }));
    const recipes = RECIPES.map(R => {
      const list = needsOf(R), [oid, on, key, r] = R.out, out = oid === "w" ? { id: "w", key, r } : { id: oid, n: on };
      const b = h("button", { class: "bl-recipe" + (list ? "" : " off") }, h("div", { class: "bl-slot" }, slotIcon(out), on > 1 ? h("b", { text: String(on) }) : null),
        h("div", {}, h("b", { text: itemName(out) }), h("span", { text: R.need.map(([id, n]) => `${n} ${itemName({ id })}`).join(" + ") + (R.alt ? " (any wood)" : "") })));
      b.disabled = !list; b.addEventListener("click", () => craft(R)); return b;
    }).sort((x, y) => Number(x.disabled) - Number(y.disabled));
    const chestPart = chest ? [h("h3", {}, ico("chest"), h("span", { text: "Storage chest" }), h("small", { class: "bl-note", text: "Shared with everyone. Tap to take; tap your pack to put in." })),
      h("div", { class: "bl-grid chest" }, ...Array.from({ length: CHEST_SLOTS }, (_, i) => { const it = chest.items?.[i], d = h("div", { class: "bl-slot" }, slotIcon(it), it && it.n > 1 ? h("b", { text: String(it.n) }) : null); d.title = it ? itemName(it) : ""; d.addEventListener("click", () => { if (it) { send({ t: "take", x: chest.x, y: chest.y, z: chest.z, slot: i }); snd("pop_2", { vol: 0.4 }); } }); return d; }))] : [];
    pack.replaceChildren(
      h("div", { class: "bl-pack-l" }, ...chestPart, h("h3", {}, ico("backpack"), h("span", { text: "Your pack" })), worn, h("div", { class: "bl-grid" }, ...Array.from({ length: 27 }, (_, k) => slot(k + 9))), h("div", { class: "bl-grid hb" }, ...Array.from({ length: 9 }, (_, k) => slot(k))), actions,
        h("div", { class: "bl-row" }, btn("Make this my home", () => send({ t: "home" })), btn("Back to the game", () => togglePack(false)))),
      h("div", { class: "bl-pack-r" }, h("h3", {}, ico("anvil"), h("span", { text: "Crafting" })), h("div", { class: "bl-recipes" }, ...recipes)));
  }
  const btn = (text, fn) => { const b = h("button", { class: "btn small", text }); b.addEventListener("click", e => { e.stopPropagation(); fn(); }); return b; };
  function tapSlot(i) {
    // with a chest open, tapping something in your pack puts the whole stack in the chest
    if (chest && inv[i]) { const it = inv[i]; inv[i] = null; invChanged(); buildHand(); send({ t: "put", x: chest.x, y: chest.y, z: chest.z, item: it }); snd("pop_2", { vol: 0.4 }); return; }
    if (picked === null) { if (inv[i]) picked = i; }
    else if (picked === i) picked = null;
    else {
      const a = inv[picked], b = inv[i];
      if (a && b && a.id === b.id && a.id !== "w" && b.n < stackOf(b.id)) { const k = Math.min(a.n, stackOf(b.id) - b.n); b.n += k; a.n -= k; if (!a.n) inv[picked] = null; }
      else { inv[picked] = b; inv[i] = a; }
      picked = null; invChanged(); buildHand();
    }
    drawPack();
  }
  function togglePack(open = !pack.classList.contains("open")) {
    pack.classList.toggle("open", open); picked = null; if (!open) chest = null;
    if (open) { drawPack(); document.exitPointerLock?.(); snd("item_equip", { vol: 0.5 }); } else lockSoon();
  }
  function eat(slot) {
    const s = inv[slot]; const it = s && ITEMS[s.id]; if (!it?.food) return;
    if (me.hp >= MAX_HP) return toast("You're not hungry", "");
    s.n--; if (!s.n) inv[slot] = null; picked = null; send({ t: "eat", id: s.id }); snd("munching_food"); invChanged();
  }
  function toast(text, kind = "") { const n = h("div", { class: "bl-toast " + kind, text }); toasts.append(n); while (toasts.children.length > 5) toasts.firstChild.remove(); setTimeout(() => n.remove(), 3200); }
  let centerUntil = 0; function banner(big, small = "", ms = 2600) { center.replaceChildren(h("b", { text: big }), small ? h("span", { text: small }) : null); center.className = "bl-center show"; centerUntil = performance.now() + ms; }
  function chatLine(name, text) { const n = h("div", {}, h("b", { text: `${name}: ` }), h("span", { text })); chatLog.append(n); while (chatLog.children.length > 7) chatLog.firstChild.remove(); setTimeout(() => n.classList.add("old"), 9000); }

  // ---- what's in your hand (first person) ----
  const hand = new T.Group(); hand.position.set(0.42, -0.36, -0.62); camera.add(hand);
  const handMats = {}; let swingT = 0, handKey = null;
  function buildHand() {
    const s = heldItem(), k = s ? (s.id === "w" ? `w${s.key}${s.r}` : String(s.id)) : "none"; if (k === handKey || !atlas) return; handKey = k;
    hand.clear(); if (!s) { const arm = new T.Mesh(new T.BoxGeometry(0.16, 0.16, 0.5), new T.MeshLambertMaterial({ color: 0xd9a27e })); arm.position.set(0.05, -0.05, 0.05); arm.rotation.set(-0.3, 0.2, 0); hand.add(arm); return; }
    if (s.id === "w") { const m = data?.loot?.[s.key]; if (!m) return; const g = voxGeo(`realm-loot-${s.key}`, m); const o = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, emissive: new T.Color(RARITY[s.r]?.color ?? "#fff"), emissiveIntensity: 0.15 })); o.scale.setScalar(0.55 / Math.max(...m.d)); o.rotation.set(-0.5, 0.3, -0.2); o.position.set(0, -0.15, 0); hand.add(o); return; }
    const b = BLOCKS[s.id];
    if (b && !b.cross) {
      const geo = new T.BoxGeometry(0.28, 0.28, 0.28), uv = geo.attributes.uv; const tiles = [b.tex, b.tex, b.top, b.bottom, b.tex, b.tex];
      for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v, [u0, v0] = [uv.getX(i), uv.getY(i)], [c, r] = tiles[f], [U, V] = tileUV(c, r, u0, v0); uv.setXY(i, U, V); }
      const o = new T.Mesh(geo, handMats.box ??= new T.MeshLambertMaterial({ map: atlas, alphaTest: 0.5 })); o.rotation.set(0.15, 0.7, 0); hand.add(o); return;
    }
    const [c, r] = (b ?? ITEMS[s.id])?.tex ?? [1, 14]; const geo = new T.PlaneGeometry(0.42, 0.42), uv = geo.attributes.uv;
    for (let i = 0; i < 4; i++) { const [U, V] = tileUV(c, r, uv.getX(i), uv.getY(i)); uv.setXY(i, U, V); }
    const o = new T.Mesh(geo, handMats.flat ??= new T.MeshLambertMaterial({ map: atlas, alphaTest: 0.5, side: T.DoubleSide })); o.rotation.set(0, -1.2, 0.4); hand.add(o);
  }

  // ---- other people and monsters ----
  const bare = n => n.replace(/[.:/[\]]/g, "");
  const findBone = (o, name) => { let b = null; o.traverse(c => { if (!b && (c.name === name || c.name === bare(name))) b = c; }); return b; };
  const gearPiece = name => { const src = gear?.[name] ?? gear?.[`${name}001`]; return src ? src.clone() : null; };
  function kayChar(gltf, height, loadout) {
    const obj = T.cloneSkinned(gltf.scene), box = new T.Box3().setFromObject(obj), hh = Math.max(0.1, box.max.y - box.min.y);
    obj.scale.setScalar(height / hh); obj.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.material = o.material.clone(); } });
    for (const [side, name] of Object.entries(loadout ?? {})) { const b = findBone(obj, side === "r" ? "handslot.r" : "handslot.l"), g = gearPiece(name); if (b && g) b.add(g); }
    const mixer = new T.AnimationMixer(obj), acts = {}; for (const c of clips ?? gltf.animations) acts[c.name] = mixer.clipAction(c);
    return { obj, mixer, acts, now: null, hands: { r: findBone(obj, "handslot.r") } };
  }
  function play(c, name, { once = false, speed = 1 } = {}) {
    const a = c?.acts?.[name]; if (!a) return; a.timeScale = speed;
    if (c.now === name && (!once || a.isRunning())) return;
    const prev = c.acts[c.now]; c.now = name; a.reset(); a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = once; a.fadeIn(0.12).play(); if (prev && prev !== a) prev.fadeOut(0.12);
  }
  function nameTag(text, color = "#ffffff") {
    const c = document.createElement("canvas"); c.width = 256; c.height = 48; const g = c.getContext("2d");
    g.font = "bold 26px Inter, system-ui, sans-serif"; const w = Math.min(250, g.measureText(text).width + 22);
    g.fillStyle = "#0009"; g.beginPath(); g.roundRect((256 - w) / 2, 4, w, 40, 10); g.fill(); g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 128, 25);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.6, 0.3, 1); s.renderOrder = 10; return s;
  }
  const bodies = new Map(); // "p:<id>" or "m:<id>" -> { g, c, buf, kind }
  function body(key, kind, extra) {
    let b = bodies.get(key); if (b) return b;
    b = { key, kind, g: new T.Group(), c: null, buf: [], spd: 0, hit: 0, extra }; scene.add(b.g); bodies.set(key, b);
    const ready = async () => {
      if (kind === "player") { b.c = kayChar(await glb(extra.look), 1.8, null); const t = nameTag(extra.name); t.position.y = 2.15; b.g.add(t); }
      else if (kind === "zombie") { const m = data.models[`Zed_${(extra.look % 6) + 1}`], mesh = new T.Mesh(voxGeo(`zed${extra.look % 6}`, m), new T.MeshLambertMaterial({ vertexColors: true })); mesh.scale.setScalar(1.8 / m.d[1]); mesh.rotation.y = Math.PI; const g = new T.Group(); g.add(mesh); b.c = { obj: g, zed: mesh }; }
      else if (ANIMALS[kind]) b.c = blockyAnimal(kind);
      else { const M = MOBS[kind]; b.c = kayChar(await glb(M.model), kind === "brute" ? 2.0 : 1.8, M.gear); }
      if (kind !== "player") { const back = new T.Mesh(new T.PlaneGeometry(0.84, 0.11), new T.MeshBasicMaterial({ color: 0x120a0a, depthTest: false })), bar = new T.Mesh(new T.PlaneGeometry(0.8, 0.07), new T.MeshBasicMaterial({ color: 0x9ac25a, depthTest: false })); back.renderOrder = 8; bar.renderOrder = 9; bar.position.z = 0.001; const hp = new T.Group(); hp.add(back, bar); hp.position.y = ANIMALS[kind] ? ANIMALS[kind].h + 0.35 : kind === "brute" ? 2.35 : 2.15; b.g.add(hp); b.hp = hp; b.bar = bar; }
      if (bodies.get(key) !== b) return; b.g.add(b.c.obj);
    };
    ready().catch(() => {});
    return b;
  }
  // the farm animals, built out of blocks like everything else (they face +z, legs swing from the hip)
  function blockyAnimal(kind) {
    // each animal has its own materials, so a hit flash only lights up the one that was hit
    const g = new T.Group(), legs = [], mats = {}, amat = c => (mats[c] ??= new T.MeshLambertMaterial({ color: c }));
    const box = (w, h, d, c, x, y, z, parent = g) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), amat(c)); m.position.set(x, y, z); parent.add(m); return m; };
    const leg = (w, h, c, x, z, top) => { const pivot = new T.Group(); pivot.position.set(x, top, z); box(w, h, w, c, 0, -h / 2, 0, pivot); g.add(pivot); legs.push(pivot); };
    if (kind === "cow") {
      box(0.9, 0.75, 1.35, 0xf2ede4, 0, 0.95, 0); box(0.92, 0.4, 0.5, 0x2b2622, 0, 1.08, -0.2); box(0.6, 0.35, 0.4, 0x2b2622, 0.18, 0.85, 0.35);
      const head = box(0.55, 0.55, 0.45, 0xf2ede4, 0, 1.2, 0.85); box(0.4, 0.22, 0.1, 0xe7a7a0, 0, -0.14, 0.26, head); box(0.08, 0.14, 0.08, 0xe8e0c8, 0.22, 0.32, 0, head); box(0.08, 0.14, 0.08, 0xe8e0c8, -0.22, 0.32, 0, head);
      for (const [x, z] of [[-0.3, 0.5], [0.3, 0.5], [-0.3, -0.5], [0.3, -0.5]]) leg(0.24, 0.6, 0x2b2622, x, z, 0.6);
    } else if (kind === "pig") {
      box(0.75, 0.55, 1.0, 0xf0a5a8, 0, 0.6, 0);
      const head = box(0.5, 0.5, 0.45, 0xf0a5a8, 0, 0.72, 0.65); box(0.26, 0.18, 0.08, 0xd9787e, 0, -0.06, 0.26, head);
      for (const [x, z] of [[-0.24, 0.32], [0.24, 0.32], [-0.24, -0.32], [0.24, -0.32]]) leg(0.2, 0.35, 0xe8949a, x, z, 0.35);
    } else if (kind === "sheep") {
      box(0.9, 0.75, 1.2, 0xeeeae2, 0, 0.95, 0);
      const head = box(0.42, 0.45, 0.45, 0xc9b7a0, 0, 1.2, 0.75); box(0.46, 0.2, 0.3, 0xeeeae2, 0, 0.25, -0.05, head);
      for (const [x, z] of [[-0.28, 0.42], [0.28, 0.42], [-0.28, -0.42], [0.28, -0.42]]) leg(0.18, 0.6, 0x7a6a5a, x, z, 0.6);
    } else {
      box(0.36, 0.36, 0.5, 0xf6f4ee, 0, 0.42, 0);
      const head = box(0.24, 0.34, 0.22, 0xf6f4ee, 0, 0.72, 0.24); box(0.16, 0.08, 0.14, 0xf0a020, 0, 0.0, 0.17, head); box(0.08, 0.12, 0.06, 0xd8302c, 0, -0.12, 0.12, head);
      for (const x of [-0.1, 0.1]) leg(0.06, 0.24, 0xf0a020, x, 0, 0.24);
    }
    return { obj: g, legs };
  }
  function dropBody(key) { const b = bodies.get(key); if (!b) return; scene.remove(b.g); bodies.delete(key); }
  const arrows = new Map(); const arrowGeo = new T.BoxGeometry(0.05, 0.05, 0.7), arrowMat = new T.MeshLambertMaterial({ color: 0xcfb98a });
  // little bits of block flying off
  const bits = []; const bitGeo = new T.BoxGeometry(0.12, 0.12, 0.12);
  function burst(x, y, z, id, n = 10) {
    const col = tileColors?.[(BLOCKS[id]?.tex ?? [0, 0]).join(",")] ?? "#888";
    const mat = new T.MeshLambertMaterial({ color: col });
    for (let i = 0; i < n; i++) { const m = new T.Mesh(bitGeo, mat); m.position.set(x + 0.2 + Math.random() * 0.6, y + 0.2 + Math.random() * 0.6, z + 0.2 + Math.random() * 0.6); scene.add(m); bits.push({ m, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 3, vz: (Math.random() - 0.5) * 4, life: 0.7 + Math.random() * 0.4 }); }
  }

  // ---- connection ----
  let worldDay = 1, blood = false, home = null;
  let ws = null, myId = null, roster = new Map(), last = null, ended = false, destroyed = false, tries = 0, fAt = 0, fVal = 0.1, nightWas = null, hello = false;
  const wsUrl = () => `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${location.pathname.replace(/[^/]*$/, "")}realm?m=${encodeURIComponent(match)}&t=${encodeURIComponent(token())}`;
  function connect() {
    try { ws = new WebSocket(wsUrl()); } catch { return; }
    ws.onopen = () => { tries = 0; };
    ws.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } onMsg(d); };
    ws.onclose = () => { if (!ended && !destroyed && tries++ < 10) { center.className = "bl-center show"; center.textContent = "Reconnecting…"; centerUntil = performance.now() + 4000; setTimeout(connect, 700 * tries); } };
  }
  const send = d => { if (ws?.readyState === 1) ws.send(JSON.stringify(d)); };
  const nameOf = id => roster.get(id)?.name ?? "Someone";
  function onMsg(d) {
    if (d.t === "pong") return;
    if (d.t === "bye") { ended = true; banner("The world's been saved", "See you next time.", 60_000); return; }
    if (d.t === "fix") { me.x = d.x; me.y = d.y; me.z = d.z; me.vx = me.vy = me.vz = 0; return; }
    if (d.t === "tp") { Object.assign(me, { x: d.x, y: d.y, z: d.z, vx: 0, vy: 0, vz: 0, hp: d.hp, dead: false, fallFrom: null }); drawHearts(); banner("You wake up", "", 1500); return; }
    if (d.t === "note") return toast(d.text, "good");
    if (d.t === "set") { setBlock(d.x, d.y, d.z, d.b); if (d.no && d.id === B.SPROUT) addItem({ id: 118, n: 1 }); else if (d.no && placeable(d.id)) addItem({ id: d.id, n: 1 }); return; }
    if (d.t === "crate") { if (d.gone) { if (chest) { chest = null; togglePack(false); } return; } chest = { x: d.x, y: d.y, z: d.z, items: d.items }; if (!pack.classList.contains("open")) togglePack(true); else drawPack(); return; }
    if (d.t === "got" && d.quiet) { for (const s of d.items ?? []) addItem(s); return; }
    if (d.t === "got") { for (const s of d.items ?? []) { addItem(s); toast(`+ ${s.n > 1 ? `${s.n} ` : ""}${itemName(s)}`, s.id === "w" ? `loot ${s.r}` : "got"); if (s.id === "w") snd(s.r === "legendary" || s.r === "epic" ? "gem_collect" : "coin_collect"); } if (d.from) snd("pop_2", { vol: 0.6 }); return; }
    if (d.t === "hello") {
      myId = d.you; roster = new Map(d.roster.map(r => [r.id, r]));
      if (!world || world.seed !== d.seed) { world = makeWorld(d.seed, { keep: 4000 }); for (const k of [...meshes.keys()]) dropMesh(k); }
      world.loadEdits(d.edits ?? []); for (const k of meshes.keys()) dirty.add(k);
      Object.assign(me, { x: d.me.x, y: d.me.y, z: d.me.z, yaw: d.me.yaw ?? 0, hp: d.me.hp, kills: d.me.stats?.kills ?? 0 });
      inv = (d.me.inv ?? []).slice(0, 36); while (inv.length < 36) inv.push(null); armor = d.me.armor ?? {}; held = d.me.held ?? 0; look = d.me.look ?? look;
      home = d.me.home ?? d.spawn ?? null;
      drawHot(); drawHearts(); buildHand(); hello = true;
      if (!d.me.stats?.mined && !d.me.stats?.placed) banner("Welcome to Blocklands", "This world belongs to your server, and it's saved as you go. Build something before nightfall.", 6000);
      else banner("Welcome back", "", 2200);
      help.classList.toggle("show", !touchy());
    }
    if (d.t !== "s" && d.t !== "hello") return;
    last = d; fVal = d.f; fAt = performance.now(); if (d.day) worldDay = d.day; blood = Boolean(d.blood);
    if (d.t === "s" && d.me) { if (d.me.hp < me.hp && !d.me.dead) { dmgFlash.classList.remove("on"); void dmgFlash.offsetWidth; dmgFlash.classList.add("on"); } me.hp = d.me.hp; if (d.me.dead && !me.dead) { me.dead = true; banner("You died", "You'll wake up at home in a moment. You keep everything you're carrying.", 3800); } me.kills = d.me.kills; drawHearts(); }
    const seen = new Set();
    for (const r of d.ps) {
      const [id, x, y, z, yaw, , , hd, act, actAt, dead, lk] = r; if (id === myId) continue;
      if (!roster.has(id)) roster.set(id, { id, name: "Player", look: lk });
      const k = "p:" + id; seen.add(k); const b = body(k, "player", { look: lk, name: nameOf(id) });
      b.buf.push([d.now, x, y, z, yaw]); if (b.buf.length > 30) b.buf.shift(); b.act = act; b.actAt = actAt; b.dead = dead; b.held = hd;
    }
    for (const r of d.ms) {
      const [id, type, x, y, z, yaw, hp, max, st, lk, act, actAt, burn] = r, k = "m:" + id; seen.add(k);
      const b = body(k, type, { look: lk }); b.buf.push([d.now, x, y, z, yaw]); if (b.buf.length > 30) b.buf.shift(); b.hpv = hp; b.max = max; b.st = st; b.act = act; b.actAt = actAt; b.burn = burn;
      if (st === "rise" && !b.rise) b.rise = performance.now(); if (st === "dead" && !b.deadAt) b.deadAt = performance.now();
    }
    for (const k of [...bodies.keys()]) if (!seen.has(k)) dropBody(k);
    const aSeen = new Set();
    for (const [id, x, y, z, vx, vy, vz] of d.ar ?? []) { aSeen.add(id); let a = arrows.get(id); if (!a) { a = { m: new T.Mesh(arrowGeo, arrowMat) }; scene.add(a.m); arrows.set(id, a); snd("whoosh_1", { vol: 0.5 }); } Object.assign(a, { x, y, z, vx, vy, vz, at: performance.now() }); }
    for (const [id, a] of arrows) if (!aSeen.has(id)) { scene.remove(a.m); arrows.delete(id); }
    for (const ev of d.ev ?? []) onEvent(ev);
    killsEl.replaceChildren(ico("skull"), h("span", { text: String(me.kills ?? 0) }));
  }
  function onEvent(ev) {
    if (ev.e === "set") { if (ev.by !== myId) { const was = world.get(ev.x, ev.y, ev.z); setBlock(ev.x, ev.y, ev.z, ev.b); const near = Math.hypot(ev.x - me.x, ev.y - me.y, ev.z - me.z) < 16; if (near) { if (ev.b === 0 && was) { burst(ev.x, ev.y, ev.z, was, 6); snd(pick(matOf(was).brk), { vol: 0.5 }); } else if (ev.b) snd(matOf(ev.b).put, { vol: 0.5 }); } } return; }
    if (ev.e === "join") { roster.set(ev.id, { id: ev.id, name: ev.name, look: ev.look }); if (ev.id !== myId) toast(`${ev.name} joined the world`, "good"); return; }
    if (ev.e === "left") { if (ev.id !== myId) toast(`${nameOf(ev.id)} left`, ""); dropBody("p:" + ev.id); return; }
    if (ev.e === "chat") { chatLine(ev.name, ev.text); return; }
    if (ev.e === "hit") { const b = bodies.get("m:" + ev.id); if (b) b.hit = 0.2; if (ev.by === myId) snd(damageOf(heldItem()) >= 5 ? "sword_slice" : "punch", { vol: 0.7, rate: 0.9 + Math.random() * 0.2 }); return; }
    if (ev.e === "kill") { const b = bodies.get("m:" + ev.id); if (b) b.deadAt = performance.now(); const tame = Boolean(ANIMALS[ev.type]); snd(tame ? "pop_2" : ev.type === "zombie" ? "splat_quick" : "bone_snap"); if (ev.by === myId && !tame) { toast(`You slew a ${MOBS[ev.type]?.name ?? "monster"}`, "good"); clearTimeout(raceSoon); raceSoon = setTimeout(showRace, 18_000); } return; }
    if (ev.e === "burn") { const b = bodies.get("m:" + ev.id); if (b) b.deadAt = performance.now(); return; }
    if (ev.e === "ouch") { if (ev.id === myId) snd("crunch_quick", { vol: 0.8 }); return; }
    if (ev.e === "dead") { if (ev.id !== myId) toast(`${nameOf(ev.id)} ${ev.why === "fall" ? "fell too far" : ev.why === "lava" ? "tried to swim in lava" : ev.why === "drown" ? "drowned" : "was taken by the night"}`, "bad"); return; }
    if (ev.e === "rise") { const b = bodies.get("m:" + ev.id); const p = b?.buf.at(-1); if (p && Math.hypot(p[1] - me.x, p[3] - me.z) < 24 && Math.random() < 0.5) snd("human_breathe_out", { vol: 0.5, rate: 0.55 }); return; }
    if (ev.e === "thunk") { if (Math.hypot(ev.x - me.x, ev.y - me.y, ev.z - me.z) < 14) snd("cork_stabbed", { vol: 0.5 }); return; }
    if (ev.e === "eat" && ev.id === myId) toast("That hit the spot", "good");
    if (ev.e === "crate") { if (chest && chest.x === ev.x && chest.y === ev.y && chest.z === ev.z) { chest.items = ev.items; drawPack(); } return; }
    if (ev.e === "door") { if (Math.hypot(ev.x - me.x, ev.y - me.y, ev.z - me.z) < 16) snd(ev.open ? "creaky_door_short" : "wood_on_wood", { vol: 0.6 }); return; }
    if (ev.e === "bow") { if (ev.id !== myId) snd("whoosh_1", { vol: 0.4 }); return; }
    if (ev.e === "dawn") { banner(`Day ${ev.day}`, "The sun is up. Anything still out there is burning.", 3000); snd("harpsichord_chime_positive", { vol: 0.6 }); return; }
    if (ev.e === "dusk") { if (ev.blood) { banner("Blood Moon", "More of them tonight, and meaner. Everything they drop is doubled.", 4200); snd("horror_sting", { vol: 0.8, rate: 0.8 }); } else { banner("Night falls", "The dead are rising. Stay near a light, or dig in.", 3200); snd("horror_sting", { vol: 0.6 }); } return; }
  }

  // ---- controls ----
  const keys = new Set(); let locked = false, mouseL = false, mouseR = false, chatting = false;
  const canPlay = () => hello && !ended && !me.dead && !pack.classList.contains("open") && !chatting && !menu.isOpen;
  function lockSoon() { if (!touchy() && !ended) canvas.requestPointerLock?.()?.catch?.(() => {}); }
  const onLock = () => { locked = document.pointerLockElement === canvas; help.classList.toggle("show", !locked && !touchy() && !pack.classList.contains("open") && hello); if (!locked) { mouseL = mouseR = false; keys.clear(); if (hello && !ended && !me.dead && !pack.classList.contains("open") && !chatting && !touchy() && !menu.isOpen) menu.open(); } };
  const onMove = e => { if (!locked) return; const s = menu.sens(0.0024); me.yaw -= e.movementX * s; me.pitch = Math.max(-1.55, Math.min(1.55, me.pitch - e.movementY * s * menu.invY())); };
  canvas.addEventListener("click", () => { if (!locked && !pack.classList.contains("open")) lockSoon(); });
  canvas.addEventListener("mousedown", e => { if (!locked) return; if (e.button === 0) { mouseL = true; primary(true); } if (e.button === 2) { mouseR = true; secondary(); } });
  const mouseUp = e => { if (e.button === 0) mouseL = false; if (e.button === 2) mouseR = false; };
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  const wheel = e => { if (!locked) return; selectSlot((held + (e.deltaY > 0 ? 1 : 8)) % 9); };
  const kd = e => {
    if (chatting || e.target === chatIn) return;
    const k = e.key.toLowerCase();
    if (["w", "a", "s", "d", " ", "shift", "arrowup", "arrowdown", "arrowleft", "arrowright", "control"].includes(k)) e.preventDefault();
    if (/^[1-9]$/.test(k)) selectSlot(Number(k) - 1);
    if (k === "e" || k === "i" || k === "tab") { e.preventDefault(); togglePack(); return; }
    if ((k === "enter" || k === "t") && hello) { e.preventDefault(); openChat(); return; }
    keys.add(k);
  };
  const ku = e => keys.delete(e.key.toLowerCase());
  function openChat() { chatting = true; chatIn.classList.add("on"); chatIn.value = ""; document.exitPointerLock?.(); setTimeout(() => chatIn.focus(), 0); }
  function closeChat(sendIt) { if (sendIt && chatIn.value.trim()) send({ t: "chat", text: chatIn.value.trim() }); chatting = false; chatIn.classList.remove("on"); chatIn.blur(); lockSoon(); }
  chatIn.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); closeChat(true); } if (e.key === "Escape") { e.preventDefault(); closeChat(false); } });
  document.addEventListener("pointerlockchange", onLock); document.addEventListener("mousemove", onMove); window.addEventListener("mouseup", mouseUp);
  window.addEventListener("keydown", kd); window.addEventListener("keyup", ku); canvas.addEventListener("wheel", wheel, { passive: true });
  // touch: the left side moves, the right side looks; buttons to dig, place and jump
  const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, lookT = { id: null, x: 0, y: 0 }; let touchJump = false, touchDig = false;
  if (touchy()) {
    const tb = (cls, label, down, up) => { const b = h("button", { class: "vs-tb bl-tb " + cls }, label); b.addEventListener("touchstart", e => { e.preventDefault(); e.stopPropagation(); down(); }, { passive: false }); b.addEventListener("touchend", e => { e.preventDefault(); up?.(); }); return b; };
    pad.append(h("div", { class: "vs-stick" }, h("i", {})),
      tb("dig", ico("pickaxe"), () => { touchDig = true; primary(true); }, () => { touchDig = false; }),
      tb("put", h("span", { text: "▣" }), () => secondary()),
      tb("jump", h("span", { text: "⤒" }), () => { touchJump = true; }, () => { touchJump = false; }),
      tb("bag", ico("backpack"), () => togglePack()));
    canvas.addEventListener("touchstart", e => { for (const t of e.changedTouches) { if (t.clientX < innerWidth / 2 && stick.id === null) Object.assign(stick, { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 }); else if (lookT.id === null) Object.assign(lookT, { id: t.identifier, x: t.clientX, y: t.clientY }); } }, { passive: true });
    canvas.addEventListener("touchmove", e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { stick.dx = Math.max(-1, Math.min(1, (t.clientX - stick.x) / 50)); stick.dy = Math.max(-1, Math.min(1, (t.clientY - stick.y) / 50)); } if (t.identifier === lookT.id) { const ts = menu.sens(0.006); me.yaw -= (t.clientX - lookT.x) * ts; me.pitch = Math.max(-1.55, Math.min(1.55, me.pitch - (t.clientY - lookT.y) * ts * menu.invY())); lookT.x = t.clientX; lookT.y = t.clientY; } } }, { passive: true });
    canvas.addEventListener("touchend", e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) Object.assign(stick, { id: null, dx: 0, dy: 0 }); if (t.identifier === lookT.id) lookT.id = null; } });
  }

  // ---- digging, fighting and building ----
  let target = null, dig = null, nextPlace = 0, nextHit = 0;
  const lookDir = () => { const cp = Math.cos(me.pitch); return [-Math.sin(me.yaw) * cp, Math.sin(me.pitch), -Math.cos(me.yaw) * cp]; };
  function findTarget() {
    const ex = me.x, ey = me.y + PLAYER.eye, ez = me.z, [dx, dy, dz] = lookDir();
    let blk = null;
    raycast(ex, ey, ez, dx, dy, dz, REACH, (x, y, z, face, t) => { const id = world.get(x, y, z); if (id && !BLOCKS[id]?.liquid) { blk = { x, y, z, id, face: face ?? [0, 1, 0], t }; return true; } return false; });
    // a monster in the way beats the block behind it
    let mob = null;
    for (const [k, b] of bodies) {
      if (!k.startsWith("m:") || b.st === "dead" || b.deadAt) continue; const p = b.g.position, M = MOBS[b.kind]; if (!M) continue;
      const lo = [p.x - M.w / 2 - 0.1, p.y, p.z - M.w / 2 - 0.1], hi = [p.x + M.w / 2 + 0.1, p.y + M.h, p.z + M.w / 2 + 0.1];
      let t0 = 0, t1 = 4.5; const o = [ex, ey, ez], dd = [dx, dy, dz]; let ok = true;
      for (let a = 0; a < 3 && ok; a++) { if (Math.abs(dd[a]) < 1e-6) { if (o[a] < lo[a] || o[a] > hi[a]) ok = false; continue; } let ta = (lo[a] - o[a]) / dd[a], tb = (hi[a] - o[a]) / dd[a]; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) ok = false; }
      if (ok && (!mob || t0 < mob.t)) mob = { id: Number(k.slice(2)), t: t0 };
    }
    if (mob && (!blk || mob.t < blk.t)) return { mob: mob.id };
    return blk;
  }
  let bowAt = 0;
  function primary(fresh) {
    if (!canPlay()) return;
    const now = performance.now();
    if (heldItem()?.id === 123) {
      if (now < bowAt) return;
      if (count(124) < 1) { if (fresh) toast("You're out of arrows. Make some: 2 sticks and a cobblestone.", "bad"); bowAt = now + 600; return; }
      bowAt = now + ARROW.every; take(124, 1); invChanged(); const [dx, dy, dz] = lookDir(); send({ t: "shoot", dx, dy, dz }); swingT = 1; snd("whoosh_1", { vol: 0.7 }); return;
    }
    if (target?.mob) { if (now < nextHit) return; nextHit = now + 340; swingT = 1; send({ t: "hit", id: target.mob }); return; }
    if (fresh) { swingT = 1; if (!target) { send({ t: "swing" }); snd("swipe", { vol: 0.3 }); } }
  }
  function secondary() {
    if (!canPlay()) return;
    const s = heldItem(); const now = performance.now(); if (now < nextPlace) return; nextPlace = now + 220;
    if (s && s.id !== "w" && ITEMS[s.id]?.food) return eat(held);
    if (s && s.id !== "w" && ITEMS[s.id]?.armor) { const slot = ITEMS[s.id].armor, was = armor[slot]; armor[slot] = s.id; inv[held] = was ? { id: was, n: 1 } : null; snd("weapon_equip"); toast(`Wearing the ${itemName(s)}`); invChanged(); drawHearts(); buildHand(); return; }
    if (target && !target.mob) {
      // a bed: this is where you'll wake up now
      if (target.id === B.BED) { send({ t: "sleep", x: target.x, y: target.y, z: target.z }); home = [target.x + 0.5, target.y + 1, target.z + 0.5]; snd("wood_small_drop", { vol: 0.5 }); return; }
      if (BLOCKS[target.id]?.door) { send({ t: "door", x: target.x, y: target.y, z: target.z }); swingT = 0.5; return; }
      if (BLOCKS[target.id]?.chest) { send({ t: "open", x: target.x, y: target.y, z: target.z }); snd("chest_open", { vol: 0.6 }); return; }
      const up = target.face[1] === 1, above = world.get(target.x, target.y + 1, target.z);
      // a hoe turns grass or dirt into farmland
      if (s && s.id !== "w" && ITEMS[s.id]?.tool === "hoe" && up && (target.id === B.GRASS || target.id === B.DIRT) && (!above || above === B.TALL_GRASS || ANIMALS[above])) {
        if (above) setBlock(target.x, target.y + 1, target.z, 0);
        setBlock(target.x, target.y, target.z, B.FARMLAND); send({ t: "till", x: target.x, y: target.y, z: target.z }); swingT = 0.8; snd("shovel_dig", { vol: 0.7 }); return;
      }
      // seeds go in farmland
      if (s && s.id === 118) {
        if (target.id !== B.FARMLAND || !up || above) return;
        setBlock(target.x, target.y + 1, target.z, B.SPROUT); send({ t: "place", x: target.x, y: target.y + 1, z: target.z, b: B.SPROUT });
        s.n--; if (!s.n) inv[held] = null; invChanged(); buildHand(); swingT = 0.6; snd("grass_shuffle", { vol: 0.6 }); return;
      }
    }
    if (!s || !placeable(s.id) || !target || target.mob) return;
    const [fx, fy, fz] = target.face, x = target.x + fx, y = target.y + fy, z = target.z + fz;
    const here = world.get(x, y, z); if (here && !BLOCKS[here]?.liquid && here !== B.TALL_GRASS) return;
    if (needsFloor(s.id) && !solid(world.get(x, y - 1, z))) return;
    if (BLOCKS[s.id].solid && me.x + 0.3 > x && me.x - 0.3 < x + 1 && me.z + 0.3 > z && me.z - 0.3 < z + 1 && me.y < y + 1 && me.y + PLAYER.h > y) return;
    setBlock(x, y, z, s.id); send({ t: "place", x, y, z, b: s.id }); s.n--; if (!s.n) inv[held] = null; invChanged(); buildHand(); swingT = 0.7;
    snd(matOf(s.id).put, { vol: 0.7 });
  }
  function digTick(dt) {
    const holding = mouseL || touchDig;
    if (!holding || !target || target.mob || !canPlay() || heldItem()?.id === 123) { dig = null; ring.style.opacity = "0"; return; }
    if (target.mob) return;
    if (!dig || dig.x !== target.x || dig.y !== target.y || dig.z !== target.z) dig = { x: target.x, y: target.y, z: target.z, id: target.id, t: 0, sent: 0, snd: 0 };
    const need = digTime(dig.id, heldItem()); if (!Number.isFinite(need)) { ring.style.opacity = "0"; return; }
    dig.t += dt; swingT = Math.max(swingT, 0.6);
    if (performance.now() - dig.sent > 400) { dig.sent = performance.now(); send({ t: "dig" }); }
    if (performance.now() - dig.snd > 260) { dig.snd = performance.now(); snd(pick(matOf(dig.id).brk), { vol: 0.25, rate: 1.2 }); }
    const k = Math.min(1, dig.t / Math.max(need, 0.001));
    ring.style.opacity = need > 0.05 ? "1" : "0"; ring.style.setProperty("--p", `${Math.round(k * 100)}%`);
    if (k >= 1) {
      const { x, y, z, id } = dig; dig = null; ring.style.opacity = "0";
      setBlock(x, y, z, 0); const up = world.get(x, y + 1, z); if (needsFloor(up)) setBlock(x, y + 1, z, 0);
      send({ t: "break", x, y, z }); burst(x, y, z, id); snd(pick(matOf(id).brk), { vol: 0.9 });
      if (need === 0) mouseL = touchDig ? mouseL : false; // flowers and torches: one per click
    }
  }

  // ---- moving ----
  let sendAt = 0;
  function physics(dt) {
    if (!world || me.dead) return;
    const fwd = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - stick.dy, side = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0) + stick.dx;
    const playing = canPlay(), sprint = keys.has("shift") || keys.has("control") || Math.hypot(stick.dx, stick.dy) > 0.95;
    const feet = world.get(Math.floor(me.x), Math.floor(me.y + 0.2), Math.floor(me.z)), head = world.get(Math.floor(me.x), Math.floor(me.y + PLAYER.eye), Math.floor(me.z));
    me.inWater = BLOCKS[feet]?.liquid || BLOCKS[world.get(Math.floor(me.x), Math.floor(me.y + 0.9), Math.floor(me.z))]?.liquid;
    const lava = feet === B.LAVA || head === B.LAVA;
    const sp = (sprint ? PLAYER.sprint : PLAYER.walk) * (me.inWater ? 0.55 : 1);
    let mx = 0, mz = 0;
    if (playing) { const l = Math.hypot(fwd, side) || 1, f = fwd / Math.max(1, l), s = side / Math.max(1, l); mx = -Math.sin(me.yaw) * f + Math.cos(me.yaw) * s; mz = -Math.cos(me.yaw) * f - Math.sin(me.yaw) * s; }
    const acc = me.ground ? 14 : 4;
    me.vx += (mx * sp - me.vx) * Math.min(1, dt * acc); me.vz += (mz * sp - me.vz) * Math.min(1, dt * acc);
    const jump = playing && (keys.has(" ") || touchJump);
    if (me.inWater) { me.vy = jump ? Math.min(3.6, me.vy + 22 * dt) : Math.max(-2.4, me.vy - 10 * dt); me.fallFrom = null; }
    else { me.vy = Math.max(-50, me.vy - PLAYER.gravity * dt); if (jump && me.ground) { me.vy = PLAYER.jump; me.ground = false; } }
    const wasGround = me.ground;
    // small steps, so a fast fall never skips through a floor
    const n = Math.ceil(Math.max(Math.abs(me.vx), Math.abs(me.vy), Math.abs(me.vz)) * dt / 0.3) || 1; let ground = false;
    for (let i = 0; i < n; i++) { const r = moveBody(world, me, me.vx * dt / n, me.vy * dt / n, me.vz * dt / n, PLAYER.w, PLAYER.h); if (r.ground) ground = true; }
    if (!ground && me.vy <= 0 && boxHits(world, me.x, me.y - 0.05, me.z, PLAYER.w, 0.05)) ground = true;
    me.ground = ground;
    // falling: count from the highest point; land hard and it hurts
    if (!ground && !me.inWater) { if (me.fallFrom === null || me.y > me.fallFrom) me.fallFrom = me.y; }
    if (ground && !wasGround) { const drop = (me.fallFrom ?? me.y) - me.y; me.fallFrom = null; if (drop > 3.6) { send({ t: "hurt", dmg: Math.ceil(drop - 3), why: "fall" }); snd("crunch_quick"); } else if (drop > 1.2) snd(matOf(world.get(Math.floor(me.x), Math.floor(me.y - 0.5), Math.floor(me.z))).step + "1", { vol: 0.5 }); }
    if (ground) me.fallFrom = null;
    if (lava && performance.now() > me.lavaAt) { me.lavaAt = performance.now() + 500; send({ t: "hurt", dmg: 3, why: "lava" }); }
    if (BLOCKS[head]?.liquid && head === B.WATER) { me.headWet += dt; if (me.headWet > 12 && performance.now() > me.lavaAt) { me.lavaAt = performance.now() + 1000; send({ t: "hurt", dmg: 2, why: "drown" }); } } else me.headWet = 0;
    if (me.inWater && !me.wasWater && me.vy < -4) snd("splash_quick", { vol: 0.6 }); me.wasWater = me.inWater;
    if (me.y < -20) { me.y = H; me.vy = 0; send({ t: "hurt", dmg: 20, why: "fall" }); }
    // footsteps
    const moved = Math.hypot(me.vx, me.vz) * dt; if (ground && moved > 0) { me.stepAcc += moved; if (me.stepAcc > (sprint ? 2.4 : 1.9)) { me.stepAcc = 0; const under = world.get(Math.floor(me.x), Math.floor(me.y - 0.5), Math.floor(me.z)); if (under) snd(matOf(under).step + (1 + Math.floor(Math.random() * (matOf(under).step.includes("vinyl") ? 2 : 4))), { vol: 0.35 }); } }
    if (performance.now() > sendAt) { sendAt = performance.now() + 100; send({ t: "in", x: +me.x.toFixed(2), y: +me.y.toFixed(2), z: +me.z.toFixed(2), yaw: +me.yaw.toFixed(2), pitch: +me.pitch.toFixed(2), held }); }
  }

  // ---- each frame ----
  const ro = new ResizeObserver(() => { const w = host.clientWidth, hh = host.clientHeight; if (!w || !hh) return; renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); }); ro.observe(host);
  let raf = 0, prev = performance.now(), gone = 0, music = null, night = null;
  const qTmp = new T.Quaternion(), eTmp = new T.Euler(); const bloodCol = new T.Color(0x4a0606); const dayCol = new T.Color(0x8ec8ff), duskCol = new T.Color(0xf2925e), nightCol = new T.Color(0x070b1c), tmp = new T.Color(), waterFog = new T.Color(0x1d4f8a);
  function frame() {
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) { if (++gone > 30) api.destroy(); return; } gone = 0;
    const nowP = performance.now(), dt = Math.min(0.05, (nowP - prev) / 1000); prev = nowP;
    if (!world || !hello) { renderer.render(scene, camera); return; }
    physics(dt);
    camera.position.set(me.x, me.y + PLAYER.eye, me.z); camera.rotation.set(me.pitch, me.yaw, 0, "YXZ");
    streamChunks(touchy() ? 6 : 9);
    // the time of day
    const f = (fVal + (nowP - fAt) / (20 * 60 * 1000)) % 1, dl = daylight(f), dusk = Math.max(0, 1 - Math.abs(f - 0.635) / 0.05) + Math.max(0, 1 - Math.abs(f - 0.99) / 0.03);
    tmp.copy(nightCol).lerp(dayCol, (dl - 0.18) / 0.82).lerp(duskCol, Math.min(0.6, dusk * 0.6));
    if (blood && nightNow) tmp.lerp(bloodCol, 0.55);
    const under = BLOCKS[world.get(Math.floor(me.x), Math.floor(me.y + PLAYER.eye), Math.floor(me.z))]?.liquid;
    scene.background.copy(under ? waterFog : tmp); uni.uFog.value.copy(under ? waterFog : tmp);
    uni.uNear.value = under ? 2 : FAR * 0.55; uni.uFar.value = under ? 18 : FAR - 6; water.classList.toggle("on", Boolean(under));
    uni.uSky.value.setRGB(dl, dl * (0.95 + 0.05 * (1 - dusk)), dl * (1 - dusk * 0.25));
    hemi.intensity = 0.35 + dl * 1.1; sun.intensity = dl * 1.3;
    const ang = f * Math.PI * 2; sky.position.copy(camera.position);
    sunMesh.position.set(Math.cos(ang) * 250, Math.sin(ang) * 250, 40); sunMesh.lookAt(camera.position); moonMesh.position.set(-Math.cos(ang) * 250, -Math.sin(ang) * 250, -40); moonMesh.lookAt(camera.position);
    sun.position.set(me.x + Math.cos(ang) * 50, Math.max(10, Math.sin(ang) * 50), me.z + 10); sun.target.position.set(me.x, me.y, me.z);
    stars.material.opacity = Math.max(0, 1 - dl * 1.6);
    moonMesh.material.color.set(blood && nightNow ? 0xff3a2a : 0xdfe6ff);
    const nightNow = isNight(f);
    const when = `Day ${worldDay} · ${nightNow ? (blood ? "Blood Moon" : "Night") : f > 0.55 ? "Evening" : f < 0.12 ? "Morning" : "Daytime"}`;
    if (clock.dataset.when !== when) { clock.dataset.when = when; clock.classList.toggle("blood", nightNow && blood); clock.replaceChildren(ico(nightNow ? "night" : "sun", nightNow ? (blood ? "#ff6060" : "#b9c6ff") : "#ffd46b"), h("span", { text: when })); }
    // where you are, and which way home is
    const homeDist = home ? Math.hypot(home[0] - me.x, home[2] - me.z) : 0, homeAng = home ? Math.atan2(-(home[0] - me.x), -(home[2] - me.z)) - me.yaw : 0;
    const where = `${Math.floor(me.x)} ${Math.floor(me.y)} ${Math.floor(me.z)}|${home ? Math.round(homeDist) : ""}|${Math.round(homeAng * 20)}`;
    if (compass.dataset.w !== where) { compass.dataset.w = where; const arrow = h("i", { class: "bl-arrow" }); arrow.style.transform = `rotate(${-homeAng}rad)`; compass.replaceChildren(h("span", { text: `X ${Math.floor(me.x)} · Y ${Math.floor(me.y)} · Z ${Math.floor(me.z)}` }), home && homeDist > 3 ? h("span", { class: "bl-home" }, ico("house"), arrow, h("b", { text: `${Math.round(homeDist)} m` })) : null); }
    nightWas = nightNow;
    // music by day, crows and wind at night
    if (sfx?.loop && !music) { music = sfx.loop("bgm_day", 0); night = sfx.loop("ambient_night", 0); }
    music?.set(nightNow || under ? 0 : 0.22, 2); night?.set(nightNow ? 0.35 : 0, 2);
    if (Math.random() < dt / 20) snd(nightNow ? (Math.random() < 0.5 ? "crow_1" : "crows_multiple") : "bird_tweet", { vol: 0.25 });

    // pointing at something
    target = canPlay() ? findTarget() : null;
    if (target && !target.mob) { outline.visible = true; outline.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5); const cr = BLOCKS[target.id]?.cross; outline.scale.set(cr ? 0.6 : 1, cr ? 0.8 : 1, cr ? 0.6 : 1); if (cr) outline.position.y -= 0.1; }
    else outline.visible = false;
    cross.classList.toggle("mob", Boolean(target?.mob));
    digTick(dt);
    if ((mouseL || touchDig) && (target?.mob || heldItem()?.id === 123)) primary(false);
    if (mouseR && nowP > nextPlace) secondary();

    // hand
    swingT = Math.max(0, swingT - dt * 3.2); const sw = Math.sin(swingT * Math.PI);
    const bob = me.ground ? Math.sin(nowP / 130) * Math.min(1, Math.hypot(me.vx, me.vz) / 4) * 0.02 : 0;
    hand.position.set(0.42 - sw * 0.12, -0.36 + bob - sw * 0.05, -0.62 - sw * 0.1); hand.rotation.set(-sw * 0.9, sw * 0.3, 0);
    hand.visible = !me.dead;

    // everyone else, drawn a tenth of a second behind so they move smoothly
    const rt = (last?.now ?? 0) + (nowP - fAt) - 120;
    for (const b of bodies.values()) {
      const buf = b.buf; if (!buf.length) continue;
      let a = buf[0], c = buf[buf.length - 1];
      for (let i = buf.length - 1; i > 0; i--) if (buf[i - 1][0] <= rt) { a = buf[i - 1]; c = buf[i]; break; }
      const k = c[0] > a[0] ? Math.max(0, Math.min(1, (rt - a[0]) / (c[0] - a[0]))) : 1;
      const x = a[1] + (c[1] - a[1]) * k, y = a[2] + (c[2] - a[2]) * k, z = a[3] + (c[3] - a[3]) * k;
      let dy = c[4] - a[4]; if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2; const yaw = a[4] + dy * k;
      const px = b.g.position.x, pz = b.g.position.z; b.spd = b.spd * 0.8 + (Math.hypot(x - px, z - pz) / Math.max(dt, 0.001)) * 0.2;
      b.g.position.set(x, y, z); b.g.rotation.y = yaw + Math.PI;
      if (b.hp) { b.hp.quaternion.copy(camera.quaternion); b.hp.quaternion.premultiply(qTmp.setFromEuler(eTmp.set(0, -b.g.rotation.y, 0))); const fr = Math.max(0, (b.hpv ?? 1) / (b.max || 1)); b.bar.scale.x = Math.max(0.001, fr); b.bar.position.x = -(1 - fr) * 0.4; b.hp.visible = fr < 1 && !b.deadAt; }
      const c2 = b.c; if (!c2) continue;
      const dead = Boolean(b.deadAt), wind = b.actAt && sNow() - b.actAt < 600;
      if (b.kind === "player") {
        c2.obj.visible = !b.dead;
        if (b.act === "hit" && rtFresh(b)) play(c2, "Melee_1H_Attack_Chop", { once: true, speed: 1.6 });
        else if (b.act === "shoot" && rtFresh(b)) play(c2, "Ranged_1H_Shoot", { once: true, speed: 1.3 });
        else if ((b.act === "dig" || b.act === "place") && rtFresh(b)) play(c2, "Melee_1H_Attack_Stab", { once: true, speed: 1.5 });
        else if (b.spd > 0.8) { if (c2.now !== "Running_A" && !(c2.acts[c2.now]?.isRunning() && c2.now?.startsWith("Melee"))) play(c2, "Running_A", { speed: Math.max(0.8, b.spd / 4.5) }); }
        else if (!c2.acts[c2.now]?.isRunning() || c2.now === "Running_A") play(c2, "Idle_A");
      } else if (ANIMALS[b.kind]) {
        if (dead) { const kk = Math.min(1, (nowP - b.deadAt) / 450); c2.obj.rotation.z = kk * 1.5; c2.obj.position.y = kk * 0.1; }
        else { const sw = Math.sin(nowP / (b.spd > 2 ? 70 : 140)) * Math.min(0.7, b.spd * 0.35); c2.legs.forEach((l, i) => { l.rotation.x = (i % 2 === (i < 2 ? 0 : 1) ? sw : -sw); }); c2.obj.position.y = b.kind === "chicken" ? Math.abs(sw) * 0.04 : 0; }
      } else if (b.kind === "zombie") {
        if (dead) { const kk = Math.min(1, (nowP - b.deadAt) / 500); c2.zed.rotation.x = -kk * 1.4; c2.zed.position.y = -kk * 0.3; }
        else if (b.st === "rise") { const kk = Math.min(1, (nowP - (b.rise ?? nowP)) / 1000); c2.zed.position.y = -1.8 * (1 - kk); }
        else { c2.zed.position.y = Math.abs(Math.sin(nowP / 220)) * 0.05; c2.zed.rotation.z = Math.sin(nowP / 220) * 0.12; c2.zed.rotation.x = wind && b.act === "swing" ? -0.4 : 0.12; }
      } else {
        if (dead) play(c2, "Skeletons_Death", { once: true });
        else if (b.st === "rise") play(c2, "Skeletons_Awaken_Floor", { once: true, speed: 1.6 });
        else if (wind && b.act === "shoot") play(c2, "Ranged_1H_Shoot", { once: true, speed: 1.2 });
        else if (wind && b.act === "swing") play(c2, b.kind === "brute" ? "Melee_2H_Attack_Chop" : "Melee_1H_Attack_Chop", { once: true, speed: 1.3 });
        else if (b.spd > 0.3) { if (!c2.acts[c2.now]?.isRunning() || c2.now === "Idle_A") play(c2, b.kind === "brute" ? "Skeletons_Walking" : "Running_A", { speed: Math.max(0.7, b.spd / 3) }); }
        else if (!c2.acts[c2.now]?.isRunning() || c2.now === "Running_A" || c2.now === "Skeletons_Walking") play(c2, "Idle_A");
      }
      c2.mixer?.update(dt);
      // red when hit, orange when burning
      b.hit = Math.max(0, b.hit - dt);
      const glow = b.hit > 0 ? [1, 0.1, 0.1, 0.6] : b.burn && !dead ? [1, 0.45, 0.1, 0.35 + Math.sin(nowP / 60) * 0.2] : null;
      if (glow || b.glowing) { c2.obj.traverse(o => { if (o.isMesh && o.material?.emissive) { o.material.emissive.setRGB(glow?.[0] ?? 0, glow?.[1] ?? 0, glow?.[2] ?? 0); o.material.emissiveIntensity = glow?.[3] ?? 0; } }); b.glowing = Boolean(glow); }
      if (dead && nowP - b.deadAt > 1400) b.g.visible = false;
    }
    for (const a of arrows.values()) { const t = (nowP - a.at) / 1000; a.m.position.set(a.x + a.vx * t, a.y + a.vy * t - 4.5 * t * t, a.z + a.vz * t); a.m.lookAt(a.m.position.x + a.vx, a.m.position.y + a.vy - 9 * t, a.m.position.z + a.vz); }
    for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.life -= dt; p.vy -= 18 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.scale.setScalar(Math.max(0.01, p.life)); if (p.life <= 0) { scene.remove(p.m); bits.splice(i, 1); } }
    if (center.classList.contains("show") && nowP > centerUntil) center.classList.remove("show");
    renderer.render(scene, camera);
  }
  const sNow = () => (last?.now ?? Date.now()) + (performance.now() - fAt);
  const rtFresh = b => sNow() - b.actAt < 500;

  // ---- the weekly monster prize: where you stand, refreshed every half minute (and soon after you get a kill) ----
  let raceTimer = 0, raceSoon = 0;
  function showRace() {
    if (!races || destroyed) return;
    Promise.resolve(races()).then(list => {
      const p = (list ?? []).find(x => x.rule === "realm"); if (!p || destroyed) { raceEl.replaceChildren(); raceEl.classList.remove("on"); return; }
      const mine = p.top.find(r => r.me) ?? p.mine, lead = p.top[0];
      raceEl.classList.add("on"); raceEl.title = `${p.title}: ${p.label}`;
      raceEl.replaceChildren(ico("trophy", "#ffd46b"), h("span", { text: mine ? `#${mine.rank} · ${mine.text}` : "Not on the board yet" }), lead && !lead.me ? h("small", { text: `1st: ${lead.name}, ${lead.text}` }) : null);
    }).catch(() => {});
  }
  if (races) { showRace(); raceTimer = setInterval(showRace, 30_000); }

  // ---- start ----
  help.replaceChildren(h("b", { text: "Click to play" }), h("span", { text: "WASD move · Space jump · Shift sprint · Left click dig and fight · Right click place, eat, wear, hoe, plant or sleep in a bed · 1–9 or wheel pick · E pack and crafting · Enter chat" }));
  center.className = "bl-center show"; center.textContent = "Building the world…"; centerUntil = performance.now() + 60_000;
  const atlasReady = new Promise((ok, no) => new T.TextureLoader().load(ATLAS, t => { t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace; ok(t); }, undefined, no));
  Promise.all([atlasReady, loadRealm(), glb("cryptanims"), glb("gear")]).then(([tex, d, an, ge]) => {
    if (destroyed) return; atlas = tex; uni.map.value = tex; data = d; clips = an.animations; gear = {}; for (const c of ge.scene.children) gear[c.name] = c;
    // the average color of each block's texture, for the bits that fly off it
    try { const cv = document.createElement("canvas"); cv.width = cv.height = 256; const g = cv.getContext("2d"); g.drawImage(tex.image, 0, 0); tileColors = {}; for (const b of Object.values(BLOCKS)) { const [c, r] = b.tex, px = g.getImageData(c * 16, r * 16, 16, 16).data; let R = 0, G = 0, Bc = 0, n = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) { R += px[i]; G += px[i + 1]; Bc += px[i + 2]; n++; } if (n) tileColors[b.tex.join(",")] = `rgb(${R / n | 0},${G / n | 0},${Bc / n | 0})`; } } catch { /* plain gray bits then */ }
    connect();
  }).catch(() => { center.textContent = "Blocklands couldn't load on this device."; });
  raf = requestAnimationFrame(frame);

  const api = {
    destroy() {
      if (destroyed) return; destroyed = true; cancelAnimationFrame(raf); ro.disconnect(); clearTimeout(invSendT); clearInterval(raceTimer); clearTimeout(raceSoon); menu.done(); offSettings();
      if (hello) send({ t: "inv", inv, armor, held });
      window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); window.removeEventListener("mouseup", mouseUp);
      document.removeEventListener("pointerlockchange", onLock); document.removeEventListener("mousemove", onMove);
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      music?.stop(); night?.stop();
      try { ws?.close(1000, "left"); } catch { /* fine */ }
      for (const k of [...meshes.keys()]) dropMesh(k);
      renderer.dispose(); host.replaceChildren(); onLeave?.();
    }
  };
  return api;
}
