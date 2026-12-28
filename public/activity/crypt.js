// Crypt Crawl in the player's browser: the room (one of the voxel dungeon dioramas, or the graveyard), seen from above
// at an angle, your hero moved right here, everyone else and the dead drawn from the server's updates. The server
// decides every hit, every death and every room.
import * as T from "./three-0.187-full.js";
import { makeGfx, makeMist, makeMotes } from "./gfx.js";
import { voxGeo, cityMesh } from "./voxkit.js";
import { useMenu } from "./gamemenu.js";
import * as models from "./stickart.js";
import { makeRoom, CLASSES, CLASS_LIST, FOES, THEMES, PERKS, DODGE, REVIVE_S, SIZE, dirOf, faceTo, LOOT, RARITY, SHOP, SHOP_R } from "./cryptworld.js";

const touchy = () => window.matchMedia?.("(pointer: coarse)").matches;
const loader = new T.GLTFLoader(), glbs = {};
const glb = name => (glbs[name] ??= new Promise((ok, no) => loader.load(`./models/kaykit/${name}.glb`, ok, undefined, no)));
let cryptData = null;
const loadCrypt = () => (cryptData ??= fetch("./models/crypt.json").then(r => r.json()));
const CLASS_BLURB = { Knight: "Sword and shield. Shield Bash stuns and shoves.", Barbarian: "A huge axe. Whirlwind hits everything round you.", Ranger: "Arrows that pierce. Volley fires five.", Mage: "Exploding bolts. Frost Nova slows the dead.", Rogue: "Quick daggers. Shadow Dash cuts through a line.", Rogue_Hooded: "A rapid crossbow. Smoke Bomb hides you." };

