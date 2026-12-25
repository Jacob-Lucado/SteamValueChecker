// Relic Rush: the endless runner, drawn in 3D (Three.js) in each player's own browser.
// Everyone gets the same course from the race's seed, so a race is fair without sending the course around.
// The server only hears how far you got (a few times a second) and when you fall.
import * as T from "./three-0.187-full.js";
import { makeGfx, makeSun, makeMist, makeMotes, bumps } from "./gfx.js";
import { loadRuins, imgTex, voxGeo, loadAnims, sampleClip, makeRig, poseRig, aimQ } from "./voxkit.js";
import { useMenu } from "./gamemenu.js";
import { landOrder, loadLands, prop, tickLands, dropLands, POWERS } from "./runlands.js";

const LANE = 1.7, TILE = 6, RUN_W = LANE * 3 + 0.9;
const speedAt = t => Math.min(22, 9 + 0.12 * Math.max(0, t));
const JUMP_V = 8.2, GRAV = 25, SLIDE = 0.62;

// ---- the course, from a seed: identical in every browser ----
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function makeCourse(seed) {
  const r = rng(seed), extra = rng(seed ^ 0x2f6b1d), items = [], junctions = [];
  let s = 45, nextJ = 160 + Math.floor(r() * 60);
  const coins = (from, lane, n, arc = false) => { for (let k = 0; k < n; k++) items.push({ type: "coin", s: from + k * 1.6, lane, y: arc ? 0.6 + Math.sin((k / (n - 1)) * Math.PI) * 1.4 : 0.6 }); };
  function extend(to) {
    while (s < to) {
      if (s > nextJ - 22) { // a fork: clear run-up, then the turn
        const dir = r() < 0.5 ? -1 : 1;
        junctions.push({ s: nextJ, dir });
        coins(nextJ - 18, 1, 6);
        if (extra() < 0.62) items.push({ type: "power", s: nextJ + 15, lane: Math.floor(extra() * 3), y: 0.7, kind: ["magnet", "shield", "double"][Math.floor(extra() * 3)] });
        s = nextJ + 22; nextJ = s + 150 + Math.floor(r() * 90);
        continue;
      }
      const far = Math.min(1, s / 2500), gapBetween = 15 - far * 6 + r() * 8;
      const pick = r();
      if (pick < 0.24) { items.push({ type: "log", s, s1: s + 0.6 }); coins(s - 4.8, Math.floor(r() * 3), 7, true); }
      else if (pick < 0.44) { items.push({ type: "beam", s, s1: s + 0.5 }); }
      else if (pick < 0.7) { const a = Math.floor(r() * 3), b = r() < 0.45 ? (a + 1 + Math.floor(r() * 2)) % 3 : -1; items.push({ type: "block", s, s1: s + 1.2, lanes: b < 0 ? [a] : [a, b] }); coins(s + 6, [0, 1, 2].find(l => l !== a && l !== b) ?? 1, 5); }
      else if (pick < 0.84 && s > 120) { items.push({ type: "gap", s, s1: s + 3.2 + far * 1.2 }); }
      else coins(s, Math.floor(r() * 3), 8);
      s += gapBetween;
    }
    items.sort((a, b) => a.s - b.s); // relics are laid down around obstacles, so keep the list in course order
  }
  return { items, junctions, extend, ensure(to) { if (s < to) extend(to); } };
}

// ---- textures, drawn in code ----
function tex(w, h, draw, rep) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t; }
// golden hour up top, the abyss below the causeway
const skyTex = () => tex(16, 512, (g, w, h) => {
  const bg = g.createLinearGradient(0, 0, 0, h);
  for (const [at, c] of [[0, "#3f6fb8"], [0.32, "#9db6dd"], [0.46, "#ffcf98"], [0.5, "#f0a46a"], [0.56, "#5a3a3a"], [0.75, "#1a1218"], [1, "#07060a"]]) bg.addColorStop(at, c);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
});
const faceTex = () => tex(32, 32, g => { g.fillStyle = "#f1c27d"; g.fillRect(0, 0, 32, 32); g.fillStyle = "#4a2c16"; g.fillRect(0, 0, 32, 8); g.fillStyle = "#fff"; g.fillRect(6, 14, 6, 5); g.fillRect(20, 14, 6, 5); g.fillStyle = "#2a3b8f"; g.fillRect(9, 14, 3, 5); g.fillRect(23, 14, 3, 5); g.fillStyle = "#7a3b2e"; g.fillRect(11, 24, 10, 2); });

