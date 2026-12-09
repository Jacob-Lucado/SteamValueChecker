// Blocklands: the shared rules. The server and every browser load this file, so they build exactly the same world
// from a server's seed, and agree on what every block, item, recipe and monster is. The world is made of 1 m blocks
// in columns 64 high, stored in 16 x 16 chunks. Only the changes people make are saved; everything else is
// rebuilt from the seed whenever it's needed.
import { LOOT, RARITY } from "./cryptworld.js";

export const CH = 16, H = 64, SEA = 22, TICK = 10;
export const REACH = 6;                     // how far away you can break or place a block
export const DAY_MS = 20 * 60 * 1000;       // a full day and night
export const MAX_HP = 20;
export const PLAYER = { w: 0.6, h: 1.8, eye: 1.62, walk: 4.3, sprint: 6.2, jump: 8.4, gravity: 26 };
export const LOOKS = ["Knight", "Barbarian", "Ranger", "Mage", "Rogue", "Rogue_Hooded"];

// ---- time of day: 0 is sunrise, the sun sets at 0.62, and it's full night from 0.68 to 0.96 ----
export const dayFrac = (time, now) => ((now - time) % DAY_MS + DAY_MS) % DAY_MS / DAY_MS;
export function daylight(f) {
  if (f < 0.04) return 0.25 + (f / 0.04) * 0.75;
  if (f < 0.6) return 1;
  if (f < 0.68) return 1 - ((f - 0.6) / 0.08) * 0.82;
  if (f < 0.96) return 0.18;
  return 0.18 + ((f - 0.96) / 0.04) * 0.07;
}
export const isNight = f => f > 0.64 && f < 0.985;

