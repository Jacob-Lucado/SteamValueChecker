// The sheet of water or lava that comes up on a planet when staff flood it. The island has a sea of its own, so this one's only for everywhere else.
import * as T from "/activity/three-0.187-full.js";
import { NOISE, world } from "./ground.js";
export function floodSheet(scene) {
  let m = null; const U = { t: world.time, sun: world.sunD, sunC: world.sunC, hot: { value: 0 }, fogC: { value: new T.Color() }, sky: { value: new T.Color("#7ab4e0") }, far: { value: 900 }, a: { value: 0 } };
  function make() {
    m = new T.Mesh(new T.PlaneGeometry(2400, 2400, 1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, uniforms: U, vertexShader: "varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }", fragmentShader: `varying vec3 w; uniform float t, hot, far, a; uniform vec3 sun, sunC, fogC, sky; ${NOISE}
      float wave(vec2 p){ return gn(vec3(p * .16, t * .32)) * 1.1 + gn(vec3(p * .43 + 4., t * .55)) * .5 + gn(vec3(p * 1.3 - 7., t * .9)) * .16; }
      void main(){ vec3 v = cameraPosition - w; float d = length(v); v /= d; float e = .12 + d * .004, h = wave(w.xz); vec3 n = normalize(vec3((h - wave(w.xz + vec2(e, 0.))) / e, 1.6 + d * .02, (h - wave(w.xz + vec2(0., e))) / e)); if (v.y < 0.) n = -n;
        float f = .03 + .97 * pow(1. - max(0., abs(dot(n, v))), 5.); vec3 r = reflect(-v, n); r.y = abs(r.y); vec3 c = mix(vec3(.02, .14, .2), vec3(.06, .36, .42), h * .5) * (.35 + .65 * max(sun.y, 0.)); c = mix(c, mix(fogC, sky, smoothstep(0., .5, r.y)), f * .85); c += sunC * pow(max(0., dot(r, normalize(sun))), 260.) * 9.; float foam = smoothstep(.93, 1.1, h + gn(vec3(w.xz * 1.9, t * .3)) * .22) * smoothstep(140., 20., d); c = mix(c, vec3(.9), foam * .5); float al = mix(.8, 1., smoothstep(10., 90., d));
        if (hot > 0.) { vec2 q = w.xz * .22; float k = gn(vec3(q + gn(vec3(q * 2., t * .06)) * 1.6, t * .05)) * .7 + gn(vec3(q * 3.1, t * .09)) * .3, cr = 1. - abs(k * 2. - 1.); float g = pow(cr, 11.) + smoothstep(.62, .85, gn(vec3(q * .6, t * .04))) * .8; vec3 l = mix(vec3(.05, .02, .018), vec3(5., 1.25, .12), g); c = mix(c, l + vec3(.5, .08, .01), hot); al = mix(al, 1., hot); }
        c = mix(c, fogC, smoothstep(far * .35, far, d)); gl_FragColor = vec4(c, al * a); }` })); m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
  }
  return { step(y, lava, me, view) { if (y === null) { if (m) m.visible = false; return; } if (!m) make(); m.visible = true; m.position.set(me.x, y, me.z); U.hot.value = lava ? 1 : 0; U.a.value = 1; U.fogC.value.copy(view.scene.fog.color); U.far.value = Math.min(1100, view.scene.fog.far); U.sky.value.copy(view.g.sky.u.mid.value); } };
}
