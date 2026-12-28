// Desk Derby GP: the kart racer. Your own kart runs here and tells the server where it is; everyone else's arrives from
// the server a moment later and is drawn smoothly in between. gpcourse.js holds the roads, arcadegp.js the race itself.
import * as T from "./three-0.187-full.js";
import { useMenu, settings } from "./gamemenu.js";
import * as art from "./derbyart.js";
import { PAINT, DRIVER, makeKart, makeFx } from "./derbykart.js";
import { LOOK, labelSprite } from "./derbyworld.js";
import { buildRoad } from "./gproad.js";
import { makeTrack, TRACKS, LAPS, HALF, WALL, ahead } from "./gpcourse.js";

const BODY = [["Soapbox", 2, 5, 4], ["Buggy", 3, 3, 5], ["Street racer", 5, 2, 3], ["Monster", 4, 3, 2], ["Comet", 4, 4, 2]]; // top speed, pickup, handling
const ITEM = { can: ["Night Shift", "A shot of speed"], rocket: ["Rocket", "Chases the kart ahead"], key: ["Keycap", "Drops behind you"], bubble: ["Bubble", "Takes one hit for you"], magnet: ["Magnet", "Tows you to the kart ahead"], lag: ["Lag spike", "Slows everyone in front"] };
const PUSH = [["Want this in your own server?", "Add the bot", () => "https://steamvaluechecker.com/invite?src=gp"], ["Enjoying the arcade? A vote helps people find it.", "Vote", c => `https://top.gg/bot/${c}/vote`], ["Jacob posts what's coming next on X.", "Follow", () => "https://x.com/intent/follow?screen_name=twit_user69"], ["Game Junkies: a page for your games that fills itself in.", "Take a look", () => "https://steamvaluechecker.com/junkies"]];
const nth = k => k + (["th", "st", "nd", "rd"][k % 100 > 10 && k % 100 < 14 ? 0 : k % 10] ?? "th"), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
const clock = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}.${String(Math.floor(ms / 10) % 100).padStart(2, "0")}`;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const TOUCH = matchMedia("(pointer: coarse)").matches, CALM = matchMedia("(prefers-reduced-motion: reduce)");
const LEVELS = [[0.65, 0.65, "#45c8ff"], [1.45, 1.15, "#ff9d2e"], [2.5, 1.9, "#d267ff"]]; // how long to drift, the boost it earns, and the color of the sparks

export function mountGp(host, { h, sfx, match, token }) {
  const pic = (f, cls = "") => h("img", { class: "dd-ic " + cls, src: `./art/derby-${f}.webp`, alt: "", draggable: "false" });
  const canvas = document.createElement("canvas"); canvas.className = "rr-canvas";
  const placeEl = h("b", { class: "gp-place" }), lapEl = h("span", { class: "gp-lap" }), timeEl = h("span", { class: "gp-time" }), coinEl = h("b", { text: "0" });
  const slot = h("button", { class: "gp-slot", type: "button", "aria-label": "Use item (Space)" }), driftB = h("button", { class: "gp-drift", type: "button", "aria-label": "Drift (Shift)" }, h("b", { text: "Drift" })), brakeB = h("button", { class: "gp-brake", type: "button", "aria-label": "Brake", text: "Brake" });
  const mph = h("b", { text: "0" }), dial = h("div", { class: "dd-dial gp-dial" }); dial.innerHTML = '<svg viewBox="0 0 100 100"><path d="M22 80A40 40 0 1 1 78 80" pathLength="100"/><path class="on" d="M22 80A40 40 0 1 1 78 80" pathLength="100"/></svg>'; dial.append(mph, h("small", { text: "mph" })); const dialOn = dial.querySelector(".on");
  const list = h("div", { class: "gp-list" }), map = h("div", { class: "gp-map" }), big = h("div", { class: "gp-big", "aria-live": "assertive" }), wrongEl = h("div", { class: "gp-wrong", text: "Wrong way" }), pops = h("div", { class: "dd-pops gp-pops", "aria-live": "polite" }), ring = h("div", { class: "dd-ring" }, h("i"));
  const run = h("div", { class: "gp-run" }, h("div", { class: "gp-top" }, placeEl, h("div", {}, lapEl, timeEl, h("span", { class: "gp-coins" }, pic("coin"), coinEl))), list, map, slot, dial, driftB, brakeB, ring);
  const panel = h("div", { class: "gp-panel" }), loading = h("div", { class: "dd-load on" }, h("b", { text: "Desk Derby GP" }), h("span", {}, h("i"))), loadBar = loading.querySelector("i");
  const hud = h("div", { class: "dd-hud gp-hud" + (TOUCH ? " touch" : "") }, run, wrongEl, big, pops, panel, loading); host.replaceChildren(canvas, hud);
  function pop(text, cls = "") { const p = h("div", { class: "dd-pop " + cls, text }); pops.append(p); while (pops.childElementCount > 3) pops.firstChild.remove(); setTimeout(() => p.remove(), 1300); }

  // ---- the scene ----
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" }); renderer.toneMapping = T.NoToneMapping; renderer.outputColorSpace = T.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(60, 1, 0.2, 900), shot = art.makeCamera(renderer, scene, camera); scene.fog = new T.Fog(0, 1, 2);
  const sun = new T.DirectionalLight(0xffffff, 3), rim = new T.DirectionalLight(0xffffff, 1.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(TOUCH ? 1536 : 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 100 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 3; scene.add(sun, sun.target, rim, rim.target);
  const back = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { t: { value: null }, k: { value: 1 }, low: { value: 0.012 }, lod: { value: 1.6 } }, vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww; }", fragmentShader: "varying vec3 d; uniform sampler2D t; uniform float k; uniform float low; uniform float lod; void main(){ vec3 n = normalize(d); n.y = max(n.y, low); vec2 q = vec2(atan(n.z, n.x) * .15915494 + .5, acos(n.y) * .31830989); vec3 c = textureLod(t, q, lod).rgb; c *= c; gl_FragColor = vec4(c * c * k, 1.); }" })); back.frustumCulled = false; back.renderOrder = -5; scene.add(back);
  const pmrem = new T.PMREMGenerator(renderer), envs = {}; let road = null, G = makeTrack(0), wi = -1, coming = -1, busy = 0, ready = false, dead = false, podium = null;
  const fx = makeFx(scene, (x, z) => { if (!road) return 0; const f = G.find(x, z, K.s, 26); return Math.abs(f.d) < WALL + 0.6 ? G.road(f.s, f.d) : -40; }), { spray, puff } = fx; let bits = false;
  // tire marks and drift sparks
  const MARK = 320, mg = new T.BufferGeometry(), mp = new Float32Array(MARK * 18); mg.setAttribute("position", new T.BufferAttribute(mp, 3)); mg.setAttribute("normal", new T.BufferAttribute(new Float32Array(MARK * 18).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); const markM = art.plain(new T.MeshStandardMaterial({ color: 0x060507, roughness: 0.95, envMapIntensity: 0.2, transparent: true, opacity: 0.42, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }), "mark"), marks = new T.Mesh(mg, markM); marks.frustumCulled = false; scene.add(marks); let mi = 0, lastMark = null;
  function mark(on) { if (!on) { lastMark = null; return; } const rx = Math.cos(K.h), rz = Math.sin(K.h), w = [-0.8, 0.8].map(o => [K.x + rx * o + Math.sin(K.h) * -0.8, K.z + rz * o + Math.cos(K.h) * 0.8]).map(([x, z]) => { const f = G.find(x, z, K.s, 8); return [x, G.road(f.s, f.d) + 0.04, z]; }); if (lastMark && Math.hypot(w[0][0] - lastMark[0][0], w[0][2] - lastMark[0][2]) < 0.6) return; if (lastMark) for (let i = 0; i < 2; i++) { const a = lastMark[i], b = w[i], o = 0.15; mp.set([a[0] - rx * o, a[1], a[2] - rz * o, a[0] + rx * o, a[1], a[2] + rz * o, b[0] + rx * o, b[1], b[2] + rz * o, a[0] - rx * o, a[1], a[2] - rz * o, b[0] + rx * o, b[1], b[2] + rz * o, b[0] - rx * o, b[1], b[2] - rz * o], mi * 18); mi = (mi + 1) % MARK; } mg.attributes.position.needsUpdate = true; lastMark = w; }

  // ---- what we know from the server ----
  let you = null, who = [], ph = "", S = null, race = 0, startAt = 0, until = 0, trk = 0, done = [], myItem = null, uses = 0, off = null, ws = null, tries = 0, over = false, results = [], lastWho = "", ended = false;
  const now = () => Date.now() + (off ?? 0), others = new Map();
  const tx = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  function connect() {
    if (dead || ended) return; const u = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${location.pathname.replace(/[^/]*$/, "")}gp?t=${encodeURIComponent(token())}&m=${encodeURIComponent(match)}`; ws = new WebSocket(u);
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } hear(m); };
    ws.onclose = () => { if (dead || ended) return; if (++tries < 12) setTimeout(connect, Math.min(4000, 500 * tries)); else pop("Lost the connection. Reload to get back in.", "bad"); };
  }
  function hear(m) {
    if (m.now) { const d = m.now - Date.now(); off = off === null ? d : d > off ? d : off + (d - off) * 0.02; }
    if (m.t === "hello") { you = m.you; who = m.who; tries = 0; const [x, , z, hd, s] = m.kart; K.x = x; K.z = z; K.h = K.m = hd; K.s = s; joined = true; }
    else if (m.t === "fix") { K.x = m.x; K.z = m.z; K.s = m.s; K.h = K.m = G.way(m.s); K.v = Math.min(K.v, 8); }
    else if (m.t === "end") { ended = true; }
    else if (m.t === "s") state(m);
  }
  let joined = false;
  function state(m) {
    S = m; race = m.race; startAt = m.at; until = m.until; done = m.done; if (m.who) who = m.who; if (m.me) { if (m.me.item !== myItem || m.me.uses !== uses) { const got = m.me.item && !myItem; myItem = m.me.item; uses = m.me.uses; if (got) { rollT = 0.9; sfx?.sample("item_equip", { vol: 0.6 }); } else if (!rollT) drawSlot(); } if (K.coins !== m.me.coins) { K.coins = m.me.coins; coinEl.textContent = K.coins; } }
    for (const a of m.k) { let o = others.get(a[0]); if (!o) others.set(a[0], o = { id: a[0], buf: [], kart: null, key: "" }); o.a = a; o.buf.push({ t: m.now, x: a[1], y: a[2], z: a[3], h: a[4], v: a[5], f: a[6] }); if (o.buf.length > 8) o.buf.shift(); }
    if (m.track !== wi && m.track !== coming) setTrack(m.track);
    if (m.ph !== ph || (m.ph === "race" && startedRace !== race)) phase(m.ph);
    for (const e of m.ev ?? []) event(e);
    const w = JSON.stringify([who, done]); if (w !== lastWho) { lastWho = w; if (ph !== "race") drawPanel(); }
  }
  let startedRace = 0, resAt = 0;
  function phase(p) {
    ph = p; hud.dataset.ph = p; big.className = "gp-big"; big.textContent = ""; wrongEl.classList.remove("on");
    if (p === "race") { startedRace = race; results = []; toGrid(); panel.replaceChildren(); music(); }
    else { drawPanel(); if (p === "board") { resAt = performance.now(); if (race >= 3) stage(); } }
  }
  function toGrid() { const a = S?.k.find(q => q[0] === you); G = makeTrack(S?.track ?? 0); if (a) Object.assign(K, { x: a[1], y: a[2], z: a[3], h: a[4], m: a[4] }); const f = G.find(K.x, K.z, G.len - 10, 60); const late = now() > startAt + 2500; Object.assign(K, { s: late ? (((a?.[7] ?? 0) % G.len) + G.len) % G.len : f.s, d: f.d, v: 0, vy: 0, drift: 0, charge: 0, boost: 0, ground: true, air: 0, fall: 0, spin: 0, lap: 1, best: 0, lapAt: 0, fin: 0, tow: 0, trick: 0, stuck: 0, prog: a?.[7] ?? -5, drafts: 0, wrong: 0 }); road?.reset(); goAt = 0; lastMark = null; mp.fill(0); mg.attributes.position.needsUpdate = true; if (podium) { scene.remove(podium); podium = null; } snap = true; counted = 9; for (const o of others.values()) { o.s = undefined; if (o.buf.length) o.buf = [o.buf[o.buf.length - 1]]; } }
  const nameOf = id => (id === you ? "you" : who.find(w => w.id === id)?.name ?? "someone");
  function event(e) {
    const mine = e.id === you, at = mine ? K : others.get(e.id)?.at;
    if (e.e === "go") { trk = e.track; }
    else if (e.e === "spin") { if (mine) { K.spin = 1.15; K.drift = K.charge = K.boost = 0; shake = 0.6; pop(e.by && e.by !== you ? `${nameOf(e.by)} got you` : "Ouch", "bad"); sfx?.sample("impact_heavy_dull", { vol: 0.7 }); } else if (e.by === you) { pop(`Hit ${nameOf(e.id)}!`, "big"); sfx?.sample("vibraphone_level_complete", { vol: 0.4 }); } if (at) spray(at.x, at.y + 1, at.z, 14, ["#ffb400", "#ffe08a"], { up: 7, out: 4, size: 0.1, life: 0.8, hot: 3 }); }
    else if (e.e === "pop") { if (mine) pop("Blocked!"); if (at) spray(at.x, at.y + 1, at.z, 18, ["#8fe4ff", "#ffffff"], { up: 5, out: 5, size: 0.12, life: 0.6, hot: 3 }); sfx?.sample("pop_2", { vol: mine ? 0.7 : 0.25 }); }
    else if (e.e === "boom") { spray(e.x, e.y + 0.8, e.z, 22, ["#ff7a1f", "#ffd27a", "#ffffff"], { up: 9, out: 7, size: 0.22, life: 0.8, hot: 5 }); for (let i = 0; i < 10; i++) puff(e.x + Math.random() - 0.5, e.y + 0.8, e.z + Math.random() - 0.5, i < 5 ? "#ff8a2a" : "#6b6470", { size: 1.4, life: 0.8, a: 0.6, wide: 3, grow: 2.4, hot: i < 5 ? 4 : 1 }); if (Math.hypot(e.x - K.x, e.z - K.z) < 40) sfx?.sample("impact_heavy_dull", { vol: 0.45 }); }
    else if (e.e === "crack") spray(e.x, e.y + 0.4, e.z, 14, ["#27c281", "#e9fff5"], { up: 6, out: 4, size: 0.2, life: 0.8 });
    else if (e.e === "use") { if (mine) { if (e.it === "can") boost(1.5, "Night Shift!"); if (e.it === "magnet") { K.tow = e.to ? 2.4 : 0; boost(e.to ? 0.4 : 0.9, e.to ? `Towed by ${nameOf(e.to)}` : ""); } sfx?.sample(e.it === "rocket" ? "fire_lighting" : e.it === "key" ? "wood_small_drop" : "whoosh_1", { vol: 0.7 }); } else if (e.it === "rocket" && e.to === you) { pop("Rocket behind you!", "bad"); sfx?.sample("synth_error", { vol: 0.5 }); } else if (e.it === "lag") pop(`${nameOf(e.id)} sent a lag spike`, "bad"); }
    else if (e.e === "in") pop(`${nameOf(e.id)} joined`);
    else if (e.e === "fin") { results.push(e); if (mine) { K.fin = e.place; pay = e.pay ?? null; if (ph !== "race") return; big.className = "gp-big fin on"; big.replaceChildren(h("b", { text: nth(e.place) }), h("small", { text: clock(e.ms) })); sfx?.play?.(e.place <= 3 ? "win" : "card"); if (e.place <= 3) for (let i = 0; i < 3; i++) spray(K.x + (i - 1) * 2, K.y + 3, K.z, 26, ["#ff4fa3", "#4dd8ff", "#ffd23f", "#3ddc97", "#b14cff"], { up: 11, out: 5, size: 0.24, life: 2, grav: 9 }); setTimeout(() => { big.className = "gp-big"; }, 3200); } else if (e.place === 1) pop(`${nameOf(e.id)} finished first`); }
  }
  let pay = null;

  // ---- loading a circuit ----
  async function setTrack(i) {
    coming = i; const me = ++busy, q0 = TRACKS[i], look = q0.look ?? i, L = LOOK[look], sky = q0.id === "sky", air = sky || q0.float; loading.classList.add("on"); loading.querySelector("b").textContent = wi < 0 ? "Desk Derby GP" : TRACKS[i].name; let got = 0; loadBar.style.width = "4%";
    const jobs = [art.loadSet("core"), art.loadSet("lo"), art.loadSet("gp"), art.loadMaterials(), art.loadSet(L.set), art.loadRoom(look, L.key[2]), sky ? null : art.loadGround(look)].map(p => Promise.resolve(p).then(x => { got++; if (me === busy) loadBar.style.width = `${got * 14.3}%`; return x; }));
    let res; try { res = await Promise.all(jobs); } catch (e) { console.error("[gp]", e); if (me === busy) { coming = -1; pop("That didn't load. Trying again.", "bad"); } return; } if (me !== busy || dead) return;
    if (!bits) { fx.start(); bits = true; } road?.destroy(); G = makeTrack(i); wi = i; const room = res[5]; road = buildRoad(scene, G, res[6] ?? { lane: skyLane ??= art.rainbow() });
    scene.environment = envs[look] ??= pmrem.fromEquirectangular(room.light).texture; scene.environmentIntensity = L.env; const U = art.world; U.room.value = room.back; U.roomK.value = back.material.uniforms.k.value = room.k * L.room; U.low.value = back.material.uniforms.low.value = air ? -1 : 0.012; back.material.uniforms.lod.value = sky || look > 4 ? 0 : 1.6; back.material.uniforms.t.value = room.back; U.near.value = air ? 240 : 110; U.far.value = air ? 460 : look > 4 ? 300 : 250;
    sun.color.set(L.key[0]); sun.intensity = L.key[1]; rim.color.set(L.rim[0]); rim.intensity = L.rim[1]; const g = shot.grade; g.expo.value = L.expo; g.lift.value.fromArray(L.lift); g.gain.value.fromArray(L.gain); g.sat.value = L.sat; drawMap(); toGrid(); snap = true; ready = true; loading.classList.remove("on");
  }
  let skyLane = null;

  // ---- karts ----
  const K = { x: 0, y: 0, z: 0, h: 0, m: 0, v: 0, vy: 0, s: 0, d: 0, coins: 0, steer: 0, drift: 0, charge: 0, boost: 0, ground: true, air: 0, spin: 0, fall: 0, wob: 0, lap: 1, prog: 0, tow: 0 };
  const me = () => who.find(w => w.id === you);
  function outfit(o) {
    const w = who.find(q => q.id === o.id); if (!w || !bits) return; const k = `${w.body}:${w.paint}:${w.driver}:${w.name}`; if (o.key === k) return; if (o.kart) { scene.remove(o.kart.g); o.kart.drop(); }
    const my = o.id === you; o.kart = makeKart(w.body, w.paint, w.driver, !my); o.kart.g.rotation.order = "YXZ"; if (!my) { const l = labelSprite(w.name, w.bot ? "#c9d2e6" : "#ffffff"); l.position.y = 3; o.label = l; o.kart.g.add(l); } const b = new T.Mesh(art.geo("bubble", 1) ?? art.geo("bubble"), art.glass()); b.scale.setScalar(1.9); b.position.y = 0.95; b.renderOrder = 3; b.visible = false; o.bubble = b; o.kart.g.add(b); scene.add(o.kart.g); o.key = k;
  }
  function wear(o, t, dt, { x, y, z, h: hd, v, steer, pitch, roll, lean, spin, flags, sq = 0 }) {
    const q = o.kart; q.g.visible = true; q.g.position.set(x, y + (q.hover ? 0.18 + Math.sin(t * 4 + x) * 0.05 : 0), z); q.g.rotation.set(pitch, -hd - spin, roll); q.body.rotation.z = lean + Math.sin(t * 27 + z) * (flags & 4 ? 0.05 : 0.008); q.body.scale.set(1 + sq * 0.1, 1 - sq * 0.16, 1 + sq * 0.1); q.head.rotation.y = -steer * 0.5; q.ant.rotation.x = Math.min(0.9, Math.abs(v) * 0.025) + Math.sin(t * 17) * Math.min(0.16, v * 0.006); q.ant.rotation.z = -steer * 0.35; for (const w of q.wheels) { w.sp.rotation.x -= v * dt / w.r; if (w.front) w.w.rotation.y = -steer * 0.45; } o.bubble.visible = Boolean(flags & 1); if (flags & 1) o.bubble.rotation.y = t;
  }
  function flame(x, y, z, hd, n = 1) { for (let i = 0; i < n; i++) for (const sd of [-0.35, 0.35]) puff(x - Math.sin(hd) * 1.5 + Math.cos(hd) * sd, y + 0.5, z + Math.cos(hd) * 1.5 + Math.sin(hd) * sd, Math.random() < 0.5 ? "#36b8ff" : "#ffffff", { size: 0.4, life: 0.16, a: 0.9, vy: 0.3, grow: 0.5, hot: 5, wide: 0.5 }); }

  // ---- driving ----
  let keyL = false, keyR = false, keyUp = false, keyDn = false, driftOn = false, steerBy = 0, P = null, goAt = 0, shake = 0, sq = 0, rollT = 0, counted = 9, sendT = 0, slowB = 0;
  let auto = TOUCH || store.get("gp-auto") !== "0";
  const boost = (secs, text) => { K.boost = Math.max(K.boost, secs); if (text) pop(text, "boost"); sfx?.sample("whoosh_1", { vol: 0.7, rate: 1.25 }); shake = Math.max(shake, 0.2); };
  const flagsOf = id => S?.k.find(a => a[0] === id)?.[10] ?? 0;
  function drive(dt) {
    const b = BODY[me()?.body ?? 1], fl = flagsOf(you), live = now() >= startAt && ph === "race", lag = fl & 4;
    if (!live) { if ((keyUp || driftOn) && !goAt) goAt = now(); if (!keyUp && !driftOn) goAt = 0; return; }
    if (K.go !== race) { K.go = race; K.lapAt = startAt; const early = startAt - goAt; if (goAt && early < 1300 && now() - startAt < 600) { boost(early > 250 ? 1.2 : 0.7, early > 250 ? "Perfect start!" : "Good start!"); } goAt = 1; }
    if (K.fall > 0) { K.fall -= dt; K.vy -= 26 * dt; K.y += K.vy * dt; K.x += Math.sin(K.m) * K.v * dt; K.z -= Math.cos(K.m) * K.v * dt; if (K.fall <= 0) { const s = K.safe ?? K.s, [x, z] = G.at(s, 0); Object.assign(K, { x, z, s, d: 0, y: G.road(s, 0) + 2.5, vy: 0, v: 7, h: G.way(s), m: G.way(s), ground: false, fall: 0, drift: 0, charge: 0 }); snap = true; } return; }
    let st = clamp(steerBy + (keyR ? 1 : 0) - (keyL ? 1 : 0), -1, 1), gas = auto || keyUp, brake = keyDn;
    if (K.fin) { const aim = turn(G.way(K.s + 9) - K.h) - K.d * 0.06; st = clamp(aim * 2, -1, 1); gas = K.v < 18; brake = false; driftOn && (K.drift = 0); }
    K.steer += (st - K.steer) * Math.min(1, dt * 11); if (K.spin > 0) { K.spin -= dt; K.v *= 1 - Math.min(1, dt * 2.4); gas = false; K.drift = 0; }
    const g0 = G.ground(K.s, K.d), s0 = K.s, d0 = K.d;
    // drifting: hold it through the corner, let go for a boost
    if (driftOn && !K.fin && K.ground && !K.drift && K.v > 12 && Math.abs(st) > 0.25 && K.spin <= 0) { K.drift = Math.sign(st); K.charge = 0; K.vy = 2.6; K.y += 0.02; K.ground = false; K.hop = true; sfx?.sample("swipe", { vol: 0.35 }); }
    if (K.drift && (!driftOn || K.v < 9)) { const l = LEVELS.filter(q => K.charge >= q[0]).pop(); if (l && K.v >= 9) boost(l[1], ["Boost!", "Super boost!", "Ultra boost!"][LEVELS.indexOf(l)]); K.drift = K.charge = 0; }
    if (!K.ground && !K.hop && driftOn && !K.trick && K.air > 0.08) { K.trick = 1; pop("Trick!"); sfx?.sample("swipe", { vol: 0.5, rate: 1.4 }); }
    const rate = (1.42 + b[3] * 0.09) * Math.min(1, Math.abs(K.v) / 8) * (1 - 0.1 * Math.min(1, K.v / 40)) * (K.v < 0 ? -1 : 1), grip = K.ground || K.hop ? 1 : 0.25;
    if (K.drift) { const in_ = K.steer * K.drift; K.h += K.drift * rate * (0.86 + in_ * 0.62) * dt * grip; K.charge += dt * (0.75 + Math.max(0, in_) * 0.5); } else K.h += K.steer * rate * dt * grip;
    K.m += turn(K.h - K.m) * Math.min(1, dt * (K.drift ? 3.1 : 9) * (0.3 + 0.7 * G.grip) * (K.ground || K.hop ? 1 : 0.1));
    // speed
    K.boost = Math.max(0, K.boost - dt); K.tow = Math.max(0, K.tow - dt); K.drafts = Math.max(0, K.drafts - dt);
    let top = 25.6 + b[1] * 0.55 + K.coins * 0.13; if (K.boost > 0) top += 10; else if (K.tow > 0) top += 8; else if (K.drafts > 0.9) top += 3; if (lag) top *= 0.72; if (Math.abs(K.d) > HALF + 0.2) top *= 0.82; if (K.drift) top *= 0.985; else top *= 1 - Math.abs(K.steer) * 0.035;
    if (K.ground || K.hop) { if (brake) K.v += (K.v > 0 ? -34 : -10) * dt; else if (gas || K.boost > 0) K.v += (K.boost > 0 ? 34 : 7.5 + b[2] * 1.5) * clamp((top - K.v) / 9, -1, 1) * dt; else K.v -= Math.sign(K.v) * Math.min(Math.abs(K.v), 6 * dt); }
    K.v = clamp(K.v, -7, 58);
    K.x += Math.sin(K.m) * K.v * dt; K.z -= Math.cos(K.m) * K.v * dt; let f = G.find(K.x, K.z, K.s, 24); K.s = f.s; K.d = f.d;
    // rails give you back to the road
    const lim = WALL - 0.75, way = G.way(K.s), side = Math.sign(K.d);
    if (Math.abs(K.d) > lim && !(G.edge(K.s) && Math.abs(K.d) > 0)) { const into = Math.sin(turn(K.m - way)) * side; K.d = side * lim; [K.x, K.z] = G.at(K.s, K.d); if (into > 0) { const fw = Math.cos(turn(K.m - way)) >= 0, to = fw ? way : way + Math.PI; K.m = to - side * (fw ? 1 : -1) * 0.07; K.h += turn(K.m - K.h) * 0.45; K.v *= 1 - Math.min(0.55, into * 0.62); if (into > 0.12) { sfx?.sample("harsh_thud", { vol: Math.min(0.7, into) }); shake = Math.max(shake, into * 0.6); K.drift = K.charge = 0; } spray(K.x - G.mix(G.tz, K.s) * side * 0.8, K.y + 0.7, K.z + G.mix(G.tx, K.s) * side * 0.8, into > 0.12 ? 10 : 1, ["#ffb400", "#ffffff"], { up: 4, out: 3, size: 0.08, life: 0.4, hot: 6 }); } }
    else if (Math.abs(K.d) > WALL + 0.35 && K.y < G.road(K.s, side * WALL) + 0.6) { K.fall = 1.15; K.vy = Math.min(K.vy, 0); pop("Off the edge!", "bad"); sfx?.sample("whoosh_1", { vol: 0.6, rate: 0.6 }); K.drift = K.charge = K.boost = 0; return; }
    if (Math.abs(K.d) < HALF - 1 && K.ground && Math.abs(turn(K.m - way)) < 1) K.safe = K.s;
    // up, down and over
    const g1 = G.ground(K.s, K.d), was = K.ground, step = ahead(s0, K.s, G.len), lip = was && G.onRamp(s0, d0) > 0.6 && G.onRamp(K.s, K.d) === 0; if (was) K.v -= clamp((G.road(K.s, K.d) - G.road(s0, d0)) / Math.max(0.05, Math.abs(step)), -0.4, 0.4) * 7 * dt;
    if (lip && step > 0) { K.vy = Math.max(K.vy, 0) + 3.4; K.ground = false; K.hop = false; K.air = 0.01; sfx?.sample("whoosh_1", { vol: 0.5, rate: 1.1 }); }
    K.vy -= 19 * dt; K.y += K.vy * dt;
    if (K.y <= g1) { if (!K.ground) { if (!K.hop) { if (K.trick) boost(0.8); if (K.air > 0.35) { sfx?.sample("land_in_dirt", { vol: 0.5 }); shake = Math.max(shake, 0.25); for (let q = 0; q < 8; q++) puff(K.x + (Math.random() - 0.5) * 2, g1 + 0.2, K.z + (Math.random() - 0.5) * 2, LOOK[G.look].smoke, { size: 0.9, life: 0.6, a: 0.35, wide: 2.4 }); } sq = 1; } K.trick = 0; K.hop = false; } K.y = g1; K.vy = clamp((g1 - g0) / dt, -14, 14); K.ground = true; K.air = 0; }
    else if (K.y > g1 + 0.1) { K.ground = false; if (!K.hop) K.air += dt; }
    K.prog += step;
    if (K.ground && G.padAt(K.s, K.d) && K.padT !== G.padAt(K.s, K.d)) { K.padT = G.padAt(K.s, K.d); boost(1, "Boost!"); } else if (K.ground && !G.padAt(K.s, K.d)) K.padT = null;
    touch(); bump(dt);
    // the wrong way, or stuck
    K.wrong = K.v > 6 && Math.cos(turn(K.m - G.way(K.s))) < -0.3 ? K.wrong + dt : 0; wrongEl.classList.toggle("on", K.wrong > 0.7);
    K.stuck = !K.fin && Math.abs(K.v) < 1.5 && gas && K.spin <= 0 ? K.stuck + dt : 0; if (K.stuck > 2) reset();
  }
  function reset() { const s = K.s, [x, z] = G.at(s, 0); Object.assign(K, { x, z, d: 0, v: 4, h: G.way(s), m: G.way(s), stuck: 0, drift: 0, charge: 0 }); }
  function touch() {
    const t = performance.now() / 1000;
    for (const o of G.things) {
      if (o.gone) { if (o.gone < t) o.gone = 0; else continue; } const dx = o.x - K.x, dz = o.z - K.z, q = dx * dx + dz * dz; if (q > 12) continue; const dist = Math.sqrt(q);
      if (o.type === "coin") { if (dist < 1.6 && Math.abs(o.y - K.y) < 2.2) { o.gone = t + 12; tx({ t: "coin" }); sfx?.sample("coin_collect", { vol: 0.35, rate: 1 + Math.min(0.5, K.coins * 0.04) }); spray(o.x, o.y + 0.9, o.z, 4, ["#ffb400", "#ffe08a"], { up: 3, out: 1.8, size: 0.1, life: 0.35, hot: 5 }); } continue; }
      if (dist > o.r + 0.75 || K.y > o.y + o.h - 0.2) continue;
      if (o.smash) { o.gone = t + 14; K.v *= 0.97; shake = Math.max(shake, 0.15); sfx?.sample("crunch_quick", { vol: 0.5 }); spray(o.x, o.y + 0.8, o.z, 14, o.colors ?? ["#ffffff"], { up: 7, out: 3, size: 0.24, life: 1 }); continue; }
      const nx = -dx / (dist || 1), nz = -dz / (dist || 1), into = -(Math.sin(K.m) * nx - Math.cos(K.m) * nz) * K.v; K.x = o.x + nx * (o.r + 0.77); K.z = o.z + nz * (o.r + 0.77); if (into > 1) { K.v *= K.boost > 0 ? 0.75 : 0.45; K.m = K.m + turn(Math.atan2(nx, -nz) - K.m) * 0.35; K.drift = K.charge = 0; shake = Math.max(shake, 0.5); sfx?.sample("harsh_thud", { vol: 0.6 }); }
    }
    for (const b of G.boxes) { if (b.back && t < b.back) continue; if (Math.hypot(b.x - K.x, b.z - K.z) < 1.8 && Math.abs(b.y - 1.35 - K.y) < 2.4) { b.back = t + 4; tx({ t: "box", id: b.id }); sfx?.sample("pop_2", { vol: 0.5 }); spray(b.x, b.y, b.z, 14, ["#ff4fa3", "#4dd8ff", "#ffd23f", "#3ddc97"], { up: 5, out: 4, size: 0.18, life: 0.7, hot: 2.5 }); } }
    for (const q of S?.tr ?? []) if (Math.hypot(q[1] - K.x, q[3] - K.z) < 1.6 && Math.abs(q[2] - K.y) < 1.2 && K.spin <= 0 && !(flagsOf(you) & 16)) { if (!K.trapT || performance.now() - K.trapT > 250) { K.trapT = performance.now(); tx({ t: "trap", id: q[0] }); } }
  }
  function bump(dt) {
    for (const o of others.values()) { if (o.id === you || !o.at) continue; const dx = K.x - o.at.x, dz = K.z - o.at.z, q = Math.hypot(dx, dz); if (Math.abs(o.at.y - K.y) > 1.8) continue;
      if (q < 1.95 && q > 0.01) { const p = (1.95 - q) * 0.8; K.x += dx / q * p; K.z += dz / q * p; if (!o.hitT || performance.now() - o.hitT > 400) { o.hitT = performance.now(); sfx?.sample("wood_small_drop", { vol: 0.4 }); shake = Math.max(shake, 0.18); spray((K.x + o.at.x) / 2, K.y + 0.6, (K.z + o.at.z) / 2, 5, ["#ffffff", "#ffb400"], { up: 3, out: 3, size: 0.07, life: 0.3, hot: 5 }); } }
      // tuck in behind someone and the air stops pushing back
      else if (q < 13 && K.v > 18) { const fw = -(dx * Math.sin(K.m) - dz * Math.cos(K.m)), si = Math.abs(dx * Math.cos(K.m) + dz * Math.sin(K.m)); if (fw > 2 && si < 1.5) { const w = K.drafts; K.drafts = Math.min(1.6, K.drafts + dt * 2); if (w <= 0.9 && K.drafts > 0.9 && Math.random() < 0.5) pop("Slipstream"); } } }
  }

  // ---- controls ----
  const use = () => { if (ph === "race" && myItem && !rollT && K.spin <= 0 && now() > startAt) { tx({ t: "use" }); } };
  canvas.addEventListener("pointerdown", e => { if (P || menu.isOpen || ph !== "race") return; P = { id: e.pointerId, x: e.clientX }; try { canvas.setPointerCapture(e.pointerId); } catch { /* fine */ } const b = hud.getBoundingClientRect(); ring.style.left = `${e.clientX - b.left}px`; ring.style.top = `${e.clientY - b.top}px`; ring.classList.add("on"); });
  canvas.addEventListener("pointermove", e => { if (!P || e.pointerId !== P.id) return; steerBy = clamp((e.clientX - P.x) / 58, -1, 1); ring.firstChild.style.transform = `translate(${steerBy * 42}px, 0)`; });
  const letGo = e => { if (!P || e.pointerId !== P.id) return; P = null; steerBy = 0; ring.classList.remove("on"); ring.firstChild.style.transform = ""; }; canvas.addEventListener("pointerup", letGo); canvas.addEventListener("pointercancel", letGo);
  const hold = (el, fn) => { el.addEventListener("pointerdown", e => { e.preventDefault(); fn(true); el.classList.add("on"); }); for (const x of ["pointerup", "pointerleave", "pointercancel"]) el.addEventListener(x, () => { fn(false); el.classList.remove("on"); }); el.addEventListener("contextmenu", e => e.preventDefault()); };
  hold(driftB, v => { driftOn = v; }); hold(brakeB, v => { keyDn = v; }); slot.addEventListener("pointerdown", e => { e.preventDefault(); use(); });
  const onKey = e => { if (/input|textarea|select/i.test(e.target?.tagName ?? "") || menu.isOpen) return; const dn = e.type === "keydown", k = e.key.toLowerCase(); if (ph !== "race" && dn) return; if (k === "a" || k === "arrowleft") keyL = dn; else if (k === "d" || k === "arrowright") keyR = dn; else if (k === "w" || k === "arrowup") keyUp = dn; else if (k === "s" || k === "arrowdown") keyDn = dn; else if (k === "shift") driftOn = dn; else if (k === " " || k === "e") { if (dn && !e.repeat) use(); } else if (k === "r") { if (dn && !e.repeat && now() > startAt && !K.fin) reset(); } else return; if (ph === "race") e.preventDefault(); };
  window.addEventListener("keydown", onKey); window.addEventListener("keyup", onKey);
  const menu = useMenu({ id: "gp", name: "Desk Derby GP", renderer, scene, camera, onOpen: () => { keyL = keyR = keyUp = keyDn = driftOn = false; }, actions: [{ id: "left", label: "Steer left", key: "a" }, { id: "right", label: "Steer right", key: "d" }, { id: "gas", label: "Gas", key: "w" }, { id: "brake", label: "Brake", key: "s" }, { id: "drift", label: "Drift / trick", key: "shift" }, { id: "item", label: "Use item", key: " " }, { id: "reset", label: "Back on the road", key: "r" }] });

  // ---- the panels between races ----
  const wins = w => (w === 1 ? "1 win" : `${w} wins`), shape = i => { const g = makeTrack(i), step = 6; let d = "", x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = 0; k < g.n; k += step) { d += `${k ? "L" : "M"}${g.x[k].toFixed(1)} ${g.z[k].toFixed(1)}`; x0 = Math.min(x0, g.x[k]); x1 = Math.max(x1, g.x[k]); z0 = Math.min(z0, g.z[k]); z1 = Math.max(z1, g.z[k]); } return { d: d + "Z", box: [x0 - 16, z0 - 16, x1 - x0 + 32, z1 - z0 + 32] }; };
  const trackSvg = i => { const { d, box } = shape(i), L = LOOK[TRACKS[i].look ?? i], id = `gpg${i}`; const w = h("span", { class: "gp-shape" }); w.innerHTML = `<svg viewBox="${box.join(" ")}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${L.trim.map((c, j) => `<stop offset="${j / (L.trim.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient></defs><path d="${d}" fill="none" stroke="#0007" stroke-width="22" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="url(#${id})" stroke-width="12" stroke-linejoin="round"/></svg>`; return w; };
  const meter = (n, name) => h("span", { class: "gp-stat" }, h("small", { text: name }), h("i", {}, ...[1, 2, 3, 4, 5].map(i => h("s", { class: i <= n ? "on" : "" }))));
  function tracks() { return h("div", { class: "gp-tracks" }, ...TRACKS.map((t, i) => { const gone = done.includes(i), v = who.filter(w => w.vote === i).length, on = me()?.vote === i; return h("button", { type: "button", class: "gp-track" + (on ? " on" : "") + (gone ? " gone" : ""), disabled: gone, "aria-pressed": String(on), onclick: () => { tx({ t: "vote", i }); sfx?.play("card"); } }, trackSvg(i), h("b", { text: t.name }), h("small", { text: gone ? "Already raced" : t.about }), v ? h("em", { text: v === 1 ? "1 vote" : `${v} votes` }) : null); })); }
  const readyB = (label = "I'm ready") => { const r = me()?.ready; return h("button", { class: "dd-go gp-ready" + (r ? " on" : ""), type: "button", text: r ? "Waiting for the others" : label, onclick: () => { tx({ t: "ready", on: !r }); sfx?.play("card"); } }); };
  let tab = "kart", pushI = Number(store.get("gp-push")) || 0, pushFor = -1;
  function drawPanel() {
    const w = me(); if (!w || ph === "race") return; const keep = panel.querySelector(".gp-scroll")?.scrollTop ?? 0, left = h("span", { class: "gp-left" });
    if (ph === "pick") {
      const pick = o => { tx({ t: "pick", driver: w.driver, body: w.body, paint: w.paint, ...o }); Object.assign(w, o); sfx?.play("card"); drawPanel(); }, b = BODY[w.body];
      panel.replaceChildren(h("div", { class: "gp-pick" }, h("div", { class: "gp-head" }, h("h2", { text: tab === "kart" ? "Pick your ride" : "Vote for a track" }), left), h("div", { class: "gp-tabs", role: "tablist" }, ...[["kart", "Kart"], ["track", "Track"]].map(([k, t]) => h("button", { type: "button", role: "tab", "aria-selected": String(tab === k), class: tab === k ? "on" : "", text: t, onclick: () => { tab = k; drawPanel(); } }))),
        h("div", { class: "gp-scroll" }, ...(tab === "kart" ? [
          h("div", { class: "gp-row drv" }, ...Object.entries(DRIVER).map(([id, [name]]) => h("button", { type: "button", class: w.driver === id ? "on" : "", "aria-pressed": String(w.driver === id), onclick: () => pick({ driver: id }) }, pic(id), h("b", { text: name })))),
          h("div", { class: "gp-row krt" }, ...BODY.map(([name], i) => h("button", { type: "button", class: w.body === i ? "on" : "", "aria-pressed": String(w.body === i), onclick: () => pick({ body: i }) }, pic(`kart${i}p${w.paint}`), h("b", { text: name })))),
          h("div", { class: "gp-stats" }, meter(b[1], "Top speed"), meter(b[2], "Pickup"), meter(b[3], "Handling")),
          h("div", { class: "dd-paint" }, ...PAINT.map((c, i) => h("button", { type: "button", class: w.paint === i ? "on" : "", "aria-label": `Paint ${i + 1}`, "aria-pressed": String(w.paint === i), style: { background: c }, onclick: () => pick({ paint: i }) }))),
          TOUCH ? null : h("label", { class: "dd-check" }, h("input", { type: "checkbox", checked: auto, onchange: e => { auto = e.target.checked; store.set("gp-auto", auto ? "1" : "0"); } }), " Hold the gas for me"),
          h("p", { class: "gp-how", text: TOUCH ? "Drag on the left to steer. Hold Drift through a corner and let go for a boost." : "A and D steer, Shift drifts, Space uses your item. Hold a drift through a corner, then let go for a boost." })
        ] : [tracks()])), readyB()));
    } else {
      const last = race >= 3, order = [...who].sort((a, b) => b.pts - a.pts || b.wins - a.wins), got = id => results.find(r => r.id === id); if (pushFor !== race) { pushFor = race; if (last) { pushI++; store.set("gp-push", String(pushI % PUSH.length)); } } const p = PUSH[pushI % PUSH.length];
      panel.replaceChildren(h("div", { class: "gp-pick board" + (last ? " last" : "") }, h("div", { class: "gp-head" }, h("h2", { text: last ? (order[0]?.id === you ? "You won the Grand Prix!" : `${order[0]?.name} wins the Grand Prix`) : `Race ${race} of 3` }), left), h("div", { class: "gp-scroll" },
        h("div", { class: "gp-table" }, ...order.map((o, i) => { const r = got(o.id); return h("div", { class: o.id === you ? "me" : "" }, h("i", { text: String(i + 1) }), pic(o.driver), h("span", { text: o.name }), h("small", { text: r ? nth(r.place) : "" }), h("em", { text: r ? `+${[15, 12, 10, 8, 6, 4, 2, 1][r.place - 1] ?? 0}` : "" }), h("b", { text: String(o.pts) })); })),
        pay ? h("p", { class: "gp-pay" }, pic("coin"), ` ${pay.coins} coins${pay.gems ? " and a gem" : ""} went to your Desk Derby garage`) : null,
        last ? (store.get("dd-quiet") === "1" ? null : h("div", { class: "dd-push" }, h("div", {}, h("b", { text: p[0] })), h("button", { type: "button", text: p[1], onclick: () => { const u = p[2](document.body.dataset.client || ""); if (window.__svcOpenLink) window.__svcOpenLink(u); else window.open(u, "_blank", "noopener"); } }))) : h("h3", { text: "Where to next?" }), last ? null : tracks()), last ? null : readyB("Next race")));
    }
    const sc = panel.querySelector(".gp-scroll"); if (sc) sc.scrollTop = keep;
  }
  /** the winners' podium, right on the start line */
  function stage() { if (!bits) return; podium = new T.Mesh(art.geo("podium"), art.toy()); const s = 16, [x, z] = G.at(s, 0); podium.position.set(x, G.road(s, 0), z); podium.rotation.y = -G.way(s) + Math.PI; podium.castShadow = podium.receiveShadow = true; const cup = new T.Mesh(art.geo("trophy"), art.toy()); cup.position.set(0, 5.6, 0); cup.scale.setScalar(0.62); podium.add(cup); podium.userData.cup = cup; scene.add(podium); snap = true; }

  // ---- numbers on the screen ----
  let mapDots = new Map(), mapSvg = null, listSig = "", listT = 0;
  function drawMap() { const { d, box } = shape(wi); map.innerHTML = `<svg viewBox="${box.join(" ")}" aria-hidden="true"><path d="${d}" fill="none" stroke="#0a0a18" stroke-opacity=".7" stroke-width="20" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="7" stroke-linejoin="round"/></svg>`; mapSvg = map.firstChild; mapDots = new Map(); }
  function dot(o, x, z) { let c = mapDots.get(o.id); if (!c && mapSvg) { c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); const w = who.find(q => q.id === o.id); c.setAttribute("r", o.id === you ? "12" : "9"); c.setAttribute("fill", PAINT[w?.paint ?? 0]); c.setAttribute("stroke", o.id === you ? "#fff" : "#0a0a18"); c.setAttribute("stroke-width", o.id === you ? "5" : "3"); mapSvg.append(c); mapDots.set(o.id, c); } c?.setAttribute("cx", x.toFixed(1)); c?.setAttribute("cy", z.toFixed(1)); }
  const ICON = { can: "can", rocket: "rocket", key: "keycap", bubble: "bubble", magnet: "magnet", lag: "lag" };
  function drawSlot(id = myItem) { slot.replaceChildren(...(id ? [pic(ICON[id]), uses > 1 && id === myItem ? h("em", { text: `×${uses}` }) : null].filter(Boolean) : [])); slot.classList.toggle("has", Boolean(id)); if (id && !rollT) slot.setAttribute("aria-label", `Use ${ITEM[id][0]}: ${ITEM[id][1]} (Space)`); }
  function numbers(dt) {
    const rank = S ? [...S.k].sort((a, b) => (a[8] && b[8] ? a[8] - b[8] : a[8] ? -1 : b[8] ? 1 : b[7] - a[7])) : [], at = rank.findIndex(a => a[0] === you) + 1, mine = rank[at - 1];
    if (at && placeEl.dataset.p !== String(at)) { placeEl.dataset.p = at; placeEl.replaceChildren(String(at), h("sup", { text: nth(at).slice(-2) })); }
    const lap = clamp(Math.floor((mine?.[7] ?? 0) / G.len) + 1, 1, LAPS); if (lap !== K.lap) { if (lap > K.lap && ph === "race") { pop(lap === LAPS ? "Final lap!" : `Lap ${lap}`, "big"); sfx?.sample("vibraphone_level_complete", { vol: 0.4 }); } K.lap = lap; } lapEl.textContent = `Lap ${lap}/${LAPS}`; timeEl.textContent = clock(Math.max(0, (K.fin ? (K.finT ??= now()) : (K.finT = undefined, now())) - startAt));
    const v = Math.abs(K.v) * 2.6; mph.textContent = String(Math.round(v)); dialOn.style.strokeDasharray = `${Math.min(100, v / 1.2)} 100`; dial.classList.toggle("hot", K.boost > 0);
    if (rollT > 0) { rollT -= dt; if (rollT <= 0) { rollT = 0; drawSlot(); if (myItem) pop(ITEM[myItem][0]); } else if (Math.floor(rollT * 14) !== slowB) { slowB = Math.floor(rollT * 14); drawSlot(Object.keys(ITEM)[Math.abs(slowB) % 6]); } }
    listT -= dt; if (listT <= 0) { listT = 0.25; const k = rank.map(a => a[0] + (a[8] ? "f" : "")).join(); if (k !== listSig) { listSig = k; list.replaceChildren(...rank.map((a, i) => { const w = who.find(q => q.id === a[0]); return w ? h("div", { class: a[0] === you ? "me" : "" }, h("i", { text: String(i + 1) }), h("s", { style: { background: PAINT[w.paint] } }), h("span", { text: w.name })) : null; }).filter(Boolean)); } }
  }
  function countdown() { const l = startAt - now(), c = Math.ceil(l / 1000); if (l > 3900) { if (counted !== 8) { counted = 8; big.className = "gp-big title on"; big.replaceChildren(h("b", { text: TRACKS[wi]?.name ?? "" }), h("small", { text: `Race ${race} of 3` })); } } else if (l > 0) { if (c !== counted && c <= 3) { counted = c; big.className = "gp-big num on"; big.replaceChildren(h("b", { text: String(c) })); sfx?.sample("pop_2", { vol: 0.7, rate: 0.8 }); } else if (c > 3 && counted === 8) { counted = 7; big.className = "gp-big"; } } else if (counted !== 0) { counted = 0; if (l > -1500) { big.className = "gp-big go on"; big.replaceChildren(h("b", { text: "Go!" })); sfx?.play?.("go"); sfx?.sample("whoosh_1", { vol: 0.6 }); setTimeout(() => { if (!K.fin) big.className = "gp-big"; }, 800); } else big.className = "gp-big"; } }

  // ---- the motor: two rough waves that climb with your speed ----
  let au = null; function motor() { const vol = ph === "race" && !document.hidden && !menu.isOpen ? settings.master * settings.effects * 0.045 : 0; if (!au) { if (!vol || !navigator.userActivation?.hasBeenActive) return; try { const c = new AudioContext(), a = c.createOscillator(), b = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); a.type = "sawtooth"; b.type = "square"; f.type = "lowpass"; g.gain.value = 0; a.connect(f); b.connect(f); f.connect(g); g.connect(c.destination); a.start(); b.start(); au = { c, a, b, f, g }; } catch { au = { none: true }; } } if (au.none) return; const q = Math.abs(K.v) / 30, hz = 46 + q * 86 + (K.boost > 0 ? 26 : 0) + (K.drift ? Math.sin(performance.now() / 45) * 3 : 0), t = au.c.currentTime; au.a.frequency.setTargetAtTime(hz, t, 0.05); au.b.frequency.setTargetAtTime(hz * 0.502, t, 0.05); au.f.frequency.setTargetAtTime(260 + q * 700, t, 0.08); au.g.gain.setTargetAtTime(vol, t, 0.1); }
  let tune = null; function music() { tune ??= sfx?.loop?.("bgm_day", 0.2); }

  // ---- drawing ----
  function size() { const w = host.clientWidth || 800, hh = host.clientHeight || 450; renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); } const ro = new ResizeObserver(size); ro.observe(host); size();
  const cam = new T.Vector3(0, 6, 12), look = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3(), eye = { x: 0, z: 0, fx: 0, fz: -1 }; let last = performance.now(), raf = 0, snap = true, gone = 0, camH = 0, bankV = 0, vis = 0, fovV = 60;
  let step = TOUCH ? 1 : 0, slowFor = 0, ratio = 0;
  function pace(ms) { if (!ready || document.hidden || ms > 250) return; slowFor = Math.max(0, slowFor + (ms > 21 ? ms : -ms * 1.5)); if (slowFor > 1800 && step < 4) { step++; slowFor = 0; ratio = 0; } const want = renderer.getPixelRatio(); if (ratio && want !== ratio) ratio = 0; if (!ratio) { const base = Math.min(2, window.devicePixelRatio || 1) * ({ low: 0.6, medium: 0.8, custom: settings.scale }[settings.quality] ?? 1); renderer.setPixelRatio(Math.max(0.5, base * [1, 0.85, 0.7, 0.62, 0.5][step])); ratio = renderer.getPixelRatio(); } }
  function paint() { if (!ready || !road) return; const low = step > 2 || settings.quality === "low" || (settings.quality === "custom" && settings.scale < 0.7); shot.draw({ focus: camera.position.distanceTo(podium ? podium.position : v2.set(K.x, K.y, K.z)), speed: ph === "race" ? clamp((K.v - 27) / 22, 0, 1) : 0, time: performance.now() / 1000, rich: !low, light: step > 0, spread: ph === "race" ? 0.14 : 0.4 }); }
  function frame(t) { raf = requestAnimationFrame(frame); if (!canvas.isConnected) { if (++gone > 30) out.destroy(); return; } gone = 0; pace(t - last); tick(Math.min(0.05, (t - last) / 1000), t); last = t; paint(); }
  /** where another kart is: a moment in the past, between two things the server said */
  function where(o, t) { const b = o.buf; if (!b.length) return null; let i = b.length - 1; while (i > 0 && b[i - 1].t > t) i--; const q = b[i], p = b[i - 1]; if (!p || t >= q.t) { const e = clamp((t - q.t) / 1000, 0, 0.25); return { ...q, x: q.x + Math.sin(q.h) * q.v * e, z: q.z - Math.cos(q.h) * q.v * e }; } const k = clamp((t - p.t) / (q.t - p.t || 1), 0, 1); return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, z: p.z + (q.z - p.z) * k, h: p.h + turn(q.h - p.h) * k, v: p.v + (q.v - p.v) * k, f: q.f }; }
  function tick(dt, ms) {
    const t = ms / 1000; if (!ready || !road || !S || !you) return; art.world.time.value = t % 1000; const racing = ph === "race";
    if (racing) { countdown(); const n = Math.max(1, Math.ceil(dt / 0.0125)); for (let i = 0; i < n; i++) drive(dt / n); sendT -= dt; if (sendT <= 0 && now() >= startAt - 150 && wi === S.track) { sendT = 0.05; tx({ t: "s", p: [K.x, K.y, K.z, K.h, K.v, K.s, K.d, (K.drift > 0 ? 1 : K.drift < 0 ? 2 : 0) | (K.boost > 0 ? 4 : 0) | (K.ground ? 0 : 8)].map(v => Math.round(v * 100) / 100) }); } numbers(dt); }
    motor(); shake = Math.max(0, shake - dt * 1.8); sq = Math.max(0, sq - dt * 3);
    const tall = camera.aspect < 0.9, top3 = podium ? [...who].sort((a, b) => b.pts - a.pts || b.wins - a.wins) : null;
    // my kart, then everyone else's
    const tilt = (x, z, s, d, hd, ground, vy) => { const f = 0.9, a = Math.sin(hd), b = -Math.cos(hd), T2 = G.mix(G.tx, s), Z2 = G.mix(G.tz, s), al = a * T2 + b * Z2, ac = -a * Z2 + b * T2, g = (q, e) => G.ground(s + q * al * e, d + q * ac * e); return ground ? [Math.atan2(g(f, 1) - g(-f, 1), 2 * f), -Math.atan2(G.road(s - 0.8 * ac, d + 0.8 * al) - G.road(s + 0.8 * ac, d - 0.8 * al), 1.6) * -1] : [clamp(vy * 0.03, -0.4, 0.4), 0]; };
    road.begin(eye, t);
    for (const o of others.values()) {
      outfit(o); if (!o.kart) continue; const flags = flagsOf(o.id);
      if (podium) { const i = top3.findIndex(w => w.id === o.id), spot = [[0, 2.24, 0], [-3.1, 1.64, 0], [3.1, 1.24, 0]][i]; if (!spot) { o.kart.g.visible = false; continue; } v1.set(...spot); podium.localToWorld(v1); const hd = -podium.rotation.y + Math.PI + [0.45, 0.2, -0.25][i]; wear(o, t, 0, { x: v1.x, y: v1.y + Math.abs(Math.sin(t * 5 + i)) * 0.12, z: v1.z, h: hd, v: 0, steer: Math.sin(t * 2 + i) * 0.4, pitch: 0, roll: 0, lean: Math.sin(t * 5 + i) * 0.05, spin: 0, flags: 0 }); o.kart.g.scale.setScalar(0.92); if (o.label) o.label.visible = true; continue; }
      o.kart.g.scale.setScalar(1);
      if (o.id === you) {
        const lean = K.drift ? K.drift * 0.1 : K.steer * 0.13 * Math.min(1, K.v / 20); bankV += (lean - bankV) * Math.min(1, dt * 9); vis += ((K.drift ? K.drift * 0.42 : 0) - vis) * Math.min(1, dt * 9); const [pi, ro2] = tilt(K.x, K.z, K.s, K.d, K.h, K.ground || K.hop, K.vy); K.pit = (K.pit ?? 0) + (pi - (K.pit ?? 0)) * Math.min(1, dt * 14); K.rol = (K.rol ?? 0) + (ro2 - (K.rol ?? 0)) * Math.min(1, dt * 14); const sp = (K.spin > 0 ? (1 - K.spin / 1.15) * 12.56 : 0) + (K.trick && !K.ground ? (K.trick = Math.min(7.28, K.trick + dt * 13)) - 1 : 0);
        wear(o, t, dt, { x: K.x, y: K.y, z: K.z, h: K.h + vis, v: K.v, steer: K.drift ? -K.drift * 0.3 + K.steer * 0.5 : K.steer, pitch: K.pit, roll: K.rol, lean: bankV, spin: sp, flags, sq }); o.at = K; dot(o, K.x, K.z); if (K.boost > 0) flame(K.x, K.y, K.z, K.h + vis); if (K.y > G.road(K.s, K.d) + 0.2 && !K.fall) road.under(K.x, G.ground(K.s, K.d), K.z, 1, K.s);
        if (racing) { mark(K.drift && K.ground); const lv = LEVELS.filter(q => K.charge >= q[0]).pop(); if (K.drift && K.ground) for (const sd of [-0.8, 0.8]) { const hd = K.h + vis, x = K.x - Math.sin(hd) * 0.9 + Math.cos(hd) * sd, z = K.z + Math.cos(hd) * 0.9 + Math.sin(hd) * sd; if (lv) spray(x, K.y + 0.1, z, 1, [lv[2], lv[2], "#ffffff"], { up: 4, out: 2.2, size: 0.09, life: 0.3, hot: 7 }); if (Math.random() < 0.4) puff(x, K.y + 0.2, z, LOOK[G.look].smoke, { size: 0.6, life: 0.5, a: 0.3 }); } else if (K.ground && K.v > 12 && Math.random() < dt * 14) puff(K.x - Math.sin(K.h) * 1.1 + (Math.random() - 0.5), K.y + 0.15, K.z + Math.cos(K.h) * 1.1, LOOK[G.look].smoke, { size: 0.4, life: 0.4, a: 0.14 }); driftB.style.setProperty("--c", K.drift && lv ? lv[2] : ""); }
        continue;
      }
      const p = where(o, now() - 115); if (!p) continue; const f = G.find(p.x, p.z, o.a[7], 24); o.s = f.s; const y = Math.max(p.y, G.ground(f.s, f.d)), air = p.y > G.ground(f.s, f.d) + 0.25, dv = turn(p.h - (o.h0 ?? p.h)) / Math.max(0.001, dt); o.h0 = p.h; o.st = (o.st ?? 0) + (clamp(dv * 0.7, -1, 1) - (o.st ?? 0)) * Math.min(1, dt * 7); o.vis = (o.vis ?? 0) + ((p.f & 1 ? 0.35 : p.f & 2 ? -0.35 : 0) - (o.vis ?? 0)) * Math.min(1, dt * 8); const [pi, ro2] = tilt(p.x, p.z, f.s, f.d, p.h, !air, 0); o.pit = (o.pit ?? 0) + (pi - (o.pit ?? 0)) * Math.min(1, dt * 12); o.sp = flags & 2 ? (o.sp ?? 0) + dt * 11 : 0;
      o.at = { x: p.x, y, z: p.z, v: p.v }; wear(o, t, dt, { x: p.x, y, z: p.z, h: p.h + o.vis, v: p.v, steer: o.st, pitch: o.pit, roll: ro2, lean: o.st * 0.12, spin: o.sp, flags }); dot(o, p.x, p.z); if (flags & 8) flame(p.x, y, p.z, p.h); if (p.f & 3 && Math.random() < 0.3) puff(p.x, y + 0.2, p.z, LOOK[G.look].smoke, { size: 0.6, life: 0.5, a: 0.25 });
      const far = Math.hypot(p.x - K.x, p.z - K.z); o.label.visible = racing ? far > 5 && far < 60 : true; o.label.material.opacity = clamp((far - 5) / 4, 0, 0.9);
    }
    for (const [id, o] of others) if (!S.k.some(a => a[0] === id)) { if (o.kart) { scene.remove(o.kart.g); o.kart.drop(); } mapDots.get(id)?.remove(); others.delete(id); }
    for (const q of S.tr) road.put("keys2", q[1], q[2] + 0.02, q[3], q[0], 1.25); for (const q of S.sh) { const e = clamp((now() - S.now) / 1000, 0, 0.2) * 48, hd = q[4]; road.put("rocket", q[1] + Math.sin(hd) * e, q[2] + 0.9, q[3] - Math.cos(hd) * e, -hd, 0.9, -Math.PI / 2, 0); puff(q[1], q[2] + 0.9, q[3], Math.random() < 0.5 ? "#ff7a1f" : "#b9b2c0", { size: 0.6, life: 0.5, a: 0.6, grow: 2, hot: 2 }); }
    road.end(); fx.move(dt); if (podium) { podium.userData.cup.rotation.y = t; podium.userData.cup.position.y = 5.7 + Math.sin(t * 2) * 0.12; if (Math.random() < dt * 5) { v1.set((Math.random() - 0.5) * 9, 7.5, 1.5); podium.localToWorld(v1); spray(v1.x, v1.y, v1.z, 8, ["#ff4fa3", "#4dd8ff", "#ffd23f", "#3ddc97", "#b14cff"], { up: 3, out: 4, size: 0.18, life: 2.6, grav: 5 }); } }
    // ---- the camera ----
    let k = 7, fov = tall ? 72 : 62; const boosting = K.boost > 0 ? 1 : 0;
    if (podium) { const a = Math.sin(t * 0.3) * 0.35, dst = tall ? 17 : 12.5; v1.set(Math.sin(a) * dst + (tall ? 0 : 0), 4.6, Math.cos(a) * dst); podium.localToWorld(v1); v2.set(tall ? 0 : 3.4, tall ? 0 : 2.6, 0); podium.localToWorld(v2); k = 3; fov = 50; }
    else if (!racing || (K.fin && !big.classList.contains("fin"))) { const a = racing ? t * 0.35 : -K.h + 2.55 + Math.sin(t * 0.3) * 0.2, flat = (host.clientHeight || 500) < 480, dst = tall ? 8.4 : racing ? 9 : flat ? 8.4 : 6.6; v1.set(K.x + Math.sin(a) * dst, K.y + (racing ? 3.6 : 1.9), K.z + Math.cos(a) * dst); const sx = tall || racing ? 0 : flat ? 3.3 : 1.9; v2.set(K.x - Math.cos(a) * -sx, K.y + (tall && !racing ? -1.7 : 0.8), K.z - Math.sin(a) * sx); k = 4; fov = 52; }
    else { if (snap) camH = K.m; const c0 = K.fall ? camH : K.v < -1 ? K.h : K.m + turn(K.h - K.m) * 0.55; camH += turn(c0 - camH) * Math.min(1, dt * (K.drift ? 4.2 : 6.5)); const dst = (tall ? 7.6 : 6.3) + boosting * 0.9 + clamp(K.v / 30, 0, 1) * 0.7, up = tall ? 3.7 : 2.95; const intro = clamp((startAt - now() - 3600) / 2600, 0, 1), a = camH + intro * intro * 2.4; v1.set(K.x - Math.sin(a) * (dst + intro * 9), (K.fall ? cam.y : K.y + up + intro * 6), K.z + Math.cos(a) * (dst + intro * 9)); const lh = camH; v2.set(K.x + Math.sin(lh) * 6 * (1 - intro), K.y + 1.15 + clamp(K.vy, -4, 4) * 0.05, K.z - Math.cos(lh) * 6 * (1 - intro)); k = 15; fov += boosting * 11 + clamp((K.v - 20) / 14, 0, 1) * 5; }
    if (snap) { cam.copy(v1); look.copy(v2); snap = false; fovV = fov; } const e = 1 - Math.exp(-dt * k); cam.lerp(v1, e); look.lerp(v2, e); if (racing && !K.fin && !K.fall) { cam.x += (v1.x - cam.x) * 0.6; cam.z += (v1.z - cam.z) * 0.6; look.x += (v2.x - look.x) * 0.6; look.z += (v2.z - look.z) * 0.6; }
    camera.position.copy(cam); if (shake && !CALM.matches) { camera.position.x += Math.sin(t * 71) * shake * 0.25; camera.position.y += Math.sin(t * 93) * shake * 0.25; } camera.lookAt(look); fovV += (fov - fovV) * Math.min(1, dt * 5); if (Math.abs(camera.fov - fovV) > 0.05) { camera.fov = fovV; camera.updateProjectionMatrix(); }
    v1.copy(look).sub(cam).setY(0).normalize(); eye.x = cam.x; eye.z = cam.z; eye.fx = v1.x; eye.fz = v1.z; const kl = LOOK[G.look].key[2], rl = LOOK[G.look].rim[2], cx = K.x + v1.x * 14, cz = K.z + v1.z * 14, cy = K.y; if (podium) { sun.target.position.copy(podium.position); } else sun.target.position.set(Math.round(cx), cy, Math.round(cz)); sun.position.copy(sun.target.position).add(v2.set(kl[0], kl[1], kl[2])); rim.target.position.copy(sun.target.position); rim.position.copy(sun.target.position).add(v2.set(rl[0], rl[1], rl[2]));
    if (!racing) { const l = panel.querySelector(".gp-left"); if (l) l.textContent = `${Math.max(0, Math.ceil((until - now()) / 1000))}s`; }
  }
  sfx?.preload?.(["whoosh_1", "coin_collect", "crunch_quick", "pop_2", "wood_small_drop", "harsh_thud", "impact_heavy_dull", "land_in_dirt", "vibraphone_level_complete", "swipe", "item_equip", "fire_lighting", "synth_error"]);
  connect(); raf = requestAnimationFrame(frame); drawSlot();
  const out = { K, tick, paint, hear, get ready() { return ready && Boolean(S) && joined; }, get ph() { return ph; }, get G() { return G; }, keys: o => { if ("l" in o) keyL = o.l; if ("r" in o) keyR = o.r; if ("drift" in o) driftOn = o.drift; if ("use" in o) use(); }, send: tx, setTrack,
    destroy() { dead = true; busy++; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKey); tune?.stop(); au?.c?.close?.(); try { ws?.close(); } catch { /* fine */ } menu.done(); road?.destroy(); for (const o of others.values()) o.kart?.drop(); const U = art.world; U.near.value = 95; U.far.value = 215; U.low.value = 0.012; shot.destroy(); pmrem.dispose(); renderer.dispose(); host.replaceChildren(); } };
  return out;
}
