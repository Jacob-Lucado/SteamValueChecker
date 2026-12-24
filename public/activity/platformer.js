// Hop Heroes: a side-scrolling platformer race, drawn in 3D in each player's browser with the KayKit platformer and forest
// packs. The level comes from the race's seed, so everyone plays the same one. The browser runs the jumping and tells the
// server how far you've got a few times a second; other players show up as see-through ghosts.
import * as T from "./three-0.187-full.js";
import { makeGfx, makeSun, makeWater, makeMotes, detail } from "./gfx.js";
import { useMenu } from "./gamemenu.js";

const G = 30, JUMP_V = 14, RUN = 7.5, SPRINT = 10, SPRING_V = 21, PW = 0.7, PH = 1.6, HEARTS = 3;

// ---- the level, from a seed: identical in every browser ----
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function makeLevel(seed, len) {
  const r = rng(seed), L = { steps: [], solids: [], ground: [], floats: [], pipes: [], stairs: [], blocks: [], gems: [], springs: [], bombs: [], enemies: [], checks: [0], flagX: 0 };
  const solid = (x0, x1, y0, y1, kind) => { const s = { x0, x1, y0, y1, kind }; L.solids.push(s); return s; };
  const ground = (x0, w) => { solid(x0, x0 + w, -4, 0, "ground"); L.ground.push([x0, w]); };
  const gemArc = (x0, w, y, n) => { for (let i = 0; i < n; i++) L.gems.push({ x: x0 + (w * (i + 0.5)) / n, y: y + Math.sin(((i + 0.5) / n) * Math.PI) * 1.6, taken: false }); };
  const gemRow = (x0, y, n) => { for (let i = 0; i < n; i++) L.gems.push({ x: x0 + i * 1.1, y, taken: false }); };
  let x = 0; ground(-10, 24); x = 14;
  while (x < len - 30) {
    const hard = Math.min(1, x / len), pick = r();
    L.checks.push(x);
    if (pick < 0.2) { // flat run: a skeleton on patrol, a row of ? blocks above
      const w = 14 + Math.floor(r() * 4) * 2; ground(x, w);
      if (r() < 0.75) L.enemies.push({ x0: x + 2, x1: x + w - 2, x: x + w / 2, y: 0, dir: r() < 0.5 ? -1 : 1, alive: true, dieT: 0, speed: 1.4 + hard * 1.2 });
      const bx = x + 3 + Math.floor(r() * (w - 9)), n = 3 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) { const q = i === 1 || (i === n - 1 && r() < 0.5); const b = { x: bx + i + 0.5, y: 3.4, q, used: false, bump: 0 }; L.blocks.push(b); solid(b.x - 0.5, b.x + 0.5, b.y, b.y + 1, "block").ref = b; }
      x += w;
    } else if (pick < 0.36) { // a pit, with a floating platform over the wide ones
      const gap = 3 + Math.floor(r() * (2 + hard * 3)); gemArc(x, gap, 1.6, 4);
      if (gap >= 5) { const px = x + gap / 2 - 2; L.floats.push({ x: px, y: 1.6, w: 4, model: "platform_4x2x1" }); solid(px, px + 4, 1.6, 2.6, "float"); }
      x += gap; ground(x, 8); x += 8;
    } else if (pick < 0.5) { // pipes to hop over
      const w = 14; ground(x, w); const n = 1 + (r() < 0.5 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const px = x + 4 + i * 6, hgt = r() < 0.5 ? 2 : 3; L.pipes.push({ x: px, h: hgt }); solid(px - 1.2, px + 1.2, 0, hgt, "pipe"); L.gems.push({ x: px, y: hgt + 1.5, taken: false });
        // a tall pipe gets a step in front of it, so it's always a hop and a hop
        if (hgt > 2) { L.steps.push({ x: px - 2.2 }); solid(px - 2.7, px - 1.7, 0, 1, "step"); }
      }
      x += w;
    } else if (pick < 0.62) { // a staircase up and down
      const w = 18; ground(x, w); const top = 3 + Math.floor(r() * 2);
      for (let i = 0; i < top; i++) { L.stairs.push({ x: x + 2 + i * 2, h: i + 1 }); solid(x + 2 + i * 2, x + 4 + i * 2, 0, i + 1, "stair"); }
      for (let i = 0; i < top; i++) { const sx = x + 2 + (top + i) * 2; L.stairs.push({ x: sx, h: top - i }); solid(sx, sx + 2, 0, top - i, "stair"); }
      gemRow(x + 2 + top * 2 - 1.5, top + 2, 3); x += w;
    } else if (pick < 0.76) { // stepping stones over a long drop
      const n = 3 + Math.floor(r() * 2); let px = x + 1;
      for (let i = 0; i < n; i++) { const y = 0.6 + ((i % 2) ? 1.8 : 0.4) + hard * 0.6, w = i % 2 ? 4 : 6; L.floats.push({ x: px, y, w, model: w === 4 ? "platform_4x2x1" : "platform_6x2x1" }); solid(px, px + w, y, y + 1, "float"); gemRow(px + 1, y + 2, w === 4 ? 3 : 4); px += w + 2 + Math.floor(r() * (1 + hard * 2)); }
      x = px; ground(x, 8); x += 8;
    } else if (pick < 0.88) { // a spring up to a high ledge of gems (or skip it and walk on)
      const w = 16; ground(x, w); L.springs.push({ x: x + 3, y: 0, squash: 0 });
      L.floats.push({ x: x + 6, y: 5.2, w: 6, model: "platform_6x2x1" }); solid(x + 6, x + 12, 5.2, 6.2, "float"); gemRow(x + 6.6, 7.2, 5);
      if (r() < 0.6) L.bombs.push({ x: x + 13, y: 0 });
      x += w;
    } else { // bombs on the path
      const w = 12; ground(x, w); const n = 1 + (hard > 0.4 ? 1 : 0);
      for (let i = 0; i < n; i++) { L.bombs.push({ x: x + 4 + i * 4, y: 0 }); L.gems.push({ x: x + 4 + i * 4, y: 2.8, taken: false }); }
      x += w;
    }
  }
  // the finish: a big staircase, then the flag
  L.checks.push(x); ground(x, 40);
  for (let i = 0; i < 6; i++) { L.stairs.push({ x: x + 4 + i * 2, h: i + 1 }); solid(x + 4 + i * 2, x + 6 + i * 2, 0, i + 1, "stair"); }
  L.flagX = x + 22; ground(x + 40, 30);
  return L;
}

