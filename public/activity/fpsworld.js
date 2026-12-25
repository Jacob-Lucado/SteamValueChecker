// Voxel Strike: the shared world. The browser and the server both run this file, so they always agree on
// where the walls are, how a player moves and where a bullet stops. No DOM, no Three.js: plain math.

import { MORE_MAPS } from "./fpsmaps.js";
export { MODES, MODE_LIST, LADDER, PER_GUN, gunFor } from "./fpsmaps.js";

export const SX = 56, SY = 14, SZ = 56; // the arena in 1 m blocks (x, y up, z)
// block kinds: cobblestone floor, stone bricks, wooden crate, dark planks, mossy bricks, plain stone, iron bars, oak log
export const B = { AIR: 0, FLOOR: 1, WALL: 2, CRATE: 3, NEON: 4, PINK: 5, STONE: 6, GLASS: 7, TRIM: 8, RUIN: 9 }; // RUIN: a wall that can be shot down
export const TICK = 30;                  // server updates a second
// Team Domination: holding a point scores 1 a second for your team, a kill scores 5; first to 400 (or the most after 5 minutes) wins
// all three sit on the middle line, so neither team starts closer to any of them
export const POINTS = [{ id: "A", x: 18.5, y: 1, z: 27.5 }, { id: "B", x: 27.5, y: 1, z: 27.5 }, { id: "C", x: 37.5, y: 1, z: 27.5 }];
export const CAP_R = 3.6, CAP_MS = 4000, KILL_PTS = 5;
export const MATCH_MS = 5 * 60_000, KILL_GOAL = 30, TEAM_GOAL = 400, RESPAWN_MS = 2000, SHIELD_MS = 1500, MAX_HP = 100;
export const P = { r: 0.3, h: 1.7, hc: 1.2, eye: 1.55, eyec: 1.05, walk: 7.2, run: 9.6, crouch: 3.4, jump: 8.8, grav: 24, step: 1.05 };

// Weapons. dmg per bullet; head = headshot multiplier; rpm; spread in radians (hip / aimed); far = falloff start/end metres.
export const WEAPONS = {
  rifle: { name: "Pulse Rifle", slot: 1, dmg: 22, head: 1.6, rpm: 600, auto: true, mag: 30, reload: 1700, spread: 0.014, aim: 0.004, bloom: 0.005, far: [35, 80, 0.65], pellets: 1, zoom: 1.35, recoil: 0.012 },
  shotgun: { name: "Scatter Cannon", slot: 2, dmg: 12, head: 1.4, rpm: 70, auto: false, mag: 6, reload: 2100, spread: 0.075, aim: 0.055, bloom: 0, far: [8, 22, 0.25], pellets: 9, zoom: 1.15, recoil: 0.06 },
  sniper: { name: "Rail Sniper", slot: 3, dmg: 95, head: 2.2, rpm: 45, auto: false, mag: 5, reload: 2300, spread: 0.09, aim: 0.0008, bloom: 0, far: [80, 140, 0.9], pellets: 1, zoom: 4.2, recoil: 0.09 },
  pistol: { name: "Silenced Pistol", slot: 4, dmg: 27, head: 2, rpm: 380, auto: false, mag: 12, reload: 1300, spread: 0.012, aim: 0.0035, bloom: 0.003, far: [25, 60, 0.6], pellets: 1, zoom: 1.25, recoil: 0.018 },
  bow: { name: "Shadow Bow", slot: 6, dmg: 70, head: 1.7, rpm: 60, auto: false, mag: 8, reload: 1900, spread: 0.012, aim: 0.0015, bloom: 0, far: [45, 100, 0.8], pellets: 1, zoom: 1.6, recoil: 0.035 },
  // melee: only reaches `range` metres, swings wide (three blades of the sweep), never runs dry
  blade: { name: "Energy Blade", slot: 7, dmg: 36, head: 1.3, rpm: 140, auto: true, mag: 99, reload: 200, spread: 0.14, aim: 0.14, bloom: 0, far: [2.6, 3.2, 0], pellets: 3, zoom: 1, recoil: 0.01, range: 3, melee: true },
  revolver: { name: "Hand Cannon", slot: 5, dmg: 52, head: 2, rpm: 110, auto: false, mag: 6, reload: 2000, spread: 0.016, aim: 0.003, bloom: 0, far: [30, 75, 0.7], pellets: 1, zoom: 1.3, recoil: 0.075 }
};
export const WEAPON_LIST = ["rifle", "shotgun", "sniper", "pistol", "revolver", "bow", "blade"];

