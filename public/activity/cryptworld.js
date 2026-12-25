// Crypt Crawl: the shared rules. The server and every browser load this file, so they agree on where you can walk,
// how fast things move, and what every hero, enemy and perk does. Rooms are 12.5 m squares on a 50 x 50 grid of 0.25 m cells.

export const N = 50, CELL = 0.25, SIZE = N * CELL, TICK = 20;
export const R = 0.32;              // a hero's or enemy's radius on the floor
export const DODGE = { speed: 12, time: 0.32, cd: 1.1 };
export const BLEED_S = 22, REVIVE_S = 2.4, REVIVE_R = 1.4;

// The heroes. atk: the main attack; spec: the special (cooldown in seconds). kind "arc": a swing in front of you,
// "shot": a projectile, "spin": all round you, "nova": a burst round you, "dash": a lunge forward, "bash": a cone that knocks back.
export const CLASSES = {
  Knight: { title: "Knight", hp: 140, speed: 4.2, atk: { kind: "arc", range: 2.1, arc: 110, dmg: 26, every: 0.55, anim: "Melee_1H_Attack_Chop" }, spec: { kind: "bash", range: 3, arc: 100, dmg: 16, stun: 1.4, push: 1.8, cd: 6, anim: "Melee_Block", name: "Shield Bash" }, gear: { r: "sword_1handed", l: "shield_round_color" } },
  Barbarian: { title: "Barbarian", hp: 160, speed: 4.0, atk: { kind: "arc", range: 2.4, arc: 100, dmg: 40, every: 0.85, anim: "Melee_2H_Attack_Chop" }, spec: { kind: "spin", range: 2.9, dmg: 38, cd: 7, anim: "Melee_2H_Attack_Spin", name: "Whirlwind" }, gear: { r: "axe_2handed" } },
  Ranger: { title: "Ranger", hp: 100, speed: 4.6, atk: { kind: "shot", speed: 20, dmg: 22, every: 0.5, pierce: 1, anim: "Ranged_Bow_Release" }, spec: { kind: "volley", n: 5, spread: 40, speed: 20, dmg: 20, pierce: 1, cd: 6, anim: "Ranged_Bow_Release", name: "Volley" }, gear: { l: "bow_withString" } },
  Mage: { title: "Mage", hp: 95, speed: 4.3, atk: { kind: "shot", speed: 14, dmg: 20, every: 0.6, splash: 1.3, anim: "Ranged_Magic_Shoot" }, spec: { kind: "nova", range: 3.8, dmg: 32, slow: 2.5, cd: 8, anim: "Ranged_Magic_Spellcasting", name: "Frost Nova" }, gear: { r: "staff" } },
  Rogue: { title: "Rogue", hp: 105, speed: 5.0, atk: { kind: "arc", range: 1.8, arc: 85, dmg: 17, every: 0.3, anim: "Melee_1H_Attack_Stab" }, spec: { kind: "dash", range: 5, dmg: 34, cd: 5, anim: "Dodge_Forward", name: "Shadow Dash" }, gear: { r: "dagger", l: "dagger" } },
  Rogue_Hooded: { title: "Assassin", hp: 100, speed: 4.8, atk: { kind: "shot", speed: 22, dmg: 14, every: 0.33, anim: "Ranged_1H_Shoot" }, spec: { kind: "smoke", time: 3.5, cd: 9, anim: "Throw", name: "Smoke Bomb" }, gear: { r: "crossbow_1handed" } }
};
export const CLASS_LIST = Object.keys(CLASSES);

