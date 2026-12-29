// Where the table games stand. The server and the browser both read them from here, so they always agree.
import { BUILT, DEEP, furniture } from "./plan.js";
import { height, homeAt, homeSide } from "./land.js";
import { GAMES } from "./tablegames.js";
const KIND = Object.fromEntries(Object.entries(GAMES).map(([k, g]) => [g.model, k])); KIND.pooltable = "pool"; const spot = (x, z, lift) => (typeof lift === "string" ? Number(lift.slice(1)) : lift === null ? Math.max(0, height(x, z)) : height(x, z) + (lift ?? 0));
/** Every table on the island: { id, k, x, y, z, q }. */
export const tables = () => [...BUILT, ...DEEP, ...furniture(spot)].filter(b => KIND[b[0]]).map(([m, x, z, q = 0, , lift]) => ({ id: `${KIND[m]}:${Math.round(x * 10)}:${Math.round(z * 10)}`, k: KIND[m], x, y: spot(x, z, lift), z, q }));
/** The tables among things that were put down later. Only ones about the usual size can be played on. */
export const placedTables = L => L.filter(e => KIND[e[1]] && e[6] > 0.85 && e[6] < 1.2).map(([id, m, x, y, z, deg]) => ({ id: `e:${id}`, k: KIND[m], x, y, z, q: deg / 90 }));
/** The ones people have in their own homes, written the way placed things are: L is [homestead, everything in it]. */
export const homeTables = L => L.flatMap(([slot, items]) => (homeSide(Number(slot)) === 1 ? [] : (items ?? []).filter(q => KIND[q[0]]).map(q => { const [ox, oz, oy] = homeAt(Number(slot)); return [`h${slot}.${Math.round(q[1] * 10)}.${Math.round(q[2] * 10)}.${Math.round(q[3] * 10)}`, q[0], ox + q[1], oy + q[2], oz + q[3], q[4] * 90, 1]; })));
/** From the table's own directions to the island's, and back. */
export const outOf = (t, a, b) => { const r = t.q * Math.PI / 2, c = Math.cos(r), s = Math.sin(r); return [t.x + a * c + b * s, t.z - a * s + b * c]; };