// ---- the map: built in code, mirrored into four quarters so every spawn is fair ----
export function buildMap() {
  const g = new Uint8Array(SX * SY * SZ);
  const set = (x, y, z, b) => { if (x >= 0 && y >= 0 && z >= 0 && x < SX && y < SY && z < SZ) g[(y * SZ + z) * SX + x] = b; };
  const box = (x0, y0, z0, x1, y1, z1, b) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, b); };
  // four-way mirror around the middle of the arena
  const quad = (x0, y0, z0, x1, y1, z1, b) => {
    for (const [fx, fz] of [[false, false], [true, false], [false, true], [true, true]]) {
      const ax = fx ? SX - 1 - x1 : x0, bx = fx ? SX - 1 - x0 : x1, az = fz ? SZ - 1 - z1 : z0, bz = fz ? SZ - 1 - z0 : z1;
      box(ax, y0, az, bx, y1, bz, b);
    }
  };
  box(0, 0, 0, SX - 1, 0, SZ - 1, B.FLOOR);                                    // the floor
  for (const [a, b] of [[0, 0], [SX - 1, SX - 1]]) box(a, 1, 0, b, 4, SZ - 1, B.WALL); // outer walls, low enough to see the town over them
  for (const [a, b] of [[0, 0], [SZ - 1, SZ - 1]]) box(0, 1, a, SX - 1, 4, b, B.WALL);
  box(0, 5, 0, SX - 1, 5, 0, B.TRIM); box(0, 5, SZ - 1, SX - 1, 5, SZ - 1, B.TRIM); box(0, 5, 0, 0, 5, SZ - 1, B.TRIM); box(SX - 1, 5, 0, SX - 1, 5, SZ - 1, B.TRIM); // a log cap along the top
  for (let i = 4; i < SX - 4; i += 6) { box(i, 2, 0, i, 2, 0, B.PINK); box(i, 2, SZ - 1, i, 2, SZ - 1, B.PINK); box(0, 2, i, 0, 2, i, B.PINK); box(SX - 1, 2, i, SX - 1, 2, i, B.PINK); }

  // the central tower: two floors, open doorways on every side, a ring walk on top
  const c0 = 23, c1 = 32;
  box(c0, 1, c0, c1, 4, c1, B.STONE); box(c0 + 1, 1, c0 + 1, c1 - 1, 3, c1 - 1, B.AIR);           // hollow ground floor
  for (const m of [c0, c1]) { box(26, 1, m, 29, 2, m, B.AIR); box(m, 1, 26, m, 2, 29, B.AIR); }  // doorways
  box(c0 + 1, 4, c0 + 1, c1 - 1, 4, c1 - 1, B.FLOOR);                                               // the upper floor
  box(c0, 5, c0, c1, 5, c0, B.GLASS); box(c0, 5, c1, c1, 5, c1, B.GLASS); box(c0, 5, c0, c0, 5, c1, B.GLASS); box(c1, 5, c0, c1, 5, c1, B.GLASS); // waist-high rail
  for (const m of [c0, c1]) { box(27, 5, m, 28, 5, m, B.AIR); box(m, 5, 27, m, 5, 28, B.AIR); }    // gaps in the rail onto the bridges
  box(26, 8, 26, 29, 8, 29, B.NEON); for (const [x, z] of [[c0, c0], [c1, c0], [c0, c1], [c1, c1]]) box(x, 5, z, x, 8, z, B.TRIM); // pillars and a glowing crown
  box(c0, 9, c0, c1, 9, c1, B.STONE); box(c0 + 1, 9, c0 + 1, c1 - 1, 9, c1 - 1, B.AIR);           // roof frame
  // stairs up to the tower, one per side
  for (let s = 0; s < 4; s++) { box(27, 1, c0 - 4 + s, 28, s + 1, c0 - 4 + s, B.STONE); box(27, 1, c1 + 4 - s, 28, s + 1, c1 + 4 - s, B.STONE); box(c0 - 4 + s, 1, 27, c0 - 4 + s, s + 1, 28, B.STONE); box(c1 + 4 - s, 1, 27, c1 + 4 - s, s + 1, 28, B.STONE); }

  // corner bases: a raised sniper deck with stairs and a low wall
  quad(4, 1, 4, 11, 3, 11, B.STONE); quad(5, 1, 5, 10, 2, 10, B.AIR); quad(4, 1, 7, 4, 2, 8, B.AIR); quad(7, 1, 4, 8, 2, 4, B.AIR);
  quad(4, 4, 4, 11, 4, 4, B.GLASS); quad(4, 4, 4, 4, 4, 11, B.GLASS); quad(11, 4, 11, 11, 4, 11, B.TRIM);
  for (let s = 0; s < 3; s++) quad(12 + s, 1, 9, 12 + s, 3 - s, 10, B.STONE);
  quad(4, 3, 4, 11, 3, 4, B.NEON);

  // bridges from the tower's upper floor out to mid platforms
  box(27, 4, 13, 28, 4, c0 - 1, B.FLOOR); box(27, 4, c1 + 1, 28, 4, 42, B.FLOOR); box(13, 4, 27, c0 - 1, 4, 28, B.FLOOR); box(c1 + 1, 4, 27, 42, 4, 28, B.FLOOR);
  for (const [x0, z0, x1, z1] of [[25, 11, 30, 13], [25, 42, 30, 44], [11, 25, 13, 30], [42, 25, 44, 30]]) { box(x0, 1, z0, x1, 4, z1, B.STONE); box(x0, 5, z0, x1, 5, z0, B.GLASS); }
  for (let s = 0; s < 4; s++) { box(24 - s, 1, 11, 24 - s, 4 - s, 12, B.STONE); box(31 + s, 1, 43, 31 + s, 4 - s, 44, B.STONE); box(11, 1, 31 + s, 12, 4 - s, 31 + s, B.STONE); box(43, 1, 24 - s, 44, 4 - s, 24 - s, B.STONE); }

  // cover: crate stacks and low walls through the lanes
  quad(16, 1, 16, 17, 2, 17, B.CRATE); quad(18, 1, 16, 18, 1, 16, B.CRATE); quad(16, 1, 18, 16, 1, 18, B.CRATE);
  quad(20, 1, 6, 21, 1, 7, B.CRATE); quad(6, 1, 20, 7, 1, 21, B.CRATE);
  quad(14, 1, 22, 14, 2, 24, B.WALL); quad(22, 1, 14, 24, 2, 14, B.WALL); quad(14, 3, 22, 14, 3, 24, B.NEON); quad(22, 3, 14, 24, 3, 14, B.NEON);
  quad(2, 1, 15, 3, 1, 15, B.CRATE); quad(15, 1, 2, 15, 1, 3, B.CRATE);
  quad(19, 1, 21, 19, 1, 21, B.CRATE); quad(21, 1, 19, 21, 1, 19, B.CRATE);
  // floor glow lines
  for (let i = 2; i < SX - 2; i++) { if (i < c0 - 1 || i > c1 + 1) { set(i, 0, 27, B.NEON); set(27, 0, i, B.NEON); } }
  return g;
}

