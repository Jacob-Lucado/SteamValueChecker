// Ships you put together a piece at a time: what the pieces are, how they fit, and what the finished thing can do. The server reads this too.
const { round, min, max, abs } = Math, span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
/** How far out from the middle you can build, and how much there can be of it. */
export const ROOM = { x: 5, y0: -3, y1: 4, z: 7, most: 70 }, CELL = 1.1, YARDS = 8;
const P = (name, say, tab, [x, y, z], price, mass, does = {}, more = {}) => ({ name, say, tab, x, y, z, price, mass, ...does, ...more });
// Never change the order: a saved ship remembers its pieces by where they are in this list. New ones go on the end.
export const KIT = {
  block: P("Block", "Plain hull. Everything starts here", "hull", [[0, 0], [0, 0], [0, 0]], 8, 1, { hp: 6, hold: 1 }),
  beam: P("Long block", "Three blocks in one", "hull", [[0, 0], [0, 0], [0, 2]], 20, 2.6, { hp: 17, hold: 3 }),
  deck: P("Deck", "Wide and flat, two long", "hull", [[-1, 1], [0, 0], [0, 1]], 40, 5, { hp: 32, hold: 7 }),
  nose: P("Nose", "Pointy end goes first", "hull", [[0, 0], [0, 0], [0, 1]], 18, 1.4, { hp: 8 }),
  prow: P("Wide nose", "A front end for a big ship", "hull", [[-1, 1], [0, 0], [0, 1]], 40, 3.6, { hp: 26 }),
  ramp: P("Front slope", "Climbs toward the back", "hull", [[0, 0], [0, 0], [0, 0]], 8, 0.6, { hp: 4 }),
  back: P("Back slope", "Comes down toward the back", "hull", [[0, 0], [0, 0], [0, 0]], 8, 0.6, { hp: 4 }),
  tail: P("Tail", "Narrows off to nothing", "hull", [[0, 0], [0, 0], [0, 1]], 16, 1.2, { hp: 7 }),
  bubble: P("Bubble cockpit", "Good view of whatever's about to hit you", "pit", [[0, 0], [0, 0], [0, 1]], 40, 1.6, { hp: 8, pit: 1 }),
  bridge: P("Bridge", "Room for the crew you haven't got", "pit", [[-1, 1], [0, 0], [0, 1]], 110, 4.6, { hp: 34, pit: 1, sh: 14, range: 8 }),
  needle: P("Needle cockpit", "Three long and very sharp", "pit", [[0, 0], [0, 0], [0, 2]], 80, 1.9, { hp: 10, pit: 1, turn: 0.25 }),
  jet: P("Jet", "Small, cheap and it works", "engine", [[0, 0], [0, 0], [0, 0]], 40, 1.4, { push: 8 }),
  burner: P("Burner", "Twice as long, more than twice as loud", "engine", [[0, 0], [0, 0], [0, 1]], 110, 2.8, { push: 19 }),
  titan: P("Titan drive", "Three wide, three high. Needs a big ship round it", "engine", [[-1, 1], [-1, 1], [0, 1]], 520, 15, { push: 84, hp: 24 }),
  stub: P("Short wing", "Keeps it steady", "wing", [[0, 1], [0, 0], [0, 1]], 24, 0.8, { hp: 4, turn: 0.1 }, { side: true }),
  wing: P("Long wing", "Four out and three deep", "wing", [[0, 3], [0, 0], [0, 2]], 60, 2, { hp: 9, turn: 0.2 }, { side: true }),
  blade: P("Blade wing", "Swept forward. Turns on a coin", "wing", [[0, 2], [0, 0], [0, 2]], 85, 1.4, { hp: 5, turn: 0.3 }, { side: true }),
  fin: P("Fin", "Stands up. Looks fast parked", "wing", [[0, 0], [0, 1], [0, 1]], 24, 0.7, { hp: 3, turn: 0.12 }),
  tip: P("Wing tip", "With a light on it, so nobody clips you", "wing", [[0, 0], [0, 0], [0, 1]], 16, 0.5, { hp: 2, turn: 0.05 }, { side: true }),
  cannon: P("Cannon", "One barrel", "gun", [[0, 0], [0, 0], [0, 1]], 70, 1.3, { gun: 0.42 }),
  twin: P("Twin cannon", "Two barrels, stacked", "gun", [[0, 0], [0, 0], [0, 1]], 140, 1.9, { gun: 0.7 }),
  lance: P("Lance", "Four long. One very bad day for somebody", "gun", [[0, 0], [0, 0], [0, 3]], 320, 3.4, { gun: 1.25 }),
  turret: P("Turret", "Sits on top and thinks for itself", "gun", [[0, 0], [0, 0], [0, 0]], 110, 1.5, { gun: 0.5, hp: 4 }),
  core: P("Shield core", "The blue thing that keeps you alive", "kit", [[0, 0], [0, 0], [0, 0]], 95, 1.6, { sh: 34 }),
  crate: P("Cargo pod", "Somewhere to put it all", "kit", [[0, 0], [0, 0], [0, 0]], 24, 0.9, { hold: 11 }),
  box: P("Container", "Three pods long", "kit", [[0, 0], [0, 0], [0, 2]], 65, 2.6, { hold: 36, hp: 8 }),
  coil: P("Warp coil", "Jump to stars further away", "kit", [[0, 0], [0, 0], [0, 1]], 150, 1.9, { range: 22 }),
  ring: P("Halo ring", "Goes round the hull and folds space", "kit", [[-2, 2], [-2, 2], [0, 0]], 620, 6, { range: 60, sh: 10 }, { ring: true }),
  dish: P("Dish", "Hears things a long way off", "kit", [[0, 0], [0, 0], [0, 0]], 45, 0.7, { range: 9 }),
  mast: P("Mast", "Mostly for the light on top", "look", [[0, 0], [0, 1], [0, 0]], 14, 0.3, { range: 2 }),
  solar: P("Solar wing", "Quiet, clean, a bit delicate", "look", [[0, 2], [0, 0], [0, 1]], 50, 0.8, { sh: 9 }, { side: true }),
  strip: P("Light strip", "Glows. That's the whole job", "look", [[0, 0], [0, 0], [0, 0]], 12, 0.3, {}),
  spikes: P("Spikes", "Says a lot about you", "look", [[0, 0], [0, 0], [0, 0]], 16, 0.7, { hp: 5 }),
  shard: P("Wreck shard", "Humming, and nobody knows why", "found", [[0, 0], [0, 1], [0, 0]], 60, 0.8, { sh: 26, gun: 0.16 }, { need: ["wr", 3, "Search 3 wrecks out in space"] }),
  eye: P("Old eye", "Came off one of the old rings. It follows people", "found", [[0, 0], [0, 0], [0, 0]], 120, 0.8, { range: 34, sh: 12 }, { need: ["rings", 3, "Read 3 of the old rings"] }),
  heart: P("Lantern heart", "Burns like a small star", "found", [[0, 0], [0, 0], [0, 1]], 500, 2, { push: 38, sh: 20 }, { need: ["mid", 1, "Get to The Middle"] })
};
export const IDS = Object.keys(KIT), TABS = [["hull", "Hull"], ["pit", "Cockpits"], ["engine", "Engines"], ["wing", "Wings"], ["gun", "Guns"], ["kit", "Gear"], ["look", "Looks"], ["found", "Found"]];
/** What a piece can be painted. The first two follow the paint shop. */
export const COATS = ["Body paint", "Trim paint", "Dark metal", "Steel", "Gold", "White", "Red", "Blue", "Green"], COAT = ["", "", "#23262f", "#7c8496", "#d8a84a", "#f0f2f8", "#d8362c", "#2f6ae0", "#3fae5a"];

