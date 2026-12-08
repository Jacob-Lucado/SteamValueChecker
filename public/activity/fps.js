// Voxel Strike: the shooter, in the player's browser. Draws the arena and everyone in it (Three.js), moves you,
// fires your shots and keeps a live connection to the match. The server decides every hit.
import * as T from "./three-0.187.js";
import { makeWorld, SX, SY, SZ, B, P, WEAPONS, WEAPON_LIST, dirFrom, MAX_HP, KILL_GOAL } from "./fpsworld.js";

const NEAREST = 1003; // THREE.NearestFilter: crisp pixel art
const world = makeWorld();
const touchy = () => window.matchMedia?.("(pointer: coarse)").matches;

// ---- pixel-art textures, drawn in code ----
function pix(draw) { const c = document.createElement("canvas"); c.width = c.height = 16; const g = c.getContext("2d"); draw(g); const t = new T.CanvasTexture(c); t.magFilter = NEAREST; t.minFilter = NEAREST; t.generateMipmaps = false; t.colorSpace = T.SRGBColorSpace; return t; }
const noise = (g, base, amt) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = (Math.random() - 0.5) * amt; g.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v})`; g.fillRect(x, y, 1, 1); } };
const TEX = {
  [B.FLOOR]: () => pix(g => { noise(g, [46, 52, 70], 10); g.fillStyle = "#262b3d"; g.fillRect(0, 0, 16, 1); g.fillRect(0, 0, 1, 16); g.fillStyle = "#3a4260"; g.fillRect(7, 7, 2, 2); }),
  [B.WALL]: () => pix(g => { noise(g, [72, 86, 112], 12); g.fillStyle = "#4a5874"; g.fillRect(0, 0, 16, 2); g.fillRect(0, 14, 16, 2); g.fillStyle = "#9db0d0"; for (const [x, y] of [[2, 4], [13, 4], [2, 11], [13, 11]]) g.fillRect(x, y, 1, 1); g.fillStyle = "#38445c"; g.fillRect(7, 2, 2, 12); }),
  [B.CRATE]: () => pix(g => { noise(g, [150, 96, 44], 18); g.fillStyle = "#5b3612"; g.strokeStyle = "#5b3612"; g.fillRect(0, 0, 16, 2); g.fillRect(0, 14, 16, 2); g.fillRect(0, 0, 2, 16); g.fillRect(14, 0, 2, 16); for (let i = 2; i < 14; i++) g.fillRect(i, i, 1, 1); g.fillStyle = "#fbbf24"; g.fillRect(6, 6, 4, 4); }),
  [B.NEON]: () => pix(g => { g.fillStyle = "#4dd8ff"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#c7f4ff"; g.fillRect(0, 7, 16, 2); }),
  [B.PINK]: () => pix(g => { g.fillStyle = "#ff5fd2"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#ffd6f5"; g.fillRect(7, 0, 2, 16); }),
  [B.STONE]: () => pix(g => { noise(g, [104, 108, 126], 20); g.fillStyle = "#545a70"; g.fillRect(0, 7, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(5, 0, 1, 7); g.fillRect(11, 8, 1, 7); }),
  [B.GLASS]: () => pix(g => { g.fillStyle = "rgba(140,210,255,.35)"; g.fillRect(0, 0, 16, 16); g.fillStyle = "rgba(220,245,255,.8)"; g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(3, 3, 1, 4); }),
  [B.TRIM]: () => pix(g => { g.fillStyle = "#fbbf24"; g.fillRect(0, 0, 16, 16); g.fillStyle = "#fff3c4"; g.fillRect(0, 0, 16, 2); })
};
const GLOW = { [B.NEON]: 0x4dd8ff, [B.PINK]: 0xff5fd2, [B.TRIM]: 0xfbbf24 };

// ---- the arena as a few big meshes: only faces that touch air are drawn ----
function arenaMeshes() {
  const by = new Map();
  const FACES = [[[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], 0.8], [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], 0.8], [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], 1],
    [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], 0.5], [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], 0.68], [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], 0.68]];
  for (let y = 0; y < SY; y++) for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    const b = world.at(x, y, z); if (!b) continue;
    for (const [n, quad, shade] of FACES) {
      const nb = world.at(x + n[0], y + n[1], z + n[2]);
      if (nb && !(nb === B.GLASS && b !== B.GLASS)) continue;
      if (x + n[0] < 0 || x + n[0] >= SX || z + n[2] < 0 || z + n[2] >= SZ) continue;
      let d = by.get(b); if (!d) by.set(b, d = { pos: [], nor: [], uv: [], col: [], idx: [] });
      const base = d.pos.length / 3;
      for (const q of quad) { d.pos.push(x + q[0], y + q[1], z + q[2]); d.nor.push(...n); const s = shade * (0.9 + 0.1 * ((x * 7 + z * 3 + y) % 3) / 2); d.col.push(s, s, s); }
      d.uv.push(0, 0, 0, 1, 1, 1, 1, 0);
      d.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const out = [];
  for (const [b, d] of by) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(d.pos, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(d.nor, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(d.uv, 2)); geo.setAttribute("color", new T.Float32BufferAttribute(d.col, 3)); geo.setIndex(d.idx);
    const glow = GLOW[b];
    const mat = new T.MeshStandardMaterial({ map: TEX[b](), vertexColors: true, roughness: b === B.WALL ? 0.55 : 0.85, metalness: b === B.WALL ? 0.35 : 0,
      ...(glow ? { emissive: glow, emissiveIntensity: 1.6, emissiveMap: null } : {}), ...(b === B.GLASS ? { transparent: true, opacity: 0.55, depthWrite: false } : {}) });
    const mesh = new T.Mesh(geo, mat); mesh.receiveShadow = !glow; mesh.castShadow = b !== B.GLASS && !glow; out.push(mesh);
  }
  return out;
}

// ---- blocky people and blocky guns ----
const boxM = (w, h, d, mat) => new T.Mesh(new T.BoxGeometry(w, h, d), mat);
function avatar(color) {
  const g = new T.Group(), skin = new T.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.8 }), suit = new T.MeshStandardMaterial({ color, roughness: 0.6 }), dark = new T.MeshStandardMaterial({ color: 0x1b2236, roughness: 0.7 });
  const glow = new T.MeshStandardMaterial({ color: 0x0a0f1c, emissive: color, emissiveIntensity: 1.4 });
  const legL = boxM(0.24, 0.72, 0.26, dark), legR = legL.clone(); legL.position.set(-0.13, 0.36, 0); legR.position.set(0.13, 0.36, 0);
  const body = boxM(0.56, 0.66, 0.32, suit); body.position.y = 1.05;
  const head = boxM(0.4, 0.4, 0.4, skin); head.position.y = 1.58;
  const visor = boxM(0.42, 0.1, 0.06, glow); visor.position.set(0, 1.62, -0.2);
  const armL = boxM(0.18, 0.6, 0.2, suit), armR = armL.clone(); armL.position.set(-0.37, 1.05, -0.12); armR.position.set(0.37, 1.05, -0.12);
  const gun = boxM(0.1, 0.12, 0.7, dark); gun.position.set(0.2, 1.1, -0.45);
  g.add(legL, legR, body, head, visor, armL, armR, gun);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { legL, legR, armL, armR, head, body, visor };
  return g;
}
function gunModel(w) {
  const g = new T.Group(), dark = new T.MeshStandardMaterial({ color: 0x20263a, roughness: 0.45, metalness: 0.5 }), body = new T.MeshStandardMaterial({ color: w === "sniper" ? 0x2f3d2a : w === "shotgun" ? 0x4a2c1a : 0x2b3a5c, roughness: 0.5, metalness: 0.3 });
  const glow = new T.MeshStandardMaterial({ color: 0x050a10, emissive: w === "sniper" ? 0x3ddc97 : w === "shotgun" ? 0xff7a1a : 0x4dd8ff, emissiveIntensity: 2 });
  const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  if (w === "rifle") { add(boxM(0.09, 0.12, 0.62, body), 0, 0, -0.25); add(boxM(0.05, 0.05, 0.3, dark), 0, 0.02, -0.68); add(boxM(0.07, 0.2, 0.09, dark), 0, -0.13, -0.12); add(boxM(0.08, 0.16, 0.08, body), 0, -0.12, 0.04); add(boxM(0.1, 0.02, 0.5, glow), 0, 0.07, -0.28); add(boxM(0.06, 0.07, 0.12, dark), 0, 0.1, -0.2); }
  if (w === "shotgun") { add(boxM(0.12, 0.13, 0.7, body), 0, 0, -0.3); add(boxM(0.07, 0.07, 0.4, dark), 0, 0.05, -0.75); add(boxM(0.1, 0.08, 0.22, dark), 0, -0.08, -0.5); add(boxM(0.1, 0.2, 0.1, body), 0, -0.12, 0.05); add(boxM(0.13, 0.02, 0.34, glow), 0, 0.075, -0.32); }
  if (w === "sniper") { add(boxM(0.08, 0.11, 0.9, body), 0, 0, -0.38); add(boxM(0.04, 0.04, 0.45, dark), 0, 0.02, -1.0); add(boxM(0.07, 0.07, 0.36, dark), 0, 0.12, -0.3); add(boxM(0.09, 0.09, 0.04, glow), 0, 0.12, -0.49); add(boxM(0.08, 0.17, 0.08, body), 0, -0.12, 0.02); }
  const flash = new T.Mesh(new T.PlaneGeometry(0.35, 0.35), new T.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
  flash.position.set(0, 0.02, w === "sniper" ? -1.25 : w === "shotgun" ? -0.98 : -0.85); g.add(flash); g.userData.flash = flash;
  return g;
}

// ---- sound, synthesized ----
function makeSound() {
  let ctx = null;
  const ac = () => { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); } if (ctx.state === "suspended") ctx.resume().catch(() => {}); return ctx; };
  const noise = (a, t, dur, freq, gain, q = 1) => { const n = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; const s = a.createBufferSource(); s.buffer = n; const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq; f.Q.value = q; const g = a.createGain(); g.gain.value = gain; s.connect(f).connect(g).connect(a.destination); s.start(t); };
  const tone = (a, t, f0, f1, dur, gain, type = "sine") => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02); };
  return {
    unlock: ac,
    shot(w, far = 0) { const a = ac(); if (!a) return; const t = a.currentTime, v = 1 / (1 + far / 12); if (w === "sniper") { noise(a, t, 0.5, 2600, 0.7 * v); tone(a, t, 140, 40, 0.4, 0.5 * v); } else if (w === "shotgun") { noise(a, t, 0.35, 1800, 0.8 * v); tone(a, t, 90, 35, 0.3, 0.6 * v); } else { noise(a, t, 0.14, 3200, 0.45 * v); tone(a, t, 220, 70, 0.1, 0.3 * v, "square"); } },
    hit(head) { const a = ac(); if (!a) return; tone(a, a.currentTime, head ? 1800 : 1200, head ? 1500 : 900, 0.07, 0.18, "triangle"); },
    kill() { const a = ac(); if (!a) return; const t = a.currentTime; tone(a, t, 880, 880, 0.09, 0.2, "triangle"); tone(a, t + 0.09, 1320, 1320, 0.16, 0.2, "triangle"); },
    hurt() { const a = ac(); if (!a) return; tone(a, a.currentTime, 180, 90, 0.12, 0.25, "sawtooth"); },
    reload() { const a = ac(); if (!a) return; const t = a.currentTime; noise(a, t, 0.05, 4000, 0.25); noise(a, t + 0.35, 0.05, 3000, 0.3); },
    empty() { const a = ac(); if (!a) return; noise(a, a.currentTime, 0.03, 5000, 0.2); },
    step() { const a = ac(); if (!a) return; noise(a, a.currentTime, 0.06, 600, 0.06); }
  };
}

export function mountFps(host, { h, match, token, clock, onLeave }) {
  const sfx = makeSound();
  // ---- page bits ----
  const canvas = document.createElement("canvas"); canvas.className = "vs-canvas"; canvas.tabIndex = 0;
  const el = (cls, text = "") => h("div", { class: cls, text });
  const cross = el("vs-cross"), hitm = el("vs-hit"), vign = el("vs-vign"), arrow = el("vs-dmg"), scope = el("vs-scope");
  const hp = el("vs-hpfill"), hpNum = h("b", { text: "100" }), ammo = h("b", { class: "vs-ammo", text: "30" }), ammoMax = h("span", { text: "/ 30" }), wname = el("vs-wname");
  const slots = h("div", { class: "vs-slots" }, WEAPON_LIST.map(w => h("span", { "data-w": w, text: `${WEAPONS[w].slot} ${WEAPONS[w].name}` })));
  const feed = el("vs-feed"), timer = el("vs-timer", "5:00"), score = el("vs-score"), banner = el("vs-banner"), center = el("vs-center"), board = el("vs-board"), streak = el("vs-streak");
  const bars = h("div", { class: "vs-bottom" }, h("div", { class: "vs-hp" }, h("span", { text: "HP" }), h("div", { class: "vs-hpbar" }, hp), hpNum), h("div", { class: "vs-gun" }, wname, h("div", {}, ammo, ammoMax), slots));
  const touch = h("div", { class: "vs-touch" + (touchy() ? " on" : "") });
  const hud = h("div", { class: "vs-hud" }, vign, scope, cross, hitm, arrow, h("div", { class: "vs-topbar" }, score, timer), feed, streak, banner, center, bars, board, touch);
  host.replaceChildren(canvas, hud);

  // ---- scene ----
  const renderer = new T.WebGLRenderer({ canvas, antialias: !touchy(), powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(touchy() ? 1.5 : 2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = !touchy(); renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(); scene.background = new T.Color(0x0a0d1f); scene.fog = new T.Fog(0x0a0d1f, 40, 110);
  const camera = new T.PerspectiveCamera(78, 16 / 9, 0.05, 300); camera.rotation.order = "YXZ"; scene.add(camera);
  scene.add(new T.HemisphereLight(0xb8d0ff, 0x2a1a3a, 1.0));
  const sun = new T.DirectionalLight(0xfff0dd, 1.8); sun.position.set(SX * 0.3, 40, SZ * 0.2); sun.target.position.set(SX / 2, 0, SZ / 2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 120 }); sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  for (const m of arenaMeshes()) scene.add(m);
  // a starry dome and a glowing ring far out
  const sky = new T.Mesh(new T.SphereGeometry(200, 32, 16), new T.MeshBasicMaterial({ color: 0x0a0d1f, side: T.DoubleSide, fog: false, map: (() => { const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d"); const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#03040c"); gr.addColorStop(0.55, "#1a1040"); gr.addColorStop(1, "#05060f"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512); for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() ** 2})`; g.fillRect(Math.random() * 1024, Math.random() * 300, 1, 1); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })() }));
  sky.position.set(SX / 2, 0, SZ / 2); scene.add(sky);

  // ---- me ----
  const me = { x: 28, y: 1, z: 28, vx: 0, vy: 0, vz: 0, ground: true, crouch: false, yaw: 0, pitch: 0, alive: false, hp: MAX_HP, weapon: "rifle", ammo: Object.fromEntries(WEAPON_LIST.map(w => [w, WEAPONS[w].mag])), reloadUntil: 0, nextShot: 0, aiming: false, bloom: 0, kick: 0, id: null };
  const view = new T.Group(); camera.add(view);
  const guns = Object.fromEntries(WEAPON_LIST.map(w => { const g = gunModel(w); g.visible = w === "rifle"; view.add(g); return [w, g]; }));
  const muzzle = new T.PointLight(0xffd27a, 0, 6); camera.add(muzzle); muzzle.position.set(0.25, -0.15, -0.9);

  // ---- others ----
  const people = new Map(); // id -> { g, tag, buf: [[t, x, y, z, yaw, pitch, alive, crouch, weapon]] }
  let roster = new Map(), myId = null;
  function person(id) {
    let p = people.get(id); if (p) return p;
    const info = roster.get(id) ?? { name: "Player", color: "#4dd8ff" };
    const g = avatar(new T.Color(info.color)); scene.add(g);
    const c = document.createElement("canvas"); c.width = 256; c.height = 64; const x = c.getContext("2d"); x.font = "700 30px Inter, Arial, sans-serif"; x.textAlign = "center"; x.fillStyle = "#000a"; x.fillRect(28, 10, 200, 44); x.fillStyle = info.color; x.fillText(info.name.slice(0, 14), 128, 43);
    const tagT = new T.CanvasTexture(c); tagT.colorSpace = T.SRGBColorSpace;
    const tag = new T.Mesh(new T.PlaneGeometry(1.2, 0.3), new T.MeshBasicMaterial({ map: tagT, transparent: true, depthTest: false })); tag.renderOrder = 10; scene.add(tag);
    p = { g, tag, buf: [], info }; people.set(id, p); return p;
  }

  // ---- effects: tracers and sparks ----
  const fx = [];
  function tracer(o, d, len, color = 0xfff1b8) {
    const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(...o), new T.Vector3(o[0] + d[0] * len, o[1] + d[1] * len, o[2] + d[2] * len)]);
    const line = new T.Line(geo, new T.LineBasicMaterial({ color, transparent: true, opacity: 0.9 })); scene.add(line); fx.push({ o: line, life: 0.09, max: 0.09 });
    const end = [o[0] + d[0] * len, o[1] + d[1] * len, o[2] + d[2] * len];
    if (len < 150) for (let i = 0; i < 5; i++) { const s = boxM(0.05, 0.05, 0.05, new T.MeshBasicMaterial({ color: 0xffd27a, transparent: true })); s.position.set(...end); s.userData.v = [(Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4]; scene.add(s); fx.push({ o: s, life: 0.35, max: 0.35, spark: true }); }
  }

  // ---- connection ----
  let ws = null, offset = 0, snaps = [], lastSnap = null, ended = null, myStats = null;
  const wsUrl = () => `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${location.pathname.replace(/[^/]*$/, "")}ws?m=${encodeURIComponent(match)}&t=${encodeURIComponent(token())}`;
  let tries = 0, rtt = 80;
  function connect() {
    try { ws = new WebSocket(wsUrl()); } catch { return; }
    ws.onopen = () => { tries = 0; };
    ws.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } onMsg(d); };
    ws.onclose = () => { if (!ended && !destroyed && tries++ < 8) setTimeout(connect, 600 * tries); };
  }
  const send = d => { if (ws?.readyState === 1) ws.send(JSON.stringify(d)); };
  const pinger = setInterval(() => send({ t: "ping", c: performance.now() }), 2000);
  function onMsg(d) {
    if (d.t === "hello") { myId = d.you; roster = new Map(d.roster.map(r => [r.id, r])); }
    if (d.t === "pong") { rtt = performance.now() - d.c; send({ t: "rtt", v: rtt }); return; }
    if (d.t === "fix") { [me.x, me.y, me.z] = d.p; me.vx = me.vy = me.vz = 0; return; }
    if (d.t === "end") { ended = d.ranked; showBoard(true); return; }
    if (d.t !== "s" && d.t !== "hello") return;
    offset = d.now - Date.now(); lastSnap = d;
    snaps.push(d); if (snaps.length > 40) snaps.shift();
    for (const r of d.pl) { if (r[0] === myId) continue; const p = person(r[0]); p.buf.push([d.now, r[1], r[2], r[3], r[4], r[5], r[6], r[9], r[8]]); if (p.buf.length > 30) p.buf.shift(); }
    for (const ev of d.ev ?? []) event(ev); // first, so a death screen already knows who did it
    if (d.me) {
      const was = me.alive; me.hp = d.me.hp; me.alive = d.me.alive; me.respawnAt = d.me.respawnAt;
      // ammo is counted here as you shoot; the server can only ever lower it (a shot it refused), never top it up mid-magazine
      if (!me.reloadUntil) for (const w of WEAPON_LIST) me.ammo[w] = Math.min(me.ammo[w], d.me.ammo[w]);
      if (was && !me.alive) died();
    }
    myStats = d.pl.find(r => r[0] === myId);
  }
  let killer = null;
  function event(ev) {
    if (ev.e === "spawn" && ev.id === myId) { [me.x, me.y, me.z] = ev.p; me.vx = me.vy = me.vz = 0; me.yaw = Math.atan2(me.x - 28, me.z - 28); me.pitch = 0; me.alive = true; me.ammo = Object.fromEntries(WEAPON_LIST.map(w => [w, WEAPONS[w].mag])); me.reloadUntil = 0; center.textContent = ""; killer = null; }
    if (ev.e === "shot" && ev.id !== myId) { tracer(ev.o, ev.d, ev.len, 0xffb0e0); const far = Math.hypot(ev.o[0] - me.x, ev.o[2] - me.z); sfx.shot(ev.w, far); }
    if (ev.e === "hit") {
      if (ev.by === myId) { sfx.hit(ev.head); flashHit(ev.hp <= 0, ev.head); popDamage(ev.dmg, ev.head); }
      if (ev.to === myId) { sfx.hurt(); hurtFrom(ev.from); }
    }
    if (ev.e === "kill") {
      addFeed(ev);
      if (ev.by === myId) { sfx.kill(); bannerSay(`${ev.head ? "HEADSHOT · " : ""}ELIMINATED ${name(ev.to)}`, "+100"); if (ev.streak >= 3) streakSay(ev.streak); }
      if (ev.to === myId) killer = ev.by;
    }
  }
  const name = id => roster.get(id)?.name ?? "someone";

  // ---- input ----
  const keys = new Set(); let firing = false, locked = false;
  const lookSens = () => (me.aiming ? 0.0021 / WEAPONS[me.weapon].zoom : 0.0021);
  canvas.addEventListener("click", () => { sfx.unlock(); if (!touchy() && !locked) canvas.requestPointerLock?.()?.catch?.(() => {}); });
  document.addEventListener("pointerlockchange", onLock);
  function onLock() {
    locked = document.pointerLockElement === canvas;
    if (!locked) { firing = false; me.aiming = false; if (me.alive && !ended && !touchy()) center.textContent = "Click to play"; }
    else if (center.textContent === "Click to play") center.textContent = "";
  }
  const onMove = e => { if (!locked || !me.alive) return; me.yaw -= e.movementX * lookSens(); me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch - e.movementY * lookSens())); };
  const onDown = e => { if (!locked) return; if (e.button === 0) { firing = true; shoot(true); } if (e.button === 2) me.aiming = true; };
  const onUp = e => { if (e.button === 0) firing = false; if (e.button === 2) me.aiming = false; };
  const kd = e => {
    if (/input|textarea|select/i.test(e.target?.tagName ?? "")) return;
    const k = e.key.toLowerCase(); keys.add(k);
    if (["1", "2", "3"].includes(k)) swap(WEAPON_LIST[Number(k) - 1]);
    if (k === "q") swap(WEAPON_LIST[(WEAPON_LIST.indexOf(me.weapon) + 1) % 3]);
    if (k === "r") reload();
    if (k === "tab") { e.preventDefault(); showBoard(true); }
    if (k === " " || k === "tab") e.preventDefault();
  };
  const ku = e => { const k = e.key.toLowerCase(); keys.delete(k); if (k === "tab" && !ended) showBoard(false); };
  const wheel = e => { if (!locked) return; swap(WEAPON_LIST[(WEAPON_LIST.indexOf(me.weapon) + (e.deltaY > 0 ? 1 : 2)) % 3]); };
  document.addEventListener("mousemove", onMove); canvas.addEventListener("mousedown", onDown); window.addEventListener("mouseup", onUp);
  canvas.addEventListener("contextmenu", e => e.preventDefault()); window.addEventListener("keydown", kd); window.addEventListener("keyup", ku); canvas.addEventListener("wheel", wheel, { passive: true });

  // touch: left half moves (virtual stick), right half looks; buttons for fire, jump, scope, swap, reload
  const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, look = { id: null, x: 0, y: 0 };
  if (touchy()) {
    const btn = (cls, text, down, up) => { const b = h("button", { class: "vs-tb " + cls, text }); b.addEventListener("touchstart", e => { e.preventDefault(); e.stopPropagation(); sfx.unlock(); down(); }, { passive: false }); if (up) b.addEventListener("touchend", e => { e.preventDefault(); up(); }); return b; };
    touch.append(h("div", { class: "vs-stick" }, h("i", {})),
      btn("fire", "🔫", () => { firing = true; shoot(true); }, () => { firing = false; }), btn("jump", "⤒", () => jump()), btn("aim", "◎", () => { me.aiming = !me.aiming; }),
      btn("swap", "⇄", () => swap(WEAPON_LIST[(WEAPON_LIST.indexOf(me.weapon) + 1) % 3])), btn("reload", "↻", () => reload()));
    canvas.addEventListener("touchstart", e => { sfx.unlock(); for (const t of e.changedTouches) { if (t.clientX < innerWidth / 2 && stick.id === null) Object.assign(stick, { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 }); else if (look.id === null) Object.assign(look, { id: t.identifier, x: t.clientX, y: t.clientY }); } }, { passive: true });
    canvas.addEventListener("touchmove", e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { stick.dx = Math.max(-1, Math.min(1, (t.clientX - stick.x) / 50)); stick.dy = Math.max(-1, Math.min(1, (t.clientY - stick.y) / 50)); } if (t.identifier === look.id) { const s = me.aiming ? 0.005 / WEAPONS[me.weapon].zoom : 0.005; me.yaw -= (t.clientX - look.x) * s; me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch - (t.clientY - look.y) * s)); look.x = t.clientX; look.y = t.clientY; } } }, { passive: true });
    canvas.addEventListener("touchend", e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) Object.assign(stick, { id: null, dx: 0, dy: 0 }); if (t.identifier === look.id) look.id = null; } });
  }

  function jump() { if (me.alive && me.ground) { me.vy = P.jump; me.ground = false; } }
  function swap(w) { if (!w || w === me.weapon || !me.alive) return; me.weapon = w; me.reloadUntil = 0; me.nextShot = Math.max(me.nextShot, Date.now() + offset + 250); me.aiming = me.aiming && touchy(); me.swapAt = performance.now(); }
  function reload() { const W = WEAPONS[me.weapon]; if (!me.alive || me.reloadUntil || me.ammo[me.weapon] >= W.mag) return; me.reloadUntil = Date.now() + offset + W.reload; me.reloadW = me.weapon; send({ t: "reload", w: me.weapon }); sfx.reload(); }
  function shoot(click) {
    const now = Date.now() + offset, W = WEAPONS[me.weapon];
    if (!me.alive || !lastSnap || now < lastSnap.start || ended) return;
    if (!W.auto && !click) return;
    if (now < me.nextShot || (me.reloadUntil && now < me.reloadUntil)) return;
    if (me.ammo[me.weapon] <= 0) { sfx.empty(); reload(); return; }
    me.nextShot = now + 60_000 / W.rpm; me.ammo[me.weapon]--;
    const moving = Math.hypot(me.vx, me.vz) > 1, spread = (me.aiming ? W.aim : W.spread) * (moving ? 1.6 : 1) * (me.ground ? 1 : 2) + me.bloom;
    const dirs = Array.from({ length: W.pellets }, () => dirFrom(me.yaw + (Math.random() - 0.5) * 2 * spread, me.pitch + (Math.random() - 0.5) * 2 * spread));
    send({ t: "fire", w: me.weapon, dirs: dirs.map(d => d.map(v => +v.toFixed(4))) });
    const eye = [me.x, me.y + (me.crouch ? P.eyec : P.eye), me.z];
    for (const d of dirs) { const r = world.ray(eye[0], eye[1], eye[2], d[0], d[1], d[2], 160); const o = [eye[0] + d[0] * 0.8 + Math.cos(me.yaw) * 0.18, eye[1] - 0.12 + d[1] * 0.8, eye[2] + d[2] * 0.8 - Math.sin(me.yaw) * 0.18]; tracer(o, d, Math.max(0, r.t - 0.8)); } // tracers start at the barrel, a little right and down
    me.bloom = Math.min(0.05, me.bloom + W.bloom); me.kick = Math.min(1, me.kick + 0.5);
    me.pitch = Math.min(1.5, me.pitch + W.recoil * (me.aiming ? 0.5 : 1)); me.yaw += (Math.random() - 0.5) * W.recoil * 0.4;
    sfx.shot(me.weapon); muzzle.intensity = 6; guns[me.weapon].userData.flash.material.opacity = 1; guns[me.weapon].userData.flash.rotation.z = Math.random() * 3;
    if (me.ammo[me.weapon] === 0) setTimeout(reload, 220);
  }

  // ---- HUD helpers ----
  let hitT = 0, dmgT = 0, bannerT = 0, streakT = 0;
  function flashHit(kill, head) { hitm.className = "vs-hit on" + (kill ? " kill" : head ? " head" : ""); hitT = 0.18; }
  function popDamage(dmg, head) { const n = h("div", { class: "vs-pop" + (head ? " head" : ""), text: String(dmg) }); n.style.left = `${50 + (Math.random() - 0.5) * 6}%`; hud.append(n); setTimeout(() => n.remove(), 700); }
  // the red arrow points at whoever hit you: 0 is straight ahead, turning clockwise toward your right
  function hurtFrom(from) { dmgT = 1; if (!from) return; const vx = from[0] - me.x, vz = from[1] - me.z, fwd = vx * -Math.sin(me.yaw) + vz * -Math.cos(me.yaw), right = vx * Math.cos(me.yaw) + vz * -Math.sin(me.yaw); arrow.style.transform = `translate(-50%,-50%) rotate(${Math.atan2(right, fwd)}rad)`; arrow.className = "vs-dmg on"; }
  function bannerSay(text, sub) { banner.replaceChildren(h("b", { text }), h("span", { text: sub })); banner.className = "vs-banner on"; bannerT = 1.6; }
  function streakSay(n) { streak.textContent = n >= 10 ? `UNSTOPPABLE · ${n}` : n >= 7 ? `RAMPAGE · ${n}` : n >= 5 ? `ON FIRE · ${n}` : `KILLING SPREE · ${n}`; streak.className = "vs-streak on"; streakT = 2; }
  function addFeed(ev) { const row = h("div", { class: "vs-feedrow" + (ev.by === myId || ev.to === myId ? " me" : "") }, h("b", { text: name(ev.by) }), h("span", { text: ` ${ev.head ? "⊕" : "▸"} ${WEAPONS[ev.w]?.name ?? ""} ▸ ` }), h("b", { text: name(ev.to) })); feed.append(row); while (feed.children.length > 5) feed.firstChild.remove(); setTimeout(() => row.remove(), 6000); }
  function died() { center.replaceChildren(h("b", { text: killer ? `Eliminated by ${name(killer)}` : "Eliminated" }), h("span", { id: "vs-resp", text: "" })); firing = false; me.aiming = false; }
  function showBoard(on) {
    board.className = "vs-board" + (on ? " on" : "");
    if (!on || !lastSnap) return;
    const rows = ended ? ended.map(r => [r.id, r.kills, r.deaths]) : lastSnap.pl.map(r => [r[0], r[10], r[11]]).sort((a, b) => b[1] - a[1] || a[2] - b[2]);
    board.replaceChildren(h("h3", { text: ended ? "Match over" : "Scoreboard" }), h("div", { class: "vs-rows" }, rows.map(([id, k, d], i) => h("div", { class: "vs-row" + (id === myId ? " me" : "") }, h("span", { text: String(i + 1) }), h("b", { text: name(id) }), h("span", { text: `${k} K` }), h("span", { text: `${d} D` }), h("span", { text: (k / Math.max(1, d)).toFixed(2) })))),
      ended ? h("p", { text: "Back to the Arcade in a moment…" }) : h("p", { text: `First to ${KILL_GOAL} eliminations wins` }));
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
    // countdown and timer
    if (lastSnap && !started && !ended) { center.className = "vs-center count"; center.textContent = String(Math.ceil((lastSnap.start - now) / 1000)); }
    else if (center.classList.contains("count")) { center.className = "vs-center"; center.textContent = locked || touchy() ? "" : "Click to play"; }
    if (lastSnap) { const left = Math.max(0, lastSnap.endAt - now); timer.textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, "0")}`; }
    if (myStats && lastSnap) { const lead = lastSnap.pl.reduce((a, r) => (r[10] > a[10] ? r : a), lastSnap.pl[0]); score.replaceChildren(h("span", { text: `You ${myStats[10]}` }), h("i", { text: " · " }), h("span", { text: lead[0] === myId ? "You lead" : `${name(lead[0])} ${lead[10]}` }), h("i", { text: ` · first to ${KILL_GOAL}` })); }
    if (!me.alive && me.respawnAt) { const r = document.getElementById("vs-resp"); if (r) r.textContent = `Back in ${Math.max(0, Math.ceil((me.respawnAt - now) / 1000))}`; }
    // movement
    if (me.alive && started && !ended) {
      const fwd = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - stick.dy, side = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0) + stick.dx;
      me.crouch = keys.has("control") || keys.has("c") ? true : me.crouch && world.blocked(me.x, me.y, me.z, P.h);
      const run = keys.has("shift") && fwd > 0 && !me.aiming && !firing, speed = me.crouch ? P.crouch : me.aiming ? P.walk * 0.6 : run ? P.run : P.walk;
      const len = Math.hypot(fwd, side) || 1, mx = (-Math.sin(me.yaw) * fwd + Math.cos(me.yaw) * side) / len, mz = (-Math.cos(me.yaw) * fwd - Math.sin(me.yaw) * side) / len;
      const acc = me.ground ? 14 : 3, k = Math.min(1, acc * dt);
      me.vx += (mx * speed * Math.min(1, Math.hypot(fwd, side)) - me.vx) * k; me.vz += (mz * speed * Math.min(1, Math.hypot(fwd, side)) - me.vz) * k;
      if (keys.has(" ")) jump();
      world.move(me, dt);
      if (me.ground && Math.hypot(me.vx, me.vz) > 3 && nowP > stepAt) { sfx.step(); stepAt = nowP + (run ? 280 : 380); }
      if (firing) shoot(false);
      if (me.reloadUntil && now >= me.reloadUntil) { me.ammo[me.reloadW] = WEAPONS[me.reloadW].mag; me.reloadUntil = 0; }
      if (nowP > sendAt) { sendAt = nowP + 1000 / 30; send({ t: "in", p: [+me.x.toFixed(3), +me.y.toFixed(3), +me.z.toFixed(3)], yaw: +me.yaw.toFixed(4), pitch: +me.pitch.toFixed(4), c: me.crouch ? 1 : 0, w: me.weapon }); }
    }
    me.bloom = Math.max(0, me.bloom - dt * 0.06); me.kick = Math.max(0, me.kick - dt * 6);
    // camera
    const eyeH = me.crouch ? P.eyec : P.eye;
    camera.position.set(me.x, me.y + (me.alive ? eyeH : 2.6), me.z);
    camera.rotation.set(me.pitch, me.yaw, 0);
    const W = WEAPONS[me.weapon], zoom = me.aiming && me.alive ? W.zoom : 1;
    const fov = 78 / zoom; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 14); camera.updateProjectionMatrix(); }
    scope.className = "vs-scope" + (me.aiming && me.weapon === "sniper" && camera.fov < 30 ? " on" : "");
    // the gun in your hands: bob, sway, kick, reload dip
    const moving = Math.hypot(me.vx, me.vz), bob = me.ground ? Math.sin(nowP / 110) * Math.min(1, moving / 5) : 0;
    for (const w of WEAPON_LIST) guns[w].visible = w === me.weapon && me.alive && !(scope.className.includes("on"));
    const g = guns[me.weapon], ads = me.aiming ? 1 : 0, rel = me.reloadUntil && now < me.reloadUntil ? Math.sin(Math.min(1, 1 - (me.reloadUntil - now) / W.reload) * Math.PI) : 0;
    const sw = me.swapAt ? Math.max(0, 1 - (nowP - me.swapAt) / 250) : 0;
    g.position.set(0.24 * (1 - ads) + bob * 0.015, -0.2 + ads * 0.065 - Math.abs(bob) * 0.012 - rel * 0.25 - sw * 0.3, -0.42 + me.kick * 0.07);
    g.rotation.set(me.kick * 0.15 + rel * 0.9, 0, rel * 0.3);
    const fl = g.userData.flash.material; fl.opacity = Math.max(0, fl.opacity - dt * 22); muzzle.intensity = Math.max(0, muzzle.intensity - dt * 90);
    // crosshair spread
    const spread = (me.aiming ? W.aim : W.spread) * (moving > 1 ? 1.6 : 1) * (me.ground ? 1 : 2) + me.bloom, gap = Math.max(4, Math.min(60, spread * (canvas.clientHeight / 2) / Math.tan((camera.fov * Math.PI / 180) / 2)));
    cross.style.setProperty("--gap", `${gap}px`); cross.style.display = me.alive && !scope.className.includes("on") ? "" : "none";
    if (hitT > 0) { hitT -= dt; if (hitT <= 0) hitm.className = "vs-hit"; }
    if (dmgT > 0) { dmgT -= dt * 1.3; vign.style.opacity = String(Math.max(0, dmgT * 0.8 + (me.hp < 35 ? 0.35 : 0))); if (dmgT <= 0) arrow.className = "vs-dmg"; } else vign.style.opacity = me.hp < 35 ? "0.35" : "0";
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) banner.className = "vs-banner"; }
    if (streakT > 0) { streakT -= dt; if (streakT <= 0) streak.className = "vs-streak"; }
    hp.style.width = `${Math.max(0, me.hp)}%`; hp.className = "vs-hpfill" + (me.hp < 35 ? " low" : ""); hpNum.textContent = String(Math.max(0, Math.ceil(me.hp)));
    ammo.textContent = me.reloadUntil && now < me.reloadUntil ? "··" : String(me.ammo[me.weapon]); ammoMax.textContent = ` / ${W.mag}`; wname.textContent = W.name;
    for (const s of slots.children) s.className = s.dataset.w === me.weapon ? "on" : "";
    // everyone else, drawn 100 ms in the past so their movement is smooth
    const rt = now - 100;
    for (const [id, p] of people) {
      const b = p.buf; let s = b[b.length - 1];
      for (let i = b.length - 1; i > 0; i--) if (b[i - 1][0] <= rt) { const A = b[i - 1], Bq = b[i], k = Math.min(1, (rt - A[0]) / Math.max(1, Bq[0] - A[0])); s = [rt, A[1] + (Bq[1] - A[1]) * k, A[2] + (Bq[2] - A[2]) * k, A[3] + (Bq[3] - A[3]) * k, lerpAng(A[4], Bq[4], k), A[5] + (Bq[5] - A[5]) * k, Bq[6], Bq[7], Bq[8]]; break; }
      if (!s) continue;
      const alive = Boolean(s[6]); p.g.visible = alive; p.tag.visible = alive;
      const moved = Math.hypot(s[1] - (p.lx ?? s[1]), s[3] - (p.lz ?? s[3])) / Math.max(dt, 0.001); p.lx = s[1]; p.lz = s[3];
      p.g.position.set(s[1], s[2] - (s[7] ? 0.35 : 0), s[3]); p.g.rotation.y = s[4];
      const u = p.g.userData, swing = Math.sin(nowP / 120) * Math.min(1, moved / 5) * 0.8;
      u.legL.rotation.x = swing; u.legR.rotation.x = -swing; u.armL.rotation.x = -1.2 + s[5] * 0.6; u.armR.rotation.x = -1.2 + s[5] * 0.6; u.head.rotation.x = s[5] * 0.6;
      p.tag.position.set(s[1], s[2] + 2.15 - (s[7] ? 0.35 : 0), s[3]); p.tag.quaternion.copy(camera.quaternion);
    }
    // effects
    for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.life -= dt; if (f.spark) { const v = f.o.userData.v; v[1] -= 12 * dt; f.o.position.x += v[0] * dt; f.o.position.y += v[1] * dt; f.o.position.z += v[2] * dt; } f.o.material.opacity = Math.max(0, f.life / f.max); if (f.life <= 0) { scene.remove(f.o); f.o.geometry.dispose(); f.o.material.dispose(); fx.splice(i, 1); } }
    renderer.render(scene, camera);
  }
  connect();
  center.textContent = touchy() ? "" : "Click to play";
  raf = requestAnimationFrame(frame);

  const api = {
    destroy() {
      if (destroyed) return; destroyed = true;
      cancelAnimationFrame(raf); clearInterval(pinger); ro.disconnect();
      document.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); document.removeEventListener("pointerlockchange", onLock);
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      try { ws?.close(1000, "left"); } catch { /* fine */ }
      renderer.dispose(); host.replaceChildren(); onLeave?.();
    }
  };
  return api;
}
