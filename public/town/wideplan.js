// Four more places to go, and the gates that join every one of them up. Longtooth has the dinosaurs, Highreach has no ground, Ironfall is a war nobody told
// the machines had finished, and the First Place is where the gates came from. Shared by the server and the browser.
const { min, max, sin, cos, hypot, abs, floor, PI, atan2 } = Math, TAU = PI * 2, ease = (a, b, v) => { const k = min(1, max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
export const SAUR = 46, AERIE = 47, IRON = 48, FIRST = 49;

// ---------- Longtooth: a field guide with nothing in it yet ----------
/** What's worth a photo: [monster, what the page says]. */
export const PAGES = [["longneck", "Taller than the trees. Hasn't noticed you and won't."], ["plateback", "The plates are for showing off. The tail isn't."], ["spikeback", "Built like a table with opinions. Has never lost an argument with a tree."], ["bonehead", "Runs into things on purpose. You count as a thing."], ["sickle", "Where there's one, there's three."], ["longtooth", "Don't run. All right, run."], ["leathering", "Lands where it likes. Usually where you're stood."], ["mudjaw", "That isn't a log."], ["duchess", "She owns the lake. She'd like you to know that."]];
export const SNAP = { near: 3, far: 70, wait: 1500 };
/** The lake, and the river that feeds it. */
export const LAKE = [-60, -470, 210], SAUR_SEA = 33;
const river = (u, v) => abs(u + 60 - sin(v * 0.0105) * 92 - sin(v * 0.0031 + 1) * 60);

// ---------- Highreach: pillars of rock, and a long way down ----------
/** Every pillar you can stand on: [x, z, how wide, how high above the clouds]. The first is where the ships come in. */
export const PILLARS = [[0, 300, 58, 44], [150, 210, 34, 58], [-160, 200, 36, 66], [250, 60, 40, 78], [40, 90, 30, 52], [-90, 40, 34, 86], [-270, 60, 42, 60], [140, -70, 36, 98], [-20, -100, 40, 112], [-190, -110, 38, 92], [330, -110, 40, 88], [60, -250, 38, 104], [240, -270, 42, 120], [-130, -290, 44, 116], [-330, -210, 40, 100], [-380, 220, 34, 74], [380, 200, 36, 70], [20, -450, 64, 134], [-280, -420, 40, 122], [320, -430, 38, 128]];
export const CLOUD = 62, GUST = 46;
/** Warm air going up, for anybody with a glider: [x, z, how wide]. One between each pair of pillars you'd want to cross. */
export const DRAFTS = [[80, 256, 20], [-84, 246, 20], [204, 132, 20], [96, 150, 18], [-124, 116, 20], [-214, 128, 18], [92, 8, 20], [-56, -32, 20], [200, 0, 18], [-140, -36, 20], [234, -96, 20], [60, -84, 18], [20, -176, 20], [-106, -200, 22], [150, -176, 20], [-262, -156, 20], [150, -262, 18], [40, -350, 24], [-206, -356, 20], [280, -350, 20], [-324, 140, 18], [318, 130, 18], [-60, -372, 20], [170, -436, 20]];
/** The rings to fly through: [x, z, how high, turn]. */
export const RINGS_ = DRAFTS.filter((_, i) => i % 2 === 0).map(([x, z], i) => [x, z, CLOUD + 44 + (i * 37) % 60, i * 0.9]), RING_R = 7.5;
/** Is there warm air here? How fast it lifts you, or 0. u, v: counted from the middle of the planet. */
export const draft = (u, y, v) => { if (y > 232) return 0; for (const [a, b, r] of DRAFTS) { const d = hypot(u - a, v - b); if (d < r) return 13 * (1 - (d / r) ** 4 * 0.6); } return 0; };

// ---------- Ironfall: the machines are still at it ----------
/** What keeps the war going: [x, z, turn]. Too tough for anything you can carry, but not for a Strider. */
export const PLANTS_ = [[-250, 90, 0.4], [270, 40, 2.2], [-60, -210, 1.1], [330, -300, 3.6], [-360, -290, 5]], PLANT_HP = 1200, PLANT_BACK = 240_000;
/** Striders somebody left with the keys in: [x, z, turn]. */
export const PARKED = [[-26, 334, 0.4], [28, 336, -0.4], [-38, 300, 0.8], [40, 302, -0.8]];
export const STRIDER = { far: 190, wait: 620, r: 6.5, dmg: 130, plant: 60, fly: 210 };
/** Where the front line runs, and the trenches either side of it. */
export const trench = (u, v) => min(abs(v - 170 - sin(u * 0.021) * 18), abs(v + 60 - sin(u * 0.017 + 2) * 22), abs(u + 150 - sin(v * 0.02) * 16) + (v > 160 || v < -50 ? 90 : 0));
const SCARS = Array.from({ length: 90 }, (_, i) => { const a = i * 2.399, d = Math.sqrt((i + 0.5) / 90) * 640; return [sin(a) * d, cos(a) * d, 7 + (i * 53 % 17) * 1.1]; }).filter(([u, v]) => hypot(u, v - 330) > 74 && PLANTS_.every(q => hypot(u - q[0], v - q[1]) > 48) && hypot(u, v + 430) > 60);

// ---------- the First Place ----------
/** The four lamps round the middle, and what's stood next to them all this time: [x, z]. */
export const LAMPS = [[-120, 40], [120, 40], [-84, -120], [84, -120]], THRONE = [0, -30], WAKE_MS = 20 * 60_000;

// ---------- the gates ----------
/** How many you need lit before the last one opens. */
export const GATES_NEED = 8;
/** One line each, in the order they were written. Lighting a gate gives you the next bit of the story. */
export const WORDS = {
  crumb: "Somebody was hungry. That is the whole story. We are not proud of it. It was delicious.",
  home: "We were here first. That isn't a boast. It was very quiet.",
  pebble: "We made the first gate on the smallest moon, in case it went wrong. It went wrong. Hence the craters.",
  cinder: "The dragons were already here. We asked nicely. They let us keep one corner.",
  glimmer: "Somebody taught the stones to sing so the children would stop crying about the cold. It worked on us as well.",
  spore: "Nobody planted these. We turned round and they were taller than the gate.",
  hush: "Something came through behind us. We shut this one. We should have shut it sooner.",
  scrap: "Everything we didn't want, we put here. We didn't want a lot of things by the end.",
  sugar: "This was a joke. It got out of hand. It's the only one we were ever proud of.",
  quar: "They got sick after we left. We heard. We didn't go back. Write that down.",
  dune: "Walk without a rhythm. We learned that the slow way.",
  deep: "Five stations, two hundred people. The last of them asked us to leave the lights on.",
  titan: "The big ones were the builders. We only drew the plans. Then we stopped paying them.",
  port: "We kept one door open to everybody. It's the only one that never needed a guard.",
  sol: "We put a gate on the sun to see if we could. We could. Nobody asked if we should.",
  saur: "We found them old already. We promised not to touch a thing, and for once we kept it.",
  aerie: "There was ground here once. We needed the stone. We're sorry about the drop.",
  iron: "We built them to protect the gates. They were very good at it. They still are.",
  first: "If you're reading this one, you've been everywhere we ever went. It's yours now. Look after it."
};
/** Where a planet's gate stands: beside the ship, on the flat bit. */
export const gateOf = (P, shipSpot, high) => { const [x, , z] = shipSpot(P), u = x + (P.id === "port" ? 11 : 10), v = z + 7.5; return [u, high(u, v), v, atan2(-(x - u), -(z - v))]; };
export const HOME_GATE = [-80, 71];
/** Which of the gates are lit for somebody. perk: what they've finished. */
export const lit = (perk, id) => id === "home" || id === "port" || Boolean(perk?.[id]), litCount = perk => Object.keys(WORDS).filter(k => k !== "home" && k !== "first" && perk?.[k]).length;
/** Can they step from one to the other? all: they've been to the end, and every door's theirs. */
export const mayGo = (perk, from, to) => from !== to && Object.hasOwn(WORDS, to) && lit(perk, from) && (to === "first" ? Boolean(perk?.first) || litCount(perk) >= GATES_NEED : lit(perk, to));

const GROW = (n, a, b, gap, wide, tall, steep) => [n, a, b, gap, wide, tall, steep];
export const WIDE_FLORA = {
  saur: { crag: GROW(8, 6, 16, 34, 0.8, 0.9, 0.45), frond: GROW(320, 1.3, 4.4, 6, 0.32, 5, 0.6), fancoral: GROW(260, 1, 3.4, 4, 0, 0, 0.8), bloom: GROW(80, 0.8, 1.7, 4, 0, 0, 0.8), boulder: GROW(34, 0.8, 3, 8, 0.85, 1.2, 0.8), seaplant: GROW(90, 1, 2.6, 4, 0, 0, 0.7), ribs: GROW(12, 1.4, 4, 28, 0, 0, 0.35) },
  aerie: { crag: GROW(4, 3, 7, 30, 0.8, 0.9, 0.4), frond: GROW(60, 0.8, 1.7, 7, 0.32, 5, 0.45), bloom: GROW(130, 0.7, 1.5, 3, 0, 0, 0.6), fancoral: GROW(60, 0.7, 1.4, 4, 0, 0, 0.6), boulder: GROW(26, 0.6, 1.8, 8, 0.85, 1.2, 0.6), archway: GROW(6, 0.8, 1.4, 34, 0, 0, 0.3) },
  iron: { crag: GROW(7, 6, 14, 40, 0.8, 0.9, 0.5), boulder: GROW(60, 0.8, 3, 9, 0.85, 1.2, 0.9), emberthorn: GROW(120, 0.8, 2.2, 5, 0.22, 2, 0.8), ribs: GROW(6, 1, 2.4, 40, 0, 0, 0.35) },
  first: { crag: GROW(8, 6, 18, 34, 0.8, 0.9, 0.45), cluster: GROW(60, 0.8, 3.2, 10, 1.1, 3.4, 0.8), lantern: GROW(90, 0.9, 1.8, 6, 0.12, 2, 0.6), bloom: GROW(120, 0.8, 1.6, 4, 0, 0, 0.7), floater: GROW(30, 0.8, 2.6, 16, 0, 0, 0.8), ringstone: GROW(8, 1, 2.2, 30, 0, 0, 0.35) }
};
export const WIDE_BITS = { saur: "Old tooth", aerie: "Long feather", iron: "Serial plate", first: "Door handle" }, WIDE_ORE = { saur: ["stone", "gold", "iron"], aerie: ["crystal", "stone", "gold"], iron: ["iron", "iron", "gold"], first: ["void", "crystal", "gold"] };
export const WIDE_BOSS = { saur: "The Duchess", aerie: "The Stormcaller", iron: "The General", first: "The Doorkeeper" };
export const WIDE_DENS = {
  saur: [["longneck", 3, 60, 40, 130], ["longneck", 2, -260, 120, 110], ["longneck", 2, 330, -160, 120], ["plateback", 3, 160, 170, 70], ["plateback", 2, -330, -120, 80], ["spikeback", 3, -170, 220, 60], ["spikeback", 2, 420, 120, 70], ["bonehead", 5, 70, 230, 60], ["bonehead", 4, -90, 40, 60], ["sickle", 3, 230, 40, 60], ["sickle", 3, -300, 320, 60], ["sickle", 4, 180, -330, 70], ["sickle", 3, -440, 0, 60], ["longtooth", 1, 300, 260, 120], ["longtooth", 1, -380, -260, 130], ["longtooth", 1, 420, -340, 130], ["leathering", 3, 120, -110, 80], ["leathering", 3, -200, -40, 80], ["mudjaw", 2, -10, -260, 40], ["mudjaw", 2, 80, -330, 40], ["mudjaw", 2, -210, -330, 40], ["duchess", 1, 90, -500, 60]],
  aerie: [["galehawk", 2, 150, 210, 40], ["galehawk", 2, -160, 200, 40], ["galehawk", 2, 140, -70, 40], ["galehawk", 3, -20, -100, 44], ["galehawk", 2, 330, -110, 44], ["galehawk", 2, -190, -110, 42], ["galehawk", 3, 240, -270, 46], ["galehawk", 3, -130, -290, 46], ["firebird", 1, 20, -450, 40]],
  iron: [["walker", 3, -120, 210, 60], ["walker", 3, 130, 190, 60], ["mender", 4, 0, 140, 70], ["walker", 3, -250, 90, 40], ["turret", 3, -250, 60, 26], ["walker", 3, 270, 40, 40], ["turret", 3, 270, 10, 26], ["mender", 4, -60, -120, 60], ["walker", 4, -60, -210, 44], ["captain", 1, -60, -200, 30], ["captain", 1, -250, 100, 30], ["captain", 1, 270, 50, 30], ["captain", 2, 330, -290, 30], ["captain", 2, -360, -280, 30], ["turret", 3, -60, -180, 26], ["walker", 4, 330, -300, 44], ["mender", 4, 330, -260, 50], ["turret", 3, 330, -270, 26], ["walker", 4, -360, -290, 44], ["turret", 3, -360, -260, 26], ["mender", 4, 120, -300, 60], ["eightlegs", 1, 0, -430, 40]],
  first: [["keeper", 1, -120, 40, 14], ["keeper", 1, 120, 40, 14], ["keeper", 1, -84, -120, 14], ["keeper", 1, 84, -120, 14]]
};

/** The planets themselves, for planets.js. */
export const WIDE = ({ fbm, peaks }) => [
  { id: "saur", name: "Longtooth", dim: SAUR, x: 47700, R: 760, EDGE: 715, step: 5, own: true, core: 300, ship: [0, 330], den: [90, -500], grav: 1, pic: "none", ball: 1, sub: "Sixty-six million years late", radius: 200, clouds: 0.5, biome: "meadow", guide: { name: "Professor Dot", job: "Counts teeth for a living" },
    ground: ["#4f8a34", "#6a5640", "#8ab04a"], fog: "#c4d8b0", sun: ["#fff0cc", 3.4, [0.5, 0.5, 0.4]], sky: "#86c0e0", low: "#5a7a3a", night: 0, sea: SAUR_SEA, seaC: "#3a7a5a", bed: 31, sees: ["port", 0.6],
    say: ["I've got a field guide with nine pages in it and nothing on any of them. You've got a camera. You see where I'm going with this.", "The big ones only eat trees. Stand still and they'll walk right round you. Stand under one and that's on you.", "If the birds stop, look behind you.", "The little ones with the sickles hunt in threes. If you can see one, count again.", "The Duchess lives at the lake. She's got a sail on her back the size of a bus, and she doesn't share the shore.", "Get your photo and get out. Nobody ever needed two."],
    shape(u, v) { let y = (fbm(u * 0.0072, v * 0.0072, 480) - 0.42) * 30 + (fbm(u * 0.03, v * 0.03, 481) - 0.5) * 5; const w = river(u, v), k = ease(58, 9, w); y = mix(y, -9 + (fbm(u * 0.05, v * 0.05, 482) - 0.5) * 2, k); const d = hypot(u - LAKE[0], v - LAKE[1]) * (1 + (fbm(u * 0.012, v * 0.012, 483) - 0.5) * 0.5); y = mix(y, -13, ease(LAKE[2], LAKE[2] * 0.62, d)); return y + peaks(u, v, 484, 130) * (1 - k) * ease(180, 360, hypot(u, v - 60)) * ease(LAKE[2], LAKE[2] * 1.7, d); } },
  { id: "aerie", name: "Highreach", dim: AERIE, x: 49300, R: 600, EDGE: 570, step: 4, own: true, core: 200, clear_: (u, v) => PILLARS.every(([a, b, r]) => hypot(u - a, v - b) > r * 0.86), ship: [0, 300], den: [20, -450], lift: 66, grav: 0.8, pic: "none", ball: 7, sub: "Mind the step. There isn't one", radius: 170, clouds: 1, biome: "meadow", bit_: (u, v) => { let q = PILLARS[0], bd = 1e9; for (const p of PILLARS) { const d = hypot(u - p[0], v - p[1]); if (d < bd) { bd = d; q = p; } } const k = min(1, q[2] * 0.6 / (bd || 1)); return [q[0] + (u - q[0]) * k, q[1] + (v - q[1]) * k]; }, guide: { name: "Wren", job: "Fell off once. Kept going" },
    ground: ["#7aa04a", "#a08468", "#c8c070"], fog: "#e8ecf4", sun: ["#fff0d8", 3.7, [0.4, 0.55, -0.45]], sky: "#6aa8e8", low: "#c8d0e0", night: 0, sees: ["glimmer", 0.6],
    say: ["First rule of Highreach: open your glider before you need it.", "See where the leaves are going up? That's warm air. Get in it and it'll carry you as high as you like.", "You can't really fall. The wind down there throws everything back. It's very rude about it.", "Twelve rings, somewhere out past the edge. Whoever hung them up there didn't leave a ladder.", "The eagles aren't angry. They just think you're a very slow bird.", "You know where storms come from? The last pillar. She's asleep up there, mostly."],
    shape(u, v) { let y = -34 + (fbm(u * 0.02, v * 0.02, 490) - 0.5) * 8; for (const [a, b, r, h] of PILLARS) { const d0 = hypot(u - a, v - b); if (d0 > r + 34) continue; const d = d0 + (fbm(u * 0.045, v * 0.045, 491) - 0.5) * 13, k = ease(r + 7, r - 5, d), top = h + CLOUD - 40 + (fbm(u * 0.03, v * 0.03, 492) - 0.5) * 9; y = mix(max(y, -34 + ease(r + 34, r, d) * 26), top, k); } return y; } },
  { id: "iron", name: "Ironfall", dim: IRON, x: 50900, R: 760, EDGE: 715, step: 5, own: true, core: 300, ship: [0, 330], den: [0, -430], grav: 0.95, pic: "none", ball: 5, sub: "The war's over. Nobody told them", radius: 185, clouds: 0.8, biome: "husk", guide: { name: "Sergeant Pim", job: "The last one here" },
    ground: ["#8a7a64", "#6e6660", "#a8947a"], fog: "#c8ac90", sun: ["#ffd0a0", 4, [-0.5, 0.42, 0.45]], sky: "#a8a4a8", low: "#8a6c54", night: 0, sees: ["titan", 0.7],
    say: ["Both sides packed up and went home eighty years ago. The machines never got the message.", "There are four Striders behind me with the keys in. Take one. I'm not going to miss it.", "Five plants, still building them. You won't scratch one on foot. In a Strider, that's another matter.", "The shrimp-looking ones fix whatever you break. Break those first.", "The General's still down south giving orders. Thirteen meters tall and never once wrong, if you ask him.", "Keep to the trenches if you're walking. That's what they're for."],
    clear_: (u, v) => PLANTS_.some(([a, b]) => hypot(u - a, v - b) < 40) || trench(u, v) < 7, shape(u, v) { let y = (fbm(u * 0.0075, v * 0.0075, 500) - 0.45) * 24 + (fbm(u * 0.04, v * 0.04, 501) - 0.5) * 3; for (const [a, b, r] of SCARS) { const d = hypot(u - a, v - b) / r; if (d < 1.4) y += d < 1 ? (d * d - 1) * r * 0.3 + r * 0.08 : r * 0.08 * ease(1.4, 1, d); } const t = trench(u, v), at = hypot(u, v - 330); if (t < 12 && at > 60) y -= ease(5.4, 3, t) * 3.6 - ease(12, 7, t) * ease(4, 7, t) * 0.9; for (const [a, b] of PLANTS_) y = mix(y, 1, ease(58, 32, hypot(u - a, v - b))); return y + peaks(u, v, 505, 150) * ease(300, 520, hypot(u, v)); },
    paint(u, v) { const t = trench(u, v); if (t < 5 && hypot(u, v - 330) > 60) return ["#3a3028", 0.7]; for (const [a, b] of PLANTS_) { const d = hypot(u - a, v - b); if (d < 34) return ["#4a4a50", 0.8 * ease(34, 28, d)]; } return null; } },
  { id: "first", name: "The First Place", dim: FIRST, x: 52400, R: 520, EDGE: 485, step: 4, own: true, core: 200, gate: true, ship: [0, 260], den: [0, -30], grav: 0.7, pic: "nightb", ball: 4, sub: "Where the gates came from", radius: 210, clouds: 0.25, biome: "prism", guide: { name: "Somebody", job: "Was here when you got here" },
    ground: ["#8f9a94", "#565468", "#d8cfae"], fog: "#6a5c86", sun: ["#ffe2b8", 3.1, [0.35, 0.34, -0.5]], sky: "#8a8ad8", low: "#6a4a5e", night: 0.42, sees: ["sol", 0.5],
    say: ["Took you long enough.", "They walked out through these gates one at a time, and turned the lamps down as they went.", "Four lamps. Each one's got a keeper standing by it. They don't sleep, they just wait very well.", "Light all four and the Doorkeeper wakes up. It isn't cruel. It only wants to know if you mean it.", "After that, every door's yours. From anywhere. That was always the idea."],
    clear_: (u, v) => hypot(u, v + 30) < 74 || LAMPS.some(([a, b]) => hypot(u - a, v - b) < 18), shape(u, v) { let y = (fbm(u * 0.01, v * 0.01, 510) - 0.45) * 22; const d = hypot(u, v + 30); y = mix(y, 6, ease(96, 62, d)); for (const [a, b] of LAMPS) y = mix(y, 9, ease(34, 16, hypot(u - a, v - b))); return y + peaks(u, v, 514, 140) * ease(200, 380, hypot(u, v)); },
    paint(u, v) { const d = hypot(u, v + 30); return d < 60 ? ["#b8ae98", 0.8 * ease(60, 52, d)] : null; } }
];
void floor; void TAU;
