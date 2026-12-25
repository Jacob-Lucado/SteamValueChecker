// Everything you can wear in Hometown, what it costs, and what the townsfolk have on. The server checks against this list too.
import { REWARDS } from "./modes.js";
export const KINDS = {
  hair: { name: "Hair", list: ["quiff", "short", "swept", "fade", "spiky", "curls", "afro", "dreads", "mohawk", "bald", "long", "bob", "ponytail", "pigtails", "braids", "bun"], color: "hairColor" },
  beard: { name: "Facial hair", list: ["none", "stubble", "moustache", "goatee", "beard"], color: "hairColor" },
  hat: { name: "Hat", list: ["none", "beanie", "cap", "bucket", "party", "cowboy", "headphones", "tophat", "santa", "catears", "straw", "crown", "halo"], color: "hatColor" },
  face: { name: "Glasses", list: ["none", "glasses", "shades", "goggles"], color: "faceColor" },
  shirt: { name: "Top", list: ["tee", "stripes", "hoodie", "jacket", "overalls", "dress", "puffer", "suit"], color: "shirtColor" },
  pants: { name: "Bottoms", list: ["jeans", "shorts", "cargo", "skirt"], color: "pantsColor" },
  shoes: { name: "Shoes", list: ["sneakers", "boots"], color: "shoesColor" },
  back: { name: "On your back", list: ["none", "pack", "cape", "guitar", "jet", "wings", "satchel", "turtle", "crystals", "rotor", "phoenix"], color: "backColor" },
  suit: { name: "Character", list: ["rook", "vex", "kestrel", "juno", "none", "sable", "brine", "taffy", "sprout", "yuki", "marrow", "cinder", "warden", "robot", "astro", "shark", "dragon", "knight", "wizard", "nimbus", "aurum"], color: "suitColor" },
  glider: { name: "Glider", list: ["classic", "kite", "bat", "umbrella", "manta", "dragon"], color: "gliderColor" },
  trail: { name: "Trail", list: ["none", "sparkle", "hearts", "leaves", "bubbles", "music", "fire", "rainbow"], color: "trailColor" },
  pet: { name: "Pet", list: ["none", "duck", "bunny", "cat", "dog", "fox", "penguin", "frog", "dragon"], color: "petColor" }
};
export const SHOP = {
  hat_beanie: 60, hat_cap: 60, hat_bucket: 60, hat_party: 80, hat_cowboy: 120, hat_headphones: 150, hat_tophat: 180, hat_santa: 90, hat_catears: 140, hat_straw: 80, hat_crown: 400, hat_halo: 300,
  face_glasses: 40, face_shades: 90, face_goggles: 120, shirt_hoodie: 70, shirt_jacket: 90, shirt_stripes: 60, shirt_overalls: 80, shirt_dress: 80, shirt_puffer: 130, shirt_suit: 200,
  pants_cargo: 60, pants_skirt: 50, shoes_boots: 60, back_pack: 90, back_cape: 220, back_guitar: 240, back_jet: 350, back_wings: 500,
  suit_sable: 400, suit_brine: 500, suit_taffy: 450, suit_sprout: 400, suit_yuki: 550, suit_marrow: 600, suit_cinder: 800, suit_warden: 900,
  suit_robot: 600, suit_astro: 700, suit_shark: 500, suit_dragon: 650, suit_knight: 750, suit_wizard: 600,
  pet_duck: 150, pet_bunny: 200, pet_cat: 250, pet_dog: 250, pet_fox: 300, pet_penguin: 350, pet_frog: 200, pet_dragon: 800
};
export const NAMES = { none: "None", satchel: "Courier satchel", turtle: "Turtle shell", crystals: "Crystal spines", rotor: "Tiny rotor", phoenix: "Phoenix wings", classic: "Classic", kite: "Box kite", bat: "Night bat", umbrella: "Umbrella", manta: "Manta", sparkle: "Sparkles", hearts: "Hearts", leaves: "Leaves", bubbles: "Bubbles", music: "Music notes", fire: "Fire", rainbow: "Rainbow", bald: "Bald", short: "Short", spiky: "Spiky", long: "Long", bun: "Bun", mohawk: "Mohawk", bob: "Bob", ponytail: "Ponytail", braids: "Braids", afro: "Afro", beard: "Full beard", stubble: "Stubble", moustache: "Moustache", goatee: "Goatee", quiff: "Quiff", swept: "Swept", fade: "Fade", curls: "Curls", dreads: "Dreads", pigtails: "Pigtails", beanie: "Beanie", cap: "Cap", bucket: "Bucket hat", party: "Party hat", cowboy: "Cowboy hat", headphones: "Headphones", tophat: "Top hat", santa: "Santa hat", catears: "Cat ears", straw: "Straw hat", crown: "Crown", halo: "Halo", glasses: "Glasses", shades: "Shades", goggles: "Goggles", tee: "T-shirt", stripes: "Striped tee", hoodie: "Hoodie", jacket: "Bomber jacket", overalls: "Overalls", dress: "Dress", puffer: "Puffer coat", suit: "Suit", jeans: "Jeans", shorts: "Shorts", cargo: "Cargo pants", skirt: "Skirt", sneakers: "Sneakers", boots: "Boots", pack: "Backpack", cape: "Cape", guitar: "Guitar", jet: "Jetpack", wings: "Angel wings", robot: "Bolt the robot", astro: "Astronaut", shark: "Shark onesie", dragon: "Dragon", knight: "Knight", wizard: "Wizard", duck: "Duck", bunny: "Bunny", cat: "Cat", dog: "Dog", fox: "Fox", penguin: "Penguin", frog: "Frog" };
export const COLORS = { skin: ["#ffe0c8", "#f2c6a0", "#e0a878", "#c68642", "#9a6238", "#70432a", "#4a2c1e"], hairColor: ["#1f1a1c", "#5a3a22", "#8d5a2e", "#d9a24a", "#f3dfa2", "#b8391f", "#9aa0ad", "#f4f4f8", "#ff5fa2", "#3a7bf0", "#25c2b0", "#8a5cf0"], any: ["#f7f7f4", "#9aa3b5", "#3b4257", "#1d1f2b", "#e8413c", "#ff8a2b", "#ffcf33", "#7ccf3f", "#2f9a55", "#25c2b0", "#4da3ff", "#2f55d4", "#8a5cf0", "#d14fd6", "#ff6fae", "#8a5a34", "#e2c49a"], eyeColor: ["#4a2f1c", "#2f6fbf", "#3f9a5a", "#7a5cc0", "#6a7484", "#c98a2a"] };
/** The characters. look: how each one starts out. two: they have a second color. face: hair, skin and body type are yours to change. */
export const CHARS = {
  rook: { name: "Rook", line: "Packed for anything", face: 1, look: { suitColor: "#e8573c", suitColor2: "#eef1f7", skin: "#f2c6a0", hair: "quiff", hairColor: "#5a3a22", frame: "a", build: "fit" } },
  vex: { name: "Vex", line: "Never touches the brakes", face: 1, look: { suitColor: "#ff2f7e", suitColor2: "#2b2f45", skin: "#f2c6a0", hair: "bob", hairColor: "#25c2b0", eyeColor: "#2f6fbf", frame: "b", build: "fit" } },
  kestrel: { name: "Kestrel", line: "Flies anything with wings", face: 1, look: { suitColor: "#8a5a34", suitColor2: "#5d6b4a", skin: "#e0a878", hair: "swept", hairColor: "#1f1a1c", beard: "stubble", frame: "a", build: "strong" } },
  juno: { name: "Juno", line: "Fixes it, usually", face: 1, look: { suitColor: "#3a63b8", suitColor2: "#ffcf33", skin: "#9a6238", hair: "ponytail", hairColor: "#1f1a1c", frame: "b", build: "fit" } },
  none: { name: "Your own", line: "Mix and match any clothes", face: 1, look: {} },
  sable: { name: "Sable", line: "You won't hear a thing", face: 1, look: { suitColor: "#2b2f45", suitColor2: "#e8413c", skin: "#e0a878", eyeColor: "#4a2f1c", frame: "a", build: "slim" } },
  brine: { name: "Captain Brine", line: "Polite, for a pirate", face: 1, look: { suitColor: "#8c2437", suitColor2: "#23283c", skin: "#e0a878", hair: "long", hairColor: "#5a3a22", beard: "beard", frame: "a", build: "strong" } },
  taffy: { name: "Taffy", line: "Smells like a fairground", look: { suitColor: "#ff8fc0", suitColor2: "#fff3df" } },
  sprout: { name: "Sprout", line: "Hug at your own risk", look: { suitColor: "#5fb04a", suitColor2: "#ff7a3d" } },
  yuki: { name: "Yuki", line: "A yeti who feels the cold", look: { suitColor: "#eef4ff", suitColor2: "#7fb4e8" } },
  marrow: { name: "Marrow", line: "All bones, no worries", look: { suitColor: "#f3ecd9", suitColor2: "#7b3bd6" } },
  cinder: { name: "Cinder", line: "Runs a little hot", look: { suitColor: "#4a4350", suitColor2: "#ff6a1a" } },
  warden: { name: "Warden", line: "Built like a door", look: { suitColor: "#dfe5f0", suitColor2: "#2fd8ff" } },
  robot: { name: "Bolt", line: "Beeps when happy", one: 1, look: { suitColor: "#4da3ff" } }, astro: { name: "Astro", line: "Long way from home", one: 1, look: { suitColor: "#ff8a2b" } },
  shark: { name: "Chomp", line: "It's a onesie", one: 1, face: 1, look: { suitColor: "#5f8fc4" } }, dragon: { name: "Scorch", line: "Also a onesie", one: 1, face: 1, look: { suitColor: "#46b8a0" } },
  knight: { name: "Sir Clank", line: "You will hear him coming", one: 1, look: { suitColor: "#e8413c" } }, wizard: { name: "Fizzwick", line: "Mostly card tricks", one: 1, face: 1, look: { suitColor: "#5b3bd1" } }
};
CHARS.nimbus = { name: "Nimbus", line: "Part cloud, part trouble", look: { suitColor: "#dfe9ff", suitColor2: "#ffe14a" } }; CHARS.aurum = { name: "Aurum", line: "Keeper of the island", look: { suitColor: "#ffc93c", suitColor2: "#ff4d2e" } };
export const FRAMES = { a: "Broad", b: "Curvy" }, BUILDS = { slim: "Slim", fit: "Fit", strong: "Strong" };
export const DEFAULT_LOOK = { skin: "#f2c6a0", hair: "quiff", hairColor: "#5a3a22", shirt: "tee", shirtColor: "#4da3ff", pants: "jeans", pantsColor: "#3b4a6b", hat: "none", hatColor: "#ff7a3d", pet: "none", beard: "none", face: "none", faceColor: "#1d1f2b", shoes: "sneakers", shoesColor: "#e8413c", back: "none", backColor: "#ffcf33", suit: "rook", suitColor: "#e8573c", suitColor2: "#eef1f7", glider: "classic", gliderColor: "#4da3ff", trail: "none", trailColor: "#ffcf33", frame: "a", build: "fit", tall: 1, eyeColor: "#4a2f1c", petColor: "#f2b46a" };
/** Can't be bought: these come with levels. */
export const EARNED = new Map(Object.entries(REWARDS).filter(([, r]) => r.own).map(([l, r]) => [r.own, Number(l)]));
const FREE = new Set(Object.entries(KINDS).flatMap(([k, v]) => v.list.filter(x => !SHOP[`${k}_${x}`] && !EARNED.has(`${k}_${x}`)).map(x => `${k}_${x}`)));
const hex = v => (/^#[0-9a-f]{6}$/i.test(String(v ?? "")) ? String(v).toLowerCase() : null);
/** A look someone sent, with anything they don't own swapped back to what they had. */
export function cleanLook(raw, owned, prev = DEFAULT_LOOK) {
  const out = { ...DEFAULT_LOOK, ...prev };
  if (FRAMES[raw?.frame]) out.frame = raw.frame; if (BUILDS[raw?.build]) out.build = raw.build; const tall = Number(raw?.tall); if (tall >= 0.88 && tall <= 1.1) out.tall = Math.round(tall * 100) / 100;
  for (const k of ["skin", "eyeColor", "suitColor2", ...new Set(Object.values(KINDS).map(v => v.color))]) { const c = hex(raw?.[k]); if (c) out[k] = c; }
  for (const [kind, { list }] of Object.entries(KINDS)) { const v = String(raw?.[kind] ?? ""); if (list.includes(v) && (FREE.has(`${kind}_${v}`) || owned.has(`${kind}_${v}`))) out[kind] = v; }
  return out;
}
export const isFree = k => FREE.has(k);
const L = o => ({ ...DEFAULT_LOOK, suit: "none", hair: "short", ...o });
/** The townsfolk: who they are, where they stand, and what they have to say. */
export const FOLK = {
  maple: { name: "Mayor Maple", job: "Runs the town", look: L({ frame: "b", skin: "#c68642", hair: "bun", hairColor: "#f4f4f8", shirt: "suit", shirtColor: "#8a3bd1", pants: "skirt", pantsColor: "#5b2a92", face: "glasses", shoes: "boots", shoesColor: "#3b2a5a" }), idle: "wave", say: ["Welcome to town! The whole island is yours to wander.", "Drop in on the peak some time. The view is worth the climb.", "Say hello to someone today. That's an order, from the mayor."] },
  pip: { name: "Pip the Builder", job: "Homesteads and building", look: L({ skin: "#ffe0c8", hair: "spiky", hairColor: "#b8391f", shirt: "overalls", shirtColor: "#ff8a2b", pantsColor: "#ff8a2b", face: "goggles", shoes: "boots", shoesColor: "#8a5a34" }), idle: "cheer", say: ["Pick any free homestead on the island. Walk up to its sign and claim it.", "Press B on your land to build. Or tell the Forge what you want and stand back.", "Don't like the neighbors? You can move your homestead, build and all."] },
  biscuit: { name: "Biscuit", job: "Snowball champion", look: L({ skin: "#e0a878", hair: "short", hairColor: "#d9a24a", hat: "beanie", hatColor: "#e8413c", shirt: "puffer", shirtColor: "#4da3ff", pants: "cargo", shoes: "boots" }), idle: "dance", say: ["Bet you can't hit me.", "Hold to throw farther. Aim a little high.", "First one down to the lodge buys the cocoa."] },
  juniper: { name: "Juniper", job: "Threads & Hats", look: L({ frame: "b", skin: "#70432a", hair: "afro", hairColor: "#ff5fa2", shirt: "dress", shirtColor: "#25c2b0", pants: "skirt", face: "glasses", faceColor: "#ffcf33", shoesColor: "#ffcf33" }), idle: "pose", say: ["Darling, that outfit has potential.", "New costumes just came in. The shark is flying off the rack.", "Every pet in here is looking for a home."] },
  rowan: { name: "Captain Rowan", job: "Buys your catch", look: L({ build: "strong", skin: "#e0a878", hair: "bald", beard: "beard", hairColor: "#9aa0ad", hat: "bucket", hatColor: "#ffcf33", shirt: "jacket", shirtColor: "#ffcf33", pants: "cargo", pantsColor: "#2f6fbf", shoes: "boots", shoesColor: "#2f9a55" }), idle: "fish", say: ["Lake fish, river fish, sea fish. They're all different, and I buy the lot.", "The strange ones only bite after dark.", "I once had a golden koi on the line. Once."] },
  fern: { name: "Farmer Fern", job: "Seeds and crops", look: L({ frame: "b", skin: "#c68642", hair: "braids", hairColor: "#5a3a22", hat: "straw", hatColor: "#e8413c", shirt: "overalls", shirtColor: "#2f55d4", pantsColor: "#2f55d4", shoes: "boots", shoesColor: "#7ccf3f" }), idle: "wave", say: ["Plant on your own land, water it three times, and come see me.", "Golden corn takes an hour. Good things do.", "Water a neighbor's garden. They'll do the same for you."] },
  nova: { name: "DJ Nova", job: "Keeps the stage loud", look: L({ frame: "b", skin: "#9a6238", hair: "mohawk", hairColor: "#25c2b0", hat: "headphones", hatColor: "#ff5fa2", face: "shades", faceColor: "#ff6fae", shirt: "jacket", shirtColor: "#1d1f2b", pantsColor: "#1d1f2b", shoesColor: "#ff6fae" }), idle: "dance", say: ["Step on the floor and pick a track. Everyone hears it.", "Fireworks at the top of every hour. Don't miss it."] },
  olive: { name: "Chef Olive", job: "The Daily Bean", look: L({ frame: "b", skin: "#ffe0c8", hair: "ponytail", hairColor: "#1f1a1c", shirt: "tee", shirtColor: "#f7f7f4", pantsColor: "#3b4257", extra: ["w_chef", "w_apron"], hatColor: "#e8413c", faceColor: "#e8413c" }), idle: "wave", say: ["Coffee makes you quick. Cocoa makes you jump. Pick your poison.", "The cinnamon rolls are gone by noon."] },
  gale: { name: "Commander Gale", job: "Storm runs", look: L({ suit: "kestrel", frame: "b", suitColor: "#6a4bd8", suitColor2: "#ffcf33", skin: "#9a6238", hair: "braids", hairColor: "#f4f4f8" }), idle: "flex", say: ["Sixteen drop in. One walks out. Interested?", "You land with a pickaxe and nothing else. The rest is up to you.", "The storm always wins in the end. Just don't be first."] },
  dash: { name: "Dash", job: "Races", look: L({ skin: "#e0a878", hair: "mohawk", hairColor: "#e8413c", face: "goggles", faceColor: "#ffcf33", shirt: "jacket", shirtColor: "#e8413c", pants: "cargo", pantsColor: "#1d1f2b", shoes: "boots", shoesColor: "#1d1f2b" }), idle: "cheer", say: ["Land, sea, air or on foot. Pick one and try to keep up.", "That ghost on the track? That's you, on your best day.", "Gold on all four and I'll call you boss."] },
  poppy: { name: "Poppy", job: "Island deliveries", look: L({ frame: "b", skin: "#ffe0c8", hair: "pigtails", hairColor: "#b8391f", hat: "cap", hatColor: "#3a7bf0", shirt: "tee", shirtColor: "#3a7bf0", pants: "shorts", pantsColor: "#e2c49a", back: "satchel", backColor: "#c98a4e" }), idle: "wave", say: ["Got two legs and a glider? You're hired.", "Drop it off quick and there's extra in it for you.", "Take a buggy, take the train, I don't mind how it gets there."] },
  moss: { name: "Professor Moss", job: "Studies the grove", look: L({ skin: "#4a2c1e", hair: "bald", beard: "beard", hairColor: "#f4f4f8", suit: "wizard", suitColor: "#2f9a55" }), idle: "think", say: ["The grove lights up at night. So do the things living in it.", "Bring a net. I'll pay for a full journal.", "There are twenty bits of stardust on the island every day. I've counted. Twice."] }
};
