// Quarantine: a city that was sealed off with everybody still in it. Where things stand, and what comes for you.
// Shared by the server and the browser. Spots are counted from the middle of the planet, east then south.
const { min, max, sin, cos, hypot, abs, floor, PI } = Math, TAU = PI * 2; const mixer = seed => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
/** The wire: a ring of concrete and fence round the landing spot. Nothing dead gets inside it. */
export const WIRE = { dim: 41, x: 38600, u: 0, v: 236, r: 27 };
export const inWire = (x, z, r = WIRE.r) => hypot(x - WIRE.x - WIRE.u, z - WIRE.v) < r;
/** The nearest spot just outside it. */
export const pastWire = (x, z, r = WIRE.r + 0.8) => { const a = Math.atan2(x - WIRE.x - WIRE.u, z - WIRE.v); return [WIRE.x + WIRE.u + sin(a) * r, WIRE.v + cos(a) * r]; };
const B = 42, CITY = [0, 8], HALF = 2.5 * B + 6, ROADS = [[0, 212, 0, 110], [-100, 8, -176, 96], [100, 8, 172, 92], [0, -96, 0, -190], [-100, -34, -170, -120], [100, -34, 168, -124]];
const toRoad = (u, v) => { let b = 1e9; for (const [a, c, d, e] of ROADS) { const l = (d - a) ** 2 + (e - c) ** 2, t = max(0, min(1, ((u - a) * (d - a) + (v - c) * (e - c)) / l)); b = min(b, hypot(a + (d - a) * t - u, c + (e - c) * t - v)); } return b; };
/** How far into a block you are: 0 in the middle of the street. */
const street = (u, v) => { const a = abs(((u - CITY[0] + B / 2) % B + B) % B - B / 2), b = abs(((v - CITY[1] + B / 2) % B + B) % B - B / 2); return min(B / 2 - a, B / 2 - b); }, inCity = (u, v) => abs(u - CITY[0]) < HALF && abs(v - CITY[1]) < HALF;
export const FUEL = [-182, 104], NEST = [0, -222], CAMP = [176, -132], SUBURB = [178, 98], WOODS = [-176, -128];

