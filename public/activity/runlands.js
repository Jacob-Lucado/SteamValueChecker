// Relic Rush: the places the causeway runs through. Every fork leads into a new one: its own sky, mist, stone and
// scenery. The order comes from the race's seed, so everybody runs through the same places.
import * as T from "./three-0.187-full.js";
import { load, loadMore, geo, toy, env } from "./stickart.js";

/** near: stands right beside the path. far: rises out of the mist further away. [model, paint, height in metres] */
export const LANDS = [
  { id: "ruins", name: "The Old Causeway", sky: { top: "#20265e", mid: "#b4567a", low: "#ff9d55", floor: "#43202c", sunColor: "#ffc27a", clouds: 0.62, stars: 0.35 }, fog: "#f0a468", mist: ["#ffb27a", "#6b3347"], sun: ["#ffb878", 4.6], hemi: ["#b9b4ff", "#6b3f2c", 0.5], stone: "#ffffff", side: "#ffffff", vox: "#ffffff", motes: "#ffcf8a", near: [], far: [] },
  { id: "frost", name: "Frostfall Pass", sky: { top: "#1c4f9c", mid: "#8fc3f0", low: "#eaf6ff", floor: "#6f8fb4", sunColor: "#fff2dc", clouds: 0.7, stars: 0 }, fog: "#cfe6fa", mist: ["#f4fbff", "#8fb4d8"], sun: ["#fff0dc", 3.6], hemi: ["#dcebff", "#8aa0bd", 0.8], stone: "#d3e6fb", side: "#9fc0e4", vox: "#d8ebff", motes: "#ffffff", snow: true,
    near: [["tree_pine", "#e4f1fb", 4.6], ["tree_xmas", "#ffffff", 5], ["snowman_body", "#ffffff", 2.2], ["crystals", "#8fd8ff", 2.2], ["gifts", "#e25a68", 1.4], ["lamp", "#ffffff", 3.4], ["cane", "#ffffff", 2.6]], far: [["spire", "#a9cdf0", 15], ["tree_pine", "#cfe2f2", 11], ["crystals", "#74c4ff", 9]] },
  { id: "sugar", name: "Sugar Steps", sky: { top: "#5b7cf0", mid: "#ff9fd6", low: "#fff0d6", floor: "#d98ac0", sunColor: "#fff0c4", clouds: 0.85, stars: 0 }, fog: "#ffd3e6", mist: ["#ffe9f5", "#e58fc4"], sun: ["#fff0cf", 3.6], hemi: ["#ffe2f4", "#c98ab0", 0.8], stone: "#ffc9dd", side: "#c98a5c", vox: "#ffb3d2", motes: "#fff2a8",
    near: [["lolly", "#ff5f9e", 3.6], ["lolly", "#5fc8ff", 3.2], ["gumdrops", "#ffb04a", 1.5], ["cane", "#ffffff", 3], ["ginger_body", "#c9864a", 2], ["gummy_body", "#6fe08a", 1.8]], far: [["lolly", "#c08aff", 15], ["cane", "#ffffff", 14], ["gumdrops", "#ff7ab0", 8]] },
  { id: "cinder", name: "Cinder Rift", sky: { top: "#12060c", mid: "#5a1a1c", low: "#ff6a2a", floor: "#3a0a08", sunColor: "#ff8a4a", clouds: 0.75, stars: 0.1 }, fog: "#8a2f1c", mist: ["#ff8a34", "#5c1108"], sun: ["#ff9a5c", 3.8], hemi: ["#ff9a7a", "#5a1c10", 0.6], stone: "#7a6462", side: "#6a4a44", vox: "#9a7470", motes: "#ff8a3c",
    near: [["rocks_red", "#8a3a2a", 2], ["tree_dead", "#3a2a2a", 4], ["fire", "#ffffff", 1.4], ["imp_body", "#d8452e", 1.8], ["bones", "#e8d8c0", 1.6], ["anvil", "#6a6a74", 1.2]], far: [["monolith", "#4a2a2a", 13], ["spire", "#5a2a24", 17], ["rocks_red", "#7a2f22", 9]] },
  { id: "cove", name: "Coral Shallows", sky: { top: "#0f6fd0", mid: "#5cc8f0", low: "#fdf3cf", floor: "#2a9ab0", sunColor: "#fff2c0", clouds: 0.55, stars: 0 }, fog: "#c4eef2", mist: ["#5ee0d8", "#0f7fa8"], sun: ["#fff2d2", 4.2], hemi: ["#d2f2ff", "#b8a27a", 0.75], stone: "#f2ddb0", side: "#d6b482", vox: "#ecd9b4", motes: "#d8ffff",
    near: [["palm", "#ffffff", 5.4], ["coral", "#ff7a8a", 1.9], ["coral", "#b07aff", 1.6], ["crab_body", "#ff6a4a", 1.4], ["hoard", "#ffc94a", 1.3], ["sign", "#ffffff", 2.4], ["rocks", "#c9b796", 1.6]], far: [["palm", "#ffffff", 12], ["rocks", "#b8a888", 9], ["coral", "#ff8a9a", 8]] },
  { id: "bloom", name: "Blossom Heights", sky: { top: "#2f6fd8", mid: "#9ccbff", low: "#ffe2ea", floor: "#7fae74", sunColor: "#fff0d2", clouds: 0.8, stars: 0 }, fog: "#e6e8f6", mist: ["#ffffff", "#a8bfe4"], sun: ["#fff0d8", 4], hemi: ["#e4f0ff", "#7c9a5c", 0.75], stone: "#d2e2b4", side: "#b8a894", vox: "#cfe0b0", motes: "#ffc4dc",
    near: [["tree_cherry", "#ffffff", 4.6], ["tree_oak", "#ffffff", 4.4], ["lantern", "#ff6a4a", 2.6], ["shroom_big", "#e2503c", 2.6], ["fence", "#ffffff", 1.3], ["books", "#c25a4a", 1.4]], far: [["tree_cherry", "#ffffff", 11], ["cloudpuff", "#ffffff", 6], ["cottage", "#ffffff", 9]] },
  { id: "bones", name: "Hollow Graves", sky: { top: "#0a0c22", mid: "#2c2a5c", low: "#7a5aa8", floor: "#1c1830", sunColor: "#c4d2ff", clouds: 0.7, stars: 0.7 }, fog: "#4a3f7a", mist: ["#8a7ac8", "#201a42"], sun: ["#b8c8ff", 3.4], hemi: ["#a8a4f0", "#3c3050", 0.75], stone: "#a7a0c4", side: "#7d7696", vox: "#aaa2c8", motes: "#9dff9a",
    near: [["tomb", "#b4b4c4", 1.8], ["pumpkins", "#ff8a2a", 1.4], ["tree_dead", "#4a4058", 4.2], ["candles", "#fff0c8", 1.4], ["bones", "#f0e8d8", 1.6], ["ghost_body", "#d8e8ff", 1.8]], far: [["spire", "#5a5080", 17], ["tree_dead", "#3a3450", 11], ["tomb", "#8a86a4", 8]] },
  { id: "rust", name: "The Clockworks", sky: { top: "#28364a", mid: "#a8804e", low: "#f2c274", floor: "#4a3420", sunColor: "#ffd58a", clouds: 0.9, stars: 0 }, fog: "#c89a5c", mist: ["#e0b070", "#5a3c20"], sun: ["#ffd092", 4.2], hemi: ["#ffe0b0", "#5c4632", 0.65], stone: "#b99c7c", side: "#a0643c", vox: "#b98a5c", motes: "#ffd27a",
    near: [["gears", "#c98a3c", 2.6], ["pipes", "#b8683c", 3], ["robot_body", "#9ab0c0", 2.2], ["anvil", "#7a8088", 1.3], ["lamp", "#d0a060", 3.4], ["chest", "#a86a34", 1]], far: [["gears", "#a8702e", 13], ["pipes", "#8f5430", 12], ["spire", "#6a4a34", 16]] },
  { id: "neon", name: "Starlit Span", sky: { top: "#04040f", mid: "#1c0f4a", low: "#c02aa0", floor: "#0a0a24", sunColor: "#7af0ff", clouds: 0.35, stars: 1 }, fog: "#401a6a", mist: ["#d23ab8", "#1a0c4a"], sun: ["#9ad8ff", 3.2], hemi: ["#b47aff", "#20204a", 0.8], stone: "#6a64b0", side: "#4a3a94", vox: "#8a7ae0", motes: "#6af4ff",
    near: [["alien", "#5cf0b8", 3], ["crystals", "#ff5ad8", 2.6], ["crystals", "#5ae8ff", 2.2], ["cube_body", "#8a6aff", 1.7], ["blocks", "#ffd24a", 1.8], ["jelly_body", "#5ad0ff", 2]], far: [["crystals", "#c05aff", 13], ["monolith", "#3a2a7a", 15], ["spire", "#4a3a9a", 18]] }
];
/** Which land comes after n forks: the old causeway first, then the rest shuffled, round and round. */
export function landOrder(seed) {
  let a = (seed ^ 0x5bd1e995) >>> 0; const r = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
  const rest = LANDS.slice(1); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const all = [LANDS[0], ...rest]; return n => all[n % all.length];
}

