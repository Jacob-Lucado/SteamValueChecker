// Stat Stick's world and rules, shared by the server and the browser: where everything stands, what each monster
// gives you, and what your numbers are worth. North is -z; each land starts where the one before it ends.
export const LEN = 66, GAP = 12, STEP = LEN + GAP, CAMP = 17;
export const STATS = { atk: "Damage", hp: "Health", reg: "Healing", def: "Armor", crit: "Critical" };
export const AREAS = [
  { id: "frost", name: "Frostnook", need: null },
  { id: "moss", name: "Mossroot", need: "Sir Melts-a-Lot" },
  { id: "cinder", name: "Cinder Gulch", need: "King Cap" },
  { id: "geode", name: "Geode Deep", need: "Slagjaw" },
  { id: "glitch", name: "The Glitch", need: "Prism Pincer" }
];
// k: model, stat: what it gives, hp/atk: next to the land's own numbers, r: how wide, v: speed, n: how many, mean: comes at you first
export const MOBS = {
  snowman: { name: "Grumpy Snowman", land: 0, k: "snowman", stat: "atk", hp: 1, atk: 0.8, gain: 1, r: 0.55, v: 2.6, n: 6, paint: "#d43a4a" },
  slush: { name: "Slushling", land: 0, k: "slime", stat: "reg", hp: 0.8, atk: 0.6, gain: 1, r: 0.5, v: 2.4, n: 4, paint: "#7fd0ff" },
  ginger: { name: "Gingerguard", land: 0, k: "ginger", stat: "hp", hp: 1.5, atk: 1.1, gain: 1, r: 0.45, v: 3.2, n: 6, paint: "#d63447", mean: 1 },
  gift: { name: "Gift Mimic", land: 0, k: "mimic", stat: "crit", hp: 2.6, atk: 1.6, gain: 1, r: 0.6, v: 3.4, n: 2, paint: "#2f9e58", loot: 1 },
  shroom: { name: "Stompcap", land: 1, k: "shroom", stat: "hp", hp: 1.2, atk: 0.9, gain: 1, r: 0.6, v: 2.6, n: 6, paint: "#d8432f" },
  slime: { name: "Bog Slime", land: 1, k: "slime", stat: "reg", hp: 0.9, atk: 0.7, gain: 1, r: 0.5, v: 2.6, n: 4, paint: "#7be04a" },
  beetle: { name: "Barkback", land: 1, k: "beetle", stat: "def", hp: 1.6, atk: 0.9, gain: 1, r: 0.6, v: 2.8, n: 5, paint: "#3f8f63" },
  boar: { name: "Tuskhog", land: 1, k: "boar", stat: "atk", hp: 1.4, atk: 1.4, gain: 1, r: 0.65, v: 5, n: 5, paint: "#8a5a3c", mean: 1 },
  imp: { name: "Cinder Imp", land: 2, k: "imp", stat: "atk", hp: 1, atk: 1.2, gain: 1, r: 0.45, v: 4, n: 6, paint: "#e0432c", mean: 1 },
  ember: { name: "Ember Blob", land: 2, k: "slime", stat: "reg", hp: 1, atk: 0.8, gain: 1, r: 0.5, v: 2.7, n: 4, paint: "#ff8a2a" },
  scarab: { name: "Coalback", land: 2, k: "beetle", stat: "def", hp: 1.6, atk: 1, gain: 1, r: 0.6, v: 3, n: 5, paint: "#b2402a" },
  golem: { name: "Slag Golem", land: 2, k: "golem", stat: "hp", hp: 2.2, atk: 1.5, gain: 1.5, r: 0.75, v: 2.2, n: 5, paint: "#6e5a58" },
  crab: { name: "Quartz Crab", land: 3, k: "crab", stat: "def", hp: 1.6, atk: 1, gain: 1, r: 0.7, v: 3, n: 5, paint: "#8d6be0" },
  bat: { name: "Gloomwing", land: 3, k: "bat", stat: "atk", hp: 0.9, atk: 1.2, gain: 1, r: 0.45, v: 5, n: 6, paint: "#5d4aa8", mean: 1 },
  goo: { name: "Glowgoo", land: 3, k: "slime", stat: "reg", hp: 1, atk: 0.8, gain: 1, r: 0.5, v: 2.8, n: 4, paint: "#d06bff" },
  shard: { name: "Shardhulk", land: 3, k: "golem", stat: "hp", hp: 2.2, atk: 1.5, gain: 1.5, r: 0.75, v: 2.3, n: 5, paint: "#5f7fd6" },
  cube: { name: "Loose Pixel", land: 4, k: "cube", stat: "hp", hp: 1.5, atk: 1.1, gain: 1, r: 0.6, v: 3, n: 5, paint: "#3b4a8c" },
  popup: { name: "Pop-up", land: 4, k: "popup", stat: "atk", hp: 1.1, atk: 1.3, gain: 1, r: 0.6, v: 4.2, n: 6, paint: "#3a7bff", mean: 1 },
  bug: { name: "Actual Bug", land: 4, k: "beetle", stat: "def", hp: 1.6, atk: 1.1, gain: 1, r: 0.6, v: 3.6, n: 5, paint: "#24d18b" },
  eye: { name: "Watcher", land: 4, k: "eye", stat: "crit", hp: 1.8, atk: 1.4, gain: 1, r: 0.55, v: 3, n: 4, paint: "#ff4fa3" }
};
// fit: about how much power makes it a fair fight
export const BOSSES = [
  { name: "Sir Melts-a-Lot", k: "snowman", paint: "#3b6fd8", size: 3, moves: ["slam", "spray", "rush"], fit: 600 },
  { name: "King Cap", k: "shroom", paint: "#8c3fd1", size: 3, moves: ["leap", "ring", "spray"], fit: 2400 },
  { name: "Slagjaw", k: "golem", paint: "#7d2f22", size: 2.8, moves: ["slam", "line", "spray", "rush"], fit: 8500 },
  { name: "Prism Pincer", k: "crab", paint: "#37b6d9", size: 3, moves: ["line", "ring", "spray", "rush"], fit: 42000 },
  { name: "The Final Build", k: "cube", paint: "#ff3f86", size: 3.1, moves: ["leap", "line", "ring", "spray", "rush"], fit: 170000 }
];
/** What a land's numbers are worth: each one is a good deal tougher than the last, and pays to match. */
export const HARD = [1, 5.5, 28, 135, 620].map((m, i) => ({ hp: 26 * m, atk: 6 * [1, 4.6, 21, 92, 400][i], gain: [0.8, 3, 12, 52, 230][i] }));
export const gainOf = (mob, land) => { const g = HARD[land].gain * mob.gain; return mob.stat === "crit" ? 0.5 : mob.stat === "hp" ? g * 6 : mob.stat === "reg" ? g * 0.22 : mob.stat === "def" ? g * 0.6 : g; };

