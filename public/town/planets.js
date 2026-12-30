// The planets you can fly to: where they are, the shape of the ground, how heavy you are and what's lying about. The server and the game both read this.
// They sit far out past the edge of the sea, each in a world of its own (dim), so nothing on the island ever meets them.
import { BIG, LOTS } from "./bigplan.js";
import { WIDE } from "./wideplan.js";
import { crumbWorld } from "./crumbplan.js";
import { DROWNED_DENS, FIENDS } from "./wildkin.js";
import { MORE, MORE_BITS, MORE_DENS, MORE_FLORA, site } from "./farplan.js";
const { min, max, sin, cos, hypot, abs, floor, PI, sqrt, atan2 } = Math, TAU = PI * 2, mix = (a, b, k) => a + (b - a) * k, ease = (a, b, v) => { const k = min(1, max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const h2 = (x, z, s) => { let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, z, s) => { const i = floor(x), j = floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return mix(mix(h2(i, j, s), h2(i + 1, j, s), u), mix(h2(i, j + 1, s), h2(i + 1, j + 1, s), u), v); };
export const fbm = (x, z, s) => noise(x, z, s) * 0.52 + noise(x * 2.1, z * 2.1, s + 1) * 0.27 + noise(x * 4.3, z * 4.3, s + 2) * 0.14 + noise(x * 8.7, z * 8.7, s + 3) * 0.07;
export const rng = seed => { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export const R = 480, EDGE = 440, LEVEL = 40, STEP = 3, CORE = 176; // CORE: the part in the middle where people have built things
/** Every planet is a square of open country that joins up with itself: fly off one side and you come in on the other. HALF: from the middle to the seam. FINE: how fine the ground is out there. */
export const HALF = 2000, ROUND = HALF * 2, FINE = 10, SKY = 860;
/** The middle of each, where the towns and the monsters are. Hush is a good deal bigger. R: to the end of the middle, edge: how far things are spread, step: how fine the ground is, n: points along one side. */
export const sizeOf = P => P.size_ ??= { R: P.R ?? R, edge: P.EDGE ?? EDGE, step: P.step ?? STEP, n: (P.R ?? R) * 2 / (P.step ?? STEP) + 1 };
/** Where the rocket stands on the island: a short walk out of the plaza, on the way to Golden Acres. */
export const PAD = { x: -96, z: 82 };
const SHIP = [0, 112], DEN = [0, -98]; // the landing spot and the big one's den, counted from the middle
const shipAt = P => P.ship ?? SHIP, denAt = P => P.den ?? DEN;
const craters = (n, seed) => { const r = rng(seed); return Array.from({ length: n }, () => { const a = r() * TAU, d = sqrt(r()) * 165; return [sin(a) * d, cos(a) * d, 7 + r() * r() * 26]; }); }, HOLES = craters(34, 71);
export const PLANETS = [
  { id: "pebble", name: "Pebble", dim: 3, x: 1700, grav: 0.3, pic: "nighta", ball: 4, sub: "One small step, then a really long one", guide: { name: "Ott", job: "Has been here a while" },
    ground: ["#8d8a9c", "#6b6880", "#c9c5d6"], fog: "#77728e", sun: ["#fff4e0", 3.6, [0.55, 0.5, -0.4]], sky: "#6a6ab8", low: "#4a4460", night: 0.35, sees: ["cinder", 0.9],
    say: ["Jump. Go on. Everybody does it, there's no shame.", "I put a flag up. Then I realized nobody was going to see it.", "The big fella up north is made of the same stuff as the ground. Don't wake him.", "If you hear something out here, you didn't. There's no air."],
    shape(u, v) { let y = (fbm(u * 0.013, v * 0.013, 5) - 0.5) * 16 + (fbm(u * 0.05, v * 0.05, 9) - 0.5) * 2; for (const [a, b, r] of HOLES) { const d = hypot(u - a, v - b) / r; if (d < 1.5) y += d < 1 ? (d * d - 1) * r * 0.3 + r * 0.07 : r * 0.07 * ease(1.5, 1, d); } return y; } },
  { id: "cinder", name: "Dragonfall", dim: 4, x: 3000, grav: 0.85, pic: "ember", ball: 8, sub: "It belongs to the dragons. You're visiting", guide: { name: "Magda", job: "Has been bitten twice" },
    ground: ["#3d3036", "#241c22", "#6e4a40"], fog: "#5a2420", sun: ["#ffb88a", 3.6, [-0.5, 0.42, 0.5]], sky: "#ffb48a", low: "#8a3a28", night: 0.45, lava: 33.6, sees: ["glimmer", 0.7],
    say: ["The vents go off every few seconds. Stand on one when it does and you'll see the whole place.", "My boots melted on day two. These are my third pair.", "Redspire sleeps at the far end, on top of everything she's ever stolen. Walk softly. Or don't, I've got a good view from here.", "The little ones are only playing. Their mother isn't.", "The eggs are warm. Take one if you're quick.", "It's a dry heat."],
    shape(u, v) { const n = fbm(u * 0.016, v * 0.016, 31), step = floor(n * 9) / 9 + ease(0.55, 1, n * 9 % 1) / 9, river = abs(fbm(u * 0.009 + 7, v * 0.009, 47) - 0.5); let y = (step - 0.42) * 26; const c = hypot(u + 98, v + 6); if (c < 62) { y += ease(62, 14, c) * 46; if (c < 15) y -= ease(15, 7, c) * 16; } return mix(-13, y, ease(0.012, 0.045, river + max(0, 1 - c / 60) * 0.2)); } },
  { id: "glimmer", name: "Glimmer", dim: 5, x: 32600, grav: 0.6, pic: "frost", ball: 7, sub: "Beautiful, freezing, mostly pointy", guide: { name: "Isolde", job: "Collects cold things" },
    ground: ["#cfe2f7", "#8fb0dd", "#f6fbff"], fog: "#9fa8dc", sun: ["#e8f0ff", 3.1, [0.4, 0.55, 0.6]], sky: "#c8d4ff", low: "#6a7ab8", night: 0.2, ice: 38.4, sees: ["spore", 0.8],
    say: ["The crystals hum if you're quiet. I've been quiet for six years.", "Don't lick anything.", "The Glass Widow keeps to the north. She's very neat. Everything she owns is wrapped.", "It snowed upward once. I told people. They nodded politely."],
    shape(u, v) { const n = fbm(u * 0.012, v * 0.012, 83), r = 1 - abs(fbm(u * 0.02, v * 0.02, 88) * 2 - 1); return (n - 0.42) * 34 + r ** 4 * 10 * ease(0.4, 0.6, n); } },
  { id: "spore", name: "Sporeholm", dim: 6, x: 33800, grav: 0.55, pic: "alien", ball: 1, sub: "The trees are mushrooms and the mushrooms are trampolines", guide: { name: "Dr. Fenn", job: "Studies this, somehow" },
    ground: ["#5fae8e", "#8a5fb8", "#b8e07a"], fog: "#e0b0dc", sun: ["#fff0e0", 3, [-0.45, 0.6, -0.35]], sky: "#f0c8ff", low: "#7ab890", night: 0, sees: ["pebble", 0.8],
    say: ["The big caps are springy. That isn't science, I just like it.", "Everything here is edible. Once.", "Grandmother Croak sits at the north end. She's four hundred years old and she's never been in a good mood.", "Some of the plants look at you. They're only curious."],
    shape(u, v) { const n = fbm(u * 0.011, v * 0.011, 131); return (n - 0.45) * 30 + sin(u * 0.05) * cos(v * 0.043) * 2.2 + (fbm(u * 0.06, v * 0.06, 137) - 0.5) * 1.6; } }
];
PLANETS.push(...MORE({ fbm, ease, mix, craters }), ...BIG({ fbm, peaks: (...a) => peaks(...a) }), ...WIDE({ fbm, peaks: (...a) => peaks(...a) }), crumbWorld({ fbm, peaks: (...a) => peaks(...a) }));
// Where each one is. The ones with the most built on them come first, where the numbers are smallest and the drawing's sharpest.
["port", "titan", "hush", "quar", "saur", "aerie", "iron", "first", "dune", "deep", "pebble", "cinder", "glimmer", "spore", "scrap", "sugar", "sol", "crumb"].forEach((id, i) => { const P = PLANETS.find(q => q.id === id); P.was = P.x; P.x = 5000 + i * 4200; });
// ---------- worlds nobody's named yet: they borrow a place while somebody's on them ----------
export const FAR = 10, PLOTS = 12, FAR_X = 80600, GAP = 4200, X_MAX = 129000, wildDim = d => d >= FAR && d < FAR + PLOTS; const FAR_END = FAR_X + PLOTS * GAP - GAP / 2, plots = Array(PLOTS).fill(null);
/** Puts a world in one of the far plots, and clears out whatever was there. */
export function setWorld(n, P) { const was = plots[n]; if (was) { tables.delete(was.id); wide.delete(was.id); cache.delete(was.id); } plots[n] = P ? { ...P, dim: FAR + n, x: FAR_X + n * GAP } : null; if (P?.plants) { const has = new Set(layout(plots[n]).items.map(o => o[0])); plots[n].plants = Object.fromEntries(Object.entries(P.plants).filter(([k]) => has.has(k))); } return plots[n]; }
export const worldIn = n => plots[n] ?? null;
export const byId = id => PLANETS.find(p => p.id === id) ?? plots.find(p => p?.id === id), byDim = d => (wildDim(d) ? plots[d - FAR] ?? undefined : PLANETS.find(p => p.dim === d)), planetAt = x => (x > 1000 ? (x >= FAR_X - GAP / 2 && x < FAR_END ? plots[Math.round((x - FAR_X) / GAP)] ?? null : PLANETS.find(p => abs(x - p.x) < HALF + 90) ?? null) : null);
/** Mountain ranges, with a lot of flat country between them. */
export const peaks = (u, v, s, tall = 96) => { const on = ease(0.5, 0.7, noise(u * 0.0042, v * 0.0042, s) * 0.7 + noise(u * 0.011, v * 0.011, s + 3) * 0.3); if (on <= 0) return 0; const r = 1 - abs(noise(u * 0.009, v * 0.009, s + 5) * 1.3 + noise(u * 0.024, v * 0.024, s + 6) * 0.7 - 1); return on * (r ** 2.4 * tall + noise(u * 0.05, v * 0.05, s + 8) * 9 + noise(u * 0.11, v * 0.11, s + 9) * 3); };
/** The land before anybody's flattened a spot to park on. far: how much taller the mountains get, out past where you can walk. */
export const raw = (P, u, v, far = 1) => LEVEL + P.shape(u, v) + (P.wild || P.own ? 0 : peaks(u, v, P.dim * 71) * ease((P.core ?? CORE) + 24, (P.core ?? CORE) + 130, hypot(u, v))) + (far > 1 ? peaks(u, v, (P.dim ?? 1) * 37 + 5, 60) * (far - 1) * 1.6 : 0);
/** How high the lawn of a home sits. */
const lots_ = new Map(); export const lotY = (P, a, b) => { const k = `${P.id}|${a}|${b}`; if (!lots_.has(k)) lots_.set(k, Math.round(max(raw(P, a, b), (P.sea ?? P.ice ?? P.lava ?? 0) + 2.2) * 2) / 2); return lots_.get(k); };
/** How high one corner of the grid is. Each is worked out the first time it's asked for. */
const corner = (P, k) => {
  const { R, step: STEP, n: N } = sizeOf(P), i = k % N, j = (k - i) / N, u = i * STEP - R, v = j * STEP - R, d = hypot(u, v); let y = raw(P, u, v); for (const [[a, b], flat, out, lift] of P.den ? [[shipAt(P), P.id === "deep" ? 15 : 20, 40, P.lift ?? 1]] : [[SHIP, 13, 30, 1], [DEN, 23, 42, 0]]) { const q = hypot(u - a, v - b); if (q < out) y = mix(y, LEVEL + lift, ease(out, flat, q)); }
    for (const [a, b] of LOTS[P.id] ?? []) { const q = max(abs(u - a), abs(v - b)); if (q < 26) y = mix(y, lotY(P, a, b), ease(26, 13.5, q)); }
    if (P.sea) y = mix(y, (P.floor ?? P.sea - 15) - fbm(u * 0.02, v * 0.02, 7) * 5, ease(R - 150, R - 46, d)); return max(y, 20);
};
const tables = new Map(), wide = new Map();
// ----- the open country round the outside -----
/** The land there before it's joined up with itself. */
const open_ = (P, u, v) => { const { R } = sizeOf(P), d = hypot(u, v), q = max(abs(u), abs(v)), w = ease(R, R + 320, q); let y = w < 1 ? raw(P, u, v) : 0; if (w > 0) y = mix(y, 44 + (raw(P, u * 0.4 + 900, v * 0.4, 1.7) - 44) * (1.5 + ease(900, 2400, d) * 0.9), w); if (P.deepOut) return w > 0 ? mix(max(y, 21), 24 + fbm(u * 0.0035 + 40, v * 0.0035, 7) * 62 + fbm(u * 0.02, v * 0.02, 9) * 9, w) : y; if (P.sea && d > R * 0.8) y = P.sea - 16 + max(0, y - P.sea) * ease(R + 200, R + 700, d) * 0.9; return y; };
/** The same land with both seams blended, so there's no edge to it. */
const joined = (P, u, v) => { const a = ease(HALF - 400, HALF, abs(u)) / 2, b = ease(HALF - 400, HALF, abs(v)) / 2, U = u - Math.sign(u) * ROUND, V = v - Math.sign(v) * ROUND, row = v_ => (a ? mix(open_(P, u, v_), open_(P, U, v_), a) : open_(P, u, v_)); return b ? mix(row(v), row(V), b) : row(v); };
/** The places worth flying out to: [across, up, how high, which]. The ground's been leveled round each so there's somewhere to put a ship down. */
export const spots = P => P.spots_ ??= (() => { const r = rng((P.seed ?? P.dim * 7919) * 13 + 77), out = [], { R } = sizeOf(P), wet = P.deepOut ? 20 : /* on Leviathan everything worth finding is on the seabed */ P.sea ? P.sea + 2.5 : P.lava ? P.lava + 3 : 26; for (let i = 0; i < 14; i++) for (let t = 0; t < 60; t++) { const u = (r() - 0.5) * 3700, v = (r() - 0.5) * 3700; if (max(abs(u), abs(v)) < R + 90 || out.some(q => hypot(q[0] - u, q[1] - v) < 420 - t * 4)) continue; const y = joined(P, u, v); if (y < wet) continue; out.push([Math.round(u), Math.round(v), y, out.length]); break; } return out; })();
/** Where something's been built: [across, up, how high, whether it's in the middle]. Most are out in the open country, on ground that's been leveled for them; a few fill in the middle of the planets that hadn't much there. */
const BUSY = new Set(["hush", "port", "quar", "titan", "deep", "aerie", "iron", "first", "crumb", "sugar", "scrap"]), LEVEL_R = 34, BLEND = 62;
export const places = P => P.places_ ??= (() => {
  const r = rng((P.seed ?? P.dim * 6007) * 17 + 5), out = [], { R, edge } = sizeOf(P), wet = P.sea ? P.sea + 2 : P.lava ? P.lava + 2.6 : 24, S = spots(P), clear = (u, v, gap) => out.every(q => hypot(q[0] - u, q[1] - v) > gap);
  if (!P.wild && !BUSY.has(P.id)) { const [a, b] = shipAt(P), [c, d] = denAt(P); for (let i = 0; i < 9; i++) for (let t = 0; t < 50; t++) { const w = r() * TAU, e = 165 + r() * (edge - 205), u = sin(w) * e, v = cos(w) * e; if (hypot(u - a, v - b) < 80 || hypot(u - c, v - d) < 85 || !clear(u, v, 135) || P.clear_?.(u, v)) continue; let lo = 1e9, hi = -1e9; for (let k = 0; k < 9; k++) { const y = planetHeight(P.x + u + (k ? sin(k * 0.785) * 24 : 0), v + (k ? cos(k * 0.785) * 24 : 0)); lo = Math.min(lo, y); hi = max(hi, y); } if (lo < wet || hi - lo > 4.5 + t * 0.08) continue; out.push([Math.round(u), Math.round(v), (lo + hi) / 2, 1]); break; } }
  if (P.cake) return out; // it's all cake there, and it wouldn't be fair to put something down that isn't
  for (let i = 0; i < (P.wild ? 26 : 36); i++) for (let t = 0; t < 50; t++) { const u = (r() - 0.5) * 3800, v = (r() - 0.5) * 3800; if (max(abs(u), abs(v)) < R + 80 || S.some(q => hypot(q[0] - u, q[1] - v) < 125) || !clear(u, v, 330 - t * 3)) continue; const y = joined(P, u, v); if (y < wet && P.id !== "deep") continue; out.push([Math.round(u), Math.round(v), max(y, 21), 0]); break; } return out;
})();
const outer = (P, i, j) => { const { R } = sizeOf(P), u = i * FINE - HALF, v = j * FINE - HALF; if (abs(u) <= R && abs(v) <= R) return planetHeight(P.x + u, v); let y = joined(P, u, v); for (const s of spots(P)) { const d = hypot(s[0] - u, s[1] - v); if (d < 48) y = mix(y, s[2], ease(48, 24, d)); } for (const s of places(P)) { if (s[3] || abs(s[0] - u) > BLEND || abs(s[1] - v) > BLEND) continue; const d = hypot(s[0] - u, s[1] - v); if (d < BLEND) y = mix(y, s[2], ease(BLEND, LEVEL_R, d)); } return max(y, 20); }, NN = ROUND / FINE;
/** One corner of the big grid, counted from the bottom left. It goes round and round. */
export const wideAt = (P, i, j) => { let H = wide.get(P.id); if (!H) wide.set(P.id, H = new Float32Array(NN * NN)); i = ((i % NN) + NN) % NN; j = ((j % NN) + NN) % NN; const k = j * NN + i; return H[k] || (H[k] = outer(P, i, j)); };
/** Everything used to sit closer together. Turns a spot saved back then into where the same bit of ground is now, or null if it was on a world that only borrowed its place. */
export const carried = x => { if (!(x > 1000 && x < 53300)) return x; const P = PLANETS.find(p => abs(x - p.was) < sizeOf(p).R + 60); return P ? x - P.was + P.x : null; };
/** All of it at once, for the graphics card. */
export const wideTable = P => { wideAt(P, 0, 0); return wide.get(P.id); };
/** Brings a spot that's gone over the seam back in on the other side. */
export const around_ = v => (v >= HALF ? v - ROUND : v < -HALF ? v + ROUND : v);
export const seam = (x, z) => { const P = planetAt(x); return P ? [P.x + around_(x - P.x), around_(z)] : [x, z]; };
/** The short way from one spot to another, over the seam if that's quicker. */
export const shortWay = (P, dx, dz) => (P ? [around_(dx), around_(dz)] : [dx, dz]);
/** The height of the ground on a planet: the same two triangles a tile is drawn with. */
export function planetHeight(x, z) {
  const P = planetAt(x); if (!P) return -20; { const { R } = sizeOf(P), u = x - P.x; if (abs(u) > R || abs(z) > R) { const a = (u + HALF) / FINE, b = (z + HALF) / FINE, i = floor(a), j = floor(b), f = a - i, g = b - j, p = wideAt(P, i + 1, j), q = wideAt(P, i, j + 1); if (f + g <= 1) { const o = wideAt(P, i, j); return o + (p - o) * f + (q - o) * g; } const o = wideAt(P, i + 1, j + 1); return o + (q - o) * (1 - f) + (p - o) * (1 - g); } }
  let H = tables.get(P.id); if (!H) tables.set(P.id, H = new Float32Array(sizeOf(P).n ** 2)); /* nothing is ever as low as 0, so 0 means not yet */ const { R, step: STEP, n: N } = sizeOf(P), u = min(N - 1.001, max(0, (x - P.x + R) / STEP)), v = min(N - 1.001, max(0, (z + R) / STEP)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
  const p = H[k + 1] || (H[k + 1] = corner(P, k + 1)), q = H[k + N] || (H[k + N] = corner(P, k + N)); if (a + b <= 1) { const o = H[k] || (H[k] = corner(P, k)); return o + (p - o) * a + (q - o) * b; }
  const o = H[k + N + 1] || (H[k + N + 1] = corner(P, k + N + 1)); return o + (q - o) * (1 - a) + (p - o) * (1 - b);
}
export const heavy = x => planetAt(x)?.grav ?? 1, molten = (x, y, z) => { const P = planetAt(x); return Boolean(P?.lava) && y < P.lava + 0.35 && planetHeight(x, z) < P.lava; };
/** Keeps somebody on the planet: the hills round the edge are as far as it goes. */
export const fence = (x, z) => { const P = planetAt(x); if (!P) return [x, z]; const u = x - P.x, d = hypot(u, z), E = sizeOf(P).edge; return d > E ? [P.x + u / d * E, z / d * E] : [x, z]; };
/** Where your own ship sits: beside the rocket, or on the landing spot where there isn't one. */
export const BERTH = { x: -117, y: 10.75, z: 90 }, berth = P => { if (!P) return [BERTH.x, BERTH.y, BERTH.z]; const [x, y, z] = shipSpot(P); return P.wild ? [x, y, z] : [x - 13, planetHeight(x - 13, z + 3), z + 3]; };
/** The three plots round a landing spot where somebody can put up an outpost: [x, z, which way it faces]. */
export const postSpot = (P, n) => { const [u, v] = [[-19, 104], [19, 104], [0, 134]][n], x = P.x + u; return [x, Math.max(planetHeight(x, v), planetHeight(x + 3, v), planetHeight(x - 3, v), planetHeight(x, v + 3), planetHeight(x, v - 3), P.sea ?? 0) + 0.12, v, Math.atan2(-u, 112 - v)]; };
export const shipSpot = P => { const [u, v] = shipAt(P); return [P.x + u, planetHeight(P.x + u, v), v]; }, landing = P => { const [x, y, z] = shipSpot(P); return [x, y + 0.3, z - 8]; }, denOf = P => [P.x + denAt(P)[0], denAt(P)[1]];

// ---------- what grows and lies about there: [kind, x, y, z, size, turn] ----------
/** kind: how many, how big (from, to), how much room it wants, what stops you (how wide, how tall, or nothing), and how steep it'll stand. */
export const FLORA = {
  pebble: { boulder: [90, 0.8, 4.2, 5, 0.85, 1.2, 1], spire: [40, 1.1, 3.4, 9, 0.7, 5, 0.8], moonlily: [220, 0.7, 1.5, 3, 0, 0, 0.7], hoodoo: [18, 1, 2.2, 14, 1.3, 6, 0.5] },
  cinder: { columns: [54, 0.9, 2.6, 9, 1.6, 3.6, 0.8], emberthorn: [190, 0.9, 2.3, 4, 0.22, 2, 0.8], nest: [16, 1, 1.7, 13, 1.5, 1.1, 0.5], hoard: [9, 0.8, 1.5, 15, 1.1, 1.2, 0.45], podplant: [260, 0.7, 1.5, 3, 0, 0, 0.7], ribs: [18, 1, 2.6, 22, 0, 0, 0.35], boulder: [36, 0.7, 2, 6, 0.85, 1.2, 1] },
  glimmer: { cluster: [80, 0.8, 3.4, 9, 1.1, 3.4, 0.9], shard: [180, 0.7, 1.8, 4, 0.3, 1.6, 1], frostfern: [300, 0.7, 1.6, 2.6, 0, 0, 0.8], archway: [12, 1, 2.1, 22, 0, 0, 0.4], lantern: [130, 0.8, 1.5, 5, 0.12, 2, 0.6] },
  spore: { bigcap: [74, 0.8, 2.6, 9, 0.55, 5, 0.6], puffball: [140, 0.6, 1.6, 4, 0, 0, 0.8], tendril: [200, 0.8, 1.7, 3.4, 0, 0, 0.8], peeper: [90, 0.8, 1.5, 5, 0.15, 2, 0.6], fancoral: [170, 0.7, 1.6, 4, 0, 0, 0.8] }, ...MORE_FLORA
};
/** Is there something standing here that somebody put there? w: how much room is wanted round it. */
const built = (P, u, v, w) => { const B = P.built_ ??= [...site(P.id).L.map(([m, a, b, , , , s = 1]) => [a, b, /^(md_|house|townhall|cs_|wc_ship|gy_crypt|warehouse|ferris|stage|crane)/.test(m) ? 7 : /^fd_/.test(m) ? s * 0.24 : /^(wc|cn|cr)_/.test(m) ? 3.4 : 2]), ...site(P.id).P.map(q => [q[1], q[2], /^room/.test(q[0]) ? 8 : 1.6]), ...(P.id === "hush" ? [[215, 110, 34]] : [])]; for (const q of B) if (abs(q[0] - u) < q[2] + w && abs(q[1] - v) < q[2] + w) return true; return false; };
const cache = new Map(), slopeAt = (x, z) => hypot(planetHeight(x + 1.5, z) - planetHeight(x - 1.5, z), planetHeight(x, z + 1.5) - planetHeight(x, z - 1.5)) / 3;
/** Everything on one planet, worked out once and the same for everybody. */
/** The table of what grows somewhere. */
export const FLORA_ = P => P.flora ?? FLORA[P.id] ?? {};
export function layout(P) {
  if (cache.has(P.id)) return cache.get(P.id); const r = rng(P.wild ? P.seed * 31 + 5 : P.dim * 9973), floor_ = P.lava ? P.lava + 1.2 : P.ice ? P.ice + 0.3 : P.sea ? P.sea + 0.25 : 0, G = sizeOf(P).edge / CORE, SHIP = shipAt(P), DEN = denAt(P), bits_ = [], cell = 16, near = (used, x, z, gap) => { if (!used.grid) return used.some(q => hypot(q[1] - x, q[3] - z) < gap); const n = Math.ceil(gap / cell), a = floor(x / cell), b = floor(z / cell); for (let i = a - n; i <= a + n; i++) for (let j = b - n; j <= b + n; j++) for (const q of used.grid.get(i * 99991 + j) ?? []) if (hypot(q[1] - x, q[3] - z) < gap) return true; return false; }, tuck = (used, q) => { const k = floor(q[1] / cell) * 99991 + floor(q[3] / cell); (used.grid.get(k) ?? used.grid.set(k, []).get(k)).push(q); }, spot = (gap, steep, used, far = 150, wide = G, bit = null) => { far *= wide; for (let t = 0; t < 60; t++) { const a = r() * TAU, d = sqrt(r()) * far; let u = sin(a) * d, v = cos(a) * d; if (bit) [u, v] = bit(u, v); const x = P.x + u, y = planetHeight(x, v); if (y < (bit ? 0 : floor_) || LOTS[P.id]?.some(q => abs(u - q[0]) < 14 && abs(v - q[1]) < 14) || !P.wild && (P.dim > 6 && built(P, u, v, used === bits_ ? (P.id === "quar" ? 8 : P.id === "scrap" ? 5 : 3) : 1.2) || !bit && P.clear_?.(u, v)) || hypot(u - SHIP[0], v - SHIP[1]) < (P.wild ? 27 : 17) || hypot(u - DEN[0], v - DEN[1]) < 27 || slopeAt(x, v) > steep || near(used, x, v, gap)) continue; return [x, y, v]; } return null; };
  const items = [], big = []; big.grid = new Map(); const bits = bits_; for (let i = 0; i < (P.wild ? 0 : 12); i++) { const s = spot(34 - i, 0.55, bits, 145, P.own ? G * 0.95 : min(G, 1.5), P.bit_ ?? null); if (s) bits.push([i, ...s]); } const ore = []; for (let i = 0; i < 16 * G; i++) { const s = spot(9, 0.6, [...ore, ...bits], 145); if (s) ore.push([0, ...s]); } const chests = []; for (let i = 0; i < (P.wild ? 0 : 3); i++) { const s = spot(70 - i * 10, 0.3, [...chests, ...bits], 140, min(G, 1.8)); if (s) chests.push([0, ...s]); }
  const vents = []; if (P.id === "cinder") for (let i = 0; i < 9; i++) { const s = spot(30, 0.35, [...vents, ...bits, ...ore, ...chests], 135, 1); if (s) vents.push([i, ...s]); } const grow = () => { for (const q of [...bits, ...ore, ...chests, ...vents]) tuck(big, q); const many = min(5, max(1, G * G * 0.75));
  for (const [k, [n, a, b, gap, wide, tall, steep]] of Object.entries(P.flora ?? FLORA[P.id])) for (let i = 0; i < n * (k === "crag" || gap > 19 ? min(many, 2.4) : many); i++) { const s = mix(a, b, r() ** 1.6), w = Math.max(gap * s * 0.55, 2.2), at = spot(w, steep, big, 168); if (!at) continue; const o = [k, at[0], at[1], at[2], s, r() * TAU]; items.push(o); if (wide) tuck(big, [0, at[0], at[1], at[2]]); }
  return items; };
  let grown = null; const L = { /* the plants and rocks take a moment, so they wait until somebody goes there */ get items() { if (!grown) { grown = grow(); /* nothing grows through a building */ const B = places(P).filter(q => q[3]); if (B.length) for (const o of grown) if (B.some(q => hypot(o[1] - P.x - q[0], o[3] - q[1]) < 30)) o.off = true; if (!P.wild) grown.forEach((o, i) => { if (cleared.has(`${P.id}:${i}`)) o.off = true; }); } return grown; }, bits, vents, ore: ore.map(q => q.slice(1)), chests: chests.map(q => q.slice(1)) }; cache.set(P.id, L); return L;
}
/** The springy tops: [x, y, z, how wide]. */
export const caps = P => (P.id === "spore" || P.flora?.bigcap ? layout(P).items.filter(o => o[0] === "bigcap").map(o => [o[1], o[2] + 5.05 * o[4], o[3], 2.5 * o[4]]) : []);
/** What staff have cleared off a planet: "planet:number", the same numbers the plants and rocks are laid out in. */
export const cleared = new Set(), wallOf = new Map(); let turn_ = 0; export const clearing = () => turn_;
export function clearOff(id, i, on) { const k = `${id}:${i}`; on ? cleared.add(k) : cleared.delete(k); const P = PLANETS.find(p => p.id === id), o = P && cache.has(id) ? layout(P).items[i] : null; if (o) o.off = on || places(P).some(q => q[3] && hypot(o[1] - P.x - q[0], o[3] - q[1]) < 30); turn_++; return wallOf.get(k) ?? null; }
/** Where the billboards stand: two by the pad and two on the way into the middle, on level ground, turned to face whoever's just landed. [x, y, z, which way] */
export const adSpots = P => { if (P.ads_) return P.ads_; const L = [], [sx, , sz] = P.wild ? berth(P) : shipSpot(P), cx = sx - P.x, wet = (P.sea ?? P.ice ?? P.lava ?? -99) + 0.6, in_ = hypot(cx, sz) || 1, far = P.wild ? [[0.75, 24], [-0.75, 24]] : [[0.62, 25], [-0.62, 25], [0.3, 62], [-0.34, 88]], home = atan2(-cx, -sz);
  for (const [turn, d] of far) { let best = null, bs = 1e9; for (let i = 0; i < 60; i++) { const a = home + turn + (i % 2 ? 1 : -1) * floor(i / 2) * 0.09, e = d + (i % 5) * 1.6, u = cx + sin(a) * e, v = sz + cos(a) * e, x = P.x + u, y = planetHeight(x, v); if (y < wet || L.some(q => hypot(q[0] - x, q[2] - v) < 16) || built(P, u, v, 5) || (LOTS[P.id] ?? []).some(([p, q]) => max(abs(p - u), abs(q - v)) < 20) || P.keep_?.(u, v)) continue; let lo = y, hi = y; for (let k = 0; k < 6; k++) { const h = planetHeight(x + sin(k) * 3, v + cos(k) * 3); lo = min(lo, h); hi = max(hi, h); } const s = (hi - lo) * 2 + i * 0.03; if (s < bs) { bs = s; best = [x, lo + 0.1, v, atan2(x - sx, v - sz)]; } } if (best && bs < 7) L.push(best); } void in_; P.ads_ = L; return L; };
/** What stops you there, for whoever keeps the walls. */
export function solids(P, add) {
  for (const [x, y, z, a] of adSpots(P)) { for (const s of [-2.4, 2.4]) add({ t: 0, x0: x + cos(a) * s - 0.3, x1: x + cos(a) * s + 0.3, z0: z - sin(a) * s - 0.3, z1: z - sin(a) * s + 0.3, y0: y - 1, y1: y + 4.4 }); }
  layout(P).items.forEach(([k, x, y, z, s], i) => { const [, , , , wide, tall] = (P.flora ?? FLORA[P.id])[k]; if (!wide) return; const key = `${P.id}:${i}`; if (cleared.has(key) || layout(P).items[i].off) return; const w = wide * s * 0.82, o = { t: 0, x0: x - w, x1: x + w, z0: z - w, z1: z + w, y0: y - 1, y1: y + tall * s }; add(o); if (!P.wild) wallOf.set(key, o); });
  for (const [x, y, z, w] of caps(P)) add({ t: 0, x0: x - w * 0.72, x1: x + w * 0.72, z0: z - w * 0.72, z1: z + w * 0.72, y0: y - 0.7, y1: y }); const [a, b, c] = shipSpot(P), k = 1.1; if (!P.wild) add({ t: 0, x0: a - k, x1: a + k, z0: c - k, z1: c + k, y0: b, y1: b + 12 }); add({ t: 0, x0: a - 4.4, x1: a + 4.4, z0: c - 4.4, z1: c + 4.4, y0: b - 1, y1: b + 0.22 });
}
/** Pay for each thing you bring back, and for finding all twelve. */
/** More than one of them. */
export const bitsOf = id => BITS[id].replace(/tooth$/, "teeth").replace(/([^h])$/, (_, c) => BITS[id].endsWith("tooth") ? c : `${c}s`);
export const PAY = { bit: 15, all: 250 }, BITS = { pebble: "Moon pearl", cinder: "Dragon egg", glimmer: "Singing shard", spore: "Glow spore", ...MORE_BITS };
/** Who lives there: [monster, how many, x, z, y, how far they roam], the way the island's dens are written. */
export const PLANET_DENS = PLANETS.flatMap(P => { const [dx, dz] = denOf(P), at = (k, n, u, v, r) => [P.dim, [k, n, P.x + u, v, null, r]]; if (MORE_DENS[P.id]) return MORE_DENS[P.id].map(q => at(...q)); return { pebble: [at("moonmite", 5, -70, 20, 34), at("moonmite", 4, 80, -30, 34), at("wisp", 3, 40, 40, 30), at("wisp", 2, -60, -60, 26)], cinder: [at("whelp", 5, 60, 30, 34), at("whelp", 5, -30, 60, 28), at("drake", 1, 88, -40, 26), at("drake", 1, -96, 60, 24), at("ashwing", 1, -62, -58, 24), at("magma", 4, 30, -20, 34), at("cinderhound", 4, -20, -10, 44)], glimmer: [at("frost", 5, 60, 30, 34), at("frost", 4, -70, 10, 34), at("weaver", 3, -40, -50, 28), at("flitter", 3, 70, -50, 34)], spore: [at("hopper", 5, 60, 30, 34), at("buzzwing", 5, -60, 20, 36), at("hisser", 3, 50, -60, 30), at("slime", 5, -20, 50, 34), at("capfather", 1, -210, 130, 40), at("capfather", 1, 240, -160, 40)] }[P.id].concat([[P.dim, [{ pebble: "grumbol", cinder: "redspire", glimmer: "widow", spore: "croak" }[P.id], 1, dx, dz, null, P.id === "cinder" ? 48 : 14]]]); });
for (const [k, q] of Object.entries(FIENDS)) for (const [id, L] of Object.entries(q.at)) { const P = PLANETS.find(p => p.id === id); for (const [n, u, v, r] of L) PLANET_DENS.push([P.dim, [k, n, P.x + u, v, null, r]]); }
{ const P = PLANETS.find(p => p.id === "deep"); for (const [k, n, u, v, r] of DROWNED_DENS) PLANET_DENS.push([P.dim, [k, n, P.x + u, v, null, r]]); }