// ---- blocks. tex: [col, row] on the 16 x 16 texture sheet (sides, top, bottom where they differ) ----
// solid: you bump into it. see: you can see through parts of it. cross: drawn as two crossed panels (plants, torches).
// tool: which tool digs it fast. hard: seconds to dig by hand. drop: what you get (an item id, or nothing).
const B_DIRT = 2;
export const B = { AIR: 0, STONE: 1, DIRT: 2, GRASS: 3, OAK: 4, LEAVES: 5, WATER: 6, SAND: 7, SNOW: 8, PLANKS: 9, GLASS: 10, TORCH: 11, CACTUS: 12, SPRUCE: 13, NEEDLES: 14, PALM: 15, FRONDS: 16, COAL_ORE: 17, IRON_ORE: 18, GOLD_ORE: 19, ROSE: 20, DANDELION: 21, TALL_GRASS: 22, LAVA: 23, BEDROCK: 24, COBBLE: 25, BRICK: 26, CRATE: 27, FARMLAND: 28, SPROUT: 29, CROP: 30, WHEAT: 31, BED: 32, DOOR: 33, DOOR_TOP: 34, DOOR_OPEN: 35, DOOR_OPEN_TOP: 36 };
export const BLOCKS = {
  1: { name: "Stone", tex: [0, 0], hard: 1.6, tool: "pick", drop: B.COBBLE, sound: "stone" },
  2: { name: "Dirt", tex: [1, 0], hard: 0.55, tool: "shovel", sound: "dirt" },
  3: { name: "Grass", tex: [2, 0], top: [3, 0], bottom: [1, 0], hard: 0.6, tool: "shovel", drop: B.DIRT, sound: "grass" },
  4: { name: "Oak Log", tex: [0, 1], top: [1, 1], hard: 1.6, tool: "axe", sound: "wood" },
  5: { name: "Oak Leaves", tex: [2, 1], hard: 0.25, see: true, sound: "leaves", drop: null },
  6: { name: "Water", tex: [3, 1], solid: false, liquid: true, hard: Infinity },
  7: { name: "Sand", tex: [0, 3], hard: 0.5, tool: "shovel", sound: "sand" },
  8: { name: "Snow", tex: [1, 3], hard: 0.5, tool: "shovel", sound: "sand" },
  9: { name: "Planks", tex: [3, 3], hard: 1.2, tool: "axe", sound: "wood" },
  10: { name: "Glass", tex: [2, 3], hard: 0.3, see: true, drop: null, sound: "glass" },
  11: { name: "Torch", tex: [0, 4], cross: true, solid: false, hard: 0, light: 1, sound: "wood" },
  12: { name: "Cactus", tex: [1, 4], hard: 0.4, sound: "leaves" },
  13: { name: "Spruce Log", tex: [2, 4], top: [3, 4], hard: 1.6, tool: "axe", sound: "wood" },
  14: { name: "Spruce Needles", tex: [2, 5], hard: 0.25, see: true, drop: null, sound: "leaves" },
  15: { name: "Palm Log", tex: [0, 5], top: [1, 5], hard: 1.6, tool: "axe", sound: "wood" },
  16: { name: "Palm Fronds", tex: [3, 5], hard: 0.25, see: true, drop: null, sound: "leaves" },
  17: { name: "Coal Ore", tex: [0, 6], hard: 2.2, tool: "pick", drop: 101, sound: "stone" },
  18: { name: "Iron Ore", tex: [1, 6], hard: 2.6, tool: "pick", drop: 102, sound: "stone" },
  19: { name: "Gold Ore", tex: [2, 6], hard: 2.8, tool: "pick", drop: 103, sound: "stone" },
  20: { name: "Rose", tex: [0, 7], cross: true, solid: false, hard: 0, sound: "grass" },
  21: { name: "Dandelion", tex: [1, 7], cross: true, solid: false, hard: 0, sound: "grass" },
  22: { name: "Tall Grass", tex: [2, 7], cross: true, solid: false, hard: 0, drop: null, sound: "grass" },
  23: { name: "Lava", tex: [0, 9], solid: false, liquid: true, hard: Infinity, light: 1, glow: true },
  24: { name: "Bedrock", tex: [6, 13], hard: Infinity, tint: 0.45 },
  25: { name: "Cobblestone", tex: [6, 13], hard: 1.6, tool: "pick", sound: "stone" },
  26: { name: "Red Brick", tex: [1, 10], hard: 1.8, tool: "pick", sound: "stone" },
  // right-click it to store things; everyone in the world shares what's inside
  27: { name: "Storage Chest", tex: [4, 12], top: [2, 12], front: [3, 12], hard: 1.2, tool: "axe", sound: "wood", chest: true },
  // farming: hoe grass or dirt into farmland, plant seeds on it, and the wheat grows by itself in three stages
  28: { name: "Farmland", tex: [1, 0], top: [1, 11], bottom: [1, 0], hard: 0.5, tool: "shovel", drop: B_DIRT, sound: "dirt" },
  29: { name: "Wheat Sprout", tex: [3, 11], cross: true, solid: false, hard: 0, crop: 1, sound: "grass" },
  30: { name: "Young Wheat", tex: [4, 11], cross: true, solid: false, hard: 0, crop: 2, sound: "grass" },
  31: { name: "Ripe Wheat", tex: [5, 11], cross: true, solid: false, hard: 0, crop: 3, sound: "grass" },
  // sleep in it: the bed you last used is where you wake up
  32: { name: "Bed", tex: [2, 15], top: [1, 15], bottom: [2, 15], hard: 0.5, tool: "axe", sound: "wood" },
  // doors are two blocks tall; right-click to open (it swings flat against one side) or close
  33: { name: "Door", tex: [0, 12], hard: 0.9, tool: "axe", sound: "wood", door: "bottom" },
  34: { name: "Door", tex: [0, 12], hard: 0.9, tool: "axe", sound: "wood", door: "top", drop: 33 },
  35: { name: "Door", tex: [0, 12], hard: 0.9, tool: "axe", sound: "wood", door: "bottom", open: true, solid: false, panel: true, drop: 33 },
  36: { name: "Door", tex: [0, 12], hard: 0.9, tool: "axe", sound: "wood", door: "top", open: true, solid: false, panel: true, drop: 33 }
};
for (const [id, b] of Object.entries(BLOCKS)) { b.id = Number(id); b.solid ??= true; b.top ??= b.tex; b.bottom ??= b.top === b.tex ? b.tex : b.top; }
export const solid = id => id !== 0 && BLOCKS[id]?.solid === true;
export const opaque = id => id !== 0 && BLOCKS[id] && BLOCKS[id].solid && !BLOCKS[id].see;
export const breakable = id => id !== 0 && Number.isFinite(BLOCKS[id]?.hard);
// the plants and torches only stand on something solid
export const needsFloor = id => Boolean(BLOCKS[id]?.cross);