/** One piece: { k, x, y, z, r: which way up in quarter turns, c: its coat }. */
export const encode = L => L.map(p => IDS.indexOf(p.k).toString(36) + (p.x + ROOM.x).toString(36) + (p.y - ROOM.y0).toString(36) + (p.z + ROOM.z).toString(36) + (p.r + p.c * 4).toString(36)).join("");
export function decode(s) {
  s = String(s ?? ""); if (!s || s.length % 5 || s.length > ROOM.most * 5 || !/^[0-9a-z]+$/.test(s)) return null; const L = [];
  for (let i = 0; i < s.length; i += 5) { const [k, x, y, z, q] = [...s.slice(i, i + 5)].map(v => parseInt(v, 36)); if (!IDS[k] || q >= COATS.length * 4) return null; const p = { k: IDS[k], x: x - ROOM.x, y: y + ROOM.y0, z: z - ROOM.z, r: q % 4, c: q >> 2 }; if (x > ROOM.x * 2 || p.y > ROOM.y1 || z > ROOM.z * 2) return null; L.push(p); } return L;
}
const turned = (x, y, r) => (r === 1 ? [-y, x] : r === 2 ? [-x, -y] : r === 3 ? [y, -x] : [x, y]);
/** Every square a piece takes up. */
export function cells(p) { const K = KIT[p.k], out = []; for (const x of span(...K.x)) for (const y of span(...K.y)) { if (K.ring && (abs(x) === 1 && abs(y) === 1 || !x && !y)) continue; const [a, b] = turned(x, y, p.r); for (const z of span(...K.z)) out.push([p.x + a, p.y + b, p.z + z]); } return out; }
export const keyOf = (x, y, z) => `${x},${y},${z}`, inRoom = ([x, y, z]) => abs(x) <= ROOM.x && y >= ROOM.y0 && y <= ROOM.y1 && abs(z) <= ROOM.z;
/** The same piece on the other side of the ship. Null if it sits on the middle line already. */
export function mirrored(p) { const q = { ...p, x: -p.x, r: (KIT[p.k].side ? [2, 1, 0, 3] : [0, 3, 2, 1])[p.r] }; if (q.x === p.x && (q.r === p.r || !KIT[p.k].side)) return null; const a = new Set(cells(p).map(c => keyOf(...c))); return cells(q).some(c => a.has(keyOf(...c))) ? null : q; }
export function fits(L, p) { const C = cells(p); if (!C.every(inRoom)) return false; const have = new Set(L.flatMap(q => cells(q).map(c => keyOf(...c)))); return !C.some(c => have.has(keyOf(...c))); }

