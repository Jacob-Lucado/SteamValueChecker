// Hometown: every Discord server gets an island of its own on the website. Members run round it together, chat, build a
// homestead with the Forge, fish, farm, dig, craft, drive, and fight what lives underground. The browser draws the island
// and moves your character; this keeps the live room, decides who got hurt and what was found, runs the monsters, checks
// everything that's built or dug, saves each town, and pays out quests.
import { linksIn, makeLinks } from "./townlinks.js";
import { gifOf, isGifPage, readGif } from "./towngif.js";
import { makeSacks } from "./townsacks.js";
import { makePhotos } from "./townphotos.js";
import { careful, guard } from "./careful.js";
import { hear, say as shareWith } from "./townbus.js";
import { makeEdit } from "./townedit.js";
import { makeArena } from "./townarena.js";
import { ARENA } from "../public/town/arenadata.js";
import { makeYellow } from "./townyellow.js";
import { makeGiants } from "./towngiants.js";
import { makePlanets } from "./townplanets.js";
import { REALMS, clues, due, latest, spotAcross, spotOn, whereIs } from "./towncoin.js";
import { makeWhy } from "./townwhy.js";
import { makeSky } from "./townsky.js";
import { makeWide } from "./townwide.js";
import { makeRoam } from "./townroam.js";
import { makeCake } from "./towncake.js";
import { PARKED } from "../public/town/wideplan.js";
import { raise } from "../public/town/solid.js";
import { setKits } from "../public/town/kits.js";
import { makeAngel } from "./townangel.js";
import { HALF, PLANETS, SKY, X_MAX, byDim, byId, carried, planetAt, shipSpot, shortWay } from "../public/town/planets.js";
import { isSpace } from "../public/town/galaxy.js";
import { makeCosmos } from "./towncosmos.js";
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { dirname, join } from "node:path";
import { WebSocketServer } from "ws";
import { rasterize, buildOrder, templatePlan } from "./townbuild.js";
import { I, setIsland, safeAt, height, homeAt, homeOf, homeSide, sideOf, waterAt, placeAt, starsFor, pearlsFor, rng, hourAt, nightAt } from "../public/town/land.js";
import { openCaves, floorAt, mayDig, ROOMS, UNDER, underAt, DIG_R, cAt } from "../public/town/under.js";
import * as G from "../public/town/gear.js";
import { isDance } from "../public/town/dances.js";
import { MATS, validBlock, kindOf, shapeOf } from "../public/town/homeblocks.js";
import { SHOP, DEFAULT_LOOK, cleanLook } from "../public/town/wear.js";
import { BUILT, RIDES, STANDS, inTheWay } from "../public/town/plan.js";
import { ARRIVE, DIGSITES, inLava } from "../public/town/far.js";
import { makeModes } from "./townmodes.js";
import { RACES, clock } from "../public/town/modes.js";
import { makeStaff, GLOBAL, foul } from "./townstaff.js";
import { makeNightmare } from "./townnightmare.js";
import { fallAt, COINS } from "../public/town/chaos.js";
import { here, onPlanet, tideIn } from "../public/town/worldspots.js";
import { isHidden } from "./hidden.js";
import { makeTv } from "./towntv.js";
import { STILL } from "../public/town/whoplan.js";
import { DOCKED, VEHICLES, afloat, PAINT } from "../public/town/garage.js";
import { makeCraft } from "./towncraft.js";
import { makeWild } from "./townwild.js";
import { across, besides, over, shipFor } from "../public/town/skylist.js";
import { makeMarket } from "./townmarket.js";
import { makeTables } from "./towntables.js";
import { makeGolf } from "./towngolf.js";
import { PAGES as GUIDE, REWARD } from "../public/town/guide.js";
import { makeBadges } from "./townbadges.js";
import { falling, holds } from "../public/town/support.js";
import { makeBolt } from "./townbolt.js";
import { makeProfiles } from "./townprofile.js";
import { makeRadio } from "./townradio.js";
import { groundAt } from "../public/town/solid.js";
import { makeCity } from "./towncity.js";
import { homeTables } from "../public/town/tablelist.js";
import { makeHunt } from "./townhunt.js";
import { makeCrowd } from "./towncrowd.js";
import { makeWobble } from "./townwobble.js";
import { makeKeep } from "./townkeep.js";
import { createBeats } from "./townbeat.js";
import { makeParty } from "./townparty.js";
import { makeFoes, defend, DODGE_MS } from "./townfoes.js";

export { SHOP, DEFAULT_LOOK, cleanLook };
const WORLD = new URL("../public/town/world/", import.meta.url);
setIsland(JSON.parse(readFileSync(new URL("island.json", WORLD), "utf8")), brotliDecompressSync(readFileSync(new URL("height.bin.br", WORLD)))); openCaves();
{ const read = f => JSON.parse(readFileSync(new URL(f, WORLD), "utf8")), kits = read("kits.json"); raise(setKits(kits, read("walls.json")), kits); }
const DREADS = new Set(Object.values(G.MOBS).filter(m => m.dread || m.name === "The Landlady").map(m => m.name));
const DIR = join(dirname(process.env.DATABASE_PATH || "data/steamvaluechecker.db"), "towns");
export const PLOT = I.homeSize, PLOT_H = 24, PLOT_DEEP = 20, PLOT_MAX_BLOCKS = 6000, HOMES = I.homes.length;
export const BLOCK_TYPES = MATS.length; // 0 is air
/** How long nobody can hurt you once you're in and on your feet, and the longest that waits for you to land. */
const NEW_IN = 20_000, NEW_WAIT = 180_000;
const SAVE_MS = 30_000, TICK_MS = 80, CHAT_MAX = 160, NAME_MAX = 24, VOICE_REACH = 46, DIG_MAX = 6000, DIG_MS = 48 * 3600_000, OLD_PLOT = 12;
const ORES = G.oreSpots(UNDER, rng, floorAt);

/** Takes a town saved before the island and moves everyone's build to the middle of a new, bigger homestead. */
export function bringOver(d) {
    if (d && !(d.v >= 3)) { d = older(d); if (!d) return d; /* the planets got a lot bigger, so they had to move apart */ const move = (L, at) => (L ?? []).filter(q => (q[at] = carried(q[at])) !== null); d.digs = move(d.digs, 0); d.torches = move(d.torches, Array.isArray(d.torches?.[0]) ? 0 : "x"); d.benches = move(d.benches, "x"); if (d.edits?.a) d.edits.a = Object.fromEntries(Object.entries(d.edits.a).filter(([, e]) => (e[2] = carried(e[2])) !== null)); d.v = 3; }
    return d;
}
function older(d) {
    if (!d || d.v >= 2) return d;
    const by = (PLOT - OLD_PLOT) / 2, plots = {};
    for (const [slot, P] of Object.entries(d.plots ?? {})) { const crops = {}; for (const [k, c] of Object.entries(P.crops ?? {})) { const [x, y, z] = k.split(",").map(Number); crops[`${x + by},${y},${z + by}`] = c; } plots[slot] = { ...P, blocks: (P.blocks ?? []).map(([x, y, z, b]) => [x + by, y, z + by, b]), crops }; }
    for (const p of Object.values(d.people ?? {})) delete p.pos;
    return { ...d, v: 2, plots };
}
/** The box a homestead's Forge builds in: the middle 16 by 16, so there's lawn left round it. */
const FORGE = 16, FORGE_IN = (PLOT - FORGE) / 2;

// ---------- quests: what each one counts and what it pays ----------
export const QUESTS = [
    { id: "hello", npc: "maple", title: "Say hi in chat", goal: 1, stat: "chat", pay: 20 },
    { id: "wave", npc: "maple", title: "Wave at someone", goal: 1, stat: "wave", pay: 20 },
    { id: "plot", npc: "pip", title: "Claim a homestead", goal: 1, stat: "plot", pay: 40 },
    { id: "build10", npc: "pip", title: "Place 10 blocks on your land", goal: 10, stat: "placed", pay: 50 },
    { id: "build100", npc: "pip", title: "Build something big: 100 blocks", goal: 100, stat: "placed", pay: 150 },
    { id: "snow1", npc: "biscuit", title: "Hit someone with a snowball", goal: 1, stat: "snowhit", pay: 30 },
    { id: "snow10", npc: "biscuit", title: "Land 10 snowballs", goal: 10, stat: "snowhit", pay: 80 },
    { id: "outfit", npc: "juniper", title: "Try on a new look", goal: 1, stat: "look", pay: 30 },
    { id: "snowman", npc: "maple", title: "Find the hidden snowman", goal: 1, stat: "snowman", pay: 40 },
    { id: "dance", npc: "biscuit", title: "Dance in the plaza", goal: 1, stat: "dance", pay: 20 },
    { id: "autobuild", npc: "pip", title: "Describe a build and let the Forge make it", goal: 1, stat: "autobuild", pay: 40 },
    { id: "fish1", npc: "rowan", title: "Catch a fish", goal: 1, stat: "fish", pay: 30 },
    { id: "fish10", npc: "rowan", title: "Catch 10 fish", goal: 10, stat: "fish", pay: 90 },
    { id: "fishrare", npc: "rowan", title: "Land a rare fish (or better)", goal: 1, stat: "fishrare", pay: 100 },
    { id: "species", npc: "rowan", title: "Fill 8 pages of the fish journal", goal: 8, stat: "species", pay: 150 },
    { id: "golden", npc: "rowan", title: "Catch the legendary golden koi", goal: 1, stat: "legend", pay: 300 },
    { id: "pet", npc: "juniper", title: "Bring a companion along", goal: 1, stat: "pet", pay: 50 },
    { id: "plant1", npc: "fern", title: "Plant a seed on your land", goal: 1, stat: "planted", pay: 30 },
    { id: "harvest1", npc: "fern", title: "Harvest your first crop", goal: 1, stat: "harvested", pay: 40 },
    { id: "waterhelp", npc: "fern", title: "Water a neighbor's plant", goal: 1, stat: "waterhelp", pay: 40 },
    { id: "harvest25", npc: "fern", title: "Harvest 25 crops", goal: 25, stat: "harvested", pay: 120 },
    { id: "pumpkin", npc: "fern", title: "Grow a giant pumpkin", goal: 1, stat: "pumpkin", pay: 80 },
    { id: "goldcorn", npc: "fern", title: "Grow golden corn", goal: 1, stat: "goldcorn", pay: 200 },
    { id: "places", npc: "maple", title: "Visit 13 places", goal: 13, stat: "places", pay: 200 },
    { id: "places21", npc: "maple", title: "Visit all 31 places, islands and all", goal: 31, stat: "places", pay: 350 },
    { id: "deep", npc: "moss", title: "Find Underhaven, the town under the town", goal: 1, stat: "village", pay: 100 },
    { id: "deepall", npc: "moss", title: "Set foot in all 14 caverns", goal: 14, stat: "caves", pay: 250 },
    { id: "dig50", npc: "moss", title: "Dig 50 holes", goal: 50, stat: "dug", pay: 60 },
    { id: "ore10", npc: "moss", title: "Mine 10 ore veins", goal: 10, stat: "ore", pay: 90 },
    { id: "craft1", npc: "pip", title: "Craft something (press comma)", goal: 1, stat: "crafted", pay: 50 },
    { id: "smelt5", npc: "pip", title: "Smelt 5 things in a furnace", goal: 5, stat: "smelted", pay: 80 },
    { id: "armor2", npc: "pip", title: "Wear iron armor or better", goal: 2, stat: "armor", pay: 150 },
    { id: "charm1", npc: "moss", title: "Put a charm on something at the Forgotten Ruins", goal: 1, stat: "charms", pay: 200 },
    { id: "recipes20", npc: "pip", title: "Make 20 different things", goal: 20, stat: "recipes", pay: 300 },
    { id: "cook1", npc: "olive", title: "Cook something and eat it", goal: 1, stat: "cooked_eaten", pay: 60 },
    { id: "berries10", npc: "fern", title: "Pick berries from 10 bushes", goal: 10, stat: "berries", pay: 60 },
    { id: "wildride", npc: "fern", title: "Ride a wildling", goal: 1, stat: "wildrides", pay: 200 },
    { id: "wild1", npc: "fern", title: "Make friends with a wildling", goal: 1, stat: "caught", pay: 60 },
    { id: "wild5", npc: "fern", title: "Make friends with 5 kinds of wildling", goal: 5, stat: "wilds", pay: 150 },
    { id: "wildhome", npc: "fern", title: "Put a wildling to work at home", goal: 1, stat: "wildjobs", pay: 80 },
    { id: "wild15", npc: "fern", title: "Make friends with 15 kinds", goal: 15, stat: "wilds", pay: 600 },
    { id: "wild23", npc: "fern", title: "Make friends with all 29 kinds", goal: 29, stat: "wilds", pay: 1200 },
    { id: "hatch1", npc: "fern", title: "Take an egg from a nest and hatch it", goal: 1, stat: "hatched", pay: 100 },
    { id: "bred1", npc: "fern", title: "Get an egg from two of your own", goal: 1, stat: "bred", pay: 150 },
    { id: "ranger1", npc: "tully", title: "Beat a ranger in a duel", goal: 1, stat: "rangers", pay: 80 },
    { id: "ranger4", npc: "tully", title: "Beat 4 different rangers", goal: 4, stat: "rangers", pay: 300 },
    { id: "ranger8", npc: "tully", title: "Beat all 8 rangers", goal: 8, stat: "rangers", pay: 1500 },
    { id: "brood1", npc: "moss", title: "Beat the Broodmother under the Glowcap Grove", goal: 1, stat: "brood", pay: 300 },
    { id: "rare1", npc: "pip", title: "Own something Rare or better", goal: 3, stat: "toprarity", pay: 80 },
    { id: "legend1", npc: "pip", title: "Own something Legendary", goal: 5, stat: "toprarity", pay: 400 },
    { id: "mythic1", npc: "pip", title: "Own something Mythic", goal: 6, stat: "toprarity", pay: 1000 },
    { id: "found5", npc: "moss", title: "Find 5 weapons in chests or on bosses", goal: 5, stat: "gunsfound", pay: 150 },
    { id: "rocket1", npc: "skye", title: "Take off with a sky rocket", goal: 1, stat: "rockets", pay: 50 },
    { id: "spot1", npc: "bones_", title: "Dig up a treasure spot", goal: 1, stat: "spots", pay: 60 },
    { id: "spot15", npc: "bones_", title: "Dig up 15 treasure spots", goal: 15, stat: "spots", pay: 300 },
    { id: "star1", npc: "fern", title: "Give a wildling a star", goal: 1, stat: "wildstars", pay: 100 },
    { id: "star5", npc: "fern", title: "Raise a wildling to five stars", goal: 5, stat: "wildtopstar", pay: 800 },
    { id: "swap1", npc: "marco", title: "Trade a wildling with somebody", goal: 1, stat: "swaps", pay: 80 },
    { id: "alpha1", npc: "tully", title: "Beat or catch an alpha", goal: 1, stat: "alphas", pay: 200 },
    { id: "relics8", npc: "moss", title: "Dig up 8 different relics", goal: 8, stat: "relics", pay: 250 },
    { id: "fort", npc: "pip", title: "Put up 20 fort pieces", goal: 20, stat: "pieces", pay: 60 },
    { id: "mob1", npc: "biscuit", title: "Beat your first monster", goal: 1, stat: "mobs", pay: 40 },
    { id: "gate1", npc: "biscuit", title: "Go through the gate on Ember Isle", goal: 1, stat: "gate", pay: 60 },
    { id: "flip30", npc: "biscuit", title: "Beat 30 monsters in Nwotemoh", goal: 30, stat: "flipmobs", pay: 250 },
    { id: "odacul", npc: "biscuit", title: "Beat Odacul", goal: 1, stat: "odacul", pay: 500 },
    { id: "mob50", npc: "biscuit", title: "Beat 50 monsters", goal: 50, stat: "mobs", pay: 200 },
    { id: "guardian", npc: "moss", title: "Bring down the Old Guardian", goal: 1, stat: "guardian", pay: 300 },
    { id: "chest5", npc: "moss", title: "Open 5 chests", goal: 5, stat: "chests", pay: 70 },
    { id: "cards", npc: "maple", title: "Collect 20 postcards", goal: 20, stat: "cards", pay: 400 },
    { id: "cards28", npc: "maple", title: "Collect all 38 postcards", goal: 38, stat: "cards", pay: 300 },
    { id: "stars20", npc: "moss", title: "Pick up 20 stardust", goal: 20, stat: "stars", pay: 100 },
    { id: "pearl1", npc: "kai", title: "Dive for a pearl", goal: 1, stat: "pearls", pay: 40 },
    { id: "pearls25", npc: "kai", title: "Bring up 25 pearls", goal: 25, stat: "pearls", pay: 200 },
    { id: "critters", npc: "moss", title: "Net 12 critters", goal: 12, stat: "critters", pay: 100 },
    { id: "drive", npc: "nova", title: "Take a vehicle for a spin", goal: 1, stat: "drive", pay: 30 },
    { id: "video", npc: "nova", title: "Put a video on the big screen", goal: 1, stat: "video", pay: 30 },
    { id: "coffee", npc: "olive", title: "Have a drink at the Daily Bean", goal: 1, stat: "coffee", pay: 20 },
    { id: "run1", npc: "gale", title: "Play a storm run", goal: 1, stat: "runs", pay: 40 },
    { id: "run5k", npc: "gale", title: "Knock out 5 runners", goal: 5, stat: "runkills", pay: 70 },
    { id: "runwin", npc: "gale", title: "Be the last one standing", goal: 1, stat: "runwins", pay: 200 },
    { id: "race1", npc: "dash", title: "Finish a race", goal: 1, stat: "races", pay: 40 },
    { id: "race10", npc: "dash", title: "Finish 10 races", goal: 10, stat: "races", pay: 150 },
    { id: "job1", npc: "poppy", title: "Make your first delivery", goal: 1, stat: "couriers", pay: 40 },
    { id: "job15", npc: "poppy", title: "Make 15 deliveries", goal: 15, stat: "couriers", pay: 200 },
    { id: "event1", npc: "maple", title: "Join in when something happens on the island", goal: 1, stat: "events", pay: 50 },
    { id: "king", npc: "biscuit", title: "Help bring down King Goob", goal: 1, stat: "kings", pay: 120 },
    { id: "decor10", npc: "juniper", title: "Put 10 pieces of furniture in your place", goal: 10, stat: "decor", pay: 90 },
    { id: "like5", npc: "maple", title: "Like 5 of your neighbors' homesteads", goal: 5, stat: "visits", pay: 40 },
    { id: "tags5", npc: "juniper", title: "Tag 5 islanders playing hide and seek", goal: 5, stat: "tags", pay: 60 },
    { id: "cannon1", npc: "maple", title: "Fire yourself out of a cannon", goal: 1, stat: "cannon", pay: 40 },
    { id: "furnace", npc: "cole", title: "Put out The Furnace", goal: 1, stat: "furnace", pay: 350 },
    { id: "magma10", npc: "cole", title: "Beat 10 magma goobs", goal: 10, stat: "mob_magma", pay: 90 },
    { id: "lavadip", npc: "cole", title: "Fall in the lava and live", goal: 1, stat: "lava", pay: 40 },
    { id: "frost10", npc: "skadi", title: "Beat 10 frost goobs", goal: 10, stat: "mob_frost", pay: 90 },
    { id: "pyramid", npc: "wren", title: "Climb the pyramid", goal: 1, stat: "pyramid", pay: 50 },
    { id: "moon8", npc: "luna", title: "Beat 8 moon mites", goal: 8, stat: "mob_moonmite", pay: 90 },
    { id: "keep1", npc: "biscuit", title: "Clear the first floor of the Underkeep", goal: 1, stat: "keepfloor", pay: 150 },
    { id: "wobble1", npc: "biscuit", title: "Get to the end of Wobblewalk", goal: 1, stat: "wobbles", pay: 120 },
    { id: "hunt10", npc: "biscuit", title: "Find 10 hidden islanders in prop hunt", goal: 10, stat: "propfinds", pay: 80 },
    { id: "farm10", npc: "millie", title: "Look after 10 farm animals", goal: 10, stat: "farmhand", pay: 90 },
    { id: "fares5", npc: "dex", title: "Finish 5 driving jobs", goal: 5, stat: "fares", pay: 120 },
    { id: "smolder", npc: "ines", title: "Beat what sleeps under the Sunken Court", goal: 1, stat: "mob_smolder", pay: 300 },
    { id: "otherhome", npc: "maple", title: "Claim a homestead in Nwotemoh", goal: 1, stat: "netemoh", pay: 150 },
    { id: "rust3", npc: "rusty", title: "Finish the Rust Rally", goal: 1, stat: "race_rust", pay: 70 },
    { id: "longroad", npc: "dex", title: "Drive the whole Long Road", goal: 1, stat: "race_long", pay: 300 },
    { id: "laps", npc: "axel", title: "Finish Thunder Laps", goal: 1, stat: "race_speedway", pay: 60 },
    { id: "air10", npc: "axel", title: "Get big air 10 times", goal: 10, stat: "air", pay: 80 },
    { id: "dig1", npc: "bones_", title: "Dig up buried treasure", goal: 1, stat: "treasure", pay: 60 },
    { id: "digs10", npc: "bones_", title: "Dig up 10 treasures", goal: 10, stat: "treasure", pay: 250 },
    { id: "hands8", npc: "bones_", title: "Send 8 deckhands back to bed", goal: 8, stat: "mob_deckhand", pay: 90 },
    { id: "ladder", npc: "skye", title: "Finish the Sky Ladder", goal: 1, stat: "race_ladder", pay: 80 },
    { id: "topsky", npc: "skye", title: "Stand on the highest rock over Cloudbreak", goal: 1, stat: "topsky", pay: 70 },
    { id: "sunset", npc: "kai", title: "Dance on Coral Crown", goal: 1, stat: "beachdance", pay: 40 }
];
export const DAILY_PAY = 25;
// Where the hidden snowman sits (the browser draws it here; the server checks you were near it)
export const SNOWMAN = [-62, 0, -300];

// ---------- fishing ----------
import { BODY, MORE, onPier } from "../public/town/fishlist.js";
export const FISH = [
    ...MORE,
    { id: "boot", name: "Old boot", icon: "🥾", tier: "junk", price: 1, min: 25, max: 32 },
    { id: "can", name: "Soggy can", icon: "🥫", tier: "junk", price: 1, min: 8, max: 12 },
    { id: "minnow", name: "Minnow", icon: "🐟", tier: "common", price: 4, min: 4, max: 10 },
    { id: "bluegill", name: "Bluegill", icon: "🐠", tier: "common", price: 6, min: 10, max: 24, in: "lake" },
    { id: "perch", name: "Yellow perch", icon: "🐟", tier: "common", price: 7, min: 12, max: 30 },
    { id: "carp", name: "Carp", icon: "🐟", tier: "common", price: 9, min: 25, max: 70, in: "lake" },
    { id: "trout", name: "Rainbow trout", icon: "🐟", tier: "uncommon", price: 16, min: 25, max: 60 },
    { id: "catfish", name: "Catfish", icon: "🐡", tier: "uncommon", price: 20, min: 30, max: 95, in: "lake" },
    { id: "pike", name: "Northern pike", icon: "🐊", tier: "uncommon", price: 24, min: 45, max: 110 },
    { id: "eel", name: "Moon eel", icon: "🐍", tier: "rare", price: 40, min: 50, max: 120, night: true },
    { id: "koi", name: "Koi", icon: "🎏", tier: "rare", price: 45, min: 30, max: 80, in: "lake" },
    { id: "puffer", name: "Pufferfish", icon: "🐡", tier: "rare", price: 38, min: 15, max: 40 },
    { id: "chest", name: "Sunken treasure", icon: "💰", tier: "epic", price: 110, min: 30, max: 45 },
    { id: "sturgeon", name: "Sturgeon", icon: "🦈", tier: "epic", price: 90, min: 100, max: 220, in: "lake" },
    { id: "glowfish", name: "Starlight glowfish", icon: "✨", tier: "epic", price: 120, min: 15, max: 35, night: true, in: "lake" },
    { id: "goldkoi", name: "Golden koi", icon: "🌟", tier: "legendary", price: 300, min: 40, max: 90, in: "lake" },
    { id: "crab", name: "Shore crab", icon: "🦀", tier: "common", price: 6, min: 6, max: 18, in: "sea" },
    { id: "mackerel", name: "Mackerel", icon: "🐟", tier: "common", price: 8, min: 20, max: 45, in: "sea" },
    { id: "snapper", name: "Red snapper", icon: "🐠", tier: "uncommon", price: 22, min: 30, max: 80, in: "sea" },
    { id: "squid", name: "Squid", icon: "🦑", tier: "uncommon", price: 26, min: 20, max: 70, in: "sea" },
    { id: "ray", name: "Spotted ray", icon: "🐟", tier: "rare", price: 48, min: 60, max: 160, in: "sea" },
    { id: "tuna", name: "Bluefin tuna", icon: "🐟", tier: "epic", price: 105, min: 120, max: 280, in: "sea" },
    { id: "salmon", name: "River salmon", icon: "🐟", tier: "uncommon", price: 21, min: 40, max: 90, in: "river" }
];
for (const f of FISH) if (BODY[f.id] !== undefined) f.s = BODY[f.id];
const TIER_W = { junk: 7, common: 54, uncommon: 26, rare: 9.5, epic: 3, legendary: 0.6 };
const RANK = { junk: 0, common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 };
export function rollFish(night, where = "lake", rand = Math.random) {
    const pool = FISH.filter(f => (!f.night || night) && (!f.in || f.in === where)), tiers = [...new Set(pool.map(f => f.tier))];
    let roll = rand() * tiers.reduce((n, t) => n + TIER_W[t], 0), tier = tiers[0];
    for (const t of tiers) { roll -= TIER_W[t]; if (roll <= 0) { tier = t; break; } }
    const list = pool.filter(f => f.tier === tier), f = list[Math.floor(rand() * list.length)];
    const k = Math.pow(rand(), 1.7), size = Math.round((f.min + (f.max - f.min) * k) * 10) / 10;
    return { f: f.id, s: size, v: Math.round(f.price * (1 + k * 0.6)) };
}
export const BAG_MAX = 30;

