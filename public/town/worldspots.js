// Where something that happens to everybody happens on each world. The server and the game both work it out here, so they agree.
import { HEIGHTS, tideOf } from "./chaos.js";
import { byDim, landing, planetHeight } from "./planets.js";
import { ORIGIN, isSpace, starOf, system } from "./galaxy.js";
const { max, sin, cos, round } = Math, spots = new Map();
export const onPlanet = d => d > 2 && d < 1000 && !isSpace(d) && Boolean(byDim(d));
/** The middle of things on a world: the bottom of the plaza, a bit in front of where ships come down, or the middle of the system you're flying in. */
export function heart(d = 0) { if (d < 3) return [0, 12]; if (isSpace(d)) return [ORIGIN.x, 0]; const P = byDim(d); if (!P) return [0, 12]; let q = spots.get(P.id); if (!q) { const [x, , z] = landing(P); spots.set(P.id, q = [round(x), round(z)]); if (spots.size > 60) spots.delete(spots.keys().next().value); } return q; }
/** One prank as it looks from a world. null when it's only meant for somewhere else. */
export function here(c, d = 0) {
  if (!c) return null; if (isSpace(d) && c.k === "door" && (c.d ?? 0) === d) c = { ...c, d: -1 }; const at = c.d ?? 0; if (at === d) return c; if (c.only) return null; const [x, z] = heart(d), q = { ...c, x, z, d }; if (c.yaw !== undefined && onPlanet(d)) { q.x = x + round(sin(c.seed) * 9); q.z = z + round(cos(c.seed) * 9); q.y = round(planetHeight(q.x, q.z) * 10) / 10; } else if (c.yaw !== undefined && d < 3) { q.x = 5; q.z = -13; delete q.y; } else if (c.yaw !== undefined && isSpace(d)) { const S = system(starOf(d)); q.x = ORIGIN.x + S.door[0] * 0.8; q.y = ORIGIN.y + S.door[1] + 40; q.z = S.door[2] * 0.8; q.big = 1; } return q;
}
/** How high the water or the lava is on a world. On the island it comes up from the beach, on a planet from under the ground you landed on. */
export function tideIn(c, now, d = 0) {
  if (!onPlanet(d)) return tideOf(c, now); const P = byDim(d), sea = P.sea ?? 0; if (!c) return sea; const top = HEIGHTS[c.h]?.[1] ?? 17.6, k = tideOf(c, now) / top, [x, z] = heart(d), g = planetHeight(x, z), low = max(sea, g - 18); return k <= 0 ? sea : low + (g + { beach: -2.5, plaza: 3, roofs: 11, peaks: 26 }[c.h ?? "plaza"] - low) * k;
}
