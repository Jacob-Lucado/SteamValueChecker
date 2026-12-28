// Wobblewalk: an obstacle course in the sky with a new layout every Monday. Both sides build the same course from the week's number.
// A stretch runs forward (f), to the right (s) and up (h) from the platform before it. Heights are the tops of things.
export const WOB = { x: 138, z: 452, y: 40, half: 36, n: 8, name: "Wobblewalk", fall: 9, cp: 3, done: 25, first: 100, medal: [60, 35, 20], daily: 6 };
const DAY = 86400e3, PAINT = ["#4db8ff", "#ff6a5a", "#ffc93c", "#5fd068", "#b07cff", "#ff8fc4", "#ff9a3c", "#3fd6c0"];
/** Weeks change on Monday at midnight, Eastern. */
export const weekOf = now => Math.floor((Math.floor((now - 5 * 3600e3) / DAY) + 3) / 7);
export const nextWeek = now => (weekOf(now) + 1) * 7 * DAY - 3 * DAY + 5 * 3600e3;
export function dice(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const TALL = k => (/^pf_floor/.test(k) ? 0.5 : Number(/x(\d)$/.exec(k)?.[1] ?? 1));
/** Every kind of stretch: how long, how far up it goes, and what's in it. add(model, f, s, h, more) puts a top at h. */
export const PARTS = {
  steps: { name: "Stepping stones", hard: 0, make(add, r) { const d = r() < 0.5 ? 1 : -1; for (let i = 0; i < 5; i++) add("pf_platform_2x2x1", 3.4 + i * 4.5, (i % 2 ? 1 : -1) * 1.5 * d, 0.9 * (i + 1)); return [24.6, 5.2]; } },
  sliders: { name: "Side to side", hard: 0, make(add, r) { for (let i = 0; i < 3; i++) add("pf_platform_4x4x1", 4.6 + i * 6.8, 0, 0.6 * (i + 1), { go: { s: 3.4, T: 5.2 + r(), o: r() } }); return [22.8, 2.4]; } },
  posts: { name: "Post to post", hard: 1, make(add, r) { let s = 0; for (let i = 0; i < 7; i++) { s = Math.max(-2.4, Math.min(2.4, s + (r() < 0.5 ? -1.4 : 1.4))); add("pf_pillar_2x2x4", 2.6 + i * 3.6, s, 0.5 * (i + 1)); } return [26.4, 4]; } },
  spin: { name: "Mind the bars", hard: 1, make(add, r) { for (let i = 0; i < 3; i++) { add("pf_platform_6x6x1", 4.4 + i * 8.4, 0, 0.7 * (i + 1)); add("bar", 4.4 + i * 8.4, 0, 0.7 * (i + 1), { w: (r() < 0.5 ? -1 : 1) * (1.3 + i * 0.3), R: 2.9, o: r() * 6.28 }); } return [25.8, 2.8]; } },
  balls: { name: "Wrecking balls", hard: 1, make(add, r) { for (let i = 0; i < 4; i++) add("pf_floor_wood_2x6", 4 + i * 6, 0, 0.15 * i, { q: 1 }); for (let i = 0; i < 4; i++) add("ball", 3.6 + i * 6.1, 0, 0.15 * i, { swing: 4.6, T: 3 + r() * 0.5, o: r() }); return [26.4, 1]; } },
  drops: { name: "Don't stop", hard: 1, make(add) { for (let i = 0; i < 6; i++) for (const s of [-1.35, 1.35]) add("pf_platform_2x2x1", 2.6 + i * 3.3, s, 0.35 * (i + 1), { drop: true }); return [21.6, 2.6]; } },
  springs: { name: "Boing", hard: 0, make(add) { add("pf_platform_4x4x1", 4, 0, 0.3); add("pf_spring_pad", 4.6, 0, 0.72, { spring: 19 }); add("pf_platform_6x6x4", 12, 0, 6.3); add("pf_spring_pad", 13.4, 0, 6.72, { spring: 19 }); add("pf_platform_4x4x4", 20.4, 0, 12.3); return [24.8, 12.3]; } },
  lifts: { name: "Up and down", hard: 1, make(add, r) { const o = r(); for (let i = 0; i < 4; i++) add("pf_platform_2x2x2", 3.6 + i * 4.6, 0, 1.2 + i * 1.5, { go: { h: 1.9, T: 4.4, o: o + i * 0.5 } }); return [20.8, 6.6]; } },
  rolls: { name: "Look out above", hard: 2, make(add, r) { add("pf_platform_slope_4x6x4", 3.1, 0, 3, { q: 2 }); add("pf_platform_4x4x1", 8.1, 0, 3); add("pf_platform_slope_4x6x4", 13.1, 0, 6, { q: 2 }); add("pf_platform_4x4x1", 18.1, 0, 6); const o = r(); for (const i of [0, 1]) add("roll", 0, i ? 1 : -1, 0, { T: 5.6, o: o + i * 0.5, path: [[19.8, 6], [16.1, 6], [10.1, 3], [6.1, 3], [0.1, 0], [-1, 0]] }); return [22.4, 6]; } },
  belts: { name: "Moving floor", hard: 1, make(add, r) { const d = r() < 0.5 ? 1 : -1; for (let i = 0; i < 5; i++) { const e = (i % 2 ? 1 : -1) * d; add("pf_platform_arrow_4x4x1", 3.6 + i * 4.6, 0, 0.3 * (i + 1), { q: e > 0 ? 3 : 1, belt: [0, e * 3.6] }); if (i % 2) add("pf_barrier_1x1x2", 3.6 + i * 4.6, 0, 0.3 * (i + 1) + 2); } return [26.6, 2]; } },
  doors: { name: "In and out", hard: 2, make(add, r) { for (let i = 0; i < 6; i++) add("pf_platform_4x4x1", 3.4 + i * 4, 0, 0.4); for (let i = 0; i < 4; i++) add("pf_barrier_4x1x4", 5.4 + i * 4.4, 0, 2.2, { go: { h: 2.4, T: 3.4, o: r(), snap: 1 } }); return [28, 0.6]; } },
  blink: { name: "Now you see it", hard: 2, make(add) { for (let i = 0; i < 6; i++) add("pf_platform_2x2x1", 3.2 + i * 4.2, (i % 2 ? 1 : -1) * 0.6, 0.5 * (i + 1), { blink: i % 2, c: i % 2 ? "#ff6a5a" : "#4db8ff" }); return [27, 3.4]; } }
};
export const BLINK = 2.1;
const DIR = [[0, -1], [-1, 0], [0, 1], [1, 0]];
/** The whole course for a week: things to draw, and the platforms in between with a flag on each. */
export function course(week, only = null) {
  const r = dice(week * 7919 + 13), mix = L => { const a = L.slice(); for (let i = a.length; i--;) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, all = Object.keys(PARTS), of = h => mix(all.filter(k => PARTS[k].hard === h)), A = of(0), B = of(1), C = of(2);
  const order = only ?? [A[0], B[0], A[1], B[1], C[0], B[2], B[3], C[1]], things = [], stops = [], hues = mix(PAINT); let x = WOB.x + WOB.half, z = WOB.z + WOB.half, y = WOB.y, long = 0;
  order.concat(null).forEach((k, i) => {
    const q = Math.min(3, i >> 1), [fx, fz] = DIR[i < order.length ? q % 4 : Math.min(3, (order.length - 1) >> 1)], c = hues[i % hues.length], put = (m, f, s, h, e = {}) => { const X = x + fx * f - fz * s, Z = z + fz * f + fx * s; things.push({ k: m, x: X, z: Z, y: y + h - (m.startsWith("pf_") ? TALL(m) : 0), top: y + h, q: ((e.q ?? 0) + q) % 4, dir: [fx, fz], c: e.c ?? c, i, ...e, q0: q, go: e.go && { ...e.go, v: [fx * (e.go.f ?? 0) - fz * (e.go.s ?? 0), e.go.h ?? 0, fz * (e.go.f ?? 0) + fx * (e.go.s ?? 0)] }, belt: e.belt && [fx * e.belt[0] - fz * e.belt[1], fz * e.belt[0] + fx * e.belt[1]], path: e.path?.map(([f, h_]) => [x + fx * f - fz * s, y + h_ + 1, z + fz * f + fx * s]) }); };
    stops.push({ x, y, z, q, part: k, c, at: long }); put("pf_platform_6x6x2", 0, 0, 0); if (!k) return;
    const [len, up] = PARTS[k].make((m, f, s, h, e) => put(m, f + 3, s, h, e), r); const go = 3 + len + 3; x += fx * go; z += fz * go; y += up; long += go;
  });
  return { week, things, stops, long, medal: [0.27, 0.4, 0.65].map(m => Math.round(long * m)) };
}
/** How far along its back and forth something is right now, from -1 to 1. */
export const swing = (g, t) => { const a = Math.sin((t / g.T + g.o) * Math.PI * 2); return g.snap ? Math.max(-1, Math.min(1, a * 2.6)) : a; };
/** When a part that comes and goes is there. The two sets overlap a little so you can cross over. */
export const shown = (b, t) => { const u = (t / BLINK + (b ? 0 : 1)) % 2; return u < 1.28; };
export const leaving = (b, t) => { const u = (t / BLINK + (b ? 0 : 1)) % 2; return u > 0.95 && u < 1.28; };
