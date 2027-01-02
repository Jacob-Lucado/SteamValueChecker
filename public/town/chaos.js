// Pranks the staff can play on a whole island, and what each one is. The server and the game both read this.
/** name, icon, what happens, how many seconds it usually lasts, and what can be picked: where, how high, whether it hurts. */
export const CHAOS = {
  flood: ["Flood", "water", "The sea comes up and everybody swims. Boats work in the streets.", 120, { high: true }],
  lava: ["The floor is lava", "volcano", "The sea turns to lava and rises. Get up high.", 90, { high: true, hurts: true }],
  tornado: ["Tornado", "tornado", "It wanders about and throws people into the sky.", 90, { where: true }],
  meteors: ["Meteor storm", "comet", "Burning rocks everywhere. They knock you flying.", 60, { where: true }],
  quake: ["Earthquake", "peak", "The ground shakes and people fall over.", 25, {}],
  moon: ["Moon gravity", "moon", "Everybody jumps like they're on the moon.", 90, {}],
  eclipse: ["Eclipse", "eclipse", "The moon slides over the sun. It gets dark, it gets cold, and everything that only comes out at night comes out.", 90, {}],
  bloodmoon: ["Blood moon", "skull", "A huge red moon comes up. Monsters hit harder, move faster, and drop twice as much.", 180, {}],
  ice: ["Everything's ice", "ice", "The whole island's slippery.", 90, {}],
  blizzard: ["Blizzard", "snow", "Snow on everything, and you can't see far.", 120, {}],
  nightmare: ["The nightmare", "skull", "Pulls the whole island somewhere it shouldn't be. Dogs that aren't dogs, somebody crying in the grass, a doll that only moves when you look away, and a crowd of smiling things. In half a minute the Saraph comes down. Beat him, or wait it out in the plaza, where nothing can follow.", 300, { where: true }],
  disco: ["Disco", "ball", "Colored lights, a giant mirror ball, and nobody can stop dancing.", 60, { where: true }],
  groove: ["Everything dances", "note", "Buildings, trees and people move to a song you put in.", 180, { song: true }],
  flip: ["Upside down", "globe", "Everybody sees the world the wrong way up.", 30, {}],
  fog: ["Thick fog", "rain", "You can't see your own hands. Stay close to somebody.", 90, {}],
  brawl: ["Free for all", "g_sword", "Everybody can hurt everybody, anywhere, even in passive mode. The plaza's the only safe spot.", 120, {}],
  turbo: ["Everybody's fast", "run", "Double speed for everybody, ships too.", 90, {}],
  bouncy: ["Bouncy ground", "smile", "Land on anything and it throws you back up.", 90, {}],
  ghosts: ["Everybody's invisible", "ghost", "All you can see is names. Good luck.", 60, {}],
  noir: ["Old film", "camera", "Black and white, with scratches. Everybody's in a mystery now.", 120, {}],
  sofas: ["Raining furniture", "sofa", "Toilets, fridges and sofas fall out of the sky.", 60, { where: true }],
  money: ["Make it rain", "money", "Coins fall around the island. First to grab one keeps it.", 45, { where: true }],
  crowd: ["A crowd drops in", "users", "Fills the island with made-up people who walk, drive, dance and chat. They make room for real ones.", 600, {}],
  giants: ["Giants", "users", "Everybody's three times the size.", 90, {}],
  ants: ["Tiny people", "users", "Everybody's the size of a mouse.", 90, {}],
  heads: ["Big heads", "smile", "Enormous heads, all round.", 120, {}],
  door: ["A strange door", "door", "It hums. Whoever opens it ends up somewhere yellow, with company.", 600, { where: true, spot: true }],
  props: ["Everybody's furniture", "sofa", "People turn into toilets, barrels and fridges.", 90, {}]
};
/** Done once, there and then. */
export const ONCE = { angel: ["Call the Ophanim", "eye", "The big one, right where you're standing. Two health bars. Whoever hurts it gets The Unblinking."], launch: ["Launch everybody", "rocket", "Straight up. Gliders are optional."], shuffle: ["Swap everybody", "swap", "People trade places at random."], spin: ["Spin everybody", "wheel", "Dizzy for a few seconds."], goobs: ["Goob invasion", "slime", "A crowd of monsters where you're standing."], gather: ["Bring everybody here", "users", "The whole island, right next to you."] };
/** Done to one person. */
export const TRICKS = { launch: "Launch", spin: "Spin", trip: "Trip over", dance: "Make them dance", giant: "Giant", tiny: "Tiny", head: "Big head", prop: "Furniture", normal: "Back to normal" };
export const HEIGHTS = { beach: ["Beaches", 5], plaza: ["The plaza", 17.6], roofs: ["Rooftops", 25], peaks: ["Nearly everything", 40] };
export const PROPS = ["toilet", "fridge", "barrel", "crate", "vending", "bathtub", "plantpot", "sofa", "jukebox"];
export const rnd = (seed, i) => { const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
const ease = k => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };
/** How high the water or the lava stands right now. */
export const tideOf = (c, now) => (c ? (HEIGHTS[c.h]?.[1] ?? 17.6) * Math.min(ease((now - c.at) / 16_000), ease((c.end - now) / 12_000)) : 0);
/** Where the tornado's foot is. */
export const twisterAt = (c, now) => { const t = (now - c.at) / 1000, s = c.seed % 100; return [c.x + Math.sin(t * 0.13 + s) * 34 + Math.sin(t * 0.31 + s * 2) * 14, c.z + Math.cos(t * 0.11 + s * 1.3) * 34 + Math.cos(t * 0.27 + s) * 14]; };
/** The nth meteor or falling thing: where it lands, and when. */
export const fallAt = (c, i, every, reach) => [c.x + (rnd(c.seed, i) - 0.5) * reach, c.z + (rnd(c.seed, i + 500) - 0.5) * reach, c.at + 2500 + i * every];
export const COINS = 60;
