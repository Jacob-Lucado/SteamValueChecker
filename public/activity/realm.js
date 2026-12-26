// Blocklands in the player's browser. The terrain is built right here from the world's seed (the same way the server
// builds it), cut into 16 x 16 chunks and turned into meshes a few at a time so the game never stalls. You move
// yourself; everyone else, the monsters and their arrows come from the server ten times a second.
import * as T from "./three-0.187-full.js";
import { makeGfx, makeMotes } from "./gfx.js";
import { voxGeo } from "./voxkit.js";
import { useMenu, onSettings, settings } from "./gamemenu.js";
import { makeWorld, moveBody, boxHits, raycast, solid, opaque, placeable, ANIMALS, TRADES, isLight, CHEST_SLOTS, ARROW, needsFloor, digTime, damageOf, itemName, stackOf, daylight, isNight,
  BLOCKS, ITEMS, RECIPES, MOBS, ARMOR_SLOTS, B, CH, H, REACH, MAX_HP, PLAYER, LOOT, RARITY, ckey } from "./realmworld.js";

// replaceChildren would print a skipped (null) piece as the word "null"
const fill = (el, ...kids) => el.replaceChildren(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
const touchy = () => window.matchMedia?.("(pointer: coarse)").matches;
// The block textures ride along in this file (they're tiny), so they can never be held up or blocked on the way in.
// the block textures: 64px each, 16 x 16 to a sheet (most are from Wolf's texture pack)
const ATLAS = "art/realm-atlas.png?v=6";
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
const MAT = { stone: { brk: ["stone_on_stone", "brick_on_brick", "bricks_crunchy"], put: "bricks_place", step: "step_stone_" }, dirt: { brk: ["shovel_dig", "land_in_dirt"], put: "land_in_dirt", step: "step_gravel_" },
  grass: { brk: ["grass_shuffle", "land_in_grass"], put: "land_in_grass", step: "step_grass_" }, sand: { brk: ["land_in_sand"], put: "land_in_sand", step: "step_gravel_" },
  snow: { brk: ["land_in_sand"], put: "land_in_sand", step: "step_soft_" },
  wood: { brk: ["wood", "wood_2", "wood_on_wood"], put: "wood_small_drop", step: "step_wood_" }, leaves: { brk: ["leaves_chop", "leaf_scrunch_1", "leaf_scrunch_3"], put: "leaves_rustle", step: "step_soft_" },
  glass: { brk: ["glass_ping_big", "glass_ping_small"], put: "glass_ping_small", step: "step_stone_" } };
const matOf = id => (id === B.SNOW ? MAT.snow : MAT[BLOCKS[id]?.sound] ?? MAT.stone);
const pick = a => a[Math.floor(Math.random() * a.length)];

export function mountRealm(host, { h, match, token, sfx, onLeave, races = null }) {
  const snd = (name, o) => sfx?.sample?.(name, o);
  sfx?.preload?.(["stone_on_stone", "brick_on_brick", "bricks_place", "shovel_dig", "land_in_dirt", "grass_shuffle", "land_in_grass", "land_in_sand", "wood", "wood_2", "wood_on_wood", "wood_small_drop",
    "leaf_scrunch_1", "leaf_scrunch_2", "leaf_scrunch_3", "glass_ping_small", "punch", "punch_2", "sword_slice", "swipe", "crunch_quick", "bone_snap", "splat_quick", "whoosh_1", "cork_stabbed", "munching_food", "explosion_large", "explosion_medium", "fire_lighting", "door_open", "door_close", "elastic_twang", "throw", "harsh_thud", "impact_heavy_dull", "impact_wet", "stone_rumble", "drink_slurp", "heart_collect", "human_gulp", "water_splashing", "leaves_chop", "leaves_rustle", "bricks_crunchy", "glass_ping_big",
    ...["grass", "gravel", "stone", "wood", "soft"].flatMap(m => [1, 2, 3, 4].map(i => `step_${m}_${i}`)),
    "item_equip", "weapon_equip", "wood_small_gather", "pop_2", "chest_open", "creaky_door_short", "coin_collect", "gem_collect", "splash_quick", "human_breathe_out", "horror_sting", "harpsichord_chime_positive",
    "land_in_dirt"]);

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
  fill(host, canvas, hud); host.style.setProperty("--atlas", `url("${ATLAS}")`);

  // ---- scene ----
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(touchy() ? 1.25 : 1.75, window.devicePixelRatio || 1)); renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(); const skyCol = new T.Color(0x8ec8ff); scene.background = skyCol.clone();
  const camera = new T.PerspectiveCamera(72, 16 / 9, 0.05, 400); scene.add(camera);
  const hemi = new T.HemisphereLight(0xffffff, 0x4a4030, 1.4); scene.add(hemi);
  const sun = new T.DirectionalLight(0xfff1d8, 1.4); scene.add(sun, sun.target);
  let RD = touchy() ? 4 : 6, FAR = RD * CH;
  const SH = touchy() ? 1024 : 2048, SPAN = touchy() ? 26 : 38, shT = new T.WebGLRenderTarget(SH, SH, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); shT.depthTexture = new T.DepthTexture(SH, SH, T.UnsignedIntType);
  const uni = { uShadow: { value: shT.depthTexture }, uShM: { value: new T.Matrix4() }, uShOn: { value: 0 }, uKey: { value: new T.Vector3(0, 1, 0) }, uKeyC: { value: new T.Color(1, 1, 1) }, map: { value: null }, uSky: { value: new T.Color(1, 1, 1) }, uFog: { value: skyCol.clone() }, uNear: { value: FAR * 0.55 }, uFar: { value: FAR - 6 }, uAlpha: { value: 1 },
    uTime: { value: 0 }, uFlick: { value: 1 }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uSunAmt: { value: 1 }, uTop: { value: new T.Color(0x3f7fe0) } };
  // the world's shaders. Plants sway in the breeze, torchlight flickers a little, and water moves, catches the sky and glints in the sun.
  const VERT = kind => `attribute vec3 aL; uniform float uTime; centroid varying vec2 vUv; varying vec3 vL; varying float vFog; varying vec3 vW;
    void main() { vUv = uv; vL = aL; vec4 w = modelMatrix * vec4(position, 1.0);
      ${kind === "sway" ? "if (fract(uv.y * 16.0) > 0.5) { float s = sin(uTime * 1.7 + w.x * 0.7 + w.z * 0.45) + 0.4 * sin(uTime * 3.1 + w.z * 1.3); w.x += s * 0.055; w.z += s * 0.035; }" : ""}
      ${kind === "water" ? "w.y += (sin(uTime * 1.3 + w.x * 0.9) * 0.5 + sin(uTime * 1.7 + w.z * 1.1 + w.x * 0.3) * 0.5) * 0.045 - 0.06;" : ""}
      vW = w.xyz; vec4 mv = viewMatrix * w; vFog = length(mv.xyz); gl_Position = projectionMatrix * mv; }`;
  // daylight from the open sky, the sun (or moon) with real shadows, and torchlight on top
  const LIGHT = `vec3 nW = normalize(cross(dFdx(vW), dFdy(vW))); float nl = NL; float sh = 1.0;
      if (uShOn > 0.5 && nl > 0.0) { vec4 q = uShM * vec4(vW + nW * 0.06, 1.0); vec3 p = q.xyz * 0.5 + 0.5; float e = max(abs(q.x), abs(q.y)); if (e < 0.98 && p.z < 1.0) { float s = 0.0, a = 6.283 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); vec2 px = vec2(1.3 / ${SH.toFixed(1)}); for (int i = 0; i < 7; i++) { float k = sqrt((float(i) + 0.5) / 7.0); a += 2.39996; s += step(p.z - 0.0009, texture2D(uShadow, p.xy + vec2(cos(a), sin(a)) * k * px * 1.6).x); } sh = mix(s / 7.0, 1.0, smoothstep(0.82, 0.98, e)); } }
      float open = smoothstep(0.42, 0.98, vL.y); vec3 light = uSky * vL.y * (0.5 + 0.24 * max(nW.y, 0.0)) * vec3(0.86, 0.98, 1.2) + uKeyC * nl * sh * open + pow(vL.z, 1.7) * uFlick * vec3(2.3, 1.12, 0.42) + vec3(0.05, 0.058, 0.085);`;
  // the haze in the distance glows a little toward the sun
  const GRADE = `vec3 eyeD = normalize(vW - cameraPosition); vec3 haze = uFog + uKeyC * pow(max(dot(eyeD, uKey), 0.0), 8.0) * 0.22;`;
  const HEAD = `uniform sampler2D map; uniform vec3 uSky; uniform vec3 uFog; uniform vec3 uTop; uniform float uNear; uniform float uFar; uniform float uAlpha; uniform float uTime; uniform float uFlick; uniform vec3 uSunDir; uniform float uSunAmt; uniform sampler2D uShadow; uniform mat4 uShM; uniform float uShOn; uniform vec3 uKey; uniform vec3 uKeyC; centroid varying vec2 vUv; varying vec3 vL; varying float vFog; varying vec3 vW;`;
  const FRAG = (cut, plant) => `${HEAD}
    void main() { vec4 c = texture2D(map, vUv); ${cut ? "if (c.a < 0.5) discard;" : ""}
      ${LIGHT.replace("NL", plant ? "0.62" : "max(dot(nW, uKey), 0.0)")}
      ${plant ? "" : `// the picture's own light and dark, read as bumps up close
      if (vFog < 26.0) { vec2 px = 1.0 / vec2(textureSize(map, 0)); float a = dot(c.rgb, vec3(0.4)), dx = a - dot(texture2D(map, vUv + vec2(px.x * 0.5, 0.0)).rgb, vec3(0.4)), dy = a - dot(texture2D(map, vUv + vec2(0.0, px.y * 0.5)).rgb, vec3(0.4)); light *= 1.0 + clamp((dx + dy) * 1.6, -0.28, 0.32) * (1.0 - vFog / 26.0); }`}
      vec3 col = c.rgb * mix(vL.x, 1.0, 0.25) * light; ${GRADE} col = mix(col, haze, smoothstep(uNear, uFar, vFog));
      gl_FragColor = vec4(min(col, vec3(12.0)), ${cut ? "1.0" : "uAlpha * max(c.a, 0.55)"});
      #include <colorspace_fragment>
    }`;
  const WATER = `${HEAD}
    void main() { vec4 c = texture2D(map, vUv);
      ${LIGHT.replace("NL", "max(uKey.y, 0.0)")}
      // a wavy surface normal, the sky it reflects, and the sun's glint off it
      vec2 p = vW.xz; float t = uTime;
      vec3 n = normalize(vec3(cos(t * 1.3 + p.x * 0.9) * 0.05 + cos(t * 2.3 + p.x * 2.1 + p.y * 1.7) * 0.03, 1.0, cos(t * 1.7 + p.y * 1.1 + p.x * 0.3) * 0.05 + cos(t * 2.9 + p.y * 2.6 - p.x * 1.2) * 0.03));
      vec3 v = normalize(cameraPosition - vW); float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      vec3 r = reflect(-v, n); vec3 skyRef = mix(uFog, uTop, clamp(r.y * 1.6, 0.0, 1.0)) * (0.35 + 0.65 * vL.y);
      float spec = pow(max(dot(r, uSunDir), 0.0), 90.0) * uSunAmt * vL.y;
      vec3 col = c.rgb * vL.x * light; col = mix(col * vec3(0.7, 0.95, 1.05), skyRef, 0.1 + fres * 0.62) + spec * uKeyC * 7.0 * sh;
      ${GRADE} col = mix(col, haze, smoothstep(uNear, uFar, vFog));
      gl_FragColor = vec4(min(col, vec3(12.0)), clamp(uAlpha * max(c.a, 0.55) + fres * 0.25 + spec, 0.0, 0.96));
      #include <colorspace_fragment>
    }`;
  const solidMat = new T.ShaderMaterial({ uniforms: uni, vertexShader: VERT(""), fragmentShader: FRAG(true), side: T.FrontSide });
  const crossMat = new T.ShaderMaterial({ uniforms: uni, vertexShader: VERT("sway"), fragmentShader: FRAG(true, true), side: T.DoubleSide });
  const waterMat = new T.ShaderMaterial({ uniforms: { ...uni, uAlpha: { value: 0.72 } }, vertexShader: VERT("water"), fragmentShader: WATER, transparent: true, depthWrite: false, side: T.DoubleSide });
  // what the sun can see, drawn small from its side: anything it can't see is in shadow
  const shCam = new T.OrthographicCamera(-SPAN, SPAN, SPAN, -SPAN, 1, 190), shMat = new T.ShaderMaterial({ uniforms: { map: uni.map }, side: T.DoubleSide, vertexShader: "attribute vec3 aL; varying vec2 vUv; varying float vC;\n#include <skinning_pars_vertex>\nvoid main() { vUv = uv; vC = aL.x;\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\ngl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0); }", fragmentShader: "uniform sampler2D map; varying vec2 vUv; varying float vC; void main() { if (vC > 0.01 && texture2D(map, vUv).a < 0.5) discard; gl_FragColor = vec4(1.0); }" }); shCam.layers.set(3); let shN = 0;
  function castShadows(step) {
    uni.uShOn.value = step < 3 && settings.quality !== "low" ? 1 : 0; if (!uni.uShOn.value || shN++ % 2) return; for (const b of bodies.values()) if (b.c && !b.shade) { b.shade = true; b.g.traverse(o => { if (o.isMesh && o.material?.depthTest !== false && !o.material?.transparent) o.layers.enable(3); }); }
    const K = uni.uKey.value, s = SPAN * 2 / SH * 8; shCam.position.set(Math.round(me.x / s) * s + K.x * 90, Math.round(me.y / s) * s + K.y * 90, Math.round(me.z / s) * s + K.z * 90); shCam.lookAt(shCam.position.x - K.x, shCam.position.y - K.y, shCam.position.z - K.z); shCam.updateMatrixWorld(); uni.uShM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse);
    const bg = scene.background; scene.background = null; scene.overrideMaterial = shMat; renderer.setRenderTarget(shT); renderer.clear(); renderer.render(scene, shCam); renderer.setRenderTarget(null); scene.overrideMaterial = null; scene.background = bg;
  }
  const gfx = makeGfx(renderer, scene, camera, { ao: { reach: 0.7, power: 1.35 }, expo: 2, sat: 1.1, glow: 0.22, edge: 1, lift: [0, 0.003, 0.016] }), motes = makeMotes(scene, { color: "#ffe9b0", hot: 2, size: 0.03, count: 160, box: [24, 10, 24] }); let sunGlow = 0;
  // the sun, the moon and the stars
  const glowTex = (inner, outer) => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(0.22, inner); g.addColorStop(0.3, outer); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
  const sunMesh = new T.Mesh(new T.PlaneGeometry(90, 90), new T.MeshBasicMaterial({ map: glowTex("rgba(255,250,225,1)", "rgba(255,210,140,0.35)"), transparent: true, blending: T.AdditiveBlending, fog: false, depthWrite: false }));
  const moonMesh = new T.Mesh(new T.PlaneGeometry(48, 48), new T.MeshBasicMaterial({ map: glowTex("rgba(235,240,255,1)", "rgba(170,190,255,0.22)"), transparent: true, fog: false, depthWrite: false }));
  // the sky itself: deep blue overhead fading to the haze at the horizon, warm around the sun at dawn and dusk
  const skyDome = new T.Mesh(new T.SphereGeometry(320, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { uTop: uni.uTop, uFog: uni.uFog, uSunDir: uni.uSunDir, uDusk: { value: 0 }, uSunAmt: uni.uSunAmt },
    vertexShader: `varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uFog; uniform vec3 uSunDir; uniform float uDusk; uniform float uSunAmt; varying vec3 vD;
      void main() { float h = clamp(vD.y, -0.2, 1.0); vec3 col = mix(uFog, uTop, pow(max(h, 0.0), 0.55));
        float s = max(dot(vD, uSunDir), 0.0); col += vec3(1.0, 0.55, 0.25) * pow(s, 6.0) * uDusk * 0.55 * (1.0 - max(h, 0.0)); col += vec3(1.0, 0.95, 0.8) * pow(s, 40.0) * 0.25 * uSunAmt;
        if (h < 0.0) col = mix(col, uFog * 0.85, min(1.0, -h * 6.0));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }` }));
  // soft clouds drifting over, thicker and darker when the weather turns
  const clouds = new T.Mesh(new T.PlaneGeometry(900, 900), new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide,
    uniforms: { uTime: uni.uTime, uCover: { value: 0.45 }, uLit: { value: new T.Color(1, 1, 1) }, uFog: uni.uFog, uOff: { value: new T.Vector2() } },
    vertexShader: `varying vec2 vP; varying vec2 vQ; uniform vec2 uOff; void main() { vP = position.xy + uOff; vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform float uCover; uniform vec3 uLit; uniform vec3 uFog; varying vec2 vP; varying vec2 vQ;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
      void main() { float vR = length(vQ) / 450.0; // per pixel: the plane is one big quad
        vec2 p = vP / 140.0 + vec2(uTime * 0.012, uTime * 0.004); float d = fbm(p); float lo = 0.7 - uCover * 0.4; float m = smoothstep(lo, lo + 0.16, d);
        float a = m * 0.85 * (1.0 - smoothstep(0.55, 1.0, vR)); if (a < 0.01) discard;
        vec3 col = mix(uLit, uLit * 0.72, smoothstep(0.5, 1.0, d)); col = mix(col, uFog, smoothstep(0.35, 1.0, vR) * 0.6);
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }` }));
  clouds.rotation.x = -Math.PI / 2; clouds.renderOrder = -1; clouds.frustumCulled = false; scene.add(clouds);
  const starGeo = new T.BufferGeometry(); { const p = []; for (let i = 0; i < 1400; i++) { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u); p.push(s * Math.cos(a) * 300, Math.abs(u) * 300, s * Math.sin(a) * 300); } starGeo.setAttribute("position", new T.Float32BufferAttribute(p, 3)); }
  const stars = new T.Points(starGeo, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  const sky = new T.Group(); sky.add(skyDome, sunMesh, moonMesh, stars); scene.add(sky);
  [sunMesh, moonMesh, stars].forEach(o => { o.renderOrder = -1; o.frustumCulled = false; }); skyDome.renderOrder = -2; skyDome.frustumCulled = false;
  // what you're pointing at
  const outline = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.004, 1.004, 1.004)), new T.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 })); outline.visible = false; scene.add(outline);

  // ---- the game menu (Esc): sound, look speed, field of view, view distance, keys ----
  const menu = useMenu({ id: "realm", name: "Blocklands", look: true, fov: 72, view: true, renderer, scene, camera, noShadows: true,
    commands: () => [
      { title: "Chat commands", note: "Press / or Enter in the game and type one. Click a command here to start typing it.", list: [
        ["/help", "This list, in the chat"], ["/who", "Who's in the world right now"], ["/msg name text", "Whisper to someone"], ["/r text", "Answer the last whisper"],
        ["/me text", "Say what you're doing (/me waves)"], ["/coords", "Share where you are with everyone"], ["/home", "Back to your bed (every 2 minutes, not mid-fight)"],
        ["/spawn", "Back to spawn (same rules)"], ["/stuck", "Pops you up to the surface if you're trapped"], ["/day", "The day, and how long until night"],
        ["/roll max", "Roll a die (6 sides unless you say)"], ["/afk", "Let everyone know you've stepped away"]] },
      ...(isAdmin ? [{ title: "Owner commands", note: "Only you can see these, and only you can use them.", list: [
        ["/fly", "Fly: Space up, Shift down, Ctrl faster"], ["/noclip", "Fly through blocks"], ["/xray", "See ores, caves and chests through the ground"], ["/god", "Take no damage"],
        ["/speed 1-5", "How fast you move"], ["/tp x y z", "Teleport to a spot (or /tp name)"], ["/bring name", "Pull someone to you"], ["/give item count", "e.g. /give diamond 10"],
        ["/heal", "Fill your hearts"], ["/clear", "Empty your pack"], ["/time day", "day, noon, dusk, night or midnight"], ["/weather storm", "clear, rain or storm"],
        ["/summon mob count", "e.g. /summon boomer 3, /summon colossus"], ["/killall", "Clear out the monsters"], ["/kick name", "Send someone out of the world"], ["/admin", "This list, in the chat"]] }] : [])],
    onCommand: text => { if (!hello) return; setTimeout(() => { openChat(); chatIn.value = text; }, 60); },
    actions: [{ id: "fwd", label: "Move forward", key: "w" }, { id: "back", label: "Move back", key: "s" }, { id: "left", label: "Move left", key: "a" }, { id: "right", label: "Move right", key: "d" },
      { id: "jump", label: "Jump / swim up", key: " " }, { id: "run", label: "Sprint", key: "shift" }, { id: "pack", label: "Pack and crafting", key: "e" }, { id: "chat", label: "Chat", key: "enter" }, { id: "view", label: "Third person view", key: "v" }],
    options: () => [{ label: "Camera", hint: "Or press V in the game to switch", value: view, choices: [[0, "First person"], [1, "Third person (behind)"], [2, "Third person (front)"]], set: v => { view = Number(v) || 0; } }],
    mouse: [["mouse_left", "Dig and fight (hold)"], ["mouse_right", "Place, eat, wear, hoe, plant, sleep"], ["mouse_scroll", "Pick a hotbar slot"], ["mouse_xy", "Look around"]],
    escape: () => { if (pack.classList.contains("open")) { togglePack(false); return true; } return false; },
    onOpen: () => { keys.clear(); mouseL = mouseR = false; help.classList.remove("show"); },
    resume: () => lockSoon() });
  const viewDist = () => { RD = menu.viewDist(touchy() ? 4 : 6); FAR = RD * CH; };
  viewDist(); const offSettings = onSettings(viewDist);

  // ---- world and chunks ----
  let world = null, data = null, clips = null, gear = null, atlas = null, tileColors = null;
  // the bot owner's powers (the server decides who has them)
  let isAdmin = false, cheat = {}, view = 0; const selfAct = { act: null, at: 0 }; // view: 0 first person, 1 behind, 2 in front
  const XRAY_HIDE = new Set([B.STONE, B.DIRT, B.GRASS, B.SAND, B.SNOW, B.COBBLE, B.BEDROCK, B.WATER, B.LAVA, B.SANDSTONE, B.MUD, B.MYCELIUM, B.BASALT, B.ICE, B.PACKED_ICE, B.TERRA_RED, B.TERRA_ORANGE, B.TERRA_YELLOW, B.TERRA_BROWN, B.FARMLAND, B.LEAVES, B.NEEDLES, B.FRONDS].filter(v => v != null));
  // queue every chunk for a rebuild, nearest first; streamChunks works through them a few per frame (all at once froze the tab)
  function rebuildAll() { const pcx = Math.floor(me.x / CH), pcz = Math.floor(me.z / CH); for (const [k] of [...meshes].sort((a, b) => Math.hypot(a[1].cx - pcx, a[1].cz - pcz) - Math.hypot(b[1].cx - pcx, b[1].cz - pcz))) dirty.add(k); }
  const meshes = new Map();   // chunk key -> { s, w } (solid mesh, water mesh)
  const dirty = new Set();    // chunks to rebuild because a block changed
  const lightCache = new Map(); // chunk key -> list of light blocks in it
  function lightsIn(cx, cz) {
    const k = ckey(cx, cz); let L = lightCache.get(k); if (L) return L;
    L = []; const d = world.chunk(cx, cz);
    for (let i = 0; i < d.length; i++) if (d[i] && isLight(d[i])) L.push([cx * CH + (i % CH) + 0.5, Math.floor(i / (CH * CH)) + 0.6, cz * CH + (Math.floor(i / CH) % CH) + 0.5]);
    lightCache.set(k, L); return L;
  }
  function buildChunk(cx, cz) {
    const nb = []; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) nb.push(world.chunk(cx + dx, cz + dz));
    const at0 = (x, y, z) => { if (y < 0) return B.BEDROCK; if (y >= H) return 0; const ix = x < 0 ? 0 : x >= CH ? 2 : 1, iz = z < 0 ? 0 : z >= CH ? 2 : 1; return nb[ix + iz * 3][(x - (ix - 1) * CH) + (z - (iz - 1) * CH) * CH + y * CH * CH]; };
    const at = cheat.xray ? (x, y, z) => { const id = at0(x, y, z); return XRAY_HIDE.has(id) ? 0 : id; } : at0;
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
        const s = id === B.TORCH ? 0.44 : id === B.LANTERN ? 0.3 : 0.12;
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
    for (const [geo, mat] of [[g.s, solidMat], [g.x, crossMat], [g.w, waterMat]]) if (geo) { const m = new T.Mesh(geo, mat); m.matrixAutoUpdate = false; if (mat !== waterMat) m.layers.enable(3); scene.add(m); entry.list.push(m); }
    if (old) for (const m of old.list) { scene.remove(m); m.geometry.dispose(); }
    meshes.set(k, entry);
  }
  function dropMesh(k) { const e = meshes.get(k); if (!e) return; for (const m of e.list) { scene.remove(m); m.geometry.dispose(); } meshes.delete(k); }
  // change a block here and redraw what it touches
  function setBlock(x, y, z, id) {
    const before = world.get(x, y, z); if (before === id) return;
    world.set(x, y, z, id);
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH), lx = x - cx * CH, lz = z - cz * CH;
    if (isLight(id) || isLight(before)) { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { lightCache.delete(ckey(cx + dx, cz + dz)); dirty.add(ckey(cx + dx, cz + dz)); } }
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
  let riding = null, boating = false, gliding = false; const SADDLE = 0.95, eyeY = () => me.y + PLAYER.eye + (riding ? SADDLE : boating ? -0.35 : 0);
  const me = { x: 0, y: 40, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, ground: false, hp: MAX_HP, dead: false, fallFrom: null, airTime: 0, stepAcc: 0, inWater: false, headWet: 0, lavaAt: 0, kills: 0 };
  let inv = Array(36).fill(null), armor = {}, held = 0, look = "Knight";
  let invSendT = 0, invDirty = false, invV = 0; const invChanged = () => { clearTimeout(invSendT); invDirty = true; invSendT = setTimeout(flushInv, 350); drawHot(); if (pack.classList.contains("open")) drawPack(); };
  // the server checks you really have a block before it lets you place it, so it needs to see the latest pack first
  function flushInv() { clearTimeout(invSendT); if (invDirty) { invDirty = false; send({ t: "inv", inv, armor, held, v: invV }); } }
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
    flushInv(); send({ t: "craft", i: RECIPES.indexOf(R) });
    for (const [id, n] of list) take(id, n);
    const [oid, on, key, r] = R.out; addItem(oid === "w" ? { id: "w", key, r } : { id: oid, n: on });
    snd(oid === "w" || ITEMS[oid]?.armor ? "weapon_equip" : "wood_small_gather"); toast(`Made ${oid === "w" ? itemName({ id: "w", key, r }) : `${on > 1 ? `${on} × ` : ""}${itemName({ id: oid })}`}`);
  }

  // ---- HUD ----
  function drawHot() {
    fill(hot, ...inv.slice(0, 9).map((s, i) => { const d = h("div", { class: "bl-slot" + (i === held ? " on" : "") }, slotIcon(s), s && s.n > 1 ? h("b", { text: String(s.n) }) : null, h("u", { text: String(i + 1) })); d.addEventListener("pointerdown", e => { e.stopPropagation(); selectSlot(i); }); return d; }));
    const s = heldItem(); label.textContent = s ? itemName(s) : ""; label.classList.remove("show"); void label.offsetWidth; if (s) label.classList.add("show");
  }
  function drawHearts() {
    const hp = Math.max(0, me.hp);
    fill(hearts, ...Array.from({ length: MAX_HP / 2 }, (_, i) => { const v = hp - i * 2; const d = h("i", { class: "bl-heart" + (v >= 2 ? "" : v === 1 ? " half" : " empty") }); return d; }));
    const def = ARMOR_SLOTS.reduce((s, k) => s + (ITEMS[armor[k]]?.def ?? 0), 0);
    fill(armorEl, ...(def > 0 ? [ico("warrior-chestplate-lv2", "#cfd8e8"), h("span", { text: `${Math.round(def * 100)}%` })] : []));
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
    fill(pack, 
      h("div", { class: "bl-pack-l" }, ...chestPart, h("h3", {}, ico("backpack"), h("span", { text: "Your pack" })), worn, h("div", { class: "bl-grid" }, ...Array.from({ length: 27 }, (_, k) => slot(k + 9))), h("div", { class: "bl-grid hb" }, ...Array.from({ length: 9 }, (_, k) => slot(k))), actions,
        h("div", { class: "bl-row" }, btn("Make this my home", () => send({ t: "home" })), btn("Back to the game", () => togglePack(false)))),
      trading ? h("div", { class: "bl-pack-r" }, h("h3", {}, ico("coin", "#ff6b8b"), h("span", { text: "Villager trades" }), h("small", { class: "bl-note", text: `You have ${count(125)} rubies` })), h("div", { class: "bl-recipes" }, ...tradeButtons()))
        : h("div", { class: "bl-pack-r" }, h("h3", {}, ico("anvil"), h("span", { text: "Crafting" })), h("div", { class: "bl-recipes" }, ...recipes)));
  }
  function tradeButtons() {
    return TRADES.map(T2 => {
      const ok = T2.give.every(([id, n]) => count(id) >= n), [gid, gn] = T2.get;
      const b = h("button", { class: "bl-recipe" + (ok ? "" : " off") }, h("div", { class: "bl-slot" }, slotIcon({ id: gid }), gn > 1 ? h("b", { text: String(gn) }) : null),
        h("div", {}, h("b", { text: itemName({ id: gid }) }), h("span", { text: "for " + T2.give.map(([id, n]) => `${n} ${itemName({ id })}`).join(" + ") })));
      b.disabled = !ok; b.addEventListener("click", () => { if (!T2.give.every(([id, n]) => count(id) >= n)) return; flushInv(); send({ t: "trade", i: TRADES.indexOf(T2) }); for (const [id, n] of T2.give) take(id, n); addItem({ id: gid, n: gn }); snd("coin_collect", { vol: 0.6 }); if (Math.random() < 0.6) snd(`vo_${tradeVoice}_${Math.random() < 0.5 ? "completion" : "confirmation"}${Math.random() < 0.5 ? (Math.random() < 0.5 ? 1 : 4) : 6}`, { vol: 0.7, delay: 0.2 }); toast(`Traded for ${gn > 1 ? gn + " × " : ""}${itemName({ id: gid })}`, "good"); drawPack(); });
      return b;
    }).sort((x, y) => Number(x.disabled) - Number(y.disabled));
  }
  const btn = (text, fn) => { const b = h("button", { class: "btn small", text }); b.addEventListener("click", e => { e.stopPropagation(); fn(); }); return b; };
  function tapSlot(i) {
    // with a chest open, tapping something in your pack puts the whole stack in the chest
    if (chest && inv[i]) { flushInv(); const it = inv[i]; inv[i] = null; invChanged(); buildHand(); send({ t: "put", x: chest.x, y: chest.y, z: chest.z, item: it }); snd("pop_2", { vol: 0.4 }); return; }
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
    pack.classList.toggle("open", open); picked = null; if (!open) { chest = null; trading = false; }
    if (open) { drawPack(); document.exitPointerLock?.(); snd("item_equip", { vol: 0.5 }); } else lockSoon();
  }
  function eat(slot) {
    const s = inv[slot]; const it = s && ITEMS[s.id]; if (!it?.food) return;
    if (me.hp >= MAX_HP) return toast("You're not hungry", "");
    flushInv(); s.n--; if (!s.n) inv[slot] = null; picked = null; send({ t: "eat", id: s.id }); if (s.id === 110) { snd("drink_slurp"); snd("heart_collect", { vol: 0.5, delay: 0.45 }); } else { snd("munching_food"); snd("human_gulp", { vol: 0.45, delay: 0.55 }); } invChanged();
  }
  function toast(text, kind = "") { const n = h("div", { class: "bl-toast " + kind, text }); toasts.append(n); while (toasts.children.length > 5) toasts.firstChild.remove(); setTimeout(() => n.remove(), 3200); }
  let centerUntil = 0; function banner(big, small = "", ms = 2600) { fill(center, h("b", { text: big }), small ? h("span", { text: small }) : null); center.className = "bl-center show"; centerUntil = performance.now() + ms; }
  function chatLine(name, text) { if (chatLog.lastChild?.textContent === `${name}: ${text}`) return; const n = h("div", {}, h("b", { text: `${name}: ` }), h("span", { text })); chatLog.append(n); while (chatLog.children.length > 7) chatLog.firstChild.remove(); setTimeout(() => n.classList.add("old"), 9000); }

  // ---- fishing: a bobber on the water until something bites ----
  let fishing = null, bobber = null, trading = false, tradeVoice = "karen";
  function showBobber([x, y, z]) { dropBobber(); bobber = new T.Group(); const r = new T.Mesh(new T.BoxGeometry(0.16, 0.12, 0.16), new T.MeshLambertMaterial({ color: 0xd8302c })), w = new T.Mesh(new T.BoxGeometry(0.16, 0.06, 0.16), new T.MeshLambertMaterial({ color: 0xffffff })); w.position.y = 0.09; bobber.add(r, w); bobber.position.set(x + 0.5, y + 0.86, z + 0.5); scene.add(bobber); }
  function dropBobber() { if (bobber) { scene.remove(bobber); bobber = null; } }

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
  const mounts = new Map(); // rider -> the animal they're on
  const tips = new Set(); const tipOnce = (k, text) => { if (tips.has(k)) return; tips.add(k); toast(text, "good"); };
  // the boat you sit in and the wing over your head, built out of blocks like everything else
  function boatMesh() {
    const g = new T.Group(), m = [0xb07a45, 0x8a5a30, 0xd9b27c].map(c => new T.MeshLambertMaterial({ color: c })), box = (w, h2, d, i, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h2, d), m[i]); o.position.set(x, y, z); g.add(o); return o; };
    box(1.1, 0.12, 2.1, 1, 0, 0.06, 0); for (const s of [-1, 1]) { box(0.14, 0.42, 2.2, 0, s * 0.6, 0.3, 0); box(0.18, 0.08, 2.3, 2, s * 0.6, 0.53, 0); box(1.1, 0.42, 0.14, 0, 0, 0.3, s * 1.1); box(1.2, 0.08, 0.18, 2, 0, 0.53, s * 1.12); }
    box(1.06, 0.08, 0.34, 2, 0, 0.36, -0.35); box(0.6, 0.3, 0.3, 0, 0, 0.36, 1.28); g.userData.oars = [-1, 1].map(s => { const p = new T.Group(); p.position.set(s * 0.66, 0.56, 0.1); const o = new T.Mesh(new T.BoxGeometry(1.3, 0.07, 0.07), m[2]), b = new T.Mesh(new T.BoxGeometry(0.42, 0.05, 0.24), m[1]); o.position.x = s * 0.55; b.position.x = s * 1.25; p.add(o, b); g.add(p); return p; }); return g;
  }
  function wingMesh() {
    const g = new T.Group(), m = [0xff8a5c, 0xfff1d8, 0x7a5232].map(c => new T.MeshLambertMaterial({ color: c, side: T.DoubleSide })), box = (w, h2, d, i, x, y, z, rz = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h2, d), m[i]); o.position.set(x, y, z); o.rotation.z = rz; g.add(o); };
    for (const s of [-1, 1]) { box(0.8, 0.05, 1.2, 0, s * 0.42, 0.02, 0, s * -0.08); box(0.8, 0.05, 1.0, 1, s * 1.2, -0.08, -0.06, s * -0.16); box(0.7, 0.05, 0.75, 0, s * 1.9, -0.24, -0.14, s * -0.26); box(0.05, 0.75, 0.05, 2, s * 0.3, -0.36, 0.1, s * 0.35); } box(0.09, 0.09, 1.5, 2, 0, 0.04, 0); box(0.75, 0.05, 0.05, 2, 0, -0.68, 0.1); return g;
  }
  const kitOf = { boat: boatMesh, wing: wingMesh }; let myKit = null;
  function wear(b, boat, wing, sit) { // on somebody else's body
    for (const [k, on] of [["boat", boat], ["wing", wing]]) { if (on && !b[k]) { b[k] = kitOf[k](); if (k === "wing") b[k].position.y = 2.6; b.g.add(b[k]); } if (b[k]) b[k].visible = Boolean(on); }
    if (b.c) b.c.obj.position.y = sit ? SADDLE - 0.12 : boat ? 0.1 : 0;
  }
  const bodies = new Map(); // "p:<id>" or "m:<id>" -> { g, c, buf, kind }
  function body(key, kind, extra) {
    let b = bodies.get(key); if (b) return b;
    b = { key, kind, g: new T.Group(), c: null, buf: [], spd: 0, hit: 0, extra }; scene.add(b.g); bodies.set(key, b);
    const ready = async () => {
      if (kind === "player") { b.c = kayChar(await glb(extra.look), 1.8, null); if (extra.name) { const t = nameTag(extra.name); t.position.y = 2.15; b.g.add(t); } }
      else if (kind === "zombie") { const m = data.models[`Zed_${(extra.look % 6) + 1}`], mesh = new T.Mesh(voxGeo(`zed${extra.look % 6}`, m), new T.MeshLambertMaterial({ vertexColors: true })); mesh.scale.setScalar(1.8 / m.d[1]); mesh.rotation.y = Math.PI; const g = new T.Group(); g.add(mesh); b.c = { obj: g, zed: mesh }; }
      else if (MOBS[kind]?.zed) { const m = data.models[`Zed_${(extra.look % 6) + 1}`], mesh = new T.Mesh(voxGeo(`zed${extra.look % 6}`, m), new T.MeshLambertMaterial({ vertexColors: true, color: MOBS[kind].tint ?? 0xf3e6c4 })); mesh.scale.setScalar(1.8 / m.d[1]); mesh.rotation.y = Math.PI; const g = new T.Group(); g.add(mesh); b.c = { obj: g, zed: mesh }; }
      else if (ANIMALS[kind] || MOBS[kind]?.blocky) b.c = blockyAnimal(kind, extra.look);
      else { const M = MOBS[kind]; b.c = kayChar(await glb(M.model), M.size ?? (kind === "brute" ? 2.0 : 1.8), M.gear); if (M.tint) b.c.obj.traverse(o => { if (o.isMesh && o.material?.color) o.material.color.multiply(new T.Color(M.tint)); }); }
      if (kind !== "player") { const back = new T.Mesh(new T.PlaneGeometry(0.84, 0.11), new T.MeshBasicMaterial({ color: 0x120a0a, depthTest: false })), bar = new T.Mesh(new T.PlaneGeometry(0.8, 0.07), new T.MeshBasicMaterial({ color: 0x9ac25a, depthTest: false })); back.renderOrder = 8; bar.renderOrder = 9; bar.position.z = 0.001; const hp = new T.Group(); hp.add(back, bar); hp.position.y = ANIMALS[kind] ? ANIMALS[kind].h + 0.35 : kind === "brute" ? 2.35 : 2.15; b.g.add(hp); b.hp = hp; b.bar = bar; }
      if (bodies.get(key) !== b) return; b.g.add(b.c.obj);
    };
    ready().catch(() => {});
    return b;
  }
  // the farm animals, built out of blocks like everything else (they face +z, legs swing from the hip)
  function blockyAnimal(kind, look = 0) {
    // each animal has its own materials, so a hit flash only lights up the one that was hit
    const g = new T.Group(), legs = [], mats = {}, amat = c => (mats[c] ??= new T.MeshLambertMaterial({ color: c }));
    const box = (w, h, d, c, x, y, z, parent = g) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), amat(c)); m.position.set(x, y, z); parent.add(m); return m; };
    const leg = (w, h, c, x, z, top) => { const pivot = new T.Group(); pivot.position.set(x, top, z); box(w, h, w, c, 0, -h / 2, 0, pivot); g.add(pivot); legs.push(pivot); };
    const dotsOn = (w, hh, d, x, y, z, c) => { for (let i = 0; i < 6; i++) box(0.1, 0.1, 0.02, c, x + (((i * 37) % 10) / 10 - 0.5) * w * 0.8, y + (((i * 53) % 10) / 10 - 0.5) * hh * 0.8, z + d / 2 + 0.005); };
    let head = null;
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
    } else if (kind === "wolf") {
      box(0.5, 0.48, 0.95, 0x9c9ca2, 0, 0.62, -0.05); box(0.56, 0.5, 0.36, 0xb4b4ba, 0, 0.66, 0.3);
      head = box(0.42, 0.4, 0.38, 0x9c9ca2, 0, 0.86, 0.62); box(0.2, 0.16, 0.22, 0xd8d8dc, 0, -0.08, 0.26, head); box(0.06, 0.06, 0.04, 0x111111, 0, 0, 0.38, head);
      box(0.1, 0.14, 0.08, 0x8a8a90, -0.13, 0.26, -0.05, head); box(0.1, 0.14, 0.08, 0x8a8a90, 0.13, 0.26, -0.05, head);
      const tail = box(0.12, 0.12, 0.5, 0xb4b4ba, 0, 0.78, -0.72); tail.rotation.x = -0.6;
      for (const [x, z] of [[-0.16, 0.32], [0.16, 0.32], [-0.16, -0.38], [0.16, -0.38]]) leg(0.14, 0.42, 0x8a8a90, x, z, 0.42);
    } else if (kind === "horse") {
      const coat = [0x8a5a34, 0x4a3528, 0xc9a77a, 0xe8e2d8, 0x2f2a2a, 0xa8653a][look % 6], mane = [0x3a2417, 0x1c1512, 0xf0e2c0, 0xb8b0a4, 0x141212, 0x4a2a18][look % 6];
      box(0.62, 0.66, 1.4, coat, 0, 1.12, -0.05); box(0.66, 0.1, 0.55, 0x7a3a22, 0, 1.48, -0.05); box(0.68, 0.36, 0.3, 0x7a3a22, 0, 1.3, -0.05);
      const neck = box(0.34, 0.8, 0.42, coat, 0, 1.62, 0.7); neck.rotation.x = 0.45; box(0.1, 0.84, 0.16, mane, 0, 0.06, -0.24, neck);
      head = box(0.32, 0.36, 0.66, coat, 0, 2.0, 1.02); box(0.26, 0.22, 0.16, mane, 0, -0.06, 0.36, head); for (const s of [-1, 1]) { box(0.08, 0.18, 0.08, coat, s * 0.1, 0.26, -0.22, head); box(0.02, 0.08, 0.08, 0x101010, s * 0.165, 0.06, 0.02, head); } box(0.1, 0.16, 0.24, mane, 0, 0.24, -0.1, head);
      const tail = box(0.14, 0.7, 0.14, mane, 0, 1.05, -0.82); tail.rotation.x = 0.35;
      for (const [x, z] of [[-0.21, 0.48], [0.21, 0.48], [-0.21, -0.58], [0.21, -0.58]]) leg(0.19, 0.82, coat, x, z, 0.82);
    } else if (kind === "villager") {
      box(0.58, 0.92, 0.42, 0x7a5232, 0, 1.0, 0); box(0.6, 0.16, 0.44, 0x5a3a22, 0, 0.62, 0);
      head = box(0.46, 0.52, 0.46, 0xd9a27e, 0, 1.72, 0); box(0.1, 0.22, 0.12, 0xc98f6a, 0, -0.08, 0.28, head); box(0.36, 0.06, 0.02, 0x3a2a1a, 0, 0.1, 0.235, head);
      box(0.62, 0.2, 0.22, 0x6a4428, 0, 1.12, 0.26);
      for (const x of [-0.14, 0.14]) leg(0.2, 0.55, 0x4a3020, x, 0, 0.55);
    } else if (kind === "spider") {
      box(0.82, 0.5, 0.9, 0x2b2627, 0, 0.5, -0.25); head = box(0.52, 0.42, 0.45, 0x3a3334, 0, 0.5, 0.42);
      for (const x of [-0.14, 0.14]) { box(0.08, 0.08, 0.04, 0xff2020, x, 0.06, 0.23, head); box(0.06, 0.06, 0.04, 0xff4040, x * 0.5, 0.14, 0.23, head); }
      for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) { const pivot = new T.Group(); pivot.position.set(sx * 0.3, 0.55, 0.25 - i * 0.25); const lg = box(0.95, 0.08, 0.08, 0x221d1e, sx * 0.42, -0.1, 0, pivot); lg.rotation.z = sx * -0.45; g.add(pivot); legs.push(pivot); }
    } else if (kind === "boomer") {
      box(0.48, 0.9, 0.36, 0x4fb04a, 0, 0.92, 0); dotsOn(0.48, 0.9, 0.36, 0, 0.92, 0, 0x3e8c3a);
      head = box(0.5, 0.5, 0.5, 0x56ba50, 0, 1.62, 0); box(0.12, 0.12, 0.02, 0x101010, -0.12, 0.06, 0.26, head); box(0.12, 0.12, 0.02, 0x101010, 0.12, 0.06, 0.26, head); box(0.12, 0.18, 0.02, 0x101010, 0, -0.12, 0.26, head);
      for (const [x, z] of [[-0.13, 0.12], [0.13, 0.12], [-0.13, -0.12], [0.13, -0.12]]) leg(0.2, 0.47, 0x3e8c3a, x, z, 0.47);
    } else if (kind === "slime" || kind === "slimelet") {
      const k = kind === "slime" ? 1 : 0.5;
      const shell = new T.Mesh(new T.BoxGeometry(0.95 * k, 0.95 * k, 0.95 * k), new T.MeshLambertMaterial({ color: 0x74d86a, transparent: true, opacity: 0.62 })); shell.position.y = 0.48 * k; g.add(shell);
      box(0.45 * k, 0.45 * k, 0.45 * k, 0x3f9a34, 0, 0.42 * k, 0); box(0.12 * k, 0.12 * k, 0.02, 0x0e2a0c, -0.16 * k, 0.6 * k, 0.48 * k); box(0.12 * k, 0.12 * k, 0.02, 0x0e2a0c, 0.16 * k, 0.6 * k, 0.48 * k);
    } else {
      box(0.36, 0.36, 0.5, 0xf6f4ee, 0, 0.42, 0);
      const head = box(0.24, 0.34, 0.22, 0xf6f4ee, 0, 0.72, 0.24); box(0.16, 0.08, 0.14, 0xf0a020, 0, 0.0, 0.17, head); box(0.08, 0.12, 0.06, 0xd8302c, 0, -0.12, 0.12, head);
      for (const x of [-0.1, 0.1]) leg(0.06, 0.24, 0xf0a020, x, 0, 0.24);
    }
    return { obj: g, legs, head };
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

  // ---- weather: rain, snow up high and in the cold, lightning in a storm ----
  let weather = "clear", shakeUntil = 0, shakeAmt = 0, flashUntil = 0, boltMesh = null, boltUntil = 0;
  const RAIN_N = 1400, rainPos = new Float32Array(RAIN_N * 6), rainGeo = new T.BufferGeometry(); rainGeo.setAttribute("position", new T.BufferAttribute(rainPos, 3));
  const rain = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: 0xa9c2e6, transparent: true, opacity: 0.5, fog: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const SNOW_N = 1600, snowPos = new Float32Array(SNOW_N * 3), snowGeo = new T.BufferGeometry(); snowGeo.setAttribute("position", new T.BufferAttribute(snowPos, 3));
  const snow = new T.Points(snowGeo, new T.PointsMaterial({ color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false })); snow.frustumCulled = false; snow.visible = false; scene.add(snow);
  for (let i = 0; i < RAIN_N; i++) { rainPos[i * 6] = rainPos[i * 6 + 3] = (Math.random() - 0.5) * 40; rainPos[i * 6 + 1] = Math.random() * 30; rainPos[i * 6 + 4] = rainPos[i * 6 + 1] - 0.7; rainPos[i * 6 + 2] = rainPos[i * 6 + 5] = (Math.random() - 0.5) * 40; }
  for (let i = 0; i < SNOW_N; i++) { snowPos[i * 3] = (Math.random() - 0.5) * 44; snowPos[i * 3 + 1] = Math.random() * 30; snowPos[i * 3 + 2] = (Math.random() - 0.5) * 44; }
  const flashEl = h("div", { class: "bl-boltflash" }); hud.append(flashEl);
  // frost arrows leave you chilled; a big fight gets a health bar along the top
  let chillUntil = 0; const chillEl = h("div", { class: "bl-chill" }); hud.append(chillEl);
  const bossName = h("b"), bossFill = h("i"), bossEl = h("div", { class: "bl-boss" }, bossName, h("div", { class: "bl-boss-bar" }, bossFill)); hud.append(bossEl);
  function bossFrame() {
    let best = null, bd = 90;
    for (const [k, b] of bodies) { if (!k.startsWith("m:") || !MOBS[b.kind]?.boss || b.deadAt || b.st === "dead") continue; const p2 = b.g.position, d = Math.hypot(p2.x - me.x, p2.z - me.z); if (d < bd) { bd = d; best = b; } }
    bossEl.classList.toggle("on", Boolean(best)); if (!best) return;
    if (best.hpv < (best.max || 1) / 2) best.mad = true; // someone who walked in late still sees it angry
    const name = MOBS[best.kind].name + (best.mad ? " (enraged)" : ""); if (bossName.textContent !== name) bossName.textContent = name;
    bossFill.style.width = `${Math.max(0, Math.min(100, (best.hpv / (best.max || 1)) * 100)).toFixed(1)}%`; bossEl.classList.toggle("mad", Boolean(best.mad));
  }
  function bolt(x, y, z) {
    const d = Math.hypot(x - me.x, z - me.z); flashUntil = performance.now() + 140;
    if (!boltMesh) { boltMesh = new T.Mesh(new T.BoxGeometry(0.25, 80, 0.25), new T.MeshBasicMaterial({ color: 0xeaf2ff, fog: false })); scene.add(boltMesh); }
    boltMesh.position.set(x + 0.5, y + 40, z + 0.5); boltMesh.visible = true; boltUntil = performance.now() + 160;
    setTimeout(() => { snd("explosion_medium", { vol: Math.max(0.3, 1 - d / 120), rate: 0.5 }); snd("stone_rumble", { vol: Math.max(0.25, 0.8 - d / 120), rate: 0.6, delay: 0.1 }); }, Math.min(1500, d * 12));
  }
  // ---- TVs: old CRT sets dotted around the world (one every few hundred steps), all tuned to the same channel:
  //      the promo clips, with a few little ads in between. Right-click one to open what it's showing. ----
  const TVR = 150, TVLINKS = { invite: "https://steamvaluechecker.com/invite?src=blocklands", discord: "https://discord.gg/uCqSXgwSCQ", vote: `https://top.gg/bot/${document.body.dataset.client ?? ""}/vote`, site: "https://steamvaluechecker.com" };
  const TVSHOW = [
    { video: "video/tv-promo.mp4?v=2", link: "invite" },
    { card: { title: "Add Steam Value Checker to your server", sub: "Price checks, deal alerts, wishlists and this whole Arcade, free.", url: "steamvaluechecker.com/invite" }, link: "invite" },
    { video: "video/tv-arcade.mp4?v=2", link: "invite" },
    { card: { title: "Never miss a sale again", sub: "Add games to your wishlist and the bot pings you the moment they drop.", url: "Type /wishlist in any server with the bot" }, link: "site" },
    { video: "video/tv-studio.mp4?v=2", link: "site" },
    { card: { title: "Come hang out with us", sub: "Game nights, giveaways and first looks at what's coming next.", url: "discord.gg/uCqSXgwSCQ" }, link: "discord" },
    { card: { title: "Enjoying Blocklands?", sub: "A vote on Top.gg helps more people find the bot. It takes ten seconds.", url: "top.gg: vote for Steam Value Checker" }, link: "vote" },
    { card: { title: "Game Night Arcade", sub: "Poker, pool, Voxel Strike, Wildbound and more. Start one from the Arcade menu.", url: "Right here in your server's Activity" }, link: "invite" },
  ];
  const tvVideo = document.createElement("video"); tvVideo.muted = true; tvVideo.playsInline = true; tvVideo.preload = "auto"; tvVideo.setAttribute("playsinline", "");
  const tvVideoTex = new T.VideoTexture(tvVideo); tvVideoTex.colorSpace = T.SRGBColorSpace; tvVideoTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tvCanvas = document.createElement("canvas"); tvCanvas.width = 1280; tvCanvas.height = 720; const tvCardTex = new T.CanvasTexture(tvCanvas); tvCardTex.colorSpace = T.SRGBColorSpace; tvCardTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tvLogo = new Image(); tvLogo.src = "art/realm-tvlogo.png"; const tvMe = new Image(); tvMe.src = "art/realm-tvme.png";
  const tvScreenMat = new T.ShaderMaterial({ uniforms: { map: { value: tvCardTex }, uTime: uni.uTime },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D map; uniform float uTime; varying vec2 vUv;
      void main() { vec2 d = vUv - 0.5; vec3 c = texture2D(map, vUv).rgb;
        // just a hint of old TV: very faint scanlines and darker corners, so the picture stays sharp
        float scan = 0.975 + 0.025 * sin(vUv.y * 1440.0); float vig = 1.0 - dot(d, d) * 0.35;
        gl_FragColor = vec4(c * scan * vig, 1.0);
        #include <colorspace_fragment>
      }` });
  function tvCard(c) {
    const g = tvCanvas.getContext("2d"), W2 = 1280, H2 = 720;
    const bg = g.createLinearGradient(0, 0, W2, H2); bg.addColorStop(0, "#0b1226"); bg.addColorStop(1, "#16304f"); g.fillStyle = bg; g.fillRect(0, 0, W2, H2);
    if (tvMe.complete && tvMe.naturalWidth) { g.globalAlpha = 0.09; g.drawImage(tvMe, W2 - 560, H2 - 560, 560, 560); g.globalAlpha = 1; }
    if (tvLogo.complete && tvLogo.naturalWidth) g.drawImage(tvLogo, 80, 70, 130, 130);
    g.fillStyle = "#7ee0b8"; g.font = "800 30px Inter, system-ui, sans-serif"; g.fillText("STEAM VALUE CHECKER", 236, 128); g.fillStyle = "#9fb0cc"; g.font = "600 24px Inter, system-ui, sans-serif"; g.fillText("A message from the bot that runs this world", 236, 168);
    const wrap = (text, x, y, max, lh) => { const words = text.split(" "); let line = ""; for (const w of words) { const t = line ? line + " " + w : w; if (g.measureText(t).width > max && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t; } g.fillText(line, x, y); return y + lh; };
    g.fillStyle = "#ffffff"; g.font = "900 70px Inter, system-ui, sans-serif"; let y = wrap(c.title, 80, 320, 1100, 80);
    g.fillStyle = "#c9d4ea"; g.font = "500 38px Inter, system-ui, sans-serif"; y = wrap(c.sub, 80, y + 10, 1000, 50);
    g.font = "800 36px Inter, system-ui, sans-serif"; const w = g.measureText(c.url).width + 56; g.fillStyle = "#3fae8a"; g.beginPath(); g.roundRect(80, H2 - 150, w, 72, 36); g.fill(); g.fillStyle = "#04140e"; g.fillText(c.url, 108, H2 - 102);
    g.fillStyle = "#8e9ab3"; g.font = "600 24px Inter, system-ui, sans-serif"; g.fillText("Right-click the TV to open it", W2 - 420, H2 - 104);
    tvCardTex.needsUpdate = true;
  }
  let tvAt = 0, tvUntil = 0, tvNearest = Infinity; const tvs = new Map();
  function tvItem() { return TVSHOW[tvAt % TVSHOW.length]; }
  function tvStart() {
    const it = tvItem();
    if (it.video) { tvVideo.src = it.video; tvVideo.currentTime = 0; tvScreenMat.uniforms.map.value = tvVideoTex; tvVideo.play().catch(() => { tvUntil = performance.now() + 4000; }); tvUntil = 0; }
    else { tvVideo.pause(); tvCard(it.card); tvScreenMat.uniforms.map.value = tvCardTex; tvUntil = performance.now() + 9000; }
  }
  tvVideo.addEventListener("ended", () => { tvAt++; tvStart(); });
  tvVideo.addEventListener("error", () => { tvAt++; setTimeout(tvStart, 50); });
  const tvHash = (a, b, c) => { let x = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
  function tvSpot(rx, rz) {
    const sd = world.seed | 0; if (tvHash(sd, rx * 7 + 1, rz * 13 + 5) > 0.55) return null;
    const x = rx * TVR + 24 + Math.floor(tvHash(sd, rx, rz + 99) * (TVR - 48)), z = rz * TVR + 24 + Math.floor(tvHash(sd, rx + 77, rz) * (TVR - 48));
    if (Math.hypot(x, z) < 40) return null;
    const col = world.column(x, z); if (col.h <= 23 || col.peak) return null;
    if (world.structuresNear?.(x, z, 18)?.length) return null;
    return { x, z, h: col.h, yaw: Math.floor(tvHash(sd, rx + 5, rz + 3) * 4) * Math.PI / 2 };
  }
  const tvWood = new T.MeshLambertMaterial({ color: 0x6b4426 }), tvDark = new T.MeshLambertMaterial({ color: 0x1b1d22 }), tvMetal = new T.MeshLambertMaterial({ color: 0xb8bcc6 });
  function tvBuild(sp) {
    const g = new T.Group(), add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    for (const [lx, lz] of [[-1.3, -0.5], [1.3, -0.5], [-1.3, 0.5], [1.3, 0.5]]) add(new T.BoxGeometry(0.14, 0.7, 0.14), tvDark, lx, 0.35, lz);
    add(new T.BoxGeometry(3.3, 2.2, 1.5), tvWood, 0, 1.8, 0);
    add(new T.BoxGeometry(2.9, 1.82, 0.06), tvDark, -0.12, 1.82, 0.76);
    const scr = add(new T.PlaneGeometry(2.56, 1.44), tvScreenMat, -0.12, 1.84, 0.80); scr.userData.tv = true;
    for (const ky of [1.45, 2.15]) { const k = add(new T.CylinderGeometry(0.1, 0.1, 0.08, 12), tvMetal, 1.42, ky, 0.78); k.rotation.x = Math.PI / 2; }
    for (const s2 of [-1, 1]) { const a = add(new T.CylinderGeometry(0.025, 0.025, 1.5, 6), tvMetal, s2 * 0.35, 3.5, -0.1); a.rotation.z = -s2 * 0.45; add(new T.SphereGeometry(0.07, 8, 6), tvMetal, s2 * 0.67, 4.18, -0.1); }
    g.position.set(sp.x + 0.5, sp.h + 1, sp.z + 0.5); g.rotation.y = sp.yaw; g.userData.screen = scr; scene.add(g); return g;
  }
  let tvCheckAt = 0;
  function tvFrame(nowP) {
    if (nowP > tvCheckAt) {
      tvCheckAt = nowP + 700; const prx = Math.floor(me.x / TVR), prz = Math.floor(me.z / TVR), want = new Set();
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const rx = prx + dx, rz = prz + dz, k = rx + "," + rz; want.add(k); if (tvs.has(k)) continue;
        const sp = tvSpot(rx, rz); if (!sp) { tvs.set(k, null); continue; }
        if (Math.hypot(sp.x - me.x, sp.z - me.z) > FAR || !meshes.has(ckey(Math.floor(sp.x / CH), Math.floor(sp.z / CH)))) continue; // wait until its ground is loaded
        tvs.set(k, { sp, g: tvBuild(sp) });
      }
      for (const [k, t] of tvs) if (!want.has(k)) { if (t) { scene.remove(t.g); t.g.traverse(o => o.geometry?.dispose?.()); } tvs.delete(k); }
    }
    tvNearest = Infinity; for (const t of tvs.values()) if (t) tvNearest = Math.min(tvNearest, Math.hypot(t.sp.x - me.x, t.sp.z - me.z));
    // the channel only plays while someone could be watching
    if (tvNearest > 90) { if (!tvVideo.paused) tvVideo.pause(); return; }
    if (!tvStarted) { tvStarted = true; tvAt = Math.floor(Math.random() * TVSHOW.length); tvStart(); return; }
    const it = tvItem();
    if (it.video && tvVideo.paused && !tvUntil) tvVideo.play().catch(() => {});
    if (tvUntil && nowP > tvUntil) { tvAt++; tvStart(); }
    tvHint.classList.toggle("on", Boolean(tvAimed()));
  }
  let tvStarted = false;
  const tvRay = new T.Raycaster();
  function tvAimed() {
    if (tvNearest > 9) return null; const [dx, dy, dz] = lookDir();
    tvRay.set(new T.Vector3(me.x, eyeY(), me.z), new T.Vector3(dx, dy, dz)); tvRay.far = 8;
    const screens = [...tvs.values()].filter(Boolean).map(t => t.g); const hit = tvRay.intersectObjects(screens, true)[0];
    return hit ? tvItem() : null;
  }
  function tvOpen() { const it = tvAimed(); if (!it) return false; const url = TVLINKS[it.link] ?? TVLINKS.site; (window.__svcOpenLink ?? (u => window.open(u, "_blank", "noopener")))(url); snd("select_2", { vol: 0.5 }); return true; }
  const tvHint = h("div", { class: "bl-tvhint", text: "Right-click to open what's on the TV" }); hud.append(tvHint);

  let rainLoop = null, windLoop = null, dripLoop = null; const wx = { wet: false, cold: false, roofed: false };
  function weatherFrame(dt, nowP) {
    const covered = world.ground(Math.floor(me.x), Math.floor(me.z)) > eyeY() + 1;
    const col = world.column(Math.floor(me.x), Math.floor(me.z)), cold = col.biome === "tundra" || col.peak || me.y > 46, dry = col.biome === "desert" || col.biome === "badlands";
    const wet = weather !== "clear" && !covered && !dry; wx.wet = wet; wx.cold = cold; wx.roofed = covered;
    rain.visible = wet && !cold; snow.visible = wet && cold;
    if (rain.visible) { const sp = weather === "storm" ? 34 : 24; for (let i = 0; i < RAIN_N; i++) { let y = rainPos[i * 6 + 1] - sp * dt; if (y < -6) { y = 24 + Math.random() * 6; rainPos[i * 6] = rainPos[i * 6 + 3] = (Math.random() - 0.5) * 40; rainPos[i * 6 + 2] = rainPos[i * 6 + 5] = (Math.random() - 0.5) * 40; } rainPos[i * 6 + 1] = y; rainPos[i * 6 + 4] = y - 0.8; } rainGeo.attributes.position.needsUpdate = true; rain.position.set(me.x, me.y - 4, me.z); }
    if (snow.visible) { for (let i = 0; i < SNOW_N; i++) { let y = snowPos[i * 3 + 1] - 2.2 * dt; if (y < -6) y = 26; snowPos[i * 3 + 1] = y; snowPos[i * 3] += Math.sin(nowP / 900 + i) * dt * 0.4; } snowGeo.attributes.position.needsUpdate = true; snow.position.set(me.x, me.y - 4, me.z); }
    if (boltMesh && nowP > boltUntil) boltMesh.visible = false;
    flashEl.classList.toggle("on", nowP < flashUntil);
    return weather === "clear" || covered ? 0 : weather === "storm" ? 0.62 : 0.38;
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
    if (d.t === "sys") { chatLine("★", d.text); return; }
    if (d.t === "admin") { const was = Boolean(cheat.xray); cheat = d.cheat ?? {}; if (Boolean(cheat.xray) !== was && world) rebuildAll(); me.vy = 0; return; }
    if (d.t === "chill") { chillUntil = performance.now() + Math.min(6000, Number(d.ms) || 0); toast("You're chilled to the bone. Slow going for a moment.", "bad"); snd("glass_ping_small", { vol: 0.5, rate: 0.7 }); return; }
    if (d.t === "fish") { if (d.done) { if (d.caught) snd("splash_quick", { vol: 0.8 }); fishing = null; dropBobber(); } return; }
    if (d.t === "set") { setBlock(d.x, d.y, d.z, d.b); if (d.no && d.id === B.SPROUT) addItem({ id: 118, n: 1 }); else if (d.no && placeable(d.id)) addItem({ id: d.id, n: 1 }); return; }
    if (d.t === "crate") { if (d.gone) { if (chest) { chest = null; togglePack(false); } return; } chest = { x: d.x, y: d.y, z: d.z, items: d.items }; if (!pack.classList.contains("open")) togglePack(true); else drawPack(); return; }
    if (d.t === "inv") {
      // the server's copy of your pack wins (something here didn't add up)
      clearTimeout(invSendT); invDirty = false; invV = d.v ?? invV;
      inv = (d.inv ?? []).slice(0, 36); while (inv.length < 36) inv.push(null); armor = d.armor ?? armor; if (Number.isInteger(d.held)) held = d.held;
      picked = null; drawHot(); drawHearts(); buildHand(); if (pack.classList.contains("open")) drawPack(); return;
    }
    if (d.t === "got" && Number.isInteger(d.v)) invV = d.v;
    if (d.t === "got" && d.quiet) { for (const s of d.items ?? []) addItem(s); return; }
    if (d.t === "got") { for (const s of d.items ?? []) { addItem(s); toast(`+ ${s.n > 1 ? `${s.n} ` : ""}${itemName(s)}`, s.id === "w" ? `loot ${s.r}` : "got"); if (s.id === "w") snd(s.r === "legendary" || s.r === "epic" ? "gem_collect" : "coin_collect"); } if (d.from) snd("pop_2", { vol: 0.6 }); return; }
    if (d.t === "hello") {
      myId = d.you; roster = new Map(d.roster.map(r => [r.id, r]));
      if (!world || world.seed !== d.seed) { world = makeWorld(d.seed, { keep: 4000, classic: d.classic ?? null }); for (const k of [...meshes.keys()]) dropMesh(k); }
      world.loadEdits(d.edits ?? []); for (const k of meshes.keys()) dirty.add(k);
      Object.assign(me, { x: d.me.x, y: d.me.y, z: d.me.z, yaw: d.me.yaw ?? 0, hp: d.me.hp, kills: d.me.stats?.kills ?? 0 });
      inv = (d.me.inv ?? []).slice(0, 36); while (inv.length < 36) inv.push(null); invV = d.me.v ?? 0; invDirty = false; armor = d.me.armor ?? {}; held = d.me.held ?? 0; look = d.me.look ?? look; isAdmin = Boolean(d.me.admin); cheat = d.me.cheat ?? {};
      home = d.me.home ?? d.spawn ?? null;
      drawHot(); drawHearts(); buildHand(); hello = true;
      if (!d.me.stats?.mined && !d.me.stats?.placed) banner("Welcome to Blocklands", "This world belongs to your server, and it's saved as you go. Build something before nightfall.", 6000);
      else banner("Welcome back", "", 2200);
      if (isAdmin) setTimeout(() => chatLine("★", "Owner commands are on. Press / and type help for the list."), 2500);
      help.classList.toggle("show", !touchy());
    }
    if (d.t !== "s" && d.t !== "hello") return;
    last = d; fVal = d.f; fAt = performance.now(); if (d.day) worldDay = d.day; blood = Boolean(d.blood); if (d.wx) weather = d.wx;
    if (d.t === "s" && d.me) { if (d.me.hp < me.hp && !d.me.dead) { dmgFlash.classList.remove("on"); void dmgFlash.offsetWidth; dmgFlash.classList.add("on"); } me.hp = d.me.hp; if (d.me.dead && !me.dead) { me.dead = true; banner("You died", "You'll wake up at home in a moment. You keep everything you're carrying.", 3800); } me.kills = d.me.kills; drawHearts(); }
    const seen = new Set();
    for (const r of d.ps) {
      const [id, x, y, z, yaw, , , hd, act, actAt, dead, lk] = r; if (id === myId) { selfAct.act = act; selfAct.at = actAt; continue; }
      if (!roster.has(id)) roster.set(id, { id, name: "Player", look: lk });
      const k = "p:" + id; seen.add(k); const b = body(k, "player", { look: lk, name: nameOf(id) });
      b.buf.push([d.now, x, y, z, yaw]); if (b.buf.length > 30) b.buf.shift(); b.act = act; b.actAt = actAt; b.dead = dead; b.held = hd;
    }
    let mine = null; mounts.clear();
    for (const r of d.ms) {
      const [id, type, x, y, z, yaw, hp, max, st, lk, act, actAt, burn, rider] = r, k = "m:" + id; seen.add(k); if (rider) { mounts.set(rider, id); if (rider === myId) mine = id; }
      const b = body(k, type, { look: lk }); b.buf.push([d.now, x, y, z, yaw]); if (b.buf.length > 30) b.buf.shift(); b.hpv = hp; b.max = max; b.st = st; b.act = act; b.actAt = actAt; b.burn = burn;
      if (st === "rise" && !b.rise) b.rise = performance.now(); if (st === "dead" && !b.deadAt) b.deadAt = performance.now();
    }
    if (mine !== riding) { riding = mine; if (riding) { me.fallFrom = null; snd("item_equip", { vol: 0.5 }); tipOnce("horse", "You're in the saddle. Sprint to gallop, and right-click or tap place to climb off."); } }
    seen.add("self"); // your own body stays
    for (const k of [...bodies.keys()]) if (!seen.has(k)) dropBody(k);
    const aSeen = new Set();
    for (const [id, x, y, z, vx, vy, vz] of d.ar ?? []) { aSeen.add(id); let a = arrows.get(id); if (!a) { a = { m: new T.Mesh(arrowGeo, arrowMat) }; scene.add(a.m); arrows.set(id, a); snd("whoosh_1", { vol: 0.5 }); } Object.assign(a, { x, y, z, vx, vy, vz, at: performance.now() }); }
    for (const [id, a] of arrows) if (!aSeen.has(id)) { scene.remove(a.m); arrows.delete(id); }
    for (const ev of d.ev ?? []) onEvent(ev);
    fill(killsEl, ico("skull"), h("span", { text: String(me.kills ?? 0) }));
  }
  function onEvent(ev) {
    if (ev.e === "set") { if (ev.by !== myId) { const was = world.get(ev.x, ev.y, ev.z); setBlock(ev.x, ev.y, ev.z, ev.b); const near = Math.hypot(ev.x - me.x, ev.y - me.y, ev.z - me.z) < 16; if (near) { if (ev.b === 0 && was) { burst(ev.x, ev.y, ev.z, was, 6); snd(pick(matOf(was).brk), { vol: 0.5 }); } else if (ev.b) snd(matOf(ev.b).put, { vol: 0.5 }); } } return; }
    if (ev.e === "join") { roster.set(ev.id, { id: ev.id, name: ev.name, look: ev.look }); if (ev.id !== myId) toast(`${ev.name} joined the world`, "good"); return; }
    if (ev.e === "left") { if (ev.id !== myId) toast(`${nameOf(ev.id)} left`, ""); dropBody("p:" + ev.id); return; }
    if (ev.e === "chat") { chatLine(ev.name, ev.text); return; }
    if (ev.e === "hit") { const b = bodies.get("m:" + ev.id); if (b) b.hit = 0.2; if (ev.by === myId) snd(damageOf(heldItem()) >= 5 ? "sword_slice" : "punch", { vol: 0.7, rate: 0.9 + Math.random() * 0.2 }); return; }
    if (ev.e === "kill") { const b = bodies.get("m:" + ev.id); if (b) b.deadAt = performance.now(); const tame = Boolean(MOBS[ev.type]?.passive); snd(tame ? "pop_2" : ev.type === "slime" || ev.type === "slimelet" ? "impact_wet" : ["zombie", "mummy", "drowned"].includes(ev.type) ? "splat_quick" : ev.type === "spider" || ev.type === "boomer" ? "pop_2" : "bone_snap"); if (ev.type === "colossus") snd("stone_on_stone", { vol: 1, rate: 0.35 }); if (ev.by === myId && !tame) { toast(`You slew a ${MOBS[ev.type]?.name ?? "monster"}`, "good"); clearTimeout(raceSoon); raceSoon = setTimeout(showRace, 18_000); } return; }
    if (ev.e === "burn") { const b = bodies.get("m:" + ev.id); if (b) b.deadAt = performance.now(); return; }
    if (ev.e === "ouch") { if (ev.id === myId) snd("crunch_quick", { vol: 0.8 }); return; }
    if (ev.e === "dead") { if (ev.id !== myId) toast(`${nameOf(ev.id)} ${ev.why === "fall" ? "fell too far" : ev.why === "lava" ? "tried to swim in lava" : ev.why === "drown" ? "drowned" : ev.why === "boom" ? "blew up" : ev.why === "lightning" ? "was struck by lightning" : "was taken by the night"}`, "bad"); return; }
    if (ev.e === "rise") { const b = bodies.get("m:" + ev.id); const p = b?.buf.at(-1); if (p && Math.hypot(p[1] - me.x, p[3] - me.z) < 24 && Math.random() < 0.5) snd("human_breathe_out", { vol: 0.5, rate: 0.55 }); return; }
    if (ev.e === "thunk") { if (Math.hypot(ev.x - me.x, ev.y - me.y, ev.z - me.z) < 14) snd("cork_stabbed", { vol: 0.5 }); return; }
    if (ev.e === "eat" && ev.id === myId) toast("That hit the spot", "good");
    if (ev.e === "boom") { const d = Math.hypot(ev.x - me.x, ev.y - me.y, ev.z - me.z); if (d < 60) { shakeUntil = performance.now() + 450; shakeAmt = Math.max(0.05, 0.6 * (1 - d / 60)); snd(d < 24 ? "explosion_large" : "explosion_medium", { vol: Math.max(0.25, 1 - d / 60), rate: 0.9 + Math.random() * 0.2 }); if (d < 30) snd("stone_rumble", { vol: 0.5, rate: 0.8, delay: 0.15 }); burst(Math.floor(ev.x), Math.floor(ev.y), Math.floor(ev.z), B.COBBLE, 26); flashUntil = performance.now() + 120; } return; }
    if (ev.e === "fuse") { if (Math.hypot(ev.x - me.x, ev.y - me.y, ev.z - me.z) < 30) { snd("fire_lighting", { vol: 0.8 }); toast("TNT lit! Get clear!", "bad"); } return; }
    if (ev.e === "hiss") { const b = bodies.get("m:" + ev.id), p2 = b?.buf.at(-1); if (p2 && Math.hypot(p2[1] - me.x, p2[3] - me.z) < 20) snd("whoosh_1", { vol: 0.9, rate: 0.35 }); return; }
    if (ev.e === "bolt") { bolt(ev.x, ev.y, ev.z); return; }
    if (ev.e === "weather") { weather = ev.kind; toast(ev.kind === "storm" ? "A storm is rolling in. The dead walk in storms, even by day." : ev.kind === "rain" ? "It's starting to rain." : "The skies are clearing.", ev.kind === "storm" ? "bad" : ""); return; }
    if (ev.e === "tame") { if (ev.by === myId) { toast(ev.k === "horse" ? "The horse trusts you. Right-click it to climb on." : "You tamed a wolf! It'll follow you and fight for you.", "good"); snd("harpsichord_chime_positive", { vol: 0.6 }); } else toast(`${ev.name} tamed a ${ev.k ?? "wolf"}`, ""); return; }
    if (ev.e === "untamed") { if (ev.by === myId) toast(ev.k === "horse" ? "The horse eats it and trots off. Try another." : "The wolf sniffs the meat and backs off. Try again.", ""); return; }
    if (ev.e === "boss") { banner("The Bone Colossus has risen", "Something huge is walking under the Blood Moon. Bring friends.", 5000); snd("horror_sting", { vol: 1, rate: 0.6 }); return; }
    if (ev.e === "enrage") { const b = bodies.get("m:" + ev.id); if (b) b.mad = true; banner("The Colossus is enraged!", "It's faster now, and calling for help. Don't stop now.", 3500); snd("horror_sting", { vol: 0.9, rate: 0.45 }); shakeUntil = performance.now() + 600; shakeAmt = 0.3; return; }
    if (ev.e === "bossdown") { banner("The Colossus has fallen!", `${ev.name} landed the final blow.`, 5000); snd("vibraphone_level_complete", { vol: 0.8 }); return; }
    if (ev.e === "slam") { const d = Math.hypot(ev.x - me.x, ev.z - me.z); if (d < 16) { shakeUntil = performance.now() + 350; shakeAmt = 0.35 * (1 - d / 16); snd("impact_heavy_dull", { vol: 0.9 }); snd("stone_rumble", { vol: 0.6, rate: 0.7 }); } return; }
    if (ev.e === "splash") { if (Math.hypot(ev.x - me.x, ev.z - me.z) < 20) snd("splash_quick", { vol: 0.5 }); return; }
    if (ev.e === "crate") { if (chest && chest.x === ev.x && chest.y === ev.y && chest.z === ev.z) { chest.items = ev.items; drawPack(); } return; }
    if (ev.e === "door") { if (Math.hypot(ev.x - me.x, ev.y - me.y, ev.z - me.z) < 16) snd(ev.open ? "door_open" : "door_close", { vol: 0.6 }); return; }
    if (ev.e === "bow") { if (ev.id !== myId) snd("elastic_twang", { vol: 0.35 }); return; }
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
    if (k === "v" || k === "f5") { e.preventDefault(); view = (view + 1) % 3; toast(["First person", "Third person", "Third person (front)"][view], ""); return; }
    if (k === "/" && hello) { e.preventDefault(); openChat(); chatIn.value = "/"; return; }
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
    const ex = me.x, ey = eyeY(), ez = me.z, [dx, dy, dz] = lookDir();
    let blk = null;
    raycast(ex, ey, ez, dx, dy, dz, REACH, (x, y, z, face, t) => { const id = world.get(x, y, z); if (id && !BLOCKS[id]?.liquid) { blk = { x, y, z, id, face: face ?? [0, 1, 0], t }; return true; } return false; });
    // a monster in the way beats the block behind it
    let mob = null;
    for (const [k, b] of bodies) {
      if (!k.startsWith("m:") || b.st === "dead" || b.deadAt) continue; const p = b.g.position, M = MOBS[b.kind]; if (!M) continue;
      if (Number(k.slice(2)) === riding) continue;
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
      bowAt = now + ARROW.every; flushInv(); take(124, 1); invChanged(); const [dx, dy, dz] = lookDir(); send({ t: "shoot", dx, dy, dz }); swingT = 1; snd("elastic_twang", { vol: 0.7, rate: 0.9 + Math.random() * 0.2 }); return;
    }
    if (target?.mob) { if (now < nextHit) return; nextHit = now + 340; swingT = 1; send({ t: "hit", id: target.mob }); return; }
    if (fresh) { swingT = 1; if (!target) { send({ t: "swing" }); snd("swipe", { vol: 0.3 }); } }
  }
  function secondary() {
    if (!canPlay()) return;
    const s = heldItem(); const now = performance.now(); if (now < nextPlace) return; nextPlace = now + 220;
    if (tvOpen()) return;
    if (riding) { send({ t: "ride" }); riding = null; me.vy = 3; nextPlace = now + 500; return; }
    // people and animals: trade with a villager, win over a wolf or a horse with food, climb on
    if (target?.mob) {
      const kind = bodies.get("m:" + target.mob)?.kind;
      if (kind === "villager") { tradeVoice = ["ian", "sean", "karen", "meghan"][target.mob % 4]; trading = true; togglePack(true); snd(`vo_${tradeVoice}_greeting${[1, 3, 6][Math.floor(Math.random() * 3)]}`, { vol: 0.8 }); return; }
      if (ANIMALS[kind]?.rides && bodies.get("m:" + target.mob)?.st === "tame") { send({ t: "ride", id: target.mob }); nextPlace = now + 500; return; }
      if (ANIMALS[kind]?.tamable && ANIMALS[kind].feeds.includes(s?.id) && bodies.get("m:" + target.mob)?.st !== "tame") { flushInv(); s.n--; if (!s.n) inv[held] = null; invChanged(); buildHand(); send({ t: "tame", id: target.mob }); snd("munching_food", { vol: 0.6 }); swingT = 0.5; return; }
    }
    // fishing: cast into the water you're looking at
    if (s && s.id === 143) {
      if (fishing) { fishing = null; dropBobber(); return; }
      const [dx, dy, dz] = lookDir(); let spot = null;
      raycast(me.x, eyeY(), me.z, dx, dy, dz, 16, (x, y, z) => { const id = world.get(x, y, z); if (id === B.WATER) { spot = [x, y, z]; return true; } return Boolean(id && !BLOCKS[id]?.cross); });
      if (!spot) { toast("Cast into some water", ""); return; }
      fishing = { x: spot[0], y: spot[1], z: spot[2], at: now }; send({ t: "fish", x: spot[0], y: spot[1], z: spot[2] }); showBobber(spot); swingT = 1; snd("throw", { vol: 0.6 }); return;
    }
    // TNT: light it and get clear
    if (target && !target.mob && BLOCKS[target.id]?.tnt && !(s && placeable(s.id))) { send({ t: "light", x: target.x, y: target.y, z: target.z }); swingT = 0.5; return; }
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
        setBlock(target.x, target.y + 1, target.z, B.SPROUT); flushInv(); send({ t: "place", x: target.x, y: target.y + 1, z: target.z, b: B.SPROUT });
        s.n--; if (!s.n) inv[held] = null; invChanged(); buildHand(); swingT = 0.6; snd("grass_shuffle", { vol: 0.6 }); return;
      }
    }
    if (!s || !placeable(s.id) || !target || target.mob) return;
    const [fx, fy, fz] = target.face, x = target.x + fx, y = target.y + fy, z = target.z + fz;
    const here = world.get(x, y, z); if (here && !BLOCKS[here]?.liquid && here !== B.TALL_GRASS) return;
    if (needsFloor(s.id) && !solid(world.get(x, y - 1, z))) return;
    if (BLOCKS[s.id].solid && me.x + 0.3 > x && me.x - 0.3 < x + 1 && me.z + 0.3 > z && me.z - 0.3 < z + 1 && me.y < y + 1 && me.y + PLAYER.h > y) return;
    setBlock(x, y, z, s.id); flushInv(); send({ t: "place", x, y, z, b: s.id }); s.n--; if (!s.n) inv[held] = null; invChanged(); buildHand(); swingT = 0.7;
    snd(s.id === B.TORCH || s.id === B.LANTERN ? "fire_lighting" : matOf(s.id).put, { vol: s.id === B.TORCH ? 0.45 : 0.7 });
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
    const feet = world.get(Math.floor(me.x), Math.floor(me.y + 0.2), Math.floor(me.z)), head = world.get(Math.floor(me.x), Math.floor(eyeY()), Math.floor(me.z));
    me.inWater = BLOCKS[feet]?.liquid || BLOCKS[world.get(Math.floor(me.x), Math.floor(me.y + 0.9), Math.floor(me.z))]?.liquid;
    const lava = feet === B.LAVA || head === B.LAVA;
    const chilled = performance.now() < chillUntil; chillEl.classList.toggle("on", chilled);
    const flying = Boolean(cheat.fly || cheat.noclip), boost = cheat.speed ?? 1, hold = heldItem()?.id, wet = d => world.get(Math.floor(me.x), Math.floor(me.y + d), Math.floor(me.z)) === B.WATER;
    boating = hold === 148 && !riding && !flying && (wet(0.3) || wet(-0.1)); gliding = hold === 149 && !riding && !flying && !me.ground && !me.inWater && !boating && (gliding || me.vy < -3);
    if (hold === 148 && !boating) tipOnce("boat", "Hold the boat and step into water to climb in."); if (hold === 149) tipOnce("glider", "Jump off something high while you hold the glider. It opens on its own.");
    const sp = (flying ? (keys.has("control") ? PLAYER.sprint * 2.2 : PLAYER.sprint * 1.3) : (sprint ? PLAYER.sprint : PLAYER.walk) * (riding ? (me.inWater ? 0.7 : 1.9) : boating ? 1.5 : me.inWater ? 0.55 : 1) * (chilled ? 0.55 : 1)) * boost;
    let mx = 0, mz = 0;
    if (playing) { const l = Math.hypot(fwd, side) || 1, f = fwd / Math.max(1, l), s = side / Math.max(1, l); mx = -Math.sin(me.yaw) * f + Math.cos(me.yaw) * s; mz = -Math.cos(me.yaw) * f - Math.sin(me.yaw) * s; }
    if (gliding) { const k = 9.5 - Math.max(-3, Math.min(3, me.pitch * 4)); mx = -Math.sin(me.yaw) * k / sp + mx * 0.25; mz = -Math.cos(me.yaw) * k / sp + mz * 0.25; }
    const acc = flying ? 10 : boating ? 2 : gliding ? 1.8 : riding ? (me.ground ? 6 : 3) : me.ground ? 14 : 4;
    me.vx += (mx * sp - me.vx) * Math.min(1, dt * acc); me.vz += (mz * sp - me.vz) * Math.min(1, dt * acc);
    const jump = playing && (keys.has(" ") || touchJump);
    if (flying) { const up = (jump ? 1 : 0) - (playing && keys.has("shift") ? 1 : 0); me.vy += (up * sp * 0.8 - me.vy) * Math.min(1, dt * 10); me.fallFrom = null; }
    else if (boating) { me.vy = wet(0.3) ? Math.min(2.6, me.vy + 26 * dt) : me.vy * Math.max(0, 1 - dt * 12) - 0.6 * dt; if (jump && !wet(0.3)) me.vy = 4; me.fallFrom = null; }
    else if (gliding) { const fall = -1.7 + Math.min(0, me.pitch) * 5; me.vy += (fall - me.vy) * Math.min(1, dt * 5); me.fallFrom = null; }
    else if (me.inWater) { me.vy = jump ? Math.min(3.6, me.vy + 22 * dt) : Math.max(-2.4, me.vy - 10 * dt); me.fallFrom = null; }
    else { me.vy = Math.max(-50, me.vy - PLAYER.gravity * dt); if (jump && me.ground) { me.vy = PLAYER.jump * (riding ? 1.18 : 1); me.ground = false; } }
    const wasGround = me.ground;
    // small steps, so a fast fall never skips through a floor
    const n = Math.ceil(Math.max(Math.abs(me.vx), Math.abs(me.vy), Math.abs(me.vz)) * dt / 0.3) || 1; let ground = false;
    if (cheat.noclip) { me.x += me.vx * dt; me.y += me.vy * dt; me.z += me.vz * dt; }
    else for (let i = 0; i < n; i++) { const r = moveBody(world, me, me.vx * dt / n, me.vy * dt / n, me.vz * dt / n, PLAYER.w, PLAYER.h); if (r.ground) ground = true; }
    if (!ground && me.vy <= 0 && boxHits(world, me.x, me.y - 0.05, me.z, PLAYER.w, 0.05)) ground = true;
    me.ground = ground;
    // falling: count from the highest point; land hard and it hurts
    if (!ground && !me.inWater && !flying) { if (me.fallFrom === null || me.y > me.fallFrom) me.fallFrom = me.y; }
    if (ground && !wasGround) { const drop = (me.fallFrom ?? me.y) - me.y; me.fallFrom = null; if (drop > (riding ? 6.6 : 3.6)) { send({ t: "hurt", dmg: Math.ceil(drop - (riding ? 6 : 3)), why: "fall" }); snd("harsh_thud"); } else if (drop > 1.2) snd(matOf(world.get(Math.floor(me.x), Math.floor(me.y - 0.5), Math.floor(me.z))).step + "1", { vol: 0.5 }); }
    if (ground) me.fallFrom = null;
    if (lava && performance.now() > me.lavaAt) { me.lavaAt = performance.now() + 500; send({ t: "hurt", dmg: 3, why: "lava" }); }
    if (BLOCKS[head]?.liquid && head === B.WATER) { me.headWet += dt; if (me.headWet > 12 && performance.now() > me.lavaAt) { me.lavaAt = performance.now() + 1000; send({ t: "hurt", dmg: 2, why: "drown" }); } } else me.headWet = 0;
    if (me.inWater && !me.wasWater && me.vy < -4) snd(me.vy < -10 ? "water_splashing" : "splash_quick", { vol: 0.6 }); me.wasWater = me.inWater;
    if (me.y < -20 && !flying) { me.y = H; me.vy = 0; send({ t: "hurt", dmg: 20, why: "fall" }); }
    // footsteps
    const moved = Math.hypot(me.vx, me.vz) * dt; if (ground && moved > 0) { me.stepAcc += moved; if (me.stepAcc > (sprint ? 2.4 : 1.9)) { me.stepAcc = 0; const under = world.get(Math.floor(me.x), Math.floor(me.y - 0.5), Math.floor(me.z)); if (under) snd(matOf(under).step + (1 + Math.floor(Math.random() * 4)), { vol: sprint ? 0.32 : 0.24, rate: 0.92 + Math.random() * 0.16 }); } }
    if (performance.now() > sendAt) { sendAt = performance.now() + 100; send({ t: "in", x: +me.x.toFixed(2), y: +me.y.toFixed(2), z: +me.z.toFixed(2), yaw: +me.yaw.toFixed(2), pitch: +me.pitch.toFixed(2), held }); }
  }

  // ---- each frame ----
  const ro = new ResizeObserver(() => { const w = host.clientWidth, hh = host.clientHeight; if (!w || !hh) return; renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); }); ro.observe(host);
  let raf = 0, prev = performance.now(), gone = 0, music = null, night = null;
  const qTmp = new T.Quaternion(), eTmp = new T.Euler(), stormCol = new T.Color(0x4a525e), topTint = new T.Color(0.55, 0.72, 1.0); const bloodCol = new T.Color(0x4a0606); const dayCol = new T.Color(0x8ec8ff), duskCol = new T.Color(0xf2925e), nightCol = new T.Color(0x070b1c), tmp = new T.Color(), waterFog = new T.Color(0x1d4f8a);
  function frame() {
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) { if (++gone > 30) api.destroy(); return; } gone = 0;
    const nowP = performance.now(), dt = Math.min(0.05, (nowP - prev) / 1000); prev = nowP;
    if (!world || !hello) { gfx.draw({ now: nowP }); return; }
    physics(dt);
    camera.position.set(me.x, eyeY(), me.z); camera.rotation.set(me.pitch, me.yaw, 0, "YXZ");
    if (view) {
      // pull the camera back (or out front), stopping short of any wall in the way
      const [lx, ly, lz] = lookDir(), sgn = view === 1 ? -1 : 1; let dist = 4.2;
      for (let t = 0.3; t <= 4.2; t += 0.1) { const x = me.x + lx * t * sgn, y = eyeY() + ly * t * sgn, z = me.z + lz * t * sgn; if (opaque(world.get(Math.floor(x), Math.floor(y), Math.floor(z)))) { dist = Math.max(0.3, t - 0.3); break; } }
      camera.position.set(me.x + lx * dist * sgn, eyeY() + ly * dist * sgn, me.z + lz * dist * sgn);
      if (view === 2) camera.rotation.set(-me.pitch, me.yaw + Math.PI, 0, "YXZ");
    }
    { // your own body, only drawn when the camera is outside it
      const sb = body("self", "player", { look, name: null }); sb.buf = [[0, me.x, me.y, me.z, me.yaw]]; sb.g.visible = view !== 0 && !me.dead; sb.act = selfAct.act; sb.actAt = selfAct.at; sb.dead = me.dead; sb.riding = Boolean(riding);
      if ((boating || gliding) && !myKit) { myKit = { boat: boatMesh(), wing: wingMesh() }; scene.add(myKit.boat, myKit.wing); }
      if (myKit) { myKit.boat.visible = boating; myKit.wing.visible = gliding; const go = Math.hypot(me.vx, me.vz), roll = Math.sin(nowP / 700) * 0.03; if (boating) { myKit.boat.position.set(me.x, me.y - 0.05 + Math.sin(nowP / 520) * 0.03, me.z); myKit.boat.rotation.set(roll, me.yaw + Math.PI, roll); for (const [i, o] of myKit.boat.userData.oars.entries()) { o.rotation.y = (i ? -1 : 1) * Math.sin(nowP / 260) * Math.min(0.6, go * 0.12); o.rotation.z = (i ? -1 : 1) * (0.28 + Math.cos(nowP / 260) * Math.min(0.2, go * 0.05)); } } if (gliding) { myKit.wing.position.set(me.x, me.y + 2.6, me.z); myKit.wing.rotation.set(0.1 - me.pitch * 0.3, me.yaw + Math.PI, 0, "YXZ"); } }
    }
    if (nowP < shakeUntil) { const k = shakeAmt * ((shakeUntil - nowP) / 450); camera.position.x += (Math.random() - 0.5) * k; camera.position.y += (Math.random() - 0.5) * k; camera.position.z += (Math.random() - 0.5) * k; }
    streamChunks(touchy() ? 6 : 9);
    // the time of day
    const f = (fVal + (nowP - fAt) / (20 * 60 * 1000)) % 1, dl = daylight(f), dusk = Math.max(0, 1 - Math.abs(f - 0.635) / 0.05) + Math.max(0, 1 - Math.abs(f - 0.99) / 0.03);
    tmp.copy(nightCol).lerp(dayCol, (dl - 0.18) / 0.82).lerp(duskCol, Math.min(0.6, dusk * 0.6));
    const nightNow = isNight(f);
    if (blood && nightNow) tmp.lerp(bloodCol, 0.55);
    const gloom = weatherFrame(dt, nowP); if (gloom) tmp.lerp(stormCol, gloom);
    const under = BLOCKS[world.get(Math.floor(me.x), Math.floor(eyeY()), Math.floor(me.z))]?.liquid;
    scene.background.copy(under ? waterFog : tmp); uni.uFog.value.copy(under ? waterFog : tmp);
    uni.uNear.value = under ? 2 : FAR * 0.55; uni.uFar.value = under ? 18 : FAR - 6; water.classList.toggle("on", Boolean(under));
    const dim = 1 - gloom * 0.45; uni.uSky.value.setRGB(dl * dim, dl * (0.95 + 0.05 * (1 - dusk)) * dim, dl * (1 - dusk * 0.25) * dim);
    hemi.intensity = 0.3 + dl * 0.75; sun.intensity = dl * 2;
    const ang = f * Math.PI * 2; sky.position.copy(camera.position);
    sunMesh.position.set(Math.cos(ang) * 250, Math.sin(ang) * 250, 40); sunMesh.lookAt(camera.position); moonMesh.position.set(-Math.cos(ang) * 250, -Math.sin(ang) * 250, -40); moonMesh.lookAt(camera.position);
    sun.position.set(me.x + Math.cos(ang) * 50, Math.max(10, Math.sin(ang) * 50), me.z + 10); sun.target.position.set(me.x, me.y, me.z);
    stars.material.opacity = Math.max(0, 1 - dl * 1.6);
    uni.uTime.value = (nowP / 1000) % 10000; uni.uFlick.value = 0.94 + Math.sin(nowP / 90) * 0.025 + Math.sin(nowP / 37) * 0.02 + Math.sin(nowP / 211) * 0.015;
    uni.uSunDir.value.set(Math.cos(ang), Math.sin(ang), 0.16).normalize(); uni.uSunAmt.value = Math.max(0, Math.min(1, Math.sin(ang) * 3)) * (1 - gloom);
    { // the strong light: the sun by day, warmer when it's low, and the moon by night
      const q = Math.round(ang / 0.006) * 0.006, up = Math.sin(q), day = up > -0.02, a = day ? q : q + Math.PI, hi = Math.abs(up), k = Math.min(1, hi * 5); uni.uKey.value.set(Math.cos(a), Math.max(0.08, Math.sin(a)), 0.34).normalize();
      if (day) uni.uKeyC.value.setRGB(1.75, 1.05 + 0.5 * Math.min(1, hi * 1.8), 0.55 + 0.72 * Math.min(1, hi * 1.6)).multiplyScalar(k * (1 - gloom * 0.9)); else uni.uKeyC.value.setRGB(blood ? 0.6 : 0.24, blood ? 0.13 : 0.34, blood ? 0.12 : 0.6).multiplyScalar(k * (1 - gloom * 0.8));
      if (under) uni.uKeyC.value.multiplyScalar(0.25); sunGlow = day && !under ? 0.34 * k * (1 - gloom) : 0; gfx.grade.shaftC.value.set(1, 0.78, 0.5); motes.mesh.material.uniforms.col.value.set(day ? "#ffe9b0" : "#b8ff9a").multiplyScalar(under ? 0.2 : day ? 1.4 : 2.6); sunMesh.material.color.setRGB(5, 4, 2.6).multiplyScalar(Math.max(0, 1 - gloom)); }
    uni.uTop.value.copy(under ? waterFog : tmp).multiply(topTint).multiplyScalar(0.92); skyDome.visible = !under; skyDome.material.uniforms.uDusk.value = Math.min(1, dusk);
    clouds.visible = !under; clouds.position.set(me.x, 128, me.z); clouds.material.uniforms.uOff.value.set(me.x, -me.z);
    clouds.material.uniforms.uCover.value = weather === "storm" ? 0.85 : weather === "rain" ? 0.68 : 0.42;
    clouds.material.uniforms.uLit.value.setRGB(0.25 + dl * 0.75, 0.25 + dl * 0.73 - dusk * 0.12, 0.3 + dl * 0.7 - dusk * 0.25).multiplyScalar(1 - gloom * 0.45);
    moonMesh.material.color.set(blood && nightNow ? 0xff3a2a : 0xffffff).multiplyScalar(1.8);
    const when = `Day ${worldDay} · ${nightNow ? (blood ? "Blood Moon" : "Night") : f > 0.55 ? "Evening" : f < 0.12 ? "Morning" : "Daytime"}`;
    if (clock.dataset.when !== when) { clock.dataset.when = when; clock.classList.toggle("blood", nightNow && blood); fill(clock, ico(nightNow ? "night" : "sun", nightNow ? (blood ? "#ff6060" : "#b9c6ff") : "#ffd46b"), h("span", { text: when })); }
    // where you are, and which way home is
    const homeDist = home ? Math.hypot(home[0] - me.x, home[2] - me.z) : 0, homeAng = home ? Math.atan2(-(home[0] - me.x), -(home[2] - me.z)) - me.yaw : 0;
    const where = `${Math.floor(me.x)} ${Math.floor(me.y)} ${Math.floor(me.z)}|${home ? Math.round(homeDist) : ""}|${Math.round(homeAng * 20)}`;
    if (compass.dataset.w !== where) { compass.dataset.w = where; const arrow = h("i", { class: "bl-arrow" }); arrow.style.transform = `rotate(${-homeAng}rad)`; fill(compass, h("span", { text: `X ${Math.floor(me.x)} · Y ${Math.floor(me.y)} · Z ${Math.floor(me.z)}` }), home && homeDist > 3 ? h("span", { class: "bl-home" }, ico("house"), arrow, h("b", { text: `${Math.round(homeDist)} m` })) : null); }
    nightWas = nightNow;
    // music by day, crows and wind at night
    if (sfx?.loop && !music) { music = sfx.loop("bgm_day", 0); night = sfx.loop("ambient_night", 0); }
    music?.set(nightNow || under ? 0 : 0.22, 2); night?.set(nightNow ? 0.35 : 0, 2);
    if (sfx?.loop && !rainLoop) { rainLoop = sfx.loop("rain_loop", 0); windLoop = sfx.loop("ambient_wind", 0); dripLoop = sfx.loop("cave_drips", 0); }
    const deep = world.ground(Math.floor(me.x), Math.floor(me.z)) > me.y + 8 && me.y < 30; // well below sea level
    rainLoop?.set(wx.wet && !wx.cold && !under ? (weather === "storm" ? 0.5 : 0.32) : wx.roofed && weather !== "clear" && !deep ? 0.1 : 0, 2.5);
    windLoop?.set(deep || under ? 0 : weather === "storm" ? 0.32 : wx.cold && weather !== "clear" ? 0.25 : me.y > 50 ? 0.16 : 0, 3);
    dripLoop?.set(deep ? 0.3 : 0, 3);
    if (Math.random() < dt / 20) snd(nightNow ? (Math.random() < 0.5 ? "crow_1" : "crows_multiple") : "bird_tweet", { vol: 0.25 });

    // pointing at something
    target = canPlay() ? findTarget() : null;
    if (target && !target.mob) { outline.visible = true; outline.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5); const cr = BLOCKS[target.id]?.cross; outline.scale.set(cr ? 0.6 : 1, cr ? 0.8 : 1, cr ? 0.6 : 1); if (cr) outline.position.y -= 0.1; }
    else outline.visible = false;
    cross.classList.toggle("mob", Boolean(target?.mob));
    digTick(dt);
    if ((mouseL || touchDig) && (target?.mob || heldItem()?.id === 123)) primary(false);
    if (mouseR && nowP > nextPlace) secondary();

    bossFrame(); tvFrame(nowP);
    if (bobber) { bobber.position.y = (fishing?.y ?? 0) + 0.86 + Math.sin(nowP / 300) * 0.04; if (heldItem()?.id !== 143) { fishing = null; dropBobber(); } }
    // hand
    swingT = Math.max(0, swingT - dt * 3.2); const sw = Math.sin(swingT * Math.PI);
    const bob = me.ground ? Math.sin(nowP / 130) * Math.min(1, Math.hypot(me.vx, me.vz) / 4) * 0.02 : 0;
    hand.position.set(0.42 - sw * 0.12, -0.36 + bob - sw * 0.05, -0.62 - sw * 0.1); hand.rotation.set(-sw * 0.9, sw * 0.3, 0);
    hand.visible = !me.dead && view === 0;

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
      if (b.key === "m:" + riding) { b.g.position.set(me.x, me.y, me.z); b.g.rotation.y = me.yaw + Math.PI; b.spd = Math.hypot(me.vx, me.vz); } else { b.g.position.set(x, y, z); b.g.rotation.y = yaw + Math.PI; }
      if (b.kind === "player") { const id = b.key.slice(2); if (b.key !== "self") b.riding = mounts.has(id); const at = d => world.get(Math.floor(x), Math.floor(y + d), Math.floor(z)); if (b.key === "self") { if (b.c) b.c.obj.position.y = riding ? SADDLE - 0.12 : boating ? 0.1 : 0; } else wear(b, b.held === "148" && (at(0.3) === B.WATER || at(-0.1) === B.WATER), b.held === "149" && c[2] < a[2] - 0.02 && !solid(at(-1)), mounts.has(id)); }
      if (b.hp) { b.hp.quaternion.copy(camera.quaternion); b.hp.quaternion.premultiply(qTmp.setFromEuler(eTmp.set(0, -b.g.rotation.y, 0))); const fr = Math.max(0, (b.hpv ?? 1) / (b.max || 1)); b.bar.scale.x = Math.max(0.001, fr); b.bar.position.x = -(1 - fr) * 0.4; b.hp.visible = fr < 1 && !b.deadAt; }
      const c2 = b.c; if (!c2) continue;
      const dead = Boolean(b.deadAt), wind = b.actAt && sNow() - b.actAt < 600;
      if (b.kind === "player") {
        c2.obj.visible = !b.dead;
        if (b.act === "hit" && rtFresh(b)) play(c2, "Melee_1H_Attack_Chop", { once: true, speed: 1.6 });
        else if (b.act === "shoot" && rtFresh(b)) play(c2, "Ranged_1H_Shoot", { once: true, speed: 1.3 });
        else if ((b.act === "dig" || b.act === "place") && rtFresh(b)) play(c2, "Melee_1H_Attack_Stab", { once: true, speed: 1.5 });
        else if (b.spd > 0.8 && !b.riding) { if (c2.now !== "Running_A" && !(c2.acts[c2.now]?.isRunning() && c2.now?.startsWith("Melee"))) play(c2, "Running_A", { speed: Math.max(0.8, b.spd / 4.5) }); }
        else if (!c2.acts[c2.now]?.isRunning() || c2.now === "Running_A") play(c2, "Idle_A");
      } else if (ANIMALS[b.kind] || MOBS[b.kind]?.blocky) {
        if (b.st === "tame" && b.kind === "wolf" && c2.head && !c2.collar) { c2.collar = new T.Mesh(new T.BoxGeometry(0.46, 0.1, 0.42), new T.MeshLambertMaterial({ color: 0xd8302c })); c2.collar.position.set(0, -0.2, 0); c2.head.add(c2.collar); }
        if (MOBS[b.kind]?.hops && !dead) { const sq = Math.sin(nowP / 120); c2.obj.scale.set(1 + sq * 0.08, 1 - sq * 0.12, 1 + sq * 0.08); }
        if (dead) { const kk = Math.min(1, (nowP - b.deadAt) / 450); c2.obj.rotation.z = kk * 1.5; c2.obj.position.y = kk * 0.1; }
        else { const sw = Math.sin(nowP / (b.spd > 2 ? 70 : 140)) * Math.min(0.7, b.spd * 0.35); c2.legs.forEach((l, i) => { l.rotation.x = (i % 2 === (i < 2 ? 0 : 1) ? sw : -sw); }); c2.obj.position.y = b.kind === "chicken" ? Math.abs(sw) * 0.04 : 0; }
      } else if (b.kind === "zombie" || MOBS[b.kind]?.zed) {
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
      const glow = b.hit > 0 ? [1, 0.1, 0.1, 0.6] : b.kind === "boomer" && b.act === "fuse" && sNow() - b.actAt < 2500 ? [1, 1, 1, (Math.sin(nowP / 45) + 1) * 0.45] : b.burn && !dead ? [1, 0.45, 0.1, 0.35 + Math.sin(nowP / 60) * 0.2] : null;
      if (glow || b.glowing) { c2.obj.traverse(o => { if (o.isMesh && o.material?.emissive) { o.material.emissive.setRGB(glow?.[0] ?? 0, glow?.[1] ?? 0, glow?.[2] ?? 0); o.material.emissiveIntensity = glow?.[3] ?? 0; } }); b.glowing = Boolean(glow); }
      if (dead && nowP - b.deadAt > 1400) b.g.visible = false;
    }
    for (const a of arrows.values()) { const t = (nowP - a.at) / 1000; a.m.position.set(a.x + a.vx * t, a.y + a.vy * t - 4.5 * t * t, a.z + a.vz * t); a.m.lookAt(a.m.position.x + a.vx, a.m.position.y + a.vy - 9 * t, a.m.position.z + a.vz); }
    for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.life -= dt; p.vy -= 18 * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.scale.setScalar(Math.max(0.01, p.life)); if (p.life <= 0) { scene.remove(p.m); bits.splice(i, 1); } }
    if (center.classList.contains("show") && nowP > centerUntil) center.classList.remove("show");
    castShadows(gfx.step()); motes.step(nowP / 1000 % 1000, camera, canvas.height); gfx.draw({ now: nowP, sun: uni.uSunDir.value, power: sunGlow });
  }
  const sNow = () => (last?.now ?? Date.now()) + (performance.now() - fAt);
  const rtFresh = b => sNow() - b.actAt < 500;

  // ---- the weekly monster prize: where you stand, refreshed every half minute (and soon after you get a kill) ----
  let raceTimer = 0, raceSoon = 0;
  function showRace() {
    if (!races || destroyed) return;
    Promise.resolve(races()).then(list => {
      const p = (list ?? []).find(x => x.rule === "realm"); if (!p || destroyed) { fill(raceEl, ); raceEl.classList.remove("on"); return; }
      const mine = p.top.find(r => r.me) ?? p.mine, lead = p.top[0];
      raceEl.classList.add("on"); raceEl.title = `${p.title}: ${p.label}`;
      fill(raceEl, ico("trophy", "#ffd46b"), h("span", { text: mine ? `#${mine.rank} · ${mine.text}` : "Not on the board yet" }), lead && !lead.me ? h("small", { text: `1st: ${lead.name}, ${lead.text}` }) : null);
    }).catch(() => {});
  }
  if (races) { showRace(); raceTimer = setInterval(showRace, 30_000); }

  // ---- start ----
  fill(help, h("b", { text: "Click to play" }), h("span", { text: "WASD move · Space jump · Shift sprint · Left click dig and fight · Right click place, eat, wear, hoe, plant, sleep, open, light TNT, fish, trade with villagers, tame wolves with meat and horses with apples or wheat · 1–9 or wheel pick · E pack and crafting · V third person · Enter chat" }));
  center.className = "bl-center show"; center.textContent = "Building the world…"; centerUntil = performance.now() + 60_000;
  const atlasReady = new Promise((ok, no) => new T.TextureLoader().load(ATLAS, t => { t.magFilter = T.NearestFilter; t.minFilter = T.NearestMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.colorSpace = T.SRGBColorSpace; ok(t); }, undefined, no));
  Promise.all([atlasReady, loadRealm(), glb("cryptanims"), glb("gear")]).then(([tex, d, an, ge]) => {
    if (destroyed) return; atlas = tex; uni.map.value = tex; data = d; clips = an.animations; gear = {}; for (const c of ge.scene.children) gear[c.name] = c;
    // the average color of each block's texture, for the bits that fly off it
    try { const cv = document.createElement("canvas"); cv.width = cv.height = 256; const g = cv.getContext("2d"); g.drawImage(tex.image, 0, 0, 256, 256); tileColors = {}; for (const b of Object.values(BLOCKS)) { const [c, r] = b.tex, px = g.getImageData(c * 16, r * 16, 16, 16).data; let R = 0, G = 0, Bc = 0, n = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) { R += px[i]; G += px[i + 1]; Bc += px[i + 2]; n++; } if (n) tileColors[b.tex.join(",")] = `rgb(${R / n | 0},${G / n | 0},${Bc / n | 0})`; } } catch { /* plain gray bits then */ }
    connect();
  }).catch(() => { center.textContent = "Blocklands couldn't load on this device."; });
  raf = requestAnimationFrame(frame);

  const api = {
    destroy() {
      if (destroyed) return; destroyed = true; try { tvVideo.pause(); tvVideo.removeAttribute("src"); tvVideo.load(); } catch { /* fine */ } cancelAnimationFrame(raf); ro.disconnect(); clearTimeout(invSendT); clearInterval(raceTimer); clearTimeout(raceSoon); menu.done(); offSettings();
      if (hello) send({ t: "inv", inv, armor, held });
      window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); window.removeEventListener("mouseup", mouseUp);
      document.removeEventListener("pointerlockchange", onLock); document.removeEventListener("mousemove", onMove);
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      music?.stop(); night?.stop();
      try { ws?.close(1000, "left"); } catch { /* fine */ }
      for (const k of [...meshes.keys()]) dropMesh(k);
      gfx.destroy(); shT.dispose(); renderer.dispose(); fill(host, ); onLeave?.();
    }
  };
  return api;
}
