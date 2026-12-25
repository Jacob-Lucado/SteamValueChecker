// Voxel Strike: more arenas and more ways to play. Shared by the server and the browser: only blocks and numbers here.
// Every arena is mirrored into four quarters, so no side has it easier. make() gets the block tools and the block kinds.
const mid = (y = 1) => [{ id: "A", x: 18.5, y: 1, z: 27.5 }, { id: "B", x: 27.5, y, z: 27.5 }, { id: "C", x: 37.5, y: 1, z: 27.5 }];
const edge = (box, B, h, cap) => {
  box(0, 0, 0, 55, 0, 55, B.FLOOR);
  for (const [x0, z0, x1, z1] of [[0, 0, 55, 0], [0, 55, 55, 55], [0, 0, 0, 55], [55, 0, 55, 55]]) box(x0, 1, z0, x1, h, z1, B.WALL);
  if (cap) for (let i = 0; i < 56; i++) if (i % 4 < 2) { box(i, h + 1, 0, i, h + 1, 0, cap); box(i, h + 1, 55, i, h + 1, 55, cap); box(0, h + 1, i, 0, h + 1, i, cap); box(55, h + 1, i, 55, h + 1, i, cap); }
};
export const MORE_MAPS = {
  frost: {
    name: "Frostbite Keep", blurb: "A snowed-in castle. Fight for the ice dais, or hold the ramparts.", points: mid(2),
    blue: [[6.5, 4, 6.5], [49.5, 4, 6.5], [15.5, 1, 4.5], [40.5, 1, 4.5], [24.5, 1, 4.5], [31.5, 1, 4.5], [5.5, 1, 13.5], [50.5, 1, 13.5]],
    make({ box, quad, B }) {
      edge(box, B, 5, B.WALL);
      box(22, 1, 22, 33, 1, 33, B.NEON);                                                   // the ice dais, and four towers of ice with beams across
      quad(22, 2, 22, 23, 6, 23, B.STONE); quad(24, 6, 22, 27, 6, 23, B.TRIM); quad(22, 6, 24, 23, 6, 27, B.TRIM); quad(22, 7, 22, 23, 7, 23, B.WALL);
      quad(3, 1, 3, 10, 3, 10, B.STONE); quad(3, 4, 3, 10, 4, 3, B.WALL); quad(3, 4, 3, 3, 4, 10, B.WALL); quad(10, 4, 10, 10, 4, 10, B.WALL); // corner keeps with a parapet
      for (let s = 0; s < 2; s++) { quad(11 + s, 1, 5, 11 + s, 2 - s, 8, B.STONE); quad(5, 1, 11 + s, 8, 2 - s, 11 + s, B.STONE); }
      quad(1, 1, 19, 3, 3, 27, B.STONE); quad(3, 4, 21, 3, 4, 24, B.WALL); for (let s = 0; s < 2; s++) quad(1, 1, 18 - s, 3, 2 - s, 18 - s, B.STONE); // side ramparts
      quad(12, 1, 20, 16, 2, 20, B.WALL); quad(12, 1, 21, 12, 2, 23, B.WALL); quad(20, 1, 10, 20, 2, 14, B.WALL);
      quad(14, 1, 14, 15, 2, 15, B.CRATE); quad(16, 1, 14, 16, 1, 14, B.CRATE); quad(25, 1, 15, 27, 1, 16, B.CRATE); quad(8, 1, 15, 9, 1, 16, B.CRATE); quad(20, 1, 3, 21, 1, 4, B.CRATE); quad(24, 1, 9, 24, 2, 11, B.WALL);
    }
  },
  candy: {
    name: "Candy Factory", blurb: "A three-layer cake in the middle and catwalks to jump off.", points: mid(3),
    blue: [[4.5, 1, 4.5], [51.5, 1, 4.5], [13.5, 1, 5.5], [42.5, 1, 5.5], [22.5, 1, 4.5], [33.5, 1, 4.5], [4.5, 1, 14.5], [51.5, 1, 14.5], [17.5, 4, 11.8]],
    make({ box, quad, B }) {
      edge(box, B, 4, B.TRIM);
      box(22, 1, 22, 33, 1, 33, B.STONE); box(24, 2, 24, 31, 2, 31, B.NEON);                // the cake, on cane pillars
      quad(22, 2, 22, 22, 7, 22, B.TRIM); quad(22, 8, 22, 27, 8, 23, B.PINK); quad(22, 8, 24, 23, 8, 27, B.PINK);
      quad(10, 3, 11, 27, 3, 12, B.PINK); quad(13, 1, 11, 13, 2, 11, B.TRIM); quad(20, 1, 12, 20, 2, 12, B.TRIM); quad(26, 1, 11, 26, 2, 11, B.TRIM); // catwalks
      for (let s = 0; s < 2; s++) { quad(9 - s, 1, 11, 9 - s, 2 - s, 12, B.PINK); quad(23, 1, 13 + s, 25, 2 - s, 13 + s, B.PINK); }
      quad(14, 4, 11, 16, 4, 11, B.WALL); quad(21, 4, 12, 22, 4, 12, B.WALL);
      quad(4, 1, 19, 7, 3, 22, B.STONE); quad(8, 1, 20, 8, 1, 21, B.CRATE); quad(3, 1, 19, 3, 2, 21, B.STONE);                                       // vats
      quad(12, 1, 23, 12, 2, 25, B.WALL); quad(15, 1, 18, 17, 2, 18, B.WALL); quad(20, 1, 17, 21, 1, 18, B.CRATE); quad(26, 1, 17, 27, 2, 18, B.WALL);
      quad(8, 1, 6, 9, 2, 7, B.CRATE); quad(17, 1, 5, 18, 1, 7, B.CRATE); quad(25, 1, 7, 27, 1, 7, B.WALL); quad(12, 1, 15, 13, 1, 16, B.CRATE); quad(1, 1, 9, 2, 1, 10, B.CRATE);
    }
  },
  neon: {
    name: "Neon Rooftops", blurb: "Rain, rooftops and billboards. Go over the top or stay in the alleys.", points: mid(1),
    blue: [[6.5, 3, 6.5], [49.5, 3, 6.5], [21.5, 4, 6.5], [34.5, 4, 6.5], [27.5, 1, 4.5], [15.5, 1, 4.5], [40.5, 1, 4.5], [4.5, 1, 15.5], [51.5, 1, 15.5]],
    make({ box, quad, B }) {
      edge(box, B, 6, null);
      quad(3, 1, 3, 13, 2, 13, B.STONE); quad(18, 1, 3, 25, 3, 9, B.STONE); quad(14, 2, 7, 17, 2, 9, B.PINK);                                         // roofs and the bridge between them
      quad(14, 1, 11, 14, 1, 13, B.STONE); quad(3, 1, 14, 6, 1, 14, B.STONE); for (let s = 0; s < 2; s++) quad(21, 1, 10 + s, 23, 2 - s, 10 + s, B.STONE);
      quad(9, 3, 4, 11, 4, 6, B.CRATE); quad(5, 3, 12, 8, 3, 12, B.WALL); quad(19, 4, 4, 20, 5, 5, B.CRATE); quad(24, 4, 8, 25, 4, 9, B.CRATE);
      quad(23, 1, 21, 25, 3, 21, B.NEON); quad(21, 1, 22, 21, 3, 23, B.NEON);                                                                         // billboards round the plaza
      quad(15, 4, 24, 20, 4, 27, B.PINK); quad(15, 1, 24, 15, 3, 24, B.TRIM); quad(20, 1, 24, 20, 3, 24, B.TRIM);                                      // a canopy over A and C
      quad(9, 1, 17, 10, 1, 18, B.CRATE); quad(17, 1, 14, 19, 2, 15, B.STONE); quad(4, 1, 19, 5, 3, 22, B.STONE); quad(25, 1, 14, 27, 1, 15, B.CRATE); quad(10, 1, 22, 10, 2, 25, B.WALL); quad(14, 1, 19, 15, 1, 19, B.CRATE);
    }
  },
  cove: {
    name: "Smuggler's Cove", blurb: "A stranded galleon. Take the deck, or sneak through the hull.", points: mid(4),
    blue: [[4.5, 2, 4.5], [51.5, 2, 4.5], [15.5, 1, 5.5], [40.5, 1, 5.5], [22.5, 1, 5.5], [33.5, 1, 5.5], [4.5, 1, 14.5], [51.5, 1, 14.5], [27.5, 1, 6.5]],
    make({ box, quad, B }) {
      edge(box, B, 4, B.WALL);
      quad(23, 1, 14, 27, 3, 27, B.PINK); quad(25, 1, 11, 27, 3, 13, B.PINK); quad(23, 4, 14, 23, 4, 22, B.GLASS); quad(25, 4, 11, 27, 4, 11, B.GLASS); // the ship and its rail
      quad(23, 1, 18, 27, 2, 20, B.AIR); for (let s = 0; s < 2; s++) quad(22 - s, 1, 24, 22 - s, 2 - s, 27, B.PINK);                                   // a way through the hull, gangplanks on
      quad(27, 4, 17, 27, 12, 17, B.TRIM); quad(23, 7, 17, 26, 11, 17, B.NEON); quad(25, 4, 20, 26, 4, 21, B.CRATE);
      quad(2, 1, 2, 12, 1, 12, B.PINK); quad(6, 2, 6, 10, 4, 10, B.STONE); quad(7, 2, 7, 9, 3, 9, B.AIR); quad(10, 2, 8, 10, 3, 8, B.AIR); quad(8, 2, 10, 8, 3, 10, B.AIR); // jetty and hut
      quad(14, 1, 16, 15, 2, 17, B.CRATE); quad(16, 1, 16, 16, 1, 16, B.CRATE); quad(8, 1, 18, 9, 1, 19, B.CRATE); quad(17, 1, 9, 18, 1, 10, B.CRATE); quad(13, 1, 21, 16, 1, 21, B.WALL); quad(3, 1, 20, 6, 2, 24, B.STONE); quad(11, 1, 23, 11, 2, 25, B.WALL); quad(19, 1, 13, 20, 2, 13, B.WALL);
    }
  }
};