/** What's stopping it from flying. An empty list is a ship. */
export function wrong(L) {
  const out = [], map = new Map(); if (!L?.length) return ["There's nothing here yet"]; if (L.length > ROOM.most) return [`That's more than ${ROOM.most} pieces`];
  for (let i = 0; i < L.length; i++) for (const c of cells(L[i])) { const k = keyOf(...c); if (!inRoom(c)) return ["Something's sticking out of the yard"]; if (map.has(k)) return ["Two pieces are in the same spot"]; map.set(k, i); }
  const pits = L.filter(p => KIT[p.k].pit).length; if (!pits) out.push("It needs a cockpit"); else if (pits > 1) out.push("One cockpit's plenty"); if (!L.some(p => KIT[p.k].push)) out.push("It needs an engine");
  const seen = new Set([0]), go = [0]; while (go.length) for (const [x, y, z] of cells(L[go.pop()])) for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const n = map.get(keyOf(x + a, y + b, z + c)); if (n !== undefined && !seen.has(n)) { seen.add(n); go.push(n); } } if (seen.size < L.length) out.push("Part of it isn't joined on");
  for (const [i, p] of L.entries()) { const K = KIT[p.k], C = cells(p); if (K.push && C.some(([x, y, z]) => z === p.z + K.z[1] && map.has(keyOf(x, y, z + 1)))) { out.push(`Something's right behind ${K.name === "Jet" ? "a jet" : "an engine"}`); break; } if (K.gun && K.tab === "gun" && K.z[1] && (map.get(keyOf(p.x, p.y, p.z - 1)) ?? i) !== i) { out.push("A gun's pointing at your own ship"); break; } } return out;
}
export const worth = L => L.reduce((n, p) => n + KIT[p.k].price, 0);
/** Pieces in it that somebody hasn't earned yet. got: { wr, rings, mid }. */
export const locked = (L, got) => [...new Set(L.map(p => p.k))].filter(k => KIT[k].need && (Number(got[KIT[k].need[0]]) || 0) < KIT[k].need[1]);

