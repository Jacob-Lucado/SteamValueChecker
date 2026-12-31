// The Underkeep: a dungeon that never lays its rooms out the same way twice. Both sides build a floor from the same number.
import { dice } from "./wobble.js";
export const KEEP = { x: -640, z: 640, y: 262, pitch: 24, half: 10, rooms: 7, lives: 3, name: "The Underkeep", door: [-231.9, 591.5] };
/** What you can pick up between floors: name, icon, what it does. */
export const BOONS = {
  might: ["Heavy hands", "g_sword", "Hit 20% harder"], skin: ["Thick skin", "shield", "Take 15% less damage"], leech: ["Bite back", "heart", "Get 5 health for every monster you help beat"], crit: ["Lucky streak", "star", "One hit in six does double"], frost: ["Cold touch", "snow", "One hit in eight freezes them"],
  rest: ["Second wind", "undo", "Get 45 health back when a room's cleared"], ward: ["Ward", "shield", "Start every fight with 40 shield"], greed: ["Deep pockets", "coin", "Earn half as much again"], quick: ["Light feet", "bolt", "Move 14% faster"], life: ["Spare heart", "heart", "One more life, right now"]
};
const POOL = [["slime", 1], ["bones", 1], ["gnaw", 1], ["mite", 1], ["flitter", 1], ["hound", 2], ["wisp", 2], ["frost", 2], ["spitter", 3], ["husk", 3], ["bloat", 3], ["magma", 3], ["brute", 4]], BOSS = ["golem", "king", "emberking"], DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const THEMES = [{ name: "The cellars", air: "cellar", hemi: "#dcd6f0", low: "#8a6f5a", fog: "#1d1a30", fire: "#ff9a4a", stone: "#a89f98" }, { name: "The roots", air: "roots", hemi: "#c8ecc0", low: "#5f7a4a", fog: "#12281c", fire: "#8affa0", stone: "#8fa585" }, { name: "The kilns", air: "kilns", hemi: "#ffd0b0", low: "#a04a28", fog: "#34140c", fire: "#ff6a2a", stone: "#b0887a" }, { name: "The deep dark", air: "abyss", hemi: "#d8c0ff", low: "#5a3490", fog: "#1a0c30", fire: "#b06bff", stone: "#9a8cb8" }];
export const themeOf = floor => THEMES[(floor - 1) % THEMES.length];
/** One floor: where every room is, what kind it is, which way in and out, and who's waiting. */
export function plan(seed, floor) {
  const r = dice(seed * 131 + floor * 977), pick = L => L[Math.floor(r() * L.length)], n = KEEP.rooms; let path = null;
  while (!path) { const P = [[Math.floor(r() * 4), Math.floor(r() * 4)]]; while (P.length < n) { const [a, b] = P.at(-1), O = DIR.map(([x, z]) => [a + x, b + z]).filter(([x, z]) => x >= 0 && z >= 0 && x < 4 && z < 4 && !P.some(q => q[0] === x && q[1] === z)); if (!O.length) break; P.push(pick(O)); } if (P.length === n) path = P; }
  const puzzles = r() < 0.5 ? ["traps", "runes"] : ["runes", "traps"], kinds = ["hall", "fight", puzzles[0], "fight", "loot", puzzles[1], "boss"], pool = POOL.filter(q => q[1] <= floor);
  return path.map(([a, b], i) => {
    const x = KEEP.x + (a - 1.5) * KEEP.pitch, z = KEEP.z + (b - 1.5) * KEEP.pitch, dir = i + 1 < n ? DIR.findIndex(([u, v]) => u === path[i + 1][0] - a && v === path[i + 1][1] - b) : null, from = i ? DIR.findIndex(([u, v]) => u === path[i - 1][0] - a && v === path[i - 1][1] - b) : null, kind = kinds[i], posts = kind === "fight" ? pick([[[-5, -5], [5, -5], [-5, 5], [5, 5]], [[-4, 0], [4, 0]], [[0, -4], [0, 4], [-6, 0], [6, 0]], [[-6, -6], [6, 6], [0, 0]]]) : kind === "boss" ? [[-7, -7], [7, -7], [-7, 7], [7, 7]] : kind === "hall" ? [[-6, -6], [6, -6], [-6, 6], [6, 6]] : [];
    const waves = kind === "fight" ? [0, 1].map(w => Array.from({ length: 3 + w + Math.min(4, Math.floor(floor / 2) + (i > 2 ? 1 : 0)) }, () => pick(pool)[0])) : kind === "boss" ? [[BOSS[(floor - 1) % BOSS.length], ...Array.from({ length: Math.min(5, floor) }, () => pick(pool.filter(q => q[0] !== "brute"))[0])]] : [];
    return { i, x, z, kind, out: dir, in: from, posts, waves, beat: r() * 9, style: Math.floor(r() * 3), order: (() => { const L = [Math.floor(r() * 5)]; while (L.length < Math.min(7, 3 + Math.ceil(floor / 2))) L.push((L.at(-1) + 1 + Math.floor(r() * 4)) % 5); return L; })() };
  });
}
export const doorOf = (q, d) => [q.x + DIR[d][0] * KEEP.pitch / 2, q.z + DIR[d][1] * KEEP.pitch / 2, d];
/** Just inside the way in, looking into the room. */
export const entry = q => { const d = q.in; return d === null ? [q.x, q.z + 6, 0] : [q.x + DIR[d][0] * 8, q.z + DIR[d][1] * 8, Math.atan2(DIR[d][0], DIR[d][1])]; };
export const inRoom = (q, x, z, m = 0) => Math.abs(x - q.x) < KEEP.half + m && Math.abs(z - q.z) < KEEP.half + m;
export const RUNES = Array.from({ length: 5 }, (_, i) => [Math.sin(i / 5 * 6.283) * 5.2, -Math.cos(i / 5 * 6.283) * 5.2]);
/** The spikes in a trap room: which of the 25 squares have them, and when they're up. */
export const spikeAt = (q, a, b) => { const [u, v] = q.out % 2 ? [b, a] : [a, b]; void u; return Math.abs(v - 2) < 2 || q.style === 2 && Math.abs(v - 2) < 2; };
export const spikeUp = (q, a, b, t) => { const [u, v] = q.out % 2 ? [b, a] : [a, b], k = q.style === 0 ? v * 0.5 : q.style === 1 ? (u + v) % 2 * 0.5 + 0.12 * v : (u * 0.2 + v * 0.35), f = ((t / 2.6 + k + q.beat) % 1 + 1) % 1; return f < 0.42 ? 1 : f > 0.86 ? 0.25 : 0; };
export const lever = q => [q.x + DIR[q.out][0] * 7.6 + DIR[(q.out + 1) % 4][0] * 3.4, q.z + DIR[q.out][1] * 7.6 + DIR[(q.out + 1) % 4][1] * 3.4];
export { DIR };
/** What a cleared room pays, and what each floor adds. */
export const payFor = (floor, kind) => (kind === "boss" ? 30 + floor * 12 : kind === "fight" ? 8 + floor * 3 : kind === "traps" || kind === "runes" ? 6 + floor * 2 : 0);
