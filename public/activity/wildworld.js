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

// Each critter: its type, base stats, how often a charm works on it (0..1), and how it looks. `look` drives the drawing.
export const SPECIES = {
  cindle: { name: "Cindle", type: "ember", hp: 44, atk: 58, def: 42, spd: 66, catch: 0.5, stat: "howl", look: { body: "fox", c1: "#f2662f", c2: "#ffd2a1", c3: "#ffb13d", tail: "flame", ears: "point" }, blurb: "A fox kit with an ember for a tail. It naps in warm ash." },
  pyrrat: { name: "Pyrrat", type: "ember", hp: 38, atk: 56, def: 36, spd: 72, catch: 0.7, stat: "growl", look: { body: "small", c1: "#c94a2a", c2: "#f9c08a", c3: "#ffcc4d", tail: "flame", ears: "round" }, blurb: "Scurries through dry grass leaving little sparks behind." },
  kilnox: { name: "Kilnox", type: "ember", hp: 70, atk: 76, def: 68, spd: 38, catch: 0.25, stat: "harden", look: { body: "big", c1: "#7b3b2a", c2: "#d98a54", c3: "#ff8f3a", tail: "none", ears: "horn", extra: "glow" }, blurb: "A stocky ox whose back glows like a kiln. Rare, and stubborn." },
  purl: { name: "Purl", type: "tide", hp: 48, atk: 52, def: 48, spd: 60, catch: 0.5, stat: "growl", look: { body: "long", c1: "#3c7fd9", c2: "#cfe8ff", c3: "#7ec8ff", tail: "fin", ears: "round" }, blurb: "A playful otter that juggles pebbles in the shallows." },
  glubble: { name: "Glubble", type: "tide", hp: 56, atk: 44, def: 50, spd: 44, catch: 0.75, stat: "harden", look: { body: "blob", c1: "#3aa8c9", c2: "#b9f0ff", c3: "#1f6f93", tail: "none", ears: "none", extra: "spots" }, blurb: "Bobs at the edge of the lake making happy bubble noises." },
  sealet: { name: "Sealet", type: "tide", hp: 66, atk: 60, def: 62, spd: 46, catch: 0.35, stat: "howl", look: { body: "long", c1: "#8fa7c4", c2: "#eef4ff", c3: "#5d7799", tail: "fin", ears: "none", extra: "whisker" }, blurb: "A seal pup that slides on its belly across frozen ponds." },
  sproutle: { name: "Sproutle", type: "bloom", hp: 50, atk: 50, def: 54, spd: 56, catch: 0.5, stat: "harden", look: { body: "fawn", c1: "#b98952", c2: "#f3e1c2", c3: "#5fd067", tail: "puff", ears: "leaf" }, blurb: "A fawn with saplings for antlers. Flowers open where it sleeps." },
  mossnail: { name: "Mossnail", type: "bloom", hp: 52, atk: 40, def: 70, spd: 28, catch: 0.8, stat: "harden", look: { body: "snail", c1: "#a4c26b", c2: "#e8f3c8", c3: "#4c8a3a", tail: "none", ears: "antenna" }, blurb: "Carries a little garden on its shell. Slow, but tough." },
  thornet: { name: "Thornet", type: "bloom", hp: 46, atk: 64, def: 52, spd: 58, catch: 0.45, stat: "growl", look: { body: "round", c1: "#6c4f3a", c2: "#e9d3b3", c3: "#4db35a", tail: "none", ears: "round", extra: "spikes" }, blurb: "A hedgehog whose quills are rose thorns. Don't pet it." },
  zapkit: { name: "Zapkit", type: "spark", hp: 40, atk: 56, def: 40, spd: 78, catch: 0.6, stat: "howl", look: { body: "small", c1: "#f0c419", c2: "#fff3c2", c3: "#3d3d3d", tail: "bolt", ears: "point" }, blurb: "A squirrel that stores static in its tail instead of nuts." },
  voltowl: { name: "Voltowl", type: "spark", hp: 50, atk: 62, def: 48, spd: 64, catch: 0.4, stat: "growl", look: { body: "bird", c1: "#5b6bd6", c2: "#ffe680", c3: "#ffd23f", tail: "none", ears: "tuft" }, blurb: "Hoots at night, and the lamps in the village flicker." },
  fizzbug: { name: "Fizzbug", type: "spark", hp: 36, atk: 50, def: 58, spd: 62, catch: 0.75, stat: "harden", look: { body: "bug", c1: "#2f9e8f", c2: "#d6fff5", c3: "#ffd23f", tail: "none", ears: "antenna", extra: "shell" }, blurb: "A beetle that hums when it's charged up. It's always charged up." },
  flurrup: { name: "Flurrup", type: "frost", hp: 46, atk: 50, def: 46, spd: 70, catch: 0.65, stat: "howl", look: { body: "small", c1: "#e8f4ff", c2: "#ffffff", c3: "#9ee6ff", tail: "puff", ears: "long" }, blurb: "A snow bunny you only spot when it blinks." },
  glacub: { name: "Glacub", type: "frost", hp: 68, atk: 66, def: 60, spd: 40, catch: 0.4, stat: "growl", look: { body: "big", c1: "#cfe3f5", c2: "#ffffff", c3: "#7fc6e8", tail: "none", ears: "round", extra: "crystal" }, blurb: "A bear cub with icicles growing along its back." },
  rimeling: { name: "Rimeling", type: "frost", hp: 54, atk: 72, def: 54, spd: 74, catch: 0.2, stat: "howl", look: { body: "fox", c1: "#8fd3ff", c2: "#eaf8ff", c3: "#c8b6ff", tail: "crystal", ears: "point", extra: "glow" }, blurb: "A crystal fox from deep in the caves. Hardly anyone has seen one." }
};
export const SPECIES_LIST = Object.keys(SPECIES);
export const STARTERS = ["cindle", "purl", "sproutle"];
export const MAX_TEAM = 3, MAX_LEVEL = 40;

