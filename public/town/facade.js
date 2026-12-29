// Building fronts worked out to the centimeter: floors, bays, frames, glass with a room behind it, and lights that come on at night.
// It takes its colors from the building's own picture, but nothing on it is a photo, so it's as sharp with your nose on it as it is from across town.
import * as T from "/activity/three-0.187-full.js";
import { world } from "./ground.js";
/** Puts a front on a building's material. n: which style. up: how tall a floor is, in meters. */
export function facade(from, n = 0, up = 3.7) {
  const m = from.clone(); m.normalMap = m.roughnessMap = m.metalnessMap = null; m.roughness = 1; m.metalness = 0; m.side = T.DoubleSide; m.envMapIntensity = 1.15; const u = { uStyle: { value: n % 5 }, uSeed: { value: n * 7.31 + 1 }, uUp: { value: up }, uNight: world.night };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 fP, fN, fW, fUw, fNw; flat varying float fI;").replace("#include <project_vertex>", `#include <project_vertex>
      { mat4 I = modelMatrix;
      #ifdef USE_INSTANCING
        I = modelMatrix * instanceMatrix;
      #endif
      float k = length(I[0].xyz); fP = position * k; fN = normal; fW = (I * vec4(position, 1.)).xyz; fUw = normalize(I[1].xyz); fNw = normalize(mat3(I) * normal); fI = fract(sin(dot(I[3].xz, vec2(12.9898, 78.233))) * 43758.5453); }`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 fP, fN, fW, fUw, fNw; flat varying float fI; uniform float uStyle, uSeed, uUp, uNight; float fGlass, fRough, fMetal; vec3 fGlow;
      float f1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float fn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(f1(i), f1(i + vec2(1, 0)), f.x), mix(f1(i + vec2(0, 1)), f1(i + vec2(1, 1)), f.x), f.y); }
      float box1(float x, float a, float b, float w){ return smoothstep(a - w, a + w, x) * (1. - smoothstep(b - w, b + w, x)); }`)
    .replace("#include <map_fragment>", `
      { vec3 tone = texture2D(map, vMapUv, 5.5).rgb; tone = mix(vec3(dot(tone, vec3(.3333))), tone, 1.25); float st = floor(uStyle + .5), rnd = f1(vec2(uSeed, fI * 91.)); vec3 N = normalize(fN); fGlass = 0.; fMetal = 0.; fGlow = vec3(0.); fRough = .88;
        vec3 wall = mix(tone * 1.25 + .05, mix(vec3(.62, .57, .5), vec3(.42, .44, .47), rnd), .45);
        if (abs(N.y) > .6) { float g = fn2(fP.xz * 1.3) * .5 + fn2(fP.xz * 9.) * .3 + fn2(fP.xz * 41.) * .2; vec2 j = abs(fract(fP.xz / 3.2) - .5); float seam = smoothstep(.47, .49, max(j.x, j.y)); diffuseColor.rgb = wall * (.5 + g * .4) * (1. - seam * .35); fRough = .95; }
        else {
          vec3 A = normalize(cross(vec3(0., 1., 0.), N)); float x = dot(fP, A), y = fP.y, bay = st == 1. ? 1.35 : st == 2. ? 2.6 : st == 3. ? 3.4 : 1.8, up = uUp, lob = step(y, up * 1.45); if (lob > .5) { bay = 4.2; up = uUp * 1.45; }
          vec2 q = vec2(x / bay + .5 * step(.5, rnd), y / up), id = floor(q), f = fract(q), w = fwidth(q) * .75 + 1e-4; float far = clamp(max(w.x, w.y) * 1.6 - .1, 0., 1.);
          vec4 e = st == 1. ? vec4(.05, .95, .03, .97) : st == 2. ? vec4(.06, .94, .3, .92) : st == 3. ? vec4(.14, .86, .24, .86) : st == 4. ? vec4(.2, .8, .2, .84) : vec4(.1, .9, .22, .9); if (lob > .5) e = vec4(.04, .96, .02, .86);
          float gl = box1(f.x, e.x, e.y, w.x) * box1(f.y, e.z, e.w, w.y), fw = .045 / bay, fh = .05 / up; float in_ = box1(f.x, e.x + fw, e.y - fw, w.x) * box1(f.y, e.z + fh, e.w - fh, w.y); float mull = st == 2. || lob > .5 ? 1. - box1(abs(fract(f.x * (lob > .5 ? 3. : 2.)) - .5), -1., .5 - fw * 2.2, w.x * 2.) : 0.; float trans = st == 1. || st == 3. ? box1(f.y, .7, .7 + fh, w.y) : 0.; in_ *= 1. - max(mull, trans) * (1. - far); float frame = max(0., gl - in_);
          // the wall: panels, joints, grain, streaks under every sill, a band every eight floors
          float grain = fn2(vec2(x, y) * 23.) * .5 + fn2(vec2(x, y) * 71.) * .5, blot = fn2(vec2(x * .35, y * .16) + uSeed), streak = fn2(vec2(x * 5.5, y * .22)) * smoothstep(.0, .3, e.z - f.y + .12) * step(f.y, e.z), jx = 1. - box1(f.x, fw * .4, 1. - fw * .4, w.x), jy = 1. - box1(f.y, fh * .4, 1. - fh * .4, w.y), band = lob > .5 ? 0. : step(7.5, mod(id.y, 8.)); vec3 c = wall * (.72 + grain * .2 * (1. - far) + blot * .26) * (1. - streak * .28) * (1. - max(jx, jy) * .45 * (1. - far)) * (1. - band * .16);
          if (st == 1.) { c = mix(c, vec3(.16, .17, .19), .72); fMetal = .5; fRough = .45; }
          c *= 1. - .5 * (1. - far) * box1(f.y, e.z - .1, e.z, w.y + .02) * step(e.x, f.x) * step(f.x, e.y) * .5; // the shadow under a sill
          // behind the glass: a room, worked out from where you're standing
          vec3 dW = normalize(fW - cameraPosition), Uw = normalize(fUw), Nw = normalize(fNw), Aw = normalize(cross(Uw, Nw)); vec3 d = vec3(dot(dW, Aw), dot(dW, Uw), -abs(dot(dW, Nw))); vec3 o = vec3((f.x - .5) * bay, (f.y - .5) * up, 0.), hb = vec3(bay * .5, up * .5, 4.6); vec3 iv = 1. / (abs(d) + 1e-4) * sign(d + 1e-6); vec3 tt = vec3((sign(d.x) * hb.x - o.x) * iv.x, (sign(d.y) * hb.y - o.y) * iv.y, hb.z / max(-d.z, .03)); float t_ = min(tt.x, min(tt.y, tt.z)); vec3 hit = o + d * t_; float r1 = f1(id + uSeed + fI * 37.), r2 = f1(id * 1.7 + uSeed + 9.), r3 = f1(id * 2.3 + fI * 11.);
          vec3 room = mix(vec3(.5, .46, .4), vec3(.36, .42, .48), r2) * (t_ == tt.y ? (d.y > 0. ? 1.15 : .45) : t_ == tt.z ? .95 : .7); float deep = 1. + hit.z / hb.z * .55; if (t_ == tt.z) { room = mix(room, room * .35, box1(hit.y, -hb.y, -hb.y + 1. + r3 * .9, .02) * step(.35, r3)); room = mix(room, vec3(.8, .5, .3) * r1, box1(hit.x, -.4, .3, .02) * box1(hit.y, .1, .7, .02) * step(.6, r2)); } if (t_ == tt.y && d.y > 0.) room += vec3(1.1, 1.05, .9) * box1(abs(hit.x), -1., .3, .03) * step(.4, fract(-hit.z * .6)) * step(.4, r1);
          float lit = step(lob > .5 ? .1 : mix(.94, .52, uNight), r1); vec3 lamp = mix(vec3(1., .74, .42), vec3(.78, .9, 1.), step(.62, r2)); float blind = step(.55, r3) * step(1. - (r2 * .55 + .1), (f.y - e.z) / (e.w - e.z)); vec3 slat = vec3(.72, .69, .62) * (.72 + .28 * mix(step(.35, fract(y * 9.)), .65, far));
          vec3 inside = mix(room * deep, slat, blind); vec3 seen = inside * lamp * lit * (lob > .5 ? 1.2 : .95) * mix(.35, 1.5, uNight); seen = mix(seen, lamp * .42 * lit * mix(.35, 1.3, uNight), far);
          vec3 glass = mix(vec3(.045, .07, .085), tone * vec3(.22, .34, .4), .5) + inside * .05 * (1. - lit); float recess = 1. - .55 * (1. - smoothstep(0., .09, e.w - f.y)) * (1. - far) - .3 * (1. - smoothstep(0., .04, f.x - e.x)) * (1. - far);
          vec3 fr = st == 4. ? vec3(.66, .64, .6) : vec3(.12, .125, .135); c = mix(c, fr, frame); c = mix(c, glass * recess, in_); fGlass = in_; fGlow = seen * in_ * recess; fRough = mix(mix(fRough, .4, frame), .07 + .05 * r2, in_); fMetal = mix(mix(fMetal, .6, frame), .35, in_); diffuseColor.rgb = c; } }`)
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor = fRough;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = fMetal;").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = fGlow;");
  }; m.customProgramCacheKey = () => "facade"; return m;
}
