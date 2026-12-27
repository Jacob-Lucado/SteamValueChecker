// Where the table games stand. The server and the browser both read them from here, so they always agree.
import { BUILT, DEEP, furniture } from "./plan.js";
import { height } from "./land.js";
import { GAMES } from "./tablegames.js";
const KIND = Object.fromEntries(Object.entries(GAMES).map(([k, g]) => [g.model, k])), spot = (x, z, lift) => (typeof lift === "string" ? Number(lift.slice(1)) : lift === null ? 0 : height(x, z) + (lift ?? 0));
/** Every table on the island: { id, k, x, y, z, q }. */
export const tables = () => [...BUILT, ...DEEP, ...furniture(spot)].filter(b => KIND[b[0]]).map(([m, x, z, q = 0, , lift]) => ({ id: `${KIND[m]}:${Math.round(x * 10)}:${Math.round(z * 10)}`, k: KIND[m], x, y: spot(x, z, lift), z, q }));
/** From the table's own directions to the island's, and back. */
export const outOf = (t, a, b) => { const r = t.q * Math.PI / 2, c = Math.cos(r), s = Math.sin(r); return [t.x + a * c + b * s, t.z - a * s + b * c]; };
