// Stat Stick's world and rules, shared by the server and the browser: where everything stands, what each monster
// gives you, and what your numbers are worth. North is -z; each land starts where the one before it ends.
export const LEN = 66, GAP = 12, STEP = LEN + GAP, CAMP = 17;
export const STATS = { atk: "Damage", hp: "Health", reg: "Healing", def: "Armor", crit: "Critical" };
export const AREAS = [
  { id: "frost", name: "Frostnook", need: null },
  { id: "moss", name: "Mossroot", need: "Sir Melts-a-Lot" },
  { id: "cinder", name: "Cinder Gulch", need: "King Cap" },
  { id: "geode", name: "Geode Deep", need: "Slagjaw" },
  { id: "glitch", name: "The Glitch", need: "Prism Pincer" },
  { id: "cove", name: "Saltwhistle Cove", need: "The Final Build" },
  { id: "sugar", name: "Sugar Heights", need: "Captain Clamp" },
  { id: "dust", name: "Dustbowl", need: "Duke Chewington" },
  { id: "hollow", name: "Hollow Hill", need: "Sheriff Spines" },
  { id: "cloud", name: "Cloudreach", need: "Old Jack Hollow" },
  { id: "rust", name: "Rustworks", need: "Thunderfleece" },
  { id: "petal", name: "Petal Court", need: "Foreman Bolt" },
  { id: "deep", name: "The Deep End", need: "Shogun Snap" },
  { id: "books", name: "The Backlog", need: "Madame Medusa" },
  { id: "storm", name: "Stormspire", need: "The Overdue Tome" },
  { id: "toys", name: "Toybox", need: "Static, the Storm Eye" },
  { id: "spore", name: "Sporeveil", need: "Major Windup" },
  { id: "gold", name: "Goldvein Vault", need: "Mother Spore" },
  { id: "neon", name: "Neon Strip", need: "The Gilded Mimic" },
  { id: "last", name: "The Last Save", need: "DJ Bitcrush" }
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
  eye: { name: "Watcher", land: 4, k: "eye", stat: "crit", hp: 1.8, atk: 1.4, gain: 1, r: 0.55, v: 3, n: 4, paint: "#ff4fa3" },
  clawdia: { name: "Snippy", land: 5, k: "crab", stat: "def", hp: 1.6, atk: 1, gain: 1, r: 0.7, v: 3.2, n: 5, paint: "#ff7a5a" },
  gull: { name: "Chip Thief", land: 5, k: "bat", stat: "atk", hp: 0.9, atk: 1.2, gain: 1, r: 0.45, v: 5, n: 6, paint: "#e8eef6", mean: 1 },
  jelly: { name: "Beach Jelly", land: 5, k: "jelly", stat: "reg", hp: 1, atk: 0.9, gain: 1, r: 0.45, v: 2.6, n: 5, paint: "#ff9ad6" },
  coco: { name: "Coconut Golem", land: 5, k: "golem", stat: "hp", hp: 2.1, atk: 1.4, gain: 1.5, r: 0.75, v: 2.3, n: 5, paint: "#8a6040" },
  bear: { name: "Grumbear", land: 6, k: "gummy", stat: "hp", hp: 1.6, atk: 1.1, gain: 1, r: 0.5, v: 3.1, n: 6, paint: "#ff4d6d", mean: 1 },
  bearg: { name: "Sour Bear", land: 6, k: "gummy", stat: "atk", hp: 1.1, atk: 1.3, gain: 1, r: 0.5, v: 3.8, n: 5, paint: "#7fdc4a", mean: 1 },
  jam: { name: "Jam Blob", land: 6, k: "slime", stat: "reg", hp: 1, atk: 0.8, gain: 1, r: 0.5, v: 2.8, n: 4, paint: "#c2255c" },
  cookie: { name: "Tough Cookie", land: 6, k: "ginger", stat: "def", hp: 1.7, atk: 1, gain: 1, r: 0.45, v: 3, n: 5, paint: "#5fd0ff" },
  prick: { name: "Prickle", land: 7, k: "prickle", stat: "def", hp: 1.6, atk: 1.1, gain: 1, r: 0.5, v: 2.7, n: 6, paint: "#58b066" },
  tumble: { name: "Bandit Boar", land: 7, k: "boar", stat: "atk", hp: 1.4, atk: 1.4, gain: 1, r: 0.65, v: 5.2, n: 5, paint: "#c08a4a", mean: 1 },
  sandb: { name: "Dune Beetle", land: 7, k: "beetle", stat: "hp", hp: 1.8, atk: 1, gain: 1, r: 0.6, v: 3.1, n: 5, paint: "#e0b04f" },
  mirage: { name: "Mirage", land: 7, k: "ghost", stat: "reg", hp: 1, atk: 0.9, gain: 1, r: 0.45, v: 3, n: 4, paint: "#ffe2a8" },
  boo: { name: "Boo", land: 8, k: "ghost", stat: "reg", hp: 1, atk: 1, gain: 1, r: 0.45, v: 3.2, n: 6, paint: "#dfe8ff", mean: 1 },
  jacky: { name: "Jack O'Scowl", land: 8, k: "jack", stat: "hp", hp: 1.7, atk: 1.2, gain: 1, r: 0.5, v: 3, n: 6, paint: "#f08022" },
  vamp: { name: "Neckbiter", land: 8, k: "bat", stat: "atk", hp: 1, atk: 1.3, gain: 1, r: 0.45, v: 5.2, n: 5, paint: "#8c2f4a", mean: 1 },
  coffin: { name: "Coffin Mimic", land: 8, k: "mimic", stat: "atk", hp: 2.6, atk: 1.6, gain: 1, r: 0.6, v: 3.4, n: 2, paint: "#5a4a6e", loot: 1 },
  tombb: { name: "Gravecrawler", land: 8, k: "beetle", stat: "def", hp: 1.7, atk: 1.1, gain: 1, r: 0.6, v: 3, n: 4, paint: "#6b7a68" },
  sheep: { name: "Rainwool", land: 9, k: "fluff", stat: "hp", hp: 1.7, atk: 1.1, gain: 1, r: 0.6, v: 3.2, n: 6, paint: "#dfe8fb" },
  puff: { name: "Drizzle", land: 9, k: "slime", stat: "reg", hp: 1, atk: 0.9, gain: 1, r: 0.5, v: 3, n: 4, paint: "#a8d4ff" },
  harpy: { name: "Gustwing", land: 9, k: "bat", stat: "atk", hp: 1, atk: 1.3, gain: 1, r: 0.45, v: 5.4, n: 6, paint: "#7fb2ff", mean: 1 },
  idol: { name: "Marble Idol", land: 9, k: "golem", stat: "def", hp: 2.1, atk: 1.4, gain: 1.5, r: 0.75, v: 2.3, n: 5, paint: "#e6ddc8" },
  bot: { name: "Tin Can", land: 10, k: "robot", stat: "def", hp: 1.8, atk: 1.2, gain: 1, r: 0.55, v: 2.8, n: 6, paint: "#d99a3f" },
  bot2: { name: "Rustbucket", land: 10, k: "robot", stat: "atk", hp: 1.3, atk: 1.4, gain: 1, r: 0.55, v: 3.8, n: 5, paint: "#b4532f", mean: 1 },
  oil: { name: "Oil Slick", land: 10, k: "slime", stat: "reg", hp: 1.1, atk: 0.9, gain: 1, r: 0.5, v: 2.8, n: 4, paint: "#3b3550" },
  scrap: { name: "Scrap Golem", land: 10, k: "golem", stat: "hp", hp: 2.3, atk: 1.5, gain: 1.5, r: 0.75, v: 2.3, n: 5, paint: "#8d6a4e" },
  snapd: { name: "Snapdragon", land: 11, k: "snap", stat: "atk", hp: 1.3, atk: 1.4, gain: 1, r: 0.55, v: 3.4, n: 6, paint: "#ff7fb0", mean: 1 },
  koi: { name: "Petal Crab", land: 11, k: "crab", stat: "def", hp: 1.7, atk: 1.1, gain: 1, r: 0.7, v: 3.1, n: 4, paint: "#ff9fc0" },
  spirit: { name: "Garden Spirit", land: 11, k: "ghost", stat: "reg", hp: 1, atk: 1, gain: 1, r: 0.45, v: 3, n: 5, paint: "#ffd9ea" },
  oni: { name: "Little Oni", land: 11, k: "imp", stat: "hp", hp: 1.6, atk: 1.3, gain: 1, r: 0.45, v: 4, n: 5, paint: "#d23a4a", mean: 1 },
  jell: { name: "Moonjelly", land: 12, k: "jelly", stat: "reg", hp: 1.1, atk: 1, gain: 1, r: 0.45, v: 2.7, n: 6, paint: "#8fb4ff" },
  angler: { name: "Lurelight", land: 12, k: "eye", stat: "atk", hp: 1.4, atk: 1.4, gain: 1, r: 0.55, v: 3.6, n: 5, paint: "#4fffd0", mean: 1 },
  crabd: { name: "Trench Crab", land: 12, k: "crab", stat: "def", hp: 1.8, atk: 1.2, gain: 1, r: 0.7, v: 3.2, n: 5, paint: "#4a6fd0" },
  chestd: { name: "Sunken Chest", land: 12, k: "mimic", stat: "atk", hp: 2.7, atk: 1.6, gain: 1, r: 0.6, v: 3.5, n: 2, paint: "#3f8f8a", loot: 1 },
  coralg: { name: "Reef Golem", land: 12, k: "golem", stat: "hp", hp: 2.2, atk: 1.5, gain: 1.5, r: 0.75, v: 2.3, n: 4, paint: "#d0608a" },
  tome: { name: "Snapping Book", land: 13, k: "tome", stat: "atk", hp: 1.2, atk: 1.4, gain: 1, r: 0.45, v: 4.6, n: 6, paint: "#8c2f49", mean: 1 },
  tomeb: { name: "Dusty Tome", land: 13, k: "tome", stat: "def", hp: 1.7, atk: 1.1, gain: 1, r: 0.45, v: 3.2, n: 5, paint: "#3f6a9a" },
  ink: { name: "Ink Blot", land: 13, k: "slime", stat: "reg", hp: 1.1, atk: 0.9, gain: 1, r: 0.5, v: 2.9, n: 4, paint: "#2a2f5a" },
  worm: { name: "Bookworm", land: 13, k: "beetle", stat: "hp", hp: 2, atk: 1.2, gain: 1.5, r: 0.6, v: 3.2, n: 5, paint: "#7fae4a" },
  spark: { name: "Sparkwool", land: 14, k: "fluff", stat: "atk", hp: 1.4, atk: 1.4, gain: 1, r: 0.6, v: 4, n: 6, paint: "#6f7fae", mean: 1 },
  orb: { name: "Stormwatcher", land: 14, k: "eye", stat: "reg", hp: 1.3, atk: 1.2, gain: 1, r: 0.55, v: 3.2, n: 4, paint: "#5fd0ff" },
  rockg: { name: "Peak Golem", land: 14, k: "golem", stat: "hp", hp: 2.4, atk: 1.5, gain: 1.5, r: 0.75, v: 2.3, n: 5, paint: "#5f6b86" },
  ramb: { name: "Thunderhog", land: 14, k: "boar", stat: "def", hp: 1.7, atk: 1.4, gain: 1, r: 0.65, v: 5.2, n: 4, paint: "#48506e", mean: 1 },
  nut: { name: "Nutcracker", land: 15, k: "nutter", stat: "atk", hp: 1.4, atk: 1.4, gain: 1, r: 0.45, v: 3.6, n: 6, paint: "#d23a3a", mean: 1 },
  nutb: { name: "Royal Guard", land: 15, k: "nutter", stat: "def", hp: 1.8, atk: 1.2, gain: 1, r: 0.45, v: 3, n: 5, paint: "#2f5fc0" },
  ted: { name: "Lost Teddy", land: 15, k: "gummy", stat: "hp", hp: 2, atk: 1.2, gain: 1.5, r: 0.5, v: 3, n: 5, paint: "#b07a4a" },
  cubet: { name: "Loose Block", land: 15, k: "cube", stat: "reg", hp: 1.3, atk: 1, gain: 1, r: 0.6, v: 3, n: 4, paint: "#ffc23d" },
  snaps: { name: "Gulper", land: 16, k: "snap", stat: "atk", hp: 1.4, atk: 1.5, gain: 1, r: 0.55, v: 3.6, n: 6, paint: "#a86bff", mean: 1 },
  shrs: { name: "Sporeling", land: 16, k: "shroom", stat: "hp", hp: 1.9, atk: 1.2, gain: 1, r: 0.6, v: 2.8, n: 6, paint: "#3fd0b0" },
  eyes: { name: "Stalk Eye", land: 16, k: "eye", stat: "def", hp: 1.8, atk: 1.3, gain: 1, r: 0.55, v: 3.1, n: 4, paint: "#c0ff5a" },
  goos: { name: "Lumen Goo", land: 16, k: "slime", stat: "reg", hp: 1.2, atk: 1, gain: 1, r: 0.5, v: 2.9, n: 4, paint: "#5affd8" },
  coin: { name: "Coin Mimic", land: 17, k: "mimic", stat: "atk", hp: 1.6, atk: 1.5, gain: 1, r: 0.6, v: 3.8, n: 5, paint: "#c98a2a", mean: 1 },
  goldg: { name: "Bullion Golem", land: 17, k: "golem", stat: "hp", hp: 2.4, atk: 1.5, gain: 1.5, r: 0.75, v: 2.3, n: 5, paint: "#e8b84a" },
  scarg: { name: "Gilded Scarab", land: 17, k: "beetle", stat: "def", hp: 1.9, atk: 1.2, gain: 1, r: 0.6, v: 3.3, n: 5, paint: "#ffcf4a" },
  thief: { name: "Vault Imp", land: 17, k: "imp", stat: "reg", hp: 1.3, atk: 1.2, gain: 1, r: 0.45, v: 4.6, n: 5, paint: "#7a3fd0", mean: 1 },
  ad: { name: "Popup Ad", land: 18, k: "popup", stat: "atk", hp: 1.4, atk: 1.5, gain: 1, r: 0.6, v: 4.4, n: 6, paint: "#ff4fa3", mean: 1 },
  botn: { name: "Vending Bot", land: 18, k: "robot", stat: "hp", hp: 2, atk: 1.3, gain: 1.5, r: 0.55, v: 3, n: 5, paint: "#2fc0ff" },
  cuben: { name: "Lag Spike", land: 18, k: "cube", stat: "def", hp: 1.9, atk: 1.3, gain: 1, r: 0.6, v: 3.2, n: 4, paint: "#7a3fff" },
  goon: { name: "Energy Drink", land: 18, k: "slime", stat: "reg", hp: 1.3, atk: 1.1, gain: 1, r: 0.5, v: 3.2, n: 5, paint: "#b8ff3a" },
  echo: { name: "Echo of You", land: 19, k: "ghost", stat: "atk", hp: 1.5, atk: 1.6, gain: 1, r: 0.45, v: 4.2, n: 6, paint: "#c9b8ff", mean: 1 },
  null_: { name: "Null Block", land: 19, k: "cube", stat: "hp", hp: 2.2, atk: 1.4, gain: 1.5, r: 0.6, v: 3.1, n: 5, paint: "#e8e4ff" },
  page: { name: "Last Page", land: 19, k: "tome", stat: "def", hp: 2, atk: 1.3, gain: 1.5, r: 0.45, v: 3.6, n: 5, paint: "#fff0c0" },
  wispl: { name: "Afterglow", land: 19, k: "jelly", stat: "reg", hp: 1.4, atk: 1.2, gain: 1, r: 0.45, v: 3, n: 4, paint: "#9affea" },
  chestl: { name: "Loot Box", land: 19, k: "mimic", stat: "atk", hp: 3, atk: 1.8, gain: 1, r: 0.6, v: 3.6, n: 2, paint: "#d24fff", loot: 1 }
};
// from: about how much power you have when you first walk in
export const BOSSES = [
  { name: "Sir Melts-a-Lot", k: "snowman", paint: "#3b6fd8", size: 3, moves: ["slam", "spray", "rush"], from: 150 },
  { name: "King Cap", k: "shroom", paint: "#8c3fd1", size: 3, moves: ["leap", "ring", "spray"], from: 700 },
  { name: "Slagjaw", k: "golem", paint: "#7d2f22", size: 2.8, moves: ["leap","line","hail","rush"], from: 4500 },
  { name: "Prism Pincer", k: "crab", paint: "#37b6d9", size: 3, moves: ["line", "ring", "spray", "rush"], from: 22000 },
  { name: "The Final Build", k: "cube", paint: "#ff3f86", size: 3.1, moves: ["leap", "line", "ring", "spray", "rush"], from: 100000 },
  { name: "Captain Clamp", k: "crab", paint: "#e2553f", size: 3, moves: ["leap", "hail", "ring", "rush"], from: 240000 },
  { name: "Duke Chewington", k: "gummy", paint: "#ff4f8b", size: 3.1, moves: ["leap", "wave", "spray", "slam"], from: 900000 },
  { name: "Sheriff Spines", k: "prickle", paint: "#3f9a57", size: 3.1, moves: ["line", "hail", "rush", "slam"], from: 4e6 },
  { name: "Old Jack Hollow", k: "jack", paint: "#ff7a1f", size: 3, moves: ["leap", "ring", "cross", "spray"], from: 1.6e7 },
  { name: "Thunderfleece", k: "fluff", paint: "#8fa4d8", size: 3.2, moves: ["rush", "hail", "wave", "leap"], from: 6e7 },
  { name: "Foreman Bolt", k: "robot", paint: "#d8862f", size: 3, moves: ["cross", "slam", "line", "rush"], from: 2.6e8 },
  { name: "Shogun Snap", k: "snap", paint: "#e8609a", size: 3.3, moves: ["leap", "spray", "wave", "cross"], from: 1.05e9 },
  { name: "Madame Medusa", k: "jelly", paint: "#7a5cff", size: 3.2, moves: ["wave", "hail", "ring", "spray"], from: 4.2e9 },
  { name: "The Overdue Tome", k: "tome", paint: "#6b2f8a", size: 3.4, moves: ["cross", "line", "hail", "leap"], from: 1.7e10 },
  { name: "Static, the Storm Eye", k: "eye", paint: "#4fc7ff", size: 3.2, moves: ["cross", "wave", "line", "hail"], from: 6.5e10 },
  { name: "Major Windup", k: "nutter", paint: "#c22f3c", size: 2.8, moves: ["leap","line","hail","rush"], from: 2.5e11 },
  { name: "Mother Spore", k: "shroom", paint: "#4fd8b0", size: 3.4, moves: ["spray", "hail", "wave", "leap"], from: 1e12 },
  { name: "The Gilded Mimic", k: "mimic", paint: "#e0a93a", size: 3.4, moves: ["leap", "rush", "cross", "ring"], from: 3.7e12 },
  { name: "DJ Bitcrush", k: "popup", paint: "#ff3fa8", size: 3.1, moves: ["cross", "wave", "hail", "line"], from: 1.7e13 },
  { name: "The Final Final Boss", k: "ghost", paint: "#e9e2ff", size: 3.6, moves: ["leap", "cross", "wave", "hail", "rush", "line"], from: 6e13 }
];
/** What a land's numbers are worth: each one is a good deal tougher than the last, and pays to match. */
const MORE = [4, 3.7, 3.3]; // past The Glitch: how much more health, damage and pay each land has than the one before
export const HARD = AREAS.map((_, i) => { const k = Math.max(0, i - 4), q = Math.min(4, i); return { hp: 26 * [1, 5.5, 28, 135, 620][q] * MORE[0] ** k, atk: 6 * [1, 4.6, 21, 92, 400][q] * MORE[1] ** k, gain: [0.8, 3, 12, 52, 230][q] * MORE[2] ** k }; });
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
const METAL = ["#b9c4d2", "#7fb48a", "#d98a5a", "#8f86e8", "#ff6fb0", "#5fc8d8", "#ff9ac0", "#d8b070", "#9a7ad0", "#e8ecf6", "#c27a45", "#f08ab0", "#4f86e0", "#a8683a", "#7f9ac8", "#e0463f", "#58d8a8", "#ffc23d", "#ff4fd0", "#f2ecff"];
export const metalOf = it => METAL[it.l] ?? METAL[0];
/** How many percent an item adds. Better kinds and later lands count for more, and every upgrade adds a bit. */
export const worth = it => Math.round(([10, 22, 38, 60, 90][it.r] + it.l * 14) * (0.9 + (it.q ?? 0.5) * 0.2) * (1 + (it.u ?? 0) * 0.12));
const WORDS = [["Frostbit", "Snowy", "Peppermint"], ["Mossy", "Bark", "Thorn"], ["Cinder", "Slag", "Ember"], ["Geode", "Prism", "Hollow"], ["Glitched", "Null", "Patched"], ["Salty", "Barnacled", "Tidal"], ["Sugared", "Sticky", "Glazed"], ["Dusty", "Outlaw", "Sunbaked"], ["Haunted", "Hollow", "Grinning"], ["Feathered", "Skybound", "Marble"], ["Rusty", "Riveted", "Clockwork"], ["Blossom", "Petal", "Shogun's"], ["Sunken", "Abyssal", "Pearl"], ["Unread", "Overdue", "Annotated"], ["Stormforged", "Static", "Thunder"], ["Wind-up", "Painted", "Royal"], ["Spored", "Lumen", "Alien"], ["Gilded", "Bullion", "Vault"], ["Neon", "Overclocked", "Bass-boosted"], ["Final", "Final Final", "Actually Final"]], KIND = { axe: "Axe", blade: "Blade", hammer: "Hammer", spear: "Spear", helm: "Helm", armor: "Plate", charm: "Charm" };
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
/** How many rebirths one is worth, by how far you got: one for the first five lands, three for ten, six for fifteen, ten for all of them. */
export const rebirthPay = open => { const k = Math.max(1, Math.floor((Math.min(AREAS.length + 1, open) - 1) / 5)); return k * (k + 1) / 2; };
export const sizeOf = total => Math.min(1.75, 0.92 + Math.log10(Math.max(1, total / 120)) * 0.22);
export const soften = (dmg, def) => Math.max(dmg * 0.12, dmg * dmg / (dmg + def * 1.6));
export const fmt = n => { n = Number(n) || 0; const a = Math.abs(n); return a < 10 && n % 1 ? n.toFixed(1) : a < 1000 ? String(Math.round(n)) : a < 1e6 ? (n / 1e3).toFixed(a < 1e4 ? 2 : a < 1e5 ? 1 : 0) + "K" : a < 1e9 ? (n / 1e6).toFixed(a < 1e7 ? 2 : 1) + "M" : a < 1e12 ? (n / 1e9).toFixed(a < 1e10 ? 2 : 1) + "B" : a < 1e15 ? (n / 1e12).toFixed(a < 1e13 ? 2 : 1) + "T" : (n / 1e15).toFixed(a < 1e16 ? 2 : 1) + "Q"; };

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
// what happens past the edge: hills, or a drop to the sea or the sky
const RISE = [1, 1, 1, 1, 1, -0.42, 0.8, 0.9, 1, -1.5, 0.9, 1, 1.35, 0.9, 1.5, 0.7, -1.3, 1.1, 0.8, -1.6];
export const riseAt = z => { if (z > 0) return 1; const i = Math.min(AREAS.length - 1, Math.floor(-z / STEP)), a = RISE[i], b = RISE[i + 1] ?? a; return b + (a - b) * smooth(end(i) - GAP + 2, end(i) + 7, z); };
export function height(x, z) { const d = edge(x, z), roll = (Math.sin(x * 0.13 + z * 0.09) + Math.sin(z * 0.17 - x * 0.05 + 2)) * 0.22; return roll * smooth(-1, -8, d) + smooth(0.2, 9, d) * riseAt(z) * (4.6 + Math.sin(x * 0.21 + z * 0.33) * 1.5 + Math.sin(z * 0.11) * 1.2) + smooth(0, 1.6, d) * 0.5; }

