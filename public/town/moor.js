// Dreadmoor: black sand, dead trees, a sunken village and a house on a hill with its lights on. Nobody's lived there for a long time.
// Shared by the server and the browser. Lines are the same as in plan.js: [model, x, z, turn, color, lift, size].
const MX = -384, MZ = -368, { cos, sin, PI, atan2 } = Math; let seed = 13; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, span = (n, f) => Array.from({ length: n }, (_, i) => f(i)), M = L => L.filter(l => l && l.length > 2).map(([m, x, z, ...r]) => [m, MX + x, MZ + z, ...r]);
export const MOOR_AT = { x: MX, z: MZ, r: 88, house: [MX + 6, MZ - 34], village: [MX - 4, MZ + 26], bog: [MX - 44, MZ + 4] };
export const MOOR_SUBS = { moor: "Don't answer if they call you" }, MOOR_ICON = { moor: "skull" }, MOOR_ARRIVE = { moor: [MX - 4, MZ + 58] }, MOOR_CANNONS = [["moor", MX + 30, MZ + 50]], MOOR_LANDINGS = { moor: [MX - 4, MZ + 50] };
const HX = 6, HZ = -34, VX = -4, VZ = 26, BONE = "#b9ad98", ROT = "#5d5548";
/** The house: a gray keep with one tower too many, a crypt for a cellar and a gate that's never shut. */
const house = [
  ["townhall", HX, HZ, 0, "#4a4450", null, 0.72], ...[[-14.6, -9], [14.6, -9]].map(([x, z], i) => ["cs_tower_hexagon_base", HX + x, HZ + z, i, "#3a3542", null, 1.1]), ...[[-14.6, -9], [14.6, -9]].map(([x, z], i) => ["cs_tower_hexagon_roof", HX + x, HZ + z, i, "#2a2030", 5.2, 1.1]),
  ...span(20, i => { const a = i / 20 * 2 * PI + 0.16; return Math.abs(a - PI / 2) < 0.24 ? null : ["gy_iron_fence", HX + cos(a) * 21, HZ + sin(a) * 21, (PI / 2 - a) / (PI / 2), null, null, 1.9]; }), ["gy_iron_fence_border_gate", HX, HZ + 21, 0, null, null, 2.2],
  ...[-3.6, 3.6].flatMap(x => [["gy_lightpost_single", HX + x, HZ + 18, 0, null, null, 1.6], ["torchpost", HX + x, HZ + 12.6, 0]]), ["statue", HX - 10, HZ + 13, 1, "#6a6470"], ["statue", HX + 10, HZ + 13, 3, "#6a6470"], ["gy_coffin_old", HX - 7, HZ + 15, 0.6, null, null, 2], ["gy_crypt", HX + 14, HZ + 5, 3, null, null, 2.2]
];
/** The village: four houses that lean, a church yard and a well. */
const village = [
  ...[["house2", -17, -13, 0.12, "#57504a"], ["house", 25, -13, 0.06, "#4e4a52"], ["house2", -19, 10, 3.1, "#5b4c44"], ["house", 18, 9, 1.05, "#54463e"]].map(([m, x, z, q, c]) => [m, VX + x, VZ + z, q, c]), ["gy_crypt_large", VX, VZ + 17, 2, null, null, 2.2], ["gy_crypt_large_roof", VX, VZ + 17, 2, null, null, 2.2],
  ...span(5, r => span(6, c => (r * 6 + c) % 7 === 3 ? null : [["gy_gravestone_cross", "gy_gravestone_round", "gy_gravestone_broken", "gy_gravestone_bevel", "gy_cross_wood", "gy_gravestone_decorative"][(r * 5 + c * 2) % 6], VX - 7.6 + c * 3 + (rnd() - 0.5) * 0.7, VZ - 5 + r * 3.1 + (rnd() - 0.5) * 0.6, 2 + (rnd() - 0.5) * 0.35, null, null, 1.7])).flat(), ...[[-7, -4], [1.4, 2], [4.4, 5]].map(([x, z]) => ["gy_grave", VX + x, VZ + z, 0, null, null, 1.6]),
  ["gy_altar_wood", VX, VZ - 11, 0, null, null, 1.8], ["gy_fire_basket", VX - 3, VZ - 11, 0, null, null, 1.7], ["gy_fire_basket", VX + 3, VZ - 11, 0, null, null, 1.7], ["torchpost", VX - 11, VZ, 0], ["torchpost", VX + 11, VZ + 3, 0], ["gy_lightpost_double", VX - 11, VZ - 18, 0, null, null, 1.7], ["gy_lightpost_single", VX + 10, VZ - 19, 0, null, null, 1.7], ["cart", VX + 22, VZ - 3, 0.4], ["gy_debris_wood", VX - 25, VZ - 2, 1, null, null, 2.2], ["gy_coffin", VX + 7, VZ - 20, 0.3, null, null, 1.9], ["w_still", VX - 22, VZ + 18, 1], ["campfire", VX + 25, VZ + 18, 0]
];
/** Round the edges: bones, a ring of old stones, and pumpkins somebody still carves. */
const wild = [
  ...span(9, i => { const a = i / 9 * 2 * PI; return ["gy_pillar_obelisk", 46 + cos(a) * 9, 2 + sin(a) * 9, a, null, null, 2.1 + (i % 3) * 0.7]; }), ["gy_altar_stone", 46, 2, 0, null, null, 2.2], ["gy_candle_multiple", 46, 3.8, 0, null, null, 2], ["gy_character_ghost", 0, 0].slice(0, 0),
  ...span(26, i => { const a = i * 2.4 + 0.3, d = 40 + rnd() * 30, x = cos(a) * d, z = sin(a) * d; return Math.hypot(x - HX, z - HZ) < 26 || Math.hypot(x - VX, z - VZ) < 30 || Math.hypot(x + 44, z - 4) < 20 || Math.hypot(x - 46, z - 2) < 13 || Math.hypot(x, z) > 62 ? null : [["gy_pine_crooked", "gy_trunk", "gy_rocks_tall", "gy_pumpkin_carved", "gy_urn", "gy_cross_column", "gy_pumpkin_tall_carved"][i % 7], x, z, i, null, null, 1.7 + rnd()]; }), ["gy_trunk_long", -50, 12, 0.4, null, 0.3, 2.4], ["gy_shovel_dirt", -28, 26, 0, null, null, 1.8], ["launchpad", 34, 44, 0, "#6a2fd0"], ["sv_tent_canvas", 27, 50, 0.7, "#5a4a3a", null, 1.4]
];
export const MOOR = M([...house, ...village, ...wild]).concat([["bigcannon", MX + 30, MZ + 50, atan2(MX + 30, MZ + 50) / (PI / 2), "#6a2fd0"]]); void BONE; void ROT;
export const MOOR_FOOTING = {};
export const MOOR_CHESTS = [[MX + HX + 9, MZ + HZ - 16, null], [MX - 50, MZ + 12, null], [MX + 46, MZ - 2, null], [MX + VX - 24, MZ + VZ + 6, null]];
export const MOOR_CARDS = [["moor", MX + VX, MZ + VZ - 9, null]], MOOR_DIGS = [[MX + 30, MZ + 20], [MX - 30, MZ - 30], [MX - 56, MZ - 10]];
/** [monster, how many, x, z, y, how far they roam, only at night] */
export const MOOR_DENS = [["hollow", 3, MX - 30, MZ - 14, null, 30], ["bones", 4, MX + VX, MZ + VZ, null, 24, true], ["husk", 3, MX + 40, MZ + 8, null, 24], ["flitter", 3, MX - 44, MZ + 4, null, 18]];
export const MOOR_RIDES = [["horse", MX + 33, MZ + 40, "#1c1a20"]];
