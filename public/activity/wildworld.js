// Wildbound: the rules both sides share. The browser runs the walking and the wild battles with these; the server runs
// the Showdown battles with the very same numbers, so a critter hits just as hard in either place.

export const TYPES = {
  ember: { name: "Ember", color: "#ff7a3d" },
  tide: { name: "Tide", color: "#3fa7ff" },
  bloom: { name: "Bloom", color: "#5fd067" },
  spark: { name: "Spark", color: "#ffd23f" },
  frost: { name: "Frost", color: "#9ee6ff" },
  wild: { name: "Wild", color: "#c9b79c" }
};
// attacker type -> defender type -> multiplier (anything missing is 1)
const CHART = {
  ember: { bloom: 2, frost: 2, tide: 0.5, ember: 0.5 },
  tide: { ember: 2, tide: 0.5, bloom: 0.5 },
  bloom: { tide: 2, bloom: 0.5, ember: 0.5, frost: 0.5 },
  spark: { tide: 2, frost: 2, bloom: 0.5, spark: 0.5 },
  frost: { bloom: 2, spark: 0.5, frost: 0.5, ember: 0.5 },
  wild: {}
};
export const eff = (atk, def) => CHART[atk]?.[def] ?? 1;

// power 0 = a move that changes stats instead of hitting
export const MOVES = {
  tackle: { name: "Tackle", type: "wild", power: 40, acc: 100 },
  pounce: { name: "Pounce", type: "wild", power: 60, acc: 90 },
  growl: { name: "Growl", type: "wild", power: 0, acc: 100, foe: { atk: -1 }, text: "Lowers the foe's attack." },
  harden: { name: "Harden", type: "wild", power: 0, acc: 100, self: { def: 1 }, text: "Raises your defense." },
  howl: { name: "Howl", type: "wild", power: 0, acc: 100, self: { atk: 1 }, text: "Raises your attack." },
  cinder: { name: "Cinder", type: "ember", power: 40, acc: 100 },
  flamedash: { name: "Flame Dash", type: "ember", power: 65, acc: 95 },
  blaze: { name: "Blaze", type: "ember", power: 90, acc: 80 },
  splash: { name: "Splash Shot", type: "tide", power: 40, acc: 100 },
  ripple: { name: "Ripple", type: "tide", power: 65, acc: 95 },
  undertow: { name: "Undertow", type: "tide", power: 90, acc: 80 },
  leaf: { name: "Leaf Toss", type: "bloom", power: 40, acc: 100 },
  vine: { name: "Vine Snap", type: "bloom", power: 65, acc: 95 },
  bloomburst: { name: "Bloomburst", type: "bloom", power: 90, acc: 80 },
  static: { name: "Static", type: "spark", power: 40, acc: 100 },
  jolt: { name: "Jolt", type: "spark", power: 65, acc: 95 },
  thunder: { name: "Thunderclap", type: "spark", power: 90, acc: 80 },
  chill: { name: "Chill", type: "frost", power: 40, acc: 100 },
  icefang: { name: "Ice Fang", type: "frost", power: 65, acc: 95 },
  blizzard: { name: "Blizzard", type: "frost", power: 90, acc: 80 }
};
const KIT = { ember: ["cinder", "flamedash", "blaze"], tide: ["splash", "ripple", "undertow"], bloom: ["leaf", "vine", "bloomburst"], spark: ["static", "jolt", "thunder"], frost: ["chill", "icefang", "blizzard"] };
const STAT = { growl: "growl", harden: "harden", howl: "howl" };

// Each critter: its type, base stats, how often a charm works on it (0..1), and a line for the critter book.
// The art comes from the creature packs; the recolors are their cousins from other parts of the world.
export const SPECIES = {
  snapjaw: { name: "Snapjaw", type: "ember", hp: 46, atk: 60, def: 42, spd: 64, catch: 0.5, stat: "howl", blurb: "A flytrap with a fire in its belly. Its bite leaves scorch marks." },
  bulbub: { name: "Bulbub", type: "tide", hp: 50, atk: 52, def: 50, spd: 58, catch: 0.5, stat: "growl", blurb: "Stores lake water in its striped bulb and squirts it at anything rude." },
  capling: { name: "Capling", type: "bloom", hp: 52, atk: 54, def: 52, spd: 52, catch: 0.5, stat: "harden", blurb: "A grumpy little mushroom that headbutts first and asks questions later." },
  thornjaw: { name: "Thornjaw", type: "bloom", hp: 50, atk: 62, def: 48, spd: 56, catch: 0.5, stat: "howl", blurb: "Snapjaw's leafy cousin. It hides in tall grass with its mouth open." },
  frostjaw: { name: "Frostjaw", type: "frost", hp: 54, atk: 64, def: 52, spd: 54, catch: 0.4, stat: "growl", blurb: "Its petals are rimed with ice. Breathing near it fogs up the air." },
  voltbulb: { name: "Voltbulb", type: "spark", hp: 44, atk: 58, def: 44, spd: 72, catch: 0.55, stat: "howl", blurb: "Hums like a power line. Its stripes glow before it zaps." },
  emberbulb: { name: "Emberbulb", type: "ember", hp: 48, atk: 58, def: 46, spd: 60, catch: 0.55, stat: "growl", blurb: "A bulb that ripens red-hot in the dunes. Don't pick it barehanded." },
  gnashra: { name: "Gnashra", type: "spark", hp: 50, atk: 66, def: 46, spd: 62, catch: 0.45, stat: "howl", blurb: "All teeth and static. Its grin crackles in the dark." },
  rimegnash: { name: "Rimegnash", type: "frost", hp: 56, atk: 68, def: 54, spd: 58, catch: 0.35, stat: "howl", blurb: "Lives where the snow never melts and chews icicles for fun." },
  tidecap: { name: "Tidecap", type: "tide", hp: 56, atk: 48, def: 58, spd: 44, catch: 0.65, stat: "harden", blurb: "A mushroom that only grows where its cap stays damp. Bobs in the reeds." },
  zapcap: { name: "Zapcap", type: "spark", hp: 42, atk: 54, def: 44, spd: 74, catch: 0.65, stat: "howl", blurb: "Gives you a little shock when you tap its cap. It thinks that's hilarious." },
  rimecap: { name: "Rimecap", type: "frost", hp: 50, atk: 50, def: 56, spd: 56, catch: 0.6, stat: "harden", blurb: "Frost gathers on its cap overnight. It stays perfectly still to keep it." },
  mossbark: { name: "Mossbark", type: "bloom", hp: 62, atk: 56, def: 64, spd: 36, catch: 0.45, stat: "harden", blurb: "An old stump that woke up one day and decided to walk around." },
  tidebark: { name: "Tidebark", type: "tide", hp: 66, atk: 58, def: 62, spd: 38, catch: 0.35, stat: "growl", blurb: "Driftwood that floated so long it grew a face. Very calm." },
  cinderbark: { name: "Cinderbark", type: "ember", hp: 72, atk: 78, def: 66, spd: 40, catch: 0.2, stat: "harden", blurb: "A stump that's been smoldering for centuries. Rare, and stubborn." },
  crystbark: { name: "Crystbark", type: "frost", hp: 68, atk: 74, def: 70, spd: 46, catch: 0.18, stat: "howl", blurb: "Crystal grows through its bark. Almost nobody has seen one up close." }
};
export const SPECIES_LIST = Object.keys(SPECIES);
export const STARTERS = ["snapjaw", "bulbub", "capling"];
/** From this level a critter is all grown up: a new name, a bigger body and better numbers. */
export const GROWN = 16;
const ADULT = { snapjaw: "Infernaw", bulbub: "Bulbarge", capling: "Capsworn", thornjaw: "Briarmaw", frostjaw: "Glaciermaw", voltbulb: "Stormbulb", emberbulb: "Kilnbulb", gnashra: "Gnashadon", rimegnash: "Frostadon", tidecap: "Tsunacap", zapcap: "Boltcrown", rimecap: "Blizzcap", mossbark: "Eldermoss", tidebark: "Reefbark", cinderbark: "Pyrebark", crystbark: "Prismbark" };
export const adultOf = sp => ADULT[sp] ?? SPECIES[sp].name;
/** What a critter goes by at its level. */
export const nameAt = (sp, lv) => (lv >= GROWN ? adultOf(sp) : SPECIES[sp].name);
/** One wild critter in this many is golden. */
export const GOLD_ODDS = 32;
export const MAX_TEAM = 3, MAX_LEVEL = 40;