// The dead. reach: how close they swing from; wind: the wind-up you can see (and dodge); keep: ranged ones stay this far off.
export const FOES = {
  zombie: { name: "Zombie", hp: 42, speed: 1.7, dmg: 11, reach: 1.15, wind: 0.65, every: 1.3, coin: 1 },
  minion: { name: "Skeleton", hp: 52, speed: 2.5, dmg: 12, reach: 1.25, wind: 0.5, every: 1.1, coin: 1, model: "Skeleton_Minion", gear: { r: "Skeleton_Blade" } },
  warrior: { name: "Skeleton Warrior", hp: 115, speed: 2.0, dmg: 22, reach: 1.45, wind: 0.75, every: 1.6, coin: 3, model: "Skeleton_Warrior", gear: { r: "Skeleton_Axe", l: "Skeleton_Shield_Small_A" } },
  archer: { name: "Skeleton Archer", hp: 46, speed: 2.2, dmg: 12, reach: 9, wind: 0.7, every: 2.0, keep: 6, shot: 11, coin: 2, model: "Skeleton_Rogue", gear: { r: "Skeleton_Crossbow" } },
  mage: { name: "Skeleton Mage", hp: 58, speed: 2.0, dmg: 16, reach: 9, wind: 0.9, every: 2.4, keep: 7, shot: 8, coin: 3, model: "Skeleton_Mage", gear: { r: "Skeleton_Staff" } },
  // ghosts drift straight through walls and are hard to pin down
  ghost: { name: "Ghost", hp: 34, speed: 2.9, dmg: 10, reach: 1.1, wind: 0.45, every: 1.2, coin: 2, phase: true },
  // the ones with a mob come from Stat Stick's lands: which body, its color and how big
  slime: { name: "Grave Ooze", hp: 48, speed: 1.9, dmg: 10, reach: 1.1, wind: 0.5, every: 1.2, coin: 1, mob: ["slime", "#74d84a", 1.25], split: "slimelet" },
  slimelet: { name: "Little Ooze", hp: 16, speed: 2.7, dmg: 6, reach: 0.9, wind: 0.4, every: 1.1, coin: 0, mob: ["slime", "#a4f06a", 0.7] },
  bat: { name: "Crypt Bat", hp: 24, speed: 3.9, dmg: 8, reach: 1, wind: 0.35, every: 1.3, coin: 1, phase: true, mob: ["bat", "#6a4a8c", 1.2] },
  bomber: { name: "Pumpkin Bomber", hp: 44, speed: 3, dmg: 30, reach: 1.3, wind: 0.95, every: 9, coin: 2, blast: 2.3, mob: ["jack", "#ff8a24", 1.15] },
  tome: { name: "Cursed Book", hp: 40, speed: 3.1, dmg: 13, reach: 1.1, wind: 0.45, every: 1, coin: 2, phase: true, mob: ["tome", "#7a2f4a", 1.2] },
  eye: { name: "Stalk Eye", hp: 72, speed: 1.9, dmg: 12, reach: 8.5, wind: 0.85, every: 2.6, keep: 6, shot: 7.5, fan: 3, coin: 3, mob: ["eye", "#4fd0c0", 1.15] },
  golem: { name: "Tomb Golem", hp: 270, speed: 1.35, dmg: 32, reach: 1.8, wind: 1, every: 2.3, coin: 5, heavy: true, mob: ["golem", "#8a8496", 1.45] },
  mimic: { name: "Mimic", hp: 150, speed: 3.1, dmg: 21, reach: 1.35, wind: 0.5, every: 1.2, coin: 8, mob: ["mimic", "#8a4a26", 1.3] },
  draugr: { name: "The Draugr", hp: 1500, speed: 2.1, dmg: 34, reach: 3.2, wind: 1.1, every: 2.6, coin: 40, boss: true, calls: ["minion", "warrior"] },
  king: { name: "The Pumpkin King", hp: 1500, speed: 2.5, dmg: 30, reach: 3, wind: 0.95, every: 2.3, coin: 45, boss: true, calls: ["bomber", "minion"], burst: 9, mob: ["jack", "#ff7a14", 2.7] },
  watcher: { name: "The Watcher", hp: 1450, speed: 1.8, dmg: 28, reach: 2.9, wind: 1, every: 2, coin: 50, boss: true, calls: ["bat", "eye"], burst: 14, mob: ["eye", "#8a5cff", 2.8] },
  colossus: { name: "The Tomb Colossus", hp: 1900, speed: 1.8, dmg: 40, reach: 4, wind: 1.35, every: 2.7, coin: 55, boss: true, calls: ["slime", "golem"], mob: ["golem", "#5f8f6a", 2.7] },
  greedy: { name: "The Greedy Chest", hp: 1600, speed: 3, dmg: 36, reach: 2.9, wind: 0.85, every: 1.9, coin: 90, boss: true, calls: ["mimic", "tome"], burst: 7, mob: ["mimic", "#c9922e", 3] }
};
// who waits in the last room, one deeper each time round, and what the crypt looks like down there
export const BOSSES = ["draugr", "king", "watcher", "colossus", "greedy"];
export const THEMES = [
  { name: "The Crypt" },
  { name: "The Frozen Crypt", tint: "#86a8ff", light: "#8fc4ff", fog: "#0a1626", ember: "#cfeaff", glow: 2 },
  { name: "The Burning Crypt", tint: "#e8b49c", light: "#ffa468", fog: "#1a0806", ember: "#ff5a1a", glow: 5 },
  { name: "The Drowned Crypt", tint: "#a4ccc0", light: "#8fe4c4", fog: "#06160f", ember: "#8affb0", glow: 2.6 },
  { name: "The Starless Crypt", tint: "#b49af0", light: "#b88aff", fog: "#0d0620", ember: "#d08aff", glow: 3.4 }
];