export const SPAWNS = [[2.5, 1, 2.5], [53.5, 1, 2.5], [2.5, 1, 53.5], [53.5, 1, 53.5], [27.5, 1, 6.5], [27.5, 1, 49.5], [6.5, 1, 27.5], [49.5, 1, 27.5],
  [7.5, 4, 7.5], [48.5, 4, 7.5], [7.5, 4, 48.5], [48.5, 4, 48.5], [18.5, 1, 9.5], [37.5, 1, 46.5], [9.5, 1, 37.5], [46.5, 1, 18.5]];

// Blue spawns on the south half (low z), red on the north. Torches hang on these wall spots (x, y, z, which way they face).
export const TEAM_SPAWNS = { blue: SPAWNS.filter(s => s[2] < SZ / 2 - 1), red: SPAWNS.filter(s => s[2] > SZ / 2 + 1) };
export const TORCHES = (() => {
  const t = [];
  for (let i = 6; i < SX - 4; i += 8) { t.push([i + 0.5, 3.4, 1.12, 0, 1]); t.push([i + 0.5, 3.4, SZ - 1.12, 0, -1]); t.push([1.12, 3.4, i + 0.5, 1, 0]); t.push([SX - 1.12, 3.4, i + 0.5, -1, 0]); }
  for (const [x, z, dx, dz] of [[27.5, 22.88, 0, -1], [27.5, 33.12, 0, 1], [22.88, 27.5, -1, 0], [33.12, 27.5, 1, 0]]) t.push([x, 3.2, z, dx, dz]);
  return t;
})();