/** the moves a critter knows at a level: up to four, newest first in mind but listed in learn order */
export function movesAt(sp, lv) {
  const S = SPECIES[sp], k = KIT[S.type];
  const learned = [["tackle", 1], [k[0], 1], [STAT[S.stat] ?? "growl", 4], [k[1], 8], ["pounce", 13], [k[2], 17]].filter(([, at]) => lv >= at).map(([m]) => m);
  return learned.slice(-4);
}
export const learnsAt = (sp, lv) => movesAt(sp, lv).filter(m => !movesAt(sp, lv - 1).includes(m));

export function stats(sp, lv) {
  const S = SPECIES[sp], k = lv >= GROWN ? 1.14 : 1, n = v => Math.floor((v * 2 * lv * k) / 100) + 6;
  return { hp: n(S.hp) + lv + 6, atk: n(S.atk), def: n(S.def), spd: n(S.spd) };
}
/** a fresh critter, full health */
export function critter(sp, lv, nick) { const st = stats(sp, lv); return { s: sp, lv, xp: 0, hp: st.hp, nick: nick ?? null }; }
export const xpNeed = lv => 10 * lv + lv * lv;
export const xpFrom = foeLv => 8 * foeLv + 12;

// ---- one turn of a battle ----
// a fighter in battle: { c: critter, st: {atk, def} stat stages }. `rand` is a 0..1 function.
const stage = n => (n >= 0 ? (2 + n) / 2 : 2 / (2 - n));
export function damage(a, b, mv, rand) {
  const M = MOVES[mv], A = SPECIES[a.c.s], D = SPECIES[b.c.s];
  const sa = stats(a.c.s, a.c.lv), sd = stats(b.c.s, b.c.lv);
  const atk = sa.atk * stage(a.st?.atk ?? 0), def = sd.def * stage(b.st?.def ?? 0);
  const mult = eff(M.type, D.type), stab = M.type === A.type ? 1.25 : 1, crit = rand() < 1 / 16 ? 1.5 : 1;
  const base = (((2 * a.c.lv) / 5 + 2) * M.power * (atk / def)) / 50 + 2;
  return { dmg: Math.max(1, Math.floor(base * stab * mult * crit * (0.85 + rand() * 0.15))), mult, crit: crit > 1 };
}
const nameOf = f => f.c.nick || nameAt(f.c.s, f.c.lv);
/** One fighter uses a move on the other. Returns lines of text and what happened, and changes hp and stages. */
export function useMove(a, b, mv, rand, foeWord = "the foe") {
  const M = MOVES[mv], out = { lines: [`${nameOf(a)} used ${M.name}!`], hit: false, dmg: 0, mult: 1, fainted: false };
  if (rand() * 100 >= M.acc) { out.lines.push("It missed!"); return out; }
  if (M.power === 0) {
    const tgt = M.self ? a : b, ch = M.self ?? M.foe, [k, d] = Object.entries(ch)[0];
    tgt.st ??= { atk: 0, def: 0 };
    const was = tgt.st[k]; tgt.st[k] = Math.max(-4, Math.min(4, was + d));
    const who = M.self ? nameOf(a) : `${nameOf(b)}`, what = k === "atk" ? "attack" : "defense";
    out.lines.push(was === tgt.st[k] ? `${who}'s ${what} won't go any ${d > 0 ? "higher" : "lower"}.` : `${who}'s ${what} ${d > 0 ? "rose" : "fell"}!`);
    out.stat = { who: M.self ? "self" : "foe", k, d };
    return out;
  }
  const r = damage(a, b, mv, rand);
  b.c.hp = Math.max(0, b.c.hp - r.dmg);
  Object.assign(out, { hit: true, dmg: r.dmg, mult: r.mult });
  if (r.crit) out.lines.push("A critical hit!");
  if (r.mult > 1) out.lines.push("It's super effective!"); else if (r.mult < 1) out.lines.push(`It's not very effective on ${foeWord}…`);
  if (b.c.hp <= 0) { out.fainted = true; out.lines.push(`${nameOf(b)} fainted!`); }
  return out;
}
/** who moves first this turn */
export function first(a, b, rand) { const x = stats(a.c.s, a.c.lv).spd, y = stats(b.c.s, b.c.lv).spd; return x === y ? rand() < 0.5 : x > y; }
/** a sensible pick for a bot (or a player who ran out of time): the hardest hit it has, with a little variety */
export function bestMove(a, b, rand) {
  const known = movesAt(a.c.s, a.c.lv);
  let best = known[0], score = -1;
  for (const m of known) {
    const M = MOVES[m];
    const v = M.power ? M.power * (M.acc / 100) * eff(M.type, SPECIES[b.c.s].type) * (M.type === SPECIES[a.c.s].type ? 1.25 : 1) : (a.st?.atk ?? 0) < 1 ? 28 : 5;
    const s = v * (0.8 + rand() * 0.4); if (s > score) { score = s; best = m; }
  }
  return best;
}
/** the chance a charm brings a wild critter onto your team */
export function catchChance(c) {
  const max = stats(c.s, c.lv).hp, frac = c.hp / max;
  return Math.min(0.95, SPECIES[c.s].catch * (1.15 - frac * 0.85) + 0.05);
}