// Perks: after each room every hero picks one of three.
export const PERKS = {
  vigor: { name: "Vigor", text: "+30 max health, and heal it" },
  might: { name: "Might", text: "+20% damage" },
  swift: { name: "Swiftness", text: "+12% move speed" },
  focus: { name: "Focus", text: "Specials come back 25% sooner" },
  frenzy: { name: "Frenzy", text: "Attack 15% faster" },
  leech: { name: "Bloodthirst", text: "Heal 6% of the damage you deal" },
  regen: { name: "Mending", text: "Heal 2 health a second" },
  crit: { name: "Keen Edge", text: "+15% chance to deal double damage" },
  reach: { name: "Reach", text: "+20% attack range and wider swings" },
  coin: { name: "Greed", text: "Coins are worth double" },
  chain: { name: "Chain Lightning", text: "Hits jump to one more enemy for 40% damage" },
  chill: { name: "Grave Chill", text: "Your hits slow what they touch" },
  boom: { name: "Corpse Bomb", text: "Whatever you finish off explodes" },
  thorns: { name: "Thorns", text: "Anything that hits you takes 25 damage" },
  armor: { name: "Thick Skin", text: "Take 12% less damage" },
  luck: { name: "Grave Robber", text: "Enemies you beat drop loot twice as often" }
};
export const PERK_LIST = Object.keys(PERKS);

// Igor's shop in the Treasure Vault, paid from the party's coins
export const SHOP = {
  heal: { name: "Healing Draught", cost: 20, text: "+60 health, right now" },
  tome: { name: "Tome of Lore", cost: 60, text: "A free perk" },
  arms: { name: "Igor's Pick", cost: 90, text: "A Rare-or-better weapon for your class" },
  wind: { name: "Second Wind", cost: 120, text: "Get straight back up the next time you fall" }
};
export const SHOP_R = 2.2; // how close to Igor you need to be

/** A room's walk grid: walk(x, z) in metres says whether that spot is open floor. */
export function makeRoom(room) {
  const g = room.walk;
  const open = (cx, cz) => cx >= 0 && cz >= 0 && cx < N && cz < N && g.charCodeAt(cx + cz * N) === 49;
  const walk = (x, z) => open(Math.floor(x / CELL), Math.floor(z / CELL));
  // is a circle of radius R at (x, z) clear of walls?
  const clear = (x, z, r = R) => { for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++) for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) if (!open(cx, cz)) return false; return true; };
  /** Slide a body along walls, one axis at a time. */
  function move(b, dx, dz, r = R) {
    if (dx && clear(b.x + dx, b.z, r)) b.x += dx;
    if (dz && clear(b.x, b.z + dz, r)) b.z += dz;
  }
  /** Can you see (or shoot) straight from a to b without crossing a wall? */
  function sight(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (CELL * 0.5));
    for (let i = 1; i < n; i++) if (!walk(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false;
    return true;
  }
  /** Steps to the nearest target from every cell (8-way), for the dead to follow toward the living. */
  // only where a body fits, so nobody gets led into a gap that's too narrow
  let fit = null; const fits_ = i => (fit ??= Uint8Array.from({ length: N * N }, (_, k) => (clear((k % N + 0.5) * CELL, (((k / N) | 0) + 0.5) * CELL, R * 0.96) ? 1 : 0)))[i];
  /** The nearest spot to (x, z) with room to stand. */
  function near(x, z) { if (clear(x, z)) return [x, z]; let best = [x, z], bd = 1e9; for (let i = 0; i < N * N; i++) if (fits_(i)) { const a = (i % N + 0.5) * CELL, b = (((i / N) | 0) + 0.5) * CELL, d = (a - x) ** 2 + (b - z) ** 2; if (d < bd) { bd = d; best = [a, b]; } } return best; }
  function flow(targets) {
    const dist = new Float32Array(N * N).fill(1e9), q = [];
    for (const [x0, z0] of targets) { const [x, z] = near(x0, z0), cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); dist[cx + cz * N] = 0; q.push(cx + cz * N); }
    for (let h = 0; h < q.length; h++) {
      const i = q[h], cx = i % N, cz = (i / N) | 0;
      for (const [ax, az, c] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]]) {
        const nx = cx + ax, nz = cz + az; if (!open(nx, nz) || (ax && az && (!open(cx + ax, cz) || !open(cx, cz + az)))) continue;
        const ni = nx + nz * N; if (!fits_(ni)) continue; if (dist[i] + c < dist[ni]) { dist[ni] = dist[i] + c; q.push(ni); }
      }
    }
    return dist;
  }
  return { open, walk, clear, move, sight, flow, near };
}
/** Which way to step from (x, z) to go downhill on a flow field: a unit [dx, dz], or null when there. */
export function downhill(dist, x, z) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), here = dist[cx + cz * N] ?? 1e9;
  let best = null, bv = here;
  for (let az = -1; az <= 1; az++) for (let ax = -1; ax <= 1; ax++) {
    const nx = cx + ax, nz = cz + az; if ((!ax && !az) || nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
    const v = dist[nx + nz * N]; if (v < bv) { bv = v; best = [nx, nz]; }
  }
  if (!best) return null;
  const tx = (best[0] + 0.5) * CELL - x, tz = (best[1] + 0.5) * CELL - z, l = Math.hypot(tx, tz) || 1;
  return [tx / l, tz / l];
}
/** The angle from a facing (radians, 0 = toward -z) to the direction (dx, dz). */
export const faceTo = (dx, dz) => Math.atan2(-dx, -dz);
export const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
export const dirOf = f => [-Math.sin(f), -Math.cos(f)];

