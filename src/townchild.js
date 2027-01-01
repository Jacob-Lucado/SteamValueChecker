// One process full of islands. The bot starts these, hands them players' connections, and shuts them down when they're empty.
// If an island goes wrong or uses too much memory, this stops and comes back, and nothing else notices.
import { monitorEventLoopDelay } from "node:perf_hooks";
import { connect, heard } from "./townbus.js";

const tell = m => { try { if (process.connected) process.send(m, () => {}); } catch { /* the bot's gone, and we go too */ } };
const calls = new Map(); let callId = 0;
/** Asks the bot to do something and waits for the answer. */
const ask = (what, args, ms = 60_000) => new Promise((ok, no) => { const id = ++callId, t = setTimeout(() => { calls.delete(id); no(new Error("That took too long.")); }, ms); t.unref(); calls.set(id, r => { clearTimeout(t); r.error ? no(new Error(r.error)) : ok(r.value); }); tell({ t: "ask", id, what, args }); });
const log = (...a) => tell({ t: "log", text: a.map(x => (typeof x === "string" ? x : x?.stack ?? JSON.stringify(x))).join(" ").slice(0, 2000) });

let town = null, stopping = false; const info = new Map(), songs = new Map(), videos = new Map();
const waiting = [];

async function start(o) {
    const [{ openDb }, { attachTown }, { makeAds }, { createPrizes }, { createVault }, { createShortLinks }, { isSupporter }, { STATIONS }] = await Promise.all([import("./db.js"), import("./town.js"), import("./ads.js"), import("./townprize.js"), import("./vault.js"), import("./dashboard/shortlinks.js"), import("./supporters.js"), import("./stations.js")]);
    connect((what, data) => tell({ t: "bus", what, data }));
    const db = openDb(o.db), hooks = []; let now_ = makeAds({ db }); setInterval(() => { try { now_ = makeAds({ db }); } catch { /* the old ones do */ } }, 60_000).unref();
    const CHANGES = new Set(["save", "remove", "setRules", "restore", "turn"]), ASKS = new Set(["count", "sweep"]); /* the ads belong to the main process: changes go in the database and it reads them again, and playing one is its job */
    const ads = new Proxy({}, { get: (_, k) => (k === "onPlay" ? f => hooks.push(f) : k === "play" ? (id, how) => (now_.find(id) ?? (now_ = makeAds({ db })).find(id) ? (tell({ t: "ads", f: "play", a: [id, how] }), true) : false) : ASKS.has(k) ? (...a) => { tell({ t: "ads", f: k, a }); } : CHANGES.has(k) ? (...a) => { now_ = makeAds({ db }); const r = now_[k](...a); tell({ t: "ads", f: "reload", a: [] }); return r; } : (...a) => now_[k](...a)) }), dm = (id, m) => ask("dm", [id, m]);
    const links = createShortLinks({ db, session: () => null, send: () => {}, origin: o.origin, shortUrl: o.shortUrl, limiter: { hit: () => ({ ok: true }) }, clientIp: () => "", ownerId: o.ownerId });
    town = attachTown(null, {
        hosted: true, bugAct: (...a) => ask("bug", a, 20_000), photoDir: o.photoDir ?? null, db, ads, dm, log, ownerId: o.ownerId, townInfo: id => info.get(id) ?? null, stations: STATIONS.filter(q => q.url.startsWith("https://")),
        shorten: u => links.shorten(u, { expires: Date.now() + 90 * 86_400_000 }), prizes: createPrizes({ db, vault: o.secret ? createVault(o.secret) : null, dm, publicUrl: o.publicUrl, log }),
        isSupporter: id => isSupporter(db, id), noAds: id => ads.rules().supporters && isSupporter(db, id) && id !== o.ownerId, songOf: id => songs.get(id) ?? null, videoOf: id => videos.get(id) ?? null,
        onFeat: (...a) => tell({ t: "feat", a }), designer: o.designer ? prompt => ask("design", [prompt], 50_000) : null, giveaways: () => ({ enter: (...a) => ask("enter", a) }), onEmpty: gid => tell({ t: "closed", gid })
    });
    process.on("adfresh", () => { now_ = makeAds({ db }); }); process.on("adplay", x => { for (const f of hooks) f(x); });
    const lag = monitorEventLoopDelay({ resolution: 50 }); lag.enable(); let last = "";
    const count = () => Object.fromEntries([...town.towns].map(([g, T]) => [g, [...T.players.keys()]]));
    setInterval(() => { const who = count(), s = JSON.stringify(who); tell({ t: "beat", rss: Math.round(process.memoryUsage().rss / 1048576), lag: Math.round(lag.percentile(99) / 1e6), ...(s === last ? {} : { who }) }); last = s; }, 1000);
    setInterval(() => lag.reset(), 30_000).unref();
    setInterval(() => { const ids = Object.values(count()).flat(); if (ids.length) tell({ t: "now", ids }); }, 5000).unref();
    tell({ t: "ready" }); for (const [m, s] of waiting.splice(0)) up(m, s);
}
function up(m, socket) {
    if (!socket) return; if (!town) return void waiting.push([m, socket]); if (m.info) info.set(m.gid, m.info); socket.on("error", () => {});
    town.enter({ method: "GET", url: m.url, headers: m.headers, socket }, socket, Buffer.from(m.head ?? "", "base64"), m.user, m.gid).catch(e => { log("island door", e); socket.destroy(); });
}
async function stop() { if (stopping) return; stopping = true; setTimeout(() => process.exit(0), 4000).unref(); try { await town?.flush(); } catch { /* it tried */ } process.exit(0); }

process.on("message", (m, socket) => {
    if (m.t === "start") return void start(m.o).catch(e => { console.error("[islands] could not start", e?.stack ?? e); process.exit(1); });
    if (m.t === "up") return up(m, socket);
    if (m.t === "answer") { const f = calls.get(m.id); calls.delete(m.id); return f?.(m); }
    if (m.t === "bus") return heard(m.what, m.data);
    if (m.t === "adfresh") return void process.emit("adfresh");
    if (m.t === "adplay") return void process.emit("adplay", m.x);
    if (m.t === "now") { for (const [id, s, v] of m.L) { s ? songs.set(id, s) : songs.delete(id); v ? videos.set(id, v) : videos.delete(id); } return; }
    if (m.t === "claimed") return town?.claimed(m.q);
    if (m.t === "live") return void tell({ t: "live", L: m.ids.map(id => [id, town?.liveFor(id) ?? null]) });
    if (m.t === "board" || m.t === "pic") return void Promise.resolve(m.t === "board" ? town?.board(m.k) : town?.linkPic(m.k).then(q => (q?.buf ? { ...q, buf: undefined, b64: Buffer.from(q.buf).toString("base64") } : q))).then(v => tell({ t: "said", id: m.id, v: v ?? null }), () => tell({ t: "said", id: m.id, v: null }));
    if (m.t === "stop") return void stop();
});
process.on("disconnect", stop); process.on("SIGTERM", stop); process.on("SIGINT", () => { /* the bot tells us when */ });
process.on("unhandledRejection", e => log("[islands] unhandled", e));
process.on("uncaughtException", e => { console.error("[islands] crash", e?.stack ?? e); void stop(); });
