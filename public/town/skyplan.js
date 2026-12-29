// What turns up between the planets: comets, whales and calls for help. It runs off the clock, so everybody in a star system sees the same thing.
const { sin, cos, floor, PI, hypot } = Math, TAU = PI * 2;
export const SLOT = 240_000, STAY = 205_000;
/** near: how close counts. need: how many seconds of it. */
export const SKY = {
  comet: { name: "Comet", near: 240, need: 14, dust: 22, glass: 1, xp: 90, say: "Get in its tail and stay there. That's stardust coming off it", ic: "bolt" },
  whales: { name: "Something singing", near: 300, need: 24, dust: 14, glass: 2, xp: 120, say: "Fly alongside for a while. They don't mind", ic: "fish" },
  call: { name: "Distress call", near: 150, need: 0, dust: 18, glass: 1, xp: 80, say: "Somebody's in trouble out there. Probably", ic: "heart" }
};
const rng = n => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** What's going on round star s at this moment, or null in between. trap: the call for help isn't one. */
export function skyAt(s, now) {
  const n = floor((now + s * 7919) / SLOT), age = (now + s * 7919) % SLOT; if (age > STAY) return null; const r = rng(s * 104651 + n * 7907), q = r(), k = q < 0.4 ? "comet" : q < 0.7 ? "whales" : "call", a = r() * TAU, far = 1500 + r() * 900, y = (r() - 0.5) * 500;
  return { id: `${s}:${n}`, k, age, left: STAY - age, a, far, y, turn: r() < 0.5 ? 1 : -1, trap: r() < 0.34, seed: floor(r() * 1e6) };
}
/** Where it is, counted from the star, and which way it's heading: [x, y, z, dx, dy, dz]. */
export function skySpot(E) {
  const t = E.age / 1000; if (E.k === "comet") { const v = 21, w = (t - STAY / 2000) * v, dx = cos(E.a), dz = -sin(E.a); return [sin(E.a) * E.far * 0.8 + dx * w, E.y + 160 + w * 0.05, cos(E.a) * E.far * 0.8 + dz * w, dx, 0.05, dz]; }
  if (E.k === "whales") { const a = E.a + E.turn * t * 0.011, R = E.far, y = E.y + 90 + sin(t * 0.09) * 70; return [sin(a) * R, y, cos(a) * R, cos(a) * E.turn, cos(t * 0.09) * 0.2, -sin(a) * E.turn]; }
  return [sin(E.a) * E.far, E.y, cos(E.a) * E.far, sin(E.seed), 0, cos(E.seed)];
}
export const skyFar = (E, x, y, z) => { const [a, b, c] = skySpot(E); return hypot(x - a, y - b, z - c); };
