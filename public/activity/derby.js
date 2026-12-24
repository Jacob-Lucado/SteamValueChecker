// Desk Derby: pull back the slingshot, let go, and steer a very small kart down a very big desk.
// The runs happen here; the server keeps the garage and pays out what each run earned.
import * as T from "./three-0.187-full.js";
import { useMenu, settings } from "./gamemenu.js";
import * as art from "./derbyart.js";
import { makeCourse, buildWorld, labelSprite, LOOK } from "./derbyworld.js";

const PAINT = ["#ff5a3c", "#2f7dff", "#25b36b", "#ffc928", "#b14cff", "#ff4fa3", "#22c9d6", "#f4f6fb"];
const DRIVER = { nib: ["Nib", "A hamster with a headset"], moss: ["Moss", "A frog who never brakes"], bolt: ["Bolt", "A robot, slightly loose"], quill: ["Quill", "A penguin in a hurry"] };
const SLINGS = ["Pencils", "Markers", "Joysticks", "Neon tubes", "Rocket pods"], KARTS = ["Soapbox", "Buggy", "Street racer", "Monster", "Comet"];
const tier = l => Math.min(4, Math.floor(l / 5));
const SITE = "https://steamvaluechecker.com";
const PUSH = [
  { t: "Game night in your own server?", d: "Add Steam Value Checker to your Discord. This arcade comes with it.", b: "Add the bot", u: () => `${SITE}/invite?src=derby` },
  { t: "Having fun?", d: "A vote on Top.gg helps other people find the bot.", b: "Vote", u: c => `https://top.gg/bot/${c}/vote` },
  { t: "Jacob made this one", d: "He posts what's coming next on X.", b: "Follow on X", u: () => "https://x.com/intent/follow?screen_name=twit_user69" },
  { t: "Seen Game Junkies yet?", d: "A page for your games and trophies that fills itself in.", b: "Take a look", u: () => `${SITE}/junkies` },
  { t: "Play from your phone", d: "There's an Android app for deals, squads and radio.", b: "Get the app", u: () => `${SITE}/android` }
];
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const n = v => Math.round(v).toLocaleString("en-US");
// ---- the kart, its driver and the slingshot ----
const FIT = [ // seat height and place, wheel size, how far out, front and back axle
  { y: 0.53, z: 0.3, w: 0.36, x: 0.84, f: -0.8, b: 0.8 }, { y: 0.47, z: 0.24, w: 0.41, x: 0.86, f: -0.8, b: 0.8 }, { y: 0.45, z: 0.24, w: 0.4, x: 0.9, f: -1, b: 0.92, bw: 0.46 }, { y: 0.97, z: 0.3, w: 0.66, x: 1.02, f: -0.8, b: 0.8 }, { y: 0.49, z: 0.28, w: 0 }
];
// the kart points down -z
function makeKart(t, paint, who, plain = false) {
  const g = new T.Group(), body = new T.Group(), f = FIT[t], pm = art.paintMat(PAINT[paint] ?? PAINT[0]); g.add(body); if (plain) pm.clearcoat = 0;
  const part = (id, to, mat = pm) => { const m = new T.Mesh(art.geo(id), mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  part("kart" + t, body); const ant = new T.Group(); ant.position.set(0.5, [0.62, 0.55, 0.6, 1.2, 0.75][t], [0.95, 1.0, 0.7, 1.2, 0.8][t]); part("antenna", ant); body.add(ant);
  const d = new T.Group(); d.position.set(0, f.y, f.z); d.scale.setScalar(1.12); body.add(d); part(who + "_body", d); const head = new T.Group(); head.position.set(0, 0.7, 0.02); part(who + "_head", head); if (who === "nib" && !plain) head.add(art.fur("nib_fur")); d.add(head);
  const wheels = [];
  if (f.w) for (const [x, z, r] of [[-f.x, f.f, f.w], [f.x, f.f, f.w], [-f.x, f.b, f.bw ?? f.w], [f.x, f.b, f.bw ?? f.w]]) { const w = new T.Group(), sp = new T.Group(); part("wheel" + t, sp); sp.scale.setScalar(r); w.position.set(x, r, z); w.add(sp); g.add(w); wheels.push({ w, sp, r, front: z < 0 }); }
  return { g, body, head, ant, wheels, d, hover: t === 4, top: f.y, drop() { pm.dispose(); g.traverse(o => { if (o.isInstancedMesh) { o.material.dispose(); o.dispose(); } }); } };
}
function makeSling(t) {
  const g = new T.Group();
  for (const x of [-2.5, 2.5]) { const m = new T.Mesh(art.geo("sling" + t), art.toy()); m.position.x = x; m.rotation.y = x < 0 ? 0.35 : -0.35; m.castShadow = m.receiveShadow = true; g.add(m); const gl = art.geo("sling" + t, 1); if (gl) { const q = new T.Mesh(gl, art.glass()); q.position.x = x; q.renderOrder = 2; g.add(q); } }
  return g;
}

export function mountDerby(host, { h, sfx, clock, getGame, report }) {
  const G0 = getGame(), client = document.body.dataset.client || "";
  const ic = (k, cls = "") => { const f = { sling: () => "sling" + tier(sv.sling), kart: () => `kart${tier(sv.kart)}p${sv.paint}`, income: () => "coins" }[k]?.() ?? k; return h("img", { class: "dd-ic " + cls, src: `./art/derby-${f}.webp`, alt: "", draggable: "false" }); };
  const canvas = document.createElement("canvas"); canvas.className = "rr-canvas";
  const coinsEl = h("b"), gemsEl = h("b"), bank = h("div", { class: "dd-bank" }, h("span", {}, ic("coin"), coinsEl), h("span", {}, ic("gem"), gemsEl));
  const distEl = h("b", { class: "dd-dist" }), pops = h("div", { class: "dd-pops", "aria-live": "polite" });
  const fill = h("i"), dot = h("em"), bestMk = h("u"), bar = h("div", { class: "dd-bar", "aria-hidden": "true" }, fill, bestMk, h("s", { class: "q1" }), h("s", { class: "q2" }), h("s", { class: "q3" }), dot);
  const mph = h("b", { text: "0" }), dial = h("div", { class: "dd-dial" }); dial.innerHTML = '<svg viewBox="0 0 100 100"><path d="M22 80A40 40 0 1 1 78 80" pathLength="100"/><path class="on" d="M22 80A40 40 0 1 1 78 80" pathLength="100"/></svg>'; dial.append(mph, h("small", { text: "mph" })); const dialOn = dial.querySelector(".on");
  const fuelBar = h("i"), rocketB = h("button", { class: "dd-rocket", type: "button", "aria-label": "Fire the rocket (Space)" }, ic("rocket"), h("span", { class: "dd-fuel" }, fuelBar));
  const stopB = h("button", { class: "dd-round", type: "button", title: "Stop here and collect (R)", "aria-label": "Stop here and collect", text: "↺" });
  const ring = h("div", { class: "dd-ring" }, h("i"));
  const run = h("div", { class: "dd-run" }, distEl, bar, dial, rocketB, stopB, ring);
  const needle = h("i"), zone = h("em"), pct = h("b", { text: "0%" }), gauge = h("div", { class: "dd-gauge" }, pct, h("div", { class: "dd-meter" }, h("s"), zone, needle), h("small", { text: "Pull back, then let go in the green" }));
  const garage = h("div", { class: "dd-garage" }), card = h("div", { class: "dd-end" }), panel = h("div", { class: "dd-panel" }), race = h("div", { class: "dd-race" });
  const hud = h("div", { class: "dd-hud" }, bank, race, run, gauge, pops, garage, card, panel);
  host.replaceChildren(canvas, hud);

  // ---- the scene ----
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = T.NoToneMapping; renderer.outputColorSpace = T.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(58, 1, 0.2, 900), shot = art.makeCamera(renderer, scene, camera); scene.fog = new T.Fog(0, 1, 2);
  const sun = new T.DirectionalLight(0xffffff, 3), rim = new T.DirectionalLight(0xffffff, 1.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(matchMedia("(pointer: coarse)").matches ? 1536 : 2048); Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 34, bottom: -16, near: 1, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 3;
  scene.add(sun, sun.target, rim, rim.target);
  const pmrem = new T.PMREMGenerator(renderer); let envs = {};
  const loading = h("div", { class: "dd-load" }, h("b", { text: "Desk Derby" }), h("span", {}, h("i"))); hud.append(loading); const loadBar = loading.querySelector("i");
  let course = null, world = null, wi = -1, kart = null, kartKey = "", sling = null, slingKey = -1;
  // the band: one stretchy ribbon through whatever points it's given
  const BN = 40, BR = 8, bandG = new T.BufferGeometry(), bandP = new Float32Array(BN * BR * 3), bandNo = new Float32Array(BN * BR * 3), bandM = art.plain(new T.MeshPhysicalMaterial({ color: 0xe23b4e, roughness: 0.45, sheen: 1, sheenRoughness: 0.4 }), "band"), bandI = []; for (let i = 0; i < BN - 1; i++) for (let j = 0; j < BR; j++) { const a = i * BR + j, b = i * BR + (j + 1) % BR; bandI.push(a, b, a + BR, b, b + BR, a + BR); }
  bandG.setAttribute("position", new T.BufferAttribute(bandP, 3)); bandG.setAttribute("normal", new T.BufferAttribute(bandNo, 3)); bandG.setIndex(bandI); const band = new T.Mesh(bandG, bandM); band.castShadow = true; band.frustumCulled = false; scene.add(band); let pouch = null;
  function stretch(pts, thin) { const c = new T.CatmullRomCurve3(pts, false, "centripetal", 0.4), p = new T.Vector3(), u = new T.Vector3(), up = new T.Vector3(0, 1, 0), sd = new T.Vector3(); for (let i = 0; i < BN; i++) { const t = i / (BN - 1); c.getPoint(t, p); c.getTangent(t, u); sd.crossVectors(u, up).normalize(); const w = new T.Vector3().crossVectors(sd, u); for (let j = 0; j < BR; j++) { const a = j / BR * 6.2832, k = (i * BR + j) * 3, x = Math.cos(a), y = Math.sin(a), nx = sd.x * x + w.x * y, ny = sd.y * x + w.y * y, nz = sd.z * x + w.z * y; bandP[k] = p.x + nx * 0.055 * thin + w.x * y * 0.07; bandP[k + 1] = p.y + ny * 0.055 * thin + w.y * y * 0.07; bandP[k + 2] = p.z + nz * 0.055 * thin + w.z * y * 0.07; bandNo[k] = nx; bandNo[k + 1] = ny; bandNo[k + 2] = nz; } } bandG.attributes.position.needsUpdate = bandG.attributes.normal.needsUpdate = true; }
  // bits: chips of whatever you just drove through, sparks and confetti
  const BITS = 240, B = Array.from({ length: BITS }, () => ({ life: 0 })), dm = new T.Object3D(), dc = new T.Color(); let bits = null, bi = 0;
  function makeBits() { bits = new T.InstancedMesh(art.geo("shard"), art.toy(), BITS); bits.frustumCulled = false; bits.castShadow = true; scene.add(bits); for (let i = 0; i < BITS; i++) { bits.setColorAt(i, dc.set("#fff")); bits.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0)); } }
  function spray(x, y, z, count, colors, { up = 5, out = 4, size = 0.25, life = 1, fz = 0, grav = 14, hot = 1 } = {}) { for (let i = 0; i < count; i++) { const b = B[bi]; Object.assign(b, { x, y, z, vx: (Math.random() - 0.5) * out * 2, vy: Math.random() * up, vz: fz + (Math.random() - 0.5) * out * 2, life: life * (0.6 + Math.random() * 0.6), max: life, size: size * (0.6 + Math.random() * 0.8), spin: Math.random() * 9, grav, grow: 0 }); bits.setColorAt(bi, dc.set(colors[Math.floor(Math.random() * colors.length)]).multiplyScalar(hot)); bi = (bi + 1) % BITS; } bits.instanceColor.needsUpdate = true; }
  // soft puffs that always face you: dust from the wheels, smoke and flame from the rocket
  const PUFF = 150, pu = Array.from({ length: PUFF }, () => ({ life: 0 })), pg = new T.InstancedBufferGeometry(), po = new Float32Array(PUFF * 4), pc = new Float32Array(PUFF * 4); let pi = 0; { const q = new T.PlaneGeometry(1, 1); pg.setAttribute("position", q.attributes.position); pg.setAttribute("uv", q.attributes.uv); pg.setIndex(q.index); } pg.setAttribute("o", new T.InstancedBufferAttribute(po, 4)); pg.setAttribute("c", new T.InstancedBufferAttribute(pc, 4)); pg.instanceCount = PUFF;
  const puffs = new T.Mesh(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: "attribute vec4 o; attribute vec4 c; varying vec4 k; varying vec2 v; varying float sd; void main(){ k = c; v = uv; sd = float(gl_InstanceID); vec4 p = viewMatrix * vec4(o.xyz, 1.); float a = sd * 1.7; p.xy += mat2(cos(a), -sin(a), sin(a), cos(a)) * position.xy * o.w; gl_Position = projectionMatrix * p; }",
    fragmentShader: "varying vec4 k; varying vec2 v; varying float sd; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); } void main(){ vec2 q = v - .5; float r = length(q) * 2., w = n(v * 3. + sd) * .6 + n(v * 7. + sd) * .4; float a = smoothstep(1., .15, r + w * .55) * k.a; if (a < .004) discard; gl_FragColor = vec4(k.rgb * (.75 + .5 * w), a); }" })); puffs.frustumCulled = false; puffs.renderOrder = 3; scene.add(puffs);
  function puff(x, y, z, color, { size = 0.6, life = 0.7, a = 0.35, vy = 0.8, vz = 0, grow = 2.4, hot = 1, wide = 0.5 } = {}) { const p = pu[pi]; dc.set(color).multiplyScalar(hot); Object.assign(p, { x, y, z, vx: (Math.random() - 0.5) * wide * 2, vy, vz, life, max: life, size: size * (0.7 + Math.random() * 0.6), a, grow, r: dc.r, g: dc.g, b: dc.b }); pi = (pi + 1) % PUFF; }
  function movePuffs(dt) { for (let i = 0; i < PUFF; i++) { const p = pu[i]; if (p.life <= 0) { pc[i * 4 + 3] = 0; po[i * 4 + 3] = 0; continue; } p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = Math.max(0, p.life / p.max); po.set([p.x, p.y, p.z, p.size * (1 + (1 - k) * p.grow)], i * 4); pc.set([p.r, p.g, p.b, p.a * k * Math.min(1, (1 - k) * 8 + 0.2)], i * 4); } pg.attributes.o.needsUpdate = pg.attributes.c.needsUpdate = true; }
  function moveBits(dt) { movePuffs(dt); for (let i = 0; i < BITS; i++) { const b = B[i]; if (b.life <= 0) { if (b.on) { b.on = false; dm.scale.setScalar(0); dm.updateMatrix(); bits.setMatrixAt(i, dm.matrix); } continue; } b.on = true; b.life -= dt; b.vy -= b.grav * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const fl = course.H(-b.z, b.x); if (b.y < fl) { b.y = fl; b.vy *= -0.35; b.vx *= 0.7; b.vz *= 0.7; } dm.position.set(b.x, b.y, b.z); dm.rotation.set(b.life * b.spin, b.life * b.spin * 0.7, 0); dm.scale.setScalar(Math.max(0, b.life > 0 ? b.size * Math.min(1, b.life / b.max * 2) * (1 + b.grow * (1 - b.life / b.max)) : 0)); dm.updateMatrix(); bits.setMatrixAt(i, dm.matrix); } bits.instanceMatrix.needsUpdate = true; }
  // tyre marks: a ring of short strips
  const MARK = 220, mg = new T.BufferGeometry(), mp = new Float32Array(MARK * 18); mg.setAttribute("position", new T.BufferAttribute(mp, 3)); const markMesh = new T.Mesh(mg, new T.MeshBasicMaterial({ color: 0x20140c, transparent: true, opacity: 0.28, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })); markMesh.frustumCulled = false; scene.add(markMesh); let mi = 0, lastMark = null; markMesh.material = art.plain(new T.MeshStandardMaterial({ color: 0x060507, roughness: 0.95, envMapIntensity: 0.2, transparent: true, opacity: 0.4, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }), "mark"); mg.setAttribute("normal", new T.BufferAttribute(new Float32Array(MARK * 18).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  function mark() { const s = K.s, x = K.x; if (!K.ground || kart.hover) { lastMark = null; return; } if (lastMark && s - lastMark.s < 0.7) return; if (lastMark) for (const d of [-0.8, 0.8]) { const q = [[lastMark.x + d - 0.14, lastMark.s], [lastMark.x + d + 0.14, lastMark.s], [x + d + 0.14, s], [x + d - 0.14, s]].map(([a, b]) => [a, course.ground(b, a) + 0.04, -b]); mp.set([...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]], mi * 18); mi = (mi + 1) % MARK; } mg.attributes.position.needsUpdate = true; lastMark = { s, x }; }
  // where you got to last time, and where everyone else did
  let myFlag = null; const bestLine = new T.Mesh(new T.PlaneGeometry(11.2, 0.28).rotateX(-Math.PI / 2), art.plain(new T.MeshStandardMaterial({ color: 0, emissive: 0xffc61a, emissiveIntensity: 2.6, polygonOffset: true, polygonOffsetFactor: -4 }), "best")); bestLine.visible = false; scene.add(bestLine);
  const others = new Map();

  // ---- the kart's state ----
  const K = { s: 0, x: 0, y: 0, v: 0, vy: 0, yaw: 0, ground: true, steer: 0, fuel: 0, air: 0, spin: 0, wob: 0 };
  let mode = "garage", R = null, pull = 0, aim = 0, needleT = 0, shake = 0, modeAt = performance.now(), sv = null, you = null, sig = "", gone = 0, slow = 0, shownRun = 0, tuck = 0;
  let quiet = store.get("dd-quiet") === "1", pushI = Number(store.get("dd-push")) || 0, sincePush = 0;
  const say = move => report(move).then(v => { const t = v?.turn; if (t?.kind === "derby") sync(t); return t; }).catch(e => { pop(e.message, "bad"); return null; });
  function pop(text, cls = "") { const p = h("div", { class: "dd-pop " + cls, text }); pops.append(p); while (pops.childElementCount > 4) pops.firstChild.remove(); setTimeout(() => p.remove(), 1300); }

  let busy = 0, ready = false, coming = -1;
  /** loads whatever a world needs, then swaps it in */
  async function setWorld(i, then) {
    if (coming === i) return; coming = i; const me = ++busy, L = LOOK[i]; loading.classList.add("on"); let got = 0; const jobs = [art.loadSet("core"), art.loadMaterials(), art.loadSet(L.set), art.loadRoom(i), art.loadGround(i)].map(p => p.then(x => { got++; if (me === busy) loadBar.style.width = `${got * 20}%`; return x; }));
    let res; try { res = await Promise.all(jobs); } catch (e) { if (me === busy) { coming = -1; loading.classList.remove("on"); pop("That didn't load. Try again.", "bad"); } console.error("[derby]", e); return; } if (me !== busy || dead) return;
    const room = res[3], ground = res[4]; if (!bits) { makeBits(); myFlag = new T.Mesh(art.geo("flag"), art.paintMat("#ffc61a")); myFlag.castShadow = true; myFlag.visible = false; scene.add(myFlag); pouch = new T.Mesh(art.geo("pouch"), art.toy()); pouch.castShadow = true; scene.add(pouch); }
    world?.destroy(); wi = i; const w = G0.worlds[i]; course = makeCourse(i, w.len, w.road); world = buildWorld(scene, course, art, ground);
    const env = envs[i] ??= pmrem.fromEquirectangular(room.light).texture; scene.environment = env; scene.environmentIntensity = L.env; art.world.room.value = room.back; art.world.roomK.value = room.k * L.room; back.material.uniforms.k.value = room.k * L.room; back.material.uniforms.t.value = room.back;
    sun.color.set(L.key[0]); sun.intensity = L.key[1]; rim.color.set(L.rim[0]); rim.intensity = L.rim[1]; const g = shot.grade; g.expo.value = L.expo; g.lift.value.fromArray(L.lift); g.gain.value.fromArray(L.gain); g.sat.value = L.sat;
    for (let k = 0; k < 6; k++) world.update(0, 0); // everything needed at the start line, straight away
    outfit(); toStart(); snap = true; ready = true; loading.classList.remove("on"); then?.();
  }
  // the room behind it all, drawn soft
  const back = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww; }", fragmentShader: "varying vec3 d; uniform sampler2D t; uniform float k; void main(){ vec3 n = normalize(d); n.y = max(n.y, .012); vec2 q = vec2(atan(n.z, n.x) * .15915494 + .5, acos(n.y) * .31830989); vec3 c = textureLod(t, q, 1.6).rgb; c *= c; gl_FragColor = vec4(c * c * k, 1.); }" })); back.frustumCulled = false; back.renderOrder = -5; scene.add(back);
  function outfit() {
    if (!bits) return; const k = `${tier(sv.kart)}:${sv.paint}:${sv.driver}`;
    if (k !== kartKey) { if (kart) { scene.remove(kart.g); kart.drop(); } kart = makeKart(tier(sv.kart), sv.paint, sv.driver); scene.add(kart.g); kartKey = k; }
    if (tier(sv.sling) !== slingKey) { if (sling) scene.remove(sling); slingKey = tier(sv.sling); sling = makeSling(slingKey); scene.add(sling); bandM.color.set(["#c81e32", "#2f6bff", "#ffc61a", "#19e0d0", "#ff5a2f"][slingKey]); }
  }
  function toStart() { Object.assign(K, { s: 0, x: 0, v: 0, vy: 0, yaw: 0, steer: 0, ground: true, air: 0, spin: 0, wob: 0, fuel: sv.rocket ? 0.5 + sv.rocket * 0.35 : 0 }); K.y = course.ground(0, 0); pull = aim = needleT = 0; world.reset(); lastMark = null; mp.fill(0); mg.attributes.position.needsUpdate = true; placeBest(); }
  function placeBest() { const b = sv.best[wi], on = b > 5; myFlag.visible = bestLine.visible = on; if (on) { myFlag.position.set(7.5, course.H(b, 7.5), -b); bestLine.position.set(0, course.H(b, 0) + 0.12, -b); } }
  function setMode(m) { mode = m; modeAt = performance.now(); hud.dataset.mode = m; if (m !== "garage") panel.replaceChildren(); }
  function sync(t) {
    if (!t.you) return; you = t.you; sv = you.save;
    if (mode === "garage") { if (wi !== sv.world) setWorld(sv.world); else outfit(); }
    const k = JSON.stringify([sv.coins, sv.gems, sv.sling, sv.kart, sv.income, sv.rocket, sv.magnet, sv.world, sv.open, sv.paint, sv.driver, sv.paint, sv.best, you.missions]);
    if (k !== sig) { sig = k; coinsEl.textContent = n(sv.coins); gemsEl.textContent = n(sv.gems); drawGarage(); if (panel.firstChild) openPanel(panel.dataset.k); }
    if (t.you.last && t.you.last.n !== shownRun && mode === "end") { shownRun = t.you.last.n; drawEnd(t.you.last); }
  }

  // ---- the garage ----
  const can = c => c && (c.coins ? sv.coins >= c.coins : sv.gems >= c.gems);
  const costEl = c => (c ? h("span", { class: "dd-cost" }, ic(c.coins ? "coin" : "gem"), n(c.coins ?? c.gems)) : h("span", { class: "dd-cost", text: "Maxed" }));
  let buying = false;
  async function buy(what) {
    const c = you.cost[what]; if (!can(c)) { sfx?.sample("synth_error", { vol: 0.35 }); pop(c?.gems ? "Not enough gems yet" : "Not enough coins yet", "bad"); return; }
    if (buying) return; buying = true; const was = { s: tier(sv.sling), k: tier(sv.kart) }; if (c.coins) coinsEl.textContent = n(sv.coins - c.coins); else gemsEl.textContent = n(sv.gems - c.gems); garage.querySelector(".dd-up." + what)?.classList.add("bought");
    sfx?.sample("item_equip", { vol: 0.7 }); spray(0, K.y + 1.4, 0, 18, ["#ffb400", "#ffffff", "#4dd8ff"], { up: 7, out: 3, size: 0.14, life: 0.7, hot: 3 }); tuck = 1;
    const t = await say({ type: "dd-buy", what }); buying = false; if (!t) { sig = ""; const g = getGame(); if (g) sync(g); return; }
    if (tier(sv.sling) > was.s) { pop(`New slingshot: ${SLINGS[tier(sv.sling)]}`, "big"); sfx?.sample("vibraphone_level_complete", { vol: 0.6 }); }
    if (tier(sv.kart) > was.k) { pop(`New kart: ${KARTS[tier(sv.kart)]}`, "big"); sfx?.sample("vibraphone_level_complete", { vol: 0.6 }); }
  }
  function upCard(k, name, lvl, sub) {
    const c = you.cost[k], ok = can(c);
    return h("button", { class: `dd-up ${k}${ok ? "" : " no"}`, type: "button", disabled: !c, "aria-label": `${name}, level ${lvl + 1}. ${c ? `Upgrade for ${c.coins ?? c.gems} ${c.coins ? "coins" : "gems"}` : "Maxed"}`, onclick: () => buy(k) },
      h("b", { text: name }), ic(k, "pic"), h("small", { text: sub }), h("span", { class: "dd-seg" }, ...[0, 1, 2, 3, 4].map(i => h("i", { class: i < (lvl % 5) || lvl >= 25 ? "on" : "" }))), costEl(c));
  }
  function drawGarage() {
    const W = getGame()?.worlds ?? G0.worlds, w = W[sv.world], go = d => { const to = sv.world + d; if (to >= 0 && to < sv.open) { sfx?.play("card"); say({ type: "dd-set", what: "world", to }); } };
    const left = you.missions.filter(m => !m.done).length;
    garage.replaceChildren(
      h("div", { class: "dd-world" }, h("button", { type: "button", "aria-label": "Previous world", disabled: sv.world === 0, text: "‹", onclick: () => go(-1) }), h("div", {}, h("b", { text: w.name }), h("small", { text: sv.best[sv.world] ? `Best ${n(sv.best[sv.world])} of ${n(w.len)} m` : `${n(w.len)} m to the finish` })), h("button", { type: "button", "aria-label": "Next world", disabled: sv.world + 1 >= sv.open, text: "›", onclick: () => go(1) })),
      h("div", { class: "dd-side" }, h("button", { type: "button", onclick: () => openPanel("missions") }, "Missions", left ? h("i", { text: String(left) }) : null), h("button", { type: "button", onclick: () => openPanel("drivers") }, "Garage"), h("button", { type: "button", onclick: () => openPanel("extras") }, "Extras", can(you.cost.rocket) || can(you.cost.magnet) ? h("i", { text: "!" }) : null)),
      h("p", { class: "dd-tap", text: "Drag back anywhere to launch" }),
      h("div", { class: "dd-ups" }, upCard("sling", "Slingshot", sv.sling, SLINGS[tier(sv.sling)]), upCard("kart", "Kart", sv.kart, KARTS[tier(sv.kart)]), upCard("income", "Income", sv.income, `×${(1 + sv.income * 0.15).toFixed(2)}`)));
  }
  function openPanel(k) {
    panel.dataset.k = k; const close = h("button", { class: "dd-x", type: "button", "aria-label": "Close", text: "×", onclick: () => panel.replaceChildren() });
    const body = k === "missions" ? [h("h3", { text: "Today's missions" }), ...you.missions.map(m => h("div", { class: "dd-mis" + (m.done ? " done" : "") }, h("span", { text: m.text }), h("span", { class: "dd-cost" }, ic("gem"), String(m.gems)), h("div", { class: "dd-line" }, h("i", { style: { width: `${m.have / m.goal * 100}%` } })), h("small", { text: m.done ? "Done" : `${n(m.have)} of ${n(m.goal)}` }))), h("p", { text: "New ones every day." })]
      : k === "drivers" ? [h("h3", { text: "Driver" }), h("div", { class: "dd-drv" }, ...Object.entries(DRIVER).map(([id, [name, d]]) => { const own = sv.drivers.includes(id), on = sv.driver === id; return h("button", { type: "button", class: on ? "on" : "", "aria-pressed": String(on), onclick: () => (own ? say({ type: "dd-set", what: id }) : buy(id)) }, h("img", { src: `./art/derby-${id}.webp`, alt: "" }), h("b", { text: name }), h("small", { text: d }), own ? h("span", { text: on ? "Driving" : "Pick" }) : costEl(you.cost[id])); })),
        h("h3", { text: "Paint" }), h("div", { class: "dd-paint" }, ...PAINT.map((c, i) => h("button", { type: "button", class: sv.paint === i ? "on" : "", "aria-label": `Paint ${i + 1}`, "aria-pressed": String(sv.paint === i), style: { background: c }, onclick: () => say({ type: "dd-set", what: "paint", to: i }) })))]
      : [h("h3", { text: "Extras" }), ...[["rocket", "Rocket", sv.rocket ? `Level ${sv.rocket} of 5. Hold Space or the button to burn it.` : "A burst of speed you save for the right moment.", 5], ["magnet", "Magnet", sv.magnet ? `Level ${sv.magnet} of 3. Pulls coins in from farther away.` : "Pulls coins toward your kart.", 3]].map(([id, name, d]) => { const c = you.cost[id]; return h("div", { class: "dd-ext" }, ic(id, "pic"), h("div", {}, h("b", { text: name }), h("small", { text: d })), h("button", { type: "button", class: can(c) ? "" : "no", disabled: !c, onclick: () => buy(id) }, costEl(c))); }),
        h("p", { text: "Gems come from missions, the blue gates and finish lines." }), h("label", { class: "dd-check" }, h("input", { type: "checkbox", checked: !quiet, onchange: e => { quiet = !e.target.checked; store.set("dd-quiet", quiet ? "1" : "0"); } }), " Show a suggestion now and then")];
    panel.replaceChildren(h("div", { class: "dd-sheet", role: "dialog", "aria-label": k }, close, ...body));
  }
  panel.addEventListener("pointerdown", e => { if (e.target === panel) panel.replaceChildren(); });

  // ---- after a run ----
  function nudge() {
    if (quiet || ++sincePush < 3) return null; sincePush = 0; const p = PUSH[pushI % PUSH.length]; pushI++; store.set("dd-push", String(pushI % PUSH.length));
    const el = h("div", { class: "dd-push" }, h("div", {}, h("b", { text: p.t }), h("small", { text: p.d })), h("button", { type: "button", text: p.b, onclick: () => { const u = p.u(client); if (window.__svcOpenLink) window.__svcOpenLink(u); else window.open(u, "_blank", "noopener"); } }), h("button", { class: "dd-x", type: "button", "aria-label": "Hide this", text: "×", onclick: () => { el.remove(); sincePush = -6; } })); return el;
  }
  function drawEnd(r) {
    const total = h("b", { text: "0" }), bits_ = [[r.picked, r.picked === 1 ? "coin picked up" : "coins picked up"], [r.smash, "smashed"], [r.near, r.near === 1 ? "near miss" : "near misses"], [r.air, "s in the air"]].filter(([v]) => v > 0).map(([v, t]) => h("span", {}, h("b", { text: String(v) }), " " + t));
    card.replaceChildren(h("div", { class: "dd-card" }, h("h2", { text: r.finished ? "You made it!" : r.record ? "New best!" : "Nice run" }), h("div", { class: "dd-far", text: `${n(r.dist)} m` }), bits_.length ? h("div", { class: "dd-bits" }, ...bits_) : null, ...r.notes.map(t => h("p", { class: "dd-note", text: t })),
      h("div", { class: "dd-won" }, ic("coin"), total, r.gems ? ic("gem") : null, r.gems ? h("b", { text: `+${r.gems}` }) : null), h("button", { class: "dd-go", type: "button", text: "Continue", onclick: next }), nudge()));
    const t0 = performance.now(); (function up() { if (!total.isConnected) return; const k = Math.min(1, (performance.now() - t0) / 700); total.textContent = `+${n(r.coins * (1 - (1 - k) ** 3))}`; if (k < 1) requestAnimationFrame(up); })();
    sfx?.sample(r.record || r.finished ? "vibraphone_level_complete" : "coin_collect", { vol: 0.7 });
    if (r.record || r.finished) for (let i = 0; i < 3; i++) spray(K.x + (i - 1) * 2, K.y + 3, -K.s, 26, ["#ff4fa3", "#4dd8ff", "#ffd23f", "#3ddc97", "#b14cff"], { up: 11, out: 5, size: 0.24, life: 2, grav: 9 });
  }
  function next() { if (mode !== "end" || !card.firstChild) return; card.replaceChildren(); setMode("garage"); drawGarage(); if (wi !== sv.world) setWorld(sv.world); else { outfit(); toStart(); snap = true; } }

  // ---- a run ----
  function launch() {
    const full = pull >= 0.98, off = Math.abs(needlePos() - 0.5), perfect = full && off < 0.11, power = pull * (perfect ? 1.12 : full ? 1 - off * 0.16 : 0.92);
    K.v = Math.max(6, (20 + sv.sling * 1.7) * power); K.yaw = -aim * 0.5; K.s = -pull * 4.2; K.x = aim * 1.4; R = { coins: 0, smash: 0, near: 0, air: 0, t: 0, live: 0, q: 0, pads: new Set() }; slow = 0;
    setMode("run"); sfx?.sample("elastic_twang", { vol: 0.9, rate: 0.9 + pull * 0.3 }); sfx?.sample("whoosh_1", { vol: 0.6 }); say({ type: "dd-launch", perfect });
    if (perfect) { pop("Perfect launch!", "big"); shake = 0.5; spray(0, K.y + 1, 2, 24, ["#ffd23f", "#ffffff"], { up: 6, out: 5, size: 0.18, life: 0.7 }); }
  }
  function finish() {
    if (mode !== "run") return; const r = { type: "dd-end", dist: Math.max(0, Math.min(K.s, course.road + 60)), coins: R.coins, smash: R.smash, near: R.near, air: R.air }; setMode("end"); card.replaceChildren(); steerBy = 0; rocketOn = false;
    setTimeout(async () => { let t = null; for (let i = 0; i < 4 && !t; i++) { t = await say(r); if (!t) await new Promise(z => setTimeout(z, 900)); } if (mode === "end" && !card.firstChild) { const l = you?.last; if (l && l.n !== shownRun) { shownRun = l.n; drawEnd(l); } else drawEnd({ dist: r.dist, coins: 0, gems: 0, picked: R.coins, smash: R.smash, near: R.near, air: Math.round(R.air), notes: ["This run didn't reach the server, so it didn't pay out."] }); } }, 500);
  }
  const needlePos = () => 0.5 + Math.sin(needleT * 3.4) * 0.5;
  function drive(dt) {
    R.t += dt; const s0 = K.s, L = course.L, g0 = course.ground(s0, K.x), drag = 2.6 - sv.kart * 0.05;
    const st = Math.max(-1, Math.min(1, steerBy + (keyR ? 1 : 0) - (keyL ? 1 : 0))); K.steer += (st - K.steer) * Math.min(1, dt * 10);
    const want = -K.steer * Math.min(0.62, 14 / Math.max(14, K.v) * 0.75); K.yaw += (want - K.yaw) * Math.min(1, dt * (K.ground ? L.grip : 1.6));
    if (rocketOn && K.fuel > 0) { K.fuel -= dt; K.v += 22 * dt; const z = -K.s + 1.5; for (let q = 0; q < 2; q++) puff(K.x + (Math.random() - 0.5) * 0.3, K.y + 0.55, z + 0.2, Math.random() < 0.5 ? "#ff7a1f" : "#ffd27a", { size: 0.5, life: 0.22, a: 0.9, vz: 9, vy: 0.4, grow: 0.8, hot: 5, wide: 0.6 }); if (Math.random() < dt * 40) puff(K.x, K.y + 0.6, z + 0.8, "#8a8f9c", { size: 0.8, life: 0.8, a: 0.3, vz: 4, grow: 2.5 }); if (Math.random() < dt * 9) sfx?.sample("fire_lighting", { vol: 0.35, rate: 1.4 }); }
    if (K.ground) K.v -= (drag + K.v * K.v * 0.0006 + Math.max(0, 9 - K.v) * 0.55) * dt; else K.v -= 0.5 * dt;
    K.v = Math.min(96, Math.max(0, K.v)); K.s += K.v * Math.cos(K.yaw) * dt; K.x -= K.v * Math.sin(K.yaw) * dt;
    const sd = Math.max(0, Math.abs(K.x) - 5.5); if (sd && K.ground) K.x -= Math.sign(K.x) * sd * 1.6 * dt; if (Math.abs(K.x) > course.HALF) { K.x = Math.sign(K.x) * course.HALF; K.yaw *= 0.4; K.v *= 1 - dt * 0.8; }
    const g1 = course.ground(K.s, K.x), was = K.ground;
    if (K.ground) K.v = Math.max(0, K.v - Math.max(-12, Math.min(12, (course.H(K.s, K.x) - course.H(s0, K.x)) / Math.max(0.01, K.s - s0) * 13)) * dt * (K.s > s0 ? 1 : 0));
    // the lip of a ramp gives you a little kick, up and forward
    if (K.ground && K.v > 6 && course.rampAt(s0, K.x) > 0 && course.ramps.some(q => s0 <= q.s1 && K.s > q.s1 && Math.abs(K.x - q.x) < q.w / 2)) { K.vy = Math.max(K.vy, 0) + 3.2; K.v += 2; K.ground = false; sfx?.sample("whoosh_1", { vol: 0.5, rate: 1.15 }); for (let q = 0; q < 6; q++) puff(K.x + (Math.random() - 0.5) * 1.6, K.y + 0.1, -K.s + 0.8, L.smoke, { size: 0.6, life: 0.5, a: 0.3 }); }
    const onRamp = K.ground && course.rampAt(K.s, K.x) > 0; if (onRamp && K.v < 15) K.v += 16 * dt; // a slow kart still makes it over
    K.vy -= 17 * dt; K.y += K.vy * dt;
    if (K.y <= g1 + 0.001) { if (!was) { const hit = -K.vy + (g1 - g0) / dt; if (K.air > 0.45) { pop(`${K.air.toFixed(1)}s of air`); sfx?.sample("land_in_dirt", { vol: 0.7 }); shake = Math.min(0.6, hit * 0.03); for (let q = 0; q < 12; q++) puff(K.x + (Math.random() - 0.5) * 2, g1 + 0.2, -K.s + Math.random() * 1.6, L.smoke, { size: 0.9, life: 0.7, a: 0.4, wide: 2.4 }); } R.air += K.air > 0.25 ? K.air : 0; K.air = 0; tuck = 0.7; } K.y = g1; K.vy = Math.min(26, (g1 - g0) / dt); K.ground = true; }
    else if (K.y > g1 + 0.12) { K.ground = false; K.air += dt; } else K.ground = was;
    if (!K.ground && K.air === 0) K.air = dt;
    const pad = K.ground && course.padAt(K.s, K.x); if (pad && !R.pads.has(pad)) { R.pads.add(pad); K.v = Math.max(K.v + Math.max(3, 8 - K.v * 0.12), 13 + sv.kart * 0.1); pop("Boost!", "boost"); sfx?.sample("whoosh_1", { vol: 0.8, rate: 1.3 }); shake = 0.25; }
    touch(s0); if (K.ground && K.v > 9 && Math.random() < dt * (26 + Math.abs(K.steer) * 60)) puff(K.x + (Math.random() < 0.5 ? -0.85 : 0.85), K.y + 0.16, -K.s + 1.1, L.smoke, { size: 0.42, life: 0.55, a: 0.16 + Math.abs(K.steer) * 0.22, vy: 0.5 }); mark();
    if (K.s >= course.len && !R.done) { R.done = true; pop("Finish!", "big"); sfx?.play("win"); }
    if (R.done && course.road === course.len) K.v *= 1 - dt * 1.6;
    slow = K.v < 1.1 && K.ground ? slow + dt : 0; if (slow > 0.35 || K.s > course.road + 45) finish();
    if (R.t - R.live > 0.7 && (getGame()?.players.length ?? 1) > 1) { R.live = R.t; report({ type: "dd-live", dist: Math.max(0, K.s), x: K.x }).catch(() => {}); }
  }
  const dust = () => [course.L.smoke, "#ffffff"];
  function touch(s0) {
    const reach = 1.25 + sv.magnet * 1.5, tough = sv.kart;
    for (const it of course.items) {
      if (it.gone || it.passed) continue; if (it.s > K.s + 8) break; if (it.s < s0 - 6) continue;
      const cs = it.ps ?? it.s, cx = it.px ?? it.x;
      if (it.type === "coin") {
        const at = it.py ?? it.at ?? course.H(it.s, it.x) + it.y, dy = at - (K.y + 0.8), d = Math.hypot(cs - K.s, cx - K.x, dy);
        if (d < 1.5 || (cs >= s0 && cs <= K.s && Math.hypot(cx - K.x, dy) < 1.5)) { it.gone = true; R.coins++; sfx?.sample("coin_collect", { vol: 0.35, rate: 1 + Math.min(0.5, (R.coins % 12) * 0.04) }); spray(cx, at, -cs, 4, ["#ffb400", "#ffe08a"], { up: 3, out: 1.8, size: 0.1, life: 0.35, hot: 5 }); }
        else if (sv.magnet && d < reach + 1.2) { it.ps = cs + (K.s + 0.6 - cs) * 0.22; it.px = cx + (K.x - cx) * 0.22; it.py = at + (K.y + 0.8 - at) * 0.22; }
        continue;
      }
      if (it.type === "gate") { if (K.s >= it.s) { it.passed = it.gone = true; const q = Math.round(it.s / course.len * 4); if (sv.marks[wi] < q) { pop("+1 gem", "gem"); sfx?.sample("gem_collect", { vol: 0.7 }); } else pop(`${q * 25}%`); } continue; }
      if (!it.r) continue; const dx = K.x - it.x, low = K.y < course.H(it.s, it.x) + it.h - 0.15, edge = it.r + 0.75, inS = it.s + it.r * 0.8 >= s0 - 0.6 && it.s - it.r * 0.8 <= K.s + 0.9;
      if (inS && low && Math.abs(dx) < edge) {
        if (it.smash) { it.gone = it.passed = true; R.smash++; K.v *= 0.985; shake = Math.max(shake, 0.16); sfx?.sample(["crunch_quick", "pop_2", "wood_small_drop"][R.smash % 3], { vol: 0.6, rate: 0.95 + Math.random() * 0.2 }); spray(it.x, course.H(it.s, it.x) + 0.8, -it.s, 12, it.colors, { up: 7, out: 4, size: 0.42, life: 1.1, fz: -K.v * 0.5 }); puff(it.x, course.H(it.s, it.x) + 0.7, -it.s, "#ffffff", { size: 1.4, life: 0.35, a: 0.3, vz: -K.v * 0.4 }); if (R.smash % 5 === 0) pop(`${R.smash} smashed`); }
        else { it.passed = true; const face = 1 - Math.abs(dx) / edge, cut = Math.min(0.92, 0.87 - face * 0.44 + tough * 0.012); K.v *= cut; K.x += Math.sign(dx || 1) * (edge - Math.abs(dx)) * 0.85; K.yaw = -Math.sign(dx || 1) * 0.35; K.vy = 2.5 + face * 3; K.y += 0.05; K.wob = 1; shake = 0.35 + face * 0.6; sfx?.sample(face > 0.5 ? "impact_heavy_dull" : "harsh_thud", { vol: 0.8 }); spray(it.x + Math.sign(dx) * it.r, K.y + 0.8, -it.s, 12, ["#ffffff", "#ffd23f", ...dust()], { up: 5, out: 4, size: 0.22, life: 0.6 }); if (face > 0.5) pop("Ouch", "bad"); }
      } else if (K.s > it.s + it.r + 0.5) { it.passed = true; if (!it.smash && low && Math.abs(dx) < edge + 0.9 && K.v > 12) { R.near++; pop("Close one!", "near"); sfx?.sample("swipe", { vol: 0.4 }); } }
    }
  }

  // ---- controls: drag anywhere, or the keyboard ----
  let steerBy = 0, keyL = false, keyR = false, rocketOn = false, charge = false, P = null;
  const aimStart = () => { if (mode !== "garage" || !sv || !ready || coming !== wi || getGame()?.over) return false; setMode("aim"); pull = aim = needleT = 0; sfx?.sample("wood_creak_1", { vol: 0.5 }); return true; };
  canvas.addEventListener("pointerdown", e => { if (P || menu.isOpen) return; if (mode === "garage" && !aimStart()) return; if (mode === "end") return; P = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch { /* fine */ } if (mode === "run") { const b = hud.getBoundingClientRect(); ring.style.left = `${e.clientX - b.left}px`; ring.style.top = `${e.clientY - b.top}px`; ring.classList.add("on"); } });
  canvas.addEventListener("pointermove", e => { if (!P || e.pointerId !== P.id) return; const dx = e.clientX - P.x, dy = e.clientY - P.y, hh = canvas.clientHeight || 500;
    if (mode === "aim") { pull = Math.max(0, Math.min(1, dy / Math.min(230, hh * 0.3))); aim = Math.max(-1, Math.min(1, dx / 160)); } else if (mode === "run") { steerBy = Math.max(-1, Math.min(1, dx / 70)); ring.firstChild.style.transform = `translate(${steerBy * 42}px, 0)`; } });
  const letGo = e => { if (!P || e.pointerId !== P.id) return; P = null; steerBy = 0; ring.classList.remove("on"); ring.firstChild.style.transform = ""; if (mode === "aim") { if (pull < 0.15) { setMode("garage"); pull = 0; } else launch(); } };
  canvas.addEventListener("pointerup", letGo); canvas.addEventListener("pointercancel", letGo);
  rocketB.addEventListener("pointerdown", e => { e.preventDefault(); rocketOn = true; }); for (const x of ["pointerup", "pointerleave", "pointercancel"]) rocketB.addEventListener(x, () => { rocketOn = false; });
  stopB.addEventListener("click", finish);
  const onKey = e => {
    if (/input|textarea|select/i.test(e.target?.tagName ?? "") || menu.isOpen) return; const dn = e.type === "keydown", k = e.key.toLowerCase();
    if (k === "a" || k === "arrowleft") { keyL = dn; e.preventDefault(); } else if (k === "d" || k === "arrowright") { keyR = dn; e.preventDefault(); }
    else if (k === " ") { if (e.target?.tagName === "BUTTON" && mode !== "run") return; e.preventDefault(); if (mode === "run") rocketOn = dn; else if (dn && !e.repeat && mode === "garage" && !panel.firstChild) charge = aimStart(); else if (!dn && charge) { charge = false; if (mode === "aim") { if (pull < 0.15) { setMode("garage"); pull = 0; } else launch(); } } else if (dn && !e.repeat && mode === "end") next(); }
    else if (k === "r" && dn && mode === "run") finish();
  };
  window.addEventListener("keydown", onKey); window.addEventListener("keyup", onKey);
  const menu = useMenu({ id: "derby", name: "Desk Derby", renderer, scene, camera, onOpen: () => { keyL = keyR = rocketOn = charge = false; }, actions: [{ id: "left", label: "Steer left", key: "a" }, { id: "right", label: "Steer right", key: "d" }, { id: "go", label: "Pull back / rocket", key: " " }, { id: "stop", label: "Stop the run", key: "r" }] });

  // ---- everyone else ----
  let raceSig = "";
  function crowd(g, dt) {
    const ps = g.players, multi = ps.length > 1; race.hidden = !multi;
    if (multi) { const left = Math.max(0, Math.ceil((g.limit - clock()) / 1000)), top = [...ps].sort((a, b) => b.best - a.best), k = JSON.stringify([left, top.map(p => [p.id, p.best, p.live])]); if (k !== raceSig) { raceSig = k; race.replaceChildren(h("small", { text: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} left` }), ...top.slice(0, 5).map((p, i) => h("div", { class: p.me ? "me" : "" }, h("i", { text: String(i + 1) }), h("span", { text: p.name }), h("b", { text: `${n(p.best)} m` })))); } }
    const seen = new Set();
    for (const p of ps) { if (p.me || !bits) continue; const on = p.live !== null && p.live !== undefined && p.world === wi && !p.bot; let o = others.get(p.id); if (!on) { if (o) o.g.visible = false; continue; } seen.add(p.id); if (!o) { const kk = makeKart(1, p.paint, p.driver, true); const lab = labelSprite(p.name); lab.position.y = 3; kk.g.add(lab); scene.add(kk.g); others.set(p.id, o = { g: kk.g, s: 0, x: 0 }); } o.g.visible = true; o.s = p.live < o.s - 20 ? p.live : o.s + (p.live - o.s) * Math.min(1, dt * 2); o.x += (p.x - o.x) * Math.min(1, dt * 3); o.g.position.set(o.x, course.ground(o.s, o.x), -o.s); }
    for (const [id, o] of others) if (!ps.some(p => p.id === id)) { scene.remove(o.g); others.delete(id); }
  }

  // ---- drawing ----
  function size() { const w = host.clientWidth || 800, hh = host.clientHeight || 450; renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.fov = w < hh ? 66 : 56; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(size); ro.observe(host); size();
  const cam = new T.Vector3(4, 4, -6), look = new T.Vector3(0, 1, 0), v1 = new T.Vector3(), v2 = new T.Vector3(), vk = new T.Vector3();
  let last = performance.now(), raf = 0, bankV = 0, snap = true, joined = false;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) { if (++gone > 30) out.destroy(); return; } gone = 0;
    pace(now - last); tick(Math.min(0.05, (now - last) / 1000), now); last = now; paint();
  }
  // steps the picture down by itself when a device can't keep up, and never back up in the middle of things
  let step = matchMedia("(pointer: coarse)").matches ? 1 : 0, slowFor = 0, ratio = 0;
  function pace(ms) {
    if (!ready || document.hidden || ms > 250) return; slowFor = Math.max(0, slowFor + (ms > 21 ? ms : -ms * 1.5)); if (slowFor > 1800 && step < 4) { step++; slowFor = 0; ratio = 0; }
    const want = renderer.getPixelRatio(); if (ratio && want !== ratio) ratio = 0; if (!ratio) { const base = Math.min(2, window.devicePixelRatio || 1) * ({ low: 0.6, medium: 0.8, custom: settings.scale }[settings.quality] ?? 1); ratio = Math.max(0.5, base * [1, 0.85, 0.7, 0.62, 0.5][step]); renderer.setPixelRatio(ratio); ratio = renderer.getPixelRatio(); }
  }
  function paint() { if (!ready) return; const low = step > 2 || settings.quality === "low" || (settings.quality === "custom" && settings.scale < 0.7); shot.draw({ focus: camera.position.distanceTo(kart.g.position), speed: mode === "run" ? Math.max(0, Math.min(1, (K.v - 26) / 46)) : 0, time: performance.now() / 1000, rich: !low, light: step > 0, spread: mode === "garage" || mode === "end" ? 0.65 : 0.18 }); }
  function tick(dt, now) {
    const g = getGame(); if (!g) return;
    if (!g.you) { if (!joined) { joined = true; say({ type: "dd-join" }).then(() => setTimeout(() => { joined = false; }, 4000)); } return; }
    if (g.you !== you) sync(g); if (!world || !ready || !kart) return; art.world.time.value = now / 1000;
    const t = now / 1000;
    if (mode === "aim") { if (charge) pull = Math.min(1, pull + dt * 1.1); if (keyL) aim = Math.max(-1, aim - dt * 1.5); if (keyR) aim = Math.min(1, aim + dt * 1.5); if (pull >= 0.98) needleT += dt; else needleT = 0; K.s = -pull * 4.2; K.x = aim * 1.4 * pull; K.y = course.ground(K.s, K.x); K.yaw = -aim * 0.3 * pull; }
    if (mode === "run") { const steps = Math.max(1, Math.ceil(dt / 0.012)); for (let i = 0; i < steps && mode === "run"; i++) drive(dt / steps); }
    if (mode === "garage") { K.s += (0 - K.s) * Math.min(1, dt * 10); K.x += (0 - K.x) * Math.min(1, dt * 10); K.yaw *= 1 - Math.min(1, dt * 10); K.y = course.ground(K.s, K.x); }
    world.update(Math.max(0, K.s), t); crowd(g, dt); moveBits(dt);
    // the kart sits on the slope, leans into turns and bounces when it lands
    const z = -K.s, f = 0.9, pitch = K.ground ? Math.atan2(course.ground(K.s + f, K.x) - course.ground(K.s - f, K.x), 2 * f) : Math.max(-0.5, Math.min(0.5, K.vy * 0.03)), roll = K.ground ? Math.atan2(course.H(K.s, K.x + 0.8) - course.H(K.s, K.x - 0.8), 1.6) : 0;
    bankV += ((K.steer * Math.min(1, K.v / 20) * 0.22) - bankV) * Math.min(1, dt * 8); tuck = Math.max(0, tuck - dt * 3); K.wob = Math.max(0, K.wob - dt * 1.6);
    kart.g.position.set(K.x, K.y + (kart.hover ? 0.18 + Math.sin(t * 4) * 0.05 : 0), z); kart.g.rotation.order = "YXZ"; kart.g.rotation.y += (K.yaw * 1.25 - kart.g.rotation.y) * Math.min(1, dt * 14); kart.g.rotation.x += (pitch - kart.g.rotation.x) * Math.min(1, dt * 12); kart.g.rotation.z += (roll - kart.g.rotation.z) * Math.min(1, dt * 12);
    kart.body.rotation.z = bankV + Math.sin(t * 26) * K.wob * 0.16; kart.body.scale.set(1 + tuck * 0.1, 1 - tuck * 0.16, 1 + tuck * 0.1); kart.head.rotation.y = -K.steer * 0.5 + (mode === "garage" ? Math.sin(t * 0.9) * 0.3 : 0); kart.head.rotation.x = mode === "aim" ? -pull * 0.2 : 0; kart.ant.rotation.x = Math.min(0.9, K.v * 0.02) + Math.sin(t * 17) * Math.min(0.16, K.v * 0.006); kart.ant.rotation.z = -K.steer * 0.35;
    for (const w of kart.wheels) { w.sp.rotation.x -= K.v * dt / w.r; if (w.front) w.w.rotation.y = -K.steer * 0.45; }
    // the band: straight across at rest, stretched round the back of the kart while you pull
    const y0 = course.H(0, 0), yb = y0 + 2.55; sling.position.y = y0 - 0.02; sling.visible = band.visible = pouch.visible = K.s < 60;
    if (band.visible) {
      const inn = [0.36, 0.44, 0.16, 0.36, 0.44][slingKey], L0 = new T.Vector3(-2.5 + inn, yb, 0), R0 = new T.Vector3(2.5 - inn, yb, 0);
      if (mode === "aim" && pull > 0.02) { const bz = -K.s + 1.62, by = K.y + kart.top + 0.35, x = K.x; stretch([L0, new T.Vector3(x - 0.95, by, bz - 0.35), new T.Vector3(x - 0.42, by, bz), new T.Vector3(x + 0.42, by, bz), new T.Vector3(x + 0.95, by, bz - 0.35), R0], 1 - pull * 0.35); pouch.scale.setScalar(0.72); pouch.position.set(x, by, bz + 0.02); pouch.rotation.set(0, 0, 0); }
      else { const w = mode === "run" ? Math.sin(R.t * 40) * Math.exp(-R.t * 3) * 0.7 : 0; stretch([L0, new T.Vector3(-0.34, yb - 0.02, w - 0.06), new T.Vector3(0.34, yb - 0.02, w - 0.06), R0], 1); pouch.scale.setScalar(0.42); pouch.position.set(0, yb - 0.02, w); pouch.rotation.set(0.1, 0, 0); }
    }
    // the camera
    const tall = camera.aspect < 1, spd = Math.min(1, K.v / 70); let k = 5;
    if (mode === "garage") { const a = 0.62 + Math.sin(t * 0.25) * 0.14, flat = canvas.clientHeight < 520, d = tall ? 10.4 : flat ? 9.4 : 7.6; v1.set(Math.sin(a) * d, K.y + 1.9, -Math.cos(a) * d); v2.set(tall ? 0 : -0.3, K.y + (tall ? 0.35 : flat ? 0.2 : 0.35), 0); k = 4; }
    else if (mode === "aim") { v1.set(K.x * 0.4, K.y + 4.6 + pull * 0.6, z + 7.2 + pull * 1.6); v2.set(-aim * 2, K.y + 1.2, z - 9); k = 6; }
    else if (mode === "end") { const a = (now - modeAt) / 1000 * 0.25 + 0.5; v1.set(K.x + Math.sin(a) * 7, K.y + 3.4, z + Math.cos(a) * 7); v2.set(K.x, K.y + 1.2, z); k = 3; }
    else { v1.set(K.x * 0.8, K.y + 4 + spd * 1.2 - (K.ground ? 0 : 0.4), z + 7.4 + spd * 2.6); v2.set(K.x * 0.9 - Math.sin(K.yaw) * 5, K.y + 1.1, z - 9); k = 14; }
    v1.y = Math.max(v1.y, course.H(-v1.z, v1.x) + 1.2);
    if (snap) { cam.copy(v1); look.copy(v2); snap = false; } cam.lerp(v1, 1 - Math.exp(-dt * k)); look.lerp(v2, 1 - Math.exp(-dt * k)); if (mode === "run") { cam.z = v1.z; look.z = v2.z; }
    shake = Math.max(0, shake - dt * 1.8); camera.position.copy(cam); if (shake && !matchMedia("(prefers-reduced-motion: reduce)").matches) camera.position.add(vk.set(Math.sin(t * 71) * shake * 0.3, Math.sin(t * 93) * shake * 0.3, 0)); camera.lookAt(look);
    const kl = course.L.key[2], rl = course.L.rim[2]; sun.target.position.set(K.x, K.y, z - 8); sun.position.set(K.x + kl[0], K.y + kl[1], z - 8 + kl[2]); rim.target.position.set(K.x, K.y, z); rim.position.set(K.x + rl[0], K.y + rl[1], z + rl[2]);
    // the numbers
    if (mode === "run") { distEl.textContent = `${n(Math.max(0, K.s))} m`; const q = Math.min(1, Math.max(0, K.s / course.len)) * 100; fill.style.height = `${q}%`; dot.style.bottom = `${q}%`; bestMk.style.bottom = `${Math.min(100, sv.best[wi] / course.len * 100)}%`; bestMk.hidden = !sv.best[wi]; const m = K.v * 1.5; mph.textContent = String(Math.round(m)); dialOn.style.strokeDasharray = `${Math.min(100, m / 1.44)} 100`; rocketB.hidden = !sv.rocket; fuelBar.style.width = `${Math.max(0, K.fuel) / (0.5 + sv.rocket * 0.35) * 100}%`; }
    if (mode === "aim") { pct.textContent = `${Math.round(pull * 100)}%`; gauge.classList.toggle("full", pull >= 0.98); gauge.firstChild.nextSibling.firstChild.style.width = `${pull * 100}%`; needle.style.left = `${needlePos() * 100}%`; }
  }
  let dead = false; sfx?.preload?.(["elastic_twang", "whoosh_1", "coin_collect", "gem_collect", "crunch_quick", "pop_2", "wood_small_drop", "harsh_thud", "impact_heavy_dull", "land_in_dirt", "vibraphone_level_complete", "swipe", "item_equip"]);
  const music = sfx?.loop?.("bgm_day", 0.22);
  setMode("garage"); if (G0.you) { shownRun = G0.you.last?.n ?? 0; sync(G0); } raf = requestAnimationFrame(frame);
  const out = { K, tick, get mode() { return mode; }, view: paint, get ready() { return ready && coming === wi; }, renderer, scene, camera,
    destroy() { dead = true; busy++; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKey); music?.stop(); menu.done(); world?.destroy(); shot.destroy(); pmrem.dispose(); renderer.dispose(); host.replaceChildren(); } };
  return out;
}
