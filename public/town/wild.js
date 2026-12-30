// The wildlings: who they are, where they live, what they're good at, and the sums behind catching and raising them.
// The server and the browser both read this.
import { KIN } from "./planetkin.js";
export const ELS = { leaf: ["Leaf", "#5fc443"], fire: ["Fire", "#ff7a2e"], water: ["Water", "#3f9cf0"], spark: ["Spark", "#ffcf1f"], frost: ["Frost", "#7fd4ff"], stone: ["Stone", "#a08a78"], wind: ["Wind", "#58c8c0"], shade: ["Shade", "#8a5cf0"] };
const STRONG = { leaf: ["water", "stone"], fire: ["leaf", "frost"], water: ["fire", "stone"], spark: ["water", "wind"], frost: ["leaf", "wind"], stone: ["spark", "fire"], wind: ["leaf", "shade"], shade: ["spark", "frost"] };
/** How well one kind does against another. */
export const versus = (a, b) => (!a || !b ? 1 : STRONG[a]?.includes(b) ? 1.5 : STRONG[b]?.includes(a) ? 0.7 : 1);

export const JOBS = { water: ["Waters your crops", "water"], pick: ["Picks what's ripe and plants it again", "leaf"], mine: ["Digs up stone and iron", "g_pick"], wood: ["Gathers wood", "wood"], heat: ["Makes coal", "ember"], herbs: ["Finds herbs", "herb"], gems: ["Finds crystals", "crystal"], hides: ["Brings back hides", "hide"] };
/** What a job brings in an hour, per point somebody has in it. */
export const YIELD = { mine: { stone: 26, iron: 7 }, wood: { wood: 34 }, heat: { coal: 9 }, herbs: { herb: 6 }, gems: { crystal: 2.5 }, hides: { hide: 1.6 } }, WORK_CAP = 10, WORKERS = 4;

