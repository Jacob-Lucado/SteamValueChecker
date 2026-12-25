// The circuits in Desk Derby GP: where the road goes, how high it is, and what's on it. The browser drives on this and
// the server keeps laps and bots on it, so both read the same file. No drawing in here.
export const LAPS = 3, HALF = 7.2, WALL = 8.3; // half the road, and how far from the middle the rail is
const rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// corners of each lap: x, z, height. The start line is at the first one, heading for the second.
export const TRACKS = [
  { id: "desk", name: "Desktop Loop", about: "Fast and flowing, with a hop over the hill", grip: 1, pts: [[0, 0, 0.4], [0, -62, 0.4], [6, -118, 2.5], [40, -154, 5.5], [88, -148, 5.5], [112, -108, 3], [92, -66, 0.8], [104, -22, 0.4], [146, 6, 0.4], [150, 56, 1.5], [116, 88, 3], [74, 84, 2], [44, 104, 0.8], [8, 92, 0.4], [-2, 46, 0.4]] },
  { id: "floor", name: "Neon Knot", about: "Tight turns, and a bridge over your own road", grip: 1, pts: [[0, 0, 0.4], [0, -58, 0.4], [20, -104, 0.4], [70, -112, 0.4], [96, -74, 0.4], [70, -36, 1.5], [18, -28, 7.6], [-34, -30, 7.6], [-74, -52, 5], [-112, -28, 2], [-104, 20, 0.4], [-62, 30, 0.4], [-50, 70, 0.4], [-14, 84, 0.4], [4, 46, 0.4]] },
  { id: "fridge", name: "Freezer Burn", about: "Long icy sweepers. Start your drift early", grip: 0.62, pts: [[0, 0, 0.4], [0, -80, 0.4], [-20, -142, 3], [-76, -168, 7], [-132, -138, 9], [-148, -78, 6], [-112, -34, 2.5], [-122, 22, 0.6], [-160, 70, 0.4], [-134, 122, 0.4], [-74, 128, 1.6], [-36, 90, 2.6], [-2, 60, 1.2]] },
  { id: "pc", name: "Motherboard Mile", about: "The fastest one. A climb, a big drop and a chicane", grip: 1, pts: [[0, 0, 0.4], [0, -90, 0.4], [18, -150, 0.4], [72, -178, 4], [128, -150, 9], [138, -92, 11], [112, -46, 8], [124, 4, 2.5], [160, 48, 0.4], [142, 100, 0.4], [98, 116, 0.4], [60, 98, 0.4], [26, 108, 0.4], [-4, 82, 0.4], [-8, 38, 0.4]] },
  { id: "sky", name: "RGB Skyway", about: "A rainbow in space, and half of it has no rails", grip: 0.95, tilt: 0.3, open: [[0.12, 0.23], [0.37, 0.5], [0.6, 0.73], [0.83, 0.9]], pts: [[0, 0, 4], [0, -80, 4], [20, -138, 7], [72, -160, 13], [124, -134, 19], [134, -76, 23], [92, -40, 24], [30, -36, 22], [-36, -44, 19], [-88, -76, 17], [-138, -52, 12], [-140, 6, 8], [-96, 40, 6], [-88, 92, 5], [-44, 112, 4], [-4, 76, 4]] },
  { id: "cove", look: 5, name: "Sandcastle Speedway", about: "A boardwalk by the sea. Wide, sunny and quick", grip: 0.95, pts: [[0, 0, 0.4], [0, -70, 0.4], [26, -124, 0.4], [84, -134, 2], [124, -100, 4.5], [168, -86, 5.5], [204, -48, 3.5], [196, 8, 1], [150, 30, 0.4], [120, 70, 0.4], [142, 122, 0.4], [104, 156, 0.4], [44, 140, 1.4], [18, 96, 1.4], [0, 50, 0.4]] },
  { id: "sugar", look: 6, name: "Sugar Rush", about: "Chocolate road, sticky corners and one long slide", grip: 0.9, pts: [[0, 0, 0.4], [0, -56, 0.4], [-28, -98, 0.4], [-82, -100, 2.5], [-108, -58, 6], [-90, -12, 8.5], [-116, 34, 7], [-158, 62, 4], [-150, 112, 1.5], [-98, 124, 0.4], [-64, 88, 0.4], [-24, 104, 0.4], [18, 122, 0.4], [40, 84, 0.4], [10, 46, 0.4]] },
  { id: "books", look: 7, name: "Backlog Bend", about: "A red carpet between the shelves. Mind the tight ones", grip: 1, pts: [[0, 0, 0.4], [0, -60, 0.4], [30, -96, 0.4], [30, -146, 0.4], [70, -176, 1.5], [112, -150, 3], [106, -98, 3], [70, -66, 1.5], [76, -20, 0.4], [122, 0, 0.4], [130, 48, 0.4], [92, 74, 0.4], [48, 56, 0.4], [26, 90, 0.4], [-14, 92, 0.4], [-14, 44, 0.4]] },
  { id: "deep", look: 8, name: "Coral Current", about: "Down on the seabed, where everything slides a little", grip: 0.72, pts: [[0, 0, 0.4], [0, -86, 0.4], [30, -140, 2], [88, -152, 5], [138, -120, 8], [150, -62, 8], [114, -22, 5], [62, -14, 2.2], [46, 34, 0.4], [82, 74, 0.4], [80, 126, 0.4], [32, 152, 0.4], [-20, 132, 0.4], [-32, 80, 0.4], [-10, 40, 0.4]] },
  { id: "rust", look: 9, name: "Cog Works", about: "Steel plates, a flyover and no room for mistakes", grip: 1, pts: [[0, 0, 0.4], [0, -74, 0.4], [-34, -122, 0.4], [-94, -124, 0.4], [-128, -80, 0.4], [-108, -32, 1.6], [-54, -26, 7.4], [6, -34, 9.4], [66, -30, 7.4], [110, -58, 3.4], [152, -30, 0.8], [146, 26, 0.4], [98, 46, 0.4], [80, 94, 0.4], [30, 104, 0.4], [2, 56, 0.4]] },
  { id: "cloud", look: 10, name: "Cloudtop Run", about: "Marble in the sky, with long stretches and no rails", grip: 1, tilt: 0.28, float: 1, open: [[0.1, 0.2], [0.4, 0.5], [0.66, 0.76]], pts: [[0, 0, 3], [0, -96, 3], [-24, -160, 6], [-84, -186, 11], [-146, -160, 16], [-168, -96, 19], [-134, -40, 20], [-72, -30, 18], [-52, 26, 14], [-92, 72, 10], [-88, 132, 7], [-34, 154, 5], [14, 122, 3.6], [8, 62, 3]] },
  { id: "neon", look: 11, name: "Neon Strip Sprint", about: "Wet streets at night. The longest straights of them all", grip: 0.86, pts: [[0, 0, 0.4], [0, -120, 0.4], [16, -186, 0.4], [70, -214, 1.5], [122, -186, 3], [130, -124, 3], [92, -84, 1.5], [96, -30, 0.4], [150, -12, 0.4], [206, -34, 0.4], [246, 2, 0.4], [228, 56, 0.4], [168, 68, 0.4], [104, 64, 0.4], [46, 94, 0.4], [6, 66, 0.4]] }
];
const SOLID = [["dice", "sodag", "sodan", "book"], ["cup", "tokens", "stick", "popcorn"], ["ice", "cheese", "sauce", "carrot"], ["capac", "sink", "chip", "capac"], ["dice", "pad", "dicered", "dice"], ["rocks", "coral_a", "bones", "coral_c"], ["drops", "lolly_a", "drops_b", "lolly_b"], ["book_a", "candles", "book_b", "lantern"], ["coral_a", "rocks", "coral_b", "rocks"], ["gears", "pipes", "gears", "rocks"], ["pillar", "cloudpuff", "cryst_b", "cloudpuff"], ["cryst_a", "sign_b", "monolith", "sign_a"]], SMASH = [["keys", "domino"], ["pin", "ghosty"], ["egg", "jelly"], ["bug", "popup"], ["keys", "domino"], ["keys2", "jelly"], ["jelly", "egg"], ["domino", "keys"], ["bug", "jelly"], ["bug", "keys2"], ["egg", "domino"], ["popup", "ghosty"]];
const wrap = (a, n) => ((a % n) + n) % n;
/** how far from a to b going round, as a number between minus half a lap and half a lap */
export const ahead = (a, b, len) => wrap(b - a + len / 2, len) - len / 2;