// ---- Ancient Ruins: a crumbling temple courtyard. B sits on the temple floor, A and C in roofless shrines either side ----
// TRIM columns are where the pillars stand (the browser draws a carved pillar over each one).
export function buildRuins() {
  const g = new Uint8Array(SX * SY * SZ);
  const set = (x, y, z, b) => { if (x >= 0 && y >= 0 && z >= 0 && x < SX && y < SY && z < SZ) g[(y * SZ + z) * SX + x] = b; };
  const box = (x0, y0, z0, x1, y1, z1, b) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, b); };
  const quad = (x0, y0, z0, x1, y1, z1, b) => {
    for (const [fx, fz] of [[false, false], [true, false], [false, true], [true, true]]) {
      const ax = fx ? SX - 1 - x1 : x0, bx = fx ? SX - 1 - x0 : x1, az = fz ? SZ - 1 - z1 : z0, bz = fz ? SZ - 1 - z0 : z1;
      box(ax, y0, az, bx, y1, bz, b);
    }
  };
  box(0, 0, 0, SX - 1, 0, SZ - 1, B.FLOOR);
  // the old outer wall: never lower than 3, crumbling higher in places
  const tall = i => 3 + ((i * 7 + 3) % 5 === 0 ? 0 : (i * 13) % 3);
  for (let i = 0; i < SX; i++) { box(i, 1, 0, i, tall(i), 0, B.WALL); box(i, 1, SZ - 1, i, tall(i), SZ - 1, B.WALL); box(0, 1, i, 0, tall(i + 5), i, B.WALL); box(SX - 1, 1, i, SX - 1, tall(i + 5), i, B.WALL); }
  // the temple: a raised floor with a pillar at each corner
  box(21, 1, 21, 34, 1, 34, B.STONE);
  quad(21, 2, 21, 22, 6, 22, B.TRIM);
  // the shrines at A and C: two low side walls and a back wall with a doorway, open toward the temple
  quad(14, 1, 23, 21, 2, 23, B.WALL); quad(12, 1, 23, 12, 3, 26, B.WALL);
  // each side's colonnade and the ledges along the back wall
  quad(16, 1, 12, 17, 4, 13, B.TRIM); quad(22, 1, 12, 23, 4, 13, B.TRIM); quad(4, 1, 15, 5, 4, 16, B.TRIM);
  quad(3, 1, 2, 12, 2, 5, B.STONE); quad(13, 1, 4, 13, 1, 5, B.STONE); quad(3, 3, 2, 12, 3, 2, B.WALL);
  // rubble and broken walls to fight around
  quad(9, 1, 17, 10, 1, 18, B.CRATE); quad(19, 1, 7, 20, 2, 8, B.CRATE); quad(26, 1, 15, 27, 1, 16, B.CRATE); quad(14, 1, 18, 14, 2, 20, B.WALL);
  quad(6, 1, 22, 6, 2, 25, B.WALL); quad(2, 1, 9, 3, 1, 10, B.CRATE); quad(24, 1, 5, 25, 1, 5, B.CRATE); quad(17, 1, 25, 17, 1, 25, B.CRATE);
  for (const w of ruinsBreak) for (const [x, y, z] of breakCells(w)) set(x, y, z, B.RUIN);
  return g;
}

