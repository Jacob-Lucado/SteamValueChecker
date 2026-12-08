// Relic Rush: the endless runner, drawn in 3D (Three.js) in each player's own browser.
// Everyone gets the same course from the race's seed, so a race is fair without sending the course around.
// The server only hears how far you got (a few times a second) and when you fall.
import * as T from "./three-0.187.js";

const LANE = 1.7, TILE = 6, RUN_W = LANE * 3 + 0.9;
const speedAt = t => Math.min(22, 9 + 0.12 * Math.max(0, t));
const JUMP_V = 8.2, GRAV = 25, SLIDE = 0.62;

// ---- the course, from a seed: identical in every browser ----
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function makeCourse(seed) {
  const r = rng(seed), items = [], junctions = [];
  let s = 45, nextJ = 160 + Math.floor(r() * 60);
  const coins = (from, lane, n, arc = false) => { for (let k = 0; k < n; k++) items.push({ type: "coin", s: from + k * 1.6, lane, y: arc ? 0.6 + Math.sin((k / (n - 1)) * Math.PI) * 1.4 : 0.6 }); };
  function extend(to) {
    while (s < to) {
      if (s > nextJ - 22) { // a fork: clear run-up, then the turn
        const dir = r() < 0.5 ? -1 : 1;
        junctions.push({ s: nextJ, dir });
        coins(nextJ - 18, 1, 6);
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
const stoneTex = () => tex(512, 512, (g, w, h) => {
  g.fillStyle = "#3b3f55"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = 40 + Math.random() * 40; g.fillStyle = `rgba(${v},${v + 4},${v + 18},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  g.strokeStyle = "#1c1f2e"; g.lineWidth = 6; for (let y = 0; y <= h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (let y = 0; y < h; y += 128) for (let x = (y / 128) % 2 ? 64 : 0; x <= w; x += 170) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 128); g.stroke(); }
  g.strokeStyle = "rgba(77,216,255,.5)"; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2 - 70, h / 2); g.lineTo(w / 2 + 70, h / 2); g.moveTo(w / 2, h / 2 - 40); g.lineTo(w / 2, h / 2 + 40); g.stroke(); // a rune
}, [1, 1]);
const skyTex = () => tex(2048, 1024, (g, w, h) => {
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#05030f"); bg.addColorStop(0.5, "#120a2e"); bg.addColorStop(1, "#04020a"); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  for (const [x, y, r, c] of [[0.2, 0.42, 380, "rgba(139,108,255,.35)"], [0.65, 0.5, 460, "rgba(77,216,255,.22)"], [0.85, 0.38, 300, "rgba(255,95,210,.25)"]]) { const n = g.createRadialGradient(w * x, h * y, 0, w * x, h * y, r); n.addColorStop(0, c); n.addColorStop(1, "transparent"); g.fillStyle = n; g.fillRect(0, 0, w, h); }
  for (let i = 0; i < 2600; i++) { const a = Math.random(); g.fillStyle = `rgba(255,255,255,${a * a})`; const s = Math.random() < 0.03 ? 2.4 : 1.1; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
});

export function mountRunner(host, { getRace, clock, report, sfx, h }) {
  const canvas = document.createElement("canvas"); canvas.className = "rr-canvas";
  const hud = h("div", { class: "rr-hud" });
  const dist = h("b", { class: "rr-dist", text: "0 m" }), relics = h("b", { class: "rr-relics", text: "◆ 0" }), spd = h("span", { class: "rr-speed" });
  const race = h("div", { class: "rr-race" }), big = h("div", { class: "rr-big" }), hint = h("div", { class: "rr-hint" });
  hud.append(h("div", { class: "rr-top" }, h("div", { class: "rr-stats" }, dist, relics, spd), race), big, hint);
  host.replaceChildren(canvas, hud);

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(); scene.fog = new T.Fog(0x0b0620, 30, 150);
  const camera = new T.PerspectiveCamera(62, 16 / 9, 0.1, 900);
  scene.add(new T.HemisphereLight(0x9ab8ff, 0x1a0b2e, 1.1));
  const sun = new T.DirectionalLight(0xffe8d0, 1.6); sun.position.set(-6, 12, 8); scene.add(sun);
  const sky = new T.Mesh(new T.SphereGeometry(600, 48, 24), new T.MeshBasicMaterial({ map: skyTex(), side: T.DoubleSide, fog: false })); scene.add(sky);

  // ---- materials ----
  const stone = new T.MeshStandardMaterial({ map: stoneTex(), roughness: 0.85, color: 0xb9c0e0 });
  const edgeGlow = new T.MeshStandardMaterial({ color: 0x0a3550, emissive: 0x4dd8ff, emissiveIntensity: 2.2 });
  const laser = new T.MeshStandardMaterial({ color: 0x400018, emissive: 0xff2d7a, emissiveIntensity: 3, transparent: true, opacity: 0.92 });
  const barrier = new T.MeshStandardMaterial({ color: 0x3a1400, emissive: 0xff7a1a, emissiveIntensity: 2.4 });
  const pylon = new T.MeshStandardMaterial({ color: 0x2a2d40, roughness: 0.5, metalness: 0.6 });
  const obelisk = new T.MeshStandardMaterial({ color: 0x24203a, roughness: 0.35, metalness: 0.4 });
  const glyph = new T.MeshStandardMaterial({ color: 0x1a0b40, emissive: 0x8b6cff, emissiveIntensity: 2.5 });
  const gem = new T.MeshStandardMaterial({ color: 0xffd54a, emissive: 0xffa500, emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.6, flatShading: true });
  const voidEdge = new T.MeshStandardMaterial({ color: 0x220a33, emissive: 0xff5fd2, emissiveIntensity: 2 });
  const G = {
    floor: new T.BoxGeometry(RUN_W, 0.6, TILE), edge: new T.BoxGeometry(0.12, 0.12, 1), column: new T.CylinderGeometry(0.42, 0.5, 4.4, 10), ring: new T.TorusGeometry(0.5, 0.06, 8, 24),
    log: new T.BoxGeometry(RUN_W - 0.4, 0.18, 0.18), post: new T.BoxGeometry(0.22, 0.9, 0.22), beam: new T.BoxGeometry(RUN_W - 0.4, 0.14, 0.14), tallpost: new T.BoxGeometry(0.22, 2.6, 0.22),
    obelisk: new T.CylinderGeometry(0.42, 0.62, 2.6, 4), glyph: new T.BoxGeometry(0.06, 0.9, 0.5), gem: new T.SphereGeometry(0.24, 6, 2)
  };

  // ---- the runner: a little figure in a glowing suit ----
  const suit = new T.MeshStandardMaterial({ color: 0x1b2a4a, roughness: 0.45, metalness: 0.3 }), trim = new T.MeshStandardMaterial({ color: 0x0a2030, emissive: 0x4dd8ff, emissiveIntensity: 2 });
  const me = new T.Group(); scene.add(me);
  const part = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  const body = new T.Group(); me.add(body);
  const torso = part(new T.BoxGeometry(0.55, 0.7, 0.32), suit, 0, 1.15, 0), head = part(new T.SphereGeometry(0.2, 20, 14), suit, 0, 1.68, 0), visor = part(new T.BoxGeometry(0.3, 0.09, 0.05), trim, 0, 1.7, -0.18), belt = part(new T.BoxGeometry(0.57, 0.06, 0.34), trim, 0, 0.84, 0);
  body.add(torso, head, visor, belt);
  const limb = (x, y, len, w) => { const g = new T.Group(); g.position.set(x, y, 0); const m = part(new T.BoxGeometry(w, len, w), suit, 0, -len / 2, 0); const glow = part(new T.BoxGeometry(w + 0.02, 0.05, w + 0.02), trim, 0, -len + 0.05, 0); g.add(m, glow); body.add(g); return g; };
  const armL = limb(-0.36, 1.45, 0.6, 0.15), armR = limb(0.36, 1.45, 0.6, 0.15), legL = limb(-0.15, 0.82, 0.8, 0.18), legR = limb(0.15, 0.82, 0.8, 0.18);
  const halo = new T.PointLight(0x4dd8ff, 6, 6); halo.position.set(0, 1.2, 0.4); me.add(halo);

  // ---- the world: one straight stretch at a time, rebuilt at each fork ----
  const course = makeCourse(getRace().seed);
  let world = null, frameS = 0, nextJ = null;
  function placeAlong(group, s, lane, y, j, heading) { // heading 0: straight ahead; ±1: the branch past fork j
    if (!heading) group.position.set((lane - 1) * LANE, y, -(s - frameS));
    else { const jz = -(j.s - frameS), along = s - j.s; group.position.set(heading * along, y, jz + heading * (lane - 1) * LANE); group.rotation.y = -heading * Math.PI / 2; }
  }
  function buildWorld() {
    if (world) { scene.remove(world); world.traverse(o => { if (o.isMesh && o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); }); }
    world = new T.Group(); scene.add(world);
    const j = course.junctions.find(x => x.s > frameS + 1); nextJ = j;
    const end = j ? j.s + 1.8 : frameS + 400; course.ensure(end + 80);
    const gaps = course.items.filter(it => it.type === "gap" && it.s1 > frameS - 10 && it.s < end);
    const solid = (a, b, heading) => { // a run of floor from a to b (course metres), with glowing edges and columns
      const len = b - a; if (len <= 0.05) return;
      const grp = new T.Group(); world.add(grp);
      for (let o = 0; o < len; o += TILE) { const l = Math.min(TILE, len - o), f = new T.Mesh(G.floor, stone); f.scale.z = l / TILE; f.position.set(0, -0.3, -(o + l / 2)); grp.add(f); } // 6 m slabs, so the stone keeps its size
      for (const sx of [-1, 1]) { const e = new T.Mesh(G.edge, edgeGlow); e.scale.z = len; e.position.set(sx * RUN_W / 2, 0.02, -len / 2); grp.add(e); }
      for (let c = Math.ceil(a / 12) * 12; c < b; c += 12) for (const sx of [-1, 1]) {
        const col = new T.Mesh(G.column, stone); col.position.set(sx * (RUN_W / 2 + 0.9), 1.6, -(c - a)); grp.add(col);
        const ring = new T.Mesh(G.ring, edgeGlow); ring.rotation.x = Math.PI / 2; ring.position.set(sx * (RUN_W / 2 + 0.9), 2.3 + Math.sin(c) * 0.6, -(c - a)); grp.add(ring);
      }
      if (!heading) grp.position.set(0, 0, -(a - frameS));
      else { const jz = -(j.s - frameS); grp.position.set(heading * (a - j.s), 0, jz); grp.rotation.y = -heading * Math.PI / 2; }
    };
    // straight floor up to the fork (or far ahead), skipping the gaps
    let a = frameS - 12;
    for (const gp of gaps) { solid(a, gp.s, 0); const glowL = new T.Mesh(G.log, voidEdge); glowL.position.set(0, 0.01, -(gp.s - frameS)); const glowR = glowL.clone(); glowR.position.z = -(gp.s1 - frameS); world.add(glowL, glowR); a = gp.s1; }
    solid(a, end, 0);
    if (j) { // the branch you turn onto, and a wall of void ahead
      solid(j.s - RUN_W / 2, j.s + 70, j.dir);
      const arrow = new T.Mesh(new T.BoxGeometry(1.6, 0.08, 0.4), edgeGlow); arrow.position.set(j.dir * 1.2, 0.05, -(j.s - frameS) + 0.0); world.add(arrow);
    }
    for (const it of course.items) {
      if (it.type === "gap" || it.s < frameS - 5 || it.s > end) continue;
      const g = new T.Group(); g.userData.it = it;
      if (it.type === "coin") { const m = new T.Mesh(G.gem, gem); g.add(m); placeAlong(g, it.s, it.lane, it.y, j, 0); g.userData.spin = m; }
      else if (it.type === "log") { const bar = new T.Mesh(G.log, barrier); bar.position.y = 0.55; g.add(bar); for (const sx of [-1, 1]) { const p = new T.Mesh(G.post, pylon); p.position.set(sx * (RUN_W / 2 - 0.2), 0.45, 0); g.add(p); } placeAlong(g, it.s, 1, 0, j, 0); }
      else if (it.type === "beam") { const bar = new T.Mesh(G.beam, laser); bar.position.y = 1.25; g.add(bar); const bar2 = bar.clone(); bar2.position.y = 1.85; g.add(bar2); for (const sx of [-1, 1]) { const p = new T.Mesh(G.tallpost, pylon); p.position.set(sx * (RUN_W / 2 - 0.2), 1.3, 0); g.add(p); } placeAlong(g, it.s, 1, 0, j, 0); }
      else if (it.type === "block") for (const ln of it.lanes) { const b = new T.Group(); const o = new T.Mesh(G.obelisk, obelisk); o.rotation.y = Math.PI / 4; o.position.y = 1.3; b.add(o); const gl = new T.Mesh(G.glyph, glyph); gl.position.set(0, 1.4, 0.36); b.add(gl); placeAlong(b, it.s, ln, 0, j, 0); world.add(b); }
      if (g.children.length) world.add(g);
    }
  }

  // ---- the run ----
  const st = { s: 0, lane: 1, x: 0, y: 0, vy: 0, slide: 0, coins: 0, dead: false, why: null, fallY: 0, taken: new Set(), turning: null, lastReport: 0, started: false, ix: 0, gone: 0 };
  frameS = 0; buildWorld();
  const alive = () => !st.dead;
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
      if (it.type === "coin") { if (!st.taken.has(it) && Math.abs(it.s - s) < 0.7 && it.lane === st.lane && Math.abs(it.y - (st.y + 0.8)) < 1.0) { st.taken.add(it); st.coins++; sfx?.play("chip"); } continue; }
      const s1 = it.s1 ?? it.s; if (s + half < it.s || s - half > s1) continue;
      if (it.type === "log" && st.y < 0.72) return die("tripped an energy barrier");
      if (it.type === "beam" && st.y + height > 1.15) return die("ran into a laser");
      if (it.type === "block" && it.lanes.some(ln => Math.abs(st.x - (ln - 1) * LANE) < 0.75)) return die("hit an obelisk");
      if (it.type === "gap" && st.y <= 0.001) { st.fallY = 0.001; return die("fell into the void"); }
    }
    if (nextJ && s > nextJ.s + 1.8 && !st.turning) { st.fallY = 0.001; die("missed a turn"); }
  }

  // ---- drawing ----
  function size() { const w = canvas.clientWidth || 800, hh = canvas.clientHeight || 450; renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(size); ro.observe(canvas); size();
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
      if (st.vy || st.y > 0) { st.vy -= GRAV * dt; st.y = Math.max(0, st.y + st.vy * dt); if (st.y === 0) st.vy = 0; }
      if (st.slide > 0) st.slide -= dt;
      st.x += ((st.lane - 1) * LANE - st.x) * Math.min(1, dt * 14);
      if (st.turning) {
        const tr = st.turning; tr.t += dt / 0.22; const k = Math.min(1, tr.t);
        world.position.set(0, 0, 0); world.rotation.y = tr.dir * (Math.PI / 2) * (1 - (1 - k) ** 2);
        // turn about the fork: shift so the fork stays where it is while the world swings
        const jz = -(tr.j.s - frameS), a = world.rotation.y; world.position.set(-(Math.sin(a) * jz), 0, jz - Math.cos(a) * jz);
        if (k >= 1) { frameS = tr.j.s; st.s = Math.max(st.s, tr.j.s); world.rotation.y = 0; world.position.set(0, 0, 0); st.turning = null; buildWorld(); }
      } else collide();
      spd.textContent = `${v.toFixed(1)} m/s`;
      if (nextJ && st.s > nextJ.s - 18 && st.s < nextJ.s + 1.8 && !st.turning) { hint.textContent = nextJ.dir < 0 ? "⟵ TURN LEFT" : "TURN RIGHT ⟶"; hint.className = "rr-hint turn"; }
      else if (hint.className.includes("turn")) { hint.textContent = ""; hint.className = "rr-hint"; }
      if (now - st.lastReport > 400) { st.lastReport = now; report({ type: "run", dist: st.s, coins: st.coins }); }
    }
    if (st.dead) { if (st.fallY) { st.fallY += dt * 6; st.y = -st.fallY * st.fallY * 0.4; } big.className = "rr-big dead"; big.textContent = `You ${st.why} · ${Math.floor(st.s).toLocaleString("en-US")} m`; hint.textContent = race.players.some(p => !p.dead && !p.me) ? "Watching the others finish…" : ""; hint.className = "rr-hint"; }
    // the runner and the camera
    const pz = -(st.s - frameS);
    me.position.set(st.x, st.y, pz);
    const run = st.started && alive() ? now / 1000 * speedAt(t) * 0.9 : 0, sliding = st.slide > 0;
    body.rotation.x = sliding ? -1.1 : (st.y > 0 ? -0.15 : -0.08); body.position.y = sliding ? -0.55 : 0;
    const sw = Math.sin(run) * (st.y > 0 ? 0.3 : 0.9);
    armL.rotation.x = sw; armR.rotation.x = -sw; legL.rotation.x = -sw; legR.rotation.x = sw;
    camX += (st.x * 0.6 - camX) * Math.min(1, dt * 6);
    camera.position.set(camX, 3.1 + st.y * 0.4, pz + 6.2); camera.lookAt(st.x * 0.4, 1.2 + st.y * 0.3, pz - 7);
    sky.position.copy(camera.position);
    if (world) for (const c of world.children) { const sp = c.userData.spin; if (sp) { if (st.taken.has(c.userData.it)) c.visible = false; else { sp.rotation.y += dt * 3; sp.position.y = Math.sin(now / 300 + c.position.z) * 0.08; } } }
    dist.textContent = `${Math.floor(st.s).toLocaleString("en-US")} m`; relics.textContent = `◆ ${st.coins}`;
    paintRace(race);
    renderer.render(scene, camera);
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

  const api = {
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("keydown", keys); renderer.dispose(); host.replaceChildren(); api.destroyed = true; }
  };
  return api;
}