/** Everything that's been put up there, as [model, east, south, turn, lift, size]. */
export function quar() {
  const r = mixer(2828), P = [], add = (...q) => P.push(q), car = (u, v, t) => add("car", u, v, t, -0.02, 0.96 + r() * 0.1);
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    const x = CITY[0] + i * B, z = CITY[1] + j * B, q = PI / 2; if (!i && !j) { for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; if (k % 5) add("barrier", x + cos(a) * 9, z + sin(a) * 9, -a + q); } car(x - 4, z + 2, 0.7); car(x + 4, z - 3, 2.4); add("junk", x, z, 0.4); continue; }
    const n = (i * 7 + j * 3 + 40) % 6, side = (i + j) & 1 ? 0 : q;
    if (n === 0) { add("block", x - 6, z, 0); add("shop", x + 8.6, z + 7, -q); add("dumpster", x + 5, z - 4, 1.4); add("junk", x + 9, z - 6, r() * 6); }
    else if (n === 1) { add("flats", x - 7.4, z - 7.4, 0); add("flats", x + 7.4, z + 7.4, PI); add("shop", x + 8, z - 7.4, -q); add("dumpster", x - 6, z + 8, r() * 6); }
    else if (n === 2) { add("ruin", x, z - 3, side, -0.1); add("junk", x - 8, z + 10, r() * 6); add("junk", x + 6, z + 11, r() * 6); }
    else if (n === 3) { add("shop", x - 7.6, z - 7.6, q); add("shop", x + 7.6, z - 7.6, 0); add("block", x, z + 7, q); }
    else if (n === 4) { add("block", x + 5, z - 1, 0); add("flats", x - 8.4, z + 6, q); add("dumpster", x - 6, z - 8, 0.2); }
    else { add("shop", x - 7.4, z + 7.4, PI); add("flats", x + 7.4, z - 7, 0); add("ruin", x - 2, z - 9, 0, -0.1, 0.72); }
  }
  // what's left in the streets
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = CITY[0] + (i - 0.5) * B, z = CITY[1] + (j - 0.5) * B; if (abs(i) < 3 && r() < 0.72) car(x + (r() - 0.5) * 6, z + 8 + r() * 20, (r() - 0.5) * 0.9 + (r() < 0.5 ? 0 : PI) + PI / 2); if (abs(j) < 3 && r() < 0.6) car(x + 8 + r() * 20, z + (r() - 0.5) * 6, (r() - 0.5) * 0.9 + (r() < 0.5 ? 0 : PI)); if (r() < 0.3) for (let k = -1; k <= 1; k++) add("barrier", x + 14 + (k ? 0 : 0.4), z + k * 3.6, PI / 2 + (r() - 0.5) * 0.2); if (r() < 0.35) add("dumpster", x + 7, z + 12 + r() * 8, r() * 6); if (r() < 0.24) add("junk", x + (r() - 0.5) * 14, z + 6, r() * 6); }
  // the wire, with a gate on the city side
  for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, d = abs(Math.atan2(sin(a - PI), cos(a - PI))); if (d < 0.17) continue; add("barrier", WIRE.u + sin(a) * WIRE.r, WIRE.v + cos(a) * WIRE.r, a); }
  add("dumpster", 14, 250, 0.4); add("junk", -15, 247, 1); car(-11, 226, 0.4); add("shack", 15, 228, -0.7, -0.05, 0.8);
  // the last place that sold fuel, a street of empty houses, the camp that didn't hold, the woods and the nest
  add("fuel", ...FUEL, 0.6, -0.25); car(FUEL[0] + 26, FUEL[1] - 20, 1); car(FUEL[0] + 31, FUEL[1] - 13, 1.2);
  for (let i = 0; i < 9; i++) { const a = i % 3, b = floor(i / 3); add("shack", SUBURB[0] - 26 + a * 25 + r() * 4, SUBURB[1] - 24 + b * 25 + r() * 4, floor(r() * 4) * PI / 2 + (r() - 0.5) * 0.3, -0.1, 0.95 + r() * 0.25); if (i % 2) car(SUBURB[0] - 14 + a * 25, SUBURB[1] - 14 + b * 24, r() * 6); }
  for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; if (i % 6 === 2) continue; add("barrier", CAMP[0] + cos(a) * 25, CAMP[1] + sin(a) * 25, -a + PI / 2 + (r() - 0.5) * 0.12, i % 5 ? 0 : -0.7); } add("ruin", CAMP[0], CAMP[1], 0.8, -0.1, 0.8); for (let i = 0; i < 6; i++) add(["bed", "wheels", "junk"][i % 3], CAMP[0] + (r() - 0.5) * 34, CAMP[1] + 12 + r() * 6, r() * 6);
  for (let i = 0; i < 60; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 62, x = WOODS[0] + cos(a) * d, z = WOODS[1] + sin(a) * d; add(i % 5 ? "tree" : "snag", x, z, r() * 6, -0.15, i % 5 ? 0.8 + r() * 0.7 : 0.7 + r() * 0.6); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; add(i % 3 ? "snag" : "bones", NEST[0] + cos(a) * 31, NEST[1] + sin(a) * 31, a, -0.1, i % 3 ? 0.9 : 1.6); }
  for (let i = 0; i < 80; i++) { const a = r() * TAU, d = 130 + r() * 122, x = cos(a) * d, z = sin(a) * d; if (inCity(x, z) || toRoad(x, z) < 8 || hypot(x, z - 236) < 34 || hypot(x, z + 222) < 36 || [FUEL, CAMP, SUBURB].some(q => hypot(x - q[0], z - q[1]) < 44)) continue; add(i % 4 ? "tree" : i % 8 ? "snag" : "junk", x, z, r() * 6, -0.1, 0.8 + r() * 0.6); }
  return { L: [], P };
}
const FLAT = [[WIRE.u, WIRE.v, 34, 1], [...FUEL, 36, 0.5], [...SUBURB, 46, 1.5], [...CAMP, 32, 1], [...NEST, 30, -3]];
/** What the place is like, for planets.js. */
export const quarWorld = ({ fbm, ease, mix }) => ({ id: "quar", name: "Quarantine", dim: 41, x: 38600, R: 560, EDGE: 520, step: 4, core: 290, ship: [0, 236], den: NEST, grav: 0.95, pic: "moor", ball: 4, sub: "They sealed it off with everybody inside", radius: 138, clouds: 0.5, biome: "dunes", guide: { name: "Sergeant Holt", job: "Last one holding the wire" },
  ground: ["#5a5a42", "#3a3a30", "#77705a"], fog: "#6a6a56", sun: ["#ffe2b0", 2.9, [-0.5, 0.52, 0.42]], sky: "#c0b898", low: "#6a6450", night: 0.1, sees: ["hush", 0.7],
  say: ["Nothing dead gets past the wire. That's the good news. The bad news is everything out there.", "They come in waves. You'll hear the siren. Hold out till it stops and I'll put you on the board.", "Supply drops land in the open. So does everything that hears them land.", "If you hear somebody on the radio, go. We used to be a lot more than one.", "Don't hug the red ones in the ground. They pop.", "Patient Zero's up at the crater. Everybody who went to have a look is walking around down here now."],
  shape(u, v) { let y = (fbm(u * 0.01, v * 0.01, 414) - 0.45) * 22 + (fbm(u * 0.05, v * 0.05, 419) - 0.5) * 1.4; const e = max(abs(u - CITY[0]), abs(v - CITY[1])); y = mix(y, 0.4, ease(HALF + 34, HALF + 4, e)); for (const [a, b, w, h] of FLAT) y = mix(y, h, ease(w + 26, w, hypot(u - a, v - b))); const q = toRoad(u, v); return q < 15 ? mix(y, y * 0.4, ease(15, 5, q) * 0.7) : y; },
  paint(u, v) { if (inCity(u, v)) { const s = street(u, v); return s < 5.6 ? [s < 0.16 && ((u + v) % 5 + 5) % 5 < 2.6 ? "#8a8468" : "#2c2c2e", 0.94] : s < 7.4 ? ["#6a6862", 0.9] : ["#4e4c44", 0.75]; } return toRoad(u, v) < 4.6 ? ["#36342f", 0.9] : hypot(u, v - 236) < 26 ? ["#5c5a50", 0.8] : null; } });