// Breakable walls in the ruins, each one cut from the pack's pre-split walls. Laid along x or z, one block thick,
// mirrored into every quarter like the rest of the map. hp is how much shooting it takes; they rebuild after REGROW_MS.
export const REGROW_MS = 45_000;
const BREAK_KINDS = { tall: { model: "WallNormalMDdes", h: 3, hp: 420 }, low: { model: "WallNormalXSdes", h: 2, hp: 240 }, cracked: { model: "WallBrokenMDdes", h: 3, hp: 300 } };
const ruinsBreak = (() => {
  const base = [{ kind: "tall", x: 7, z: 20, axis: "x" }, { kind: "low", x: 24, z: 7, axis: "z" }, { kind: "cracked", x: 18, z: 15, axis: "z" }, { kind: "low", x: 4, z: 9, axis: "x" }];
  const out = [];
  for (const [fx, fz] of [[false, false], [true, false], [false, true], [true, true]]) for (const w of base) {
    const len = 6, x0 = w.axis === "x" ? (fx ? SX - w.x - len : w.x) : (fx ? SX - 1 - w.x : w.x), z0 = w.axis === "z" ? (fz ? SZ - w.z - len : w.z) : (fz ? SZ - 1 - w.z : w.z);
    out.push({ id: out.length, ...BREAK_KINDS[w.kind], axis: w.axis, x: x0, z: z0, len, flip: (w.axis === "x" ? fz : fx) ? 1 : 0 });
  }
  return out;
})();
/** The blocks a breakable wall fills. */
export const breakCells = w => { const c = []; for (let i = 0; i < w.len; i++) for (let y = 1; y <= w.h; y++) c.push(w.axis === "x" ? [w.x + i, y, w.z] : [w.x, y, w.z + i]); return c; };

