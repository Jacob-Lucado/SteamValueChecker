// Hometown: every Discord server gets a cozy little town on the website. Members walk around together, chat, wave and
// throw snowballs, claim a plot of their own and build on it with the Forge, and do quests for the townsfolk to earn
// credits for outfits. The browser draws the town and moves your character; this keeps the live room (who's where, what
// they said), checks every block placed on a plot, saves each town, and pays out quests.
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { WebSocketServer } from "ws";
import { rasterize, buildOrder, templatePlan } from "./townbuild.js";

const DIR = join(dirname(process.env.DATABASE_PATH || "data/steamvaluechecker.db"), "towns");
export const PLOT = 12, PLOT_GAP = 3, PLOT_COLS = 6, PLOT_ROWS = 8, PLOT_H = 16, PLOT_MAX_BLOCKS = 1800, PLOTS_Z0 = 30;
export const BLOCK_TYPES = 23; // 0 is air, 1-22 are the palette
const SAVE_MS = 30_000, TICK_MS = 100, CHAT_MAX = 160, NAME_MAX = 24;

/** The corner of a plot (in blocks) from its number. The browser does the same maths. */
export function plotOrigin(slot) {
    const col = slot % PLOT_COLS, row = Math.floor(slot / PLOT_COLS), width = PLOT_COLS * PLOT + (PLOT_COLS - 1) * PLOT_GAP;
    return [Math.round(-width / 2) + col * (PLOT + PLOT_GAP), PLOTS_Z0 + row * (PLOT + PLOT_GAP)];
}

// ---------- quests: what each one counts and what it pays ----------
export const QUESTS = [
    { id: "hello", npc: "maple", title: "Say hi in chat", goal: 1, stat: "chat", pay: 20 },
    { id: "wave", npc: "maple", title: "Wave at someone", goal: 1, stat: "wave", pay: 20 },
    { id: "plot", npc: "pip", title: "Claim your own plot", goal: 1, stat: "plot", pay: 40 },
    { id: "build10", npc: "pip", title: "Place 10 blocks on your plot", goal: 10, stat: "placed", pay: 50 },
    { id: "build100", npc: "pip", title: "Build something big: 100 blocks", goal: 100, stat: "placed", pay: 150 },
    { id: "snow1", npc: "biscuit", title: "Hit someone with a snowball", goal: 1, stat: "snowhit", pay: 30 },
    { id: "snow10", npc: "biscuit", title: "Land 10 snowballs", goal: 10, stat: "snowhit", pay: 80 },
    { id: "outfit", npc: "juniper", title: "Try on a new look", goal: 1, stat: "look", pay: 30 },
    { id: "snowman", npc: "maple", title: "Find the hidden snowman", goal: 1, stat: "snowman", pay: 40 },
    { id: "dance", npc: "biscuit", title: "Dance in the plaza", goal: 1, stat: "dance", pay: 20 },
    { id: "autobuild", npc: "pip", title: "Describe a build and let the Forge make it", goal: 1, stat: "autobuild", pay: 40 },
    { id: "fish1", npc: "rowan", title: "Catch a fish at the pond", goal: 1, stat: "fish", pay: 30 },
    { id: "fish10", npc: "rowan", title: "Catch 10 fish", goal: 10, stat: "fish", pay: 90 },
    { id: "fishrare", npc: "rowan", title: "Land a rare fish (or better)", goal: 1, stat: "fishrare", pay: 100 },
    { id: "species", npc: "rowan", title: "Fill 8 pages of the fish journal", goal: 8, stat: "species", pay: 150 },
    { id: "golden", npc: "rowan", title: "Catch the legendary golden koi", goal: 1, stat: "legend", pay: 300 },
    { id: "pet", npc: "juniper", title: "Adopt a pet", goal: 1, stat: "pet", pay: 50 },
    { id: "plant1", npc: "fern", title: "Plant a seed on your plot", goal: 1, stat: "planted", pay: 30 },
    { id: "harvest1", npc: "fern", title: "Harvest your first crop", goal: 1, stat: "harvested", pay: 40 },
    { id: "waterhelp", npc: "fern", title: "Water a neighbor's plant", goal: 1, stat: "waterhelp", pay: 40 },
    { id: "harvest25", npc: "fern", title: "Harvest 25 crops", goal: 25, stat: "harvested", pay: 120 },
    { id: "pumpkin", npc: "fern", title: "Grow a giant pumpkin", goal: 1, stat: "pumpkin", pay: 80 },
    { id: "goldcorn", npc: "fern", title: "Grow golden corn", goal: 1, stat: "goldcorn", pay: 200 }
];
export const DAILY_PAY = 25;
// Where the hidden snowman sits (the browser draws it here; the server checks you were near it)
export const SNOWMAN = [-58, 0, -38];

