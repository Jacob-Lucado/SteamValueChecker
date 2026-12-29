// The towers on Colossus as things to bump into: up while they're standing, gone once they aren't. The server and the browser both keep their own.
import { towers, wreckAt } from "./bigplan.js";
import { byId, planetHeight } from "./planets.js";
import { addSolid, dropSolid } from "./solid.js";
const all = new Map(); let last = 0;
/** now: real time in ms. */
export const makeTowers = () => now => { if (now - last < 1000) return; last = now; const P = byId("titan"); for (const b of towers()) { const w = wreckAt(b.i, now / 1000), stands = !w || w.up > 0.9, o = all.get(b.i); if (stands && !o) { const x = P.x + b.u, y = planetHeight(x, b.v), q = { t: 0, x0: x - b.w, x1: x + b.w, z0: b.v - b.d, z1: b.v + b.d, y0: y - 2, y1: y + b.h * 0.985 }; addSolid(q, q.x0, q.z0, q.x1, q.z1); all.set(b.i, q); } else if (!stands && o) { dropSolid(o); all.delete(b.i); } } };
