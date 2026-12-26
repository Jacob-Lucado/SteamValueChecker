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
export const B = { AIR: 0, STONE: 1, DIRT: 2, GRASS: 3, OAK: 4, LEAVES: 5, WATER: 6, SAND: 7, SNOW: 8, PLANKS: 9, GLASS: 10, TORCH: 11, CACTUS: 12, SPRUCE: 13, NEEDLES: 14, PALM: 15, FRONDS: 16, COAL_ORE: 17, IRON_ORE: 18, GOLD_ORE: 19, ROSE: 20, DANDELION: 21, TALL_GRASS: 22, LAVA: 23, BEDROCK: 24, COBBLE: 25, BRICK: 26, CRATE: 27, FARMLAND: 28, SPROUT: 29, CROP: 30, WHEAT: 31, BED: 32, DOOR: 33, DOOR_TOP: 34, DOOR_OPEN: 35, DOOR_OPEN_TOP: 36,
  MOSSY_COBBLE: 37, STONE_BRICK: 38, MOSSY_BRICK: 39, SANDSTONE: 40, ICE: 41, MUD: 42, TERRA_RED: 43, TERRA_ORANGE: 44, TERRA_YELLOW: 45, TERRA_BROWN: 46, JUNGLE_LOG: 47, JUNGLE_LEAVES: 48,
  CHERRY_LOG: 49, CHERRY_LEAVES: 50, MYCELIUM: 51, MUSH_STEM: 52, RED_CAP: 53, BROWN_CAP: 54, RED_MUSHROOM: 55, BROWN_MUSHROOM: 56, VINE: 57, DEAD_BUSH: 58, BAMBOO: 59, MELON: 60, PUMPKIN: 61,
  JACK_O_LANTERN: 62, LANTERN: 63, BASALT: 64, MAGMA: 65, OBSIDIAN: 66, DIAMOND_ORE: 67, RUBY_ORE: 68, AMETHYST: 69, BOOKSHELF: 70, WOOL: 71, WOOL_RED: 72, WOOL_BLUE: 73, WOOL_GREEN: 74,
  WOOL_YELLOW: 75, WOOL_BLACK: 76, TNT: 77, LOOT_CHEST: 78, PACKED_ICE: 79 };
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
  36: { name: "Door", tex: [0, 12], hard: 0.9, tool: "axe", sound: "wood", door: "top", open: true, solid: false, panel: true, drop: 33 },
  // ---- the big update: new building blocks, new biomes' blocks, new ores, and things that go boom ----
  37: { name: "Mossy Cobblestone", tex: [6, 0], hard: 1.6, tool: "pick", sound: "stone" },
  38: { name: "Stone Bricks", tex: [7, 0], hard: 1.8, tool: "pick", sound: "stone" },
  39: { name: "Mossy Stone Bricks", tex: [8, 0], hard: 1.8, tool: "pick", sound: "stone" },
  40: { name: "Sandstone", tex: [9, 0], top: [10, 0], hard: 1.0, tool: "pick", sound: "stone" },
  41: { name: "Ice", tex: [11, 0], hard: 0.5, see: true, drop: null, sound: "glass" },
  42: { name: "Mud", tex: [12, 0], hard: 0.5, tool: "shovel", sound: "dirt" },
  43: { name: "Red Terracotta", tex: [13, 0], hard: 1.3, tool: "pick", sound: "stone" },
  44: { name: "Orange Terracotta", tex: [14, 0], hard: 1.3, tool: "pick", sound: "stone" },
  45: { name: "Yellow Terracotta", tex: [15, 0], hard: 1.3, tool: "pick", sound: "stone" },
  46: { name: "Brown Terracotta", tex: [4, 1], hard: 1.3, tool: "pick", sound: "stone" },
  47: { name: "Jungle Log", tex: [5, 1], top: [6, 1], hard: 1.6, tool: "axe", sound: "wood" },
  48: { name: "Jungle Leaves", tex: [7, 1], hard: 0.25, see: true, drop: null, sound: "leaves" },
  49: { name: "Cherry Log", tex: [8, 1], top: [9, 1], hard: 1.6, tool: "axe", sound: "wood" },
  50: { name: "Cherry Blossoms", tex: [10, 1], hard: 0.25, see: true, drop: null, sound: "leaves" },
  51: { name: "Mycelium", tex: [11, 1], top: [12, 1], bottom: [1, 0], hard: 0.6, tool: "shovel", drop: B_DIRT, sound: "grass" },
  52: { name: "Mushroom Stem", tex: [13, 1], top: [14, 1], hard: 0.6, tool: "axe", sound: "wood" },
  53: { name: "Red Mushroom Cap", tex: [15, 1], hard: 0.4, tool: "axe", drop: 55, sound: "wood" },
  54: { name: "Brown Mushroom Cap", tex: [4, 2], hard: 0.4, tool: "axe", drop: 56, sound: "wood" },
  55: { name: "Red Mushroom", tex: [5, 2], cross: true, solid: false, hard: 0, sound: "grass" },
  56: { name: "Brown Mushroom", tex: [6, 2], cross: true, solid: false, hard: 0, sound: "grass" },
  57: { name: "Vines", tex: [7, 2], cross: true, solid: false, hard: 0, drop: null, hang: true, sound: "leaves" },
  58: { name: "Dead Bush", tex: [8, 2], cross: true, solid: false, hard: 0, drop: 100, sound: "grass" },
  59: { name: "Bamboo", tex: [9, 2], cross: true, solid: false, hard: 0.2, sound: "wood", stackUp: true },
  60: { name: "Melon", tex: [10, 2], top: [11, 2], hard: 0.8, tool: "axe", drop: 138, sound: "wood" },
  61: { name: "Pumpkin", tex: [12, 2], top: [13, 2], hard: 0.8, tool: "axe", sound: "wood" },
  62: { name: "Jack o'Lantern", tex: [12, 2], front: [14, 2], top: [13, 2], hard: 0.8, tool: "axe", light: 1, sound: "wood" },
  63: { name: "Lantern", tex: [15, 2], cross: true, solid: false, hard: 0.3, light: 1, sound: "glass" },
  64: { name: "Basalt", tex: [4, 3], top: [5, 3], hard: 1.6, tool: "pick", sound: "stone" },
  65: { name: "Magma Block", tex: [6, 3], hard: 1.2, tool: "pick", light: 1, glow: true, sound: "stone" },
  66: { name: "Obsidian", tex: [7, 3], hard: 30, tool: "pick", sound: "stone" },
  67: { name: "Diamond Ore", tex: [8, 3], hard: 3.2, tool: "pick", drop: 126, sound: "stone" },
  68: { name: "Ruby Ore", tex: [9, 3], hard: 3.0, tool: "pick", drop: 125, sound: "stone" },
  69: { name: "Amethyst", tex: [10, 3], hard: 1.4, tool: "pick", light: 1, glow: true, sound: "glass" },
  70: { name: "Bookshelf", tex: [11, 3], top: [3, 3], hard: 1.2, tool: "axe", sound: "wood" },
  71: { name: "White Wool", tex: [12, 3], hard: 0.6, sound: "leaves" },
  72: { name: "Red Wool", tex: [13, 3], hard: 0.6, sound: "leaves" },
  73: { name: "Blue Wool", tex: [14, 3], hard: 0.6, sound: "leaves" },
  74: { name: "Green Wool", tex: [15, 3], hard: 0.6, sound: "leaves" },
  75: { name: "Yellow Wool", tex: [4, 4], hard: 0.6, sound: "leaves" },
  76: { name: "Black Wool", tex: [5, 4], hard: 0.6, sound: "leaves" },
  // right-click to light it; three seconds later, it isn't there and neither is anything near it
  77: { name: "TNT", tex: [6, 4], top: [7, 4], hard: 0.3, sound: "grass", tnt: true },
  // found in villages, towers, pyramids and dungeons: full of something the first time it's opened
  78: { name: "Old Chest", tex: [4, 12], top: [2, 12], front: [3, 12], hard: 1.2, tool: "axe", sound: "wood", chest: true, loot: true, drop: 27 },
  79: { name: "Packed Ice", tex: [8, 4], hard: 0.8, tool: "pick", sound: "glass" }
};
for (const [id, b] of Object.entries(BLOCKS)) { b.id = Number(id); b.solid ??= true; b.top ??= b.tex; b.bottom ??= b.top === b.tex ? b.tex : b.top; }
export const solid = id => id !== 0 && BLOCKS[id]?.solid === true;
export const opaque = id => id !== 0 && BLOCKS[id] && BLOCKS[id].solid && !BLOCKS[id].see;
export const breakable = id => id !== 0 && Number.isFinite(BLOCKS[id]?.hard);
// the plants and torches only stand on something solid (vines hang, and bamboo stacks on bamboo)
export const needsFloor = id => Boolean(BLOCKS[id]?.cross) && !BLOCKS[id]?.hang;
export const isLight = id => Boolean(BLOCKS[id]?.light) && !BLOCKS[id]?.liquid;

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
  124: { name: "Arrow", tex: [4, 15] },
  125: { name: "Ruby", tex: [9, 4] },
  126: { name: "Diamond", tex: [10, 4] },
  127: { name: "Iron Pickaxe", tex: [11, 4], tool: "pick", speed: 6.5, dmg: 4, stack: 1 },
  128: { name: "Iron Axe", tex: [12, 4], tool: "axe", speed: 6.5, dmg: 6, stack: 1 },
  129: { name: "Iron Shovel", tex: [13, 4], tool: "shovel", speed: 6.5, dmg: 3, stack: 1 },
  130: { name: "Diamond Pickaxe", tex: [14, 4], tool: "pick", speed: 10, dmg: 5, stack: 1 },
  131: { name: "Diamond Axe", tex: [15, 4], tool: "axe", speed: 10, dmg: 8, stack: 1 },
  132: { name: "Diamond Shovel", tex: [4, 5], tool: "shovel", speed: 10, dmg: 4, stack: 1 },
  133: { name: "Diamond Helmet", tex: [5, 5], armor: "head", def: 0.16, stack: 1 },
  134: { name: "Diamond Chestplate", tex: [6, 5], armor: "chest", def: 0.3, stack: 1 },
  135: { name: "Diamond Leggings", tex: [7, 5], armor: "legs", def: 0.22, stack: 1 },
  136: { name: "Diamond Boots", tex: [8, 5], armor: "feet", def: 0.14, stack: 1 },
  137: { name: "Apple", tex: [9, 5], food: 4 },
  138: { name: "Melon Slice", tex: [10, 5], food: 2 },
  139: { name: "Pumpkin Pie", tex: [11, 5], food: 8 },
  140: { name: "Mushroom Stew", tex: [12, 5], food: 7, stack: 1 },
  141: { name: "Raw Fish", tex: [13, 5], food: 2 },
  142: { name: "Cooked Fish", tex: [14, 5], food: 6 },
  // right-click water with it and wait for a bite
  143: { name: "Fishing Rod", tex: [15, 5], stack: 1, rod: true, dmg: 1 },
  144: { name: "Bone", tex: [4, 6] },
  145: { name: "Slimeball", tex: [5, 6] },
  146: { name: "String", tex: [6, 6] },
  147: { name: "Blast Powder", tex: [7, 6] },
  // hold these to use them: the boat floats you over water, the glider opens when you fall
  148: { name: "Boat", icon: "boat", iconColor: "#c98a4b", stack: 1, boat: true, dmg: 1 },
  149: { name: "Glider", icon: "glider", iconColor: "#ff8a5c", stack: 1, glider: true, dmg: 1 }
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
  { out: [114, 1], need: [[102, 4]] },
  { out: [127, 1], need: [[102, 3], [100, 2]] },
  { out: [128, 1], need: [[102, 3], [100, 2]] },
  { out: [129, 1], need: [[102, 1], [100, 2]] },
  { out: [130, 1], need: [[126, 3], [100, 2]] },
  { out: [131, 1], need: [[126, 3], [100, 2]] },
  { out: [132, 1], need: [[126, 1], [100, 2]] },
  { out: [133, 1], need: [[126, 5]] },
  { out: [134, 1], need: [[126, 8]] },
  { out: [135, 1], need: [[126, 7]] },
  { out: [136, 1], need: [[126, 4]] },
  { out: ["w", 1, "21", "epic"], need: [[126, 3], [103, 2], [100, 1]] },
  { out: [143, 1], need: [[100, 3], [146, 2]] },
  { out: [148, 1], need: [[B.PLANKS, 6], [100, 2]] },
  { out: [149, 1], need: [[100, 4], [120, 5]] },
  { out: [123, 1], need: [[100, 3], [146, 3]] },
  { out: [B.TNT, 1], need: [[147, 4], [B.SAND, 4]] },
  { out: [B.STONE_BRICK, 4], need: [[B.STONE, 4]] },
  { out: [B.MOSSY_BRICK, 2], need: [[B.STONE_BRICK, 2], [B.MUD, 1]] },
  { out: [B.MOSSY_COBBLE, 2], need: [[B.COBBLE, 2], [B.MUD, 1]] },
  { out: [B.SANDSTONE, 2], need: [[B.SAND, 4]] },
  { out: [B.PACKED_ICE, 1], need: [[B.SNOW, 4]] },
  { out: [B.PLANKS, 4], need: [[B.JUNGLE_LOG, 1]], alt: [[[B.CHERRY_LOG, 1]], [[B.MUSH_STEM, 1]]] },
  { out: [B.LANTERN, 2], need: [[102, 1], [B.TORCH, 2]] },
  { out: [B.JACK_O_LANTERN, 1], need: [[B.PUMPKIN, 1], [B.TORCH, 1]] },
  { out: [B.BOOKSHELF, 1], need: [[B.PLANKS, 6], [107, 3]] },
  { out: [B.WOOL, 1], need: [[120, 2]] },
  { out: [B.WOOL_RED, 1], need: [[B.WOOL, 1], [B.ROSE, 1]] },
  { out: [B.WOOL_YELLOW, 1], need: [[B.WOOL, 1], [B.DANDELION, 1]] },
  { out: [B.WOOL_BLUE, 1], need: [[B.WOOL, 1], [B.AMETHYST, 1]] },
  { out: [B.WOOL_GREEN, 1], need: [[B.WOOL, 1], [B.CACTUS, 1]] },
  { out: [B.WOOL_BLACK, 1], need: [[B.WOOL, 1], [101, 1]] },
  { out: [B.TERRA_RED, 4], need: [[B.MUD, 2], [B.SAND, 2], [B.ROSE, 1]] },
  { out: [139, 1], need: [[B.PUMPKIN, 1], [107, 2]] },
  { out: [140, 1], need: [[B.RED_MUSHROOM, 1], [B.BROWN_MUSHROOM, 1]] },
  { out: [142, 1], need: [[141, 1], [101, 1]], note: "Cooked over coal" },
  { out: [B.GLASS, 4], need: [[B.ICE, 1]], alt: [[[B.PACKED_ICE, 1]]] }
];
// villagers trade for rubies; you can earn them by selling what you've gathered
export const TRADES = [
  { give: [[107, 10]], get: [125, 1] }, { give: [[101, 8]], get: [125, 1] }, { give: [[102, 3]], get: [125, 2] }, { give: [[120, 6]], get: [125, 1] }, { give: [[144, 6]], get: [125, 1] }, { give: [[141, 4]], get: [125, 1] },
  { give: [[125, 1]], get: [108, 3] }, { give: [[125, 1]], get: [B.TORCH, 8] }, { give: [[125, 2]], get: [137, 6] }, { give: [[125, 3]], get: [110, 1] }, { give: [[125, 4]], get: [124, 16] },
  { give: [[125, 5]], get: [143, 1] }, { give: [[125, 6]], get: [127, 1] }, { give: [[125, 8]], get: [B.LANTERN, 6] }, { give: [[125, 10]], get: [B.TNT, 2] }, { give: [[125, 14]], get: [126, 1] },
  // the farmers and fishers buy what you've got lying around, and sell the odd useful thing
  { give: [[141, 8]], get: [125, 1] }, { give: [[B.PUMPKIN, 4]], get: [125, 1] }, { give: [[138, 12]], get: [125, 1] }, { give: [[146, 8]], get: [125, 1] }, { give: [[147, 6]], get: [125, 2] }, { give: [[103, 4]], get: [125, 3] },
  { give: [[125, 1]], get: [142, 4] }, { give: [[125, 2]], get: [139, 3] }, { give: [[125, 2]], get: [B.GLASS, 8] }, { give: [[125, 3]], get: [B.BOOKSHELF, 2] },
  { give: [[125, 4]], get: [B.WOOL_RED, 8] }, { give: [[125, 4]], get: [B.WOOL_BLUE, 8] }, { give: [[125, 7]], get: [111, 1] }, { give: [[125, 9]], get: [112, 1] }, { give: [[125, 20]], get: [134, 1] }
];

