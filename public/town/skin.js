// How people are drawn: skin that glows a little where light gets through, hair with a sheen, cloth with a weave,
// eyes with a real iris, and all the prints and face paint. Positions are the body standing with its arms half out.
const L = (n, t) => `if (${n} == ${t})`;
/** Shapes the prints and face paint are made of. */
export const SKINFX = "";
const FX = /* glsl */`
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float star5(vec2 p, float r) { float a = atan(p.x, p.y), k = 1.2566; a = mod(a + k * .5, k) - k * .5; vec2 q = length(p) * vec2(sin(abs(a)), cos(a)); vec2 e = vec2(sin(k * .5) * .45, cos(k * .5) * .45 - 1.) * r; vec2 w = q - vec2(0., r); float c = e.x * w.y - e.y * w.x; return c / length(e); }
float heart2(vec2 p, float r) { p /= r; p.y += .25; p.x = abs(p.x); if (p.y + p.x > 1.) return (length(p - vec2(.25, .75)) - .3536) * r; vec2 a = p - vec2(0., 1.), b = p - .5 * max(p.x + p.y, 0.); return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y) * r; }
float sm(float d) { float w = fwidth(d) + 1e-5; return clamp(.5 - d / w, 0., 1.); }
float seg2(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }
vec2 wrap2(vec3 p) { if (abs(p.x) > .205 && p.y > .82) return vec2(p.z * 1.05, (abs(p.x) - p.y) * .7 + 3.); if (p.y < .86) { float c = p.x < 0. ? -.117 : .117; return vec2(atan(p.x - c, -p.z) * .075 + c, p.y); } float t = smoothstep(1.35, 1.43, p.y); return vec2(mix(atan(p.x * .72, -p.z) * .15, p.x, t), p.y + t * p.z * .4); }
/** The mouth, drawn on: x the outline, y the inside, z teeth, w tongue. */
vec4 mouth2(int k, vec2 p, float cv, float talk) {
  float ax = abs(p.x), y = p.y, T = .0033; vec4 o = vec4(0.); float bend = .011 + cv * .009;
  if (talk > .05) { float h = .006 + talk * .0135; float d = (length(vec2(p.x / .019, (y + .003) / h)) - 1.) * min(h, .019) * .8; float in_ = sm(d); return vec4(sm(abs(d) - .0016), in_, in_ * sm(-(y + .003 - h * .45)), in_ * sm(length(vec2(p.x, (y + .003 + h * .85) * 1.3)) - .0115)); }
  if (k == 1 || k == 2 || k == 8) { float w = k == 1 ? .041 : .034, top = .009 + ax * ax * 4. * (1. + cv) - .003; float bot = top - (k == 1 ? .021 : .029) * sqrt(max(0., 1. - pow(ax / w, 2.4))); float d = max(max(y - top, bot - y), ax - w); float in_ = sm(d); float te = k == 1 ? in_ * sm(-(min(abs(fract(p.x * 74.) - .5) * .0135, abs(y - (top + bot) * .5)) - .0009)) : in_ * sm(top - .0085 - y); return vec4(sm(abs(d) - .0022) , in_, te, k == 1 ? 0. : in_ * sm(length(vec2(p.x, (y - bot - (k == 8 ? -.004 : .001)) * 1.2)) - .0165)); }
  if (k == 3) { vec2 q = vec2(ax - .0125, y - .004); float d = abs(length(q) - .0125); d = q.y < 0. ? d : length(vec2(abs(q.x) - .0125, q.y)); return vec4(sm(d - .0024), 0., 0., 0.); }
  if (k == 6) { float d = length(vec2(p.x / .0125, y / .0155)) - 1.; float in_ = sm(d * .0125); return vec4(sm(abs(d) * .0125 - .0022), in_, 0., in_ * sm(length(vec2(p.x, y + .013)) - .009)); }
  float yc = k == 5 ? 0. : k == 9 ? .004 - ax * ax * 11. : k == 4 ? -.004 + (p.x + .02) * (p.x + .02) * (6. + cv * 4.) : -.005 + ax * ax * bend * 780.; float w = k == 4 ? .03 : k == 5 ? .021 : .031; float sl = k == 5 ? 0. : k == 4 ? (p.x + .02) * 13. : p.x * bend * 1560.; float d = max(abs(y - yc) / sqrt(1. + sl * sl), ax - w); o.x = sm(d - T * .8); if (k == 0 || k == 4) { float e = length(vec2(ax - w, y - (-.005 + w * w * bend * 780.) ) ) - .0036; if (k == 0) o.x = max(o.x, sm(e)); }
  if (k == 7) o.z = sm(max(ax - .0175 - .0042 + abs(y - yc + .001) * .5 + 0., max(.0133 + max(0., yc - y) * .55 - ax, max(y - yc, yc - .0115 - y)))); return o;
}
/** What a print does to a color. glow comes back in w. */
vec4 print2(int k, vec3 a, vec3 b, vec3 p) {
  vec2 u = wrap2(p); vec3 c = a; float g = 0.;
  ${L("k", 1)} c = mix(a, b, sm(abs(fract(u.y * 13.) - .5) - .24));
  ${L("k", 2)} c = mix(a, b, sm(abs(fract(u.x * 42.) - .5) - .06) * .85);
  ${L("k", 3)} { vec2 q = abs(fract(u * vec2(11., 11.)) - .5); float s = smoothstep(.5, .0, 0.) * 0. + sm(q.x - .2) * .5 + sm(q.y - .2) * .5; c = mix(a, b, s * .8); c = mix(c, vec3(1.), (sm(abs(q.x - .36) - .018) + sm(abs(q.y - .36) - .018)) * .35); }
  ${L("k", 4)} { vec2 q = floor(u * 22.); c = mod(q.x + q.y, 2.) < .5 ? a : b; }
  ${L("k", 5)} { vec2 q = u * 20.; q.x += .5 * mod(floor(q.y), 2.); c = mix(a, b, sm(length(fract(q) - .5) - .24)); }
  ${L("k", 6)} { float n = gn(p * 13.), m = gn(p * 13. + 31.), o = gn(p * 17. + 71.); c = mix(a, a * .42, sm(.52 - n)); c = mix(c, b, sm(.6 - m)); c = mix(c, b * .3, sm(.66 - o)); }
  ${L("k", 7)} c = mix(b, a, smoothstep(.0, 1., p.y > .86 || abs(p.x) > .205 ? (p.y - .95) / .5 : (p.y - .12) / .75));
  ${L("k", 8)} { vec2 q = u - vec2(.02, p.y > .86 ? 1.24 : .5); float r = length(q) * 34. + atan(q.y, q.x) * 2. + gn(p * 16.) * 3.5; float t = r / 6.283; c = mix(a, b, smoothstep(.2, .8, .5 + .5 * sin(r))); c = mix(c, vec3(1.), smoothstep(.82, 1., sin(r * .5)) * .75); void1; }
  ${L("k", 9)} { vec2 q = u * 11.; q.x += .5 * mod(floor(q.y), 2.); c = mix(a, b, sm(star5(fract(q) - .5, .34))); }
  ${L("k", 10)} { vec2 q = u * 12.; q.x += .5 * mod(floor(q.y), 2.); c = mix(a, b, sm(heart2(fract(q) - vec2(.5, .42), .5))); }
  ${L("k", 11)} { float lo = p.y > .86 ? .95 : .1, h = (p.y - lo) / .34; float n = gn(vec3(u.x * 24., p.y * 9., 3.)) * 1.1 + abs(sin(u.x * 34. + p.y * 9.)) * .45; float f = n - h; c = mix(a, b, sm(.12 - f)); c = mix(c, mix(b, vec3(1., .85, .2), .75), sm(.42 - f)); c = mix(c, vec3(1., .97, .75), sm(.78 - f)); g = smoothstep(.12, .8, f) * .35; }
  ${L("k", 12)} { float z = abs(fract(u.x * 13.) - .5) * .09; c = mix(a, b, sm(abs(fract((u.y + z) * 9.) - .5) - .17)); }
  ${L("k", 13)} { vec3 q = p * 30.; float n = gn(q), m = gn(q * .9 + 9.); c = mix(a, b, sm(abs(n - .62) - .055)); c = mix(c, mix(a, b, .35), sm(.66 - n)); c = mix(c, b, sm(.79 - m)); }
  ${L("k", 14)} { for (int i = 0; i < 3; i++) { vec2 q = u * (9. + float(i) * 6.) + float(i) * 7.3, f = floor(q); float h = h21(f + float(i) * 3.); vec2 o = fract(q) - vec2(.35 + .3 * h, .35 + .3 * h21(f + 9.)); float r = .13 + .16 * h; float t = atan(o.y, o.x); vec3 w = h < .33 ? b : h < .66 ? mix(b, vec3(1., .8, .1), .8) : vec3(.95); c = mix(c, w, sm(length(o) - r - .05 * sin(t * 5. + h * 20.)) * step(.35, h21(f + 4.))); } }
  ${L("k", 15)} { vec2 q = u * 9.; q.x += .5 * mod(floor(q.y), 2.); vec2 f = floor(q), o = fract(q) - .5; float t = atan(o.y, o.x) + h21(f) * 6., r = length(o); c = mix(a, mix(b, vec3(1.), .35 * step(.5, h21(f + 2.))), sm(r - .22 - .13 * cos(t * 5.))); c = mix(c, vec3(1., .8, .2), sm(r - .085)); }
  ${L("k", 16)} { float n = gn(p * 6. + vec3(uTime * .03)) * .6 + gn(p * 15. - uTime * .02) * .4; c = mix(a * .12 + vec3(.004, .004, .02), a, smoothstep(.35, .7, n)); c = mix(c, b, smoothstep(.55, .85, gn(p * 8. + 20.))); vec2 q = u * 60.; float h = h21(floor(q)); float t = step(.93, h) * smoothstep(.35, .05, length(fract(q) - .5)) * (.6 + .4 * sin(uTime * 2.5 + h * 90.)); c += t; g = .5 + t; }
  ${L("k", 17)} { vec2 q = abs(fract(u * 15.) - .5); float l = max(smoothstep(.43, .5, q.x), smoothstep(.43, .5, q.y)); float w = .55 + .45 * sin(uTime * 2. - p.y * 9.); c = mix(a * .16, b, l); g = l * (1.2 * w + .5); }
  ${L("k", 18)} { float n = abs(gn(p * 11.) - .5) + abs(gn(p * 23. + 5.) - .5) * .4; float l = smoothstep(.13, .015, n); c = mix(a * (.55 + .45 * gn(p * 40.)), mix(b, vec3(1., .85, .3), smoothstep(.6, 1., l)), l); g = l * (1.1 + .5 * sin(uTime * 1.4 + p.y * 7.)); }
  ${L("k", 19)} { vec2 q = u * vec2(24., 30.); q.x += .5 * mod(floor(q.y), 2.); vec2 o = fract(q) - vec2(.5, 1.); float r = length(o * vec2(1., .9)); c = mix(b, a, smoothstep(.62, .3, r)) * (.7 + .4 * smoothstep(.0, .6, r)); }
  return vec4(c, g);
}
/** Face paint. p is on the head, x mirrored where the design is. */
vec2 paint2(int k, vec3 p) {
  float x = p.x, ax = abs(p.x), y = p.y, f = smoothstep(-.02, -.05, p.z); vec2 e = vec2(ax - uEye.y + .004, y - uEye.z); float m = 0.;
  ${L("k", 1)} { vec2 q = vec2(x, y) * 145.; vec2 i = floor(q); vec2 o = fract(q) - .3 - .4 * vec2(h21(i), h21(i + 5.)); float z = smoothstep(.055, .03, length(vec2(ax * .62, y - 1.662) * vec2(1., 1.5))); return vec2(sm(length(o) - .2 * h21(i + 2.)) * step(.42, h21(i + 8.)) * z * f * .55, 1.); }
  ${L("k", 2)} m = smoothstep(.034, .008, length(vec2(ax - .074, (y - 1.65) * 1.35))) * .7;
  ${L("k", 3)} m = max(sm(abs(y - 1.655 - (ax - .07) * .16) - .0045), sm(abs(y - 1.637 - (ax - .07) * .16) - .0045)) * step(.045, ax) * step(ax, .112);
  ${L("k", 4)} m = sm(star5(vec2(x - .056, y - 1.688), .062));
  ${L("k", 5)} { m = sm(seg2(vec2(x, y), vec2(.066, 1.75), vec2(.045, 1.63)) - .0024 * (1. - pow(abs(y - 1.69) / .062, 4.))); return vec2(m * f, 2.); }
  ${L("k", 6)} m = sm(heart2(vec2(x + .078, y - 1.652), .026));
  ${L("k", 7)} m = sm(length(vec2(e.x * .74, e.y + e.x * -.18)) - .037) + sm(max(abs(y - uEye.z - .003) - .012, ax - .05)) + sm(max(abs(y - uEye.z - .012) - .008, .06 - ax));
  ${L("k", 8)} m = max(max(sm(seg2(vec2(ax, y), vec2(.05, 1.652), vec2(.105, 1.662)) - .0018), sm(seg2(vec2(ax, y), vec2(.05, 1.643), vec2(.107, 1.644)) - .0018)), max(sm(seg2(vec2(ax, y), vec2(.05, 1.634), vec2(.102, 1.626)) - .0018), sm(length(vec2(x, (y - 1.664) * 1.3)) - .0125)));
  ${L("k", 9)} { float s = 1.; float d = length(vec2(e.x, e.y * .95)) - .041; float n = max(abs(ax - (1.678 - y) * .35) - .004, abs(y - 1.664) - .012); float t = max(abs(y - 1.618) - .011, abs(fract(x * 62.) - .5) * .016 - .0065); t = max(t, ax - .062); m = sm(d) * .92 + sm(n) + sm(t); return vec2(min(1., m) * f, 3.); }
  ${L("k", 10)} { vec2 q = vec2(ax - .078, y - 1.655); float a = atan(q.y, q.x), r = length(q); m = sm(abs(r - .0065 - (a + 3.14159) * .0034) - .0026) * step(r, .031); m = max(m, sm(seg2(vec2(x, y), vec2(0., 1.78), vec2(0., 1.745)) - .004)); m = max(m, sm(seg2(vec2(ax, y), vec2(.016, 1.775), vec2(.012, 1.75)) - .003)); }
  ${L("k", 11)} { vec2 q = vec2(ax, y) * 210.; float h = h21(floor(q)); m = step(.62, h) * smoothstep(.45, .1, length(fract(q) - .5)) * smoothstep(.05, .015, abs(length(vec2(ax - .06, y - 1.69)) - .045)); return vec2(m * f, 4. + h); }
  return vec2(min(1., m) * f, 1.);
}
`.replace("void1;", "");
/** Works out the color of each part. */
export const partColor = src => src.replace("void main() {", `${FX}\nvoid main() {`).replace("#include <color_fragment>", /* glsl */`
int part = int(vPart + .5); bool isSkin = part == 4 || part == 5 || part == 6 || part == 11, isHair = part == 7, isCloth = part >= 8 && part <= 10; float pGlow = 0., pRough = 0., keep = vOrm.w;
if (isSkin) {
  float l = dot(tC, vec3(.3, .59, .11)); tC = max(vec3(0.), mix(vec3(l), tC, 1.12)); float pale = smoothstep(.04, .5, l); vec3 warm = mix(vec3(1.22, .84, .74), vec3(1.05, .66, .6), pale); tA = mix(tA, 1., .45); gr = mix(.5, gr, .3);
  if (part != 6) { float ax = abs(vL.x); float ck = smoothstep(.05, .012, length(vec2(ax - .076, (vL.y - 1.65) * 1.2))) * step(vL.z, -.02) * .5, no = smoothstep(.03, .008, length(vec3(vL.x, vL.y - 1.66, (vL.z + .13) * .8))) * .4 + (part == 11 ? .45 : 0.), er = smoothstep(.128, .15, ax) * smoothstep(1.63, 1.66, vL.y) * .8; tC *= mix(vec3(1.), warm, max(max(ck, no), er) * step(1.55, vL.y));
    if (part == 5 && vL.z < -.05) { vec2 m = vec2(vL.x / uMo.y, (vL.y - 1.627) / uMo.w); vec4 mo = mouth2(int(uMo.x + .5), m, uMo.z, uTalk); vec3 lineC = uLip.w > 0. ? uLip.rgb : mix(vec3(.16, .035, .03), tC * vec3(.42, .16, .15), .35); tC = mix(tC, vec3(.2, .02, .035), mo.y); tC = mix(tC, vec3(.86, .22, .26), mo.w); tC = mix(tC, vec3(.96, .95, .91), mo.z); tC = mix(tC, lineC, mo.x); pRough -= mo.z * .3;
      int mk = int(uMark + .5); if (mk > 0) { vec2 pm = paint2(mk, vL); vec3 mc = pm.y < 1.5 ? (mk == 1 ? tC * vec3(.55, .4, .34) : uMarkC) : pm.y < 2.5 ? tC * vec3(1.05, .62, .6) : pm.y < 3.5 ? vec3(.012, .012, .02) : mix(uMarkC, vec3(1.), fract(pm.y)); tC = mix(tC, mc, pm.x * (mk == 2 ? .55 : .95)); if (mk == 11) { pGlow = pm.x * (.5 + .5 * sin(uTime * 5. + pm.y * 60.)) * .9; pRough -= pm.x * .3; } } } }
}
if (part == 1) { // a big round eye: a dark rim, white, iris, pupil and two catchlights
  vec2 q = vec2(abs(vL.x) - uEye.y, vL.y - uEye.z) / uEye.w; float sx = sign(vL.x); { float a = uLid.x * .32; q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q; } int ek = int(uEye.x + .5); float rim = length(q / vec2(.0355, .0462)), w = fwidth(q.y) + 1e-5; vec2 iq = q + vec2(.0035, .001); float r = length(iq * vec2(1., .94)), an = atan(iq.y, iq.x), IR = .0268; vec3 wh = vec3(.965, .97, .985) * mix(1., .8, smoothstep(.012, .045, q.y));
  float ir = 1. - smoothstep(IR - w, IR + w, r), fib = .86 + .28 * gn(vec3(cos(an) * 5., sin(an) * 5., r * 80.)), lum = mix(.5, 1.5, smoothstep(.016, -.02, iq.y)); vec3 ic = max(uIris, vec3(.012)) * fib * lum + uIris * smoothstep(.02, .012, r) * .3; ic *= 1. - .72 * smoothstep(IR * .78, IR * .97, r);
  float pd = r - .0138; if (ek == 1) pd = length(vec2(iq.x * 3.2, iq.y * .74)) - .0165; if (ek == 2) pd = star5(iq, .021); if (ek == 3) pd = heart2(iq + vec2(0., .001), .029); if (ek == 8) pd = r - .0175; float pu = 1. - smoothstep(-w, w, pd); vec3 pc = ek == 3 ? vec3(.8, .03, .14) : ek == 2 ? vec3(1., .78, .16) : vec3(.006); ic = mix(ic, pc, pu); if (ek == 4) { ic = uIris * (1.2 + smoothstep(.026, .0, r)); pGlow = 1.1; } vec3 ec = mix(wh, ic, ek == 5 ? 0. : ir); if (ek == 5) pGlow = .35; pGlow *= ek == 5 ? 1. : ir;
  vec2 h1 = vec2(q.x * sx, q.y) - vec2(-.0085, .0118), h2 = vec2(q.x * sx, q.y) - vec2(.0088, -.0095); float hi = 1. - smoothstep(-w, w, length(h1) - (ek == 8 ? .0088 : .0068)); hi = max(hi, (1. - smoothstep(-w, w, length(h2) - .0034)) * .85); if (ek == 8) hi = max(hi, 1. - smoothstep(-w, w, star5(vec2(q.x * sx + .011, q.y + .012), .0072))); if (ek < 4 || ek > 5) { ec = mix(ec, vec3(1.), hi); pGlow += hi * .3; }
  if (ek == 6 || ek == 7) { float ly = ek == 6 ? .007 : .017 + q.x * .72; float lid = smoothstep(ly - w, ly + w, q.y); ec = mix(ec, uSkin * .93, lid); ec = mix(ec, vec3(.02, .018, .03), smoothstep(.0032, .0018, abs(q.y - ly))); pGlow *= 1. - lid; } ec = mix(ec, vec3(.025, .02, .035), smoothstep(.93, .97, rim)); tC = ec; pRough = -.3; tA = 1.; gr = .5;
}
if (isHair) { float a = atan(vL.x, vL.z - .02); float st = gn(vec3(a * 26., vL.y * 9., length(vL.xz) * 40.)) * .6 + gn(vec3(a * 70., vL.y * 16., 7.)) * .4; tC *= .62 + .76 * st; tC *= mix(.72, 1.12, smoothstep(1.6, 1.88, vL.y)); gr = .5; }
if (isCloth) {
  int k = part == 8 ? int(uPrint.x + .5) : part == 9 ? int(uPrint.y + .5) : int(uPrint.z + .5); if (k > 0) { vec4 q = print2(k, tC, part == 8 ? uTop2 : part == 9 ? uLeg2 : uSuit2, vL); tC = mix(tC, q.rgb * (.55 + .45 * smoothstep(0., .6, tA)), keep); pGlow = q.w * keep; }
  if (vOrm.x > .5 && vOrm.y < .3) { vec2 u = wrap2(vL) * 620.; float far = clamp(1.4 - max(fwidth(u.x), fwidth(u.y)) * .9, 0., 1.); float wv = part == 9 ? .5 + .5 * sin((u.x + u.y) * 1.4) : (.5 + .5 * sin(u.x * 1.6)) * (.5 + .5 * sin(u.y * 1.6)); tC *= 1. + (wv - .45) * .3 * far; }
}
#include <color_fragment>`).replace("float roughnessFactor = clamp(", "float roughnessFactor = clamp(pRough + (isSkin ? -.02 : isHair ? -.16 : 0.) + ");
/** Light through skin, a band of shine on hair, and fuzz along the edge of cloth. */
export const LIGHTFX = src => src.replace("#include <aomap_fragment>", /* glsl */`#include <aomap_fragment>
totalEmissiveRadiance += tC * pGlow * uGlow;
#if NUM_DIR_LIGHTS > 0
{ vec3 Ld = directionalLights[0].direction, Lc = directionalLights[0].color, Vd = normalize(vViewPosition); float nl = dot(normal, Ld), nv = max(dot(normal, Vd), 0.);
  if (isSkin) { float w = max(0., (nl + .45) / 1.45) - max(0., nl); reflectedLight.directDiffuse += tC * Lc * w * vec3(.34, .1, .055); reflectedLight.indirectDiffuse *= vec3(1.12, 1.01, .95); reflectedLight.indirectDiffuse += tC * reflectedLight.indirectDiffuse * pow(1. - nv, 3.) * .5; reflectedLight.directSpecular *= .55; }
  if (isHair) { vec3 up = (viewMatrix * vec4(0., 1., 0., 0.)).xyz; vec3 t = normalize(up - normal * dot(up, normal) + 1e-4), h = normalize(Ld + Vd); float j = (gn(vec3(atan(vL.x, vL.z - .02) * 40., vL.y * 5., 1.)) - .5) * .25, th = dot(t + normal * j, h); float s1 = pow(max(0., 1. - th * th), 34.), s2 = pow(max(0., 1. - (th + .12) * (th + .12)), 12.); reflectedLight.directSpecular *= .35; reflectedLight.directSpecular += Lc * smoothstep(-.1, .4, nl) * (s1 * .1 + tC * s2 * .32) * tA; }
  if (isCloth && vOrm.y < .3) reflectedLight.indirectDiffuse += tC * reflectedLight.indirectDiffuse * pow(1. - nv, 2.5) * .7; }
#endif`);