// ---------- fishing ----------
export const POND = { x: 52, z: 14, r: 7.6 };
export const ROWAN = [41.2, 17.5]; // Captain Rowan buys your catch
export const FISH = [
    { id: "boot", name: "Old boot", icon: "🥾", tier: "junk", price: 1, min: 25, max: 32 },
    { id: "can", name: "Soggy can", icon: "🥫", tier: "junk", price: 1, min: 8, max: 12 },
    { id: "minnow", name: "Minnow", icon: "🐟", tier: "common", price: 4, min: 4, max: 10 },
    { id: "bluegill", name: "Bluegill", icon: "🐠", tier: "common", price: 6, min: 10, max: 24 },
    { id: "perch", name: "Yellow perch", icon: "🐟", tier: "common", price: 7, min: 12, max: 30 },
    { id: "carp", name: "Carp", icon: "🐟", tier: "common", price: 9, min: 25, max: 70 },
    { id: "trout", name: "Rainbow trout", icon: "🐟", tier: "uncommon", price: 16, min: 25, max: 60 },
    { id: "catfish", name: "Catfish", icon: "🐡", tier: "uncommon", price: 20, min: 30, max: 95 },
    { id: "pike", name: "Northern pike", icon: "🐊", tier: "uncommon", price: 24, min: 45, max: 110 },
    { id: "eel", name: "Moon eel", icon: "🐍", tier: "rare", price: 40, min: 50, max: 120, night: true },
    { id: "koi", name: "Koi", icon: "🎏", tier: "rare", price: 45, min: 30, max: 80 },
    { id: "puffer", name: "Pufferfish", icon: "🐡", tier: "rare", price: 38, min: 15, max: 40 },
    { id: "chest", name: "Sunken treasure", icon: "💰", tier: "epic", price: 110, min: 30, max: 45 },
    { id: "sturgeon", name: "Sturgeon", icon: "🦈", tier: "epic", price: 90, min: 100, max: 220 },
    { id: "glowfish", name: "Starlight glowfish", icon: "✨", tier: "epic", price: 120, min: 15, max: 35, night: true },
    { id: "goldkoi", name: "Golden koi", icon: "🌟", tier: "legendary", price: 300, min: 40, max: 90 }
];
const TIER_W = { junk: 7, common: 54, uncommon: 26, rare: 9.5, epic: 3, legendary: 0.6 };
const RANK = { junk: 0, common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 };
export function rollFish(night, rand = Math.random) {
    const pool = FISH.filter(f => !f.night || night), tiers = [...new Set(pool.map(f => f.tier))];
    let roll = rand() * tiers.reduce((n, t) => n + TIER_W[t], 0), tier = tiers[0];
    for (const t of tiers) { roll -= TIER_W[t]; if (roll <= 0) { tier = t; break; } }
    const list = pool.filter(f => f.tier === tier), f = list[Math.floor(rand() * list.length)];
    const k = Math.pow(rand(), 1.7), size = Math.round((f.min + (f.max - f.min) * k) * 10) / 10;
    return { f: f.id, s: size, v: Math.round(f.price * (1 + k * 0.6)) };
}
export const BAG_MAX = 30;

// ---------- gardening: seeds from Fern, three waterings to grow, harvest and sell ----------
export const FERN = [-14.5, 25];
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