// ---- monsters (they only come out at night, and burn up at sunrise) ----
export const MOBS = {
  zombie: { name: "Zombie", hp: 20, speed: 2.1, dmg: 3, reach: 1.4, every: 1.1, w: 0.6, h: 1.8 },
  skeleton: { name: "Skeleton", hp: 18, speed: 2.6, dmg: 3, reach: 1.5, every: 1.0, w: 0.6, h: 1.8, model: "Skeleton_Minion", gear: { r: "Skeleton_Blade" } },
  brute: { name: "Skeleton Warrior", hp: 40, speed: 2.0, dmg: 5, reach: 1.7, every: 1.5, w: 0.7, h: 1.9, model: "Skeleton_Warrior", gear: { r: "Skeleton_Axe", l: "Skeleton_Shield_Small_A" } },
  archer: { name: "Skeleton Archer", hp: 16, speed: 2.3, dmg: 3, reach: 14, keep: 7, every: 2.2, w: 0.6, h: 1.8, shot: 18, model: "Skeleton_Rogue", gear: { r: "Skeleton_Crossbow" } },
  spider: { name: "Spider", hp: 14, speed: 3.6, dmg: 2, reach: 1.5, every: 0.8, w: 1.2, h: 0.8, blocky: true },
  // creeps up close, hisses, and blows a hole in the ground (and in you)
  boomer: { name: "Boomer", hp: 20, speed: 2.3, dmg: 0, reach: 2.2, every: 9, w: 0.6, h: 1.7, blocky: true, fuse: 1.6, blast: 3 },
  mummy: { name: "Mummy", hp: 24, speed: 2.0, dmg: 4, reach: 1.4, every: 1.1, w: 0.6, h: 1.8, zed: true },
  slime: { name: "Slime", hp: 16, speed: 2.2, dmg: 3, reach: 1.4, every: 1.0, w: 1.0, h: 1.0, blocky: true, hops: true, day: true },
  slimelet: { name: "Little Slime", hp: 5, speed: 2.6, dmg: 1, reach: 1.0, every: 1.0, w: 0.5, h: 0.5, blocky: true, hops: true, day: true },
  // up in the snow the skeletons are frozen through; their arrows leave you chilled and slow for a few seconds
  frost: { name: "Frost Archer", hp: 18, speed: 2.3, dmg: 3, reach: 15, keep: 7, every: 2.0, w: 0.6, h: 1.8, shot: 20, model: "Skeleton_Rogue", gear: { r: "Skeleton_Crossbow" }, tint: 0x9fd8ff, chill: 3500 },
  // the dead that come up out of the water by the shore and in the swamps
  drowned: { name: "Drowned", hp: 22, speed: 2.1, dmg: 4, reach: 1.4, every: 1.1, w: 0.6, h: 1.8, zed: true, tint: 0x86c2b0, swims: true },
  // the Blood Moon's worst: a giant of bone that shakes the ground when it lands a blow
  colossus: { name: "Bone Colossus", hp: 320, speed: 1.9, dmg: 9, reach: 3.2, every: 2.4, w: 1.6, h: 4.6, model: "Skeleton_Warrior", gear: { r: "Skeleton_Axe", l: "Skeleton_Shield_Large_A" }, size: 4.6, boss: true, day: true }
};