// ---- items that aren't blocks. icon: [col, row] on the texture sheet, or an icon name from the icon set ----
export const ITEMS = {
  100: { name: "Stick", tex: [1, 14] },
  101: { name: "Coal", tex: [2, 13] },
  102: { name: "Iron", tex: [3, 13] },
  103: { name: "Gold", tex: [4, 13] },
  104: { name: "Stone Pickaxe", tex: [0, 8], tool: "pick", speed: 4, dmg: 3, stack: 1 },
  105: { name: "Stone Axe", tex: [1, 8], tool: "axe", speed: 4, dmg: 4, stack: 1 },
  106: { name: "Stone Shovel", tex: [2, 8], tool: "shovel", speed: 4, dmg: 2, stack: 1 },
  107: { name: "Wheat", tex: [7, 11] },
  108: { name: "Bread", tex: [8, 11], food: 6 },
  110: { name: "Healing Draught", icon: "potion", food: 12, stack: 8 },
  111: { name: "Iron Helmet", tex: [2, 9], armor: "head", def: 0.12, stack: 1 },
  112: { name: "Iron Chestplate", tex: [3, 9], armor: "chest", def: 0.22, stack: 1 },
  113: { name: "Iron Leggings", tex: [4, 9], armor: "legs", def: 0.16, stack: 1 },
  114: { name: "Iron Boots", tex: [5, 9], armor: "feet", def: 0.1, stack: 1 },
  116: { name: "Raw Meat", tex: [0, 15], food: 3 },
  117: { name: "Cooked Meat", icon: "meat-cooked", iconColor: "#c8743c", food: 8 },
  118: { name: "Seeds", tex: [6, 11] },
  119: { name: "Stone Hoe", tex: [0, 11], tool: "hoe", speed: 1, dmg: 2, stack: 1 },
  120: { name: "Wool", tex: [1, 3] },
  123: { name: "Bow", tex: [3, 15], ranged: true, dmg: 2, stack: 1 },
  124: { name: "Arrow", tex: [4, 15] }
};
export const ARMOR_SLOTS = ["head", "chest", "legs", "feet"];
export const STACK = 64;
// an inventory slot is { id, n } (a block or an item) or { id: "w", key, r } (a weapon from the crypt's loot)
export const itemName = s => (!s ? "" : s.id === "w" ? `${RARITY[s.r]?.name ?? ""} ${LOOT[s.key]?.name ?? "Weapon"}`.trim() : (BLOCKS[s.id] ?? ITEMS[s.id])?.name ?? "?");
export const stackOf = id => (id === "w" ? 1 : ITEMS[id]?.stack ?? STACK);
export const placeable = id => typeof id === "number" && id > 0 && id < 100 && BLOCKS[id] && !BLOCKS[id].liquid && id !== B.BEDROCK && !(BLOCKS[id].door && id !== B.DOOR);
// how hard a hit lands with what's in your hand
export function damageOf(s) {
  if (!s) return 2;
  if (s.id === "w") { const L = LOOT[s.key]; return Math.round((5 + (L?.tier ?? 0) * 2) * (1 + (RARITY[s.r]?.power ?? 0))); }
  return ITEMS[s.id]?.dmg ?? 2;
}
// how long a block takes to dig with what's in your hand
export function digTime(id, s) {
  const b = BLOCKS[id]; if (!b || !Number.isFinite(b.hard)) return Infinity;
  const it = s && s.id !== "w" ? ITEMS[s.id] : null;
  return b.hard / (it?.tool && it.tool === b.tool ? it.speed : 1);
}
export const dropOf = id => { const b = BLOCKS[id]; if (!b) return null; return b.drop === undefined ? id : b.drop; };

