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
