// Where the hidden coin can go besides the island: out on the planets, and over in the other world. And the clues, which come out by themselves the longer it's been hidden.
import { height, placeAt } from "../public/town/land.js";
import { underAt } from "../public/town/under.js";
import { PLANETS, planetHeight } from "../public/town/planets.js";
import { boxesNear, groundAt } from "../public/town/solid.js";
import { inWire } from "../public/town/quarplan.js";
const { random, hypot, sin, cos, sqrt, abs } = Math, HOUR = 3600_000;
export const REALMS = PLANETS.filter(P => !P.star && !P.gate).map(P => [P.id, P.name]);
const wet = P => (P.lava ? P.lava + 0.8 : P.ice ? P.ice + 0.2 : P.sea ? P.sea + 0.3 : -99);
/** Somewhere on a planet you can walk up to: dry, not too steep, not inside anything, and not right by the ship. */
export function spotOn(id) {
  const P = PLANETS.find(q => q.id === id && !q.star); if (!P) return null; const edge = (P.EDGE ?? 160) * 0.86, [su, sv] = P.ship ?? [0, 112];
  for (let i = 0; i < 500; i++) { const a = random() * 6.283, d = sqrt(random()) * edge, u = cos(a) * d, v = sin(a) * d, x = P.x + u, y = planetHeight(x, v); if (y < wet(P) || hypot(u - su, v - sv) < 46 || P.id === "quar" && inWire(x, v, 40)) continue; if (abs(planetHeight(x + 1.5, v) - y) > 1.3 || abs(planetHeight(x, v + 1.5) - y) > 1.3) continue; if (boxesNear(x, v, 1.2).some(o => o.t !== 0 || (o.y0 < y + 2.4 && o.y1 > y + 0.4))) continue; return { x, y: y + 1.35, z: v, dim: P.dim }; }
  return null;
}
/** The same streets as home, on the other side of the gate. */
export function spotAcross(dry) { for (let i = 0; i < 300; i++) { const a = random() * 6.283, d = 40 + random() * 330, x = cos(a) * d, z = sin(a) * d; if (dry(x, z) && height(x, z) > 2) return { x, y: groundAt(x, z, height(x, z) + 1) + 1.35, z, dim: 1 }; } return null; }
const planet = c => PLANETS.find(P => P.dim === c.dim);
/** What it's called where the coin is. Only the owner sees this. */
export function whereIs(c) { const P = planet(c); if (P) return `on ${P.name} (${Math.round(c.x - P.x)}, ${Math.round(c.z)})`; if (c.dim === 1) return `on the other side (${Math.round(c.x)}, ${Math.round(c.z)})`; const u = underAt(c.x, c.y, c.z), g = placeAt(c.x, c.z); return `${u ? u.name : g ? `near ${g.name}` : "out in the wild"} (${Math.round(c.x)}, ${Math.round(c.z)})`; }
const RIDDLE = { pebble: "You'd only take one small step there, and it'd be a long one.", cinder: "Something with wings is sitting on everything around it.", glimmer: "It's cold there, and the stones sing back.", spore: "The trees there will bounce you.", hush: "Keep your voice down when you go looking.", scrap: "Everything there got thrown away once.", sugar: "You could eat your way to it.", quar: "They sealed the place off. Mind who you bump into." };
const side = (u, v) => `${v < -45 ? "north" : v > 45 ? "south" : ""}${u < -45 ? "west" : u > 45 ? "east" : ""}` || "middle";
/** Three clues, each giving away more than the last. */
export function clues(c) {
  const P = planet(c); if (P) return ["It isn't on the island. It isn't even on this planet.", RIDDLE[P.id] ?? `It's on ${P.name}.`, `It's on ${P.name}, over on the ${side(c.x - P.x, c.z)} side.`.replace("the middle side", "the flat bit in the middle")];
  if (c.dim === 1) return ["It's somewhere that looks a lot like home and isn't.", "You'll need the gate on Ember Isle.", `It's on the other side, ${side(c.x, c.z) === "middle" ? "near the middle" : `to the ${side(c.x, c.z)}`}.`];
  const u = underAt(c.x, c.y, c.z), g = placeAt(c.x, c.z), way = `${c.z < -100 ? "up north" : c.z > 100 ? "down south" : "around the middle"}${c.x < -100 ? ", over to the west" : c.x > 100 ? ", over to the east" : ""}`;
  return ["It's on the island somewhere.", u ? "It's somewhere under the ground." : height(c.x, c.z) < 0 ? "It's under the water." : "You can see the sky from it.", u ? `It's under the ground, ${way}.` : g ? `Somebody saw something shiny near ${g.name}.` : `It's out in the wild, ${way}.`];
}
/** How many clues are out by now: the first after six hours, then a day, then three. */
export const due = (c, now) => Math.min(3, Math.max(c.told ?? 0, [6, 24, 72].filter(h => now - c.hid > h * HOUR).length));
/** The best clue anybody's got so far. */
export const latest = (c, now) => { const n = due(c, now); return n ? clues(c)[n - 1] : null; };