/** legs: [model, x, y, front z, back z]; wing: [model, x, y, z]; way: how it gets about. temper: shy runs, calm minds its own business, angry doesn't. */
const W = (name, el, hp, dmg, speed, temper, catchy, color, shiny, more) => ({ name, el, hp, dmg, speed, temper, catchy, color, shiny, ...more });
export const WILDS = {
  sproutle: W("Sproutle", "leaf", 60, 8, 3.6, "calm", 1.5, "#a8e05a", "#ff9ad0", { way: "hop", tall: 0.8, wide: 0.42, jobs: { herbs: 1, pick: 1 }, move: "Leaf storm", say: "Sleeps in flowerbeds. If one follows you home, your garden just got better." }),
  emberkit: W("Emberkit", "fire", 65, 11, 5.4, "calm", 1.1, "#ff8a3a", "#5fb8ff", { legs: ["w_paw", 0.1, 0.24, -0.1, 0.22], tall: 0.8, wide: 0.42, jobs: { heat: 2 }, move: "Hot paws", say: "The tail's really on fire. It doesn't mind." }),
  puddlepup: W("Puddlepup", "water", 70, 9, 5, "calm", 1.2, "#4f9fe8", "#ffb04a", { legs: ["w_paw", 0.11, 0.24, -0.18, 0.2], tall: 0.7, wide: 0.42, jobs: { water: 2 }, move: "Big splash", say: "Shakes itself dry on whoever's closest." }),
  voltoad: W("Voltoad", "spark", 75, 11, 3.8, "calm", 1, "#2fc4b0", "#ff6fae", { way: "leap", tall: 0.7, wide: 0.48, jobs: { gems: 1 }, move: "Static croak", say: "Your hair stands up a second before it croaks." }),
  snowbun: W("Snowbun", "frost", 55, 8, 6.4, "shy", 1, "#cfe6ff", "#ffc9e2", { way: "hop", tall: 0.85, wide: 0.38, jobs: { herbs: 2 }, move: "Snowdrift", say: "All ears. Runs first and thinks later." }),
  pebblor: W("Pebblor", "stone", 120, 10, 2.4, "calm", 0.9, "#c9a27a", "#8fe0a8", { legs: ["w_paw", 0.22, 0.2, -0.16, 0.28], tall: 0.75, wide: 0.55, jobs: { mine: 2 }, move: "Rock roll", say: "People have sat on one for hours without noticing." }),
  mossback: W("Mossback", "leaf", 260, 20, 3.2, "calm", 0.45, "#a87c52", "#e8e2d8", { legs: ["w_mossleg", 0.42, 0.68, -0.5, 0.62], tall: 1.9, wide: 1, big: true, ride: 9, jobs: { wood: 3, pick: 2 }, move: "Stampede", say: "Carries a whole garden on its back. Birds nest in it." }),
  gustling: W("Gustling", "wind", 50, 8, 6, "shy", 1.1, "#8fd8e8", "#ffe07a", { way: "hop", wing: ["w_gustwing", 0.24, 0.42, 0], tall: 0.85, wide: 0.4, jobs: { herbs: 1 }, move: "Whirlwind", say: "Too round to fly far. It has never let that stop it." }),
  glimmoth: W("Glimmoth", "shade", 60, 10, 4.6, "shy", 0.9, "#8a6ae0", "#ffb8e8", { way: "float", wing: ["w_mothwing", 0.1, 0.62, 0.02], tall: 1.1, wide: 0.45, night: true, jobs: { gems: 2 }, move: "Stardust", say: "Only comes out after dark. Follows lanterns." }),
  thornboar: W("Thornboar", "leaf", 140, 17, 6, "angry", 0.7, "#8a5a3c", "#6a7ac8", { legs: ["w_boarleg", 0.19, 0.38, -0.28, 0.34], tall: 1, wide: 0.55, jobs: { hides: 1, wood: 1 }, move: "Thorn charge", say: "Was here first and wants you to know it." }),
  duskfang: W("Duskfang", "shade", 190, 24, 8.4, "angry", 0.4, "#4a3a8a", "#f2f0ff", { legs: ["w_wolfleg", 0.18, 0.72, -0.24, 0.5], tall: 1.5, wide: 0.7, big: true, night: true, ride: 14, jobs: { hides: 3 }, move: "Night howl", say: "Wears the night sky round its neck." }),
  magmole: W("Magmole", "fire", 130, 16, 3.6, "angry", 0.7, "#5a4550", "#c8f0ff", { way: "waddle", tall: 0.65, wide: 0.5, jobs: { mine: 3, heat: 1 }, move: "Eruption", say: "Digs through rock like it's cake." }),
  clampet: W("Clampet", "water", 100, 12, 3, "calm", 1, "#ff6a5a", "#5a8aff", { way: "scuttle", tall: 0.75, wide: 0.55, jobs: { water: 1, mine: 1 }, move: "Double pinch", say: "Changes shells when it's in a new mood." }),
  paddlestar: W("Paddlestar", "water", 90, 10, 3.4, "calm", 1.15, "#e8605a", "#6ab0ff", { way: "scuttle", rig: "starfish", tall: 0.55, wide: 0.55, sea: true, jobs: { water: 2, gems: 1 }, move: "Star spin", say: "Friendly to everybody. Lives in the shallows and goes for long walks inland, looking at things." }),
  // the real ones: they look the way they'd look anywhere
  redfox: W("Red fox", "fire", 80, 13, 7, "shy", 0.9, "#e0703a", "#dfe8f4", { way: "real", rig: "fox", tall: 0.95, wide: 0.45, jobs: { herbs: 1, hides: 1 }, move: "Pounce", say: "Will do a somersault if it likes you. Will also steal your lunch if it likes you." }),
  crow: W("Crow", "shade", 45, 9, 6.4, "shy", 0.9, "#3a3a46", "#f0f0f4", { way: "real", rig: "crow", tall: 0.75, wide: 0.35, jobs: { gems: 1, herbs: 1 }, move: "Shiny things", say: "Remembers your face. Has told the others." }),
  ashwolf: W("Ash wolf", "frost", 210, 25, 8.2, "angry", 0.4, "#6a6e78", "#f4e0c0", { way: "real", rig: "wolf", tall: 1.4, wide: 0.65, night: true, jobs: { hides: 3 }, move: "Pack call", say: "If you hear one, there are four." }),
  elk: W("Elk", "leaf", 280, 24, 8.8, "shy", 0.35, "#b8804a", "#e8e4dc", { way: "real", rig: "elk", tall: 2.7, wide: 0.8, big: true, ride: 13, jobs: { wood: 2, herbs: 2 }, move: "Antler toss", say: "Stands in the mist looking like a painting. Runs like a train." }),
  grizzly: W("Grizzly", "stone", 360, 31, 7.2, "angry", 0.25, "#8a6440", "#d8c8b0", { way: "real", rig: "bear", tall: 2, wide: 1, big: true, ride: 18, jobs: { wood: 3, hides: 2 }, move: "Stand up tall", say: "Not a teddy. Not even slightly." }),
  cloudray: W("Cloudray", "wind", 170, 18, 6.5, "shy", 0.3, "#9fc4ff", "#ffb0a0", { way: "float", wing: ["w_raywing", 0.55, 1.2, -0.05], tall: 1.7, wide: 1.1, big: true, ride: 15, fly: true, sea: true, jobs: { water: 3 }, move: "Thunderhead", say: "Rains when it's sad. Swims through the sky the rest of the time." }),
  bramblecub: W("Bramblecub", "leaf", 90, 12, 4.6, "calm", 1, "#a8683f", "#f0e0c8", { legs: ["w_paw", 0.13, 0.24, -0.12, 0.22], tall: 0.95, wide: 0.48, jobs: { pick: 1, herbs: 1 }, move: "Berry barrage", say: "Grows its own snacks. Won't share, but doesn't notice if you take one." }),
  finnick: W("Finnick", "water", 80, 11, 4.2, "shy", 0.9, "#8fb8d8", "#ffb8d0", { way: "waddle", tall: 1, wide: 0.5, jobs: { water: 1, gems: 1 }, move: "Ice breaker", say: "The horn's for poking holes in the ice, and now and then for poking you." }),
  fizzbee: W("Fizzbee", "spark", 60, 11, 5.6, "calm", 0.95, "#ffc93a", "#7ae0c0", { way: "float", wing: ["w_beewing", 0.1, 0.76, 0.06], tall: 1, wide: 0.45, jobs: { pick: 2 }, move: "Buzz bolt", say: "The hum is really about two hundred volts." }),
  quillow: W("Quillow", "stone", 95, 14, 4, "shy", 0.85, "#8a7a9a", "#ffb060", { legs: ["w_paw", 0.13, 0.2, -0.12, 0.2], tall: 0.7, wide: 0.45, jobs: { mine: 1, gems: 1 }, move: "Quill storm", say: "Sheds a crystal every spring. Pet it from the front." }),
  hootle: W("Hootle", "wind", 75, 12, 5.4, "shy", 0.85, "#7fc4b8", "#c89af0", { way: "hop", wing: ["w_owlwing", 0.24, 0.42, 0.02], tall: 1, wide: 0.42, night: true, jobs: { herbs: 2 }, move: "Silent dive", say: "Knows what you did. Hasn't told anybody yet." }),
  lanternix: W("Lanternix", "shade", 85, 14, 6, "shy", 0.7, "#3a3060", "#f4e8ff", { legs: ["w_paw", 0.09, 0.24, -0.1, 0.24], tall: 1.1, wide: 0.4, jobs: { heat: 1, gems: 1 }, move: "Lights out", say: "Walks people home through the grove at night, and leaves before they can say thanks." }),
  frostmane: W("Frostmane", "frost", 280, 26, 7.6, "angry", 0.32, "#b8d4f0", "#ffd0a8", { legs: ["w_manepaw", 0.24, 0.72, -0.18, 0.56], tall: 1.9, wide: 0.9, big: true, ride: 16, jobs: { hides: 2, wood: 2 }, move: "Whiteout", say: "The snow doesn't melt on it. It isn't sure why you'd ask." }),
  emberdrake: W("Emberdrake", "fire", 360, 32, 6.5, "angry", 0.14, "#e0452e", "#3f7ae8", { legs: ["w_drakeleg", 0.28, 0.76, -0.12, 0.6], wing: ["w_drakewing", 0.24, 1.24, 0.05], tall: 2.4, wide: 1, big: true, ride: 22, fly: true, rare: true, jobs: { heat: 4 }, move: "Dragonfire", say: "There's only one. It has been asleep under Ember Isle for longer than the island's been called that." }),
  solstag: W("Solstag", "spark", 320, 30, 9, "calm", 0.15, "#f0a83a", "#c8d8ff", { legs: ["w_stagleg", 0.18, 1.02, -0.26, 0.5], tall: 2.6, wide: 0.8, big: true, ride: 15, rare: true, jobs: { gems: 3, pick: 3 }, move: "Sunrise", say: "There's one on the island at a time. If you see it, don't blink." })
};
/** And the ones from other planets. home: which one. */
for (const [k, home, name, el, hp, dmg, speed, temper, catchy, color, shiny, tall, wide, jobs, move, say, fly, big, ride] of KIN) WILDS[k] = W(name, el, hp, dmg, speed, temper, catchy, color, shiny, { way: "real", rig: k, tall, wide, jobs, move, say, home, ...(fly ? { up: 1 } : {}), ...(big ? { big: true } : {}), ...(ride ? { ride } : {}) });
export const mobId = k => `w_${k}`, isWild = k => k?.startsWith?.("w_") && Object.hasOwn(WILDS, k.slice(2)), kindOf = k => k.slice(2);

