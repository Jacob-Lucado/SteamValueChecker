// Desk Derby's look: loads the models, surfaces and rooms, gives them real materials, and hands on
// the camera work from gfx.js.
import * as T from "./three-0.187-full.js";

const DIR = new URL("./models/derby/", import.meta.url).href;
const grab = (u, how) => fetch(DIR + u, { cache: "no-cache" }).then(r => (r.ok ? r[how]() : Promise.reject(new Error(`${u}: ${r.status}`))));
const once = new Map(), keep = (k, fn) => { if (!once.has(k)) once.set(k, fn().catch(e => { once.delete(k); throw e; })); return once.get(k); };

// ---- models: positions, normals, picture spots, color + how shaded it is, and shine/metal/glow/paint, one after another ----
const geos = {};
const open_ = new Set(); /** Models with holes or thin sides in them, which want both sides drawn or you see straight through. Say so before they're loaded. */
export const twoSided = L => { for (const id of L) { open_.add(id); const q = geos[id]; if (q) geos[id] = q.map(g => (g && !g.userData.both ? both(g) : g)); } };
function both(g) {
  const o = new T.BufferGeometry(), n = g.attributes.position.count, I = g.index.array, ix = new (n * 2 > 65535 ? Uint32Array : Uint16Array)(I.length * 2); for (const [k, a] of Object.entries(g.attributes)) { const w = a.itemSize, src = a.isInterleavedBufferAttribute ? a.data.array : a.array, C = src.constructor, out = new C(n * 2 * w); for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) { const v = a.isInterleavedBufferAttribute ? src[i * a.data.stride + a.offset + j] : src[i * w + j]; out[i * w + j] = v; out[(i + n) * w + j] = k === "normal" ? -v : v; } o.setAttribute(k, new T.BufferAttribute(out, w, a.normalized)); }
  ix.set(I); for (let i = 0; i < I.length; i += 3) { ix[I.length + i] = I[i] + n; ix[I.length + i + 1] = I[i + 2] + n; ix[I.length + i + 2] = I[i + 1] + n; } o.setIndex(new T.BufferAttribute(ix, 1)); o.computeBoundingSphere(); o.userData.keep = o.userData.both = true; return o;
}
export const loadSet = name => keep("set:" + name, async () => {
  const buf = await grab(name + ".bin", "arrayBuffer"), hl = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), at = 4 + hl;
  for (const [id, parts] of Object.entries(head)) geos[id] = parts.map(p => {
    if (!p) return null; const g = new T.BufferGeometry(), q = new Int16Array(buf, at + p.at[0], p.n * 4), pos = new Float32Array(p.n * 3), k = p.s / 32767; for (let i = 0; i < p.n; i++) { pos[i * 3] = q[i * 4] * k; pos[i * 3 + 1] = q[i * 4 + 1] * k; pos[i * 3 + 2] = q[i * 4 + 2] * k; }
    g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(buf, at + p.at[1], p.n * 4), 4), 3, 0, true)); g.setAttribute("uv", new T.BufferAttribute(new Uint16Array(buf, at + p.at[2], p.n * 2), 2, true));
    g.setAttribute("tint", new T.BufferAttribute(new Uint8Array(buf, at + p.at[3], p.n * 4), 4, true)); g.setAttribute("orm", new T.BufferAttribute(new Uint8Array(buf, at + p.at[4], p.n * 4), 4, true)); g.setIndex(new T.BufferAttribute(p.w ? new Uint32Array(buf, at + p.at[5], p.i) : new Uint16Array(buf, at + p.at[5], p.i), 1)); g.computeBoundingSphere(); g.userData.keep = true; return open_.has(id) ? both(g) : g;
  });
});
export const geo = (id, glass = 0) => geos[id]?.[glass] ?? null;
export const addGeo = (id, g, glass = null) => { geos[id] = [g, glass]; };
const picture = (u, srgb, repeat = true) => keep("pic:" + u, async () => {
  const b = await createImageBitmap(await grab(u, "blob"), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), t = new T.Texture(b); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
});

