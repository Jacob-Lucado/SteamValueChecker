// Things to do together: the storm run, races, levels, daily goals, courier jobs, island events and furniture. Shared by the server and the browser.
import { I, height, rng } from "./land.js";
const { hypot, min, max, floor, round, PI, cos, sin } = Math;

// ---------- the storm run: everybody lands with a pickaxe, the storm closes in, one is left standing ----------
export const RUN = { seats: 16, lobby: 15_000, drop: 20_000 };
/** Seconds to wait, seconds to close, how wide it ends up, and what it does to you each second. */
export const PHASES = [[40, 40, 290, 1], [30, 32, 150, 2], [24, 26, 72, 4], [18, 20, 28, 7], [10, 22, 0, 10]];
/** Where the storm's edge is right now. storm: { at, c: [[x, z], ...] } */
export function stormAt(s, now) {
  let t = (now - s.at) / 1000, r = 620, [x, z] = s.c[0]; if (t < 0) return { x, z, r, left: -t, closing: false, dmg: 1, next: { x: s.c[1][0], z: s.c[1][1], r: PHASES[0][2] }, n: 0 };
  for (let i = 0; i < PHASES.length; i++) { const [wait, close, to, dmg] = PHASES[i], [nx, nz] = s.c[i + 1], next = { x: nx, z: nz, r: to }; if (t < wait) return { x, z, r, left: wait - t, closing: false, dmg: max(1, PHASES[i - 1]?.[3] ?? 1), next, n: i }; t -= wait; if (t < close) { const k = t / close; return { x: x + (nx - x) * k, z: z + (nz - z) * k, r: r + (to - r) * k, left: close - t, closing: true, dmg, next, n: i }; } t -= close; x = nx; z = nz; r = to; }
  return { x, z, r: 0, left: 0, closing: true, dmg: 14, next: { x, z, r: 0 }, n: PHASES.length };
}
export const BOTS = ["Sir Naps", "Waffles", "Doc Pickle", "Bram", "Tilly", "Mister Mango", "Zuzu", "Crumbs", "Old Pete", "Pogo", "Marzipan", "Gus", "Lady Fern", "Bandit", "Noodle", "Clover", "Hux", "Peaches", "Turnip", "Dottie"];
/** What can lie on the ground in a storm run: [thing, how likely]. */
export const LOOT = [["blaster", 9], ["scatter", 8], ["bow", 6], ["longshot", 4], ["sword", 5], ["boomer", 1.6], ["sidekick", 7], ["pepper", 5], ["stinger", 5], ["thumper", 2], ["buzzer", 7], ["marksman", 4], ["gatling", 1.6], ["arccoil", 2], ["fangs", 3], ["hammer", 3], ["moonblade", 2], ["crossbow", 3], ["medkit", 2], ["bigshield", 2.4], ["rocket", 4], ["bandage", 9], ["potion", 8], ["bomb", 5], ["wood", 7], ["stone", 6], ["iron", 4]];

