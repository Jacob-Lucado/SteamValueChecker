// Fire that comes out of something: soft licks of flame that swell, thin out and turn to smoke. All of them are one drawing.
import * as T from "/activity/three-0.187-full.js";
import { beside } from "./real.js";
const { random, min, exp } = Math, MOST = 260;

export function makeFlames() {
  const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(2, 2); g.setIndex(q.index); g.setAttribute("position", q.attributes.position); const at = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), how = new T.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); at.setUsage(T.DynamicDrawUsage); how.setUsage(T.DynamicDrawUsage); g.setAttribute("iAt", at); g.setAttribute("iHow", how); g.instanceCount = 0;
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 } },
    vertexShader: "attribute vec4 iAt, iHow; varying vec2 q; varying vec3 h; varying float nr; void main(){ float a = iHow.y * 6.283 + iHow.x * (iHow.y > .5 ? 1.6 : -1.6), c = cos(a), s = sin(a); q = position.xy; h = iHow.xyz; vec4 p = viewMatrix * vec4(iAt.xyz, 1.); p.xy += mat2(c, s, -s, c) * position.xy * iAt.w; nr = smoothstep(1.5, 5., -p.z); gl_Position = projectionMatrix * p; }",
    fragmentShader: `varying vec2 q; varying vec3 h; varying float nr; uniform float t; uniform highp sampler2D uDz; uniform vec2 uPx;
      float r1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(r1(i), r1(i + vec2(1., 0.)), f.x), mix(r1(i + vec2(0., 1.)), r1(i + 1.), f.x), f.y); } float fb(vec2 p){ return n(p) * .5 + n(p * 2.1 + 3.) * .28 + n(p * 4.3 + 7.) * .15 + n(p * 8.9) * .07; }
      void main(){ if (gl_FragCoord.z > texture2D(uDz, gl_FragCoord.xy * uPx).x) discard; float R = length(q); if (R > 1.) discard; float k = h.x; vec2 w = q * 1.7 + h.y * 40.; w += (fb(w * 1.3 + t * .9) - .5) * 1.5; float f = fb(w * 1.5 - vec2(0., t * 1.3)), body = (1. - smoothstep(.15, 1., R)); float d = smoothstep(.36 + k * .22, .72 + k * .12, f + body * .52 - .14) * body; if (d < .004) discard;
        float heat = clamp(d * 1.5 * (1. - k * 1.05) + (1. - k) * .22, 0., 1.4); vec3 fire = mix(vec3(.35, .02, .0), vec3(2.2, .42, .03), smoothstep(.05, .45, heat)); fire = mix(fire, vec3(4.2, 1.7, .25), smoothstep(.4, .8, heat)); fire = mix(fire, vec3(6., 4.4, 2.2), smoothstep(.85, 1.3, heat));
        vec3 cold = mix(vec3(.05, .01, .2), vec3(.8, .2, 2.4), smoothstep(.05, .45, heat)); cold = mix(cold, vec3(2., 1., 4.6), smoothstep(.4, .8, heat)); cold = mix(cold, vec3(4.4, 3.6, 6.2), smoothstep(.85, 1.3, heat)); vec3 c = mix(fire, cold, h.z); float smoke = smoothstep(.55, .95, k); c = mix(c, vec3(.045, .035, .035), smoke); float a = d * mix(1., .55, smoke) * (1. - smoothstep(.82, 1., k)) * nr * smoothstep(0., .05, k); gl_FragColor = vec4(c * a, a * mix(.55, .8, smoke)); }` });
  const mesh = new T.Mesh(g, m), show = beside(mesh, m.uniforms), L = [];
  return {
    /** One lick. v: which way and how fast. cold: the purple kind. */
    lick(x, y, z, vx, vy, vz, { size = 1, life = 1, cold = 0 } = {}) { if (L.length < MOST) L.push({ x, y, z, vx, vy, vz, s: size, l: life, t: 0, r: random(), c: cold }); },
    /** A mouthful: what one piece of the breath looks like. */
    puff(x, y, z, vx, vy, vz, cold = 0, size = 1) { for (let i = 0; i < 4; i++) { const k = 0.8 + random() * 0.3, b = random() * 0.09, j = () => (random() - 0.5) * 2.4 * size; this.lick(x + vx * b, y + vy * b, z + vz * b, vx * k + j(), vy * k + j(), vz * k + j(), { size: (0.5 + random() * 0.35) * size, life: 0.75 + random() * 0.5, cold }); } },
    step(dt, t) { for (let i = L.length; i--;) { const f = L[i]; f.t += dt; if (f.t >= f.l) { L[i] = L[L.length - 1]; L.pop(); continue; } const d = exp(-1.15 * dt); f.vx *= d; f.vy = f.vy * d + 2.2 * dt; f.vz *= d; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; } g.instanceCount = L.length; if (!L.length) return; L.forEach((f, i) => { const k = f.t / f.l; at.setXYZW(i, f.x, f.y, f.z, f.s * (0.6 + 2.3 * min(1, k * 1.15))); how.setXYZW(i, k, f.r, f.c, 0); }); at.needsUpdate = how.needsUpdate = true; m.uniforms.t.value = t % 600; show(); }
  };
}
