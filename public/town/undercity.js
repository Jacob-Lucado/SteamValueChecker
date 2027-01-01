// The city under the island: a hall as big as a neighborhood, two road tunnels that wind down to it, and everything that stands there.
// Shared by the server and the browser. Lines are the same as in plan.js: [model, x, z, turn, color, lift, size].
const { min, max, round, hypot } = Math, FLOOR = -52, CX = -190, CZ = -20;
export const CITY = { x: CX, z: CZ, y: FLOOR, rx: 92, rz: 64, ry: 37, name: "Undertown" };
export const CITY_ROOM = ["city", CITY.name, CX, FLOOR, CZ, CITY.rx, CITY.ry, CITY.rz, true];
export const CITY_SUB = "Everything they couldn't fit upstairs";
/** A road that sinks evenly from where it leaves the daylight to the level of the city's streets. y0: the ground at its door. */
function sink(y0, pts) {
  const Q = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => pts[min(pts.length - 1, max(0, i + k))]), n = max(1, round(hypot(c[0] - b[0], c[1] - b[1]) / 9)); for (let j = 0; j < n; j++) { const t = j / n, f = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); Q.push([f(0), f(1)]); } } Q.push(pts.at(-1));
  const L = [0]; for (let i = 1; i < Q.length; i++) L.push(L[i - 1] + hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const long = L.at(-1), ease = t => (t < 0.04 ? t * t / 0.08 : t > 0.96 ? 0.96 - (1 - t) ** 2 / 0.08 : t - 0.02) / 0.96; return Q.map(([x, z], i) => [x, y0 + (FLOOR - y0) * max(0, min(1, ease(min(1, L[i] / (long - 17))))), z]);
}
/** Where the roads go in: off the ring round the plaza, and off the road under Blossom Ridge. */
export const CITY_WAYS = [
  sink(15, [[11, -72], [11, -110], [8, -150], [-14, -180], [-52, -192], [-98, -180], [-140, -160], [-176, -128], [-190, -92], [-190, -70]]),
  sink(21, [[-293, 6], [-295, -40], [-308, -84], [-334, -102], [-360, -84], [-368, -44], [-360, -4], [-340, 30], [-300, 58], [-250, 70], [-206, 66], [-190, 44], [-190, 30]])
];
export const DOORS = CITY_WAYS.map(p => [p[0][0], p[0][2]]);
export const CITY_TUNNELS = CITY_WAYS.map(p => [5.8, p]);