// ---- where things stand: worked out once, the same for everybody ----
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SCENE = [
  [["tree_pine", 22, 1.1], ["tree_xmas", 3, 1.3], ["gifts", 5, 1.1], ["cane", 9, 0.35], ["lamp", 7, 0.3], ["rocks", 11, 1], ["cottage", 2, 2.4], ["fence", 5, 0]],
  [["tree_oak", 20, 0.7], ["shroom_big", 10, 0.6], ["rocks", 13, 1], ["fence", 4, 0], ["lamp", 3, 0.3]],
  [["rocks_red", 22, 1.1], ["tree_dead", 15, 0.5], ["rocks", 4, 1], ["crystals", 3, 0.9]],
  [["crystals", 25, 0.9], ["rocks", 13, 1], ["shroom_big", 7, 0.6]],
  [["monolith", 21, 0.8], ["crystals", 9, 0.9], ["rocks", 8, 1]],
  [["palm", 13, 0.45], ["coral", 13, 0.7], ["rocks", 9, 1], ["bones", 2, 0.9]],
  [["lolly", 17, 0.3], ["gumdrops", 14, 0.9], ["cane", 9, 0.35], ["gifts", 3, 1.1]],
  [["cactus_tall", 15, 0.6], ["bones", 5, 0.9], ["rocks_red", 12, 1.1], ["fence", 5, 0]],
  [["tomb", 19, 0.7], ["pumpkins", 11, 0.8], ["tree_dead", 11, 0.5], ["lamp", 6, 0.3], ["fence", 5, 0]],
  [["pillar", 15, 0.65], ["cloudpuff", 14, 1], ["crystals", 5, 0.9]],
  [["gears", 12, 1.1], ["pipes", 15, 0.8], ["lamp", 5, 0.3], ["rocks", 5, 1]],
  [["tree_cherry", 14, 0.5], ["lantern", 12, 0.5], ["rocks", 10, 1], ["fence", 4, 0]],
  [["coral", 21, 0.7], ["kelp", 17, 0.5], ["rocks", 9, 1], ["bones", 3, 0.9], ["hoard", 2, 1.1]],
  [["books", 21, 0.8], ["candles", 14, 0.7], ["lamp", 5, 0.3], ["pillar", 4, 0.65]],
  [["spire", 19, 0.9], ["rocks", 14, 1], ["crystals", 5, 0.9], ["tree_dead", 5, 0.5]],
  [["blocks", 19, 1.2], ["lolly", 4, 0.3], ["gifts", 8, 1.1], ["books", 5, 0.8], ["fence", 4, 0]],
  [["alien", 17, 0.5], ["shroom_big", 12, 0.6], ["crystals", 8, 0.9], ["kelp", 5, 0.5]],
  [["pillar", 13, 0.65], ["hoard", 9, 1.1], ["candles", 9, 0.7], ["crystals", 5, 0.9], ["chest", 0, 1]],
  [["sign", 17, 0.35], ["monolith", 13, 0.8], ["pipes", 7, 0.8], ["lamp", 6, 0.3]],
  [["monolith", 9, 0.8], ["pillar", 9, 0.65], ["books", 6, 0.8], ["alien", 5, 0.5], ["crystals", 9, 0.9], ["tree_cherry", 4, 0.5], ["hoard", 2, 1.1]]
];
const WALL = [["tree_pine", "tree_pine", "rocks"], ["tree_oak", "tree_oak", "shroom_big"], ["rocks_red", "tree_dead", "rocks_red"], ["crystals", "rocks", "crystals"], ["monolith", "monolith", "crystals"],
  ["palm", "coral", "rocks"], ["lolly", "gumdrops", "gumdrops"], ["rocks_red", "cactus_tall", "rocks_red"], ["tree_dead", "tree_dead", "tomb"], ["cloudpuff", "cloudpuff", "pillar"], ["pipes", "gears", "rocks"], ["tree_cherry", "tree_cherry", "rocks"], ["kelp", "coral", "rocks"], ["books", "books", "candles"], ["spire", "spire", "rocks"], ["blocks", "blocks", "books"], ["alien", "shroom_big", "alien"], ["pillar", "hoard", "crystals"], ["monolith", "sign", "monolith"], ["crystals", "pillar", "monolith"]];
