// Why you'd go to any of these places. Every planet round our own sun has one thing you can only do there, and what you get for it comes home with you.
// Every kind of world further out has something standing on it that does one useful thing a day. Shared by the server and the browser.
import { byId, layout, planetHeight, rng, shipSpot } from "./planets.js";
import { HEAPS } from "./farplan.js";
const { sin, cos, hypot, abs, floor, PI } = Math;
/** title: the thing to do. how: what the card says. goal: how many it takes. perk: what you walk away with, for good. */
export const WHY = {
  pebble: { title: "The long jump", how: "Run, jump, and stay up as long as you can. Clear 26 meters in one go.", goal: 1, unit: "jump of 26 m", perk: "Moon boots", gives: "You jump higher, everywhere" },
  cinder: { title: "The hatchery", how: "Take a warm egg from one of the far nests and run it back to Magda before it goes cold. The nests are the ones that glow.", goal: 3, unit: "eggs carried home", perk: "A dragon of your own", gives: "The third egg hatches into an Emberdrake, and it's yours" },
  glimmer: { title: "The singing stones", how: "Touch the tall stone to start a tune, then play it back on the five round it. It gets longer.", goal: 3, unit: "tunes played", perk: "A good ear", gives: "Every crystal you break gives you two extra" },
  spore: { title: "Don't touch the floor", how: "Bounce from cap to cap. Eight in a row without landing on the ground.", goal: 1, unit: "run of 8", perk: "Soft landings", gives: "Falling never hurts you again" },
  hush: { title: "Stay the night", how: "Something different happens here every couple of minutes. Get through five of them alive.", goal: 5, unit: "bad nights", perk: "Steady nerves", gives: "Anything from a nightmare hits you half as hard" },
  scrap: { title: "One person's rubbish", how: "Pick through the glowing heaps, then feed ten bits of scrap to Odette's machine and see what comes out.", goal: 5, unit: "goes on the machine", perk: "Friends in the trade", gives: "Ship parts cost you a quarter less" },
  sugar: { title: "Eat the scenery", how: "Take a bite out of all eight of the big ones. Each one does something to you for a couple of minutes.", goal: 8, unit: "bites", perk: "A big lunch", gives: "You get hungry half as fast" },
  quar: { title: "Hold the line", how: "The dead come out of the city every couple of minutes. Be out past the wire for five of them, and still be standing when the siren stops.", goal: 5, unit: "sieges", perk: "Thick skin", gives: "Everything that bites, hits or spits at you does 15% less" },
  dune: { title: "Bring one down", how: "The sandworms can't get through rock. Set off a thumper, stay on the stone, and hit whatever comes up. Three of them.", goal: 3, unit: "sandworms", perk: "Sand legs", gives: "You run a bit faster, everywhere" },
  deep: { title: "Lights back on", how: "Five stations on the seabed still have air in them. Swim down, get inside, and turn the power back on in every one.", goal: 5, unit: "stations lit", perk: "Gills", gives: "You never run out of breath" },
  titan: { title: "Get them out", how: "There are people stuck in the city. Light a flare in six of the streets so the ships can find them. Mind the feet, or use the big guns in the streets: enough hits bring a giant down.", goal: 6, unit: "flares lit", perk: "Steady feet", gives: "The big ones hit you a fifth softer" },
  saur: { title: "The field guide", how: "Get a photo of eight kinds of dinosaur. Get close, look at it, and press the button. Most of them don't mind.", goal: 8, unit: "pages filled", perk: "Quiet feet", gives: "Things have to be a lot closer before they notice you" },
  aerie: { title: "Ride the wind", how: "Fly through ten of the rings hanging out past the edge. Jump, open your glider, and use the warm air to get back up.", goal: 10, unit: "rings", perk: "Long wings", gives: "You glide half as far again, everywhere" },
  iron: { title: "Turn it off", how: "Five plants are still building war machines. Take a Strider, the big walkers parked behind Sergeant Pim, and flatten three of them.", goal: 3, unit: "plants flattened", perk: "A Strider of your own", gives: "Call it on any planet, with the rockets still in it" },
  first: { title: "Who's there?", how: "Beat the keeper by each of the four lamps, light all four, and answer the door.", goal: 1, unit: "Doorkeeper beaten", perk: "Every door", gives: "Step through any lit gate from wherever you're standing" },
  crumb: { title: "Eat the planet", how: "It's all cake: the houses, the cars, the cows, the ground. Click to take a bite. The more you eat, the bigger you get, and everybody here shares the plate.", goal: 1, unit: "planet eaten", perk: "Hollow legs", gives: "Anything you eat patches you up as well" },
  sol: { title: "Carry a spark", how: "Gather ten sparks while your suit holds. Cool off under the blue roofs, and be under one when it flares.", goal: 10, unit: "sparks", perk: "Sunheart", gives: "Jumping between stars costs half as much, and you glow in the dark" }
};
export const LEAP = 26, CHAIN = 8, PRESS = 10, COOL_MAX = 100;
/** The sunsuit comes in three pieces, one from each of these. You get a piece the first time you finish what the place is for. */
export const SUIT = { glimmer: ["coil", "Cold coil"], cinder: ["lining", "Dragon lining"], scrap: ["visor", "Mirror visor"] };
export const suited = w => Boolean(w?.all) || Object.values(SUIT).every(([k]) => w?.suit?.[k]);
/** What's standing on each kind of world out there, and what it does for you once a day on each one. */
export const GIFTS = {
  meadow: { name: "Somebody's picnic", act: "Have a sit and a sandwich", does: "Fills you up, patches you up, and you keep healing for a few minutes" },
  dunes: { name: "A buried door", act: "Dig out the door", does: "There's always money behind it" },
  frost: { name: "Someone in the ice", act: "Chip them out", does: "They pay well for the trouble, in stardust" },
  scorch: { name: "The old forge", act: "Melt down 6 star slag", does: "Turns star slag into voidglass" },
  mire: { name: "A bubbling pot", act: "Drink what's in the pot", does: "You run and jump like something's chasing you, for five minutes" },
  prism: { name: "The tuning fork", act: "Tune your ship to it", does: "Your next jump is free, however far" },
  husk: { name: "The last radio", act: "Listen to the radio", does: "It names a star with a wreck nobody's searched, and it's never wrong" },
  myco: { name: "The sleeping ring", act: "Lie down in the ring", does: "You dream about everything you've done. It teaches you something" },
  atoll: { name: "The big shell", act: "Open the shell", does: "A pearl. Every day, another pearl" },
  odd: { name: "The question", act: "Say yes to the question", does: "Doubles your stardust or halves it. It won't tell you which first" }
};
const flat = (x, z) => abs(planetHeight(x + 2, z) - planetHeight(x - 2, z)) + abs(planetHeight(x, z + 2) - planetHeight(x, z - 2)), wetAt = P => (P.lava ? P.lava + 1 : P.ice ? P.ice + 0.4 : P.sea ? P.sea + 0.5 : 0);
/** Somewhere fairly level and dry on a planet, the same for everybody. far: how far out to look. */
function level(P, seed, from, to, used = []) { const r = rng(seed); let best = null, bs = 1e9; for (let i = 0; i < 90; i++) { const a = r() * PI * 2, d = from + r() * (to - from), x = P.x + sin(a) * d, z = cos(a) * d, y = planetHeight(x, z), [sx, , sz] = shipSpot(P); if (y < wetAt(P) || hypot(x - sx, z - sz) < 34 || used.some(q => hypot(q[0] - x, q[2] - z) < 40)) continue; const s = flat(x, z); if (s < bs) { bs = s; best = [x, y, z]; } if (s < 0.4) break; } return best ?? [P.x, planetHeight(P.x, 20), 20]; }
const kept = new Map(), once = (k, f) => kept.get(k) ?? kept.set(k, f()).get(k);
/** Where a world keeps the thing it's for. */
export const giftSpot = P => once(`g${P.id}|${P.x}`, () => { if (kept.size > 300) kept.clear(); return level(P, P.seed * 7 + 99, 40, 96); });
/** Glimmer's stones: the tall one first, then the five round it. */
export const stones = () => once("stones", () => { const P = byId("glimmer"), [x, , z] = level(P, 515, 30, 74); return [[x, planetHeight(x, z), z], ...Array.from({ length: 5 }, (_, i) => { const a = i / 5 * PI * 2, u = x + sin(a) * 8, v = z + cos(a) * 8; return [u, planetHeight(u, v), v]; })]; });
export const STONE_C = ["#ff7a9a", "#ffc85a", "#7affa0", "#6ad0ff", "#c89aff"];
/** The nests worth robbing: the furthest three from the landing spot. */
export const nests = () => once("nests", () => { const P = byId("cinder"), [sx, , sz] = shipSpot(P); return layout(P).items.filter(o => o[0] === "nest").map(o => [o[1], o[2], o[3]]).sort((a, b) => hypot(b[0] - sx, b[2] - sz) - hypot(a[0] - sx, a[2] - sz)).reduce((L, q) => (L.length < 3 && L.every(o => hypot(o[0] - q[0], o[2] - q[2]) > 34) && hypot(q[0] - P.x, q[2] + 98) > 40 ? [...L, q] : L), []); });
export const EGG_MS = 75_000;
/** Heaps on Rustbucket, and sparks on the sun. */
export const heaps = () => once("heaps", () => { const P = byId("scrap"); return HEAPS.map(([u, v]) => [P.x + u, planetHeight(P.x + u, v), v]); });
export const sparks = () => once("sparks", () => { const P = byId("sol"), L = []; for (let i = 0; i < 14; i++) L.push(level(P, 3000 + i * 31, 24, 150, L.map(q => q))); return L; });
/** Where the person who lives on a planet stands. */
export const guideAt = P => { const [x, , z] = shipSpot(P); return [x + 6.4, z - 4]; };
export const day = now => floor(now / 86400_000);