/** the moves a critter knows at a level: up to four, newest first in mind but listed in learn order */
export function movesAt(sp, lv) {
  const S = SPECIES[sp], k = KIT[S.type];
  const learned = [["tackle", 1], [k[0], 1], [STAT[S.stat] ?? "growl", 4], [k[1], 8], ["pounce", 13], [k[2], 17]].filter(([, at]) => lv >= at).map(([m]) => m);
  return learned.slice(-4);
}
export const learnsAt = (sp, lv) => movesAt(sp, lv).filter(m => !movesAt(sp, lv - 1).includes(m));

export function stats(sp, lv) {
  const S = SPECIES[sp];
  return { hp: Math.floor((S.hp * 2 * lv) / 100) + lv + 12, atk: Math.floor((S.atk * 2 * lv) / 100) + 6, def: Math.floor((S.def * 2 * lv) / 100) + 6, spd: Math.floor((S.spd * 2 * lv) / 100) + 6 };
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
const nameOf = f => f.c.nick || SPECIES[f.c.s].name;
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
export const TILE = 16, MW = 96, MH = 72;
// tile kinds
export const T = { GRASS: 0, TALL: 1, PATH: 2, WATER: 3, TREE: 4, SNOW: 5, DRIFT: 6, CAVE: 7, MOSS: 8, CRYSTAL: 9, ROCK: 10, REEDS: 11, PLAZA: 12, HOUSE: 13, FLOWER: 14, ICE: 15, PINE: 16, SAND: 17, FENCE: 18, BRIDGE: 19 };
export const SOLID = new Set([T.WATER, T.TREE, T.CRYSTAL, T.ROCK, T.HOUSE, T.PINE, T.FENCE]);
export const WILD_TILE = new Set([T.TALL, T.DRIFT, T.MOSS, T.REEDS]);
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function noise2(seed) {
  const r = rng(seed), g = new Float32Array(32 * 32).map(() => r());
  const at = (x, y) => g[((y & 31) << 5) | (x & 31)];
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx, b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx; return a + (b - a) * sy; };
}
export const BIOMES = { meadow: "Sunny Meadow", lake: "Stillwater Lake", forest: "Hollow Woods", snow: "Frostpeak Fields", cave: "Glimmer Caves", village: "Brambleton" };
export function biomeAt(x, y) {
  const dx = x - 48, dy = y - 40;
  if (Math.abs(dx) <= 9 && Math.abs(dy) <= 7) return "village";
  if (y < 20) return "snow";
  if (x > 70) return "cave";
  if (x < 34 && y < 46) return "lake";
  if (y > 54 || (x < 30 && y >= 46)) return "forest";
  return "meadow";
}
export function makeMap(seed) {
  const r = rng(seed ^ 0x5eed), n1 = noise2(seed + 1), n2 = noise2(seed + 2);
  const m = new Uint8Array(MW * MH), set = (x, y, t) => { if (x >= 0 && y >= 0 && x < MW && y < MH) m[y * MW + x] = t; }, get = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH ? T.TREE : m[y * MW + x]);
  const props = { fire: { x: 48, y: 42 }, stall: { x: 52, y: 38 }, signs: [], chests: [], houses: [], lamps: [], npcs: [], decor: [] };
  // ground by biome, with clumps of wild grass from noise
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const b = biomeAt(x, y), v = n1(x / 6, y / 6), w = n2(x / 4, y / 4);
    let t = T.GRASS;
    if (b === "snow") t = v > 0.62 ? T.PINE : w > 0.55 ? T.DRIFT : T.SNOW;
    else if (b === "cave") t = v > 0.66 ? T.ROCK : v < 0.2 ? T.CRYSTAL : w > 0.58 ? T.MOSS : T.CAVE;
    else if (b === "forest") t = v > 0.5 ? T.TREE : w > 0.5 ? T.TALL : T.GRASS;
    else if (b === "lake") t = T.GRASS;
    else if (b === "meadow") t = v > 0.78 ? T.TREE : w > 0.56 ? T.TALL : r() < 0.04 ? T.FLOWER : T.GRASS;
    if (b === "village") t = r() < 0.05 ? T.FLOWER : T.GRASS;
    set(x, y, t);
  }
  // the lake: a wobbly pond with reeds around it, and a frozen pond up in the snow
  const pond = (cx, cy, rx, ry, water, edge, ring) => {
    for (let y = cy - ry - 3; y <= cy + ry + 3; y++) for (let x = cx - rx - 3; x <= cx + rx + 3; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (n1(x / 3, y / 3) - 0.5) * 0.5;
      if (d < 1) set(x, y, water); else if (d < 1.5 && edge !== null) set(x, y, r() < 0.7 ? edge : ring);
    }
  };
  pond(20, 32, 11, 8, T.WATER, T.REEDS, T.SAND);
  pond(66, 9, 5, 3, T.ICE, null, T.SNOW);
  // paths from the village out to each place, wiggling a little
  const path = (x0, y0, x1, y1, wide = 1) => {
    let x = x0, y = y0, guard = 0;
    while ((x !== x1 || y !== y1) && guard++ < 400) {
      for (let dy = 0; dy < wide; dy++) for (let dx = 0; dx < wide; dx++) { const t = get(x + dx, y + dy); set(x + dx, y + dy, t === T.WATER ? T.BRIDGE : t === T.ICE ? T.ICE : T.PATH); }
      if (r() < 0.62 ? Math.abs(x1 - x) > Math.abs(y1 - y) : r() < 0.5) x += Math.sign(x1 - x); else y += Math.sign(y1 - y);
      if (x === x1 && y !== y1) y += Math.sign(y1 - y); else if (y === y1 && x !== x1) x += Math.sign(x1 - x);
    }
  };
  path(48, 40, 48, 4, 2); path(48, 40, 90, 38, 2); path(48, 40, 8, 40, 2); path(47, 40, 47, 68, 2); path(48, 30, 70, 12); path(40, 46, 16, 62); path(56, 46, 84, 60); path(30, 33, 12, 22);
  // the village: a stone square with cottages around it, the campfire, the stall and the folks who live here
  for (let y = 34; y <= 47; y++) for (let x = 38; x <= 59; x++) if (Math.abs(x - 48.5) / 11 + Math.abs(y - 40.5) / 7.5 < 1) set(x, y, T.PLAZA);
  for (const [hx, hy, kind] of [[36, 30, "house_wood"], [55, 30, "house_teal"], [36, 47, "house_log"], [55, 47, "house_wood"]]) {
    for (let y = hy; y < hy + 3; y++) for (let x = hx; x < hx + 7; x++) set(x, y, T.HOUSE);
    props.houses.push({ x: hx, y: hy, kind }); set(hx + 3, hy + 3, T.PATH); set(hx + 3, hy + 4, T.PATH);
  }
  for (const [lx, ly] of [[43, 36], [54, 36], [43, 45], [54, 45]]) props.lamps.push({ x: lx, y: ly });
  set(props.fire.x, props.fire.y, T.PLAZA);
  props.npcs = [
    { x: 46, y: 42, look: "peasant", name: "Nurse Meghan", voice: "meghan", role: "healer" },
    { x: 52, y: 37, look: "peasant", name: "Karen", voice: "karen", role: "shop", flip: true },
    { x: 49, y: 31, look: "knight", name: "Ranger Ian", voice: "ian", role: "guide" },
    { x: 44, y: 40, look: "wizard", name: "Old Sean", voice: "sean", role: "sage" }
  ];
  props.decor = [
    { x: 41, y: 40, s: "well" }, { x: 57, y: 40, s: "statue" },
    { x: 46, y: 45, s: "bench", w: 3 }, { x: 51, y: 45, s: "bench", w: 3 },
    { x: 35, y: 33, s: "barrel" }, { x: 63, y: 33, s: "crates" }, { x: 35, y: 50, s: "crate" }, { x: 63, y: 50, s: "barrel" },
    { x: 50, y: 37, s: "vase" }, { x: 54, y: 38, s: "crates" },
    // old ruins out in the meadow, and a few lonely markers further out
    { x: 62, y: 25, s: "pillar" }, { x: 66, y: 26, s: "pillar_broken" }, { x: 64, y: 29, s: "runestone" }, { x: 60, y: 29, s: "pillar_broken" },
    { x: 28, y: 52, s: "statue" }, { x: 78, y: 46, s: "runestone" }, { x: 22, y: 12, s: "pillar" }
  ];
  for (const d of props.decor) for (let i = 0; i < (d.w ?? 1); i++) set(d.x + i, d.y, biomeAt(d.x, d.y) === "snow" ? T.SNOW : biomeAt(d.x, d.y) === "cave" ? T.CAVE : biomeAt(d.x, d.y) === "village" ? T.PLAZA : T.GRASS);
  for (const n of props.npcs) set(n.x, n.y, T.PLAZA);
  // signs at the edge of each place
  props.signs.push({ x: 50, y: 21, dir: "e", text: "North: Frostpeak Fields. Bring a scarf." }, { x: 71, y: 41, dir: "e", text: "East: the Glimmer Caves. Rare critters live deep inside." },
    { x: 33, y: 41, dir: "w", text: "West: Stillwater Lake. Something stirs in the reeds." }, { x: 50, y: 56, dir: "e", text: "South: the Hollow Woods. Easy to get lost." });
  for (const s of props.signs) set(s.x, s.y, T.PATH);
  // treasure chests, out in the wild, never walled in
  const spots = [[12, 20], [30, 60], [14, 64], [62, 64], [86, 50], [88, 22], [76, 30], [30, 6], [64, 4], [84, 6], [24, 46], [66, 52]];
  for (const [cx, cy] of spots) {
    let x = cx, y = cy;
    for (let k = 0; k < 30 && SOLID.has(get(x, y)); k++) { x = cx + Math.floor(r() * 7) - 3; y = cy + Math.floor(r() * 7) - 3; }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (SOLID.has(get(x + dx, y + dy)) && get(x + dx, y + dy) !== T.HOUSE) set(x + dx, y + dy, biomeAt(x, y) === "snow" ? T.SNOW : biomeAt(x, y) === "cave" ? T.CAVE : T.GRASS);
    props.chests.push({ x, y, id: props.chests.length });
  }
  // a fence ring around the map edge so nobody walks off it
  for (let x = 0; x < MW; x++) { set(x, 0, biomeAt(x, 0) === "snow" ? T.PINE : T.TREE); set(x, MH - 1, T.TREE); }
  for (let y = 0; y < MH; y++) { set(0, y, y < 20 ? T.PINE : T.TREE); set(MW - 1, y, y < 20 ? T.PINE : T.ROCK); }
  // make sure every walkable tile can be reached from the village; anything cut off becomes open ground
  const seen = new Uint8Array(MW * MH), q = [40 * MW + 48]; seen[q[0]] = 1;
  while (q.length) { const i = q.pop(), x = i % MW, y = (i / MW) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * MW + nx; if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || seen[j] || SOLID.has(m[j])) continue; seen[j] = 1; q.push(j); } }
  for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
    const i = y * MW + x; if (seen[i] || SOLID.has(m[i])) continue;
    // walk toward the village clearing the way
    let cx = x, cy = y;
    for (let k = 0; k < 120 && !seen[cy * MW + cx]; k++) { if (SOLID.has(m[cy * MW + cx]) && m[cy * MW + cx] !== T.WATER && m[cy * MW + cx] !== T.HOUSE) m[cy * MW + cx] = biomeAt(cx, cy) === "snow" ? T.SNOW : biomeAt(cx, cy) === "cave" ? T.CAVE : T.GRASS; seen[cy * MW + cx] = 1; if (Math.abs(48 - cx) > Math.abs(40 - cy)) cx += Math.sign(48 - cx); else cy += Math.sign(40 - cy); }
  }
  return { tiles: m, get, props };
}
// what lives where, and how strong; deeper and farther from the village means tougher
const TABLE = {
  meadow: [["zapkit", 4], ["pyrrat", 4], ["mossnail", 3], ["thornet", 2], ["fizzbug", 3]],
  lake: [["glubble", 5], ["purl", 2], ["fizzbug", 1], ["sealet", 1]],
  forest: [["thornet", 4], ["mossnail", 3], ["sproutle", 2], ["voltowl", 2], ["cindle", 1]],
  snow: [["flurrup", 5], ["glacub", 3], ["sealet", 2], ["voltowl", 1]],
  cave: [["fizzbug", 3], ["kilnox", 2], ["glacub", 2], ["pyrrat", 2], ["rimeling", 1]]
};
export function encounter(x, y, rand) {
  const b = biomeAt(x, y), list = TABLE[b] ?? TABLE.meadow, tot = list.reduce((s, [, w]) => s + w, 0);
  let pick = rand() * tot, sp = list[0][0];
  for (const [s, w] of list) { pick -= w; if (pick <= 0) { sp = s; break; } }
  const far = Math.min(1, Math.hypot(x - 48, y - 40) / 48), base = { meadow: 3, lake: 5, forest: 7, snow: 9, cave: 12 }[b] ?? 3;
  const lv = Math.max(2, Math.min(MAX_LEVEL, Math.round(base + far * 10 + rand() * 4 - 1)));
  return critter(sp, lv);
}