// ---- weapons and what you wear ----
export const WEAPONS = {
  axe: { name: "Axe", every: 620, reach: 2.5, arc: 1.25, dmg: 1, hits: 3, tell: "Hits up to three at once" },
  blade: { name: "Blade", every: 380, reach: 2.4, arc: 0.7, dmg: 0.64, hits: 1, tell: "Fast, one at a time" },
  hammer: { name: "Hammer", every: 980, reach: 2.7, arc: 3.2, dmg: 1.42, hits: 8, stun: 700, tell: "Slow, but it hits all round you and stuns" },
  spear: { name: "Spear", every: 540, reach: 4, arc: 0.3, dmg: 0.9, hits: 4, tell: "Long reach, straight through" }
};
export const RARE = [{ name: "Plain", c: "#c3cbd6" }, { name: "Fine", c: "#59d17a" }, { name: "Rare", c: "#4da3ff" }, { name: "Epic", c: "#c06bff" }, { name: "Mythic", c: "#ffb52e" }];
export const SLOTS = { weapon: "Weapon", helm: "Helmet", armor: "Armor", charm: "Charm" };
const METAL = ["#b9c4d2", "#7fb48a", "#d98a5a", "#8f86e8", "#ff6fb0"];
export const metalOf = it => METAL[it.l] ?? METAL[0];
/** How many percent an item adds. Better kinds and later lands count for more, and every upgrade adds a bit. */
export const worth = it => Math.round(([10, 22, 38, 60, 90][it.r] + it.l * 14) * (0.9 + (it.q ?? 0.5) * 0.2) * (1 + (it.u ?? 0) * 0.12));
const WORDS = [["Frostbit", "Snowy", "Peppermint"], ["Mossy", "Bark", "Thorn"], ["Cinder", "Slag", "Ember"], ["Geode", "Prism", "Hollow"], ["Glitched", "Null", "Patched"]], KIND = { axe: "Axe", blade: "Blade", hammer: "Hammer", spear: "Spear", helm: "Helm", armor: "Plate", charm: "Charm" };
export const nameOf = it => `${WORDS[it.l]?.[Math.floor((it.q ?? 0) * 2.99)] ?? ""} ${KIND[it.k]}`.trim();
export const perkOf = it => ({ weapon: "damage", helm: "health", armor: "armor", charm: "healing" })[it.s];
export const upCost = it => Math.round((4 + it.r * 4 + it.l * 6) * (1 + (it.u ?? 0) * 0.8)), scrapOf = it => [1, 3, 8, 20, 45][it.r] + it.l * (it.r + 1) + Math.round(upCost(it) * (it.u ?? 0) * 0.2), UP_MAX = 10;