// ---- shared by every material: things far away melt into the room behind them ----
const U = { room: { value: null }, roomK: { value: 1 }, near: { value: 95 }, far: { value: 215 }, low: { value: 0.012 }, time: { value: 0 }, glow: { value: 5 } };
export const world = U;
const ROOM = "uniform sampler2D uRoom; uniform float uRoomK; uniform float uNear; uniform float uFar; uniform float uLow;\nvec3 roomAt(vec3 d, float blur){ vec2 q = vec2(atan(d.z, d.x) * .15915494 + .5, acos(clamp(d.y, -1., 1.)) * .31830989); vec3 c = textureLod(uRoom, q, blur).rgb; c *= c; return c * c * uRoomK; }\n";
const FADE = "{ vec3 dir = normalize((-vViewPosition) * mat3(viewMatrix)); float f = smoothstep(uNear, uFar, length(vViewPosition)); dir.y = max(dir.y, uLow); gl_FragColor.rgb = mix(gl_FragColor.rgb, roomAt(dir, 1.6), f * f * .98); gl_FragColor.rgb = min(max(gl_FragColor.rgb, vec3(0.)), vec3(40.)); }\n";
function dress(m, { toy = false, more = null, key = "" } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uRoom: U.room, uRoomK: U.roomK, uNear: U.near, uFar: U.far, uLow: U.low, uTime: U.time, uGlow: U.glow, uPaint: m.userData.paint ??= { value: new T.Color(1, 1, 1) } });
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + ROOM + "uniform float uTime; uniform float uGlow; uniform vec3 uPaint;" + (toy ? "varying vec4 vTint; varying vec4 vOrm;" : "")).replace("#include <fog_fragment>", FADE);
    if (toy) {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 tint; attribute vec4 orm; varying vec4 vTint; varying vec4 vOrm;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvTint = tint; vOrm = orm;");
      s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= pow(vTint.rgb, vec3(2.2)) * mix(vec3(1.), uPaint, vOrm.a);")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vOrm.r;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = vOrm.g;")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * vOrm.b * vOrm.b * uGlow;")
        .replace("#include <aomap_fragment>", "float ao = vTint.a; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= clamp(pow(ao + .35, 2.), 0., 1.); reflectedLight.directDiffuse *= mix(.45, 1., ao); reflectedLight.directSpecular *= mix(.3, 1., ao);");
    }
    more?.(s, m);
  };
  m.customProgramCacheKey = () => "dd" + key + (toy ? "t" : ""); return m;
}
const M = {};
export async function loadMaterials() {
  const atlas = await picture("atlas.webp", true, false);
  M.toy = dress(new T.MeshStandardMaterial({ map: atlas }), { toy: true });
  M.glass = dress(new T.MeshPhysicalMaterial({ transparent: true, opacity: 0.42, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.02, side: T.DoubleSide }), { toy: true, key: "g", more: s => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "float fr = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.); diffuseColor.a = mix(.3, .92, fr); #include <opaque_fragment>".replace(" #include", "\n#include")); } });
}
export const toy = () => M.toy;
export const glass = () => M.glass;
/** car paint: a color coat under a clear one, with a fine sparkle */
export function paintMat(hex) {
  const m = dress(new T.MeshPhysicalMaterial({ map: M.toy.map, clearcoat: 1, clearcoatRoughness: 0.06 }), { toy: true, key: "p", more: s => {
    s.vertexShader = s.vertexShader.replace("varying vec4 vOrm;", "varying vec4 vOrm; varying vec3 vObj;").replace("vOrm = orm;", "vOrm = orm; vObj = position;");
    s.fragmentShader = s.fragmentShader.replace("varying vec4 vOrm;", "varying vec4 vOrm; varying vec3 vObj;\nfloat h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }")
      .replace("float roughnessFactor = vOrm.r;", "float roughnessFactor = mix(vOrm.r, .34, vOrm.a);").replace("float metalnessFactor = vOrm.g;", "float fl = h3(floor(vObj * 260.)); float metalnessFactor = mix(vOrm.g, .32 + .4 * step(.82, fl), vOrm.a);").replace("#include <clearcoat_normal_fragment_begin>", "#include <clearcoat_normal_fragment_begin>\n").replace("material.clearcoat = clearcoat;", "material.clearcoat = clearcoat * vOrm.a;");
  } });
  m.userData.paint = { value: new T.Color(hex) }; return m;
}
/** short fur: the same shape drawn many times, a little bigger each time, with only the hairs kept */
const PHONE = matchMedia("(pointer: coarse)").matches, SHELLS = PHONE ? 13 : 20;
export function fur(id) {
  const m = dress(new T.MeshStandardMaterial({ map: M.toy.map, roughness: 0.8 }), { toy: true, key: "fur", more: s => {
    s.vertexShader = s.vertexShader.replace("varying vec4 vOrm;", "varying vec4 vOrm; varying vec3 vSkin; varying float vLay; varying float vHair; uniform float uTime;").replace("vTint = tint; vOrm = orm;", `vTint = tint; vOrm = orm; vSkin = position; vLay = float(gl_InstanceID) / ${SHELLS}.;
      float bare = min(min(distance(vec3(abs(position.x), position.y, position.z), vec3(.17, .4, -.37)) - .075, distance(position, vec3(0., .275, -.49)) - .05) * 14., 1.); vHair = clamp(bare, 0., 1.); float len = vHair * mix(.03, .078, smoothstep(-.42, -.05, position.z));
      transformed += normal * len * vLay + vec3(sin(uTime * 2.1 + position.y * 6.) * .004, -.03, .012) * vLay * vLay;`);
    s.fragmentShader = s.fragmentShader.replace("varying vec4 vOrm;", "varying vec4 vOrm; varying vec3 vSkin; varying float vLay; varying float vHair;\nvec3 r3(vec3 p){ p = vec3(dot(p, vec3(127.1,311.7,74.7)), dot(p, vec3(269.5,183.3,246.1)), dot(p, vec3(113.5,271.9,124.6))); return fract(sin(p) * 43758.5453); }")
      .replace("diffuseColor.rgb *= pow(vTint", `vec3 q = vSkin * 62., c = floor(q - .5); float d = 9., hh = 0.; for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) for (int k = 0; k < 2; k++) { vec3 o = vec3(i, j, k), rr = r3(c + o) * .7 + .15; float e = length(c + o + rr - q); if (e < d) { d = e; hh = rr.x; } }
      if (vLay > 0. && vHair < .3) discard; if (vLay > 0. && d > (1. - vLay) * (.55 + .5 * hh) * .95) discard; float cream = smoothstep(.36, .2, distance(vSkin * vec3(.8, 1., 1.), vec3(0., .16, -.42))); vec3 coat = mix(vec3(.76, .36, .1), vec3(1., .82, .6), cream); coat = mix(coat, vec3(.42, .17, .05), .55 * smoothstep(.12, .0, abs(vSkin.x)) * smoothstep(.45, .7, vSkin.y)); diffuseColor.rgb *= coat * mix(1., mix(.34, 1.12, vLay), vHair) * mix(.8, 1.15, hh) / pow(vTint.rgb, vec3(2.2)); diffuseColor.rgb *= pow(vTint`);
  } });
  const im = new T.InstancedMesh(geo(id), m, SHELLS), I = new T.Matrix4(); for (let i = 0; i < SHELLS; i++) im.setMatrixAt(i, I); im.frustumCulled = false; im.castShadow = false; return im;
}

