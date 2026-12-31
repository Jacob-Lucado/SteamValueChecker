// Maps for the places that aren't on the island's own map: the Underkeep, the yellow rooms, the build arena, Wobblewalk and space.
// The small map and the big one both draw from here.
import { KEEP, plan, doorOf, themeOf, DIR } from "./keep.js";
import { C, DOORS, N, WALLS, X0, Z0, cellAt } from "./yellow.js";
import { EDGE, PIT } from "./gear.js";
import { WOB } from "./wobble.js";
import { ORIGIN, REACH, isSpace } from "./galaxy.js";
const { hypot, max, abs } = Math;
const box = (g, x, z, w, d, c) => { g.fillStyle = c; g.fillRect(x - w / 2, z - d / 2, w, d); }, disc = (g, x, z, r, c) => { g.beginPath(); g.arc(x, z, r, 0, 7); g.fillStyle = c; g.fill(); }, ring = (g, x, z, r, c, w) => { g.beginPath(); g.arc(x, z, r, 0, 7); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
const path = (g, L, c, w) => { g.beginPath(); L.forEach(([x, z], i) => g[i ? "lineTo" : "moveTo"](x, z)); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };

// ----- the Underkeep: rooms you've been in, and the outline of the next one -----
const ROOM = { hall: ["#6f6488", "The way in", "home"], fight: ["#8a4650", "Fight", "g_sword"], traps: ["#7a6a3c", "Spikes", "warn"], runes: ["#3f6d8c", "Runes", "star"], loot: ["#8c7426", "Chest", "gift"], boss: ["#8c2440", "Whoever's in charge", "warn"] }; let kept = null;
function keep(X) {
  const v = X.keep.v, id = `${v.seed}.${v.floor}`; if (kept?.id !== id) kept = { id, P: plan(v.seed, v.floor) }; const P = kept.P, done = i => i < v.cur || i === v.cur && ["done", "open"].includes(v.st);
  return { id: "keep", name: `${KEEP.name}, floor ${v.floor}`, note: `${themeOf(v.floor).name}. Rooms show up here as you reach them.`, x: KEEP.x, z: KEEP.z, half: KEEP.pitch * 2 + 6, z0: 2.3, back: "#120d1e",
    draw(g, z) {
      for (const q of P) { if (q.i > v.cur + 1) continue; const next = q.i > v.cur, s = KEEP.half * 2; if (q.out !== null && q.i <= v.cur) { const [x, zz] = doorOf(q, q.out), [a, b] = DIR[q.out]; box(g, x, zz, a ? 5 : 4.4, b ? 5 : 4.4, done(q.i) ? "#b9a6e6" : "#d0453e"); }
        if (next) { g.setLineDash([2.4, 1.8]); g.strokeStyle = "#8f82b4"; g.lineWidth = 0.9; g.strokeRect(q.x - s / 2, q.z - s / 2, s, s); g.setLineDash([]); continue; }
        box(g, q.x, q.z, s, s, ROOM[q.kind][0]); g.strokeStyle = q.i === v.cur ? "#ffd84a" : "#d9ccff"; g.lineWidth = q.i === v.cur ? 1.3 : 0.7; g.strokeRect(q.x - s / 2, q.z - s / 2, s, s); for (const [a, b] of q.posts) box(g, q.x + a, q.z + b, 1.8, 1.8, "rgba(0,0,0,.42)");
        if (q.kind === "loot") box(g, q.x, q.z, 2.4, 1.7, v.chest || q.i < v.cur ? "#5a4a20" : "#ffd84a"); if (q.kind === "boss" && v.down) disc(g, q.x, q.z, 2, "#8affc0"); } void z;
    },
    pins: () => P.filter(q => q.i <= v.cur + 1).map(q => ({ t: "mark", i: q.i, x: q.x, z: q.z, name: ROOM[q.kind][1], sub: q.i > v.cur ? "Next one along." : done(q.i) ? "Cleared." : "You're in it.", ic: ROOM[q.kind][2], r: 12, c: q.i > v.cur ? "#4a4070" : ROOM[q.kind][0], k: "#fff" })) };
}

// ----- the yellow rooms: only what you've walked past -----
let seen = new Set(), wasIn = 0;
function yellow(X) {
  const now = performance.now(), [i, j] = cellAt(X.me.x, X.me.z); if (now - wasIn > 6000) seen = new Set(); wasIn = now; for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) if (a >= 0 && b >= 0 && a < N && b < N) seen.add(a * N + b);
  const has = (a, b) => a >= 0 && b >= 0 && a < N && b < N && seen.has(a * N + b), mid = N * C / 2, near = q => (q.k ? has(q.i, q.j) || has(q.i, q.j - 1) : has(q.i, q.j) || has(q.i - 1, q.j));
  return { id: "yellow", name: "The yellow rooms", note: "It fills in as you walk. One of the doors is the way out.", x: X0 + mid, z: Z0 + mid, half: mid + 4, z0: 3, back: "#1c1806",
    draw(g) {
      for (const c of seen) { const a = (c / N) | 0, b = c % N; g.fillStyle = "#b8a44a"; g.fillRect(X0 + a * C - 0.03, Z0 + b * C - 0.03, C + 0.06, C + 0.06); } g.strokeStyle = "#3a2f08"; g.lineWidth = 0.7; g.beginPath();
      for (const [x, z, k] of WALLS) { const a = Math.round((x - X0) / C), b = Math.round((z - Z0) / C); if (!near({ k, i: a, j: b })) continue; g.moveTo(x, z); g.lineTo(k ? x + C : x, k ? z : z + C); } g.stroke(); for (const d of DOORS) if (near(d)) box(g, d.x, d.z, d.k ? 2.4 : 1.2, d.k ? 1.2 : 2.4, "#fff3b0");
    },
    pins: () => DOORS.filter(near).map((d, n) => ({ t: "mark", i: n, x: d.x, z: d.z, name: "A door", sub: "Could be the way out. Could be a wall.", ic: "door", r: 11, c: "#fff3b0", k: "#3a2f08" })) };
}