// ---------- races ----------
const line = p => p.reduce((n, q, i) => n + (i ? hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1], (q[2] ?? 0) - (p[i - 1][2] ?? 0)) : 0), 0);
export const RACES = {
  loop: { name: "The Big Loop", ride: "buggy", icon: "wheel", info: "Plaza, city, mesa and back along the south road.", wide: 11, pace: 20, p: [[70, 3.5], [116, 1], [157, 14], [200, 18], [239, 64], [243, 133], [267, 182], [293, 218], [254, 245], [208, 258], [113, 268], [66, 275], [29, 253], [-10, 172], [-11, 143], [-10, 104], [-2, 86]] },
  coast: { name: "Salt Run", ride: "boat", icon: "anchor", info: "Out of the harbor and round the south coast to the boardwalk.", wide: 14, pace: 15.5, p: [[436, 10], [430, 90], [462, 205], [452, 322], [350, 400], [214, 396], [124, 402], [42, 424], [-50, 440]] },
  rings: { name: "Cloud Hoops", ride: "gyro", icon: "up", info: "Ten hoops in the sky, over the grove and round the peak.", wide: 9, pace: 21, p: [[62, -78, 40], [100, -112, 62], [168, -160, 80], [232, -206, 70], [168, -262, 98], [66, -296, 128], [-36, -300, 150], [-120, -240, 118], [-176, -160, 92], [-134, -76, 78], [-62, -36, 48]] },
  peak: { name: "Whitecap Dash", ride: null, icon: "peak", info: "On foot from the summit to the plaza. Slide, glide, whatever works.", wide: 11, pace: 9, p: [[-36, -250], [-58, -204], [-78, -156], [-72, -104], [-42, -66], [-12, -36]] },
  speedway: { name: "Thunder Laps", ride: "buggy", icon: "car", info: "Two laps of the speedway. Hold C to slide through the corners.", wide: 11, pace: 23, p: [[628, 20.4], ...[0, 1].flatMap(() => [[667, 18], [706, 32], [724, 69], [704, 104], [663, 99], [657, 128], [656, 166], [617, 173], [586, 146], [571, 107], [573, 66], [588, 40], [645, 17.8]])] },
  ladder: { name: "Sky Ladder", ride: null, icon: "up", info: "From Cloudbreak to the highest rock. Use the warm air and the clouds.", wide: 9, pace: 5.4, p: [[-552, 512], [-528, 484, 90], [-592, 522, 104], [-562, 462, 116], [-610, 484, 126], [-600, 568, 144], [-654, 570, 156], [-630, 602, 170]] },
  tour: { name: "The Grand Tour", ride: "gyro", icon: "star", info: "Every island there is, from the air. Take a snack.", wide: 13, pace: 24, p: [[62, -78, 50], [105, -560, 80], [430, -560, 90], [575, -480, 120], [600, -200, 70], [645, 60, 60], [575, 440, 60], [330, 590, 50], [90, 635, 50], [-250, 590, 60], [-500, 420, 60], [-640, 150, 60], [-640, -130, 80], [-560, -400, 60], [-455, -560, 60], [-200, -420, 130], [0, -60, 60]] }
};
for (const r of Object.values(RACES)) { r.long = line(r.p); r.medal = [r.long / r.pace, r.long / r.pace * 1.25, r.long / r.pace * 1.7].map(t => round(t)); }
export const gateY = (r, i) => (r.ride === "gyro" ? r.p[i][2] : r.ride === "boat" ? 0 : height(r.p[i][0], r.p[i][1]));
export const clock = ms => `${floor(ms / 60000)}:${(ms % 60000 / 1000).toFixed(2).padStart(5, "0")}`;

// ---------- levels: everything you do counts, and every level hands you something ----------
export const XP = { chat: 1, placed: 1, dug: 1, trees: 4, rocks: 4, ore: 6, pieces: 1, mobs: 9, guardian: 150, chests: 14, stars: 6, critters: 6, fish: 9, fishrare: 25, planted: 3, harvested: 9, waterhelp: 4, crafted: 8, snowhit: 3, wins: 25, visits: 4 };
export const TOP = 50, need = l => 100 + 30 * l; // from level l to the next
export function levelOf(xp) { let l = 1, left = xp; while (l < TOP && left >= need(l)) { left -= need(l); l++; } return { l, have: left, need: l >= TOP ? 0 : need(l) }; }
/** What each level gives. c: credits, m: materials, own: something to wear, i: supplies. */
export const REWARDS = { 2: { c: 50 }, 3: { own: "trail_sparkle" }, 4: { m: { iron: 20, crystal: 5 } }, 5: { own: "glider_kite" }, 6: { c: 75 }, 7: { i: { potion: 3, bomb: 4 } }, 8: { own: "back_satchel" }, 9: { m: { gold: 4 } }, 10: { own: "glider_bat" }, 11: { c: 100 }, 12: { own: "trail_hearts" }, 13: { m: { crystal: 15, gold: 3 } }, 14: { c: 100 }, 15: { own: "back_turtle" }, 16: { i: { potion: 4, bandage: 8 } }, 17: { c: 125 }, 18: { own: "trail_leaves" }, 19: { m: { gold: 8 } }, 20: { own: "glider_umbrella" }, 21: { c: 125 }, 22: { m: { iron: 60 } }, 23: { own: "trail_bubbles" }, 24: { c: 150 }, 25: { own: "suit_nimbus" }, 26: { m: { crystal: 25 } }, 27: { c: 150 }, 28: { own: "back_crystals" }, 29: { m: { gold: 12 } }, 30: { own: "glider_manta" }, 31: { c: 175 }, 32: { own: "trail_music" }, 33: { m: { iron: 80, crystal: 20 } }, 34: { c: 175 }, 35: { own: "back_rotor" }, 36: { i: { bomb: 10, potion: 6 } }, 37: { c: 200 }, 38: { own: "trail_fire" }, 39: { m: { gold: 18 } }, 40: { own: "glider_dragon" }, 41: { c: 225 }, 42: { m: { crystal: 40 } }, 43: { c: 225 }, 44: { own: "trail_rainbow" }, 45: { own: "back_phoenix" }, 46: { c: 300 }, 47: { m: { gold: 30 } }, 48: { c: 400 }, 49: { m: { gold: 40, crystal: 40 } }, 50: { own: "suit_aurum" } };
const RANKS = [[1, "Newcomer"], [5, "Wanderer"], [10, "Explorer"], [15, "Trailblazer"], [20, "Adventurer"], [25, "Storm Chaser"], [30, "Island Ace"], [35, "Pathfinder"], [40, "Champion"], [45, "Legend"], [50, "Keeper of the Island"]];
export const rankOf = l => RANKS.filter(r => r[0] <= l).at(-1)[1];

