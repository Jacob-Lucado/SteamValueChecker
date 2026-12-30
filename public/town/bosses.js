// The altar on Blossom Ridge and the cosmonaut going round the planets: what the server and the game both need to know about them.
import { PLANETS } from "./planets.js";
/** Where the Ophanim's called from, and what the altar wants for it. */
export const ALTAR = { x: -256, z: -120, r: 4.5, wait: 30 * 60_000, stay: 10 * 60_000, rise: 6500 };
export const OFFERING = { void: 8, crystal: 30, gold: 15 };
/** The cosmonaut at some moment: one round every minute and a half, a little different on every planet. now: real time in ms. */
/** The cosmonaut on his rocket, a long way out between the planets. */
export function cosmoFar(now) { const a = now / 260_000 * 6.2832, r = 560 + Math.sin(now / 47_000) * 90; return { x: Math.cos(a) * r, y: 110 + Math.sin(now / 31_000) * 120, z: Math.sin(a) * r, yaw: Math.atan2(Math.sin(a), -Math.cos(a)) }; }
