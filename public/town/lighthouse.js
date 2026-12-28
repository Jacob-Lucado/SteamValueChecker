// The lighthouse lamp: two long soft ribbons of light that go round at night, brightest near the glass and gone well before the end,
// and a flare that catches you when one swings your way.
import * as T from "/activity/three-0.187-full.js";
const LONG = 190, OPEN = 0.07, START = 1.4;
/** Each beam is one flat strip that always turns its face to you, so it has no inside, no end cap and no edge to catch the light. */
const VERT = `uniform vec3 o, d; varying vec2 q; varying float near, side; void main(){ float s = position.y * ${LONG}.; vec3 c = o + d * s, v = c - cameraPosition, w = cross(d, v); float l = length(w);
  w = l > .001 ? w / l : vec3(0., 1., 0.); q = position.xy; near = length(v); side = l / max(near, .001); vec4 p = viewMatrix * vec4(c + w * position.x * (${START} + s * ${OPEN * 1.9}), 1.); near = -p.z; gl_Position = projectionMatrix * p; }`;
// Only plain sums here. Powers and divisions near zero come out as solid white on some graphics cards.
const FRAG = `uniform float n; varying vec2 q; varying float near, side; void main(){ float x = clamp(1. - q.x * q.x, 0., 1.), k = clamp(1. - q.y, 0., 1.), a = x * x * x * k * k * k * (.35 + .65 * k); a *= smoothstep(3., 26., near) * smoothstep(.03, .32, side) * clamp(n, 0., 1.);
  gl_FragColor = vec4(mix(vec3(1., .78, .46), vec3(1., .93, .76), x * x) * clamp(a, 0., 1.) * .34, 1.); }`;
export function makeBeacon(at, world) {
  const strip = new T.PlaneGeometry(2, 1, 6, 24).translate(0, 0.5, 0), g = new T.Group(), night = { value: 0 }, arms = [0, 1].map(i => { const d = new T.Vector3(0, 0, 1), m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { n: night, o: { value: new T.Vector3(at.x, at.y, at.z) }, d: { value: d } }, vertexShader: VERT, fragmentShader: FRAG }), o = new T.Mesh(strip, m); o.frustumCulled = false; o.renderOrder = 6; g.add(o); return { d, i }; });
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [k, v] of [[0, "rgba(255,244,214,.9)"], [0.1, "rgba(255,226,166,.5)"], [0.4, "rgba(255,196,110,.1)"], [1, "rgba(255,180,90,0)"]]) gr.addColorStop(k, v); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const flare = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); flare.position.copy(at); flare.renderOrder = 7; g.add(flare); const to = new T.Vector3();
  return { g, /** `eye` is where you're looking from. */ step(t, eye) {
    const k = T.MathUtils.smoothstep(world.night.value, 0.15, 0.7), a = t * 0.3; night.value = k; g.visible = k > 0.01; if (!g.visible) return a; to.copy(eye).sub(at); const off = to.length(); to.y = 0; to.normalize(); let hit = 0;
    for (const { d, i } of arms) { const q = a + i * Math.PI; d.set(-Math.sin(q), -0.035, -Math.cos(q)).normalize(); hit = Math.max(hit, d.dot(to)); }
    flare.scale.setScalar(3 + 8 * Math.max(0, hit - 0.93) / 0.07 * Math.min(1.4, off / 90 + 0.3)); flare.material.opacity = k * (0.45 + 0.4 * Math.max(0, hit)); return a; } };
}