// ---- crafting: no table needed, just the right things in your pack ----
export const RECIPES = [
  { out: [B.PLANKS, 4], need: [[B.OAK, 1]], alt: [[[B.SPRUCE, 1]], [[B.PALM, 1]]] },
  { out: [100, 4], need: [[B.PLANKS, 2]] },
  { out: [B.TORCH, 4], need: [[101, 1], [100, 1]] },
  { out: [104, 1], need: [[B.COBBLE, 3], [100, 2]] },
  { out: [105, 1], need: [[B.COBBLE, 3], [100, 2]] },
  { out: [106, 1], need: [[B.COBBLE, 1], [100, 2]] },
  { out: [B.GLASS, 2], need: [[B.SAND, 2], [101, 1]] },
  { out: [B.STONE, 1], need: [[B.COBBLE, 1], [101, 1]], note: "Fired with coal" },
  { out: [B.BRICK, 2], need: [[B.DIRT, 2], [B.SAND, 1], [101, 1]] },
  { out: [B.CRATE, 1], need: [[B.PLANKS, 8]] },
  { out: [119, 1], need: [[B.COBBLE, 2], [100, 2]] },
  { out: [117, 1], need: [[116, 1], [101, 1]], note: "Cooked over coal" },
  { out: [B.BED, 1], need: [[120, 3], [B.PLANKS, 3]] },
  { out: [B.DOOR, 1], need: [[B.PLANKS, 6]] },
  { out: [123, 1], need: [[100, 3], [120, 2]] },
  { out: [124, 6], need: [[100, 2], [B.COBBLE, 1]] },
  { out: [108, 1], need: [[107, 3]] },
  { out: ["w", 1, "12", "common"], need: [[102, 2], [100, 1]] },
  { out: ["w", 1, "20", "common"], need: [[102, 3], [100, 2]] },
  { out: ["w", 1, "21", "rare"], need: [[103, 3], [102, 1], [100, 1]] },
  { out: [111, 1], need: [[102, 5]] },
  { out: [112, 1], need: [[102, 8]] },
  { out: [113, 1], need: [[102, 7]] },
  { out: [114, 1], need: [[102, 4]] }
];

// ---- monsters (they only come out at night, and burn up at sunrise) ----
export const MOBS = {
  zombie: { name: "Zombie", hp: 20, speed: 2.1, dmg: 3, reach: 1.4, every: 1.1, w: 0.6, h: 1.8 },
  skeleton: { name: "Skeleton", hp: 18, speed: 2.6, dmg: 3, reach: 1.5, every: 1.0, w: 0.6, h: 1.8, model: "Skeleton_Minion", gear: { r: "Skeleton_Blade" } },
  brute: { name: "Skeleton Warrior", hp: 40, speed: 2.0, dmg: 5, reach: 1.7, every: 1.5, w: 0.7, h: 1.9, model: "Skeleton_Warrior", gear: { r: "Skeleton_Axe", l: "Skeleton_Shield_Small_A" } },
  archer: { name: "Skeleton Archer", hp: 16, speed: 2.3, dmg: 3, reach: 14, keep: 7, every: 2.2, w: 0.6, h: 1.8, shot: 18, model: "Skeleton_Rogue", gear: { r: "Skeleton_Crossbow" } }
};