/** Where they live: [kind, how many, x, z, how far they roam, levels from, to, height or null]. */
export const HOMES = [
  ["sproutle", 5, 60, 110, 34, 1, 4], ["sproutle", 4, -150, 90, 32, 1, 5], ["puddlepup", 4, 40, 215, 24, 1, 5], ["puddlepup", 3, 160, 205, 22, 2, 6], ["gustling", 4, -120, 210, 34, 1, 5], ["thornboar", 3, -90, 60, 26, 3, 7],
  ["snowbun", 5, -160, -215, 32, 3, 8], ["snowbun", 3, -40, -215, 26, 4, 9], ["voltoad", 4, 215, -180, 28, 4, 9], ["glimmoth", 4, 262, -240, 34, 5, 10], ["glimmoth", 3, -235, -90, 30, 4, 9], ["gustling", 3, -205, -60, 30, 3, 8],
  ["pebblor", 4, 290, 200, 30, 4, 9], ["thornboar", 3, 340, 250, 26, 6, 11], ["pebblor", 3, -350, 110, 26, 5, 10], ["mossback", 2, -300, 40, 34, 9, 14], ["mossback", 2, 130, -120, 34, 8, 13], ["duskfang", 2, 90, -170, 36, 10, 16], ["duskfang", 2, -300, 170, 36, 11, 17],
  ["clampet", 4, -60, 356, 26, 2, 6], ["clampet", 4, 70, 640, 24, 6, 12], ["emberkit", 4, 560, -470, 34, 7, 13], ["magmole", 4, 620, -520, 34, 10, 16], ["emberkit", 3, 330, 175, 24, 4, 8], ["snowbun", 4, -440, -600, 36, 8, 14], ["mossback", 2, -650, -170, 34, 13, 19],
  ["bramblecub", 4, -40, 80, 30, 2, 6], ["bramblecub", 3, -640, -190, 32, 10, 15], ["finnick", 4, -430, -610, 34, 8, 14], ["fizzbee", 4, -210, 130, 34, 3, 8], ["fizzbee", 3, -270, -70, 30, 5, 10], ["quillow", 3, 320, 225, 30, 5, 10], ["quillow", 3, -370, 80, 28, 6, 11], ["hootle", 4, -260, -95, 34, 5, 11], ["hootle", 3, 120, 150, 30, 4, 9], ["lanternix", 3, 230, -220, 32, 8, 14], ["frostmane", 2, -470, -590, 38, 16, 23], ["emberdrake", 1, 580, -500, 40, 26, 32],
  ["voltoad", 4, -620, -120, 34, 9, 15], ["cloudray", 3, 8, -598, 40, 15, 22], ["cloudray", 3, 668, 548, 42, 14, 20], ["cloudray", 2, 138, 738, 40, 13, 19], ["thornboar", 3, 560, 500, 28, 11, 16], ["solstag", 1, -36, -225, 40, 20, 25],
  ["paddlestar", 5, -62, 398, 40, 1, 6], ["paddlestar", 4, 96, 214, 34, 1, 5], ["paddlestar", 4, 420, 20, 40, 4, 10], ["paddlestar", 4, 90, 700, 40, 6, 12], ["paddlestar", 3, -580, 262, 36, 8, 14],
  ["redfox", 3, -70, 96, 36, 3, 9], ["redfox", 3, -330, 20, 34, 6, 12], ["crow", 5, 246, -200, 44, 2, 9], ["crow", 4, -210, 176, 40, 2, 8], ["ashwolf", 3, -420, -560, 44, 14, 21], ["ashwolf", 3, -120, -250, 40, 12, 18], ["elk", 3, -180, -160, 46, 12, 18], ["elk", 2, -620, -160, 44, 15, 21], ["grizzly", 2, -330, 70, 40, 17, 23], ["grizzly", 1, -680, -200, 40, 20, 26]
];
export const TOP = 40, TEAM = 5, BOX = 80, REST_MS = 90_000;
/** xp to get from one level to the next. */
export const needAt = l => Math.round(18 + l * 14 + l * l * 0.9);
export function levelUp(q, xp) { let up = 0; q.x = (q.x ?? 0) + xp; while (q.lv < TOP && q.x >= needAt(q.lv)) { q.x -= needAt(q.lv); q.lv++; up++; } if (q.lv >= TOP) q.x = 0; return up; }
export const hpOf = (k, lv) => Math.round(WILDS[k].hp * (1 + (lv - 1) * 0.11)), hitOf = (k, lv) => WILDS[k].dmg * (1 + (lv - 1) * 0.085);