// ---------- gardening: seeds from Fern, three waterings to grow, harvest and sell ----------
export const CROPS = [
    { id: "carrot", name: "Carrot", icon: "🥕", seed: 5, sell: 14, mins: 6 },
    { id: "sunflower", name: "Sunflower", icon: "🌻", seed: 6, sell: 18, mins: 9 },
    { id: "tomato", name: "Tomato", icon: "🍅", seed: 8, sell: 24, mins: 12 },
    { id: "strawberry", name: "Strawberry", icon: "🍓", seed: 10, sell: 32, mins: 18 },
    { id: "pumpkin", name: "Pumpkin", icon: "🎃", seed: 20, sell: 75, mins: 30 },
    { id: "goldcorn", name: "Golden corn", icon: "🌽", seed: 40, sell: 160, mins: 60 }
];
export const CROPS_MAX = 60, BASKET_MAX = 80;
const SOIL = new Set([1, 2]); // grass and dirt blocks (or the plot's own lawn)
const stageMs = c => (CROPS.find(x => x.id === c)?.mins ?? 10) * 60_000 / 3;
/** Moves a watered crop on a stage once its time is up. Returns true if it changed. */
export function ripen(crop, now = Date.now()) {
    if (crop.st >= 3 || !crop.w || now - crop.w < stageMs(crop.c)) return false;
    crop.st++; crop.w = 0; return true;
}

const fileOf = gid => join(DIR, `town-${String(gid).replace(/[^0-9]/g, "")}.json`);
const plain = s => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();

export const BUILD_COST = 60, BUILD_DAILY = 12, BUILD_GAP_MS = 45_000;