// ----- the build arena: the walls, and everything anybody's put up -----
const PIECE = { wood: "#c89a5e", stone: "#aab0ba", iron: "#7f9ab8" };
function pit(X) {
  return { id: "pit", name: "Build arena", note: "Everything standing right now, from above.", x: PIT.x, z: PIT.z, half: PIT.r + 6, z0: 1.75, back: "#141c34",
    draw(g) {
      box(g, PIT.x, PIT.z, PIT.r * 2, PIT.r * 2, "#2c3b66"); g.strokeStyle = "rgba(255,255,255,.1)"; g.lineWidth = 0.3; g.beginPath(); for (let a = -PIT.r; a <= PIT.r; a += 8) { g.moveTo(PIT.x + a, PIT.z - PIT.r); g.lineTo(PIT.x + a, PIT.z + PIT.r); g.moveTo(PIT.x - PIT.r, PIT.z + a); g.lineTo(PIT.x + PIT.r, PIT.z + a); } g.stroke();
      for (const q of X.pieces?.values() ?? []) { const x = q.x * 4 + 2, z = q.z * 4 + 2; if (max(abs(x - PIT.x), abs(z - PIT.z)) > PIT.r + 2) continue; const c = PIECE[q.s] ?? "#c89a5e", a = q.r % 4; if (EDGE.has(q.k)) box(g, x + [0, -2, 0, 2][a], z + [-2, 0, 2, 0][a], a % 2 ? 0.8 : 4, a % 2 ? 4 : 0.8, "#fff"); else { g.globalAlpha = 0.75; box(g, x, z, 3.9, 3.9, c); g.globalAlpha = 1; } }
      g.strokeStyle = "#6fe8ff"; g.lineWidth = 1.2; g.strokeRect(PIT.x - PIT.r, PIT.z - PIT.r, PIT.r * 2, PIT.r * 2);
    }, pins: () => [] };
}

