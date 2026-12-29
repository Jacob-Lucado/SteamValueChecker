// What's out in the open country on every planet, for anybody who flies over and looks down. The server and the game both read this.
import { rng, spots } from "./planets.js";
/** name, what it says when you get there, the things it's made of [model, across, up, lift, size, turn, tilt], and what's in it. */
export const FINDS = {
  hauler: { name: "Crashed hauler", say: "The crew got out. They left most of the cargo.", at: [["@wport.hauler", 0, 0, -1.6, 0.62, 0.5, 0.2], ["@ruins.junk", 13, 6, 0, 1.4, 1, 0]], pay: 90, dust: 8, glass: 1, goods: 5, smoke: 1 },
  fighter: { name: "Downed fighter", say: "Still warm. Nobody's come back for it.", at: [["@wport.fighter", 0, 0, -0.6, 0.9, 0.9, -0.22]], pay: 70, dust: 12, glass: 0, goods: 2, smoke: 1 },
  pod: { name: "Landing pod", say: "Somebody's supplies, dropped in the wrong place.", at: [["@wport.pod", 0, 0, 0, 1, 0.4, 0], ["@wport.kiosk", 7, 2, 0, 1, 2, 0]], pay: 60, dust: 6, glass: 0, goods: 6 },
  camp: { name: "Empty camp", say: "The kettle's still out. They'll be back. Probably.", at: [["@ruins.shack", 0, 0, 0, 1, 0.8, 0], ["@ruins.junk", 9, -5, 0, 1, 2, 0]], pay: 55, dust: 5, glass: 0, goods: 4 },
  ring: { name: "Standing ring", say: "It hums a note, and then it stops, like it's waiting for you to hum one back.", at: [["@art.ringstone", 0, 0, 0, 2.6, 0.2, 0], ["@art.ringstone", 11, 7, -1, 1.2, 1.4, 0.4]], pay: 50, dust: 6, glass: 2, goods: 0, glow: "#8affe0" },
  bloom: { name: "Crystal bloom", say: "They grow a finger's width every hundred years. These are taller than you.", at: [["@art.cluster", 0, 0, 0, 4.4, 0, 0], ["@art.cluster", 7, 4, 0, 2.4, 1, 0], ["@art.cluster", -6, 5, 0, 1.9, 2, 0]], pay: 45, dust: 14, glass: 1, goods: 0, glow: "#d69bff" },
  bones: { name: "Old bones", say: "Whatever this was, it was having a good life until it wasn't.", at: [["@art.ribs", 0, 0, 0, 3.6, 0.3, 0], ["@art.ribs", 3, 13, -1, 2.9, 0.4, 0]], pay: 50, dust: 4, glass: 1, goods: 3 },
  fuel: { name: "A gas station", say: "Out here. Open, somehow. The pumps are full of stardust.", at: [["@ruins.fuel", 0, 0, 0, 0.62, 0.6, 0]], pay: 40, dust: 24, glass: 0, goods: 0, glow: "#ffd27a" },
  nest: { name: "A nest", say: "Everything they've ever dragged home is in here.", at: [["@art.nest", 0, 0, 0, 4, 0, 0], ["@art.nest", 9, 6, 0, 2, 1, 0]], pay: 130, dust: 10, glass: 1, goods: 3, foes: 1 }
};
const KINDS = Object.keys(FINDS), had = new Map();
/** Everything there is to find on one planet: { i, k, x, y, z }. */
export function findsOf(P) {
  if (had.get(P.id)?.P === P) return had.get(P.id).L; const r = rng((P.seed ?? P.dim * 401) + 9), deck = []; while (deck.length < 14) deck.push(...KINDS.map(k => [r(), k]).sort((a, b) => a[0] - b[0]).map(q => q[1]).filter(k => !P.calm || k !== "nest")); if (had.size > 80) had.clear();
  const L = spots(P).map(([u, v, y], i) => ({ i, k: deck[i], x: P.x + u, y, z: v })); had.set(P.id, { P, L }); return L;
}
/** Who's guarding the nests, written the way a planet's dens are: [monster, how many, across, up, how far they roam]. */
export const guards = (P, kinds) => (kinds.length ? findsOf(P).filter(f => FINDS[f.k].foes).slice(0, 3).map((f, i) => [kinds[i % kinds.length], 3, f.x - P.x, f.z, 30]) : []);
