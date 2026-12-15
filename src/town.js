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
    { id: "autobuild", npc: "pip", title: "Describe a build and let the Forge make it", goal: 1, stat: "autobuild", pay: 40 }
];
export const DAILY_PAY = 25;
// Where the hidden snowman sits (the browser draws it here; the server checks you were near it)
export const SNOWMAN = [-58, 0, -38];

// ---------- outfits: free basics, and extras bought with credits ----------
export const SHOP = {
    hat_beanie: 60, hat_cap: 60, hat_party: 80, hat_cowboy: 120, hat_headphones: 150, hat_tophat: 180, hat_crown: 400, hat_halo: 300,
    hair_spiky: 40, hair_long: 40, hair_bun: 40, hair_mohawk: 90,
    shirt_hoodie: 70, shirt_jacket: 90, shirt_stripes: 60
};
const FREE = new Set(["hat_none", "hair_short", "hair_bald", "shirt_tee", "pants_jeans", "pants_shorts"]);
const PARTS = { hat: ["none", "beanie", "cap", "party", "cowboy", "headphones", "tophat", "crown", "halo"], hair: ["short", "bald", "spiky", "long", "bun", "mohawk"], shirt: ["tee", "hoodie", "jacket", "stripes"], pants: ["jeans", "shorts"] };
const hex = v => (/^#[0-9a-f]{6}$/i.test(String(v ?? "")) ? String(v).toLowerCase() : null);
export const DEFAULT_LOOK = { skin: "#f2c6a0", hair: "short", hairColor: "#5a3a22", shirt: "tee", shirtColor: "#4da3ff", pants: "jeans", pantsColor: "#3b4a6b", hat: "none", hatColor: "#ff7a3d" };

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

export function attachTown(server, { db, userOf, townInfo, designer = null, log = () => {} }) {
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
            T.saver = setInterval(() => save(T), SAVE_MS);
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
        save(T).finally(() => { if (T.players.size) return; clearInterval(T.timer); clearInterval(T.saver); towns.delete(T.gid); });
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
        if (b === 0) { // remove
            if (at < 0) return;
            P.blocks.splice(at, 1);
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
                plots: Object.entries(T.plots).map(([slot, v]) => ({ slot: Number(slot), owner: v.owner, name: v.name, blocks: v.blocks })), myPlot: plotOf(T, p.id),
                quests: questView(T, p.id), credits: credits(p.id), build: { cost: BUILD_COST, daily: BUILD_DAILY }, owned: [...owned(p.id)], shop: SHOP, questList: QUESTS, snowman: SNOWMAN,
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
                if (d.t === "look") {
                    const before = JSON.stringify(p.look);
                    p.look = cleanLook(d.look, owned(p.id), p.look); db.setMeta(`townlook:${p.id}`, JSON.stringify(p.look));
                    emit(T, { e: "look", id: p.id, look: p.look });
                    if (JSON.stringify(p.look) !== before) progress(T, p, "look", 1, true);
                    return;
                }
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