const made = [];
export function makeTrack(i) {
  if (made[i]) return made[i]; const T = TRACKS[i], P = T.pts, N = P.length, raw = [];
  for (let k = 0; k < N; k++) { const a = P[wrap(k - 1, N)], b = P[k], c = P[(k + 1) % N], d = P[(k + 2) % N]; for (let j = 0; j < 40; j++) { const t = j / 40, f = m => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t); raw.push([f(0), f(1), f(2)]); } }
  // even steps of about a meter, however the corners were spaced
  const dist = [0]; for (let k = 1; k <= raw.length; k++) { const a = raw[k - 1], b = raw[k % raw.length]; dist.push(dist[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const len = dist[raw.length], n = Math.round(len), st = len / n, x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n);
  for (let k = 0, q = 0; k < n; k++) { const at = k * st; while (dist[q + 1] < at) q++; const a = raw[q], b = raw[(q + 1) % raw.length], t = (at - dist[q]) / (dist[q + 1] - dist[q] || 1); x[k] = a[0] + (b[0] - a[0]) * t; z[k] = a[1] + (b[1] - a[1]) * t; y[k] = a[2] + (b[2] - a[2]) * t; }
  const soft = (arr, r) => { const o = new Float32Array(n); for (let k = 0; k < n; k++) { let s = 0; for (let j = -r; j <= r; j++) s += arr[wrap(k + j, n)]; o[k] = s / (2 * r + 1); } return o; };
  const Y = soft(y, 7), tx = new Float32Array(n), tz = new Float32Array(n), cv = new Float32Array(n);
  for (let k = 0; k < n; k++) { const a = wrap(k - 2, n), b = (k + 2) % n, dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz) || 1; tx[k] = dx / l; tz[k] = dz / l; }
  for (let k = 0; k < n; k++) { const a = wrap(k - 3, n), b = (k + 3) % n; cv[k] = Math.asin(Math.max(-1, Math.min(1, tx[a] * tz[b] - tz[a] * tx[b]))) / (6 * st); } // plus = turning right
  const curv = soft(cv, 5), bank = soft(cv, 9).map(c => Math.max(-(T.tilt ?? 0.2), Math.min(T.tilt ?? 0.2, -c * (T.tilt ? 5 : 3.2)))); // the outside of a corner sits higher
  const mix = (arr, s) => { const q = wrap(s, len) / st, a = Math.floor(q) % n, t = q - Math.floor(q); return arr[a] + (arr[(a + 1) % n] - arr[a]) * t; };
  const G = { i, look: T.look ?? i, air: Boolean(T.float) || T.id === "sky", id: T.id, name: T.name, grip: T.grip, len, n, step: st, x, y: Y, z, tx, tz, curv, bank, mix, ramps: [], pads: [], things: [], boxes: [], open: (T.open ?? []).map(([a, b]) => [a * len, b * len]) };
  // ---- what's on the road ----
  const r = rng(77 + i * 31), bend = (s, span = 14) => { let m = 0; for (let q = 0; q <= span; q += 2) m = Math.max(m, Math.abs(mix(curv, s + q))); return m; }, used = [];
  const free = (s, a, b) => used.every(([p, q]) => Math.abs(ahead(s + (b - a) / 2, (p + q) / 2, len)) > (b - a) / 2 + (q - p) / 2 + 3), take = (s, l) => used.push([s, s + l]);
  take(-30, 52);
  // three rows of item boxes, spread round the lap
  for (const f of [0.17, 0.47, 0.78]) { let s = f * len; for (let k = 0; k < 40 && (bend(s, 6) > 0.03 || !free(s, 0, 4)); k++) s += 2; take(s - 2, 6); for (let k = 0; k < 5; k++) G.boxes.push({ id: G.boxes.length, s, d: (k - 2) * 2.6 }); }
  // ramps only where the road runs straight long enough to land
  const spots = []; for (let s = 40; s < len - 60; s += 4) if (bend(s, 46) < 0.012 && Math.abs(mix(Y, s + 20) - mix(Y, s)) < 2.4) spots.push(s);
  for (const f of [0.25, 0.8]) { const s = spots.filter(q => free(q - 4, 0, 40)).sort((a, b) => Math.abs(a - f * len) - Math.abs(b - f * len))[0]; if (s !== undefined && Math.abs(s - f * len) < len * 0.3) { take(s - 4, 40); G.ramps.push({ s0: s, s1: s + 7, d: (r() - 0.5) * 3, w: 5.4, h: 1.5 }); } }
  for (let k = 0, tries = 0; k < 5 && tries < 300; tries++) { const s = r() * len; if (bend(s, 10) > 0.03 || !free(s, 0, 8)) continue; take(s, 8); G.pads.push({ s0: s, s1: s + 5, d: (r() - 0.5) * 7, w: 3.4 }); k++; }
  for (let k = 0, tries = 0; k < 6 && tries < 300; tries++) { const s = r() * len, d = (r() < 0.5 ? -1 : 1) * (1.6 + r() * 3.6); if (!free(s, 0, 8)) continue; take(s, 8); G.things.push({ type: SOLID[i][k % 4], s: s + 4, d }); k++; }
  for (let k = 0, tries = 0; k < 5 && tries < 300; tries++) { const s = r() * len; if (!free(s, 0, 10)) continue; take(s, 10); const t = SMASH[i][k % 2], m = 3 + Math.floor(r() * 3), d0 = (r() - 0.5) * 7; for (let j = 0; j < m; j++) G.things.push({ type: t, s: s + 2 + (j % 2) * 1.6, d: Math.max(-6, Math.min(6, d0 + (j - m / 2) * 1.6)), smash: true }); k++; }
  for (let k = 0, tries = 0; k < 9 && tries < 300; tries++) { const s = r() * len; if (!free(s, 0, 12)) continue; take(s, 12); const d = (r() - 0.5) * 9; for (let j = 0; j < 5; j++) G.things.push({ type: "coin", s: s + 1 + j * 2.2, d: d + Math.sin(j * 0.7) * 0.8 }); k++; }
  G.things.forEach((t, k) => { t.id = k; t.s = wrap(t.s, len); });
  const onRamp = (s, d) => { for (const q of G.ramps) { const a = ahead(q.s0, s, len); if (a >= 0 && a <= q.s1 - q.s0 && Math.abs(d - q.d) < q.w / 2) return q.h * (a / (q.s1 - q.s0)) ** 1.35; } return 0; };
  Object.assign(G, {
    /** no rail here: go past the edge and you fall */
    edge: s => G.open.some(([a, b]) => { const q = wrap(s, len); return q > a && q < b; }),
    onRamp, road: (s, d) => mix(Y, s) + mix(bank, s) * d, ground: (s, d) => mix(Y, s) + mix(bank, s) * d + onRamp(s, d),
    padAt: (s, d) => G.pads.find(q => { const a = ahead(q.s0, s, len); return a >= 0 && a <= q.s1 - q.s0 && Math.abs(d - q.d) < q.w / 2 + 0.4; }),
    /** the point s along the road and d to the right of its middle */
    at(s, d) { const X = mix(tx, s), Z = mix(tz, s), l = Math.hypot(X, Z) || 1; return [mix(x, s) - Z / l * d, mix(z, s) + X / l * d]; },
    /** which way the road points there (0 is straight up the map, plus is to the right) */
    way: s => Math.atan2(mix(tx, s), -mix(tz, s)),
    /** where a point is along the road, looking near where it was last: the road can cross itself */
    find(px, pz, near, span = 30) {
      let b = 0, best = Infinity; const c = Math.round(wrap(near, len) / st); for (let k = -span; k <= span; k++) { const q = wrap(c + k, n), dd = (x[q] - px) ** 2 + (z[q] - pz) ** 2; if (dd < best) { best = dd; b = q; } }
      const dx = px - x[b], dz = pz - z[b]; return { s: wrap(b * st + dx * tx[b] + dz * tz[b], len), d: -dx * tz[b] + dz * tx[b] };
    }
  });
  return (made[i] = G);
}