/** Everything your save adds up to. */
export function power(s) {
  const on = k => (s.on?.[k] ? worth(s.on[k]) / 100 : 0), a = s.stats, kind = s.on?.weapon?.k ?? "axe";
  const atk = (10 + a.atk) * (1 + on("weapon")), hp = Math.round((100 + a.hp) * (1 + on("helm"))), def = (2 + a.def) * (1 + on("armor")), reg = (1 + a.reg) * (1 + on("charm")), crit = Math.min(60, 5 + a.crit + (s.on?.charm ? 2 + s.on.charm.r * 2 : 0));
  return { kind, atk, hp, def, reg, crit, total: Math.round(atk * 6 + hp * 0.7 + def * 5 + reg * 8 + crit * 4) };
}
/** how big you've got: quick at first, then slower */
export const sizeOf = total => Math.min(1.75, 0.92 + Math.log10(Math.max(1, total / 120)) * 0.22);
export const soften = (dmg, def) => Math.max(dmg * 0.12, dmg * dmg / (dmg + def * 1.6));
export const fmt = n => { n = Number(n) || 0; const a = Math.abs(n); return a < 10 && n % 1 ? n.toFixed(1) : a < 1000 ? String(Math.round(n)) : a < 1e6 ? (n / 1e3).toFixed(a < 1e4 ? 2 : a < 1e5 ? 1 : 0) + "K" : a < 1e9 ? (n / 1e6).toFixed(a < 1e7 ? 2 : 1) + "M" : (n / 1e9).toFixed(2) + "B"; };