// ---------- three goals a day ----------
const GOALS = [["trees", "Chop down 6 trees", 6], ["ore", "Mine 5 ore veins", 5], ["mobs", "Beat 8 monsters", 8], ["chests", "Open 4 chests", 4], ["fish", "Catch 4 fish", 4], ["stars", "Pick up 8 stardust", 8], ["critters", "Net 4 critters", 4], ["dug", "Dig 25 holes", 25], ["pieces", "Put up 15 fort pieces", 15], ["races", "Finish 2 races", 2], ["runs", "Play a storm run", 1], ["couriers", "Make 2 deliveries", 2], ["harvested", "Harvest 4 crops", 4], ["events", "Join an island event", 1], ["crafted", "Craft 3 things", 3]];
export const goalsFor = day => { const r = rng([...day].reduce((n, c) => (n * 31 + c.charCodeAt(0)) | 0, 7)), L = [...GOALS]; return Array.from({ length: 3 }, () => { const [stat, title, goal] = L.splice(floor(r() * L.length), 1)[0]; return { id: stat, stat, title, goal }; }); };
export const GOAL_XP = 180, GOAL_PAY = 40;

// ---------- courier jobs ----------
export const STOPS = [["the Town Hall", 0, 45], ["the Daily Bean", -36, 34], ["Threads & Hats", -39, 10], ["the Neon Heights diner", 222, 58], ["the city arcade", 187, 26], ["Golden Acres", -210, 150], ["the tea house", -270, -74], ["Frostbite Lodge", -138, -186], ["the mushroom house", 230, -208], ["Captain Rowan's lake", 38, 198], ["the boardwalk", -60, 334], ["the Rusty Mesa saloon", 316, 230], ["the harbor warehouse", 372, -12], ["the lighthouse", -308, 330], ["the speedway garage", 640, 33], ["the Salty Barrel", 562, 491]];
export const jobPay = d => round(8 + d / 14), jobTime = d => round(25 + d / 7.5);

// ---------- things that happen to the whole island ----------
export const HIDE_MS = 200_000, HIDERS = 8;
/** What islanders pretend to be, and the ones who play. */
export const DISGUISES = ["fridge", "toilet", "vending", "cabinet", "sofa", "plantpot", "barrel", "crate", "hedge", "lamp", "bathtub", "jukebox", "armchair", "kitchen"], PRETENDERS = ["Pip", "Moss", "Biscuit", "Juno", "Otto", "Clover", "Fig", "Bramble", "Noodle", "Waffles", "Dot", "Bean"];
export const EVENTS = { meteor: ["Meteor shower", "Falling stars are full of crystal. Go break them open."], drop: ["Supply balloon", "First one to the crate gets the best of it."], king: ["King Goob is up", "He's huge, he's angry and he's worth the trouble."], hide: ["Hide and seek", "Islanders are pretending to be furniture. Look for the ones that wobble, and tag them."], rush: ["Golden hour", "Everything you do counts double for five minutes."] };
export const ROCK_HP = 5, ROCK_MS = 5 * 60_000, FALL_MS = 3200, BALLOON_MS = 26_000, RUSH_MS = 5 * 60_000;