// ----- the streets -----
const at = L => L.filter(l => l.length > 2).map(([m, a, b, q = 0, c = null, up = 0, s]) => [m, CX + a, CZ + b, q, c, `=${FLOOR + up}`, ...(s ? [s] : [])]), span = (n, f) => Array.from({ length: n }, (_, i) => f(i)), HUES = ["#ff2f9e", "#22dcff", "#ffd52e", "#8a5cf0", "#25c2b0", "#ff8a2b", "#e8413c", "#7ccf3f"];
const A = 50, B = 33, street = L => ({ k: "road", p: L.map(([x, z]) => [CX + x, FLOOR, CZ + z]) }), line = (x0, z0, x1, z1) => span(max(2, round(hypot(x1 - x0, z1 - z0) / 3)) + 1, i => { const t = i / max(2, round(hypot(x1 - x0, z1 - z0) / 3)); return [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]; });
/** Every road below the ground, as points with a height. */
export const CITY_ROADS = [...CITY_WAYS.map((p, i) => ({ k: "road", p, way: [[11, -63.5], [-293, 13]][i] })), street(line(0, -50, 0, 50)), street(line(-A, 0, A, 0)), street([...line(-A + 6, -B, A - 6, -B), [A - 2, -B + 1.4], ...line(A, -B + 6, A, B - 6), [A - 1.4, B - 2], ...line(A - 6, B, -A + 6, B), [-A + 2, B - 1.4], ...line(-A, B - 6, -A, -B + 6), [-A + 1.4, -B + 2], [-A + 6, -B]])];
export const CITY_DEEP = at([
  // north west: flats over shops, and somewhere to eat
  ["block_c", -40, -20.6, 0, "#7a5cc0"], ["block_b", -25.4, -20.4, 0, "#c0527a"], ["tower_c", -12.4, -21, 0, "#3a7ab8"], ["noodlebar", -39, -9.6, 2, "#ff2f9e"], ["diner", -24.6, -9.4, 2, "#22dcff"], ["bitsbobs", -11, -9.8, 2, "#ffd52e"],
  // north east: the arcade strip
  ["arcade", 13, -10, 2, "#ff2f9e"], ["pizzeria", 27.6, -9.8, 2, "#ff8a2b"], ["petshop", 40.6, -9.8, 2, "#25c2b0"], ["block_c", 12.6, -21.6, 0, "#4a9a8a"], ["block_b", 27, -21.4, 0, "#b86a3a"], ["block_c", 41, -21.6, 0, "#9a4a8a"],
  // south east: the market square and its stage
  ["stage", 28, 24.6, 2, "#ff2f9e"], ["fountain", 27.6, 11.4, 0], ...[[11, 9], [11, 14.6], [11, 20.2], [44, 9], [44, 14.6], [44, 20.2]].map(([x, z], i) => ["stall", x, z, x < 20 ? 3 : 1, HUES[i]]), ...[[18, 17], [37.4, 17], [18.6, 8.6], [37, 8.6]].map(([x, z], i) => ["tableset", x, z, 0, HUES[i + 2]]), ["foodcart", 14, 26, 3, "#ffd52e"], ["icecream", 42, 26, 1, "#ff8fd0"], ["jukebox", 21.6, 28, 2],
  // south west: the court, the garage and somewhere to sit
  ["hoop", -14, 26.6, 0], ["hoop", -14, 8.4, 2], ["warehouse", -39, 17, 1, "#8a5cf0"], ["saloon", -24.6, 14, 1, "#e8413c"], ["bench", -8, 14, 1], ["bench", -8, 21, 1], ["cabinet", -7.6, 9, 1, "#22dcff"], ["cabinet", -7.6, 10.3, 1, "#ff2f9e"], ["vending", -7.4, 25, 1, "#25c2b0"],
  // round the edge: old train cars people live in, a big screen, and rock that glows
  ["bigscreen", 60.6, 0, 1], ["trainnose", 20, -44.6, 1, "#c8a13a"], ["traincar", 12.4, -44.6, 1, "#c8a13a"], ["traincar", 27.6, -44.6, 1, "#c8a13a"], ["traincar", -20, -44.6, 1, "#3a7bf0"], ["trainnose", -27.6, -44.6, 3, "#3a7bf0"], ["sofa", 20, -40.4, 0, "#ff2f9e"], ["campfire", 24, -40, 0], ["armchair", 28, -40.4, 0, "#22dcff"], ["house2", -62.6, -12, 3, "#a9cfe8"], ["house2", -62.6, 13, 3, "#f2c9a0"], ["block_a", 24, 46.4, 2, "#5a6ab0"], ["boutique", -14, 44, 0, "#ff8fd0"], ["cafe", -32, 46, 0, "#ff8a2b"],
  ...span(26, i => { const a = i / 26 * 6.283 + 0.12, x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.5 * 74, z = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.5 * 51.4; return Math.abs(x) < 11 ? [] : [i % 2 ? "crystal" : "stalag", x, z, i % 4, HUES[i % 5], 0, 1.4 + (i % 3) * 0.7]; }),
  // the street
  ...span(8, i => -42 + i * 12).flatMap(x => [["lampneon", x, -38.2, 0], ["lampneon", x, 38.2, 2]]), ...[-36, -22, -8, 8, 22, 36].flatMap(x => [["lampneon", x, -5, 2], ["lampneon", x + 4, 5, 0]]), ...[-26, -14, 14, 26].flatMap(z => [["lampneon", -5, z, 1], ["lampneon", 5, z + 3, 3]]), ...[-20, 20].flatMap(z => [["lampneon", -55.2, z, 1], ["lampneon", 55.2, z, 3]]), ...[[-6.4, -6.4], [6.4, 6.4], [6.4, -6.4], [-6.4, 6.4]].flatMap(([x, z], i) => [["trashcan", x, z, 0], ["kiosk", x * 1.05, z * 5.4, i, HUES[i]]].slice(0, i < 2 ? 2 : 1)), ...[["cr_taxi", -30, -29.6, 1], ["cr_van", 16, -29.6, 1], ["cr_suv", 38, 29.6, 3], ["cr_sedan_sports", -26, 29.6, 3], ["cr_hatchback_sports", 46.6, -14, 0], ["cr_delivery", -46.6, 10, 2]].map(([m, x, z, q], i) => [m, x, z, q, HUES[i]]), ["launchpad", 6.4, 44, 0, "#ff2f9e"]
]);
/** Food, drink and shops, working like something somebody placed: [id, model, x, y, z, turn, size]. */
export const CITY_SHOPS = CITY_DEEP.filter(l => ["pizzeria", "noodlebar", "diner", "cafe", "icecream", "bitsbobs", "stall", "petshop"].includes(l[0])).map(([k, x, z], i) => [`u${i}`, k, x, FLOOR, z, 0, 1]);
export const CITY_CHESTS = [[CX - 66, CZ + 30, FLOOR], [CX + 66, CZ - 30, FLOOR], [CX + 34, CZ - 47, FLOOR], [CX - 46, CZ + 44, FLOOR]];