// ---- rooms ----
const ROOMS = ["desk", "floor", "fridge", "pc", "sky"];
// from the sixth on they're made on the spot, in derbyplaces.js
const places = () => import("./derbyplaces.js");
export const loadRoom = (i, sun) => keep("room:" + i, async () => {
  if (i > 4) return (await places()).room(i, sun);
  const [t, raw] = await Promise.all([picture(`${ROOMS[i]}_room.webp`, false), grab(`${ROOMS[i]}_light.bin`, "arrayBuffer")]);
  t.wrapT = T.ClampToEdgeWrapping; const px = new Uint8Array(raw, 4), k = new Float32Array(raw.slice(0, 4))[0], n = px.length / 4, f = new Uint16Array(n * 4), hf = T.DataUtils.toHalfFloat; for (let j = 0; j < n; j++) { const e = 2 ** (px[j * 4 + 3] - 136); f[j * 4] = hf(px[j * 4] * e); f[j * 4 + 1] = hf(px[j * 4 + 1] * e); f[j * 4 + 2] = hf(px[j * 4 + 2] * e); f[j * 4 + 3] = hf(1); }
  const w = Math.sqrt(n * 2), l = new T.DataTexture(f, w, w / 2, T.RGBAFormat, T.HalfFloatType); l.mapping = T.EquirectangularReflectionMapping; l.minFilter = l.magFilter = T.LinearFilter; l.flipY = false; l.needsUpdate = true; return { back: t, k, light: l };
});
export const loadGround = i => keep("ground:" + i, async () => {
  if (i > 4) return (await places()).ground(i);
  const n = ROOMS[i], g = (k, c) => picture(`${n}_${k}.webp`, c), [lc, ln, sc, sn, lg, sg] = await Promise.all([g("lane_c", true), g("lane_n", false), g("side_c", true), g("side_n", false), i === 1 || i === 3 ? g("lane_g", true) : null, i === 3 ? g("side_g", true) : null]);
  // the bumps come in red and green and the shine in blue, so one picture does both jobs
  const mk = (c, nn, gl, o, flow) => { const m = dress(new T.MeshPhysicalMaterial({ map: c, normalMap: nn, roughnessMap: nn, ...o, emissive: gl ? 0xffffff : 0, emissiveMap: gl }), { key: `gr${i}${flow}`, more: s => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float shade; varying float vShade; varying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvShade = shade; vAt = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vShade; varying vec3 vAt;").replace("texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;", "vec3(texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0, 0.); mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy)));").replace("roughnessFactor *= texelRoughness.g;", "roughnessFactor *= texelRoughness.b;")
      .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= vShade; reflectedLight.indirectSpecular *= vShade * vShade; reflectedLight.directDiffuse *= mix(.55, 1., vShade);");
    if (flow) s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= .35 + 5. * pow(.5 + .5 * sin(vAt.z * .55 + uTime * 5. + floor(vAt.x * 1.7) * 2.1), 6.);");
  } }); return m; };
  const S = [
    [{ roughness: 1, normalScale: new T.Vector2(0.9, 0.9) }, { roughness: 1, clearcoat: 0.22, clearcoatRoughness: 0.16, normalScale: new T.Vector2(0.7, 0.7) }],
    [{ roughness: 1, normalScale: new T.Vector2(0.8, 0.8), emissiveIntensity: 0.5 }, { roughness: 1, normalScale: new T.Vector2(0.6, 0.6) }],
    [{ roughness: 1, clearcoat: 0.8, clearcoatRoughness: 0.05, normalScale: new T.Vector2(0.7, 0.7) }, { roughness: 1, normalScale: new T.Vector2(1, 1) }],
    [{ roughness: 1, metalness: 0.1, clearcoat: 0.5, clearcoatRoughness: 0.2, normalScale: new T.Vector2(0.8, 0.8), emissiveIntensity: 1.6 }, { roughness: 1, metalness: 0.1, normalScale: new T.Vector2(0.8, 0.8), emissiveIntensity: 1.2 }]
  ][i];
  for (const o of S) if (i === 3) { o.specularIntensity = 0.4; o.envMapIntensity = 0.75; o.color = new T.Color(1.1, 2.1, 1.7); }
  S[1].color = i === 3 ? S[1].color : new T.Color(...[[1.7, 1.12, 0.66], [0.62, 0.5, 0.9], [1, 1, 1], [1, 1, 1]][i]); if (i === 0) { S[1].envMapIntensity = 0.5; S[1].normalScale = new T.Vector2(1.4, 1.4); }
  if (i === 1) { S[1].envMapIntensity = 0.45; S[1].specularIntensity = 0.5; }
  return { lane: mk(lc, ln, lg, S[0], i === 3 ? 1 : 0), side: mk(sc, sn, sg, S[1], i === 3 ? 1 : 0) };
});
export const plain = (m, key) => dress(m, { key: "x" + key });
export const surface = (m, key, more) => dress(m, { key, more });