/** What makes one different from the next. Everybody has one or two of these, or none. */
export const TRAITS = {
  strong: ["Strong", "Hits 15% harder", "#ff6a4a"], tough: ["Tough", "15% more health", "#ff4d8a"], quick: ["Quick", "Hits more often, and goes first in a duel", "#25b8e8"], busy: ["Hard worker", "Gets 40% more done at home", "#e08a1e"], lucky: ["Lucky", "Lands a huge hit now and then", "#3fae4a"],
  brave: ["Brave", "Hits 30% harder when it's nearly down", "#d8442e"], clever: ["Clever", "Learns 30% faster", "#7a5cf0"], steady: ["Steady", "Takes 12% less damage", "#7a8a9a"], hardy: ["Hardy", "Rests for half as long", "#c86ad8"], golden: ["One of a kind", "Better at everything", "#e0a800"]
};
const COMMON = Object.keys(TRAITS).filter(k => k !== "golden");
/** The traits one starts out with. sure: at least one. from: what its parents had. */
export function rollTraits(rand = Math.random, sure = false, from = []) { const out = []; for (const t of new Set(from)) if (out.length < 3 && rand() < 0.6) out.push(t); const n = from.length ? (rand() < 0.35 ? 1 : 0) : rand() < 0.14 ? 2 : sure || rand() < 0.5 ? 1 : 0; for (let i = 0; i < n && out.length < 3; i++) { const t = rand() < 0.02 ? "golden" : COMMON[Math.min(COMMON.length - 1, Math.floor(rand() * COMMON.length))]; if (!out.includes(t)) out.push(t); } if (sure && !out.length) out.push(COMMON[Math.floor(rand() * COMMON.length) % COMMON.length]); return out; }
export const has = (q, t) => Boolean(q.t?.includes(t));
/** One of yours, with everything counted: its traits, its color, and whether it used to be an alpha. */
const starry = q => 1 + (q.u ?? 0) * 0.05;
export const fullOf = q => Math.round(hpOf(q.k, q.lv) * (has(q, "tough") ? 1.15 : 1) * (has(q, "golden") ? 1.12 : 1) * (q.a ? 1.2 : 1) * starry(q)), blowOf = q => hitOf(q.k, q.lv) * (has(q, "strong") ? 1.15 : 1) * (has(q, "golden") ? 1.12 : 1) * (q.a ? 1.1 : 1) * (q.s ? 1.1 : 1) * starry(q), workOf = q => (0.7 + q.lv * 0.03) * starry(q) * (has(q, "busy") ? 1.4 : 1) * (has(q, "golden") ? 1.15 : 1), powerOf = q => Math.round(fullOf(q) * 0.5 + blowOf(q) * 6);

