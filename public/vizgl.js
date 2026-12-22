// The heavy visualizer scenes, drawn on the graphics card. Used by the full-screen visualizer and the music studio.
// Each scene is one function in GLSL: it gets a point on screen and gives back a color. They all share the same inputs:
//   s(x)  how loud the music is at x, from 0 (bass) to 1 (treble)      m     a clock that runs faster when the music is louder
//   beat  jumps to 1 on a beat and fades      e / bass   overall and low-end loudness      A, B   the two theme colors
// The picture shrinks a little by itself on slower machines, so it stays smooth instead of stuttering.
(function (root) {
  "use strict";
  const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
out vec4 outc; uniform vec2 r; uniform float t, m, beat, e, bass, hasCv, clr; uniform vec3 A, B; uniform sampler2D au, cv, fb;
#define PI 3.14159265
float s(float x){ return texture(au, vec2(clamp(x, 0., 1.) * .958 + .021, .5)).r; }
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 q = i.xy + i.z * vec2(37., 17.); return mix(mix(mix(h2(q), h2(q + vec2(1, 0)), f.x), mix(h2(q + vec2(0, 1)), h2(q + 1.), f.x), f.y), mix(mix(h2(q + vec2(37, 17)), h2(q + vec2(38, 17)), f.x), mix(h2(q + vec2(37, 18)), h2(q + vec2(38, 18)), f.x), f.y), f.z); }
float fbm(vec2 p){ float a = .5, v = 0.; for (int i = 0; i < 5; i++) { v += a * n2(p); p = p * 2.03 + 11.7; a *= .5; } return v; }
float fbm3(vec3 p){ float a = .5, v = 0.; for (int i = 0; i < 4; i++) { v += a * n3(p); p = p * 2.02 + 7.3; a *= .5; } return v; }
mat2 rot(float a){ float c = cos(a), q = sin(a); return mat2(c, -q, q, c); }
vec3 pal(float k){ return mix(A, B, .5 + .5 * cos(6.2831 * k)); }
vec3 stars(vec2 u, float n){ vec2 g = floor(u * n), f = fract(u * n) - .5; float h = h2(g); return vec3(smoothstep(.09, 0., length(f - (vec2(h1(h * 91.), h1(h * 47.)) - .5) * .7)) * step(.86, h) * (.5 + .5 * sin(t * 3. + h * 60.))); }
`;
  const TAIL = `
void main(){ vec2 u = (gl_FragCoord.xy - .5 * r) / r.y; vec3 c = max(scene(u), 0.); c = 1. - exp(-c * 1.25); c = pow(c, vec3(.92)); outc = vec4(c, mix(1., clamp(max(c.r, max(c.g, c.b)) * 1.6, 0., 1.), clr)); }`;

  // the scenes that feed their last frame back in stay in plain color, or every pass would push them toward white
  const TAIL_KEEP = `
void main(){ vec2 u = (gl_FragCoord.xy - .5 * r) / r.y; vec3 c = clamp(scene(u), 0., 1.); outc = vec4(c, mix(1., clamp(max(c.r, max(c.g, c.b)) * 1.6, 0., 1.), clr)); }`;

  const SCENES = {
    wormhole: ["Wormhole", `
vec3 scene(vec2 u){ u += vec2(sin(t * .31), cos(t * .23)) * .14; float d = length(u) + 1e-3, a = atan(u.y, u.x) + .5 * sin(m * .2) + d * sin(t * .17) * 1.4; float k = fract(a / 6.2831 + .5), z = .38 / d + m * 1.1, v = s(abs(fract(k) * 2. - 1.));
  float ring = smoothstep(.1, 0., abs(fract(z) - .5) * .6), rib = smoothstep(.09, 0., abs(fract(k * 18.) - .5) * .5); vec2 id = vec2(floor(k * 18.), floor(z)); float lit = step(1. - v * .9, h2(id + 3.)) * smoothstep(.5, .35, abs(fract(k * 18.) - .5)) * smoothstep(.5, .38, abs(fract(z + .5) - .5));
  vec3 c = pal(z * .07 + k) * (ring * (.5 + v * 1.6) + rib * .35 + lit * (1. + v * 2.)); c *= smoothstep(.02, .5, d) * (1. + beat * .9); return c + mix(A, vec3(1), .5) * (.012 + .03 * bass + .05 * beat) / d; }`],
    blackhole: ["Black hole", `
vec3 scene(vec2 u){ vec3 p = vec3(0, 1.5 + sin(t * .13) * .9, -11.), d = normalize(vec3(u * rot(.25 + sin(t * .07) * .2), 1.25)); d.yz *= rot(atan(p.y, 11.)); vec3 c = vec3(0); float h2_ = dot(cross(p, d), cross(p, d)), a = 1.; bool in_ = false;
  for (int i = 0; i < 110; i++) { float q = dot(p, p); if (q < 1.) { in_ = true; break; } if (q > 260.) break; float st = .07 + .13 * sqrt(q) * .55; vec3 o = p; d += -1.5 * h2_ * p / (q * q * sqrt(q)) * st; p += d * st;
    if (o.y * p.y < 0.) { vec3 x = mix(o, p, o.y / (o.y - p.y)); float R = length(x.xz); if (R > 2.5 && R < 9.) { float k = (R - 2.5) / 6.5, an = atan(x.z, x.x), sw = fbm(vec2(R * 2.2 - m * .25, an * 2. + 9. / R + m * (1.6 / R)) * vec2(1., 1.4)); float g = (.25 + sw * 1.5) * (1. - k) * smoothstep(0., .1, k) * (.55 + s(k) * 2.6 + beat * .5); float dop = 1. + .65 * x.x / R; vec3 q3 = mix(vec3(1., .95, .85), mix(A, B, k), smoothstep(0., .45, k)); c += a * q3 * g * dop * dop; a *= clamp(1. - g * .55, 0., 1.); } } }
  if (!in_) { d = normalize(d); c += a * (stars(d.xy / (abs(d.z) + .3) + 5., 22.) + pal(d.x) * .07 * fbm(d.xy * 3. + 4.)); } return c; }`],
    terrain: ["Neon mountains", `
float ht(vec2 p){ float k = abs(p.x); return (n2(p * .55) * .7 + n2(p * 1.4) * .25) * smoothstep(.5, 3.2, k) * (.7 + s(clamp(k * .075, 0., 1.)) * 3.4); }
vec3 scene(vec2 u){ vec3 ro = vec3(sin(t * .12) * .5, 1.05 + bass * .12, m * 2.6), rd = normalize(vec3(u.x, u.y - .06, 1.)); rd.xy *= rot(sin(t * .15) * .06); vec3 c = mix(B * .55, vec3(.01, .0, .04), smoothstep(-.02, .5, u.y)); vec2 q = u - vec2(0, .17); float sr = .23 + bass * .035, L = length(q), cut = step(0., sin(q.y * 95. + 1.6) + .35 + q.y * 9.); c += smoothstep(sr, sr - .006, L) * mix(vec3(1., .85, .4), A, clamp(.5 - q.y * 2.6, 0., 1.)) * 1.5 * cut + A * .035 / (abs(L - sr) + .06) + stars(u, 26.) * smoothstep(.1, .3, u.y);
  float d = .1, hit = 0.; vec3 p; for (int i = 0; i < 90; i++) { p = ro + rd * d; float g = p.y - ht(p.xz); if (g < .004 * d) { hit = 1.; break; } d += g * .42; if (d > 24.) break; }
  if (hit > .5) { vec2 g = abs(fract(p.xz * 1.25) - .5), w = fwidth(p.xz * 1.25) * 1.4 + .012; float ln = max(smoothstep(w.x, 0., .5 - g.x), smoothstep(w.y, 0., .5 - g.y)); float hh = p.y; vec3 k = vec3(.012, .004, .03) + mix(A, B, clamp(hh * .55, 0., 1.)) * ln * (.7 + hh * 1.1 + beat * .8) + B * hh * .1; c = mix(c, k, exp(-d * .055)); } return c; }`],
    fractal: ["Fractal bloom", `
vec3 scene(vec2 u){ vec2 p = u * (1.35 - beat * .12), q = p; vec3 c = vec3(0); p *= rot(t * .06); for (float i = 0.; i < 6.; i++) { p = abs(p) * 1.42 - (.52 + .1 * sin(t * .21 + i)); p *= rot(.62 + sin(m * .09) * .35); float v = s(i / 6.), L = length(p); float d = abs(sin(L * 5.5 * exp(-length(q) * .6) - m * 1.1 + i) * .125) + .0035; c += pal(i * .13 + length(q) * .6 - t * .05) * pow(.0085 / d, 1.25) * (.18 + v * 1.9); } return c * (.9 + beat * .5) * smoothstep(1.4, .2, length(q)); }`],
    liquid: ["Liquid metal", `
float sm(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float map(vec3 p){ float d = 9.; for (float i = 0.; i < 6.; i++) { float v = s(i / 6.); vec3 q = vec3(sin(t * .5 + i * 2.1) * 1.25, cos(t * .41 + i * 1.7) * .8, sin(t * .37 + i * 1.1) * .8) * (.75 + e * .5); d = sm(d, length(p - q) - (.34 + v * .42), .75); } return d + sin(p.x * 7. + m) * sin(p.y * 7. - m) * sin(p.z * 7.) * (.012 + s(.7) * .05); }
vec3 env(vec3 d){ float k = d.y * .5 + .5; vec3 c = mix(B * .12, A * .35, k) + pal(d.x * .7 + t * .04) * pow(max(0., sin(d.y * 9. + d.x * 3. + m * .4)), 9.) * (.8 + beat); return c + vec3(1) * smoothstep(.93, 1., dot(d, normalize(vec3(.6, .8, -.5)))) * 2.; }
vec3 scene(vec2 u){ vec3 ro = vec3(0, 0, -4.2), rd = normalize(vec3(u, 1.25)); float d = 0.; for (int i = 0; i < 64; i++) { float g = map(ro + rd * d); if (g < .002 || d > 9.) break; d += g * .85; } if (d > 9.) return env(rd) * .22 * (1. - length(u) * .5); vec3 p = ro + rd * d; vec2 E = vec2(.004, 0); vec3 n = normalize(vec3(map(p + E.xyy) - map(p - E.xyy), map(p + E.yxy) - map(p - E.yxy), map(p + E.yyx) - map(p - E.yyx))); float f = pow(1. - max(dot(n, -rd), 0.), 3.); return env(reflect(rd, n)) * (.75 + f) + pal(f + t * .05) * f * .9; }`],
    nebula: ["Nebula", `
vec3 scene(vec2 u){ vec3 rd = normalize(vec3(u * rot(t * .03), 1.1)), ro = vec3(sin(t * .07) * .6, cos(t * .05) * .5, m * .55); vec3 c = vec3(0); float a = 1., d = .15 + h2(u * 311. + t) * .13; for (int i = 0; i < 34; i++) { vec3 p = ro + rd * d; float f = fbm3(p * 1.15), den = smoothstep(.46, .82, f + .1 * sin(p.z)); if (den > 0.) { float k = n3(p * .7 + 4.), v = s(k); vec3 g = mix(A, B, smoothstep(.25, .75, k)) * (.22 + v * 2.3 + beat * .5) + vec3(1., .9, .8) * pow(den, 5.) * v; c += a * den * g * .24; a *= 1. - den * .19; } d += .13; if (a < .03) break; } return c + a * (stars(rd.xy / rd.z, 30.) + stars(rd.xy / rd.z + 7., 55.) * .6); }`],
    city: ["Neon city", `
vec3 scene(vec2 u){ vec3 ro = vec3(sin(t * .16) * 1.1, 2.7 + sin(t * .11) * .5, m * 2.4), rd = normalize(vec3(u.x, u.y - .2, 1.)); rd.xz *= rot(sin(t * .09) * .22); vec3 c = mix(mix(B, vec3(0), .55), vec3(.004, .004, .02), smoothstep(-.05, .45, u.y)) + stars(u, 30.) * step(.12, u.y);
  vec2 ip = floor(ro.xz), sd = sign(rd.xz), dd = 1. / max(abs(rd.xz), 1e-4), tm = (sd * (ip - ro.xz) + max(sd, 0.)) * dd; float d = 0.; vec2 nm = vec2(0);
  for (int i = 0; i < 60; i++) { float hh = h2(ip + 9.), road = step(abs(ip.x + .5), 1.), v = s(fract(hh * 7.3)), H = (1. - road) * (.35 + hh * 1.5 + v * 2.3); float ex = min(tm.x, tm.y); float yn = ro.y + rd.y * d, yx = ro.y + rd.y * ex;
    if (yn < H || yx < H) { float dt = yn < H ? d : (H - ro.y) / rd.y; vec3 p = ro + rd * dt; vec3 col = mix(A, B, fract(hh * 5.)); vec3 k; if (H < .01) { float ln = smoothstep(.04, .0, abs(abs(p.x) - 1.)) + smoothstep(.05, 0., abs(p.x)) * step(.5, fract(p.z * .8)); k = vec3(.01) + mix(A, vec3(1), .3) * ln * (.7 + beat); }
      else if (yn < H) { vec2 w = vec2(nm.x > .5 ? p.z : p.x, p.y) * vec2(7., 9.), g = abs(fract(w) - .5); float on = step(.42 - v * .35, h2(floor(w) + ip * 3.)); k = col * .035 + col * on * smoothstep(.34, .26, max(g.x, g.y * .9)) * (.28 + v * 1.7) + col * smoothstep(.05, 0., H - p.y) * (1.2 + beat * 2.); }
      else k = col * .1 + col * smoothstep(.44, .5, max(abs(fract(p.x) - .5), abs(fract(p.z) - .5))) * 1.5; return mix(c, k, exp(-dt * .075)); }
    d = ex; if (tm.x < tm.y) { tm.x += dd.x; ip.x += sd.x; nm = vec2(1, 0); } else { tm.y += dd.y; ip.y += sd.y; nm = vec2(0, 1); } if (d > 38.) break; if (rd.y > 0. && ro.y + rd.y * d > 4.6) break; } return c; }`],
    temple: ["Infinite temple", `
float map(vec3 p){ p.xy *= rot(p.z * .06); p = mod(p + 2., 4.) - 2.; float k = 1.; for (int i = 0; i < 4; i++) { p = abs(p) - vec3(.72, .78, .7) * (1. + bass * .05); if (p.x < p.y) p.xy = p.yx; if (p.x < p.z) p.xz = p.zx; p = p * 1.75 - vec3(.55, .2, .1); k *= 1.75; } return (length(max(abs(p) - vec3(.9, .35, .3), 0.)) - .04) / k; }
vec3 scene(vec2 u){ vec3 ro = vec3(sin(t * .13) * .25, cos(t * .17) * .25, m * 1.3), rd = normalize(vec3(u * rot(t * .05), .85)); float d = .02, g = 0.; vec3 c = vec3(0); for (int i = 0; i < 74; i++) { vec3 p = ro + rd * d; float h = map(p); if (h < .0012 * d) break; float v = s(fract(p.z * .11)); g += exp(-h * 22.) * (.012 + v * .05); d += h * .78; if (d > 14.) break; } c += pal(d * .06 + t * .03) * g * (1.5 + beat * 1.6); if (d < 14.) { vec3 p = ro + rd * d; vec2 E = vec2(.003, 0); vec3 n = normalize(vec3(map(p + E.xyy) - map(p - E.xyy), map(p + E.yxy) - map(p - E.yxy), map(p + E.yyx) - map(p - E.yyx))); c += (mix(A, B, n.y * .5 + .5) * .3 * max(dot(n, normalize(vec3(.4, .7, -.6))), 0.) + pal(p.z * .09) * pow(1. - max(dot(n, -rd), 0.), 4.) * .8) * exp(-d * .24); } return c; }`],
    storm: ["Lightning storm", `
vec3 scene(vec2 u){ float cl = fbm(u * vec2(1.6, 2.8) + vec2(t * .06, 0) + fbm(u * 2.4 - t * .05)); float fl = beat * .9 + s(.05) * .25; vec3 c = mix(vec3(.008, .01, .03), mix(A, B, .5) * .35, cl * smoothstep(-.5, .6, u.y)) * (.5 + fl * 3.);
  for (float i = 0.; i < 5.; i++) { float v = s(i / 5.), sd = floor(t * (3. + i)) * 7.1 + i * 31.; float x = (h1(sd) - .5) * 1.5, k = .5 - u.y; float w = (fbm(vec2(u.y * 3.2 + sd, i)) - .47) * 1.1 * k + (n2(vec2(u.y * 22., sd)) - .5) * .06; float d = abs(u.x - x - w), on = step(.3, v + beat * .6) * (.45 + .55 * h1(floor(t * 24.) + i)); c += mix(A, vec3(1), .55) * (.0032 / (d + .0012) + .02 / (d + .05)) * on * (.35 + v); float br = abs(u.x - x - w - (u.y - .1) * (h1(sd + 2.) - .5) * 1.6 - (n2(vec2(u.y * 17., sd + 5.)) - .5) * .08); c += pal(i * .2) * .0016 / (br + .001) * on * v * step(u.y, .1); }
  vec2 q = u * rot(.12) * vec2(70., 3.) + vec2(0, t * 9.); c += vec3(.6, .7, 1.) * step(.965, h2(floor(q))) * smoothstep(.5, 0., abs(fract(q.x) - .5)) * (.07 + fl * .35); float gr = smoothstep(-.36, -.5, u.y); return c + pal(u.x) * gr * (.1 + fl) * n2(vec2(u.x * 30., u.y * 200. + t * 8.)); }`],
    lattice: ["Endless lattice", `
vec3 scene(vec2 u){ vec3 ro = vec3(.5 + sin(t * .2) * .18, .5 + cos(t * .17) * .18, m * 1.5), rd = normalize(vec3(u * rot(sin(t * .08) * 1.2), .8)); rd.xz *= rot(sin(t * .11) * .35); vec3 c = vec3(0); float d = .1; for (int i = 0; i < 70; i++) { vec3 p = ro + rd * d, id = floor(p), q = fract(p) - .5; float hh = h2(id.xy + id.z * 13.7), v = s(fract(hh * 3.7)); float ball = length(q) - (.05 + v * .2), bar = min(length(q.xy), min(length(q.yz), length(q.xz))) - .008; float pulse = smoothstep(.12, 0., abs(fract(p.z * .12 - m * .6) - .5) * .5); c += (pal(hh) * exp(-max(ball, 0.) * 34.) * (.03 + v * .22 + beat * .04) + mix(A, B, .5) * exp(-max(bar, 0.) * 90.) * (.018 + pulse * .1)) * exp(-d * .2); d += max(min(ball, bar) * .7, .018); if (d > 15.) break; } return c * 1.35; }`],
    supernova: ["Supernova", `
vec3 scene(vec2 u){ float d = length(u) + 1e-3, a = atan(u.y, u.x); vec3 c = stars(u * rot(t * .02), 28.) * .8; float ry = fbm(vec2(a * 3.5 + sin(t * .1), d * 1.5 - m * .9)) * fbm(vec2(a * 9., m * .3)); c += mix(B, A, d) * pow(ry, 1.6) * (1.2 + e * 5.) * smoothstep(1.3, .05, d) * 2.; for (float i = 0.; i < 4.; i++) { float k = fract(m * .22 + i / 4.), v = s(abs(fract(a / 6.2831 + .5) * 2. - 1.)); float R = k * 1.35 * (1. + (v - .3) * .28 + .05 * n2(vec2(a * 6., i + m))); c += pal(i * .3 + a * .1) * (1. - k) * (.007 + v * .02) / (abs(d - R) + .008); } float core = .1 + bass * .09 + beat * .05; c += mix(vec3(1., .96, .9), A, smoothstep(0., core * 2.4, d)) * pow(core / d, 2.) * .42; float fl = abs(u.y) * 26. + abs(u.x) * .9; return c + A * (.25 + beat) * exp(-fl) * 1.6; }`],
    shatter: ["Shattered cover", `
vec3 art(vec2 p){ return hasCv > .5 ? texture(cv, clamp(p, 0., 1.)).rgb : pal(p.x + p.y * .5) * (.3 + .7 * step(.5, fract(p.x * 4. + p.y * 4.))); }
vec3 scene(vec2 u){ vec3 c = art(u * .35 + .5) * .1 * (1. + e); float N = 14.; vec2 w = u * rot(sin(t * .2) * .08) * (1.08 - bass * .1); for (float L = 0.; L < 3.; L++) { float k = 1. - L * .06; vec2 p = w * k / .84 + .5; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 id = floor(p * N) + vec2(x, y); if (id.x < 0. || id.y < 0. || id.x >= N || id.y >= N) continue; float hh = h2(id + 1.), ln = floor(hh * 3.); if (ln != L) continue; vec2 ce = (id + .5) / N - .5; float v = s(length(ce) * 1.35); vec2 mv = normalize(ce + 1e-3) * (v * v * .07 + beat * .035 * hh) + vec2(sin(t + hh * 40.), cos(t * .8 + hh * 60.)) * .006; vec2 q = (p - .5 - ce - mv) * rot((hh - .5) * (v * .9 + beat * .5)) * N / (1. + v * .55 * hh); float b = max(abs(q.x), abs(q.y)); if (b < .5) { vec3 a = art((id + .5 + q) / N); c = a * (.8 + v * 1.1) + pal(hh) * smoothstep(.42, .5, b) * (.15 + v); } } } return c * 1.15; }`],
    trip: ["Feedback trip", `
vec3 scene(vec2 u){ vec2 p = u; float d = length(p); p *= (.985 - bass * .03 - beat * .02) * 1.; p *= rot(.012 * sin(t * .3) + .02 * (s(.6) - .2)); p += vec2(sin(p.y * 5. + m), cos(p.x * 5. - m * .8)) * (.0025 + e * .006); vec2 q = p * r.y / r + .5; vec2 ca = (q - .5) * (.004 + beat * .01); vec3 c = vec3(texture(fb, q + ca).r, texture(fb, q).g, texture(fb, q - ca).b); c = max(c * (.945 - .02 * d) - .004, 0.);
  float a = atan(u.y, u.x), v = s(abs(fract(a / 6.2831 + .5 + t * .02) * 2. - 1.)), R = .17 + v * .2 + beat * .04; c += pal(a / 6.2831 + t * .1) * .0042 / (abs(d - R) + .0025) * (.35 + v * 1.3); float y = (s(abs(u.x) * .9) - .15) * .34 * sin(u.x * 26. + m * 5.); c += mix(A, vec3(1), .3) * .0012 / (abs(u.y - y) + .0015) * smoothstep(.9, .1, abs(u.x)) * e * 1.5; vec2 k = abs(u * rot(t * .4)); return c + B * .0016 / (abs(max(k.x, k.y) - .06 - bass * .08) + .002) * .5; }`, true],
    ink: ["Ink in water", `
vec3 scene(vec2 u){ vec2 q = u * r.y / r + .5; vec2 f = vec2(fbm(u * 2.6 + vec2(0, t * .13)), fbm(u * 2.6 + vec2(5.2, -t * .11))) - .47; vec3 c = texture(fb, q - f * (.007 + e * .02)).rgb; c = max(c * .991 - .0022, 0.); for (float i = 0.; i < 7.; i++) { float v = s(i / 7.); vec2 p = vec2(sin(t * (.23 + i * .05) + i * 2.4) * .72, cos(t * (.19 + i * .04) + i * 1.9) * .38); c = max(c, pal(i / 7. + t * .03) * smoothstep(.03 + v * .1, 0., length(u - p)) * smoothstep(.1, .5, v) * 1.05); } return c + mix(A, B, .5) * beat * smoothstep(.12, 0., abs(length(u) - .12)) * .12; }`, true]
  };

  const VS = "#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }";
  const COPY = "#version 300 es\nprecision highp float; uniform sampler2D fb; uniform vec2 r; out vec4 o; void main(){ o = texture(fb, gl_FragCoord.xy / r); }";
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  /** Draws on the canvas it's given, or returns null when the browser can't do WebGL 2 (the caller falls back to a flat scene). */
  function create(canvas, { quality = 1, max = 1920 } = {}) {
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: false, antialias: false, powerPreference: "high-performance" });
    if (!gl) return null;
    const progs = new Map(); let lost = false, scale = Math.min(1, quality), slow = 0, fast = 0, last = 0, m = 0, w = 0, h = 0, coverSrc = null, hasCover = 0, fbo = null, prev = "";
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const tex = (filter = gl.LINEAR) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
    const audio = tex(), cover = tex(), levels = new Uint8Array(24);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.bindTexture(gl.TEXTURE_2D, cover); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    canvas.addEventListener("webglcontextlost", ev => { ev.preventDefault(); lost = true; });
    function build(fs) {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { console.warn("visualizer:", gl.getShaderInfoLog(x)); return null; } gl.attachShader(p, x); }
      gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      const loc = {}; for (const n of ["r", "t", "m", "beat", "e", "bass", "hasCv", "clr", "A", "B", "au", "cv", "fb"]) loc[n] = gl.getUniformLocation(p, n);
      return { p, loc };
    }
    const prog = id => { if (!progs.has(id)) progs.set(id, build(id === "copy" ? COPY : HEAD + SCENES[id][1] + (SCENES[id][2] ? TAIL_KEEP : TAIL))); return progs.get(id); };
    function size() {
      const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight, k = Math.min(1, max / cw) * scale, nw = Math.max(64, Math.round(cw * k)), nh = Math.max(36, Math.round(ch * k));
      if (nw === w && nh === h) return;
      w = canvas.width = nw; h = canvas.height = nh;
      if (fbo) for (const f of fbo) { gl.deleteTexture(f.x); gl.deleteFramebuffer(f.f); }
      fbo = null;
    }
    function buffers() {
      if (fbo) return;
      fbo = [0, 1].map(() => { const x = tex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { x, f }; });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    const bind = (unit, x) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); };
    /** One frame. Returns false when this scene can't run here. */
    function render(id, { cur, e = 0, bass = 0, beat = 0, a = "#4da3ff", b = "#7c6cff", img = null, clear = false }) {
      if (lost || !SCENES[id]) return false;
      const P = prog(id); if (!P) return false;
      const now = performance.now(), dt = last ? now - last : 16; last = now;
      // too slow for half a second: draw fewer pixels. Comfortable for a good while: try a few more.
      if (dt < 400) { if (dt > 24) { slow++; fast = 0; } else { slow = Math.max(0, slow - .5); fast = dt < 18.5 ? fast + 1 : 0; } }
      if (slow > 25 && scale > .3) { scale = Math.max(.3, scale * .82); slow = 0; } else if (fast > 900 && scale < quality) { scale = Math.min(quality, scale * 1.12); fast = 0; }
      m += Math.min(.1, dt / 1000) * (.35 + e * 1.7 + beat * .8);
      size();
      for (let i = 0; i < 24; i++) levels[i] = Math.max(0, Math.min(255, cur[i] * 255));
      bind(0, audio); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 24, 1, 0, gl.RED, gl.UNSIGNED_BYTE, levels);
      bind(1, cover);
      if (img !== coverSrc) { coverSrc = img; hasCover = 0; if (img) { try { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); hasCover = 1; } catch { /* the picture's site doesn't share it */ } gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); } }
      const keeps = Boolean(SCENES[id][2]);
      if (keeps) { buffers(); if (prev !== id) for (const f of fbo) { gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.clear(gl.COLOR_BUFFER_BIT); } bind(2, fbo[0].x); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[1].f); } else gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      prev = id;
      gl.viewport(0, 0, w, h); gl.useProgram(P.p); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const L = P.loc; gl.uniform2f(L.r, w, h); gl.uniform1f(L.t, now / 1000 % 3600); gl.uniform1f(L.m, m % 2000); gl.uniform1f(L.beat, beat); gl.uniform1f(L.e, e); gl.uniform1f(L.bass, bass); gl.uniform1f(L.hasCv, hasCover); gl.uniform1f(L.clr, clear ? 1 : 0);
      gl.uniform3fv(L.A, rgb(a)); gl.uniform3fv(L.B, rgb(b)); gl.uniform1i(L.au, 0); gl.uniform1i(L.cv, 1); gl.uniform1i(L.fb, 2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (keeps) { const C = prog("copy"); fbo.reverse(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(2, fbo[0].x); gl.useProgram(C.p); gl.uniform2f(C.loc.r, w, h); gl.uniform1i(C.loc.fb, 2); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      return true;
    }
    return { render, get scale() { return scale; } };
  }
  root.VizGL = { create, SCENES: Object.entries(SCENES).map(([id, v]) => [id, v[0]]) };
})(window);
