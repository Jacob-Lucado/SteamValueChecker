// The lighthouse lamp: two long soft beams that go round at night, brightest near the glass and gone by the end,
// and a flare that catches you when one swings your way.
import * as T from "/activity/three-0.187-full.js";
const LONG = 210, OPEN = 0.075;
/** Light is thickest where you look along the beam, so each pixel works out how close its line of sight comes to the middle. */
const VERT = "varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }";
const FRAG = `varying vec3 w; uniform vec3 o; uniform vec3 d; uniform float n, t; void main(){ vec3 r = normalize(w - cameraPosition), q = cameraPosition - o; float b = dot(r, d), e = dot(r, q), f = dot(d, q), k = max(1. - b * b, 1e-4);
  float s = clamp((f - b * e) / k, 0., ${LONG}.), u = max(0., b * s - e); float far = length(q + r * u - d * s), wide = .55 + s * ${OPEN}, x = min(far / wide, 9.); float along = clamp(s / ${LONG}., 0., 1.);
  float a = exp(-x * x * 3.2) * pow(max(1. - along, 0.), 2.2) * min(1. / sqrt(k), 3.2) * smoothstep(0., .02, along + .012); a *= .94 + .06 * sin(s * .5 - t * 1.6 + w.y); if (!(a > .0004)) discard; a = min(a, 3.2); // some cards make "nothing" here into the brightest white there is
  gl_FragColor = vec4(mix(vec3(1., .82, .5), vec3(1., .95, .8), exp(-x * x * 6.)) * a * n * .42, 1.); }`;
export function makeBeacon(at, world) {
  const g = new T.Group(), night = { value: 0 }, arms = [0, 1].map(i => { const d = new T.Vector3(), m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.FrontSide, blending: T.AdditiveBlending, uniforms: { n: night, t: world.time, o: { value: new T.Vector3(at.x, at.y, at.z) }, d: { value: d } }, vertexShader: VERT, fragmentShader: FRAG }); const o = new T.Mesh(new T.CylinderGeometry(1.2, 1.2 + LONG * OPEN * 1.7, LONG, 20, 1, false).translate(0, -LONG / 2, 0).rotateX(Math.PI / 2), m); o.position.copy(at); o.frustumCulled = false; o.renderOrder = 6; g.add(o); return { o, d, i }; });
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [k, v] of [[0, "rgba(255,250,232,1)"], [0.12, "rgba(255,232,176,.75)"], [0.4, "rgba(255,196,110,.16)"], [1, "rgba(255,180,90,0)"]]) gr.addColorStop(k, v); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const flare = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); flare.position.copy(at); flare.renderOrder = 7; g.add(flare); const to = new T.Vector3();
  return { g, /** `eye` is where you're looking from. */ step(t, eye) {
    const k = T.MathUtils.smoothstep(world.night.value, 0.15, 0.7), a = t * 0.42; night.value = k; g.visible = k > 0.01; if (!g.visible) return a; to.copy(eye).sub(at); const off = to.length(); to.y = 0; to.normalize(); let hit = 0;
    for (const { o, d, i } of arms) { const q = a + i * Math.PI; o.rotation.y = q; d.set(-Math.sin(q), 0, -Math.cos(q)); hit = Math.max(hit, d.dot(to)); o.material.side = Math.abs(eye.y - at.y) < 20 && off < LONG && d.dot(to) > 0.95 ? T.BackSide : T.FrontSide; }
    flare.scale.setScalar(3.4 + 15 * Math.max(0, hit - 0.93) / 0.07 * Math.min(1.6, off / 90 + 0.3)); flare.material.opacity = k * (0.6 + 0.4 * Math.max(0, hit)); return a; } };
}