export function mountHop(host, { getRace, clock, report, sfx, h }) {
  const canvas = document.createElement("canvas"); canvas.className = "rr-canvas";
  const hearts = h("b", { class: "hh-hearts", text: "❤❤❤" }), gemsEl = h("b", { class: "rr-relics", text: "◆ 0" }), timeEl = h("span", { class: "rr-speed" });
  const race = h("div", { class: "rr-race" }), big = h("div", { class: "rr-big" }), hint = h("div", { class: "rr-hint" }), pick = h("div", { class: "rr-pick" });
  const pad = h("div", { class: "hh-pad" + (window.matchMedia?.("(pointer: coarse)").matches ? " on" : "") });
  const hud = h("div", { class: "rr-hud" }, h("div", { class: "rr-top" }, h("div", { class: "rr-stats" }, hearts, gemsEl, timeEl), race), big, hint, pick, pad);
  host.replaceChildren(canvas, hud);

  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new T.Scene(); scene.fog = new T.Fog(0xcdebff, 34, 150);
  const camera = new T.PerspectiveCamera(45, 16 / 9, 0.1, 400);
  scene.add(new T.HemisphereLight(0xcfe6ff, 0x4f7a3a, 0.45));
  const sun = makeSun(scene, { color: 0xffe6bd, power: 4.4, from: [-16, 26, 17], size: 24, far: 90 });
  const gfx = makeGfx(renderer, scene, camera, { sky: { top: "#1f74e0", mid: "#6fc0ff", low: "#d9f1ff", floor: "#6fa35a", sun: [-0.45, 0.5, -0.7], sunColor: "#fff0cf", clouds: 0.75 }, env: 0.75, expo: 1.32, sat: 1.12, ao: { reach: 1.1, power: 1.7 }, dof: 0.75, lift: [0, 0.004, 0.016] }), motes = makeMotes(scene, { color: "#fff6c8", hot: 1.6, size: 0.05, count: 160, box: [40, 16, 26] });
  const lake = makeWater(gfx.sky, { size: 900, scale: 0.22 }); lake.position.set(150, -4.6, -120); scene.add(lake); const dressed = new Set();

  const race0 = getRace(), LEN = race0?.len ?? 360, L = makeLevel(race0?.seed ?? 1, LEN);
  const loader = new T.GLTFLoader(), glbs = {};
  const glb = name => (glbs[name] ??= new Promise((ok, no) => loader.load(`./models/kaykit/${name}.glb`, ok, undefined, no)));
  let destroyed = false, kit = null, clips = null, hero = null, chosen = (() => { try { return localStorage.getItem("rr-hero") || "Knight"; } catch { return "Knight"; } })();
  const HEROES = ["Knight", "Barbarian", "Mage", "Ranger", "Rogue", "Rogue_Hooded"];
  // a static piece from the pack, by name (names may carry a ".001" from the export)
  const piece = name => { const src = kit[name] ?? kit[`${name}001`] ?? kit[`${name}.001`]; if (!src) return new T.Group(); const o = src.clone(); o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; for (const q of [].concat(m.material)) if (!dressed.has(q)) { dressed.add(q); detail(q, { scale: 2.6, bump: 0.75, tint: 0.2 }); } } }); return o; };
  function character(gltf, ghost = false) {
    const obj = T.cloneSkinned(gltf.scene), box = new T.Box3().setFromObject(obj), hgt = Math.max(0.1, box.max.y - box.min.y);
    obj.scale.setScalar(1.7 / hgt); obj.rotation.y = Math.PI / 2;
    obj.traverse(o => { if (o.isMesh) { o.castShadow = !ghost; o.frustumCulled = false; if (ghost) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.42; o.material.depthWrite = false; } } });
    const mixer = new T.AnimationMixer(obj), acts = {}; for (const c of clips) acts[c.name] = mixer.clipAction(c);
    return { obj, mixer, acts, now: null };
  }
  function play(c, name, fade = 0.12, once = false, speed = 1) {
    const a = c.acts[name]; if (!a) return; a.timeScale = speed; if (c.now === name) return;
    const prev = c.acts[c.now]; c.now = name; a.reset(); a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = once; a.fadeIn(fade).play(); if (prev) prev.fadeOut(fade);
  }

  // ---- building the world once the pack has loaded ----
  const world = new T.Group(); scene.add(world);
  const live = { blocks: [], gems: [], springs: [], bombs: [], enemies: [] };
  async function build() {
    try {
      const [plat, an] = await Promise.all([glb("plat"), glb("anims")]); if (destroyed) return;
      kit = {}; for (const c of plat.scene.children) kit[c.name] = c; clips = an.animations;
    } catch { big.textContent = "Couldn't load the level"; return; }
    const at = (o, x, y, z = 0) => { o.position.set(x, y, z); world.add(o); return o; };
    // the ground: the tall green blocks, 6 m, 4 m and 2 m wide
    for (const [x0, w] of L.ground) { let x = x0; while (x < x0 + w - 0.01) { const left = x0 + w - x, size = left >= 6 ? 6 : left >= 4 ? 4 : 2; at(piece(`platform_${size}x2x4`), x + size / 2, -4); x += size; } }
    for (const f of L.floats) at(piece(f.model), f.x + f.w / 2, f.y);
    for (const p of L.pipes) { const s = piece("pipe_straight_A"); s.scale.y = (p.h - 1) / 2; at(s, p.x, 0); at(piece("pipe_end"), p.x, p.h - 1); }
    for (const s of L.stairs) for (let i = 0; i < s.h; i++) at(piece("platform_2x2x1"), s.x + 1, i);
    for (const s of L.steps) at(piece("platform_wood_1x1x1"), s.x, 0);
    for (const b of L.blocks) { const o = at(piece(b.q ? "platform_1x1x1_y" : "platform_wood_1x1x1"), b.x, b.y); live.blocks.push({ b, o }); }
    for (const g of L.gems) { const o = at(piece("diamond_y"), g.x, g.y); o.scale.setScalar(0.6); live.gems.push({ g, o }); }
    for (const s of L.springs) live.springs.push({ s, o: at(piece("spring_pad"), s.x, 0) });
    for (const b of L.bombs) live.bombs.push({ b, o: at(piece("bomb_A"), b.x, 0.4) });
    const flag = at(piece("flag_A"), L.flagX, 0); flag.scale.setScalar(2.2); flag.rotation.y = -Math.PI / 2;
    at(piece("signage_finish_wide"), L.flagX + 6, 0, -2.5);
    at(piece("signage_arrows_right"), 4, 0, -1.6);
    // the forest behind (and a little in front), grass and rocks along the edge
    const r = rng(7), trees = ["Tree_1_A", "Tree_2_A", "Tree_3_A", "Tree_4_A", "Tree_2_C"], small = ["Bush_1_A", "Bush_2_A", "Bush_4_A", "Rock_1_A", "Grass_1_A", "Grass_2_A"];
    for (let x = -10; x < LEN + 60; x += 2.5 + r() * 3) { const t = piece(trees[Math.floor(r() * trees.length)]); t.scale.setScalar(1.3 + r() * 0.8); t.rotation.y = r() * 6; at(t, x, -0.3 - r() * 2, -5 - r() * 14); }
    for (const [x0, w] of L.ground) for (let x = x0 + 0.5; x < x0 + w; x += 0.9 + r() * 1.6) { const s = piece(small[Math.floor(r() * small.length)]); s.scale.setScalar(1.4 + r()); s.rotation.y = r() * 6; at(s, x, 0, (r() < 0.5 ? -0.75 : 0.75) + (r() - 0.5) * 0.3); }
    const hills = detail(new T.MeshStandardMaterial({ color: 0x4f9a45, roughness: 1 }), { scale: 0.42, bump: 2.4, tint: 0.45 });
    for (let x = -40; x < LEN + 80; x += 18) { const m = new T.Mesh(new T.SphereGeometry(12 + r() * 12, 40, 24), hills); m.scale.y = 0.75 + r() * 0.4; m.position.set(x, -10, -48 - r() * 40); world.add(m); }
    const field = new T.Mesh(new T.PlaneGeometry(LEN + 300, 34), detail(new T.MeshStandardMaterial({ color: 0x4a9040, roughness: 1 }), { scale: 0.9, bump: 1.6, tint: 0.4 })); field.receiveShadow = true; field.rotation.x = -Math.PI / 2 + 0.03; field.position.set(LEN / 2, -2.4, -20); world.add(field);
    const cloudM = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbfd8f5, emissiveIntensity: 0.35, roughness: 1 }), ball = new T.SphereGeometry(1, 24, 18);
    for (let i = 0; i < 26; i++) { const g = new T.Group(); for (let k = 0; k < 7; k++) { const b = new T.Mesh(ball, cloudM), q = 1 - Math.abs(k - 3) / 4.2; b.scale.set(2.2 * q + 1, 1.5 * q + 0.5, 1.6 * q + 0.7); b.position.set((k - 3) * 1.55, 1.1 * q + r() * 0.4, (r() - 0.5) * 1.4); g.add(b); } g.position.set(-20 + i * ((LEN + 60) / 26) + r() * 6, 12 + r() * 8, -30 - r() * 20); world.add(g); }
    // skeletons on patrol
    try {
      const sk = await glb("Skeleton_Minion"); if (destroyed) return;
      for (const e of L.enemies) { const c = character(sk); c.obj.position.set(e.x, 0, 0); world.add(c.obj); play(c, "Walking_A", 0.1, false, 1.2); live.enemies.push({ e, c }); }
    } catch { /* no skeletons, still a level */ }
    await loadHero(chosen);
  }
  async function loadHero(name) {
    try { const gl = await glb(name); if (destroyed || chosen !== name || !clips) return; if (hero) world.remove(hero.obj); hero = character(gl); world.add(hero.obj); } catch { /* keep the last one */ }
  }
  build();

  // ---- you ----
  const me = { x: 1, y: 0, vx: 0, vy: 0, ground: true, face: 1, hearts: HEARTS, gems: 0, stomps: 0, coyote: 0, buffer: 0, invuln: 0, check: 0, done: false, out: false, started: false, finishT: 0, land: 0, hurtT: 0, lastReport: 0 };
  const keys = new Set(), padState = { left: false, right: false, jump: false };
  const kd = e => {
    if (/input|textarea|select/i.test(e.target?.tagName ?? "")) return;
    const k = e.key.toLowerCase(); if ([" ", "arrowup", "arrowleft", "arrowright", "arrowdown"].includes(k)) e.preventDefault();
    if (!keys.has(k) && (k === " " || k === "w" || k === "arrowup")) me.buffer = 0.13; keys.add(k);
  };
  const ku = e => keys.delete(e.key.toLowerCase());
  window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
  const menu = useMenu({ id: "hop", name: "Hop Heroes", renderer, scene,
    actions: [{ id: "left", label: "Run left", key: "a" }, { id: "right", label: "Run right", key: "d" }, { id: "jump", label: "Jump (hold for higher)", key: " " }],
    onOpen: () => keys.clear() });
  const btn = (cls, text, prop) => { const b = h("button", { class: "hh-b " + cls, type: "button", text }); const on = v => e => { e.preventDefault(); if (v && prop === "jump" && !padState.jump) me.buffer = 0.13; padState[prop] = v; }; b.addEventListener("pointerdown", on(true)); b.addEventListener("pointerup", on(false)); b.addEventListener("pointerleave", on(false)); return b; };
  pad.append(btn("l", "◀", "left"), btn("r", "▶", "right"), btn("j", "⤒", "jump"));
  const held = k => keys.has(k);
  const left = () => held("a") || held("arrowleft") || padState.left, right = () => held("d") || held("arrowright") || padState.right, jumpHeld = () => held(" ") || held("w") || held("arrowup") || padState.jump;

  // ---- physics: boxes against the level's boxes, one axis at a time ----
  const overlaps = (x, y, s) => x + PW / 2 > s.x0 && x - PW / 2 < s.x1 && y + PH > s.y0 && y < s.y1;
  function moveX(dx) { me.x += dx; for (const s of L.solids) if (overlaps(me.x, me.y, s)) { me.x = dx > 0 ? s.x0 - PW / 2 - 0.001 : s.x1 + PW / 2 + 0.001; me.vx = 0; } me.x = Math.max(-8, me.x); }
  function moveY(dy) {
    me.y += dy; me.ground = false;
    for (const s of L.solids) if (overlaps(me.x, me.y, s)) {
      if (dy < 0) { me.y = s.y1; me.vy = 0; me.ground = true; }
      else { me.y = s.y0 - PH - 0.001; me.vy = 0; if (s.kind === "block") bump(s.ref); }
    }
  }
  function bump(b) {
    b.bump = 0.2; sfx?.play("chip");
    if (b.q && !b.used) { b.used = true; me.gems += 1; const lb = live.blocks.find(x => x.b === b); if (lb) { const o = piece("platform_1x1x1_b"); o.position.copy(lb.o.position); world.remove(lb.o); world.add(o); lb.o = o; } popGem(b.x, b.y + 1.2); }
  }
  const pops = [];
  function popGem(x, y) { if (!kit) return; const o = piece("diamond_y"); o.scale.setScalar(0.6); o.position.set(x, y, 0); world.add(o); pops.push({ o, t: 0.6 }); }
  function hurt(dir) {
    if (me.invuln > 0 || me.done || me.out) return;
    me.hearts--; me.invuln = 1.6; me.hurtT = 0.4; me.vx = dir * 7; me.vy = 8; sfx?.play("lose");
    if (me.hearts <= 0) outOfHearts();
  }
  function fell() { if (me.done || me.out) return; me.hearts--; sfx?.play("lose"); if (me.hearts <= 0) return outOfHearts(); const c = L.checks.filter(x => x <= me.x - 1).pop() ?? 0; me.x = c + 1; me.y = 3; me.vx = me.vy = 0; me.invuln = 1.5; }
  function outOfHearts() { me.out = true; me.hearts = 0; report({ type: "out", x: me.x, y: me.y, gems: me.gems, stomps: me.stomps, hearts: 0 }); }
  function finish(t) { me.done = true; me.finishT = t; sfx?.play("win"); report({ type: "finish", x: me.x, y: me.y, gems: me.gems, stomps: me.stomps, hearts: me.hearts }); }

  function step(dt, t) {
    const dir = (right() ? 1 : 0) - (left() ? 1 : 0), top = held("shift") ? SPRINT : RUN;
    if (dir) me.face = dir;
    const acc = me.ground ? 45 : 24; me.vx += Math.max(-acc * dt, Math.min(acc * dt, dir * top - me.vx));
    me.coyote = me.ground ? 0.1 : me.coyote - dt; me.buffer -= dt;
    if (me.buffer > 0 && me.coyote > 0) { me.vy = JUMP_V; me.coyote = 0; me.buffer = 0; me.ground = false; sfx?.play("rail", 500); }
    me.vy -= G * (me.vy > 0 && !jumpHeld() ? 2.1 : 1) * dt; me.vy = Math.max(me.vy, -28); // let go early for a short hop
    const wasGround = me.ground;
    moveX(me.vx * dt); moveY(me.vy * dt);
    if (!wasGround && me.ground) me.land = 0.15;
    if (me.y < -9) fell();
    me.invuln -= dt; me.hurtT -= dt; me.land -= dt;
    // springs, gems, bombs, skeletons
    for (const s of L.springs) if (me.vy <= 0 && Math.abs(me.x - s.x) < 0.95 && me.y < 1.05 && me.y > 0.3) { me.vy = SPRING_V; me.y = 1.05; s.squash = 0.25; sfx?.play("turn"); }
    for (const g of L.gems) if (!g.taken && Math.abs(me.x - g.x) < 0.75 && g.y > me.y - 0.4 && g.y < me.y + PH + 0.3) { g.taken = true; me.gems++; sfx?.play("chip"); }
    for (const b of L.bombs) if (Math.abs(me.x - b.x) < 0.7 && me.y < 1) hurt(me.x < b.x ? -1 : 1);
    for (const e of L.enemies) {
      if (!e.alive) continue;
      e.x += e.dir * e.speed * dt; if (e.x < e.x0) { e.x = e.x0; e.dir = 1; } if (e.x > e.x1) { e.x = e.x1; e.dir = -1; }
      if (Math.abs(me.x - e.x) < 0.8 && me.y < e.y + 1.7 && me.y + PH > e.y) {
        if (me.vy < 0 && me.y > e.y + 0.9) { e.alive = false; e.dieT = 1.2; me.vy = 10; me.stomps++; sfx?.play("pocket"); } // stomped
        else hurt(me.x < e.x ? -1 : 1);
      }
    }
    if (me.x >= L.flagX - 0.4 && !me.done) finish(t);
  }

  // ---- drawing ----
  function size() { const w = canvas.clientWidth || 800, hh = canvas.clientHeight || 450; renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(size); ro.observe(canvas); size();
  const ghosts = new Map(); let camX = 1, camY = 2, last = performance.now(), raf = 0, gone = 0;
  function drawPick(show) {
    if (!show) { if (pick.childElementCount) pick.replaceChildren(); return; }
    if (pick.dataset.on === chosen && pick.childElementCount) return; pick.dataset.on = chosen;
    pick.replaceChildren(h("b", { text: "Pick your hero" }), ...HEROES.map(n => { const b = h("button", { class: "rr-hero" + (n === chosen ? " on" : ""), type: "button", text: n.replace("_", " ") }); b.addEventListener("click", e => { e.stopPropagation(); chosen = n; try { localStorage.setItem("rr-hero", n); } catch { /* fine */ } loadHero(n); drawPick(true); }); return b; }));
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) { if (++gone > 30) api.destroy(); return; } gone = 0;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    const rc = getRace(); if (!rc) return;
    const t = (clock() - rc.startAt) / 1000;
    drawPick(t < 0);
    if (t < 0) { big.textContent = String(Math.ceil(-t)); big.className = "rr-big count"; hint.textContent = "← → move · Space jump (hold for higher) · Shift run · stomp skeletons, bump ? blocks"; }
    else if (!me.started) { me.started = true; big.textContent = "GO!"; big.className = "rr-big go"; hint.textContent = ""; setTimeout(() => { if (!me.done && !me.out) big.textContent = ""; }, 900); }
    if (me.started && !me.done && !me.out && kit) {
      // a fixed small step keeps the jumping the same on every screen
      let left = dt; while (left > 0) { const d = Math.min(1 / 120, left); step(d, t); left -= d; }
      if (now - me.lastReport > 220) { me.lastReport = now; report({ type: "run", x: me.x, y: me.y, gems: me.gems, stomps: me.stomps, hearts: me.hearts }); }
    }
    if (me.done) { big.className = "rr-big go"; big.textContent = `Flag! ${me.finishT.toFixed(1)}s`; hint.textContent = rc.players.some(p => !p.done && !p.out && !p.me) ? "Waiting for the others…" : ""; }
    if (me.out) { big.className = "rr-big dead"; big.textContent = `Out of hearts at ${Math.floor(me.x)} m`; hint.textContent = rc.players.some(p => !p.done && !p.out && !p.me) ? "Watching the others finish…" : ""; }
    // the hero
    if (hero) {
      hero.obj.position.set(me.x, me.y, 0); hero.obj.rotation.y = me.face > 0 ? Math.PI / 2 : -Math.PI / 2;
      hero.obj.visible = !(me.invuln > 0 && Math.floor(now / 90) % 2 && !me.out);
      if (me.out) play(hero, "Death_A", 0.1, true);
      else if (me.done) play(hero, "Cheering", 0.2);
      else if (me.hurtT > 0) play(hero, "Hit_A", 0.05, true);
      else if (!me.ground) play(hero, "Jump_Idle", 0.1);
      else if (me.land > 0) play(hero, "Jump_Land", 0.05, true, 1.6);
      else if (Math.abs(me.vx) > 0.6) play(hero, "Running_A", 0.15, false, Math.max(0.7, Math.abs(me.vx) / 7.5));
      else play(hero, "Idle_A", 0.2);
      hero.mixer.update(dt);
    }
    // the world moving: blocks bounce when hit, gems spin, springs squash, bombs fizz, skeletons walk and crumble
    for (const lb of live.blocks) { if (lb.b.bump > 0) lb.b.bump -= dt; lb.o.position.y = lb.b.y + Math.max(0, Math.sin((lb.b.bump / 0.2) * Math.PI)) * 0.25; }
    for (const lg of live.gems) { lg.o.visible = !lg.g.taken; lg.o.rotation.y += dt * 2.5; }
    for (const ls of live.springs) { ls.s.squash = Math.max(0, ls.s.squash - dt); ls.o.scale.y = 1 - Math.sin((ls.s.squash / 0.25) * Math.PI) * 0.4; }
    for (const lb of live.bombs) lb.o.position.y = 0.4 + Math.sin(now / 220 + lb.b.x) * 0.06;
    for (const le of live.enemies) {
      const e = le.e; le.c.obj.position.set(e.x, e.y, 0); le.c.obj.rotation.y = e.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      if (!e.alive) { e.dieT -= dt; play(le.c, "Death_A", 0.05, true, 1.5); if (e.dieT <= 0) le.c.obj.visible = false; }
      le.c.mixer.update(dt);
    }
    for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t -= dt; p.o.position.y += dt * 4; p.o.rotation.y += dt * 10; if (p.t <= 0) { world.remove(p.o); pops.splice(i, 1); } }
    // the other players, as see-through ghosts where they last said they were
    if (clips) for (const p of rc.players) {
      if (p.me || p.bot) continue;
      let g = ghosts.get(p.id);
      if (!g) { g = { c: null, x: p.x, y: p.y, f: 1 }; ghosts.set(p.id, g); glb("Knight").then(gl => { if (!destroyed) { g.c = character(gl, true); world.add(g.c.obj); } }).catch(() => {}); }
      if (!g?.c) continue;
      const nx = g.x + (p.x - g.x) * Math.min(1, dt * 6); if (Math.abs(nx - g.x) > 0.01) g.f = Math.sign(nx - g.x); const moving = Math.abs(p.x - g.x) > 0.3;
      g.x = nx; g.y += (p.y - g.y) * Math.min(1, dt * 6);
      g.c.obj.position.set(g.x, g.y, -1); g.c.obj.rotation.y = g.f > 0 ? Math.PI / 2 : -Math.PI / 2; g.c.obj.visible = !p.out;
      play(g.c, p.done ? "Cheering" : g.y > 0.3 && Math.abs(p.y - g.y) > 0.1 ? "Jump_Idle" : moving ? "Running_A" : "Idle_A"); g.c.mixer.update(dt);
    }
    // the camera: a little ahead of you, easing after you
    camX += (me.x + me.face * 2.5 - camX) * Math.min(1, dt * 4); camY += (Math.max(1.5, me.y * 0.7 + 1.5) - camY) * Math.min(1, dt * 3);
    camera.position.set(camX, camY + 2.4, 16); camera.lookAt(camX, camY + 0.6, 0);
    sun.at(camX, 2, -4); motes.step(now / 1000 % 1000, camera, canvas.height);
    hearts.textContent = "❤".repeat(Math.max(0, me.hearts)) + "♡".repeat(Math.max(0, HEARTS - me.hearts)); gemsEl.textContent = `◆ ${me.gems}`;
    timeEl.textContent = t > 0 ? `${Math.floor(Math.min(me.done ? me.finishT : t, 999))}s · ${Math.max(0, Math.floor((L.flagX - me.x)))} m to go` : "";
    paintRace(rc);
    gfx.draw({ now, focus: 16.2 });
  }
  raf = requestAnimationFrame(frame);

  // the race strip: how far along everyone is
  let raceKey = "";
  function paintRace(r) {
    const key = r.players.map(p => `${p.id}:${Math.round(((p.me ? me.x : p.best) / L.flagX) * 100)}:${p.done}:${p.out}`).join("|");
    if (key === raceKey) return; raceKey = key;
    race.replaceChildren(...r.players.map(p => { const d = p.me ? me.x : p.best, row = h("div", { class: "rr-lane" + (p.me ? " me" : "") + (p.out && !p.me ? " out" : "") }, h("span", { class: "rr-name", text: (p.done ? "🏁 " : "") + p.name }), h("div", { class: "rr-track" }, h("i", {})), h("span", { class: "rr-m", text: p.done ? `${p.time.toFixed(1)}s` : `${Math.floor(Math.max(0, d))} m` })); row.querySelector("i").style.setProperty("width", `${Math.max(2, Math.min(100, (d / L.flagX) * 100))}%`); return row; }));
  }

  const api = { destroy() { destroyed = true; cancelAnimationFrame(raf); ro.disconnect(); menu.done(); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); gfx.destroy(); renderer.dispose(); host.replaceChildren(); api.destroyed = true; } };
  return api;
}