// ---- the world, built from the game's seed so it's the same for everyone ----
// The overworld is one big map with towns, lakes, woods, snowfields, crags and dunes. Doors and cave mouths lead to
// other areas: house interiors and dungeons. Every area has the same shape: a tile grid, props, and warps.
export const TILE = 16, MW = 192, MH = 144;
export const T = { GRASS: 0, TALL: 1, PATH: 2, WATER: 3, TREE: 4, SNOW: 5, DRIFT: 6, CAVE: 7, MOSS: 8, CRYSTAL: 9, ROCK: 10, REEDS: 11, PLAZA: 12, HOUSE: 13, FLOWER: 14, ICE: 15, PINE: 16, SAND: 17, FENCE: 18, BRIDGE: 19,
  FLOOR: 20, WALL: 21, STAIRS: 22, DOOR: 23, EXIT: 24, DRY: 25, DEADTREE: 26, CLIFF: 27, FIELD: 28 };
export const SOLID = new Set([T.WATER, T.TREE, T.CRYSTAL, T.ROCK, T.HOUSE, T.PINE, T.FENCE, T.WALL, T.DEADTREE, T.CLIFF]);
export const WILD_TILE = new Set([T.TALL, T.DRIFT, T.MOSS, T.REEDS, T.DRY]);
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function noise2(seed) {
  const r = rng(seed), g = new Float32Array(64 * 64).map(() => r());
  const at = (x, y) => g[((y & 63) << 6) | (x & 63)];
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx, b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx; return a + (b - a) * sy; };
}
export const TOWNS = [
  { id: "bramble", name: "Brambleton", x: 96, y: 80, rx: 12, ry: 9, houses: [["clinic", "sv_red"], ["shop", "sv_blue"], ["library", "sv_green"], ["home", "sv_red"]] },
  { id: "frost", name: "Frosthollow", x: 96, y: 22, rx: 9, ry: 6, houses: [["lodge", "sv_green"], ["trader", "sv_blue"]] },
  { id: "reed", name: "Reedport", x: 66, y: 104, rx: 9, ry: 6, houses: [["hut", "sv_blue"], ["reedclinic", "sv_red"]] },
  { id: "camp", name: "Crag Camp", x: 160, y: 66, rx: 7, ry: 5, houses: [["cabin", "sv_green"]] }
];
export const BIOMES = { blight: "The Blightmarsh", meadow: "Sunny Meadow", lake: "Stillwater Lake", forest: "Hollow Woods", snow: "Frostpeak Fields", crag: "Ashen Crags", dunes: "Dustbowl Dunes",
  bramble: "Brambleton", frost: "Frosthollow", reed: "Reedport", camp: "Crag Camp", cave: "Glimmer Caves", deep: "Crystal Depths", ruins: "Sunken Ruins" };
export function biomeAt(x, y) {
  for (const t of TOWNS) if (Math.abs(x - t.x) <= t.rx && Math.abs(y - t.y) <= t.ry) return t.id;
  if (y < 46) return "snow";
  if (x > 140 && y > 96) return "dunes";
  if (x < 56 && y > 114) return "blight";
  if (x > 142) return "crag";
  if (x < 62 && y < 112) return "lake";
  if (y > 110) return "forest";
  return "meadow";
}
const isTown = b => TOWNS.some(t => t.id === b);
// one area: a grid plus everything in it
function area(id, w, h, kind, fill) {
  const m = new Uint8Array(w * h).fill(fill);
  const A = { id, w, h, kind, tiles: m, props: { signs: [], chests: [], houses: [], lamps: [], npcs: [], decor: [], furn: [], fire: null }, warps: new Map(),
    get: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? T.WALL : m[y * w + x]), set: (x, y, t) => { if (x >= 0 && y >= 0 && x < w && y < h) m[y * w + x] = t; } };
  return A;
}
const warp = (A, x, y, to, tx, ty, dir) => A.warps.set(x + "," + y, { to, x: tx, y: ty, dir });