// ---------- how rare they are, and what each one does for you out in the world ----------
export const RARITY = { common: ["Common", "#8a96a8"], uncommon: ["Uncommon", "#2fae5a"], rare: ["Rare", "#2f8af0"], epic: ["Epic", "#a24df0"], legendary: ["Legendary", "#f0960a"] };
const RARE = { common: "sproutle puddlepup gustling bramblecub clampet paddlestar crow", uncommon: "emberkit voltoad snowbun pebblor thornboar fizzbee redfox", rare: "glimmoth finnick quillow hootle lanternix magmole", epic: "mossback elk ashwolf grizzly duskfang frostmane cloudray", legendary: "solstag emberdrake" };
for (const [r, L] of Object.entries(RARE)) for (const k of L.split(" ")) WILDS[k].rarity = r;
for (const [k, , , , , , , , , , , , , , , , , big, ride] of KIN) WILDS[k].rarity = ride >= 18 ? "legendary" : big ? "epic" : WILDS[k].catchy < 0.8 ? "rare" : "uncommon";
const pc = (n, top = 999) => q => `${Math.min(top, Math.round(n * powered(q)))}%`;
/** The skill each kind has, which works while it's out with you or you're riding it. n(q): the number to show. */
export const GIFTS = {
  sproutle: ["Green thumb", "crops", "% chance of twice the harvest", pc(40)], emberkit: ["Warm belly", "full", "% slower to get hungry, and it glows in the dark", pc(25, 60)], puddlepup: ["Treasure nose", "nose", " meters away, it can smell buried treasure and shows you the spot", q => String(Math.round(120 * powered(q)))],
  voltoad: ["Static shield", "shield", " shield every few seconds, up to half", q => String(Math.round(2 * powered(q)))], snowbun: ["Spring step", "jump", "% higher jumps", pc(10)], pebblor: ["Rock reader", "stone", "% chance of double from rocks and ore", pc(35)],
  mossback: ["Lumber friend", "wood", "% chance of double from trees", pc(50)], gustling: ["Tailwind", "glide", "% slower fall under your glider", pc(16, 60)], glimmoth: ["Chest sense", "chests", " meters away, it points out chests you haven't opened", q => String(Math.round(70 * powered(q)))],
  thornboar: ["Thick hide", "hide", "% less damage to you", pc(8)], duskfang: ["Pack hunter", "hunt", "% harder hits from you, double that after dark", pc(9)], magmole: ["Digger", "dig", "% more from buried treasure, and you dig it up in one go", pc(50)],
  redfox: ["Light feet", "run", "% faster on your feet", pc(6)], crow: ["Collector", "gems", "% chance of a crystal when you mine or dig deep", pc(6)], ashwolf: ["Pack hunter", "hunt", "% harder hits from you, double that after dark", pc(10)], elk: ["Long stride", "jump", "% higher jumps", pc(14)], grizzly: ["Thick hide", "hide", "% less damage to you", pc(11)],
  paddlestar: ["Good company", "star", " health every few seconds, for you and anybody near you", q => String(Math.round(2 * powered(q)))],
  clampet: ["Beachcomber", "fish", "% less waiting for a bite", pc(22, 60)], cloudray: ["Head in the clouds", "glide", "% slower fall under your glider", pc(28, 60)], solstag: ["Morning light", "sun", " health every few seconds, for you and anybody near you", q => String(Math.round(3 * powered(q)))],
  bramblecub: ["Berry picker", "berries", "% chance of twice the berries", pc(60)], finnick: ["Strong swimmer", "swim", "% faster in the water", pc(25)], fizzbee: ["Quick wings", "run", "% faster on your feet", pc(6)], quillow: ["Crystal sense", "gems", "% chance of a crystal when you mine or dig deep", pc(7)],
  hootle: ["Lookout", "watch", " meters away, it spots nests, alphas and rare colors", q => String(Math.round(130 * powered(q)))], lanternix: ["Lantern light", "light", " meters of light around you, underground and at night", q => String(Math.round(14 * powered(q)))], frostmane: ["Cold stare", "cold", "% chance that whatever hits you freezes up", pc(20)], emberdrake: ["Inner fire", "fire", "% harder hits from you, and it lights the way", pc(16)]
};
/** The ones from other planets are good at what the ones like them are good at, and the big ones are better at the bigger things. */
const LIKE_ = { leaf: ["bramblecub", "mossback"], fire: ["emberkit", "magmole"], water: ["finnick", "clampet"], spark: ["fizzbee", "solstag"], frost: ["snowbun", "elk"], stone: ["pebblor", "thornboar"], wind: ["gustling", "redfox"], shade: ["lanternix", "duskfang"] };
for (const q of KIN) GIFTS[q[0]] = GIFTS[LIKE_[q[3]][q[17] ? 1 : 0]];
/** How strong its skill is: 1 to begin with, twice that at five stars. */
export const powered = q => 1 + (q.u ?? 0) * 0.2;
export const giftText = q => { const [, , t, n] = GIFTS[q.k], v = n(q); return t.startsWith("%") ? v + t.slice(1) : v + t; };
export const STARS = 5;
/** What the next star costs, unless you give it a spare of the same kind. */
export function starCost(q) { const r = Object.keys(RARITY).indexOf(WILDS[q.k].rarity) + 1, n = (q.u ?? 0) + 1; return { credits: 30 * r * n, crystal: 2 * n + r, gold: Math.ceil(r * n / 2) }; }