/** the rainbow road: glowing glass tiles, the colors sliding along it */
export const rainbow = () => dress(new T.MeshPhysicalMaterial({ color: 0x0b0a1e, roughness: 0.2, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.8 }), { key: "rainbow", more: s => {
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vRb;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRb = uv;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vRb;\nfloat rh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }").replace("#include <emissivemap_fragment>", `{ vec2 q = vRb * 8., c = floor(q), f = abs(fract(q) - .5), w = fwidth(q); float hue = vRb.x * .9 + vRb.y * .07 - uTime * .09; vec3 col = clamp(abs(fract(hue + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.); col = mix(col, col * col, .5) * vec3(1., .82, 1.1);
    float far = clamp(1.4 - max(w.x, w.y) * 2.2, 0., 1.), line = max(smoothstep(.5 - .035 - w.x, .5 - .02, f.x), smoothstep(.5 - .035 - w.y, .5 - .02, f.y)) * far, tw = pow(.5 + .5 * sin(uTime * 2.4 + rh(c) * 40.), 14.), wave = pow(.5 + .5 * sin(vRb.y * 1.7 - uTime * 4.), 10.), rimE = smoothstep(.95, 1., abs(vRb.x * 2. - 1.));
    totalEmissiveRadiance += col * (.34 + .3 * wave + .75 * tw * far + 1.1 * line * (.4 + wave)) + vec3(1.) * rimE * 1.6 + col * line * .25; }`);
} });

export { makeCamera } from "./gfx.js";