// ---- loot: the Voxel RPG Weapons pack. Weapons add damage by rarity and only go to heroes who can use them;
// potions, tomes and relics are for anyone. Keys are the pack's model numbers. ----
export const RARITY = { common: { name: "Common", power: 0.12, color: "#c9c9c9" }, rare: { name: "Rare", power: 0.25, color: "#4da3ff" }, epic: { name: "Epic", power: 0.4, color: "#b05cff" }, legendary: { name: "Legendary", power: 0.6, color: "#ffb020", haste: 0.9 } };
export const RARITY_LIST = ["common", "rare", "epic", "legendary"];
export const LOOT = {
  "12": { name: "Iron Shortsword", kind: "blade", tier: 0 }, "21": { name: "Knight's Blade", kind: "blade", tier: 0 }, "18": { name: "Broadsword", kind: "blade", tier: 1 },
  "24": { name: "Steel Longsword", kind: "blade", tier: 1 }, "17": { name: "Butcher's Cleaver", kind: "blade", tier: 1 }, "22": { name: "Serrated Fang", kind: "blade", tier: 2 },
  "23": { name: "Reaper's Hook", kind: "blade", tier: 2 }, "20": { name: "Woodsman's Axe", kind: "blade", tier: 0 }, "19": { name: "Twin-Moon Axe", kind: "blade", tier: 3 },
  "27": { name: "Iron-Banded Club", kind: "blade", tier: 0 }, "15": { name: "Spiked Mace", kind: "blade", tier: 1 }, "16": { name: "Warhammer", kind: "blade", tier: 2 },
  "10": { name: "Oak Staff", kind: "staff", tier: 0 }, "11": { name: "Shepherd's Crook", kind: "staff", tier: 1 }, "09": { name: "Ruby Scepter", kind: "staff", tier: 2 }, "14": { name: "Skull Totem", kind: "staff", tier: 3 },
  "13": { name: "Hunter's Longbow", kind: "bow", tier: 1 }, "25": { name: "Tower Shield", kind: "shield", tier: 1 },
  "02": { name: "Healing Draught", kind: "heal" }, "00": { name: "Mana Draught", kind: "mana" }, "06": { name: "Tome of Lore", kind: "tome" }, "08": { name: "Golden Relic", kind: "relic" }
};
export const LOOT_LIST = Object.keys(LOOT);
/** Which kinds of weapon a class can carry. */
export const KINDS = { Knight: ["blade", "shield"], Barbarian: ["blade"], Rogue: ["blade"], Mage: ["staff"], Ranger: ["bow"], Rogue_Hooded: ["bow"] };
export const fits = (cls, key) => { const L = LOOT[key]; return Boolean(L) && (!["blade", "staff", "bow", "shield"].includes(L.kind) || KINDS[cls]?.includes(L.kind)); };
export const isWeapon = key => ["blade", "staff", "bow"].includes(LOOT[key]?.kind);