// ---------- treasure in the ground ----------
export const SPOTS = 16, SPOT_MS = 4 * 60_000, SPOT_DIGS = 3;
export const LOOT = [["Old chest", 1, "#c98a4e"], ["Silver chest", 2, "#c8d4e4"], ["Golden chest", 4, "#ffcf33"]];

// ---------- eggs ----------
export const EGGS = 3, PAIR_MS = 20 * 60_000, NEST_MS = 25 * 60_000;
/** How far you have to walk with one before it hatches, in meters. */
export const walkFor = k => Math.min(1800, 300 + WILDS[k].hp * 4);
/** Nests out in the wild: [whose, x, z]. */
export const NESTS = [["sproutle", 57.3, 107], ["sproutle", -130.3, 95.7], ["puddlepup", 35.5, 231], ["puddlepup", 164.7, 223.2], ["gustling", -105.7, 215.6], ["thornboar", -78.7, 71.6], ["snowbun", -151, -209], ["voltoad", 222.8, -173.2], ["glimmoth", 268.3, -235.6], ["hootle", -231.2, -79.7], ["fizzbee", -195.9, -55.3], ["quillow", 302.4, 228.9], ["thornboar", 349, 256], ["pebblor", -334.7, 99.3], ["mossback", -299.5, 54.7], ["bramblecub", 146.9, -130], ["duskfang", -294.2, 181.4], ["emberkit", 556.1, -479.3], ["emberkit", 358.4, 176.6], ["finnick", -431, -594], ["mossback", -640, -162.8], ["voltoad", -611, -114], ["cloudray", 69, -644], ["cloudray", 588.8, 525.3]];

