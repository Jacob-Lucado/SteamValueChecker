// Game Junkies' API. The host site passes in the helpers it already has (ctx) and merges these routes into its table.
import { CREW_ICONS, stickersOf, SKINS, MOODS, SHELVES, SCORES, LIB_FOR, autoShelf, xpOf, levelOf, mentionsIn, youtubeId, createCatalog, hrs } from "./store.js";
import { playRoutes } from "./play.js";

const DAY = 86400_000, GOALS = { beat: "Beat it", perfect: "Every achievement", ten: "10 more hours" };
const id = v => { const n = Number(v); return Number.isInteger(n) && n > 0 && n < 1e10 ? n : null; };

export function createJunkiesRoutes(ctx) {
    const { HttpError, REACTIONS, authorCard, clientIp, config, cleanPostText, db, decodeUpload, gameFacts = async () => null, live = null, rooms = null, nowPlaying = null, songOf = () => null, townOf = () => null, yearOf = () => null, gameName = () => null, isOwner, isSupporter = () => false, itad, log = () => {}, mayPost, notifySocial, now, peopleList, session, setPageName, slugOwner, socialRead, socialWrite, softSession, steamFetch, userRow } = ctx;
    const cat = createCatalog({ db, fetchImpl: steamFetch ?? globalThis.fetch, now });
    const read = req => { if (!socialRead.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little."); return softSession(req)?.userId ?? null; };
    const write = req => { const s = session(req); userRow(s); if (!socialWrite.hit("u" + s.userId).ok) throw new HttpError(429, "Slow down a little."); return s; };
    const mainHours = appid => { try { return JSON.parse(db.getMeta(`igdb:${appid}`) ?? "null")?.v?.hours?.main ?? null; } catch { return null; } };
    const levels = new Map(); // worked out again every few minutes at most
    const level = who => { const hit = levels.get(who); if (hit && now() - hit.at < 5 * 60_000) return hit.v; const v = levelOf(xpOf(db.gjCounts(who))); levels.set(who, { v, at: now() }); if (levels.size > 5000) levels.clear(); return v; };
    const card = who => { const c = authorCard(who); return { ...c, level: db.gjIsOpen(who) ? level(who).level : null, badge: db.gjPerson(who)?.badge || null, supporter: Boolean(isSupporter(who)) }; };
    const shape = (items, viewer) => items.map(i => { const { author, slug: _s, guild: _g, via, quote, ...rest } = i, sq = rest.kind === "gjsquad" ? db.gjSquad(rest.data?.squad) : null; return { ...rest, ...(rest.kind === "gjsquad" ? { squad: sq ? squadView(sq, viewer) : null } : {}), ...(rest.kind === "gjcup" || rest.kind === "gjcupwon" ? { cup: play.cupView(rest.data?.cup, viewer) } : {}), own: author === viewer, by: card(author), via: via ? { ...authorCard(via), me: via === viewer } : null, ...(quote !== undefined ? { quote: quote ? shape([quote], viewer)[0] : null } : {}) }; });
    const link = p => `/junkies/post/${p}`;

    // ---- the owner's switches, kept in one place
    const DEFAULTS = { voice: true, posting: true, joining: true, images: true, clips: true, polls: true, notice: "", featured: null, words: [] };
    let kept = null;
    const settings = () => kept ??= { ...DEFAULTS, ...(() => { try { return JSON.parse(db.getMeta("gjsettings") ?? "{}"); } catch { return {}; } })() };
    const saveSettings = v => { kept = { ...settings(), ...v }; db.setMeta("gjsettings", JSON.stringify(kept)); return kept; };
    const flat = t => String(t ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    const allowed = (s, text) => {
        if (isOwner(s)) return;
        if (!settings().posting) throw new HttpError(403, "Posting is paused right now. Reading still works.");
        const t = flat(text); if (settings().words.some(w => new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\p{N}])`, "u").test(t))) throw new HttpError(400, "That has a word we don't allow here.");
    };

    // Steam libraries hold software and soundtracks too. Once Steam has told us what something is, only games count.
    const kinds = new Map(), asking = new Set();
    const isGame = appid => { let t = kinds.get(appid); if (t === undefined) { t = db.gjGameGet(appid)?.type; if (t !== undefined) { if (kinds.size > 20000) kinds.clear(); kinds.set(appid, t); } } return t !== 6 && t !== 11; };
    const sortOut = ids => { const need = ids.filter(a => !kinds.has(a) && !asking.has(a) && !db.gjGameGet(a)).slice(0, 200); if (!need.length) return; need.forEach(a => asking.add(a)); cat.games(need).catch(() => {}).finally(() => need.forEach(a => asking.delete(a))); };
    const gamesOf = who => { const l = db.listLibrary(who).filter(g => g.appid); sortOut(l.sort((a, b) => (b.minutes ?? 0) - (a.minutes ?? 0)).map(g => g.appid)); return l.filter(g => isGame(g.appid)); };

    /** Everything we know about someone's games, sorted into shelves. */
    function shelfOf(who) {
        const picks = db.gjPicks(who), out = Object.fromEntries(SHELVES.map(s => [s, []])), seen = new Set(), rated = new Map(db.gjRatings(who).map(r => [r.appid, r.score]));
        for (const g of gamesOf(who)) {
            if (seen.has(g.appid)) continue; seen.add(g.appid);
            const a = autoShelf(g, { now: now(), picked: picks.get(g.appid)?.shelf ?? null, mainHours: mainHours(g.appid) });
            out[a.shelf].push({ appid: g.appid, title: g.title, minutes: g.minutes ?? 0, recent: g.min_2w ?? 0, last: g.last_played ?? null, done: g.ach_done ?? null, total: g.ach_total ?? null, why: a.why, auto: a.auto, ask: a.ask, score: rated.get(g.appid) ?? null });
        }
        for (const p of picks.values()) if (!seen.has(p.appid)) { seen.add(p.appid); out[p.shelf].push({ appid: p.appid, title: p.title, minutes: 0, why: "Not on your Steam", auto: false, score: rated.get(p.appid) ?? null }); }
        for (const w of db.listItems(who)) if (w.appid && !seen.has(w.appid)) { seen.add(w.appid); out.wishlist.push({ appid: w.appid, title: w.title, minutes: 0, why: w.source === "manual" ? "You added it" : "From your Steam wishlist", auto: w.source !== "manual", score: null }); }
        const by = { playing: (a, b) => b.recent - a.recent || (b.last ?? 0) - (a.last ?? 0), paused: (a, b) => (b.ask ? 1 : 0) - (a.ask ? 1 : 0) || (b.last ?? 0) - (a.last ?? 0) };
        for (const s of SHELVES) out[s].sort(by[s] ?? ((a, b) => b.minutes - a.minutes || a.title.localeCompare(b.title)));
        return out;
    }
    const busy = n => { const l = db.gjPlaying(n + 12); sortOut(l.map(g => g.appid)); return l.filter(g => isGame(g.appid)).slice(0, n); };
    // How long the paused games take, a few at a time in the background, so "did you finish this?" gets smarter with every visit.
    const learning = new Set();
    function learn(list) { for (const g of list.filter(g => g.minutes >= 240 && db.getMeta(`igdb:${g.appid}`) === null && !learning.has(g.appid)).slice(0, 4)) { learning.add(g.appid); Promise.resolve(gameFacts(g.appid)).catch(() => {}).finally(() => learning.delete(g.appid)); } }

    /** What someone chose for their page, plus the parts we can fill in when they haven't: their Top 8 and what they're into. */
    const viewed = new Map();
    function pageOf(who, me, open) {
        const p = db.gjPage(who), pub = i => { const c = authorCard(i); return c.slug && !db.isSocialBanned(i) && !(me && db.blockedEither(me, i)) ? { ...c, level: db.gjIsOpen(i) ? level(i).level : null } : null; };
        let top = (p.top ?? []).map(s => db.getProfileBySlug(s)).filter(o => o?.profile_public).map(o => pub(o.discord_id)).filter(Boolean);
        const own = top.length > 0; if (!own) { const shared = new Map(open ? db.similarPeople(who, 40).map(x => [x.discord_id, x.shared]) : []); top = db.listFollowing(who).filter(f => f.slug && f.open).sort((a, b) => (shared.get(b.discord_id) ?? 0) - (shared.get(a.discord_id) ?? 0)).slice(0, 8).map(f => pub(f.discord_id)).filter(Boolean); }
        let into = [];
        if (open) { const lib = db.listLibrary(who).filter(g => g.appid && g.minutes > 60), tags = db.getAppTags(lib.map(g => g.appid)), n = new Map(); for (const g of lib) for (const t of tags.get(g.appid)?.genres ?? []) if (!/free to play|early access/i.test(t)) n.set(t, (n.get(t) ?? 0) + Math.sqrt(g.minutes)); into = [...n].sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0]); }
        if (me !== who) { const k = `${who}:${me ?? ""}`; if (me && now() - (viewed.get(k) ?? 0) > 3600_000) { viewed.set(k, now()); if (viewed.size > 20000) viewed.clear(); db.gjView(who); } }
        const row = db.gjPerson(who);
        return { skin: p.skin ?? "midnight", game: p.game ?? null, colors: p.colors ?? null, mood: p.mood ? { emoji: MOODS[p.mood - 1]?.[0], text: MOODS[p.mood - 1]?.[1], n: p.mood } : null, song: p.song ?? null, songName: p.songName ?? "", ...(who === me ? { hear: Boolean(p.hear) } : {}), about: p.about ?? "", meet: p.meet ?? "", top, ownTop: own, into, views: row?.views ?? 0, online: open && now() - (row?.seen ?? 0) < 6 * 60_000, seen: open ? row?.seen || null : null };
    }

    // ---- right now: the game Steam or Lucado Booster sees, and the song from Streamify or the phone. Nobody types any of it.
    const steamNow = async ids => { if (!nowPlaying?.enabled || !ids.length) return new Map(); try { return await Promise.race([nowPlaying.lookup(ids), new Promise(r => { const t = setTimeout(() => r(new Map()), 4000); t.unref?.(); })]); } catch { return new Map(); } };
    function nowOf(who, steam, own = false) {
        const g = live?.game(who) ?? (steam?.appid && steam.game ? { appid: steam.appid, title: steam.game } : null), s = own || db.gjPage(who).hear ? songOf(who) ?? live?.song(who) ?? null : null;
        return g || s ? { game: g, song: s } : null;
    }
    const nowFor = async (who, own) => { const id = db.getSteamLink(who)?.steamid; return nowOf(who, id ? (await steamNow([String(id)])).get(String(id)) : null, own); };
    let around = { at: 0, list: [] }, looking = null;
    const lookAround = () => looking ??= (async () => { const l = db.gjAround(), seen = await steamNow(l.map(p => p.steamid).filter(Boolean).map(String)); around = { at: now(), list: l.map(p => ({ id: p.id, now: nowOf(p.id, seen.get(String(p.steamid))) })).filter(p => p.now) }; })().catch(e => log(`[junkies] ${e.message}`)).finally(() => { looking = null; });
    /** Who's in a game or has music on. People you follow come first. */
    async function rightNow(me, n = 6) {
        if (now() - around.at > 60_000) { const p = lookAround(); if (!around.at) await p; }
        const mine = me ? new Set(db.listFollowing(me).map(f => f.discord_id)) : new Set();
        return around.list.filter(p => p.id !== me && !(me && db.blockedEither(me, p.id)) && !db.isSocialBanned(p.id)).sort((a, b) => mine.has(b.id) - mine.has(a.id) || Boolean(b.now.game) - Boolean(a.now.game)).slice(0, n).map(p => ({ by: card(p.id), ...p.now })).filter(p => p.by.slug);
    }

    /** Whose games to show: your own always, anyone else's only if they show theirs. */
    function owner(req, slug) {
        const me = read(req);
        if (!slug) { if (!me) throw new HttpError(401, "Please sign in."); return { who: me, me, mine: true }; }
        const o = slugOwner(slug), mine = o.discord_id === me;
        if (!mine && !db.gjIsOpen(o.discord_id)) throw new HttpError(403, "This person keeps their games to themselves.");
        return { who: o.discord_id, me, mine };
    }

    // ---- runs
    const rowOf = (who, appid) => !appid ? null : db.listLibrary(who).find(g => g.appid === appid) ?? null;
    function runView(r, lib) {
        const g = lib.get(r.appid), m = Math.max(0, (g?.minutes ?? 0) - r.minutes), a = Math.max(0, (g?.ach_done ?? 0) - r.ach), all = g?.ach_total > 0 && g.ach_done === g.ach_total;
        const pct = r.goal === "ten" ? Math.min(100, Math.round(m / 6)) : g?.ach_total ? Math.round(g.ach_done / g.ach_total * 100) : null;
        const won = r.goal === "ten" ? m >= 600 : r.goal === "perfect" ? all : all || g?.status === "finished";
        return { id: r.id, appid: r.appid, title: r.title, goal: r.goal, goalText: GOALS[r.goal], started: r.started, due: r.due, done: r.done, played: m, gotAch: a, pct, won, hours: Math.round(m / 6) / 10 };
    }
    /** Closes runs Steam says are won, or whose time is up. `done` is when it was won, or 0 when it ran out. */
    function settle(who) {
        const list = db.gjRuns(who); if (!list.length) return [];
        const lib = new Map(db.listLibrary(who).filter(g => g.appid).map(g => [g.appid, g]));
        return list.map(r => {
            const v = runView(r, lib); if (r.done !== null && r.done !== undefined) return v;
            if (v.won) { db.gjRunEnd(r.id, now()); db.gjRunPost(who, { ...r, hours: v.hours, gotAch: v.gotAch }, "gjrunwon"); notifySocial(who, { title: `Run complete: ${r.title}`, url: "/junkies/runs" }); return { ...v, done: now() }; }
            if (now() > r.due) { db.gjRunEnd(r.id, 0); return { ...v, done: 0 }; }
            return v;
        });
    }
    /** Which year the list is for. From the middle of December it's the next one. Eastern time, like everything else. */
    const LIST_MAX = 12, listYear = () => { const d = new Date(now() - 5 * 3600_000); return d.getUTCFullYear() + (d.getUTCMonth() === 11 && d.getUTCDate() >= 15 ? 1 : 0); };
    const beat = g => Boolean(g && (g.status === "finished" || g.ach_total > 0 && g.ach_done === g.ach_total));
    /** Somebody's list. Anything Steam or their library says is finished gets ticked off by itself. */
    function listOf(who, year, mine = false) {
        const L = db.gjList(who, year); if (!L.length) return []; const lib = new Map(db.listLibrary(who).filter(g => g.appid).map(g => [g.appid, g])), open = L.filter(g => !g.done && beat(lib.get(g.appid)));
        for (const g of open) { g.done = now(); db.gjListDone(who, year, g.appid, g.done); ticked(who, year, g, L); if (!mine) continue; notifySocial(who, { title: `Off your ${year} list: ${g.title}`, url: "/junkies/list" }); }
        return L.map(g => { const q = lib.get(g.appid); return { appid: g.appid, title: g.title, done: g.done ?? null, minutes: q?.minutes ?? null, pct: q?.ach_total > 0 ? Math.round(q.ach_done / q.ach_total * 100) : null }; });
    }
    const ticked = (who, year, g, L) => { if (db.gjPerson(who)) db.gjListPost(who, "gjlistdone", `${year}-${g.appid}`, { year, n: L.filter(q => q.done).length, of: L.length }, g); };
    /** What might belong on it: started and left, then bought and never opened. */
    const ideasFor = (who, L) => { const has = new Set(L.map(g => g.appid)), lib = db.listLibrary(who).filter(g => g.appid && !has.has(g.appid) && !beat(g) && g.status !== "dropped"), f = l => l.map(g => ({ appid: g.appid, title: g.title, why: g.minutes >= 60 ? `${Math.round(g.minutes / 60)} h in` : g.minutes ? `${g.minutes} min in` : "Never opened" })); return f([...lib.filter(g => g.minutes >= 60 && g.ach_total > 0 && g.ach_done / g.ach_total < 0.9).sort((a, b) => (b.last_played ?? 0) - (a.last_played ?? 0)).slice(0, 5), ...lib.filter(g => !g.minutes).slice(0, 5)]); };
    /** The same list for Lucado Booster. */
    const listFor = who => ({ year: listYear(), games: listOf(who, listYear(), true) });
    /** Ticking a game off by hand, or putting it back. One that Steam says is finished stays finished. */
    function tickList(who, appid, done) {
        const year = listYear(), L = db.gjList(who, year), g = L.find(q => q.appid === appid); if (!g) throw new HttpError(404, "That one isn't on your list.");
        if (Boolean(g.done) !== done) { g.done = done ? now() : null; db.gjListDone(who, year, appid, g.done); if (done) ticked(who, year, g, L); }
        return listFor(who);
    }
    const sweep = setInterval(() => { try { for (const who of new Set(db.gjRunsLive(500).map(r => r.discord_id))) settle(who); db.gjPrune(); db.gjCupsPrune(); } catch (e) { log(`[junkies] ${e.message}`); } }, 60 * 60_000); sweep.unref?.();

    // ---- the daily: one game a day, the same for everyone
    const dayNo = () => Math.floor((now() - 5 * 3600_000) / DAY); // turns over at midnight Eastern
    async function daily() {
        const pool = (await cat.charts()).map(g => g.appid).sort((a, b) => a - b), n = dayNo();
        const kept = db.getMeta(`gjdaily:${n}`); if (kept) return { n, appid: Number(kept) };
        const last = new Set(Array.from({ length: 25 }, (_, i) => Number(db.getMeta(`gjdaily:${n - 1 - i}`)))), left = pool.filter(a => !last.has(a));
        if (!left.length) throw new HttpError(503, "Today's game isn't ready yet. Try again in a minute.");
        const pick = left[(Math.imul(n, 2654435761) >>> 0) % left.length];
        db.setMeta(`gjdaily:${n}`, String(pick)); return { n, appid: pick };
    }

    /** All of a game's achievements, with yours marked. */
    const trophyList = (appid, steamid) => cat.kept(`ach:${appid}:${steamid ?? ""}`, 10 * 60_000, async () => {
        const key = config.steamApiKey, f = steamFetch ?? globalThis.fetch, get = async u => { const r = await f(u, { signal: AbortSignal.timeout(9000) }); return r.ok || r.status === 400 ? r.json().catch(() => null) : null; };
        if (!key) return null;
        const [schema, pct, mine] = await Promise.all([
            get(`https://api.steampowered.com/ISteamUserStats/GetSchemaForGame/v2/?key=${encodeURIComponent(key)}&appid=${appid}&l=english`),
            get(`https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v0002/?gameid=${appid}`).catch(() => null),
            steamid ? get(`https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v0001/?appid=${appid}&key=${encodeURIComponent(key)}&steamid=${steamid}&l=english`).catch(() => null) : null]);
        const rare = new Map((pct?.achievementpercentages?.achievements ?? []).map(a => [a.name, Math.round(Number(a.percent) * 10) / 10])), got = new Map((mine?.playerstats?.achievements ?? []).filter(a => a.achieved).map(a => [a.apiname, a.unlocktime * 1000]));
        return (schema?.game?.availableGameStats?.achievements ?? []).map(a => ({ name: a.displayName || a.name, about: a.hidden && !got.has(a.name) ? "" : a.description ?? "", hidden: Boolean(a.hidden) && !got.has(a.name), icon: ctx.achIcon?.(a.icon, appid) ?? a.icon, pct: rare.get(a.name) ?? null, got: got.get(a.name) ?? null }))
            .sort((a, b) => (b.got ?? 0) - (a.got ?? 0) || (b.pct ?? 0) - (a.pct ?? 0));
    });

    // ---- squads and crews
    // a squad's voice channel in the Discord server: from half an hour before it starts, for people whose account is a Discord one
    const onDiscord = who => /^\d{17,20}$/.test(who) && !/^7656119\d{10}$/.test(who), voiceTime = q => !q.over && q.starts - now() < 30 * 60_000;
    const voiceOf = (q, me) => (!rooms || !settings().voice || !me || !q.members.includes(me) ? null : { url: rooms.alive(q.room) ? q.room_url : null, can: Boolean(rooms.ready()) && onDiscord(me) && voiceTime(q), soon: !q.over && !voiceTime(q), needs: onDiscord(me) ? null : "discord" });
    const opening = new Map();
    const squadsOf = me => db.gjSquads({ member: me }).map(q => ({ id: q.id, title: q.title, appid: q.appid, starts: q.starts, size: q.size, people: q.members.map(m => authorCard(m).name).slice(0, 16), voice: voiceOf(q, me) }));
    const squadView = (q, me) => ({ voice: voiceOf(q, me), id: q.id, appid: q.appid, title: q.title, size: q.size, note: q.note, mic: Boolean(q.mic), starts: q.starts, at: q.at, over: q.over ?? false, host: card(q.host_id), mine: q.host_id === me, inIt: q.members.includes(me), people: q.members.map(card), crew: q.crew_id ? (c => c && { slug: c.slug, name: c.name, icon: c.icon })(db.gjCrew(q.crew_id)) : null });
    const crewCard = c => ({ slug: c.slug, name: c.name, about: c.about, icon: c.icon, appid: c.appid, game: c.game, members: c.members, closed: Boolean(c.closed) });
    const crewOf = slug => { const c = db.gjCrew(String(slug ?? "").toLowerCase()); if (!c) throw new HttpError(404, "That crew is gone."); return c; };
    const line = (s, t, max, what) => { const v = String(t ?? "").replace(/\s+/g, " ").trim(); if (!v) return ""; const c = cleanPostText(v, max); if (c.error) throw new HttpError(400, `${what}: ${c.error}`); allowed(s, c.text); return c.text; };
    const crewInput = async (s, b) => { const name = line(s, b.name, 32, "Name"); if (name.length < 3) throw new HttpError(400, "Give your crew a name with at least three letters."); const g = id(b.appid) ? await cat.game(id(b.appid)) : null; return { name, about: line(s, b.about, 240, "About"), icon: CREW_ICONS.includes(b.icon) ? b.icon : CREW_ICONS[0], appid: g?.appid ?? null, game: g?.title ?? null, closed: Boolean(b.closed) }; };
    const joined = s => { if (!db.gjPerson(s.userId) || !db.getUser(s.userId).profile_public) throw new HttpError(403, "Pick a name first."); if (db.isSocialBanned(s.userId)) throw new HttpError(403, "Posting is turned off for your account."); };
    // Squads about to start get a nudge, and on Sunday evening everyone hears about their week.
    const nudge = setInterval(() => { try {
        for (const q of db.gjSquadsSoon()) for (const m of q.members) notifySocial(m, { title: `Your ${q.title} squad starts soon`, body: `${q.members.length} of ${q.size} are in`, url: "/junkies/squads" });
        const t = new Date(now() - 5 * 3600_000), wk = `gjweek:${t.toISOString().slice(0, 10)}`;
        if (t.getUTCDay() === 0 && t.getUTCHours() >= 18 && !db.getMeta(wk)) { db.setMeta(wk, "1"); for (const who of db.gjJoined()) { const w = db.gjWeek(who); if (w.minutes >= 60) notifySocial(who, { title: "Your week in games is ready", body: `${hrs(w.minutes)} played${w.games[0] ? `, mostly ${w.games[0].title}` : ""}`, url: "/junkies/week" }); } }
    } catch (e) { log(`[junkies] ${e.message}`); } }, 60_000); nudge.unref?.();

    const play = playRoutes(ctx, { read, write, card, cat, id, line, joined, crewOf, mainHours, gamesOf, isGame });
    /** A recap card posted straight from Lucado Booster or Streamify, for someone who's already signed in there. */
    function shareFromApp(userId, kind, body) {
        const s = { userId, user: { id: userId } }; if (!db.gjPerson(userId) || !db.getUser(userId)?.profile_public) throw new HttpError(403, "Pick your name on Game Junkies first, then you can post."); if (db.isSocialBanned(userId)) throw new HttpError(403, "Posting is turned off for your account."); if (!socialWrite.hit("u" + userId).ok) throw new HttpError(429, "Slow down a little."); if (!settings().posting) allowed(s, "");
        const t = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n), n = (v, max) => { const q = Math.round(Number(v)); return Number.isFinite(q) && q >= 0 && q <= max ? q : null; }, list = (v, k, max) => (Array.isArray(v) ? v : []).slice(0, k).map(q => n(q, max)).filter(q => q !== null), say = body.text ? line(s, body.text, 280, "Post") : "";
        const last = shared.get(userId); if (last && now() - last < 60_000) throw new HttpError(429, "One a minute is plenty."); let data, appid = null, game = null;
        if (kind === "session") { game = t(body.title, 100); data = { minutes: n(body.minutes, 2880), fps: n(body.fps, 2000), low: n(body.low, 2000), stutters: body.stutters == null ? null : n(body.stutters, 9999), temp: n(body.temp, 130), line: list(body.line, 80, 2000), gpu: t(body.gpu, 60), cpu: t(body.cpu, 60), songs: (Array.isArray(body.songs) ? body.songs : []).slice(0, 5).map(q => ({ t: t(q?.t, 100), a: t(q?.a, 80), f: n(q?.f, 2000) })).filter(q => q.t) }; appid = id(body.appid); if (!game || !(data.minutes > 0)) throw new HttpError(400, "There's nothing to post yet."); allowed(s, [game, ...data.songs.map(q => `${q.t} ${q.a}`)].join(" ")); }
        else if (kind === "haul") { const L = body.list; data = { n: L.length, worth: Math.round(body.worth), store: ["fanatical", "humble"].includes(body.store) ? body.store : "", games: L.slice(0, 12).map(q => ({ t: t(q.t, 100), app: id(q.app) })) }; }
        else { data = { title: t(body.title, 80), when: t(body.when, 60), nums: (Array.isArray(body.nums) ? body.nums : []).slice(0, 4).map(q => [t(q?.[0], 12), t(q?.[1], 24)]).filter(q => q[0] && q[1]), top: (Array.isArray(body.top) ? body.top : []).slice(0, 5).map(q => ({ t: t(q?.t, 100), a: t(q?.a, 80), n: n(q?.n, 1e6), c: /^https:\/\/[^\s"'<>]{5,300}$/.test(q?.c ?? "") ? q.c : "" })).filter(q => q.t) }; if (!data.title || !data.top.length) throw new HttpError(400, "There's nothing to post yet."); allowed(s, [data.title, ...data.top.map(q => `${q.t} ${q.a}`)].join(" ")); }
        shared.set(userId, now()); if (shared.size > 5000) shared.clear(); return { url: link(db.gjAppPost(userId, { session: "gjsession", haul: "gjhaul" }[kind] ?? "gjmusic", { appid, game, body: say, data })) };
    }
    const shared = new Map();

    const boss = req => { if (!isOwner(session(req))) throw new HttpError(403, "Only the owner can open this."); };
    /** A review's post and the review itself go together. */
    const remove = it => { if (it.kind === "gjreview") db.gjUnrate(it.discord_id, Number(it.ref)); db.deleteItem(it.id); if (settings().featured === it.id) saveSettings({ featured: null }); };
    return {
        rightNow, squadsOf, shareFromApp, listFor, tickList, cat, daily, // the page server uses these for the picture of the day and the link previews
        routes: {
            "GET /api/junkies/me": async req => {
                const s = softSession(req);
                if (!s) return { signedIn: false, notice: settings().notice };
                const u = userRow(s), p = db.gjPerson(s.userId); if (p) db.gjSeen(s.userId);
                const l = db.getSteamLink(s.userId), c = db.gjCounts(s.userId);
                return { signedIn: true, steamOnly: Boolean(s.steamOnly), joined: Boolean(p && u.profile_public && u.profile_slug), slug: u.profile_slug ?? null, public: Boolean(u.profile_public), open: p ? Boolean(p.open) : true, bio: p?.bio ?? "", by: card(s.userId),
                    steam: l ? { synced: l.synced_at ?? null, games: l.games ?? 0 } : null, level: levelOf(xpOf(c)), counts: c, ...db.followCounts(s.userId), unread: db.unreadNotifications(s.userId), dms: db.gjDmUnread(s.userId), auto: db.getPrefs(s.userId).events, mood: db.gjPage(s.userId).mood ?? null, moods: MOODS, reactions: REACTIONS, admin: isOwner(s), notice: settings().notice, can: { post: settings().posting, images: settings().images, clips: settings().clips, polls: settings().polls } };
            },
            "POST /api/junkies/join": async (req, body) => {
                const s = write(req), u = db.getUser(s.userId);
                if (!settings().joining && !db.gjPerson(s.userId) && !isOwner(s)) throw new HttpError(403, "We're not taking new people right now. Try again soon.");
                if (!u.profile_slug || !u.profile_public || (body.slug && body.slug !== u.profile_slug)) setPageName(s.userId, body.slug || u.profile_slug);
                db.gjJoin(s.userId, { open: body.open !== false, bio: body.bio ?? db.gjPerson(s.userId)?.bio ?? "" });
                if (body.bio) allowed(s, body.bio);
                if (typeof body.auto === "boolean") db.setPrefs(s.userId, { events: body.auto });
                levels.delete(s.userId);
                return { slug: db.getUser(s.userId).profile_slug };
            },

            // ---- your page
            "GET /api/junkies/page": async req => { const s = session(req); return { skins: SKINS, moods: MOODS, page: pageOf(s.userId, s.userId, true), games: gamesOf(s.userId).sort((a, b) => (b.minutes ?? 0) - (a.minutes ?? 0)).slice(0, 40).map(g => ({ appid: g.appid, title: g.title })), friends: peopleList(db.listFollowing(s.userId).filter(f => f.slug && f.open), s.userId) }; },
            "POST /api/junkies/page": async (req, body) => {
                const s = write(req); if (!db.gjPerson(s.userId)) throw new HttpError(403, "Pick a name first."); mayPost(s);
                const p = db.gjPage(s.userId), words = (k, max) => { if (body[k] === undefined) return; const t = String(body[k] ?? "").trim(); if (!t) { delete p[k]; return; } const c = cleanPostText(t, max); if (c.error) throw new HttpError(400, c.error); allowed(s, c.text); p[k] = c.text; };
                words("about", 800); words("meet", 400); words("songName", 60);
                if (body.mood !== undefined) { const m = Number(body.mood); if (m && !MOODS[m - 1]) throw new HttpError(400, "Pick a mood from the list."); if (m) p.mood = m; else delete p.mood; }
                if (body.song !== undefined) { if (!body.song) { delete p.song; delete p.songName; } else { p.song = youtubeId(body.song) ?? (/^[\w-]{11}$/.test(body.song) ? body.song : null); if (!p.song) throw new HttpError(400, "Your song needs a YouTube address."); } }
                if (body.skin !== undefined) {
                    if (!SKINS.includes(body.skin)) throw new HttpError(400, "Pick a skin from the list."); p.skin = body.skin; delete p.game; delete p.colors;
                    if (body.skin === "game") { const g = rowOf(s.userId, id(body.game)), c = (body.colors ?? []).slice(0, 2); if (!g) throw new HttpError(400, "Pick a game you own."); if (c.length !== 2 || c.some(x => !/^#[0-9a-f]{6}$/i.test(x))) throw new HttpError(400, "That game's colors didn't come through. Try again."); p.game = g.appid; p.colors = c; }
                }
                if (body.hear !== undefined) { if (body.hear) p.hear = 1; else delete p.hear; }
                if (Array.isArray(body.top)) { p.top = [...new Set(body.top.map(x => String(x).toLowerCase()))].slice(0, 8).filter(x => { const o = db.getProfileBySlug(x); return o && db.isFollowing(s.userId, o.discord_id); }); if (!p.top.length) delete p.top; }
                db.gjSetPage(s.userId, p); return { page: pageOf(s.userId, s.userId, true) };
            },

            // the phone's radio says what's on
            "POST /api/junkies/listening": async (req, body) => { const s = write(req); live?.setSong(s.userId, body.off ? null : live.songFrom(body)); return { shown: Boolean(db.gjPage(s.userId).hear) }; },
            "GET /api/junkies/now": async req => { const s = session(req); return { now: await nowFor(s.userId, true), people: await rightNow(s.userId, 12) }; },
            "POST /api/junkies/wall": async (req, body) => {
                const s = write(req); mayPost(s); allowed(s, body.body); const o = slugOwner(body.slug), r = db.guestbookPost(o.discord_id, s.userId, body.body, { staff: isOwner(s) }); if (r.error) throw new HttpError(r.status ?? 400, r.error);
                notifySocial(o.discord_id, { title: `${authorCard(s.userId).name} wrote on your wall`, body: String(body.body ?? "").trim().slice(0, 140), url: `/junkies/u/${o.profile_slug}` }); return { id: r.id };
            },

            // ---- timeline
            "GET /api/junkies/timeline": async (req, _b, url) => {
                const me = read(req), g = k => url.searchParams.get(k), asked = g("scope") ?? "all";
                if (["following", "saved"].includes(asked) && !me) throw new HttpError(401, "Please sign in.");
                if (asked === "hot") return { items: shape(db.gjHot(me), me), more: false };
                const scope = ["all", "following", "user", "replies", "media", "saved", "trophies"].includes(asked) ? asked : "all", author = g("author") ? slugOwner(g("author")).discord_id : null;
                const crew = g("crew") ? crewOf(g("crew")).id : null, r = db.gjTimeline(me, { scope, author, crew, appid: id(g("game")), tag: g("tag")?.slice(0, 30) || null, q: g("q")?.trim().slice(0, 60) || null, before: Number(g("before")) || null });
                const pin = author && scope === "user" && !g("before") ? db.gjPerson(author)?.pinned : null, pinned = pin ? db.gjItem(pin, me) : null, f = scope === "all" && !author && !g("before") && !g("q") && !g("tag") && !g("game") && !crew && settings().featured ? db.gjItem(settings().featured, me) : null;
                return { items: shape(f ? r.items.filter(i => i.id !== f.id) : r.items, me), more: r.more, next: r.next, featured: f ? shape([f], me)[0] : null, pinned: pinned ? shape([pinned], me)[0] : null };
            },
            "GET /api/junkies/new": async (req, _b, url) => ({ n: db.gjNewSince(read(req), Number(url.searchParams.get("since")) || now()) }),
            "GET /api/junkies/post": async (req, _b, url) => {
                const me = read(req), it = db.gjItem(id(url.searchParams.get("id")), me);
                if (!it) throw new HttpError(404, "That post is gone.");
                const top = it.parentId ? db.gjItem(it.parentId, me) : it, t = top ? db.thread(top.id, me) : null;
                const replies = (t?.replies ?? []).map(r => db.gjItem(r.id, me)).filter(Boolean);
                return { item: shape([top ?? it], me)[0], replies: shape(replies, me), focus: it.id };
            },
            "POST /api/junkies/post": async (req, body) => {
                const s = write(req); mayPost(s);
                if (!db.gjPerson(s.userId) || !db.getUser(s.userId).profile_public) throw new HttpError(403, "Pick a name first, then you can post.");
                allowed(s, [body.body, ...(Array.isArray(body.poll) ? body.poll : [])].join(" "));
                for (const [k, on] of [["images", body.image], ["clips", body.clip], ["polls", body.poll]]) if (on && !settings()[k] && !isOwner(s)) throw new HttpError(403, `${k[0].toUpperCase() + k.slice(1)} are turned off right now.`);
                const parent = id(body.parent), appid = parent ? null : id(body.appid), game = appid ? await cat.game(appid) : null;
                if (appid && !game) throw new HttpError(400, "I couldn't find that game on Steam.");
                const data = {};
                if (body.clip) { data.yt = youtubeId(body.clip); if (!data.yt) throw new HttpError(400, "Clips need a YouTube address."); }
                if (Array.isArray(body.poll) && !parent) {
                    data.poll = body.poll.map(o => { const t = String(o ?? "").trim(); if (!t) return ""; const c = cleanPostText(t); if (c.error) throw new HttpError(400, c.error); return [...c.text].slice(0, 30).join(""); }).filter(Boolean).slice(0, 4);
                    if (data.poll.length < 2) throw new HttpError(400, "A poll needs at least two answers.");
                }
                if (id(body.quote)) { const q = db.gjItem(id(body.quote), s.userId); if (!q) throw new HttpError(404, "That post is gone."); data.quote = q.id; }
                const crew = body.crew && !parent ? crewOf(body.crew) : null; if (crew && !["owner", "mod", "member"].includes(db.gjCrewRole(crew.id, s.userId))) throw new HttpError(403, "Join the crew first, then you can post in it.");
                let img = null; if (body.image) { if (parent) throw new HttpError(400, "Pictures go on posts, not replies."); try { img = decodeUpload(body.image); } catch (e) { throw new HttpError(400, e.message); } }
                const r = db.createPost(s.userId, { body: body.body, appid, game: game?.title ?? null, parentId: parent, hasImage: Boolean(img) || (Boolean(data.yt || data.quote) && !parent) }, { staff: s.userId === config.ownerId });
                if (r.error) throw new HttpError(r.status ?? 400, r.error);
                if (img) db.addPostImage(r.id, s.userId, img.mime, img.buf);
                if (Object.keys(data).length) db.gjSetData(r.id, data);
                if (crew) db.gjCrewPost(crew.id, r.id);
                const me = authorCard(s.userId).name, said = String(body.body ?? "").trim().slice(0, 140), told = new Set([s.userId]);
                const tell = (who, title) => { if (!who || told.has(who) || db.blockedEither(who, s.userId)) return; told.add(who); notifySocial(who, { title, body: said || null, url: link(r.id) }); };
                tell(r.parentAuthor, `${me} replied to you`);
                if (data.quote) tell(db.getItem(data.quote)?.discord_id, `${me} quoted your post`);
                for (const m of mentionsIn(body.body)) tell(db.getProfileBySlug(m)?.discord_id, `${me} mentioned you`);
                return { item: shape([db.gjItem(r.id, s.userId)], s.userId)[0] };
            },
            "POST /api/junkies/repost": async (req, body) => {
                const s = write(req); mayPost(s);
                const it = db.gjItem(id(body.id), s.userId); if (!it || it.hidden) throw new HttpError(404, "That post is gone.");
                const on = db.gjRepost(it.id, s.userId);
                if (on && it.author !== s.userId) notifySocial(it.author, { title: `${authorCard(s.userId).name} reposted you`, body: String(it.body ?? "").slice(0, 100) || null, url: link(it.id) });
                return { on };
            },
            "POST /api/junkies/like": async (req, body) => {
                const s = write(req), it = db.gjItem(id(body.id), s.userId); if (!it) throw new HttpError(404, "That post is gone.");
                const emoji = REACTIONS.includes(body.emoji) ? body.emoji : "❤️", mine = db.react(it.id, s.userId, it.mine && !body.emoji ? null : emoji);
                if (mine && it.author !== s.userId && !ctx.reactSeen.has(`${s.userId}:${it.id}`)) { ctx.reactSeen.add(`${s.userId}:${it.id}`); notifySocial(it.author, { title: `${authorCard(s.userId).name} reacted ${mine} to you`, body: String(it.body ?? "").slice(0, 100) || null, url: link(it.id) }); }
                return { mine, reactions: db.gjItem(it.id, s.userId).reactions };
            },
            "POST /api/junkies/save": async (req, body) => { const s = write(req), it = db.gjItem(id(body.id), s.userId); if (!it) throw new HttpError(404, "That post is gone."); return { on: db.gjSave(it.id, s.userId) }; },
            "POST /api/junkies/pin": async (req, body) => { const s = write(req), it = body.id ? db.gjItem(id(body.id), s.userId) : null; if (body.id && it?.author !== s.userId) throw new HttpError(403, "You can only pin your own posts."); db.gjPin(s.userId, it?.id ?? null); return { pinned: it?.id ?? null }; },
            "POST /api/junkies/vote": async (req, body) => {
                const s = write(req), it = db.gjItem(id(body.id), s.userId), n = Number(body.pick);
                if (!it?.poll || !Number.isInteger(n) || n < 0 || n >= it.poll.options.length) throw new HttpError(404, "That poll is gone.");
                if (it.poll.over) throw new HttpError(400, "That poll is over.");
                if (!db.gjVote(it.id, s.userId, n)) throw new HttpError(409, "You already voted.");
                return { poll: db.gjItem(it.id, s.userId).poll };
            },
            "GET /api/junkies/side": async req => {
                const me = read(req);
                let people = me ? peopleList(db.similarPeople(me, 6), me).map(p => ({ ...p, why: p.shared ? `${p.shared} games in common` : null })) : [];
                if (people.length < 4) {
                    const have = new Set(people.map(p => p.slug)), mine = me ? db.getUser(me)?.profile_slug : null;
                    for (const it of db.gjTimeline(me, { limit: 40 }).items) { const c = authorCard(it.author); if (people.length >= 4) break; if (!c.slug || have.has(c.slug) || c.slug === mine || (me && db.isFollowing(me, it.author))) continue; have.add(c.slug); people.push({ ...c, following: false, why: "Active lately" }); }
                }
                const here = await rightNow(me), playing = busy(6), runs = db.gjRunsLive(3).map(r => ({ by: card(r.discord_id), title: r.title, appid: r.appid, goalText: GOALS[r.goal], due: r.due }));
                return { tags: db.gjTrends(6), games: db.trendingGames(now() - 7 * DAY, 6).map(g => ({ appid: g.appid, title: g.game, posts: g.posts, people: g.people })), playing: playing.map(g => ({ appid: g.appid, title: g.title, people: g.people })), people: people.slice(0, 4), runs, squads: db.gjSquads({ limit: 3 }).map(q => squadView(q, me)), online: me ? db.gjOnline(me).map(card) : [], now: here };
            },

            ...play.routes,
            // ---- squads
            "GET /api/junkies/squads": async (req, _b, url) => { const me = read(req), c = url.searchParams.get("crew") ? crewOf(url.searchParams.get("crew")) : null; return { squads: db.gjSquads({ crew: c?.id ?? null, appid: id(url.searchParams.get("game")) }).filter(q => !me || !db.blockedEither(me, q.host_id)).map(q => squadView(q, me)) }; },
            "GET /api/junkies/squad": async (req, _b, url) => { const me = read(req), q = db.gjSquad(id(url.searchParams.get("id"))); if (!q) throw new HttpError(404, "That squad is over."); return { squad: squadView(q, me) }; },
            "POST /api/junkies/squad": async (req, body) => {
                const s = write(req); mayPost(s); joined(s); if (!settings().posting) allowed(s, "");
                const g = await cat.game(id(body.appid)); if (!g) throw new HttpError(400, "Pick a game first.");
                const size = Math.round(Number(body.size)), starts = body.starts ? Number(body.starts) : now(); if (!(size >= 2 && size <= 16)) throw new HttpError(400, "A squad is 2 to 16 people."); if (!(starts >= now() - 600_000 && starts <= now() + 14 * DAY)) throw new HttpError(400, "Pick a time in the next two weeks.");
                if (db.gjSquads({ member: s.userId }).filter(q => q.host_id === s.userId).length >= 3) throw new HttpError(400, "You're already hosting three squads.");
                const c = body.crew ? crewOf(body.crew) : null; if (c && !["owner", "mod", "member"].includes(db.gjCrewRole(c.id, s.userId))) throw new HttpError(403, "Join that crew first.");
                const q = { appid: g.appid, title: g.title, size, note: line(s, body.note, 140, "Note"), mic: Boolean(body.mic), crew: c?.id ?? null, starts }, sid = db.gjSquadMake(s.userId, q), fid = Number(db.gjSquadPost(s.userId, { ...q, id: sid }).lastInsertRowid); if (c) db.gjCrewPost(c.id, fid);
                if (c) for (const m of db.gjCrewPeople(c.id)) if (m.discord_id !== s.userId && m.role !== "asked") notifySocial(m.discord_id, { title: `${c.name} has a ${g.title} squad`, body: q.note || null, url: "/junkies/squads" });
                return { squad: squadView(db.gjSquad(sid), s.userId) };
            },
            "POST /api/junkies/squad/join": async (req, body) => {
                const s = write(req); joined(s); const q = db.gjSquad(id(body.id)); if (!q || q.over) throw new HttpError(404, "That squad is over."); if (db.blockedEither(s.userId, q.host_id)) throw new HttpError(403, "You can't join this one.");
                if (body.on === false) { if (q.host_id === s.userId) { db.gjSquadClose(q.id); if (rooms?.alive(q.room)) rooms.drop(q.room).catch(() => {}); } else db.gjSquadLeave(q.id, s.userId); }
                else if (!q.members.includes(s.userId)) { if (!db.gjSquadJoin(q.id, s.userId)) throw new HttpError(409, "Someone took the last spot."); const n = q.members.length + 1; if (rooms?.alive(q.room) && onDiscord(s.userId)) rooms.allow(q.room, s.userId).catch(e => log(`[junkies] squad room: ${e.message}`)); if (q.host_id !== s.userId) notifySocial(q.host_id, { title: `${authorCard(s.userId).name} joined your ${q.title} squad`, body: n >= q.size ? "That's everyone. You're full." : `${n} of ${q.size} are in`, url: "/junkies/squads" }); }
                return { squad: squadView(db.gjSquad(q.id), s.userId) };
            },

            "POST /api/junkies/squad/voice": async (req, body) => {
                const s = write(req); joined(s); const q = db.gjSquad(id(body.id)); if (!q || q.over) throw new HttpError(404, "That squad is over."); if (!q.members.includes(s.userId)) throw new HttpError(403, "Join the squad first.");
                if (!rooms || !settings().voice) throw new HttpError(503, "Voice channels are off right now."); if (!onDiscord(s.userId)) throw new HttpError(403, "Voice is on Discord. Sign in with Discord to use it."); if (!voiceTime(q)) throw new HttpError(400, "You can open voice half an hour before it starts.");
                if (rooms.alive(q.room)) return { url: q.room_url };
                // two people pressing it at once still get one channel
                if (!opening.has(q.id)) opening.set(q.id, rooms.open({ title: q.title, size: q.size, appid: q.appid, members: q.members.filter(onDiscord), hostId: s.userId }).then(r => { db.gjSquadRoom(q.id, r.id, r.url); for (const m of q.members) if (m !== s.userId) notifySocial(m, { title: `Voice is open for ${q.title}`, body: `${authorCard(s.userId).name} opened a channel for your squad`, url: "/junkies/squads" }); return r; }).finally(() => opening.delete(q.id)));
                try { return { url: (await opening.get(q.id)).url }; } catch (e) { log(`[junkies] squad room: ${e.message}`); throw new HttpError(503, e.name === "UserError" ? e.message : "Discord didn't answer. Try again in a minute."); }
            },

            // ---- crews
            "GET /api/junkies/crews": async (req, _b, url) => { const me = read(req); return { mine: me ? db.gjCrews({ member: me }).map(crewCard) : [], all: db.gjCrews({ q: (url.searchParams.get("q") ?? "").slice(0, 40).replace(/[%_]/g, "") }).map(crewCard), icons: CREW_ICONS }; },
            "GET /api/junkies/crew": async (req, _b, url) => {
                const me = read(req), c = crewOf(url.searchParams.get("slug")), role = me ? db.gjCrewRole(c.id, me) : null, boss2 = role === "owner" || role === "mod", people = db.gjCrewPeople(c.id);
                return { crew: crewCard(c), role, people: people.filter(p => p.role !== "asked").map(p => ({ ...card(p.discord_id), role: p.role })), asked: boss2 ? people.filter(p => p.role === "asked").map(p => card(p.discord_id)) : [], games: db.gjCrewGames(c.id), week: db.gjCrewWeek(c.id).map(w => ({ by: card(w.discord_id), n: Math.round(w.n / 6) / 10 })), squads: db.gjSquads({ crew: c.id }).map(q => squadView(q, me)), icons: CREW_ICONS };
            },
            "POST /api/junkies/crew": async (req, body) => {
                const s = write(req); mayPost(s); joined(s); const v = await crewInput(s, body);
                if (body.slug) { const c = crewOf(body.slug); if (db.gjCrewRole(c.id, s.userId) !== "owner") throw new HttpError(403, "Only the owner can change this."); db.gjCrewEdit(c.id, v); return { slug: c.slug }; }
                if (db.gjCrews({ member: s.userId }).filter(c => c.owner_id === s.userId).length >= 3) throw new HttpError(400, "You can run three crews at a time.");
                const slug = v.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32); if (slug.length < 3) throw new HttpError(400, "Use some letters or numbers in the name."); if (/^\d+$/.test(slug) || db.gjCrew(slug)) throw new HttpError(409, "That name's taken. Try another.");
                db.gjCrewMake(s.userId, { ...v, slug }); return { slug };
            },
            "POST /api/junkies/crew/join": async (req, body) => {
                const s = write(req); joined(s); const c = crewOf(body.slug), role = db.gjCrewRole(c.id, s.userId);
                if (body.on === false) { if (role === "owner") throw new HttpError(400, "Hand the crew to someone else first, or close it."); db.gjCrewLeave(c.id, s.userId); return { role: null }; }
                if (role) return { role }; if (db.blockedEither(s.userId, c.owner_id)) throw new HttpError(403, "You can't join this crew."); if (c.members >= 500) throw new HttpError(400, "That crew is full.");
                const as = c.closed ? "asked" : "member"; db.gjCrewJoin(c.id, s.userId, as); notifySocial(c.owner_id, { title: `${authorCard(s.userId).name} ${c.closed ? "wants to join" : "joined"} ${c.name}`, url: `/junkies/crews/${c.slug}` }); return { role: as };
            },
            "POST /api/junkies/crew/member": async (req, body) => {
                const s = write(req), c = crewOf(body.slug), mine = db.gjCrewRole(c.id, s.userId), o = db.getProfileBySlug(String(body.who ?? "").toLowerCase()), theirs = o ? db.gjCrewRole(c.id, o.discord_id) : null;
                if (!["owner", "mod"].includes(mine)) throw new HttpError(403, "Only the people running this crew can do that."); if (!theirs || theirs === "owner" || o.discord_id === s.userId) throw new HttpError(400, "You can't change that person.");
                if (body.action === "let") { if (theirs === "asked") { db.gjCrewJoin(c.id, o.discord_id); notifySocial(o.discord_id, { title: `You're in ${c.name}`, url: `/junkies/crews/${c.slug}` }); } }
                else if (body.action === "remove") { if (theirs === "mod" && mine !== "owner") throw new HttpError(403, "Only the owner can remove a mod."); db.gjCrewLeave(c.id, o.discord_id); }
                else if (mine !== "owner") throw new HttpError(403, "Only the owner can do that."); else if (body.action === "mod" || body.action === "member") { if (theirs === "asked") throw new HttpError(400, "Let them in first."); db.gjCrewJoin(c.id, o.discord_id, body.action); } else throw new HttpError(400, "Pick what to do.");
                return { done: true };
            },
            "POST /api/junkies/crew/close": async (req, body) => { const s = write(req), c = crewOf(body.slug); if (db.gjCrewRole(c.id, s.userId) !== "owner" && !isOwner(s)) throw new HttpError(403, "Only the owner can close it."); db.gjCrewDrop(c.id); return { closed: true }; },

            // ---- your week and stickers
            "GET /api/junkies/week": async req => { const s = session(req); return { by: card(s.userId), ...db.gjWeek(s.userId) }; },
            "GET /api/junkies/year": async (req, _b, url) => {
                const s = session(req), t = new Date(now()), this_ = t.getUTCFullYear(), dflt = t.getUTCMonth() === 0 && t.getUTCDate() < 26 ? this_ - 1 : this_, q = Number(url.searchParams.get("y")), y = Number.isInteger(q) && q >= 2024 && q <= this_ ? q : dflt;
                const d = yearOf(s.userId, y), first = db.playtimeLog(s.userId).reduce((a, r) => !a || r.day < a ? r.day : a, null);
                const more = db.gjYear(s.userId, y); if (more.arcade?.top) more.arcade.top.name = gameName(more.arcade.top.game);
                return { by: card(s.userId), year: y, years: [this_ - 1, this_].filter(v => first && Number(first.slice(0, 4)) <= v), steam: Boolean(db.getSteamLink(s.userId)), since: first?.startsWith(String(y)) ? first : null, play: d, ...more };
            },
            "GET /api/junkies/stickers": async (req, _b, url) => { const { who, mine } = owner(req, url.searchParams.get("slug")); return { mine, by: authorCard(who), stickers: stickersOf(db.gjCounts(who), db.gjExtras(who)) }; },

            // ---- prices. The numbers come from the host's own price pages; this only finds which game they mean.
            "GET /api/junkies/price": async (req, _b, url) => { read(req); const appid = id(url.searchParams.get("id")); if (!appid) throw new HttpError(400, "Which game?"); return { id: await cat.kept(`itad:${appid}`, 7 * DAY, async () => (await itad.lookupShopIds(61, [`app/${appid}`])).get(`app/${appid}`) ?? "").catch(() => "") || null }; },

            // ---- a person
            "GET /api/junkies/person": async (req, _b, url) => {
                const me = read(req), o = slugOwner(url.searchParams.get("slug")), who = o.discord_id, open = db.gjIsOpen(who) || who === me, c = open ? db.gjCounts(who) : null;
                const s = open ? shelfOf(who) : null; if (s && who === me) learn(s.paused);
                const t = open ? db.gjTrophies(who) : null, pc = open ? db.boosterOf(who) : null;
                return { now: open ? await nowFor(who, who === me) : null, town: open ? townOf(who) : null, rig: pc?.rig ?? null, session: pc?.last ?? null, by: card(who), mine: who === me, open, bio: db.gjPerson(who)?.bio ?? "", followCount: db.followCounts(who), following: me ? db.isFollowing(me, who) : false, followsYou: me ? db.isFollowing(who, me) : false,
                    mayDm: me ? db.gjMayDm(me, who) : false, page: pageOf(who, me, open), shared: me && me !== who && open ? (() => { const a = new Set(db.listLibrary(me).map(g => g.appid).filter(Boolean)); return db.listLibrary(who).filter(g => a.has(g.appid)).length; })() : 0, counts: c, level: open ? level(who) : null, playing: s?.playing.slice(0, 6) ?? [], shelves: s ? Object.fromEntries(SHELVES.map(k => [k, s[k].length])) : null, rare: t?.rare.slice(0, 8) ?? [], stickers: open ? stickersOf(c, db.gjExtras(who)).filter(x => x.got) : [], crews: db.gjCrews({ member: who }).filter(k => db.gjCrewRole(k.id, who) !== "asked").map(crewCard), days: open ? db.gjDays(who) : [], since: db.gjPerson(who)?.joined ?? null, list: open ? { year: listYear(), games: listOf(who, listYear(), who === me) } : null };
            },
            "GET /api/junkies/shelf": async (req, _b, url) => {
                const { who, mine } = owner(req, url.searchParams.get("slug")), s = shelfOf(who); if (mine) learn(s.paused);
                return { mine, by: authorCard(who), shelves: Object.fromEntries(SHELVES.map(k => [k, { n: s[k].length, games: s[k].slice(0, 240) }])), synced: db.getSteamLink(who)?.synced_at ?? null };
            },
            "POST /api/junkies/shelf": async (req, body) => {
                const s = write(req), appid = id(body.appid), shelf = body.shelf ?? null;
                if (!appid || (shelf !== null && !SHELVES.includes(shelf))) throw new HttpError(400, "Pick a shelf.");
                const g = rowOf(s.userId, appid), title = g?.title ?? (await cat.game(appid))?.title; if (!title) throw new HttpError(404, "I couldn't find that game on Steam.");
                db.gjPick(s.userId, appid, title, shelf);
                if (g && LIB_FOR[shelf]) db.setLibraryStatus(s.userId, g.itad_id, LIB_FOR[shelf]);
                let alert = false;
                if (shelf === "wishlist" && !g) try { const itadId = (await itad.lookupShopIds(61, [`app/${appid}`])).get(`app/${appid}`); if (itadId) alert = db.addItems(s.userId, [{ itad_id: itadId, title, appid }]).added > 0; } catch { /* still on the shelf here, just without a price alert */ }
                levels.delete(s.userId); settle(s.userId);
                return { shelf, alert };
            },
            "GET /api/junkies/trophies": async (req, _b, url) => { const { who, mine } = owner(req, url.searchParams.get("slug")); return { mine, by: authorCard(who), counts: db.gjCounts(who), ...db.gjTrophies(who) }; },

            "GET /api/junkies/follows": async (req, _b, url) => { const me = read(req), o = slugOwner(url.searchParams.get("slug")).discord_id; return { by: authorCard(o), people: peopleList(url.searchParams.get("way") === "following" ? db.listFollowing(o).filter(p => p.slug && p.open) : db.listFollowers(o), me) }; },

            // ---- messages
            "GET /api/junkies/dms": async req => { const s = session(req); return { chats: db.gjDmList(s.userId).map(m => ({ with: card(m.other), body: m.body || (m.game ? "Sent a game" : ""), mine: m.from_id === s.userId, at: m.at, unread: m.unread })).filter(c => c.with.slug) }; },
            "GET /api/junkies/dm": async (req, _b, url) => {
                const s = session(req), o = slugOwner(url.searchParams.get("slug")).discord_id, after = Number(url.searchParams.get("after")) || 0;
                if (db.blockedEither(s.userId, o)) throw new HttpError(403, "You can't message this person.");
                const list = db.gjDmThread(s.userId, o, { after, before: id(url.searchParams.get("before")) }); if (list.some(m => m.to_id === s.userId && !m.seen)) db.gjDmSeen(s.userId, o);
                return { with: card(o), may: db.gjMayDm(s.userId, o), seen: db.gjDmLastSeen(s.userId, o), messages: list.map(m => ({ id: m.id, mine: m.from_id === s.userId, body: m.body, appid: m.appid, game: m.game, at: m.at })) };
            },
            "POST /api/junkies/dm": async (req, body) => {
                const s = write(req); mayPost(s); const o = slugOwner(body.slug).discord_id;
                if (db.isSocialBanned(s.userId)) throw new HttpError(403, "Posting is turned off for your account.");
                if (!db.gjMayDm(s.userId, o)) throw new HttpError(403, "You can message each other once you both follow each other.");
                if (db.gjDmRecent(s.userId) >= 20) throw new HttpError(429, "Slow down a little.");
                const g = id(body.appid) ? await cat.game(id(body.appid)) : null, c = g && !String(body.body ?? "").trim() ? { text: "" } : cleanPostText(body.body, 1000); if (c.error) throw new HttpError(400, c.error); allowed(s, c.text);
                const first = !db.gjDmThread(s.userId, o).some(m => m.from_id === s.userId && now() - m.at < 3600_000), mid = db.gjDmSend(s.userId, o, c.text, g);
                if (first) notifySocial(o, { title: `${authorCard(s.userId).name} sent you a message`, url: `/junkies/messages/${authorCard(s.userId).slug}` });
                return { id: mid, at: now() };
            },
            "POST /api/junkies/dm/delete": async (req, body) => { const s = write(req); if (!db.gjDmDelete(s.userId, id(body.id))) throw new HttpError(404, "That message is gone."); return { deleted: true }; },
            "POST /api/junkies/dm/report": async (req, body) => { const s = write(req); if (!db.gjDmReport(s.userId, id(body.id), body.reason)) throw new HttpError(404, "That message is gone."); return { reported: true }; },

            // ---- games
            "GET /api/junkies/search": async (req, _b, url) => {
                const me = read(req), q = String(url.searchParams.get("q") ?? "").trim().slice(0, 60); if (q.length < 2) return { games: [], people: [] };
                const l = q.toLowerCase().replace(/^@/, ""), people = url.searchParams.get("games") ? [] : db.publicProfileIds().map(p => ({ id: p, ...authorCard(p) })).filter(p => p.slug && (p.slug.includes(l) || p.name.toLowerCase().includes(l))).slice(0, 8).map(({ id: p, ...c }) => ({ ...c, following: me ? db.isFollowing(me, p) : false }));
                const own = me ? db.listLibrary(me).filter(g => g.appid && g.title.toLowerCase().includes(l)).sort((a, b) => (b.minutes ?? 0) - (a.minutes ?? 0)).slice(0, 5).map(g => ({ appid: g.appid, title: g.title, own: true })) : [];
                const found = await cat.search(q).catch(() => []), have = new Set(own.map(g => g.appid));
                return { games: [...own, ...(found ?? []).filter(g => !have.has(g.appid))].slice(0, 12), people };
            },
            "GET /api/junkies/discover": async req => {
                read(req); const q = p => p.catch(() => []);
                const [charts, soon, fresh] = await Promise.all([q(cat.charts()), q(cat.soon()), q(cat.fresh())]);
                return { charts: charts ?? [], soon: soon ?? [], fresh: fresh ?? [], playing: busy(14), wanted: db.gjWanted(14), loved: db.gjLoved(14).map(g => ({ ...g, score: Math.round(g.score * 10) / 10 })), talked: db.trendingGames(now() - 14 * DAY, 14).map(g => ({ appid: g.appid, title: g.game, people: g.people, posts: g.posts })) };
            },
            "GET /api/junkies/game": async (req, _b, url) => {
                const me = read(req), appid = id(url.searchParams.get("id")), g = appid ? await cat.game(appid) : null; if (!g) throw new HttpError(404, "I couldn't find that game on Steam.");
                const facts = await Promise.race([Promise.resolve(gameFacts(appid)).catch(() => null), new Promise(r => { const t = setTimeout(() => r(null), 2500); t.unref?.(); })]);
                const row = me ? rowOf(me, appid) : null, pick = me ? db.gjPicks(me).get(appid) : null;
                const mine = me ? { own: Boolean(row), ...(row ? { minutes: row.minutes ?? 0, last: row.last_played, done: row.ach_done, total: row.ach_total, ...autoShelf(row, { now: now(), picked: pick?.shelf ?? null, mainHours: facts?.hours?.main ?? null }) } : { shelf: pick?.shelf ?? (db.listItems(me).some(i => i.appid === appid) ? "wishlist" : null) }), rating: db.gjRating(me, appid) } : null;
                return { game: { appid, title: g.title, about: g.about, devs: g.devs, released: g.released, soon: g.soon, when: g.when, steam: g.steam, price: g.price, shots: g.adult ? [] : g.shots }, hours: facts?.hours ?? null, critic: facts?.critic ?? null, players: facts?.players ?? null, mine, stats: db.gjGameStats(appid),
                    reviews: db.gjReviews(appid, me).map(({ discord_id, ...r }) => ({ ...r, by: card(discord_id), own: discord_id === me, label: SCORES[r.score] })), people: db.gjGamePeople(appid, me).map(({ discord_id, fol: _f, ...p }) => ({ ...p, by: card(discord_id) })), scores: SCORES };
            },
            "GET /api/junkies/achievements": async (req, _b, url) => {
                const me = read(req), appid = id(url.searchParams.get("id")); if (!appid) throw new HttpError(400, "Which game?");
                const l = me && rowOf(me, appid) ? db.getSteamLink(me) : null;
                return { list: (await trophyList(appid, l?.steamid ?? null).catch(() => null)) ?? [], mine: Boolean(l) };
            },
            "POST /api/junkies/rate": async (req, body) => {
                const s = write(req), appid = id(body.appid), score = Number(body.score);
                if (body.score === null) { db.gjUnrate(s.userId, appid); return { rating: null }; }
                if (!appid || !SCORES[score]) throw new HttpError(400, "Pick a rating.");
                const g = rowOf(s.userId, appid), title = g?.title ?? (await cat.game(appid))?.title; if (!title) throw new HttpError(404, "I couldn't find that game on Steam.");
                let text = String(body.body ?? "").trim();
                if (text) { mayPost(s); allowed(s, text); const c = cleanPostText(text, 1000); if (c.error) throw new HttpError(400, c.error); if (db.isSocialBanned(s.userId)) throw new HttpError(403, "Posting is turned off for your account."); text = c.text; }
                db.gjRate(s.userId, appid, title, score, text, g?.minutes ?? null);
                if (text && db.gjPerson(s.userId)) db.gjReviewPost(s.userId, { appid, title, score, body: text });
                levels.delete(s.userId);
                return { rating: db.gjRating(s.userId, appid) };
            },
            "POST /api/junkies/helpful": async (req, body) => { const s = write(req), o = slugOwner(body.slug); if (o.discord_id === s.userId) throw new HttpError(400, "That's your own review."); if (!db.gjRating(o.discord_id, id(body.appid))) throw new HttpError(404, "That review is gone."); return { on: db.gjHelpful(o.discord_id, id(body.appid), s.userId) }; },
            // Games you've really played and haven't rated, most recent first. No searching for them.
            "GET /api/junkies/torate": async req => {
                const s = session(req), rated = new Set(db.gjRatings(s.userId).map(r => r.appid));
                const list = gamesOf(s.userId).filter(g => (g.minutes ?? 0) >= 120 && !rated.has(g.appid)).sort((a, b) => (b.last_played ?? 0) - (a.last_played ?? 0) || b.minutes - a.minutes);
                return { games: list.slice(0, 60).map(g => ({ appid: g.appid, title: g.title, minutes: g.minutes, last: g.last_played, done: g.ach_done, total: g.ach_total })), left: list.length, rated: rated.size, mine: db.gjRatings(s.userId), scores: SCORES };
            },

            // ---- the year's list
            "GET /api/junkies/list": async (req, _b, url) => {
                const year = listYear(), q = url.searchParams.get("slug"), me = read(req); if (!q && !me) return { year, max: LIST_MAX, by: null, mine: false, games: [], others: db.gjListers(year).map(r => ({ by: card(r.discord_id), n: r.n, done: r.done })) };
                const { who, mine } = q ? owner(req, q) : { who: me, mine: true }; const games = listOf(who, year, mine);
                return { year, max: LIST_MAX, by: card(who), mine, games, others: db.gjListers(year).filter(r => r.discord_id !== who).map(r => ({ by: card(r.discord_id), n: r.n, done: r.done })), ideas: mine && games.length < LIST_MAX ? ideasFor(who, games) : [] };
            },
            "POST /api/junkies/list": async (req, body) => {
                const s = write(req), year = listYear(), appid = id(body.appid); if (!appid) throw new HttpError(400, "Which game?"); const L = db.gjList(s.userId, year);
                if (body.drop) { db.gjListDrop(s.userId, year, appid); return { games: listOf(s.userId, year, true) }; }
                if (body.done !== undefined) { return { games: tickList(s.userId, appid, body.done === true).games }; }
                if (L.length >= LIST_MAX) throw new HttpError(400, `Twelve's the limit. That's one a month.`); if (L.some(g => g.appid === appid)) throw new HttpError(400, "That one's on your list already.");
                const own = rowOf(s.userId, appid), title = own?.title ?? (await cat.game(appid).catch(() => null))?.title; if (!title) throw new HttpError(400, "Couldn't find that game on Steam."); if (beat(own)) throw new HttpError(400, "You've already finished that one.");
                db.gjListAdd(s.userId, year, { appid, title }); if (L.length + 1 === 3 && db.gjPerson(s.userId)) db.gjListPost(s.userId, "gjlist", String(year), { year }); return { games: listOf(s.userId, year, true) };
            },
            // ---- runs
            "GET /api/junkies/runs": async req => {
                const me = read(req), mine = me ? settle(me) : [], libs = new Map();
                const live = db.gjRunsLive(20).filter(r => r.discord_id !== me).map(r => { if (!libs.has(r.discord_id)) libs.set(r.discord_id, new Map(db.listLibrary(r.discord_id).filter(g => g.appid).map(g => [g.appid, g]))); return { ...runView(r, libs.get(r.discord_id)), by: card(r.discord_id) }; });
                const ideas = me ? db.gjTrophies(me).close.slice(0, 6).map(g => ({ appid: g.appid, title: g.title, left: g.ach_total - g.ach_done, minutes: g.minutes })) : [];
                return { mine, live, ideas, goals: GOALS };
            },
            "POST /api/junkies/run": async (req, body) => {
                const s = write(req), appid = id(body.appid), days = Math.round(Number(body.days)), g = rowOf(s.userId, appid);
                if (!g) throw new HttpError(400, "Pick a game from your Steam library, so it can keep score.");
                if (!GOALS[body.goal] || !(days >= 1 && days <= 90)) throw new HttpError(400, "Pick a goal and up to 90 days.");
                if (body.goal === "perfect" && !(g.ach_total > 0)) throw new HttpError(400, "That game has no achievements, or they haven't been read yet.");
                if (runView({ appid, goal: body.goal, minutes: g.minutes ?? 0, ach: g.ach_done ?? 0 }, new Map([[appid, g]])).won) throw new HttpError(400, "You've already done that one.");
                const open = db.gjRuns(s.userId).filter(r => r.done === null); if (open.length >= 3) throw new HttpError(400, "Three runs at a time. Finish one first."); if (open.some(r => r.appid === appid)) throw new HttpError(400, "You already have a run going on that game.");
                const r = { appid, title: g.title, goal: body.goal, minutes: g.minutes ?? 0, ach: g.ach_done ?? 0, due: now() + days * DAY }, runId = db.gjRunStart(s.userId, r);
                if (db.gjPerson(s.userId)) db.gjRunPost(s.userId, { ...r, id: runId }, "gjrun");
                return { id: runId };
            },
            "POST /api/junkies/run/stop": async (req, body) => { const s = write(req), r = db.gjRuns(s.userId).find(x => x.id === Number(body.id)); if (!r || r.done !== null) throw new HttpError(404, "That run is over."); db.gjRunEnd(r.id, 0); return { stopped: true }; },

            "GET /api/junkies/boards": async req => { read(req); const b = db.gjBoard(10), f = l => l.map(r => ({ by: card(r.discord_id), n: r.n })); return { rare: f(b.rare), perfect: f(b.perfect), week: f(b.week) }; },

            // ---- arcade
            "GET /api/junkies/match": async (req, _b, url) => {
                const s = session(req), { who, mine } = owner(req, url.searchParams.get("slug")); if (mine) throw new HttpError(400, "That's you.");
                const a = new Map(gamesOf(s.userId).map(g => [g.appid, g])), b = new Map(gamesOf(who).map(g => [g.appid, g]));
                const w = g => Math.log1p((g?.minutes ?? 0) / 60), dot = [...a].reduce((t, [k, g]) => t + w(g) * w(b.get(k)), 0), len = m => Math.sqrt([...m.values()].reduce((t, g) => t + w(g) ** 2, 0));
                const cos = dot / ((len(a) * len(b)) || 1), pick = g => ({ appid: g.appid, title: g.title });
                const both = [...a.values()].filter(g => b.has(g.appid) && g.minutes >= 60 && b.get(g.appid).minutes >= 60).map(g => ({ ...pick(g), you: g.minutes, them: b.get(g.appid).minutes })).sort((x, y) => Math.min(y.you, y.them) - Math.min(x.you, x.them));
                const rec = (from, to) => [...from.values()].filter(g => (g.minutes ?? 0) >= 600 && (to.get(g.appid)?.minutes ?? 0) < 60).sort((x, y) => y.minutes - x.minutes).slice(0, 6).map(g => ({ ...pick(g), minutes: g.minutes, own: to.has(g.appid) }));
                return { them: card(who), pct: Math.round(Math.min(1, Math.pow(cos, 0.6)) * 100), shared: [...a.keys()].filter(k => b.has(k)).length, both: both.slice(0, 8), forYou: rec(b, a), forThem: rec(a, b) };
            },
            "GET /api/junkies/rapsheet": async (req, _b, url) => {
                const { who, mine } = owner(req, url.searchParams.get("slug")), l = gamesOf(who), c = db.gjCounts(who); if (!l.length) throw new HttpError(404, "Link Steam first, so there's evidence.");
                const top = [...l].sort((a, b) => (b.minutes ?? 0) - (a.minutes ?? 0)), out = [], add = (charge, evidence) => out.push({ charge, evidence }), p = n => n.toLocaleString("en-US");
                const cold = l.filter(g => !(g.minutes > 0)), bail = l.filter(g => g.minutes > 0 && g.minutes < 60), one = top[0], near = db.gjTrophies(who).close[0], old = l.filter(g => g.minutes >= 1200 && g.last_played && now() - g.last_played > 730 * DAY).sort((a, b) => b.minutes - a.minutes)[0];
                if (cold.length > 4) add("Grand theft backlog", `${p(cold.length)} games owned and never opened`);
                if (one?.minutes >= 6000) add(`Living in ${one.title} without paying rent`, `${hrs(one.minutes)} on the clock`);
                if (bail.length > 4) add("Leaving the scene", `${p(bail.length)} games abandoned inside the first hour`);
                if (near) add("Attempted completion", `${near.ach_total - near.ach_done} short of every achievement in ${near.title}`);
                if (old) add("Desertion", `${hrs(old.minutes)} in ${old.title}, then not a word since ${new Date(old.last_played).getUTCFullYear()}`);
                if (c.rare >= 5) add("Possession of rare goods", `${p(c.rare)} achievements almost nobody has`);
                if (c.perfect) add("Compulsive cleaning", `${p(c.perfect)} ${c.perfect === 1 ? "game" : "games"} taken to 100%`);
                if (c.hours >= 1000) add("Repeat offender", `${p(c.hours)} hours in total, or ${p(Math.round(c.hours / 24))} straight days`);
                if (!out.length) add("Suspiciously clean", "Nothing on file. We're watching.");
                return { mine, by: authorCard(who), number: String(100000 + [...who].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 899999, 7)), charges: out.slice(0, 6), top: top.slice(0, 10).map(g => ({ appid: g.appid, title: g.title, minutes: g.minutes })), sentence: `${Math.max(1, Math.round(cold.length / 26))} ${Math.round(cold.length / 26) > 1 ? "years" : "year"} of backlog, one game every two weeks` };
            },
            "GET /api/junkies/daily": async req => { read(req); const d = await daily(); return { day: d.n, tries: 5 }; },
            "POST /api/junkies/daily": async (req, body) => {
                read(req); const d = await daily(), t = Number(body.try) || 1, g = await cat.game(d.appid), right = id(body.appid) === d.appid, done = right || t >= 5;
                if (Number(body.day) !== d.n) throw new HttpError(409, "There's a new game today. Reload the page.");
                const y = g?.released ? new Date(g.released).getUTCFullYear() : null, hints = [y ? `Came out in ${y}` : "No release date on file", g?.devs?.[0] ? `Made by ${g.devs[0]}` : null, g?.steam ? `${g.steam.pct}% of Steam reviews are positive` : null, g ? `Starts with ${g.title[0]}` : null];
                return { right, done, answer: done ? { appid: d.appid, title: g?.title ?? "" } : null, hint: done ? null : hints[t - 1] ?? null };
            },

            // ---- the admin panel. The host's own rules for /api/admin/ apply on top: who may open it, what they may change, and the log.
            "GET /api/admin/junkies": async req => { boss(req); return { stats: db.gjAdminStats(), settings: settings(), playing: busy(8), tags: db.gjTrends(8), log: (db.listAudit?.({ limit: 40, q: "junkies" }) ?? []).map(a => ({ at: a.at, what: a.action.replace(/^junkies\/?/, ""), target: a.target, detail: a.detail })) }; },
            "POST /api/admin/junkies/settings": async (req, body) => {
                boss(req); const v = {};
                for (const k of ["voice", "posting", "joining", "images", "clips", "polls"]) if (typeof body[k] === "boolean") v[k] = body[k];
                if (typeof body.notice === "string") v.notice = body.notice.replace(/\s+/g, " ").trim().slice(0, 200);
                if (Array.isArray(body.words)) v.words = [...new Set(body.words.map(w => flat(w).trim()).filter(w => w.length > 1 && w.length < 40))].slice(0, 300);
                if (body.featured !== undefined) { if (body.featured && !db.gjItem(id(body.featured), null)) throw new HttpError(404, "That post is gone or isn't public."); v.featured = body.featured ? id(body.featured) : null; }
                return { settings: saveSettings(v) };
            },
            "GET /api/admin/junkies/reports": async req => { boss(req); return { dms: db.gjDmReports().map(m => ({ id: m.id, by: card(m.author_id), from: card(m.reporter_id), body: m.body, reason: m.reason, at: m.at })), reports: db.listReports().map(({ author_id, ...r }) => ({ ...r, by: card(author_id), banned: db.isSocialBanned(author_id), item: db.getItem(r.feed_id) ? { image: db.gjItem(r.feed_id, author_id)?.image ?? null, game: db.getItem(r.feed_id).game } : null })) }; },
            "POST /api/admin/junkies/report": async (req, body) => {
                boss(req);
                if (body.dm) { const m = db.gjDmReports().find(x => x.id === Number(body.dm)); if (m && body.action === "ban") db.banPoster(m.author_id, "Reported messages"); db.gjDmReportDone(body.dm); return { done: true }; }
                const it = db.getItem(id(body.id));
                if (body.action === "keep") db.dismissReports(id(body.id));
                else if (body.action === "delete" || body.action === "ban") { if (it) { if (body.action === "ban") db.banPoster(it.discord_id, String(body.reason ?? "Reported posts")); remove(it); } else db.dismissReports(id(body.id)); }
                else throw new HttpError(400, "Pick what to do.");
                return { done: true };
            },
            "GET /api/admin/junkies/people": async (req, _b, url) => { boss(req); return { people: db.gjAdminPeople({ q: String(url.searchParams.get("q") ?? "").toLowerCase().slice(0, 30), sort: url.searchParams.get("sort") ?? "seen" }).map(({ discord_id, ...p }) => ({ ...p, by: card(discord_id), id: discord_id })) }; },
            "POST /api/admin/junkies/person": async (req, body) => {
                boss(req); const who = String(body.id ?? ""), p = db.gjPerson(who); if (!p) throw new HttpError(404, "They haven't joined.");
                if (body.ban !== undefined) { if (who === config.ownerId) throw new HttpError(400, "That's you."); if (body.ban) db.banPoster(who, String(body.reason ?? "").slice(0, 200)); else db.unbanPoster(who); }
                if (body.badge !== undefined) db.gjBadge(who, body.badge);
                return { banned: db.isSocialBanned(who), badge: db.gjPerson(who).badge };
            },
            "GET /api/admin/junkies/posts": async (req, _b, url) => { boss(req); const g = k => url.searchParams.get(k), a = g("author") ? db.getProfileBySlug(g("author").toLowerCase()) : null; if (g("author") && !a) return { posts: [] }; return { posts: db.gjAdminPosts({ q: (g("q") ?? "").slice(0, 60), author: a?.discord_id ?? null, hidden: g("hidden") === "1", before: id(g("before")) }).map(({ discord_id, ...p }) => ({ ...p, by: card(discord_id) })), featured: settings().featured }; },
            "POST /api/admin/junkies/post": async (req, body) => {
                boss(req); const it = db.getItem(id(body.id)); if (!it) throw new HttpError(404, "That post is gone.");
                if (body.action === "delete") remove(it); else if (body.action === "hide" || body.action === "show") db.gjHide(it.id, body.action === "hide"); else throw new HttpError(400, "Pick what to do.");
                return { done: true };
            },
            "GET /api/admin/junkies/groups": async (req, _b, url) => { boss(req); return { crews: db.gjCrews({ q: (url.searchParams.get("q") ?? "").slice(0, 40).replace(/[%_]/g, ""), limit: 100 }).map(crewCard), squads: db.gjSquads({ limit: 100 }).map(q => squadView(q, null)), cups: db.gjCups({ limit: 100 }).map(c => play.cupView(c.id, null)) }; },
            "POST /api/admin/junkies/group": async (req, body) => {
                boss(req);
                if (body.crew) { const c = db.gjCrew(String(body.crew)); if (!c) throw new HttpError(404, "That crew is gone."); db.gjCrewDrop(c.id); }
                else if (body.cup) { const c = db.gjCup(id(body.cup)); if (!c) throw new HttpError(404, "That cup is gone."); db.gjCupState(c.id, "off"); db.gjCupUnpost(c.id); }
                else { const q = db.gjSquad(id(body.squad)); if (!q) throw new HttpError(404, "That squad is gone."); db.gjSquadClose(q.id); }
                return { closed: true };
            },
            "GET /api/admin/junkies/daily": async req => { boss(req); const d = await daily(), ids = [-2, -1, 0, 1, 2, 3].map(o => ({ day: d.n + o, appid: Number(db.getMeta(`gjdaily:${d.n + o}`)) || null })), g = await cat.games(ids.map(x => x.appid).filter(Boolean)); return { today: d.n, days: ids.map(x => ({ ...x, title: x.appid ? g.get(x.appid)?.title ?? `App ${x.appid}` : null, date: (x.day * DAY) + 12 * 3600_000 })) }; },
            "POST /api/admin/junkies/daily": async (req, body) => { boss(req); const n = Number(body.day), g = await cat.game(id(body.appid)); if (!(n > dayNo())) throw new HttpError(400, "Only days that haven't started yet."); if (!g) throw new HttpError(404, "I couldn't find that game on Steam."); db.setMeta(`gjdaily:${n}`, String(g.appid)); return { title: g.title }; }
        }
    };
}