// ---- the ground ----
export const start = i => -i * STEP, end = i => start(i) - LEN;
export const pathX = z => Math.sin(z * 0.05) * 6 + Math.sin(z * 0.021 + 1) * 4;
const half = (z, i) => 23 + Math.sin(z * 0.17 + i * 2) * 2.4 + Math.sin(z * 0.41 + i) * 1.3;
const soft = (a, b, k = 5) => { const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); }; // smooth smallest
const boxed = (x, z, w, z0, z1, r) => { const dx = Math.abs(x) - w + r, dz = Math.abs(z - (z0 + z1) / 2) - (z0 - z1) / 2 + r; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r; };
/** How far outside the walkable ground a spot is. Below zero is inside. */
export function edge(x, z) {
  let d = soft(boxed(x - pathX(8), z, 12, CAMP, -2, 6), Math.max(Math.abs(x - pathX(z)) - 3.4, z - 4, -z - GAP - 3), 3); d = Math.min(d, boxed(x - pathX(8), z, 12, CAMP, -2, 6));
  const i = Math.max(0, Math.min(AREAS.length - 1, Math.floor(-z / STEP))); for (const k of [i - 1, i, i + 1]) if (AREAS[k]) { d = Math.min(d, boxed(x, z, half(z, k), start(k) - 1, end(k) + 1, 9)); if (k < AREAS.length - 1) d = Math.min(d, Math.max(Math.abs(x - pathX(z)) - 3.4, z - end(k) - 3, start(k + 1) - 3 - z)); }
  return d;
}
/** The gate out of land i: closed until its boss has been beaten. */
export const gateZ = i => end(i) - GAP / 2;
export const landAt = z => (z > 0 ? -1 : Math.max(0, Math.min(AREAS.length - 1, Math.floor(-z / STEP))));
const smooth = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
export function height(x, z) { const d = edge(x, z), roll = (Math.sin(x * 0.13 + z * 0.09) + Math.sin(z * 0.17 - x * 0.05 + 2)) * 0.22; return roll * smooth(-1, -8, d) + smooth(0.2, 9, d) * (4.6 + Math.sin(x * 0.21 + z * 0.33) * 1.5 + Math.sin(z * 0.11) * 1.2) + smooth(0, 1.6, d) * 0.5; }