function makeOverworld(seed) {
  const r = rng(seed ^ 0x5eed), n1 = noise2(seed + 1), n2 = noise2(seed + 2), n3 = noise2(seed + 3);
  const A = area("world", MW, MH, "world", T.GRASS), { set, get, props } = A;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const b = biomeAt(x, y), v = n1(x / 7, y / 7), w = n2(x / 4, y / 4);
    let t = T.GRASS;
    if (b === "snow") t = v > 0.64 ? T.PINE : w > 0.56 ? T.DRIFT : T.SNOW;
    else if (b === "crag") t = v > 0.7 ? T.ROCK : v < 0.16 ? T.DEADTREE : w > 0.6 ? T.TALL : T.GRASS;
    else if (b === "dunes") t = v > 0.74 ? T.ROCK : v < 0.14 ? T.DEADTREE : w > 0.58 ? T.DRY : T.SAND;
    else if (b === "forest") { const deep = Math.min(1, (y - 110) / 22); t = v > 0.56 - deep * 0.16 ? T.TREE : w > 0.5 ? T.TALL : T.GRASS; }
    else if (b === "blight") t = v > 0.7 ? T.ROCK : v < 0.18 ? T.DEADTREE : w > 0.55 ? T.TALL : T.GRASS;
    else if (b === "lake") t = v > 0.8 ? T.TREE : w > 0.6 ? T.TALL : T.GRASS;
    else if (b === "meadow") t = v > 0.8 ? T.TREE : w > 0.58 ? T.TALL : n3(x / 9, y / 9) > 0.7 && r() < 0.5 ? T.FLOWER : r() < 0.02 ? T.FLOWER : T.GRASS;
    if (isTown(b)) t = b === "frost" ? T.SNOW : b === "camp" ? T.GRASS : r() < 0.05 ? T.FLOWER : T.GRASS;
    set(x, y, t);
  }
  // Mountains: a ridge of cliffs along the snow line (the roads cut passes through it), a high massif in the northeast
  // around the Glimmer Caves, cliffs along the top of the map, and a few flat-topped mesas out in the dunes
  const nr = noise2(seed + 4);
  for (let x = 0; x < MW; x++) { const yc = 46 + Math.round((nr(x / 11, 3) - 0.5) * 6), th = 1 + Math.round(nr(x / 7, 9) * 2.6); for (let y = yc - th; y <= yc; y++) set(x, y, T.CLIFF); }
  for (let x = 0; x < MW; x++) for (let y = 1; y <= 2 + Math.round(nr(x / 5, 20) * 3); y++) set(x, y, T.CLIFF);
  for (let y = 22; y < 56; y++) for (let x = 150; x < MW - 1; x++) { const d = ((x - 176) / 22) ** 2 + ((y - 34) / 13) ** 2 + (nr(x / 4, y / 4) - 0.5) * 0.5; if (d < 1) set(x, y, T.CLIFF); }
  for (const [mx, my, mr] of [[150, 108, 4], [176, 118, 5], [162, 132, 3], [184, 100, 3]]) for (let y = my - mr; y <= my + mr; y++) for (let x = mx - mr - 2; x <= mx + mr + 2; x++) if (((x - mx) / (mr + 2)) ** 2 + ((y - my) / mr) ** 2 + (nr(x / 3, y / 3) - 0.5) * 0.4 < 1) set(x, y, T.CLIFF);
  // Rivers: snowmelt runs down from the mountains into Stillwater Lake, and a second river winds from the crags
  // past Brambleton down to the oasis in the dunes. Roads cross them on bridges.
  const river = (pts, wide) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      for (let k = 0; k <= n; k++) {
        const t = k / n, wob = (nr(ax + t * (bx - ax), ay / 7 + t * 4) - 0.5) * 7, x = Math.round(ax + (bx - ax) * t + wob * Math.abs(by - ay) / (Math.hypot(bx - ax, by - ay) || 1)), y = Math.round(ay + (by - ay) * t - wob * Math.abs(bx - ax) / (Math.hypot(bx - ax, by - ay) || 1) * 0.6);
        for (let dy = -1; dy <= wide; dy++) for (let dx = -1; dx <= wide; dx++) {
          const inside = dx >= 0 && dy >= 0 && dx < wide && dy < wide, t0 = get(x + dx, y + dy);
          if (inside) set(x + dx, y + dy, biomeAt(x, y) === "snow" && y < 40 ? T.ICE : T.WATER);
          else if (t0 !== T.WATER && t0 !== T.ICE && t0 !== T.CLIFF && r() < 0.5) set(x + dx, y + dy, biomeAt(x, y) === "snow" ? T.SNOW : r() < 0.5 ? T.REEDS : T.SAND);
        }
      }
    }
  };
  river([[74, 8], [70, 26], [66, 44], [58, 56], [48, 62]], 2);
  river([[148, 56], [132, 70], [118, 96], [126, 110], [150, 118], [162, 122]], 2);
  river([[20, 100], [14, 112], [22, 126], [30, 140]], 2);
  // Stillwater Lake: a big wobbly lake with islands, ringed with reeds and sand; a frozen pond up north; an oasis in the dunes
  const pond = (cx, cy, rx, ry, water, edge, ring, ns = 3) => {
    for (let y = cy - ry - 4; y <= cy + ry + 4; y++) for (let x = cx - rx - 4; x <= cx + rx + 4; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (n3(x / ns, y / ns) - 0.5) * 0.55;
      if (d < 1) set(x, y, water); else if (d < 1.45 && edge !== null) set(x, y, r() < 0.65 ? edge : ring);
    }
  };
  pond(32, 74, 24, 22, T.WATER, T.REEDS, T.SAND, 4);
  for (const [ix, iy, irx, iry] of [[24, 66, 5, 4], [40, 82, 4, 3], [22, 86, 3, 3]]) for (let y = iy - iry; y <= iy + iry; y++) for (let x = ix - irx; x <= ix + irx; x++) if (((x - ix) / irx) ** 2 + ((y - iy) / iry) ** 2 < 1) set(x, y, ((x - ix) / irx) ** 2 + ((y - iy) / iry) ** 2 > 0.6 ? T.SAND : n1(x / 2, y / 2) > 0.62 ? T.TREE : T.TALL);
  pond(130, 14, 9, 5, T.ICE, null, T.SNOW); pond(60, 16, 6, 4, T.ICE, null, T.SNOW);
  pond(168, 122, 6, 4, T.WATER, T.REEDS, T.GRASS);
  pond(120, 130, 4, 3, T.WATER, T.REEDS, T.GRASS);
  // farms near the towns: fenced fields of crops with a scarecrow and hay
  const farms = [];
  const farm = (x0, y0, w, hgt, crop) => {
    for (let y = y0; y < y0 + hgt; y++) for (let x = x0; x < x0 + w; x++) {
      const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + hgt - 1;
      set(x, y, edge ? (y === y0 + hgt - 1 && x === x0 + (w >> 1) ? T.PATH : T.FENCE) : T.FIELD);
    }
    farms.push({ x0, y0, w, h: hgt, crop });
  };
  farm(110, 74, 11, 8, 0); farm(110, 86, 9, 7, 2); farm(72, 70, 10, 7, 4); farm(76, 108, 8, 6, 3); farm(148, 72, 7, 6, 5);
  // roads between the towns and out to every corner, wiggling a little
  const path = (x0, y0, x1, y1, wide = 1) => {
    let x = x0, y = y0, guard = 0;
    while ((x !== x1 || y !== y1) && guard++ < 900) {
      for (let dy = 0; dy < wide; dy++) for (let dx = 0; dx < wide; dx++) { const t = get(x + dx, y + dy); set(x + dx, y + dy, t === T.WATER ? T.BRIDGE : t === T.ICE ? T.ICE : T.PATH); }
      if (r() < 0.66 ? Math.abs(x1 - x) > Math.abs(y1 - y) : r() < 0.5) x += Math.sign(x1 - x); else y += Math.sign(y1 - y);
      if (x === x1 && y !== y1) y += Math.sign(y1 - y); else if (y === y1 && x !== x1) x += Math.sign(x1 - x);
    }
  };
  path(96, 80, 96, 22, 2); path(96, 80, 160, 66, 2); path(96, 80, 66, 104, 2); path(96, 80, 96, 128, 2); path(160, 66, 172, 40); path(96, 80, 160, 118);
  path(66, 104, 12, 74, 2); path(96, 22, 40, 14); path(96, 22, 150, 10); path(66, 104, 30, 132); path(130, 100, 184, 136); path(36, 62, 20, 30); path(110, 60, 140, 40);
  // the towns: a square in the middle, cottages around it, lanterns, and the folks who live there
  const doors = [];
  for (const tw of TOWNS) {
    const plaza = tw.id === "frost" ? T.PLAZA : T.PLAZA;
    for (let y = tw.y - tw.ry + 2; y <= tw.y + tw.ry - 2; y++) for (let x = tw.x - tw.rx + 2; x <= tw.x + tw.rx - 2; x++) if (Math.abs(x - tw.x) / (tw.rx - 1) + Math.abs(y - tw.y) / (tw.ry - 1.5) < 1) set(x, y, plaza);
    const spots = tw.houses.length === 1 ? [[tw.x - 3, tw.y - tw.ry - 2]] : tw.houses.length === 2 ? [[tw.x - tw.rx - 1, tw.y - 4], [tw.x + tw.rx - 5, tw.y - 4]]
      : [[tw.x - tw.rx - 2, tw.y - tw.ry - 1], [tw.x + tw.rx - 4, tw.y - tw.ry - 1], [tw.x - tw.rx - 2, tw.y + tw.ry - 1], [tw.x + tw.rx - 4, tw.y + tw.ry - 1]];
    tw.houses.forEach(([inside, look], i) => {
      const [hx, hy] = spots[i];
      for (let y = hy - 3; y < hy + 4; y++) for (let x = hx - 1; x < hx + 6; x++) if (SOLID.has(get(x, y))) set(x, y, tw.id === "frost" ? T.SNOW : T.GRASS);
      for (let y = hy; y < hy + 2; y++) for (let x = hx; x < hx + 4; x++) set(x, y, T.HOUSE);
      set(hx + 2, hy + 1, T.DOOR); set(hx + 2, hy + 2, T.PATH); set(hx + 2, hy + 3, T.PATH);
      props.houses.push({ x: hx, y: hy, kind: look, inside, snowy: tw.id === "frost" });
      doors.push({ x: hx + 2, y: hy + 1, inside });
      if (tw.id !== "frost") props.decor.push({ x: hx, y: hy + 2, s: "sv_flowerbox0" }, { x: hx + 3, y: hy + 2, s: "sv_flowerbox0" });
    });
    for (const [dx, dy] of [[-4, -2], [4, -2], [-4, 3], [4, 3]]) props.lamps.push({ x: tw.x + dx, y: tw.y + dy });
  }
  props.fire = { x: 96, y: 82 };
  set(props.fire.x, props.fire.y, T.PLAZA);
  props.npcs.push({ x: 93, y: 82, look: "knight", name: "Ranger Ian", voice: "ian", role: "guide" }, { x: 100, y: 76, look: "wizard", name: "Old Sean", voice: "sean", role: "sage" },
    { x: 92, y: 24, look: "peasant", name: "Meghan", voice: "meghan", role: "healer" }, { x: 69, y: 106, look: "rogue", name: "Fisher Sean", voice: "sean", role: "guide" },
    { x: 157, y: 68, look: "knight", name: "Miner Ian", voice: "ian", role: "healer" }, { x: 63, y: 103, look: "peasant", name: "Karen", voice: "karen", role: "shop", flip: true });
  props.decor.push(
    { x: 88, y: 84, s: "px_stall" }, { x: 87, y: 85, s: "px_crate" }, { x: 89, y: 85, s: "px_hay" },
    { x: 90, y: 79, s: "well" }, { x: 102, y: 83, s: "statue" }, { x: 93, y: 86, s: "bench", w: 3 }, { x: 99, y: 86, s: "bench", w: 3 },
    { x: 101, y: 21, s: "statue" }, { x: 60, y: 106, s: "barrel" }, { x: 73, y: 106, s: "crates" }, { x: 163, y: 64, s: "crates" }, { x: 156, y: 63, s: "barrel" },
    // old ruins out in the meadow and the dunes, and lonely markers in the far corners
    { x: 118, y: 62, s: "pillar" }, { x: 122, y: 63, s: "pillar_broken" }, { x: 120, y: 66, s: "runestone" }, { x: 116, y: 66, s: "pillar_broken" },
    { x: 150, y: 112, s: "pillar_broken" }, { x: 156, y: 110, s: "statue" }, { x: 176, y: 128, s: "runestone" }, { x: 30, y: 130, s: "statue" }, { x: 12, y: 12, s: "pillar" }, { x: 182, y: 12, s: "runestone" });
  // Reedport's dock reaches out into the lake, with rowboats tied up beside it
  for (let x = 46; x <= 58; x++) if (get(x, 101) === T.WATER || get(x, 101) === T.REEDS || get(x, 101) === T.SAND) set(x, 101, T.BRIDGE);
  props.decor.push({ x: 50, y: 99, s: "px_boat", keep: true, walk: true }, { x: 53, y: 103, s: "px_boat", keep: true, walk: true }, { x: 26, y: 70, s: "px_boat", keep: true, walk: true });
  for (const f of farms) { props.decor.push({ x: f.x0 + 2, y: f.y0 + 2, s: "scarecrow" }, { x: f.x0 + f.w, y: f.y0 + f.h - 1, s: "px_hay" }); }
  props.farms = farms;
  for (const d of props.decor) for (let i = 0; i < (d.w ?? 1); i++) { if (d.keep) continue; const b = biomeAt(d.x, d.y); set(d.x + i, d.y, b === "snow" || b === "frost" ? T.SNOW : b === "dunes" ? T.SAND : isTown(b) ? T.PLAZA : T.GRASS); }
  for (const n of props.npcs) set(n.x, n.y, T.PLAZA);
  // dungeon mouths: an arch in a wall of rock
  const mouth = (x, y, to, tx, ty, label) => {
    for (let yy = y - 3; yy <= y; yy++) for (let xx = x - 3; xx <= x + 3; xx++) set(xx, yy, T.CLIFF);
    for (let yy = y + 1; yy <= y + 3; yy++) for (let xx = x - 2; xx <= x + 2; xx++) set(xx, yy, T.PATH);
    set(x, y, T.DOOR); props.decor.push({ x, y, s: "arch", walk: true }); doors.push({ x, y, to, tx, ty });
    props.signs.push({ x: x + 2, y: y + 2, dir: "e", text: label }); set(x + 2, y + 2, T.PATH);
  };
  mouth(172, 40, "cave", 0, 0, "The Glimmer Caves. Glowing moss, crystals, and rare critters deeper in.");
  mouth(96, 132, "ruins", 0, 0, "The Sunken Ruins. Something old sleeps at the bottom.");
  props.signs.push({ x: 98, y: 58, dir: "e", text: "North: Frosthollow and Frostpeak Fields. East: Crag Camp and the Glimmer Caves." },
    { x: 98, y: 98, dir: "e", text: "South: the Hollow Woods and the Sunken Ruins. Southeast: the Dustbowl Dunes." },
    { x: 80, y: 88, dir: "w", text: "West: Reedport on Stillwater Lake." }, { x: 92, y: 79, dir: "e", text: "Brambleton. Rest by the fire, and step inside: the clinic, the shop and the library are open." });
  for (const sg of props.signs) set(sg.x, sg.y, T.PATH);
  // treasure chests scattered everywhere, never walled in
  const spots = [[20, 20], [44, 40], [24, 66], [14, 100], [40, 126], [70, 136], [120, 120], [150, 140], [184, 104], [184, 80], [176, 20], [140, 30], [60, 50], [116, 44], [130, 76], [12, 140], [108, 100], [40, 86], [186, 50], [80, 6]];
  for (const [cx, cy] of spots) {
    let x = cx, y = cy;
    for (let k = 0; k < 40 && (SOLID.has(get(x, y)) || get(x, y) === T.DOOR); k++) { x = cx + Math.floor(r() * 9) - 4; y = cy + Math.floor(r() * 9) - 4; }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = get(x + dx, y + dy); if (SOLID.has(t) && t !== T.HOUSE && t !== T.WATER) set(x + dx, y + dy, biomeAt(x, y) === "snow" ? T.SNOW : biomeAt(x, y) === "dunes" ? T.SAND : T.GRASS); }
    props.chests.push({ x, y, id: props.chests.length });
  }
  // a wall of trees around the edge
  for (let x = 0; x < MW; x++) { set(x, 0, x < 192 && biomeAt(x, 0) === "snow" ? T.PINE : T.TREE); set(x, MH - 1, T.TREE); }
  for (let y = 0; y < MH; y++) { set(0, y, y < 46 ? T.PINE : T.TREE); set(MW - 1, y, y < 46 ? T.PINE : T.ROCK); }
  reachable(A, 96, 81);
  return { A, doors };
}
// anything walkable but cut off gets a way through toward (sx, sy)
function reachable(A, sx, sy) {
  const { w, h, tiles: m } = A, seen = new Uint8Array(w * h), q = [sy * w + sx]; seen[q[0]] = 1;
  while (q.length) { const i = q.pop(), x = i % w, y = (i / w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * w + nx; if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[j] || SOLID.has(m[j])) continue; seen[j] = 1; q.push(j); } }
  const open = A.kind === "world" ? T.GRASS : T.CAVE;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (seen[i] || SOLID.has(m[i])) continue;
    let cx = x, cy = y;
    for (let k = 0; k < 300 && !seen[cy * w + cx]; k++) { const t = m[cy * w + cx]; if (SOLID.has(t) && t !== T.WATER && t !== T.HOUSE) m[cy * w + cx] = t === T.PINE ? T.SNOW : open; seen[cy * w + cx] = 1; if (Math.abs(sx - cx) > Math.abs(sy - cy)) cx += Math.sign(sx - cx); else cy += Math.sign(sy - cy); }
  }
}