/** What it costs to be heard on every planet at once. */
export const SHOUT = 50;
export function attachTown(server, { loose = false, db, userOf, townInfo, designer = null, giveaways = () => null, log = () => {}, dm = null, ownerId = null, stations = [], onFeat = () => {}, songOf = () => null, videoOf = () => null, prizes = null, ads = null, shorten = null, noAds = () => false, isSupporter = () => false, hosted = false, onEmpty = null, photoDir = null, bugAct = null }) {
    const towns = new Map(); // guild id -> live town
    const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

    // ----- people (credits, look and owned outfits follow you to every town) -----
    const meta = (k, fallback) => { try { const v = db.getMeta(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
    const credits = uid => Number(db.getMeta(`towncr:${uid}`)) || 0;
    const addCredits = (uid, n) => { const v = credits(uid) + n; db.setMeta(`towncr:${uid}`, String(v)); return v; };
    const owned = uid => new Set([...meta(`townown:${uid}`, []), ...(ownerId && String(uid) === String(ownerId) ? ["suit_lucado"] : [])]);
    const lookOf = uid => ({ ...DEFAULT_LOOK, ...meta(`townlook:${uid}`, {}) });

    async function open(gid) {
        let T = towns.get(gid);
        if (T) return T.ready;
        T = { gid, players: new Map(), plots: {}, owners: {}, people: {}, digs: [], torches: [], pieces: new Map(), cut: new Map(), mobs: [], rides: freshRides(), radio: null, mid: 1, dirty: false, saving: false, timer: null, saver: null };
        towns.set(gid, T);
        T.ready = (async () => {
            try {
                const d = bringOver(JSON.parse(await readFile(fileOf(gid), "utf8")));
                if (d?.plots) Object.assign(T, { plots: d.plots, owners: d.owners ?? {}, people: d.people ?? {}, boards: d.boards ?? {}, digs: d.digs ?? [], torches: d.torches ?? [], benches: d.benches ?? [], staff: d.staff, bans: d.bans, mutes: d.mutes, reports: d.reports, logs: d.logs, rules: d.rules, edits: d.edits, cosmos: d.cosmos, lim: d.lim ?? {}, sacks: new Map((d.sacks ?? []).map(q => [q.id, q])), sackN: d.sacks?.reduce((a, q) => Math.max(a, q.id), 0) ?? 0 });
            } catch { /* a brand new town */ }
            staff.fresh(T); for (const k of Object.keys(mapedit.whos(T))) if (k[0] === "r") berth_(T, Number(k.slice(2))); wake(T); T.timer = setInterval(guard("town clock", () => tick(T)), TICK_MS); T.slow = setInterval(guard("town tidy", () => tidy(T)), 20_000);
            T.grower = setInterval(() => { grow(T); if ((T.farmed = (T.farmed ?? 0) + 1) % 4 === 0) wild.farm(T); }, 4000);
            T.saver = setInterval(() => save(T), SAVE_MS);
            T.crate = crateOf(gid); T.boss = bossOfTown(gid); T.crater = setInterval(() => { syncCrate(T); syncBoss(T); }, 8000);
            return T;
        })();
        return T.ready;
    }
    async function save(T) {
        if (!T.dirty || T.saving) return;
        T.saving = true; T.dirty = false;
        const body = JSON.stringify({ v: 3, plots: T.plots, owners: T.owners, people: T.people, boards: T.boards ?? {}, digs: T.digs, torches: T.torches, benches: T.benches, staff: T.staff, bans: T.bans, mutes: T.mutes, reports: T.reports, logs: T.logs, rules: T.rules, edits: T.edits, cosmos: T.cosmos, lim: T.lim ?? {}, sacks: [...(T.sacks?.values() ?? [])] });
        try { await mkdir(DIR, { recursive: true }); const f = fileOf(T.gid); await writeFile(f + ".tmp", body); await rename(f + ".tmp", f); }
        catch (e) { T.dirty = true; log("town save", e?.message ?? e); }
        finally { T.saving = false; }
    }
    function close(T) {
        if (T.players.size) return;
        save(T).finally(() => { if (T.players.size) return; clearInterval(T.timer); clearInterval(T.saver); clearInterval(T.grower); clearInterval(T.slow); clearInterval(T.crater); towns.delete(T.gid); onEmpty?.(T.gid); });
    }
    // ----- hidden supply crates: a giveaway prize sitting somewhere in town, first to walk into it wins -----
    const snowTime = id => { try { return Number((BigInt(id) >> 22n) + 1420070400000n); } catch { return null; } };
    function crateOf(gid) {
        try {
            for (const g of db.listGiveaways?.(gid, { limit: 25 }) ?? []) {
                if (g.status !== "active" || db.getMeta(`gwcrate:${g.id}`) !== "town") continue;
                let pos = null; try { pos = JSON.parse(db.getMeta(`gwcratepos:${g.id}`) || "null"); } catch { pos = null; }
                if (!Array.isArray(pos) || !dry(pos[0], pos[1])) {
                    pos = openSpot(30, 330);
                    db.setMeta(`gwcratepos:${g.id}`, JSON.stringify(pos));
                }
                return { id: g.id, x: pos[0], z: pos[1], title: plain(g.title).slice(0, 80) };
            }
        } catch (e) { log("town crate", e?.message ?? e); }
        return null;
    }
    function syncCrate(T) {
        const c = crateOf(T.gid);
        if (JSON.stringify(c) === JSON.stringify(T.crate)) return;
        const was = T.crate; T.crate = c;
        emit(T, { e: "crate", crate: c, gone: Boolean(was && !c) });
    }
    function grabCrate(T, p, d, now) {
        const c = T.crate, gw = giveaways();
        if (!c || !gw || Number(d.id) !== c.id || now - (p.lastGrab || 0) < 1200) return;
        p.lastGrab = now;
        if (Math.hypot(p.x - c.x, p.z - c.z) > 4) return send(p, { t: "toast", text: "Get closer to the crate!" });
        gw.enter(c.id, { userId: p.id, channelId: "town", roleIds: [], boosting: false, joinedAt: null, createdAt: snowTime(p.id) })
            .then(() => {
                send(p, { t: "grabbed", text: "🎁 You got it! Your prize is on its way to your Discord DMs." });
                emit(T, { e: "crategrab", id: p.id, name: p.name }, p);
                setTimeout(() => syncCrate(T), 1500);
            })
            .catch(e => send(p, { t: "toast", text: String(e?.message ?? "Couldn't grab it just now.").replace(/\*\*|`/g, "").replace(/<t:\d+:[a-zA-Z]>/g, "soon").replace(/<[@#&!]*\d+>/g, "") }));
    }

    // ----- boss fights show up in town too: snowball the boss, every hit counts toward the same fight -----
    function bossOfTown(gid) {
        try {
            for (const g of db.listGiveaways?.(gid, { limit: 25 }) ?? []) {
                if (g.status !== "active") continue;
                let b = null; try { b = JSON.parse(db.getMeta(`gwboss:${g.id}`) || "null"); } catch { b = null; }
                if (!b || !(b.hp > 0)) continue;
                let pos = null; try { pos = JSON.parse(db.getMeta(`gwbosspos:${g.id}`) || "null"); } catch { pos = null; }
                if (!Array.isArray(pos) || !dry(pos[0], pos[1])) {
                    pos = openSpot(75, 190, 14);
                    db.setMeta(`gwbosspos:${g.id}`, JSON.stringify(pos));
                }
                return { id: g.id, name: plain(b.name).slice(0, 60), hp: b.hp, max: b.max, x: pos[0], z: pos[1] };
            }
        } catch (e) { log("town boss", e?.message ?? e); }
        return null;
    }
    function syncBoss(T) {
        const b = bossOfTown(T.gid);
        if (JSON.stringify(b) === JSON.stringify(T.boss)) return;
        const was = T.boss; T.boss = b;
        emit(T, { e: "boss", boss: b, down: Boolean(was && !b) });
    }
    function bossHit(T, p, d, now) {
        const b = T.boss, gw = giveaways();
        if (!b || !gw || Number(d.id) !== b.id || now - (p.lastBoss || 0) < 900) return;
        p.lastBoss = now;
        if (Math.hypot(p.x - b.x, p.z - b.z) > 45) return;
        gw.enter(b.id, { userId: p.id, channelId: "town", roleIds: [], boosting: false, joinedAt: null, createdAt: snowTime(p.id) })
            .then(r => {
                if (!r?.boss) return;
                send(p, { t: "bosshit", crit: r.crit, entries: r.entries, defeated: r.defeated });
                T.boss = { ...b, hp: r.hp };
                emit(T, { e: "bosshp", hp: r.hp, max: r.max, name: p.name, crit: r.crit, defeated: r.defeated });
                if (r.defeated) setTimeout(() => syncBoss(T), 2000);
            })
            .catch(e => send(p, { t: "toast", text: String(e?.message ?? "Missed!").replace(/\*\*|`/g, "").replace(/<t:(\d+):[a-zA-Z]>/g, (_, s) => `in ${Math.max(1, Math.round(Number(s) - Date.now() / 1000))}s`).replace(/<[@#&!]*\d+>/g, "") }));
    }

    /** Write every open town now (the site is about to stop). */
    async function flush() { for (let i = 0; i < 40 && [...towns.values()].some(T => T.saving); i++) await new Promise(r => setTimeout(r, 25)); await Promise.all([...towns.values()].map(T => { T.dirty = true; return save(T); })); }

    /** Everything one person gets sent in the same moment goes out in one piece. A crowd's worth of tiny packets is most of the work otherwise. */
    const put = (p, s) => { const k = p.sock._socket; if (k?.cork && !p.held_) { p.held_ = true; k.cork(); setImmediate(() => { p.held_ = false; k.uncork(); }); } p.sock.send(s); };
    const send = (p, m) => { if (m.t === "warp" && !p.bot) p.going = { x: m.x, y: m.y, z: m.z, sky: m.sky ?? null, until: Date.now() + (m.sky ? 9000 : 2500) }; try { if (p.sock.readyState === 1) put(p, JSON.stringify(m)); } catch { /* gone */ } };
    const emit = (T, m, except = null) => { const s = JSON.stringify(m), at = (m.e === "chat" || m.e === "card") && !m.all ? m.d ?? 0 : null; /* talk stays on the planet it was said on */ for (const p of T.players.values()) if (p !== except && (at === null || (p.dim ?? 0) === at)) { try { if (p.sock.readyState === 1) put(p, s); } catch { /* gone */ } } };
    const card = (T, p) => ({ id: p.id, name: p.name, look: p.look, x: p.x, y: p.y, z: p.z, yaw: p.yaw, plot: plotOf(T, p.id), hp: p.hp, sh: p.sh, dim: p.dim ?? 0, held: p.held, off: p.off ?? null, ...(p.passive ? { pas: 1 } : {}), board: p.board, lv: p.lv ?? 1, bd: p.bot ? [] : badges.shown(p.id, T.gid), pn: p.bot ? null : market.nameOf(T, p), w: p.bot ? null : wild.cardOf(T, p), song: p.song ?? null, ba: !p.bot && bolt.away(T, p.id) ? 1 : 0, pc: p.bot ? null : profiles.color(p.id), bot: p.bot && !p.crowd ? 1 : 0, np: p.crowd ? 1 : 0, vc: p.mic ? { on: true, mute: p.mute || Boolean(staff.muted(T, p.id)) } : null, r: p.bot || p.ghost ? 0 : staff.rank(T, p), trick: p.trick ?? null });

    // ----- quests -----
    function person(T, uid) {
        const P = T.people[uid] ??= { stats: {}, done: {}, daily: null };
        P.stats ??= {}; P.done ??= {};
        return P;
    }
    function progress(T, p, stat, n = 1, set = false) {
        if (p.bot) return;
        const P = person(T, p.id);
        P.stats[stat] = set ? Math.max(P.stats[stat] ?? 0, n) : (P.stats[stat] ?? 0) + n;
        T.dirty = true;
        for (const q of QUESTS) {
            if (q.stat !== stat || P.done[q.id] || P.stats[stat] < q.goal) continue;
            P.done[q.id] = Date.now();
            const total = addCredits(p.id, q.pay);
            send(p, { t: "quest", id: q.id, title: q.title, pay: q.pay, credits: total }); modes.addXp(T, p, 30 + Math.round(q.pay / 2));
        }
        send(p, { t: "stats", stats: P.stats }); modes.counted(T, p, stat, n, set); badges.check(T, p, P.stats, stat);
    }
    function questView(T, uid) { const P = person(T, uid); return { stats: P.stats, done: P.done }; }
    function daily(T, p) {
        const P = person(T, p.id), today = new Date().toISOString().slice(0, 10);
        if (P.daily === today) return;
        P.daily = today; T.dirty = true;
        const total = addCredits(p.id, DAILY_PAY);
        send(p, { t: "quest", id: "daily", title: "Daily visit", pay: DAILY_PAY, credits: total });
    }

    // ----- plots -----
    /** Everybody can have three homes: one here, one in the other world and one on another planet. You get the one for the side you're on. */
    const ownKey = (uid, side) => (side === 2 ? `^${uid}` : side ? `~${uid}` : uid);
    function plotOf(T, uid, side = sideOf(T.players.get(uid)?.dim ?? 0)) { const s = T.owners[ownKey(uid, side)]; return s === undefined ? null : s; }
    /** Claims a homestead, or moves the one you have (build, garden and all) to a free spot. */
    function claim(T, p, d) {
        if (p.dim === 2 || p.dim >= 100) return; const side = sideOf(p.dim ?? 0); let slot = Number(d.slot); const mine = plotOf(T, p.id), free = k => Number.isInteger(k) && k >= 0 && k < HOMES && !T.plots[k] && homeSide(k) === side;
        if (!Number.isInteger(slot)) { slot = 0; while (slot < HOMES && !free(slot)) slot++; }
        if (slot === mine) return;
        if (!free(slot)) return send(p, { t: "toast", text: slot >= HOMES ? "Every homestead is taken. Ask a manager to free one up." : "Somebody already lives here." });
        if (mine !== null) { const [ax, az] = homeAt(mine), [bx, bz, by] = homeAt(slot), ay = homeAt(mine)[2]; T.plots[slot] = { ...T.plots[mine], name: p.name }; delete T.plots[mine]; for (const q of T.digs) if (homeOf(q[0], q[2]) === mine) { q[0] += bx - ax; q[1] += by - ay; q[2] += bz - az; } }
        else T.plots[slot] = { owner: p.id, name: p.name, blocks: [] };
        T.owners[ownKey(p.id, side)] = slot; T.dirty = true; if (side === 1) progress(T, p, "netemoh", 1, true); if (side === 2) progress(T, p, "offworld", 1, true);
        emit(T, { e: "plot", slot, from: mine, owner: p.id, name: p.name, blocks: T.plots[slot].blocks, crops: T.plots[slot].crops ?? {} });
        if (mine !== null) emit(T, { e: "digs", digs: T.digs.map(q => q.slice(0, 4)) });
        progress(T, p, "plot", 1, true);
    }
    function placeBlock(T, p, x, y, z, b) {
        const slot = plotOf(T, p.id); if (slot === null) return send(p, { t: "toast", text: "Claim a homestead first. Look for a free sign out on the island." });
        if (![x, y, z, b].every(Number.isInteger) || x < 0 || x >= PLOT || z < 0 || z >= PLOT || y < -PLOT_DEEP || y >= PLOT_H || !validBlock(b)) return send(p, { t: "undo", x, y, z });
        const P = T.plots[slot], at = P.blocks.findIndex(k => k[0] === x && k[1] === y && k[2] === z);
        if (b !== 0 && P.crops?.[`${x},${y},${z}`]) return send(p, { t: "undo", x, y, z });
        if (b === 0) {
            if (at < 0) return;
            P.blocks.splice(at, 1);
            if (P.crops?.[`${x},${y + 1},${z}`]) { delete P.crops[`${x},${y + 1},${z}`]; emit(T, { e: "crop", slot, k: `${x},${y + 1},${z}`, crop: null }); }
        } else {
            if (at >= 0) P.blocks[at][3] = b;
            else { if (P.blocks.length >= PLOT_MAX_BLOCKS) return send(p, { t: "toast", text: `That's ${PLOT_MAX_BLOCKS} blocks, the most a homestead can hold.` }); P.blocks.push([x, y, z, b]); progress(T, p, "placed"); }
        }
        T.dirty = true;
        emit(T, { e: "set", slot, x, y, z, b }, p);
    }

    /** Many blocks at once: a wall, a roof, a whole cabin, or taking any of that back. set: [x, y, z, block] each. */
    function placeMany(T, p, set) {
        const slot = plotOf(T, p.id); if (slot === null || !Array.isArray(set)) return; const P = T.plots[slot], at = new Map(P.blocks.map(k => [k[0] + k[1] * 64 + k[2] * 4096, k])), done = [], gone_ = new Set(); let fresh = 0, full = false;
        for (const q of set.slice(0, 700)) {
            if (!Array.isArray(q) || q.length !== 4) continue; const [x, y, z, b] = q; if (![x, y, z].every(Number.isInteger) || x < 0 || x >= PLOT || z < 0 || z >= PLOT || y < -PLOT_DEEP || y >= PLOT_H || !validBlock(b)) continue;
            const key = x + y * 64 + z * 4096, was = at.get(key); if (b === (was?.[3] ?? 0) || b && P.crops?.[`${x},${y},${z}`]) continue;
            if (!b) { at.delete(key); gone_.add(was); if (P.crops?.[`${x},${y + 1},${z}`]) { delete P.crops[`${x},${y + 1},${z}`]; emit(T, { e: "crop", slot, k: `${x},${y + 1},${z}`, crop: null }); } }
            else if (was) was[3] = b; else { if (at.size >= PLOT_MAX_BLOCKS) { full = true; continue; } at.set(key, [x, y, z, b]); fresh++; }
            done.push([x, y, z, b]);
        }
        if (full) send(p, { t: "toast", text: `That's ${PLOT_MAX_BLOCKS} blocks, the most a homestead can hold.` });
        if (done.length) { P.blocks = [...at.values()]; T.dirty = true; if (fresh) progress(T, p, "placed", fresh); emit(T, { e: "sets", slot, set: done }); }
    }

    // ----- auto-build: describe it, the Forge builds it -----
    const building = new Map(); // uid -> true while a build is running
    async function autoBuild(T, p, d) {
        const slot = plotOf(T, p.id); if (slot === null) return send(p, { t: "toast", text: "Claim a homestead first. Look for a free sign out on the island." });
        const prompt = plain(d.prompt).slice(0, 240);
        if (prompt.length < 3) return send(p, { t: "buildfail", text: "Tell the Forge what to build, like \"a snowy cabin with a red roof\"." });
        if (building.get(p.id)) return send(p, { t: "buildfail", text: "Your last build is still going up." });
        const day = new Date().toISOString().slice(0, 10), used = JSON.parse(db.getMeta(`townab:${p.id}`) || "{}");
        const count = used.day === day ? used.n : 0;
        if (count >= BUILD_DAILY) return send(p, { t: "buildfail", text: `That's ${BUILD_DAILY} auto-builds today. The Forge cools down at midnight UTC.` });
        if (used.last && Date.now() - used.last < BUILD_GAP_MS) return send(p, { t: "buildfail", text: "The Forge is still cooling down. Give it a few seconds." });
        if (credits(p.id) < BUILD_COST) return send(p, { t: "buildfail", text: `An auto-build costs ${BUILD_COST} credits. Do quests for the townsfolk to earn more.` });
        building.set(p.id, true);
        let done = false;
        try {
            emit(T, { e: "buildstart", slot, id: p.id, name: p.name });
            let plan = null;
            if (designer) plan = await designer(prompt).catch(err => { log(`town autobuild: ${err?.message ?? err}`); return null; });
            let blocks = plan ? rasterize(plan.ops, FORGE, FORGE, PLOT_H, PLOT_MAX_BLOCKS) : [];
            if (blocks.length < 12) { plan = templatePlan(prompt, FORGE, FORGE, PLOT_H); blocks = rasterize(plan.ops, FORGE, FORGE, PLOT_H, PLOT_MAX_BLOCKS); }
            blocks = blocks.map(([x, y, z, b]) => [x + FORGE_IN, y, z + FORGE_IN, b]);
            const P = T.plots[slot]; if (!P || P.owner !== p.id) return;
            const total = addCredits(p.id, -BUILD_COST);
            db.setMeta(`townab:${p.id}`, JSON.stringify({ day, n: count + 1, last: Date.now() }));
            const keep = d.mode === "add";
            if (keep) { const at = new Map(P.blocks.map((k, i) => [k[0] + k[1] * 64 + k[2] * 4096, i])); for (const k of blocks) { const i = at.get(k[0] + k[1] * 64 + k[2] * 4096); if (i !== undefined) P.blocks[i] = k; else if (P.blocks.length < PLOT_MAX_BLOCKS) P.blocks.push(k); } }
            else P.blocks = [...P.blocks.filter(k => k[1] < 0), ...blocks.map(k => [...k])];
            if (P.crops) {
                const solid = new Set(P.blocks.map(k => `${k[0]},${k[1]},${k[2]}`));
                for (const key of Object.keys(P.crops)) { const [cx, cy, cz] = key.split(",").map(Number); if (solid.has(key) || (cy > 0 && !solid.has(`${cx},${cy - 1},${cz}`))) { delete P.crops[key]; emit(T, { e: "crop", slot, k: key, crop: null }); } }
            }
            T.dirty = true;
            const order = buildOrder(blocks, PLOT, PLOT);
            const size = blocks.reduce((m, [x, y, z]) => [Math.max(m[0], x + 1), Math.max(m[1], y + 1), Math.max(m[2], z + 1)], [0, 0, 0]);
            send(p, { t: "built", credits: total, left: BUILD_DAILY - count - 1 });
            emit(T, { e: "buildplan", slot, id: p.id, name: plan.name, description: plan.description, count: order.length, size, clear: !keep });
            // put it up a layer at a time, about four seconds for a big build
            const step = Math.max(40, Math.ceil(order.length / 36));
            for (let i = 0; i < order.length; i += step) {
                emit(T, { e: "buildpart", slot, blocks: order.slice(i, i + step) });
                await new Promise(r => setTimeout(r, 110));
            }
            done = true;
            emit(T, { e: "builddone", slot, id: p.id, name: plan.name });
            progress(T, p, "autobuild", 1, true);
        } finally { building.delete(p.id); if (!done) emit(T, { e: "builddone", slot, id: p.id, name: null }); }
    }

    // ----- fishing: cast at the pond, wait for the bite, click in time -----
    function fishView(T, uid) { const P = person(T, uid); return { bag: P.bag ?? [], journal: P.fish ?? {} }; }
    function stopCast(T, p, quiet = false) { clearTimeout(p.castTimer); p.castTimer = null; if (p.cast && !quiet) emit(T, { e: "uncast", id: p.id }); p.cast = null; }
    function cast(T, p, d) {
                const P = person(T, p.id); P.bag ??= [];
        if (P.bag.length >= BAG_MAX) return send(p, { t: "toast", text: "Your bucket is full. Sell your catch to Captain Rowan at Lantern Lake." });
        const bx = Number(d.x), bz = Number(d.z);
        if (!Number.isFinite(bx) || !Number.isFinite(bz) || !waterAt(bx, bz) || Math.hypot(bx - p.x, bz - p.z) > 22) return send(p, { t: "toast", text: "Aim at the water." });
        stopCast(T, p, true);
        const id = Math.random().toString(36).slice(2, 8);
        p.cast = { id, bx, bz, where: waterAt(bx, bz), night: Boolean(d.night), biteAt: 0 };
        const pole = G.poleOf(P.stats.fish), Q = G.POLES[pole - 1]; emit(T, { e: "cast", id: p.id, x: bx, z: bz, pole }, p);
        p.castTimer = setTimeout(() => {
            if (p.cast?.id !== id) return;
            p.cast.biteAt = Date.now(); send(p, { t: "bite", c: id }); emit(T, { e: "bite", id: p.id }, p);
            p.castTimer = setTimeout(() => { if (p.cast?.id === id) { stopCast(T, p); send(p, { t: "miss", text: "It got away. Click as soon as the bobber dips!" }); } }, 1500 + Q.slack);
        }, (1 - Q.fast) * (2600 + Math.random() * 6500) * (onPier(p.x, p.z) ? 0.7 : 1) * (1 - Math.min(0.6, 0.22 * wild.power(T, p, "fish"))) * (T.event?.k === "fish" ? 0.22 : 1));
        send(p, { t: "cast", c: id });
    }
    function reel(T, p) {
        const c = p.cast; if (!c) return;
        if (!c.biteAt) { stopCast(T, p); return send(p, { t: "miss", text: "Too soon! Wait for the bobber to dip, then click." }); }
        if (Date.now() - c.biteAt > 1700 + G.POLES[G.poleOf(person(T, p.id).stats.fish) - 1].slack) { stopCast(T, p); return send(p, { t: "miss", text: "Too slow, it got away." }); }
        stopCast(T, p, true);
        const P = person(T, p.id), had = G.poleOf(P.stats.fish), tier = g => RANK[FISH.find(f => f.id === g.f).tier], got = T.event?.k === "fish" || Math.random() < G.POLES[had - 1].luck ? (T.event?.k === "fish" ? [0, 1, 2] : [0, 1]).map(() => rollFish(c.night, c.where)).sort((a, b) => tier(b) - tier(a))[0] : rollFish(c.night, c.where), fish = FISH.find(f => f.id === got.f);
        P.bag ??= []; P.fish ??= {};
        const page = P.fish[got.f] ??= { n: 0, best: 0 }, isNew = page.n === 0, record = got.s > page.best;
        page.n++; if (record) page.best = got.s;
        P.bag.push(got); T.dirty = true;
        const next = G.poleOf((P.stats.fish ?? 0) + (fish.tier !== "junk" ? 1 : 0)); send(p, { t: "catch", fish: got, isNew, record: record && !isNew, bag: P.bag.length, ...(next > had ? { pole: next } : {}) });
        emit(T, { e: "caught", id: p.id, name: p.name, f: got.f, s: got.s }, null);
        if (fish.tier !== "junk") { progress(T, p, "fish", 1); give(T, p, { fishy: 1 + (RANK[fish.tier] >= 3 ? 2 : 0) }); }
        if (RANK[fish.tier] >= 3) progress(T, p, "fishrare", 1);
        if (fish.tier === "legendary") progress(T, p, "legend", 1);
        progress(T, p, "species", Object.keys(P.fish).filter(k => FISH.find(f => f.id === k)?.tier !== "junk").length, true);
    }
    function sell(T, p) {
        const [rx, rz] = mapedit.stand(T, "rowan", STANDS.rowan); if (Math.hypot(p.x - rx, p.z - rz) > 9) return send(p, { t: "toast", text: "Captain Rowan's too far away for that." });
        const P = person(T, p.id), bag = P.bag ?? [];
        if (!bag.length) return send(p, { t: "toast", text: "Your bucket is empty. Go catch something!" });
        const total = bag.reduce((n, b) => n + (b.v || 0), 0), count = bag.length;
        P.bag = []; T.dirty = true;
        send(p, { t: "sold", total, count, credits: addCredits(p.id, total) });
    }

    // ----- gardening -----
    const cropAt = (T, d) => { const slot = Number(d.slot), P = T.plots[slot], key = `${Math.floor(d.x)},${Math.floor(d.y)},${Math.floor(d.z)}`; return P ? { slot, P, key, crop: P.crops?.[key] ?? null } : null; };
    const near = (p, slot, x, y, z) => { if (p.byBolt) return true; const [ox, oz, oy] = homeAt(slot); return Math.hypot(p.x - ox - x - 0.5, p.z - oz - z - 0.5) < 7 && Math.abs(p.y - oy - y) < 6; };
    const cropView = c => ({ c: c.c, st: c.st, w: c.w });
    function plant(T, p, d) {
        const x = Math.floor(d.x), y = Math.floor(d.y), z = Math.floor(d.z), C = CROPS.find(c => c.id === d.c);
        if (!C || ![x, y, z].every(Number.isFinite)) return;
        const slot = plotOf(T, p.id); if (slot === null) return send(p, { t: "toast", text: "Claim a homestead first, then plant on it." });
        const lx = x, lz = z, P = T.plots[slot];
        if (lx < 0 || lx >= PLOT || lz < 0 || lz >= PLOT || y < 0 || y >= PLOT_H - 1) return send(p, { t: "toast", text: "You can only plant on your own land." });
        if (!near(p, slot, x, y, z)) return send(p, { t: "toast", text: "Get a little closer to plant there." });
        P.crops ??= {};
        const key = `${lx},${y},${lz}`, solid = k => P.blocks.find(b => b[0] === k[0] && b[1] === k[1] && b[2] === k[2]);
        if (P.crops[key] || solid([lx, y, lz])) return send(p, { t: "toast", text: "Something's already there." });
        const under = y === 0 ? null : solid([lx, y - 1, lz]);
        if (y > 0 && (!under || !SOIL.has(kindOf(under[3])) || shapeOf(under[3]) !== 0)) return send(p, { t: "toast", text: "Seeds need soil: plant on the lawn, or on grass or dirt blocks." });
        if (Object.keys(P.crops).length >= CROPS_MAX) return send(p, { t: "toast", text: `That's ${CROPS_MAX} plants, a full garden.` });
        if (credits(p.id) < C.seed) return send(p, { t: "toast", text: `${C.name} seeds cost ${C.seed} credits.` });
        const total = addCredits(p.id, -C.seed);
        P.crops[key] = { c: C.id, st: 0, w: Date.now() }; T.dirty = true;
        send(p, { t: "planted", credits: total });
        emit(T, { e: "crop", slot, k: key, crop: cropView(P.crops[key]) });
        progress(T, p, "planted", 1);
    }
    function water(T, p, d) {
        const x = Math.floor(d.x), y = Math.floor(d.y), z = Math.floor(d.z), at = cropAt(T, d);
        if (!at?.crop || !near(p, at.slot, x, y, z)) return;
        const c = at.crop; if (c.st >= 3 || c.w) return;
        c.w = Date.now(); T.dirty = true;
        emit(T, { e: "crop", slot: at.slot, k: at.key, crop: cropView(c), by: p.id });
        if (at.P.owner !== p.id) progress(T, p, "waterhelp", 1);
    }
    function harvest(T, p, d) {
        const x = Math.floor(d.x), y = Math.floor(d.y), z = Math.floor(d.z), at = cropAt(T, d);
        if (!at?.crop || !near(p, at.slot, x, y, z)) return;
        if (at.P.owner !== p.id) return send(p, { t: "toast", text: "That's a neighbor's plant. You can water it, but only they can pick it." });
        if (at.crop.st < 3) return;
        const Pp = person(T, p.id); Pp.basket ??= {};
        const count = Object.values(Pp.basket).reduce((n, v) => n + v, 0);
        if (count >= BASKET_MAX) return send(p, { t: "toast", text: "Your basket is full. Sell to Farmer Fern at the seed stand." });
        const c = at.crop.c; delete at.P.crops[at.key]; T.dirty = true;
        Pp.basket[c] = (Pp.basket[c] ?? 0) + 1;
        emit(T, { e: "crop", slot: at.slot, k: at.key, crop: null, picked: p.id });
        send(p, { t: "harvested", c, basket: Pp.basket }); if (c !== "sunflower") give(T, p, wild.lucky(T, p, "crops", 0.4, c === "strawberry" ? { berry: 2 } : { veg: c === "pumpkin" || c === "goldcorn" ? 3 : 1 }));
        progress(T, p, "harvested", 1);
        if (c === "pumpkin" || c === "goldcorn") progress(T, p, c, 1);
    }
    function sellCrops(T, p) {
        const [fx, fz] = mapedit.stand(T, "fern", STANDS.fern); if (Math.hypot(p.x - fx, p.z - fz) > 9) return send(p, { t: "toast", text: "Farmer Fern's too far away for that." });
        const Pp = person(T, p.id), b = Pp.basket ?? {};
        let total = 0, count = 0;
        for (const [c, n] of Object.entries(b)) { const C = CROPS.find(x => x.id === c); if (C) { total += C.sell * n; count += n; } }
        if (!count) return send(p, { t: "toast", text: "Your basket is empty. Grow something first!" });
        Pp.basket = {}; T.dirty = true;
        send(p, { t: "soldcrops", total, count, credits: addCredits(p.id, total) });
    }
    /** Every few seconds, watered crops whose time is up move on a stage (and tell everyone). */
    function grow(T) {
        const now = Date.now();
        for (const [slot, P] of Object.entries(T.plots)) {
            if (!P.crops) continue;
            for (const [key, c] of Object.entries(P.crops)) if (ripen(c, now)) { T.dirty = true; emit(T, { e: "crop", slot: Number(slot), k: key, crop: cropView(c) }); }
        }
    }

    // ----- the island itself: things that grow, spots in the open, what's in the ground -----
    const dry = (x, z) => height(x, z) > 2 && homeOf(Math.round(x), Math.round(z)) < 0 && !inTheWay(x, z, 6);
    function openSpot(near_, far, clear = 7) { for (let n = 0; n < 400; n++) { const a = Math.random() * Math.PI * 2, r = near_ + Math.random() * (far - near_), x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r + 10); if (dry(x, z) && !inTheWay(x, z, clear) && [[4, 0], [-4, 0], [0, 4], [0, -4]].every(([i, j]) => Math.abs(height(x + i, z + j) - height(x, z)) < 2)) return [x, z]; } return [0, -28]; }
    const dayOf = () => new Date().toISOString().slice(0, 10), r1 = v => Math.round(v * 100) / 100;
    const bag = P => { P.inv ??= {}; P.gear ??= { pick: 1 }; P.items ??= { bandage: 2, torch: 4 }; return P; };
    const bagView = P => { bag(P); return { inv: P.inv, gear: P.gear, items: P.items, armor: P.armor ?? 0, charm: P.charm ?? {}, editor: Boolean(P.editor), kills: P.stats?.mobs ?? 0 }; };
    const bagOf = (T, p) => p.kit ?? bag(person(T, p.id));
    const give = (T, p, what, note = null, extra_ = {}, real = false) => { if (note === null && !real && !p.kit && !p.bot && extra_.credits === undefined && (market.twice(T, p) || craft.lucky(T, p))) { what = Object.fromEntries(Object.entries(what).map(([k, n]) => [k, G.MATS[k] ? n * 2 : n])); extra_ = { ...extra_, twice: 1 }; } if (note === null && !real && !p.kit && !p.bot && extra_.credits === undefined) what = market.loads(T, p, what); const P = real ? bag(person(T, p.id)) : bagOf(T, p); for (const [k, n] of Object.entries(what)) { if (G.MATS[k]) P.inv[k] = Math.min(G.MAT_MAX, (P.inv[k] ?? 0) + n); else if (G.ITEMS[k]) P.items[k] = Math.min(G.ITEMS[k].max, (P.items[k] ?? 0) + n); } T.dirty = true; if (!(real && p.kit)) send(p, { t: "bag", bag: bagView(P), got: what, note, ...extra_ }); };
    const spend = (T, p, cost) => { const P = bagOf(T, p); if (!G.canPay(P.inv, cost)) { send(p, { t: "toast", text: `You need ${Object.entries(cost).filter(([k, n]) => (P.inv[k] ?? 0) < n).map(([k, n]) => `${n - (P.inv[k] ?? 0)} more ${G.MATS[k][0].toLowerCase()}`).join(" and ")}.` }); return false; } G.pay(P.inv, cost); T.dirty = true; return true; };
    const far = (p, x, z, d, y = null) => Math.hypot(p.x - x, p.z - z) > d || (y !== null && Math.abs(p.y - y) > d + 3);

    // ----- vehicles -----
    /** The island the way it was on day one: ground, trees, rocks, ore, chests, forts and vehicles. Homesteads are left alone. */
    /** Every tree, rock and seam of ore, back where it was. */
    function regrow(T) { for (const i of T.cut.keys()) emit(T, { e: "grow", i }); T.cut.clear(); T.chops?.clear(); if (T.ore) { for (const i of T.ore.keys()) emit(T, { e: "oreback", i }); T.ore.clear(); } T.dirty = true; }
    function reset(T) {
        const mine = d => { const h = homeOf(d[0], d[2]); return h >= 0 && T.plots[h] && d[1] > homeAt(h)[2] - 12; }, holes = T.digs.filter(d => !mine(d)), n = { holes: holes.length, trees: T.cut.size, forts: T.pieces.size };
        T.digs = T.digs.filter(mine); if (holes.length) emit(T, { e: "fill", list: holes.map(d => d.slice(0, 4)) }); for (const i of T.cut.keys()) emit(T, { e: "grow", i }); T.cut.clear(); T.chops?.clear(); if (T.pieces.size) { T.pieces.clear(); emit(T, { e: "cleared" }); } T.torches = []; emit(T, { e: "torches", torches: [] }); if (T.ore) { for (const i of T.ore.keys()) emit(T, { e: "oreback", i }); T.ore.clear(); } for (const P of Object.values(T.people)) if (P.chests) P.chests = {}; emit(T, { e: "chestsback" });
        for (const r of T.rides) if (!r.by && !r.with && !r.temp && !r.gone && !r.own) { Object.assign(r, { x: r.hx, z: r.hz, y: r.hy ?? (afloat(r.k) ? 0 : height(r.hx, r.hz)), yaw: r.hyaw ?? 0, p: 0, r: 0, left: 0 }); emit(T, { e: "ride", r: rideView(r) }); } for (const m of T.mobs) if (!m.once) spawn(T, m); T.mobs = T.mobs.filter(m => !m.once); T.dirty = true; return n;
    }
    /** Puts one of the island's own vehicles where staff want it: somewhere else, away, or back where it started. */
    function berth_(T, i, now = false) {
        const r = T.rides[i], q = mapedit.who(T, `r:${i}`); if (!r || i >= STILL || r.staff || r.own) return; r.first ??= { hx: r.hx, hz: r.hz, hy: r.hy, dim: r.dim, yaw: 0 };
        if (q?.off) { for (const o of T.players.values()) if (r.by === o.id || r.with === o.id) leaveRide(T, o); r.gone = r.kept = true; if (now) emit(T, { e: "rideoff", id: i }); return; }
        const W = q && q.x > 900 ? planetAt(q.x) : null, at = q ? { hx: q.x, hz: q.z, hy: afloat(r.k) ? W?.sea ?? 0 : q.y, dim: W?.dim ?? (q.f ? 1 : undefined), yaw: (q.d ?? 0) / 180 * Math.PI } : r.first; if (r.kept) r.gone = r.kept = false; if (!q && !now) return;
        Object.assign(r, { hx: at.hx, hz: at.hz, hy: at.hy, hyaw: at.yaw }); if (r.by || r.with) return; r.dim = at.dim; Object.assign(r, { x: r.hx, z: r.hz, y: r.hy ?? (afloat(r.k) ? 0 : height(r.hx, r.hz)), yaw: at.yaw, p: 0, r: 0, left: 0 }); if (now) emit(T, { e: "ride", r: rideView(r) });
    }
    function freshRides() { return RIDES.map(([k, x, z, c, hy], id) => ({ id, k, c, x, y: hy ?? (afloat(k) ? 0 : height(x, z)), z, yaw: 0, p: 0, r: 0, by: null, with: null, hx: x, hz: z, hy, left: 0 })).concat(DOCKED.map(([k, u, v, c], i) => { const P = byId("deep"), [sx, , sz] = shipSpot(P); let x = sx + u, z = sz + v; for (let n = 0; n < 60 && height(x, z) > P.sea - 6; n++) { x += (P.x - x) * 0.03; z -= 4; } return { id: RIDES.length + i, k, c, x, y: P.sea - 1.9, z, yaw: 0, p: 0, r: 0, by: null, with: null, hx: x, hz: z, hy: P.sea - 1.9, left: 0, dim: P.dim }; }), PARKED.map(([u, v, yaw], i) => { const P = byId("iron"), x = P.x + u, y = height(x, v) + 0.1; return { id: RIDES.length + DOCKED.length + i, k: "strider", c: PAINT[5], x, y, z: v, yaw, p: 0, r: 0, by: null, with: null, hx: x, hz: v, hy: y, left: 0, dim: P.dim }; })); }
    const rideView = r => [r.id, r.k, r.c, r1(r.x), r1(r.y), r1(r.z), r1(r.yaw), r1(r.p), r1(r.r), r.by, r.with, r.dim ?? 0, r.k === "ship" ? r.own : 0];
    // your own wheels: called to wherever you are, and gone when you are
    const sendHome = (T, r) => { for (const o of T.players.values()) if (r.by === o.id || r.with === o.id) leaveRide(T, o); r.gone = true; r.own = null; if (r.prop) { mapedit.out(T, r.prop, false); r.prop = null; } emit(T, { e: "rideoff", id: r.id }); }, noRide = (T, uid) => { for (const r of T.rides) if (r.own === uid && !r.gone) sendHome(T, r); };
    function myRide(T, p, d) {
        if (d.do === "away") return noRide(T, p.id); const k = String(d.k), V = Object.hasOwn(VEHICLES, k) ? VEHICLES[k] : null, now = Date.now(), P = person(T, p.id); if (!V || p.dead) return; const c = PAINT.includes(d.c) ? d.c : (P.paint ?? {})[k] ?? PAINT[5]; if (d.do === "paint") { (P.paint ??= {})[k] = c; T.dirty = true; const mine = T.rides.find(r => r.own === p.id && !r.gone && r.k === k); if (mine) { mine.c = c; emit(T, { e: "ride", r: rideView(mine) }); } return; }
        if (!owned(p.id).has(`ride_${k}`)) return; if (V.mech && !p.dim) return send(p, { t: "toast", text: "Not on the island. People live here. It'll come to you on any planet." }); if (p.run || p.pit || p.dim === 2 || p.heat) return send(p, { t: "toast", text: "Not here. Try again when you're back out on the island." }); if (now - (p.calledAt ?? 0) < 3000) return; let at = null; const y0 = p.y;
        if (V.water) { const sea = byDim(p.dim)?.sea ?? 0, deep_ = V.dives ? 5 : 1; for (let r0 = 4; r0 < 26 && !at; r0 += 3) for (let i = 0; i < 12 && !at; i++) { const a = p.yaw + i / 12 * 6.283, x = p.x - Math.sin(a) * r0, z = p.z - Math.cos(a) * r0; if (height(x, z) < sea - deep_) at = [x, V.dives ? Math.min(sea - 1.9, Math.max(p.y, height(x, z) + 1)) : sea, z]; } if (!at) return send(p, { t: "toast", text: `The ${V.name.toLowerCase()} needs water. Get closer to the shore.` }); }
        else { const u = underAt(p.x, p.y, p.z); if (u && u.id !== "village") return send(p, { t: "toast", text: "It won't fit down here." }); for (const [a, r0] of [[0, 3.4], [0.8, 3.4], [-0.8, 3.4], [1.6, 3], [-1.6, 3], [3.14, 3.4], [0, 6]]) { const x = p.x - Math.sin(p.yaw + a) * r0, z = p.z - Math.cos(p.yaw + a) * r0, g = Math.max(height(x, z), groundAt(x, z, y0 + 1)); if (Math.abs(g - y0) < 2.5 && g > -0.5 && !inTheWay(x, z, 1.4)) { at = [x, g + 0.1, z]; break; } } at ??= [p.x, y0 + 0.2, p.z]; }
        p.calledAt = now; leaveRide(T, p); noRide(T, p.id); let id = T.rides.findIndex(q => q.gone && !q.kept); if (id < 0) id = T.rides.length; const r = T.rides[id] = { id, k, c, x: at[0], y: at[1], z: at[2], yaw: p.yaw, p: 0, r: 0, by: null, with: null, hx: at[0], hz: at[2], left: now, own: p.id, dim: p.dim ?? 0 }; P.lastRide = k; emit(T, { e: "ride", r: rideView(r) }); emit(T, { e: "called", id: p.id, x: at[0], y: at[1], z: at[2], k });
    }
    /** Whether somebody's up in a ship, theirs or a friend's. */
    const flying = (T, p) => T.rides.find(r => r.k === "ship" && !r.gone && (r.by === p.id || r.with === p.id)) ?? null;
    /** Brings somebody's own ship out at a spot and puts them in it, unless they're only having it sent over. */
    function takeShip(T, p, c, at, seat = true) { leaveRide(T, p); noRide(T, p.id); let id = T.rides.findIndex(q => q.gone && !q.kept); if (id < 0) id = T.rides.length; const r = T.rides[id] = { id, k: "ship", c, x: at[0], y: at[1], z: at[2], yaw: at[3] ?? 0, p: 0, r: 0, by: seat ? p.id : null, with: null, hx: at[0], hz: at[2], left: Date.now(), own: p.id, dim: p.dim ?? 0 }; emit(T, { e: "ride", r: rideView(r) }); if (seat) progress(T, p, "drive", 1, true); return r; }
    /** Somewhere near them with room to put a ship down. */
    function shipRoom(p) { for (const r0 of [13, 18, 24, 32]) for (let i = 0; i < 10; i++) { const a = p.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.62, x = p.x - Math.sin(a) * r0, z = p.z - Math.cos(a) * r0, g = height(x, z); if (Math.abs(g - p.y) > 14 || g < (byDim(p.dim)?.sea ?? 0) || inLava(x, g, z)) continue; if ([[4, 0], [-4, 0], [0, 4], [0, -4], [0, 0]].every(([a_, b_]) => Math.abs(height(x + a_, z + b_) - g) < 3.2 && groundAt(x + a_, z + b_, g + 6) < g + 2.6) && !inTheWay(x, z, 4)) return [x, g + 0.1, z, p.yaw]; } return null; }
    function leaveRide(T, p) { { const r = T.rides.find(q => q.by === p.id && !q.with && !q.gone && !afloat(q.k) && !VEHICLES[q.k].dives); if (r) { /* nobody's left at the stick: it comes down on whatever's under it, water too */ const sea = byDim(r.dim)?.sea ?? (r.dim > 2 ? -99 : 0), y = Math.max(groundAt(r.x, r.z, r.y + 1), r.y > sea - 1 ? sea : -99); if (r.y > y + 0.3 || r.k === "ship") { r.y = y; r.p = r.r = 0; } } } for (const r of T.rides) if (r.by === p.id || r.with === p.id) { if (r.by === p.id) { r.by = r.with; r.with = null; } else r.with = null; r.left = Date.now(); if (r.wild && !r.by && !r.gone) { const o = T.players.get(r.own), id = r.wild; r.gone = true; r.own = r.wild = null; emit(T, { e: "rideoff", id: r.id }); if (o) wild.home(T, o, id); } else emit(T, { e: "ride", r: rideView(r) }); } }
    /** Up on a wildling. Two can sit on one. */
    function saddle(T, p, q, k) { leaveRide(T, p); noRide(T, p.id); let id = T.rides.findIndex(o => o.gone); if (id < 0) id = T.rides.length; const r = T.rides[id] = { id, k, c: q.s ? "rare" : "plain", x: p.x, y: p.y + (VEHICLES[k].fly ? 0.4 : 0), z: p.z, yaw: p.yaw, p: 0, r: 0, by: p.id, with: null, hx: p.x, hz: p.z, left: Date.now(), own: p.id, wild: q.id }; emit(T, { e: "ride", r: rideView(r) }); progress(T, p, "wildrides"); }

    // ----- monsters: they live in dens and wake up when somebody's near -----
    const foes = makeFoes({ who: (T, k) => mapedit.who(T, k), whos: T => mapedit.whos(T), felled: (T, o, m, K) => { if (K.why && purpose) purpose.done(T, o, K.why, 1, 60); }, steady: (T, o) => purpose.has(T, o, "titan"), quiet: (T, o) => purpose.has(T, o, "saur"), angel: () => angel, market: () => market, wild: () => wild, findGun: (...a) => findGun(...a), emit, send, hurt: (...a) => hurt(...a), hitPiece: (...a) => hitPiece(...a), floorAt: (x, z, top) => (top > 300 ? floorAt(x, z, top) : Math.max(floorAt(x, z, top), groundAt(x, z, top - 0.58))), nightAt: (now, T) => nightAt(T?.sky?.hour ?? hourAt(now)) || Boolean(T?.chaos?.has("eclipse") || T?.chaos?.has("bloodmoon")), give: (...a) => give(...a), addCredits, progress, modes: () => modes, keep: () => vaults }), { wake, spawn, hurtMob } = foes;
    /** Through the gate, or back out of it. */
    function flip(T, p, d) { if ((p.dim ?? 0) === d) return; p.dim = d; p.dimAt = Date.now(); p.guard = 0; leaveRide(T, p); noRide(T, p.id); emit(T, { e: "dim", id: p.id, d }); if (d === 1) progress(T, p, "gate", 1, true); }

    // ----- getting hurt, getting better -----
    const tell = (T, o, by = null, d = 0) => emit(T, { e: "hp", id: o.id, hp: Math.round(o.hp), sh: Math.round(o.sh), by, d: Math.round(d) });
    const DIVE = G.MOVES.indexOf("dive"), GLIDE = G.MOVES.indexOf("glide");
    /** The free for all prank: everybody's fair game, apart from anybody on the plaza. */
    const brawling = (T, a, b) => { const c = T?.chaos?.get("brawl"), d = a.dim ?? 0; return Boolean(c) && Date.now() < c.end && (!c.only || (c.d ?? 0) === d) && !a.run && !b.run && !a.pit && !b.pit && (d !== 0 || (!safeAt(a.x, a.y, a.z) && !safeAt(b.x, b.y, b.z))); }, townOf = p => { for (const T of towns.values()) if (T.players.get(p.id) === p) return T; return null; };
    const mayFight = (a, b) => (a.dim ?? 0) !== (b.dim ?? 0) ? false : a.pit || b.pit ? Boolean(a.pit && b.pit) : a.run || b.run ? modes.inRun(a, b) : (!a.passive && !b.passive && G.brawlAt(a.x, a.z) && G.brawlAt(b.x, b.z)) || (a.spar && b.spar) || brawling(townOf(a) ?? townOf(b), a, b);
    function hurt(T, o, dmg, by, how, pierce = false, from = null) { if ((o.hunt && o.hunt !== "wait") || (o.wob && by !== o)) return;
        if (by && by !== o && !o.dead) o.fought = by.fought = Date.now();
        if (by && by !== o && by.safeIn > Date.now()) { by.safeIn = by.safe = 0; send(by, { t: "safe", ms: 0 }); } // hit somebody and you're fair game too
        if (o.dead || o.god || Date.now() < (o.safe ?? 0) || (by && !by.bot && !by.run && !by.pit && T.rules && !T.rules.pvp && !brawling(T, by, o)) || (by && (by.dim ?? 0) !== (o.dim ?? 0))) return;
        if (!pierce && (from || by)) { const now = Date.now(), q = defend(o, dmg, from ?? by, now); if (q.how) { emit(T, { e: "saved", id: o.id, k: q.how }); if (q.how !== "block") { o.slip = now + 2200; return q.how; } dmg = q.dmg; o.blocked = q.how; } }
        if (!by && DREADS.has(how) && purpose.has(T, o, "hush")) dmg *= 0.5; if (!by && from && purpose.has(T, o, "quar")) dmg *= 0.85; let d = dmg * (by || pierce ? 1 : market.soft(T, o) * (1 - craft.armor(T, o)) * (o.keep?.soft ?? 1) * (1 - 0.08 * wild.power(T, o, "hide"))); if (o.off === "buckler" && !o.kit && (by || from)) d *= 0.85; if (by && !by.bot) by.dmg = (by.dmg ?? 0) + dmg; const s = pierce ? 0 : Math.min(o.sh, d); o.sh -= s; d -= s; o.hp -= d; o.hurt = Date.now(); if (o.hp <= 0 && !by && !o.bot && market.saved(T, o)) { o.hp = 25; o.safe = Date.now() + 1500; } if (o.hp > 0) return tell(T, o, by?.id ?? how, dmg); o.hp = 0; o.dead = true; tell(T, o, by?.id ?? how, dmg); leaveRide(T, o);
        emit(T, { e: "down", id: o.id, by: by?.id ?? null, how: by ? by.name : how, name: o.name, run: Boolean(o.run) }); if (modes.beaten(T, o, by)) return; if (by) { if (!o.crowd) progress(T, by, "wins"); send(by, { t: "won", over: o.name }); }
        if (o.pit) { const S = T.pit ??= new Map(), row = q => S.get(q.id) ?? S.set(q.id, { name: q.name, k: 0, d: 0, run: 0 }).get(q.id), a = row(o); a.d++; a.run = 0; if (by && by !== o && by.pit) { const b = row(by); b.k++; b.run++; if ([3, 5, 10, 15, 20].includes(b.run)) emit(T, { e: "say", text: `${by.name} has ${b.run} in a row in the build arena` }); by.sh = Math.min(G.SHIELD, by.sh + 50); by.hp = Math.min(G.HP, by.hp + 30); tell(T, by); } pitScore(T); }
        setTimeout(() => { if (T.players.get(o.id) !== o) return; const was = o.dim; if (was === 1) flip(T, o, 0); const [x, y, z] = o.keep ? vaults.spot(T, o) : was === 2 ? yellow.start() : was >= 10 ? cosmos.spawn(was) : was > 2 ? planets.spawn(was) : was ? [G.GATE.x, height(G.GATE.x, G.GATE.z + 9) + 0.6, G.GATE.z + 9] : o.pit ? pitSpot(T, o) : backAt(T, o); Object.assign(o, { x, y, z, hp: G.HP, sh: o.pit ? G.SHIELD : 0, dead: false, lastIn: 0, safe: Date.now() + 4000, going: { x, y, z, until: Date.now() + 2500 } }); emit(T, { e: "up", id: o.id, x, y, z }); tell(T, o); }, o.pit ? 2500 : G.RESPAWN_MS);
    }
    // ----- the build arena -----
    const pitScore = T => { const L = [...(T.pit ?? new Map())].map(([id, q]) => [id, q.name, q.k, q.d]).filter(q => T.players.get(q[0])?.pit).sort((a, b) => b[2] - a[2] || a[3] - b[3]).slice(0, 8); for (const p of T.players.values()) if (p.pit) send(p, { t: "pit", on: true, score: L }); };
    /** The corner furthest from everybody else. */
    function pitSpot(T, p) { const C = [[-44, -44], [44, -44], [-44, 44], [44, 44], [0, -40], [0, 40]].map(([a, b]) => [G.PIT.x + a, G.PIT.z + b]), far_ = c => Math.min(200, ...[...T.players.values()].filter(q => q !== p && q.pit && !q.dead).map(q => Math.hypot(q.x - c[0], q.z - c[1]))), [x, z] = C.map(c => [c, far_(c) + Math.random() * 8]).sort((a, b) => b[1] - a[1])[0][0]; return [x, G.PIT.y + 0.4, z]; }
    /** In or out: everything's free inside, and you get your own things back when you leave. */
    function pitCheck(T, p) { const on = !p.run && !p.dim && !p.bot && G.pitAt(p.x, p.z, p.y); if (on === Boolean(p.pit)) { if (on) { const K = G.PIT_KIT(); p.kit.inv = K.inv; Object.assign(p.kit.items, K.items); } return; } p.pit = on; if (on) { p.kit = G.PIT_KIT(); p.hp = G.HP; p.sh = G.SHIELD; p.safe = Math.max(p.safe ?? 0, Date.now() + 2500); (T.pit ??= new Map()).set(p.id, { name: p.name, k: 0, d: 0, run: 0 }); } else { if (!p.run) p.kit = null; p.sh = 0; T.pit?.delete(p.id); send(p, { t: "pit", on: false }); } tell(T, p); send(p, { t: "bag", bag: bagView(bagOf(T, p)) }); pitScore(T); }
    const inPit = q => Math.max(Math.abs(q.x * 4 + 2 - G.PIT.x), Math.abs(q.z * 4 + 2 - G.PIT.z)) < G.PIT.r + 14 && q.y * G.RISE > G.PIT.y - 4;
    /** Whether somebody's built enough on their land to call it home. */
    const homeOf_ = (T, p) => { const k = plotOf(T, p.id), P = T.plots[k]; if (k === null || k === undefined || !P || I.homes[k][3] || p.wake === false || (P.decor?.length ?? 0) + (P.blocks?.length ?? Object.keys(P.blocks ?? {}).length) < 12) return null; const [x, z] = I.homes[k], a = z - PLOT / 2 - 2.5; return [x, height(x, a) + 0.6, a]; };
    function backAt(T, p) { const home = homeOf_(T, p); if (home) { if (!p.toldHome) { p.toldHome = true; send(p, { t: "toast", text: "Home sweet home. You'll wake up here from now on." }); } return home; } const u = underAt(p.x, p.y, p.z), g = placeAt(p.x, p.z); if (u && u.id !== "village") { const v = ROOMS.find(r => r[0] === "village"); if (Math.hypot(p.x - v[2], p.z - v[4]) < 260) return [-72, -23.5, 143]; } if (g && ARRIVE[g.id]) { const [x, z] = ARRIVE[g.id]; return [x, height(x, z) + 0.6, z]; } const q = g ?? { x: 0, z: 10, flat: 40 }, a = Math.random() * 6.283, d = g ? Math.max(8, Math.min(g.flat || 12, 24)) : 24; let x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; if (height(x, z) < 1) { x = 0; z = -14; } return [x, height(x, z) + 0.5, z]; }
    /** A map to somewhere there's treasure: a fair walk or a cannon shot away. */
    function newMap(T, p) { const P = person(T, p.id), L = DIGSITES.filter(s => Math.hypot(s[0] - p.x, s[1] - p.z) > 120), [x, z] = L[Math.floor(Math.random() * L.length)]; P.map = { x, z }; T.dirty = true; send(p, { t: "map", x, z }); }
    const ROADS = I.roads.flatMap(r => r.p.flatMap(([x, z], i) => { const q = r.p[i + 1]; if (!q) return [[x, z]]; const n = Math.ceil(Math.hypot(q[0] - x, q[1] - z) / 5) || 1; return Array.from({ length: n }, (_, k) => [x + (q[0] - x) * k / n, z + (q[1] - z) * k / n]); }));
    /** Somewhere to bury a chest: dry, open, and not in anybody's yard. */
    function spotFor(T, rand) { for (let k = 0; k < 40; k++) { const q = I.places[Math.floor(rand() * I.places.length)], a = rand() * 6.283, d = Math.sqrt(rand()) * q.r * 1.15, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, h = height(x, z); if (h < 1.6 || homeOf(x, z) >= 0 || inTheWay(x, z, 3) || Math.hypot(x, z - 10) < 72 || ROADS.some(r => Math.abs(r[0] - x) < 6 && Math.abs(r[1] - z) < 6) || Math.abs(height(x + 1.2, z) - h) > 0.5 || Math.abs(height(x, z + 1.2) - h) > 0.5 || THINGS.some(t => Math.abs(t[1] - x) < 1.8 && Math.abs(t[2] - z) < 1.8) || T.spots?.some(s => s.x !== null && Math.hypot(s.x - x, s.z - z) < 40)) continue; return [x, z]; } return null; }
    const LAND = new Set(["oak", "pine", "birch", "cherry", "palm", "snowpine", "autumn", "deadtree"]), ROCK = new Set(["rock", "boulder", "redrock"]);

    // ----- the big screen and the radio: the same for everyone in town -----

    // ----- the logo coin: one on every island, in the same secret spot, and only the first to touch it wins -----
    const COIN_SAYS = "Congratulations, DM bot owner to claim a prize!", coinSet = () => ({ on: true, only: "all", most: 1, credits: 0, text: "", ...meta("towncoinset", {}) }), coinNow = () => meta("towncoin", null);
    /** The coin, as far as one island's concerned: null when it's switched off or doesn't show up there. */
    const coinFor = T => { const q = coinSet(); return !q.on || isHidden(T.gid) || (q.only === "global" && T.gid !== GLOBAL) || (/^\d+$/.test(q.only) && q.only !== T.gid) ? null : coinNow(); };
    const forget_ = () => { for (const T of towns.values()) { T.coinAt = 0; emit(T, { e: "coingone" }); for (const o of T.players.values()) o.coin = null; } }, coinForget = () => { forget_(); shareWith("coin"); };
    hear("coin", forget_); hear("coinsay", d => { for (const O of towns.values()) { O.coinAt = 0; if (d.on && !coinFor(O)) continue; for (const m of d.m) emit(O, m); } });
    function putCoin(x, y, z, dim = 0) { const v = { id: Date.now(), x: r1(x), y: r1(y), z: r1(z), ...(dim ? { dim } : {}), hid: Date.now(), found: [] }; db.setMeta("towncoin", JSON.stringify(v)); db.setMeta("towncoinwon", ""); coinForget(); return v; }
    function hideCoin(place = null) {
        { // about half the time it isn't on the island at all
            const far = place === "across" ? spotAcross(dry) : REALMS.some(q => q[0] === place) ? spotOn(place) : place === "planets" || !place && Math.random() < 0.45 ? spotOn(REALMS[Math.floor(Math.random() * REALMS.length)][0]) : !place && Math.random() < 0.12 ? spotAcross(dry) : null; if (far) return putCoin(far.x, far.y, far.z, far.dim); if (["across", "planets"].includes(place) || REALMS.some(q => q[0] === place)) place = null;
        }
        const deep = ROOMS.filter(r => r[0] !== "village" && (!place || r[0] === place)), g = place && I.places.find(q => q.id === place); let c = null;
        for (let n = 0; n < 900 && !c; n++) { if (g) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * g.r * 0.95, x = g.x + Math.cos(a) * d, z = g.z + Math.sin(a) * d; if (height(x, z) > (n > 600 ? -7 : 1.5) && !inTheWay(x, z, 2)) c = [x, height(x, z) + 1.35, z]; } else if (deep.length && (place || Math.random() < 0.65)) { const r = deep[Math.floor(Math.random() * deep.length)], a = Math.random() * 6.283, d = 0.35 + Math.random() * 0.45, x = r[2] + Math.cos(a) * r[5] * d, z = r[4] + Math.sin(a) * r[7] * d, y = floorAt(x, z, r[3] + 3); if (cAt(x, y + 1.5, z) < -0.8 && Math.abs(y - r[3]) < 2) c = [x, y + 1.35, z]; } else { const a = Math.random() * 6.283, d = 120 + Math.random() * 300, x = Math.cos(a) * d, z = Math.sin(a) * d; if (dry(x, z) && height(x, z) > 3) c = [x, height(x, z) + 1.35, z]; } }
        return putCoin(...(c ?? [-380, -9.6, 60]));
    }
    const coinWhere = whereIs;
    if (!hosted) { const c = coinNow(), P = c?.x > 1000 ? planetAt(c.x) : null; /* planets have moved about since: if it's out in the dark or under a hill, it goes back on the same one */ if (c?.x > 1000 && (!P || P.dim !== c.dim || Math.abs(height(c.x, c.z) - c.y) > 3)) try { const id = PLANETS.find(q => q.dim === c.dim)?.id; hideCoin(id ?? null); } catch (e) { log("town coin", e?.message ?? e); } }
    if (!hosted && !db.getMeta("towncoin") && !db.getMeta("towncoinwon")) { try { hideCoin(); } catch (e) { log("town coin", e?.message ?? e); } }
    const coinView = () => { const c = coinNow(); return { set: coinSet(), says: COIN_SAYS, at: c ? { x: c.x, y: c.y, z: c.z, dim: c.dim ?? 0, clues: clues(c), told: due(c, Date.now()), where: coinWhere(c), since: c.hid, found: (c.found ?? []).length } : null, wins: meta("towncoinwins", []).slice(-25).reverse(), prizes: prizes?.list() ?? [], canKey: Boolean(prizes) }; };
    /** The coin for the giveaways page: that there's one out, what's in it and which island to go to. Never where it is. */
    const coinOut = () => { const q = coinSet(), c = coinNow(); if (!q.on || !c || (/^\d+$/.test(q.only) && isHidden(q.only))) return null; const on = /^\d+$/.test(q.only) ? q.only : GLOBAL, win = prizes?.next() ?? null; return { island: on, name: on === GLOBAL ? "the Global island" : townInfo(on)?.name ?? "its island", everywhere: q.only === "all", since: c.hid, left: q.most ? Math.max(1, q.most - (c.found ?? []).length) : null, game: win?.game ?? null, image: win?.image ?? null, credits: q.credits || 0, clue: latest(c, Date.now()), online: towns.get(on)?.players.size ?? 0 }; };
    /** The next clue goes out to every island the coin's on, once. */
    function tellClue(c, n) { c.told = n; db.setMeta("towncoin", JSON.stringify(c)); for (const O of towns.values()) { O.coinAt = 0; if (coinFor(O)) emit(O, { e: "shout", name: "A clue about the hidden coin", text: clues(c)[n - 1] }); } shareWith("coinsay", { on: true, m: [{ e: "shout", name: "A clue about the hidden coin", text: clues(c)[n - 1] }] }); }
    /** The owner's coin controls. Returns what happened, or null when there was nothing to do. */
    function coinDo(T, p, d) {
        const save = more => { db.setMeta("towncoinset", JSON.stringify({ ...coinSet(), ...more })); coinForget(); };
        switch (d.k) {
            case "on": save({ on: true }); return "switched the logo coin on"; case "off": save({ on: false }); return "switched the logo coin off";
            case "random": hideCoin(); return "hid the logo coin somewhere new"; case "here": putCoin(p.x, p.y + 1.35, p.z, p.dim < 100 && ![2, 40].includes(p.dim) && !(p.dim >= 10 && p.dim < 34) ? p.dim : 0); return "put the logo coin down";
            case "place": if (!["across", "planets"].includes(d.v) && !REALMS.some(q => q[0] === d.v) && !I.places.some(q => q.id === d.v) && !ROOMS.some(r => r[0] === d.v)) return null; hideCoin(String(d.v)); return "hid the logo coin somewhere new";
            case "spot": { const x = Number(d.x), z = Number(d.z); if (!(Math.abs(x) < 750 && Math.abs(z) < 750)) return null; putCoin(x, floorAt(x, z, 400) + 1.35, z); return "put the logo coin down"; }
            case "remove": db.setMeta("towncoin", ""); db.setMeta("towncoinwon", "1"); coinForget(); return "took the logo coin away";
            case "only": save({ only: d.v === "global" ? "global" : d.v === "here" ? T.gid : "all" }); return "changed where the logo coin shows up"; case "most": save({ most: Math.max(0, Math.min(100, Math.floor(Number(d.v)) || 0)) }); return "changed how many can find the logo coin";
            case "credits": save({ credits: Math.max(0, Math.min(50_000, Math.floor(Number(d.v)) || 0)) }); return "changed what the logo coin pays"; case "text": save({ text: plain(d.v).slice(0, 160) }); return "changed what the logo coin says";
            case "hint": { const c = coinFor(T); if (!c) return null; tellClue(c, Math.min(3, due(c, Date.now()) + 1)); return "gave a hint about the logo coin"; }
            case "prize": { const wrong = prizes ? prizes.add(d) : "Prizes aren't set up here."; send(p, wrong ? { t: "toast", text: wrong } : { t: "prizesaved" }); return wrong ? true : "added a prize to the coin"; }
            case "unprize": return prizes?.remove(String(d.v)) ? "took a prize off the coin" : null; case "reprize": void prizes?.again(String(d.v)).then(ok => send(p, { t: "toast", text: ok ? "Sent. They have the link again." : "That message didn't go through. Their DMs may be closed." })); return "sent a prize link again";
            case "forget": db.setMeta("towncoinwins", "[]"); return "cleared the list of coin finders"; default: return null;
        }
    }
    function coinDesk(p, text) { // the bot owner, in town chat: /coin says where it is, /coin hide puts a new one out
        const T = [...towns.values()].find(q => q.players.get(p.id) === p), w = text.split(/\s+/)[1]?.toLowerCase(), say = t => send(p, { t: "toast", text: t }); if (w === "hide") coinDo(T, p, { k: "random" }); else if (["on", "off", "here", "hint", "remove"].includes(w)) coinDo(T, p, { k: w }); const c = coinNow(), last = meta("towncoinwins", []).at(-1); say(!coinSet().on ? "The coin's switched off. /coin on brings it back." : c ? `The coin is ${coinWhere(c)}. Only you can see this.` : `${last ? `${last.name} found it on ${new Date(last.at).toLocaleDateString("en-US")}.` : "There's no coin out."} Type /coin hide to put out a new one.`);
    }
    /** What somebody has won here: games, and coins that paid out or came with a message. */
    const claims = p => [...(prizes?.mine(p.id) ?? []), ...meta("towncoinwins", []).filter(w => w.id === p.id && !w.game).map(w => ({ id: `c${w.at}`, kind: "coin", name: "The hidden coin", at: w.at, credits: w.credits ?? 0, say: w.say ?? "" })).reverse()].sort((a, b) => b.at - a.at).slice(0, 40);
    function grabCoin(T, p) {
        const c = coinFor(T), Q = coinSet(); if (!c || (p.dim ?? 0) !== (c.dim ?? 0) || Math.hypot(p.x - c.x, p.y + 1 - c.y, p.z - c.z) > 4.5) return; c.found ??= []; const mine = ownerId && p.id === String(ownerId); if (!mine && c.found.includes(p.id)) return send(p, { t: "toast", text: "You already found this one. Leave it for somebody else." });
        const won = prizes?.award(p); send(p, { t: "coinwon", text: Q.text || (won ? `It was hiding a copy of ${won.game}, and it's yours.` : COIN_SAYS), ...(won ? { prize: won } : {}) });
        if (Q.credits) send(p, { t: "paid", credits: addCredits(p.id, Q.credits) }); const w = { id: p.id, name: p.name, guild: T.gid, town: townInfo(T.gid)?.name ?? T.gid, at: Date.now(), where: coinWhere(c), ...(won ? { game: won.game } : {}), ...(Q.credits ? { credits: Q.credits } : {}), ...(!won && Q.text ? { say: Q.text } : {}) }; c.found.push(p.id); const out = Q.most && c.found.length >= Q.most; if (out) { db.setMeta("towncoin", ""); db.setMeta("towncoinwon", "1"); } else db.setMeta("towncoin", JSON.stringify(c)); db.setMeta("towncoinwins", JSON.stringify([...meta("towncoinwins", []), w].slice(-100)));
        log(`town coin: ${p.name} (${p.id}) found the logo coin in ${w.town} (${T.gid}), ${w.where}`);
        for (const O of towns.values()) { O.coinAt = 0; if (out) emit(O, { e: "coingone" }); emit(O, { e: "say", text: `${p.name} found the hidden logo coin!` }); }
        shareWith("coinsay", { m: [...(out ? [{ e: "coingone" }] : []), { e: "say", text: `${p.name} found the hidden logo coin!` }] });
        send(p, { t: "claims", list: claims(p) }); if (ownerId && !mine) { try { db.addNotification?.(ownerId, { type: "town", title: "Somebody found the logo coin", body: `${p.name} (${p.id}) in ${w.town}, ${w.where}` }); } catch { /* the DM still goes out */ }
            dm?.(ownerId, { embeds: [{ color: 0xffc93c, title: "🪙 Somebody found your logo coin!", description: `<@${p.id}> grabbed the hidden coin in Hometown${won ? ` and won **${won.game}**. They have their claim link` : Q.text ? "" : " and was told to DM you for a prize"}.`, fields: [{ name: "Who", value: `${p.name}\n\`${p.id}\``, inline: true }, { name: "Server", value: `${w.town}\n\`${T.gid}\``, inline: true }, { name: "Where it was", value: w.where, inline: true }], footer: { text: "The shield in the game has a Coin page for hiding the next one." }, timestamp: new Date(w.at).toISOString() }] })?.catch?.(e => log("town coin dm", e?.message ?? e)); }
    }
    /** The coin once you're close, and a jingle before that. Works wherever you are. */
    function sniff(T, p, now) {
        if (now - (p.lastSniff ?? 0) < 900) return; p.lastSniff = now; if ((T.coinAt ?? 0) + 10_000 <= now) { T.coinAt = now; T.coin = coinFor(T); if (T.coin && due(T.coin, now) > (T.coin.told ?? 0)) tellClue(T.coin, due(T.coin, now)); }
        const c = T.coin, here = c && (p.dim ?? 0) === (c.dim ?? 0); if (!here) { if (p.coin) { p.coin = null; send(p, { e: "coingone" }); } p.warm = 0; return; } const d = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z); if (p.coin !== c.id && d < 42) { p.coin = c.id; send(p, { e: "coin", x: c.x, y: c.y, z: c.z }); }
        const k = d < 42 ? 3 : d < 85 ? 2 : d < 150 ? 1 : 0; if (k !== (p.warm ?? 0)) { const up = k > (p.warm ?? 0); p.warm = k; if (up && k < 3 && now - (p.warmAt ?? 0) > 12_000 && !c.found?.includes(p.id)) { p.warmAt = now; send(p, { e: "warm", k }); } }
    }
    /** What somebody walks into: places, caverns, and the coin once they're close. */
    function roam(T, p, now) {
        if (now - (p.lastRoam ?? 0) < 900) return; p.lastRoam = now; const P = person(T, p.id), g = placeAt(p.x, p.z), u = underAt(p.x, p.y, p.z);
        if (g && !u && p.y < height(p.x, p.z) + 25) { P.places ??= []; if (!P.places.includes(g.id)) { P.places.push(g.id); T.dirty = true; send(p, { t: "found", kind: "place", id: g.id, credits: addCredits(p.id, 10) }); progress(T, p, "places", P.places.length, true); } }
        if (u) { P.caves ??= []; if (!P.caves.includes(u.id)) { P.caves.push(u.id); T.dirty = true; send(p, { t: "found", kind: "cave", id: u.id, credits: addCredits(p.id, 25) }); progress(T, p, "caves", P.caves.length, true); if (u.id === "village") progress(T, p, "village", 1, true); } }
        if (p.x < -500 && p.z > 400 && p.y > 169.5 && p.y < 173 && Math.hypot(p.x + 630, p.z - 602) < 11) progress(T, p, "topsky", 1, true); if (p.y > 23 && Math.hypot(p.x + 616, p.z + 224) < 6) progress(T, p, "pyramid", 1, true);
    }
    const pieceView = q => [q.k, q.x, q.y, q.z, q.r, q.s, q.hp, q.by];
    /** Everything that's happened too long ago: old forts and dug-up ground go back to how they were. */
    // ----- getting hungry: slowly, and it never hurts you. An empty stomach just means no healing by itself and slower legs -----
    const sacks = makeSacks({ emit, send, bagOf, bagView, groundAt: (x, z, y) => floorAt(x, z, y) }), FOUNTAINS = BUILT.filter(q => q[0] === "fountain");
    /** Survival's off for anybody in passive mode, in a run or in the arena, and where staff have switched it off. */
    const NONE = { food: false, water: false, stam: false };
    /** Which parts of survival somebody has on: their own setting first, then passive mode and staff, then the island's rules. */
    const parts = (T, p) => { const R = T.rules ?? {}, own = T.lim?.[p.id]?.s; if (p.bot || own === "off") return NONE; if (own === "on") return { food: true, water: true, stam: true }; if ((p.passive && R.passivesafe !== false) || (R.staffsafe && staff.rank(T, p))) return NONE; return { food: Boolean(R.hunger), water: Boolean(R.thirst), stam: Boolean(R.stamina) }; };
    const live = (T, p) => (p.run || p.pit ? NONE : parts(T, p)), hungry = (T, p) => { if (T.rules?.weaken === false) return false; const on = live(T, p), P = person(T, p.id); return (on.food && (P.food ?? 70) <= 0) || (on.water && (P.water ?? 80) <= 0); }, wellFed = (T, p) => { const on = live(T, p), P = person(T, p.id); return (on.food || on.water) && (!on.food || (P.food ?? 70) > 70) && (!on.water || (P.water ?? 80) > 70); };
    const meals = (T, p) => { const P = person(T, p.id), on = parts(T, p); if (P.water == null) { P.water = 80; P.food = Math.max(60, P.food ?? 70); } send(p, { t: "food", n: on.food ? Math.round(P.food ?? 70) : null, w: on.water ? Math.round(P.water) : null, s: on.stam, no: T.lim?.[p.id]?.drop || (T.rules?.drop === false && !staff.rank(T, p)) ? true : undefined }); };
    const WARN = { food: ["You're getting hungry. Cook something, pick some berries or grab a bite on the Market Pier.", "You're starving. You'll get weaker until you eat."], water: ["You're getting thirsty. Drink from the lake, the river or a fountain. Food helps a bit, too.", "You're parched. You'll get weaker until you drink."] };
    function digest(T) { const pace = { gentle: 0.5, tough: 2 }[T.rules?.pace] ?? 1; for (const p of T.players.values()) { const on = live(T, p); if (p.dead || !(on.food || on.water)) continue; const P = person(T, p.id), ease = (1 - Math.min(0.6, 0.25 * wild.power(T, p, "full"))) * (purpose.has(T, p, "sugar") ? 0.5 : 1); let moved = false; for (const [k, start, rate] of [["food", 70, 0.55], ["water", 80, p.dim > 2 ? 0.4 : 0.8]]) { if (!on[k]) continue; const was = P[k] ??= start; P[k] = Math.max(0, was - rate * ease * pace); if (Math.round(was) !== Math.round(P[k])) moved = true; if (was > 20 && P[k] <= 20) send(p, { t: "toast", text: WARN[k][0] }); if (was > 0 && P[k] <= 0) send(p, { t: "toast", text: WARN[k][1] }); } if (moved) { T.dirty = true; meals(T, p); } if (hungry(T, p) && p.hp > 25) { p.hp = Math.max(25, p.hp - 3); tell(T, p); } } }
    /** Fresh water: the lake, the river, or a fountain. */
    function drink(T, p) { if (p.dead || Date.now() - (p.drank ?? 0) < 700) return; const wet = FOUNTAINS.some(q => Math.hypot(q[1] - p.x, q[2] - p.z) < 8) || [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([a, b]) => ["lake", "river"].includes(waterAt(p.x + a, p.z + b))); if (!wet) return; p.drank = Date.now(); const P = person(T, p.id); P.water = Math.min(100, (P.water ?? 80) + 30); T.dirty = true; meals(T, p); }
    function tidy(T) {
        digest(T); sacks.tick(T, Date.now());
        const now = Date.now(); for (const [k, q] of T.pieces) if (now - q.at > (inPit(q) ? 8 * 60_000 : G.PIECE_MS)) { T.pieces.delete(k); emit(T, { e: "unpiece", key: k }); settle(T, q); }
        const gone = T.digs.filter(d => d[4] && now - d[4] > DIG_MS && homeOf(d[0], d[2]) < 0).slice(0, 60); if (gone.length) { T.digs = T.digs.filter(d => !gone.includes(d)); T.dirty = true; emit(T, { e: "fill", list: gone.map(d => d.slice(0, 4)) }); }
        for (const r of T.rides) if (r.own && !r.gone && !r.by && !r.with && now - r.left > 5 * 60_000) sendHome(T, r); for (const r of T.rides) if (!r.own && !r.gone && !r.temp && !r.by && !r.with && r.left && now - r.left > 6 * 60_000 && ![...T.players.values()].some(p => Math.hypot(p.x - r.x, p.z - r.z) < 60)) { Object.assign(r, { x: r.hx, z: r.hz, y: r.hy ?? (afloat(r.k) ? 0 : height(r.hx, r.hz)), yaw: r.hyaw ?? 0, p: 0, r: 0, left: 0 }); emit(T, { e: "ride", r: rideView(r) }); }
        staff.tidy(T); tv.tick(T, now);
    }
    function digAt(T, p, x, y, z, r, gain) {
        const why = mayDig(x, y, z, plotOf(T, p.id) ?? -1); if (why) { if (gain) send(p, { t: "toast", text: why }); return false; }
        const d = [r1(x), r1(y), r1(z), r, Date.now()]; T.digs.push(d); if (T.digs.length > DIG_MAX) { const i = T.digs.findIndex(q => homeOf(q[0], q[2]) < 0), [old] = T.digs.splice(Math.max(0, i), 1); emit(T, { e: "fill", list: [old.slice(0, 4)] }); } T.dirty = true; emit(T, { e: "dig", d: d.slice(0, 4), id: p.id }); if (T.pieces.size) settle(T, { x: x / 4 - 0.5, y: y / G.RISE, z: z / 4 - 0.5 }, p); progress(T, p, "dug"); return true;
    }
    function boom(T, p, x, y, z, r, dmg, hole, vs = 1) {
        emit(T, { e: "boom", x, y, z, r }); if (hole > 0) digAt(T, p, x, y - 0.3, z, hole, false); for (const m of T.mobs) { const d = offOf(m, x, y, z); if (d < r + 0.8) hurtMob(T, p, m, dmg * (1 - d / (r + 2)), { push: 9 }); }
        for (const o of [...T.players.values(), ...modes.bots(T), ...crowd.bots(T)]) { const d = Math.hypot(o.x - x, o.y + 0.9 - y, o.z - z); if (d < r + 0.5 && (o === p || mayFight(p, o))) hurt(T, o, dmg * vs * (1 - d / (r + 2)) * (o === p ? 0.4 : 1), o === p ? null : p, "their own barrel"); } for (const [k, q] of T.pieces) if (Math.hypot(q.x * 4 + 2 - x, q.y * 3.2 + 1.6 - y, q.z * 4 + 2 - z) < r + 1.6) hitPiece(T, k, dmg * 2.5, p);
    }
    /** What a freeze bomb or a fire flask does where it breaks. */
    /** How far from its middle a body can reach. A sandworm's tail is a long way from its feet. */
    const bodyOf = m => { const K = G.MOBS[m.k]; return K.vast ? 12 + (K.girth ?? 2) * 7 : K.boss ? 16 : 7; };
    /** How far a blast went off from the nearest bit of one. */
    const offOf = (m, x, y, z) => { const K = G.MOBS[m.k], big = K.vast || K.boss, w = K.girth ?? (big ? 2.2 : 0.4), h = K.ai === "burrow" ? w * 6.5 : big ? w * 2.6 : 1.2, lo = K.ai === "swim" ? m.y - w : m.y; return Math.hypot(Math.max(0, Math.hypot(m.x - x, m.z - z) - (big ? w : 0)), y < lo ? lo - y : y > lo + h ? y - lo - h : 0); };
    function burstOf(T, p, what, x, y, z) {
        emit(T, { e: "burst", k: what, x, y, z }); const near = r => T.mobs.filter(m => m.st !== 3 && m.st !== 8 && (m.dim ?? 0) === (p.dim ?? 0) && offOf(m, x, y, z) < r + 0.8);
        if (what === "freeze") { for (const m of near(6)) { hurtMob(T, p, m, 18); if (m.st !== 3 && !G.MOBS[m.k].boss) foes.chill(T, m, 4500); } for (const o of T.players.values()) if (o !== p && !o.dead && mayFight(p, o) && Math.hypot(o.x - x, o.z - z) < 5) hurt(T, o, 14, p, p.name); return; }
        for (let i = 0; i < 6; i++) setTimeout(() => { if (T.players.get(p.id) !== p) return; for (const m of near(3.4)) hurtMob(T, p, m, i ? 20 : 45); for (const o of T.players.values()) if (!o.dead && (o === p || mayFight(p, o)) && Math.hypot(o.x - x, o.y + 0.5 - y, o.z - z) < 2.9) hurt(T, o, i ? 6 : 14, o === p ? null : p, "their own fire"); }, i * 800);
    }
    /** Spikes hurt whatever's cross enough to walk over them. */
    function spikes(T) { for (const q of T.pieces.values()) { if (q.k !== "spikes") continue; const x = q.x * 4 + 2, y = q.y * G.RISE, z = q.z * 4 + 2, by = T.players.get(q.by) ?? [...T.players.values()].find(p => Math.hypot(p.x - x, p.z - z) < 60); if (!by) continue; for (const m of T.mobs) if (m.on && m.st !== 3 && m.st !== 8 && Math.abs(m.x - x) < 2.4 && Math.abs(m.z - z) < 2.4 && Math.abs(m.y - y) < 1.8) hurtMob(T, by, m, G.SPIKES, { pal: true }); } }
    /** Some weapons bite harder the longer they stay on one target. */
    function focus(p, L, m, now) { if (!L.focus || m === undefined) return 1; const f = p.focus ??= { m: null, n: 0, at: 0 }; f.n = f.m === m && now - f.at < 1100 ? Math.min(12, f.n + 1) : 0; f.m = m; f.at = now; return 1 + L.focus * f.n; }
    /** Found a weapon: yours if it's better than what you've got, and parts if it isn't. */
    function findGun(T, p, tier) {
        const B = bagOf(T, p); if (p.kit || p.bot) return; const L = Object.keys(G.TOOLS).filter(k => k !== "pick" && !G.TOOLS[k].won), k = L[Math.floor(Math.random() * L.length)], lv = G.rollRarity(tier), was = B.gear[k] ?? 0, name = `${G.LEVELS[lv - 1][0].toLowerCase()} ${G.TOOLS[k].name.toLowerCase()}`; T.dirty = true; progress(T, p, "gunsfound");
        if (was >= lv) { const got = { iron: 5 * lv, crystal: 2 * lv, ...(lv > 2 ? { gold: lv } : {}) }; give(T, p, got, null, {}, false); return send(p, { t: "toast", text: `Found ${/^[aeiou]/.test(name) ? "an" : "a"} ${name}. Yours is ${was === lv ? "just as good" : "better"}, so you took it apart.` }); }
        B.gear[k] = lv; send(p, { t: "bag", bag: bagView(B), gun: k, lv }); progress(T, p, "toprarity", lv, true); if (lv >= 5) emit(T, { e: "say", text: `${p.name} found ${/^[aeiou]/.test(name) ? "an" : "a"} ${name}!` });
    }
    /** A fort's lost a piece, or the ground under it: whatever that was holding up comes down, on anybody underneath. */
    function settle(T, q, p) {
        T.fell = { x: q.x * 4 + 2, y: q.y * G.RISE, z: q.z * 4 + 2, p }; if (T.settling) return; T.settling = setTimeout(() => {
            T.settling = null; const keys = falling(T.pieces, groundAt); if (!keys.length) return; const L = keys.map(k => T.pieces.get(k)), at = T.fell; for (const k of keys) T.pieces.delete(k); T.dirty = true; emit(T, { e: "collapse", keys, x: at.x, y: at.y, z: at.z });
            setTimeout(() => { const under = (x, y, z) => { let n = 0; for (const o of L) { const h = o.y * G.RISE - y; if (h > 1.8 && h < 40 && Math.abs(o.x * 4 + 2 - x) < 2.6 && Math.abs(o.z * 4 + 2 - z) < 2.6) n = Math.max(n, Math.min(55, 10 + h * 3)); } return n; }; for (const o of T.players.values()) { const n = under(o.x, o.y, o.z); if (n && !o.dim) hurt(T, o, n, null, "a falling fort"); } if (at.p) for (const m of [...T.mobs]) { const n = under(m.x, m.y, m.z); if (n) hurtMob(T, at.p, m, n * 3, { push: 3 }); } }, 850);
        }, 90);
    }
    function hitPiece(T, key, dmg, p) { const q = T.pieces.get(key); if (!q) return; q.hp -= dmg; if (q.hp <= 0) { T.pieces.delete(key); emit(T, { e: "unpiece", key, smash: true, by: p?.id }); settle(T, q, p); } else emit(T, { e: "piecehp", key, hp: Math.round(q.hp) }); }
    const THINGS = (() => { const b = brotliDecompressSync(readFileSync(new URL("things.bin.br", WORLD))), n = I.count, a = new Int16Array(b.buffer, b.byteOffset, n * 5); return Array.from({ length: n }, (_, i) => [I.kinds[a[i]], a[n + i] / 32, a[2 * n + i] / 32]); })();

    /** Everything the island added: digging, gathering, fighting, crafting, driving, watching. Says true when it was one of those. */
    function extra(T, p, d, now) {
        const n = k => Number(d[k]), P = bag(person(T, p.id)), B = bagOf(T, p), slow = (key, ms) => { if (now - (p[key] ?? 0) < ms) return true; p[key] = now; return false; };
        switch (d.t) {
            case "dig": { if (!T.rules.dig && !staff.rank(T, p)) return send(p, { t: "toast", text: "Digging's off right now." }), true; const x = n("x"), y = n("y"), z = n("z"); if (![x, y, z].every(Number.isFinite) || slow("lDig", 260) || far(p, x, z, 8, y) || p.dead) return true; if (digAt(T, p, x, y, z, DIG_R, true)) { const deep = height(x, z) - y; craft.maybe(T, p, deep > 3 ? 0.014 : 0.003); give(T, p, { stone: 1 + (Math.random() < 0.4 ? 1 : 0), ...(deep > 3 && Math.random() < 0.14 ? { coal: 1 } : {}), ...(deep > 8 && Math.random() < 0.07 ? { iron: 1 } : {}), ...(deep > 16 && Math.random() < 0.03 || deep > 3 && Math.random() < 0.07 * wild.power(T, p, "gems") ? { crystal: 1 } : {}) }); } return true; }
            case "fillin": { const x = n("x"), y = n("y"), z = n("z"); let b = null, bd = 0.6; for (const q of T.digs) { const e = Math.hypot(q[0] - x, q[1] - y, q[2] - z), h = homeOf(q[0], q[2]); if (e < bd && (h < 0 || h === plotOf(T, p.id))) { bd = e; b = q; } } if (!b || slow("lDig", 220) || far(p, x, z, 9, y)) return true; T.digs.splice(T.digs.indexOf(b), 1); T.dirty = true; emit(T, { e: "fill", list: [b.slice(0, 4)] }); return true; }
            case "chop": { const i = n("i"), q = THINGS[i]; if (!q || T.cut.has(i) || slow("lChop", 330) || far(p, q[1], q[2], 7)) return true; const tree = LAND.has(q[0]), rock = ROCK.has(q[0]); if (!tree && !rock) return true; T.chops ??= new Map(); const h = (T.chops.get(i) ?? 0) + (tree && p.held === "axe" ? 2.5 : 1) + 0.34 * ((B.gear[tree && p.held === "axe" ? "axe" : "pick"] ?? 1) - 1), last = h >= 5; emit(T, { e: "chop", i, id: p.id, last }, p); if (last) { T.chops.delete(i); T.cut.set(i, now + G.TREE_MS); setTimeout(() => { T.cut.delete(i); emit(T, { e: "grow", i }); }, G.TREE_MS); emit(T, { e: "cut", i, by: p.id }); if (tree) { const a = Math.atan2(q[1] - p.x, q[2] - p.z), L = 5.5; setTimeout(() => { for (const m of [...T.mobs]) { const dx = m.x - q[1], dz = m.z - q[2], f = dx * Math.sin(a) + dz * Math.cos(a), s = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)); if (f > 0.5 && f < L + 1.5 && s < 1.6 && Math.abs(m.y - p.y) < 3 && !m.dim === !p.dim) hurtMob(T, p, m, 90, { crit: true, push: 4 }); } }, 1500); } progress(T, p, tree ? "trees" : "rocks"); } else T.chops.set(i, h); const g = ((last ? 9 : 3) + Math.floor(Math.random() * 3)) * (tree && p.held === "axe" ? 2 : 1); give(T, p, wild.lucky(T, p, tree ? "wood" : "stone", tree ? 0.5 : 0.35, tree ? { wood: g, ...(Math.random() < (last ? 0.6 : 0.2) ? { herb: 1 + (last ? 1 : 0) } : {}) } : { stone: g, ...(Math.random() < 0.3 ? { coal: 1 + (last ? 1 : 0) } : {}), ...(Math.random() < 0.12 ? { iron: 1 } : {}) })); return true; }
            case "ore": { const i = n("i"), o = ORES[i]; if (!o || slow("lChop", 330) || far(p, o[1], o[2], 6, o[3])) return true; T.ore ??= new Map(); const s = T.ore.get(i) ?? { hp: G.ORE_HP, back: 0 }; if (s.back > now) return true; if (s.back) s.hp = G.ORE_HP; s.back = 0; s.hp--; T.ore.set(i, s); const last = s.hp <= 0; if (last) { craft.maybe(T, p, 0.06); s.back = now + G.ORE_MS; progress(T, p, "ore"); setTimeout(() => emit(T, { e: "oreback", i }), G.ORE_MS); } emit(T, { e: "orehit", i, last, id: p.id }); give(T, p, { ...wild.lucky(T, p, "stone", 0.35, { [o[0]]: (o[0] === "gold" ? 1 : 2) + (last ? 2 : 0) + (o[0] === "crystal" && purpose.has(T, p, "glimmer") ? 2 : 0) }), ...(p.dim && last ? { void: 1 } : {}) }); if (Math.random() < 0.07 * wild.power(T, p, "gems")) give(T, p, { crystal: 1 }); return true; }
            case "chest": { const i = n("i"), c = G.CHESTS[i]; if (!c || slow("lChest", 400) || far(p, c[0], c[1], 6, c[2] ?? height(c[0], c[1]))) return true; if (p.kit) { modes.chest(T, p, i); return true; } P.chests ??= {}; if (now - (P.chests[i] ?? 0) < G.CHEST_MS) return send(p, { t: "toast", text: `Empty. It fills back up in ${Math.ceil((G.CHEST_MS - now + P.chests[i]) / 60_000)} minutes.` }), true; P.chests[i] = now; craft.maybe(T, p, 0.12); const deep = c[2] !== null || Boolean(p.dim), got = { ...(p.dim ? { void: 1 + Math.floor(Math.random() * 3), ember: Math.floor(Math.random() * 3) } : {}), wood: 10 + Math.floor(Math.random() * 20), iron: 2 + Math.floor(Math.random() * (deep ? 7 : 3)) }; if (deep || Math.random() < 0.4) got.crystal = 1 + Math.floor(Math.random() * 4); if (Math.random() < (deep ? 0.2 : 0.09)) findGun(T, p, deep ? 1 : 0); if (deep && Math.random() < 0.5) got.gold = 1 + Math.floor(Math.random() * 3); got[["bandage", "potion", "bomb", "torch"][Math.floor(Math.random() * 4)]] = 1 + Math.floor(Math.random() * 2); give(T, p, got, "chest", { chest: i, credits: addCredits(p.id, deep ? 12 : 6) }); emit(T, { e: "chest", i, id: p.id }, p); progress(T, p, "chests"); if (!P.map && Math.random() < 0.18) newMap(T, p); return true; }
            case "map": if (P.map) return send(p, { t: "map", ...P.map }), true; if (slow("lMap", 1500)) return true; if (now - (P.dugAt ?? 0) < 8 * 60_000) return send(p, { t: "toast", text: `Fresh out of maps. Try again in ${Math.ceil((8 * 60_000 - now + P.dugAt) / 60_000)} minutes, or look in a chest.` }), true; newMap(T, p); return true;
            case "treasure": { const m = P.map; if (!m || slow("lMap", 1200) || far(p, m.x, m.z, 6)) return true; P.map = null; P.dugAt = now; T.dirty = true; const got = { gold: 2 + Math.floor(Math.random() * 4), crystal: 5 + Math.floor(Math.random() * 7), iron: 8 + Math.floor(Math.random() * 10) }, c = 40 + Math.floor(Math.random() * 30); give(T, p, got, null, { credits: addCredits(p.id, c), at: [m.x, height(m.x, m.z) + 0.6, m.z] }); send(p, { t: "map", won: `${c} credits, and what was in the chest.` }); progress(T, p, "treasure"); emit(T, { e: "say", text: `${p.name} dug up buried treasure!` }); return true; }
            case "cannon": if (!slow("lCan", 1500)) progress(T, p, "cannon"); return true;
            case "air": if (!slow("lAir", 1100) && Number(d.s) > 1.4 && T.rides.some(q => q.by === p.id)) progress(T, p, "air"); return true;
            case "card": { const i = n("i"), c = G.CARDS[i]; if (!c || far(p, c[1], c[2], 6)) return true; P.cards ??= []; if (P.cards.includes(i)) return true; P.cards.push(i); T.dirty = true; send(p, { t: "found", kind: "card", id: i, count: P.cards.length, credits: addCredits(p.id, 15) }); progress(T, p, "cards", P.cards.length, true); return true; }
            case "pearl": { const i = n("i"), day = dayOf(), s = pearlsFor(day)[i]; if (!s || far(p, s[0], s[1], 5) || p.y > -1) return true; if (P.pd !== day) { P.pd = day; P.pg = []; } if (P.pg.includes(i)) return true; P.pg.push(i); T.dirty = true; send(p, { t: "found", kind: "pearl", id: i, count: P.pg.length, credits: addCredits(p.id, P.pg.length === 16 ? 100 : 12) }); progress(T, p, "pearls"); return true; }
            case "star": { const i = n("i"), day = dayOf(), s = starsFor(day)[i]; if (!s || far(p, s[0], s[1], 6)) return true; if (P.sd !== day) { P.sd = day; P.sg = []; } if (P.sg.includes(i)) return true; P.sg.push(i); T.dirty = true; send(p, { t: "found", kind: "star", id: i, count: P.sg.length, credits: addCredits(p.id, P.sg.length === 20 ? 60 : 5) }); progress(T, p, "stars"); return true; }
            case "critter": { const c = G.CRITTERS[d.k]; if (!c || slow("lCrit", 1400)) return true; P.critters ??= {}; P.critters[d.k] = (P.critters[d.k] ?? 0) + 1; T.dirty = true; send(p, { t: "found", kind: "critter", id: d.k, count: P.critters[d.k], credits: addCredits(p.id, c[1] + market.bugs(T, p)) }); progress(T, p, "critters"); return true; }
            case "coin": if (!p.run) grabCoin(T, p); return true;
            case "raincoin": { if (isSpace(p.dim) && T.chaos?.has("money")) { if (slow("lRain", 650) || (p.rained = p.rained?.at === T.chaos.get("money").at ? p.rained : { at: T.chaos.get("money").at, n: 0 }).n++ > 40) return true; send(p, { t: "paid", credits: addCredits(p.id, 5) }); return true; } const c = here(T.chaos?.get("money"), p.dim ?? 0), all_ = T.chaos?.get("money"), i = n("i"); if (!c || !(i >= 0 && i < COINS) || !Number.isInteger(i) || c.got.includes(i)) return true; const [x, z, at] = fallAt(c, i, 420, 80); if (now < at - 400 || Math.hypot(p.x - x, p.z - z) > 6) return true; all_.got.push(i); emit(T, { e: "raincoin", i, id: p.id }); send(p, { t: "paid", credits: addCredits(p.id, 5) }); return true; }
            case "craft": { const it = G.ITEMS[d.k], tool = G.TOOLS[d.k]; if (slow("lCraft", 300)) return true; if (tool?.cost) { if (B.gear[d.k]) return true; if (!spend(T, p, tool.cost)) return true; B.gear[d.k] = 1; } else if (it && !it.at) { if ((B.items[d.k] ?? 0) >= it.max) return send(p, { t: "toast", text: "You can't carry any more of those." }), true; if (!spend(T, p, it.cost)) return true; B.items[d.k] = Math.min(it.max, (B.items[d.k] ?? 0) + it.make); } else return true; T.dirty = true; send(p, { t: "bag", bag: bagView(B), made: d.k }); progress(T, p, "crafted"); return true; }
            case "up": { const lv = B.gear[d.k]; if (!lv || lv >= G.LEVELS.length || slow("lCraft", 300) || !spend(T, p, G.upCost(d.k, lv))) return true; B.gear[d.k] = lv + 1; T.dirty = true; progress(T, p, "toprarity", lv + 1, true); send(p, { t: "bag", bag: bagView(B), made: d.k, up: lv + 1 }); return true; }
            case "useup": { if (d.k !== "rocket" || !(B.items.rocket > 0) || p.dead || slow("lUse", 700)) return true; B.items.rocket--; T.dirty = true; send(p, { t: "bag", bag: bagView(B) }); progress(T, p, "rockets"); return true; }
            case "berries": { const i = n("i"), q = THINGS[i]; if (!q || q[0] !== "bush" || T.cut.has(i) || slow("lBerry", 400) || far(p, q[1], q[2], 5)) return true; p.picked ??= new Map(); if (now - (p.picked.get(i) ?? 0) < 5 * 60_000) return send(p, { t: "toast", text: "You've picked this one clean. Give it a few minutes." }), true; if (p.picked.size > 200) p.picked.clear(); p.picked.set(i, now); give(T, p, wild.lucky(T, p, "berries", 0.6, { berry: 1 + Math.floor(Math.random() * 3), ...(Math.random() < 0.3 ? { herb: 1 } : {}) })); emit(T, { e: "picked", id: p.id, x: q[1], z: q[2] }); progress(T, p, "berries"); return true; }
            case "use": { const it = G.ITEMS[d.k], P = person(T, p.id); if (!it?.use || !(B.items[d.k] > 0) || p.dead || slow("lUse", it.use * 0.8)) return true; if (it.heal && p.hp >= G.HP && !(it.food && P.food < 96)) return true; if (it.food) { P.food = Math.min(100, (P.food ?? 70) + it.food); P.water = Math.min(100, (P.water ?? 80) + Math.ceil(it.food / 3)); meals(T, p); progress(T, p, "cooked_eaten"); if (purpose.has?.(T, p, "crumb")) p.hp = Math.min(G.HP, p.hp + 35); } if (it.shield && p.sh >= G.SHIELD) return true; B.items[d.k]--; T.dirty = true; if (it.act === "map") { if (P.map) B.items[d.k]++; else newMap(T, p); } if (it.act) wild.use(T, p, it.act); if (it.heal) p.hp = Math.min(G.HP, p.hp + it.heal); if (it.buff) { p.buff = { k: it.buff, n: it.name, until: now + it.mins * 60_000, ms: it.mins * 60_000 }; market.show(T, p); } if (it.shield) p.sh = Math.min(G.SHIELD, p.sh + it.shield); tell(T, p); send(p, { t: "bag", bag: bagView(B) }); return true; }
            case "snack": { if (d.k === "coffee") progress(T, p, "coffee", 1, true); if (slow("lSnack", 6000)) return true; p.hp = Math.min(G.HP, p.hp + 20); if (d.k === "soda") p.sh = Math.min(G.SHIELD, p.sh + 10); tell(T, p); return true; }
            case "off": { if (!("k" in d)) return extra(T, p, { t: "getoff" }, now); const k = G.ITEMS[d.k]?.off && B.items[d.k] > 0 ? d.k : null; if (p.off === k || slow("lOff", 80)) return true; p.off = P.off = k; T.dirty = true; emit(T, { e: "off", id: p.id, k }, p); return true; }
            case "torch": { const x = n("x"), y = n("y"), z = n("z"); if (![x, y, z].every(Number.isFinite) || !(B.items.torch > 0) || far(p, x, z, 8, y) || slow("lTorch", 250)) return true; const k = homeOf(x, z); if (k >= 0 && k !== plotOf(T, p.id)) return send(p, { t: "toast", text: "That's somebody's land." }), true; B.items.torch--; T.torches.push([r1(x), r1(y), r1(z)]); if (T.torches.length > 500) T.torches.shift(); T.dirty = true; emit(T, { e: "torches", torches: T.torches }); send(p, { t: "bag", bag: bagView(B) }); return true; }
            case "untorch": { const i = T.torches.findIndex(q => Math.hypot(q[0] - n("x"), q[1] - n("y"), q[2] - n("z")) < 1.2); if (i < 0 || far(p, T.torches[i][0], T.torches[i][2], 8)) return true; T.torches.splice(i, 1); T.dirty = true; emit(T, { e: "torches", torches: T.torches }); give(T, p, { torch: 1 }); return true; }
            case "piece": {
                if (!T.rules.build && !p.run && !staff.rank(T, p)) return send(p, { t: "toast", text: "Building's off right now." }), true;
                const q = { k: String(d.k), x: n("x"), y: n("y"), z: n("z"), r: n("r"), s: String(d.s) }, S = G.SORTS[q.s]; if (!G.PIECES[q.k] || !S || ![q.x, q.y, q.z, q.r].every(Number.isInteger) || q.r < 0 || q.r > 3 || p.dead || slow("lPiece", 70)) return true; const cx = q.x * 4 + 2, cz = q.z * 4 + 2, key = G.pieceKey(q); if (far(p, cx, cz, 13) || (G.EDGE.has(q.k) ? [...G.EDGE] : [q.k]).some(k => T.pieces.has(G.pieceKey({ ...q, k })))) return true;
                const g = placeAt(cx, cz), h = homeOf(cx, cz); if (g && g.flat && ["plaza", "neon"].includes(g.id) && Math.hypot(cx - g.x, cz - g.z) < g.flat && q.y * 3.2 > height(cx, cz) - 3) return send(p, { t: "toast", text: "No forts in the middle of town. Head out into the wild." }), true; if (h >= 0 && h !== plotOf(T, p.id)) return send(p, { t: "toast", text: "That's somebody's land." }), true;
                if (!holds(T.pieces, q, groundAt)) return send(p, { t: "toast", text: "That needs something to stand on, or another piece to hold on to." }), true; if (!p.pit && (B.inv[q.s] ?? 0) < G.PIECE_COST) return send(p, { t: "toast", text: `You need ${G.PIECE_COST} ${G.MATS[q.s][0].toLowerCase()}. Chop, mine or dig for more.` }), true; if (!p.pit) B.inv[q.s] -= G.PIECE_COST; Object.assign(q, { hp: S.hp, at: now, by: p.id }); T.pieces.set(key, q); if (T.pieces.size > G.PIECE_MAX) { const old = T.pieces.keys().next().value; T.pieces.delete(old); emit(T, { e: "unpiece", key: old }); } T.dirty = true; emit(T, { e: "piece", q: pieceView(q) }); if (!p.pit) { send(p, { t: "bag", bag: bagView(B) }); progress(T, p, "pieces"); } return true; }
            case "hitpiece": { const q = T.pieces.get(String(d.key)); if (!q || far(p, q.x * 4 + 2, q.z * 4 + 2, 95) || slow("lHitP", 60)) return true; const L = G.TOOLS[d.k]; if (!L || !B.gear[d.k]) return true; if (q.by === p.id && L.melee) { T.pieces.delete(String(d.key)); emit(T, { e: "unpiece", key: d.key, smash: true, by: p.id }); settle(T, q, p); if (!p.pit) give(T, p, { [q.s]: 5 }); } else hitPiece(T, String(d.key), L.dmg * (L.melee ? 2.2 : 1) * Math.min(L.pellets ?? 1, Math.max(1, n("n") || 1)), p); return true; }
            case "fire": { const L = G.TOOLS[d.k]; if (!L || !B.gear[d.k] || p.dead) return true; if (now - (p.lFire ?? 0) < L.gap * (craft.charm(T, p, d.k) === "swift" ? 0.6 : 0.72)) return true; if (L.melee) { p.swings = now - (p.swingAt ?? 0) < L.gap + 650 ? (p.swings ?? 0) + 1 : 1; p.swingAt = now; } p.lFire = now; p.guard = 0; p.shot = { k: d.k, big: L.melee && p.swings % 3 === 0, at: now, left: L.melee ? 4 : L.pellets ? 4 : 2 }; const o = Array.isArray(d.o) ? d.o.map(Number).slice(0, 3) : [], v = Array.isArray(d.d) ? d.d.map(Number).slice(0, 3) : []; if ([...o, ...v].every(Number.isFinite) && v.length === 3 && o.length === 3) emit(T, { e: "fire", id: p.id, k: d.k, o: o.map(r1), d: v.map(q => Math.round(q * 1000) / 1000) }, p); return true; }
            case "dmg": { const s = p.shot, L = s && G.TOOLS[s.k]; if (!L || L.splash || s.left <= 0 || now - s.at > 3500 || p.dead) return true; s.left--; const dmg = L.dmg * (d.m !== undefined ? G.LEVELS[(B.gear[s.k] ?? 1) - 1][2] : G.versusPlayers(B.gear[s.k] ?? 1)) * (L.pellets ? Math.max(1, Math.min(L.pellets, Math.floor(n("n")) || 1)) : 1) * (d.head && !L.melee ? 1.5 : 1) * (s.big ? 1.7 : 1) * craft.sharp(T, p, s.k) * focus(p, L, d.m, now), crit = !L.auto && Math.random() < 0.08; if (d.m !== undefined) { const m = T.mobs.find(q => q.i === n("m")); if (m && Math.hypot(m.x - p.x, m.z - p.z) < L.range + bodyOf(m)) { if (L.heal && p.hp < G.HP && now - (p.fed ?? 0) > 180) { p.fed = now; p.hp = Math.min(G.HP, p.hp + Math.min(3, dmg * L.heal)); tell(T, p); } hurtMob(T, p, m, dmg * (crit ? 1.6 : 1), { crit: crit || Boolean(d.head && !L.melee), push: L.melee ? (s.big ? 11 : 4) * (L.push ?? 1) : L.pellets ? 5 : 0 });
               
                craft.struck(T, p, m, s.k, dmg); if (L.chill && m.st !== 3 && !G.MOBS[m.k].boss && (m.cold = now - (m.coldAt ?? 0) < 1500 ? (m.cold ?? 0) + 1 : 1) >= L.chill) { m.cold = 0; foes.chill(T, m, 2600); } if (L.chill) m.coldAt = now;
                if (L.arc) for (const o of T.mobs.filter(q => q !== m && q.st !== 3 && q.st !== 8 && (q.dim ?? 0) === (m.dim ?? 0) && Math.hypot(q.x - m.x, q.z - m.z) < 7 && (q.on || !G.MOBS[q.k].wild)).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z)).slice(0, L.arc)) { emit(T, { e: "arc", a: m.i, b: o.i }); hurtMob(T, p, o, dmg * 0.6); }
            } return true; } const o = T.players.get(String(d.id)) ?? modes.bot(T, String(d.id)) ?? crowd.get(T, String(d.id)); if (!o || o === p || Math.hypot(o.x - p.x, o.z - p.z) > L.range + 6 || !mayFight(p, o)) return true; hurt(T, o, dmg, p, p.name); return true; }
            case "boom": { const x = n("x"), y = n("y"), z = n("z"); if (![x, y, z].every(Number.isFinite) || p.dead) return true; if (d.k === "bomb") { if (!(B.items.bomb > 0) || far(p, x, z, 45) || slow("lBoom", 500)) return true; B.items.bomb--; T.dirty = true; send(p, { t: "bag", bag: bagView(B) }); boom(T, p, x, y, z, 5, 90, 3.3); } else if (G.ITEMS[d.k]?.toss) { if (!(B.items[d.k] > 0) || far(p, x, z, 60) || slow("lBoom", 400)) return true; B.items[d.k]--; T.dirty = true; send(p, { t: "bag", bag: bagView(B) }); burstOf(T, p, G.ITEMS[d.k].toss, x, y, z); } else if (G.TOOLS[p.shot?.k]?.splash && p.shot.left > 0 && !far(p, x, z, 130)) { const k = p.shot.k, L = G.TOOLS[k]; p.shot.left = 0; boom(T, p, x, y, z, L.splash, L.dmg * G.LEVELS[(B.gear[k] ?? 1) - 1][2] * craft.sharp(T, p, k), k === "boomer" ? 1.9 : 0, G.versusPlayers(B.gear[k] ?? 1) / G.LEVELS[(B.gear[k] ?? 1) - 1][2]); } return true; }
            case "throw": { const o = Array.isArray(d.o) ? d.o.map(Number) : [], v = Array.isArray(d.v) ? d.v.map(Number) : []; if (o.length !== 3 || v.length !== 3 || ![...o, ...v].every(Number.isFinite) || slow("lThrow", 300)) return true; emit(T, { e: "throw", id: p.id, k: d.k === "bomb" || G.ITEMS[d.k]?.toss ? d.k : "ball", o, v }, p); return true; }
            case "fell": { const v = n("v"); if (!(v > 27) || p.dead || purpose.has(T, p, "spore") || slow("lFell", 900)) return true; const d_ = Math.min(60, (v - 27) * 3.4), left = p.hp + p.sh - d_; hurt(T, p, left < 1 ? Math.max(0, p.hp + p.sh - 1) : d_, null, "the ground", true); return true; }
            case "roll": if (p.dead || now - (p.lRoll ?? 0) < 520) return true; p.lRoll = now; p.rollEnd = now + DODGE_MS; p.guard = 0; emit(T, { e: "roll", id: p.id }, p); return true;
            case "guard": if (d.on && (p.dead || !G.TOOLS[p.held]?.melee)) return true; p.guard = d.on ? now : 0; emit(T, { e: "guard", id: p.id, on: Boolean(d.on) }, p); return true;
            case "claims": if (!slow("lClaim", 400)) { if (d.back && ownerId && p.id === String(ownerId)) { const q = prizes?.back(String(d.back), p.id); if (q) send(p, { t: "toast", text: `${q.game} is back in line for the next person.` }); } send(p, { t: "claims", list: claims(p) }); } return true;
            case "prop": if (!slow("lProp", 500)) mapedit.prop(T, p, d, person(T, p.id)); return true;
            case "edit": { const b = p.eds && now - p.eds.at < 1000 ? p.eds : (p.eds = { at: now, n: 0 }); if (++b.n > 30) send(p, { t: "editno" }); else mapedit.edit(T, p, d); return true; }
            case "arena": if (!slow("lArena", 700)) arena.start(T, p); return true;
            case "altar": if (!slow("lAltar", 900)) angel.call(T, p); return true;
            case "space": if (!slow("lSpace", 250)) planets.act(T, p, d); return true;
            case "cosmos": cosmos.act(T, p, d); return true;
            case "why": purpose.act(T, p, d); return true; case "wide": wide.act(T, p, d); return true; case "trek": outback.act(T, p, d); return true; case "cake": cake.act(T, p, d); return true; case "sky": skies.act(T, p, d); return true;
            case "big": giants.act(T, p, d); return true;
            case "yellow": if (slow("lYellow", 700)) return true; if (p.dim === 2) yellow.knock(T, p, Math.floor(n("i"))); else yellow.enter(T, p); return true;
            case "cross": if (p.dead || p.run || now - (p.dimAt ?? 0) < 2500 || Math.hypot(p.x - G.GATE.x, p.z - G.GATE.z) > G.GATE.r) return true; flip(T, p, p.dim ? 0 : 1); return true;
            case "pitclear": { if (!p.pit || now - (T.pitAt ?? 0) < 8000) { if (p.pit) send(p, { t: "toast", text: "Give it a few seconds between clears." }); return true; } T.pitAt = now; const keys = [...T.pieces].filter(([, q]) => inPit(q)).map(([k]) => k); if (!keys.length) return send(p, { t: "toast", text: "There's nothing to clear." }), true; for (const k of keys) T.pieces.delete(k); emit(T, { e: "collapse", keys, x: G.PIT.x, y: G.PIT.y, z: G.PIT.z }); emit(T, { e: "say", text: `${p.name} cleared the build arena` }); return true; }
            case "pitbot": { if (!p.pit || slow("lPitbot", 1500)) return true; const n = T.mobs.filter(m => m.k === "sparrer" && m.st !== 3).length; if (d.off || n >= 4) { T.mobs = T.mobs.filter(m => m.k !== "sparrer"); return send(p, { t: "toast", text: "Sent the sparring partners home." }), true; } const [x, , z] = pitSpot(T, p); spawn(T, { i: T.mid++, k: "sparrer", den: -2, r: 46, dim: 0, hx: G.PIT.x, hz: G.PIT.z, hy: G.PIT.y, tint: n % 3, once: true }); const m = T.mobs.at(-1); m.x = x; m.z = z; m.y = G.PIT.y; m.on = p.id; send(p, { t: "toast", text: "A sparring partner dropped in. Call up to four, then press again to send them home." }); return true; }
            case "guide": { const k = String(d.k), P = person(T, p.id); if (!GUIDE.some(q => q.id === k) || (P.guide ??= []).includes(k)) return true; P.guide.push(k); T.dirty = true; progress(T, p, "guide", P.guide.length, true); if (P.guide.length === GUIDE.length) { addCredits(p.id, REWARD); send(p, { t: "toast", text: `You've read every board. +${REWARD} credits.`, credits: true }); } return true; }
            case "passive": { const on = d.on === true; if (on === Boolean(p.passive) || slow("lPassive", 700)) return true; if (on && now - (p.fought ?? 0) < 10_000) { send(p, { e: "passive", id: p.id, on: false }); send(p, { t: "toast", text: "You're in a fight. Get clear for ten seconds first." }); return true; } p.passive = on; emit(T, { e: "passive", id: p.id, on }); meals(T, p); if (T.rules?.passivesafe !== false && !T.lim?.[p.id]?.s) send(p, { t: "toast", text: on ? "Passive mode. Hunger, thirst and getting tired are off, too." : "Passive mode's off. Survival's back on." }); return true; }
            case "spar": p.spar = Boolean(d.on); emit(T, { e: "spar", id: p.id, on: p.spar }); return true;
            case "ride": { const r = T.rides[n("id")]; if (!r || r.gone || r.temp || p.dead || (r.dim ?? 0) !== (p.dim ?? 0) || far(p, r.x, r.z, 9)) return true; if (r.by === p.id || r.with === p.id) return send(p, { e: "ride", r: rideView(r) }), true; if (r.own && r.own !== p.id && !r.by) return send(p, { t: "toast", text: "That one belongs to somebody." }), true; leaveRide(T, p); if (!r.by) r.by = p.id; else if (!r.with) r.with = p.id; else return send(p, { t: "toast", text: "It's full." }), true; emit(T, { e: "ride", r: rideView(r) }); progress(T, p, "drive", 1, true); return true; }
            case "getoff": if (p.heat && T.rides.some(r => r.temp && r.by === p.id)) { modes.heard(T, p, { t: "race", leave: true }, now); return true; } leaveRide(T, p); return true;
            case "v": { const r = T.rides[n("id")]; if (!r || r.by !== p.id) return true; const q = ["x", "y", "z", "yaw", "p", "r"].map(n); if (!q.every(Number.isFinite)) return true; [r.x, r.y, r.z, r.yaw, r.p, r.r] = [Math.max(-900, Math.min(p.dim > 2 ? X_MAX : 900, q[0])), Math.max(-70, Math.min(r.k === "ship" ? SKY + 60 : p.dim > 2 ? 620 : 300, q[1])), Math.max(p.dim > 2 ? -HALF : -900, Math.min(p.dim > 2 ? HALF : 900, q[2])), q[3], q[4], q[5]]; r.moved = true; return true; }
            case "honk": if (now - (p.lHonk ?? 0) < 600) return true; p.lHonk = now; emit(T, { e: "honk", id: p.id, h: Math.max(0, Math.min(3, d.h | 0)) }, p); return true;
            case "wake": p.wake = d.on !== false; return true;
            case "board": p.board = Boolean(d.on) && B.items.board > 0; emit(T, { e: "board", id: p.id, on: p.board }); return true;
            case "tv": guard("town tv", tv.on)(T, p, d, slow); return true;
            case "mix": if (!slow("lMix", 500)) guard("town playlist", links.mix)(T, p, d, send); return true;
            case "radio": { if (slow("lRadio", 900)) return true; radio.town(T, p, d).catch(e => log(`town radio: ${e.message}`)); return true; }
            case "hradio": if (!slow("lRadio", 900)) radio.home(T, p, d).catch(e => log(`town radio: ${e.message}`)); return true;
            case "note": if (!slow("lNote", 35)) emit(T, { e: "note", id: p.id, k: String(d.k).slice(0, 6), n: Math.max(0, Math.min(40, Math.floor(n("n")) || 0)) }, p); return true;
            case "kick": { const v = [d.i, d.x, d.y, d.z, d.vx, d.vy, d.vz].map(Number); if (v.every(Number.isFinite) && !slow("lKick", 120)) emit(T, { e: "kick", b: v.map(r1), id: p.id }, p); return true; }
            case "sparkle": if (!slow("lSpark", 700)) emit(T, { e: "sparkle", x: n("x") || 0, y: n("y") || 0, z: n("z") || 0, c: Math.floor(n("c")) || 0 }, p); return true;
            case "warp": {
                if (p.dim === 2) return send(p, { t: "toast", text: "The map's blank in here. Find the way out." }), true;
                if (p.run && T.run?.st !== "lobby") return send(p, { t: "toast", text: "You're in a storm run. No shortcuts." }), true; if (p.heat) modes.heard(T, p, { t: "race", leave: true }, now);
                if (slow("lWarp", 2500) || p.dead) return true; let at = null, sky = null; const to = String(d.to); if (now - p.hurt < 6000 && !p.pit) return send(p, { t: "toast", text: "Not in the middle of a fight." }), true;
                if (to === "home") { const k = plotOf(T, p.id); if (k === null) return send(p, { t: "toast", text: "You don't have a homestead on this side yet." }), true; const [x, z, y] = I.homes[k]; { const W = x > 1000 ? planetAt(x) : null; if (W && W.dim !== p.dim) flip(T, p, W.dim); } at = [x, y + 0.6, z - PLOT / 2 - 2.5]; at[1] = height(at[0], at[2]) + 0.6; } else if (to === "sky" || to === "drop") { p.dim && flip(T, p, 0); const k = shipFor(T.rules.ship, now); sky = to === "drop" ? across(Math.random, k, now) : over(p.x, p.z, p.yaw, k, now); at = [sky.x, sky.y, sky.z]; } else if (to === "pit") { p.dim && flip(T, p, 0); at = pitSpot(T, p); } else if (to === "market") { p.dim && flip(T, p, 0); at = [-92 + (Math.random() - 0.5) * 3, 2.9, 362]; } else if (to === "games") { p.dim && flip(T, p, 0); at = [36 + (Math.random() - 0.5) * 4, 2.8, 356]; }
                else { const g = I.places.find(q => q.id === to), u = UNDER.find(q => q.id === to); if (g && (g.id === "plaza" || (P.places ?? []).includes(to))) { const D = { plaza: [0, -20], lake: [36, 196], peak: [-33, -260], boardwalk: [-56, 333], light: [-309, 330], harbor: [392, -46], ...ARRIVE }[to] ?? [g.x + 3, g.z + (g.flat || 10) * 0.45]; at = [D[0], height(...D) + 0.8, D[1]]; } else if (u && (P.caves ?? []).includes(to)) at = [u.x + 2, u.y + 0.6, u.z - 6]; else return send(p, { t: "toast", text: "Go there once on foot, then you can travel back any time." }), true; }
                if (p.dim > 2) flip(T, p, 0); leaveRide(T, p); [p.x, p.y, p.z] = at; p.lastIn = 0; if (sky) emit(T, { e: "ship", id: `me${p.id}`, f: sky }, p); send(p, { t: "warp", x: at[0], y: at[1], z: at[2], sky }); return true; }
        }
        return false;
    }

    const count = (T, p, stat) => progress(T, p, stat);
    // ----- ads: a window in the corner for everybody who sees them, and a clip on the big screens when there is one -----
    const adClip = a => ({ id: a.kind === "youtube" ? a.youtube : `ad_${a.id}`, ...(a.kind === "video" ? { file: a.video } : {}), title: a.title || "A word from us", by: "", name: a.sponsor || "the island", d: a.kind === "video" ? 0 : Math.min(180, a.secs || 60), ad: a.id }), clip = c => { const n = ads?.rules().tv; if (!n || !ads.rules().on || (c.since = (c.since ?? 0) + 1) < n) return null; const a = ads.clip(); if (!a) return null; c.since = 0; ads.count(a.id, "town", "seen"); return adClip(a); };
    ads?.onPlay(({ ad, raw, where, screens }) => { if (where !== "all" && where !== "town") return; for (const T of towns.values()) { if (screens && (raw.kind === "youtube" || raw.kind === "video")) { tv.cast(T, adClip(raw)); continue; } for (const o of T.players.values()) if (!noAds(o.id)) send(o, { t: "ad", ad }); } });
    const radio = makeRadio({ emit, send, rank: (T, p) => staff.rank(T, p), plotOf, stations, foul, plain, progress });
    const beats = createBeats({ log }), tv = makeTv({ beats, send, emit, rank: (T, p) => staff.rank(T, p), videoOf, progress, clip, station: (p, d) => radio.read(p, d) }); const links = makeLinks({ db, shorten, tv, beats, log });
    const bolt = makeBolt({ emit, send, person, give, plotOf, homeAt, size: PLOT, most: PLOT_MAX_BLOCKS, plain, progress,
        harvest: (T, p, q) => { p.byBolt = true; try { harvest(T, p, q); } finally { p.byBolt = false; } }, water: (T, p, q) => { const c = T.plots[q.slot]?.crops?.[`${q.x},${q.y},${q.z}`]; if (!c || c.w) return false; p.byBolt = true; try { water(T, p, q); } finally { p.byBolt = false; } return Boolean(c.w); },
        design: async text => { let q = designer ? await designer(text) : null, list = q ? rasterize(q.ops, FORGE, FORGE, PLOT_H, PLOT_MAX_BLOCKS) : []; if (list.length < 12) { q = templatePlan(text, FORGE, FORGE, PLOT_H); list = rasterize(q.ops, FORGE, FORGE, PLOT_H, PLOT_MAX_BLOCKS); } return { name: q.name, list: list.map(([x, y, z, b]) => [x + FORGE_IN, y, z + FORGE_IN, b]).sort((m, n) => m[1] - n[1] || m[2] - n[2] || m[0] - n[0]) }; } });
    const market = makeMarket({ placed: T => mapedit.placed(T), stand: (T, id, at) => mapedit.stand(T, id, at), emit, send, person, credits, addCredits, give, bagOf, bagView, tell, progress, plain: s => (foul(plain(s)) ? "" : plain(s)), hurtMob: (...a) => hurtMob(...a) });
    /** The help at home: waters what's dry, picks what's ripe and plants it again. */
    function tend(T, slot, P, water_, pick) { const own = T.people[P.owner], p = T.players.get(P.owner); for (const [key, c] of Object.entries(P.crops)) { if (water_ > 0 && c.st < 3 && !c.w) { c.w = Date.now(); water_--; T.dirty = true; emit(T, { e: "crop", slot, k: key, crop: cropView(c) }); } else if (pick > 0 && c.st >= 3) { own.basket ??= {}; if (Object.values(own.basket).reduce((n, v) => n + v, 0) >= BASKET_MAX) { pick = 0; continue; } pick--; own.basket[c.c] = (own.basket[c.c] ?? 0) + 1; P.crops[key] = { c: c.c, st: 0, w: Date.now() }; T.dirty = true; emit(T, { e: "crop", slot, k: key, crop: cropView(P.crops[key]) }); if (p) send(p, { t: "harvested", c: c.c, basket: own.basket, by: "wild" }); } } }
    const wild = makeWild({ emit, send, person, give, bagOf, bagView, progress, plain: s => (foul(plain(s)) ? "" : plain(s)), plotOf, hurtMob: (...a) => hurtMob(...a), addXp: (T, p, n) => modes.addXp(T, p, n), addCredits, credits, tell: (T, p) => tell(T, p), relic: (T, p, n) => craft.maybe(T, p, n), spotFor, findGun, crops: tend, saddle });
    const craft = makeCraft({ placed: T => mapedit.placed(T), emit, send, person, bagOf, bagView, addCredits, progress, hurtMob: (...a) => hurtMob(...a), tell, plotOf });
    const tables = makeTables({ placed: T => [...mapedit.placed(T), ...homeTables(Object.entries(T.plots).filter(([, q]) => q.decor?.length).map(([k, q]) => [k, q.decor]))], emit, send, person, addCredits, progress, onWin(T, p, k) { if (!p) return; progress(T, p, `win_${k}`); if (!["bull", "bowl100"].includes(k)) modes.addXp(T, p, 40); } });
    const golf = makeGolf({ emit, send, person, addCredits, progress });
    const badges = makeBadges({ db, credits, addCredits, send, emit, ownerId, isSupporter, main: GLOBAL });
    const planets = makePlanets({ suited: (T, p) => purpose.suited(T, p), send, emit, flip, height, progress, person, addCredits, addXp: (...a) => modes.addXp(...a), leaveRide: (T, p) => leaveRide(T, p) });
    const cosmos = makeCosmos({ eat: (T, p, [name, , , k, mins]) => { const ms = mins * 60_000; p.buff = { k, n: name, until: Date.now() + ms, ms }; p.hp = Math.min(G.HP, p.hp + 40); tell(T, p); person(T, p.id).food = 100; T.dirty = true; person(T, p.id).water = 100; meals(T, p); market.show(T, p); }, owned, db, towns: () => towns.values(), boss: id => Boolean(ownerId) && String(id) === String(ownerId), send, emit, flip, put: planets.put, home: planets.home, person, progress, credits, addCredits, addXp: (...a) => modes.addXp(...a), leaveRide: (T, p) => leaveRide(T, p), flying: (T, p) => flying(T, p), takeShip: (...a) => takeShip(...a), hurtMob: (...a) => foes.hurtMob(...a), shipRoom: p => shipRoom(p), foul, settle: (...a) => foes.settle(...a), strike: (...a) => hurt(...a), say: (T, text) => emit(T, { e: "say", text }), rank: (T, p) => staff.rank(T, p), why: () => purpose,
        fill: (T, x) => { const L = T.digs.filter(d => Math.abs(d[0] - x) < HALF + 50); if (L.length) { T.digs = T.digs.filter(d => !L.includes(d)); T.dirty = true; emit(T, { e: "fill", list: L.map(d => d.slice(0, 4)) }); } } });
    const giants = makeGiants({ hurt: (...a) => hurt(...a), emit, send, person, addCredits, addXp: (...a) => modes.addXp(...a), give: (...a) => give(...a), progress, did: (...a) => modes.did(...a) });
    const purpose = makeWhy({ did: (...a) => modes.did(...a), send, emit, person, give: (...a) => give(...a), addCredits, addXp: (...a) => modes.addXp(...a), progress, hurt: (...a) => hurt(...a), tell: (...a) => tell(...a), cosmos, dragon: (T, p) => wild.gift(T, p, "emberdrake"), feed: (T, p) => { person(T, p.id).food = 100; T.dirty = true; person(T, p.id).water = 100; meals(T, p); },
        spawn: (T, k, x, z, dim, brought) => { if (T.mobs.filter(m => m.brought).length < 60) { const m = { i: T.mid++, k, den: 3900 + dim, r: 5, dim, night: false, hx: x, hz: z, hy: null, tint: 0, once: true, brought, until: Date.now() + 90_000 }; foes.spawn(T, m); /* they'll follow you as far as it takes */ if (brought !== "egg") m.r = 150; } } });
    const cake = makeCake({ send, emit, person, addCredits, addXp: (...a) => modes.addXp(...a), progress, purpose, tell: (...a) => tell(...a), digAt: (...a) => digAt(...a), feed: (T, p) => { const P = person(T, p.id), was = P.food ?? 70; P.food = Math.min(100, was + 2); if (Math.floor(was / 10) !== Math.floor(P.food / 10) || P.food === 100 && was < 100) send(p, { t: "food", n: Math.round(P.food) }); },
        clean: T => { const x = byId("crumb").x, L = T.digs.filter(d => Math.abs(d[0] - x) < HALF + 50); if (L.length) { T.digs = T.digs.filter(d => !L.includes(d)); T.dirty = true; emit(T, { e: "fill", list: L.map(d => d.slice(0, 4)) }); } } });
    const skies = makeSky({ send, emit, person, addCredits, addXp: (...a) => modes.addXp(...a), progress, cosmos });
    const outback = makeRoam({ send, emit, person, addCredits, addXp: (...a) => modes.addXp(...a), give: (...a) => give(...a), progress, spawn: (...a) => foes.spawn(...a), cosmos: () => cosmos });
    const wide = makeWide({ send, emit, person, addCredits, addXp: (...a) => modes.addXp(...a), give: (...a) => give(...a), progress, purpose, hurtMob: (...a) => foes.hurtMob(...a), spawn: (...a) => foes.spawn(...a) , flip, put: planets.put, leaveRide: (T, p) => leaveRide(T, p), height, ownItem: (uid, item) => { const have = owned(uid); if (have.has(item)) return null; have.add(item); db.setMeta(`townown:${uid}`, JSON.stringify([...have])); return [...have]; } });
    const angel = makeAngel({ emit, send, spawn: (...a) => spawn(...a), bagOf, bagView, bagFor: (T, id) => bag(person(T, id)), addCredits, floorAt, progress });
    const yellow = makeYellow({ cosmos: () => cosmos, emit, send, flip, spawn: (...a) => spawn(...a), progress, addCredits, addXp: (...a) => modes.addXp(...a), floorAt });
    const arena = makeArena({ emit, send, spawn: (...a) => spawn(...a), progress, addCredits, addXp: (...a) => modes.addXp(...a), give, db });
    const mapedit = makeEdit({ send, emit, db, rank: (T, p) => staff.rank(T, p), boss: id => Boolean(ownerId) && String(id) === String(ownerId), note: (...a) => staff.note(...a), towns: () => towns.values(), global: GLOBAL, words: s => { const t = plain(s); return foul(t) ? "" : t; },
        moved(T, keys) { for (const k of keys) { if (k[0] === "d" || k[0] === "v") foes.rehome(T, k); else if (k[0] === "r") berth_(T, Number(k.slice(2)), true); } },
        park(T, id) { const r = T.rides.find(q => q.prop === id && !q.gone); if (r) sendHome(T, r); },
        drive(T, p, e, k) { leaveRide(T, p); noRide(T, p.id); let id = T.rides.findIndex(q => q.gone && !q.kept); if (id < 0) id = T.rides.length; const [, m, x, y, z, deg, s] = e, r = T.rides[id] = { id, k, c: `m:${m}:${s}`, x, y: afloat(k) ? 0 : y + 0.1, z, yaw: deg / 180 * Math.PI, p: 0, r: 0, by: p.id, with: null, hx: x, hz: z, left: Date.now(), own: p.id, prop: e[0] }; mapedit.out(T, e[0], true); emit(T, { e: "ride", r: rideView(r) }); progress(T, p, "drive", 1, true); },
        loot(T, p) { const got = { wood: 8 + Math.floor(Math.random() * 14), stone: 6 + Math.floor(Math.random() * 10), iron: 1 + Math.floor(Math.random() * 5) }; if (Math.random() < 0.35) got.crystal = 1 + Math.floor(Math.random() * 3); if (Math.random() < 0.2) got.bandage = 1; give(T, p, got); } });
    const dread = makeNightmare({ foes, emit, addCredits, floorAt, over: T => { T.chaos.delete("nightmare"); emit(T, { e: "chaos", list: [...T.chaos.values()].map(c => ({ ...c })) }); } });
    const staff = makeStaff({ meals: (T, p) => meals(T, p), fill: (T, p) => { const P = person(T, p.id); P.food = P.water = 100; meals(T, p); }, clearSacks: T => sacks.clear(T), bugAct, cosmos: () => cosmos, planets: () => planets, regrow: T => regrow(T), dread, fall: (T, m) => foes.fall(T, m, null), angel: () => angel, bagUp: (T, p) => send(p, { t: "bag", bag: bagView(bagOf(T, p)) }), flip: (...a) => flip(...a), yellow: () => yellow, badges, send, emit, ownerId, log, db, dm, person, credits, addCredits, leaveRide: (T, p) => leaveRide(T, p), card: (T, p) => card(T, p), tell: (T, o) => tell(T, o), hurt: (...a) => hurt(...a), homeOf: (x, z) => homeOf(x, z), homeSide, homeFloor: h => homeAt(h)[2], ads, stopTv: (T, k) => tv.stop(T, k), get tv() { return tv; }, coinView, coinDo, spawn, rideView, fresh: T => reset(T), get modes() { return modes; }, get party() { return party; },
        kit(T, o) { const P = bag(person(T, o.id)); for (const k of Object.keys(G.TOOLS)) P.gear[k] = G.LEVELS.length; for (const k of ["wood", "stone", "iron", "crystal", "gold"]) if (k in G.MATS) P.inv[k] = Math.max(P.inv[k] ?? 0, 500); for (const [k, v] of Object.entries(G.ITEMS)) P.items[k] = v.max; T.dirty = true; send(o, { t: "bag", bag: bagView(P) }); } });
    const modes = makeModes({ emit, send, person, addCredits, hurt, tell, bagView, give, leaveRide, rideView, plotOf, spawn, card, owned, db, log, loose, openSpot, count, onFeat, settle, market, cosmos: () => cosmos });
    const city = makeCity({ emit, send, person, addCredits, progress, addXp: (...a) => modes.addXp(...a) });
    const party = makeParty({ emit, send, person, credits, addCredits, progress, addXp: (...a) => modes.addXp(...a), foul,
        giveItem(T, p, k, n) { const B = bagOf(T, p); B.items[k] = Math.min(G.ITEMS[k].max, (B.items[k] ?? 0) + n); send(p, { t: "bag", bag: bagView(B) }); },
        give(uid, item) { const have = owned(uid); have.add(item); db.setMeta(`townown:${uid}`, JSON.stringify([...have])); return [...have]; } });
    const engaged = p => (p.run ? "Finish your storm run first." : p.heat ? "Finish your race first." : p.dead ? "Get back on your feet first." : p.dim ? "Come back to the island first." : p.duel || p.shift ? "Finish what you're doing first." : null);
    const wob = makeWobble({ send, emit, person, progress, addCredits, addXp: (...a) => modes.addXp(...a), leaveRide: (T, p) => leaveRide(T, p), say: clock, busy: p => engaged(p) ?? (p.hunt && p.hunt !== "wait" ? "Finish your round of prop hunt first." : Date.now() - (p.hurt ?? 0) < 6000 ? "Not in the middle of a fight." : null) });
    const vaults = makeKeep({ emit, send, spawn: (...a) => spawn(...a), stagger: (...a) => foes.stagger(...a), progress, addCredits, addXp: (...a) => modes.addXp(...a), give, findGun: (...a) => findGun(...a), hurt: (...a) => hurt(...a), tell, leaveRide: (T, p) => leaveRide(T, p), ground: height, busy: p => engaged(p) ?? (p.wob ? "Get down from Wobblewalk first." : p.hunt && p.hunt !== "wait" ? "Finish your round of prop hunt first." : p.pit ? "Leave the build arena first." : null) });
    const hunt = makeHunt({ emit, send, card, addCredits, addXp: (...a) => modes.addXp(...a), progress, leaveRide: (T, p) => leaveRide(T, p), modes,
        busy: p => engaged(p) ?? (p.wob ? "Get down from Wobblewalk first." : p.keep ? "Come up from the Underkeep first." : null) });
    const crowd = makeCrowd({ emit, card, modes, rideView }), photos = makePhotos({ dir: photoDir, send, emit, rank: (T, p) => staff.rank(T, p) });
    /** One person to another, wherever they both are on this island and its planets. */
    function whisper(T, p, d, text, pic, now, gif = null) {
        const o = T.players.get(String(d.to ?? "")); if (!o || o === p || o.bot || o.np) return send(p, { t: "toast", text: "They're not here anymore." }); if (!linksIn(text).length) text = text.slice(0, CHAT_MAX);
        const [say, why] = staff.chat(T, p, text, Boolean(pic || gif)); if (say === null) return send(p, { t: "toast", text: why }); if (person(T, p.id).block?.includes(o.id)) return send(p, { t: "toast", text: `You've blocked ${o.name}. Unblock them first.` }); const q = links.swap(say, CHAT_MAX); if (q.why) return send(p, { t: "toast", text: q.why }); p.lastChat = now;
        if (person(T, o.id).block?.includes(p.id)) return send(p, { t: "toast", text: "They aren't taking messages from you." });
        const nr = T.sayN = (T.sayN ?? 0) + 1, m = { e: "dm", id: p.id, name: p.name, to: o.id, toName: o.name, text: q.text, ...(pic ? { pic } : {}), ...(gif ? { gif } : {}), ...(q.links.length ? { n: nr, l: q.links } : {}) }; (T.dms ??= []).push([now, p.id, o.id, say.slice(0, 400) + (pic ? ` [photo ${pic}]` : "")]); if (T.dms.length > 200) T.dms.shift();
        send(p, m); send(o, m); if (q.urls.length) guard("chat links", links.cards)(T, nr, q.urls, q.links, (_, c) => { send(p, c); send(o, c); });
    }
    function blockThem(T, p, d) { const P = person(T, p.id), id = String(d.id ?? ""); P.block ??= []; if (/^\d{5,25}$/.test(id) && id !== p.id) { P.block = P.block.filter(v => v !== id); if (d.on) P.block = [...P.block, id].slice(-200); T.dirty = true; } send(p, { t: "blocks", L: P.block }); }
    const profiles = makeProfiles({ db, send, emit, person, badges, credits, plotOf, foul, plain, levelOf: id => modes.cardOf(id), rank: (T, p) => staff.rank(T, p), palOf: (T, p) => { const k = p.look?.pet; if (!k || k === "none") return null; const q = person(T, p.id).pals?.[k]; return { k, n: q?.n ?? null, x: q?.x ?? 0 }; }, wildOf: (T, p) => wild.cardOf(T, p), isSupporter, junkie: id => { const u = db.gjPerson?.(id) ? db.getUser?.(id) : null; return u?.profile_public && u.profile_slug ? { handle: u.profile_slug } : null; } });

    // ----- the live room -----
    /** Picking a character and riding in don't use up the time: it starts when you land and take a step. */
    function settleIn(p, now) {
        const landed = Math.hypot(p.x - p.newIn[0], p.z - p.newIn[1]) > 0.6 && p.y - Math.max(height(p.x, p.z), 0) < 40 && ![DIVE, GLIDE].includes(p.anim); p.safe = Math.max(p.safe ?? 0, now + NEW_IN); if (!landed && now - p.came < NEW_WAIT) return;
        p.newIn = null; p.safeIn = p.safe = now + NEW_IN; send(p, { t: "safe", ms: NEW_IN });
    }
    const far_ = new Float64Array(2048); // how far off everybody is, with who it was tucked in at the end, so it sorts fast
    function tick(T) {
        if (!T.players.size) return;
        const now = Date.now(), dt = Math.min(0.25, (now - (T.last ?? now - TICK_MS)) / 1000); T.late = (T.late ?? 0) * 0.97 + Math.max(0, now - (T.last ?? now) - TICK_MS) * 0.03; T.last = now; T.beat = (T.beat ?? 0) + 1;
        for (const p of T.players.values()) { if (now - p.seen > 30_000) { try { p.sock.close(4001, "idle"); } catch { /* fine */ } } if (!p.dead && p.hp < G.HP && now - p.hurt > G.REGEN_AFTER && T.beat % 12 === 0 && !hungry(T, p)) { p.hp = Math.min(G.HP, p.hp + (wellFed(T, p) ? 7 : 4)); tell(T, p); } }
        if (T.beat % 3 === 0) for (const p of T.players.values()) if (p.newIn) settleIn(p, now);
        staff.tick(T, now); foes.step(T, now, dt); giants.step(T, now); wide.tick(T, now); if (T.beat % 10 === 7) outback.tick(T, now); if (T.beat % 4 === 3) cake.tick(T, now); if (T.beat % 2) tables.step(T, now); else if (T.beat % 20 === 0) golf.step(T); market.step(T, now); if (T.beat % 10 === 3) city.step(T); hunt.step(T, now); crowd.tick(T, now, dt); vaults.tick(T, now); if (T.beat % 4 === 1) { planets.tick(T, now); angel.tick(T, now); } if (T.beat % 2 === 0) cosmos.tick(T, now); if (T.beat % 5 === 0) purpose.tick(T, now, Math.min(1, (now - (T.whyAt ?? now)) / 1000)), T.whyAt = now; if (T.beat % 25 === 7) bolt.step(T, now); if (T.beat % 4 === 2) wild.step(T, now); if (now > (T.spikeAt ?? 0)) { T.spikeAt = now + 1000; spikes(T); } if (T.beat % 4 === 0) for (const p of T.players.values()) if (!p.dead) pitCheck(T, p); for (const p of T.players.values()) if (p.dim && p.run) flip(T, p, 0); yellow.tick(T, now); T.sandY ??= height(ARENA.x, ARENA.z); arena.tick(T, now); modes.tick(T, now, dt); if (now > (T.songAt ?? 0)) { T.songAt = now + 7000; for (const p of T.players.values()) { let s = null; try { s = songOf(p.id); } catch { /* no music then */ } s = s ? String(s).slice(0, 70) : null; if (s !== (p.song ?? null)) { p.song = s; emit(T, { e: "song", id: p.id, s }); } } }
        const people = [...T.players.values(), ...modes.bots(T), ...hunt.bots(T), ...crowd.bots(T)].filter(p => !p.ghost && !p.hid).map(p => ({ x: p.x, z: p.z, dim: p.dim ?? 0, id: p.id, p, s: JSON.stringify([p.id, r1(p.x), r1(p.y), r1(p.z), r1(p.yaw), p.anim, r1(p.pitch), Math.round(p.go * 10) / 10, p.held, p.dim ?? 0]) })).map(q => { q.still = q.p.told_ === q.s; q.p.told_ = q.s; return q; }), moved = T.rides.filter(r => r.moved).map(r => { r.moved = false; return [r.id, r1(r.x), r1(r.y), r1(r.z), r1(r.yaw), r1(r.p), r1(r.r)]; });
        // Who's close comes every time, who's further off every third, and who's far away now and then. Somebody standing still doesn't need saying twice.
        // In a big crowd only the nearest are smooth, so it never grows out of hand.
        const slow = T.beat % 9 === 0, mid_ = T.beat % 3 === 0, v = moved.length ? `,"v":${JSON.stringify(moved)}` : "", all = people.length <= 24 ? people.map(q => q.s).join() : null, seen = T.beat % 2 ? null : foes.views(T, nightAt(T.sky?.hour ?? hourAt(now)));
        for (const p of T.players.values()) {
            if (p.sock.readyState !== 1 || p.sock.bufferedAmount > 400_000) continue; /* a slow line skips a beat instead of piling up */ const m = seen?.(p); let who = all;
            if (who === null) { const dim = p.dim ?? 0, L = []; for (const q of people) { if (q.id === p.id || (q.still && !slow)) continue; const d = q.dim === dim && dim >= 100 ? 0 : q.dim === dim ? (q.x - p.x) ** 2 + (q.z - p.z) ** 2 : 1e9; if (d < 10_000 || slow || (mid_ && d < 57_600)) { L.push(q.s); if (!slow && L.length <= 2048) far_[L.length - 1] = Math.floor(d) * 2048 + L.length - 1; } } const top = mid_ ? 64 : 32; who = slow || L.length <= top ? L.join() : Array.from(far_.subarray(0, Math.min(2048, L.length)).sort().subarray(0, top), k => L[k % 2048]).join(); }
            try { put(p, `{"t":"s","p":[${who}]${v}${m ? `,"m":${m}` : ""}}`); } catch { /* gone */ }
        }
    }

    /** Somebody at the door: who they are has been checked, and this is where they come in. */
    async function enter(req, socket, head, user, gid) {
        const T = await open(gid);
        const no = staff.door(T, user);
        wss.handleUpgrade(req, socket, head, ws => {
            if (no) { try { ws.send(JSON.stringify({ t: "out", ...no })); } catch { /* gone */ } setTimeout(() => ws.close(4003, no.why), 200); return close(T); }
            const old = T.players.get(user.id);
            if (old) { try { old.sock.close(4000, "joined again"); } catch { /* fine */ } }
            const P = person(T, user.id), keep = P.pos;
            const called = plain(user.name).slice(0, NAME_MAX), p = { id: user.id, name: called && !(gid === GLOBAL && foul(called)) ? called : "Visitor", manager: Boolean(user.manager), came: Date.now(), sock: ws, seen: Date.now(), x: keep?.[0] ?? (Math.random() - 0.5) * 6, y: keep?.[1] ?? 16, z: keep?.[2] ?? -14 + Math.random() * 3, yaw: Math.PI, anim: 0, pitch: 0, go: 0, held: "pick", board: false, hp: G.HP, sh: 0, hurt: 0, dead: false, look: lookOf(user.id), lastChat: 0, lastSnow: 0, lastIn: 0 };
            { const k = person(T, user.id).off; p.off = G.ITEMS[k]?.off && person(T, user.id).items?.[k] > 0 ? k : null; } T.players.set(user.id, p); p.newIn = [p.x, p.z]; p.safe = Date.now() + NEW_IN;
            const info = townInfo(gid) ?? {}, more = modes.hello(T, p);
            const now0 = Date.now(), stars = starsFor(dayOf());
            setTimeout(() => { if (T.players.get(p.id) === p) { send(p, planets.view(person(T, p.id))); cosmos.view(T, p); purpose.view(T, p); wide.view(T, p); } }, 2500);
            send(p, { t: "hello", you: p.id, now: now0, fresh: !keep, town: { name: info.name ?? "Hometown", icon: info.icon ?? null }, me: card(T, p), roster: [...T.players.values(), ...modes.bots(T), ...hunt.bots(T), ...crowd.bots(T)].filter(o => o !== p && !o.ghost && !o.hid).map(o => card(T, o)),
                plots: Object.entries(T.plots).map(([slot, v]) => { if (v.crops) for (const c of Object.values(v.crops)) ripen(c); return { slot: Number(slot), owner: v.owner, name: v.name, blocks: v.blocks, crops: v.crops ?? {} }; }), myPlot: plotOf(T, p.id),
                crate: T.crate, boss: T.boss, quests: questView(T, p.id), credits: credits(p.id), build: { cost: BUILD_COST, daily: BUILD_DAILY }, fishing: { ...fishView(T, p.id), list: FISH, bagMax: BAG_MAX }, garden: { list: CROPS, basket: P.basket ?? {}, basketMax: BASKET_MAX, now: now0 }, owned: [...owned(p.id)], shop: SHOP, questList: QUESTS, snowman: SNOWMAN,
                digs: T.digs.map(q => q.slice(0, 4)), torches: T.torches, pieces: [...T.pieces.values()].map(pieceView), cut: [...T.cut.keys()], rides: T.rides.map(q => (q.gone ? null : rideView(q))), ads: ads ? { ...ads.pace(), ads: noAds(p.id) ? [] : ads.at("town"), signs: ads.signs(), swap: ads.rules().signs } : null, tv: tv.view(T), radio: T.radio, map: P.map ?? null, stations: stations.map(q => [q.name, q.genre, q.url]), ores: ORES, bag: bagView(P), stars, pearls: pearlsFor(dayOf()), guide: P.guide ?? [], got: { pearls: P.pd === dayOf() ? P.pg ?? [] : [], stars: P.sd === dayOf() ? P.sg ?? [] : [], cards: P.cards ?? [], places: P.places ?? [], critters: P.critters ?? {}, chests: P.chests ?? {}, caves: P.caves ?? [] }, more });
            emit(T, { e: "join", ...card(T, p) }, p);
            sacks.hello(T, p); staff.hi(T, p); { const L = claims(p); if (L.length) send(p, { t: "claims", list: L }); } mapedit.hello(T, p); badges.check(T, p, P.stats, null, true); badges.tell(T, p); market.show(T, p); bolt.see(T, p); send(p, { t: "hradios", L: radio.all(T) }); craft.hello(T, p); wild.hello(T, p); party.hello(T, p); hunt.hello(T, p); wob.top(T, p); vaults.top(T, p); if (!P.gl) { P.gl = 6; for (const k of Object.keys(P.gear ?? {})) if (k !== "pick" || P.gear[k] > 1) P.gear[k] = { 1: 1, 2: 3, 3: 4, 4: 5 }[P.gear[k]] ?? P.gear[k]; T.dirty = true; send(p, { t: "bag", bag: bagView(P) }); } meals(T, p); { const L = tables.hello(T); if (L.length) send(p, { t: "tables", L }); } if (T.rules.hello) send(p, { t: "told", title: info.name ?? "Hometown", text: T.rules.hello, soft: 1 }); else if (gid === GLOBAL && !P.told) { P.told = 1; send(p, { t: "told", title: "Welcome to the Global island", text: "Anyone can be here, so keep it friendly: no slurs, no harassment, no advertising. If somebody's being a problem, press the people button at the top and report them.", soft: 1 }); }
            daily(T, p);

            careful(ws, "town"); ws.on("message", (raw, bin) => {
                if (bin) return voice(T, p, raw);
                let d; try { d = JSON.parse(raw); } catch { return; } if (!d || typeof d !== "object" || typeof d.t !== "string" || Object.values(d).some(v => typeof v === "string" && v in Object.prototype)) return;
                const now = Date.now(); p.seen = now;
                if (d.t === "ping") return send(p, { t: "pong", c: d.c });
                if (d.t === "vc") { // the microphone's on or off, or muted; and whether they want to hear anyone
                    const on = d.on === true, mute = d.mute === true; p.ears = d.ears !== false; if (on === p.mic && mute === p.mute) return;
                    p.mic = on; p.mute = mute; return emit(T, { e: "vc", id: p.id, on, mute });
                }
                if (d.t === "mark") { // "look over there"
                    const at = [Number(d.x), Number(d.y), Number(d.z)]; if (now - (p.lastMark ?? 0) < 700 || !at.every(Number.isFinite) || Math.hypot(at[0] - p.x, at[2] - p.z) > 420) return;
                    p.lastMark = now; return emit(T, { e: "mark", id: p.id, x: at[0], y: at[1], z: at[2], k: ["enemy", "loot", "ride", "person"].includes(d.k) ? d.k : "spot" }, p);
                }
                if (d.t === "in") {
                    const x = Number(d.x), y = Number(d.y), z = Number(d.z);
                    if (![x, y, z].every(Number.isFinite)) return;
                    if (p.dead) return; if (isSpace(p.dim)) return cosmos.moved(p, d, now);
                    // Just moved somewhere: whatever was sent from the old spot is still on its way here, and doesn't count.
                    if (p.going) { const g = p.going; if (g.sky ? besides(g.sky, x, z) < 60 : Math.hypot(x - g.x, z - g.z) < (p.keep ? 5 : 12)) { p.going = null; if (g.sky) { p.lastIn = 0; Object.assign(p, { x, y: g.y, z }); } } else if (now < g.until) return; else { p.going = null; p.lastIn = 0; Object.assign(p, { x: g.x, y: g.y, z: g.z }); return send(p, { t: "warp", x: g.x, y: g.y, z: g.z, ...(g.sky && now < g.sky.at + g.sky.len / g.sky.v * 1000 ? { sky: g.sky } : {}) }); } }
                    if (p.frozen) { const s = p.still; if (Math.hypot(x - s[0], z - s[2]) > 0.6) send(p, { t: "fix", x: s[0], y: s[1], z: s[2] }); return; }
                    const span = Math.max(0.05, (now - (p.lastIn || now - 100)) / 1000);
                    const up = flying(T, p), quick = up ? 420 : 58, [wx, wz] = p.dim > 2 ? shortWay(byDim(p.dim), x - p.x, z - p.z) : [x - p.x, z - p.z];
                    if (!loose && p.lastIn && Math.hypot(wx, wz) > quick * span + (up ? 24 : 3)) return send(p, { t: "fix", x: p.x, y: p.y, z: p.z });
                    p.x = Math.max(-900, Math.min(p.dim > 2 ? X_MAX : 900, x)); p.y = Math.max(-70, Math.min(SKY + 60, y)); p.z = Math.max(-HALF, Math.min(HALF, z));
                    p.yaw = Number(d.yaw) || 0; p.anim = Math.max(0, Math.min(63, Math.floor(Number(d.a) || 0))); p.pitch = Math.max(-1.6, Math.min(1.6, Number(d.p) || 0)); p.go = Math.max(0, Math.min(60, Number(d.g) || 0)); p.lastIn = now;
                    if (inLava(p.x, p.y, p.z) && now - (p.lava ?? 0) > 700) { p.lava = now; progress(T, p, "lava", 1, true); hurt(T, p, 16, null, "the lava"); }
                    if (p.dim && p.y < 0.6 && height(p.x, p.z) < 0 && now - (p.lava ?? 0) > 800) { p.lava = now; hurt(T, p, 10, null, "the burning sea"); } { const c = here(T.chaos?.get("lava"), p.dim ?? 0); if (c?.hurts && !p.run && !p.dead && now - (p.lava ?? 0) > 800) { const lv = tideIn(c, now, p.dim ?? 0), g = height(p.x, p.z); if (lv > 0.3 && g < lv && p.y < lv + 0.5 && p.y > g - 1.5) { p.lava = now; hurt(T, p, 9, null, "the lava"); } } }
                    if (G.TOOLS[d.h] || G.ITEMS[d.h] || ["hands", "rod", "net", "snow", "build"].includes(d.h)) p.held = d.h;
                    roam(T, p, now); sniff(T, p, now);
                    if (Math.hypot(p.x - SNOWMAN[0], p.z - SNOWMAN[2]) < 4) { const PP = person(T, p.id); if (!PP.stats.snowman) progress(T, p, "snowman", 1, true); }
                    return;
                }
                if (d.t === "block") return blockThem(T, p, d); if (d.t === "unpic") return photos.drop(T, p, String(d.id ?? ""));
                if (d.t === "chat" || d.t === "dm") {
                    let text = plain(d.text).slice(0, 4000), gif = null; if (text[0] !== "/" && (T.rules?.gifs !== false || staff.rank(T, p) > 0)) { const u = linksIn(text).find(q => gifOf(q) || isGifPage(q)); if (u) { const was = p.gifIs?.u === u ? p.gifIs : null; gif = gifOf(u) ?? was?.g ?? null; if (!gif && !was) { /* Tenor's page has to be read first, then the same message comes round again */ if (now - (p.lastGif ?? 0) < 1500) return; p.lastGif = now; void readGif(u).catch(() => null).then(g => { p.gifIs = { u, g }; if (T.players.get(p.id) === p) ws.emit("message", raw, bin); }); return; } if (gif) text = text.replace(u, " ").replace(/\s+/g, " ").trim(); } }
                    const pic = photos.ok(T, p, d); if (d.pic && !pic) return; if ((!text && !pic && !gif) || now - p.lastChat < 900) return; if (d.t === "dm") return whisper(T, p, d, text, pic, now, gif); if (!linksIn(text).length) text = text.slice(0, CHAT_MAX);
                    if (text[0] === "/") { if (cosmos.command(T, p, text) || purpose.command(T, p, text, staff.rank(T, p))) return; const did = staff.command(T, p, text); if (did === "coin") return coinDesk(p, text); if (did) return; }
                    const all = d.all === true, purse = all ? credits(p.id) : 0; if (all && purse < SHOUT) return send(p, { t: "toast", text: `Telling everyone costs ${SHOUT} credits. You have ${purse}.` });
                    const [say, why] = staff.chat(T, p, text, Boolean(pic || gif)); if (say === null) return send(p, { t: "toast", text: why }); const q = links.swap(say, CHAT_MAX); if (q.why) return send(p, { t: "toast", text: q.why }); const nr = T.sayN = (T.sayN ?? 0) + 1;
                    p.lastChat = now; const here_ = p.dim ?? 0, far_ = all ? { all: 1 } : {}; if (all) send(p, { t: "paid", credits: addCredits(p.id, -SHOUT) }); T.said.push([now, p.id, p.name, say.slice(0, 400) + (pic ? ` [photo ${pic}]` : gif ? ` [GIF ${gif}]` : "")]); if (T.said.length > 120) T.said.shift(); emit(T, { ...(gif ? { gif } : {}), e: "chat", d: here_, ...far_, id: p.id, name: p.name, text: q.text, ...(pic ? { pic } : {}), r: p.ghost ? 0 : staff.rank(T, p), ...(q.links.length ? { n: nr, l: q.links } : {}) }); if (q.urls.length) guard("chat links", links.cards)(T, nr, q.urls, q.links, (T_, m) => emit(T_, { ...m, d: here_, ...far_ })); crowd.heard(T, p, q.text); progress(T, p, "chat"); return;
                }
                if (d.t === "helper") { if (now - (p.lastBolt ?? 0) < 250) return; p.lastBolt = now; return bolt.act(T, p, d); }
                if (d.t === "who" || d.t === "profile") { if (now - (p.lastWho ?? 0) < 200) return; p.lastWho = now; return d.t === "who" ? profiles.look(T, p, String(d.id)) : profiles.save(T, p, d); }
                if (d.t === "shop" || d.t === "pal" || d.t === "shift") { if (now - (p.lastShop ?? 0) < 50) return; p.lastShop = now; return market.act(T, p, d); }
                if (d.t === "sack") { if (now - (p.lastSack ?? 0) < 150) return; p.lastSack = now; if ((T.rules.drop === false && !staff.rank(T, p)) || T.lim?.[p.id]?.drop) return send(p, { t: "toast", text: T.lim?.[p.id]?.drop ? "Staff have turned off dropping and picking up for you." : "Dropping and picking up is off right now." }); return sacks.act(T, p, d); } if (d.t === "drink") return drink(T, p);
                if (["wild", "bubble", "wmove", "duel", "swap"].includes(d.t)) { if (now - (p.lastWild ?? 0) < 80) return; p.lastWild = now; if (d.t === "swap" && ["ask", "yes", "set", "ok"].includes(d.do)) { const o = d.do === "ask" ? T.players.get(d.id) : null; if ((T.rules.trade === false && !staff.rank(T, p)) || T.lim?.[p.id]?.trade) return send(p, { t: "toast", text: T.lim?.[p.id]?.trade ? "Staff have turned off trading for you." : "Trading's off right now." }); if (o && T.lim?.[o.id]?.trade) return send(p, { t: "toast", text: "They can't trade right now." }); if (d.do === "set" && T.rules.goods === false) d.items = {}; } return wild.act(T, p, d); }
                if (["make", "cook", "charm", "bench", "unbench", "launch"].includes(d.t)) { if (now - (p.lastMake ?? 0) < 90) return; p.lastMake = now; return craft.act(T, p, { ...d, staff: staff.rank(T, p) >= 2 }); }
                if (d.t === "myride") return myRide(T, p, d);
                if (d.t === "golf") { if (now - (p.lastGolf ?? 0) < 80) return; p.lastGolf = now; return golf.act(T, p, d); }
                if (d.t === "table") { if (now - (p.lastTable ?? 0) < 60) return; p.lastTable = now; return tables.act(T, p, d); }
                if (d.t === "badge") { if (now - (p.lastBadge ?? 0) < 150) return; p.lastBadge = now; return badges.act(T, p, d); }
                if (d.t === "adm") { if (now - (p.lastAdm ?? 0) < 120) return; p.lastAdm = now; const wrong = staff.act(T, p, d); if (wrong) send(p, { t: "toast", text: wrong }); return staff.desk(T, p); }
                if (d.t === "desk") { if (d.off) p.desk = false; else staff.desk(T, p); return; }
                if (d.t === "report") return staff.report(T, p, String(d.id), d.why);
                if (p.frozen) return;
                if (d.t === "emote") {
                    if (!/^[a-z]{2,12}$/.test(String(d.k))) return;
                    emit(T, { e: "emote", id: p.id, k: String(d.k) });
                    if (d.k === "wave" && [...T.players.values()].some(o => o !== p && Math.hypot(o.x - p.x, o.z - p.z) < 14)) progress(T, p, "wave");
                    if (isDance(String(d.k)) && Math.hypot(p.x, p.z - 10) < 62) progress(T, p, "dance");
                    if (isDance(String(d.k)) && Math.hypot(p.x - 90, p.z - 635) < 112) progress(T, p, "beachdance");
                    return;
                }
                if (d.t === "snow") { // a snowball thrown: everyone sees it fly
                    if (now - p.lastSnow < 350) return; p.lastSnow = now;
                    const v = [Number(d.vx), Number(d.vy), Number(d.vz)]; if (!v.every(Number.isFinite) || Math.hypot(...v) > 30) return;
                    emit(T, { e: "snow", id: p.id, x: p.x, y: p.y + 1.4, z: p.z, vx: v[0], vy: v[1], vz: v[2] }, p); return;
                }
                if (d.t === "hit") { // the thrower's browser saw it land on someone
                    const o = T.players.get(String(d.id)); if (!o || o === p || Math.hypot(o.x - p.x, o.z - p.z) > 60) return;
                    emit(T, { e: "splat", id: o.id, by: p.id }); progress(T, p, "snowhit"); return;
                }
                if (d.t === "hunt") { if (now - (p.lastHunt ?? 0) < 120) return; p.lastHunt = now; return hunt.act(T, p, d); }
                if (d.t === "keep") { if (now - (p.lastKeep ?? 0) < 60 && d.do !== "leave") return; p.lastKeep = now; return vaults.act(T, p, d); }
                if (p.keep && ["ride", "warp", "run", "race", "golf", "myride", "job", "claim", "piece", "dig", "hunt", "wob", "torch"].includes(d.t)) return ["piece", "dig"].includes(d.t) ? undefined : send(p, { t: "toast", text: "Not down here. You can leave from the top of the screen." });
                if (d.t === "wob") { if (now - (p.lastWob ?? 0) < 100 && d.do !== "leave") return; p.lastWob = now; return wob.act(T, p, d); }
                if (p.wob && d.t === "warp") wob.leave(T, p, false); if (p.wob && !p.wob.done && ["ride", "run", "race", "golf", "myride", "job", "claim", "piece", "dig", "hunt"].includes(d.t)) return ["piece", "dig"].includes(d.t) ? undefined : send(p, { t: "toast", text: "Not while you're on Wobblewalk. You can leave from the top of the screen." });
                if (p.hunt && p.hunt !== "wait" && ["ride", "warp", "run", "race", "golf", "myride", "job", "claim", "piece", "dig"].includes(d.t)) return ["piece", "dig"].includes(d.t) ? undefined : send(p, { t: "toast", text: "Not while you're playing prop hunt. You can leave from the top of the screen." });
                if (d.t === "party") { if (now - (p.lastParty ?? 0) < 250) return; p.lastParty = now; return party.act(T, p, d); }
                if (d.t === "herd" || d.t === "fare") { if (now - (p.lastCity ?? 0) < 250) return; p.lastCity = now; return city.act(T, p, d); }
                if (modes.heard(T, p, d, now) || extra(T, p, d, now)) return;
                if (["blocks", "place", "autobuild"].includes(d.t) && !T.rules.build && !staff.rank(T, p)) return send(p, { t: "toast", text: "Building's off right now." });
                if (d.t === "blocks") return placeMany(T, p, d.set);
                if (d.t === "place") return placeBlock(T, p, Math.floor(d.x), Math.floor(d.y), Math.floor(d.z), Math.floor(d.b));
                if (d.t === "claim") return claim(T, p, d);
                if (d.t === "grab") return grabCrate(T, p, d, now);
                if (d.t === "bosshit") return bossHit(T, p, d, now);
                if (d.t === "look") {
                    const before = JSON.stringify(p.look);
                    p.look = cleanLook(d.look, owned(p.id), p.look); db.setMeta(`townlook:${p.id}`, JSON.stringify(p.look));
                    emit(T, { e: "look", id: p.id, look: p.look });
                    if (JSON.stringify(p.look) !== before) progress(T, p, "look", 1, true);
                    if (p.look.pet && p.look.pet !== "none") progress(T, p, "pet", 1, true);
                    return;
                }
                if (d.t === "cast") return cast(T, p, d);
                if (d.t === "reel") return reel(T, p);
                if (d.t === "uncast") return stopCast(T, p);
                if (d.t === "sell") return sell(T, p);
                if (d.t === "plant") return plant(T, p, d);
                if (d.t === "water") return water(T, p, d);
                if (d.t === "harvest") return harvest(T, p, d);
                if (d.t === "sellcrops") return sellCrops(T, p);
                if (d.t === "autobuild") { autoBuild(T, p, d).catch(err => { building.delete(p.id); log(`town autobuild: ${err?.message ?? err}`); send(p, { t: "buildfail", text: "The Forge sputtered. Try again in a moment." }); }); return; }
                if (d.t === "buy") {
                    const item = String(d.item), price = SHOP[item]; if (!price) return;
                    const have = owned(p.id); if (have.has(item)) return;
                    if (credits(p.id) < price) return send(p, { t: "toast", text: `That costs ${price} credits. Do quests for the townsfolk to earn more.` });
                    const total = addCredits(p.id, -price); have.add(item); db.setMeta(`townown:${p.id}`, JSON.stringify([...have]));
                    return send(p, { t: "bought", item, credits: total, owned: [...have] });
                }
            });
            ws.on("close", () => {
                clearTimeout(p.castTimer);
                if (T.players.get(p.id) !== p) return;
                modes.left(T, p); hunt.out(T, p); vaults.leave(T, p, false, true); if (p.wob) wob.leave(T, p); tables.leave(T, p); golf.out(T, p); market.out(T, p); leaveRide(T, p); noRide(T, p.id);
                person(T, p.id).seen = Date.now(); if (p.dim === 2 && p.back) [p.x, p.y, p.z] = p.back; if (p.dim > 2) [p.x, p.y, p.z] = planets.home(); person(T, p.id).pos = [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.z * 10) / 10]; T.dirty = true;
                T.players.delete(p.id);
                if (!p.ghost) emit(T, { e: "leave", id: p.id });
                close(T);
            });
        });
    }
    server?.on("upgrade", (req, socket, head) => {
        let url; try { url = new URL(req.url, "http://x"); } catch { return; }
        if (url.pathname !== "/town/live") return;
        const gid = String(url.searchParams.get("g") ?? "");
        const user = (() => { try { return userOf(req, gid); } catch { return null; } })();
        if (!user || !/^\d{5,25}$/.test(gid)) { socket.write("HTTP/1.1 403 Forbidden\r\n\r\n"); socket.destroy(); return; }
        void enter(req, socket, head, user, gid);
    });

    /** A piece of somebody's voice. It goes to whoever's close enough to hear it, or to the whole island if they're using the town channel. Nothing is kept. */
    function voice(T, p, raw) {
        const now = Date.now(); if (!p.mic || p.mute || !staff.voice(T, p, raw[2] === 1) || raw.length < 8 || raw.length > 2400 || raw[0] !== 1 || raw[1] > 1) return;
        if (now - (p.vcT ?? 0) > 1000) { p.vcT = now; p.vcN = 0; } p.vcN += raw.length; if (p.vcN > 26_000) return;
        const all = raw[2] === 1, id = Buffer.from(p.id), out = Buffer.concat([Buffer.from([1, id.length]), id, raw.subarray(1)]);
        for (const o of T.players.values()) if (o !== p && o.ears !== false && o.sock.readyState === 1 && o.sock.bufferedAmount < 120_000 && (all || Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < VOICE_REACH)) { try { o.sock.send(out, { binary: true }); } catch { /* they just left */ } }
    }

    /** The state of a server's island, for the message in Discord and the lobby page. */
    async function board(gid) {
        const T = towns.get(String(gid)); let d = T; if (!T) { try { d = JSON.parse(await readFile(fileOf(gid), "utf8")); } catch { d = null; } } const people = d?.people ?? {}, name = (id, P) => P.name ?? T?.players.get(id)?.name ?? null;
        const top = s => Object.entries(people).filter(([id, P]) => P.stats?.[s] > 0 && name(id, P)).sort((a, b) => b[1].stats[s] - a[1].stats[s]).slice(0, 3).map(([id, P]) => ({ id, name: name(id, P), n: P.stats[s] }));
        const levels = Object.entries(people).filter(([id, P]) => name(id, P)).map(([id, P]) => ({ id, name: name(id, P), n: modes.cardOf(id)?.level ?? 1 })).filter(q => q.n > 1).sort((a, b) => b.n - a.n).slice(0, 5);
        return { online: T ? [...T.players.values()].map(p => p.name) : [], people: Object.keys(people).length, homes: Object.keys(d?.plots ?? {}).length, wins: top("runwins"), giants: top("giants"), levels, records: Object.entries(d?.boards ?? {}).filter(([k, L]) => L?.length && k !== "keep").map(([k, L]) => ({ race: RACES[k]?.name ?? wob.nameOf(k) ?? k, name: L[0][1], time: clock(L[0][2]) })), run: T?.run?.st ?? null, event: T?.event?.k ?? null };
    }
    const liveFor = uid => { for (const T of towns.values()) { const p = T.players.get(String(uid)); if (p) return { town: townInfo(T.gid)?.name ?? "Hometown", gid: T.gid, ...modes.liveOf(T, p) }; } return null; };
    /** Somebody really did get their prize: everybody hears about it, wherever they are. */
    hear("bug", q => { for (const T of towns.values()) staff.bugged(T, q); });
    const claimed = q => { for (const T of towns.values()) { if (T.players.size) emit(T, { e: "claimed", name: q.name, game: q.game, image: q.image ?? null }); T.said.push([Date.now(), "0", "The island", `${q.name} claimed ${q.game}`]); } };
    return { enter, claimed, coinOut, linkPic: links.pic, flush, modes, staff, towns, board, liveFor, cardOf: modes.cardOf, lookOf, online: gid => towns.get(String(gid))?.players.size ?? 0 };
}