export function mountRunner(host, { getRace, clock, report, sfx, h }) {
  const canvas = document.createElement("canvas"); canvas.className = "rr-canvas";
  const hud = h("div", { class: "rr-hud" });
  const dist = h("b", { class: "rr-dist", text: "0 m" }), relics = h("b", { class: "rr-relics", text: "◆ 0" }), spd = h("span", { class: "rr-speed" });
  const race = h("div", { class: "rr-race" }), big = h("div", { class: "rr-big" }), hint = h("div", { class: "rr-hint" });
  const pick = h("div", { class: "rr-pick" });
  hud.append(h("div", { class: "rr-top" }, h("div", { class: "rr-stats" }, dist, relics, spd), race), big, hint, pick);
  host.replaceChildren(canvas, hud);

  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new T.Scene(); scene.fog = new T.Fog(0xf0a468, 45, 190);
  const camera = new T.PerspectiveCamera(62, 16 / 9, 0.1, 900);
  const hemi = new T.HemisphereLight(0xb9b4ff, 0x6b3f2c, 0.5); scene.add(hemi);
  const sun = makeSun(scene, { color: 0xffb878, power: 4.6, from: [-13, 12, -22], size: 22, far: 80 }), fill = new T.DirectionalLight(0x9fb0ff, 0.9); fill.position.set(6, 8, 14); scene.add(fill);
  const gfx = makeGfx(renderer, scene, camera, { sky: { top: "#20265e", mid: "#b4567a", low: "#ff9d55", floor: "#43202c", sun: [-0.3, 0.2, -1], sunColor: "#ffc27a", clouds: 0.62, stars: 0.35 }, env: 0.85, expo: 1.5, lift: [0.02, 0.004, 0.03], gain: [1.03, 1, 0.98], sat: 1.12, shafts: 0.5, ao: { reach: 0.9, power: 1.7 }, dof: 0.12 });
  const mist = makeMist({ color: "#ffb27a", dark: "#6b3347", size: 560, scale: 0.028, glow: 0.5 }); mist.position.y = -13; scene.add(mist); const motes = makeMotes(scene, { color: "#ffcf8a", hot: 3, size: 0.045 });

  // ---- materials: stone from the ruins pack (filled in once it has loaded) ----
  let R = null;
  const flat = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });
  const stoneTop = flat(0x8a8a8a), stoneSide = flat(0x6a6a6a), crack = flat(0x7a7a7a);
  const slabMat = [stoneSide, stoneSide, stoneTop, stoneSide, stoneSide, stoneSide];
  const voxMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), glowMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0xff9a3c, emissiveIntensity: 1.7 });
  // each land has its own stone: the picture's light and dark stay, its color changes
  const stains = new Map([stoneTop, stoneSide, crack, voxMat].map(m => { const u = { uStain: { value: new T.Color("#ffffff") }, uHow: { value: 0 } }; m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uStain; uniform float uHow;").replace("#include <color_fragment>", "#include <color_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(.3, .59, .11)); diffuseColor.rgb = mix(diffuseColor.rgb, uStain * min(1.15, pow(l, .62) * 1.75), uHow); }"); }; m.customProgramCacheKey = () => "stain"; return [m, u]; }));
  const arrowMat = flat(0xffd23f, { emissive: 0xffa500, emissiveIntensity: 1.2 }), voidEdge = flat(0x2a1a14);
  const G = {
    floor: new T.BoxGeometry(RUN_W, 2.4, TILE), edge: new T.BoxGeometry(0.3, 0.22, 1), lintel: new T.BoxGeometry(RUN_W + 0.6, 0.9, 0.7), ledge: new T.BoxGeometry(2.9, 2.4, 2.9)
  };
  const bubbleG = new T.SphereGeometry(0.72, 32, 20), bubbleM = Object.fromEntries(Object.entries(POWERS).map(([k, v]) => [k, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new T.Color(v.color) } }, vertexShader: "varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }", fragmentShader: "varying vec3 n; varying vec3 v; uniform vec3 c; void main(){ vec3 a = normalize(n); float f = 1. - abs(dot(a, normalize(v))); float s = pow(max(0., dot(a, normalize(vec3(-.5, .8, .6)))), 40.); gl_FragColor = vec4(c * (.7 + f * 2.4) + s * 3., .1 + pow(f, 2.2) * .8 + s); }" })]));
  // a model from the pack, standing on its base; s is metres per voxel (sy stretches height)
  function vox(name, { s = 0.1, sy, mat = voxMat } = {}) {
    if (!R) return new T.Group();
    const m = new T.Mesh(voxGeo(name, R.models[name]), mat); m.scale.set(s, sy ?? s, s); return m;
  }
  loadRuins().then(d => {
    R = d;
    const t = k => imgTex(d.tex[k]);
    // the causeway slab: mossy flagstones on top, brick down the sides (6 m of slab ≈ one 6.6 m picture)
    const top = t("mossTop"), side = t("wallSide"); side.repeat.set(1, 2.4 / 6.5);
    stoneTop.map = top; stoneTop.color.set(0xffffff); stoneSide.map = side; stoneSide.color.set(0xffffff); crack.map = t("crackTop"); crack.color.set(0xffffff);
    for (const m of [stoneTop, stoneSide, crack]) { const lit = () => { m.normalMap = bumps(m.map, 3); m.roughness = 0.78; m.flatShading = false; m.needsUpdate = true; }; if (m.map.image?.complete === false) m.map.image.addEventListener("load", lit); else lit(); m.needsUpdate = true; }
    if (!st.turning) buildWorld();
  }).catch(() => { /* plain stone it is */ });

  // ---- the runner: a blocky explorer ----
  const skin = flat(0xf1c27d), shirt = flat(0xd9a05b), pants = flat(0x4a3a2a), boots = flat(0x2b1d12), hat = flat(0x7a5530);
  const me = new T.Group(); scene.add(me);
  const part = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  const body = new T.Group(); me.add(body);
  // a jointed figure that plays the animation pack's clips, with a hat and a backpack on
  const rig = makeRig({ hip: 0.82, torso: [0.5, 0.62, 0.28], head: 0.46, arm: [0.18, 0.58], leg: [0.22, 0.82], mats: { skin, shirt, pants, hair: hat, face: new T.MeshStandardMaterial({ map: faceTex(), roughness: 0.9 }), boots } });
  body.add(rig.root);
  rig.head.add(part(new T.BoxGeometry(0.62, 0.06, 0.62), hat, 0, 0.47, 0), part(new T.BoxGeometry(0.42, 0.16, 0.42), hat, 0, 0.56, 0));
  rig.torso.add(part(new T.BoxGeometry(0.38, 0.44, 0.16), hat, 0, 0.34, 0.22), part(new T.BoxGeometry(0.52, 0.07, 0.3), boots, 0, 0.02, 0));
  let anims = null; loadAnims().then(x => { anims = x; });
  me.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const aura = new T.Mesh(new T.SphereGeometry(1.15, 32, 20), bubbleM.shield); aura.position.y = 0.95; aura.visible = false; me.add(aura);

  // ---- the world: one straight stretch at a time, rebuilt at each fork ----
  const course = makeCourse(getRace().seed), landAt = landOrder(getRace().seed);
  // the look of the place: eased over from one land to the next. The light under the sky is redrawn a few times on the way
  let forks = 0, land = landAt(0), ease_ = 1, envAt = 0; const now_ = {}, C = c => new T.Color(c);
  const lookOf = l => ({ top: C(l.sky.top), mid: C(l.sky.mid), low: C(l.sky.low), floorC: C(l.sky.floor), sunC: C(l.sky.sunColor), fog: C(l.fog), ma: C(l.mist[0]), mb: C(l.mist[1]), sun: C(l.sun[0]), ha: C(l.hemi[0]), hb: C(l.hemi[1]), motes: C(l.motes).multiplyScalar(3), clouds: l.sky.clouds, stars: l.sky.stars, power: l.sun[1], amb: l.hemi[2] });
  Object.assign(now_, lookOf(land)); let goal = lookOf(land);
  function enterLand(n) { land = landAt(n); goal = lookOf(land); ease_ = 0; envAt = 0; for (const [m, c] of [[stoneTop, land.stone], [crack, land.stone], [stoneSide, land.side], [voxMat, land.vox]]) { const u = stains.get(m); u.uStain.value.set(c); u.uHow.value = land.near.length ? 0.86 : 0; } big.textContent = land.name; big.className = "rr-big land"; clearTimeout(landTimer); landTimer = setTimeout(() => { if (!st.dead && big.className.includes("land")) big.textContent = ""; }, 1900); }
  let landTimer = 0;
  function easeLand(dt) {
    if (ease_ >= 1) return; ease_ = Math.min(1, ease_ + dt / 1.6); const k = ease_ >= 1 ? 1 : Math.min(1, dt * 3.4), U = gfx.sky.u, M = mist.material.uniforms;
    for (const key of Object.keys(goal)) { if (now_[key].isColor) now_[key].lerp(goal[key], k); else now_[key] += (goal[key] - now_[key]) * k; }
    for (const key of ["top", "mid", "low", "floorC", "sunC"]) U[key].value.copy(now_[key]); U.clouds.value = now_.clouds; U.stars.value = now_.stars; scene.fog.color.copy(now_.fog); M.a.value.copy(now_.ma); M.b.value.copy(now_.mb);
    sun.light.color.copy(now_.sun); sun.light.intensity = now_.power; hemi.color.copy(now_.ha); hemi.groundColor.copy(now_.hb); hemi.intensity = now_.amb; motes.mesh.material.uniforms.col.value.copy(now_.motes); gfx.grade.shaftC.value.set(now_.sunC.r, now_.sunC.g, now_.sunC.b);
    if (ease_ >= 1 || (ease_ > 0.5 && !envAt)) { envAt = 1; gfx.sky.set(); }
  }
  loadLands().then(() => { if (!destroyed && !st.turning) buildWorld(); }).catch(() => { /* the bare causeway still runs */ });
  let world = null, frameS = 0, nextJ = null;
  function placeAlong(group, s, lane, y, j, heading) { // heading 0: straight ahead; ±1: the branch past fork j
    if (!heading) group.position.set((lane - 1) * LANE, y, -(s - frameS));
    else { const jz = -(j.s - frameS), along = s - j.s; group.position.set(heading * along, y, jz + heading * (lane - 1) * LANE); group.rotation.y = -heading * Math.PI / 2; }
  }
  const hash = n => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
  function buildWorld() {
    if (world) { scene.remove(world); world.traverse(o => { if (o.isMesh && o.geometry && !Object.values(G).includes(o.geometry) && !o.userData.shared) o.geometry.dispose(); }); }
    world = new T.Group(); scene.add(world);
    // make sure the course exists well past the next fork before looking for it (this is what keeps it endless)
    course.ensure(frameS + 600);
    const j = course.junctions.find(x => x.s > frameS + 1); nextJ = j;
    const end = j ? j.s + 1.8 : frameS + 400; course.ensure(end + 80);
    const gaps = course.items.filter(it => it.type === "gap" && it.s1 > frameS - 10 && it.s < end);
    const solid = (a, b, heading) => { // a run of causeway from a to b (course metres), with curbs and ruins either side
      const len = b - a; if (len <= 0.05) return;
      const grp = new T.Group(); world.add(grp);
      for (let o = 0; o < len; o += TILE) { const l = Math.min(TILE, len - o), f = new T.Mesh(G.floor, slabMat); f.scale.z = l / TILE; f.position.set(0, -1.2, -(o + l / 2)); f.receiveShadow = true; grp.add(f); }
      for (const sx of [-1, 1]) { const e = new T.Mesh(G.edge, crack); e.scale.z = len; e.position.set(sx * (RUN_W / 2 - 0.15), 0.11, -len / 2); grp.add(e); }
      for (let c = Math.ceil(a / 12) * 12; c < b; c += 12) for (const sx of [-1, 1]) {
        const r = hash(c * 3 + sx), x = sx * (RUN_W / 2 + 1.1), z = -(c - a);
        // carved pillars, some broken off, with a lamp on every other one and moss now and then
        const p = r < 0.65 ? vox("PillarSquare", { s: 0.07 }) : vox("PillarRoundCut", { s: 0.1 }); p.position.set(x, -0.2, z); grp.add(p);
        if (r < 0.65 && (c / 12) % 2 === 0) { const l = vox("WallLight", { s: 0.06, mat: glowMat }); l.position.set(x - sx * 0.95, 2.2, z); l.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2; grp.add(l); }
        if (r > 0.8) { const m = vox(r > 0.9 ? "MossXL" : "MossMD", { s: 0.07 }); m.position.set(x - sx * 0.9, r < 0.65 ? 1.6 : 0.8, z); m.rotation.y = sx > 0 ? Math.PI : 0; grp.add(m); }
        // the land's own things: something beside the pillar, something big out in the mist
        const L = heading ? landAt(forks + 1) : land;
        if (L.near.length) {
          const q = hash(c * 1.7 + sx * 31), n = prop(L.near[Math.floor(q * L.near.length)]); if (n) { const ledge = new T.Mesh(G.ledge, slabMat); ledge.position.set(x + sx * 2.3, -1.45, z - 5.5); ledge.receiveShadow = true; grp.add(ledge); n.position.set(x + sx * 2.3, -0.25, z - 5.5); n.rotation.y = hash(c * 23 + sx) * 6.3; grp.add(n); }
          if (hash(c * 4.3 + sx) < 0.55) { const o = prop(L.far[Math.floor(hash(c * 8.1 + sx) * L.far.length)]); if (o) { o.position.set(sx * (RUN_W / 2 + 13 + hash(c * 6) * 14), -11, z - 3); o.rotation.y = hash(c * 19) * 6.3; grp.add(o); } }
        }
        // further out: broken walls and fallen blocks, half sunk into the abyss
        if (hash(c + 7 * sx) < 0.35) { const w = vox(hash(c) < 0.5 ? "WallBrokenMD" : "WallBrokenXL", { s: 0.1 }); w.position.set(sx * (RUN_W / 2 + 5 + hash(c * 5) * 4), -2.5 - hash(c * 9) * 2, z); w.rotation.y = (hash(c * 11) - 0.5) * 0.6; grp.add(w); }
        if (hash(c * 2 + sx) < 0.18) { const bl = vox(hash(c * 13) < 0.5 ? "BlockMossMD" : "BlockCrackMD", { s: 0.08 }); bl.position.set(sx * (RUN_W / 2 + 9 + hash(c) * 6), -4 - hash(c * 3) * 3, z); bl.rotation.y = hash(c * 17) * 3; grp.add(bl); }
      }
      if (!heading) grp.position.set(0, 0, -(a - frameS));
      else { const jz = -(j.s - frameS); grp.position.set(heading * (a - j.s), 0, jz); grp.rotation.y = -heading * Math.PI / 2; }
    };
    // straight causeway up to the fork (or far ahead), broken where the gaps are
    let a = frameS - 12;
    for (const gp of gaps) { solid(a, gp.s, 0); for (const z of [gp.s, gp.s1]) { const e = new T.Mesh(G.lintel, voidEdge); e.scale.set(1, 0.3, 0.3); e.position.set(0, -0.1, -(z - frameS)); world.add(e); } a = gp.s1; }
    solid(a, end, 0);
    if (j) { // the branch you turn onto, an arrow on the floor, and a ruined wall where the path ends
      solid(j.s - RUN_W / 2, j.s + 70, j.dir);
      const arrow = new T.Mesh(new T.BoxGeometry(1.6, 0.08, 0.4), arrowMat); arrow.position.set(j.dir * 1.2, 0.05, -(j.s - frameS)); world.add(arrow);
      const wall = vox("WallNormalMD", { s: 0.1 }); wall.rotation.y = Math.PI / 2; wall.position.set(0, -0.2, -(j.s - frameS) - RUN_W / 2 - 0.6); world.add(wall);
    }
    for (const it of course.items) {
      if (it.type === "gap" || it.s < frameS - 5 || it.s > end) continue;
      const g = new T.Group(); g.userData.it = it;
      if (it.type === "coin") { // an ancient coin, turning
        const m = vox(["CoinRuby", "CoinEmerald", "CoinAmethyst"][Math.floor(hash(it.s) * 3)], { s: 0.045, mat: glowMat }); m.rotation.x = Math.PI / 2; m.position.set(0, -0.1, 0.12);
        const spin = new T.Group(); spin.add(m); g.add(spin); placeAlong(g, it.s, it.lane, it.y, j, 0); g.userData.spin = spin;
      } else if (it.type === "power") { // a gift in a bubble
        const spin = new T.Group(), m = prop(POWERS[it.kind].model), ball = new T.Mesh(bubbleG, bubbleM[it.kind]); ball.userData.shared = true; if (m) { m.position.y = -0.42; spin.add(m); } spin.add(ball); g.add(spin); placeAlong(g, it.s, it.lane, it.y + 0.25, j, 0); g.userData.spin = spin;
      } else if (it.type === "log") { // a fallen column across the path: jump it
        const col = vox("PillarRoundCut", { s: 0.05, sy: (RUN_W - 0.3) / 37 }); col.rotation.z = Math.PI / 2; col.position.set((RUN_W - 0.3) / 2, 0.42, -0.3); g.add(col);
        placeAlong(g, it.s, 1, 0, j, 0);
      } else if (it.type === "beam") { // a stone lintel on two broken posts: slide under it
        const top = new T.Mesh(G.lintel, [crack, crack, stoneTop, crack, crack, crack]); top.position.y = 1.25 + 0.45 + 0.05; g.add(top);
        for (const sx of [-1, 1]) { const p = vox("PillarSquareCut", { s: 0.03, sy: 2.2 / 37 }); p.position.set(sx * (RUN_W / 2 + 0.05), 0, 0); g.add(p); }
        const moss = vox("MossMD", { s: 0.06 }); moss.position.set(-1.2, 0.3, 0.2); g.add(moss);
        placeAlong(g, it.s, 1, 0, j, 0);
      } else if (it.type === "block") for (const ln of it.lanes) { // something in the lane: a giant skull, a toppled chest, or a broken pillar
        const b = new T.Group(), r = hash(it.s * 7 + ln);
        if (r < 0.34) { const k = vox(r < 0.17 ? "Skull" : "SkullCracked", { s: 0.1 }); k.rotation.y = Math.PI; b.add(k); }
        else if (r < 0.6) { const c = vox("ChestBaseGold", { s: 0.07 }); c.rotation.y = Math.PI / 2; const lid = vox("ChestCover", { s: 0.07 }); lid.rotation.y = Math.PI / 2; lid.position.y = 15 * 0.07; b.add(c, lid); }
        else { const p = vox("PillarSquareCut", { s: 0.06 }); b.add(p); }
        placeAlong(b, it.s, ln, 0, j, 0); world.add(b);
      }
      if (g.children.length) world.add(g);
    }
  }

  // ---- KayKit heroes (your pick) with skeletons on your heels; the blocky explorer stands in until they've loaded ----
  const HEROES = ["Knight", "Barbarian", "Mage", "Ranger", "Rogue", "Rogue_Hooded"];
  const heroName = (() => { try { const v = localStorage.getItem("rr-hero"); return HEROES.includes(v) ? v : "Knight"; } catch { return "Knight"; } })();
  let destroyed = false, chosen = heroName, hero = null, clips = null, chasers = [], chaseGap = 2.6;
  const loader = new T.GLTFLoader(), glbs = {};
  const glb = name => (glbs[name] ??= new Promise((ok, no) => loader.load(`./models/kaykit/${name}.glb`, ok, undefined, no)));
  // one character: a fresh copy of the model (its own skeleton), 1.75 m tall, facing down the path, with its own animation player
  function character(gltf) {
    const obj = T.cloneSkinned(gltf.scene), box = new T.Box3().setFromObject(obj), hgt = Math.max(0.1, box.max.y - box.min.y);
    obj.scale.setScalar(1.75 / hgt); obj.rotation.y = Math.PI; obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    const mixer = new T.AnimationMixer(obj), acts = {};
    for (const c of clips) acts[c.name] = mixer.clipAction(c);
    return { obj, mixer, acts, now: null };
  }
  // switch animation with a short blend; one-shot moves hold their last frame
  function play(c, name, fade = 0.15, once = false, speed = 1) {
    const a = c.acts[name]; if (!a) return;
    a.timeScale = speed;
    if (c.now === name) return;
    const prev = c.acts[c.now]; c.now = name;
    a.reset(); a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = once; a.fadeIn(fade).play();
    if (prev) prev.fadeOut(fade);
  }
  async function loadHero(name) {
    try {
      const [gl, an] = await Promise.all([glb(name), glb("anims")]); if (destroyed || chosen !== name) return;
      clips ??= an.animations;
      if (hero) me.remove(hero.obj);
      hero = character(gl); me.add(hero.obj); body.visible = false;
    } catch { body.visible = true; }
  }
  async function loadChasers() {
    try {
      const [a, b, an] = await Promise.all([glb("Skeleton_Minion"), glb("Skeleton_Warrior"), glb("anims")]); if (destroyed) return;
      clips ??= an.animations;
      chasers = [character(a), character(b), character(a)];
      chasers.forEach(c => scene.add(c.obj));
    } catch { /* no skeletons, still a race */ }
  }
  loadHero(chosen); loadChasers();
  // the hero picker shows during the countdown
  function drawPick(show) {
    if (!show) { if (pick.childElementCount) pick.replaceChildren(); return; }
    if (pick.dataset.on === chosen && pick.childElementCount) return; pick.dataset.on = chosen;
    pick.replaceChildren(h("b", { text: "Pick your runner" }), ...HEROES.map(n => {
      const b = h("button", { class: "rr-hero" + (n === chosen ? " on" : ""), type: "button", text: n.replace("_", " ") });
      b.addEventListener("click", e => { e.stopPropagation(); chosen = n; try { localStorage.setItem("rr-hero", n); } catch { /* fine */ } loadHero(n); drawPick(true); });
      return b;
    }));
  }
  function heroFrame(dt, t, running, air, sliding) {
    drawPick(t < 0 && !st.started);
    if (hero) {
      if (st.dead) play(hero, st.fallY ? "Jump_Idle" : "Death_A", 0.1, !st.fallY);
      else if (!st.started) play(hero, "Idle_A");
      else if (sliding) play(hero, "Dodge_Forward", 0.08, true, 1.6);
      else if (air) play(hero, "Jump_Idle", 0.1);
      else if (st.land > 0.05) play(hero, "Jump_Land", 0.05, true, 1.5);
      else if (running) play(hero, "Running_A", 0.15, false, Math.max(0.9, speedAt(t) / 9));
      hero.mixer.update(dt);
    }
    // the skeletons: right behind you at the start, dropping back out of sight, then closing in when you go down
    if (!chasers.length) return;
    const want = st.dead ? (st.fallY ? 3 : 1.1) : !st.started ? 2.6 : t < 4 ? 2.4 + t * 0.3 : 10;
    chaseGap += (want - chaseGap) * Math.min(1, dt * (st.dead ? 2.5 : 0.8));
    chasers.forEach((c, i) => {
      const side = (i - 1) * 1.0, back = chaseGap + (i === 1 ? 0 : 0.9);
      c.obj.position.set(me.position.x + side, 0, me.position.z + back);
      c.obj.visible = chaseGap < 7;
      if (st.dead) play(c, chaseGap < 1.6 && !st.fallY ? (i === 1 ? "Melee_1H_Attack_Chop" : "Skeletons_Taunt") : st.fallY ? "Skeletons_Taunt" : "Running_A", 0.2, false);
      else if (!st.started) play(c, "Skeletons_Taunt");
      else play(c, "Running_A", 0.2, false, Math.max(0.9, speedAt(t) / 9));
      c.mixer.update(dt);
    });
  }

  // ---- the run ----
  const st = { s: 0, lane: 1, x: 0, y: 0, vy: 0, slide: 0, coins: 0, dead: false, why: null, fallY: 0, taken: new Set(), turning: null, lastReport: 0, started: false, ix: 0, gone: 0, phase: 0, deadT: 0, land: 0, magnet: 0, double: 0, shield: false, safe: 0 };
  frameS = 0; buildWorld();
  const alive = () => !st.dead;
  // a shield takes the hit for you, and gives you a moment to get clear
  function hit(why) { if (st.safe > 0) return; if (st.shield) { st.shield = false; st.safe = 1.1; if (st.fallY) st.fallY = 0; if (st.y < 0.4) { st.vy = JUMP_V * 0.8; st.slide = 0; } sfx?.play("foul"); note("Shield broken"); return; } die(why); }
  let noteTimer = 0; const note = text => { big.textContent = text; big.className = "rr-big note"; clearTimeout(noteTimer); noteTimer = setTimeout(() => { if (!st.dead && big.className.includes("note")) big.textContent = ""; }, 1100); };
  function take(it) { st.taken.add(it); const p = POWERS[it.kind]; if (it.kind === "shield") st.shield = true; else st[it.kind] = p.secs; sfx?.play("win"); note(p.name); }
  function die(why) { if (st.dead) return; st.dead = true; st.why = why; sfx?.play("lose"); report({ type: "dead", dist: st.s, coins: st.coins, why }); }
  function input(cmd) {
    if (st.dead || !st.started || st.turning) return;
    if (cmd === "left" || cmd === "right") {
      const d = cmd === "left" ? -1 : 1;
      if (nextJ && st.s > nextJ.s - 7 && st.s < nextJ.s + 1.6 && d === nextJ.dir) return turn();
      st.lane = Math.max(0, Math.min(2, st.lane + d));
    } else if (cmd === "jump") { if (st.y <= 0.001 && st.vy <= 0) { st.vy = JUMP_V; st.slide = 0; sfx?.play("rail", 500); } }
    else if (cmd === "slide") { st.slide = SLIDE; if (st.y > 0) st.vy = Math.min(st.vy, -12); sfx?.play("card"); }
  }
  function turn() { st.turning = { t: 0, dir: nextJ.dir, j: nextJ }; sfx?.play("turn"); }
  const keys = e => {
    if (/input|textarea|select/i.test(e.target?.tagName ?? "")) return;
    const k = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", ArrowUp: "jump", w: "jump", W: "jump", " ": "jump", ArrowDown: "slide", s: "slide", S: "slide" }[e.key];
    if (k) { e.preventDefault(); input(k); }
  };
  window.addEventListener("keydown", keys);
  const menu = useMenu({ id: "runner", name: "Relic Rush", renderer, scene, noShadows: true,
    actions: [{ id: "left", label: "Move left / turn left", key: "a" }, { id: "right", label: "Move right / turn right", key: "d" }, { id: "jump", label: "Jump", key: "w" }, { id: "slide", label: "Slide", key: "s" }] });
  let touch = null;
  canvas.addEventListener("pointerdown", e => { touch = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener("pointerup", e => {
    if (!touch) return; const dx = e.clientX - touch.x, dy = e.clientY - touch.y; touch = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return input("jump");
    input(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "jump" : "slide"));
  });

  function collide() {
    const s = st.s, half = 0.3, height = st.slide > 0 ? 0.8 : 1.75, items = course.items;
    while (st.ix < items.length && (items[st.ix].s1 ?? items[st.ix].s) < s - 3) st.ix++; // skip what's behind
    for (let i = st.ix; i < items.length; i++) {
      const it = items[i];
      if (it.s > s + 1.5) break;
      if (it.type === "coin") { if (!st.taken.has(it) && Math.abs(it.s - s) < (st.magnet > 0 ? 1.4 : 0.7) && (st.magnet > 0 || (it.lane === st.lane && Math.abs(it.y - (st.y + 0.8)) < 1.0))) { st.taken.add(it); st.coins += st.double > 0 ? 2 : 1; sfx?.play("chip"); } continue; }
      if (it.type === "power") { if (!st.taken.has(it) && Math.abs(it.s - s) < 0.8 && it.lane === st.lane) take(it); continue; }
      const s1 = it.s1 ?? it.s; if (s + half < it.s || s - half > s1) continue;
      if (it.type === "log" && st.y < 0.72) return hit("tripped over a fallen column");
      if (it.type === "beam" && st.y + height > 1.15) return hit("smacked into a stone lintel");
      if (it.type === "block" && it.lanes.some(ln => Math.abs(st.x - (ln - 1) * LANE) < 0.75)) return hit("ran into the ruins");
      if (it.type === "gap" && st.y <= 0.001) { if (st.shield || st.safe > 0) return hit("fell"); st.fallY = 0.001; return die("fell into the abyss"); }
    }
    if (nextJ && s > nextJ.s + 1.8 && !st.turning) { st.fallY = 0.001; die("missed a turn"); }
  }

  // ---- drawing ----
  function size() { const w = canvas.clientWidth || 800, hh = canvas.clientHeight || 450; renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(size); ro.observe(canvas); size();
  const powers = h("div", { class: "rr-powers" }); hud.querySelector(".rr-stats").append(powers); let powerKey = "";
  function paintPowers() { const on = [["shield", st.shield ? "" : null], ["magnet", st.magnet > 0 ? Math.ceil(st.magnet) : null], ["double", st.double > 0 ? Math.ceil(st.double) : null]].filter(x => x[1] !== null), key = on.join(); if (key === powerKey) return; powerKey = key; powers.replaceChildren(...on.map(([k, n]) => { const e = h("span", { class: "rr-power", title: POWERS[k].name, text: POWERS[k].icon + (n ? ` ${n}` : "") }); e.style.setProperty("--c", POWERS[k].color); return e; })); }
  let last = performance.now(), raf = 0, camX = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) { if (++st.gone > 30) api.destroy(); return; } // the race screen is gone: stop drawing
    st.gone = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const race = getRace(); if (!race) return;
    const t = (clock() - race.startAt) / 1000;
    if (t < 0) { big.textContent = String(Math.ceil(-t)); big.className = "rr-big count"; hint.textContent = "← → change lanes · ↑ jump · ↓ slide · swipe on phones"; }
    else if (!st.started) { st.started = true; big.textContent = "RUN!"; big.className = "rr-big go"; sfx?.play("turn"); setTimeout(() => { if (!st.dead) big.textContent = ""; }, 900); hint.textContent = ""; }
    if (st.started && alive()) {
      const v = speedAt(t);
      st.s += v * dt;
      if (st.vy || st.y > 0) { st.vy -= GRAV * dt; st.y = Math.max(0, st.y + st.vy * dt); if (st.y === 0) { st.vy = 0; st.land = 0.18; } }
      st.phase += dt * v * 1.05; // the stride keeps time with the ground going by
      if (st.slide > 0) st.slide -= dt;
      st.x += ((st.lane - 1) * LANE - st.x) * Math.min(1, dt * 14);
      if (st.turning) {
        const tr = st.turning; tr.t += dt / 0.22; const k = Math.min(1, tr.t);
        world.position.set(0, 0, 0); world.rotation.y = tr.dir * (Math.PI / 2) * (1 - (1 - k) ** 2);
        // turn about the fork: shift so the fork stays where it is while the world swings
        const jz = -(tr.j.s - frameS), a = world.rotation.y; world.position.set(-(Math.sin(a) * jz), 0, jz - Math.cos(a) * jz);
        if (k >= 1) { frameS = tr.j.s; st.s = Math.max(st.s, tr.j.s); world.rotation.y = 0; world.position.set(0, 0, 0); st.turning = null; forks++; enterLand(forks); buildWorld(); }
      } else collide();
      for (const k of ["magnet", "double", "safe"]) if (st[k] > 0) st[k] -= dt;
      spd.textContent = `${v.toFixed(1)} m/s`;
      if (nextJ && st.s > nextJ.s - 18 && st.s < nextJ.s + 1.8 && !st.turning) { hint.textContent = nextJ.dir < 0 ? "⟵ TURN LEFT" : "TURN RIGHT ⟶"; hint.className = "rr-hint turn"; }
      else if (hint.className.includes("turn")) { hint.textContent = ""; hint.className = "rr-hint"; }
      if (now - st.lastReport > 400) { st.lastReport = now; report({ type: "run", dist: st.s, coins: st.coins }); }
    }
    if (st.dead) { if (st.fallY) { st.fallY += dt * 6; st.y = -st.fallY * st.fallY * 0.4; } big.className = "rr-big dead"; big.textContent = `You ${st.why} · ${Math.floor(st.s).toLocaleString("en-US")} m`; hint.textContent = race.players.some(p => !p.dead && !p.me) ? "Watching the others finish…" : ""; hint.className = "rr-hint"; }
    easeLand(dt); tickLands(now / 1000 % 1000); paintPowers(); aura.visible = alive() && (st.shield || (st.safe > 0 && Math.floor(st.safe * 10) % 2 === 0));
    // the runner and the camera
    const pz = -(st.s - frameS);
    me.position.set(st.x, st.y, pz);
    // the body: run cycle, jump tuck, slide, lean into lane changes, squash on landing, fall over when it's over
    const sliding = st.slide > 0 && alive(), air = st.y > 0.02 && alive(), running = st.started && alive();
    if (st.dead) st.deadT = Math.min(1, st.deadT + dt * 3);
    if (st.land > 0) st.land -= dt;
    const ease = (o, v, k = 14) => o + (v - o) * Math.min(1, dt * k);
    // the clips do the running, standing and falling; the jump and the slide are posed by hand on top
    let bx = 0, by = 0, bz = 0, pose = null, over = {}, k = Math.min(1, dt * 14);
    if (!st.started) pose = sampleClip(anims, "Idle", now / 1000);
    else if (running) { pose = sampleClip(anims, "Run", (st.phase / (Math.PI * 2)) * 0.733); bx = 0.06; by = st.land > 0 ? -0.12 * (st.land / 0.18) : 0; }
    if (air) { over = { armL: aimQ(-0.5, 0.75, 0.25), armR: aimQ(0.5, 0.8, 0.2), legL: aimQ(0, -0.45, -0.9), legR: aimQ(0, -0.95, 0.3) }; k = Math.min(1, dt * 18); }
    if (sliding) { bx = -1.2; by = 0.28; bz = -0.35; pose = null; over = { armL: aimQ(-0.4, -0.4, -0.8), armR: aimQ(0.4, -0.4, -0.8), legL: aimQ(-0.05, -1, -0.15), legR: aimQ(0.05, -1, 0.1) }; }
    if (st.dead && !st.fallY) { st.deadClock = (st.deadClock ?? 0) + dt; pose = sampleClip(anims, "Death", st.deadClock * 1.4, false); k = Math.min(1, dt * 20); }
    if (st.dead && st.fallY) { over = { armL: aimQ(-0.7, 0.7, 0), armR: aimQ(0.7, 0.7, 0), legL: aimQ(-0.3, -0.9, 0.3), legR: aimQ(0.3, -0.9, -0.3) }; } // arms up as you drop
    body.rotation.x = ease(body.rotation.x, -bx); body.position.y = ease(body.position.y, by, 20); body.position.z = ease(body.position.z, bz);
    poseRig(rig, pose, k, over);
    heroFrame(dt, t, running, air, sliding);
    // lean toward the lane you're moving into
    const drift = (st.lane - 1) * LANE - st.x;
    me.rotation.z = ease(me.rotation.z, alive() ? -drift * 0.22 : 0, 10); me.rotation.y = ease(me.rotation.y, alive() ? -drift * 0.12 : 0, 10);
    camX += (st.x * 0.6 - camX) * Math.min(1, dt * 6);
    camera.position.set(camX, 3.1 + st.y * 0.4, pz + 6.2); camera.lookAt(st.x * 0.4, 1.2 + st.y * 0.3, pz - 7);
    sun.at(0, 0, pz - 10); mist.position.set(camX, -13, pz - 120); mist.material.uniforms.time.value = now / 1000 % 1000; mist.material.uniforms.off.value.set(0, -frameS * 0.02); motes.step(now / 1000 % 1000, camera, canvas.height);
    if (world) for (const c of world.children) { const sp = c.userData.spin; if (sp) { if (st.taken.has(c.userData.it)) c.visible = false; else { if (st.magnet > 0 && c.userData.it.type === "coin") { const ahead = c.position.z - pz; if (ahead > -9 && ahead < 1) { const k = Math.min(1, dt * 9); c.position.x += (me.position.x - c.position.x) * k; c.position.y += (st.y + 0.5 - c.position.y) * k; } } sp.rotation.y += dt * 3; sp.position.y = Math.sin(now / 300 + c.position.z) * 0.08; } } }
    dist.textContent = `${Math.floor(st.s).toLocaleString("en-US")} m`; relics.textContent = `◆ ${st.coins}`;
    paintRace(race);
    gfx.draw({ now, focus: 8, speed: running ? Math.min(0.7, Math.max(0, (speedAt(t) - 14) / 24)) : 0 });
  }
  raf = requestAnimationFrame(frame);

  // the race strip: everyone's distance, live
  let raceKey = "";
  function paintRace(r) {
    const top = Math.max(100, ...r.players.map(p => (p.me ? st.s : p.dist)));
    const key = r.players.map(p => `${p.id}:${Math.round((p.me ? st.s : p.dist) / top * 200)}:${p.dead}`).join("|");
    if (key === raceKey) return; raceKey = key;
    race.replaceChildren(...r.players.map(p => { const d = p.me ? st.s : p.dist; const row = h("div", { class: "rr-lane" + (p.me ? " me" : "") + (p.dead && !p.me ? " out" : "") }, h("span", { class: "rr-name", text: p.name }), h("div", { class: "rr-track" }, h("i", {})), h("span", { class: "rr-m", text: `${Math.floor(d).toLocaleString("en-US")} m` })); row.querySelector("i").style.width = `${Math.max(2, (d / top) * 100)}%`; return row; }));
  }

  const api = { st,
    destroy() { destroyed = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("keydown", keys); menu.done(); motes.mesh.geometry.dispose(); clearTimeout(landTimer); clearTimeout(noteTimer); dropLands(); bubbleG.dispose(); gfx.destroy(); renderer.dispose(); host.replaceChildren(); api.destroyed = true; }
  };
  return api;
}