// ---- animals: they wander about by day, and run when they're hit ----
export const ANIMALS = {
  cow: { name: "Cow", hp: 10, speed: 1.1, w: 0.9, h: 1.4, drops: [[116, 1, 3, 1], [120, 0, 1, 0.2]] },
  pig: { name: "Pig", hp: 10, speed: 1.2, w: 0.9, h: 0.9, drops: [[116, 1, 3, 1]] },
  sheep: { name: "Sheep", hp: 8, speed: 1.1, w: 0.9, h: 1.3, drops: [[120, 1, 3, 1], [116, 1, 2, 0.8]] },
  chicken: { name: "Chicken", hp: 4, speed: 1.3, w: 0.5, h: 0.7, drops: [[116, 1, 1, 1], [118, 1, 2, 0.5]] }
};
for (const [k, a] of Object.entries(ANIMALS)) { a.passive = true; MOBS[k] = a; }
export const isCrop = id => Boolean(BLOCKS[id]?.crop);
export const isDoor = id => Boolean(BLOCKS[id]?.door);
export const CHEST_SLOTS = 18;
export const ARROW = { speed: 30, dmg: 7, every: 650 };

// ---- seeded noise ----
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function perlin(seed) {
  const r = mulberry(seed), p = new Uint8Array(512), q = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
  for (let i = 0; i < 512; i++) p[i] = q[i & 255];
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10), lerp = (a, b, t) => a + t * (b - a);
  const g2 = (h, x, y) => ((h & 1) ? -x : x) + ((h & 2) ? -y : y);
  const g3 = (h, x, y, z) => { const u = (h & 15) < 8 ? x : y, v = (h & 15) < 4 ? y : (h & 15) === 12 || (h & 15) === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
  return {
    n2(x, y) {
      const X = Math.floor(x) & 255, Y = Math.floor(y) & 255; x -= Math.floor(x); y -= Math.floor(y); const u = fade(x), v = fade(y);
      const a = p[X] + Y, b = p[X + 1] + Y;
      return lerp(lerp(g2(p[a], x, y), g2(p[b], x - 1, y), u), lerp(g2(p[a + 1], x, y - 1), g2(p[b + 1], x - 1, y - 1), u), v);
    },
    n3(x, y, z) {
      const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255; x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
      const u = fade(x), v = fade(y), w = fade(z), A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, Bq = p[X + 1] + Y, BA = p[Bq] + Z, BB = p[Bq + 1] + Z;
      return lerp(lerp(lerp(g3(p[AA], x, y, z), g3(p[BA], x - 1, y, z), u), lerp(g3(p[AB], x, y - 1, z), g3(p[BB], x - 1, y - 1, z), u), v),
        lerp(lerp(g3(p[AA + 1], x, y, z - 1), g3(p[BA + 1], x - 1, y, z - 1), u), lerp(g3(p[AB + 1], x, y - 1, z - 1), g3(p[BB + 1], x - 1, y - 1, z - 1), u), v), w);
    }
  };
}
// a quick, repeatable 0..1 number for a spot (trees, ores, flowers)
const hash = (seed, x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(seed, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const ckey = (cx, cz) => `${cx},${cz}`;
export const idx = (x, y, z) => x + z * CH + y * CH * CH;

/** The world for one seed: terrain on demand, plus everyone's changes on top. */
export function makeWorld(seed, { keep = 600 } = {}) {
  const nA = perlin(seed), nB = perlin(seed + 101), nC = perlin(seed + 202), nD = perlin(seed + 303), nE = perlin(seed + 404);
  const fbm = (n, x, z, oct) => { let s = 0, a = 1, f = 1, t = 0; for (let i = 0; i < oct; i++) { s += a * n.n2(x * f, z * f); t += a; a *= 0.5; f *= 2; } return s / t; };
  const colCache = new Map();
  /** What a column looks like: its ground height and its biome. */
  function column(x, z) {
    const k = x * 73856093 ^ z * 19349663; const hit = colCache.get(k); if (hit && hit.x === x && hit.z === z) return hit;
    const cont = fbm(nA, x / 260, z / 260, 4), hills = fbm(nB, x / 70, z / 70, 3), ridge = 1 - Math.abs(fbm(nC, x / 160, z / 160, 3) * 2);
    const temp = nD.n2(x / 420 + 50, z / 420 - 30) * 1.6, wet = nE.n2(x / 380 - 70, z / 380 + 20) * 1.6;
    let h = SEA + 4 + cont * 24 + hills * 6 + Math.max(0, ridge - 0.55) * 46 * Math.max(0, cont + 0.35);
    h = Math.max(3, Math.min(H - 8, Math.round(h)));
    const biome = h <= SEA + 1 ? (h < SEA - 2 ? "sea" : "beach") : temp > 0.32 && wet < 0.1 ? "desert" : temp < -0.42 ? "tundra" : wet > 0.2 ? "forest" : "plains";
    const c = { x, z, h, biome, peak: h > SEA + 24 };
    if (colCache.size > 40_000) colCache.clear();
    colCache.set(k, c); return c;
  }
  const chunks = new Map(), edits = new Map(); // edits: chunk key -> Map(local index -> block)
  function put(d, cx, cz, x, y, z, id, onlyAir = true) {
    const lx = x - cx * CH, lz = z - cz * CH;
    if (lx < 0 || lz < 0 || lx >= CH || lz >= CH || y < 1 || y >= H) return;
    const i = idx(lx, y, lz); if (!onlyAir || d[i] === 0 || BLOCKS[d[i]]?.see || BLOCKS[d[i]]?.cross) d[i] = id;
  }
  function tree(d, cx, cz, x, y, z, kind, r) {
    if (kind === "oak") {
      const t = 4 + Math.floor(r * 3);
      for (let dy = t - 2; dy <= t + 1; dy++) { const rad = dy >= t ? 1 : 2; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) if (Math.abs(dx) + Math.abs(dz) < rad * 2 || dy < t) put(d, cx, cz, x + dx, y + dy, z + dz, B.LEAVES); }
      for (let dy = 0; dy < t; dy++) put(d, cx, cz, x, y + dy, z, B.OAK, false);
    } else if (kind === "spruce") {
      const t = 6 + Math.floor(r * 4);
      // layered like a Christmas tree: wide, narrow, wide, narrow, then a point
      for (let dy = 2; dy <= t + 1; dy++) { const rad = dy > t - 1 ? (dy > t ? 0 : 1) : (t - dy) % 2 === 0 ? 2 : 1; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) if (Math.abs(dx) + Math.abs(dz) <= (rad === 2 ? 3 : rad)) put(d, cx, cz, x + dx, y + dy, z + dz, B.NEEDLES); }
      for (let dy = 0; dy < t; dy++) put(d, cx, cz, x, y + dy, z, B.SPRUCE, false);
    } else if (kind === "palm") {
      const t = 5 + Math.floor(r * 3), lean = r > 0.5 ? 1 : -1;
      let px = x; for (let dy = 0; dy < t; dy++) { if (dy === Math.floor(t / 2)) px += lean; put(d, cx, cz, px, y + dy, z, B.PALM, false); }
      const top = y + t; put(d, cx, cz, px, top, z, B.FRONDS);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { put(d, cx, cz, px + dx, top, z + dz, B.FRONDS); put(d, cx, cz, px + dx * 2, top - 1, z + dz * 2, B.FRONDS); put(d, cx, cz, px + dx * 3, top - 1, z + dz * 3, B.FRONDS); }
    } else if (kind === "cactus") {
      const t = 2 + Math.floor(r * 3); for (let dy = 0; dy < t; dy++) put(d, cx, cz, x, y + dy, z, B.CACTUS, false);
    }
  }
  function generate(cx, cz) {
    const d = new Uint8Array(CH * CH * H);
    for (let lz = 0; lz < CH; lz++) for (let lx = 0; lx < CH; lx++) {
      const x = cx * CH + lx, z = cz * CH + lz, c = column(x, z), h = c.h;
      const topB = c.biome === "desert" || c.biome === "beach" ? B.SAND : c.biome === "sea" ? (hash(seed, x, 7, z) < 0.5 ? B.SAND : B.DIRT) : c.biome === "tundra" || c.peak ? B.SNOW : B.GRASS;
      const fill = topB === B.SAND ? B.SAND : topB === B.SNOW && c.peak ? B.STONE : B.DIRT;
      d[idx(lx, 0, lz)] = B.BEDROCK;
      for (let y = 1; y <= h; y++) {
        let id = y === h ? topB : y > h - 4 ? fill : B.STONE;
        if (id === B.STONE) {
          const o = hash(seed, x, y, z);
          if (y < 12 && o < 0.004) id = B.GOLD_ORE; else if (y < SEA && o < 0.012) id = B.IRON_ORE; else if (o < 0.022) id = B.COAL_ORE;
          // the odd lump of coal or iron comes in a little vein
          else if (o < 0.08 && hash(seed, x >> 1, y >> 1, z >> 1) < 0.04) id = y < SEA - 4 ? B.IRON_ORE : B.COAL_ORE;
        }
        // caves: long winding tunnels where two noise fields both come close to zero
        if (y > 1 && y < h - 3 || (y >= h - 3 && y > SEA + 1 && y < h - 1)) {
          const a = nA.n3(x / 22, y / 14, z / 22), b2 = nB.n3(x / 22 + 31, y / 14, z / 22 - 17);
          if (a * a + b2 * b2 < 0.0055 + (y < 14 ? 0.004 : 0)) id = y <= 5 ? B.LAVA : 0;
        }
        d[idx(lx, y, lz)] = id;
      }
      for (let y = h + 1; y <= SEA; y++) d[idx(lx, y, lz)] = B.WATER;
      // plants on top
      if (h > SEA && topB === B.GRASS) {
        const o = hash(seed, x, 999, z);
        if (o < 0.08) d[idx(lx, h + 1, lz)] = B.TALL_GRASS; else if (o < 0.088) d[idx(lx, h + 1, lz)] = B.ROSE; else if (o < 0.097) d[idx(lx, h + 1, lz)] = B.DANDELION;
      }
    }
    // trees: look a few blocks past the edges too, so a tree next door can lean its leaves over
    for (let z = cz * CH - 3; z < cz * CH + CH + 3; z++) for (let x = cx * CH - 3; x < cx * CH + CH + 3; x++) {
      const c = column(x, z); if (c.h <= SEA) continue;
      const o = hash(seed, x, 4242, z), r = hash(seed, x, 77, z);
      const kind = c.biome === "forest" ? (o < 0.045 ? "oak" : null) : c.biome === "plains" ? (o < 0.006 ? "oak" : null) : c.biome === "tundra" ? (!c.peak && o < 0.02 ? "spruce" : null) : c.biome === "desert" ? (o < 0.006 ? "cactus" : null) : c.biome === "beach" ? (o < 0.012 ? "palm" : null) : null;
      if (!kind) continue;
      tree(d, cx, cz, x, c.h + 1, z, kind, r);
    }
    // people's changes go on last
    const e = edits.get(ckey(cx, cz)); if (e) for (const [i, id] of e) d[i] = id;
    return d;
  }
  function chunk(cx, cz) {
    const k = ckey(cx, cz); let c = chunks.get(k);
    if (c) { chunks.delete(k); chunks.set(k, c); return c; }
    c = generate(cx, cz); chunks.set(k, c);
    if (chunks.size > keep) chunks.delete(chunks.keys().next().value);
    return c;
  }
  const get = (x, y, z) => {
    if (y < 0) return B.BEDROCK; if (y >= H) return 0;
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH);
    return chunk(cx, cz)[idx(x - cx * CH, y, z - cz * CH)];
  };
  /** Change a block (and remember it). */
  function set(x, y, z, id) {
    if (y < 1 || y >= H) return false;
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH), k = ckey(cx, cz), i = idx(x - cx * CH, y, z - cz * CH);
    let e = edits.get(k); if (!e) edits.set(k, (e = new Map()));
    e.set(i, id); const c = chunks.get(k); if (c) c[i] = id;
    return true;
  }
  /** The top block you could stand on in a column, or -1. */
  function ground(x, z, from = H - 1) { for (let y = Math.min(H - 1, from); y > 0; y--) if (solid(get(x, y, z))) return y; return -1; }
  // every change, flat: [x, y, z, id, ...] for saving and for sending to someone who just arrived
  function packEdits() {
    const out = [];
    for (const [k, e] of edits) { const [cx, cz] = k.split(",").map(Number); for (const [i, id] of e) { const x = i % CH, z = Math.floor(i / CH) % CH, y = Math.floor(i / (CH * CH)); out.push(cx * CH + x, y, cz * CH + z, id); } }
    return out;
  }
  function loadEdits(list) { for (let i = 0; i + 3 < list.length; i += 4) set(list[i], list[i + 1], list[i + 2], list[i + 3]); }
  const editCount = () => { let n = 0; for (const e of edits.values()) n += e.size; return n; };
  /** A good spot to stand near (x, z): dry land with headroom. */
  function spawnNear(x0, z0) {
    for (let r = 0; r < 400; r += 4) for (let a = 0; a < 8; a++) {
      const x = Math.round(x0 + Math.cos(a * 0.785) * r), z = Math.round(z0 + Math.sin(a * 0.785) * r), g = ground(x, z);
      if (g > SEA && get(x, g + 1, z) !== B.WATER && !solid(get(x, g + 1, z)) && !solid(get(x, g + 2, z))) return [x + 0.5, g + 1, z + 0.5];
    }
    return [x0 + 0.5, H - 2, z0 + 0.5];
  }
  return { seed, column, chunk, get, set, ground, packEdits, loadEdits, editCount, spawnNear, chunks, edits, hasChunk: (cx, cz) => chunks.has(ckey(cx, cz)), dropChunk: (cx, cz) => chunks.delete(ckey(cx, cz)) };
}

