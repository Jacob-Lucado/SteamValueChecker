// The strange door and what's behind it. Everybody who opens it lands in the same rooms; the way out moves every time.
import { isSpace } from "../public/town/galaxy.js";
import { here, onPlanet } from "../public/town/worldspots.js";
import { DOORS, N, START, Y0, cellAt, mid, within } from "../public/town/yellow.js";
const { random, floor, hypot } = Math, DEN = -7, HOUNDS = 9, ALL = HOUNDS + 1;

export function makeYellow({ cosmos, emit, send, flip, spawn, progress, addCredits, addXp, floorAt }) {
  const inside = T => [...T.players.values()].filter(p => p.dim === 2), alive = T => T.mobs.filter(m => m.den === DEN && m.st !== 3), door = T => { const c = T.chaos?.get("door"); return c && Date.now() < c.end ? c : null; }, doorFor = (T, p) => here(door(T), p.dim ?? 0);
  const tell = (T, p) => send(p, { t: "yellow", left: alive(T).length, all: T.rooms.all, exit: T.rooms.exit });
  function fill(T) { // the first one in wakes them up
    T.rooms = { exit: floor(random() * DOORS.length), all: ALL, was: -1, clear: 0 }; const used = new Set();
    for (let n = 0; n < ALL; n++) { let i, j, k = 0; do { i = floor(random() * N); j = floor(random() * N); } while (k++ < 80 && (used.has(i * N + j) || hypot(i - 5, j - 5) < (n === HOUNDS ? 4 : 3))); used.add(i * N + j); const [x, z] = mid(i, j), m = { i: T.mid++, k: n === HOUNDS ? "clump" : n ? "hollow" : "hollowking", den: DEN, r: 80, dim: 2, night: false, hx: x, hz: z, hy: Y0, tint: 0, once: true, el: false }; spawn(T, m); Object.assign(m, { x, z, y: Y0, el: false, hp: m.hp }); }
  }
  const place = (T, p, x, y, z, yaw) => { Object.assign(p, { x, y, z, lastIn: 0, still: [x, y, z] }); send(p, { t: "warp", x, y, z, yaw }); };
  function enter(T, p) {
    const c = doorFor(T, p); if (!c || p.dead || p.run || p.pit || p.heat || p.dim && !onPlanet(p.dim) && !c.big || p.duel || p.bot || (c.big ? hypot(p.x - c.x, p.y - c.y, p.z - c.z) > 140 : hypot(p.x - c.x, p.z - c.z) > 5.5)) return; if (!inside(T).length) { T.mobs = T.mobs.filter(m => m.den !== DEN); fill(T); }
    p.back = [p.x, p.y, p.z]; p.backDim = p.dim ?? 0; flip(T, p, 2); const a = random() * 6.28; place(T, p, START[0] + Math.cos(a), START[1], START[2] + Math.sin(a), random() * 6.28); p.safe = Date.now() + 3500; tell(T, p); progress(T, p, "yellowin");
  }
  /** Puts somebody back where they came from. how: exit, clear, or sent. */
  function out(T, p, how = "sent") {
    if (p.dim !== 2) return; const b = p.back ?? [0, floorAt(0, -20, 60) + 0.6, -20]; p.back = null; const from = p.backDim; p.backDim = 0; if (isSpace(from)) { cosmos().beside(T, p, { dim: from, x: b[0], y: b[1], z: b[2] + 160, yaw: 0 }); send(p, { t: "yellow", off: how }); return; } flip(T, p, onPlanet(from) ? from : 0); place(T, p, b[0], b[1] + 0.3, b[2]); p.safe = Date.now() + 4000; send(p, { t: "yellow", off: how }); if (how === "sent") return;
    const n = how === "clear" ? 120 : 60; send(p, { t: "paid", credits: addCredits(p.id, n) }); addXp(T, p, how === "clear" ? 250 : 150); progress(T, p, "yellow"); if (how === "clear") progress(T, p, "yellowclear"); emit(T, { e: "say", text: `${p.name} made it out of the yellow rooms` });
  }
  return {
    enter, out, start: () => [START[0], START[1], START[2]], empty: T => { for (const p of inside(T)) out(T, p); },
    /** Somebody tries a door in there. */
    knock(T, p, i) { const d = DOORS[i]; if (p.dim !== 2 || !d || p.dead || hypot(p.x - d.x, p.z - d.z) > 3.4) return; if (i === T.rooms?.exit) out(T, p, "exit"); else send(p, { t: "yellow", shut: i }); },
    tick(T, now) {
      const L = inside(T); if (!L.length) { if (T.rooms) { T.rooms = null; T.mobs = T.mobs.filter(m => m.den !== DEN); } return; } if (!T.rooms) fill(T); const n = alive(T).length;
      for (const p of L) if (!p.dead && !within(p.x, p.y, p.z)) { const [i, j] = cellAt(p.x, p.z), [x, z] = mid(i, j); place(T, p, x, Y0 + 0.1, z); }
      if (n !== T.rooms.was) { T.rooms.was = n; for (const p of L) tell(T, p); if (!n) T.rooms.clear = now + 3500; } if (!n && T.rooms.clear && now > T.rooms.clear) for (const p of L) if (!p.dead) out(T, p, "clear");
    }
  };
}
