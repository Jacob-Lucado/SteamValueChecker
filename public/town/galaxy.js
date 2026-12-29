// The galaxy: every star, every planet round it and everything that lives there. All of it grows out of a number, so the server and the game
// agree on a place neither has ever seen before, and nothing has to be stored until somebody finds it.
import { kitStats } from "./shipkit.js";
import { LEVEL, PLANETS, fbm, planetHeight, rng } from "./planets.js";
const { min, max, sin, cos, hypot, abs, floor, round, sqrt, PI } = Math, TAU = PI * 2, mix = (a, b, k) => a + (b - a) * k, ease = (a, b, v) => { const k = min(1, max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
export const STARS = 2400, SPACE = 100; /** Out in the open around a star, the world you're in is this much more than its number. */
/** Where a system is drawn: far off to the side of the island, high enough that no sea or hill is ever near. */
export const ORIGIN = { x: -12000, y: 3000, z: 0 }, REACH = 6200;
export const isSpace = d => d >= SPACE, starOf = d => d - SPACE;

// ---------- words ----------
const A = ["Va", "Lor", "Mi", "Ren", "Tha", "Ko", "Ly", "Sel", "Dra", "Nor", "Ae", "Bri", "Cal", "Or", "Zen", "Thi", "Mar", "El", "Su", "Quo", "Ix", "Pel", "Wyn", "Tor", "Lum", "Fen", "Gal", "Hes", "Io", "Jun", "Kes", "Om", "Pho", "Rho", "Sar", "Tes", "Ul", "Ves", "Yar", "Zal"], B = ["ra", "li", "no", "ve", "mo", "ta", "ri", "sha", "lo", "den", "mi", "ro", "ke", "la", "the", "va", "ni", "so"], C = ["ris", "dor", "phe", "lon", "mar", "x", "nis", "ra", "thos", "el", "ion", "da", "vek", "lis", "rune", "o", "ara", "eth", "wyn", "tar"];
const word = (r, long = 0.5) => A[floor(r() * A.length)] + (r() < long ? B[floor(r() * B.length)] : "") + C[floor(r() * C.length)];
const cap = s => s[0].toUpperCase() + s.slice(1), pick = (r, L) => L[floor(r() * L.length)];

// ---------- stars ----------
export const KINDS = {
  red: { name: "Red dwarf", c: "#ff7a4a", core: "#ffd0a0", size: 170, w: 26 }, amber: { name: "Orange star", c: "#ffa040", core: "#ffe2b0", size: 210, w: 24 }, gold: { name: "Yellow star", c: "#ffd060", core: "#fff4d0", size: 230, w: 22 },
  white: { name: "White star", c: "#cfe0ff", core: "#ffffff", size: 240, w: 14 }, blue: { name: "Blue giant", c: "#5a9aff", core: "#dce8ff", size: 330, w: 9 }, hole: { name: "Black hole", c: "#ff9a4a", core: "#ffffff", size: 150, w: 5 }
};
const TOTAL = Object.values(KINDS).reduce((a, k) => a + k.w, 0), HOME = { x: 214, y: 6, z: -236 }, spots = [];
/** Where every star is, in light years from the middle. */
export function places() {
  if (spots.length) return spots; const r = rng(60217); spots.push(HOME); while (spots.length < STARS) { const arm = floor(r() * 4), d = sqrt(r()) * 960 + 26, g = () => (r() + r() + r() - 1.5), core = r() < 0.16, a = arm / 4 * TAU + d * 0.0058 + g() * (0.34 + 40 / d), q = core ? r() ** 0.8 * 170 : d, b = core ? r() * TAU : a; spots.push({ x: sin(b) * q + g() * 26, y: g() * (core ? 60 * (1 - q / 190) + 12 : 22), z: cos(b) * q + g() * 26 }); } return spots;
}
export const far = (a, b) => { const P = places(), p = P[a], q = P[b]; return hypot(p.x - q.x, p.y - q.y, p.z - q.z); };
/** The star right in the middle of everything. You can't get there until enough of the old rings have told you how. */
let mid = 0; export const middle = () => { if (mid) return mid; const P = places(); let best = 1, bd = 1e9; for (let i = 1; i < STARS; i++) { const d = hypot(P[i].x, P[i].y, P[i].z); if (d < bd) { bd = d; best = i; } } return mid = best; }, RINGS = 5;
const kindOf = i => { if (!i) return "gold"; if (i === middle()) return "hole"; const r = rng(i * 7919 + 13); let n = r() * TOTAL; for (const [k, K] of Object.entries(KINDS)) if ((n -= K.w) < 0) return k; return "gold"; };
export { kindOf };

// ---------- what you can carry ----------
/** What each kind of world gives up, and what it's worth on an ordinary day. */
export const GOODS = {
  sap: { name: "Honeysap", base: 4, c: "#ffc24a" }, glass: { name: "Sunglass", base: 5, c: "#ffe9a8" }, rime: { name: "Deep rime", base: 5, c: "#a8e8ff" }, slag: { name: "Star slag", base: 6, c: "#ff7a3a" }, reek: { name: "Bottled reek", base: 7, c: "#b8f04a" },
  prism: { name: "Prism salt", base: 8, c: "#d8a0ff" }, relic: { name: "Old bones", base: 6, c: "#e8dcc0" }, spore: { name: "Dream spores", base: 7, c: "#ff9af0" }, brine: { name: "Moon brine", base: 5, c: "#5ad8e8" }, hum: { name: "Humming stone", base: 12, c: "#7affc8" }
};
export const MARKETS = [["Farming", ["sap", "spore", "brine"]], ["Mining", ["slag", "relic", "glass"]], ["High tech", ["prism", "hum", "rime"]], ["Refining", ["reek", "slag", "brine"]], ["Quiet", ["relic", "rime", "sap"]]];

// ---------- worlds ----------
const F = (n, a, b, gap, wide, tall, steep) => [n, a, b, gap, wide, tall, steep];
/** grounds: [the flat, the steep, the high]. skies: [the sky, the air, the light from below]. shapes: how the land can lie. sea: how likely, and its color. */
export const BIOMES = {
  meadow: { name: "Meadow world", good: "sap", c: "#5ac86a", grounds: [["#5a9a3e", "#7a6248", "#a8c860"], ["#3f8f6a", "#5f5a6a", "#8fd8a0"], ["#b0943a", "#7a5a3a", "#e0c86a"], ["#a85a7a", "#5a4060", "#e89ab0"]], skies: [["#7ac0ff", "#c0e0f4", "#6a9a5a"], ["#ffc8a0", "#f4d8c0", "#8a8a5a"], ["#a0e8e0", "#d0f4e8", "#5a9a7a"]], shapes: ["roll", "ridge", "mesa"], sea: 0.7, seas: ["#2a8ab0", "#3aa88a", "#7a5ac0"], pics: ["none", "none", "none", "duska"], night: 0, flora: { frond: F(70, 0.9, 2.4, 8, 0.32, 5, 0.6), bulb: F(44, 0.9, 2.1, 10, 0.5, 4, 0.6), bloom: F(150, 0.7, 1.7, 4, 0, 0, 0.8), fancoral: F(110, 0.7, 1.5, 4, 0, 0, 0.8), boulder: F(40, 0.7, 2.6, 7, 0.85, 1.2, 1) }, mobs: ["slime", "hopper", "buzzwing"], fauna: 6, grav: [0.75, 1] },
  dunes: { name: "Desert world", good: "glass", c: "#e8b45a", grounds: [["#d8a860", "#a86a3a", "#f0d090"], ["#c87a4a", "#8a4030", "#f0b080"], ["#d8d0b8", "#9a8a78", "#fff4dc"]], skies: [["#ffd8a0", "#f0c890", "#b87a4a"], ["#8ac8f0", "#f0d8b0", "#b89060"], ["#ffb0a0", "#e8a080", "#8a4a40"]], shapes: ["dune", "mesa", "dune"], sea: 0, pics: ["none", "none", "duska"], night: 0, flora: { cactus: F(70, 0.8, 2.2, 8, 0.4, 3.4, 0.6), ribs: F(18, 1, 3, 20, 0, 0, 0.35), hoodoo: F(20, 1, 2.4, 14, 1.3, 6, 0.5), bloom: F(60, 0.5, 1.1, 5, 0, 0, 0.7), arch: F(9, 1, 2.6, 24, 0, 0, 0.4), boulder: F(60, 0.7, 2.6, 6, 0.85, 1.2, 1) }, mobs: ["hisser", "moonmite", "magma"], fauna: 4, grav: [0.7, 1] },
  frost: { name: "Frozen world", good: "rime", c: "#a8dcf8", grounds: [["#dcebf8", "#7f9cc0", "#ffffff"], ["#b8d8e8", "#5a7a98", "#f0fbff"]], skies: [["#a8c8f0", "#c8d8f0", "#7a90c0"], ["#c0b0f0", "#c8c0e8", "#6a6ab0"], ["#5a7ab0", "#8aa0c8", "#4a5a90"]], shapes: ["ridge", "roll", "mesa"], ice: 0.7, pics: ["none", "none", "frost", "nightb"], night: 0.15, flora: { pine: F(110, 0.9, 2.4, 6, 0.3, 5, 0.7), shard: F(110, 0.7, 1.9, 5, 0.3, 1.6, 1), frostfern: F(200, 0.7, 1.6, 3, 0, 0, 0.8), boulder: F(50, 0.8, 3.2, 7, 0.85, 1.2, 1), archway: F(7, 1, 2, 24, 0, 0, 0.4) }, mobs: ["frost", "flitter", "wisp"], fauna: 4, grav: [0.6, 1] },
  scorch: { name: "Scorched world", good: "slag", c: "#ff6a3a", grounds: [["#3d3230", "#221a1c", "#7a4a3a"], ["#4a3a4a", "#241a2a", "#8a5a6a"]], skies: [["#ff9a6a", "#6a2a20", "#8a3a28"], ["#c86a8a", "#4a1a2a", "#7a2a3a"]], shapes: ["mesa", "ridge", "crater"], lava: 1, pics: ["ember", "duskc"], night: 0.45, flora: { columns: F(60, 0.9, 2.8, 9, 1.6, 3.6, 0.8), emberthorn: F(170, 0.9, 2.3, 4, 0.22, 2, 0.8), podplant: F(160, 0.7, 1.5, 3, 0, 0, 0.7), spire: F(30, 1.1, 3, 10, 0.7, 5, 0.8) }, mobs: ["magma", "whelp", "magma"], fauna: 3, grav: [0.8, 1.05] },
  mire: { name: "Toxic world", good: "reek", c: "#a8d83a", grounds: [["#6a7a3a", "#4a4030", "#a8c04a"], ["#4a6a5a", "#3a3a4a", "#8ac07a"]], skies: [["#c8e06a", "#a0b050", "#5a6a30"], ["#8ad0a0", "#7aa888", "#3a6a5a"]], shapes: ["roll", "crater", "roll"], sea: 0.9, seas: ["#8ab81a", "#5aa84a", "#a87ac0"], pics: ["none", "none", "alien"], night: 0.1, flora: { bulb: F(60, 0.9, 2.4, 8, 0.5, 4, 0.6), tendril: F(170, 0.8, 1.9, 4, 0, 0, 0.8), peeper: F(60, 0.8, 1.6, 6, 0.15, 2, 0.6), helix: F(40, 0.9, 2.2, 9, 0.3, 4, 0.6), puffball: F(90, 0.6, 1.6, 4, 0, 0, 0.8) }, mobs: ["slime", "hisser", "weaver"], fauna: 5, grav: [0.7, 1] },
  prism: { name: "Crystal world", good: "prism", c: "#c88aff", grounds: [["#7a6a9a", "#4a3a6a", "#c0a8e8"], ["#5a7a90", "#3a4a6a", "#a0d8e0"]], skies: [["#c8a0ff", "#b090d8", "#5a4a8a"], ["#90c0ff", "#90a8d8", "#4a5a90"]], shapes: ["ridge", "crater", "mesa"], ice: 0.3, pics: ["frost", "nightc", "alien"], night: 0.25, flora: { cluster: F(90, 0.8, 3.6, 9, 1.1, 3.4, 0.9), shard: F(160, 0.7, 2, 4, 0.3, 1.6, 1), lantern: F(110, 0.8, 1.6, 5, 0.12, 2, 0.6), floater: F(26, 0.8, 2.4, 14, 0, 0, 0.8) }, mobs: ["frost", "weaver", "flitter"], fauna: 3, grav: [0.4, 0.8] },
  husk: { name: "Dead world", good: "relic", c: "#a8a4b4", grounds: [["#8d8a90", "#66626c", "#c4c0c8"], ["#8a7464", "#5a4a44", "#c0a890"], ["#5a6070", "#3a3e4c", "#9aa0b0"]], skies: [["#4a4a80", "#14122a", "#3a3650"], ["#604040", "#1c1216", "#4a3030"]], shapes: ["crater", "crater", "ridge"], sea: 0, pics: ["nighta", "nightb", "nightc"], night: 0.4, bare: true, flora: { boulder: F(100, 0.8, 4.2, 5, 0.85, 1.2, 1), spire: F(40, 1.1, 3.6, 9, 0.7, 5, 0.8), hoodoo: F(16, 1, 2.2, 14, 1.3, 6, 0.5), ribs: F(10, 1, 3.4, 26, 0, 0, 0.35), ringstone: F(7, 1, 2.4, 28, 0, 0, 0.4) }, mobs: ["moonmite", "wisp", "moonmite"], fauna: 1, grav: [0.2, 0.45] },
  myco: { name: "Fungal world", good: "spore", c: "#f08ad8", grounds: [["#5fae8e", "#8a5fb8", "#b8e07a"], ["#a8688a", "#5a4a8a", "#f0b0a0"]], skies: [["#f0c8ff", "#e0b0dc", "#7ab890"], ["#ffd0b8", "#e8b8b0", "#8a7a90"]], shapes: ["roll", "mesa", "roll"], sea: 0.4, seas: ["#c86ab0", "#5ab8a0"], pics: ["none", "alien"], night: 0, flora: { bigcap: F(70, 0.8, 2.8, 9, 0.55, 5, 0.6), puffball: F(120, 0.6, 1.8, 4, 0, 0, 0.8), helix: F(36, 0.9, 2.2, 9, 0.3, 4, 0.6), tendril: F(130, 0.8, 1.7, 4, 0, 0, 0.8), fancoral: F(130, 0.7, 1.7, 4, 0, 0, 0.8) }, mobs: ["hopper", "buzzwing", "slime"], fauna: 6, grav: [0.5, 0.8] },
  atoll: { name: "Ocean world", good: "brine", c: "#3ab8d8", grounds: [["#e0cc98", "#8a7a5a", "#6aa850"], ["#d8b8c0", "#7a6070", "#8a78c0"]], skies: [["#6ac8ff", "#b8e8f8", "#5aa0b0"], ["#ffb8c8", "#f8d0d0", "#8a80a0"]], shapes: ["isles"], sea: 1, deep: true, seas: ["#1a9ac0", "#2ab8a8", "#8a6ad8"], pics: ["none", "none", "none", "duskb"], night: 0, flora: { frond: F(80, 0.9, 2.6, 7, 0.32, 5, 0.6), fancoral: F(150, 0.8, 2, 4, 0, 0, 0.8), bloom: F(100, 0.7, 1.6, 4, 0, 0, 0.8), archway: F(8, 1, 2.2, 22, 0, 0, 0.5), boulder: F(50, 0.7, 2.6, 6, 0.85, 1.2, 1) }, mobs: ["flitter", "slime", "hopper"], fauna: 5, grav: [0.7, 1] },
  odd: { name: "Impossible world", good: "hum", c: "#7affc8", grounds: [["#e8e0e8", "#b0a0b8", "#ffffff"], ["#2a2438", "#4a3a6a", "#7a5ad8"], ["#d84a5a", "#8a1a3a", "#ff9a8a"]], skies: [["#ffffff", "#e8d8f0", "#c0b0d0"], ["#7a4aff", "#1a1034", "#4a2a8a"], ["#ffb0a0", "#f08070", "#a03a4a"]], shapes: ["dune", "crater", "mesa"], sea: 0.3, seas: ["#ffffff", "#101018"], pics: ["other", "alien"], night: 0.1, flora: { helix: F(60, 0.9, 3, 9, 0.3, 4, 0.6), floater: F(60, 0.8, 3, 11, 0, 0, 0.8), ringstone: F(16, 1, 3, 20, 0, 0, 0.4), bloom: F(90, 0.8, 2.6, 5, 0, 0, 0.8), peeper: F(50, 0.9, 2.4, 6, 0.15, 2, 0.6) }, mobs: ["wisp", "flitter", "weaver"], fauna: 5, grav: [0.25, 0.6] }
};
const LIST = [["meadow", 15], ["dunes", 13], ["frost", 13], ["scorch", 11], ["mire", 11], ["prism", 7], ["husk", 14], ["myco", 7], ["atoll", 9], ["odd", 2]], SUM = LIST.reduce((a, q) => a + q[1], 0);
/** How the land lies. Everything's worked out from a spot far out in the noise, so no two are the same. */
const LAND = {
  roll: (u, v, q) => (fbm(u * 0.011 * q.k, v * 0.011 * q.k, q.s) - 0.45) * 34 + (fbm(u * 0.05, v * 0.05, q.s + 5) - 0.5) * 2.4,
  ridge: (u, v, q) => { const n = fbm(u * 0.012 * q.k, v * 0.012 * q.k, q.s), r = 1 - abs(fbm(u * 0.019, v * 0.019, q.s + 5) * 2 - 1); return (n - 0.44) * 30 + r ** 4 * 14 * ease(0.38, 0.6, n); },
  mesa: (u, v, q) => { const n = fbm(u * 0.014 * q.k, v * 0.014 * q.k, q.s), t = floor(n * 7) / 7 + ease(0.6, 1, n * 7 % 1) / 7; return (t - 0.4) * 42 + (fbm(u * 0.06, v * 0.06, q.s + 7) - 0.5) * 1.8; },
  dune: (u, v, q) => { const w = fbm(u * 0.008, v * 0.008, q.s) * 9, a = u * cos(q.a) + v * sin(q.a), p = ((a * 0.024 * q.k + w) % 1 + 1) % 1, crest = p < 0.7 ? ease(0, 0.7, p) : ease(1, 0.7, p); return (crest - 0.35) * 9 + (fbm(u * 0.01, v * 0.01, q.s + 3) - 0.5) * 22; },
  crater: (u, v, q) => { let y = (fbm(u * 0.013, v * 0.013, q.s) - 0.5) * 16 + (fbm(u * 0.05, v * 0.05, q.s + 9) - 0.5) * 2; for (const [a, b, r] of q.holes) { const d = hypot(u - a, v - b) / r; if (d < 1.5) y += d < 1 ? (d * d - 1) * r * 0.3 + r * 0.07 : r * 0.07 * ease(1.5, 1, d); } return y; },
  isles: (u, v, q) => { const n = fbm(u * 0.014 * q.k, v * 0.014 * q.k, q.s); return (ease(0.4, 0.62, n) - 0.35) * 13 + ease(0.6, 0.75, n) * 9; }
};
const BODY = ["quad", "quad", "bird", "blob", "crab", "ray", "hopper", "worm", "strider"], ADJ = ["Common", "Greater", "Lesser", "Spotted", "Blue", "Lonely", "Polite", "Nervous", "Singing", "Striped", "Royal", "Sleepy", "Hairy", "Glassy", "Burrowing", "Marsh", "Dusk", "Two-faced", "Honest", "Wandering"], NOUN = { quad: ["grazer", "trotter", "ambler", "browser"], bird: ["glider", "flapper", "kite", "whistler"], blob: ["wobbler", "pudding", "jell"], crab: ["scuttler", "pincher", "shellback"], ray: ["drifter", "skimmer", "sail"], hopper: ["hopper", "springer", "bouncer"], worm: ["wriggler", "ribbon", "noodle"], strider: ["strider", "stilt", "longleg"] };
export const PLANTS = { frond: "palm", bulb: "bulb tree", bloom: "bloom", fancoral: "fan", boulder: "stone", cactus: "spinepad", ribs: "bones", hoodoo: "standing stone", arch: "arch", pine: "needletree", shard: "shard", frostfern: "fern", archway: "arch", columns: "columns", emberthorn: "thorn", podplant: "pod", spire: "spire", tendril: "tendril", peeper: "peeper", helix: "corkscrew", puffball: "puffball", cluster: "crystal", lantern: "lantern", floater: "floating rock", ringstone: "ring stone", bigcap: "giant cap" };
const holes = r => Array.from({ length: 16 + floor(r() * 22) }, () => { const a = r() * TAU, d = sqrt(r()) * 165; return [sin(a) * d, cos(a) * d, 7 + r() * r() * 30]; });

function world(s, i, r, star, home) {
  let n = r() * SUM, b = "husk"; for (const [k, w] of LIST) if ((n -= w) < 0) { b = k; break; } if (home) b = home; const K = BIOMES[b], seed = floor(r() * 1e6) + 7, name = word(r), ground = pick(r, K.grounds), sky = pick(r, K.skies), shape = pick(r, K.shapes), q = { s: seed % 9000, k: 0.75 + r() * 0.6, a: r() * TAU, holes: holes(r) }, hue = r(), wet = r() < (K.sea ?? 0), low = shape === "isles" ? 0 : -3.2 + r() * 1.6, S = KINDS[star];
  const P = { id: `w${s}_${i}`, wild: true, s, i, biome: b, name, seed, hue, grav: mix(K.grav[0], K.grav[1], r()), pic: pick(r, K.pics), ball: 4, sub: K.name, ground, sky: sky[0], fog: sky[1], low: sky[2], night: K.night, sun: [S.core, star === "red" ? 2.7 : star === "hole" ? 2.2 : 3.3, [r() - 0.5, 0.42 + r() * 0.3, r() - 0.5]], sees: ["pebble", 0], good: K.good, bare: Boolean(K.bare), shape: (u, v) => LAND[shape](u + q.s, v - q.s, { ...q, holes: q.holes.map(h => h) }), guide: null, say: [] };
  if (shape === "crater") P.shape = (u, v) => LAND.crater(u, v, q); else P.shape = (u, v) => LAND[shape](u + q.s % 977, v - q.s % 613, q);
  if (wet) { P.sea = LEVEL + low; P.seaC = pick(r, K.seas); P.bed = P.sea - (K.deep ? 1.05 : 0.95); } if (K.lava) P.lava = LEVEL - 5.4 + r() * 2; else if (!wet && r() < (K.ice ?? 0)) P.ice = LEVEL - 2.6 + r();
  P.radius = round(70 + r() * 95 + (b === "husk" ? -20 : 0)); P.ring = r() < 0.24 ? { a: 1.45 + r() * 0.25, b: 2 + r() * 0.7, tilt: (r() - 0.5) * 1, c: pick(r, ["#e8d0a8", "#a8c8e8", "#d8a8c8", "#c8c8c8"]) } : null; P.clouds = K.bare ? 0 : 0.25 + r() * 0.55; P.spin = (r() - 0.5) * 0.03;
  const all = Object.entries(K.flora), drop = all.length > 4 ? floor(r() * all.length) : -1; P.flora = Object.fromEntries(all.filter((_, j) => j !== drop).map(([k, f]) => [k, [round(f[0] * (1.05 + r() * 0.8)), f[1], f[2] * (0.8 + r() * 0.6), f[3] * 0.82, ...f.slice(4)]])); P.tint = b === "scorch" || b === "husk" ? r() * 0.12 - 0.06 : r();
  const cnt = max(b === "husk" ? 0 : 2, round(K.fauna * (0.6 + r() * 0.6))); P.fauna = Array.from({ length: cnt }, (_, j) => { const body = pick(r, BODY); return { k: `a${j}`, body, seed: floor(r() * 1e6) + 3, size: 0.55 + r() ** 2 * 2.4, n: 2 + floor(r() * 4), hue: (hue + r() * 0.6) % 1, hue2: r(), name: `${pick(r, ADJ)} ${pick(r, NOUN[body])}`, spd: 0.7 + r() * 0.9 }; });
  P.plants = Object.fromEntries(Object.keys(P.flora).map(k => [k, `${cap(word(r, 0.2).toLowerCase())} ${PLANTS[k]}`])); const m = K.mobs, dens = 2 + floor(r() * 3), angry = r(); P.mood = angry < 0.3 ? "Peaceful" : angry < 0.72 ? "Restless" : "Hostile"; P.dens = P.mood === "Peaceful" ? [] : Array.from({ length: P.mood === "Hostile" ? dens + 2 : dens - 1 }, () => { let a = r() * TAU, d = 46 + r() * 88; if (hypot(sin(a) * d, cos(a) * d - 112) < 78) a += PI; return [pick(r, m), 2 + floor(r() * 3), sin(a) * d, cos(a) * d, 26 + r() * 10]; }); P.lifeforms = P.fauna.length + Object.keys(P.plants).length;
  return P;
}
const made = new Map(); let titles = null;
/** Every star's name. When two come out the same, the later one gets something extra so the search always finds the right one. */
function titleOf(s) { if (!titles) { const seen = new Map(); titles = Array.from({ length: STARS }, (_, i) => { if (!i) return "Homelight"; if (i === middle()) return "The Middle"; const n = word(rng(i * 104729 + 977), 0.6), k = seen.get(n) ?? 0; seen.set(n, k + 1); return k ? `${["New", "Far", "Little", "Old", "Lost"][(k - 1) % 5]} ${n}` : n; }); } return titles[s]; }
/** Everything about one star. Asking twice gives back the same thing. */
export function system(s) {
  if (made.has(s)) return turn(made.get(s)); if (!(s >= 0 && s < STARS) || s % 1) return null; if (made.size > 400) made.delete(made.keys().next().value);
  const r = rng(s * 104729 + 977), kind = kindOf(s), K = KINDS[kind], S = { s, name: (word(r, 0.6), titleOf(s)), kind, size: K.size * (0.85 + r() * 0.3), hue: [r(), r(), r()], pos: places()[s], worlds: [], danger: s ? (floor(r() * 4) * (s === middle() ? 0 : 1)) : 0, market: floor(r() * MARKETS.length), seed: s * 131 + 7 };
  if (!s) S.hue = [0.68, 0.86, 0.55]; const n = s ? (kind === "hole" ? 1 : 2 + floor(r() * 4)) : PLANETS.length; let a = r() * TAU;
  for (let i = 0; i < n; i++) {
    const d = 1050 + i * (3300 / max(n, 3)) + r() * 220, at = [sin(a) * d, (r() - 0.5) * 420, cos(a) * d]; a += TAU / n * (0.7 + r() * 0.6);
    if (!s) { const H = i ? PLANETS.filter(P => !P.star)[i - 1] : null; S.worlds.push(i ? { ...H, known: true, at, i, radius: H.radius ?? [80, 118, 98, 108][i - 1], ring: i === 3 ? { a: 1.5, b: 2.3, tilt: 0.4, c: "#c8dcff" } : H.ring ?? null, clouds: H.clouds ?? [0, 0.3, 0.5, 0.6][i - 1], spin: 0.012, seed: 40 + i * 9, biome: H.biome ?? ["husk", "scorch", "frost", "myco"][i - 1] } : { id: "home", known: true, name: "Hometown", sub: "Where the pizza is", at, i, radius: 125, ring: null, clouds: 0.5, spin: 0.01, seed: 5, biome: "atoll", ground: ["#e8d8a0", "#7a9a5a", "#4aa85a"], sea: 1, seaC: "#1f8fc8", fog: "#bfe4ff", sky: "#6ab8ff" }); continue; }
    const P = world(s, i, r, kind); P.name = r() < 0.5 ? P.name : `${S.name} ${["Prime", "II", "III", "IV", "V", "VI"][i]}`; P.at = at; S.worlds.push(P);
  }
  for (let i = 1; i < n; i++) { const a_ = S.worlds[i - 1], b = S.worlds[i], d = hypot(a_.at[0], a_.at[2]), l = hypot(b.at[0], b.at[2]), k = max(l, d + (a_.radius + b.radius) * 1.15 + 170) / l; b.at[0] *= k; b.at[2] *= k; } // far enough apart that they never meet on the way round
  if (!s) { const H = PLANETS.find(P => P.star); S.worlds.push({ ...H, known: true, at: [0, 0, 0], i: n, radius: S.size * 1.3, ring: null, spin: 0, seed: 1 }); }
  { const t = r() * TAU, home = S.worlds[floor(r() * n)], w = home.at, l = hypot(w[0], w[2]), q = 1, u = (home.radius * 1.3 + 430) / l, W = [w[0] * cos(u) + w[2] * sin(u), 0, w[2] * cos(u) - w[0] * sin(u)]; S.station = s && (r() < 0.14 || s === middle()) ? null : { by: home.i ?? S.worlds.indexOf(home), at: [W[0] * q, w[1] + 90 + sin(t) * 40, W[2] * q], name: `${pick(r, ["Port", "The", "Station", "Old", "Fort", "Little"])} ${word(r, 0.3)}`, look: floor(r() * 3), hue: r() }; if (!s) S.station.name = "Port Pepperoni"; }
  { // two clouds of rock to dig through
    const R = []; for (let c = 0; c < 2; c++) { const t = r() * TAU, d = 1500 + r() * 2100, cx = sin(t) * d, cz = cos(t) * d, cy = (r() - 0.5) * 300; for (let i = 0; i < 70; i++) { const u = r() + r() - 1, v = r() + r() - 1, w = r() + r() - 1, k = r(); const p = [cx + u * 460, cy + v * 130, cz + w * 460]; if ([...S.worlds.map(q => [q.at, q.radius * 2.6]), [[0, 0, 0], 700], ...(S.station ? [[S.station.at, 260]] : [])].some(([o, g]) => hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < g)) continue; R.push([...p, 5 + r() ** 3 * 26, k < 0.07 ? 2 : k < 0.2 ? 1 : 0, r() * 9]); } } S.rocks = R; } // 0 rock, 1 stardust all the way through, 2 voidglass
  { const e = S.station?.at ?? S.worlds[0].at, l = hypot(e[0], e[2]) || 1; S.door = [e[0] + e[0] / l * 420, e[1] + 430, e[2] + e[2] / l * 420]; S.face = Math.atan2(e[0], e[2]); } // where you come out, looking inward
  { // somebody else's bad day, still floating there
    const q = rng(s * 7717 + 41); if (s && s !== middle() && q() < 0.42) for (let t = 0; t < 14 && !S.wreck; t++) { const a = q() * TAU, d = 1500 + q() * 2400, at = [sin(a) * d, (q() - 0.5) * 500, cos(a) * d]; if ([...S.worlds.map(w => [w.at, w.radius * 2.6 + 120]), ...(S.station ? [[S.station.at, 420]] : []), [S.door, 260], ...S.rocks.map(o => [o, o[3] + 34])].some(([o, g]) => hypot(o[0] - at[0], o[1] - at[1], o[2] - at[2]) < g)) continue; S.wreck = { at, name: `${pick(q, ["The Long Goodbye", "Second Wind", "Nobody's Fault", "Lucky Break", "The Early Bird", "Mostly Harmless Fun", "Plan B", "The Quiet Life", "Short Cut", "No Refunds", "Big Tip", "Sunday Driver"])}`, look: floor(q() * 4), turn: [q() * 6, q() * 6, q() * 6], say: floor(q() * WRECKS.length) }; } }
  if (s === middle()) { const w = S.worlds[0].at, l = hypot(w[0], w[2]); S.gate = [-w[0] / l * 2300, 180, -w[2] / l * 2300]; S.door = [S.gate[0] * 1.75, 260, S.gate[2] * 1.75]; S.face = Math.atan2(S.gate[0], S.gate[2]); S.rocks = S.rocks.filter(o => hypot(o[0] - S.gate[0], o[2] - S.gate[2]) > 900); }
  S.from = S.worlds.filter(w => !w.star).map(w => ({ w, a: Math.atan2(w.at[0], w.at[2]), d: hypot(w.at[0], w.at[2]) })); S.tag = S.station ? [S.station.at, S.door].map(p => ({ p, a: Math.atan2(p[0], p[2]), d: hypot(p[0], p[2]) })) : []; made.set(s, S); return turn(S);
}
let clock = Date.now; export const setClock = f => { clock = f; };
/** How long a year is that far out, in seconds. Further out goes slower, like the real thing. */
export const year = d => 700 * (d / 1050) ** 1.5;
/** Where everything has got to on its way round the star. The same for everybody, because it only depends on the time. */
export function turn(S) { const t = clock() / 1000; if (S.now === t) return S; S.now = t; for (const q of S.from) { const a = q.a + t / year(q.d) % 1 * TAU; q.now = a; q.w.at[0] = sin(a) * q.d; q.w.at[2] = cos(a) * q.d; } if (S.tag.length) { const b = S.from[S.station.by], g = b.now - b.a; for (const q of S.tag) { q.p[0] = sin(q.a + g) * q.d; q.p[2] = cos(q.a + g) * q.d; } S.face = Math.atan2(S.door[0], S.door[2]); } return S; }
export const worldOf = id => { const m = /^w(\d+)_(\d)$/.exec(id); return m ? system(Number(m[1]))?.worlds[Number(m[2])] ?? null : null; };
/** The nearest planet, star, station or anything else you could want to fly to. */
export const sights = S => [...S.worlds.filter(w => !w.star).map(w => ({ k: "world", i: w.i, name: w.name, at: w.at, r: w.radius })), ...(S.station ? [{ k: "station", name: S.station.name, at: S.station.at, r: 60 }] : []), ...(S.wreck ? [{ k: "wreck", name: "Something drifting", at: S.wreck.at, r: 10 }] : []), ...(S.gate ? [{ k: "gate", name: "The last ring", at: S.gate, r: 160 }] : []), { k: "star", name: S.s ? KINDS[S.kind].name : "Homelight", at: [0, 0, 0], r: S.size }];

// ---------- what a station pays ----------
const wave = (n, t) => 0.5 + 0.5 * sin(n * 12.9898 + t * TAU);
/** What one of something sells and costs for at this station, this hour. */
export function price(S, g, now) { const out = MARKETS[S.market][1].includes(g), j = Object.keys(GOODS).indexOf(g), k = (out ? 0.62 : 1.12) + (wave(S.s * 3.7 + j * 1.9, now / 86400_000) - 0.5) * 0.5 + ((S.s * 31 + j * 17) % 10) / 10 * (out ? 0.1 : 0.55), b = GOODS[g].base * k; return { sell: max(1, round(b)), buy: out ? max(round(b) + 1, 2, round(b * 1.2)) : null }; }

// ---------- your ship ----------
export const HULLS = {
  dart: { name: "Dart", sub: "Small, quick and yours from the start", price: 0, hold: 30, hull: 100, shield: 60, speed: 1, gun: 1, range: 0 },
  mule: { name: "Mule", sub: "Carries four times as much. Turns like a couch", price: 900, hold: 120, hull: 170, shield: 90, speed: 0.85, gun: 0.9, range: 10, turn: 1.9 },
  kestrel: { name: "Kestrel", sub: "Built for a fight, with four guns", price: 1500, hold: 40, hull: 130, shield: 120, speed: 1.15, gun: 1.7, range: 10, turn: 3.6 },
  halo: { name: "Halo", sub: "For going where nobody's been. The ring folds space", price: 2400, hold: 60, hull: 110, shield: 110, speed: 1.05, gun: 1.1, range: 70 },
  lantern: { name: "Lantern", sub: "Not for sale. It's what was waiting in the middle", price: null, hold: 90, hull: 200, shield: 200, speed: 1.3, gun: 2.1, range: 90 }
};
export const UPS = { engine: ["Engines", "Faster, and faster again when you boost"], warp: ["Warp drive", "Jump to stars further away"], shield: ["Shields", "Take more, and get it back sooner"], gun: ["Guns", "Break rocks and pirates in fewer shots"], hold: ["Hold", "Room for more"], scan: ["Scanner", "Pays more for everything you scan"] }, TOP = 5;
export const upCost = (lv, pal) => { const k = pal ? 0.75 : 1; return { credits: round(90 * (lv + 1) * k), dust: round(12 * (lv + 1) * k), glass: max(1, round((lv + 1) * k)) }; };
/** What a ship can do, with everything fitted to it. */
export const stats = c => { const H = c.hull?.[0] === "#" ? kitStats(c.hull.slice(1)) : HULLS[c.hull] ?? HULLS.dart, u = k => c.up?.[k] ?? 0; return { hull: H.hull, shield: round(H.shield * (1 + u("shield") * 0.3)), cruise: 78 * H.speed * (1 + u("engine") * 0.09), boost: 330 * H.speed * (1 + u("engine") * 0.13), range: 76 + H.range + u("warp") * 42, gun: round(12 * H.gun * (1 + u("gun") * 0.28)), hold: round(H.hold * (1 + u("hold") * 0.35)), scan: 1 + u("scan") * 0.2, turn: H.turn ?? 3 }; };
export const PAINTS = ["#f2f4f8", "#e2402f", "#ff9a2e", "#ffd84a", "#5ac86a", "#2aa8d8", "#3a5ae0", "#8a4ae0", "#f07ab8", "#2a2c38"];
/** Stardust for a jump. Closer is cheaper, and a black hole throws you for nothing. */
export const fuel = d => max(2, Math.ceil(d / 12));
export const START = { dust: 40, glass: 0 };
export const PAY = { scan: 6, first: 14, full: 90, star: 25, land: 20, pirate: 18, beacon: 30 };
/** What's left on a wreck, besides the parts worth having. */
export const WRECKS = ["The log ends with a shopping list.", "Every clock on board stopped at the same time.", "Somebody left the kettle on. It's still warm.", "The captain's chair has been turned to face the wall.", "There's a birthday cake in the hold. Nobody's touched it.", "The last message says: tell them we liked it here.", "All the escape pods are gone, and one of them left yesterday.", "Somebody's been feeding a plant. It's huge now."];
export const POST = { credits: 150, glass: 3, goods: 10, max: 4, every: 300_000, cap: 48 };
/** How much an outpost has dug up since somebody last emptied it. */
export const dugUp = (q, now) => min(POST.cap, floor((now - q.at) / POST.every));
// ---------- weather ----------
const ROUGH = { scorch: "Ember storm", mire: "Acid rain", frost: "Whiteout", dunes: "Sandstorm", husk: "Meteor dust", odd: "Something in the air" };
/** A storm on a world: how hard it's going (0 to 1), and how long until the next. Meadows and oceans don't get them. */
export function stormAt(P, now) { const name = ROUGH[P.biome]; if (!P.wild || !name) return { k: 0, name: null, next: 1e9 }; const every = 380 + P.seed % 260, len = 48, t = (now / 1000 + P.seed * 7.3) % every, k = t < len ? ease(0, 7, t) * ease(len, len - 7, t) : 0; return { k, name, next: t < len ? 0 : every - t }; }
// ---------- everybody else's ships ----------
export const TRAFFIC = 5;
/** Traders going back and forth between the station and the planets. Worked out, not sent. */
export function traderAt(S, n, now, out = {}) { const st = S.station; if (!st) return null; const L_ = S.worlds.filter(q => !q.star), w = L_[n % L_.length], len = 46 + (S.seed + n * 17) % 30, t = (now / 1000 + n * 13.7 + S.seed) / len, back = floor(t) % 2 === 1, k = t % 1, q = ease(0.06, 0.94, back ? 1 - k : k), a = st.at, b = w.at, l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, r0 = 150 / l, r1 = 1 - (w.radius * 1.2) / l, u = mix(r0, r1, q), arc = sin(u * PI) * l * 0.16 * (n % 2 ? 1 : -1), px = -(b[2] - a[2]) / l, pz = (b[0] - a[0]) / l; const at = v => { const s = sin(v * PI) * l * 0.16 * (n % 2 ? 1 : -1); return [a[0] + (b[0] - a[0]) * v + px * s, a[1] + (b[1] - a[1]) * v + sin(v * PI) * 60 * (n % 3 - 1), a[2] + (b[2] - a[2]) * v + pz * s]; }; const p = at(u), f = at(u + (back ? -0.01 : 0.01)); void arc; out.x = p[0]; out.y = p[1]; out.z = p[2]; out.yaw = Math.atan2(-(f[0] - p[0]), -(f[2] - p[2])); out.go = min(1, 6 * min(k, 1 - k) + 0.15); out.hide = k < 0.02 || k > 0.98; return out; }
export const JOBS = [["bounty", "Shoot down pirates", 4, 130, "kill"], ["survey", "Scan plants and animals", 8, 120, "scan"], ["dig", "Break up space rocks", 14, 90, "rock"], ["visit", "Land on planets you haven't been to", 3, 130, "land"], ["haul", "Dig up deposits on any planet", 8, 100, "mine"]];
/** Three jobs on the board, changed every hour. */
export const board = (s, now) => { const h = floor(now / 3600_000), r = rng(s * 53 + h * 7 + 3), L = [...JOBS]; return Array.from({ length: 3 }, (_, i) => { const [k, text, n, pay, on] = L.splice(floor(r() * L.length), 1)[0], m = 0.75 + r() * 0.75; return { id: `${s}.${h}.${i}`, k, text, n: max(2, round(n * m)), pay: round(pay * m / 5) * 5, on }; }); };

// ---------- what lives there ----------
const dens = new Map();
/** Somewhere an animal can live: on the planet, and not in the lava. */
function homeOf(P, A_, n) { const k = `${P.id}|${P.x}|${A_.k}|${n}`; let h = dens.get(k); if (h) return h; if (dens.size > 900) dens.clear(); const r = (A_.seed * 0.618 + n * 0.371) % 1, q = (A_.seed * 0.317 + n * 0.713) % 1, fly = A_.body === "bird" || A_.body === "ray", d = 34 + q * (fly ? 62 : 96); for (let i = 0; i < 16; i++) { const a = (r * 7 + n) * TAU + i * 1.7; h = [sin(a) * d, cos(a) * d, r, q, fly]; if (fly || !P.lava) break; let ok = true; for (let j = 0; j < 9 && ok; j++) ok = planetHeight(P.x + h[0] + (j % 3 - 1) * 11, h[1] + (floor(j / 3) - 1) * 11) > P.lava + 0.6; if (ok) break; } dens.set(k, h); return h; }
/** Where one animal is right now. Everybody works it out for themselves and gets the same answer. */
export function beastAt(P, A_, n, now, out = {}) {
  const [hx, hz, r, q, fly] = homeOf(P, A_, n), t = now / 1000 * A_.spd * 0.05 + r * 90, w = fly ? 34 : P.lava ? 8 : 13, st = t + sin(t * 2.3) * 0.42; // they dawdle, then hurry
  const x = hx + sin(st * 1.3 + q * 6) * w + sin(st * 0.7) * w * 0.6, z = hz + cos(st * 1.1 + r * 6) * w + sin(st * 0.53 + 2) * w * 0.6, e = 0.02, s2 = (t + e) + sin((t + e) * 2.3) * 0.42, x2 = hx + sin(s2 * 1.3 + q * 6) * w + sin(s2 * 0.7) * w * 0.6, z2 = hz + cos(s2 * 1.1 + r * 6) * w + sin(s2 * 0.53 + 2) * w * 0.6;
  const g = max(planetHeight(P.x + x, z), P.sea ? P.sea - 0.3 : 0, P.lava ? P.lava + 0.3 : 0, P.ice ?? 0); out.x = P.x + x; out.z = z; out.y = fly ? g + 7 + q * 9 + sin(t * 9) * 1.4 : g; out.yaw = Math.atan2(-(x2 - x), -(z2 - z)); out.go = hypot(x2 - x, z2 - z) / (e / (A_.spd * 0.05)); return out;
}