// ----- Wobblewalk: the way round, and the flags you've got -----
function wobble(X) {
  const K = X.wobble.course, v = X.wobble.v, at = v?.i ?? 0; if (!K) return null; const L = K.stops.map(s => [s.x, s.z]);
  return { id: "wobble", name: WOB.name, note: "Follow the line. Green's behind you, the bright ring is the next flag.", x: WOB.x, z: WOB.z, half: WOB.half + 14, z0: 2.1, back: "#5aa8e8",
    draw(g) {
      path(g, L, "rgba(255,255,255,.35)", 7); for (const o of K.things) box(g, o.x, o.z, o.k?.startsWith("pf_") ? 3.4 : 1.8, o.k?.startsWith("pf_") ? 3.4 : 1.8, o.c ?? "#d9c4ff"); path(g, L, "#2a1a50", 0.9); if (at) path(g, L.slice(0, at + 1), "#5fe07a", 1.6);
      K.stops.forEach((s, i) => { box(g, s.x, s.z, 6, 6, i <= at && v ? "#46b862" : i === K.stops.length - 1 ? "#ffcf33" : "#ffffff"); if (v && i === at + 1) ring(g, s.x, s.z, 5.6, "#ff3f92", 1.4); });
    },
    pins: () => K.stops.map((s, i) => ({ t: "mark", i, x: s.x, z: s.z, name: i === K.stops.length - 1 ? "The end" : i ? `Flag ${i}` : "The start", sub: v && i <= at ? "You've got this one." : "If you fall, you go back to the last flag you touched.", ic: "flag", r: 11, c: v && i <= at ? "#46b862" : "#fff", k: v && i <= at ? "#fff" : "#2a1a50" })) };
}

// ----- space: the whole system from above -----
const SUN = { hole: "#1a1026" };
function space(X) {
  const S = X.cosmos?.sys; if (!S) return null; const ox = ORIGIN.x, oz = ORIGIN.z, W = S.worlds.filter(w => !w.star), hue = `hsl(${(S.hue?.[0] ?? 0.12) * 360} 90% 66%)`;
  return { id: "space", name: S.name ?? "Space", note: "Your star, everything going round it, and you.", x: ox, z: oz, half: REACH, z0: 0.03, far: true, back: "#07061a",
    draw(g, z) {
      const px = 1 / z; for (const w of W) ring(g, ox, oz, hypot(w.at[0], w.at[2]), "rgba(140,170,255,.28)", px); g.fillStyle = "#7d7a92"; for (const o of S.rocks ?? []) g.fillRect(ox + o[0] - px, oz + o[2] - px, 2 * px, 2 * px);
      const s = max(S.size, 6 * px); disc(g, ox, oz, s * 1.7, "rgba(255,220,140,.2)"); disc(g, ox, oz, s, SUN[S.kind] ?? (S.s ? hue : "#ffd35a")); if (S.kind === "hole") ring(g, ox, oz, s * 1.2, "#ffb05a", 2 * px);
      for (const w of W) { const r = max(w.radius, 4.5 * px), x = ox + w.at[0], y = oz + w.at[2]; disc(g, x, y, r, w.ground?.[2] ?? w.ground?.[0] ?? "#8fb0ff"); ring(g, x, y, r, "#fff", 0.8 * px); }
      if (S.station) box(g, ox + S.station.at[0], oz + S.station.at[2], 7 * px, 7 * px, "#6ad8ff"); if (S.wreck) box(g, ox + S.wreck.at[0], oz + S.wreck.at[2], 5 * px, 5 * px, "#ff9a4a"); if (S.gate) ring(g, ox + S.gate[0], oz + S.gate[2], 5 * px, "#c58aff", 2 * px);
    },
    pins: () => [...W.map(w => ({ t: "mark", i: w.i, x: ox + w.at[0], z: oz + w.at[2], name: w.name, sub: w.sub ?? "Fly in close to land.", ic: "star", r: 12, c: w.ground?.[2] ?? "#8fb0ff", k: "#fff" })), ...(S.station ? [{ t: "mark", i: "st", x: ox + S.station.at[0], z: oz + S.station.at[2], name: S.station.name, sub: "A station. You can dock here.", ic: "home", r: 12, c: "#6ad8ff", k: "#14124a" }] : []), ...(S.wreck ? [{ t: "mark", i: "wr", x: ox + S.wreck.at[0], z: oz + S.wreck.at[2], name: "Something drifting", sub: "Nobody's answering.", ic: "help", r: 10, c: "#ff9a4a", k: "#3a1a00" }] : []), ...(S.gate ? [{ t: "mark", i: "gt", x: ox + S.gate[0], z: oz + S.gate[2], name: "The last ring", sub: "Nobody knows where it goes.", ic: "star", r: 12, c: "#c58aff", k: "#1a0a3a" }] : [])] };
}

/** The map for wherever you are, or null when the island's or the planet's own one is right. */
export function placeMap(X) {
  const me = X.me; if (X.yellow?.on) return yellow(X); if (X.keep?.v) return keep(X); if (isSpace(me.dim)) return space(X); if (me.dim) return null;
  if (me.pit) return pit(X); if (X.wobble?.here() && me.y > WOB.y - 12) return wobble(X); return null;
}