// ---- animals: they wander about by day, and run when they're hit ----
export const ANIMALS = {
  cow: { name: "Cow", hp: 10, speed: 1.1, w: 0.9, h: 1.4, drops: [[116, 1, 3, 1], [120, 0, 1, 0.2]] },
  pig: { name: "Pig", hp: 10, speed: 1.2, w: 0.9, h: 0.9, drops: [[116, 1, 3, 1]] },
  sheep: { name: "Sheep", hp: 8, speed: 1.1, w: 0.9, h: 1.3, drops: [[120, 1, 3, 1], [116, 1, 2, 0.8]] },
  chicken: { name: "Chicken", hp: 4, speed: 1.3, w: 0.5, h: 0.7, drops: [[116, 1, 1, 1], [118, 1, 2, 0.5]] },
  // give a wolf some meat and it's yours: it follows you and bites whatever's after you
  wolf: { name: "Wolf", hp: 16, speed: 1.6, w: 0.6, h: 0.85, drops: [[144, 0, 2, 0.6]], tamable: true, feeds: [116, 117], fights: true, wild: ["forest", "tundra", "plains", "cherry"] },
  // apples or wheat win a horse over; then climb on
  horse: { name: "Horse", hp: 24, speed: 1.5, w: 0.9, h: 1.7, drops: [[116, 1, 2, 0.6]], tamable: true, feeds: [137, 107], rides: true, wild: ["plains", "savanna", "desert", "cherry"] }
};
// villagers live in villages and trade rubies (they're never spawned out in the wild)
export const PEOPLE = { villager: { name: "Villager", hp: 20, speed: 0.9, w: 0.6, h: 1.85, drops: [], villager: true } };
for (const [k, a] of Object.entries(ANIMALS)) { a.passive = true; MOBS[k] = a; }
for (const [k, a] of Object.entries(PEOPLE)) { a.passive = true; a.blocky = true; MOBS[k] = a; }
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
// classic: for worlds made before the big update, the land within r of (x, z) keeps its old shape so nothing anyone
// built ends up floating or buried; the new biomes and structures start out past that ring.
export function makeWorld(seed, { keep = 600, classic = null } = {}) {
  const old = (x, z) => Boolean(classic) && (x - classic.x) ** 2 + (z - classic.z) ** 2 < classic.r ** 2;
  const nA = perlin(seed), nB = perlin(seed + 101), nC = perlin(seed + 202), nD = perlin(seed + 303), nE = perlin(seed + 404), nF = perlin(seed + 505), nG = perlin(seed + 606);
  const fbm = (n, x, z, oct) => { let s = 0, a = 1, f = 1, t = 0; for (let i = 0; i < oct; i++) { s += a * n.n2(x * f, z * f); t += a; a *= 0.5; f *= 2; } return s / t; };
  const colCache = new Map();
  /** What a column looks like: its ground height and its biome. */
  function column(x, z) {
    const k = x * 73856093 ^ z * 19349663; const hit = colCache.get(k); if (hit && hit.x === x && hit.z === z) return hit;
    const cont = fbm(nA, x / 260, z / 260, 4), hills = fbm(nB, x / 70, z / 70, 3), ridge = 1 - Math.abs(fbm(nC, x / 160, z / 160, 3) * 2);
    const temp = nD.n2(x / 420 + 50, z / 420 - 30) * 1.6, wet = nE.n2(x / 380 - 70, z / 380 + 20) * 1.6;
    let h = SEA + 4 + cont * 24 + hills * 6 + Math.max(0, ridge - 0.55) * 46 * Math.max(0, cont + 0.35);
    // swamps sit low and soggy; badlands rise in flat-topped steps
    const fresh = !old(x, z), swampy = fresh && wet > 0.38 && temp > -0.25 && temp < 0.32, mesa = fresh && temp > 0.42 && wet < -0.18;
    if (swampy) h = SEA + (h - SEA) * 0.25 + (nF.n2(x / 9, z / 9) * 1.6);
    if (mesa) { const lift = Math.max(0, nF.n2(x / 60, z / 60) + 0.15) * 26; h = h + lift; h = Math.floor(h / 4) * 4 + (h % 4 > 2.6 ? 1 : 0); }
    h = Math.max(3, Math.min(H - 8, Math.round(h)));
    const odd = nG.n2(x / 300 + 9, z / 300 - 4);
    let biome = h <= SEA + 1 ? (h < SEA - 2 ? "sea" : swampy ? "swamp" : "beach") : mesa ? "badlands" : temp > 0.32 && wet < 0.1 ? "desert" : temp < -0.42 ? "tundra"
      : swampy ? "swamp" : fresh && temp > 0.3 && wet > 0.22 ? "jungle" : wet > 0.2 ? "forest" : "plains";
    if (fresh && odd > 0.58 && h > SEA + 1 && biome !== "desert" && biome !== "badlands") biome = "mushroom";
    else if (fresh && odd < -0.5 && (biome === "plains" || biome === "forest")) biome = "cherry";
    const c = { x, z, h, biome, peak: h > SEA + 24 && biome !== "badlands" };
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
    } else if (kind === "jungle") {
      // tall, with a wide crown and vines hanging off it
      const t = 8 + Math.floor(r * 6);
      for (let dy = t - 3; dy <= t + 1; dy++) { const rad = dy >= t ? 2 : 3; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) if (dx * dx + dz * dz <= rad * rad + 1) put(d, cx, cz, x + dx, y + dy, z + dz, B.JUNGLE_LEAVES); }
      for (let dy = 0; dy < t; dy++) put(d, cx, cz, x, y + dy, z, B.JUNGLE_LOG, false);
      for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2]]) { const len = 2 + Math.floor(hash(seed, x + dx, 31, z + dz) * 5); for (let k = 1; k <= len; k++) put(d, cx, cz, x + dx, y + t - 3 - k, z + dz, B.VINE); }
    } else if (kind === "cherry") {
      const t = 4 + Math.floor(r * 2), lean = r > 0.5 ? 1 : -1;
      for (let dy = 0; dy < t; dy++) put(d, cx, cz, x + (dy > t - 2 ? lean : 0), y + dy, z, B.CHERRY_LOG, false);
      for (let dy = t - 1; dy <= t + 2; dy++) { const rad = dy === t + 2 ? 1 : 3; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) if (dx * dx + dz * dz <= rad * rad - (dy === t - 1 ? 3 : 0)) put(d, cx, cz, x + lean + dx, y + dy, z + dz, B.CHERRY_LEAVES); }
    } else if (kind === "swamp") {
      const t = 4 + Math.floor(r * 2);
      for (let dy = t - 1; dy <= t + 1; dy++) { const rad = dy === t + 1 ? 2 : 3; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) if (Math.abs(dx) + Math.abs(dz) <= rad + 1) put(d, cx, cz, x + dx, y + dy, z + dz, B.LEAVES); }
      for (let dy = 0; dy < t; dy++) put(d, cx, cz, x, y + dy, z, B.OAK, false);
      for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) { const len = 1 + Math.floor(hash(seed, x + dx, 37, z + dz) * 4); for (let k = 1; k <= len; k++) put(d, cx, cz, x + dx, y + t - 1 - k, z + dz, B.VINE); }
    } else if (kind === "redcap" || kind === "browncap") {
      // a giant mushroom: a pale stem and a big cap
      const t = 4 + Math.floor(r * 3), cap = kind === "redcap" ? B.RED_CAP : B.BROWN_CAP;
      for (let dy = 0; dy < t; dy++) put(d, cx, cz, x, y + dy, z, B.MUSH_STEM, false);
      if (kind === "redcap") { for (let dy = t - 2; dy <= t; dy++) { const rad = dy === t ? 1 : 2; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) if ((dy === t || Math.abs(dx) === rad || Math.abs(dz) === rad) && !(Math.abs(dx) === rad && Math.abs(dz) === rad)) put(d, cx, cz, x + dx, y + dy, z + dz, cap); } }
      else for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) if (Math.abs(dx) + Math.abs(dz) < 6) put(d, cx, cz, x + dx, y + t, z + dz, cap);
    }
  }
  function generate(cx, cz) {
    const d = new Uint8Array(CH * CH * H);
    for (let lz = 0; lz < CH; lz++) for (let lx = 0; lx < CH; lx++) {
      const x = cx * CH + lx, z = cz * CH + lz, c = column(x, z), h = c.h;
      const bi = c.biome;
      const topB = bi === "desert" || bi === "beach" ? B.SAND : bi === "sea" ? (hash(seed, x, 7, z) < 0.5 ? B.SAND : B.DIRT) : bi === "tundra" || c.peak ? B.SNOW : bi === "mushroom" ? B.MYCELIUM : bi === "swamp" ? (hash(seed, x, 8, z) < 0.35 ? B.MUD : B.GRASS) : bi === "badlands" ? -1 : B.GRASS;
      const fill = topB === B.SAND ? (h > 6 ? B.SANDSTONE : B.SAND) : topB === B.SNOW && c.peak ? B.STONE : B.DIRT;
      const TERRA = [B.TERRA_RED, B.TERRA_ORANGE, B.TERRA_YELLOW, B.TERRA_BROWN, B.TERRA_ORANGE, B.SAND];
      d[idx(lx, 0, lz)] = B.BEDROCK;
      for (let y = 1; y <= h; y++) {
        let id = y === h ? topB : y > h - 4 ? fill : B.STONE;
        // the badlands: stripes of colored clay all the way down the mesas
        if (bi === "badlands" && y > h - 14) id = TERRA[(y + Math.floor(nF.n2(x / 40, z / 40) * 3) + 12) % TERRA.length];
        if (id === B.STONE) {
          const o = hash(seed, x, y, z);
          if (y < 9 && o < 0.0016) id = B.DIAMOND_ORE; else if (y < 26 && o > 0.9975 - (bi === "badlands" ? 0.004 : 0)) id = B.RUBY_ORE;
          else if (y < 12 && o < 0.004) id = B.GOLD_ORE; else if (y < SEA && o < 0.012) id = B.IRON_ORE; else if (o < 0.022) id = B.COAL_ORE;
          // the odd lump of coal or iron comes in a little vein
          else if (o < 0.08 && hash(seed, x >> 1, y >> 1, z >> 1) < 0.04) id = y < SEA - 4 ? B.IRON_ORE : B.COAL_ORE;
        }
        // caves: long winding tunnels where two noise fields both come close to zero
        if (y > 1 && y < h - 3 || (y >= h - 3 && y > SEA + 1 && y < h - 1)) {
          const a = nA.n3(x / 22, y / 14, z / 22), b2 = nB.n3(x / 22 + 31, y / 14, z / 22 - 17);
          const cv = a * a + b2 * b2, open = 0.0055 + (y < 14 ? 0.004 : 0);
          if (cv < open) id = y <= 5 ? B.LAVA : 0;
          // deep caves glitter: amethyst and the odd lump of magma line their walls
          else if (y < 22 && cv < open * 1.5 && id === B.STONE) { const g = hash(seed, x, y + 500, z); if (g < 0.18) id = B.AMETHYST; else if (y < 10 && g > 0.94) id = B.MAGMA; else if (g > 0.86) id = B.BASALT; }
        }
        d[idx(lx, y, lz)] = id;
      }
      for (let y = h + 1; y <= SEA; y++) d[idx(lx, y, lz)] = B.WATER;
      // cold water freezes over
      if (h < SEA && (bi === "tundra" || (bi === "sea" && nD.n2(x / 420 + 50, z / 420 - 30) * 1.6 < -0.5))) d[idx(lx, SEA, lz)] = B.ICE;
      // plants on top
      const o = hash(seed, x, 999, z), up = idx(lx, h + 1, lz);
      if (h > SEA && topB === B.GRASS) {
        if (bi === "jungle") { if (o < 0.05) { const t = 3 + Math.floor(hash(seed, x, 5, z) * 6); for (let k = 1; k <= t && h + k < H; k++) d[idx(lx, h + k, lz)] = B.BAMBOO; } else if (o < 0.06) d[up] = B.MELON; else if (o < 0.3) d[up] = B.TALL_GRASS; }
        else if (bi === "swamp") { if (o < 0.03) d[up] = B.BROWN_MUSHROOM; else if (o < 0.045) d[up] = B.RED_MUSHROOM; else if (o < 0.2) d[up] = B.TALL_GRASS; }
        else if (bi === "cherry") { if (o < 0.12) d[up] = B.TALL_GRASS; else if (o < 0.16) d[up] = B.ROSE; else if (o < 0.18) d[up] = B.DANDELION; }
        else if (o < 0.08) d[up] = B.TALL_GRASS; else if (o < 0.088) d[up] = B.ROSE; else if (o < 0.097) d[up] = B.DANDELION; else if (o < 0.0985 && bi === "plains") d[up] = B.PUMPKIN; else if (o < 0.102 && bi === "forest") d[up] = B.RED_MUSHROOM;
      } else if (h > SEA && topB === B.MYCELIUM && o < 0.05) d[up] = o < 0.025 ? B.RED_MUSHROOM : B.BROWN_MUSHROOM;
      else if (h > SEA && (bi === "badlands" || bi === "desert") && o < 0.012) d[up] = B.DEAD_BUSH;
    }
    // trees: look a few blocks past the edges too, so a tree next door can lean its leaves over
    for (let z = cz * CH - 3; z < cz * CH + CH + 3; z++) for (let x = cx * CH - 3; x < cx * CH + CH + 3; x++) {
      const c = column(x, z); if (c.h <= SEA) continue;
      const o = hash(seed, x, 4242, z), r = hash(seed, x, 77, z);
      const bi = c.biome;
      const kind = bi === "forest" ? (o < 0.045 ? "oak" : null) : bi === "plains" ? (o < 0.006 ? "oak" : null) : bi === "tundra" ? (!c.peak && o < 0.02 ? "spruce" : null) : bi === "desert" ? (o < 0.006 ? "cactus" : null)
        : bi === "beach" ? (o < 0.012 ? "palm" : null) : bi === "jungle" ? (o < 0.05 ? "jungle" : null) : bi === "cherry" ? (o < 0.02 ? "cherry" : null) : bi === "swamp" ? (o < 0.014 ? "swamp" : null)
        : bi === "mushroom" ? (o < 0.008 ? (r < 0.5 ? "redcap" : "browncap") : null) : null;
      if (!kind) continue;
      tree(d, cx, cz, x, c.h + 1, z, kind, r);
    }
    // villages, towers, pyramids, igloos and dungeons
    for (const S of structuresNear(cx * CH + 8, cz * CH + 8, 40)) buildStructure(d, cx, cz, S);
    // people's changes go on last
    const e = edits.get(ckey(cx, cz)); if (e) for (const [i, id] of e) d[i] = id;
    return d;
  }
  // ---- structures: one chance per 112 x 112 region for something on the surface, and one for a dungeon below ----
  const REGION = 112, structCache = new Map();
  function regionStructs(rx, rz) {
    const key = rx + "," + rz; if (structCache.has(key)) return structCache.get(key);
    const out = [], h1 = hash(seed, rx, 4321, rz), x = rx * REGION + 20 + Math.floor(hash(seed, rx, 11, rz) * (REGION - 40)), z = rz * REGION + 20 + Math.floor(hash(seed, rx, 13, rz) * (REGION - 40));
    const c = column(x, z), bi = c.biome, dry = c.h > SEA + 1;
    if (Math.abs(x) + Math.abs(z) > 24 && !old(x, z) && !(classic && (x - classic.x) ** 2 + (z - classic.z) ** 2 < (classic.r + 30) ** 2)) { // never on the first spawn, nor in an old world's settled land
      if (dry && ["plains", "desert", "tundra", "cherry", "forest"].includes(bi) && h1 < 0.34 && !c.peak) out.push({ type: "village", x, z, y: c.h, bi, r: 24, k: h1 });
      else if (dry && bi === "desert" && h1 < 0.6) out.push({ type: "pyramid", x, z, y: c.h, bi, r: 10, k: h1 });
      else if (dry && ["plains", "forest", "cherry", "jungle", "badlands"].includes(bi) && h1 < 0.55) out.push({ type: "tower", x, z, y: c.h, bi, r: 5, k: h1 });
      else if (dry && bi === "tundra" && h1 < 0.7) out.push({ type: "igloo", x, z, y: c.h, bi, r: 5, k: h1 });
      else if (bi === "swamp" && h1 < 0.7) out.push({ type: "hut", x, z, y: Math.max(SEA, c.h), bi, r: 4, k: h1 });
      else if ((bi === "beach" || bi === "sea") && h1 < 0.6) out.push({ type: "wreck", x, z, y: SEA - 1, bi, r: 9, k: h1 });
      else if (dry && !c.peak && h1 > 0.88) out.push({ type: "portal", x, z, y: c.h, bi, r: 6, k: h1 });
    }
    const h2 = hash(seed, rx, 8765, rz);
    if (h2 < 0.75) { const dx = rx * REGION + 30 + Math.floor(hash(seed, rx, 17, rz) * (REGION - 60)), dz = rz * REGION + 30 + Math.floor(hash(seed, rx, 19, rz) * (REGION - 60)), dc = column(dx, dz);
      if (dc.h > 20 && !(classic && (dx - classic.x) ** 2 + (dz - classic.z) ** 2 < (classic.r + 12) ** 2)) out.push({ type: "dungeon", x: dx, z: dz, y: Math.max(6, Math.min(dc.h - 10, 8 + Math.floor(h2 * 14))), bi: dc.biome, r: 6, k: h2 }); }
    structCache.set(key, out); if (structCache.size > 4000) structCache.clear();
    return out;
  }
  /** Every structure within r of (x, z). */
  function structuresNear(x, z, r) {
    const out = [], r0x = Math.floor((x - r - 30) / REGION), r1x = Math.floor((x + r + 30) / REGION), r0z = Math.floor((z - r - 30) / REGION), r1z = Math.floor((z + r + 30) / REGION);
    for (let rz = r0z; rz <= r1z; rz++) for (let rx = r0x; rx <= r1x; rx++) for (const S of regionStructs(rx, rz)) if (Math.abs(S.x - x) <= r + S.r && Math.abs(S.z - z) <= r + S.r) out.push(S);
    return out;
  }
  function buildStructure(d, cx, cz, S) {
    const P = (x, y, z, id) => put(d, cx, cz, x, y, z, id, false);
    const box = (x0, y0, z0, x1, y1, z1, id) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) P(x, y, z, id); };
    const rnd = k => hash(seed, S.x + k, S.y + 77, S.z - k);
    if (S.type === "village") {
      const wall = S.bi === "desert" ? B.SANDSTONE : S.bi === "tundra" ? B.SPRUCE : B.PLANKS, post = S.bi === "desert" ? B.SANDSTONE : S.bi === "cherry" ? B.CHERRY_LOG : B.OAK, roof = S.bi === "desert" ? B.SANDSTONE : S.bi === "tundra" ? B.SNOW : B.BRICK;
      // the well in the middle
      const y0 = S.y;
      box(S.x - 2, y0 - 3, S.z - 2, S.x + 2, y0, S.z + 2, B.COBBLE); box(S.x - 1, y0 - 2, S.z - 1, S.x + 1, y0, S.z + 1, B.WATER);
      box(S.x - 2, y0 + 1, S.z - 2, S.x + 2, y0 + 4, S.z + 2, 0);
      for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) box(S.x + dx, y0 + 1, S.z + dz, S.x + dx, y0 + 3, S.z + dz, post);
      box(S.x - 2, y0 + 4, S.z - 2, S.x + 2, y0 + 4, S.z + 2, S.bi === "desert" ? B.SANDSTONE : B.PLANKS);
      P(S.x, y0 + 5, S.z, B.LANTERN);
      const n = 4 + Math.floor(S.k * 9) % 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rnd(i) * 0.5, dist = 11 + rnd(i + 9) * 5, hx = Math.round(S.x + Math.cos(a) * dist), hz = Math.round(S.z + Math.sin(a) * dist), gy = column(hx, hz).h;
        if (gy <= SEA) continue;
        const W = 3, D = 3; // a 7 x 7 house, centered on (hx, hz)
        box(hx - W, gy - 4, hz - D, hx + W, gy, hz + D, B.COBBLE);
        box(hx - W, gy + 1, hz - D, hx + W, gy + 7, hz + D, 0);
        box(hx - W, gy + 1, hz - D, hx + W, gy + 4, hz + D, wall); box(hx - W + 1, gy + 1, hz - D + 1, hx + W - 1, gy + 4, hz + D - 1, 0);
        for (const [dx, dz] of [[-W, -D], [W, -D], [-W, D], [W, D]]) box(hx + dx, gy + 1, hz + dz, hx + dx, gy + 4, hz + dz, post);
        box(hx - W, gy + 5, hz - D, hx + W, gy + 5, hz + D, roof); box(hx - W + 1, gy + 6, hz - D + 1, hx + W - 1, gy + 6, hz + D - 1, roof);
        // the door faces the well; windows on the other sides
        const fx = Math.abs(S.x - hx) > Math.abs(S.z - hz), sx = Math.sign(S.x - hx) || 1, sz = Math.sign(S.z - hz) || 1;
        const doorX = fx ? hx + sx * W : hx, doorZ = fx ? hz : hz + sz * D;
        P(doorX, gy + 1, doorZ, B.DOOR); P(doorX, gy + 2, doorZ, B.DOOR_TOP);
        P(doorX + (fx ? sx : 1), gy + 3, doorZ + (fx ? 1 : sz), B.LANTERN);
        for (const [wx, wz] of [[hx - W, hz], [hx + W, hz], [hx, hz - D], [hx, hz + D]]) if (wx !== doorX || wz !== doorZ) P(wx, gy + 2, wz, B.GLASS);
        // a path of cobble from the door toward the well
        for (let k = 1; k < dist - 3; k++) { const px = Math.round(doorX + (S.x - doorX) * k / dist), pz = Math.round(doorZ + (S.z - doorZ) * k / dist), py = column(px, pz).h; if (py > SEA) { P(px, py, pz, S.bi === "desert" ? B.SANDSTONE : B.COBBLE); P(px, py + 1, pz, 0); } }
        // inside: a bed, an old chest, a light
        P(hx - W + 1, gy + 1, hz - D + 1, B.BED); P(hx + W - 1, gy + 1, hz - D + 1, B.LOOT_CHEST); P(hx + W - 1, gy + 1, hz + D - 1, B.TORCH);
        if (i % 2 === 0) P(hx - W + 1, gy + 1, hz + D - 1, B.BOOKSHELF);
        // and every other house has a little wheat field out back
        if (i % 2 === 1) {
          const bx = Math.round(hx - Math.cos(a) * 6), bz = Math.round(hz - Math.sin(a) * 6), by = column(bx, bz).h;
          if (by > SEA) for (let dz = -2; dz <= 2; dz++) for (let dx = -3; dx <= 3; dx++) { P(bx + dx, by, bz + dz, dz === 0 ? B.WATER : B.FARMLAND); P(bx + dx, by + 1, bz + dz, dz === 0 ? 0 : B.WHEAT); P(bx + dx, by + 2, bz + dz, 0); }
        }
      }
    } else if (S.type === "pyramid") {
      const y0 = S.y;
      for (let L = 0; L < 9; L++) { const r = 8 - L; box(S.x - r, y0 + L, S.z - r, S.x + r, y0 + L, S.z + r, L % 3 === 2 ? B.TERRA_ORANGE : B.SANDSTONE); }
      box(S.x - 8, y0 - 4, S.z - 8, S.x + 8, y0 - 1, S.z + 8, B.SANDSTONE);
      box(S.x - 4, y0, S.z - 4, S.x + 4, y0 + 3, S.z + 4, 0);
      box(S.x - 1, y0, S.z - 8, S.x + 1, y0 + 2, S.z - 5, 0);
      P(S.x, y0 - 1, S.z, B.TERRA_RED); P(S.x - 3, y0, S.z + 3, B.LOOT_CHEST); P(S.x + 3, y0, S.z + 3, B.LOOT_CHEST); P(S.x, y0, S.z + 4, B.LOOT_CHEST);
      P(S.x - 4, y0 + 1, S.z - 3, B.TORCH); P(S.x + 4, y0 + 1, S.z - 3, B.TORCH);
      // a trap: TNT under the middle of the floor. Mind where you dig.
      box(S.x - 1, y0 - 3, S.z - 1, S.x + 1, y0 - 3, S.z + 1, B.TNT);
    } else if (S.type === "tower") {
      const y0 = S.y, top = 13 + Math.floor(S.k * 10) % 5;
      box(S.x - 3, y0 - 3, S.z - 3, S.x + 3, y0, S.z + 3, B.STONE_BRICK);
      for (let y = y0 + 1; y <= y0 + top; y++) for (let z = S.z - 3; z <= S.z + 3; z++) for (let x = S.x - 3; x <= S.x + 3; x++) {
        const edge = x === S.x - 3 || x === S.x + 3 || z === S.z - 3 || z === S.z + 3;
        if (!edge) { P(x, y, z, 0); continue; }
        const broken = y > y0 + top - 3 && rnd(x * 7 + y * 3 + z) < 0.45; if (broken) { P(x, y, z, 0); continue; }
        P(x, y, z, rnd(x + y * 5 + z * 3) < 0.35 ? B.MOSSY_BRICK : B.STONE_BRICK);
      }
      P(S.x, y0 + 1, S.z - 3, 0); P(S.x, y0 + 2, S.z - 3, 0);
      // a stair of blocks spiraling up the inside wall
      const ring = [[-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [2, -1], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [-1, 2], [-2, 2], [-2, 1], [-2, 0], [-2, -1]];
      for (let k = 0; k < top - 3; k++) { const [dx, dz] = ring[(k + 3) % ring.length]; P(S.x + dx, y0 + 1 + k, S.z + dz, B.STONE_BRICK); }
      const fy = y0 + top - 3; box(S.x - 2, fy, S.z - 2, S.x + 2, fy, S.z + 2, B.PLANKS); P(S.x, fy, S.z, 0);
      P(S.x + 1, fy + 1, S.z + 1, B.LOOT_CHEST); P(S.x - 1, fy + 1, S.z - 1, B.LANTERN);
    } else if (S.type === "igloo") {
      const y0 = S.y;
      for (let dy = 0; dy <= 4; dy++) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) { const r = Math.hypot(dx, dy * 1.1, dz); if (r <= 4.3) P(S.x + dx, y0 + 1 + dy, S.z + dz, r > 3.3 ? B.PACKED_ICE : 0); }
      box(S.x - 4, y0, S.z - 4, S.x + 4, y0, S.z + 4, B.SNOW);
      P(S.x, y0 + 1, S.z + 4, 0); P(S.x, y0 + 2, S.z + 4, 0); P(S.x, y0 + 1, S.z + 3, 0); P(S.x, y0 + 2, S.z + 3, 0);
      P(S.x - 2, y0 + 1, S.z - 1, B.BED); P(S.x + 2, y0 + 1, S.z - 1, B.LOOT_CHEST); P(S.x, y0 + 1, S.z - 2, B.LANTERN);
    } else if (S.type === "wreck") {
      // an old ship run aground: a hull of planks lying on its side, half in the water, with the mast snapped off
      const y0 = S.y, along = S.k * 1000 % 2 < 1, L = 7;
      const at = (u, v) => (along ? [S.x + u, S.z + v] : [S.x + v, S.z + u]);
      for (let u = -L; u <= L; u++) {
        const half = u === -L || u === L ? 0 : Math.abs(u) > L - 2 ? 1 : 2, tilt = u > 0 ? 1 : 0;
        for (let v = -half; v <= half; v++) {
          const [x, z] = at(u, v);
          box(x, y0 - 1, z, x, y0 + 3 + tilt, z, 0);
          // sand piled up under the hull, so it sits on the bottom instead of floating
          for (let y = column(x, z).h + 1; y < y0 - 1; y++) P(x, y, z, B.SAND);
          P(x, y0 - 1, z, B.SPRUCE);
          const side = Math.abs(v) === half;
          if (side) { for (let y = y0; y <= y0 + 1 + tilt; y++) if (rnd(u * 13 + v * 7 + y) > 0.22) P(x, y, z, rnd(u + v + y) < 0.3 ? B.SPRUCE : B.PLANKS); }
          else if (Math.abs(u) === L - 1) P(x, y0, z, B.PLANKS);
        }
      }
      // the deck at the back, with the captain's chest under it
      for (let u = L - 3; u <= L - 1; u++) for (let v = -1; v <= 1; v++) { const [x, z] = at(u, v); P(x, y0 + 2, z, B.PLANKS); }
      { const [x, z] = at(L - 2, 0); P(x, y0, z, B.LOOT_CHEST); }
      { const [x, z] = at(-L + 3, 0); P(x, y0, z, B.LOOT_CHEST); }
      { const [x, z] = at(0, 0); for (let y = y0; y <= y0 + 5; y++) P(x, y, z, B.SPRUCE); P(x, y0 + 6, z, B.LANTERN); }
    } else if (S.type === "portal") {
      // a ruined gateway of obsidian on a scorched patch, some of it fallen in; something valuable left beside it
      const y0 = S.y;
      for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) { const r = Math.hypot(dx, dz) + rnd(dx * 3 + dz) * 2; if (r < 5.5) P(S.x + dx, y0, S.z + dz, r < 2.5 ? B.MAGMA : rnd(dx + dz * 5) < 0.5 ? B.BASALT : B.MOSSY_COBBLE); }
      for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) box(S.x + dx, y0 + 1, S.z + dz, S.x + dx, y0 + 7, S.z + dz, 0);
      for (let u = -2; u <= 2; u++) for (let y = 0; y <= 5; y++) {
        const edge = Math.abs(u) === 2 || y === 0 || y === 5; if (!edge) continue;
        if (y > 2 && rnd(u * 11 + y * 3) < 0.35) continue; // tumbled down
        P(S.x + u, y0 + 1 + y, S.z, rnd(u + y * 7) < 0.8 ? B.OBSIDIAN : B.AMETHYST);
      }
      P(S.x + 3, y0, S.z + 2, B.LAVA); P(S.x - 3, y0 + 1, S.z + 1, B.LOOT_CHEST); P(S.x + 3, y0 + 1, S.z - 2, B.OBSIDIAN); P(S.x - 2, y0 + 1, S.z - 3, B.OBSIDIAN);
    } else if (S.type === "hut") {
      const y0 = S.y + 3;
      for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) box(S.x + dx, S.y - 3, S.z + dz, S.x + dx, y0, S.z + dz, B.SPRUCE);
      box(S.x - 3, y0, S.z - 3, S.x + 3, y0, S.z + 3, B.PLANKS);
      box(S.x - 2, y0 + 1, S.z - 2, S.x + 2, y0 + 3, S.z + 2, B.SPRUCE); box(S.x - 1, y0 + 1, S.z - 1, S.x + 1, y0 + 3, S.z + 1, 0);
      box(S.x - 3, y0 + 4, S.z - 3, S.x + 3, y0 + 4, S.z + 3, B.MUD);
      P(S.x, y0 + 1, S.z + 2, B.DOOR); P(S.x, y0 + 2, S.z + 2, B.DOOR_TOP); P(S.x - 2, y0 + 2, S.z, B.GLASS); P(S.x + 2, y0 + 2, S.z, B.GLASS);
      P(S.x - 1, y0 + 1, S.z - 1, B.LOOT_CHEST); P(S.x + 1, y0 + 1, S.z - 1, B.BROWN_MUSHROOM); P(S.x + 1, y0 + 1, S.z, B.LANTERN);
      for (let k = 1; k <= 3; k++) P(S.x, y0 - k + 1, S.z + 3 + k, B.PLANKS); // steps down to the water
    } else if (S.type === "dungeon") {
      const y0 = S.y;
      box(S.x - 5, y0 - 1, S.z - 4, S.x + 5, y0 + 5, S.z + 4, B.COBBLE);
      for (let y = y0 - 1; y <= y0 + 5; y++) for (let z = S.z - 4; z <= S.z + 4; z++) for (let x = S.x - 5; x <= S.x + 5; x++) if (rnd(x * 3 + y * 7 + z * 11) < 0.4) P(x, y, z, B.MOSSY_COBBLE);
      box(S.x - 4, y0, S.z - 3, S.x + 4, y0 + 4, S.z + 3, 0);
      P(S.x - 3, y0, S.z - 2, B.LOOT_CHEST); P(S.x + 3, y0, S.z + 2, B.LOOT_CHEST); P(S.x, y0, S.z, B.LANTERN);
      // a crawlway out to the nearest cave or up toward the surface
      for (let k = 0; k < 14; k++) { P(S.x + 5 + k, y0, S.z, 0); P(S.x + 5 + k, y0 + 1, S.z, 0); }
    }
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
  return { seed, structuresNear, column, chunk, get, set, ground, packEdits, loadEdits, editCount, spawnNear, chunks, edits, hasChunk: (cx, cz) => chunks.has(ckey(cx, cz)), dropChunk: (cx, cz) => chunks.delete(ckey(cx, cz)) };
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