// ---------- furniture for your homestead ----------
/** [name, price, color, group] */
export const DECOR = { sofa: ["Sofa", 30, "#4d7bd8", "Seats"], armchair: ["Armchair", 22, "#e8813c", "Seats"], chair: ["Chair", 8, "#d3a066", "Seats"], stool: ["Bar stool", 8, "#e8413c", "Seats"], bench: ["Park bench", 14, null, "Seats"], gamechair: ["Gaming chair", 45, "#8a5cf0", "Seats"], bed: ["Bed", 40, "#4d9a6a", "Home"], dining: ["Table", 18, "#d3a066", "Home"], desk: ["Desk and screen", 60, null, "Home"], shelf_books: ["Bookshelf", 25, null, "Home"], kitchen: ["Kitchen", 55, "#7fc4b8", "Home"], tv: ["TV", 60, null, "Home"], cinema: ["Movie screen", 220, null, "Home"], fridge: ["Fridge", 35, "#f2f4f8", "Home"], bathtub: ["Bathtub", 45, null, "Home"], toilet: ["Toilet", 20, null, "Home"], rug: ["Rug", 15, "#e8a45a", "Home"], floorlamp: ["Floor lamp", 14, null, "Lights"], lantern: ["Stone lantern", 14, null, "Lights"], torchpost: ["Torch", 6, null, "Lights"], lamp: ["Street lamp", 20, null, "Lights"], lampneon: ["Neon lamp", 35, null, "Lights"], campfire: ["Campfire", 12, null, "Lights"], glowshroom: ["Glowing mushrooms", 16, "#5ff2d8", "Lights"], crystal: ["Crystals", 30, "#b88cff", "Lights"], piano: ["Piano", 120, null, "Fun"], drums: ["Drum kit", 110, "#e8413c", "Fun"], guitarstand: ["Guitar", 60, "#e8a45a", "Fun"], jukebox: ["Jukebox", 130, null, "Fun"], pooltable: ["Pool table", 140, null, "Fun"], cabinet: ["Arcade cabinet", 150, "#e8413c", "Fun"], hoop: ["Basketball hoop", 40, null, "Fun"], bench_: ["Workbench", 50, null, "Fun"], launchpad: ["Launch pad", 160, "#ff6fae", "Fun"], vending: ["Vending machine", 70, "#3a7bf0", "Fun"], fence: ["Fence", 4, null, "Garden"], hedge: ["Hedge", 8, null, "Garden"], planter: ["Planter", 10, null, "Garden"], flowerbed: ["Flower bed", 12, null, "Garden"], plantpot: ["Potted plant", 8, null, "Garden"], umbrella: ["Sun umbrella", 16, "#e8413c", "Garden"], barrel: ["Barrel", 8, "#8a5e38", "Garden"], crate: ["Crate", 8, "#c98a4e", "Garden"], fountain: ["Fountain", 220, null, "Garden"], gazebo: ["Gazebo", 260, "#3d9a8f", "Garden"], statue: ["Statue", 300, null, "Garden"], torii: ["Red gate", 120, null, "Garden"], scarecrow: ["Scarecrow", 25, "#3a7bf0", "Garden"], haybale: ["Hay bale", 6, null, "Garden"], signpost: ["Signpost", 14, "#ffcf33", "Garden"], crate: ["Crate", 5, "#c98a4e", "Garden"], barrel: ["Barrel", 5, "#c98a4e", "Garden"], tableset: ["Cafe table", 24, "#ff8a2b", "Garden"] };
export const DECOR_MAX = 90;
/** The middle of a circle that fits inside another, on dry land if there is any. */
export function within(x, z, r, r2, rand) { for (let n = 0; n < 60; n++) { const a = rand() * PI * 2, d = Math.sqrt(rand()) * max(0, r - r2) * 0.8, X = x + cos(a) * d, Z = z + sin(a) * d; if (height(X, Z) > 3 && hypot(X, Z) < 400) return [round(X), round(Z)]; } return [round(x), round(z)]; }
void I; void min;