// ---- Downtown: city streets from the Voxel City pack. Buildings are listed here so the browser can draw each one over its blocks ----
// A building: footprint x0..x0+w-1 by z0..z0+d-1, `storeys` floors of 3 m, the side its front faces, and which model it wears.
const CITY_STOREY = 3;
const cityBuildings = (() => {
  const out = [], seq = [6, 4, 6, 4, 6, 4, 6, 4, 6, 6], h = n => 1 + ((n * 7 + 3) % 3);
  const model = (len, n) => (len === 6 ? (n % 2 ? "BuildingBlock_1" : "BuildingBlock_2") : (n % 2 ? "BuildingBlock_18" : "BuildingBlock_19"));
  // the ring of shopfronts around the edge, every one facing in
  let a = 2; seq.forEach((len, i) => {
    out.push({ x: a, z: 0, w: len, d: 2, axis: "x", face: 1, storeys: h(i), model: model(len, i) }, { x: a, z: SZ - 2, w: len, d: 2, axis: "x", face: -1, storeys: h(i + 4), model: model(len, i + 1) });
    out.push({ x: 0, z: a, w: 2, d: len, axis: "z", face: 1, storeys: h(i + 2), model: model(len, i + 2) }, { x: SX - 2, z: a, w: 2, d: len, axis: "z", face: -1, storeys: h(i + 6), model: model(len, i + 3) });
    a += len;
  });
  // city blocks inside, mirrored into each quarter: shops facing the middle street
  const base = [{ x: 8, z: 10, w: 6, d: 2, axis: "x", face: 1, storeys: 2, model: "BuildingBlock_1" }, { x: 17, z: 10, w: 4, d: 2, axis: "x", face: 1, storeys: 1, model: "BuildingBlock_18" },
    { x: 8, z: 15, w: 2, d: 6, axis: "z", face: 1, storeys: 1, model: "BuildingBlock_2" }, { x: 23, z: 14, w: 4, d: 2, axis: "x", face: 1, storeys: 1, model: "BuildingBlock_19" }];
  for (const [fx, fz] of [[false, false], [true, false], [false, true], [true, true]]) for (const b of base) {
    const x = fx ? SX - b.x - b.w : b.x, z = fz ? SZ - b.z - b.d : b.z;
    const face = b.axis === "x" ? (fz ? -b.face : b.face) : (fx ? -b.face : b.face);
    out.push({ ...b, x, z, face });
  }
  return out;
})();
export function buildCity() {
  const g = new Uint8Array(SX * SY * SZ);
  const set = (x, y, z, b) => { if (x >= 0 && y >= 0 && z >= 0 && x < SX && y < SY && z < SZ) g[(y * SZ + z) * SX + x] = b; };
  const box = (x0, y0, z0, x1, y1, z1, b) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, b); };
  const quad = (x0, y0, z0, x1, y1, z1, b) => { for (const [fx, fz] of [[false, false], [true, false], [false, true], [true, true]]) box(fx ? SX - 1 - x1 : x0, y0, fz ? SZ - 1 - z1 : z0, fx ? SX - 1 - x0 : x1, y1, fz ? SZ - 1 - z0 : z1, b); };
  box(0, 0, 0, SX - 1, 0, SZ - 1, B.FLOOR); // the road
  // pavements: a strip in front of the shops round the edge, and round each inner block
  box(2, 0, 2, SX - 3, 0, 3, B.PINK); box(2, 0, SZ - 4, SX - 3, 0, SZ - 3, B.PINK); box(2, 0, 2, 3, 0, SZ - 3, B.PINK); box(SX - 4, 0, 2, SX - 3, 0, SZ - 3, B.PINK);
  for (const b of cityBuildings) box(b.x - 1, 0, b.z - 1, b.x + b.w, 0, b.z + b.d, B.PINK);
  box(22, 0, 22, 33, 0, 33, B.PINK); // the plaza round B
  for (const b of cityBuildings) box(b.x, 1, b.z, b.x + b.w - 1, b.storeys * CITY_STOREY, b.z + b.d - 1, B.NEON);
  for (const [x, z] of [[0, 0], [SX - 2, 0], [0, SZ - 2], [SX - 2, SZ - 2]]) box(x, 1, z, x + 1, 9, z + 1, B.NEON); // corner towers
  // cover: news stands (2 x 1) round the plaza and along the side streets
  quad(24, 1, 23, 25, 1, 23, B.CRATE); quad(14, 1, 25, 14, 1, 26, B.CRATE); quad(19, 1, 18, 20, 1, 18, B.CRATE); quad(4, 1, 21, 5, 1, 21, B.CRATE);
  return g;
}
const cityBlue = [[4.5, 1, 4.5], [12.5, 1, 5.5], [20.5, 1, 5.5], [27.5, 1, 6.5], [35.5, 1, 5.5], [43.5, 1, 5.5], [51.5, 1, 4.5], [5.5, 1, 13.5], [50.5, 1, 13.5]];