export function mountCrypt(host, { h, match, token, clock, sfx, onLeave }) {
  void clock;
  // a recording if the browser has it, otherwise the synth sound
  const rec = (name, fallback, o) => { if (sfx?.sample) sfx.sample(name, o); else if (fallback) sfx?.play(fallback); };
  sfx?.preload?.(["sword_slice", "punch_2", "crunch_quick", "bone_snap", "splat_quick", "ghost_long", "coin_collect", "gem_collect", "whoosh_1", "creaky_door_short", "book_open", "weapon_pick_up", "chest_open"]);
  // ---- page ----
  const canvas = document.createElement("canvas"); canvas.className = "vs-canvas cc-canvas"; canvas.tabIndex = 0;
  const el = (cls, text = "") => h("div", { class: cls, text });
  const shop = el("cc-shop"), toasts = el("cc-toasts"), party = el("cc-party"), title = el("cc-title"), info = el("cc-info"), coinsEl = h("b", { text: "0" }), boss = el("cc-boss"), center = el("cc-center"), cards = el("cc-cards"), picker = el("cc-pick"), tip = el("cc-tip");
  const cdSpec = el("cc-cd spec"), cdDodge = el("cc-cd dodge"), pad = el("cc-pad" + (touchy() ? " on" : ""));
  const hud = h("div", { class: "vs-hud cc" }, party, h("div", { class: "cc-top" }, title, info), h("div", { class: "cc-purse" }, h("i", {}), coinsEl), boss, h("div", { class: "cc-cds" }, cdSpec, cdDodge), center, cards, picker, tip, toasts, shop, pad);
  host.replaceChildren(canvas, hud);

  // ---- scene ----
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(touchy() ? 1.5 : 2, window.devicePixelRatio || 1));
  const scene = new T.Scene(); scene.fog = new T.Fog(0x0b0a10, 24, 48);
  const camera = new T.PerspectiveCamera(38, 16 / 9, 0.1, 200);
  const hemi = new T.HemisphereLight(0xc9b89a, 0x1b1520, 1.1); scene.add(hemi);
  const key = new T.DirectionalLight(0xffe2b8, 1.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 }); key.position.set(SIZE / 2 - 6, 18, SIZE / 2 + 8); key.target.position.set(SIZE / 2, 0, SIZE / 2); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.03; key.shadow.radius = 3; scene.add(key, key.target);
  const roomGroup = new T.Group(); scene.add(roomGroup);
  let data = null, gear = null, clips = null, roomKey = null, grid = null, stickyAt = null, igorAt = null, ravens = [];

  // ---- characters ----
  // the loader strips dots from names ("handslot.r" arrives as "handslotr", "sword.001" as "sword001"), so look for both
  const bare = n => n.replace(/[.:/[\]]/g, "");
  const findBone = (o, name) => { let b = null; o.traverse(c => { if (!b && (c.name === name || c.name === bare(name))) b = c; }); return b; };
  const gearPiece = name => { const src = gear?.[name] ?? gear?.[`${name}001`] ?? gear?.[`${name}.001`]; if (!src) return null; const o = src.clone(); o.traverse(c => { if (c.isMesh) c.castShadow = true; }); return o; };
  function kayChar(gltf, height, loadout) {
    const obj = T.cloneSkinned(gltf.scene), box = new T.Box3().setFromObject(obj), hh = Math.max(0.1, box.max.y - box.min.y);
    // each character gets its own materials, so a hit flash (or a smoke bomb's fade) only touches that one
    obj.scale.setScalar(height / hh); obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.material = o.material.clone(); } });
    const held = {};
    for (const [side, name] of Object.entries(loadout ?? {})) { const b = findBone(obj, side === "r" ? "handslot.r" : "handslot.l"), g = gearPiece(name); if (b && g) { b.add(g); held[side] = g; } }
    const mixer = new T.AnimationMixer(obj), acts = {}; for (const c of clips ?? gltf.animations) acts[c.name] = mixer.clipAction(c);
    return { obj, mixer, acts, now: null, held, hands: { r: findBone(obj, "handslot.r"), l: findBone(obj, "handslot.l") } };
  }
  // a piece of loot as a mesh (voxels of 0.1 m, standing up, grip at the bottom), lit up a little by its rarity
  const lootMats = {};
  function lootMesh(key, r) {
    const m = data?.loot?.[key]; if (!m) return new T.Group();
    const mat = (lootMats[r] ??= new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: new T.Color(RARITY[r]?.color ?? "#ffffff"), emissiveIntensity: r === "legendary" ? 0.35 : r === "epic" ? 0.22 : 0.08 }));
    const o = new T.Mesh(voxGeo(`loot-${key}`, m), mat); o.scale.setScalar(0.1); o.castShadow = true; return o;
  }
  // put a looted weapon (or shield) in a hero's hand in place of their starting gear
  function equip(c, slot, key, r) {
    const side = slot === "shield" || LOOT[key]?.kind === "bow" ? "l" : "r", hand = c.hands?.[side]; if (!hand) return;
    if (c.loot?.[side]) hand.remove(c.loot[side]);
    if (c.held?.[side]) c.held[side].visible = !key;
    if (!key) return;
    const o = lootMesh(key, r ?? "common"), kind = LOOT[key]?.kind;
    if (kind === "bow") { o.rotation.x = Math.PI / 2; o.position.set(0, 0, -0.65); }
    else if (kind === "staff") o.position.y = -0.8;
    else if (kind === "shield") { o.rotation.y = Math.PI / 2; o.position.set(0, -0.6, 0); }
    else o.position.y = -0.32;
    hand.add(o); (c.loot ??= {})[side] = o;
  }
  function play(c, name, { fade = 0.12, once = false, speed = 1 } = {}) {
    const a = c.acts?.[name]; if (!a) return; a.timeScale = speed;
    if (c.now === name && !once) return;
    if (c.now === name && once && a.isRunning()) return;
    const prev = c.acts[c.now]; c.now = name; a.reset(); a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = once; a.fadeIn(fade).play(); if (prev && prev !== a) prev.fadeOut(fade);
  }
  // a zombie: a voxel figure that shambles (a waddle and a lean, no skeleton)
  function zombie(look) {
    const m = data.models[`Zed_${(look % 6) + 1}`], g = new T.Group(), mesh = new T.Mesh(voxGeo(`zed${look % 6}`, m), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    mesh.scale.setScalar(1.75 / m.d[1]); mesh.rotation.y = Math.PI; mesh.castShadow = true; g.add(mesh); return { obj: g, zed: mesh };
  }

  // ---- the room ----
  // between rooms: a moment on the stairs going down, then the next room
  let descendUntil = 0, descendTimer = 0;
  function setRoom(k) {
    if (k === roomKey || !data) return;
    const first = !roomKey; roomKey = k; grid = makeRoom(data.rooms[k]);
    clearTimeout(descendTimer);
    if (!first && data.rooms.Stairs) {
      buildRoom("Stairs"); descendUntil = performance.now() + 2200;
      center.className = "cc-center descend"; center.textContent = "Descending…";
      descendTimer = setTimeout(() => { if (!destroyed && roomKey === k) { buildRoom(k); if (center.textContent === "Descending…") center.textContent = ""; } }, 2200);
    } else buildRoom(k);
  }
  const NIGHT = { top: "#0a1230", mid: "#1c2f5e", low: "#2c4668", floor: "#0a0f16", sun: [-6, 16, 9], sunColor: "#6f8fd0", clouds: 0.5, stars: 1, disc: 0.4 }, DARK = { top: "#120c1c", mid: "#1a1224", low: "#20152a", floor: "#07050b", sun: [-6, 18, 8], sunColor: "#5a3f28", clouds: 0, stars: 0, disc: 0 };
  const gfx = makeGfx(renderer, scene, camera, { sky: DARK, env: 1.1, expo: 2.05, sat: 1.12, glow: 0.34, edge: 0.75, ao: { reach: 0.55, power: 2 }, lift: [0.012, 0.004, 0.022], gain: [1.02, 1, 0.99], dof: 0.35 }), embers = makeMotes(scene, { color: "#ff9a4a", hot: 4, size: 0.035, count: 150, box: [18, 7, 18] }), fog = makeMist({ size: 26, color: "#9fb6d8", dark: "#2a3a52", scale: 0.32, alpha: 0.34, glow: 0 }); fog.position.set(SIZE / 2, 0.42, SIZE / 2); scene.add(fog);
  const flickers = [];
  let theme = THEMES[0];
  function buildRoom(k) {
    const r = data.rooms[k]; theme = THEMES[(last?.depth ?? 0) % THEMES.length];
    roomGroup.clear(); flickers.length = 0;
    const mesh = new T.Mesh(voxGeo(`room-${k}`, r.mesh), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, color: theme.tint ?? "#ffffff" }));
    mesh.scale.setScalar(0.25); mesh.position.set(SIZE / 2, -r.floor * 0.25, SIZE / 2); mesh.receiveShadow = true; mesh.castShadow = true; roomGroup.add(mesh);
    // torchlight from the room's own glowing voxels
    for (const [x, y, z, col] of r.lights ?? []) { const l = new T.PointLight(new T.Color(col).lerp(new T.Color(theme.light ?? col), 0.75), 11, 8, 1.7); l.position.set(x * 0.25, (y - r.floor) * 0.25 + 0.2, z * 0.25); roomGroup.add(l); }
    stickyAt = null;
    for (const p of r.props ?? []) {
      // pieces from the dungeon kit and the apocalypse set are textured meshes, not voxels
      if (p.kit) {
        const km = data.kit?.[p.m]; if (!km) continue;
        const o = cityMesh(`kit-${p.m}`, km); o.position.set((p.x + 0.5) * 0.25, p.y ?? 0, (p.z + 0.5) * 0.25); o.rotation.y = p.rot ?? 0; roomGroup.add(o);
        if (p.lid && data.kit[p.lid]) { const lid = cityMesh(`kit-${p.lid}`, data.kit[p.lid]); lid.position.set(o.position.x, km.size[1] - 0.02, o.position.z); lid.rotation.y = o.rotation.y; roomGroup.add(lid); }
        if (p.light) { const l = new T.PointLight(new T.Color(p.light), 7, 7); l.position.set(o.position.x, 1, o.position.z); roomGroup.add(l); flickers.push(l); }
        continue;
      }
      const m = data.models[p.m]; if (!m) continue;
      const o = new T.Mesh(voxGeo(`prop-${p.m}`, m), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
      o.scale.setScalar(0.25 * p.s); o.position.set((p.x + 0.5) * 0.25, 0, (p.z + 0.5) * 0.25); o.castShadow = o.receiveShadow = true; roomGroup.add(o);
      if (p.tag === "sticky") stickyAt = [o.position.x, o.position.z];
      if (p.m === "Torch_Long") { const l = new T.PointLight(0xff9440, 12, 7); l.position.set(o.position.x, 1.8, o.position.z); roomGroup.add(l); flickers.push(l); }
    }
    // Igor minds the shop in the Treasure Vault
    igorAt = null;
    if (r.shop && k !== "Stairs") {
      const m = data.models.Igor, o = new T.Mesh(voxGeo("igor", m), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
      o.scale.setScalar(1.7 / m.d[1]); igorAt = [(r.shop[0] + 0.5) * 0.25, (r.shop[1] + 0.5) * 0.25]; o.position.set(igorAt[0], 0, igorAt[1]); o.rotation.y = Math.PI * 0.75; o.castShadow = true; roomGroup.add(o);
      const lamp = new T.PointLight(0xffc070, 6, 5); lamp.position.set(igorAt[0], 2.2, igorAt[1]); roomGroup.add(lamp);
    }
    // ravens circling over the graveyard
    ravens = [];
    if (k === "Graveyard") for (let i = 0; i < 5; i++) { const m = data.models.Raven, o = new T.Mesh(voxGeo("raven", m), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })); o.scale.setScalar(0.07); roomGroup.add(o); ravens.push({ o, a: i * 1.3, r: 3 + i * 0.9, y: 4 + i * 0.5, s: 0.35 + i * 0.06 }); }
    { const out = k === "Graveyard"; hemi.intensity = out ? 0.5 : 0.35; hemi.color.setHex(out ? 0x8fb0e8 : 0xc9b89a); key.color.setHex(out ? 0xa9c4ff : 0xffcf98); key.intensity = out ? 2.4 : 1.5; gfx.sky.set(out ? NIGHT : DARK); scene.fog.color.setHex(out ? 0x0d1626 : 0x0b0810); fog.material.uniforms.k.value = out ? 0.2 : 0.1; embers.mesh.material.uniforms.col.value.set(out ? "#c8e68a" : "#ff9a4a").multiplyScalar(out ? 2 : 4); if (theme.tint) { hemi.color.lerp(new T.Color(theme.tint), 0.7); key.color.lerp(new T.Color(theme.light), 0.55); scene.fog.color.set(theme.fog); embers.mesh.material.uniforms.col.value.set(theme.ember).multiplyScalar(theme.glow); } }
  }

  // ---- connection ----
  let ws = null, myId = null, roster = new Map(), last = null, offset = 0, ended = null, tries = 0, destroyed = false, me = null, my = null;
  const wsUrl = () => `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${location.pathname.replace(/[^/]*$/, "")}crypt?m=${encodeURIComponent(match)}&t=${encodeURIComponent(token())}`;
  function connect() {
    try { ws = new WebSocket(wsUrl()); } catch { return; }
    ws.onopen = () => { tries = 0; };
    ws.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } onMsg(d); };
    ws.onclose = () => { if (!ended && !destroyed && tries++ < 8) setTimeout(connect, 600 * tries); };
  }
  const send = d => { if (ws?.readyState === 1) ws.send(JSON.stringify(d)); };
  const bodies = new Map(); // id -> { c (character), buf, kind }
  function onMsg(d) {
    if (d.t === "pong") return;
    if (d.t === "fix") { if (me) { me.x = d.x; me.z = d.z; } return; }
    if (d.t === "end") { ended = d; showEnd(); return; }
    if (d.t === "hello") { myId = d.you; roster = new Map(d.roster.map(r => [r.id, r])); }
    if (d.t !== "s" && d.t !== "hello") return;
    offset = d.now - Date.now(); last = d; my = d.me ?? my;
    if (d.room && d.room !== roomKey) setRoom(d.room);
    for (const r of d.hs) {
      if (!roster.has(r[0])) roster.set(r[0], { id: r[0], name: "Hero", cls: r[11] });
      const ro = roster.get(r[0]); ro.cls = r[11];
      if (r[0] === myId) {
        if (!me) me = { x: r[1], z: r[2], face: r[3], vx: 0, vz: 0, roll: 0 };
        // the server moved us (a new room, or it didn't accept where we went): jump there
        if (Math.hypot(me.x - r[1], me.z - r[2]) > 2.5 || r[6]) { me.x = r[1]; me.z = r[2]; }
        me.hp = r[4]; me.max = r[5]; me.downed = r[6]; me.revive = r[10]; me.cls = r[11];
      }
      body(r[0], "hero", r[11]).buf.push([d.now, r[1], r[2], r[3]]);
      const b = bodies.get(r[0]); b.row = r; if (b.buf.length > 20) b.buf.shift();
    }
    const seen = new Set();
    for (const f of d.fs) { seen.add(f[0]); const b = body(f[0], f[1], f[8]); b.buf.push([d.now, f[2], f[3], f[4]]); b.row = f; if (b.buf.length > 20) b.buf.shift(); }
    for (const [id, b] of bodies) if (b.kind !== "hero" && !seen.has(id)) { scene.remove(b.g, b.hpBar, b.hpBack); bodies.delete(id); }
    for (const ev of d.ev ?? []) event(ev);
    syncShots(d.sh); syncDrops(d.dr); syncLoot(d.lt);
  }
  function body(id, kind, look) {
    let b = bodies.get(id);
    if (b && b.kind === "hero" && b.cls !== look) { scene.remove(b.g, b.hpBar, b.hpBack); bodies.delete(id); b = null; } // picked another hero
    if (b) return b;
    b = { id, kind, cls: kind === "hero" ? look : null, buf: [], g: new T.Group(), c: null, hpBar: null, row: null, hit: 0 };
    scene.add(b.g); bodies.set(id, b);
    // health bar over everyone's head
    const bar = new T.Mesh(new T.PlaneGeometry(0.9, 0.09), new T.MeshBasicMaterial({ color: kind === "hero" ? 0xe0606e : 0x9ac25a, depthTest: false })); bar.renderOrder = 9;
    const back = new T.Mesh(new T.PlaneGeometry(0.94, 0.13), new T.MeshBasicMaterial({ color: 0x120a0a, depthTest: false })); back.renderOrder = 8;
    b.hpBar = bar; b.hpBack = back; scene.add(back, bar);
    const ready = async () => {
      if (!clips || !data) return;
      if (kind === "hero") { const C = CLASSES[look]; b.c = kayChar(await glb(look), 1.75, C.gear); }
      else if (kind === "zombie") { b.c = zombie(look ?? 0); }
      else if (kind === "ghost") { // see-through and faintly glowing, bobbing in the air
        const m = data.models.Ghost, g = new T.Group(), mesh = new T.Mesh(voxGeo("ghost", m), new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.62, emissive: 0x8fb8ff, emissiveIntensity: 0.35, depthWrite: false }));
        mesh.scale.setScalar(1.6 / m.d[1]); mesh.rotation.y = Math.PI; g.add(mesh); b.c = { obj: g, ghost: mesh };
      }
      else if (kind === "draugr") { const gl = await glb("Draugr"), c = kayChar(gl, 3.4, null); c.acts = {}; for (const a of gl.animations) c.acts[a.name.replace(/^.*\|/, "")] = c.mixer.clipAction(a); b.c = c; }
      else if (FOES[kind]?.mob) { await Promise.all([models.load(), models.loadMore()]); const [k, paint, size] = FOES[kind].mob, m = models.makeMob(k, paint, { size, boss: Boolean(FOES[kind].boss) }), g = new T.Group(); m.skin.userData.u.uHeat.value.set("#ff6a48").multiplyScalar(0.45); /* it's dark down here: white would drown the monster */ m.root.rotation.y = 0; g.add(m.root); b.c = { obj: g, mob: m }; }
      else { const F = FOES[kind]; b.c = kayChar(await glb(F.model), 1.7, F.gear); }
      if (!bodies.has(id)) return; b.g.add(b.c.obj);
    };
    ready().catch(() => {});
    return b;
  }

  // ---- shots, coins and effects ----
  const shotMeshes = new Map(), dropMeshes = new Map(), fx = [];
  const SHOT_LOOK = { arrow: [0xd9c08a, 0.05, 0.6], quarrel: [0x9a8a70, 0.06, 0.45], bolt: [0x7fd4ff, 0.18, 0.18], orb: [0xb05cff, 0.22, 0.22] };
  function syncShots(list) {
    const seen = new Set();
    for (const [id, kind, x, z, f] of list ?? []) {
      seen.add(id); let m = shotMeshes.get(id);
      if (!m) { const [col, w, len] = SHOT_LOOK[kind] ?? SHOT_LOOK.arrow; m = new T.Mesh(kind === "bolt" || kind === "orb" ? new T.SphereGeometry(w, 10, 8) : new T.BoxGeometry(w, w, len), new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: kind === "bolt" || kind === "orb" ? 2 : 0.2 })); scene.add(m); shotMeshes.set(id, m); }
      m.position.set(x, 1.1, z); m.rotation.y = f;
    }
    for (const [id, m] of shotMeshes) if (!seen.has(id)) { scene.remove(m); m.geometry.dispose(); shotMeshes.delete(id); }
  }
  const lootOnFloor = new Map();
  function syncLoot(list) {
    const seen = new Set();
    for (const [id, key, r, x, z] of list ?? []) {
      seen.add(id); let g = lootOnFloor.get(id);
      if (!g) {
        g = new T.Group(); const item = lootMesh(key, r), col = new T.Color(RARITY[r]?.color ?? "#ffffff");
        item.position.y = 0.35; g.add(item); g.userData.item = item;
        const glow = new T.Mesh(new T.RingGeometry(0.35, 0.55, 24), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, side: T.DoubleSide, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.04; g.add(glow);
        // better loot gets a beam you can spot across the room
        if (r === "epic" || r === "legendary") { const beam = new T.Mesh(new T.CylinderGeometry(0.12, 0.3, 4, 12, 1, true), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, side: T.DoubleSide, depthWrite: false })); beam.position.y = 2; g.add(beam); }
        if (r === "legendary") { const l = new T.PointLight(col, 4, 4); l.position.y = 1; g.add(l); }
        scene.add(g); lootOnFloor.set(id, g);
      }
      g.position.set(x, 0, z);
    }
    for (const [id, g] of lootOnFloor) if (!seen.has(id)) { scene.remove(g); lootOnFloor.delete(id); }
  }
  const coinGeo = new T.CylinderGeometry(0.16, 0.16, 0.05, 12), coinMat = new T.MeshStandardMaterial({ color: 0xffc94a, emissive: 0xb07a10, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.3 });
  function syncDrops(list) {
    const seen = new Set();
    for (const [id, x, z] of list ?? []) { seen.add(id); let m = dropMeshes.get(id); if (!m) { m = new T.Mesh(coinGeo, coinMat); m.rotation.x = Math.PI / 2; scene.add(m); dropMeshes.set(id, m); } m.position.set(x, 0.35, z); }
    for (const [id, m] of dropMeshes) if (!seen.has(id)) { scene.remove(m); dropMeshes.delete(id); }
  }
  function ring(x, z, r, color, life, grow = false) {
    const m = new T.Mesh(new T.RingGeometry(grow ? 0.01 : r * 0.85, r, 40), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.05, z); scene.add(m); fx.push({ o: m, life, max: life, grow: grow ? r : 0 });
  }
  function popText(x, z, text, cls) { const n = h("div", { class: "cc-pop " + cls, text }); n.dataset.x = x; n.dataset.z = z; hud.append(n); setTimeout(() => n.remove(), 900); fx.push({ dom: n, x, z, life: 0.9, max: 0.9 }); }
  const name = id => roster.get(id)?.name ?? "Hero";
  function event(ev) {
    const b = bodies.get(ev.id);
    if (ev.e === "room") { banner(ev.name, ev.depth ? `Depth ${ev.depth + 1}` : ""); rec("creaky_door_short", null, { vol: 0.6 }); }
    if (ev.e === "wave" && ev.of > 1) banner(`Wave ${ev.n} of ${ev.of}`, "", 1600);
    if (ev.e === "clear") { banner("Room cleared", "Everyone to the glowing way down", 2200); sfx?.play("win"); }
    if (ev.e === "rest") banner("A moment's rest", "Half your health back, and the vault's gold", 2600);
    if (ev.e === "hit" && b) { b.hit = 0.15; const p = b.g.position; popText(p.x, p.z, String(ev.dmg), ev.crit ? "crit" : ev.by === myId ? "mine" : ""); if (ev.by === myId) rec(Math.random() < 0.5 ? "sword_slice" : "punch_2", "chip", { vol: 0.6, rate: 0.9 + Math.random() * 0.2 }); }
    if (ev.e === "ouch" && b) { b.hit = 0.2; const p = b.g.position; popText(p.x, p.z, `-${ev.dmg}`, "ouch"); if (ev.id === myId) { shake = 0.25; rec("crunch_quick", "foul"); } }
    if (ev.e === "die" && b) { b.dead = performance.now(); rec(b.kind === "zombie" ? "splat_quick" : b.kind === "ghost" ? "ghost_long" : "bone_snap", "pocket", { vol: b.kind === "ghost" ? 0.35 : 0.8 }); }
    if (ev.e === "down") { banner(ev.id === myId ? "You're down!" : `${name(ev.id)} is down`, ev.id === myId ? "Hang on: stand-by allies can pick you up" : "Stand next to them to pick them up", 2200); sfx?.play("lose"); }
    if (ev.e === "revive") popText(b?.g.position.x ?? 0, b?.g.position.z ?? 0, "Back up!", "mine");
    if (ev.e === "coin" && ev.by === myId) rec("coin_collect", "chip", { vol: 0.5 });
    if (ev.e === "drop" && (ev.r === "epic" || ev.r === "legendary")) rec("gem_collect", "rack");
    if (ev.e === "loot") lootToast(ev);
    if (ev.e === "buy") { const n = h("div", { class: "cc-loot rare" }, h("b", { text: `${ev.id === myId ? "You" : name(ev.id)} bought ${SHOP[ev.item]?.name ?? "something"}` }), h("span", { text: SHOP[ev.item]?.text ?? "" })); toasts.append(n); setTimeout(() => n.remove(), 3500); if (ev.id === myId) sfx?.play("chip"); }
    if (ev.e === "wind2") { banner(ev.id === myId ? "Second Wind!" : `${name(ev.id)} gets a Second Wind`, "", 1800); sfx?.play("win"); }
    if (ev.e === "wind" && b) { b.wind = performance.now() + ev.ms; b.windMs = ev.ms; }
    if (ev.e === "tele" && b) { b.wind = performance.now() + ev.ms; b.windMs = ev.ms; }
    if (ev.e === "tele") ring(ev.x, ev.z, ev.r, 0xff3030, ev.ms / 1000, true);
    if (ev.e === "zap") { const g = new T.BufferGeometry().setFromPoints([0, .25, .5, .75, 1].map(k => new T.Vector3(ev.a[0] + (ev.b[0] - ev.a[0]) * k + (k % 1 ? Math.random() - .5 : 0) * .4, .9 + Math.random() * .3, ev.a[1] + (ev.b[1] - ev.a[1]) * k + (k % 1 ? Math.random() - .5 : 0) * .4))), o = new T.Line(g, new T.LineBasicMaterial({ color: 0x9fe0ff, transparent: true })); scene.add(o); fx.push({ o, life: 0.22, max: 0.22 }); }
    if (ev.e === "slam") { ring(ev.x, ev.z, ev.r, 0xffa040, 0.4); shake = 0.4; sfx?.play("rack"); }
    if (ev.e === "nova") ring(ev.x, ev.z, ev.r, 0x9fe4ff, 0.5);
    if (ev.e === "boom") ring(ev.x, ev.z, ev.r, 0x7fd4ff, 0.3);
    if (ev.e === "smoke") ring(ev.x, ev.z, 2.2, 0x9a9aa8, 1.2);
    if (ev.e === "scream") banner("The Draugr calls the dead!", "", 1800);
    if (ev.e === "rise" && b) b.rise = performance.now();
  }
  // "You found a Rare Broadsword": what it is and what it does
  function lootToast(ev) {
    const L = LOOT[ev.key], R = RARITY[ev.r], mine = ev.id === myId;
    const what = ["blade", "staff", "bow"].includes(L.kind) ? `+${Math.round(R.power * 100)}% damage${ev.r === "legendary" ? ", faster attacks" : ""}` : L.kind === "shield" ? "less damage taken" : L.kind === "heal" ? "+60 health" : L.kind === "mana" ? "special ready" : L.kind === "tome" ? "a free perk" : "+25 coins";
    const n = h("div", { class: "cc-loot " + ev.r }, h("b", { text: `${mine ? "You" : name(ev.id)} found ${["blade", "staff", "bow", "shield"].includes(L.kind) ? `a ${R.name} ` : ""}${L.name}` }), h("span", { text: what }));
    toasts.append(n); while (toasts.children.length > 4) toasts.firstChild.remove(); setTimeout(() => n.remove(), 4000);
    if (mine) sfx?.play(ev.r === "legendary" || ev.r === "epic" ? "win" : "chip");
  }
  let bannerT = 0;
  function banner(a, b = "", ms = 2600) { title.replaceChildren(h("b", { text: a }), b ? h("span", { text: b }) : ""); title.className = "cc-title on"; bannerT = ms / 1000; }

  // ---- input ----
  const keys = new Set(), aim = { x: SIZE / 2, z: SIZE / 2 }, stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
  let mouseDown = false;
  const kd = e => {
    if (/input|textarea|select/i.test(e.target?.tagName ?? "")) return;
    const k = e.key.toLowerCase(); keys.add(k);
    if (k === " ") { e.preventDefault(); dodge(); }
    if (k === "e" || k === "q") special();
    if (["1", "2", "3"].includes(k) && my?.choices) choosePerk(my.choices[Number(k) - 1]);
  };
  const ku = e => keys.delete(e.key.toLowerCase());
  window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
  const menu = useMenu({ id: "crypt", name: "Crypt Crawl", renderer, scene, noShadows: touchy(),
    actions: [{ id: "fwd", label: "Move up", key: "w" }, { id: "back", label: "Move down", key: "s" }, { id: "left", label: "Move left", key: "a" }, { id: "right", label: "Move right", key: "d" }, { id: "dodge", label: "Dodge roll", key: " " }, { id: "spec", label: "Special move", key: "e" }],
    mouse: [["mouse_left", "Attack (hold)"], ["mouse_right", "Special move"], ["cursor", "Aim"]],
    onOpen: () => { keys.clear(); mouseDown = false; } });
  const ray = new T.Raycaster(), floor = new T.Plane(new T.Vector3(0, 1, 0), 0), hitP = new T.Vector3(), ndc = new T.Vector2();
  const onMove = e => { const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); if (ray.ray.intersectPlane(floor, hitP)) { aim.x = hitP.x; aim.z = hitP.z; } };
  canvas.addEventListener("pointermove", onMove);
  // Mouse events see a second button while the first is held. Pointer events don't.
  let fingerAt = -1e9; canvas.addEventListener("pointerdown", e => { sfx?.unlock?.(); if (e.pointerType === "touch") fingerAt = performance.now(); });
  canvas.addEventListener("mousedown", e => { if (performance.now() - fingerAt < 1000) return; onMove(e); if (e.button === 0) { mouseDown = true; attack(); } if (e.button === 2) special(); });
  const letGo = e => { if (e.button === 0) mouseDown = false; }; window.addEventListener("mouseup", letGo);
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  if (touchy()) {
    const btn = (cls, text, fn, hold) => { const b = h("button", { class: "cc-b " + cls, type: "button", text }); b.addEventListener("pointerdown", e => { e.preventDefault(); fn(); if (hold) mouseDown = true; }); b.addEventListener("pointerup", () => { if (hold) mouseDown = false; }); return b; };
    pad.append(h("div", { class: "cc-stick" }, h("i", {})), btn("atk", "⚔", attack, true), btn("spec", "✦", special), btn("roll", "⤳", dodge));
    canvas.addEventListener("touchstart", e => { for (const t of e.changedTouches) if (t.clientX < innerWidth / 2 && stick.id === null) Object.assign(stick, { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 }); }, { passive: true });
    canvas.addEventListener("touchmove", e => { for (const t of e.changedTouches) if (t.identifier === stick.id) { stick.dx = Math.max(-1, Math.min(1, (t.clientX - stick.x) / 50)); stick.dy = Math.max(-1, Math.min(1, (t.clientY - stick.y) / 50)); } }, { passive: true });
    canvas.addEventListener("touchend", e => { for (const t of e.changedTouches) if (t.identifier === stick.id) Object.assign(stick, { id: null, dx: 0, dy: 0 }); });
  }
  // aim: at the cursor, or (on a phone) at the nearest of the dead
  function aimFace() {
    if (!me) return 0;
    if (touchy()) { let best = null, bd = 14; for (const b of bodies.values()) { if (b.kind === "hero" || !b.row || b.row[7] === "dead" || b.row[7] === "rise") continue; const d = Math.hypot(b.g.position.x - me.x, b.g.position.z - me.z); if (d < bd) { bd = d; best = b; } } return best ? faceTo(best.g.position.x - me.x, best.g.position.z - me.z) : me.face; }
    return faceTo(aim.x - me.x, aim.z - me.z);
  }
  const now = () => Date.now() + offset;
  const canAct = () => me && !me.downed && last && now() >= last.start && !ended && last.phase !== "perk";
  function attack() { if (!canAct() || now() < (my?.atkAt ?? 0) - 30) return; me.face = aimFace(); send({ t: "atk", f: +me.face.toFixed(3) }); mine("atk"); }
  function special() { if (!canAct() || now() < (my?.specAt ?? 0)) return; me.face = aimFace(); send({ t: "spec", f: +me.face.toFixed(3) }); mine("spec"); const S = CLASSES[me.cls]?.spec; if (S?.kind === "dash") { me.dash = 0.22; } }
  function dodge() { if (!canAct() || now() < (my?.dodgeAt ?? 0)) return; send({ t: "dodge" }); me.roll = DODGE.time; me.rollDir = moveDir() ?? dirOf(me.face); mine("dodge"); rec("whoosh_1", "card", { vol: 0.6 }); }
  function mine(kind) { const b = bodies.get(myId); if (b) { b.myAct = kind; b.myActAt = performance.now(); } }
  function choosePerk(p) { if (!p) return; send({ t: "perk", p }); if (my) my.choices = null; }
  // the camera looks into the room's corner, so "up" on screen is back and to the right
  const camFwd = () => { const f = new T.Vector3(); camera.getWorldDirection(f); f.y = 0; return f.normalize(); };
  function moveDir() {
    const up = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - stick.dy, rt = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0) + stick.dx;
    if (!up && !rt) return null;
    const f = camFwd(), r = new T.Vector3().crossVectors(f, new T.Vector3(0, 1, 0)); const x = f.x * up + r.x * rt, z = f.z * up + r.z * rt, l = Math.hypot(x, z) || 1;
    return [x / l, z / l];
  }

  // ---- HUD pieces ----
  let partyKey = "";
  function drawParty() {
    if (!last) return;
    const k = JSON.stringify(last.hs.map(r => [r[0], r[4], r[5], r[6], r[10], r[11], r[13], r[14], r[15], r[16]]));
    if (k === partyKey) return; partyKey = k;
    party.replaceChildren(...last.hs.map(r => {
      const pct = Math.max(0, Math.min(100, (r[4] / r[5]) * 100));
      const fill = h("i", { class: pct < 30 ? "low" : "" }); fill.style.setProperty("width", `${pct}%`);
      const gearLine = r[13] ? h("em", { class: r[14], text: `${LOOT[r[13]]?.name ?? ""}${r[15] ? " · Tower Shield" : ""}` }) : r[15] ? h("em", { class: "rare", text: "Tower Shield" }) : null;
      return h("div", { class: "cc-hero" + (r[0] === myId ? " me" : "") + (r[6] ? " down" : "") }, h("b", { text: `${name(r[0])} · ${CLASSES[r[11]]?.title ?? ""}${r[16] ? " · 🕊" : ""}` }), h("div", { class: "cc-bar" }, fill, h("u", { text: `${Math.max(0, r[4])} / ${r[5]}` })), gearLine, r[6] ? h("span", { text: r[10] > 0 ? `Reviving ${Math.round((r[10] / REVIVE_S) * 100)}%` : "Down" }) : null);
    }));
  }
  let cardKey = "";
  function drawCards() {
    const ch = last?.phase === "perk" ? my?.choices : null, k = JSON.stringify(ch);
    if (k === cardKey) return; cardKey = k;
    if (!ch) { cards.className = "cc-cards"; cards.replaceChildren(); return; }
    cards.className = "cc-cards on";
    cards.replaceChildren(h("h3", { text: "Pick a perk" }), h("div", { class: "cc-row" }, ch.map((p, i) => { const b = h("button", { class: "cc-card", type: "button" }, h("em", { text: String(i + 1) }), h("b", { text: PERKS[p].name }), h("span", { text: PERKS[p].text })); b.addEventListener("click", e => { e.stopPropagation(); choosePerk(p); }); return b; })));
  }
  let shopKey = "";
  function drawShop(on) {
    const coins = last?.coins ?? 0, mineRow = last?.hs.find(r => r[0] === myId), k = on ? `${coins}:${mineRow?.[16]}` : "";
    if (k === shopKey) return; shopKey = k;
    if (!on) { shop.className = "cc-shop"; shop.replaceChildren(); return; }
    shop.className = "cc-shop on";
    shop.replaceChildren(h("b", { text: "Igor's Shop" }), h("small", { text: "\"Coin first. Then we talk.\"" }), ...Object.entries(SHOP).map(([id, S]) => {
      const have = id === "wind" && mineRow?.[16], btn = h("button", { type: "button", class: "cc-buy", disabled: coins < S.cost || have || undefined }, h("span", { text: S.name }), h("em", { text: have ? "Got it" : `${S.cost} ◉` }), h("i", { text: S.text }));
      btn.addEventListener("click", e => { e.stopPropagation(); send({ t: "buy", item: id }); });
      return btn;
    }));
  }
  let pickKey = "";
  function drawPicker() {
    const on = last && now() < last.start && !ended, k = on ? `${me?.cls}:${JSON.stringify(last.hs.map(r => r[11]))}` : "";
    if (k === pickKey) return; pickKey = k;
    if (!on) { picker.className = "cc-pick"; picker.replaceChildren(); return; }
    const taken = new Map(last.hs.filter(r => r[0] !== myId).map(r => [r[11], roster.get(r[0])]));
    picker.className = "cc-pick on";
    picker.replaceChildren(h("h3", { text: "Choose your hero" }), h("div", { class: "cc-row" }, CLASS_LIST.map(c => {
      const by = taken.get(c), lock = by && !by.bot, b = h("button", { class: "cc-class" + (me?.cls === c ? " on" : "") + (lock ? " taken" : ""), type: "button", disabled: lock || undefined }, h("b", { text: CLASSES[c].title }), h("span", { text: lock ? `${by.name} has this` : CLASS_BLURB[c] }), h("em", { text: `${CLASSES[c].hp} health · ${CLASSES[c].spec.name}` }));
      b.addEventListener("click", e => { e.stopPropagation(); send({ t: "cls", c }); });
      return b;
    })));
  }
  function showEnd() {
    center.className = "cc-center end";
    center.replaceChildren(h("b", { text: "The crypt claims you" }), h("span", { text: `${ended.rooms} room${ended.rooms === 1 ? "" : "s"} cleared · ${ended.kills} of the dead put down · ${ended.coins} coins` }),
      h("div", { class: "cc-rank" }, ended.ranked.map((r, i) => h("div", { class: r.id === myId ? "me" : "" }, h("span", { text: String(i + 1) }), h("b", { text: r.name }), h("span", { text: `${r.kills} kills` }), h("em", { text: r.score.toLocaleString("en-US") })))),
      h("p", { text: "Back to the Arcade in a moment…" }));
  }

  // ---- the loop ----
  const tmpEye = new T.Vector3();
  function size() { const w = canvas.clientWidth || 800, hh = canvas.clientHeight || 450; renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(size); ro.observe(canvas); size();
  let lastT = performance.now(), raf = 0, sendAt = 0, gone = 0, shake = 0;
  const camAt = new T.Vector3(SIZE / 2, 0, SIZE / 2), v3 = new T.Vector3();
  const lerpAng = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  function frame(nowP) {
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) { if (++gone > 30) api.destroy(); return; } gone = 0;
    const dt = Math.min(0.05, (nowP - lastT) / 1000); lastT = nowP;
    const t = now();
    // you: move, roll, dash, face where you aim
    if (me && grid && !me.downed && !ended && last && t >= last.start - 9000) {
      const C = CLASSES[me.cls] ?? CLASSES.Knight, sp = C.speed * (1 + 0.12 * (my?.perks?.swift ?? 0));
      if (me.roll > 0) { me.roll -= dt; grid.move(me, me.rollDir[0] * DODGE.speed * dt, me.rollDir[1] * DODGE.speed * dt); }
      else if (me.dash > 0) { me.dash -= dt; const [dx, dz] = dirOf(me.face); grid.move(me, dx * 22 * dt, dz * 22 * dt); }
      else if (last.phase !== "perk") { const md = moveDir(); if (md) grid.move(me, md[0] * sp * dt, md[1] * sp * dt); me.moving = Boolean(md); }
      if (!touchy() || !me.moving) me.face = lerpAng(me.face, aimFace(), Math.min(1, dt * 16)); else { const md = moveDir(); if (md && !mouseDown) me.face = lerpAng(me.face, faceTo(md[0], md[1]), Math.min(1, dt * 12)); }
      if (mouseDown) attack();
      if (nowP > sendAt) { sendAt = nowP + 50; send({ t: "in", x: +me.x.toFixed(3), z: +me.z.toFixed(3), f: +me.face.toFixed(3) }); }
    }
    // everyone, drawn a moment in the past so they move smoothly (you're drawn where you are)
    const rt = t - 100;
    const descending = nowP < descendUntil;
    for (const b of bodies.values()) {
      b.g.visible = !descending; if (descending) { b.hpBar.visible = b.hpBack.visible = false; continue; }
      let s = b.buf[b.buf.length - 1]; if (!s) continue;
      for (let i = b.buf.length - 1; i > 0; i--) if (b.buf[i - 1][0] <= rt) { const A = b.buf[i - 1], Bq = b.buf[i], k = Math.min(1, (rt - A[0]) / Math.max(1, Bq[0] - A[0])); s = [rt, A[1] + (Bq[1] - A[1]) * k, A[2] + (Bq[2] - A[2]) * k, lerpAng(A[3], Bq[3], k)]; break; }
      const isMe = b.id === myId && me, x = isMe ? me.x : s[1], z = isMe ? me.z : s[2], face = isMe ? me.face : s[3];
      const moved = Math.hypot(x - (b.lx ?? x), z - (b.lz ?? z)) / Math.max(dt, 0.001); b.lx = x; b.lz = z; b.spd = (b.spd ?? 0) + (moved - (b.spd ?? 0)) * Math.min(1, dt * 8);
      b.g.position.set(x, 0, z); b.g.rotation.y = face + Math.PI; // the models face +z; a facing of 0 means -z
      const row = b.row, c = b.c;
      // health bars face the camera
      const hp = row ? (b.kind === "hero" ? row[4] / row[5] : row[5] / row[6]) : 1, tall = b.kind === "draugr" ? 3.8 : b.c?.mob ? b.c.mob.top + 0.5 : 2.2;
      b.hpBar.scale.x = Math.max(0.001, hp); b.hpBar.position.set(x - (1 - hp) * 0.45, tall, z); b.hpBack.position.set(x, tall, z);
      b.hpBar.quaternion.copy(camera.quaternion); b.hpBack.quaternion.copy(camera.quaternion);
      const hideBar = (b.kind !== "hero" && (row?.[7] === "dead" || row?.[7] === "rise")) || (b.kind === "hero" && row?.[6]);
      b.hpBar.visible = b.hpBack.visible = !hideBar;
      if (!c) continue;
      // which animation (and what's in their hands)
      if (b.kind === "hero" && row) {
        const wk = `${row[13]}:${row[14]}`, sk = String(row[15]);
        if (b.wk !== wk) { b.wk = wk; equip(c, "weapon", row[13], row[14]); }
        if (b.sk !== sk) { b.sk = sk; equip(c, "shield", row[15], "rare"); }
      }
      if (b.kind === "hero") {
        const C = CLASSES[b.cls], act = isMe && b.myActAt && nowP - b.myActAt < 500 ? b.myAct : row && t - row[8] < 500 ? row[7] : null;
        c.obj.visible = !(row?.[9] && !isMe); c.obj.traverse(o => { if (o.isMesh && o.material) { o.material.transparent = Boolean(row?.[9]); o.material.opacity = row?.[9] ? 0.35 : 1; } });
        if (row?.[6]) play(c, "Death_A", { once: true });
        else if (act === "spec") play(c, C.spec.anim, { once: true, speed: 1.4 });
        else if (act === "atk") play(c, C.atk.anim, { once: true, speed: 1.6 });
        else if (act === "dodge" || (isMe && me.roll > 0)) play(c, "Dodge_Forward", { once: true, speed: 1.6 });
        else if (act === "hit") play(c, "Hit_A", { once: true, speed: 1.4 });
        else if (b.spd > 0.6 && c.now !== C.atk.anim && c.now !== C.spec.anim) play(c, "Running_A", { speed: Math.max(0.8, b.spd / 4.2) });
        else if (b.spd > 0.6) { if (!c.acts[c.now]?.isRunning()) play(c, "Running_A"); }
        else if (!c.acts[c.now]?.isRunning() || c.now === "Running_A") play(c, last?.phase === "clear" ? "Cheering" : "Idle_A");
      } else if (b.kind === "zombie") {
        const st = row?.[7];
        if (st === "dead") { const k = Math.min(1, (nowP - (b.dead ?? nowP)) / 500); c.zed.rotation.x = -k * 1.4; c.zed.position.y = -k * 0.2; }
        else if (st === "rise") { const k = Math.min(1, (nowP - (b.rise ?? nowP)) / 1100); c.zed.position.y = -1.8 * (1 - k); }
        else { c.zed.position.y = Math.abs(Math.sin(nowP / 220)) * 0.05; c.zed.rotation.z = Math.sin(nowP / 220) * 0.12; c.zed.rotation.x = b.wind > nowP ? -0.35 : 0.12; }
      } else if (b.kind === "ghost") {
        const st = row?.[7], gm = c.ghost;
        if (st === "dead") { const k = Math.min(1, (nowP - (b.dead ?? nowP)) / 600); gm.material.opacity = 0.62 * (1 - k); gm.position.y = 0.4 + k * 1.2; }
        else if (st === "rise") { const k = Math.min(1, (nowP - (b.rise ?? nowP)) / 1100); gm.material.opacity = 0.62 * k; gm.position.y = 0.4; }
        else { gm.material.opacity = 0.45 + Math.sin(nowP / 160) * 0.15; gm.position.y = 0.4 + Math.sin(nowP / 300 + b.id) * 0.15; gm.rotation.x = b.wind > nowP ? -0.4 : 0; }
      } else if (c.mob) {
        const st = row?.[7], m = c.mob, w = b.wind > nowP ? 1 - (b.wind - nowP) / Math.max(1, b.windMs ?? 600) : 0; if (b.wasWind && !w) b.bite = 1; b.wasWind = w > 0; b.bite = Math.max(0, (b.bite ?? 0) - dt * 4);
        const up = st === "rise" ? Math.min(1, (nowP - (b.rise ?? nowP)) / 900) : 1, gone = st === "dead" ? Math.min(1, (nowP - (b.dead ?? nowP)) / 550) : 0; m.skin.userData.u.uDie.value = gone; m.root.visible = gone < 1; m.root.position.y = (up - 1) * m.top;
        models.poseMob(m, { t: nowP / 1000 + b.id, go: Math.min(1, b.spd / 1.5), wind: w, bite: b.bite, hit: Math.max(0, b.hit) * 3 });
        // a short blink, and then none for a moment, so a boss everybody is hitting keeps its colors
        if (b.hit > 0 && nowP > (b.blinkAt ?? 0)) { b.blink = nowP; b.blinkAt = nowP + 420; } m.skin.userData.u.uFlash.value = Math.max(0, 0.3 - (nowP - (b.blink ?? -1e4)) / 300);
      } else if (b.kind === "draugr") {
        const st = row?.[7];
        play(c, st === "dead" ? "Death" : st === "wind" ? "Attack" : st === "rise" ? "Scream" : b.spd > 0.4 ? "Run" : "Idle", { once: st === "dead" || st === "wind", speed: st === "wind" ? 1.2 : 1 });
      } else {
        const st = row?.[7], F = FOES[b.kind];
        if (st === "dead") play(c, "Skeletons_Death", { once: true });
        else if (st === "rise") play(c, "Skeletons_Awaken_Floor", { once: true, speed: 1.4 });
        else if (st === "wind") play(c, F.keep ? (b.kind === "mage" ? "Ranged_Magic_Shoot" : "Ranged_1H_Shoot") : b.kind === "warrior" ? "Melee_2H_Attack_Chop" : "Melee_1H_Attack_Chop", { once: true, speed: 1.1 });
        else if (b.spd > 0.3) play(c, b.kind === "warrior" ? "Skeletons_Walking" : "Running_A", { speed: Math.max(0.7, b.spd / 3) });
        else play(c, "Skeletons_Taunt");
      }
      // a flash of red when hit
      if (b.hit > 0 && c.mob) b.hit -= dt; else if (b.hit > 0) { b.hit -= dt; c.obj.traverse(o => { if (o.isMesh && o.material?.emissive) { o.material.emissive.setHex(b.hit > 0 ? 0x661111 : 0x000000); } }); }
      c.mixer?.update(dt);
    }
    models.env.time.value = nowP / 1000 % 1000;
    // the way down, once a room is clear
    exitMark.visible = Boolean(last?.exit);
    if (last?.exit) { exitMark.position.set(last.exit[0], 0.04, last.exit[1]); exitMark.rotation.z += dt; exitMark.material.opacity = 0.55 + Math.sin(nowP / 200) * 0.25; exitBeam.position.set(last.exit[0], 1.5, last.exit[1]); }
    exitBeam.visible = exitMark.visible;
    for (const m of dropMeshes.values()) m.rotation.z += dt * 4;
    for (const l of flickers) l.intensity = 11 + Math.sin(nowP / 70 + l.position.x) * 1.8 + Math.sin(nowP / 23 + l.position.z) * 1.1;
    for (const g of lootOnFloor.values()) { g.userData.item.rotation.y += dt * 1.8; g.userData.item.position.y = 0.35 + Math.sin(nowP / 400 + g.position.x) * 0.08; }
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]; f.life -= dt;
      if (f.o) { if (f.grow) { const k = 1 - f.life / f.max; f.o.scale.setScalar(Math.max(0.01, k)); f.o.material.opacity = 0.35 + k * 0.5; } else f.o.material.opacity = Math.max(0, f.life / f.max); if (f.life <= 0) { scene.remove(f.o); f.o.geometry.dispose(); f.o.material.dispose(); } }
      if (f.dom) { v3.set(f.x, 2.4 + (1 - f.life / f.max) * 0.8, f.z).project(camera); f.dom.style.setProperty("left", `${(v3.x * 0.5 + 0.5) * 100}%`); f.dom.style.setProperty("top", `${(-v3.y * 0.5 + 0.5) * 100}%`); }
      if (f.life <= 0) fx.splice(i, 1);
    }
    // the camera follows the party (you most), from above and in front of the room's corner
    const focus = me ? [me.x, me.z] : [SIZE / 2, SIZE / 2];
    camAt.x += (focus[0] * 0.7 + SIZE / 2 * 0.3 - camAt.x) * Math.min(1, dt * 3); camAt.z += (focus[1] * 0.7 + SIZE / 2 * 0.3 - camAt.z) * Math.min(1, dt * 3);
    if (descending) { const k = 1 - (descendUntil - nowP) / 2200; camera.position.set(SIZE / 2 - 5.5 + k * 3, 13.5 - k * 4, SIZE / 2 + 10 - k * 6); camera.lookAt(SIZE / 2 + 0.6, -k * 2, SIZE / 2 - 0.8 - k * 3); }
    else { camera.position.set(camAt.x - 5.5, 13.5, camAt.z + 10); camera.lookAt(camAt.x + 0.6, 0, camAt.z - 0.8); }
    if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; }
    // HUD
    drawParty(); drawCards(); drawPicker();
    if (last) {
      coinsEl.textContent = String(last.coins);
      const left = Math.max(0, Math.ceil((last.start - t) / 1000));
      info.textContent = `${data?.rooms[last.room]?.name ?? ""}${last.depth ? `, ${THEMES[last.depth % THEMES.length].name}${last.depth >= THEMES.length ? ` ${last.depth + 1}` : ""}` : ""}${last.waves ? ` · Wave ${Math.max(1, last.wave)}/${last.waves}` : ""} · ${last.kills} slain`;
      if (!ended && !descending) {
        if (t < last.start) { center.className = "cc-center"; center.textContent = left ? `The crawl begins in ${left}` : ""; }
        else if (me?.downed) { center.className = "cc-center"; center.textContent = me.revive > 0 ? `Being revived… ${Math.round((me.revive / REVIVE_S) * 100)}%` : "You're down. An ally can pick you up."; }
        else if (last.phase === "clear") { center.className = "cc-center"; center.textContent = last.hold > 0 ? "Heading down…" : "Room cleared: everyone to the glowing light"; }
        else center.textContent = "";
      }
      const bossRow = last.fs.find(f => FOES[f[1]]?.boss && f[7] !== "dead");
      boss.className = "cc-boss" + (bossRow ? " on" : ""); if (bossRow && boss.dataset.name !== FOES[bossRow[1]].name) boss.dataset.name = FOES[bossRow[1]].name; if (bossRow) boss.style.setProperty("--hp", String(Math.max(0, bossRow[5] / bossRow[6])));
    }
    if (my && me) {
      const C = CLASSES[me.cls]; cdSpec.textContent = C ? C.spec.name : "";
      cdSpec.style.setProperty("--cd", String(Math.max(0, Math.min(1, ((my.specAt ?? 0) - t) / ((C?.spec.cd ?? 1) * 1000)))));
      cdDodge.textContent = "Roll"; cdDodge.style.setProperty("--cd", String(Math.max(0, Math.min(1, ((my.dodgeAt ?? 0) - t) / (DODGE.cd * 1000)))));
    }
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) title.className = "cc-title"; }
    if (!descending && center.className === "cc-center descend") center.className = "cc-center";
    // ravens wheel overhead, flapping
    for (const rv of ravens) { rv.a += dt * rv.s; rv.o.position.set(SIZE / 2 + Math.cos(rv.a) * rv.r, rv.y + Math.sin(rv.a * 3) * 0.3, SIZE / 2 + Math.sin(rv.a) * rv.r); rv.o.rotation.y = -rv.a; rv.o.scale.y = 0.07 * (0.7 + Math.abs(Math.sin(nowP / 90)) * 0.5); }
    // Igor's shop, when you're stood by him
    drawShop(Boolean(igorAt && me && !me.downed && Math.hypot(me.x - igorAt[0], me.z - igorAt[1]) < SHOP_R));
    // a name on a grave in the graveyard
    if (stickyAt && me && Math.hypot(me.x - stickyAt[0], me.z - stickyAt[1]) < 1.6) { tip.className = "cc-tip on"; tip.textContent = "Here lies StickyBizcuit. They carved these stones. Rest easy."; } else tip.className = "cc-tip";
    fog.material.uniforms.time.value = nowP / 1000 % 1000; embers.step(nowP / 1000 % 1000, { position: tmpEye.set(camAt.x, 2.5, camAt.z) }, canvas.height * 0.9); gfx.draw({ now: nowP, focus: 16.5 });
  }
  // the glowing way down
  const exitMark = new T.Mesh(new T.RingGeometry(0.9, 1.6, 40), new T.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.7, side: T.DoubleSide, depthWrite: false })); exitMark.rotation.x = -Math.PI / 2; exitMark.visible = false; scene.add(exitMark);
  const exitBeam = new T.Mesh(new T.CylinderGeometry(0.9, 1.4, 3, 24, 1, true), new T.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.18, side: T.DoubleSide, depthWrite: false })); exitBeam.visible = false; scene.add(exitBeam);

  center.className = "cc-center"; center.textContent = "Opening the crypt…";
  Promise.all([loadCrypt(), glb("cryptanims"), glb("gear")]).then(([d, an, ge]) => {
    if (destroyed) return; data = d; clips = an.animations; gear = {}; for (const c of ge.scene.children) gear[c.name] = c;
    connect(); // only once everything's loaded, so every body is built with its model
  }).catch(() => { center.textContent = "Couldn't open the crypt on this device."; });
  raf = requestAnimationFrame(frame);

  const api = {
    destroy() {
      if (destroyed) return; destroyed = true; cancelAnimationFrame(raf); ro.disconnect();
      window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); menu.done();
      try { ws?.close(1000, "left"); } catch { /* fine */ }
      gfx.destroy(); renderer.dispose(); host.replaceChildren(); onLeave?.();
    }
  };
  return api;
}
