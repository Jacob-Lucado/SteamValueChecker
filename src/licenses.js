// Builds the third-party notice list from what's actually installed, so it can't drift from the real dependencies.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const read = p => { try { return readFileSync(p, "utf8"); } catch { return null; } };
const LICENSE_FILE = /^(licen[sc]e|copying|notice)(\.(md|txt))?$/i;

/** Walks the production dependency tree and returns one row per package, with its license text when it ships one. */
export function collectLicenses(root = process.cwd()) {
    const top = JSON.parse(read(join(root, "package.json")) ?? "{}");
    const seen = new Map();
    const visit = (name, from) => {
        for (let dir = from; ; dir = join(dir, "..")) {
            const pj = read(join(dir, "node_modules", name, "package.json"));
            if (pj) {
                const p = JSON.parse(pj), at = join(dir, "node_modules", name);
                if (seen.has(p.name + "@" + p.version)) return;
                let text = null;
                try { const f = readdirSync(at).find(x => LICENSE_FILE.test(x)); if (f) text = (read(join(at, f)) ?? "").trim().slice(0, 12000) || null; } catch { /* no license file */ }
                const lic = typeof p.license === "string" ? p.license : p.license?.type ?? (p.licenses?.map(l => l.type).join(" OR ") || "Unknown");
                const url = (typeof p.repository === "string" ? p.repository : p.repository?.url ?? "").replace(/^git\+/, "").replace(/\.git$/, "").replace(/^git:\/\//, "https://").replace(/^github:/, "https://github.com/");
                seen.set(p.name + "@" + p.version, { name: p.name, version: p.version, license: lic, url: /^https:\/\//.test(url) ? url : /^[\w.-]+\/[\w.-]+$/.test(url) ? "https://github.com/" + url : null, text, direct: Boolean(top.dependencies?.[p.name] || top.optionalDependencies?.[p.name]) });
                for (const dep of Object.keys({ ...p.dependencies, ...p.optionalDependencies })) visit(dep, at);
                return;
            }
            if (dir === "/" || dir === join(dir, "..")) return;
        }
    };
    for (const dep of Object.keys({ ...top.dependencies, ...top.optionalDependencies })) visit(dep, root);
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Things we run or show that aren't npm packages. */
export const TOOLS = [
    { name: "FFmpeg", license: "LGPL / GPL", url: "https://ffmpeg.org/", note: "Runs as a separate program to decode audio for music." },
    { name: "yt-dlp", license: "Unlicense", url: "https://github.com/yt-dlp/yt-dlp", note: "Runs as a separate program to find playable streams." },
    { name: "Chromium", license: "BSD-3-Clause and others", url: "https://www.chromium.org/", note: "Opens pages that have no API, for a few seconds at a time." }
];

export const CREDITS = [
    { name: "Steam", by: "Valve", url: "https://store.steampowered.com/", note: "Game, price and profile data come from the Steam Web API and store." },
    { name: "IsThereAnyDeal", by: "IsThereAnyDeal", url: "https://isthereanydeal.com/", note: "Cheapest-price and deal data." },
    { name: "Fortnite-API", by: "Fortnite-API.com", url: "https://fortnite-api.com/", note: "Item shop, news, map and cosmetics on the Fortnite page." },
    { name: "Discord", by: "Discord Inc.", url: "https://discord.com/", note: "Sign-in, servers and the bot itself." },
    { name: "emoji.gg", by: "emoji.gg", url: "https://emoji.gg/", note: "Emoji packs. Each pack has its own license on emoji.gg." },
    { name: "YouTube, SoundCloud, Spotify", by: "their owners", url: "https://www.youtube.com/", note: "Players are embedded straight from each service." },
    { name: "GamerPower", by: "GamerPower", url: "https://www.gamerpower.com/", note: "Free game and giveaway listings." },
    { name: "Fluent Emoji", by: "Microsoft", url: "https://opensource.microsoft.com/", note: "Icons in Hometown. MIT, some recolored." },
    { name: "PigMan", by: "Grigorii Ischenko", url: "https://sketchfab.com/3d-models/pigman-f7597d3af7224f7e890710ac27d4d597", note: "Hogarth the Butcher in Hometown. CC BY 4.0, made lighter and given new moves." },
    { name: "Cosmonaut on a rocket", by: "Yury Misiyuk", url: "https://sketchfab.com/3d-models/cosmonaut-on-a-rocket-e93cbbdb9a2144fb9f63d062566f3e63", note: "The cosmonaut round Hometown's planets. CC BY 4.0, made lighter." },
    { name: "Cartoon flesh-eating plant", by: "Jungle Jim", url: "https://sketchfab.com/3d-models/cartoon-flesh-eating-plant-with-animations-58d86d56f74a4d34963bdec5c52bb5f9", note: "Snapjaws in Hometown. CC BY 4.0, made lighter." },
    { name: "Plant Monster", by: "shadow798", url: "https://sketchfab.com/3d-models/plant-monster-a38d264b77e148679b364543668eb405", note: "Creeping buds in Hometown. CC BY 4.0." },
    { name: "Monster starfish", by: "palij", url: "https://sketchfab.com/3d-models/monster-starfish-df376e67d4d7438e90ce1c6f151c0999", note: "Paddlestars in Hometown. CC BY 4.0." },
    { name: "Smiler Entity3", by: "SamelCookie", url: "https://sketchfab.com/3d-models/smiler-entity3-backrooms-994d17d347da4806968bb8ed9af5dedd", note: "The smiling ones in Hometown's nightmare. CC BY 4.0, made lighter and given moving legs." },
    { name: "Ms. Cry", by: "Frii1823", url: null, note: "The one crying in Hometown's nightmare." },
    { name: "Ghost 3D Asset Pack", by: "G@mingAssets, from Ghost [haloween] Free by Vitaliy Melnikov", url: "https://sketchfab.com/drmiw", note: "The sheet in Hometown's nightmare. CC BY 4.0, repackaged by waleed_dev and made lighter here." },
    { name: "European Dragon", by: "Regina Cachoa", url: "https://sketchfab.com/3d-models/82f393a2e6c048ad80c171ce3b3a7b87", note: "Redspire and the drakes on Dragonfall in Hometown. CC BY 4.0, made lighter." },
    { name: "Animated Dragon Three Motion Loops", by: "LasquetiSpice", url: "https://sketchfab.com/3d-models/eca98cf6cd084c1596cecf716e110c29", note: "The Ashwing in Hometown. CC BY 4.0, made lighter." },
    { name: "Zombie", by: "pxltiger", url: "https://sketchfab.com/3d-models/73ef58af341e46afba1da53366ed79cf", note: "Zombies on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Zombie Soldier", by: "Peter_D", url: "https://sketchfab.com/3d-models/176e930e63d144cc8f615b8dd3a8c74f", note: "Dead soldiers on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Animated Zombie Cop Running Loop", by: "LasquetiSpice", url: "https://sketchfab.com/3d-models/cd221e2b23b14798abf3afb2f31c123b", note: "The runners on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Animated Injured Zombie Crawling Loop", by: "LasquetiSpice", url: "https://sketchfab.com/3d-models/92e32f2303fa4a339590c243fd6c505a", note: "The crawlers on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Zombie Hazmat", by: "LxNazarov", url: "https://sketchfab.com/3d-models/49b3b4307f6a4d2386fdb02354158d04", note: "The clean-up crew on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Zombie (Rigged & Animated)", by: "Aiden Studios", url: "https://sketchfab.com/3d-models/131688807ad444609ed9b2ed572dc4aa", note: "Patient Zero in Hometown. CC BY 4.0, made lighter." },
    { name: "Zombie Warrior", by: "Aleksandr", url: "https://sketchfab.com/3d-models/2457028ac0ca4214bd1f5dc3b9d11129", note: "The Tin-hats on Rustbucket in Hometown. CC BY 4.0, made lighter." },
    { name: "Living Flesh Blob", by: "Yury Misiyuk", url: "https://sketchfab.com/3d-models/6357bbc094d54cf5ba150ef2951b3750", note: "Rot pods on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Giant Worm", by: "Vasian-Digital3D", url: "https://sketchfab.com/3d-models/giant-worm-0215a114667747009b178c6bfe8d776b", note: "Sandworms and Old Mother in Hometown. CC BY 4.0, made lighter." },
    { name: "Gold Sandworm", by: "Fubbi", url: "https://sketchfab.com/3d-models/gold-sandworm-41f03702289940b29831dcb771fb5f3a", note: "Gilded worms in Hometown. CC BY 4.0, made lighter." },
    { name: "Maw of the Void - Free Creature Asset", by: "Yury Misiyuk", url: "https://sketchfab.com/3d-models/maw-of-the-void-free-creature-asset-402848d2da654330bc9c3f23ec06cf8d", note: "The Maw in Hometown. CC BY 4.0, made lighter." },
    { name: "Leviatan", by: "Vasian-Digital3D", url: "https://sketchfab.com/3d-models/leviatan-d6d6cb3ed4714128bcfa40825a1214f8", note: "Mother Current in Hometown. CC BY 4.0, made lighter." },
    { name: "Emerald Leviathan - Stylized Animated Model", by: "Meleagors", url: "https://sketchfab.com/3d-models/emerald-leviathan-stylized-animated-model-1edc6281744846eca9924ce3dd2d19b5", note: "The Jade leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Bloop", by: "Anees Animates", url: "https://sketchfab.com/3d-models/bloop-e3dfc21ee5444cd4815601da783f1bfd", note: "Something very big on Leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Megalodon Rex (WIP#3) Animating", by: "GenEugene", url: "https://sketchfab.com/3d-models/megalodon-rex-wip3-animating-495d71bf2fbc4de0a5e3e25823589f11", note: "The shark with legs, and Landshark in Hometown. CC BY 4.0, made lighter." },
    { name: "Deep Sea Monsters Pack - 4 Rigged Animated Fish", by: "Mr Abraham", url: "https://sketchfab.com/3d-models/deep-sea-monsters-pack-4-rigged-animated-fish-a255e831214845e98070d687456eb09b", note: "Four of the fish on Leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Zorag - Mutant Angler Fish - Rigged and Animated", by: "Greeble3d", url: "https://sketchfab.com/3d-models/zorag-mutant-angler-fish-rigged-and-animated-2c98ad253ba94fafab8f7d10e90d9958", note: "Lampjaws in Hometown. CC BY 4.0, made lighter." },
    { name: "Snatcher - Mutant Hammerhead Shark Creature", by: "Greeble3d", url: "https://sketchfab.com/3d-models/snatcher-mutant-hammerhead-shark-creature-f0f583dd19414e5e882f488e5c508cb0", note: "The Snatcher in Hometown. CC BY 4.0, made lighter." },
    { name: "Lurker - Rigged and Animated", by: "Greeble3d", url: "https://sketchfab.com/3d-models/lurker-rigged-and-animated-28b3e1a216904de7ad212368fb9d8f59", note: "Lurkers in Hometown. CC BY 4.0, made lighter." },
    { name: "Pliosaur (Jurassic Sea Predator) - Animated", by: "Animal Animator", url: "https://sketchfab.com/3d-models/pliosaur-jurassic-sea-predator-animated-01dfc9e28ce5494181caec4b7d8baa3b", note: "Pliosaurs in Hometown. CC BY 4.0, made lighter." },
    { name: "giant crab animation", by: "hino", url: "https://sketchfab.com/3d-models/giant-crab-animation-881ccf6cf2854014808058025e713e70", note: "Reef crabs in Hometown. CC BY 4.0, made lighter." },
    { name: "Giant Squid Creature", by: "Ethan", url: "https://sketchfab.com/3d-models/giant-squid-creature-b8b1738f406749aa8ffd53f7ac84132c", note: "The Grasper in Hometown. CC BY 4.0, made lighter." },
    { name: "Kraken v2", by: "lawtrigg", url: "https://sketchfab.com/3d-models/kraken-v2-4691fa1b881b4d43936b706f18dba169", note: "The Kraken in Hometown. CC BY 4.0, made lighter." },
    { name: "Sea Turtle Lowpoly Animated", by: "kenchoo", url: "https://sketchfab.com/3d-models/sea-turtle-lowpoly-animated-ea29d144296245c4bab3484575f2ffca", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Cartoon Manta Ray (animated)", by: "Jungle Jim", url: "https://sketchfab.com/3d-models/cartoon-manta-ray-animated-3f56886ab5fe4c7b8b151ea0974bf5b3", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Blue Whale - Textured", by: "Bohdan Lvov", url: "https://sketchfab.com/3d-models/blue-whale-textured-d24d19021c724c3a9134eebcb76b0e0f", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Mythic Whale - Stylized Animated model", by: "Meleagors", url: "https://sketchfab.com/3d-models/mythic-whale-stylized-animated-model-124137f938ec4f5390ddde6dffd7c62e", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Killer Whale", by: "Trouvaille", url: "https://sketchfab.com/3d-models/killer-whale-63b680d7e58f463a9868ed7bf163094a", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Scalloped Hammerhead Juvenile (LOW POLY)", by: "sharkingaround", url: "https://sketchfab.com/3d-models/scalloped-hammerhead-juvenile-low-poly-f5adc17c922b48feae76aaea98552dd4", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Animated Frilled Shark", by: "Anees Animates", url: "https://sketchfab.com/3d-models/animated-frilled-shark-2b7eba3fc9aa4cdc8f62d5c2c20c6419", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Eel monster rigged", by: "KrazyKaijus", url: "https://sketchfab.com/3d-models/eel-monster-rigged-7747294b15b348cabd6f6a7c3f741f74", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Leafy seadragon", by: "butterflybliss", url: "https://sketchfab.com/3d-models/leafy-seadragon-0e5d20921f6947218edb32c60473743b", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Vaquita (Phocoena sinus)", by: "Major", url: "https://sketchfab.com/3d-models/vaquita-phocoena-sinus-01c460470303460587b8a5310db2e5ee", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Stonewisp - Mutant Stingray -Rigged and Animated", by: "HighPolyDensity", url: "https://sketchfab.com/3d-models/stonewisp-mutant-stingray-rigged-and-animated-ca27ab932b21407ba30376340f4c4444", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Eagle stingray", by: "kenchoo", url: "https://sketchfab.com/3d-models/eagle-stingray-4d615971858940f38703a1f1ffb370be", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Hide-the-turtle", by: "eyork4633", url: "https://sketchfab.com/3d-models/hide-the-turtle-24aa24f052f941ad812bf1446f4f32de", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "CC0 ニホンイシガメ 🐢 ♂ Japanese Pond Turtle", by: "ffish.asia / floraZia.com", url: "https://sketchfab.com/3d-models/cc0-japanese-pond-turtle-b6377a0d28cf45349dda4945669e4ec1", note: "Wildlife in Hometown. CC0, made lighter." },
    { name: "Game-Ready dolphin (Swimming)", by: "Allie2k", url: "https://sketchfab.com/3d-models/game-ready-dolphin-swimming-b621ec8894734bc79c04338edff3cd0d", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Scorpion", by: "anthonyvanoo", url: "https://sketchfab.com/3d-models/scorpion-4c0fd62d33ab4d2592ee0a1d985a480d", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Camel", by: "eb78", url: "https://sketchfab.com/3d-models/camel-99af7daa5baf450ea7b809937937e6d5", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "CC0 シマヘビ 🐍 Striped Snake, Elaphe quadrivirgata", by: "ffish.asia / floraZia.com", url: "https://sketchfab.com/3d-models/cc0-striped-snake-elaphe-quadrivirgata-0f4f583d5e3842eca1152c0bb021ec32", note: "Wildlife in Hometown. CC0, made lighter." },
    { name: "Lizard", by: "Froggreen", url: "https://sketchfab.com/3d-models/lizard-2405fa5c4338474ebb646a21aaf81f2d", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Polar Bear  🐻", by: "Nyilonelycompany", url: "https://sketchfab.com/3d-models/polar-bear-3854c9cd58474ac69954b2b58a7b795e", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "African penguin (Spheniscus demersus) Low poly", by: "Major", url: "https://sketchfab.com/3d-models/african-penguin-spheniscus-demersus-low-poly-9e59070815fe451d93398e2ebdb9bb92", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Cartoon Wooly Mammoth (animated)", by: "Jungle Jim", url: "https://sketchfab.com/3d-models/cartoon-wooly-mammoth-animated-fa0fe76dea934feeb3254b4fb360b274", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Real-time Bones Demo: Phoenix Bird", by: "Sketchfab", url: "https://sketchfab.com/3d-models/real-time-bones-demo-phoenix-bird-6a8d1fd20a1f46e988d9d06e028f75a0", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Basical_snail", by: "kenchoo", url: "https://sketchfab.com/3d-models/basical-snail-6f0127a9cd314d9aaa3ae93dab1aaf3d", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Animated Butterfly", by: "Artistic_side", url: "https://sketchfab.com/3d-models/animated-butterfly-d4fbcbaab845402999f30c5aa75851e6", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "European Mantis", by: "Jhû", url: "https://sketchfab.com/3d-models/european-mantis-0231de01cbd4459e84b1aa43b98ebaa6", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "The Human Deer", by: "ceeleste", url: "https://sketchfab.com/3d-models/the-human-deer-7644694337404bb18eb68e6b637740a1", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Black giant spider | Araña gigante negra", by: "Josean_3dev", url: "https://sketchfab.com/3d-models/black-giant-spider-ara-a-gigante-negra-5ce2a6c5b4ba4b848bdbf915e65916cd", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Mech Drone", by: "Willy Decarpentrie", url: "https://sketchfab.com/3d-models/mech-drone-8d06874aac5246c59edb4adbe3606e0e", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Sci-Fi Camera Drone", by: "3dsofsan", url: "https://sketchfab.com/3d-models/sci-fi-camera-drone-3dbf07385d1b471a96dce6de6cba97d6", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Triceratop", by: "kenchoo", url: "https://sketchfab.com/3d-models/triceratop-4425e68c2d8648e79159dc00ddeddf77", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "White Eagle Animation Fast Fly", by: "GremorySaiyan", url: "https://sketchfab.com/3d-models/white-eagle-animation-fast-fly-30203bf39e5145f19c79e83c550139d3", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Hallucigenia Cambrian Animal", by: "huykhoi2407", url: "https://sketchfab.com/3d-models/hallucigenia-cambrian-animal-fad8306e863a4960b48e49c16c3806cf", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Hallucigenia - Bioluminescence", by: "huykhoi2407", url: "https://sketchfab.com/3d-models/hallucigenia-bioluminescence-53dc23e708b6412682c64b3eb490d2dd", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Alien", by: "DJMaesen", url: "https://sketchfab.com/3d-models/alien-4028043549f64b40a14b6b12392663a7", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Alien Walk", by: "ShaxerTakkuY", url: "https://sketchfab.com/3d-models/alien-walk-f339a62af93d406caa64aad1c7851838", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Eyebeast - Animated", by: "nodoxi", url: "https://sketchfab.com/3d-models/eyebeast-animated-b458af2e4e6f4c61849ad4e1d69e89b1", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Subject 7", by: "legitbanana", url: "https://sketchfab.com/3d-models/subject-7-a812fc8bcd294e2392115b61868a0f15", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Drugdör The Golem Animated", by: "Phons", url: "https://sketchfab.com/3d-models/drugd-r-the-golem-animated-19c1855bdb2c4cdc89da2cfb64da48cf", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Animated Rhinoceros Walking Animal Loop", by: "LasquetiSpice", url: "https://sketchfab.com/3d-models/animated-rhinoceros-walking-animal-loop-32abc12d4fe44bd0b116b294194d9615", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Elephant Animation Idle", by: "GremorySaiyan", url: "https://sketchfab.com/3d-models/elephant-animation-idle-a8e7e10f005f4baab0a2f5079d759fcd", note: "Wildlife in Hometown. CC BY 4.0, made lighter." },
    { name: "Ancient Battle-Scarred Leviathan Whale", by: "Pigcraft", url: "https://sketchfab.com/3d-models/ancient-battle-scarred-leviathan-whale-4c3769c746d3486284cca716b5f48e26", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Bloodfin Leviathan - fish", by: "Brian Trepanier", url: "https://sketchfab.com/3d-models/bloodfin-leviathan-fish-345a4493a1d24280b10562b9839e76f6", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Crimson Leviathan", by: "abimerrell", url: "https://sketchfab.com/3d-models/crimson-leviathan-9bf01db478c74b3e92b262fd2e5aff14", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Chromavore Leviathan", by: "Ar3Designer", url: "https://sketchfab.com/3d-models/chromavore-leviathan-d7c2a7e4e7224a8a8495b016aaafb1be", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Cyber Leviathan 3D Model", by: "Gothic_404", url: "https://sketchfab.com/3d-models/cyber-leviathan-3d-model-65a497a4c20b49e2bab881c8a7ee7c6f", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "leviathan", by: "Maddox", url: "https://sketchfab.com/3d-models/leviathan-ff1aacc33e7e40b8abc8b1133527b2f5", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Leviathan Monster", by: "Lebin Benny", url: "https://sketchfab.com/3d-models/leviathan-monster-57285685b5f746c7abab880f2498da37", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Leviathan | Sea Monster | Creature Model", by: "OfficialBadRabbit", url: "https://sketchfab.com/3d-models/leviathan-sea-monster-creature-model-3b7de5c0c4c747b686bf7527ea99e741", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Leviathan of Decay", by: "Fikso", url: "https://sketchfab.com/3d-models/leviathan-of-decay-461a08a1c19c439d8fb15bee9ea411b4", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Azure Leviathan", by: "Alx_Olotl (commissions opened)", url: "https://sketchfab.com/3d-models/azure-leviathan-e861b61c5b60451fbfed9422df8124e7", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Skeletal Leviathan", by: "CsDani50", url: "https://sketchfab.com/3d-models/skeletal-leviathan-f121e69dde5147e5ac2e7f0e98ab3296", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Sea serpent showcase", by: "SoyAzor", url: "https://sketchfab.com/3d-models/sea-serpent-showcase-361bbc5f06d14db4b73461b36690c085", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "\"Abbysor\" The Sea Monster (PSX) Animated", by: "Grim Vertex", url: "https://sketchfab.com/3d-models/abbysor-the-sea-monster-psx-animated-d4e92e61086b438da05c82050ca34ca1", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Sea Monster animated", by: "CharlieCatling", url: "https://sketchfab.com/3d-models/sea-monster-animated-eef3cd2ece654265aaf0dcf9ea27cd53", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Leviathan - Normal Material", by: "oliverwstevens", url: "https://sketchfab.com/3d-models/leviathan-normal-material-531f6c585b194f9bb32f70cf23c8477b", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Leviathan (blockbench)", by: "Ssbinguuu", url: "https://sketchfab.com/3d-models/leviathan-blockbench-0e2f560f8a694217801d4e9a89e23ac4", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Bobbit Leviathan (Blockbench)", by: "DylBomb", url: "https://sketchfab.com/3d-models/bobbit-leviathan-blockbench-b823501db4f7449b82ba9ef43d02f916", note: "A leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Demon Dragon Full Texture", by: "endlessvoidmc", url: "https://sketchfab.com/3d-models/demon-dragon-full-texture-19035a72cdcb4abfa2c161de32823e6b", note: "Dragons in Hometown. CC BY 4.0, made lighter." },
    { name: "Animated Hydra (Dungeons & Dragons)", by: "Yanez Designs", url: "https://sketchfab.com/3d-models/animated-hydra-dungeons-dragons-16bee345cce94a288015cfc38301b20f", note: "The Quarrel in Hometown. CC BY 4.0, made lighter." },
    { name: "Atlantic Explorer Submarine(glb)", by: "JosephWPugsley", url: "https://sketchfab.com/3d-models/atlantic-explorer-submarine-glb-f1645a6ec3b54e81aed7b2c105cdd6e2", note: "The submarine in Hometown. CC BY 4.0, made lighter." },
    { name: "Humpback Whale (Swimming)", by: "Connlan_Immure", url: "https://sketchfab.com/3d-models/humpback-whale-swimming-f4912be9163a4f45b2480df8ccb8b2c6", note: "Whales on Leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "jellyfish", by: "yanix", url: "https://sketchfab.com/3d-models/jellyfish-d06a5a553fe641ab92f720527b2278f3", note: "Jellies on Leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Model 53A - Flatback Sea Turtle", by: "DigitalLife3D", url: "https://sketchfab.com/3d-models/model-53a-flatback-sea-turtle-442372b7f02b4730882d41d959726156", note: "Turtles on Leviathan in Hometown. CC BY 4.0, made lighter." },
    { name: "Mountain Orge", by: "SamThePie", url: "https://sketchfab.com/3d-models/mountain-orge-f18e6fb4a07b445095b5fcb5bec7fa7a", note: "Old Grinder and the Foreman in Hometown. CC BY 4.0, made lighter." },
    { name: "One-eyed Monster with animations", by: "Jungle Jim", url: "https://sketchfab.com/3d-models/one-eyed-monster-with-animations-350be2b14c01429e9cd75d0b2fe25d2b", note: "The Watcher in Hometown. CC BY 4.0, made lighter." },
    { name: "Mutant Golem", by: "Vasian-Digital3D", url: "https://sketchfab.com/3d-models/mutant-golem-a69cb526305b4a5b91c2e63901972346", note: "The Thicket and rootbacks in Hometown. CC BY 4.0, made lighter." },
    { name: "Mushroom Boss - game ready with animations", by: "iamjohnhult", url: "https://sketchfab.com/3d-models/mushroom-boss-game-ready-with-animations-ee611e4925e94a98baa4cfd3d89d3449", note: "The Capfather in Hometown. CC BY 4.0, made lighter." },
    { name: "Green Alien", by: "Bogdan Streletskiy", url: "https://sketchfab.com/3d-models/green-alien-9096e628a04242708126cf7b7c8008a1", note: "Some of the people at Port Meridian in Hometown. CC BY 4.0, made lighter." },
    { name: "Robot Police Unit (animated)", by: "Jungle Jim", url: "https://sketchfab.com/3d-models/robot-police-unit-animated-36bc284bf5b84a6597db8f6db053c095", note: "Riot units and port patrols in Hometown. CC BY 4.0, made lighter." },
    { name: "Ultimate Monsters", by: "Quaternius", url: "https://quaternius.com", note: "The wildlings that live on other planets in Hometown. CC0." },
    { name: "Animated Mech Pack and Tank Pack", by: "Quaternius", url: "https://quaternius.com", note: "Lost troopers, captains and tanks on Ironfall in Hometown. CC0." },
    { name: "Animated Argentinosaurus (Free)", by: "Anees Animates", url: "https://sketchfab.com/3d-models/animated-argentinosaurus-free-e5f130a58bb04eb18520bc25f9f01576", note: "Longnecks in Hometown. CC BY 4.0, made lighter." },
    { name: "PBR Stegasaurus (Animated)", by: "Ferocious Industries", url: "https://sketchfab.com/3d-models/pbr-stegasaurus-animated-ec254ea1554941fe8a131f62db0faf3d", note: "Platebacks in Hometown. CC BY 4.0, made lighter." },
    { name: "Animated Sauropelta (Free)", by: "Anees Animates", url: "https://sketchfab.com/3d-models/animated-sauropelta-free-c6373f12f3954facb8d5fe48055c9161", note: "Thornbacks in Hometown. CC BY 4.0, made lighter." },
    { name: "PBR Pachycephalasaurus (Animated)", by: "Ferocious Industries", url: "https://sketchfab.com/3d-models/pbr-pachycephalasaurus-animated-6eea5cee4afa4730bf75c6329a43e56d", note: "Boneheads in Hometown. CC BY 4.0, made lighter." },
    { name: "PBR Velociraptor (Animated)", by: "Ferocious Industries", url: "https://sketchfab.com/3d-models/pbr-velociraptor-animated-8f1744af7b0847a2aabe3df90be802f0", note: "Sickleclaws in Hometown. CC BY 4.0, made lighter." },
    { name: "Animated Tyrannosaurus Rex Dinosaur Running Loop", by: "LasquetiSpice", url: "https://sketchfab.com/3d-models/animated-tyrannosaurus-rex-dinosaur-running-loop-38007d947ae74dea83988cb0b08ee053", note: "The Longtooth in Hometown. CC BY 4.0, made lighter." },
    { name: "Spinosaurus_animation", by: "seirogan", url: "https://sketchfab.com/3d-models/spinosaurus-animation-c11709dbf9e3472f9533343f1f342564", note: "The Duchess in Hometown. CC BY 4.0, made lighter." },
    { name: "Animated Baurusuchus", by: "Anees Animates", url: "https://sketchfab.com/3d-models/animated-baurusuchus-df9dfe0920d54faf99f94e88b33d7a8d", note: "Mudjaws in Hometown. CC BY 4.0, made lighter." },
    { name: "Male Pteranodon - Natural Locomotion Rig", by: "Animal Animator", url: "https://sketchfab.com/3d-models/male-pteranodon-natural-locomotion-rig-cfc9ae11a807447dbcaece3753ded59f", note: "Leatherwings in Hometown. CC BY 4.0, made lighter." },
    { name: "Golden_eagle_rigged_flying", by: "iRahulRajput", url: "https://sketchfab.com/3d-models/golden-eagle-rigged-flying-f8776aa9cb8a406bbecff74c5e3acafc", note: "Great eagles on Highreach in Hometown. CC BY 4.0, made lighter." },
    { name: "Phoenix bird", by: "Dream Dixie Works", url: "https://sketchfab.com/3d-models/phoenix-bird-ee540f931eee49baa0344902846ad822", note: "The phoenix over Highreach in Hometown. CC BY 4.0, made lighter." },
    { name: "Medium Mech Striker", by: "MSGDI", url: "https://sketchfab.com/3d-models/medium-mech-striker-27ba717c173a40b7841d2f2c6a89d823", note: "Striders in Hometown. CC BY 4.0, made lighter." },
    { name: "Shrimp Drone: MD - C9R2 Shrone", by: "Christian Rudorff", url: "https://sketchfab.com/3d-models/shrimp-drone-md-c9r2-shrone-c52f367cf7ce449dbd8987bae6361fa9", note: "Menders on Ironfall in Hometown. CC BY 4.0, made lighter." },
    { name: "Aurelion – The Celestial Crystal Dragon", by: "kain145678", url: "https://sketchfab.com/3d-models/aurelion-the-celestial-crystal-dragon-ba1a4e85432244619a820b6703229157", note: "The Doorkeeper in Hometown. CC BY 4.0, made lighter." },
    { name: "K07 Drone", by: "KBM7", url: "https://sketchfab.com/3d-models/k07-drone-ca849f95d9874d58a19324eec223ccdf", note: "Port drones in Hometown. CC BY 4.0, made lighter." },
    { name: "Sci-Fi Tower", by: "Jonathan", url: "https://sketchfab.com/3d-models/sci-fi-tower-c271103cd2f84ed3992baeda6416bbb0", note: "Towers at Port Meridian in Hometown. CC BY 4.0, made lighter." },
    { name: "Sci- Fi / Future Building 2: Simple Dome", by: "nenkea", url: "https://sketchfab.com/3d-models/sci-fi-future-building-2-simple-dome-d885fdb25ed846779fc711917fbeeed2", note: "Domes at Port Meridian in Hometown. CC BY 4.0, made lighter." },
    { name: "cyber noddle stand 2", by: "Finn Tran", url: "https://sketchfab.com/3d-models/cyber-noddle-stand-2-f019fa3323f74d2fa170ff236d6839d9", note: "Noodle Nova in Hometown. CC BY 4.0, made lighter." },
    { name: "Cyberpunk Building", by: "igor.tesV", url: "https://sketchfab.com/3d-models/cyberpunk-building-e79154e588bd4a6c84fa07e9a53f3ff9", note: "Buildings at Port Meridian in Hometown. CC BY 4.0, made lighter." },
    { name: "Scifi Kiosk", by: "Martin Ibbett", url: "https://sketchfab.com/3d-models/scifi-kiosk-835aac31a9114203b5cb04952f9a273b", note: "Kiosks at Port Meridian in Hometown. CC BY 4.0, made lighter." },
    { name: "Futuristic Free-Standing Terminal", by: "Inditrion Dradnon", url: "https://sketchfab.com/3d-models/futuristic-free-standing-terminal-9a1a7f78cd4e4f709b59f070ac5bd48a", note: "Counters at Port Meridian in Hometown. CC BY 4.0, made lighter." },
    { name: "Sci-fi Box", by: "Martin Trafas", url: "https://sketchfab.com/3d-models/sci-fi-box-c42695379c814cbcb0469c41b14f0259", note: "The Medbay at Port Meridian in Hometown. CC BY 4.0, made lighter." },
    { name: "Sci-Fi Personal Space Pod Ship(weekly challenge)", by: "futaba@blender", url: "https://sketchfab.com/3d-models/sci-fi-personal-space-pod-shipweekly-challenge-b158f01dd4a9416fb689ca4401856e7a", note: "Pods at Port Meridian in Hometown. CC BY 4.0, made lighter." },
    { name: "AJF-12 'Dvergr'", by: "Star Conflict", url: "https://sketchfab.com/3d-models/ajf-12-dvergr-ecc16e103e79448faf9730f172a1d7e8", note: "Jets on Colossus and ships at Port Meridian in Hometown. CC BY 4.0, made lighter." },
    { name: "Space Cargo Ship Transporter", by: "Inditrion Dradnon", url: "https://sketchfab.com/3d-models/space-cargo-ship-transporter-76c18dcb6a0043d6ab05ed9f9c26330b", note: "Haulers at Port Meridian in Hometown. CC BY 4.0, made lighter." },
    { name: "Ancient submarine", by: "epilogueronin", url: "https://sketchfab.com/3d-models/ancient-submarine-595ad0edc92749ae8b2f7ad084d34663", note: "The old submarine in Hometown. CC BY 4.0, made lighter." },
    { name: "Low-poly City Buildings", by: "smooth998", url: "https://sketchfab.com/3d-models/low-poly-city-buildings-e0209ac5bb684d2d85e5ade96c92d2ff", note: "The city on Colossus in Hometown. CC BY 4.0, made lighter." },
    { name: "LOW POLY - ASIAN TOWER BLOCK", by: "Colin.Greenall", url: "https://sketchfab.com/3d-models/low-poly-asian-tower-block-694adf5094fa41f99a245ed822293f47", note: "A block of flats on Colossus in Hometown. CC BY 4.0, made lighter." },
    { name: "Realistic chicago buildings", by: "99.Miles", url: "https://sketchfab.com/3d-models/realistic-chicago-buildings-c4a3993ef1e84e6d9d5a15c78da88aae", note: "A corner of the city on Colossus in Hometown. CC BY 4.0, made lighter." },
    { name: "Ruined buildings pack - Free download", by: "tobiasherbers", url: "https://sketchfab.com/3d-models/ruined-buildings-pack-free-download-690edb7d64b84df7bfeee3b54746d6eb", note: "What the giants leave behind in Hometown. CC BY 4.0, made lighter." },
    { name: "Alien Plants", by: "Wenjing Huang", url: "https://sketchfab.com/3d-models/alien-plants-853efc6c8e2a4eb59b88115f92297034", note: "Plants on other worlds in Hometown. CC BY 4.0, made lighter." },
    { name: "Mushroom tree", by: "mrrobot", url: "https://sketchfab.com/3d-models/mushroom-tree-a91dca72963242739dd3cc2e60637869", note: "Giant mushrooms on other worlds in Hometown. CC BY 4.0, made lighter." },
    { name: "Mushroom_ Tree", by: "belhajalimahdi", url: "https://sketchfab.com/3d-models/mushroom--tree-2a6a292cad734915bc6d48eb09efa430", note: "Giant mushrooms on other worlds in Hometown. CC BY 4.0, made lighter." },
    { name: "Curly Palm", by: "evolveduk", url: "https://sketchfab.com/3d-models/curly-palm-00f2b57dd0e844edbeb116034fa471ec", note: "Palms on other worlds in Hometown. CC BY 4.0, made lighter." },
    { name: "Plant Series – Palm Tree", by: "Spazio Silvestre", url: "https://sketchfab.com/3d-models/plant-series-palm-tree-e8c0ea53410947b0b7f20d33702f4098", note: "Palms on other worlds in Hometown. CC BY 4.0, made lighter." },
    { name: "Exotic Pink Leafed Plant", by: "Nicola Hynes", url: "https://sketchfab.com/3d-models/exotic-pink-leafed-plant-868828fad0e348378c6be5397da0895c", note: "Plants on other worlds in Hometown. CC BY 4.0, made lighter." },
    { name: "Fantasy Plant 2", by: "Mainul", url: "https://sketchfab.com/3d-models/fantasy-plant-2-0ea642fda9f14e6c94296914b1dc11f5", note: "Plants on other worlds in Hometown. CC BY 4.0, made lighter." },
    { name: "Ground, rocks and plants", by: "Poly Haven", url: "https://polyhaven.com", note: "What other worlds in Hometown are made of. CC0." },
    { name: "Infernal Magma Hound", by: "Yury Misiyuk", url: "https://sketchfab.com/3d-models/bd8290074df34eb99f174edb176fcc46", note: "Cinder hounds in Hometown. CC BY 4.0, made lighter." },
    { name: "The Finger Maiden", by: "Dreaming In Alternation 27", url: "https://sketchfab.com/3d-models/27fe95462c06444b9ec8620e50cbb2ae", note: "The Finger Maiden on Hush in Hometown. CC BY 4.0, made lighter." },
    { name: "Animated Spider", by: "Shadocks", url: "https://sketchfab.com/3d-models/af87017501fc44e39a33c220f2435100", note: "Longlegs on Hush in Hometown. CC BY 4.0, made lighter." },
    { name: "Realistic Animated Bear", by: "WildMesh 3D", url: "https://sketchfab.com/3d-models/bffc3c87d2d148ff8533e1cc8a11c9f1", note: "Grizzlies in Hometown. CC BY 4.0, made lighter." },
    { name: "Realistic Animated Elk", by: "WildMesh 3D", url: "https://sketchfab.com/3d-models/787834f9caa2474d9f1814b807c072d7", note: "Elk in Hometown. CC BY 4.0, made lighter." },
    { name: "Alpha wolf", by: "PrinceAli", url: "https://sketchfab.com/3d-models/eabfb1220f3d4c4c88f3216bcf3d3bd0", note: "Ash wolves in Hometown. CC BY 4.0, made lighter." },
    { name: "Fox", by: "pxltiger", url: "https://sketchfab.com/3d-models/39f97fe58f0b47ce80b6e02814001dd7", note: "Red foxes in Hometown. CC BY 4.0, made lighter." },
    { name: "Crow", by: "Alexei Ostapenko", url: "https://sketchfab.com/3d-models/d5a9b0df4da3493688b63ce42c8a83e2", note: "Crows in Hometown. CC BY 4.0, made lighter." },
    { name: "Abandoned building", by: "Federico Paredes", url: "https://sketchfab.com/3d-models/1aa481727ca54c59834a4f311b43e0cd", note: "Tower blocks on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Old Building, Lowpoly", by: "Frid.blend", url: "https://sketchfab.com/3d-models/1f304c6e56324c19955a18aa79b15b9f", note: "Shops on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Nyc Building", by: "David Buchmiller", url: "https://sketchfab.com/3d-models/05ad0ac87d954dd3abf7bd6f50163857", note: "Flats on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "A deserted ruined building", by: "Gleg3002", url: "https://sketchfab.com/3d-models/22401a4f905f464bb3babb07d1ebe5e6", note: "Ruins on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Abandoned House", by: "Sengchor", url: "https://sketchfab.com/3d-models/a0c01ce35a474545b805c0739806aace", note: "Empty houses on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Abandoned Gas Station", by: "NZP3D", url: "https://sketchfab.com/3d-models/3df532f761f945768ab487616fb6d656", note: "The gas station on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Abandoned Car", by: "ROH3D", url: "https://sketchfab.com/3d-models/32498418a32d43a78d0847ce4c55fcb0", note: "Cars on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Junk And Scraps Package", by: "EldersCrawler", url: "https://sketchfab.com/3d-models/c4615266a450432b899ace6230c0ce95", note: "Junk on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Concrete with fence", by: "aVine", url: "https://sketchfab.com/3d-models/c388ac2189104bc38b155e81ce59330b", note: "The wire on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Dumpster", by: "xylvnking", url: "https://sketchfab.com/3d-models/4c809a8bd19a4b6a8188d1f37007f471", note: "Dumpsters on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Realistic Cracked Tree", by: "Aliosa", url: "https://sketchfab.com/3d-models/b0edfdc157e94ea093ee959c65db38de", note: "Dead trees on Quarantine in Hometown. CC BY 4.0, made lighter." },
    { name: "Ophanim Angel", by: "charliecatling", url: "https://sketchfab.com/charliecatling", note: "The Ophanim in Hometown." },
    { name: "SomaFM, Radio Paradise, NTS", by: "the stations", url: "https://somafm.com/", note: "Radio streams in the music player." }
];

export const TRADEMARKS = "Steam is a trademark of Valve Corporation. Fortnite and Epic Games are trademarks of Epic Games, Inc. Discord is a trademark of Discord Inc. All other names, logos and game artwork belong to their owners and are shown to identify their games and stores. Steam Value Checker is an independent project and isn't affiliated with or endorsed by any of them.";

const LONG = { "Apache-2.0": "https://www.apache.org/licenses/LICENSE-2.0", "MPL-2.0": "https://www.mozilla.org/MPL/2.0/", "LGPL / GPL": "https://www.gnu.org/licenses/" };
const SHORT_ORDER = ["MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "0BSD"];

/** One paragraph per blank-line block, with the hard line wraps joined. */
const paragraphs = t => t.replace(/\r/g, "").split(/\n\s*\n/).map(x => x.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
const copyrightLines = t => [...new Set((t ?? "").split("\n").map(l => l.trim()).filter(l => l.length < 140 && /^copyright\s*(\(c\)|©)?\s*\d{4}/i.test(l)))];

/** The LICENSES.md that the Licenses page and PDF are made from. Run scripts/licenses-md.mjs after dependencies change. */
export function licensesMarkdown(root = process.cwd()) {
    const pk = collectLicenses(root), out = [];
    out.push("# Licenses", "", "Steam Value Checker is built on other people's work. This page credits the services and data it uses, the programs it runs, and the libraries it's made of, with their license notices.", "");
    out.push("## Trademarks", "", TRADEMARKS, "");
    out.push("## Services and data", "");
    for (const c of CREDITS) out.push(`- **${c.name}** (${c.by}): ${c.note}${c.url ? ` [${c.url.replace(/^https:\/\//, "")}](${c.url})` : ""}`);
    out.push("", "## Programs it runs", "");
    for (const t of TOOLS) out.push(`- **${t.name}** (${t.license}): ${t.note} [${t.url.replace(/^https:\/\//, "")}](${t.url})`);
    out.push("", "## Streamify", "", "Streamify is a modified version of Songify, copyright its authors, and is shared under the GNU General Public License v3. The full source for the current version is at [steamvaluechecker.com/streamify/source](https://steamvaluechecker.com/streamify/source).");
    out.push("", "## Libraries", "", `${pk.length} packages, each under its own license. The full text of each license is below the list.`, "");
    const kinds = new Map();
    for (const p of pk) {
        const notice = copyrightLines(p.text);
        out.push(`- **${p.name}** ${p.version}, ${p.license}${notice.length ? ". " + notice.slice(0, 3).join("; ") : ""}${p.url ? ` [${p.url.replace(/^https:\/\//, "")}](${p.url})` : ""}`);
        if (!kinds.has(p.license)) kinds.set(p.license, p.text);
    }
    out.push("", "## License texts", "");
    const order = [...kinds.keys()].sort((a, b) => (SHORT_ORDER.indexOf(a) + 99) % 99 - (SHORT_ORDER.indexOf(b) + 99) % 99 || a.localeCompare(b));
    for (const k of order) {
        out.push(`### ${k}`, "");
        const t = kinds.get(k);
        if (LONG[k]) out.push(`The full ${k} text is long, so it's linked here instead: [${LONG[k].replace(/^https:\/\//, "")}](${LONG[k]})`, "");
        else if (t) { for (const para of paragraphs(t.split("\n").filter(l => !/^\s*copyright\s*(\(c\)|©)?\s*\d{4}/i.test(l)).join("\n"))) out.push(para, ""); }
        else out.push(`Released under the ${k} license.`, "");
    }
    return out.join("\n");
}