// Every map: how it's built, where each team spawns, the three points and the lamp spots.
const mirrorZ = list => list.map(([x, y, z]) => [x, y, SZ - z]);
const ruinsBlue = [[4.5, 3, 3.5], [10.5, 3, 4.5], [45.5, 3, 4.5], [51.5, 3, 3.5], [27.5, 1, 3.5], [20.5, 1, 10.5], [35.5, 1, 10.5], [7.5, 1, 12.5], [48.5, 1, 12.5]];
export const MAPS = {
  town: { id: "town", name: "Voxel Town", build: buildMap, spawns: SPAWNS, teams: TEAM_SPAWNS, points: POINTS, lamps: TORCHES },
  ruins: { id: "ruins", name: "Ancient Ruins", build: buildRuins, spawns: [...ruinsBlue, ...mirrorZ(ruinsBlue)], teams: { blue: ruinsBlue, red: mirrorZ(ruinsBlue) },
    points: [{ id: "A", x: 18.5, y: 1, z: 27.5 }, { id: "B", x: 27.5, y: 2, z: 27.5 }, { id: "C", x: 37.5, y: 1, z: 27.5 }], lamps: TORCHES, breakables: ruinsBreak }
};
MAPS.city = { id: "city", name: "Downtown", build: buildCity, spawns: [...cityBlue, ...mirrorZ(cityBlue)], teams: { blue: cityBlue, red: mirrorZ(cityBlue) },
  points: [{ id: "A", x: 18.5, y: 1, z: 27.5 }, { id: "B", x: 27.5, y: 1, z: 27.5 }, { id: "C", x: 37.5, y: 1, z: 27.5 }], lamps: [], buildings: cityBuildings, storey: CITY_STOREY };
// what the map vote shows
export const MAP_BLURB = { town: "Sunny blocky streets, a two-floor tower and sniper decks.", ruins: "A crumbling temple at golden hour. Walls you can shoot down.", city: "Downtown streets and shopfronts round a plaza." };
// the newer arenas, in fpsmaps.js
function buildMore(make) {
  const g = new Uint8Array(SX * SY * SZ);
  const box = (x0, y0, z0, x1, y1, z1, b) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && z >= 0 && x < SX && y < SY && z < SZ) g[(y * SZ + z) * SX + x] = b; };
  const quad = (x0, y0, z0, x1, y1, z1, b) => { for (const [fx, fz] of [[false, false], [true, false], [false, true], [true, true]]) box(fx ? SX - 1 - x1 : x0, y0, fz ? SZ - 1 - z1 : z0, fx ? SX - 1 - x0 : x1, y1, fz ? SZ - 1 - z0 : z1, b); };
  make({ box, quad, B }); return g;
}
for (const [id, m] of Object.entries(MORE_MAPS)) {
  MAPS[id] = { id, name: m.name, build: () => buildMore(m.make), spawns: [...m.blue, ...mirrorZ(m.blue)], teams: { blue: m.blue, red: mirrorZ(m.blue) }, points: m.points, lamps: [], place: id };
  MAP_BLURB[id] = m.blurb;
}
export const MAP_LIST = Object.keys(MAPS);