// ---------- outfits: free basics, and extras bought with credits ----------
export const SHOP = {
    hat_beanie: 60, hat_cap: 60, hat_party: 80, hat_cowboy: 120, hat_headphones: 150, hat_tophat: 180, hat_crown: 400, hat_halo: 300,
    hair_spiky: 40, hair_long: 40, hair_bun: 40, hair_mohawk: 90,
    shirt_hoodie: 70, shirt_jacket: 90, shirt_stripes: 60,
    pet_duck: 150, pet_bunny: 200, pet_cat: 250, pet_dog: 250, pet_fox: 300, pet_penguin: 350
};
const FREE = new Set(["pet_none", "hat_none", "hair_short", "hair_bald", "shirt_tee", "pants_jeans", "pants_shorts"]);
const PARTS = { hat: ["none", "beanie", "cap", "party", "cowboy", "headphones", "tophat", "crown", "halo"], hair: ["short", "bald", "spiky", "long", "bun", "mohawk"], shirt: ["tee", "hoodie", "jacket", "stripes"], pants: ["jeans", "shorts"], pet: ["none", "duck", "bunny", "cat", "dog", "fox", "penguin"] };
const hex = v => (/^#[0-9a-f]{6}$/i.test(String(v ?? "")) ? String(v).toLowerCase() : null);
export const DEFAULT_LOOK = { skin: "#f2c6a0", hair: "short", hairColor: "#5a3a22", shirt: "tee", shirtColor: "#4da3ff", pants: "jeans", pantsColor: "#3b4a6b", hat: "none", hatColor: "#ff7a3d", pet: "none" };

const keyFor = (kind, v) => `${kind}_${v}`;
/** A look someone sent, with anything they don't own swapped back to what they had. */
export function cleanLook(raw, owned, prev = DEFAULT_LOOK) {
    const out = { ...prev };
    for (const k of ["skin", "hairColor", "shirtColor", "pantsColor", "hatColor"]) { const c = hex(raw?.[k]); if (c) out[k] = c; }
    for (const [kind, list] of Object.entries(PARTS)) {
        const v = String(raw?.[kind] ?? "");
        if (!list.includes(v)) continue;
        const k = keyFor(kind, v);
        if (FREE.has(k) || owned.has(k)) out[kind] = v;
    }
    return out;
}

const fileOf = gid => join(DIR, `town-${String(gid).replace(/[^0-9]/g, "")}.json`);
const plain = s => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();

export const BUILD_COST = 60, BUILD_DAILY = 12, BUILD_GAP_MS = 45_000;

export function attachTown(server, { db, userOf, townInfo, designer = null, giveaways = () => null, log = () => {} }) {
    const towns = new Map(); // guild id -> live town
    const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

    // ----- people (credits, look and owned outfits follow you to every town) -----
    const meta = (k, fallback) => { try { const v = db.getMeta(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
    const credits = uid => Number(db.getMeta(`towncr:${uid}`)) || 0;
    const addCredits = (uid, n) => { const v = credits(uid) + n; db.setMeta(`towncr:${uid}`, String(v)); return v; };
    const owned = uid => new Set(meta(`townown:${uid}`, []));
    const lookOf = uid => ({ ...DEFAULT_LOOK, ...meta(`townlook:${uid}`, {}) });

    async function open(gid) {
        let T = towns.get(gid);
        if (T) return T.ready;
        T = { gid, players: new Map(), plots: {}, owners: {}, people: {}, dirty: false, saving: false, timer: null, saver: null };
        towns.set(gid, T);
        T.ready = (async () => {
            try {
                const d = JSON.parse(await readFile(fileOf(gid), "utf8"));
                if (d?.plots) Object.assign(T, { plots: d.plots, owners: d.owners ?? {}, people: d.people ?? {} });
            } catch { /* a brand new town */ }
            T.timer = setInterval(() => tick(T), TICK_MS);
            T.grower = setInterval(() => grow(T), 4000);
            T.saver = setInterval(() => save(T), SAVE_MS);
            T.crate = crateOf(gid); T.boss = bossOfTown(gid); T.crater = setInterval(() => { syncCrate(T); syncBoss(T); }, 8000);
            return T;
        })();
        return T.ready;
    }
    async function save(T) {
        if (!T.dirty || T.saving) return;
        T.saving = true; T.dirty = false;
        const body = JSON.stringify({ v: 1, plots: T.plots, owners: T.owners, people: T.people });
        try { await mkdir(DIR, { recursive: true }); const f = fileOf(T.gid); await writeFile(f + ".tmp", body); await rename(f + ".tmp", f); }
        catch (e) { T.dirty = true; log("town save", e?.message ?? e); }
        finally { T.saving = false; }
    }
    function close(T) {
        if (T.players.size) return;
        save(T).finally(() => { if (T.players.size) return; clearInterval(T.timer); clearInterval(T.saver); clearInterval(T.grower); clearInterval(T.crater); towns.delete(T.gid); });
    }
    // ----- hidden supply crates: a giveaway prize sitting somewhere in town, first to walk into it wins -----
    const snowTime = id => { try { return Number((BigInt(id) >> 22n) + 1420070400000n); } catch { return null; } };
    function crateOf(gid) {
        try {
            for (const g of db.listGiveaways?.(gid, { limit: 25 }) ?? []) {
                if (g.status !== "active" || db.getMeta(`gwcrate:${g.id}`) !== "town") continue;
                let pos = null; try { pos = JSON.parse(db.getMeta(`gwcratepos:${g.id}`) || "null"); } catch { pos = null; }
                if (!Array.isArray(pos)) {
                    // Somewhere out in the open: not on the plaza, not in the pond.
                    for (let n = 0; n < 20; n++) {
                        const a = Math.random() * Math.PI * 2, r = 24 + Math.random() * 52, x = Math.round(Math.cos(a) * r * 10) / 10, z = Math.round(Math.sin(a) * r * 10) / 10;
                        pos = [x, z];
                        if (Math.hypot(x - POND.x, z - POND.z) > POND.r + 4) break;
                    }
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
                if (!Array.isArray(pos)) {
                    const a = Math.random() * Math.PI * 2, r = 30 + Math.random() * 30;
                    pos = [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)];
                    if (Math.hypot(pos[0] - POND.x, pos[1] - POND.z) < POND.r + 8) pos = [-pos[0], -pos[1]];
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
    function flush() { for (const T of towns.values()) { T.dirty = true; save(T); } }

    const send = (p, m) => { try { if (p.sock.readyState === 1) p.sock.send(JSON.stringify(m)); } catch { /* gone */ } };
    const emit = (T, m, except = null) => { const s = JSON.stringify(m); for (const p of T.players.values()) if (p !== except) { try { if (p.sock.readyState === 1) p.sock.send(s); } catch { /* gone */ } } };
    const card = (T, p) => ({ id: p.id, name: p.name, look: p.look, x: p.x, y: p.y, z: p.z, yaw: p.yaw, plot: plotOf(T, p.id) });

    // ----- quests -----
    function person(T, uid) {
        const P = T.people[uid] ??= { stats: {}, done: {}, daily: null };
        P.stats ??= {}; P.done ??= {};
        return P;
    }
    function progress(T, p, stat, n = 1, set = false) {
        const P = person(T, p.id);
        P.stats[stat] = set ? Math.max(P.stats[stat] ?? 0, n) : (P.stats[stat] ?? 0) + n;
        T.dirty = true;
        for (const q of QUESTS) {
            if (q.stat !== stat || P.done[q.id] || P.stats[stat] < q.goal) continue;
            P.done[q.id] = Date.now();
            const total = addCredits(p.id, q.pay);
            send(p, { t: "quest", id: q.id, title: q.title, pay: q.pay, credits: total });
        }
        send(p, { t: "stats", stats: P.stats });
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
    function plotOf(T, uid) { const s = T.owners[uid]; return s === undefined ? null : s; }
    function claim(T, p) {
        if (plotOf(T, p.id) !== null) return send(p, { t: "toast", text: "You already have a plot. Walk over and start building!" });
        const used = new Set(Object.keys(T.plots).map(Number));
        let slot = 0; while (used.has(slot) && slot < PLOT_COLS * PLOT_ROWS) slot++;
        if (slot >= PLOT_COLS * PLOT_ROWS) return send(p, { t: "toast", text: "Every plot in town is taken. Ask a manager to free one up." });
        T.plots[slot] = { owner: p.id, name: p.name, blocks: [] };
        T.owners[p.id] = slot; T.dirty = true;
        emit(T, { e: "plot", slot, owner: p.id, name: p.name });
        progress(T, p, "plot", 1, true);
    }
    function placeBlock(T, p, x, y, z, b) {
        const slot = plotOf(T, p.id); if (slot === null) return send(p, { t: "toast", text: "Claim a plot from Pip first." });
        const [ox, oz] = plotOrigin(slot), lx = x - ox, lz = z - oz;
        if (![x, y, z, b].every(Number.isInteger) || lx < 0 || lx >= PLOT || lz < 0 || lz >= PLOT || y < 0 || y >= PLOT_H || b < 0 || b >= BLOCK_TYPES) return send(p, { t: "undo", x, y, z });
        const P = T.plots[slot];
        const at = P.blocks.findIndex(k => k[0] === lx && k[1] === y && k[2] === lz);
        if (b !== 0 && P.crops?.[`${lx},${y},${lz}`]) return send(p, { t: "undo", x, y, z });
        if (b === 0) { // remove
            if (at < 0) return;
            P.blocks.splice(at, 1);
            if (P.crops?.[`${lx},${y + 1},${lz}`]) { delete P.crops[`${lx},${y + 1},${lz}`]; emit(T, { e: "crop", k: `${x},${y + 1},${z}`, crop: null }); }
        } else {
            if (at >= 0) P.blocks[at][3] = b;
            else { if (P.blocks.length >= PLOT_MAX_BLOCKS) return send(p, { t: "toast", text: `That's ${PLOT_MAX_BLOCKS} blocks, the most a plot can hold.` }); P.blocks.push([lx, y, lz, b]); progress(T, p, "placed"); }
        }
        T.dirty = true;
        emit(T, { e: "set", x, y, z, b }, p);
    }

    // ----- auto-build: describe it, the Forge builds it -----
    const building = new Map(); // uid -> true while a build is running
    async function autoBuild(T, p, d) {
        const slot = plotOf(T, p.id); if (slot === null) return send(p, { t: "toast", text: "Claim a plot from Pip first." });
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
            let blocks = plan ? rasterize(plan.ops, PLOT, PLOT, PLOT_H, PLOT_MAX_BLOCKS) : [];
            if (blocks.length < 12) { plan = templatePlan(prompt, PLOT, PLOT, PLOT_H); blocks = rasterize(plan.ops, PLOT, PLOT, PLOT_H, PLOT_MAX_BLOCKS); }
            const P = T.plots[slot]; if (!P || P.owner !== p.id) return;
            const total = addCredits(p.id, -BUILD_COST);
            db.setMeta(`townab:${p.id}`, JSON.stringify({ day, n: count + 1, last: Date.now() }));
            const [ox, oz] = plotOrigin(slot), keep = d.mode === "add";
            const old = keep ? [] : P.blocks.map(([x, y, z]) => [ox + x, y, oz + z, 0]);
            if (keep) { const at = new Map(P.blocks.map((k, i) => [k[0] + k[1] * 64 + k[2] * 4096, i])); for (const k of blocks) { const i = at.get(k[0] + k[1] * 64 + k[2] * 4096); if (i !== undefined) P.blocks[i] = k; else if (P.blocks.length < PLOT_MAX_BLOCKS) P.blocks.push(k); } }
            else P.blocks = blocks.map(k => [...k]);
            if (P.crops) {
                const solid = new Set(P.blocks.map(k => `${k[0]},${k[1]},${k[2]}`));
                for (const key of Object.keys(P.crops)) { const [cx, cy, cz] = key.split(",").map(Number); if (solid.has(key) || (cy > 0 && !solid.has(`${cx},${cy - 1},${cz}`))) { delete P.crops[key]; emit(T, { e: "crop", k: `${ox + cx},${cy},${oz + cz}`, crop: null }); } }
            }
            T.dirty = true;
            const order = buildOrder(blocks, PLOT, PLOT).map(([x, y, z, b]) => [ox + x, y, oz + z, b]);
            const size = blocks.reduce((m, [x, y, z]) => [Math.max(m[0], x + 1), Math.max(m[1], y + 1), Math.max(m[2], z + 1)], [0, 0, 0]);
            send(p, { t: "built", credits: total, left: BUILD_DAILY - count - 1 });
            emit(T, { e: "buildplan", slot, id: p.id, name: plan.name, description: plan.description, count: order.length, size, clear: old });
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
    const nearPond = p => { const d = Math.hypot(p.x - POND.x, p.z - POND.z); return d < POND.r + 3.2 && p.y < 2; };
    function fishView(T, uid) { const P = person(T, uid); return { bag: P.bag ?? [], journal: P.fish ?? {} }; }
    function stopCast(T, p, quiet = false) { clearTimeout(p.castTimer); p.castTimer = null; if (p.cast && !quiet) emit(T, { e: "uncast", id: p.id }); p.cast = null; }
    function cast(T, p, d) {
        if (!nearPond(p)) return send(p, { t: "toast", text: "Walk up to the pond (or out on the dock) to fish." });
        const P = person(T, p.id); P.bag ??= [];
        if (P.bag.length >= BAG_MAX) return send(p, { t: "toast", text: "Your bucket is full. Sell your catch to Captain Rowan by the dock." });
        const bx = Number(d.x), bz = Number(d.z);
        if (!Number.isFinite(bx) || !Number.isFinite(bz) || Math.hypot(bx - POND.x, bz - POND.z) > POND.r - 0.5 || Math.hypot(bx - p.x, bz - p.z) > 10) return send(p, { t: "toast", text: "Aim at the water." });
        stopCast(T, p, true);
        const id = Math.random().toString(36).slice(2, 8);
        p.cast = { id, bx, bz, night: Boolean(d.night), biteAt: 0 };
        emit(T, { e: "cast", id: p.id, x: bx, z: bz }, p);
        p.castTimer = setTimeout(() => {
            if (p.cast?.id !== id) return;
            p.cast.biteAt = Date.now(); send(p, { t: "bite", c: id }); emit(T, { e: "bite", id: p.id }, p);
            p.castTimer = setTimeout(() => { if (p.cast?.id === id) { stopCast(T, p); send(p, { t: "miss", text: "It got away. Click as soon as the bobber dips!" }); } }, 1500);
        }, 2600 + Math.random() * 6500);
        send(p, { t: "cast", c: id });
    }
    function reel(T, p) {
        const c = p.cast; if (!c) return;
        if (!c.biteAt) { stopCast(T, p); return send(p, { t: "miss", text: "Too soon! Wait for the bobber to dip, then click." }); }
        if (Date.now() - c.biteAt > 1700) { stopCast(T, p); return send(p, { t: "miss", text: "Too slow, it got away." }); }
        stopCast(T, p, true);
        const P = person(T, p.id), got = rollFish(c.night), fish = FISH.find(f => f.id === got.f);
        P.bag ??= []; P.fish ??= {};
        const page = P.fish[got.f] ??= { n: 0, best: 0 }, isNew = page.n === 0, record = got.s > page.best;
        page.n++; if (record) page.best = got.s;
        P.bag.push(got); T.dirty = true;
        send(p, { t: "catch", fish: got, isNew, record: record && !isNew, bag: P.bag.length });
        emit(T, { e: "caught", id: p.id, name: p.name, f: got.f, s: got.s }, null);
        if (fish.tier !== "junk") progress(T, p, "fish", 1);
        if (RANK[fish.tier] >= 3) progress(T, p, "fishrare", 1);
        if (fish.tier === "legendary") progress(T, p, "legend", 1);
        progress(T, p, "species", Object.keys(P.fish).filter(k => FISH.find(f => f.id === k)?.tier !== "junk").length, true);
    }
    function sell(T, p) {
        if (Math.hypot(p.x - ROWAN[0], p.z - ROWAN[1]) > 7) return send(p, { t: "toast", text: "Captain Rowan is by the dock." });
        const P = person(T, p.id), bag = P.bag ?? [];
        if (!bag.length) return send(p, { t: "toast", text: "Your bucket is empty. Go catch something!" });
        const total = bag.reduce((n, b) => n + (b.v || 0), 0), count = bag.length;
        P.bag = []; T.dirty = true;
        send(p, { t: "sold", total, count, credits: addCredits(p.id, total) });
    }

    // ----- gardening -----
    const cropAt = (T, x, y, z) => {
        for (const [slot, P] of Object.entries(T.plots)) {
            const [ox, oz] = plotOrigin(Number(slot)), lx = x - ox, lz = z - oz;
            if (lx >= 0 && lx < PLOT && lz >= 0 && lz < PLOT) { const key = `${lx},${y},${lz}`; return { slot: Number(slot), P, key, crop: P.crops?.[key] ?? null }; }
        }
        return null;
    };
    const near = (p, x, y, z) => Math.hypot(p.x - x - 0.5, p.z - z - 0.5) < 7 && Math.abs(p.y - y) < 6;
    const cropView = c => ({ c: c.c, st: c.st, w: c.w });
    function plant(T, p, d) {
        const x = Math.floor(d.x), y = Math.floor(d.y), z = Math.floor(d.z), C = CROPS.find(c => c.id === d.c);
        if (!C || ![x, y, z].every(Number.isFinite)) return;
        const slot = plotOf(T, p.id); if (slot === null) return send(p, { t: "toast", text: "Claim a plot from Pip first, then plant on it." });
        const [ox, oz] = plotOrigin(slot), lx = x - ox, lz = z - oz, P = T.plots[slot];
        if (lx < 0 || lx >= PLOT || lz < 0 || lz >= PLOT || y < 0 || y >= PLOT_H - 1) return send(p, { t: "toast", text: "You can only plant on your own plot." });
        if (!near(p, x, y, z)) return send(p, { t: "toast", text: "Get a little closer to plant there." });
        P.crops ??= {};
        const key = `${lx},${y},${lz}`, solid = k => P.blocks.find(b => b[0] === k[0] && b[1] === k[1] && b[2] === k[2]);
        if (P.crops[key] || solid([lx, y, lz])) return send(p, { t: "toast", text: "Something's already there." });
        const under = y === 0 ? null : solid([lx, y - 1, lz]);
        if (y > 0 && (!under || !SOIL.has(under[3]))) return send(p, { t: "toast", text: "Seeds need soil: plant on the lawn, or on grass or dirt blocks." });
        if (Object.keys(P.crops).length >= CROPS_MAX) return send(p, { t: "toast", text: `That's ${CROPS_MAX} plants, a full garden.` });
        if (credits(p.id) < C.seed) return send(p, { t: "toast", text: `${C.name} seeds cost ${C.seed} credits.` });
        const total = addCredits(p.id, -C.seed);
        P.crops[key] = { c: C.id, st: 0, w: Date.now() }; T.dirty = true;
        send(p, { t: "planted", credits: total });
        emit(T, { e: "crop", k: `${x},${y},${z}`, crop: cropView(P.crops[key]) });
        progress(T, p, "planted", 1);
    }
    function water(T, p, d) {
        const x = Math.floor(d.x), y = Math.floor(d.y), z = Math.floor(d.z), at = cropAt(T, x, y, z);
        if (!at?.crop || !near(p, x, y, z)) return;
        const c = at.crop; if (c.st >= 3 || c.w) return;
        c.w = Date.now(); T.dirty = true;
        emit(T, { e: "crop", k: `${x},${y},${z}`, crop: cropView(c), by: p.id });
        if (at.P.owner !== p.id) progress(T, p, "waterhelp", 1);
    }
    function harvest(T, p, d) {
        const x = Math.floor(d.x), y = Math.floor(d.y), z = Math.floor(d.z), at = cropAt(T, x, y, z);
        if (!at?.crop || !near(p, x, y, z)) return;
        if (at.P.owner !== p.id) return send(p, { t: "toast", text: "That's a neighbor's plant. You can water it, but only they can pick it." });
        if (at.crop.st < 3) return;
        const Pp = person(T, p.id); Pp.basket ??= {};
        const count = Object.values(Pp.basket).reduce((n, v) => n + v, 0);
        if (count >= BASKET_MAX) return send(p, { t: "toast", text: "Your basket is full. Sell to Farmer Fern at the seed stand." });
        const c = at.crop.c; delete at.P.crops[at.key]; T.dirty = true;
        Pp.basket[c] = (Pp.basket[c] ?? 0) + 1;
        emit(T, { e: "crop", k: `${x},${y},${z}`, crop: null, picked: p.id });
        send(p, { t: "harvested", c, basket: Pp.basket });
        progress(T, p, "harvested", 1);
        if (c === "pumpkin" || c === "goldcorn") progress(T, p, c, 1);
    }
    function sellCrops(T, p) {
        if (Math.hypot(p.x - FERN[0], p.z - FERN[1]) > 7) return send(p, { t: "toast", text: "Farmer Fern is at the seed stand by the plots." });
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
            const [ox, oz] = plotOrigin(Number(slot));
            for (const [key, c] of Object.entries(P.crops)) if (ripen(c, now)) { T.dirty = true; const [lx, y, lz] = key.split(",").map(Number); emit(T, { e: "crop", k: `${ox + lx},${y},${oz + lz}`, crop: cropView(c) }); }
        }
    }

    // ----- the live room -----
    function tick(T) {
        if (!T.players.size) return;
        const now = Date.now();
        for (const p of T.players.values()) if (now - p.seen > 30_000) { try { p.sock.close(4001, "idle"); } catch { /* fine */ } }
        emit(T, { t: "s", p: [...T.players.values()].map(p => [p.id, Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round(p.z * 100) / 100, Math.round(p.yaw * 100) / 100, p.anim]) });
    }

    server.on("upgrade", async (req, socket, head) => {
        let url; try { url = new URL(req.url, "http://x"); } catch { return; }
        if (url.pathname !== "/town/live") return;
        const gid = String(url.searchParams.get("g") ?? "");
        const user = (() => { try { return userOf(req, gid); } catch { return null; } })();
        if (!user || !/^\d{5,25}$/.test(gid)) { socket.write("HTTP/1.1 403 Forbidden\r\n\r\n"); socket.destroy(); return; }
        const T = await open(gid);
        wss.handleUpgrade(req, socket, head, ws => {
            const old = T.players.get(user.id);
            if (old) { try { old.sock.close(4000, "joined again"); } catch { /* fine */ } }
            const P = person(T, user.id), keep = P.pos;
            const p = { id: user.id, name: plain(user.name).slice(0, NAME_MAX) || "Visitor", sock: ws, seen: Date.now(), x: keep?.[0] ?? (Math.random() - 0.5) * 6, y: keep?.[1] ?? 0, z: keep?.[2] ?? 6 + Math.random() * 3, yaw: Math.PI, anim: 0, look: lookOf(user.id), lastChat: 0, lastSnow: 0, lastIn: 0 };
            T.players.set(user.id, p);
            const info = townInfo(gid) ?? {};
            send(p, { t: "hello", you: p.id, town: { name: info.name ?? "Hometown", icon: info.icon ?? null }, me: card(T, p), roster: [...T.players.values()].filter(o => o !== p).map(o => card(T, o)),
                plots: Object.entries(T.plots).map(([slot, v]) => { if (v.crops) for (const c of Object.values(v.crops)) ripen(c); return { slot: Number(slot), owner: v.owner, name: v.name, blocks: v.blocks, crops: v.crops ?? {} }; }), myPlot: plotOf(T, p.id),
                crate: T.crate, boss: T.boss, quests: questView(T, p.id), credits: credits(p.id), build: { cost: BUILD_COST, daily: BUILD_DAILY }, fishing: { ...fishView(T, p.id), list: FISH, bagMax: BAG_MAX }, pond: POND, rowan: ROWAN, fern: FERN, garden: { list: CROPS, basket: person(T, p.id).basket ?? {}, basketMax: BASKET_MAX, now: Date.now() }, owned: [...owned(p.id)], shop: SHOP, questList: QUESTS, snowman: SNOWMAN,
                plotSize: PLOT, plotGap: PLOT_GAP, plotCols: PLOT_COLS, plotRows: PLOT_ROWS, plotsZ0: PLOTS_Z0, plotH: PLOT_H });
            emit(T, { e: "join", ...card(T, p) }, p);
            daily(T, p);

            ws.on("message", raw => {
                let d; try { d = JSON.parse(raw); } catch { return; }
                const now = Date.now(); p.seen = now;
                if (d.t === "ping") return send(p, { t: "pong", c: d.c });
                if (d.t === "in") {
                    const x = Number(d.x), y = Number(d.y), z = Number(d.z);
                    if (![x, y, z].every(Number.isFinite)) return;
                    const span = Math.max(0.05, (now - (p.lastIn || now - 100)) / 1000);
                    if (p.lastIn && Math.hypot(x - p.x, z - p.z) > 14 * span + 1.5) return send(p, { t: "fix", x: p.x, y: p.y, z: p.z });
                    p.x = Math.max(-120, Math.min(120, x)); p.y = Math.max(-5, Math.min(40, y)); p.z = Math.max(-120, Math.min(160, z));
                    p.yaw = Number(d.yaw) || 0; p.anim = Math.max(0, Math.min(9, Math.floor(Number(d.a) || 0))); p.lastIn = now;
                    if (Math.hypot(p.x - SNOWMAN[0], p.z - SNOWMAN[2]) < 4) { const PP = person(T, p.id); if (!PP.stats.snowman) progress(T, p, "snowman", 1, true); }
                    return;
                }
                if (d.t === "chat") {
                    const text = plain(d.text).slice(0, CHAT_MAX); if (!text || now - p.lastChat < 900) return;
                    p.lastChat = now; emit(T, { e: "chat", id: p.id, name: p.name, text }); progress(T, p, "chat"); return;
                }
                if (d.t === "emote") {
                    const k = ["wave", "dance", "cheer", "sit", "clap"].indexOf(String(d.k)); if (k < 0) return;
                    emit(T, { e: "emote", id: p.id, k: String(d.k) });
                    if (d.k === "wave" && [...T.players.values()].some(o => o !== p && Math.hypot(o.x - p.x, o.z - p.z) < 14)) progress(T, p, "wave");
                    if (d.k === "dance" && Math.hypot(p.x, p.z) < 16) progress(T, p, "dance");
                    return;
                }
                if (d.t === "snow") { // a snowball thrown: everyone sees it fly
                    if (now - p.lastSnow < 350) return; p.lastSnow = now;
                    const v = [Number(d.vx), Number(d.vy), Number(d.vz)]; if (!v.every(Number.isFinite) || Math.hypot(...v) > 30) return;
                    emit(T, { e: "snow", id: p.id, x: p.x, y: p.y + 1.4, z: p.z, vx: v[0], vy: v[1], vz: v[2] }, p); return;
                }
                if (d.t === "hit") { // the thrower's browser saw it land on someone
                    const o = T.players.get(String(d.id)); if (!o || o === p || Math.hypot(o.x - p.x, o.z - p.z) > 40) return;
                    emit(T, { e: "splat", id: o.id, by: p.id }); progress(T, p, "snowhit"); return;
                }
                if (d.t === "place") return placeBlock(T, p, Math.floor(d.x), Math.floor(d.y), Math.floor(d.z), Math.floor(d.b));
                if (d.t === "claim") return claim(T, p);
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
                person(T, p.id).pos = [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.z * 10) / 10]; T.dirty = true;
                T.players.delete(p.id);
                emit(T, { e: "leave", id: p.id });
                close(T);
            });
        });
    });

    return { flush, online: gid => towns.get(String(gid))?.players.size ?? 0 };
}
