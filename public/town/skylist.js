// What flies you in: every design, how far back the camera sits, where people stand on it, and which way it goes.
// The server decides the route and which one it is; the browser draws it.
export const SHIPS = {
  whale: { name: "Sky whale", color: "#4f8fe0", model: "whale", s: 1.3, up: 6.65, cam: 23, props: [] },
  blimp: { name: "Airship", color: "#e8413c", model: "s_blimp", cam: 22, props: [[2.35, -0.35, 2.05, 0.5], [-2.35, -0.35, 2.05, 0.5]] },
  ship: { name: "Flying ship", color: "#2f6fe0", model: "s_ship", cam: 21, props: [[3.1, -1.2, 4.4, 0.55], [-3.1, -1.2, 4.4, 0.55], [3.1, -1.2, -1.2, 0.55], [-3.1, -1.2, -1.2, 0.55]] },
  saucer: { name: "Saucer", color: "#b06bff", model: "s_saucer", cam: 19, props: [], turn: 0.25, stand: [0, 1.6] },
  duck: { name: "Big duck", color: "#ffd21f", model: "s_duck", cam: 20, props: [[2.4, -3.7, 2.7, 0.6], [-2.4, -3.7, 2.7, 0.6]], stand: [0, 0.7] },
  isle: { name: "Floating island", color: "#e8413c", model: "s_isle", cam: 20, props: [[6.9, 0.05, 0.5, 0.9, 1], [-6.9, 0.05, 0.5, 0.9, 1]], stand: [0, 0.4] },
  train: { name: "Night train", color: "#e8413c", model: "s_train", cam: 19, props: [], stand: [0, 1.6], bump: true },
  paper: { name: "Paper plane", color: "#dff0ff", model: "s_paper", cam: 18, props: [], stand: [0, 2.4], sway: 1.6 },
  couch: { name: "Flying couch", color: "#e0457f", model: "s_couch", cam: 15, props: [[3.2, -2.3, 2.7, 0.55], [-3.2, -2.3, 2.7, 0.55]], stand: [0, -0.4], pose: "sit" },
  jet: { name: "Lucado One", color: "#ffc23c", model: "s_jet", cam: 23, props: [], stand: [0, 0.2], jet: true }
};
export const SKY = { high: 225, v: 27, far: 740, run: 380 };
export const CHOICES = { auto: "A new one every day", mix: "A surprise each time" };
/** Which one flies, going by what the staff picked. */
export function shipFor(rule, now = Date.now(), rand = Math.random) {
  if (Object.hasOwn(SHIPS, rule ?? "")) return rule; const L = Object.keys(SHIPS); if (rule === "mix") return L[Math.floor(rand() * L.length) % L.length];
  const day = Math.floor((now - 5 * 3600e3) / 86400e3); return L[(day * 7 + 3) % L.length];
}
/** How far a straight line goes before it leaves the map. */
export function lengthTo(x, z, a, edge = SKY.far) { const dx = -Math.sin(a), dz = -Math.cos(a), t = (o, d) => (Math.abs(d) < 1e-6 ? 1e9 : ((d > 0 ? edge : -edge) - o) / d); return Math.max(0, Math.min(t(x, dx), t(z, dz))); }
/** Right across the island, starting out over the water. */
export function across(rand = Math.random, k = "whale", now = Date.now(), R = 600, end = null) { const a = rand() * 6.283, x = Math.sin(a) * R, z = 20 + Math.cos(a) * R; return { k, x, z, y: SKY.high, a, v: SKY.v, at: now, len: end ?? lengthTo(x, z, a) }; }
/** Over the top of somebody, coming in from just behind them. */
export function over(px, pz, yaw, k, now = Date.now()) { const far = Math.hypot(px, pz - 20) > 170, a = far ? Math.atan2(px, pz - 20) : yaw, e = SKY.far - 90, X = Math.max(-e, Math.min(e, px)), Z = Math.max(-e, Math.min(e, pz)), x = X + Math.sin(a) * 45, z = Z + Math.cos(a) * 45; return { k, x, z, y: SKY.high, a, v: SKY.v, at: now, len: lengthTo(x, z, a) }; }
export const along = (f, now) => Math.max(0, (now - f.at) / 1000 * f.v);
/** How far somebody is from the line a ride flies along. */
export const besides = (f, x, z) => { const dx = -Math.sin(f.a), dz = -Math.cos(f.a), k = Math.max(0, Math.min(f.len, (x - f.x) * dx + (z - f.z) * dz)); return Math.hypot(x - f.x - dx * k, z - f.z - dz * k); };
export const spotOn = (f, d) => [f.x - Math.sin(f.a) * d, f.y, f.z - Math.cos(f.a) * d];