export const QUAR_DENS = [["zed", 5, -42, 30, 40], ["zed", 5, 42, -20, 40], ["zcop", 3, 0, 90, 34], ["zold", 4, -20, -70, 38], ["zsol", 4, 176, -132, 30], ["zhaz", 3, 190, -112, 26], ["zed", 4, 178, 98, 36], ["zcrawl", 4, 170, 110, 32], ["zcrawl", 4, 60, 60, 40], ["zold", 4, -182, 104, 34], ["zcrawl", 3, -176, -128, 40], ["rotpod", 4, 0, -200, 26], ["rotpod", 3, -176, -128, 40], ["zzero", 1, 0, -222, 26]];

// ---------- what comes for you ----------
export const SIEGES = [
  { id: "horde", name: "A horde's coming", sub: "Hold out until the siren stops", len: 75 }, { id: "drop", name: "Supply drop", sub: "Get to the crate before they do", len: 75 }, { id: "fast", name: "These ones run", sub: "Get up high, or get ready", len: 55 }, { id: "radio", name: "Somebody's on the radio", sub: "Find them and hold the spot while they get out", len: 80 }, { id: "dark", name: "The power's gone", sub: "Listen for them", len: 60 }, { id: "big", name: "A big one's loose", sub: "Bring everything you've got", len: 80 }
], SIEGE_EVERY = 130, HOLD_S = 14;
export function siegeAt(now) { const s = now / 1000, i = floor(s / SIEGE_EVERY), t = s % SIEGE_EVERY, N = SIEGES[(i * 5 + floor(i / 6)) % 6], from = SIEGE_EVERY - N.len, on = t > from; return { i, n: N, on, t: on ? t - from : 0, left: on ? SIEGE_EVERY - t : 0, next: on ? 0 : from - t, k: on ? min(1, (t - from) / 3, (SIEGE_EVERY - t) / 3) : 0 }; }
/** Where a crate comes down, or where somebody's stuck. Always out in the street. */
const SPOTS = [[-21, 50], [63, 29], [-63, -13], [21, -55], [105, 40], [-105, 60], [63, -76], [-20, 112], [150, 60], [-140, 80]];
export const siegeSpot = i => SPOTS[(i * 7 + 3) % SPOTS.length];