// ---- ways to play ----
export const LADDER = ["rifle", "shotgun", "revolver", "bow", "sniper", "pistol", "blade"], PER_GUN = 2;
export const MODES = {
  dom: { name: "Team Domination", short: "Domination", goal: 400, blurb: "Hold A, B and C", help: "Hold A, B and C to score. Kills are worth 5." },
  tdm: { name: "Team Deathmatch", short: "Deathmatch", goal: 40, blurb: "First team to 40 kills", help: "Every kill is a point for your team." },
  ffa: { name: "Free-for-all", short: "Free-for-all", goal: 20, solo: true, blurb: "Everyone for themselves", help: "No teams. Everybody is a target." },
  gun: { name: "Gun Game", short: "Gun Game", goal: (LADDER.length - 1) * PER_GUN + 1, solo: true, blurb: "Two kills, next gun", help: "Two kills moves you to the next gun, and one with the blade wins it. Get bladed and you drop back a kill." },
  rail: { name: "Snipers Only", short: "Snipers", goal: 20, only: "sniper", blurb: "One shot, one kill", help: "Rail Snipers and nothing else. Every hit counts." }
};
export const MODE_LIST = Object.keys(MODES);
/** The gun somebody has to use in this mode, or null when it's their pick. */
export const gunFor = (mode, kills) => (MODES[mode]?.only ?? (mode === "gun" ? LADDER[Math.min(LADDER.length - 1, Math.floor(Math.max(0, kills) / PER_GUN))] : null));
