// Fighting, gathering and crafting: every number both sides need. The server decides who got hurt, from this list.
import { PLANETS, layout } from "./planets.js";
import { MORE_ORE } from "./farplan.js";
import { FAR_CHESTS, FAR_CARDS, FAR_DENS } from "./far.js";
import { WILDS, ALPHAS, HOMES, mobId } from "./wild.js";
export const MATS = { wood: ["Wood", "#c98a4e"], stone: ["Stone", "#a2a9b4"], iron: ["Iron", "#d98e6a"], crystal: ["Crystal", "#5ff2d8"], gold: ["Gold", "#ffc93c"], slime: ["Goo", "#7ddc4a"], bone: ["Bone", "#efe6d0"], ember: ["Ember", "#ff7a2e"], void: ["Void shard", "#b06bff"] };
export const MAT_MAX = 999;
/** dmg per hit, gap in ms, range in meters. mag: shots before a reload. */
export const TOOLS = {
  pick: { name: "Pickaxe", model: "g_pick", dmg: 18, gap: 480, range: 3.4, melee: true, info: "Digs, chops and mines. Swings at monsters in a pinch." },
  sword: { name: "Sword", model: "g_sword", dmg: 38, gap: 520, range: 3.6, melee: true, cost: { wood: 10, stone: 15 }, info: "Quick, close and it never runs dry." },
  bow: { name: "Bow", model: "g_bow", dmg: 62, gap: 900, range: 90, speed: 55, drop: 12, mag: 1, load: 450, cost: { wood: 30, slime: 3 }, info: "Hits hard. Aim a little high." },
  blaster: { name: "Blaster", model: "b_blaster", dmg: 17, gap: 150, range: 80, mag: 26, load: 1700, spread: 0.018, auto: true, cost: { iron: 12, crystal: 4 }, info: "Hold it down and keep it steady." },
  scatter: { name: "Scatter", model: "b_scatter", dmg: 11, pellets: 9, gap: 820, range: 26, mag: 6, load: 2400, spread: 0.075, cost: { iron: 18, crystal: 6 }, info: "For when they're right there." },
  longshot: { name: "Longshot", model: "b_longshot", dmg: 98, gap: 1350, range: 260, mag: 4, load: 2600, zoom: 0.28, cost: { iron: 24, crystal: 10, gold: 2 }, info: "One shot, far away. Hold aim to zoom." },
  boomer: { name: "Boomer", model: "b_boomer", dmg: 66, splash: 4.2, gap: 1200, range: 120, speed: 34, drop: 9, mag: 3, load: 3000, cost: { iron: 30, crystal: 12, gold: 5, slime: 8 }, info: "Goes bang. Opens the ground up too." }
};
/** Rarities: what they're called, their color, and how much harder they hit monsters. */
export const LEVELS = [["Common", "#a9b4c4", 1], ["Uncommon", "#4fc95a", 1.25], ["Rare", "#3f9dff", 1.55], ["Epic", "#b45cff", 1.95], ["Legendary", "#ffa51e", 2.45], ["Mythic", "#ff3d74", 3.1]];
/** Against other players a better one still helps, only not as much, so a fight stays a fight. */
export const versusPlayers = lv => 1 + (LEVELS[lv - 1][2] - 1) * 0.35;
export const moreOf = lv => Math.round((LEVELS[lv - 1][2] - 1) * 100);
/** The odds of each rarity for something you find. 0: an ordinary chest, 1: a good one, 2: a golden chest or an alpha, 3: a boss. */
export const FIND_ODDS = [[46, 32, 15, 5.5, 1.4, 0.1], [18, 34, 29, 14, 4.5, 0.5], [0, 14, 36, 31, 15, 4], [0, 0, 28, 39, 25, 8]];
export function rollRarity(tier, rand = Math.random) { const L = FIND_ODDS[tier]; let r = rand() * L.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) { r -= L[i]; if (r < 0) return i + 1; } return 1; }
/** What the next level of a tool costs. */
export const upCost = (id, lv) => ({ stone: 20 * lv, iron: 8 * lv + (id === "pick" ? 2 : 6), crystal: 4 * lv, ...(lv >= 2 ? { gold: 3 * (lv - 1) } : {}), ...(lv >= 4 ? { essence: 3 * (lv - 3) } : {}), ...(lv >= 5 ? { void: 8 } : {}) });
export const ITEMS = {
  bandage: { name: "Bandage", model: "g_bandage", heal: 40, use: 1600, max: 15, make: 2, cost: { slime: 2, wood: 5 }, info: "40 health back." },
  potion: { name: "Shield drink", model: "g_potion", shield: 50, use: 1700, max: 6, make: 1, cost: { crystal: 2, slime: 2 }, info: "50 shield." },
  bomb: { name: "Boom barrel", model: "g_bomb", max: 10, make: 2, cost: { stone: 20, crystal: 1, wood: 6 }, info: "Throw it. Blows a big hole in the ground." },
  torch: { name: "Torch", model: "g_torch", max: 40, make: 4, cost: { wood: 4 }, info: "Lights up a tunnel. Stays where you put it." },
  board: { name: "Hoverboard", model: "hover", max: 1, make: 1, cost: { iron: 20, crystal: 10, gold: 3 }, info: "Yours for good. Press H to ride it anywhere." }
};
export const HP = 100, SHIELD = 100, RESPAWN_MS = 5000, REGEN_AFTER = 9000;
/** Fort pieces: snapped to a grid, thrown up in a second, and they can take a beating. */
export const CELL = 4, RISE = 3.2;
export const PIECES = { wall: "Wall", floor: "Floor", ramp: "Ramp", roof: "Roof", door: "Doorway", window: "Window", low: "Low wall", arch: "Archway", fence: "Fence", stairs: "Stairs", half: "Platform", pillar: "Pillar", spire: "Spire", spikes: "Spikes", pad: "Jump pad" };
/** Pieces that stand on the edge of a square, where only one fits. */
export const EDGE = new Set(["wall", "door", "window", "low", "arch", "fence"]), SLOPE = new Set(["ramp", "stairs"]);
/** What a square of spikes does to whatever walks over it, each second. */
export const SPIKES = 16;
export const SORTS = { wood: { hp: 140, tint: "#d3a066" }, stone: { hp: 280, tint: "#aeb4be" }, iron: { hp: 460, tint: "#c3cbd8" } };
export const PIECE_COST = 10, PIECE_MS = 45 * 60_000, PIECE_MAX = 900;
export const pieceKey = p => `${p.k}:${p.x}:${p.y}:${p.z}:${p.r}`;
/** Monsters. zone: where they live; they never leave it. */
export const MOBS = {
  slime: { name: "Goob", model: "m_slime", hp: 45, dmg: 6, speed: 3.2, sees: 15, reach: 1.7, gap: 1400, drop: { slime: [1, 3] }, credits: 1, tint: ["#7ddc4a", "#4ad9c8", "#c86bff", "#ff7fae"] },
  mite: { name: "Rock mite", model: "m_mite", hp: 60, dmg: 8, speed: 4.6, sees: 17, reach: 1.8, gap: 1100, drop: { stone: [4, 9], iron: [1, 2] }, credits: 2, tint: ["#c26a3a", "#7a6cc8", "#4f8fa8"] },
  bones: { name: "Bone guard", model: "m_bones", hp: 110, dmg: 14, speed: 4, sees: 20, reach: 2.4, gap: 1500, drop: { bone: [2, 4], iron: [1, 3] }, credits: 3, tint: ["#ffffff"] },
  golem: { name: "The Old Guardian", model: "m_golem", hp: 900, dmg: 32, speed: 2.7, sees: 26, reach: 4, gap: 2100, drop: { gold: [5, 8], crystal: [8, 14] }, credits: 25, tint: ["#8fa0b8"], boss: true },
  king: { name: "King Goob", model: "m_slime", hp: 1100, dmg: 26, speed: 3.6, sees: 34, reach: 4.4, gap: 1900, drop: { gold: [4, 7], crystal: [8, 14], slime: [10, 18] }, credits: 30, tint: ["#b06bff"], boss: true }
};
MOBS.magma = { ...MOBS.slime, name: "Magma goob", hp: 75, dmg: 11, speed: 3.6, drop: { slime: [1, 3], iron: [1, 3] }, credits: 3, tint: ["#ff5a1f", "#ff8a2b", "#e8322b"], like: "slime" };
MOBS.frost = { ...MOBS.slime, name: "Frost goob", hp: 70, dmg: 9, speed: 3, drop: { slime: [1, 3], crystal: [0, 2] }, credits: 3, tint: ["#9fe4ff", "#c9f1ff", "#7fb8ff"], like: "slime" };
MOBS.moonmite = { ...MOBS.mite, name: "Moon mite", hp: 80, dmg: 10, drop: { stone: [4, 9], crystal: [1, 3] }, credits: 4, tint: ["#b48cff", "#8fa0ff", "#e08fff"], like: "mite" };
MOBS.deckhand = { ...MOBS.bones, name: "Deckhand", hp: 120, drop: { bone: [2, 4], gold: [0, 1] }, credits: 4, tint: ["#d9e8c8", "#f0e2c4"], like: "bones" };
MOBS.emberking = { ...MOBS.golem, name: "The Furnace", hp: 1300, dmg: 36, speed: 3, drop: { gold: [6, 10], crystal: [10, 16], iron: [10, 20] }, credits: 40, tint: ["#ff6a2a"], like: "golem" };
Object.assign(MOBS.golem, { wind: 950, slam: 5.2, poise: 260 }); Object.assign(MOBS.king, { wind: 900, slam: 6, poise: 300 }); Object.assign(MOBS.emberking, { wind: 850, slam: 5.6, poise: 300 }); MOBS.bones.wind = 460; MOBS.bones.poise = 80; MOBS.mite.wind = 320;
// The ones that do something other than walk up and bite. ai: how they fight; wind: how long you get to see it coming.
MOBS.hound = { name: "Night hound", model: "m_hound", hp: 85, dmg: 15, speed: 7.4, sees: 26, reach: 1.9, gap: 2400, wind: 480, ai: "lunge", poise: 45, drop: { bone: [1, 2], hide: [1, 3], ember: [0, 1] }, credits: 4, tint: ["#5a4a78", "#6e3a4a", "#3f4a6e"] };
MOBS.wisp = { name: "Wisp", model: "m_wisp", hp: 60, dmg: 11, speed: 4.4, sees: 28, reach: 24, keep: 11, gap: 2600, wind: 620, ai: "shoot", float: true, poise: 30, bolt: { speed: 15, c: "#7fe9ff", y: 1.5 }, drop: { crystal: [1, 2], ember: [0, 1] }, credits: 4, tint: ["#7fe9ff", "#c9a0ff", "#a0ffb8"] };
MOBS.spitter = { name: "Spitter", model: "m_spitter", hp: 150, dmg: 10, speed: 0, sees: 30, reach: 28, gap: 2900, wind: 700, ai: "root", poise: 120, bolt: { speed: 17, n: 3, spread: 0.36, c: "#ff9a3a", y: 1.4 }, drop: { slime: [2, 4], ember: [1, 2] }, credits: 5, tint: ["#b06bff", "#ff5fa2", "#4fd8a0"] };
MOBS.bloat = { ...MOBS.slime, name: "Bloat", hp: 55, dmg: 40, speed: 5, sees: 24, wind: 900, ai: "bomb", poise: 999, drop: { slime: [2, 4], ember: [1, 1] }, credits: 4, tint: ["#ff4a3a", "#ff7a1a"], like: "slime" };
MOBS.husk = { name: "Husk", model: "person", hp: 130, dmg: 16, speed: 5.4, sees: 26, reach: 2.4, gap: 1500, wind: 430, ai: "melee", poise: 70, drop: { bone: [0, 2], hide: [0, 1], void: [0, 1] }, credits: 5, tint: ["#ff3b4e", "#46e6ff", "#c25cff", "#ffd23f"] };
MOBS.brute = { ...MOBS.golem, name: "Hollow brute", hp: 460, dmg: 28, speed: 3.4, wind: 950, slam: 5, gap: 2600, poise: 200, boss: false, ai: "slam", drop: { iron: [4, 8], void: [1, 2] }, credits: 12, tint: ["#4a3f66", "#66404a"], like: "golem" };
MOBS.odacul = { name: "Odacul", model: "person", hp: 5200, dmg: 22, speed: 5, sees: 48, reach: 4, gap: 2300, wind: 900, slam: 8, poise: 520, bolt: { speed: 19, c: "#ff3b4e", y: 3.4, r: 0.9, s: 0.36 }, drop: { void: [12, 18], gold: [10, 16], crystal: [15, 25] }, credits: 150, tint: ["#ff3b4e"], boss: true };
/** The gate on Ember Isle, and how close you have to be to walk through. */
export const GATE = { x: 527, z: -468, r: 9 };
/** [monster, how many, x, z, y or null for the surface, how far they roam, only at night] */
export const DENS = [
  ["mite", 5, 262, 268, -10, 17], ["slime", 3, 262, 268, -10, 17], ["mite", 5, 222, 292, -21, 15], ["bones", 2, 222, 292, -21, 14], ["slime", 7, 256, -232, -19, 24], ["mite", 2, 256, -232, -19, 22], ["golem", 1, -380, 74, -11, 14], ["bones", 4, -380, 74, -11, 16], ["bones", 3, 346, -58, -15, 12], ["mite", 3, -92, -232, 12, 14], ["slime", 3, -92, -232, 12, 14],
  ["slime", 5, 150, -130, null, 26, true], ["slime", 4, -150, 40, null, 24, true], ["bones", 4, -372, 70, null, 24, true], ["mite", 4, 330, 200, null, 24], ["slime", 4, 60, 130, null, 22, true], ["bones", 3, -80, -120, null, 22, true]
];
DENS.push(["hound", 3, 90, -110, null, 26, true], ["hound", 3, -260, 10, null, 26, true], ["hound", 4, 300, 160, null, 26, true], ["wisp", 3, 262, -240, -19, 18], ["wisp", 2, 170, -230, null, 22, true], ["spitter", 2, 256, -190, null, 14], ["bloat", 3, 222, 292, -21, 14], ["brute", 1, 340, 270, null, 18, true]);
/** Who's waiting on the other side: something at every place, and the big one in the square. */
export const FLIP_DENS = [["odacul", 1, 0, 14, null, 30], ["husk", 4, 30, 40, null, 26], ["hound", 3, -34, -20, null, 26]];
{ const PACK = [[["husk", 4], ["hound", 3]], [["wisp", 3], ["husk", 3], ["bloat", 2]], [["spitter", 3], ["hound", 4]], [["brute", 1], ["husk", 4]], [["wisp", 4], ["bloat", 3]], [["brute", 1], ["wisp", 2], ["hound", 2]]]; [[226, 24], [-205, 150], [-268, -78], [-36, -250], [232, -214], [64, 196], [-62, 350], [-372, 70], [316, 236], [384, -20], [-318, 330], [-140, -190], [575, -455], [-455, -590], [-645, -170], [105, -628], [640, 90], [575, 520], [60, 660], [-560, 500], [120, 60], [-120, -60], [120, -120], [-140, 260]].forEach(([x, z], i) => { for (const [k, n] of PACK[i % PACK.length]) FLIP_DENS.push([k, n, x, z, null, 26]); }); }
/** Where players may fight each other: x, z, how far. Below ground counts too when the room is listed. */
MOBS.flitter = { name: "Cave bat", model: "beast", beast: ["bat", 0.62], hp: 46, dmg: 9, speed: 7.2, sees: 17, reach: 1.8, gap: 1900, wind: 360, ai: "lunge", float: true, poise: 24, drop: { hide: [0, 2], ember: [0, 1] }, credits: 3, tint: ["#ffffff"] };
MOBS.smolder = { name: "Old Smolder", model: "beast", beast: ["drake", 0.92], hp: 4200, dmg: 26, speed: 4.4, sees: 40, reach: 5, gap: 2200, wind: 900, slam: 8, poise: 480, bolt: { speed: 20, n: 5, spread: 0.5, c: "#ff7a1a", y: 3.2, r: 0.8, s: 0.4 }, drop: { gold: [14, 22], crystal: [12, 20], ember: [6, 10] }, credits: 120, tint: ["#ffffff"], boss: true };
DENS.push(...FAR_DENS);
// Out on the planets. from: a planet's own, so beating it counts.
MOBS.grumbol = { ...MOBS.golem, name: "Grumbol", hp: 1500, dmg: 30, speed: 3, sees: 30, slam: 7, drop: { crystal: [12, 18], gold: [6, 10], stone: [20, 30] }, credits: 70, tint: ["#a7a2c4"], like: "golem", planet: true };
// Only in the nightmare. They come up out of the ground, and they don't come back by themselves.
MOBS.risen = { name: "The risen", model: "beast", beast: ["risen", 1], hp: 95, dmg: 10, speed: 4.9, sees: 70, reach: 2.1, gap: 1500, wind: 520, poise: 50, dread: true, drop: { bone: [1, 3], void: [0, 1] }, credits: 4, tint: ["#7a1420"], el: "shade" };
MOBS.crawler = { name: "Crawler", model: "beast", beast: ["crawler", 0.95], hp: 60, dmg: 8, speed: 6.9, sees: 70, reach: 1.9, gap: 2100, wind: 480, ai: "lunge", poise: 30, dread: true, drop: { bone: [1, 2], hide: [0, 1] }, credits: 4, tint: ["#7a1420"], el: "shade" };
MOBS.hollowell = { name: "Old Hollowell", model: "beast", beast: ["long", 4.1], hp: 3600, dmg: 26, speed: 4.6, sees: 90, reach: 5, gap: 2300, wind: 950, slam: 8.5, poise: 460, bolt: { speed: 17, c: "#ff2a1a", y: 6.6, r: 0.9, s: 0.4 }, dread: true, drop: { void: [8, 14], gold: [8, 12], bone: [10, 16] }, credits: 100, tint: ["#8a1018"], boss: true, el: "shade" };
// What the monsters are made of, for the wildlings that are good or bad against them.
for (const [k, el] of Object.entries({ slime: "leaf", mite: "stone", bones: "shade", golem: "stone", king: "leaf", magma: "fire", frost: "frost", moonmite: "spark", deckhand: "water", emberking: "fire", hound: "shade", wisp: "spark", spitter: "leaf", husk: "shade", brute: "stone", bloat: "leaf", odacul: "shade", flitter: "shade", smolder: "fire" })) if (MOBS[k]) MOBS[k].el = el;
// The ones that move like animals, out of a file of their own. beast: which model, and how big.
MOBS.hopper = { name: "Bog hopper", model: "beast", beast: ["frog", 1.25], hp: 75, dmg: 10, speed: 4.6, sees: 15, reach: 1.9, gap: 2300, wind: 460, ai: "lunge", poise: 45, drop: { slime: [1, 3], meat: [0, 2] }, credits: 3, tint: ["#7ac84a"], el: "water" };
MOBS.gnaw = { name: "Gnaw rat", model: "beast", beast: ["rat", 1.05], hp: 58, dmg: 8, speed: 6.6, sees: 18, reach: 1.7, gap: 1200, wind: 340, poise: 30, drop: { hide: [0, 2], meat: [0, 1] }, credits: 2, tint: ["#6a6478"], el: "stone" };
MOBS.hisser = { name: "Hisser", model: "beast", beast: ["snake", 1.1], hp: 95, dmg: 12, speed: 3.8, sees: 22, reach: 17, keep: 8, gap: 2500, wind: 560, ai: "shoot", poise: 50, bolt: { speed: 16, c: "#9fff5a", y: 1.4 }, drop: { hide: [1, 2], ember: [0, 1] }, credits: 4, tint: ["#5fd08a"], el: "leaf" };
MOBS.weaver = { name: "Weaver", model: "beast", beast: ["spider", 1.15], hp: 150, dmg: 16, speed: 5.8, sees: 20, reach: 2.2, gap: 2300, wind: 480, ai: "lunge", poise: 80, drop: { slime: [1, 3], crystal: [0, 2], hide: [0, 1] }, credits: 5, tint: ["#5a5070"], el: "shade" };
MOBS.buzzwing = { name: "Buzzwing", model: "beast", beast: ["wasp", 0.75], hp: 62, dmg: 11, speed: 6.8, sees: 18, reach: 1.9, gap: 2000, wind: 400, ai: "lunge", float: true, poise: 30, drop: { slime: [0, 2], gold: [0, 1] }, credits: 3, tint: ["#ffc62e"], el: "wind" };
MOBS.brood = { name: "The Broodmother", model: "beast", beast: ["spider", 4.2], hp: 1700, dmg: 34, speed: 4.4, sees: 26, reach: 4.6, gap: 2000, wind: 850, slam: 6, poise: 320, bolt: { speed: 17, c: "#c9a0ff", y: 2.2, r: 0.8, s: 0.34 }, drop: { gold: [5, 9], crystal: [10, 16], slime: [10, 18], void: [2, 4] }, credits: 45, tint: ["#5a5070"], boss: true, el: "shade" };
DENS.push(["hopper", 4, 62, 168, null, 22], ["hopper", 4, -655, -190, null, 26], ["gnaw", 6, 268, 266, -10, 18], ["gnaw", 5, 392, -30, null, 26, true], ["hisser", 3, 330, 238, null, 26], ["hisser", 3, -632, -150, null, 26], ["weaver", 4, 256, -232, -19, 22], ["weaver", 3, 238, -190, null, 26, true], ["weaver", 2, 222, 292, -21, 15], ["buzzwing", 4, -226, 128, null, 28], ["buzzwing", 3, -648, -140, null, 26], ["brood", 1, 262, -238, -19, 12]);
// Wildlings live among them. They're only trouble if you start it, most of them.
const LEAVES = { leaf: { herb: [1, 3], hide: [0, 1] }, fire: { coal: [2, 4], hide: [0, 1] }, water: { fishy: [1, 2], hide: [0, 1] }, spark: { crystal: [0, 2] }, frost: { hide: [1, 2] }, stone: { stone: [6, 12], iron: [1, 3] }, wind: { hide: [0, 1], herb: [0, 2] }, shade: { hide: [1, 2], crystal: [0, 1] } };
for (const [k, q] of Object.entries(WILDS)) MOBS[mobId(k)] = { name: q.name, model: mobId(k), hp: q.hp, dmg: q.dmg, speed: q.speed, sees: q.temper === "angry" ? 13 : 0, reach: 1 + q.wide, gap: 1700, wind: 460, drop: { ...LEAVES[q.el], ...(q.big ? { hide: [2, 5], meat: [3, 5] } : ["thornboar", "snowbun", "gustling", "magmole"].includes(k) ? { meat: [1, 2] } : {}) }, credits: q.big ? 3 : 1, tint: [q.color, q.shiny], wild: k, el: q.el, poise: q.big ? 140 : 60, float: q.way === "float", rare: q.rare };
DENS.push(...ALPHAS.map(([k, lv, x, z]) => [mobId(k), 1, x, z, null, 14, WILDS[k].night, [lv, lv], true]));
DENS.push(...HOMES.map(([k, n, x, z, r, a, b]) => [mobId(k), n, x, z, null, r, WILDS[k].night, [a, b]]));
export const BRAWL = [["Rusty Mesa", 316, 236, 62], ["Forgotten Ruins", -372, 70, 44]];
export const brawlAt = (x, z) => BRAWL.find(b => Math.hypot(x - b[1], z - b[2]) < b[3]) ?? null;
/** The build arena: a deck out at sea where everything's free. Its middle, how far to each side, and the height of the floor. */
MOBS.goldgoob = { ...MOBS.slime, name: "Golden goob", hp: 380, dmg: 0, speed: 7.4, sees: 24, ai: "flee", poise: 999, drop: { gold: [6, 10], crystal: [6, 10] }, credits: 120, tint: ["#ffd23f"], like: "slime" };
MOBS.hollow = { name: "Hollow hound", model: "beast", beast: ["hollow", 1.12], hp: 120, dmg: 12, speed: 3.6, sees: 15, reach: 2.1, gap: 2900, wind: 700, ai: "lunge", poise: 60, drop: { bone: [1, 3], hide: [0, 2], void: [0, 1] }, credits: 6, tint: ["#7a2a24"] };
MOBS.hollowking = { ...MOBS.hollow, name: "The big one", beast: ["hollow", 1.75], hp: 420, dmg: 19, speed: 3.1, sees: 19, reach: 2.9, gap: 3200, wind: 850, poise: 170, drop: { bone: [4, 7], void: [2, 4], essence: [1, 2] }, credits: 25 };
export const PIT = { x: 420, z: -276, r: 48, y: 6.4 };
export const pitAt = (x, z, y = 20) => Math.abs(x - PIT.x) < PIT.r + 1 && Math.abs(z - PIT.z) < PIT.r + 1 && y > PIT.y - 1.5 && y < 140;
export const PIT_KIT = () => ({ inv: { wood: 999, stone: 999, iron: 999 }, gear: { pick: 1, blaster: 4, scatter: 4, longshot: 4, bow: 4, boomer: 4, sword: 4, buzzer: 4, hammer: 4 }, items: { bandage: 9, potion: 9, bomb: 9, freeze: 9 } });
MOBS.sparrer = { name: "Sparring partner", model: "person", hp: 160, dmg: 9, speed: 5.6, sees: 70, reach: 46, keep: 10, gap: 1500, wind: 380, ai: "shoot", poise: 90, bolt: { speed: 34, c: "#ffb04a", y: 1.35, s: 0.14, life: 1800 }, drop: {}, credits: 0, tint: ["#ffb04a", "#46e0ff", "#ff5fb0"], plain: true };
/** Ore: [what, x, z, y or null]. Baked spots in the caves, a few out on the rock. */
export function oreSpots(rooms, rng, floorAt) {
  const r = rng(4177), out = [], mix = { mine: ["iron", "iron", "stone", "gold"], pit: ["iron", "gold", "crystal", "iron"], glow: ["crystal", "crystal", "crystal", "iron"], vault: ["gold", "crystal"], hold: ["iron", "stone"], frost: ["crystal", "iron", "stone"], pocket: ["gold"], village: ["stone"] };
  for (const q of rooms) { const n = { mine: 15, pit: 14, glow: 14, vault: 7, hold: 6, frost: 10, pocket: 3, village: 0 }[q.id] ?? 0; for (let i = 0; i < n; i++) { const a = r() * 6.283, d = 0.72 + r() * 0.16, x = q.x + Math.cos(a) * q.rx * d, z = q.z + Math.sin(a) * q.rz * d; out.push([mix[q.id][Math.floor(r() * mix[q.id].length)], Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round(floorAt(x, z, q.y + 2.5) * 10) / 10]); } } for (const P of PLANETS) layout(P).ore.forEach(([x, y, z], i) => out.push([{ pebble: ["crystal", "iron", "stone"], cinder: ["iron", "gold", "iron"], glimmer: ["crystal"], ...MORE_ORE, spore: ["gold", "crystal", "iron"] }[P.id][i % 3] ?? "crystal", Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round(y * 10) / 10])); return out;
}
export const ORE_HP = 4, ORE_MS = 8 * 60_000, TREE_MS = 6 * 60_000;
/** Chests: good ones underground, plain ones up top. Each refills for you after 25 minutes. */
export const CHESTS = [[-94, 136, -24], [-52, 170, -24], [-70, 128, -24], [272, 280, -10], [246, 262, -10], [214, 300, -21], [234, 284, -21], [-390, 84, -11], [-370, 88, -11], [-392, 64, -11], [268, -246, -19], [240, -220, -19], [274, -222, -19], [340, -64, -15], [354, -52, -15], [30, 78, -27], [-100, -238, 12], [-84, -226, 12], [-39, -265.4, null], [226, -26, null], [-376, 60, null], [320, 250.4, null], [380, -6, null], [-318, 338, null], [-226, 171, null], [-268, -96, null], [40, -200, null], [-150, 320, null], [180, 330, null], [140, -60, null]];
CHESTS.push(...FAR_CHESTS, ...PLANETS.flatMap(P => layout(P).chests.map(([x, y, z]) => [x, z, y])));
export const CHEST_MS = 25 * 60_000;
/** Postcards: one for each place, up top and down below. */
export const CARDS = [["plaza", 6, 66.5, null], ["neon", 212, -36, null], ["acres", -222, 171, null], ["blossom", -276, -88, null], ["peak", -36, -258, null], ["grove", 238, -226, null], ["lake", 34, 206, null], ["boardwalk", -62, 384, null], ["ruins", -379.3, 69.3, 23], ["mesa", 318, 249, null], ["harbor", 384, -8, null], ["light", -318, 328, null], ["lodge", -146, -198, null], ["village", -72, 160, -24], ["mine", 262, 262, -10], ["pit", 222, 298, -21], ["vault", -380, 84, -11], ["glow", 262, -238, -19], ["hold", 346, -54, -15], ["frost", -90, -238, 12]];
CARDS.push(...FAR_CARDS);
export const canPay = (inv, cost) => Object.entries(cost).every(([k, n]) => (inv[k] ?? 0) >= n);
export const pay = (inv, cost) => { for (const [k, n] of Object.entries(cost)) inv[k] = (inv[k] ?? 0) - n; };
/** Every way a body can be posed, by number: this is what goes over the wire. */
MOBS.vulka = { ...MOBS.smolder, name: "Vulka", hp: 3000, dmg: 24, credits: 100, planet: true };
MOBS.widow = { ...MOBS.brood, name: "The Glass Widow", hp: 2100, dmg: 26, credits: 80, bolt: { ...MOBS.brood.bolt, c: "#bfe8ff" }, drop: { crystal: [16, 24], gold: [6, 10], void: [2, 4] }, tint: ["#bfe4ff"], el: "frost", planet: true };
MOBS.compactor = { ...MOBS.golem, name: "The Compactor", hp: 3000, dmg: 34, speed: 3.1, sees: 30, slam: 7.5, wind: 900, near: ["slam", "whirl", "slam", "ring"], far: ["charge", "rain", "charge"], calls: ["gnaw"], drop: { iron: [24, 36], gold: [10, 16], void: [3, 5] }, credits: 100, tint: ["#c06a3a"], like: "golem", planet: true };
MOBS.candygoob = { ...MOBS.slime, name: "Jelly", hp: 80, dmg: 9, speed: 3.6, drop: { slime: [2, 4], gold: [0, 1] }, credits: 4, tint: ["#ff7ab8", "#7ae0c8", "#ffd05a", "#b08aff"], like: "slime" };
MOBS.gumdrop = { ...MOBS.king, name: "The Gumdrop", hp: 2700, dmg: 27, speed: 4.2, sees: 30, slam: 7, near: ["slam", "whirl", "ring"], far: ["charge", "rain", "fan"], calls: ["candygoob"], bolt: { speed: 19, n: 5, spread: 0.7, c: "#ff9ad0", y: 2.4, r: 0.8, s: 0.36 }, drop: { gold: [12, 18], slime: [16, 24], essence: [1, 3] }, credits: 95, tint: ["#ff5fa8"], like: "king", planet: true };
MOBS.croak = { ...MOBS.brood, name: "Grandmother Croak", beast: ["frog", 5], hp: 2300, dmg: 26, credits: 85, bolt: { ...MOBS.brood.bolt, c: "#9fff5a" }, drop: { gold: [8, 12], slime: [16, 26], essence: [1, 3] }, tint: ["#9a6ad8"], el: "leaf", planet: true };
/** Fishing poles. Yours gets better as you land more: from is how many fish it takes. fast: how much sooner they bite. luck: how often you get the better of two. slack: extra time to react, in ms. */
export const POLES = [
  { name: "Bamboo pole", from: 0, fast: 0, luck: 0, slack: 0, blank: "#d8b45a", wrap: "#b23a2e", metal: "#c9a24a", line: "#f2f6ff", bamboo: true },
  { name: "Glass pole", from: 10, fast: 0.08, luck: 0.08, slack: 100, blank: "#e2483d", wrap: "#fff3d8", metal: "#c8d0dc", line: "#f2f6ff" },
  { name: "Carbon pole", from: 30, fast: 0.16, luck: 0.16, slack: 200, blank: "#20242e", wrap: "#2fa8ff", metal: "#aeb8c8", line: "#9fe0ff" },
  { name: "Deepwater pole", from: 75, fast: 0.24, luck: 0.24, slack: 300, blank: "#123f6b", wrap: "#19d3c5", metal: "#e6edf5", line: "#7dffe6", glow: "#0a5a7a" },
  { name: "Captain's gold", from: 150, fast: 0.32, luck: 0.35, slack: 400, blank: "#5a1230", wrap: "#ffc02e", metal: "#ffc648", line: "#ffe48a", glow: "#5a1a10" }
];
export const poleOf = n => { let l = 1; POLES.forEach((p, i) => { if ((n ?? 0) >= p.from) l = i + 1; }); return l; };
export const MOVES = ["idle", "move", "jump", "fall", "glide", "dive", "swim", "slide", "sit", "floor", "drive", "board", "zip", "wave", "cheer", "clap", "dance", "spin", "robotdance", "worm", "flex", "point", "laugh", "think", "pose", "bow", "five", "fish", "cast", "reel", "hammer", "sleep", "bed", "bath", "down", "crouch", "swing", "aim", "play", "drink", "kick", "hover", "roll", "guard", "getup"];
export const CRITTERS = { butterfly: ["Butterfly", 2], beetle: ["Shiny beetle", 3], frog: ["Tree frog", 3], crab: ["Sand crab", 3], firefly: ["Firefly", 4], glowmoth: ["Glow moth", 5], snowbug: ["Snow bug", 4], goldbug: ["Golden scarab", 15] };
export const SNACK_MS = 15_000;
// ---- the ones that brought their own bones: rigged.js draws them ----
/** The clump. Asleep somewhere in the yellow rooms until somebody gets too close. */
MOBS.clump = { name: "The Clump", model: "rig", rig: "clump", hp: 1100, dmg: 24, speed: 4.3, sees: 60, reach: 3, gap: 2300, wind: 900, naps: 9, boss: true, poise: 340, drop: { bone: [8, 14], void: [5, 8], essence: [2, 4] }, credits: 60, tint: ["#c98a7a"], el: "shade", stat: "clump", xp: 200 };
MOBS.pigman = { name: "Hogarth the Butcher", model: "rig", rig: "pigman", hp: 3400, dmg: 28, speed: 5.4, sees: 30, reach: 4.6, gap: 2100, wind: 850, slam: 6, poise: 420, boss: true, bolt: { speed: 23, n: 3, spread: 0.5, c: "#ffb06a", y: 3, r: 0.9, s: 0.34 }, near: ["slam", "whirl", "slam", "charge"], far: ["charge", "fan", "charge"], calls: ["gnaw"], drop: { meat: [8, 14], iron: [14, 22], gold: [10, 16], hide: [4, 8] }, credits: 110, tint: ["#d88a7a"], el: "stone", stat: "pigman", xp: 250 };
MOBS.ophanim = { name: "The Ophanim", model: "rig", rig: "ophanim", hp: 7000, hp2: 10000, bars: 2, dmg: 24, speed: 4.2, sees: 70, reach: 6, gap: 2300, wind: 900, slam: 9, poise: 900, float: true, boss: true, bolt: { speed: 21, c: "#ffe08a", y: 5.4, r: 0.9, s: 0.4 }, ringC: "#ffe08a", near: ["slam", "ring", "rain", "slam"], far: ["fan", "rain", "ring", "fan"], near2: ["spiral", "rain", "slam", "ring"], far2: ["spiral", "rain", "gaze", "fan"], spoils: true, drop: { void: [14, 20], gold: [16, 24], crystal: [20, 30], essence: [4, 7] }, credits: 250, tint: ["#ffe08a", "#ff5a3a"], el: "spark", stat: "ophanim", xp: 600 };
// The dragon planet. One of them owns it, and she's asleep on everything she's ever taken.
MOBS.whelp = { name: "Dragon whelp", model: "rig", rig: "whelp", hp: 190, dmg: 13, speed: 6.4, sees: 24, reach: 3, gap: 2000, wind: 520, ai: "lunge", poise: 70, drop: { ember: [1, 2], hide: [1, 2] }, credits: 8, tint: ["#e0452e"], el: "fire", stat: "dragons" };
MOBS.drake = { name: "Ash drake", model: "rig", rig: "drake", hp: 620, dmg: 20, speed: 5.4, sees: 28, reach: 4.4, gap: 2300, wind: 720, slam: 5, poise: 180, mouth: [2.7, 2.6], room: 5.4, girth: 2.6, bolt: { speed: 22, n: 3, spread: 0.4, c: "#ffc24a", y: 2.4, r: 0.8, s: 0.34 }, boss: true, small: true, near: ["slam", "whirl", "breath"], far: ["fan", "charge", "breath"], calls: ["whelp"], drop: { gold: [6, 10], ember: [2, 4], hide: [2, 4] }, credits: 30, tint: ["#ffc648"], el: "fire", stat: "dragons", xp: 90 };
MOBS.ashwing = { name: "Ashwing", model: "rig", rig: "ashwing", hp: 1500, dmg: 25, speed: 6.2, sees: 34, reach: 5.4, gap: 2200, wind: 820, slam: 6.5, poise: 300, mouth: [4, 3.7], room: 7.2, girth: 3.6, bolt: { speed: 24, n: 5, spread: 0.6, c: "#a86bff", y: 3.4, r: 0.8, s: 0.36 }, breathC: "#b07cff", boss: true, near: ["slam", "whirl", "breath", "whirl"], far: ["breath", "charge", "fan"], calls: ["whelp"], drop: { void: [4, 8], gold: [8, 14], ember: [4, 7] }, credits: 65, tint: ["#5a4a7a"], el: "shade", stat: "dragons", xp: 160 };
MOBS.redspire = { name: "Redspire", model: "rig", rig: "redspire", hp: 6200, dmg: 30, speed: 6, sees: 48, reach: 8, gap: 2200, wind: 950, slam: 11, naps: 25, wakes: 2300, stays: true, poise: 620, mouth: [6.6, 5.6], room: 11, girth: 5, bolt: { speed: 25, n: 7, spread: 0.8, c: "#ff7a1a", y: 5.4, r: 1, s: 0.5 }, boss: true, near: ["slam", "whirl", "breath", "slam", "whirl"], far: ["breath", "charge", "rain", "fan", "breath"], calls: ["whelp"], drop: { gold: [22, 34], ember: [10, 16], crystal: [12, 20], essence: [3, 5] }, credits: 200, tint: ["#ff5a3a"], el: "fire", stat: "redspire", xp: 450, planet: true };
// The nightmare's own. None of them belong here, and they all look it.
MOBS.stray = { name: "Stray", model: "rig", rig: "dog", hp: 70, dmg: 9, speed: 7.6, sees: 70, reach: 2, gap: 1900, wind: 420, ai: "lunge", poise: 30, dread: true, drop: { bone: [1, 2], hide: [0, 1] }, credits: 4, tint: ["#2a2224"], el: "shade" };
MOBS.hollowhound = { name: "Hollow Hound", model: "rig", rig: "hound", hp: 170, dmg: 14, speed: 6.6, sees: 70, reach: 2.4, gap: 2000, wind: 520, ai: "lunge", poise: 70, dread: true, drop: { bone: [2, 4], meat: [1, 3] }, credits: 7, tint: ["#a01a1a"], el: "shade" };
MOBS.meatghost = { name: "Meat Ghost", model: "rig", rig: "meat", hp: 140, dmg: 13, speed: 4.6, sees: 70, reach: 2.7, gap: 1800, wind: 700, poise: 60, dread: true, drop: { meat: [1, 3], void: [0, 1] }, credits: 6, tint: ["#d8b8a8"], el: "shade" };
MOBS.mscry = { name: "Ms. Cry", model: "rig", rig: "cry", hp: 260, dmg: 18, speed: 6, sees: 70, reach: 2.3, gap: 1500, wind: 460, naps: 8, wakes: 1300, poise: 90, dread: true, drop: { void: [1, 3], essence: [0, 1] }, credits: 10, tint: ["#6a6462"], el: "shade" };
MOBS.sheet = { name: "Nobody", model: "rig", rig: "sheet", hp: 90, dmg: 11, speed: 3.4, sees: 70, reach: 2, gap: 2200, wind: 600, poise: 20, dread: true, drop: { void: [1, 2] }, credits: 5, tint: ["#e8e6e0"], el: "shade" };
MOBS.doll = { name: "The Doll", model: "rig", rig: "doll", hp: 220, dmg: 16, speed: 5.4, sees: 60, reach: 2.2, gap: 1400, wind: 420, poise: 60, dread: true, drop: { iron: [2, 4], void: [0, 2] }, credits: 8, tint: ["#e8e0c8"], el: "shade" };
MOBS.vulka = { ...MOBS.ashwing, name: "Vulka", rig: "vulka", hp: 3800, dmg: 27, credits: 130, breathC: "#ffd84a", bolt: { ...MOBS.ashwing.bolt, c: "#ffe27a" }, tint: ["#ffd84a"], planet: true };
MOBS.landlady = { name: "The Landlady", model: "rig", rig: "landlady", hp: 5200, dmg: 29, speed: 5.2, sees: 46, reach: 5.4, gap: 2100, wind: 900, slam: 8, poise: 520, girth: 2.2, room: 6, bolt: { speed: 20, n: 5, spread: 0.7, c: "#f0e0c0", y: 5, r: 0.9, s: 0.38 }, boss: true, near: ["slam", "whirl", "slam", "ring"], far: ["charge", "rain", "fan", "charge"], calls: ["doll", "sheet", "meatghost"], drop: { void: [12, 18], gold: [14, 20], bone: [10, 16], essence: [3, 5] }, credits: 180, tint: ["#e8e0c8"], el: "shade", planet: true, xp: 320 };
MOBS.saraph = { name: "The Saraph", model: "rig", rig: "saraph", hp: 3800, dmg: 26, speed: 5.6, sees: 90, reach: 5, gap: 2100, wind: 900, slam: 8, poise: 460, float: true, bolt: { speed: 21, n: 5, spread: 0.6, c: "#ff2a1a", y: 4.4, r: 0.8, s: 0.36 }, near: ["slam", "whirl", "ring", "slam"], far: ["fan", "charge", "rain", "fan"], calls: ["stray"], dread: true, drop: { void: [8, 14], gold: [8, 12], bone: [10, 16], essence: [1, 3] }, credits: 110, tint: ["#8a1018"], boss: true, el: "shade" };
// Quarantine. None of them got out.
const Z = (name, rig, more) => ({ name, model: "rig", rig, hp: 95, dmg: 11, speed: 4.2, sees: 34, reach: 2.1, gap: 1500, wind: 520, poise: 40, undead: true, drop: { bone: [0, 2], iron: [0, 1] }, credits: 4, tint: ["#6a7a4a"], el: "shade", stat: "zombies", ...more });
MOBS.zed = Z("Somebody's neighbor", "zed", {}); MOBS.zold = Z("Long gone", "zold", { hp: 130, speed: 3.2, dmg: 14 }); MOBS.zsol = Z("Dead soldier", "zsol", { hp: 190, speed: 5, dmg: 15, poise: 80, credits: 6, drop: { iron: [2, 4], bone: [0, 2] } }); MOBS.zcop = Z("Officer Down", "zcop", { hp: 110, speed: 7.2, dmg: 12, gap: 1700, ai: "lunge", credits: 6 }); MOBS.zhaz = Z("Hazmat", "zhaz", { hp: 240, speed: 3.6, dmg: 17, poise: 120, credits: 8, drop: { iron: [2, 5], void: [0, 1] } }); MOBS.zcrawl = Z("Crawler", "zcrawl", { hp: 60, speed: 2.9, dmg: 9, reach: 1.8, poise: 20 });
MOBS.zbig = Z("Clean-up crew", "zbig", { hp: 1500, speed: 4.4, dmg: 26, sees: 60, reach: 4.2, slam: 5.6, wind: 900, gap: 2300, poise: 320, girth: 1.4, boss: true, small: true, near: ["slam", "whirl", "slam"], far: ["charge", "charge", "fan"], calls: ["zed"], bolt: { speed: 19, n: 3, spread: 0.4, c: "#9aff4a", y: 3, r: 0.8, s: 0.32 }, drop: { iron: [8, 14], void: [2, 4], gold: [3, 6] }, credits: 45, xp: 110 });
MOBS.zzero = Z("Patient Zero", "zzero", { hp: 5600, speed: 5, dmg: 28, sees: 46, reach: 5, slam: 7.5, wind: 900, gap: 2100, poise: 540, girth: 1.8, room: 5.5, boss: true, near: ["slam", "whirl", "slam", "ring"], far: ["charge", "rain", "fan", "charge"], calls: ["zed", "zcop", "zcrawl"], ringC: "#9aff4a", bolt: { speed: 20, n: 5, spread: 0.7, c: "#9aff4a", y: 4, r: 0.9, s: 0.38 }, drop: { void: [12, 18], bone: [14, 20], iron: [14, 22], essence: [3, 5] }, credits: 190, xp: 340, planet: true, stat: "zero" });
MOBS.rotpod = Z("Rot pod", "blob", { hp: 220, dmg: 13, speed: 0, sees: 24, reach: 20, gap: 2700, wind: 800, ai: "root", poise: 200, bolt: { speed: 14, n: 3, spread: 0.4, c: "#ff6a8a", y: 2.1, s: 0.3 }, drop: { meat: [1, 3], essence: [0, 1] }, credits: 8, tint: ["#ff8a9a"] });
// Bigger things for the older planets.
MOBS.maiden = { name: "The Finger Maiden", model: "rig", rig: "maiden", hp: 420, dmg: 20, speed: 6.4, sees: 40, reach: 2.8, gap: 1800, wind: 700, naps: 9, wakes: 900, poise: 140, dread: true, drop: { void: [1, 3], bone: [2, 4] }, credits: 14, tint: ["#c86a6a"], el: "shade" };
MOBS.cinderhound = { name: "Cinder hound", model: "rig", rig: "magma", hp: 230, dmg: 18, speed: 7, sees: 28, reach: 2.6, gap: 1900, wind: 560, ai: "lunge", poise: 90, drop: { ember: [2, 4], hide: [1, 2] }, credits: 9, tint: ["#ff6a1a"], el: "fire" };
MOBS.longlegs = { name: "Longlegs", model: "rig", rig: "spider", hp: 160, dmg: 14, speed: 6, sees: 26, reach: 2.6, gap: 1700, wind: 480, ai: "lunge", poise: 60, drop: { hide: [1, 2], void: [0, 1] }, credits: 7, tint: ["#8a6a3a"], el: "shade" };
MOBS.oni = { name: "Tin-hat", model: "rig", rig: "oni", hp: 200, dmg: 16, speed: 5.8, sees: 26, reach: 2.2, gap: 1500, wind: 460, poise: 90, drop: { iron: [2, 4], gold: [0, 2] }, credits: 8, tint: ["#5ac8e0"], el: "stone" };
// Plants. By day they sleep and leave you alone, unless you hit one. grows: only in open ground, out of the way of roads and buildings.
MOBS.flytrap = { name: "Snapjaw", model: "rig", rig: "flytrap", hp: 240, dmg: 17, speed: 0, sees: 19, reach: 17, snap: 4.4, gap: 2300, wind: 620, ai: "root", sleeps: true, grows: true, poise: 150, bolt: { speed: 16, c: "#a8ff4a", y: 2.4, s: 0.26 }, drop: { herb: [2, 4], slime: [2, 4], essence: [0, 1] }, credits: 7, tint: ["#8fd04a"], el: "leaf", stat: "plants" };
MOBS.stalker = { name: "Creeping bud", model: "rig", rig: "stalker", hp: 150, dmg: 14, speed: 5.2, sees: 24, reach: 2.6, gap: 2100, wind: 520, ai: "lunge", sleeps: true, grows: true, poise: 80, drop: { herb: [1, 3], berry: [0, 2], ember: [0, 1] }, credits: 6, tint: ["#3fc48a"], el: "leaf", stat: "plants" };
DENS.push(["pigman", 1, 344, 328, null, 16], ["flytrap", 5, 232, -214, null, 58], ["flytrap", 5, -645, -170, null, 70], ["flytrap", 4, 96, 170, null, 60], ["flytrap", 3, -384, -368, null, 50], ["stalker", 4, -640, -130, null, 50], ["stalker", 4, 246, -260, null, 40], ["stalker", 3, -128, 136, null, 34], ["stalker", 3, -268, -40, null, 40]);