/** Does a box (feet at x, y, z; w wide, h tall) overlap any solid block? */
export function boxHits(world, x, y, z, w, h) {
  const r = w / 2;
  for (let by = Math.floor(y); by <= Math.floor(y + h - 0.001); by++)
    for (let bx = Math.floor(x - r); bx <= Math.floor(x + r - 0.001); bx++)
      for (let bz = Math.floor(z - r); bz <= Math.floor(z + r - 0.001); bz++) if (solid(world.get(bx, by, bz))) return true;
  return false;
}
/** Move a body through the blocks one axis at a time. Returns whether it's standing on something and whether it bumped a wall. */
export function moveBody(world, b, dx, dy, dz, w, h) {
  let ground = false, wall = false;
  if (dy) { if (!boxHits(world, b.x, b.y + dy, b.z, w, h)) b.y += dy; else { if (dy < 0) { ground = true; b.y = Math.floor(b.y + 0.001); if (boxHits(world, b.x, b.y, b.z, w, h)) b.y = Math.ceil(b.y); } b.vy = 0; } }
  if (dx) { if (!boxHits(world, b.x + dx, b.y, b.z, w, h)) b.x += dx; else { wall = true; b.vx = 0; } }
  if (dz) { if (!boxHits(world, b.x, b.y, b.z + dz, w, h)) b.z += dz; else { wall = true; b.vz = 0; } }
  return { ground, wall };
}
/** Walk a ray through the grid; calls hit(x, y, z, face) for each block it enters until hit returns true. */
export function raycast(ox, oy, oz, dx, dy, dz, max, hit) {
  let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
  const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
  const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
  let tx = dx ? (sx > 0 ? x + 1 - ox : ox - x) * tdx : Infinity, ty = dy ? (sy > 0 ? y + 1 - oy : oy - y) * tdy : Infinity, tz = dz ? (sz > 0 ? z + 1 - oz : oz - z) * tdz : Infinity;
  let face = null, t = 0;
  while (t <= max) {
    if (hit(x, y, z, face, t)) return true;
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; face = [-sx, 0, 0]; }
    else if (ty < tz) { y += sy; t = ty; ty += tdy; face = [0, -sy, 0]; }
    else { z += sz; t = tz; tz += tdz; face = [0, 0, -sz]; }
  }
  return false;
}
export { LOOT, RARITY };
