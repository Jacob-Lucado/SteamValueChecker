// The dashboard's own core API: the signed-in member's account (/api/me, /api/mydata), the value checker, game pages,
// public profiles and wishlists, sales and free games, plus server insights for managers. Moved out of server.js, which
// hands over what these routes share.
import { pushEvent } from "../adminlog.js";
import { buyOrWait } from "../advice.js";
import { lookOf } from "../sitelooks.js";
import { isSupporter } from "../supporters.js";
import { CHANGELOG, LATEST } from "../changelog.js";
import { botInviteUrl } from "../community.js";
import { ALERT_TYPES, EXTENSION_LATEST, FANATICAL_GRABBER_URL, REGIONS, SUPPORT_PAGE_URL } from "../constants.js";
import { forYou } from "../foryou.js";
import { enrichFree, withOwnership } from "../freeinfo.js";
import { isDlc } from "../freemenu.js";
import { compareGiftRegions } from "../giftregion.js";
import { MAX_CLAIMS_PER_LIST, MAX_CLAIMS_TOTAL, accountOldEnough } from "../giftstore.js";
import { isHidden } from "../hidden.js";
import { CLEAR as CLEARABLE_DATA, groupFootprint } from "../mydata.js";
import { PANEL_AREAS } from "../paneluser.js";
import { playtestBoard } from "../playboard.js";
import { publicWishlist, setProfile as setProfilePage } from "../profile.js";
import { PROFILE_THEMES, buildProfile, withDefaults } from "../profilepage.js";
import { regionPrices } from "../regions.js";
import { freeArt } from "../render.js";
import { summarize } from "../report.js";
import { SALES_UPDATED, salesBefore, upcomingSales } from "../salescal.js";
import { ABOUT, HELP, PRIVACY } from "../text.js";
import { FixError, forgetFix, saveFix } from "../titlefix.js";
import { MAX_UPLOAD_CHARS, runValue } from "../value.js";
import { HttpError } from "./http.js";

export function createInsightRoutes({ insights, managerGuild, rest, session }) {
    return {
        // Server insights for managers: counts only, with channel names filled in for the busiest ones.
        "GET /api/insights": async (req, _b, url) => {
            const s = session(req);
            if (!insights) throw new HttpError(503, "Insights are not available right now.");
            const g = managerGuild(s, String(url.searchParams.get("guild") ?? ""));
            const days = [7, 30, 60].includes(Number(url.searchParams.get("days"))) ? Number(url.searchParams.get("days")) : 30;
            const r = insights.report(g.id, days);
            const names = new Map((await rest.listChannels(g.id).catch(() => [])).map(c => [c.id, c.name]));
            return { ...r, channels: r.channels.map(c => ({ name: names.get(c.channel_id) ?? null, messages: c.messages })) };
        }
    };
}