// ---- where things stand: worked out once, the same for everybody ----
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SCENE = [
  [["tree_pine", 22, 1.1], ["tree_xmas", 3, 1.3], ["gifts", 5, 1.1], ["cane", 9, 0.35], ["lamp", 7, 0.3], ["rocks", 11, 1], ["cottage", 2, 2.4], ["fence", 5, 0]],
  [["tree_oak", 20, 0.7], ["shroom_big", 10, 0.6], ["rocks", 13, 1], ["fence", 4, 0], ["lamp", 3, 0.3]],
  [["rocks_red", 22, 1.1], ["tree_dead", 15, 0.5], ["rocks", 4, 1], ["crystals", 3, 0.9]],
  [["crystals", 25, 0.9], ["rocks", 13, 1], ["shroom_big", 7, 0.6]],
  [["monolith", 21, 0.8], ["crystals", 9, 0.9], ["rocks", 8, 1]]
];
export const bossAt = i => ({ x: pathX(end(i) + 13) * 0.5, z: end(i) + 13 });
let made = null;
export function layout() {
  if (made) return made; const R = rng(77), spots = [], props = [], solid = [], far = (l, x, z, d) => l.every(o => Math.hypot(o.x - x, o.z - z) > d);
  const put = (k, x, z, h, s, r) => { props.push({ k, x, z, h, s }); if (r) solid.push({ x, z, r: r * s }); };
  for (let i = 0; i < AREAS.length; i++) {
    const kinds = Object.entries(MOBS).filter(([, m]) => m.land === i), b = bossAt(i), here = [];
    // the same kinds stand in loose groups, the easy ones by the way in
    kinds.forEach(([id, m], q) => { let gx = 0, gz = 0; for (let n = 0; n < m.n; n++) for (let t = 0; t < 400; t++) { const fresh = n % 3 === 0; if (fresh && t % 40 === 0) { gx = (R() - 0.5) * 34; gz = start(i) - 7 - (m.loot ? R() * 38 : ((q + R() * 2.2) / 5) * 40); } const x = gx + (R() - 0.5) * 9, z = gz + (R() - 0.5) * 9; if (edge(x, z) > -3 || Math.hypot(x - b.x, z - b.z) < 13 || z > start(i) - 5 || !far(here, x, z, 3.2 - t / 250)) continue; here.push({ x, z }); spots.push({ id: spots.length, m: id, land: i, x, z }); break; } });
    spots.push({ id: spots.length, boss: true, land: i, x: b.x, z: b.z });
    for (const [k, n, r] of SCENE[i]) for (let c = 0; c < n; c++) for (let t = 0; t < 300; t++) {
      const x = (R() - 0.5) * 54, z = start(i) - 2 - R() * (LEN - 4), d = edge(x, z), big = r > 0.95 || /tree|shroom|cottage|monolith/.test(k); if (d > (big ? 1.2 : -0.6) || d < (big && R() > 0.3 ? -6 : -20) || Math.abs(x - pathX(z)) < 3 + r || !far(here, x, z, 2.2 + r) || Math.hypot(x - b.x, z - b.z) < 10 + r || !far(props, x, z, 1.6 + r)) continue;
      put(k, x, z, k === "cottage" ? (x > 0 ? 1.3 : -1.3) + R() * 0.5 : k === "lamp" ? 0 : R() * 6.28, (k === "cane" || k === "lamp" ? 1 : 0.85 + R() * 0.4), k === "fence" ? 0.6 : r); break;
    }
    // a wall of the same things just past the edge, so the land feels closed in
    const wall = { 0: ["tree_pine", "tree_pine", "rocks"], 1: ["tree_oak", "tree_oak", "shroom_big"], 2: ["rocks_red", "tree_dead", "rocks_red"], 3: ["crystals", "rocks", "crystals"], 4: ["monolith", "monolith", "crystals"] }[i];
    for (let c = 0; c < 64; c++) for (let t = 0; t < 60; t++) { const x = (R() - 0.5) * 76, z = start(i) + 4 - R() * (LEN + 8), d = edge(x, z); if (d < 1.4 || d > 9 || !far(props, x, z, 2.3)) continue; props.push({ k: wall[Math.floor(R() * 3)], x, z, h: R() * 6.28, s: 1 + R() * 0.55 }); break; }
    if (i < AREAS.length - 1) { const z = gateZ(i), x = pathX(z), a = Math.atan2(pathX(z - 1) - pathX(z + 1), 2); props.push({ k: "gate", x, z, h: a, s: 1 }); for (const sd of [-1, 1]) solid.push({ x: x + Math.cos(a) * 4.1 * sd, z: z - Math.sin(a) * 4.1 * sd * -1, r: 0.9 }); }
  }
  const cx = pathX(8); put("tent", cx - 6.5, 11.5, 0.7, 1.15, 1.6); put("fire", cx, 8.5, 0, 1.1, 0.75); put("anvil", cx + 6, 6.5, -0.4, 1, 0.6); put("chest", cx + 5.6, 11.6, -0.6, 1.15, 0.7); for (const [x, z] of [[-9, 4], [9.5, 3], [-4, 15.5], [4, 16]]) put("tree_pine", cx + x, z, x, 1.05, 0.6); put("lamp", cx - 3.4, 1.6, 0, 1, 0.3); put("lamp", cx + 3.6, 1.2, 0, 1, 0.3); put("gifts", cx - 9, 8, 1, 0.9, 1);
  for (let c = 0; c < 26; c++) for (let t = 0; t < 60; t++) { const x = cx + (R() - 0.5) * 50, z = 27 - R() * 30, d = edge(x, z); if (d < 1.6 || d > 11 || !far(props, x, z, 2.3)) continue; props.push({ k: "tree_pine", x, z, h: R() * 6, s: 1 + R() * 0.5 }); break; }
  return (made = { spots, props, solid });
}
export const CAMP_AT = { x: pathX(8), z: 5 }, CHEST = { x: pathX(8) + 5.6, z: 11.6 }, ANVIL = { x: pathX(8) + 6, z: 6.5 };
/** Moves a round body out of rocks, trees and the edge of the world. `open` is how many lands are open. */
export function settle(p, r, open) {
  for (const o of layout().solid) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
  for (let n = 0; n < 3; n++) { const d = edge(p.x, p.z) + r; if (d <= 0) break; const e = 0.1, gx = edge(p.x + e, p.z) - edge(p.x - e, p.z), gz = edge(p.x, p.z + e) - edge(p.x, p.z - e), l = Math.hypot(gx, gz) || 1; p.x -= gx / l * d; p.z -= gz / l * d; }
  const lim = open < AREAS.length ? gateZ(open - 1) + 0.7 + r : -Infinity; if (p.z < lim) p.z = lim; return p;
}
