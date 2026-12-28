// The animals that live on the farms, the people waiting for a cab, and what both are worth. Shared by the server and the browser.
import { I } from "./land.js";
/** [kind, x, z, how far it wanders]. Kinds are the animated animals. */
export const HERD = [
  ...[[-606, 338], [-601, 347], [-609, 326]].map(([x, z]) => ["cow", x, z, 5]), ...[[-662, 316], [-656, 311], [-668, 323], [-650, 308]].map(([x, z]) => ["sheep", x, z, 5]), ["pig", -673, 352, 4], ["pig", -669, 359, 4], ["llama", -603, 318, 5], ["pug", -630, 338, 3],
  ...[[-228, 136], [-236, 146]].map(([x, z]) => ["cow", x, z, 10]), ...[[-180, 160], [-186, 168], [-176, 170]].map(([x, z]) => ["sheep", x, z, 9]), ["pig", -244, 176, 4], ["pig", -240, 181, 4]
];
export const ANIMAL = { cow: ["Milk the cow", "A full bucket of milk", 14, 0.95], sheep: ["Shear the sheep", "An armful of wool", 16, 0.8], pig: ["Scratch the pig", "It dug up a truffle to say thanks", 22, 0.8], llama: ["Pet the llama", "It spat at you. That's how it says hello", 8, 0.9], pug: ["Pet the pug", "Best thing that's happened to it all day", 5, 0.8] };
export const HERD_MS = 8 * 60_000;
const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Where an animal is and what it's doing: the same for everybody, worked out from the clock. */
export function herdAt(i, now) { const [, x, z, r] = HERD[i], T = 9000, n = Math.floor(now / T + i * 0.37), u = (now / T + i * 0.37) % 1, spot = k => { const a = h(i + 1, k) * 6.283, d = Math.sqrt(h(k, i + 7)) * r; return [x + Math.cos(a) * d, z + Math.sin(a) * d]; }, a = spot(n), b = spot(n + 1), k = Math.min(1, Math.max(0, (u - 0.35) / 0.65)), dx = b[0] - a[0], dz = b[1] - a[1]; return { x: a[0] + dx * k, z: a[1] + dz * k, yaw: Math.atan2(-dx, -dz), go: k > 0 && k < 1 ? Math.hypot(dx, dz) / (T * 0.65 / 1000) : 0 }; }

// ----- the cab -----
/** What you can work in, and the work: who or what is waiting, and what you do about it. hold: seconds to stay put when there's nowhere to take them. */
export const WORK = {
  taxi: { icon: "users", wait: "{n} needs a ride", call: "{n} is waving for a cab.", drop: "Drop {n} off", done: "Dropped off", gone: "Your fare got out and walked." },
  ambulance: { icon: "heart", wait: "{n} is hurt", call: "{n} took a tumble. Go and get them.", drop: "Get {n} to the clinic", done: "They'll be fine", gone: "Somebody else took your patient.", to: [["the Uptown clinic", 632 - 29, -215 - 36.2], ["the clinic at the Town Hall", 0, 84]] },
  firetruck: { icon: "bolt", wait: "Something's on fire", call: "Fire! Get there and park next to it.", hold: 6, done: "Fire's out", gone: "The fire burned itself out." },
  haul: { icon: "bag", wait: "Freight to pick up", call: "There's a load waiting for you.", drop: "Deliver the load", done: "Delivered", gone: "The load went to somebody else." }
};
const LOOK_WORK = { cr_taxi: "taxi", cr_ambulance: "ambulance", cr_firetruck: "firetruck", cr_van: "haul", cr_truck: "haul", cr_delivery: "haul" }, KIND_WORK = { taxi: "taxi", ambulance: "ambulance", firetruck: "firetruck", van: "haul", hauler: "haul" };
/** What work a vehicle does, or null. k: which vehicle; c: its color, which says the model when staff called it up. */
export const workOf = (k, c) => KIND_WORK[k] ?? LOOK_WORK[/^m:([a-z_]+):/.exec(c ?? "")?.[1]] ?? null;
export const FARE = { near: 9, slow: 3.5 }, FARES = ["Nadia", "Theo", "Mr. Bell", "Priya", "Old Gus", "Lena", "Dmitri", "Coco", "Sam", "Ms. Vale", "Bruno", "Yuki", "Omar", "June", "Felix", "Rosa"];
export const LINES = ["Step on it, I'm late.", "No rush. Well, a little rush.", "Is this thing safe?", "You know a shortcut, right?", "The last guy got lost.", "Nice seats.", "My stop's just past the bridge.", "I tip for speed.", "Please don't drift.", "Do drift."];
const TAKEN = [[298, -585], [323, 243]];
/** Spots by the road where somebody could be waiting, spread over the whole map. */
export function kerbs() { const L = []; for (const r of I.roads) if (r.k === "road") for (let i = 4; i < r.p.length - 4; i += 9) { const [x, z] = r.p[i], [a, b] = r.p[i + 1], l = Math.hypot(a - x, b - z) || 1, s = [x - (b - z) / l * 5.2, z + (a - x) / l * 5.2]; if (!TAKEN.some(q => Math.hypot(q[0] - s[0], q[1] - s[1]) < 3)) L.push(s); } return L; }
export const farePay = d => Math.round(10 + d / 11), fareTime = d => Math.round(22 + d / 13);