// ---------- alphas ----------
/** The big ones. One of each, always in the same place: [kind, level, x, z]. */
export const ALPHAS = [["thornboar", 14, -84, 64], ["voltoad", 17, 224, -190], ["mossback", 20, -300, 50], ["clampet", 21, 60, 660], ["pebblor", 23, 304, 212], ["duskfang", 26, 90, -170], ["magmole", 28, 590, -508], ["frostmane", 31, -450, -585], ["cloudray", 34, 672, 520]];
export const ALPHA = { hp: 4, dmg: 1.45, size: 1.8, back: 15 * 60_000 };

// ---------- rangers and duels ----------
/** People with a team of their own. ring: where you fight. team: [kind, level, trait]. */
export const RANGERS = {
  tully: { name: "Tully", ring: [-21.4, 60.8], pay: 60, team: [["sproutle", 4], ["puddlepup", 5], ["gustling", 5]] },
  brook: { name: "Brook", ring: [71.9, 151.9], pay: 90, team: [["puddlepup", 9], ["clampet", 9], ["puddlepup", 11, "steady"]] },
  sorrel: { name: "Sorrel", ring: [-202.2, 153.6], pay: 110, team: [["bramblecub", 13], ["fizzbee", 13], ["thornboar", 15, "strong"]] },
  eira: { name: "Eira", ring: [-125.8, -206.1], pay: 140, team: [["snowbun", 17, "quick"], ["finnick", 17], ["snowbun", 18], ["frostmane", 19]] },
  vesper: { name: "Vesper", ring: [226.5, -200.2], pay: 180, team: [["glimmoth", 21, "lucky"], ["lanternix", 22], ["hootle", 22, "quick"], ["duskfang", 24]] },
  flint_: { name: "Old Flint", ring: [311.7, 228], pay: 210, team: [["quillow", 26, "steady"], ["pebblor", 27, "tough"], ["magmole", 28], ["pebblor", 29, "steady"]] },
  blaise: { name: "Blaise", ring: [491, -565], pay: 260, team: [["emberkit", 31, "quick"], ["magmole", 32, "tough"], ["emberkit", 33, "lucky"], ["emberdrake", 34]] },
  sable_: { name: "Sable", ring: [72.9, -631.8], pay: 400, team: [["frostmane", 38, "strong"], ["cloudray", 38, "steady"], ["solstag", 39, "lucky"], ["duskfang", 39, "brave"], ["emberdrake", 40, "golden"]] }
};
export const AGAIN_MS = 20 * 3600_000, TURN_MS = 25_000, BIG_COST = 2, FULL = 4;