const known = new Map();
/** What a ship made of these does, in the same numbers the ones off the shelf use. */
export function kitStats(code) {
  let s = known.get(code); if (s) return s; const L = decode(code) ?? [], sum = k => L.reduce((n, p) => n + (KIT[p.k][k] ?? 0), 0), mass = max(1, sum("mass")), soft = (v, k, top) => top * (1 - Math.exp(-v * k / top)), wide = L.reduce((n, p) => max(n, ...cells(p).map(c => abs(c[0]))), 0);
  s = { hull: round(45 + soft(sum("hp"), 1.1, 230)), shield: round(25 + soft(sum("sh"), 1.15, 200)), speed: min(1.36, max(0.55, 0.55 + 0.5 * sum("push") / (mass * 0.9 + 4))), gun: 0.25 + soft(sum("gun"), 1.08, 2.3), hold: round(12 + soft(sum("hold"), 1.08, 190)), range: round(soft(sum("range"), 1.1, 110)), turn: min(3.9, max(1.6, 3.3 - mass * 0.026 + min(0.9, sum("turn")) - wide * 0.03)), mass: round(mass * 10) / 10, push: sum("push") };
  known.set(code, s); if (known.size > 300) known.delete(known.keys().next().value); return s;
}

// ---------- somewhere to start from ----------
export const make = (...L) => L.flatMap(([k, x, y, z, c = 0, r = 0, two = false]) => { const p = { k, x, y, z, r, c }, m = two ? mirrored(p) : null; return m ? [p, m] : [p]; });
export const PLANS = {
  sparrow: ["Sparrow", "Small and honest", encode(make(["nose", 0, 0, -4], ["bubble", 0, 0, -2], ["beam", 0, 0, 0], ["block", 1, 0, 1, 1, 0, true], ["jet", 1, 0, 2, 2, 0, true], ["stub", 2, 0, 0, 0, 0, true], ["tip", 4, 0, 1, 1, 0, true], ["fin", 0, 1, 1, 1], ["cannon", 1, 0, -1, 2, 0, true]))],
  hauler: ["Packhorse", "Carries everything, slowly", encode(make(["prow", 0, 0, -5], ["bridge", 0, 1, -3], ["deck", 0, 0, -3], ["deck", 0, 0, -1], ["deck", 0, 0, 1], ["box", 2, 0, -2, 1, 0, true], ["box", 2, 1, -2, 3, 0, true], ["box", 0, 1, -1, 1], ["core", 2, 0, 1, 0, 0, true], ["burner", 1, 0, 3, 2, 0, true], ["jet", 0, 0, 3, 2], ["dish", 0, 2, -2, 5], ["cannon", 1, -1, -4, 2, 0, true]))],
  wasp: ["Wasp", "All guns and opinions", encode(make(["needle", 0, 0, -4], ["beam", 0, 0, -1], ["core", 0, 0, 2, 2], ["block", 1, 0, 0, 1, 0, true], ["twin", 1, 0, -2, 2, 0, true], ["blade", 2, 0, -1, 0, 0, true], ["burner", 1, 0, 1, 2, 0, true], ["cannon", 3, -1, -1, 2, 0, true], ["fin", 1, 1, 1, 1, 0, true], ["strip", 0, 1, 0, 1]))]
};