export function createCoreRoutes(ctx) {
    const { COOKIE, MAX_HISTORY_POINTS, adminOrigin, authorCard, botInfo, clientIp, config, cookies, cooldown, db, djsVersion, fx, getAbg, getNews, giftLimit, giveaways, isIndieDev, isOwner, isStaff, itad, lastRun, log, miscRoutes, modRoutes, musicOrigin, now, nowPlaying, num, origin, playRoutes, profileRoutes, publicSettings, rt, serversFor, session, sessions, setupSteps, sidKey, slugOwner, socialRead, softSession, status, steamFetch, supporters, toolsRoutes, userRow } = ctx;
    return {
        "GET /api/config": async () => ({
            notice: rt && rt.get("notice_text") ? { text: rt.get("notice_text"), level: rt.get("notice_level") } : null,
            regions: REGIONS, alertTypes: ALERT_TYPES, fanaticalUrl: FANATICAL_GRABBER_URL, tipUrl: SUPPORT_PAGE_URL,
            siteUrl: origin, musicUrl: musicOrigin ? musicOrigin + "/" : origin + "/music",
            help: HELP, about: ABOUT, extension: { latest: process.env.EXTENSION_LATEST || EXTENSION_LATEST },
            privacy: PRIVACY.split("\n").filter(l => !/github\.com/i.test(l)).join("\n"), maxUploadChars: MAX_UPLOAD_CHARS,
            // View Channel + Send Messages + Embed Links, the least the bot needs to post alerts
            userInstallUrl: config.clientId
                ? `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(config.clientId)}&integration_type=1&scope=applications.commands`
                : null,
            inviteUrl: config.clientId
                ? botInviteUrl(config.clientId)
                : null,
            supportUrl: config.mainGuild?.inviteUrl() ?? null,
            keyShop: Boolean(ctx.keyShops?.open())
        }),

        ...miscRoutes,
        // The numbers on the Owner page: every update so far, since the first one.
        // Changes with every update to the site, so an open tab can tell it is out of date.
        "GET /api/build": async () => ({ build: ctx.buildId?.() ?? "0" }),
        "GET /api/public/owner": async () => {
            const first = Date.parse(CHANGELOG.at(-1).date), x = botInfo ? botInfo() : null;
            return { updates: CHANGELOG.length, days: Math.max(1, Math.round((Date.now() - first) / 86400_000)), servers: x?.servers ?? null, vote: config.clientId ? `https://top.gg/bot/${encodeURIComponent(config.clientId)}/vote` : null };
        },
        "GET /api/me": async (req, _b, url) => {
            // The page asks with ?soft=1 on load. Signed out is then an ordinary answer instead of a 401, so visitors' consoles stay clean.
            if (url.searchParams.get("soft") === "1" && !softSession(req) && !sessions.get(cookies(req)[COOKIE])) return { user: null, signedOut: true };
            const s = session(req);
            const panel = isOwner(s) ? null : db.getAdminAccess(s.userId);
            const panelInfo = panel ? { kind: panel.kind, edit: panel.edit, areas: PANEL_AREAS.map(a => a.id) } : null;
            if (s.subAdmin) return { user: { id: s.userId, username: s.username, avatar: null }, settings: {}, games: 0, servers: [], isOwner: false, panel: panelInfo, adminOnly: true, steamOnly: false, unread: 0, bugsNew: 0, steam: { linked: false }, setup: [] };
            const u = userRow(s);
            return {
                user: { id: s.userId, username: s.username, avatar: s.avatar },
                settings: publicSettings(u), look: lookOf(db, s.userId), supporter: isSupporter(db, s.userId),
                games: db.countItems(s.userId),
                servers: serversFor(s, u),
                isOwner: isOwner(s),
                indieDev: isOwner(s) || isIndieDev(s.userId),
                panel: panelInfo,
                musicUrl: musicOrigin ? musicOrigin + "/" : origin + "/music",
                adminUrl: isOwner(s) || panel ? (adminOrigin ? adminOrigin + "/" : origin + "/admin") : null,
                steamOnly: Boolean(s.steamOnly),
                adminOnly: Boolean(s.adminOnly),
                giveaways: Boolean(giveaways),
                library: db.countLibrary(s.userId),
                unread: db.unreadNotifications(s.userId),
                bugsNew: isOwner(s) ? db.countNewHelp(Number(db.getMeta("bugs_seen") ?? 0)) : 0,
                news: u.seen_version === LATEST ? null : LATEST,
                newsTitle: CHANGELOG[0]?.title ?? null,
                tour: !u.welcomed,
                staffAsk: Boolean(ctx.staffApps?.isOn()) && !isOwner(s) && !s.steamOnly && !db.getStaffApp(s.userId),
                steam: (l => l ? { linked: true, verified: Boolean(l.verified), synced: Boolean(l.synced_at) } : { linked: false })(db.getSteamLink(s.userId)),
                setup: setupSteps(s, u)
            };
        },







        // Corrections for the value checker: "when I type this, I mean that game".
        "GET /api/value/fixes": async req => ({ fixes: db.listTitleFixes(session(req).userId).map(f => ({ typed: f.typed, title: f.title })) }),
        "POST /api/value/fix": async (req, body) => {
            const s = session(req);
            cooldown(s.userId, "valuefix", 2_000);
            try { return { ok: true, ...(await saveFix({ itad, db, userId: s.userId, typed: body.typed, game: body.game })) }; }
            catch (err) { if (err instanceof FixError) throw new HttpError(400, err.message); throw err; }
        },
        "POST /api/value/fix/remove": async (req, body) => ({ ok: forgetFix({ db, userId: session(req).userId, typed: body.typed }) }),
        "POST /api/value": async (req, body) => {
            const s = session(req);
            cooldown(s.userId, "value");
            try {
                return await runValue({
                    itad, db, userId: s.userId,
                    typed: String(body.titles ?? "").slice(0, 20_000),
                    upload: body.file && typeof body.file === "object" ? { name: String(body.file.name ?? ""), text: String(body.file.text ?? "") } : null,
                    paid: num(body.paid),
                    region: REGIONS.some(r => r.value === body.region) ? body.region : "US",
                    stores: body.stores === "major" ? "major" : "all",
                    sort: String(body.sort ?? "input")
                });
            } catch (err) {
                lastRun.delete(`value:${s.userId}`);
                throw err;
            }
        },










        "GET /api/public/supporters": async () => ({ wall: supporters ? supporters.wall() : [] }),


















        // One page per game: prices, a year of history with the buy-now-or-wait verdict, bundles, free offers and server interest.
        "GET /api/game": async (req, _b, url) => {
            const s = session(req);
            const id = String(url.searchParams.get("id") ?? "");
            if (!/^[0-9a-f-]{20,40}$/i.test(id)) throw new HttpError(400, "That is not a game id.");
            cooldown(s.userId, "gamepage");
            const u = userRow(s);
            const info = await itad.getTitle(id);
            if (!info) throw new HttpError(404, "That game was not found.");
            const [prices, history, bundles, giveaways] = await Promise.all([
                itad.getPrices([id], u.region).catch(() => new Map()),
                itad.getHistory(id, u.region).catch(() => []),
                itad.getBundles([id], u.region).catch(() => new Map()),
                itad.getGiveaways().catch(() => new Map())
            ]);
            const sum = summarize(prices.get(id), { majorOnly: u.stores === "major" });
            const cur = sum.currency || "USD";
            const fmt = n => { try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(n); } catch { return String(n); } };
            const nowPrice = sum.best?.price ?? null;
            const step = Math.max(1, Math.ceil(history.length / MAX_HISTORY_POINTS)), keys = await ctx.keyShops?.offers(info.title, { region: u.region, currency: cur }) ?? [];
            const points = history.filter((_, i) => i % step === 0 || i === history.length - 1).map(p => ({ t: p.t, price: p.price }));
            if (points.length && nowPrice !== null && Date.now() - points.at(-1).t > 3600_000) points.push({ t: Date.now(), price: nowPrice }); // the line runs up to today, even when the price never moved
            const stores = (prices.get(id)?.deals ?? []).filter(d => Number.isFinite(d?.price?.amount) && /^https:\/\//i.test(d.url ?? "")).sort((a, b) => a.price.amount - b.price.amount).slice(0, 12).map(d => ({ shop: d.shop?.name ?? "Store", price: d.price.amount, regular: d.regular?.amount ?? null, url: d.url }));
            const watchers = u.guild_id ? db.sharedWatchedItems(u.guild_id).find(w => w.itad_id === id)?.watchers ?? 0 : 0;
            return {
                id, title: info.title, appid: info.appid ?? null, release: info.release ?? null, currency: cur,
                price: nowPrice, shop: sum.best?.shop ?? null, url: /^https:\/\//i.test(sum.best?.url ?? "") ? sum.best.url : null,
                steam: sum.steam, msrp: sum.msrp, atl: sum.atl, low1y: sum.low1y, low3m: sum.low3m,
                points, stores, keys: keys.map(k => ({ store: k.store, official: k.official, price: k.price, about: k.about, url: k.url })),
                advice: nowPrice !== null ? buyOrWait(history, nowPrice, { sales: upcomingSales(Date.now()), past: salesBefore(), money: fmt }) : null,
                bundles: (bundles.get(id) ?? []).slice(0, 5).map(b => ({ title: b.title, shop: b.shop, price: b.price, currency: b.currency, expiry: b.expiry, url: /^https:\/\//i.test(b.url ?? "") ? b.url : null })),
                free: (giveaways.get(id) ?? []).slice(0, 3).map(g => ({ title: g.title, shop: g.shop, expiry: g.expiry, url: /^https:\/\//i.test(g.url ?? "") ? g.url : null })),
                onWishlist: db.listItems(s.userId).some(g => g.itad_id === id), inLibrary: db.listLibrary(s.userId).some(g => g.itad_id === id),
                watchers
            };
        },

        ...profileRoutes,
        ...toolsRoutes,








        // Deals picked for you: discounts ranked by taste and wishlist. `pending` = games still waiting for genres; the page asks again.
        "GET /api/foryou": async (req) => {
            const s = session(req);
            const u = userRow(s);
            cooldown(s.userId, "foryou");
            return await forYou({ db, itad, userId: s.userId, user: u, fetchImpl: steamFetch ?? globalThis.fetch });
        },



















        ...playRoutes,







        ...modRoutes,



        // ----- free games right now, grouped by platform -----
        // Live numbers for the About panel. Aggregate only, so it is open to everyone like the Help page.
        "GET /api/about": async () => {
            // A count only: shown on the home page as "N free offers live right now". Every page asks for this before it draws,
            // so it never waits on another site: a slow answer is kept for the next visitor, and this one gets the last count.
            const fresh = Promise.resolve().then(() => itad.getGiveawayList()).then(l => { const n = l.filter(g => /^https:\/\//i.test(g.url ?? "")).length; if (String(n) !== db.getMeta("free_now")) db.setMeta("free_now", String(n)); return n; }).catch(() => null);
            let timer; const quick = await Promise.race([fresh, new Promise(r => { timer = setTimeout(r, 300, null); })]); clearTimeout(timer);
            const freeNow = quick ?? (db.getMeta("free_now") === null ? null : Number(db.getMeta("free_now")));
            return { about: botInfo ? botInfo() : null, creator: config.creator ?? null, freeNow };
        },

        // Public, like /bot about: aggregate health only, nothing about any person.
        "GET /api/status": async () => {
            if (!status) throw new HttpError(404, "Status is not available.");
            const info = botInfo ? botInfo() : null, mem = process.memoryUsage();
            return {
                ...status.snapshot(),
                telemetry: {
                    version: info?.version ?? null, node: process.version, discordjs: djsVersion, uptime: info?.uptime ?? null, pingMs: info?.pingMs ?? null,
                    heapMb: Math.round(mem.heapUsed / 1048576), rssMb: Math.round(mem.rss / 1048576), region: process.env.FLY_REGION ?? null
                },
                stats: info ? { servers: info.servers, members: info.members, gamesWatched: info.gamesWatched, alerts24h: info.alerts24h } : null
            };
        },

        // Public on purpose: anyone with the link sees what the owner chose to show, and only that.
        "GET /api/public/profile": async (req, _b, url) => {
            const owner = db.getProfileBySlug(String(url.searchParams.get("slug") ?? "").toLowerCase());
            if (!owner || !owner.profile_public || db.getProfileData(owner.discord_id).blocked) throw new HttpError(404, "That page does not exist or is private.");
            if (rt && !rt.get("profiles_enabled") && !(softSession(req)?.userId === owner.discord_id)) throw new HttpError(404, "Profile pages are switched off for now. Check back later.");
            const sess = softSession(req);
            const mine = Boolean(sess && sess.userId === owner.discord_id);
            const sameServer = Boolean(mine || (sess && owner.guild_id && !isHidden(owner.guild_id) && sess.guilds.some(g => g.id === owner.guild_id)));
            const profile = await buildProfile({ db, itad, nowPlaying }, owner, { owner: mine, sameServer }, { viewerId: sess?.userId ?? null });
            if (rt && !rt.get("profile_songs")) { if (profile.song && profile.owner) profile.songOff = true; profile.song = null; profile.enter = false; }
            const wl = profile.sections.find(x => x.key === "wishlist");
            const canMark = Boolean(sess && owner.guild_id && !isHidden(owner.guild_id) && isStaff(sess.guilds.find(x => x.id === owner.guild_id)));
            return { profile, canMark, signedIn: Boolean(sess), hasWishlist: Boolean(wl), social: { ...db.followCounts(owner.discord_id), me: mine, iFollow: Boolean(sess && !mine && db.isFollowing(sess.userId, owner.discord_id)), canFollow: Boolean(sess && !mine && !db.blockedEither(sess.userId, owner.discord_id)), blocked: Boolean(sess && !mine && db.blockedEither(sess.userId, owner.discord_id)) }, region: sess && !mine ? compareGiftRegions(db, sess.userId, owner.discord_id) : null };
        },
        "POST /api/public/profile/report": async (req, body) => {
            if (!giftLimit.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little.");
            const owner = db.getProfileBySlug(String(body.slug ?? "").toLowerCase());
            if (!owner || !owner.profile_public) throw new HttpError(404, "That page does not exist or is private.");
            const reason = String(body.reason ?? "").trim().slice(0, 300);
            if (reason.length < 3) throw new HttpError(400, "Say briefly what is wrong with it.");
            db.addProfileReport(owner.profile_slug, reason);
            if (config.ownerId) { try { db.addNotification(config.ownerId, { type: "report", title: "A profile was reported", body: `/u/${owner.profile_slug}: ${reason}` }); } catch { /* the list below still has it */ } }
            return { ok: true };
        },


        "GET /api/public/wishlist": async (req, _b, url) => {
            const page = await publicWishlist(db, itad, url.searchParams.get("slug"), softSession(req)?.userId ?? null);
            if (!page) throw new HttpError(404, "That page does not exist or is private.");
            // Staff of the member's server get the "Up for giveaway" button; everyone else just sees which games are marked.
            const s = softSession(req);
            const canMark = Boolean(s && page.guild_id && !isHidden(page.guild_id) && isStaff(s.guilds.find(x => x.id === page.guild_id)));
            const { guild_id: _g, ...rest } = page;
            // The color picked for their profile page also tints their wishlist page. Only the fixed theme colors can come out of this.
            const owner = db.getProfileBySlug(page.slug);
            const accent = owner ? PROFILE_THEMES[withDefaults(db.getProfileData(owner.discord_id).data).theme]?.accent ?? null : null;
            return { ...rest, canMark, accent, signedIn: Boolean(s), owner: Boolean(s && owner && s.userId === owner.discord_id), region: s && owner && s.userId !== owner.discord_id ? compareGiftRegions(db, s.userId, owner.discord_id) : null };
        },
        // Marking a gift needs a Discord sign-in, so a mark belongs to a real account that can be limited or blocked. The list's owner is never told who.
        "POST /api/public/gift": async (req, body) => {
            const s = session(req);
            if (!giftLimit.hit(clientIp(req)).ok || !giftLimit.hit("u" + s.userId).ok) throw new HttpError(429, "Slow down a little.");
            const owner = db.getProfileBySlug(String(body.slug ?? "").toLowerCase());
            if (!owner || !owner.profile_public) throw new HttpError(404, "That page does not exist or is private.");
            if (owner.discord_id === s.userId) throw new HttpError(400, "That is your own list. Someone else marks the gifts.");
            const id = String(body.id ?? "");
            const game = db.listItems(owner.discord_id).find(g => g.itad_id === id && g.source !== "watch");
            if (!game) throw new HttpError(404, "That game is not on this list.");
            if (body.claim === false) return { claim: db.unclaimGift(owner.discord_id, id, s.userId) ? null : "taken" };
            if (db.giftsPaused(owner.discord_id)) throw new HttpError(403, "Gift marks are switched off on this list right now.");
            if (s.userId !== config.ownerId) {
                if (db.isGiftBanned(s.userId)) throw new HttpError(403, "Gift marks are turned off for your account.");
                if (!accountOldEnough(s.userId, now())) throw new HttpError(403, "Your Discord account is too new to mark gifts yet. Try again in a few days.");
            }
            const r = db.claimGift(owner.discord_id, id, s.userId, s.username ?? "");
            if (r === "taken") throw new HttpError(409, "Someone else already said they are gifting this one.");
            if (r === "full") throw new HttpError(429, `You can mark up to ${MAX_CLAIMS_PER_LIST} games per list.`);
            if (r === "limit") throw new HttpError(429, `You can hold up to ${MAX_CLAIMS_TOTAL} gift marks at a time. Undo one first.`);
            return { claim: "mine", region: compareGiftRegions(db, s.userId, owner.discord_id) };
        },
        // ---- guestbook
        "GET /api/public/guestbook": async (req, _b, url) => {
            const sess = softSession(req);
            if (!socialRead.hit(clientIp(req)).ok) throw new HttpError(429, "Slow down a little.");
            const o = slugOwner(url.searchParams.get("slug"));
            const before = url.searchParams.get("before");
            const g = db.guestbookList(o.discord_id, sess?.userId ?? null, { before: before ? Number(before) : null, limit: 12 });
            const mine = Boolean(sess && sess.userId === o.discord_id);
            return { open: db.getPrefs(o.discord_id).guestbook, total: g.total, more: g.more, signedIn: Boolean(sess && !sess.steamOnly), owner: mine,
                items: g.items.map(e => ({ id: e.id, body: e.body, at: e.at, by: authorCard(e.author), mine: Boolean(sess && sess.userId === e.author), canDelete: mine || Boolean(sess && sess.userId === e.author) || Boolean(sess && isOwner(sess)) })) };
        },


        // Games by name, for the app's search box
        "GET /api/gamefind": async (req, _b, url) => {
            const s = session(req), q = String(url.searchParams.get("q") ?? "").trim().slice(0, 80);
            if (q.length < 2) return { games: [] };
            const mine = new Set(db.listItems(s.userId).map(i => i.itad_id)), own = new Set(db.listLibrary(s.userId).map(i => i.itad_id));
            const found = await itad.searchGames(q, 12).catch(() => { throw new HttpError(502, "The game search didn't answer. Try again in a moment."); });
            return { games: found.map(g => ({ ...g, wishlist: mine.has(g.id), owned: own.has(g.id) })) };
        },
        "GET /api/regions": async (req, _b, url) => {
            const s = session(req);
            cooldown(s.userId, "regions");
            const u = userRow(s);
            const title = String(url.searchParams.get("game") ?? "").trim().slice(0, 100);
            if (!title) throw new HttpError(400, "Type a game title.");
            const [hit] = await itad.lookupTitles([title]);
            if (!hit?.id) throw new HttpError(400, `I could not find a game called ${title}.`);
            const rows = await regionPrices({ itad, fx, itadId: hit.id, home: u.region, majorOnly: u.stores === "major" }).catch(e => { throw new HttpError(502, e.message); });
            return { game: hit.matched || title, id: hit.id, rows };
        },







        "GET /api/sales": async (req) => { session(req); return { sales: upcomingSales(Date.now(), { limit: 8 }), updated: SALES_UPDATED }; },

        "GET /api/free": async (req) => {
            const s = session(req);
            const showDlc = db.getUser(s.userId)?.free_dlc !== 0;
            const groups = new Map();
            for (const g of withOwnership(await enrichFree(await itad.getGiveawayList()), db, s.userId)) {
                if (!/^https:\/\//i.test(g.url ?? "")) continue;
                const dlc = isDlc(g);
                if (dlc && !showDlc) continue;
                if (!groups.has(g.shop)) groups.set(g.shop, []);
                groups.get(g.shop).push({ id: g.id, title: g.title, url: g.url, expiry: g.expiry, dlc, art: freeArt(g) ?? null, base: dlc && g.base ? g.base.name : null, baseOwned: dlc && g.base ? g.baseOwned ?? null : null });
            }
            return { showDlc, platforms: [...groups].map(([shop, games]) => ({ shop, games })) };
        },

        // Playtests, betas and demos from Steam news and Alpha Beta Gamer. The page asks again every few minutes by itself.
        "GET /api/playtests": async (req) => {
            const s = session(req);
            return playtestBoard({ db, news: getNews(), abg: getAbg(), userId: s.userId, now: now(), log });
        },


        // The signed-in member's own prizes: where each one stands and when to claim it. Keys are never included.
        "GET /api/claims": async (req) => {
            const s = session(req); userRow(s);
            return { prizes: db.prizesFor(s.userId).map(p => ({ ...p, link: p.message_id ? `https://discord.com/channels/${p.guild_id}/${p.channel_id}/${p.message_id}` : null })) };
        },









        // My data: what's stored, where you're signed in, what's linked, privacy switches, and clearing one thing at a time.
        "GET /api/mydata": async (req) => {
            const s = session(req); const u = userRow(s);
            const foot = db.userFootprint(s.userId), count = t => foot.find(r => r.table === t)?.n ?? 0;
            const cur = sidKey(cookies(req)[COOKIE]);
            const signins = [...sessions.entries()].filter(([, v]) => v.userId === s.userId && !v.adminOnly && v.expires > now())
                .map(([k, v]) => ({ id: k.slice(2, 18), device: v.device ?? "A browser", kind: v.deviceKind ?? "computer", since: v.since ?? null, current: k === cur }))
                .sort((a, b) => (b.current - a.current) || ((b.since ?? 0) - (a.since ?? 0)));
            const steam = db.getSteamLink?.(s.userId), twitch = db.getTwitchLink?.(s.userId), prefs = db.getPrefs(s.userId);
            return {
                since: u.created_at ?? null,
                total: foot.reduce((n, r) => n + r.n, 0),
                groups: groupFootprint(foot),
                signins,
                linked: {
                    steam: steam ? { id: steam.steamid, games: steam.games ?? 0 } : null,
                    twitch: twitch ? { login: twitch.login } : null,
                    extension: count("grabber_links"), calendar: count("calendar_feeds"), push: count("push_subs")
                },
                privacy: {
                    profile: { on: Boolean(u.profile_public), slug: u.profile_slug ?? null },
                    share: Boolean(u.share), nowplaying: Boolean(u.nowplaying), feed: Boolean(prefs.events), guestbook: Boolean(prefs.guestbook), dm: Boolean(prefs.dm)
                },
                clear: CLEARABLE_DATA.map(([id, label, desc, tables]) => ({ id, label, desc, n: tables.reduce((n, t) => n + count(t), 0) }))
            };
        },
        "POST /api/mydata/clear": async (req, body) => {
            const s = session(req); userRow(s);
            const linked = { extension: ["grabber_links"], calendar: ["calendar_feeds"], push: ["push_subs"] };
            const tables = CLEARABLE_DATA.find(c => c[0] === body.what)?.[3] ?? linked[body.what];
            if (!tables) throw new HttpError(400, "Unknown thing to clear.");
            const removed = db.clearUserTables(s.userId, tables);
            pushEvent(db, "adminlog:datareq", { kind: "clear " + body.what, via: "Dashboard", at: now() }, 100);
            return { removed };
        },
        "POST /api/mydata/privacy": async (req, body) => {
            const s = session(req); const u = userRow(s), on = Boolean(body.on);
            if (body.key === "profile") {
                if (on && !u.profile_slug) throw new HttpError(400, "Pick a link for your page on the Profile page first.");
                setProfilePage(db, s.userId, { enabled: on, slug: u.profile_slug });
            } else if (body.key === "share" || body.key === "nowplaying") db.updateUser(s.userId, { [body.key]: on ? 1 : 0 });
            else if (["feed", "guestbook", "dm"].includes(body.key)) db.setPrefs(s.userId, { [body.key === "feed" ? "events" : body.key]: on });
            else throw new HttpError(400, "Unknown setting.");
            return { ok: true, on };
        },
        // Sign out one other browser, or every one but this.
        "POST /api/mydata/signout": async (req, body) => {
            const s = session(req), cur = sidKey(cookies(req)[COOKIE]);
            let n = 0;
            for (const [k, v] of [...sessions.entries()]) {
                if (v.userId !== s.userId || k === cur || v.adminOnly) continue;
                if (body.all === true || k.slice(2, 18) === String(body.id ?? "")) { sessions.delete(k); n++; }
            }
            return { signedOut: n };
        },
        "POST /api/mydata/delete": async (req, body) => {
            const s = session(req);
            if (body.confirm !== "DELETE") throw new HttpError(400, "Type DELETE to confirm.");
            const deleted = db.deleteUser(s.userId);
            pushEvent(db, "adminlog:datareq", { kind: "delete", via: "Dashboard", at: now() }, 100);
            return { deleted };
        }
    };
}