// ---- house interiors ----
const ROOMS = {
  clinic: { name: "Brambleton Clinic", wall: "plaster", floor: "fl_light", npc: { look: "peasant", name: "Nurse Meghan", voice: "meghan", role: "healer" }, furn: [["bed", 1, 3], ["bed", 3, 3], ["plant", 10, 3], ["counter", 6, 4], ["rug", 5, 6], ["plant", 1, 7]] },
  shop: { name: "Karen's Supplies", wall: "planks", floor: "fl_wood", npc: { look: "peasant", name: "Karen", voice: "karen", role: "shop" }, furn: [["shelf", 1, 3], ["shelf", 3, 3], ["counter", 6, 4], ["barrel", 10, 3], ["crates", 10, 6], ["barrel", 1, 7]] },
  library: { name: "The Library", wall: "stone", floor: "fl_carpet", npc: { look: "wizard", name: "Old Sean", voice: "sean", role: "sage" }, furn: [["bookcase", 1, 3], ["bookcase", 4, 3], ["bookcase", 8, 3], ["clock", 11, 3], ["rug", 5, 6], ["armchair", 2, 6], ["plant", 10, 7]] },
  home: { name: "Your Home", wall: "log", floor: "fl_wood", npc: null, furn: [["bed", 1, 3], ["fireplace", 6, 3], ["table", 8, 6], ["plant", 11, 3], ["rug", 3, 6]] },
  lodge: { name: "Frosthollow Lodge", wall: "log", floor: "fl_wood", npc: { look: "peasant", name: "Innkeeper Karen", voice: "karen", role: "healer" }, furn: [["fireplace", 5, 3], ["sofa", 2, 6], ["armchair", 8, 6], ["rug", 4, 6], ["bed", 10, 3], ["plant", 1, 3]] },
  trader: { name: "Frosthollow Trader", wall: "plaster", floor: "fl_check", npc: { look: "rogue", name: "Trader Sean", voice: "sean", role: "shop" }, furn: [["counter", 5, 4], ["shelf", 1, 3], ["barrel", 10, 3], ["crates", 10, 6], ["plant", 1, 7]] },
  hut: { name: "Fisher's Hut", wall: "planks", floor: "fl_light", npc: { look: "knight", name: "Old Fisher Ian", voice: "ian", role: "gift" }, furn: [["table", 2, 6], ["barrel", 1, 3], ["barrel", 2, 3], ["plant", 10, 3], ["bed", 10, 5]] },
  reedclinic: { name: "Reedport Clinic", wall: "plaster", floor: "fl_check", npc: { look: "peasant", name: "Nurse Karen", voice: "karen", role: "healer" }, furn: [["bed", 1, 3], ["counter", 6, 4], ["plant", 10, 3], ["rug", 5, 6]] },
  cabin: { name: "Miner's Cabin", wall: "stone", floor: "fl_brick", npc: { look: "knight", name: "Foreman Ian", voice: "ian", role: "shop" }, furn: [["stove", 1, 3], ["bed", 10, 3], ["table", 5, 6], ["crates", 1, 7], ["barrel", 10, 7]] }
};
export const FURN = { bed: [2, 3], counter: [3, 1], shelf: [2, 2], bookcase: [3, 2], clock: [1, 2], rug: [3, 2, true], plant: [1, 1], barrel: [1, 1], crates: [2, 2], armchair: [2, 2], fireplace: [3, 2], table: [4, 2], sofa: [3, 2], stove: [2, 2], chest_home: [1, 1] };
const RW = 13, RH = 10;
function makeRoom(id, back) {
  const R = ROOMS[id], A = area(id, RW, RH, "room", T.FLOOR);
  A.name = R.name; A.wall = R.wall; A.floor = R.floor;
  for (let x = 0; x < RW; x++) { A.set(x, 0, T.WALL); A.set(x, 1, T.WALL); A.set(x, 2, T.WALL); A.set(x, RH - 1, T.WALL); }
  for (let y = 0; y < RH; y++) { A.set(0, y, T.WALL); A.set(RW - 1, y, T.WALL); }
  const ex = Math.floor(RW / 2); A.set(ex, RH - 1, T.EXIT); warp(A, ex, RH - 1, "world", back.x, back.y + 1, "down");
  for (const [k, x, y] of R.furn) { const [w, h, flat] = FURN[k]; A.props.furn.push({ k, x, y, w, h, flat: Boolean(flat) }); }
  if (R.npc) A.props.npcs.push({ ...R.npc, x: R.furn.some(f => f[0] === "counter") ? 7 : 6, y: R.furn.some(f => f[0] === "counter") ? 3 : 5 });
  if (id === "home") A.props.chests.push({ x: 4, y: 3, id: 0, room: true });
  A.spawn = { x: ex, y: RH - 2 };
  return A;
}

