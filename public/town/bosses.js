// The altar on Blossom Ridge and the cosmonaut going round the planets: what the server and the game both need to know about them.
import { PLANETS } from "./planets.js";
/** Where the Ophanim's called from, and what the altar wants for it. */
export const ALTAR = { x: -256, z: -120, r: 4.5, wait: 30 * 60_000, stay: 10 * 60_000, rise: 6500 };
export const OFFERING = { void: 8, crystal: 30, gold: 15 };
/** The cosmonaut at some moment: one round every minute and a half, a little different on every planet. now: real time in ms. */
export function cosmoAt(P, now) { const n = PLANETS.indexOf(P), a = now / 90_000 * 6.2832 * (n % 2 ? -1 : 1) + n * 1.9, r = 74 + Math.sin(now / 21_000 + n) * 12, u = Math.cos(a), v = Math.sin(a); return { x: P.x + u * r, y: 92 + Math.sin(now / 9000 + n * 2) * 7, z: v * r, yaw: Math.atan2(v, -u) + (n % 2 ? Math.PI : 0) }; }
