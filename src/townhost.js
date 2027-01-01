// Runs the islands outside the bot, so a crowd on one can't slow down or bring down the bot, the site or another island.
// The Global island has a process to itself. Servers' own islands get theirs, with a limit on memory, and it closes when everybody has gone.
import { fork } from "node:child_process";
import { GLOBAL } from "./townstaff.js";

/** heap: megabytes of its own data before it has to stop. rss: megabytes all in before it gets restarted. idle: how long an empty one hangs about. The Global one's always up, so nobody waits for it. */
export const LIMITS = { global: { heap: 450, rss: 750, idle: Infinity }, server: { heap: 260, rss: 450, idle: 3 * 60_000 }, servers: 2, quiet: 25_000, warm: true };

export function hostTowns(server, { local, start, limits = {}, userOf, townInfo, songOf, videoOf, giveaways, designer, dm, onFeat, ads, bugAct = null, log = () => {} }) {
    const L = { ...LIMITS, ...limits, global: { ...LIMITS.global, ...limits.global }, server: { ...LIMITS.server, ...limits.server } };
    const hosts = new Set(), home = new Map(), lives = new Map(), asked = new Map(), calls = new Map(); let n = 0, callId = 0, closing = false;
    const does = { dm: (id, m) => dm?.(id, m), design: q => designer?.(q), bug: (...a) => { if (!bugAct) throw new Error("That isn't working right now."); return bugAct(...a); }, enter: (...a) => { const g = giveaways?.(); if (!g) throw new Error("Giveaways aren't running right now."); return g.enter(...a); } };

    function open(global) {
        const lim = global ? L.global : L.server, env = Object.fromEntries(["PATH", "HOME", "NODE_ENV", "TZ", "LANG"].filter(k => process.env[k]).map(k => [k, process.env[k]])); env.DATABASE_PATH = start.db;
        const child = fork(new URL("./townchild.js", import.meta.url), [], { execArgv: ["--disable-warning=ExperimentalWarning", `--max-old-space-size=${lim.heap}`], env, stdio: ["ignore", "inherit", "inherit", "ipc"] });
        const H = { id: ++n, global, lim, child, who: {}, rss: 0, lag: 0, beat: Date.now() + 30_000, empty: Date.now(), up: false }; hosts.add(H); const name = `${global ? "Global island" : "server islands"} #${H.id}`;
        const gone = why => { if (!hosts.delete(H)) return; for (const [g, h] of home) if (h === H) home.delete(g); if (!closing && !H.bye) log(`[islands] ${name} stopped: ${why}`); H.end?.(); };
        child.on("error", e => { gone(e.message); child.kill("SIGKILL"); }); child.on("exit", (code, sig) => gone(sig ?? `code ${code}`));
        child.on("message", m => {
            if (m.t === "beat") { H.beat = Date.now(); H.rss = m.rss; H.lag = m.lag; if (m.who) { H.who = m.who; if (Object.values(m.who).some(q => q.length)) H.empty = null; else H.empty ??= Date.now(); } return; }
            if (m.t === "ready") { H.up = true; H.beat = Date.now(); return; } if (m.t === "log") return log(m.text); if (m.t === "feat") return onFeat?.(...m.a);
            if (m.t === "closed") { if (home.get(m.gid) === H && !(H.coming?.get(m.gid) > Date.now())) home.delete(m.gid); return; }
            if (m.t === "bus") { for (const o of hosts) if (o !== H) tell(o, m); return; }
            if (m.t === "now") return tell(H, { t: "now", L: m.ids.map(id => { let s = null, v = null; try { s = songOf?.(id) ?? null; v = videoOf?.(id) ?? null; } catch { /* nothing playing */ } return [id, s, v]; }) });
            if (m.t === "live") { for (const [id, v] of m.L) lives.set(id, { v, at: Date.now() }); if (lives.size > 3000) lives.clear(); return; }
            if (m.t === "said") { const f = calls.get(m.id); calls.delete(m.id); return f?.(m.v); }
            if (m.t === "ads") { if (["play", "count", "sweep", "reload"].includes(m.f)) try { ads?.[m.f]?.(...m.a); if (m.f === "reload") for (const o of hosts) if (o !== H) tell(o, { t: "adfresh" }); } catch (e) { log(`[islands] ads: ${e?.message ?? e}`); } return; }
            if (m.t === "ask") return void Promise.resolve().then(() => does[m.what](...m.args)).then(value => tell(H, { t: "answer", id: m.id, value: value === undefined ? null : JSON.parse(JSON.stringify(value)) }), e => tell(H, { t: "answer", id: m.id, error: String(e?.message ?? e).slice(0, 500) }));
        });
        tell(H, { t: "start", o: { ...start, designer: Boolean(designer) } }); log(`[islands] ${name} started`); return H;
    }
    const tell = (H, m, socket) => { try { if (H.child.connected) { H.child.send(m, socket, e => { if (e) socket?.destroy(); }); return true; } } catch (e) { log("[islands]", e?.message ?? e); } socket?.destroy(); return false; };
    const count = H => Object.values(H.who).reduce((s, q) => s + q.length, 0);
    /** Which process an island lives in. It stays there for as long as it's open. */
    function hostOf(gid) {
        const had = home.get(gid); if (had && hosts.has(had) && !had.bye) return had; const global = gid === GLOBAL, mine = [...hosts].filter(h => h.global === global && !h.bye);
        const spare = mine.find(h => global || !Object.values(h.who).some(q => q.length) && ![...home.values()].includes(h)), H = spare ?? (mine.length < (global ? 1 : L.servers) ? open(global) : mine.sort((a, b) => count(a) - count(b) || a.rss - b.rss)[0]); home.set(gid, H); return H;
    }
    function shut(H) { if (H.bye) return; H.bye = true; for (const [g, h] of home) if (h === H) home.delete(g); tell(H, { t: "stop" }); setTimeout(() => { if (hosts.has(H)) H.child.kill("SIGKILL"); }, 5000).unref?.(); }
    server.on("upgrade", (req, socket, head) => {
        let url; try { url = new URL(req.url, "http://x"); } catch { return; } if (url.pathname !== "/town/live") return; const gid = String(url.searchParams.get("g") ?? ""), user = (() => { try { return userOf(req, gid); } catch { return null; } })();
        if (closing || !user || !/^\d{5,25}$/.test(gid)) { socket.write("HTTP/1.1 403 Forbidden\r\n\r\n"); socket.destroy(); return; }
        const H = hostOf(gid); (H.coming ??= new Map()).set(gid, Date.now() + 15_000); H.empty = null; const { cookie: _c, authorization: _a, ...headers } = req.headers; // nobody's sign-in goes any further than this
        tell(H, { t: "up", url: "/town/live", headers, head: head?.length ? head.toString("base64") : "", user, gid, info: townInfo(gid) }, socket);
    });
    if (L.warm) hostOf(GLOBAL);
    const clock = setInterval(() => {
        const now = Date.now(); if (L.warm && !closing && ![...hosts].some(H => H.global)) hostOf(GLOBAL); for (const H of [...hosts]) {
            if (H.bye) continue; const name = H.global ? "Global island" : "server islands";
            if (now - H.beat > L.quiet) { log(`[islands] ${name} #${H.id} stopped answering, starting it over`); H.child.kill("SIGKILL"); continue; }
            if (H.rss > H.lim.rss) { log(`[islands] ${name} #${H.id} is using ${H.rss} MB, starting it over`); shut(H); continue; }
            for (const [g, at] of H.coming ?? []) if (at < now) H.coming.delete(g);
            if (count(H) || H.coming?.size) H.empty = null; else if (now - (H.empty ??= now) > H.lim.idle) shut(H);
        }
        const by = new Map(); for (const [id, at] of asked) { if (now - at > 60_000) { asked.delete(id); lives.delete(id); continue; } const H = where(id); if (H) (by.get(H) ?? by.set(H, []).get(H)).push(id); else lives.delete(id); } for (const [H, ids] of by) tell(H, { t: "live", ids });
    }, 1500); clock.unref?.();
    ads?.onPlay?.(x => { for (const H of hosts) tell(H, { t: "adplay", x }); });
    const where = id => { for (const H of hosts) for (const q of Object.values(H.who)) if (q.includes(id)) return H; return null; }, online = gid => home.get(String(gid))?.who[gid]?.length ?? 0;
    const get = (H, t, k) => new Promise(ok => { const id = ++callId, end = setTimeout(() => { calls.delete(id); ok(null); }, 9000); calls.set(id, v => { clearTimeout(end); ok(v); }); if (!tell(H, { t, id, k })) { clearTimeout(end); calls.delete(id); ok(null); } });
    return {
        online, cardOf: local.cardOf, lookOf: local.lookOf, coinOut: () => { const c = local.coinOut(); return c ? { ...c, online: online(c.island) } : null; },
        /** What somebody's up to in there right now. The first time anybody asks, the answer's still on its way. */
        liveFor: uid => { const id = String(uid); if (!where(id)) return null; if (!asked.has(id)) tell(where(id), { t: "live", ids: [id] }); asked.set(id, Date.now()); return lives.get(id)?.v ?? null; },
        board: async gid => (online(gid) ? await get(home.get(String(gid)), "board", String(gid)) : null) ?? local.board(gid),
        linkPic: async k => { for (const H of hosts) { const q = await get(H, "pic", k); if (q) return { ...q, buf: Buffer.from(q.b64, "base64") }; } return local.linkPic(k); },
        bugged: q => { for (const H of hosts) tell(H, { t: "bus", what: "bug", data: q }); },
        claimed: q => { for (const H of hosts) tell(H, { t: "claimed", q }); },
        hosts: () => [...hosts].map(H => ({ id: H.id, global: H.global, up: H.up, players: count(H), islands: Object.keys(H.who).length, rss: H.rss, lag: H.lag })),
        /** Everything gets saved, then they all stop. */
        async stop() { closing = true; clearInterval(clock); await Promise.race([Promise.all([...hosts].map(H => new Promise(ok => { H.end = ok; tell(H, { t: "stop" }); }))), new Promise(ok => setTimeout(ok, 3500))]); for (const H of hosts) H.child.kill("SIGKILL"); }
    };
}