export const BUBBLES = { bubble: ["Friend bubble", 1, "#ff8fc4"], bubble2: ["Strong bubble", 1.9, "#6fb8ff"], bubble3: ["Golden bubble", 3.6, "#ffcf33"] };
/** The odds of a bubble holding: better when it's worn down, dazed, or not much of a level. */
export function chance(k, lv, hp, kind, dazed = false, alpha = false) { const q = WILDS[k], low = 1 - Math.max(0, Math.min(1, hp / (hpOf(k, lv) * (alpha ? ALPHA.hp : 1)))); return Math.max(0.02, Math.min(0.97, (0.12 + low * 0.55) * (alpha ? 0.5 : 1) * q.catchy * (BUBBLES[kind]?.[1] ?? 1) * (dazed ? 1.5 : 1) * (1.12 - Math.min(0.5, lv * 0.014)))); }
/** What everybody you've left at home has brought in since you last looked. */
export function brought(list, ms) { const h = Math.min(WORK_CAP, Math.max(0, ms) / 3600_000), out = {}; for (const q of list) for (const [j, n] of Object.entries(WILDS[q.k].jobs)) for (const [m, per] of Object.entries(YIELD[j] ?? {})) out[m] = (out[m] ?? 0) + per * n * workOf(q) * h; return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Math.floor(v)]).filter(q => q[1] > 0)); }
export const jobOf = (list, j) => list.reduce((n, q) => n + (WILDS[q.k].jobs[j] ?? 0) * workOf(q), 0);