export const bossAt = i => ({ x: pathX(end(i) + 13) * 0.5, z: end(i) + 13 });
let made = null;
export function layout() {
  if (made) return made; const R = rng(77), spots = [], props = [], solid = [], far = (l, x, z, d) => l.every(o => Math.hypot(o.x - x, o.z - z) > d);
  const put = (k, x, z, h, s, r) => { props.push({ k, x, z, h, s }); if (r) solid.push({ x, z, r: r * s }); };
  for (let i = 0; i < AREAS.length; i++) {
    const kinds = Object.entries(MOBS).filter(([, m]) => m.land === i), b = bossAt(i), here = [];
    // the same kinds stand in loose groups, the easy ones by the way in
    kinds.forEach(([id, m], q) => { let gx = 0, gz = 0; for (let n = 0; n < m.n; n++) for (let t = 0; t < 1200; t++) { const fresh = n % 3 === 0; if ((fresh || t >= 400) && t % 40 === 0) { gx = (R() - 0.5) * 34; gz = start(i) - 7 - (m.loot ? R() * 38 : ((q + R() * 2.2) / 5) * 40); } const x = gx + (R() - 0.5) * 9, z = gz + (R() - 0.5) * 9; if (edge(x, z) > -3 || Math.hypot(x - b.x, z - b.z) < 13 || z > start(i) - 5 || !far(here, x, z, Math.max(1.6, 3.2 - t / 250))) continue; here.push({ x, z }); spots.push({ id: spots.length, m: id, land: i, x, z }); break; } });
    spots.push({ id: spots.length, boss: true, land: i, x: b.x, z: b.z });
    for (const [k, n, r] of SCENE[i]) for (let c = 0; c < (i > 4 ? n * 1.4 : n); c++) for (let t = 0; t < 300; t++) {
      const x = (R() - 0.5) * 54, z = start(i) - 2 - R() * (LEN - 4), d = edge(x, z), big = r > 0.95 || /tree|shroom|cottage|monolith|palm|pillar|spire|sign|alien|kelp|lolly|cactus/.test(k); if (d > (big ? 1.2 : -0.6) || d < (big && R() > 0.3 ? -6 : -20) || Math.abs(x - pathX(z)) < 3 + r || !far(here, x, z, 2.2 + r) || Math.hypot(x - b.x, z - b.z) < 10 + r || !far(props, x, z, 1.6 + r)) continue;
      put(k, x, z, k === "cottage" ? (x > 0 ? 1.3 : -1.3) + R() * 0.5 : k === "lamp" ? 0 : R() * 6.28, (k === "cane" || k === "lamp" ? 1 : 0.85 + R() * 0.4), k === "fence" ? 0.6 : r); break;
    }
    // a wall of the same things just past the edge, so the land feels closed in
    const wall = WALL[i];
    for (let c = 0; c < 64; c++) for (let t = 0; t < 60; t++) { const x = (R() - 0.5) * 76, z = start(i) + 4 - R() * (LEN + 8), d = edge(x, z); if (d < 1.4 || d > 9 || !far(props, x, z, 2.3)) continue; props.push({ k: wall[Math.floor(R() * 3)], x, z, h: R() * 6.28, s: 1 + R() * 0.55 }); break; }
    if (i < AREAS.length - 1) { const z = gateZ(i), x = pathX(z), a = Math.atan2(pathX(z - 1) - pathX(z + 1), 2); props.push({ k: "gate", x, z, h: a, s: 1 }); for (const sd of [-1, 1]) solid.push({ x: x + Math.cos(a) * 4.1 * sd, z: z - Math.sin(a) * 4.1 * sd * -1, r: 0.9 }); }
  }
  const cx = pathX(8); put("tent", cx - 6.5, 11.5, 0.7, 1.15, 1.6); put("fire", cx, 8.5, 0, 1.1, 0.75); put("anvil", cx + 6, 6.5, -0.4, 1, 0.6); put("chest", cx + 5.6, 11.6, -0.6, 1.15, 0.7); for (const [x, z] of [[-9, 4], [9.5, 3], [-4, 15.5], [4, 16]]) put("tree_pine", cx + x, z, x, 1.05, 0.6); put("lamp", cx - 3.4, 1.6, 0, 1, 0.3); put("lamp", cx + 3.6, 1.2, 0, 1, 0.3); put("gifts", cx - 9, 8, 1, 0.9, 1);
  for (let c = 0; c < 26; c++) for (let t = 0; t < 60; t++) { const x = cx + (R() - 0.5) * 50, z = 27 - R() * 30, d = edge(x, z); if (d < 1.6 || d > 11 || !far(props, x, z, 2.3)) continue; props.push({ k: "tree_pine", x, z, h: R() * 6, s: 1 + R() * 0.5 }); break; }
  const near = new Map(); for (const o of solid) for (const c of [Math.floor((o.z - 3) / 8), Math.floor((o.z + 3) / 8)]) { const l = near.get(c) ?? near.set(c, []).get(c); if (!l.includes(o)) l.push(o); }
  return (made = { spots, props, solid, near });
}
export const CAMP_AT = { x: pathX(8), z: 5 }, CHEST = { x: pathX(8) + 5.6, z: 11.6 }, ANVIL = { x: pathX(8) + 6, z: 6.5 };
/** Moves a round body out of rocks, trees and the edge of the world. `open` is how many lands are open. */
export function settle(p, r, open) {
  for (const o of layout().near.get(Math.floor(p.z / 8)) ?? []) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
  for (let n = 0; n < 3; n++) { const d = edge(p.x, p.z) + r; if (d <= 0) break; const e = 0.1, gx = edge(p.x + e, p.z) - edge(p.x - e, p.z), gz = edge(p.x, p.z + e) - edge(p.x, p.z - e), l = Math.hypot(gx, gz) || 1; p.x -= gx / l * d; p.z -= gz / l * d; }
  const lim = open < AREAS.length ? gateZ(open - 1) + 0.7 + r : -Infinity; if (p.z < lim) p.z = lim; return p;
}