// ---- dungeons: cellular caves and a stone ruin, a floor or two deep ----
function makeCave(id, seed, w, h, opts) {
  const r = rng(seed), A = area(id, w, h, opts.kind, T.WALL);
  let g = new Uint8Array(w * h).map((_, i) => { const x = i % w, y = (i / w) | 0; return x === 0 || y === 0 || x === w - 1 || y === h - 1 ? 1 : r() < 0.44 ? 1 : 0; });
  for (let it = 0; it < 5; it++) {
    const n = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { let c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) c += g[(y + dy) * w + x + dx]; n[y * w + x] = c >= 5 ? 1 : 0; }
    for (let i = 0; i < w * h; i++) { const x = i % w, y = (i / w) | 0; if (x === 0 || y === 0 || x === w - 1 || y === h - 1) n[i] = 1; }
    g = n;
  }
  const mn = noise2(seed + 7);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!g[y * w + x]) A.set(x, y, mn(x / 3, y / 3) > 0.62 ? T.MOSS : r() < 0.02 ? T.CRYSTAL : T.CAVE);
  // the way in, at the bottom middle, cleared out
  const ex = Math.floor(w / 2), ey = h - 2;
  for (let y = ey - 5; y <= ey; y++) for (let x = ex - 2; x <= ex + 2; x++) A.set(x, y, T.CAVE);
  A.set(ex, ey, T.STAIRS); warp(A, ex, ey, opts.back.to, opts.back.x, opts.back.y, "down");
  A.spawn = { x: ex, y: ey - 1 };
  reachable(A, ex, ey - 1);
  // the farthest open spot from the entrance gets the way down (or the guardian)
  let best = null, bd = -1;
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (A.get(x, y) === T.CAVE || A.get(x, y) === T.MOSS) { const d = Math.hypot(x - ex, (y - ey) * 1.3); if (d > bd && [[1, 0], [-1, 0], [0, -1], [0, 1]].every(([dx, dy]) => !SOLID.has(A.get(x + dx, y + dy)))) { bd = d; best = { x, y }; } }
  if (opts.down && best) { A.set(best.x, best.y, T.STAIRS); warp(A, best.x, best.y, opts.down, 0, 0, "down"); A.downAt = best; }
  if (opts.guardian && best) { A.props.guardian = { ...best, ...opts.guardian }; }
  // chests in quiet corners
  let made = 0;
  for (let k = 0; k < 400 && made < opts.chests; k++) {
    const x = 2 + Math.floor(r() * (w - 4)), y = 2 + Math.floor(r() * (h - 4));
    if (A.get(x, y) !== T.CAVE) continue;
    const walls = [[1, 0], [-1, 0], [0, -1], [0, 1]].filter(([dx, dy]) => SOLID.has(A.get(x + dx, y + dy))).length;
    if (walls >= 2 && Math.hypot(x - ex, y - ey) > 8) { A.props.chests.push({ x, y, id: made++ }); }
  }
  // ruins get standing stones and statues along the halls
  if (opts.kind === "ruins") for (let k = 0, put = 0; k < 600 && put < 26; k++) {
    const x = 2 + Math.floor(r() * (w - 4)), y = 2 + Math.floor(r() * (h - 4));
    if (A.get(x, y) !== T.CAVE || A.get(x, y - 1) !== T.WALL || A.warps.has(x + "," + y) || (best && Math.abs(best.x - x) + Math.abs(best.y - y) < 3)) continue;
    A.props.decor.push({ x, y, s: ["pillar", "pillar_broken", "statue", "vase", "runestone"][Math.floor(r() * 5)] }); put++;
  }
  A.name = opts.name; A.table = opts.table; A.lv = opts.lv;
  return A;
}