export function makeWorld(mapId = "town") {
  const g = (MAPS[mapId] ?? MAPS.town).build();
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= SX || y >= SY || z >= SZ ? (y < 0 ? B.FLOOR : y >= SY ? B.AIR : B.WALL) : g[(y * SZ + z) * SX + x]);
  const solid = (x, y, z) => at(Math.floor(x), Math.floor(y), Math.floor(z)) !== B.AIR;
  // does a player-sized box at feet (x, y, z) overlap anything?
  function blocked(x, y, z, h) {
    const r = P.r - 0.001;
    for (let by = Math.floor(y); by <= Math.floor(y + h - 0.001); by++)
      for (let bz = Math.floor(z - r); bz <= Math.floor(z + r); bz++)
        for (let bx = Math.floor(x - r); bx <= Math.floor(x + r); bx++) if (at(bx, by, bz) !== B.AIR) return true;
    return false;
  }
  /** Moves a player one step: axis by axis, sliding along walls, stepping up ledges up to 1 block on the ground. */
  function move(s, dt) {
    const h = s.crouch ? P.hc : P.h;
    s.vy -= P.grav * dt;
    for (const ax of ["x", "z"]) {
      const d = (ax === "x" ? s.vx : s.vz) * dt; if (!d) continue;
      const nx = ax === "x" ? s.x + d : s.x, nz = ax === "z" ? s.z + d : s.z;
      if (!blocked(nx, s.y, nz, h)) { s.x = nx; s.z = nz; continue; }
      // a ledge we can walk up?
      if (s.ground) { const up = Math.ceil(s.y + 0.001) - s.y; if (up > 0 && up <= P.step && !blocked(nx, s.y + up, nz, h)) { s.y += up; s.x = nx; s.z = nz; continue; } }
      if (ax === "x") s.vx = 0; else s.vz = 0;
    }
    const ny = s.y + s.vy * dt;
    if (!blocked(s.x, ny, s.z, h)) { s.y = ny; s.ground = false; }
    else { if (s.vy < 0) { s.y = Math.floor(ny) + 1; s.ground = true; } else s.y = Math.floor(ny + h) - h - 0.001; s.vy = 0; }
    if (s.y < -10) s.y = 1; // never fall out of the world
  }
  /** A ray through the blocks (DDA). Returns the distance to the first solid block, or max. */
  function ray(ox, oy, oz, dx, dy, dz, max = 200) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
    const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
    let tx = dx ? ((sx > 0 ? x + 1 - ox : ox - x) * tdx) : Infinity, ty = dy ? ((sy > 0 ? y + 1 - oy : oy - y) * tdy) : Infinity, tz = dz ? ((sz > 0 ? z + 1 - oz : oz - z) * tdz) : Infinity;
    let t = 0, n = [0, 0, 0];
    for (let i = 0; i < 600 && t <= max; i++) {
      if (at(x, y, z) !== B.AIR && i > 0) return { t, n, block: at(x, y, z) };
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; n = [-sx, 0, 0]; } else if (ty < tz) { y += sy; t = ty; ty += tdy; n = [0, -sy, 0]; } else { z += sz; t = tz; tz += tdz; n = [0, 0, -sz]; }
    }
    return { t: max, n: null, block: 0 };
  }
  return { grid: g, at, solid, blocked, move, ray };
}

/** The body and head a bullet can hit, for a player standing (or crouching) with feet at (x, y, z). */
export function hitboxes(x, y, z, crouch) {
  const top = crouch ? 0.95 : 1.38, head = crouch ? 1.12 : 1.58;
  return { box: [x - 0.32, y, z - 0.32, x + 0.32, y + top, z + 0.32], head: [x, y + head, z, 0.24] };
}
export function rayBox(o, d, b) {
  let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < b[i] || o[i] > b[i + 3]) return null; continue; }
    let a = (b[i] - o[i]) / d[i], c = (b[i + 3] - o[i]) / d[i]; if (a > c) [a, c] = [c, a];
    t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return null;
  }
  return t0;
}
export function raySphere(o, d, s) {
  const ox = o[0] - s[0], oy = o[1] - s[1], oz = o[2] - s[2];
  const b = ox * d[0] + oy * d[1] + oz * d[2], c = ox * ox + oy * oy + oz * oz - s[3] * s[3], q = b * b - c;
  if (q < 0) return null; const t = -b - Math.sqrt(q); return t >= 0 ? t : null;
}
/** Damage at a distance: full up to far[0], easing down to far[2] of full by far[1]. */
export function falloff(w, dist) { const [a, b, min] = w.far; if (dist <= a) return 1; if (dist >= b) return min; return 1 - (1 - min) * ((dist - a) / (b - a)); }
export const dirFrom = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