let ready = false; export const loadLands = () => Promise.all([load(), loadMore()]).then(() => { ready = true; });
const mats = new Map(), high = new Map();
const matFor = c => { if (!mats.has(c)) mats.set(c, toy(c)); return mats.get(c); };
/** One piece of scenery, its base at 0 and `tall` metres high. */
export function prop([id, paint, tall]) {
  if (!ready) return null; const g = geo(id); if (!g) return null;
  if (!high.has(id)) { g.computeBoundingBox(); high.set(id, g.boundingBox); } const b = high.get(id), k = tall / Math.max(0.1, b.max.y - b.min.y), m = new T.Mesh(g, matFor(paint)), o = new T.Group();
  m.scale.setScalar(k); m.position.y = -b.min.y * k; m.castShadow = tall < 7; m.userData.shared = true; o.add(m); return o;
}
export const tickLands = t => { env.time.value = t; };
export function dropLands() { for (const m of mats.values()) m.dispose(); mats.clear(); }

// ---- what you can pick up on the way ----
export const POWERS = {
  magnet: { name: "Relic magnet", secs: 9, color: "#ff4a5c", icon: "🧲", model: ["charm", "#ff4a5c", 0.9] },
  shield: { name: "Shield", secs: 0, color: "#5ad0ff", icon: "🛡️", model: ["armor", "#5ad0ff", 0.95] },
  double: { name: "Double relics", secs: 10, color: "#ffd23f", icon: "✨", model: ["crown", "#ffd23f", 0.7] }
};
