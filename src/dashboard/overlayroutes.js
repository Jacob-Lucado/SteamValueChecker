// The Overlay studio: each person's OBS overlays (goal bars, alerts, polls, deals and so on), their private links, and the page OBS asks
// for numbers every few seconds. server.js passes in what it already has and merges these routes into its table.
import { HttpError } from "./http.js";
import { nextSeq, currentSeq, hasNamedFeed, overlayEventsFor } from "../ovfeed.js";
import { overlayData, focusPhase, OVERLAY_KINDS, OVERLAY_FONTS, MAX_SUPPORTER_OVERLAYS, SCENE_KINDS } from "../overlays.js";
import { pollEmbed, pollButtons } from "../gamenight.js";
import { pickDeals } from "../weeklydeals.js";
import { isSupporter } from "../supporters.js";
import { whoIsPlaying } from "../nowplaying.js";
import { summarize } from "../report.js";
import { buyOrWait } from "../advice.js";
import { upcomingSales, salesBefore } from "../salescal.js";
import { isDlc } from "../freemenu.js";
import { want as wantTwitch, since as twitchSince, currentSeq as twitchSeq, onEvent as onTwitchEvent, record as recordTwitch } from "../twitchevents.js";

export function createOverlayRoutes({ db, rest, itad, now, remember, session, streamAccess, mayStream, clientIp, overlayLimit, origin, botGuilds, guildList, nowPlaying, townLive = () => null }) {
    // Studio overlays: when each link was last opened (so the studio can say "connected"), and the live feed the alerts overlay reads.
    // The feed is worked out from member and boost counts every time an overlay asks, so nothing runs while nobody is streaming.
    const ovSeen = new Map(), ovFeed = new Map(), ovTest = new Map(), ovPolls = new Map();
    // Subs, gifts, bits and raids from Twitch chat move subathon timers and sub/bit goal bars on their own.
    onTwitchEvent((channel, e) => {
        if (e.test) return; // studio test alerts don't move real timers or goals
        let rows; try { rows = db.ovsOfKinds(["subathon", "goal"]); } catch { return; }
        for (const o of rows) {
            if (o.config.channel !== channel) continue;
            const subs = e.type === "sub" || e.type === "resub" ? 1 : e.type === "gift" ? e.amount : 0, tierX = ({ 1: 1, 2: 2, 3: 5 })[e.tier] ?? 1;
            if (o.kind === "goal") {
                const add = o.config.source === "twsubs" ? subs : o.config.source === "twbits" && e.type === "bits" ? e.amount : 0;
                if (add) db.updateOv(o.user_id, o.token, { value: Number(o.value) + add });
                continue;
            }
            const c = o.config; if (!o.value && !c.paused) continue; // not started
            const mins = subs * c.perSub * tierX + (e.type === "bits" ? (e.amount / 100) * c.per100Bits : 0) + (e.type === "raid" ? c.perRaid : 0);
            if (!(mins > 0)) continue;
            const cap = c.capHours > 0 ? c.capHours * 3600_000 : Infinity, ms = mins * 60_000;
            if (c.paused) db.updateOv(o.user_id, o.token, { config: { ...c, left: Math.min(cap, c.left + ms) } });
            else db.updateOv(o.user_id, o.token, { value: Math.min(now() + cap, Math.max(now(), Number(o.value)) + ms) });
        }
    });
    function feedFor(guildId, g) {
        if (!guildId || !g) return { ev: [] };
        let f = ovFeed.get(guildId);
        if (!f) { f = { m: g.members ?? null, b: g.boosts ?? null, ev: [] }; ovFeed.set(guildId, f); }
        const add = (type, count, by) => f.ev.push({ seq: nextSeq(), type, count, by, at: now() });
        const named = hasNamedFeed(); // then the bot reports each person itself, with their name
        if (!named && g.members != null && f.m != null && g.members > f.m) add("join", g.members, g.members - f.m);
        if (!named && g.boosts != null && f.b != null && g.boosts > f.b) add("boost", g.boosts, g.boosts - f.b);
        if (g.members != null) f.m = g.members;
        if (g.boosts != null) f.b = g.boosts;
        f.ev = f.ev.filter(e => now() - e.at < 10 * 60_000).slice(-30);
        return { ev: [...f.ev, ...overlayEventsFor(guildId, now())] };
    }
    // One game's price for the price overlay: best price now, the lowest ever, and the buy-or-wait call. Looked up at most every 30 minutes per game.
    const gamePrice = appid => remember("ovprice:" + appid, 30 * 60_000, async () => {
        const id = (await itad.lookupShopIds(61, [`app/${appid}`])).get(`app/${appid}`); if (!id) return null;
        const info = await itad.getTitle(id); if (!info?.title) return null;
        const [prices, history] = await Promise.all([itad.getPrices([id], "US").catch(() => new Map()), itad.getHistory(id, "US").catch(() => [])]);
        const sum = summarize(prices.get(id), {}), price = sum.best?.price ?? null, cur = sum.currency || "USD";
        const advice = price !== null ? buyOrWait(history, price, { sales: upcomingSales(Date.now()), past: salesBefore() }) : null;
        return { title: info.title, price, currency: cur, shop: sum.best?.shop ?? null, msrp: sum.msrp ?? null, atl: sum.atl ?? null, verdict: advice?.verdict ?? null };
    });
    async function overlayPayload(o) {
        const g = o.guild_id && guildList ? guildList().find(x => x.id === o.guild_id) ?? null : null;
        let data = overlayData(o, g ? { members: g.members ?? null, boosts: g.boosts ?? null } : null, now());
        const nameOf = id => remember("mname:" + o.guild_id + ":" + id, 10 * 60_000, () => rest.memberName(o.guild_id, id)).then(n => n || "a member").catch(() => "a member");
        try {
            if (o.kind === "song") {
                const np = db.streamifyNow?.(o.user_id);
                // "playing" = the Streamify app reported a song in the last 10 minutes; after that the card treats music as stopped
                data = np && np.title && now() - np.at < 10 * 60_000
                    ? { on: true, title: np.title, artist: np.artist, cover: np.cover ?? null, requester: np.requester ?? null, next: np.next ?? null }
                    : { on: false, linked: Boolean(db.streamifyLink?.(o.user_id)) };
            } else if (o.kind === "requests") {
                data = { rows: (db.streamifyQueue?.(o.user_id, o.config.limit) ?? []).map(r => ({ title: r.title, artist: r.artist, requester: r.requester ?? null })), linked: Boolean(db.streamifyLink?.(o.user_id)) };
            } else if (o.kind === "boss") {
                // The boss fight running in this overlay's server (the newest one, if there are several).
                let fight = null;
                for (const g of o.guild_id ? (db.listGiveaways?.(o.guild_id, { limit: 25 }) ?? []) : []) {
                    if (g.status !== "active") continue;
                    let b = null; try { b = JSON.parse(db.getMeta?.(`gwboss:${g.id}`) || "null"); } catch { b = null; }
                    if (b) { fight = { on: true, name: b.name, hp: Math.max(0, b.hp), max: b.max, hits: b.hits ?? 0, title: g.title, endsAt: g.ends_at, prizes: db.listKeys(g.id).length, fighters: db.countEntries(g.id) }; break; }
                }
                data = fight ?? { on: false, server: Boolean(o.guild_id) };
            } else if (o.kind === "hometown") {
                data = townLive(o.user_id) ?? { off: true };
            } else if (o.kind === "uptime") {
                const live = db.streamLiveFor?.(o.user_id);
                data = live ? { live: true, started: live.started, title: live.title ?? "", game: live.game ?? "" } : { live: false };
            } else if (o.kind === "history") {
                data = { rows: (db.streamifyRecent?.(o.user_id, o.config.limit) ?? []).map(r => ({ title: r.title, artist: r.artist, requester: r.requester ?? null, cover: r.cover ?? null, at: r.at })), linked: Boolean(db.streamifyLink?.(o.user_id)) };
            } else if (o.kind === "topsongs") {
                const since = now() - ({ stream: 12 * 3600_000, week: 7 * 86400_000, month: 30 * 86400_000 }[o.config.range]);
                const field = o.config.what === "requesters" ? "requester" : "song";
                let rows = (db.streamifyTop?.(o.user_id, field, since, o.config.what === "artists" ? 200 : o.config.limit) ?? []).map(r => { const [title, artist] = String(r.k ?? "").split("\u001f"); return { title, artist: artist ?? "", n: r.n, cover: r.cover ?? null }; });
                if (o.config.what === "artists") { const by = new Map(); for (const r of rows) if (r.artist) by.set(r.artist, (by.get(r.artist) ?? 0) + r.n); rows = [...by].sort((a, b) => b[1] - a[1]).slice(0, o.config.limit).map(([artist, n]) => ({ title: artist, artist: "", n })); }
                data = { rows, linked: Boolean(db.streamifyLink?.(o.user_id)) };
            } else if (o.kind === "songvote") {
                const np = db.streamifyNow?.(o.user_id);
                data = np && np.title && now() - np.at < 10 * 60_000 ? { song: { title: np.title, artist: np.artist ?? "", cover: np.cover ?? null } } : { song: null, linked: Boolean(db.streamifyLink?.(o.user_id)) };
            } else if ((o.kind === "ticker" && o.config.withSong) || (o.kind === "screen" && o.config.showSong)) {
                const np = db.streamifyNow?.(o.user_id);
                data = { song: np && np.title && now() - (np.updated ?? np.at ?? 0) < 10 * 60_000 ? { title: np.title, artist: np.artist ?? "" } : null };
            } else if (o.kind === "board" && o.guild_id) {
                const top = db.xpTop(o.guild_id, o.config.limit);
                data = { rows: await Promise.all(top.map(async r => ({ name: await nameOf(r.user_id), level: r.level, xp: r.xp }))) };
            } else if (o.kind === "poll") {
                let st = null; try { st = o.config.pollId ? JSON.parse(db.getMeta(`poll:${o.config.pollId}`) || "null") : null; } catch { st = null; }
                if (st) { const counts = st.options.map(() => 0); for (const v of Object.values(st.votes ?? {})) if (counts[v] !== undefined) counts[v]++; data = { on: true, question: st.question || "What should we play?", open: now() <= st.until, until: st.until, total: counts.reduce((a, b) => a + b, 0), options: st.options.map((x, i) => ({ title: x.title, count: counts[i] })) }; }
                else data = { on: false };
            } else if (o.kind === "price") {
                data = o.config.appid ? { game: await gamePrice(o.config.appid) } : { game: null };
            } else if (o.kind === "deals") {
                const list = await remember("ovdeals", 30 * 60_000, async () => pickDeals(await itad.getDealsPool({ country: "US", pages: 3 }), 8).map(d => ({ title: String(d.title).slice(0, 80), cut: Math.round(d.cut), price: d.price, currency: String(d.currency || "USD").slice(0, 3) })));
                data = { deals: list.slice(0, o.config.limit) };
            } else if (o.kind === "free") {
                const list = await remember("ovfree", 10 * 60_000, async () => (await itad.getGiveawayList()).filter(g => /^https:\/\//i.test(g.url ?? "")).map(g => ({ title: String(g.title ?? "").slice(0, 80), shop: String(g.shop ?? "").slice(0, 30), expiry: g.expiry ?? null, dlc: isDlc(g) })));
                data = { games: list.filter(g => o.config.showDlc || !g.dlc).filter(g => !g.expiry || new Date(g.expiry).getTime() > now()).slice(0, o.config.limit).map(({ title, shop, expiry }) => ({ title, shop, expiry })) };
            } else if (o.kind === "playing" && o.guild_id) {
                const r = nowPlaying?.enabled ? await whoIsPlaying(db, nowPlaying, o.guild_id) : { games: [] };
                data = { games: await Promise.all(r.games.slice(0, o.config.limit).map(async x => ({ game: x.game, count: x.players.length, names: await Promise.all(x.players.slice(0, 3).map(p => nameOf(p.userId))) }))) };
            }
        } catch { /* leave the numbers empty rather than fail the overlay */ }
        return { kind: o.kind, name: o.name, config: o.config, data, g };
    }
    const routes = {
        // ----- overlay studio: goal bars, server stats and timers, each with its own link and look -----
        "GET /api/overlays": async (req) => {
            const s = session(req);
            const guilds = (await Promise.all(s.guilds.filter(g => botGuilds?.(g.id)).map(async g => (await mayStream(s, g)) ? { id: g.id, name: g.name } : null))).filter(Boolean);
            return { overlays: db.listOvs(s.userId).map(o => ({ token: o.token, kind: o.kind, name: o.name, guild_id: o.guild_id, value: o.value, config: o.config, url: `${origin}/ov?token=${o.token}`, seen: ovSeen.has(o.token) ? now() - ovSeen.get(o.token) : null })), kinds: OVERLAY_KINDS, fonts: OVERLAY_FONTS, guilds };
        },
        "POST /api/overlays": async (req, body) => {
            const s = session(req), action = String(body.action ?? "");
            const guildId = body.guild_id ? String((await streamAccess(s, body.guild_id)).id) : null;
            const wants = (kind, cfg) => kind === "stats" || kind === "alerts" || kind === "board" || kind === "playing" || kind === "poll" || kind === "boss" || (kind === "goal" && ["members", "boosts"].includes(cfg?.source));
            try {
                if (action === "kit") { // a starter kit: a matching set of overlays for one kind of stream, in one click
                    const kits = {
                        music: [["song", null], ["requests", {}], ["history", {}], ["topsongs", {}], ["songvote", {}], ["ticker", { withSong: true, messages: ["Request a song with !sr"] }], ["screen", { preset: "starting" }], ["screen", { preset: "brb" }]],
                        gaming: [["twalerts", {}], ["uptime", {}], ["counter", { label: "Deaths", icon: "💀" }], ["chat", {}], ["socials", {}], ["screen", { preset: "starting" }], ["screen", { preset: "brb" }], ["screen", { preset: "ending" }]],
                        chatting: [["chat", { bubbles: true }], ["effects", {}], ["hype", {}], ["welcome", {}], ["chatvote", {}], ["wheel", {}], ["socials", {}], ["screen", { preset: "starting" }]],
                        subathon: [["subathon", {}], ["twalerts", {}], ["goal", { source: "twsubs", label: "Sub goal", target: 100 }], ["topchat", {}], ["effects", {}], ["screen", { preset: "brb" }]]
                    };
                    const kit = kits[String(body.kit)]; if (!kit) throw new HttpError(400, "Pick a kit.");
                    const max = isSupporter(db, s.userId, now()) ? MAX_SUPPORTER_OVERLAYS : undefined, channel = /^[a-z0-9_]{3,25}$/.test(String(body.channel ?? "")) ? String(body.channel) : "";
                    let made = 0, first = null;
                    for (const [kind, cfg] of kit) {
                        if (kind === "song" || !OVERLAY_KINDS.includes(kind)) continue;
                        try { const t = db.createOv(s.userId, kind, { config: { ...cfg, ...(channel ? { channel } : {}) }, max }); first ??= t; made++; } catch (e) { if (!made) throw new HttpError(400, e.message); break; }
                    }
                    return { made, token: first };
                }
                if (action === "applylook") { // a look pack: the same colors, font and shape on every overlay at once
                    const keys = ["accent", "text", "muted", "bg", "border", "bgOpacity", "font", "radius", "theme", "showBorder", "shadow"], look = {};
                    for (const k of keys) if (body.look?.[k] !== undefined) look[k] = body.look[k];
                    let n = 0; for (const o of db.listOvs(s.userId)) { db.updateOv(s.userId, o.token, { config: { ...o.config, ...look } }); n++; }
                    return { ok: true, count: n };
                }
                if (action === "create") {
                    if (!OVERLAY_KINDS.includes(body.kind)) throw new HttpError(400, "Pick an overlay type.");
                    if (wants(body.kind, body.config) && !guildId) throw new HttpError(400, "Pick a server for this overlay.");
                    return { token: db.createOv(s.userId, body.kind, { name: body.name, guildId, config: body.config, max: isSupporter(db, s.userId, now()) ? MAX_SUPPORTER_OVERLAYS : undefined }) };
                }
                const mine = db.ovById(s.userId, String(body.token ?? ""));
                if (!mine) throw new HttpError(404, "That overlay doesn't exist any more.");
                if (action === "save") {
                    const cfg = body.config ?? mine.config;
                    if (wants(mine.kind, cfg) && !(guildId ?? mine.guild_id)) throw new HttpError(400, "Pick a server for this overlay.");
                    db.updateOv(s.userId, mine.token, { name: body.name, guildId: body.guild_id === undefined ? undefined : guildId, config: body.config ? { ...body.config, pollId: body.config.pollId ?? mine.config.pollId } : body.config, value: body.value });
                    return { ok: true };
                }
                if (action === "bump") { db.updateOv(s.userId, mine.token, { value: Math.max(0, Number(mine.value) + Math.max(-1_000_000, Math.min(1_000_000, Number(body.by) || 0))) }); return { value: db.ovById(s.userId, mine.token).value }; }
                if (action === "test") {
                    if (mine.kind !== "alerts") throw new HttpError(400, "Only an alerts overlay has test alerts.");
                    const list = ovTest.get(mine.token) ?? []; list.push({ seq: nextSeq(), type: ["join", "boost", "level"][list.length % 3], count: 1281 + list.length, by: 1, name: "Test Member", avatar: null, at: now(), test: true });
                    ovTest.set(mine.token, list.slice(-5));
                    return { ok: true, seen: ovSeen.has(mine.token) ? now() - ovSeen.get(mine.token) : null };
                }
                if (action === "game") {
                    if (mine.kind !== "price") throw new HttpError(400, "That isn't a price overlay.");
                    const m = /(?:app\/)?(\d{1,9})(?:[\/?#]|$)/.exec(String(body.game ?? "").trim());
                    if (!m) throw new HttpError(400, "Paste the game's Steam store link or its app number.");
                    const g = await gamePrice(m[1]).catch(() => null);
                    if (!g) throw new HttpError(400, "I couldn't find that game. Check the link.");
                    db.updateOv(s.userId, mine.token, { config: { ...mine.config, appid: m[1], gameName: g.title } });
                    return { ok: true, title: g.title };
                }
                if (action === "poll") {
                    if (mine.kind !== "poll" || !mine.guild_id) throw new HttpError(400, "Pick a server for this poll first.");
                    const question = String(body.question ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
                    const options = (Array.isArray(body.options) ? body.options : []).map(x => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, 60)).filter(Boolean).slice(0, 5);
                    const minutes = [1, 2, 5, 10, 30, 60].includes(Number(body.minutes)) ? Number(body.minutes) : 5;
                    if (!question) throw new HttpError(400, "Write the question first.");
                    if (options.length < 2) throw new HttpError(400, "Give at least two options.");
                    const channels = await rest.listChannels(mine.guild_id).catch(() => { throw new HttpError(400, "The bot can't see that server right now."); });
                    if (!channels.some(c => String(c.id) === String(body.channel_id))) throw new HttpError(400, "Pick a channel to post the poll in.");
                    const state = { question, options: options.map(title => ({ title })), votes: {}, chat: true, until: now() + minutes * 60_000 };
                    let sent; try { sent = await rest.sendMessage(String(body.channel_id), { embeds: [pollEmbed(state, now())], components: pollButtons(state.options), allowed_mentions: { parse: [] } }); } catch { throw new HttpError(400, "I couldn't post there. Check that the bot can send messages in that channel."); }
                    if (!sent?.id) throw new HttpError(400, "I couldn't post there.");
                    db.setMeta(`poll:${sent.id}`, JSON.stringify(state));
                    db.setMeta(`pollch:${String(body.channel_id)}`, String(sent.id));
                    try { db.prunePolls(); } catch { /* old votes can wait */ }
                    db.updateOv(s.userId, mine.token, { config: { ...mine.config, pollId: String(sent.id) } });
                    ovPolls.set(mine.token, { channel: String(body.channel_id), id: String(sent.id) });
                    return { ok: true, pollId: String(sent.id) };
                }
                if (action === "endpoll") {
                    const st = mine.config.pollId ? JSON.parse(db.getMeta(`poll:${mine.config.pollId}`) || "null") : null;
                    if (st) { st.until = now() - 1; db.setMeta(`poll:${mine.config.pollId}`, JSON.stringify(st)); const at = ovPolls.get(mine.token); if (at && at.id === mine.config.pollId) { try { await rest.editMessage?.(at.channel, at.id, { embeds: [pollEmbed(st, now())], components: pollButtons(st.options, false) }); } catch { /* the next click closes it anyway */ } } }
                    return { ok: true };
                }
                if (action === "twtest") { // a fake event on this overlay's channel, so the streamer can see the alert
                    const ch = mine.config.channel; if (!ch) throw new HttpError(400, "Set your Twitch channel first.");
                    const type = ["sub", "resub", "gift", "raid", "bits"].includes(body.type) ? body.type : "sub";
                    recordTwitch(ch, { type, name: "TestViewer", amount: type === "gift" ? 5 : type === "raid" ? 42 : type === "bits" ? 500 : 1, months: 7, tier: 1, message: type === "bits" || type === "resub" ? "This is a test message!" : "", test: true }, now());
                    return { ok: true };
                }
                if (action === "ctl") { const ctl = [...crypto.getRandomValues(new Uint8Array(20))].map(b => "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"[b % 56]).join(""); db.updateOv(s.userId, mine.token, { config: { ...mine.config, ctl } }); return { ctl }; }
                if (action === "reset") return { token: db.resetOvToken(s.userId, mine.token) };
                if (action === "delete") { db.removeOv(s.userId, mine.token); return { ok: true }; }
            } catch (e) { if (e instanceof HttpError) throw e; throw new HttpError(400, e.message || "That didn't work."); }
            throw new HttpError(400, "Unknown action.");
        },
        "GET /api/overlays/channels": async (req, _b, url) => {
            const s = session(req);
            await streamAccess(s, String(url.searchParams.get("guild") ?? ""));
            try { return { channels: await rest.listChannels(String(url.searchParams.get("guild"))) }; } catch { throw new HttpError(400, "The bot can't see that server right now."); }
        },
        // A Stream Deck (or any hotkey tool) bumps a counter with its own control link, which never shows up in the overlay itself.
        "GET /api/ov/bump": async (req, _b, url) => {
            if (!overlayLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little.");
            const o = db.ovByToken(String(url.searchParams.get("token") ?? ""));
            if (!o || o.kind !== "counter" || !o.config.ctl || url.searchParams.get("key") !== o.config.ctl) throw new HttpError(404, "That control link isn't valid.");
            const set = url.searchParams.get("set"), by = Math.max(-1000, Math.min(1000, Math.round(Number(url.searchParams.get("by") ?? 1)) || 0));
            const value = set !== null && Number.isFinite(Number(set)) ? Math.max(0, Math.min(1e9, Math.round(Number(set)))) : Math.max(0, Number(o.value) + by);
            db.updateOv(o.user_id, o.token, { value });
            return { ok: true, value };
        },
        // The same idea for the wheel, chat vote and stream screens: spin, open or close voting, start a countdown.
        "GET /api/ov/control": async (req, _b, url) => {
            if (!overlayLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little.");
            const o = db.ovByToken(String(url.searchParams.get("token") ?? ""));
            if (!o || !o.config.ctl || url.searchParams.get("key") !== o.config.ctl) throw new HttpError(404, "That control link isn't valid.");
            const doIt = String(url.searchParams.get("do") ?? ""), c = { ...o.config };
            if (o.kind === "wheel" && doIt === "spin") Object.assign(c, { spinAt: now(), seed: Math.floor(Math.random() * 2_000_000_000) });
            else if (o.kind === "wheel" && doIt === "clear") Object.assign(c, { resetAt: now(), spinAt: 0 });
            else if (o.kind === "chatvote" && doIt === "open") Object.assign(c, { open: true, started: now() });
            else if (o.kind === "chatvote" && doIt === "close") c.open = false;
            else if (o.kind === "screen" && doIt === "countdown") c.at = now() + Math.max(1, Math.min(120, Number(url.searchParams.get("min")) || 5)) * 60_000;
            else if (o.kind === "screen" && doIt === "stop") c.at = 0;
            else if (o.kind === "subathon") {
                const left = c.paused ? c.left : Math.max(0, Number(o.value) - now()), mins = Math.max(-600, Math.min(1440, Number(url.searchParams.get("min")) || 0));
                if (doIt === "start") { const hrs = Math.max(0.1, Math.min(72, Number(url.searchParams.get("hours")) || 1)); db.updateOv(o.user_id, o.token, { value: now() + hrs * 3600_000, config: { ...c, paused: false, left: 0 } }); return { ok: true }; }
                if (doIt === "add") { if (c.paused) c.left = Math.max(0, left + mins * 60_000); else { db.updateOv(o.user_id, o.token, { value: now() + Math.max(0, left + mins * 60_000) }); return { ok: true }; } }
                else if (doIt === "pause") { if (!c.paused && o.value) { c.paused = true; c.left = left; db.updateOv(o.user_id, o.token, { value: 0, config: c }); } return { ok: true }; }
                else if (doIt === "resume") { if (c.paused) { db.updateOv(o.user_id, o.token, { value: now() + c.left, config: { ...c, paused: false, left: 0 } }); } return { ok: true }; }
                else if (doIt === "reset") { db.updateOv(o.user_id, o.token, { value: 0, config: { ...c, paused: false, left: 0 } }); return { ok: true }; }
                else throw new HttpError(400, "That isn't something this overlay can do.");
            }
            else if (o.kind === "focus" && doIt === "start") Object.assign(c, { startedAt: now(), paused: false, pausedAt: 0, skip: 0 });
            else if (o.kind === "focus" && doIt === "pause") { if (!c.paused && c.startedAt) Object.assign(c, { paused: true, pausedAt: now() }); }
            else if (o.kind === "focus" && doIt === "resume") { if (c.paused) Object.assign(c, { startedAt: c.startedAt + (now() - c.pausedAt), paused: false, pausedAt: 0 }); }
            else if (o.kind === "focus" && doIt === "skip") { const ph = focusPhase(c, now()); if (ph) { c.startedAt -= ph.left; if (c.paused) c.pausedAt = now(); } }
            else if (o.kind === "focus" && doIt === "reset") Object.assign(c, { startedAt: 0, paused: false, pausedAt: 0, skip: 0 });
            else throw new HttpError(400, "That isn't something this overlay can do.");
            db.updateOv(o.user_id, o.token, { config: c });
            return { ok: true };
        },
        // The song rating overlay saves chat's votes onto the song in the streamer's history (the setlist shows them).
        "POST /api/ov/songvote": async (req, body, url) => {
            if (!overlayLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little.");
            const o = db.ovByToken(String(url.searchParams.get("token") ?? ""));
            if (!o || o.kind !== "songvote") throw new HttpError(404, "That overlay link isn't valid.");
            db.rateStreamifyPlay?.(o.user_id, String(body.title ?? ""), Number(body.likes) || 0, Number(body.dislikes) || 0);
            return { ok: true };
        },
        // What the OBS page asks for every few seconds. Only the chosen look and the numbers on screen, nothing about the owner.
        "GET /api/ov/data": async (req, _b, url) => {
            if (!overlayLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little.");
            const o = db.ovByToken(String(url.searchParams.get("token") ?? ""));
            if (!o) throw new HttpError(404, "This overlay link isn't valid. Make a new one on the Overlay studio page.");
            if (ovSeen.size > 2000) for (const [k, at] of ovSeen) if (now() - at > 3600_000) ovSeen.delete(k);
            ovSeen.set(o.token, now());
            const p = await overlayPayload(o);
            if (o.kind === "alerts") {
                const since = url.searchParams.has("since") ? Number(url.searchParams.get("since")) : NaN;
                const f = feedFor(o.guild_id, p.g), mine = ovTest.get(o.token) ?? [];
                const all = [...f.ev, ...mine].sort((a, b) => a.seq - b.seq);
                const events = Number.isFinite(since) && since >= 0 ? all.filter(e => e.seq > since && (e.type !== "join" || o.config.showJoins) && (e.type !== "boost" || o.config.showBoosts) && (e.type !== "level" || o.config.showLevels)).slice(-8).map(({ seq, type, count, by, name, avatar }) => ({ seq, type, count: count ?? (type === "level" ? null : type === "join" ? p.g?.members : p.g?.boosts) ?? null, by, ...(o.config.showNames && name ? { name, avatar } : {}) })) : [];
                ovTest.set(o.token, mine.filter(e => now() - e.at < 60_000));
                return { kind: o.kind, name: o.name, config: o.config, data: { seq: currentSeq(), events }, now: now() };
            }
            if (o.kind === "twalerts") {
                wantTwitch(o.config.channel, now());
                const since = url.searchParams.has("since") ? Number(url.searchParams.get("since")) : NaN, c = o.config;
                const events = Number.isFinite(since) && since >= 0 ? twitchSince(c.channel, since).filter(e => ((e.type === "sub" || e.type === "resub") && c.showSubs) || (e.type === "gift" && c.showGifts) || (e.type === "raid" && c.showRaids) || (e.type === "bits" && c.showBits && e.amount >= c.minBits)) : [];
                return { kind: o.kind, name: o.name, config: o.config, data: { seq: twitchSeq(), events }, now: now() };
            }
            if (o.kind === "subathon" || (o.kind === "goal" && ["twsubs", "twbits"].includes(o.config.source))) wantTwitch(o.config.channel, now());
            if (o.kind === "subathon") return { kind: o.kind, name: o.name, config: o.config, data: { endsAt: Number(o.value) || 0, paused: o.config.paused, left: o.config.left }, now: now() };
            if (o.kind === "scene") {
                const kids = await Promise.all(o.config.items.map(t => db.ovByToken(t)).filter(k => k && k.user_id === o.user_id && SCENE_KINDS.includes(k.kind)).map(async k => { const q = await overlayPayload(k); return { kind: q.kind, name: q.name, config: q.config, data: q.data }; }));
                return { kind: o.kind, name: o.name, config: o.config, data: { children: kids }, now: now() };
            }
            return { kind: o.kind, name: o.name, config: o.config, data: p.data, now: now() };
        },
    };
    return routes;
}