/** the whole world: the overworld plus every area you can walk into */
// Trainers standing about the world who'd like a battle: [name, look, voice, where, team of [critter, level], what they say]
export const RIVALS = [
  ["Tess", "peasant", "karen", "meadow", [["zapcap", 6], ["capling", 7]], "I've been practicing all morning. Got a minute?"],
  ["Corin", "rogue", "sean", "lake", [["bulbub", 8], ["tidecap", 9]], "The lake raised me. Let's see what raised you."],
  ["Hazel", "wizard", "meghan", "forest", [["mossbark", 11], ["thornjaw", 11], ["capling", 12]], "These woods don't like strangers. Neither do my critters."],
  ["Brock Snow", "knight", "ian", "snow", [["rimecap", 12], ["frostjaw", 13]], "Cold hands, warm heart, mean Frostjaw."],
  ["Ginny", "peasant", "meghan", "crag", [["voltbulb", 14], ["snapjaw", 14], ["gnashra", 15]], "Mind the edge. And mind Gnashra."],
  ["Sahir", "wizard", "sean", "dunes", [["emberbulb", 15], ["cinderbark", 16]], "Out here the sun does half the work for me."],
  ["Mordy", "rogue", "ian", "blight", [["gnashra", 16], ["rimegnash", 17], ["emberbulb", 17]], "You walked in here on purpose? I like you already."],
  ["Champion Vale", "knight", "sean", "far", [["tidebark", 19], ["crystbark", 20], ["cinderbark", 21]], "Every trainer finds me in the end. Ready?"]
];
function placeRivals(O, seed) {
  const r = rng(seed + 717), open = new Set([T.GRASS, T.SNOW, T.SAND, T.FLOWER]);
  RIVALS.forEach(([name, look, voice, where, team, line], i) => {
    for (let n = 0; n < 6000; n++) {
      const x = 4 + Math.floor(r() * (O.w - 8)), y = 4 + Math.floor(r() * (O.h - 8)), b = biomeAt(x, y);
      if (where === "far" ? Math.hypot(x - 96, y - 80) < 84 : b !== where || Math.hypot(x - 96, y - 80) < 16) continue;
      let ok = open.has(O.get(x, y)); for (let q = -1; q <= 1 && ok; q++) for (let k = -1; k <= 1 && ok; k++) ok = !SOLID.has(O.get(x + k, y + q)) && !O.warps.has(`${x + k},${y + q}`) && !O.props.npcs.some(p => Math.abs(p.x - x) + Math.abs(p.y - y) < 6) && !O.props.decor.some(p => p.x === x + k && p.y === y + q);
      // there has to be a way to walk up to them
      if (!ok || !reach(O, x, y)) continue;
      O.props.npcs.push({ x, y, look, name, voice, role: "rival", i, team, line }); for (const [k, q] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (open.has(O.get(x + k, y + q)) || O.get(x + k, y + q) === T.TALL) O.set(x + k, y + q, T.PATH); break;
    }
  });
}
let reachOf = null, reachMap = null;
function reach(O, x, y) {
  if (reachOf !== O) { reachOf = O; reachMap = new Uint8Array(O.w * O.h); const q = [[96, 81]]; reachMap[81 * O.w + 96] = 1; while (q.length) { const [a, b] = q.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = a + i, v = b + j; if (u < 1 || v < 1 || u >= O.w - 1 || v >= O.h - 1 || reachMap[v * O.w + u] || SOLID.has(O.get(u, v)) || O.get(u, v) === T.DOOR) continue; reachMap[v * O.w + u] = 1; q.push([u, v]); } } }
  return Boolean(reachMap[(y + 1) * O.w + x]);
}
export function makeWorld(seed) {
  const world = {}, W = { areas: world };
  const { A: O, doors } = makeOverworld(seed);
  world.world = O; O.name = "Overworld"; placeRivals(O, seed);
  for (const d of doors) {
    if (d.inside) { const room = makeRoom(d.inside, d); world[d.inside] = room; warp(O, d.x, d.y, d.inside, room.spawn.x, room.spawn.y, "up"); }
  }
  const caveDoor = doors.find(d => d.to === "cave"), ruinDoor = doors.find(d => d.to === "ruins");
  world.cave = makeCave("cave", seed + 101, 64, 46, { kind: "cave", name: BIOMES.cave, back: { to: "world", x: caveDoor.x, y: caveDoor.y + 1 }, down: "deep", chests: 5, table: "cave", lv: [12, 20] });
  world.deep = makeCave("deep", seed + 202, 52, 40, { kind: "cave", name: BIOMES.deep, back: { to: "cave", x: world.cave.downAt.x, y: world.cave.downAt.y + 1 }, chests: 4, table: "deep", lv: [18, 28] });
  world.ruins = makeCave("ruins", seed + 303, 58, 44, { kind: "ruins", name: BIOMES.ruins, back: { to: "world", x: ruinDoor.x, y: ruinDoor.y + 1 }, chests: 5, table: "ruins", lv: [15, 24], guardian: { s: "cinderbark", lv: 30, name: "the Ancient Cinderbark" } });
  // the deep caves' far end has a guardian too: a Rimeling bathed in crystal light
  { const d = world.deep; let far = null, fd = -1; for (let y = 2; y < d.h - 2; y++) for (let x = 2; x < d.w - 2; x++) if (d.get(x, y) === T.CAVE && [[1, 0], [-1, 0], [0, -1], [0, 1]].every(([dx, dy]) => !SOLID.has(d.get(x + dx, y + dy)))) { const dd = Math.hypot(x - d.spawn.x, y - d.spawn.y); if (dd > fd) { fd = dd; far = { x, y }; } } if (far) d.props.guardian = { ...far, s: "crystbark", lv: 32, name: "the Crystal Crystbark" }; }
  warp(O, caveDoor.x, caveDoor.y, "cave", world.cave.spawn.x, world.cave.spawn.y, "up");
  warp(O, ruinDoor.x, ruinDoor.y, "ruins", world.ruins.spawn.x, world.ruins.spawn.y, "up");
  // the stairs down in the caves land at the deep caves' entrance
  world.cave.warps.set(world.cave.downAt.x + "," + world.cave.downAt.y, { to: "deep", x: world.deep.spawn.x, y: world.deep.spawn.y, dir: "up" });
  for (const a of Object.values(world)) a.areaName = a.name ?? a.id;
  W.start = { area: "world", x: 96, y: 81 };
  return W;
}
// what lives where, and how strong; the farther from Brambleton (and the deeper underground), the tougher
const TABLE = {
  meadow: [["zapcap", 4], ["capling", 4], ["thornjaw", 3], ["voltbulb", 2], ["snapjaw", 1]],
  lake: [["tidecap", 5], ["bulbub", 3], ["tidebark", 1], ["zapcap", 1]],
  forest: [["capling", 4], ["thornjaw", 3], ["mossbark", 3], ["gnashra", 1], ["bulbub", 1]],
  snow: [["rimecap", 5], ["frostjaw", 3], ["rimegnash", 1], ["tidecap", 1]],
  crag: [["snapjaw", 3], ["voltbulb", 3], ["emberbulb", 2], ["gnashra", 2], ["cinderbark", 1]],
  dunes: [["emberbulb", 5], ["snapjaw", 3], ["zapcap", 2], ["cinderbark", 1]],
  blight: [["gnashra", 4], ["thornjaw", 3], ["mossbark", 2], ["emberbulb", 1], ["rimegnash", 1]],
  cave: [["voltbulb", 3], ["rimecap", 3], ["gnashra", 2], ["frostjaw", 2], ["crystbark", 1]],
  deep: [["rimegnash", 3], ["frostjaw", 3], ["crystbark", 2], ["gnashra", 2]],
  ruins: [["mossbark", 3], ["gnashra", 3], ["tidebark", 2], ["cinderbark", 1], ["thornjaw", 2]]
};
const BASE = { meadow: 3, lake: 5, forest: 8, snow: 9, crag: 11, dunes: 12, blight: 13 };
export function encounter(A, x, y, rand) {
  let key, lv;
  if (A.kind === "world") {
    key = biomeAt(x, y); if (!TABLE[key]) key = "meadow";
    const far = Math.min(1, Math.hypot(x - 96, y - 80) / 90);
    lv = Math.round(BASE[key] + far * 12 + rand() * 4 - 1);
  } else { key = A.table; lv = Math.round(A.lv[0] + rand() * (A.lv[1] - A.lv[0])); }
  const list = TABLE[key], tot = list.reduce((s, [, w]) => s + w, 0);
  let pick = rand() * tot, sp = list[0][0];
  for (const [s, w] of list) { pick -= w; if (pick <= 0) { sp = s; break; } }
  return critter(sp, Math.max(2, Math.min(MAX_LEVEL, lv)));
}
