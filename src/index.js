import { memoryWatch } from "./memwatch.js";
import { createStartChannel } from "./startchannel.js";
import { withoutInflated } from "./fakedeals.js";
import { steamReviews } from "./reviews.js";
import { createFortnite } from "./fortnite.js";
import "dotenv/config";
import { pingIndexNow } from "./indexnow.js";
import { dailySocial } from "./socialevents.js";
import { noticePreset } from "./noticepresets.js";
import { asksCreator, creatorEmbed } from "./aicreator.js";
import { missingAiPerms, permsNotice, shouldTell } from "./aiperms.js";
import v8 from "node:v8";
import { ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ChannelType, Client, ComponentType, Events, GatewayIntentBits, MessageFlags, OverwriteType, Partials, PermissionFlagsBits, Routes, version as DJS_VERSION } from "discord.js";
import { loadConfig } from "./config.js";
import { chatVoteFor, pollEmbed, pollButtons } from "./gamenight.js";
import { createItad, ItadError } from "./itad.js";
import { createLuna, withLuna } from "./luna.js";
import { createGamerPower, withGamerPower } from "./gamerpower.js";
import { createFreeWeekends, withFreeWeekends } from "./freeweekend.js";
import { createTopgg, VOTE_XP } from "./topgg.js";
import { pushEvent, readEvents } from "./adminlog.js";
import { createVoterRole } from "./voterrole.js";
import { createOffsite, offsiteConfig } from "./offsite.js";
import { runWatchdog } from "./watchdog.js";
import { runBootNotice } from "./bootnotice.js";
import { createSquare, squareConfig } from "./square.js";
import { createSupporters } from "./supporters.js";
import { groupErrors } from "./adminlog.js";
import { runOwnerSummary, runReleaseNotes } from "./ownersummary.js";
import { CHANGELOG, LATEST } from "./changelog.js";
import { createCommandWatch } from "./cmdwatch.js";
import { ensureCreatorRole } from "./creatorrole.js";
import { storageReport } from "./storage.js";
import { createEpicSoon } from "./epicsoon.js";
import { createNews } from "./news.js";
import { humanCount, warmMembers } from "./members.js";
import { setGamePageOrigin } from "./render.js";
import { createUnfurl } from "./unfurl.js";
import { createRoleMenus, createStarboard, createPolls, createSuggestions } from "./servertools.js";
import { createToolsHandlers } from "./toolshandlers.js";
import { pushOverlayEvent, setNamedFeed } from "./ovfeed.js";
import { renderWelcomeCard, renderRecap } from "./cardimg.js";
import { parseTyped, sanitize } from "./parse.js";
import { lookupWithFixes } from "./titlefix.js";
import { readUpload } from "./upload.js";
import { buildRows, sortRows, totals, resolvePaid, savingsReport } from "./report.js";
import { voteThanksEmbed, pageCount, tableEmbed, summaryEmbed, toCsv, FREE_CLAIM_ALL_ID, STOP_ID, aboutPayload } from "./render.js";
import { collectAbout } from "./about.js";
import { SUPPORT_PAGE_URL, FANATICAL_GRABBER_URL, EXTENSION_STORE_URL, REGIONS } from "./constants.js";
import { readFileSync } from "node:fs";
import { ABOUT, PRIVACY, quickStart } from "./text.js";
import { helpPayload, handleHelpPick, configureHelp, isHelpNav } from "./helpui.js";
import { brandInteraction, brandRest } from "./brand.js";
import { pagedPayload, handlePager, tokenOf, PAGE_PREFIX, JUMP_PREFIX } from "./pager.js";
import { legacyRoute, SERVER_ONLY_LEGACY, hubCommands, CONTEXT_SHORTEN } from "./commands.js";
import { hubPanel, replayAsCommand, areaIndex } from "./hubpanel.js";
import { wishlistPanel, libraryPanel, streamPanel } from "./bespoke.js";
import { areaGlance } from "./panelglance.js";
import { createProfileHandlers } from "./profilehandlers.js";
import { createStreams } from "./streamlive.js";
import { createStreamHandlers } from "./streamhandlers.js";
import { createStreamWatch, watchable, CHECK_EVERY_MS } from "./streamwatch.js";
import { openDb } from "./db.js";
import { withPriceLog } from "./pricelog.js";
import { blockedArea, handleFeaturesCommand, handleFeaturesPick, FEATURE_PICK } from "./features.js";
import { deckStatus } from "./proton.js";
import { configureFacts } from "./gamefacts.js";
import { createPlayers } from "./players.js";
import { createIgdb } from "./igdb.js";
import { createStoreMeta } from "./storemeta.js";
import { createHandlers } from "./handlers.js";
import { createPanels, PANEL_PREFIX } from "./panel.js";
import { alertPanel } from "./alertpanel.js";
import { UserError } from "./errors.js";
import { vouchLookupPayload } from "./gwrender.js";
import { fetchDiscordFile, matchChannelByName, IMAGE_TYPES, VIDEO_TYPES } from "./gwmedia.js";
import { registerCommands } from "./registercmds.js";
import { createLogBuffer, ACTIVITY } from "./logbuffer.js";
import { isHidden } from "./hidden.js";
import { createStatusMonitor } from "./status.js";
import { dirname, join } from "node:path";
import { configureArt } from "./art.js";
import { BG_INACTIVE_MS } from "./profilebg.js";
import { createNotifier } from "./notify.js";
import { createPush } from "./webpush.js";
import { refreshDlc, runDlcSales } from "./dlc.js";
import { runYearInGames } from "./yearly.js";
import { runServerWrapped } from "./serverwrapped.js";
import { runRivalries } from "./rivalry.js";
import { runBacklogNudge, runAchievementNudges } from "./nudge.js";
import { runAlertWins } from "./alertwins.js";
import { runReviewDrops, runWinBack, runTimeCapsule } from "./smartalerts.js";
import { runSocialDigest } from "./socialdigest.js";
import { runPlaytests, refreshPlaytestChannel } from "./playtests.js";
import { runPlaytestReminders } from "./playreminders.js";
import { createNowPlaying, runSquadUps } from "./nowplaying.js";
import { createClubHandlers, runGameClubs } from "./gameclub.js";
import { createSantaHandlers } from "./santa.js";
import { createTrivia, createTriviaHandlers } from "./trivia.js";
import { createHilo, createHiloHandlers } from "./hilo.js";
import { createArcadeHandlers } from "./arcadebot.js";
import { flushRealms } from "./arcaderealm.js";
import { createGrabberAdHandler } from "./grabberadhandler.js";
import { createStreamGiveaways } from "./streamgiveaway.js";
import { createTwitchChat } from "./twitchchat.js";
import { createAbgFeed } from "./abgfeed.js";
import { createPlaytestSources } from "./playsources.js";
import { runRefundWarnings, runRefundDrops, runMilestones } from "./playalerts.js";
import { refreshTags } from "./taste.js";
import { runSteamAutoSync, fetchSteamCountry, syncSteamLibrary } from "./steamlib.js";
import { runFamilySync } from "./family.js";
import { runWishlistAutoSync } from "./wishlist.js";
import { importWishlist } from "./steam.js";
import { runFriendReminders } from "./friends.js";
import { steamStillUpcoming } from "./steamrelease.js";
import { describeFailures, runCycle, runExtras, runReleases, runDigests, runSnapshots, runFreeGames, runEpicSoon, runNews, runGuildFeeds, runHotDeals, runSaleStarts, runServerDigests, schedule } from "./poller.js";
import { createOps } from "./ops.js";
import { runBackup } from "./backup.js";
import { createSteamHandlers } from "./steamhandlers.js";
import { createCardHandlers } from "./cardhandlers.js";
import { createRedeemHandlers } from "./redeemhandlers.js";
import { createDealHandlers } from "./dealhandlers.js";
import { fx as sharedFx } from "./fx.js";
import { createKeyShops } from "./keyshops.js";
import { openPriceFile } from "./pricefile.js";
import { openKeyshopFile } from "./keyshopfile.js";
import { createLfgService } from "./lfg.js";
import { createCalendarService } from "./calendar.js";
import { createCalendarHandlers } from "./calendarhandlers.js";
import { createLfgHandlers } from "./lfghandlers.js";
import { createPactService } from "./pact.js";
import { createPledgeService } from "./pledge.js";
import { createTourneyService } from "./tourneysvc.js";
import { createTourneyHandlers } from "./tourneyhandlers.js";
import { createShield } from "./shield.js";
import { createSplitService } from "./bundlesplit.js";
import { createSplitHandlers } from "./splithandlers.js";
import { createBump } from "./bump.js";
import { createBumpHandlers } from "./bumphandlers.js";
import { createReminders, reminderPayload } from "./reminders.js";
import { createReminderHandlers } from "./reminderhandlers.js";
import { createShortLinkUi } from "./shortlinkui.js";
import { createTempVoice } from "./tempvoice.js";
import { createTempVoiceHandlers } from "./tempvoicehandlers.js";
import { createForms } from "./forms.js";
import { createFormHandlers } from "./formhandlers.js";
import { createGuideHandlers } from "./guidehandlers.js";
import { createCanIRunHandler } from "./canihandlers.js";
import { bestTimes, createInsights } from "./insights.js";
import { createShop } from "./shop.js";
import { createShopHandlers } from "./shophandlers.js";
import { createDashboard, restrictedText } from "./dashboard/server.js";
import { createDiscordRest } from "./dashboard/discord.js";
import { createVault } from "./vault.js";
import { createGiveawayService } from "./giveaway.js";
import { createTicketService } from "./tickets.js";
import { createTicketInfo } from "./ticketinfo.js";
import { faqList } from "./faq.js";
import { createSupportAi } from "./supportai.js";
import { createBotKey } from "./botkey.js";
import { SA, createLiveChat, createStaffApps } from "./livechat.js";
import { createSetupHandlers } from "./setup.js";
import { createTicketHandlers } from "./tickethandlers.js";
import { createCodeHandlers } from "./codeshandlers.js";
import { runCodes } from "./codes.js";
import { createFeedHealth, unblockGuild } from "./feedhealth.js";
import { createInventoryHandlers, priceAlertMessage } from "./inventoryhandlers.js";
import { createWorkshopHandlers } from "./workshophandlers.js";
import { createMarketPricer, recordInventoryValues, userCurrency } from "./market.js";
import { pollWorkshop } from "./workshop.js";
import { clientInspector, runChannelAudit } from "./channelcheck.js";
import { runBundleFeed } from "./bundlefeed.js";
import { runBundleMatch } from "./bundlematch.js";
import { createXPoster } from "./xposter.js";
import { createLogFeed } from "./logfeed.js";
import { createIndie } from "./indie.js";
import { configureDeals } from "./deallinks.js";
import { createWeekly } from "./weeklydeals.js";
import { createSpotlight } from "./indiespotlight.js";
import { createIndieNews } from "./indienews.js";
import { createReferrals } from "./referrals.js";
import { createBundleFeedHandlers } from "./bundlefeedhandlers.js";
import { createDropHandlers } from "./dropshandlers.js";
import { runDrops } from "./drops.js";
import { createMusic } from "./music.js";
import { createSongFinder } from "./onair.js";
import { createCrowdGames } from "./crowdgames.js";
import { createCrowdUi } from "./crowdui.js";
import { findLyrics } from "./lyrics.js";
import { createMusicRecap } from "./musicrecap.js";
import { createSource } from "./musicsource.js";
import { createStations } from "./stations.js";
import { probeRadio } from "./musicradio.js";
import { createMusicHandlers, guildAdapter } from "./musichandlers.js";
import { nowPlayingPayload, playerLink } from "./musicrender.js";
import { createRequestHandlers, FR } from "./requesthandlers.js";
import { publishRequest } from "./requestsync.js";
import { createGiveawayHandlers } from "./gwhandlers.js";
import { createCommunity } from "./communityservice.js";
import { createCommunityHandlers, setupSummary } from "./communityhandlers.js";
import { dashPayload } from "./dashlink.js";
import { startPresence } from "./presence.js";
import { createModeration } from "./moderation.js";
import { createModHandlers } from "./modhandlers.js";
import { createAutomod } from "./automod.js";
import { tickLeaderboards } from "./leaderboard.js";
import { createMemes, createMemeHandlers, tickMemes } from "./memes.js";
import { createBroadcaster } from "./broadcast.js";
import { honeypotHit, refreshHoneypotNotice } from "./honeypot.js";
import { createAiChat, parseTrigger, AI_FAILURES } from "./aichat.js";
import { createRuntimeCfg } from "./runtimecfg.js";
import { createAiTools } from "./aitools.js";
import { cardsPayload, handleAiButton, AI_PREFIX } from "./aicards.js";
import { matchGuide, matchServerGuide, serverGuidePayload, guidePayload, handleGuideInteraction, GUIDE_BUTTON, createGuideThrottle } from "./guides.js";
import { PROVIDER_IDS } from "./aiproviders.js";
import { createMainGuild } from "./mainguild.js";
import { liteAnswer } from "./ailite.js";
import { guildBannerSvg, toPng, artFor } from "./communitycards.js";
let logoUri;
const brandLogo = () => { try { return (logoUri ??= "data:image/png;base64," + readFileSync(new URL("../public/logo.png", import.meta.url)).toString("base64")); } catch { return null; } };
import { grabberPromo, studioPromo, arcadePromo, studioVideo, PROMO_OFF_ID } from "./promo.js";
import { communitySetup, isFreshGuild, botInviteUrl } from "./community.js";
import { registerLinkedRoles } from "./linkedroles.js";

const MAX_TITLES = 100;
const COOLDOWN_MS = 15_000;
const PAGE_TIMEOUT_MS = 10 * 60_000;

const cfg = loadConfig();
const STARTED_AT = Date.now();
const VERSION = (() => { try { return JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version; } catch { return "1.0.0"; } })();
// Recent log lines for the dashboard's Admin page. Errors are also kept in a file so crashes survive a restart.
const logs = createLogBuffer({ file: join(dirname(cfg.dbPath), "errors.jsonl"), secrets: [cfg.token, cfg.itadKey, cfg.keySecret, cfg.dashboard?.clientSecret, cfg.steamApiKey, process.env.TOPGG_TOKEN, process.env.BOTBOARD_TOKEN] });
logs.capture();
const luna = createLuna({ enabled: process.env.LUNA_CLAIMS !== "off", log: m => console.log(`[luna] ${m}`) });
const epicSoon = createEpicSoon();
const news = createNews();
// Every playtest source in one list (Alpha Beta Gamer, GamerPower, itch.io, Steam's new demos), with duplicates between them removed.
const abg = createPlaytestSources({ abg: createAbgFeed(), log: m => console.warn(`[playtests] ${m}`) });
const gamerPower = createGamerPower({ enabled: process.env.GAMERPOWER !== "off", log: m => console.log(`[gamerpower] ${m}`) });
const freeWeekends = createFreeWeekends({ enabled: process.env.FREE_WEEKENDS !== "off", log: m => console.log(`[free weekends] ${m}`) });
const itad = withoutInflated(withFreeWeekends(withGamerPower(withLuna(createItad({ apiKey: cfg.itadKey, store: cfg.dbPath === ":memory:" ? null : openPriceFile(cfg.dbPath.replace(/[^/\\]*$/, "prices.db")) }), luna), gamerPower), freeWeekends), steamReviews);
// Welcome messages and invite tracking need the Server Members intent, which is a switch in the Developer Portal.
// Ask Discord whether it is on before using it: asking for an intent that is off makes the login fail.
const APP_FLAGS = await (async () => {
    try {
        const r = await fetch("https://discord.com/api/v10/applications/@me", { headers: { Authorization: `Bot ${cfg.token}` }, signal: AbortSignal.timeout(10_000) });
        if (!r.ok) { console.error(`[start] Discord answered ${r.status} when reading the app's intent flags. Member and message features stay off until the next start.`); return 0; }
        return (await r.json()).flags ?? 0;
    } catch (e) { console.error(`[start] Could not read the app's intent flags (${e?.message ?? e}). Member and message features stay off until the next start.`); return 0; }
})();
const MEMBERS_INTENT = Boolean(APP_FLAGS & ((1 << 14) | (1 << 15))); // GATEWAY_GUILD_MEMBERS or the limited version
setNamedFeed(MEMBERS_INTENT);
// "Hey AI ..." needs the Message Content intent (another Developer Portal switch). Mentioning the bot works without it.
const CONTENT_INTENT = Boolean(APP_FLAGS & ((1 << 18) | (1 << 19)));
console.log(CONTENT_INTENT ? "[ai] Message Content intent is on: \"Hey AI\" and mentions work." : "[ai] Message Content intent is off: only mentions of the bot work. Turn it on in the Developer Portal (Bot > Privileged Gateway Intents) so \"Hey AI\" works too.");
console.log(cfg.anthropicKey ? "[ai] The bot has its own AI key." : "[ai] No bot AI key: the bot answers common questions itself, and servers can bring their own key.");
console.log(MEMBERS_INTENT ? "[community] Server Members intent is on: welcome messages and invite tracking are active." : "[community] Server Members intent is off: turn it on in the Developer Portal (Bot > Privileged Gateway Intents) for welcome messages and invite tracking.");
const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildMessages, GatewayIntentBits.DirectMessages, GatewayIntentBits.GuildInvites, GatewayIntentBits.GuildMessageReactions, GatewayIntentBits.GuildModeration, ...(MEMBERS_INTENT ? [GatewayIntentBits.GuildMembers] : []), ...(CONTENT_INTENT ? [GatewayIntentBits.MessageContent] : [])], partials: [Partials.Channel] });
client.setMaxListeners(30); // each feature adds its own startup listener, and there are now more than the default ten
const lastRun = new Map();
const db = openDb(cfg.dbPath);
// Extra facts beside a price: Steam's live player count (no key) and, when the Twitch app keys are set, hours to finish and critics' scores from IGDB.
configureFacts({ players: createPlayers(), store: createStoreMeta(), deck: { status: appid => deckStatus(appid) }, igdb: createIgdb({ clientId: process.env.TWITCH_CLIENT_ID, clientSecret: process.env.TWITCH_CLIENT_SECRET, db, log: m => console.warn(`[igdb] ${m}`) }) });
withPriceLog(itad, db, { log: m => console.warn(`[prices] ${m}`) }); // every looked-up price is noted once a day, and history falls back to those notes
const offsite = createOffsite({ ...offsiteConfig(), secret: cfg.keySecret, db, log: t => console.log(`[offsite] ${t}`) });
try { db.purgeHiddenGuilds(); } catch { /* nothing to purge yet */ } // test servers keep no history (hidden.js)
setInterval(() => moderation.liftDueBans().catch(() => {}), 60_000).unref();
setInterval(() => { try { db.purgeHiddenGuilds(); } catch { /* try again next time */ } }, 30 * 60_000).unref();
const nowPlaying = createNowPlaying({ apiKey: cfg.steamApiKey });
const panels = createPanels({ db });
panels.register("alerts", alertPanel({ db }));
// "Run it" in a hub menu replays the command as if it had been typed, minus options (only commands with none are offered).
const runFromPanel = (i, hub, path, vals) => { try { db.bumpMeta(`pnuse:${hub} ${path.join(" ")}`); } catch { /* counting is best effort */ } return replayAsCommand(i, hub, path, onInteraction, vals); };
const glanceFor = areaGlance(db);
const HUB_MENUS = ["games", "me", "tools", "together", "server", "manage", "bot", "mod", "music"];
const GLANCE = {
    me: ctx => { const u = ctx.user; return ["", `Watching **${ctx.db.countItems(u.discord_id)}** games · prices in **${u.region}** · alerts ${u.paused ? "paused" : "on"}`]; }
};
const BESPOKE = { me: { wishlist: ["wl", "Wishlist panel"], library: ["lib", "Library panel"] }, server: { stream: ["strm", "Streaming panel"] } };
for (const json of hubCommands.filter(c => HUB_MENUS.includes(c.name))) {
    panels.register(`hub-${json.name}`, hubPanel({ json, bespoke: BESPOKE[json.name], glance: GLANCE[json.name], areaGlance: (ctx, area) => glanceFor(ctx, json.name, area), dashUrl: cfg.dashboard?.publicUrl ?? null, runner: runFromPanel }));
}
{
    const meJson = hubCommands.find(c => c.name === "me"), srvJson = hubCommands.find(c => c.name === "server");
    const back = (hub, json, key) => ({ id: `hub-${hub}`, page: `a${areaIndex(json, key)}` });
    panels.register("wl", { ...wishlistPanel({ db, replay: runFromPanel }), back: back("me", meJson, "wishlist") });
    panels.register("lib", { ...libraryPanel({ db }), back: back("me", meJson, "library") });
    panels.register("strm", { ...streamPanel({ db, replay: runFromPanel }), back: back("server", srvJson, "stream") });
}
setGamePageOrigin(cfg.dashboard?.publicUrl ?? null);
const keyShops = createKeyShops({ db, file: openKeyshopFile(cfg.dbPath === ":memory:" ? ":memory:" : cfg.dbPath.replace(/[^/\\]*$/, "keyshop.db")), itad, fx: sharedFx, key: process.env.AWIN_FEED_KEY || "", vault: cfg.keySecret ? createVault(cfg.keySecret) : null, log: m => console.log(`[keyshops] ${m}`) });
setInterval(() => { Promise.resolve(keyShops.tick()).catch(() => {}); }, 10 * 60_000).unref();
const handlers = createHandlers({ ownerId: cfg.ownerId, panels, db, itad, nowPlaying, publicUrl: cfg.dashboard?.publicUrl ?? null, getStatus: () => status, getAbout: () => aboutInfo(), news });
const unfurl = createUnfurl({ db, itad, origin: cfg.dashboard?.publicUrl ?? null });
const redeemUi = createRedeemHandlers({ db, publicUrl: cfg.dashboard?.publicUrl ?? null });
const steamUi = createSteamHandlers({ db, itad, apiKey: cfg.steamApiKey, publicUrl: cfg.dashboard?.publicUrl ?? null });
const inventoryUi = createInventoryHandlers({ db, publicUrl: cfg.dashboard?.publicUrl ?? null });
const workshopUi = createWorkshopHandlers({ db, publicUrl: cfg.dashboard?.publicUrl ?? null });
const marketPricer = createMarketPricer({ db, log: m => console.log(`[market] ${m}`), onAlert: async a => discord.sendDm(a.discord_id, priceAlertMessage(a, await userCurrency(db, a.discord_id))) });
const profileUi = createProfileHandlers({ db, publicUrl: cfg.dashboard?.publicUrl ?? null });
const cardUi = createCardHandlers({ db, itad, nowPlaying, publicUrl: cfg.dashboard?.publicUrl ?? null });
const fx = sharedFx;
const dealUi = createDealHandlers({ db, itad, fx });

// DMs and channel posts go through here, so notify.js can be tested without Discord.
const discord = {
    async sendDm(userId, payload) {
        const user = await client.users.fetch(userId);
        await user.send(payload);
    },
    async sendChannel(channelId, payload) {
        const channel = await client.channels.fetch(channelId);
        if (!channel?.isTextBased()) throw new Error("Not a text channel");
        await channel.send(payload);
    }
};
const logFeed = createLogFeed({ db, guildName: id => client.guilds.cache.get(id)?.name ?? null, send: async ({ channelId, content }) => {
    if (channelId) await discord.sendChannel(channelId, { content, allowedMentions: { parse: [] } });
    else if (cfg.ownerId) await discord.sendDm(cfg.ownerId, { content });
    else throw new Error("No owner to send logs to");
} });
logs.subscribe(logFeed.accept);
const push = createPush({ db, contact: cfg.dashboard?.publicUrl ? `mailto:admin@${new URL(cfg.dashboard.publicUrl).hostname}` : undefined });
push.publicKey(); // makes the keys once, before anything shares them
const notifier = createNotifier({ db, discord, push });
// Names the server and channel when a post fails, backs off on permanent problems, and tells the server's owner by DM once a week at most.
const feedHealth = createFeedHealth({
    db, log: m => console.warn(`[feeds] ${m}`), sendDm: (id, p) => discord.sendDm(id, p),
    guildInfo: async (gid, cid) => {
        // null means the bot really was removed; undefined means Discord just didn't answer, which must not pause a server's posts for a month
        const g = client.guilds.cache.get(String(gid)) ?? await client.guilds.fetch(String(gid)).catch(e => ([10004, 50001].includes(Number(e?.code)) ? null : undefined));
        if (g === undefined) return undefined;
        return g ? { name: g.name, ownerId: g.ownerId, channelName: cid ? (g.channels.cache.get(String(cid))?.name ?? null) : null } : null;
    }
});
// Community features (welcome, XP, invites, emoji) use the bot's REST helper, the same one the dashboard uses.
const botRest = createDiscordRest({ clientId: cfg.clientId, clientSecret: cfg.dashboard?.clientSecret ?? "", botToken: cfg.token, redirectUri: "http://localhost/unused" });
const toolsMenus = createRoleMenus({ db, api: botRest }), toolsStar = createStarboard({ db, api: botRest }), toolsPolls = createPolls({ db, api: botRest }), toolsSuggest = createSuggestions({ db, api: botRest });
const toolsUi = createToolsHandlers({ db, api: botRest, menus: toolsMenus, starboard: toolsStar, polls: toolsPolls, suggestions: toolsSuggest, publicUrl: cfg.dashboard?.publicUrl ?? null });
const community = createCommunity({ db, api: botRest, renderCard: renderWelcomeCard, dm: (id, p) => discord.sendDm(id, p), dashboardUrl: cfg.dashboard?.publicUrl ?? null, ownerId: cfg.ownerId });
// Top.gg votes: thank each voter with bonus XP. Needs the TOPGG_TOKEN secret; without it this stays quiet.
let voterRole = null; // made once the main server helper exists, a few lines further down
const topgg = createTopgg({
    token: process.env.TOPGG_TOKEN, db, log: m => console.log(`[topgg] ${m}`),
    reward: (userId, xp) => community.grantBonusXp(userId, xp),
    notify: async (userId, v) => {
        const got = v.servers ? `You just got **+${v.xp} XP** in ${v.servers} server${v.servers === 1 ? "" : "s"}.` : "Chat in a server with levels turned on and your next vote will pay out there.";
        voterRole?.grant(userId, v.expiresAt);
        await discord.sendDm(userId, voteThanksEmbed({ got, expiresAt: v.expiresAt, total: v.total, voteUrl: `https://top.gg/bot/${client.user?.id ?? cfg.clientId}/vote` }));
    }
});
const moderation = createModeration({ db, api: botRest, appealUrl: cfg.dashboard?.publicUrl ?? null, dm: (id, p) => discord.sendDm(id, p), botId: () => client.user?.id ?? cfg.clientId });
const automod = createAutomod({ db, api: botRest, mod: moderation, botId: () => client.user?.id ?? cfg.clientId, log: t => console.warn(`[automod] ${t}`) });
const modUi = createModHandlers({ db, mod: moderation, automod, shield: () => shield, publicUrl: cfg.dashboard?.publicUrl ?? null });
const streamGw = createStreamGiveaways({ db, giveaways: () => giveaways });
const streams = createStreams({ db, api: botRest, onEnd: (g, u) => streamGw.onEnd(g, u) });
const memes = createMemes();
const memeUi = createMemeHandlers({ db, api: botRest, memes });
const streamSites = watchable(process.env);
const streamWatch = createStreamWatch({ db, streams, api: botRest, log: m => console.log(`[stream watch] ${m}`),
    // someone who linked as a role-holder must still hold the streamer or moderator role
    access: async l => { if (l.via !== "role") return true; const c = db.getCommunity(l.guild_id); const m = await botRest.getMember(l.guild_id, l.user_id).catch(() => null); if (!m) return true; return Boolean((c.streamer_role_id && m.roles?.includes(c.streamer_role_id)) || (c.mod_role_id && m.roles?.includes(c.mod_role_id))); } });
const streamUi = createStreamHandlers({ db, streams, streamGw, ownerId: cfg.ownerId, publicUrl: cfg.dashboard?.publicUrl ?? null, canWatch: p => Boolean(streamSites[p]) });
const playtestRefresh = { refresh: (guildId, { limit } = {}) => refreshPlaytestChannel({ db, news, abg, notifier, guildId, limit, log: m => console.warn(`[playtests] ${m}`) }) };
const communityUi = createCommunityHandlers({ db, api: botRest, service: community, playtests: playtestRefresh, publicUrl: cfg.dashboard?.publicUrl ?? null, membersIntent: () => MEMBERS_INTENT, aiAvailable: () => ai.available, aiPhrase: () => CONTENT_INTENT });
// Who is in which voice channel right now, for game night nudges (needs the GuildVoiceStates intent).
const voiceMap = guildId => {
    const g = client.guilds.cache.get(guildId);
    if (!g) return null;
    const m = new Map();
    for (const v of g.voiceStates.cache.values()) {
        if (!v.channelId || v.member?.user?.bot) continue;
        if (!m.has(v.channelId)) m.set(v.channelId, []);
        m.get(v.channelId).push(v.id);
    }
    return m;
};

/** Downloads a winner's proof from Discord's own CDN: an image or a short video. */
const fetchProofImage = a => fetchDiscordFile(a, { types: { ...IMAGE_TYPES, ...VIDEO_TYPES }, what: "file" });

// Giveaways keep prize keys, so they only run when KEY_ENCRYPTION_SECRET is set.
const gwDiscord = {
    async post(channelId, payload) {
        const channel = await client.channels.fetch(channelId);
        if (!channel?.isTextBased()) throw new Error("Not a text channel");
        const m = await channel.send(payload);
        return { id: m.id };
    },
    /** A server event for a looking-for-group post. Needs the Manage Events permission; the caller handles the failure. */
    async createEvent(guildId, e) {
        const ev = await client.rest.post(Routes.guildScheduledEvents(guildId), { body: {
            name: e.name, description: e.description, scheduled_start_time: new Date(e.start).toISOString(), scheduled_end_time: new Date(e.end).toISOString(),
            privacy_level: 2, entity_type: 3, entity_metadata: { location: e.location }
        } });
        return { id: ev.id };
    },
    async edit(channelId, messageId, payload) {
        const channel = await client.channels.fetch(channelId);
        const m = await channel.messages.fetch(messageId);
        await m.edit(payload);
    },
    dm: async (userId, payload) => { const user = await client.users.fetch(userId); const m = await user.send(payload); return { id: m.id, channelId: m.channelId }; },
    async memberOk(guildId, userId) {
        try { const g = await client.guilds.fetch(guildId); await g.members.fetch(userId); return true; }
        catch (e) { return !(e?.code === 10007 || e?.status === 404); } // false only for "Unknown Member"
    },
    /** Roles and join dates for a server member, or null when they aren't in the server. Used when a viewer types !enter in Twitch chat. */
    async memberInfo(guildId, userId) {
        try {
            const g = await client.guilds.fetch(guildId), m = await g.members.fetch(userId);
            return { roleIds: [...m.roles.cache.keys()], boosting: Boolean(m.premiumSinceTimestamp), joinedAt: m.joinedTimestamp ?? null, createdAt: m.user.createdTimestamp ?? null };
        } catch (e) { if (e?.code === 10007 || e?.status === 404) return null; throw e; }
    },
    async findChannelByName(guildId, name) {
        try {
            const g = await client.guilds.fetch(guildId);
            const channels = await g.channels.fetch();
            return matchChannelByName([...channels.values()].filter(c => c?.isTextBased() && !c.isThread?.()), name);
        } catch (e) { console.error(`[giveaway] could not look up channels in ${guildId}: ${e?.message}`); return null; }
    }
};
const publicBase = cfg.dashboard?.publicUrl ? cfg.dashboard.publicUrl.replace(/\/$/, "") : null;
// every message the bot sends gets the same finish: color, name and logo in the footer, bare text turned into a card
// links to free games and bundles go through a page on the site first (it shows the deal, counts the visit, then sends people to the store)
if (publicBase) configureDeals({ base: publicBase, make: deal => { const id = db.upsertDeal(deal); return id ? `${publicBase}/d/${id}` : null; } });
configureArt({ base: publicBase, dir: join(dirname(cfg.dbPath), "art") });
const brandOpts = { logo: publicBase ? `${publicBase}/logo.png` : null };
brandRest(botRest, brandOpts); brandRest(discord, brandOpts);
configureHelp({ base: publicBase, supportUrl: cfg.creator?.url ?? null, inviteUrl: cfg.clientId ? botInviteUrl(cfg.clientId) : null });
/** Who someone is on Discord, and which servers they share with the bot. `near` is a server worth asking directly. */
async function whoIs(id, near = null) {
    const u = await client.users.fetch(id).catch(() => null); if (!u) return null;
    const at = near ? client.guilds.cache.get(near) : null; if (at && !at.members.cache.has(id)) await at.members.fetch(id).catch(() => null);
    const servers = [...client.guilds.cache.values()].filter(g => g.members.cache.has(id)).map(g => {
        const m = g.members.cache.get(id); return { id: g.id, name: g.name, icon: g.icon ?? null, joined: m.joinedTimestamp ?? null, role: g.ownerId === id ? "Server owner" : m.permissions.has(PermissionFlagsBits.ManageGuild) ? "Runs the server" : null };
    });
    return { name: u.globalName ?? u.username, handle: u.username, avatar: u.displayAvatarURL({ size: 128 }), made: u.createdTimestamp, servers };
}
const ticketInfo = createTicketInfo({ db, who: whoIs, guild: id => { const g = client.guilds.cache.get(id); return g ? { name: g.name, icon: g.icon ?? null, members: g.memberCount, owner: g.ownerId, since: g.joinedTimestamp ?? null } : null; } });
const tickets = createTicketService({ db, info: ticketInfo, discord: gwDiscord, ownerId: cfg.ownerId, publicUrl: publicBase, log: m => (m.startsWith("[bug") ? console.error(m) : console.log(`[tickets] ${m}`)) });
let supportAi = null; // set once the AI and its look-ups are ready, further down
const live = createLiveChat({ db, desk: db.faqDesk, tickets, ai: { get available() { return Boolean(supportAi?.available); }, get badKey() { return Boolean(supportAi?.badKey); }, answer: q => supportAi.answer(q) }, has: x => x !== "keyshop" || Boolean(keyShops?.open()), dm: (id, p) => discord.sendDm(id, p), ownerId: cfg.ownerId, publicUrl: publicBase, adminUrl: cfg.dashboard?.adminUrl ? `${cfg.dashboard.adminUrl.replace(/\/$/, "")}/#/chat` : "" });
const staffApps = createStaffApps({ places: {
    list: async gid => {
        const g = client.guilds.cache.get(gid); if (!g) return null; const inspect = clientInspector(client, gid, PermissionFlagsBits), all = [...(await g.channels.fetch()).values()].filter(c => c && (c.type === 0 || c.type === 5));
        const out = []; for (const c of all.sort((a, b) => (a.parent?.rawPosition ?? -1) - (b.parent?.rawPosition ?? -1) || a.rawPosition - b.rawPosition)) out.push({ id: c.id, name: c.name, news: c.type === 5, group: c.parent?.name ?? "", open: Boolean(c.permissionsFor(g.roles.everyone)?.has(PermissionFlagsBits.ViewChannel)), missing: (await inspect(c.id))?.missing ?? [] });
        return out;
    },
    post: async (channelId, payload) => { const m = await (await client.channels.fetch(channelId)).send(payload); return m.id; },
    remove: async (channelId, id) => { const c = await client.channels.fetch(channelId); await (await c.messages.fetch(id)).delete(); }
},  db, tickets, publicUrl: publicBase });
let codesBusy = false;
const pollCodes = async () => {
    if (codesBusy) return null;
    codesBusy = true;
    try { return await runCodes({ db, api: botRest, base: publicBase, notifier, health: feedHealth, log: m => console.log(`[codes] ${m}`) }); } finally { codesBusy = false; }
};
const codeUi = createCodeHandlers({ db, runNow: pollCodes });
let bundlesBusy = false;
const pollBundles = async ({ deep = false } = {}) => {
    if (bundlesBusy) return null;
    bundlesBusy = true;
    try { const r = await runBundleFeed({ db, api: botRest, deep, health: feedHealth, log: m => console.log(`[bundles] ${m}`) }); beat.bundles = Date.now(); beat.bundleError = r?.feedError ?? null;
        try { const m = await runBundleMatch({ db, notifier, log: x => console.warn(`[bundle match] ${x}`) }); if (m.sent) console.log(`[bundle match] told ${m.sent} member${m.sent === 1 ? "" : "s"}`); } catch (e) { console.warn(`[bundle match] ${e.message}`); }
        return r; } finally { bundlesBusy = false; }
};
const bundleUi = createBundleFeedHandlers({ db, runNow: pollBundles });
let dropsBusy = false;
const pollDrops = async () => {
    if (dropsBusy) return null;
    dropsBusy = true;
    try { return await runDrops({ db, api: botRest, notifier, health: feedHealth, log: m => console.log(`[promos] ${m}`) }); } finally { dropsBusy = false; }
};
const dropUi = createDropHandlers({ db, runNow: pollDrops });
// Music needs Discord's voice library. If it ever fails to load the rest of the bot still runs.
const musicGuild = guildAdapter(client);
const playerBase = cfg.dashboard ? (cfg.dashboard.musicUrl ? cfg.dashboard.musicUrl.replace(/\/$/, "") + "/" : publicBase + "/music") : null;
let music = null, musicUi = null, crowdGames = null, crowdUi = null;
const musicRecap = createMusicRecap({ db });
const stations = createStations({ probe: probeRadio });
try {
    const voice = await import("@discordjs/voice");
    music = createMusic({ db, findSong: createSongFinder(), recap: musicRecap, source: createSource(), voice, getGuild: musicGuild, api: botRest, panel: (gid, st) => nowPlayingPayload(st, playerLink(playerBase, gid), gid), log: m => console.log(`[music] ${m}`) });
    musicUi = createMusicHandlers({ db, music, adapter: musicGuild, stations, playerBase });
    crowdGames = createCrowdGames({ db, music, stations, log: m => console.error(`[crowd games] ${m}`), show: (gid, r) => crowdUi.show(gid, r), humans: gid => { const ch = music.status(gid).channelId; return ch ? musicGuild(gid)?.humansIn(ch) ?? 0 : 0; }, lyrics: (t, a, s) => findLyrics(t, a, s) });
    crowdUi = createCrowdUi({ db, games: crowdGames, music, api: botRest, site: publicBase || null, twitchSync: () => twitchChat.sync() });
    setInterval(() => crowdGames.tick(), 1000).unref?.();
} catch (err) { console.error(`[music] turned off: ${err.message}`); }
const musicOff = i => (i.isRepliable?.() ? i.reply({ content: "Music isn't available on this bot right now.", flags: MessageFlags.Ephemeral }).catch(() => {}) : null);
const requestUi = createRequestHandlers({ db, publicUrl: publicBase, publish: id => publishRequest({ db, api: botRest, id, base: publicBase }) });
const ticketUi = createTicketHandlers({ db, tickets, ownerId: cfg.ownerId, publicUrl: publicBase });
const setupUi = createSetupHandlers({ db, publicUrl: publicBase, inspectFor: gid => clientInspector(client, gid, PermissionFlagsBits), feedHealth });
const giveaways = cfg.keySecret
    ? createGiveawayService({ db, tickets, vault: createVault(cfg.keySecret), discord: gwDiscord, itad, countryLookup: id => fetchSteamCountry(id, cfg.steamApiKey), multiBannerUrl: cfg.dashboard?.publicUrl ? `${cfg.dashboard.publicUrl.replace(/\/$/, "")}/multikey.png` : null, log: m => console.log(`[giveaway] ${m}`) })
    : null;
const gw = createGiveawayHandlers({ db, giveaways });
const twitchChat = createTwitchChat({ live: id => dashboard?.liveNow?.game(id) ?? null, db, giveaways, streamGw, crowd: () => crowdGames, member: (g, u) => discord.memberInfo(g, u), site: publicBase ?? "", env: process.env, log: m => console.log(`[twitch chat] ${m}`) });
client.once(Events.ClientReady, () => { if (giveaways && process.env.TWITCH_CHAT !== "off") twitchChat.start(); });
const lfg = createLfgService({ db, discord: gwDiscord, guildName: id => client.guilds.cache.get(id)?.name ?? null, log: m => console.log(`[lfg] ${m}`) });
const pact = createPactService({ db, itad, discord: gwDiscord, log: m => console.log(`[pact] ${m}`) });
const pledge = createPledgeService({ db, discord: gwDiscord, log: m => console.log(`[pledge] ${m}`), refresh: async userId => { const link = db.getSteamLink(userId); if (link?.steamid) await syncSteamLibrary({ db, itad, userId, steamid: link.steamid, apiKey: cfg.steamApiKey, achievements: false }); } });
const lfgUi = createLfgHandlers({ db, lfg, pact, pledge });
const shop = createShop({ db, vault: cfg.keySecret ? createVault(cfg.keySecret) : null, log: m => console.log(`[shop] ${m}`), discord: {
    dm: (userId, payload) => gwDiscord.dm(userId, payload),
    async addRole(guildId, userId, roleId) { const g = await client.guilds.fetch(guildId), m = await g.members.fetch(userId); await m.roles.add(roleId, "Bought in the server shop"); },
    async notify(guildId, payload) { const c = db.getCommunity(guildId), ch = c.mod_log_channel ?? c.log_channel ?? null; if (ch) await gwDiscord.post(ch, payload); }
} });
const shopUi = createShopHandlers({ db, shop, publicUrl: cfg.dashboard?.publicUrl ?? null });
const tourney = createTourneyService({ db, discord: gwDiscord, onChampion: (guildId, userId, t) => shop.award(guildId, userId, `Won ${t.title}`), publicUrl: cfg.dashboard?.publicUrl ? cfg.dashboard.publicUrl.replace(/\/$/, "") : null, log: m => console.log(`[tournament] ${m}`) });
const tourneyUi = createTourneyHandlers({ db, tourney });
const splits = createSplitService({ db, itad, discord: gwDiscord, publicUrl: cfg.dashboard?.publicUrl ? cfg.dashboard.publicUrl.replace(/\/$/, "") : null, log: m => console.log(`[split] ${m}`) });
const splitUi = createSplitHandlers({ db, splits });
const bumps = createBump({ db, isListed: gid => !isHidden(gid) && Boolean(client.guilds.cache.get(gid)) && db.guildSocial(gid).listed, reward: (gid, uid) => shop.bumpReward(gid, uid),
    post: (channelId, payload) => gwDiscord.post(channelId, payload), guildName: gid => client.guilds.cache.get(gid)?.name ?? null,
    publicUrl: cfg.dashboard?.publicUrl ? cfg.dashboard.publicUrl.replace(/\/$/, "") : null, log: m => console.log(`[bump] ${m}`) });
const bumpUi = createBumpHandlers({ bumps });
// a reminder goes to DMs, or the channel it was set in if asked (and there too if DMs are closed)
const reminders = createReminders({ db, log: m => console.log(`[remind] ${m}`),
    async deliver(r) {
        if (r.here && r.channel_id) return void await gwDiscord.post(r.channel_id, reminderPayload(r, { mention: true }));
        try { await gwDiscord.dm(r.discord_id, reminderPayload(r)); }
        catch (err) { if (r.channel_id) await gwDiscord.post(r.channel_id, reminderPayload(r, { mention: true })); else throw err; }
    },
    notify: r => db.addNotification(r.discord_id, { type: "reminder", title: "⏰ Reminder", body: r.text, url: "/reminders" }) });
const shortLinkUi = createShortLinkUi({ db, publicUrl: cfg.dashboard?.publicUrl ?? null, shortUrl: cfg.dashboard?.shortUrl ?? null, ownerId: cfg.ownerId });
const reminderUi = createReminderHandlers({ db, reminders, publicUrl: cfg.dashboard?.publicUrl ? cfg.dashboard.publicUrl.replace(/\/$/, "") : null });
// Join-to-create voice rooms. The adapter is the only part that talks to Discord.
const vcChannel = async id => client.channels.cache.get(id) ?? await client.channels.fetch(id).catch(() => null);
const tempVoice = createTempVoice({ db, log: m => console.log(`[tempvoice] ${m}`), vc: {
    async create(guildId, { name, parentId, limit, ownerId }) {
        const g = client.guilds.cache.get(guildId); if (!g) throw new Error("not in that server");
        const ch = await g.channels.create({ name, type: ChannelType.GuildVoice, parent: parentId ?? undefined, userLimit: limit || undefined, reason: "Join-to-create room" });
        await ch.permissionOverwrites.edit(ownerId, { Connect: true, ViewChannel: true }).catch(() => {}); // the owner can always get back in
        return ch.id;
    },
    async move(guildId, userId, channelId) { const m = await client.guilds.cache.get(guildId)?.members.fetch(userId); if (!m?.voice?.channelId) throw new Error("not in voice"); await m.voice.setChannel(channelId); },
    async remove(channelId) { const c = await vcChannel(channelId); if (c) await c.delete("Join-to-create room emptied"); },
    async humans(channelId) { const c = await vcChannel(channelId); return c ? c.members.filter(m => !m.user.bot).size : null; },
    async edit(channelId, patch) { const c = await vcChannel(channelId); if (!c) throw new UserError("This room is gone."); await c.edit(patch); },
    async everyone(channelId, guildId, { connect, view }) {
        const c = await vcChannel(channelId); if (!c) throw new UserError("This room is gone.");
        const o = {}; if (connect !== undefined) o.Connect = connect; if (view !== undefined) o.ViewChannel = view;
        await c.permissionOverwrites.edit(guildId, o);
    },
    async post(channelId, payload) { const c = await vcChannel(channelId); if (c?.isTextBased?.()) await c.send(payload); },
    async parentOf(channelId) { return (await vcChannel(channelId))?.parentId ?? null; },
    async ownerHere(channelId, ownerId) { return Boolean((await vcChannel(channelId))?.members.has(ownerId)); }
} });
const tempVoiceUi = createTempVoiceHandlers({ tempVoice });
// A Game Junkies squad's own voice channel in the main server. Only the squad gets in, and it goes away like any other room.
const squadRooms = {
    ready: () => Boolean(client.guilds.cache.get(mainGuild.id() ?? "")),
    alive: id => Boolean(id && db.getRoom(id)),
    async open({ title, size, members, hostId, appid }) {
        const g = client.guilds.cache.get(mainGuild.id() ?? ""); if (!g) throw new UserError("The Discord server isn't connected right now. Try again in a minute.");
        const me = g.members.me ?? await g.members.fetchMe(), s = db.getTempVoice(g.id), M = OverwriteType.Member;
        if (!me.permissions.has([PermissionFlagsBits.ManageChannels, PermissionFlagsBits.CreateInstantInvite])) throw new UserError("The bot can't make voice channels in the Discord server. It needs Manage Channels and Create Invite there.");
        const ch = await g.channels.create({ name: `🎮 ${title}`.slice(0, 100), type: ChannelType.GuildVoice, parent: s?.category_id ?? undefined, userLimit: Math.min(99, size + 1), reason: "Game Junkies squad", // one more, for the music bot
            permissionOverwrites: [{ id: g.id, deny: [PermissionFlagsBits.Connect] }, { id: me.id, type: M, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Speak, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.CreateInstantInvite] }, ...members.map(id => ({ id, type: M, allow: [PermissionFlagsBits.Connect, PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Speak] }))] });
        try {
            const inv = await ch.createInvite({ maxAge: 6 * 3600, maxUses: 0, unique: true, reason: "Game Junkies squad" }); db.addRoom(ch.id, g.id, hostId, Date.now());
            ch.send({ embeds: [{ color: 0x4da3ff, author: { name: "Game Junkies squad" }, title: `🎮 ${title}`, url: "https://steamvaluechecker.com/junkies/squads", description: `${members.map(id => `<@${id}>`).join(", ")}\n\nThis channel is just for your squad. It disappears once everyone has left.\n\n🎵 Want music? Run \`/music live\` here. 🎮 \`/together crowdgames\` starts a game while you wait.`, image: { url: `https://cdn.akamai.steamstatic.com/steam/apps/${Number(appid)}/header.jpg` } }], allowedMentions: { parse: [] } }).catch(() => {});
            return { id: ch.id, url: inv.url };
        } catch (e) { db.dropRoom(ch.id); await ch.delete("Couldn't finish the squad's channel").catch(() => {}); throw e; }
    },
    async allow(id, userId) { const c = await vcChannel(id); if (c) await c.permissionOverwrites.edit(userId, { Connect: true, ViewChannel: true, Speak: true }, { type: OverwriteType.Member }); },
    async drop(id) { const c = await vcChannel(id); if (c && !c.members.some(m => !m.user.bot)) { db.dropRoom(id); await c.delete("The squad is over"); } }
};
// rooms nobody ever walked into
setInterval(() => { if (!client.isReady()) return; for (const r of db.allRooms()) if (Date.now() - r.created_at > 30 * 60_000) tempVoice.checkEmpty(r.channel_id).catch(() => {}); }, 5 * 60_000).unref();
const forms = createForms({ db, log: m => console.log(`[forms] ${m}`), api: {
    post: (channelId, payload) => gwDiscord.post(channelId, payload),
    edit: (channelId, messageId, payload) => gwDiscord.edit(channelId, messageId, payload),
    async addRole(guildId, userId, roleId) { const g = await client.guilds.fetch(guildId), m = await g.members.fetch(userId); await m.roles.add(roleId, "Application accepted"); },
    dm: (userId, payload) => gwDiscord.dm(userId, payload),
    guildName: guildId => client.guilds.cache.get(guildId)?.name ?? null
} });
const formUi = createFormHandlers({ db, forms });
const guidesUi = createGuideHandlers({ db, itad, publicUrl: cfg.dashboard?.publicUrl ?? null });
const canIRunUi = createCanIRunHandler({ db, itad, publicUrl: cfg.dashboard?.publicUrl ?? null });
client.on(Events.VoiceStateUpdate, (oldS, newS) => {
    if (newS.member?.user?.bot || oldS.channelId === newS.channelId) return;
    try { if (crowdGames && newS.channelId && newS.channelId === music.status(newS.guild.id).channelId) crowdGames.enter(newS.guild.id, { id: newS.id, name: newS.member?.displayName ?? newS.member?.user?.username ?? "Someone" }); } catch (err) { console.error(`[crowd games] ${err.message}`); }
    tempVoice.onVoice({ guildId: newS.guild.id, userId: newS.id, userName: newS.member?.displayName ?? newS.member?.user?.username, from: oldS.channelId, to: newS.channelId })
        .catch(err => console.error(`[tempvoice] ${err.message}`));
});
client.once(Events.ClientReady, () => { setTimeout(() => tempVoice.sweep().then(n => n && console.log(`[tempvoice] cleared ${n} empty rooms`)).catch(() => {}), 15_000).unref?.(); });
setInterval(() => { if (client.isReady()) reminders.tick().catch(err => console.error(`[remind] ${err.message}`)); }, 20_000).unref();
setInterval(() => { if (client.isReady()) bumps.remind().catch(err => console.error(`[bump] ${err.message}`)); }, 60_000).unref();
const insights = createInsights({ db });
/** /manage insights: the last few weeks at a glance, with a link to the full page. */
async function handleInsights(i) {
    if (!i.guildId) return reply(i, "Use this in a server.");
    const days = i.options.getInteger("days") ?? 30, r = insights.report(i.guildId, days);
    if (!r.tracking) return reply(i, "Nothing counted yet. Insights start the moment I'm in your server, so check back tomorrow.");
    const pct = (a, b) => (b ? `${a >= b ? "▲" : "▼"} ${Math.abs(Math.round((a - b) / b * 100))}%` : "new");
    const best = bestTimes(r.hours, 0, 3).map(b => `<t:${Math.floor(nextAt(b.dow, b.hour) / 1000)}:t> on ${["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"][b.dow]}`);
    const base = cfg.dashboard?.publicUrl ? cfg.dashboard.publicUrl.replace(/\/$/, "") : null;
    return i.reply({ flags: MessageFlags.Ephemeral, embeds: [{ color: 0x4da3ff, title: `📈 ${i.guild?.name ?? "Server"} · last ${days} days`, fields: [
        { name: "Messages", value: `**${r.totals.messages.toLocaleString()}** ${pct(r.totals.messages, r.before.messages)}`, inline: true },
        { name: "Active members", value: `**${r.totals.active.toLocaleString()}** ${pct(r.totals.active, r.before.active)}`, inline: true },
        { name: "Voice", value: `**${Math.round(r.totals.voice / 60).toLocaleString()} h** ${pct(r.totals.voice, r.before.voice)}`, inline: true },
        { name: "Joined · left", value: `**${r.totals.joins}** · **${r.totals.leaves}** (net ${r.totals.joins - r.totals.leaves >= 0 ? "+" : ""}${r.totals.joins - r.totals.leaves})`, inline: true },
        { name: "Busiest channels", value: r.channels.slice(0, 3).map(c => `<#${c.channel_id}> ${c.messages.toLocaleString()}`).join("\n") || "—", inline: true },
        { name: "Best times for an event", value: best.join("\n") || "Not enough yet", inline: true }],
        footer: { text: (r.drifted ? `${r.drifted} member${r.drifted === 1 ? "" : "s"} went quiet this period · ` : "") + (base ? "Charts and the full heatmap are on the Insights page" : "Only counts are kept, never what anyone wrote") } }],
        components: base ? [{ type: 1, components: [{ type: 2, style: 5, label: "Open Insights", url: `${base}/insights` }] }] : [] });
}
/** The next time this weekday and UTC hour comes round, so Discord shows it in each reader's own time. */
function nextAt(dow, hour) { const d = new Date(); d.setUTCMinutes(0, 0, 0); for (let k = 0; k < 8 * 24; k++) { if (d.getUTCDay() === dow && d.getUTCHours() === hour && d > Date.now()) return d.getTime(); d.setUTCHours(d.getUTCHours() + 1); } return Date.now(); }
setInterval(() => { try { insights.flush(); } catch (err) { console.error(`[insights] ${err.message}`); } }, 60_000).unref();
// Raid Shield (shield.js) reaches Discord only through this.
const shieldDiscord = {
    async lockdown(guildId, untilMs) {
        const iso = untilMs ? new Date(untilMs).toISOString() : null;
        await client.rest.put(`/guilds/${guildId}/incident-actions`, { body: { invites_disabled_until: iso, dms_disabled_until: iso } });
    },
    async stripRoles(guildId, userId, reason) {
        const g = await client.guilds.fetch(guildId), m = await g.members.fetch(userId);
        const roles = [...m.roles.cache.values()].filter(r => r.id !== g.id && !r.managed && r.editable);
        if (roles.length) await m.roles.remove(roles, reason);
        return roles.map(r => r.name);
    },
    async postLog(guildId, payload) {
        const c = db.getCommunity(guildId), ch = c.mod_log_channel ?? c.log_channel ?? null;
        if (ch) await gwDiscord.post(ch, payload);
    },
    async dmOwner(guildId, payload) { const g = await client.guilds.fetch(guildId); await gwDiscord.dm(g.ownerId, payload); },
    async snapshot(guildId) {
        const g = await client.guilds.fetch(guildId);
        const roles = [...(await g.roles.fetch()).values()].filter(r => r.id !== g.id && !r.managed)
            .map(r => ({ id: r.id, name: r.name, color: r.color, hoist: r.hoist, mentionable: r.mentionable, permissions: r.permissions.bitfield.toString(), position: r.position }));
        const channels = [...(await g.channels.fetch()).values()].filter(c => c && !c.isThread?.())
            .map(c => ({ id: c.id, name: c.name, type: c.type, parentId: c.parentId ?? null, position: c.rawPosition ?? c.position ?? 0, topic: c.topic ?? null, nsfw: Boolean(c.nsfw), rateLimitPerUser: c.rateLimitPerUser ?? 0,
                bitrate: c.bitrate ?? null, userLimit: c.userLimit ?? null,
                overwrites: [...(c.permissionOverwrites?.cache?.values() ?? [])].map(o => ({ id: o.id, type: o.type, allow: o.allow.bitfield.toString(), deny: o.deny.bitfield.toString() })) }));
        return { roles, channels };
    },
    async live(guildId) {
        const g = await client.guilds.fetch(guildId);
        return { roles: [...(await g.roles.fetch()).keys()], channels: [...(await g.channels.fetch()).keys()] };
    },
    /** Recreates roles first (so channel permissions can point at them), then categories, then the channels inside them. */
    async restore(guildId, { roles, channels }) {
        const g = await client.guilds.fetch(guildId), map = new Map(), why = "Raid Shield: restored from a snapshot";
        let r = 0, c = 0;
        for (const x of [...roles].sort((a, b) => a.position - b.position)) {
            const made = await g.roles.create({ name: x.name, color: x.color, hoist: x.hoist, mentionable: x.mentionable, permissions: BigInt(x.permissions), reason: why });
            map.set(x.id, made.id); r++;
        }
        const live = new Set((await g.roles.fetch()).keys()), liveChans = await g.channels.fetch();
        const ow = list => list.map(o => ({ id: map.get(o.id) ?? o.id, type: o.type, allow: BigInt(o.allow), deny: BigInt(o.deny) })).filter(o => o.type === 1 || live.has(o.id) || [...map.values()].includes(o.id));
        for (const x of [...channels].sort((a, b) => (a.type === 4 ? 0 : 1) - (b.type === 4 ? 0 : 1) || a.position - b.position)) {
            const parent = x.parentId ? (map.get(x.parentId) ?? (liveChans.has(x.parentId) ? x.parentId : null)) : null;
            const made = await g.channels.create({ name: x.name, type: x.type, parent, topic: x.topic ?? undefined, nsfw: x.nsfw, rateLimitPerUser: x.rateLimitPerUser || undefined,
                bitrate: x.bitrate ?? undefined, userLimit: x.userLimit ?? undefined, permissionOverwrites: ow(x.overwrites ?? []), reason: why });
            map.set(x.id, made.id); c++;
        }
        return { roles: r, channels: c };
    }
};
const shield = createShield({ db, discord: shieldDiscord, log: m => console.log(`[shield] ${m}`) });
client.on(Events.GuildAuditLogEntryCreate, (entry, guild) => {
    shield.onAudit(guild.id, { action: entry.action, executorId: entry.executorId, ownerId: guild.ownerId, botId: client.user?.id }).catch(err => console.error(`[shield] ${err.message}`));
});
const calendar = createCalendarService({ db, discord: gwDiscord, log: m => console.log(`[calendar] ${m}`) });
const clubUi = createClubHandlers({ db });
const santaUi = createSantaHandlers({ db, itad, sendDm: (id, p) => discord.sendDm(id, p), nameOf: async id => { const u = await client.users.fetch(id).catch(() => null); return u ? (u.globalName || u.username) : `<@${id}>`; } });
// Channel trivia feeds Arcade XP and prizes; the Arcade side lives in the dashboard, which is set up further down.
let arcadeFinish = null; let islandsOff = null; let townBoardOf = null;
const trivia = createTrivia({ db, onFinish: r => arcadeFinish?.(r), sendMessage: (c, p) => botRest.sendMessage(c, p), editMessage: (c, m, p) => botRest.editMessage(c, m, p), log: m => console.log(`[trivia] ${m}`) });
const hilo = createHilo({ db });
const hiloUi = createHiloHandlers({ hilo, db });
const arcadeUi = createArcadeHandlers({ publicUrl: cfg.dashboard?.publicUrl ?? null, log: m => console.warn(m) });
const triviaUi = createTriviaHandlers({ trivia, hiloUi });
const calendarUi = createCalendarHandlers({ db, calendar, publicUrl: publicBase });

// Tracks health and DMs the owner (OWNER_DISCORD_ID) when something keeps failing.
const ops = createOps({
    sendOwner: async message => { if (cfg.ownerId) await discord.sendDm(cfg.ownerId, { content: message }); }
});

client.once(Events.ClientReady, c => {
    console.log(`Logged in as ${c.user.tag}`);

    // After a reboot the jobs start one after another, not all at once, so the bot doesn't flood Discord or the stores the second it is back.
    let startSlot = 0;
    const sched = (fn, everyMs, opts = {}) => schedule(fn, everyMs, { firstRunMs: 60_000 + 20_000 * startSlot++, ...opts });
    // Price alerts
    sched(
        async () => {
            const s = await runCycle({ db, itad, notifier, voiceMap, log: m => console.log(`[alerts] ${m}`) });
            { const real = s.failed - (s.unreachable ?? 0), why = real ? describeFailures(s) : "";
              // worded so a normal hour (nothing actually broken) isn't flagged as a problem in the log channel
              console.log(`[alerts] checked ${s.checked} items, ${s.alerts} alerts, ${s.delivered} delivered${real ? `, ${real} failed` : ""}${s.unreachable ? `, ${s.unreachable} set aside for members with no way to reach them (tried again tomorrow)` : ""}${s.paused ? `, ${s.paused} paused for unreachable members` : ""}${s.deferred ? `, ${s.deferred} held for quiet hours` : ""}${why ? `. Why: ${why}` : ""}`); }
            beat.alerts = Date.now();
            await ops.cycleDone(s);
        },
        cfg.checkEveryMinutes * 60_000,
        { onError: err => { console.error(`[alerts] ${err.name}: ${err.message}`); ops.cycleThrew(err); } }
    );

    // Giveaways: ends them on time, passes unclaimed prizes on, sends "did it work?" follow-ups, deletes old keys
    if (giveaways) {
        sched(
            async () => { await giveaways.tick(); beat.giveaways = Date.now(); },
            60_000,
            { firstRunMs: 15_000, onError: err => { console.error(`[giveaway] ${err.name}: ${err.message}`); ops.error("giveaways", err); } }
        );
    } else console.log("Giveaways are off (set KEY_ENCRYPTION_SECRET to turn them on).");

    // Support tickets: quiet ones resolve and close on their own
    sched(async () => { await calendar.tick(); }, 5 * 60_000, { onError: err => { console.error(`[calendar] ${err.name}: ${err.message}`); ops.error("calendar", err); } });
    sched(async () => { await shield.daily([...client.guilds.cache.keys()]); }, 60 * 60_000, { firstRunMs: 10 * 60_000, onError: err => { console.error(`[shield] ${err.name}: ${err.message}`); ops.error("raid shield", err); } });
    sched(async () => { await pledge.tick(); }, 30 * 60_000, { onError: err => { console.error(`[pledge] ${err.name}: ${err.message}`); ops.error("pledge", err); } });
    // Steam Market prices for inventories: a few a minute, rarest items first
    sched(async () => { await marketPricer.tick(); }, 60_000, { onError: err => { console.error(`[market] ${err.name}: ${err.message}`); } });
    // Workshop follows: anything updated since the last look gets its followers a message
    sched(async () => { const r = await pollWorkshop({ db, discord, log: m => console.log(`[workshop] ${m}`) }); if (r.updated) console.log(`[workshop] ${r.updated} updated, ${r.sent} messages sent`); }, 15 * 60_000, { onError: err => { console.error(`[workshop] ${err.name}: ${err.message}`); } });
    // Values every saved inventory once a day (it's an upsert per day, so running every 6 hours just keeps today's number current)
    sched(async () => { db.pruneShortLinks(); }, 6 * 3600_000, { onError: err => { console.error(`[short links] ${err.name}: ${err.message}`); } });
    sched(async () => { db.pruneRegionShares(); }, 6 * 3600_000, { onError: err => { console.error(`[region shares] ${err.name}: ${err.message}`); } });
    sched(async () => { db.pruneStreamify(); }, 12 * 3600_000, { onError: err => { console.error(`[streamify] ${err.name}: ${err.message}`); ops.error("streamify", err); } });
    sched(async () => { recordInventoryValues({ db }); }, 6 * 3600_000, { onError: err => { console.error(`[market] ${err.name}: ${err.message}`); ops.error("market", err); } });
    sched(async () => { await pact.tick(); }, 20 * 60_000, { onError: err => { console.error(`[pact] ${err.name}: ${err.message}`); ops.error("pact", err); } });
    sched(async () => { await lfg.tick(); }, 5 * 60_000, { onError: err => { console.error(`[lfg] ${err.name}: ${err.message}`); ops.error("lfg", err); } });
    sched(async () => { await pollBundles(); }, 30 * 60_000, { onError: err => { console.error(`[bundles] ${err.name}: ${err.message}`); ops.error("bundle feed", err); } });
    sched(async () => { await pollCodes(); }, 20 * 60_000, { onError: err => { console.error(`[codes] ${err.name}: ${err.message}`); ops.error("game codes", err); } });
    sched(async () => { await pollDrops(); }, 30 * 60_000, { onError: err => { console.error(`[promos] ${err.name}: ${err.message}`); ops.error("promo drops", err); } });
    sched(async () => { await tickets.tick(); }, 15 * 60_000, { onError: err => { console.error(`[tickets] ${err.name}: ${err.message}`); ops.error("tickets", err); } });

    // Bundles, giveaways, weekly digests, library snapshots, cleanup and the daily backup
    sched(
        async () => {
            const log = m => console.log(`[maintenance] ${m}`);
            const result = {};
            result.extras = await ops.job("extras", () => runExtras({ db, itad, notifier, log }));
            result.tags = await ops.job("genre tags", () => refreshTags({ db, appids: db.allAppsNeedingTags(30), delayMs: 1200 }));
            result.dlcLists = await ops.job("dlc lists", async () => ({ checked: await refreshDlc({ db, appids: db.appsNeedingDlc(30) }) }));
            result.dlc = await ops.job("dlc sales", () => runDlcSales({ db, itad, notifier, log }));
            result.refund = await ops.job("refund warnings", () => runRefundWarnings({ db, notifier }));
            result.refundDrops = await ops.job("refund price drops", () => runRefundDrops({ db, itad, notifier }));
            result.milestones = await ops.job("milestones", () => runMilestones({ db, notifier }));
            result.achv = await ops.job("achievement nudges", () => runAchievementNudges({ db, notifier }));
            result.digest = await ops.job("feed digest", () => runSocialDigest({ db, notifier, dashboardUrl: cfg.dashboard?.publicUrl ?? null }));
            result.nudge = await ops.job("backlog pick", () => runBacklogNudge({ db, notifier }));
            result.wins = await ops.job("alert wins", () => runAlertWins({ db, notifier }));
            result.reviewDrops = await ops.job("review drops", () => runReviewDrops({ db, notifier }));
            result.winBack = await ops.job("win-back patches", () => runWinBack({ db, news, notifier }));
            result.capsule = await ops.job("time capsule", () => runTimeCapsule({ db, notifier }));
            result.yearly = await ops.job("year in games", () => runYearInGames({ db, notifier, site: cfg.dashboard?.publicUrl?.replace(/\/+$/, "") ?? null, render: (userId, name) => renderRecap({ db, userId, name }) }));
            result.serverWrapped = await ops.job("server wrapped", () => runServerWrapped({ db, notifier, log, guildName: id => client.guilds.cache.get(id)?.name,
                nameOfMany: async ids => { const m = new Map(); await Promise.all([...new Set(ids)].map(async id => { try { const u = await client.users.fetch(id); m.set(id, u.globalName ?? u.username); } catch { m.set(id, "a member"); } })); return m; } }));
            result.rivalry = await ops.job("server rivalries", () => runRivalries({ db, notifier, log, guildName: id => client.guilds.cache.get(id)?.name }));
            result.releases = await ops.job("releases", () => runReleases({ db, itad, notifier, log, stillUpcoming: steamStillUpcoming }));
            result.free = await ops.job("free games", () => runFreeGames({ db, itad, notifier, log }));
            result.news = await ops.job("news", () => runNews({ db, news, notifier, log }));
            result.gameClub = await ops.job("game club", () => runGameClubs({ db, notifier, log }));
            result.playtests = await ops.job("playtests", () => runPlaytests({ db, news, abg, notifier, log }));
            result.playtestReminders = await ops.job("playtest reminders", () => runPlaytestReminders({ db, abg, notifier, log }));
            result.epicSoon = await ops.job("epic soon", () => runEpicSoon({ db, soon: epicSoon, notifier, log }));
            result.channelAudit = await ops.job("channel check", () => runChannelAudit({ db, health: feedHealth, guildIds: [...client.guilds.cache.keys()], inspectFor: gid => clientInspector(client, gid, PermissionFlagsBits), log: m => console.warn(`[feeds] ${m}`) }));
            result.feeds = await ops.job("server feeds", () => runGuildFeeds({ db, itad, notifier, log, health: feedHealth }));
            result.hotDeals = await ops.job("hot deals", () => runHotDeals({ db, itad, notifier, log, health: feedHealth }));
            result.saleStarts = await ops.job("sale starts", () => runSaleStarts({ db, notifier, log, health: feedHealth, prepUrl: cfg.dashboard?.publicUrl ? `${String(cfg.dashboard.publicUrl).replace(/\/+$/, "")}/winter-sale` : null }));
            result.serverDigests = await ops.job("server digests", () => runServerDigests({ db, itad, notifier, names: id => client.guilds.cache.get(id)?.name, log }));
            result.friends = await ops.job("friend reminders", () => runFriendReminders({ db, itad, notifier, log }));
            result.digests = await ops.job("digests", () => runDigests({ db, itad, notifier, log }));
            result.snapshots = await ops.job("snapshots", () => runSnapshots({ db, itad, log }));
            result.steamSync = await ops.job("steam auto-sync", () => runSteamAutoSync({ db, itad, apiKey: cfg.steamApiKey, log }));
            result.familySync = await ops.job("steam family refresh", () => runFamilySync({ db, apiKey: cfg.steamApiKey, log }));
            result.wishSync = await ops.job("wishlist auto-sync", () => runWishlistAutoSync({ db, itad, importWishlist, log }));
            try { db.prunePricePoints(); db.pruneAlertLog(); db.pruneSeen(); db.pruneWatches(); db.pruneGuildSeen(); db.prunePlaytime(); db.pruneGiftClaims(); db.pruneStarPosts(); db.prunePolls2(); db.pruneInactiveProfileBgs(BG_INACTIVE_MS); dailySocial(db); } catch (err) { ops.error("cleanup", err); }
            result.watchdog = await ops.job("watchdog", () => runWatchdog({ ops, logs, storage: () => storageReport({ dbPath: cfg.dbPath, backupDir: cfg.backupDir, db }) }));
            result.ownerSummary = await ops.job("owner summary", () => runOwnerSummary({ db, ownerId: cfg.ownerId, sendDm: (id, p) => discord.sendDm(id, p), gather: async () => ({
                servers: client.guilds.cache.size, errors: logs.recent({ level: "error", limit: 500 }).filter(l => l.at >= Date.now() - 7 * 86_400_000).length,
                diskPct: (await storageReport({ dbPath: cfg.dbPath, backupDir: cfg.backupDir, db }))?.volume?.pct ?? null }) }));
            result.releaseNotes = await ops.job("release notes", () => runReleaseNotes({ db, channelId: process.env.RELEASE_CHANNEL_ID, version: LATEST, entry: CHANGELOG[0], sendChannel: (id, p) => discord.sendChannel(id, p) }));
            ops.maintenanceDone(result);
            let backedUp = null;
            try { backedUp = await runBackup({ db, dir: cfg.backupDir, keep: cfg.backupKeep }); await ops.backupDone(backedUp); }
            catch (err) { await ops.backupDone(null, err); }
            // Then the same file goes offsite (once per day; it skips what it already sent). A failure here only warns the owner.
            if (offsite.enabled && backedUp?.file) {
                result.offsite = await ops.job("offsite backup", async () => {
                    try { return await offsite.upload(backedUp.file); }
                    catch (err) { await ops.incident("offsite", `Steam Value Checker: the offsite backup could not be uploaded (${String(err.message).slice(0, 120)}). The local backup is fine.`); throw err; }
                });
            }
        },
        60 * 60_000,
        { onError: err => { console.error(`[maintenance] ${err.name}: ${err.message}`); ops.error("maintenance", err); } }
    );
});

// If the bot is removed from a server, forget that server's alert channel.
// A short setup guide for whoever owns a server the bot just joined. Once per server; a closed DM is ignored.
// A heads-up for the owner whenever the bot is added to or removed from a server, and a short history for the admin Servers page.
client.on(Events.GuildCreate, async guild => {
    try {
        if (isHidden(guild.id) || db.isGuildBlocked(guild.id) || !guild.joinedTimestamp || Date.now() - guild.joinedTimestamp > 5 * 60_000) return;
        const key = `joinalert:${guild.id}:${guild.joinedTimestamp}`;
        if (db.getMeta(key)) return;
        db.setMeta(key, "1");
        try { db.bumpMeta(`invj:${new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date())}`); } catch { /* a missed count is fine */ }
        const members = humanCount(guild);
        pushEvent(db, "adminlog:servers", { kind: "join", at: Date.now(), id: guild.id, name: guild.name, members }, 60);
        if (cfg.ownerId) await discord.sendDm(cfg.ownerId, { embeds: [{ color: 0x57f287, title: "New server", description: `The bot was added to **${guild.name}**.`, fields: [{ name: "Members", value: String(members), inline: true }, { name: "Servers now", value: String(client.guilds.cache.size), inline: true }], footer: { text: `Server ${guild.id}` }, timestamp: new Date().toISOString() }] }).catch(() => {});
    } catch (err) { console.error(`[join-alert] ${err.message}`); }
});
// A server the owner has blocked: leave again right away, before anything else reacts to the join.
client.on(Events.GuildCreate, guild => { if (db.isGuildBlocked(guild.id)) guild.leave().catch(err => console.warn(`[blocked-server] ${err.message}`)); });
client.on(Events.GuildCreate, async guild => {
    if (db.isGuildBlocked(guild.id)) return;
    ensureCreatorRole(guild, cfg.ownerId, console.warn); // also runs for every server at startup, which covers servers the owner is already in
    try {
        if (!guild.joinedTimestamp || Date.now() - guild.joinedTimestamp > 5 * 60_000) return; // GuildCreate also fires for every server at startup
        if (MEMBERS_INTENT) guild.members.fetch({ time: 30_000 }).catch(() => {}); // so its bots can be left out of the member count
        unblockGuild(db, guild.id); // feeds paused while the bot was gone start again
        if (db.getMeta(`welcomed:${guild.id}`)) return;
        db.setMeta(`welcomed:${guild.id}`, "1");
        db.funnelMark(guild.id, "join");
        // A brand-new server (only Discord's default channels) is built for them right away: the usual gaming layout, welcome, XP, and the bot's own channels.
        let auto = null, autoNote = null;
        try {
            const [channels, roles] = await Promise.all([botRest.allChannels(guild.id), botRest.allRoles(guild.id)]);
            if (isFreshGuild({ channels, roles: roles.map(r => ({ ...r, guild_id: guild.id })), memberCount: humanCount(guild) })) {
                auto = await communitySetup({ api: botRest, db, guildId: guild.id, botId: client.user.id, userId: guild.ownerId, fresh: true, baseUrl: publicBase });
            }
        } catch (e) { autoNote = e.userFacing ? e.message : "I tried to set the server up but hit a problem. Run /manage community setup to try again."; }
        if (!auto) createStartChannel({ api: botRest, discord, db, guild, botId: client.user.id, url: publicBase || null }).then(r => { if (r.skipped && r.skipped !== "already made") console.log(`[start-channel] no setup channel in "${guild.name}" (${r.skipped}). Usually it means Manage Channels wasn't granted; the owner gets the setup steps by DM either way.`); }).catch(() => {});
        const link = publicBase ? `${publicBase}/#/setup/${guild.id}` : null;
        let embed = { color: 0xff9800, title: `Steam Value Checker is now in ${guild.name}`,
            description: ["It takes about a minute to set up:", "1. In your server, run **`/manage setup`** and press **Create the channels for me** (or pick existing channels from the menus).", link ? "2. Or do the same on the web: press the button below." : "", "", "Members can then use `/me wishlist import`, `/games value` and `/bot support open`. `/help` lists everything."].filter(x => x !== "" || true).join("\n") };
        if (auto) embed = { ...setupSummary(auto, publicBase, guild.id, MEMBERS_INTENT), title: `${guild.name} is ready`, description: "This looked like a brand-new server, so I set it up for you.\n\n" + setupSummary(auto, publicBase, guild.id, MEMBERS_INTENT).description };
        else if (autoNote) embed = { ...embed, description: embed.description + `\n\n⚠️ ${autoNote}` };
        else embed = { ...embed, description: embed.description + "\n\nWant the full gaming-community layout (channels, roles, welcome, XP, invites)? Run **`/manage community setup`**." };
        const comp = auto ? (publicBase ? [{ type: 1, components: [{ type: 2, style: 5, label: "Fine-tune on the dashboard", url: `${publicBase}/#/community/${guild.id}` }] }] : []) : (link ? [{ type: 1, components: [{ type: 2, style: 5, label: "Open setup page", url: link }] }] : []);
        await discord.sendDm(guild.ownerId, { embeds: [embed], components: comp }).catch(async () => {
            // DMs closed: leave a short note where managers will see it
            const ch = guild.systemChannel; if (ch) await ch.send({ content: "A server manager can run `/manage setup` to get started.", allowedMentions: { parse: [] } });
        });
    } catch { /* the owner may have DMs closed */ }
});

// Music: leave a few minutes after everyone has left the voice channel, and clean up if the bot is removed from one.
client.on(Events.VoiceStateUpdate, (oldS, newS) => {
    try {
        if (!music) return;
        if (oldS.id === client.user?.id && oldS.channelId && !newS.channelId) music.onBotDisconnected(oldS.guild.id);
        else music.onVoiceChange(oldS.guild.id);
    } catch (err) { console.error(`[music] ${err.message}`); }
});
client.once(Events.ClientReady, () => { setTimeout(() => music?.autoBoot().catch(err => console.error(`[music] ${err.message}`)), 8000).unref?.(); }); // rejoin Auto DJ channels that have people in them after a restart
client.on(Events.GuildDelete, guild => { if (guild.available !== false && !isHidden(guild.id)) { try { pushEvent(db, "adminlog:servers", { kind: "leave", at: Date.now(), id: guild.id, name: guild.name ?? "a server", members: null }, 60); if (cfg.ownerId) discord.sendDm(cfg.ownerId, { embeds: [{ color: 0xed4245, title: "Server left", description: `The bot is no longer in **${guild.name ?? guild.id}**.`, fields: [{ name: "Servers now", value: String(client.guilds.cache.size), inline: true }], timestamp: new Date().toISOString() }] }).catch(() => {}); } catch { /* the alert is a nicety */ } } music?.onBotDisconnected(guild.id); if (guild.available !== false) { db.clearGuildChannel(guild.id); db.forgetCommunityGuild(guild.id); } });

// The AI companion. Only answers in servers where a manager turned it on, in the channel they picked (or any channel).
const rt = createRuntimeCfg(db, { ...(cfg.aiModel ? { ai_model: cfg.aiModel } : {}), ...(PROVIDER_IDS.includes(cfg.aiProvider) ? { ai_provider: cfg.aiProvider } : {}), ai_daily_cap: cfg.aiDailyCap });
const keyVault = cfg.keySecret ? createVault(cfg.keySecret) : null;
const botKey = createBotKey({ db, vault: keyVault, envKey: cfg.anthropicKey, rt, check: (k, o) => ai.checkKey(k, o) });
/** A server's own API key, decrypted, or null. */
const serverKey = gid => {
    const c = gid ? db.getCommunity(gid) : null;
    const key = c?.ai_key && keyVault ? keyVault.decrypt(c.ai_key) : null;
    return key ? { key, provider: c.ai_provider || "anthropic", model: c.ai_model || null } : null;
};
const aiTools = createAiTools({ db, itad, news, fx, lfg, calendar, dashUrl: cfg.dashboard?.publicUrl ?? null, nameOf: id => client.users.cache.get(id)?.displayName ?? null });
const mainGuild = createMainGuild({ db, client, configuredId: cfg.mainGuildId, configuredInvite: cfg.supportInvite, log: t => console.log(`[main server] ${t}`) });
client.once(Events.ClientReady, () => { // a minute after start, tell the owner it came back and whether anything has gone wrong since
    setTimeout(() => {
        const errs = logs.recent({ level: "error", limit: 200 }).filter(l => l.at >= STARTED_AT);
        runBootNotice({ db, ownerId: cfg.ownerId, sendDm: (id, p) => discord.sendDm(id, p), version: LATEST, servers: client.guilds.cache.size, errors: errs.length,
            topError: groupErrors(errs, 1).map(g => `${g.where}: ${g.message} (${g.count})`)[0] ?? null }).catch(err => console.error(`[boot] ${err.message}`));
    }, 60_000).unref?.();
});
client.once(Events.ClientReady, () => { mainGuild.detect(); mainGuild.ensureInvite().catch(() => {}); });
voterRole = createVoterRole({ db, client, mainGuild, log: t => console.log(`[voter role] ${t}`) });
setInterval(() => voterRole.sweep().catch(() => {}), 5 * 60_000).unref?.();
const supporters = createSupporters({ db, client, mainGuild, renewUrl: publicBase ? publicBase + "/#/tip" : null, publicUrl: publicBase ?? null, dm: (id, p) => discord.sendDm(id, p), log: t => console.log(`[supporters] ${t}`) });
setInterval(() => supporters.sweep().then(() => supporters.remind()).catch(() => {}), 15 * 60_000).unref?.();
// Free games to the project's X account. Off until the owner turns it on in the admin panel and the four X keys are set.
const indieSvc = createIndie();
const xposter = createXPoster({ db, log: m => console.log(`[x] ${m}`) });
// Friday's roundup of the week's best Steam sales: an X post and, if a channel is set on the admin page, a Discord post
const indieNews = createIndieNews({ db, dm: (id, p) => discord.sendDm(id, p), base: publicBase, log: m => console.log(`[indie news] ${m}`) });
const indieSpotlight = createSpotlight({ db, xposter, postChannel: notifier.postChannel, base: publicBase, postDiscord: (id, p) => discord.sendChannel(id, p), inviteUrl: () => (cfg.clientId ? botInviteUrl(cfg.clientId) : null), log: m => console.log(`[indie spotlight] ${m}`) });
const referrals = createReferrals({ db, supporters, dm: (id, p) => discord.sendDm(id, p), publicUrl: publicBase, log: t => console.log(`[referrals] ${t}`) });
const weekly = createWeekly({ db, itad, xposter, base: publicBase, postDiscord: (id, p) => discord.sendChannel(id, p), inviteUrl: () => (cfg.clientId && publicBase ? `${publicBase}/invite?src=weekly-post` : cfg.clientId ? botInviteUrl(cfg.clientId) : null), log: t => console.log(`[weekly deals] ${t}`) });
// every few minutes: send any scheduled posts that have come due, then the automatic free-game post if that's switched on
setTimeout(() => setInterval(() => {
    ops.job("weekly deals", () => weekly.tick()).catch(() => {});
    ops.job("indie spotlight", () => indieSpotlight.tick()).catch(() => {});
    ops.job("indie sync", () => indieSvc.syncDue(db, { limit: 5, log: m => console.log(`[indie] ${m}`) })).catch(() => {});
    if (!xposter.configured()) return;
    xposter.flush().catch(() => {});
    if (xposter.status().enabled) ops.job("x posts", async () => xposter.tick(await itad.getGiveawayList())).catch(() => {});
}, 3 * 60_000).unref?.(), 2 * 60_000).unref?.();
const square = createSquare({ ...squareConfig(), publicUrl: publicBase ?? "" });
const ai = createAiChat({ db, key: () => botKey.key(), rt, tools: aiTools, keyFor: serverKey, lite: q => liteAnswer({ ...q, tools: aiTools }), isMain: g => mainGuild.isMain(g), isPlus: g => Boolean(db.getCommunity(g)?.ai_plus), ownerId: cfg.ownerId, log: t => console.error(`[ai] ${t}`) });
supportAi = createSupportAi({ db, key: () => botKey.key(), rt, tools: aiTools, list: () => faqList(x => x !== "keyshop" || Boolean(keyShops?.open())), base: publicBase ?? "", log: t => (t.startsWith("held back") ? console.log : console.error)(`[live chat] ${t}`) });
const guideThrottle = createGuideThrottle();
/** A how-to question gets a step by step guide from the bot itself. Returns true when it answered. */
async function guideReply(m, c) {
    const own = matchServerGuide(m.content, db.listServerGuides(m.guildId));
    const g = own ?? matchGuide(m.content, { hasVerifiedRole: Boolean(c.verified_role_id) });
    if (!g) return false;
    const me = m.guild?.members?.me;
    const perms = me ? m.channel.permissionsFor(me) : null;
    if (perms && !perms.has(["SendMessages", "EmbedLinks", "AttachFiles"])) return false;
    if (!guideThrottle.allow({ guildId: m.guildId, channelId: m.channelId, userId: m.author.id, guideId: own ? `s${own.id}` : g.id })) return false;
    await m.channel.sendTyping?.().catch(() => {});
    const payload = own ? serverGuidePayload(own) : await guidePayload(g, { publicUrl: cfg.dashboard?.publicUrl ?? null });
    db.bumpUsage?.(own ? "guide:server" : `guide:${g.id}`);
    await m.reply({ ...payload, allowedMentions: { parse: [], repliedUser: false } }).catch(() => {});
    return true;
}
async function aiReply(m, t) {
    const need = permsNotice(missingAiPerms(m.guild?.members?.me ? m.channel.permissionsFor(m.guild.members.me) : null), m.channelId);
    if (need) {
        if (!shouldTell(m.channelId)) return;
        if (need.where === "channel") return void await m.channel.send({ content: need.text, allowedMentions: { parse: [] } }).catch(() => {});
        return void await m.author.send({ content: need.text }).catch(() => {});
    }
    if (asksCreator(t.question)) {
        const embed = creatorEmbed({ creator: cfg.creator, logo: publicBase ? `${publicBase}/creator.png` : null });
        return void await m.reply({ embeds: [embed], allowedMentions: { parse: [], repliedUser: rt.get("ai_ping_reply") } }).catch(() => {});
    }
    // The conversation so far: walk up the chain of replies, so "and what about the second one?" has something to refer to.
    const history = [];
    try {
        let ref = m.reference?.messageId ? await m.channel.messages.fetch(m.reference.messageId) : null;
        for (let n = 0; ref && n < rt.get("ai_history"); n++) {
            const mine = ref.author.id === client.user.id;
            history.unshift({ role: mine ? "assistant" : "user", content: mine ? ref.content : parseTrigger(ref.content, client.user.id, { phrase: true })?.question ?? ref.content });
            ref = ref.reference?.messageId ? await m.channel.messages.fetch(ref.reference.messageId).catch(() => null) : null;
        }
    } catch { /* no history: answer on its own */ }
    await m.channel.sendTyping?.().catch(() => {});
    const r = await ai.answer({ guildId: m.guildId, userId: m.author.id, name: m.member?.displayName ?? m.author.globalName ?? m.author.username, question: t.question, history,
        scope: { channelId: m.channelId, canManage: Boolean(m.member?.permissions?.has?.("ManageGuild")), mentions: [...m.mentions.users.values()].filter(u => !u.bot && u.id !== m.author.id).slice(0, 3).map(u => ({ id: u.id, name: m.guild?.members?.cache?.get(u.id)?.displayName ?? u.globalName ?? u.username })) } });
    const mentions = { parse: [], repliedUser: rt.get("ai_ping_reply") };
    if (r.ok) {
        const extra = cardsPayload(r.cards ?? [], { db, userId: m.author.id });
        return void await m.reply({ content: r.text, allowedMentions: mentions, ...extra }).catch(() => m.reply({ content: r.text, allowedMentions: mentions }).catch(() => {}));
    }
    if (r.reason === "cooldown") return void (rt.get("ai_react") && await m.react("⏳").catch(() => {}));
    if (r.reason === "cap" && !rt.get("ai_limit_notice")) return;
    if (AI_FAILURES[r.reason]) await m.reply({ content: AI_FAILURES[r.reason], allowedMentions: mentions }).catch(() => {});
}

// The trap channel's notice shows how many accounts it has banned. A raid can ban many at once, so edits are bundled to one every few seconds.
const trapTimers = new Map();
function queueTrapCount(guildId) {
    if (trapTimers.has(guildId)) return;
    trapTimers.set(guildId, setTimeout(() => {
        trapTimers.delete(guildId);
        refreshHoneypotNotice({ db, api: botRest, guildId }).catch(err => console.error(`[honeypot] counter: ${err.message}`));
    }, 4000).unref?.() ?? null);
}

// A live poll also takes votes typed in its channel: "2", "#2", or the option's name. Needs the Message Content intent to read them.
async function chatVote(m) {
    try {
        const r = chatVoteFor(db, { channelId: m.channelId, userId: m.author.id, content: m.content });
        if (!r) return;
        await botRest.editMessage(m.channelId, r.id, { embeds: [pollEmbed(r.state)], components: pollButtons(r.state.options) }).catch(() => {});
        m.react?.("✅").catch(() => {});
    } catch { /* a missed chat vote isn't worth an error */ }
}

// ---- community: XP, welcome, invites ----
// A winner replies to the bot's DM with a screenshot after confirming a prize.
const proofSeen = new Map(); // userId -> last time we handled a DM, so a spammer can't make us download file after file
// Insights: a count per message (never the text), per server, channel and hour.
client.on(Events.MessageCreate, m => { if (m.guildId && !m.author?.bot && !m.webhookId) insights.onMessage(m.guildId, m.channelId, m.author.id); });
// The hidden vouch command: "vouch" or "!vouch" in my DMs (or "!vouch" in a server) shows a winner their prizes,
// lets them confirm one, and lets them send a screenshot again. It isn't a slash command on purpose, so it never shows up in the menu.
const VOUCH_WORDS = /^\s*[!/.]?vouch(es)?\s*$/i;
async function vouchCommand(m) {
    const payload = vouchLookupPayload(giveaways.vouchLookup(m.author.id));
    if (!m.guildId) return void await m.reply({ ...payload, allowedMentions: { repliedUser: false } }).catch(() => {});
    // In a server the buttons belong in DMs, so the channel only gets a thumbs-up.
    const sent = await m.author.send(payload).then(() => true, () => false);
    if (sent) await m.react("📬").catch(() => {});
    else await m.reply({ content: "I couldn't DM you. Open your DMs from this server and try `!vouch` again (or just DM me `vouch`).", allowedMentions: { repliedUser: false } }).catch(() => {});
}
client.on(Events.MessageCreate, async m => {
    try {
        if (!m.guildId || m.author.bot || m.webhookId || !giveaways || !VOUCH_WORDS.test(m.content ?? "") || !m.content.trim().startsWith("!")) return;
        await vouchCommand(m);
    } catch (e) { console.error(`[vouch] ${e?.message}`); }
});
client.on(Events.MessageCreate, async m => {
    try {
        if (m.guildId || m.author.bot || !giveaways) return;
        if (VOUCH_WORDS.test(m.content ?? "") && !m.attachments?.size) return void await vouchCommand(m);
        const waitingProof = giveaways.awaitingProof(m.author.id);
        // A winner who skips the button and just DMs a screenshot of their redeemed prize: count it as the confirmation.
        const unconfirmed = !waitingProof && m.attachments?.size ? giveaways.unconfirmedPrize(m.author.id) : null;
        if (!waitingProof && !unconfirmed) return;
        const last = proofSeen.get(m.author.id) ?? 0;
        if (Date.now() - last < 3000) return;
        if (proofSeen.size > 500) proofSeen.clear();
        proofSeen.set(m.author.id, Date.now());
        const a = m.attachments?.first();
        if (!a) return void await m.reply({ content: "Send a screenshot or a short video as an attachment and I'll post it. 📸", allowedMentions: { repliedUser: false } }).catch(() => {});
        let r;
        try { r = unconfirmed ? (await giveaways.confirmWithProof(m.author.id, await fetchProofImage(a))) ?? new UserError("That prize was already confirmed. Send `vouch` to see where it stands.") : await giveaways.addProof(m.author.id, await fetchProofImage(a)); } catch (e) { r = e; }
        const text = r instanceof Error ? (r instanceof UserError ? r.message : "I couldn't add that screenshot. Try again in a moment.")
            : unconfirmed ? `Thanks! I marked **${r.label}** as redeemed and posted your vouch with the screenshot ✅ ${r.link}` : `Posted ✅ ${r.link}`;
        await m.reply({ content: text, allowedMentions: { repliedUser: false } }).catch(() => {});
    } catch (e) { console.error(`[proof] ${e?.message}`); }
});

// A scam edited into an old, harmless message gets the same treatment as a new one.
client.on(Events.MessageUpdate, async (before, m) => {
    try {
        if (!m.guildId || !m.author || m.author.bot || m.webhookId || m.system || !m.content || before?.content === m.content) return;
        const p = m.member?.permissions;
        const staff = m.guild?.ownerId === m.author.id || Boolean(p?.has?.(["Administrator"]) || p?.has?.(["ManageMessages"]) || p?.has?.(["ModerateMembers"]));
        await automod.onMessage({ guildId: m.guildId, channelId: m.channelId, messageId: m.id, authorId: m.author.id, content: m.content, roles: [...(m.member?.roles?.cache?.keys?.() ?? [])], staff, deleteMessage: () => m.delete(), edited: true });
    } catch (e) { console.error(`[automod edit] ${e?.message}`); }
});

client.on(Events.MessageCreate, async m => {
    try {
        if (!m.guildId || m.author.bot || m.webhookId || m.system) return;
        // The trap channel: anyone who talks there (other than staff) is banned, and never earns XP.
        if (m.channelId === db.getCommunity(m.guildId).honeypot_channel) {
            const p = m.member?.permissions;
            const staff = m.guild?.ownerId === m.author.id || Boolean(p?.has?.(["Administrator"]) || p?.has?.(["BanMembers"]) || p?.has?.(["ManageMessages"]) || p?.has?.(["ModerateMembers"]));
            const res = await honeypotHit({ db, moderation, guildId: m.guildId, channelId: m.channelId, userId: m.author.id, botId: client.user.id, staff,
                deleteMessage: () => m.delete(), log: t => console.error(`[honeypot] ${t}`), onBan: () => queueTrapCount(m.guildId), settings: { enabled: rt.get("trap_enabled"), deleteDays: rt.get("trap_delete_days") } });
            if (res === "banned") await m.delete().catch(() => {});
            return;
        }
        {
            // Auto-moderation runs first: a message it removes never earns XP or gets a reply.
            const p = m.member?.permissions;
            const staff = m.guild?.ownerId === m.author.id || Boolean(p?.has?.(["Administrator"]) || p?.has?.(["ManageMessages"]) || p?.has?.(["ModerateMembers"]));
            const hit = await automod.onMessage({ guildId: m.guildId, channelId: m.channelId, messageId: m.id, authorId: m.author.id, content: m.content ?? "", roles: [...(m.member?.roles?.cache?.keys?.() ?? [])], staff,
                mentionCount: (m.mentions?.users?.size ?? 0) + (m.mentions?.roles?.size ?? 0) + (m.mentions?.everyone ? 1 : 0), deleteMessage: () => m.delete(), authorName: `${m.author.username} ${m.member?.displayName ?? ""} ${m.author.globalName ?? ""}`,
                attachments: [...(m.attachments?.values?.() ?? [])].map(a => a.name ?? ""), joinedAt: m.member?.joinedTimestamp ?? null });
            if (hit) return;
        }
        if (m.content) await chatVote(m);
        // playing a crowd game: next to its post, or in the voice channel's own chat
        if (m.content && crowdGames?.on(m.guildId)) { const r = crowdGames.room(m.guildId); if (m.channelId === r.postIn || m.channelId === music.status(m.guildId).channelId) crowdGames.said(m.guildId, { id: m.author.id, name: m.member?.displayName ?? m.author.username }, m.content); }
        let guided = false;
        {
            const c = db.getCommunity(m.guildId);
            if (c.unfurl_on && m.content) unfurl.handle(m).catch(err => console.error(`[unfurl] ${err.message}`));
            if (c.guides_on !== 0 && m.content) guided = await guideReply(m, c);
            if (!guided && c.ai_on && rt.get("ai_enabled") && (!c.ai_channel || c.ai_channel === m.channelId)) {
                const t = parseTrigger(m.content, client.user.id, { phrase: CONTENT_INTENT, max: rt.get("ai_max_question") });
                if (t) aiReply(m, t).catch(err => console.error(`[ai] ${err.message}`));
            }
        }
        const r = await community.onMessage({ guildId: m.guildId, userId: m.author.id });
        if (!r?.leveled) return;
        if (!m.author.bot) pushOverlayEvent(m.guildId, { type: "level", name: m.member?.displayName ?? m.author.username, avatar: m.member?.displayAvatarURL?.({ size: 128, extension: "png" }) ?? m.author.displayAvatarURL?.({ size: 128, extension: "png" }), count: r.level });
        const c = db.getCommunity(m.guildId);
        if (c.levelup_mode === "off") return;
        const target = c.levelup_mode === "channel" && c.levelup_channel ? await client.channels.fetch(c.levelup_channel).catch(() => null) : m.channel;
        await target?.send({ content: `🎉 <@${m.author.id}> reached **level ${r.level}**!`, allowedMentions: { users: [m.author.id] } }).catch(() => {});
    } catch (err) { console.error(`[xp] ${err.name}: ${err.message}`); }
});
client.on(Events.GuildMemberUpdate, (before, after) => {
    if (!before?.premiumSince && after?.premiumSince && !after.user?.bot) pushOverlayEvent(after.guild.id, { type: "boost", name: after.displayName ?? after.user?.username, avatar: after.displayAvatarURL?.({ size: 128, extension: "png" }), count: after.guild.premiumSubscriptionCount ?? null });
});
client.on(Events.GuildMemberAdd, async member => {
    if (!member.user?.bot) pushOverlayEvent(member.guild.id, { type: "join", name: member.displayName ?? member.user?.username, avatar: member.displayAvatarURL?.({ size: 128, extension: "png" }), count: member.guild.memberCount ?? null });
    if (member.id === cfg.ownerId) ensureCreatorRole(member.guild, cfg.ownerId, console.warn);
    if (!member.user?.bot) insights.onJoin(member.guild.id);
    if (!member.user?.bot) shield.onJoin(member.guild.id).catch(err => console.error(`[shield] ${err.message}`));
    if (!member.user?.bot && await automod.onJoin({ guildId: member.guild.id, userId: member.id, createdAtMs: member.user?.createdTimestamp ?? null })) return; // the raid guard handled them: no welcome message
    if (member.guild.id === mainGuild.detect?.()) supporters.onJoin(member.id);
    try { await community.onJoin({ guildId: member.guild.id, guildName: member.guild.name, count: humanCount(member.guild), member: { id: member.id, username: member.user.username, avatar: member.user.avatar, bot: member.user.bot } }); }
    catch (err) { console.error(`[welcome] ${err.name}: ${err.message}`); }
});
client.on(Events.GuildMemberRemove, async member => {
    if (!member.user?.bot) insights.onLeave(member.guild.id);
    try { await community.onLeave({ guildId: member.guild.id, member: { id: member.id, username: member.user?.username ?? "someone", bot: member.user?.bot } }); }
    catch (err) { console.error(`[leave] ${err.name}: ${err.message}`); }
});
client.on(Events.InviteCreate, inv => { if (inv.guild) community.cacheInvite(inv.guild.id, { code: inv.code, uses: inv.uses ?? 0, max_uses: inv.maxUses ?? 0, inviter: inv.inviter ? { id: inv.inviter.id } : null }); });
client.on(Events.InviteDelete, inv => { /* kept in the cache until the next join so a last-use invite can still be matched */ });
// Voice XP: a few points a minute for people in a voice channel with someone else, not muted or deafened.
setInterval(async () => {
    try {
        for (const g of client.guilds.cache.values()) {
            // insights count everyone in voice, whether or not the server uses XP
            const inVoice = [...g.voiceStates.cache.values()].filter(v => v.channelId && v.channelId !== g.afkChannelId && !v.member?.user?.bot).map(v => v.id);
            if (inVoice.length) insights.onVoice(g.id, inVoice);
            if (!db.getCommunity(g.id).xp_on) continue;
            const by = new Map();
            for (const v of g.voiceStates.cache.values()) { if (!v.channelId || v.member?.user?.bot || v.channelId === g.afkChannelId) continue; if (!by.has(v.channelId)) by.set(v.channelId, []); by.get(v.channelId).push(v); }
            const ids = [...by.values()].filter(a => a.length >= 2).flat().filter(v => !v.selfMute && !v.selfDeaf && !v.serverMute && !v.serverDeaf).map(v => v.id);
            if (ids.length) await community.onVoiceMinute(g.id, ids);
        }
    } catch (err) { console.error(`[voice xp] ${err.message}`); }
}, 60_000).unref();

const reply = (i, content) => i.reply({ content, flags: MessageFlags.Ephemeral });
const beat = { alerts: null, giveaways: null, bundles: null, bundleError: null }; // when each background job last finished, for the status page
const staleAfter = (at, everyMs) => (at === null ? Date.now() - STARTED_AT > everyMs * 3 : Date.now() - at > everyMs * 3);
const status = createStatusMonitor({
    db, log: m => console.warn(`[status] ${m}`),
    notify: text => (cfg.ownerId ? discord.sendDm(cfg.ownerId, { content: text }) : null),
    probes: {
        gateway: { name: "Discord gateway and bot", desc: "Connection to Discord and slash command handling", critical: true, check: () => {
            if (!client.isReady() || client.ws.status !== 0) return { state: "down", detail: "Not connected to Discord" };
            const ping = client.ws.ping;
            return { state: ping > 1000 ? "degraded" : "operational", detail: Number.isFinite(ping) && ping >= 0 ? `${Math.round(ping)} ms` : null };
        } },
        database: { name: "Database", desc: "Wishlists, libraries, settings and giveaways", critical: true, check: () => { db.getMeta("last_run"); return { state: "operational" }; } },
        prices: { name: "Price data", desc: "IsThereAnyDeal lookups for prices, bundles and free games", critical: false, check: () => {
            const h = itad.health;
            if (!h?.lastErrorAt) return { state: "operational" };
            const recentErr = Date.now() - h.lastErrorAt < 15 * 60_000 && (!h.lastOkAt || h.lastErrorAt > h.lastOkAt);
            return recentErr ? { state: "degraded", detail: `Lookups failing (${h.lastError})` } : { state: "operational" };
        } },
        alerts: { name: "Deal and free game alerts", desc: "Hourly checks of every wishlist, free games and bundles", critical: false, check: () =>
            staleAfter(beat.alerts, cfg.checkEveryMinutes * 60_000) ? { state: "degraded", detail: "The last check is overdue" } : { state: "operational" } },
        ...(giveaways ? { giveaways: { name: "Giveaway engine", desc: "Ends giveaways on time and delivers prize keys", critical: false, check: () =>
            staleAfter(beat.giveaways, 60_000) ? { state: "degraded", detail: "The last run is overdue" } : { state: "operational" } } } : {}),
        freesources: { name: "Free game sources", desc: "Amazon Luna claims, GamerPower giveaways, Epic's upcoming free games, Steam news and Top.gg votes", critical: false, plural: true, check: () => {
            const bad = [["Amazon Luna", luna.health()], ["GamerPower", gamerPower.health()], ["Epic Games Store", epicSoon.health()], ["Steam news", news.health()], ["Top.gg votes", topgg.health()]].filter(([, h]) => h.enabled !== false && h.lastErrorAt && (!h.lastOkAt || h.lastErrorAt > h.lastOkAt));
            return bad.length ? { state: "degraded", detail: `Can't read ${bad.map(([n, h]) => `${n} (${/http5\d\d/i.test(String(h.lastError)) ? `${h.lastError}, a problem on their end, nothing to fix here` : h.lastError})`).join(" or ")}` } : { state: "operational" };
        } },
        bundlefeed: { name: "Bundle feed", desc: "Humble, Fanatical, IndieGala and Steam bundles posted to servers", critical: false, check: () => {
            if (staleAfter(beat.bundles, 30 * 60_000)) return { state: "degraded", detail: "The last check is overdue" };
            return beat.bundleError ? { state: "degraded", detail: `Can't read ${String(beat.bundleError).slice(0, 120)}` } : { state: "operational" };
        } },
        ...(square?.enabled ? { payments: { name: "Supporter payments", desc: "Square checkout and the webhook that hands out passes", critical: false, check: () => {
            const last = readEvents(db, "adminlog:square", 20).find(e => /^(Paid|Rejected|Refunded|Error)/.test(e.what));
            return last && /^(Rejected|Error)/.test(last.what) ? { state: "degraded", detail: "Square's last call was turned away. Check the webhook key and address" } : { state: "operational" };
        } } } : {}),
        golive: { name: "Go-live detection", desc: "Noticing when linked Twitch, Kick and YouTube streamers go live", critical: false, check: () => {
            const h = streamWatch.health();
            if (!h.linked) return { state: "operational" };
            if (h.failed.length) return { state: "degraded", detail: `Can't check ${h.failed.join(" and ")}` };
            return h.lastTickAt && Date.now() - h.lastTickAt > 15 * 60_000 ? { state: "degraded", detail: "The last check is overdue" } : { state: "operational" };
        } },
        dashboard: { name: "Web dashboard", desc: "This website and its API", critical: false, check: () => ({ state: "operational" }) }
    }
});
client.once(Events.ClientReady, () => { if (MEMBERS_INTENT) warmMembers(client.guilds.cache, { log: m => console.log(`[members] ${m}`) }); }); // so bots can be left out of member counts
client.once(Events.ClientReady, () => { if (process.env.PRESENCE !== "off") startPresence({ client, db, supportUrl: cfg.creator?.url, log: m => console.log(m) }); });
client.once(Events.ClientReady, () => { status.start(); registerLinkedRoles(botRest, cfg.dashboard?.publicUrl ?? null, m => console.log(m)).then(ok => ok && console.log("[linked roles] conditions registered")); });
// Remember each server's invite counts so a join can be matched to the invite that was used.
client.once(Events.ClientReady, () => { // refresh each server's #leaderboard when it is due
    const tick = () => tickLeaderboards({ db, api: botRest, base: publicBase, has: id => client.guilds.cache.has(id), log: m => console.log(`[leaderboard] ${m}`) }).catch(() => {});
    setTimeout(tick, 60_000).unref?.(); setInterval(tick, 10 * 60_000).unref?.();
});
client.once(Events.ClientReady, () => { // notice when linked streamers go live or finish
    let busy = false;
    const tick = () => { if (busy) return; busy = true; streamWatch.tick().catch(e => console.log(`[stream watch] ${e.message}`)).finally(() => { busy = false; }); };
    setTimeout(tick, 75_000).unref?.(); setInterval(tick, CHECK_EVERY_MS).unref?.();
});
client.once(Events.ClientReady, () => { // Top.gg votes, checked every three minutes
    if (!topgg.enabled) return;
    let busy = false;
    const tick = () => { if (busy) return; busy = true; topgg.poll().catch(e => console.log(`[topgg] ${e.message}`)).finally(() => { busy = false; }); };
    setTimeout(tick, 45_000).unref?.(); setInterval(tick, 3 * 60_000).unref?.();
});
client.once(Events.ClientReady, () => { // BotBoard listing: the live server count on start-up, then every 30 minutes (needs the BOTBOARD_TOKEN secret)
    const key = process.env.BOTBOARD_TOKEN;
    if (!key) return;
    const push = async () => {
        try {
            const res = await fetch(`https://www.botboard.gg/api/v1/bots/${client.user.id}/stats`, {
                method: "POST", headers: { Authorization: key, "Content-Type": "application/json" },
                body: JSON.stringify({ server_count: client.guilds.cache.size }), signal: AbortSignal.timeout(15_000)
            });
            if (!res.ok) console.log(`[botboard] server count push answered ${res.status}`);
        } catch (e) { console.log(`[botboard] ${e.message}`); }
    };
    setTimeout(push, 20_000).unref?.(); setInterval(push, 30 * 60_000).unref?.();
});
client.once(Events.ClientReady, () => { // squad-up posts: two or more members in the same game (checked every three minutes)
    if (!nowPlaying.enabled) return;
    let busy = false;
    const tick = () => { if (busy) return; busy = true; runSquadUps({ db, src: nowPlaying, notifier, log: m => console.log(`[now playing] ${m}`) }).catch(e => console.log(`[now playing] ${e.message}`)).finally(() => { busy = false; }); };
    setTimeout(tick, 100_000).unref?.(); setInterval(tick, 3 * 60_000).unref?.();
});
client.once(Events.ClientReady, () => { // post a meme in every server whose timer is up (checked every five minutes)
    let busy = false;
    const tick = () => { if (busy) return; busy = true; tickMemes({ db, api: botRest, memes, health: feedHealth, has: id => client.guilds.cache.has(id), log: m => console.log(`[memes] ${m}`) }).catch(() => {}).finally(() => { busy = false; }); };
    setTimeout(tick, 90_000).unref?.(); setInterval(tick, 5 * 60_000).unref?.();
});
// Starboard: reactions arrive as raw gateway events, so they count on messages the bot never saw too. Polls close themselves when their time is up.
client.on(Events.Raw, p => {
    if (p?.t === "MESSAGE_REACTION_ADD" || p?.t === "MESSAGE_REACTION_REMOVE") toolsStar.onReaction(p.d).catch(() => {});
    else if (p?.t === "MESSAGE_REACTION_REMOVE_ALL" || p?.t === "MESSAGE_REACTION_REMOVE_EMOJI") toolsStar.onCleared(p.d).catch(() => {});
});
client.once(Events.ClientReady, () => { let busy = false; setInterval(() => { if (busy) return; busy = true; toolsPolls.tick().catch(() => {}).finally(() => { busy = false; }); }, 60_000).unref?.(); });
client.once(Events.ClientReady, async () => { if (!MEMBERS_INTENT) return; for (const g of client.guilds.cache.values()) { await community.refreshInvites(g.id); await new Promise(r => setTimeout(r, 300)); } });
const aboutInfo = () => collectAbout({ client, db, cfg, startedAt: STARTED_AT, version: VERSION });
/** Splits long text at line breaks so each piece fits one embed description (4096). Discord allows 6000 characters across a message's embeds. */
export function chunkText(text, max = 3900) {
    const out = [];
    let cur = "";
    for (const line of String(text).split("\n")) {
        if (cur && cur.length + line.length + 1 > max) { out.push(cur); cur = ""; }
        cur += (cur ? "\n" : "") + line;
    }
    if (cur) out.push(cur);
    return out;
}
const embedReply = (i, description) =>
    i.reply({ ...pagedPayload(db, { pages: chunkText(description).map((d, n) => ({ embed: { color: 0xff9800, description: d }, label: `Page ${n + 1}` })), jump: false }), flags: MessageFlags.Ephemeral });

function pageButtons(page, pages) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("sv_prev").setLabel("Previous").setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
        new ButtonBuilder().setCustomId("sv_page").setLabel(`${page + 1} / ${pages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
        new ButtonBuilder().setCustomId("sv_next").setLabel("Next").setStyle(ButtonStyle.Secondary).setDisabled(page >= pages - 1)
    );
}

async function handleValue(i) {
    const wait = COOLDOWN_MS - (Date.now() - (lastRun.get(i.user.id) ?? 0));
    if (wait > 0) return reply(i, `Slow down a little. Try again in ${Math.ceil(wait / 1000)}s.`);
    lastRun.set(i.user.id, Date.now());

    await i.deferReply({ flags: MessageFlags.Ephemeral }); // only the user sees the result

    try {
        const entries = [];
        const file = i.options.getAttachment("file");
        if (file) entries.push(...await readUpload(file));
        entries.push(...parseTyped(i.options.getString("titles")));

        const clean = sanitize(entries, { max: MAX_TITLES });
        if (!clean.entries.length) {
            throw new UserError(
                "I need game **titles**, not keys. Use `titles:` or upload the CSV/JSON/TXT export from FanaticalGrabber. " +
                "A key on its own does not say which game it is."
            );
        }

        const region = i.options.getString("region") ?? db.getUser(i.user.id)?.region ?? "US"; // reading a saved setting does not store anything
        const majorOnly = i.options.getString("stores") === "major";
        const sort = i.options.getString("sort") ?? "input";
        const paidOption = i.options.getNumber("paid");

        const titles = clean.entries.map(e => e.title);
        const resolved = await lookupWithFixes({ itad, db, userId: i.user.id, titles });
        const ids = [...new Set(resolved.filter(r => r.id).map(r => r.id))];
        const prices = ids.length ? await itad.getPrices(ids, region) : new Map();

        const paidByTitle = new Map(clean.entries.filter(e => e.paid !== null).map(e => [e.title, e.paid]));
        const rows = sortRows(buildRows(resolved, prices, paidByTitle, { majorOnly }), sort);
        const t = totals(rows);
        const savings = savingsReport(resolvePaid(paidOption, rows), t, rows);

        const pages = pageCount(rows);
        const view = page => [summaryEmbed(t, savings, { region, majorOnly }), tableEmbed(rows, page, t.currency)];

        const notes = [];
        if (clean.sawKeys) notes.push("I ignored anything that looked like a key. Please do not post keys in Discord.");
        if (clean.truncated) notes.push(`Only the first ${MAX_TITLES} of ${clean.total} titles were checked.`);
        if (savings && t.found < t.count) notes.push(`The comparison covers the ${t.found} games that were found, but "paid" covers everything you entered.`);
        if (rows.some(r => r.approx || !r.found)) notes.push("Wrong or missing match? Paste the game's Steam store link instead of its title, or run `/games fixmatch` once and I'll remember it.");

        const payload = {
            content: notes.join("\n") || undefined,
            embeds: view(0),
            components: pages > 1 ? [pageButtons(0, pages)] : [],
            files: [new AttachmentBuilder(Buffer.from(toCsv(rows, t.currency), "utf8"), { name: "steam-value.csv" })]
        };
        const message = await i.editReply(payload);

        if (pages > 1) {
            let page = 0;
            const collector = message.createMessageComponentCollector({
                componentType: ComponentType.Button,
                time: PAGE_TIMEOUT_MS,
                filter: b => b.user.id === i.user.id
            });
            collector.on("collect", async b => {
                page = b.customId === "sv_next" ? Math.min(page + 1, pages - 1) : Math.max(page - 1, 0);
                await b.update({ embeds: view(page), components: [pageButtons(page, pages)] });
            });
            collector.on("end", () => i.editReply({ components: [] }).catch(() => {}));
        }
    } catch (err) {
        lastRun.delete(i.user.id); // a failed run should not cost the user their cooldown
        const message = err instanceof UserError || err instanceof ItadError
            ? err.message
            : "Something went wrong while pricing that list. Try again in a moment.";
        if (!(err instanceof UserError)) console.error(`[value] ${err.name}: ${err.message}`); // never log user input
        await i.editReply({ content: message, embeds: [], components: [] }).catch(() => {});
    }
}

const commandWatch = createCommandWatch();
async function onInteraction(i, again = false) {
    if (!again) brandInteraction(i, brandOpts);
    // Restricted people get nothing from the bot (the owner can't be locked out).
    if (i.user?.id !== cfg.ownerId && db.isBanned(i.user?.id)) {
        if (!i.isAutocomplete()) await i.reply({ content: restrictedText(cfg.dashboard?.publicUrl), flags: MessageFlags.Ephemeral }).catch(() => {});
        return;
    }
    if (i.user?.id && db.getUser(i.user.id)) db.touchUser(i.user.id);
    if (!again && i.isChatInputCommand?.()) commandWatch.note(i.user?.id, i.commandName + (i.options.getSubcommand(false) ? " " + i.options.getSubcommand(false) : ""));
    // "/me wishlist add" arrives as the old "/me wishlist add" from here on, so every handler stays as it was.
    if (i.isChatInputCommand() || i.isAutocomplete()) {
        const route = legacyRoute(i.commandName, i.options.getSubcommandGroup(false), i.options.getSubcommand(false));
        if (route) {
            i.hubName = i.commandName; i.commandName = route.command;
            i.options.getSubcommand = (required = true) => { if (route.sub == null && required) throw new Error("This command has no subcommand."); return route.sub; };
            i.options.getSubcommandGroup = () => null;
            if (i.isChatInputCommand() && SERVER_ONLY_LEGACY.has(route.command) && !i.inGuild()) return void i.reply({ content: "That one works inside a server. Try it there.", flags: MessageFlags.Ephemeral }).catch(() => {});
        }
        // A server can switch whole areas off (/manage features). Their commands say so instead of running.
        const off = i.isChatInputCommand() && i.inGuild() ? blockedArea(db, i.guildId, i.commandName) : null;
        if (off) return void i.reply({ content: `${off.emoji} **${off.name}** is switched off in this server. A manager can turn it back on with \`/manage features\`.`, flags: MessageFlags.Ephemeral }).catch(() => {});
    }
    if (i.isStringSelectMenu?.() && i.customId === FEATURE_PICK) return handleFeaturesPick(i, db);
    if (i.isAutocomplete()) {
        try { await (i.commandName === "steam" && i.options.getSubcommand(false) === "pricealert" ? inventoryUi.autocomplete(i) : i.commandName === "tag" ? toolsUi.tagAutocomplete(i) : i.commandName === "giveaway" ? gw.handleAutocomplete(i) : i.commandName === "music" ? (musicUi?.handleAutocomplete(i) ?? i.respond([])) : handlers.handleAutocomplete(i)); } catch (err) { console.error(`[autocomplete] ${err.name}: ${err.message}`); }
        return;
    }
    if ((i.isButton() || i.isAnySelectMenu?.() || i.isModalSubmit()) && i.customId.startsWith(PANEL_PREFIX)) return panels.handle(i);
    if ((i.isButton() && /^alert_(snooze|below|story):/.test(i.customId)) || (i.isModalSubmit() && i.customId.startsWith("alert_m_below:"))) return handlers.handleAlertButton(i);
    if ((i.isStringSelectMenu() && i.customId === "help_pick") || isHelpNav(i)) return handleHelpPick(i);
    if ((i.isButton() && i.customId === `${GUIDE_BUTTON}list`) || (i.isStringSelectMenu() && i.customId === `${GUIDE_BUTTON}pick`)) return handleGuideInteraction(i, { publicUrl: cfg.dashboard?.publicUrl ?? null });
    if (i.isButton() && i.customId.startsWith(AI_PREFIX)) return handleAiButton(i, { db, itad });
    if ((i.isButton() && i.customId.startsWith(PAGE_PREFIX)) || (i.isStringSelectMenu() && i.customId.startsWith(JUMP_PREFIX))) return handlePager(i, db);
    if ((i.isButton() || i.isStringSelectMenu() || i.isModalSubmit()) && i.customId.startsWith("cg:")) return crowdUi ? crowdUi.handle(i) : musicOff(i);
    if (i.isButton() && i.customId === "mu:cmds") return panels.open(i, "hub-music");
    if (i.isButton() && i.customId.startsWith("mu:")) return musicUi ? musicUi.handleButton(i) : musicOff(i);
    if (i.isStringSelectMenu() && i.customId.startsWith("mu_pick:")) return musicUi ? musicUi.handleSelect(i) : musicOff(i);
    if ((i.isButton() || i.isModalSubmit()) && tourneyUi.isMine(i.customId)) return tourneyUi.handleComponent(i);
    if ((i.isButton() || i.isStringSelectMenu()) && calendarUi.isMine(i.customId)) return calendarUi.handleComponent(i);
    if ((i.isButton() || i.isStringSelectMenu()) && splitUi.isMine(i.customId)) return splitUi.handleComponent(i);
    if (i.isButton() && bumpUi.isMine(i.customId)) return bumpUi.handleComponent(i);
    if ((i.isButton() || i.isStringSelectMenu()) && reminderUi.isMine(i.customId)) return reminderUi.handleComponent(i);
    if (i.isButton() && tempVoiceUi.isMine(i.customId)) return tempVoiceUi.handleComponent(i);
    if (i.isButton() && formUi.isMine(i.customId)) return formUi.handleComponent(i);
    if (i.isModalSubmit() && formUi.isMyModal(i.customId)) return formUi.handleModal(i);
    if (i.isModalSubmit() && tempVoiceUi.isMyModal(i.customId)) return tempVoiceUi.handleModal(i);
    if ((i.isButton() || i.isStringSelectMenu()) && shopUi.isMine(i.customId)) return shopUi.handleComponent(i);
    if (i.isButton() && i.customId.startsWith("gn_poll:")) return handlers.handleGameNightPoll(i);
    if (i.isButton() && i.customId.startsWith("gn_veto:")) return handlers.handleVetoStart(i);
    if ((i.isStringSelectMenu() && i.customId === "gn_vetopick") || (i.isButton() && i.customId === "gn_vetoskip")) return handlers.handleVetoMove(i);
    if (i.isButton() && i.customId.startsWith("gn_vote:")) return handlers.handlePollVote(i);
    if (i.isButton() && i.customId.startsWith("gn_pick:")) return handlers.handleGameNightButton(i);
    if (i.isButton() && (i.customId.startsWith("lfg_") || i.customId.startsWith("pact_") || i.customId.startsWith("pledge_"))) return lfgUi.handleButton(i);
    if ((i.isButton() || i.isAnySelectMenu?.()) && i.customId.startsWith("su_")) return setupUi.handleComponent(i);
    if (i.isButton() && i.customId === PROMO_OFF_ID) {
        db.ensureUser(i.user.id); db.updateUser(i.user.id, { promo_off: 1 }); db.bumpUsage("promo_opt_out");
        return i.reply({ content: "Done. I won't send you promotions again. Alerts you set up yourself are not affected.", flags: MessageFlags.Ephemeral });
    }
    if (i.isButton() && i.customId.startsWith("rr:")) return communityUi.roleButton(i);
    if (i.isButton() && /^(rm|pl|sg):/.test(i.customId)) return toolsUi.button(i);
    if (i.isButton() && i.customId.startsWith("emp:")) return communityUi.packButton(i);
    if (i.isButton() && i.customId === communityUi.verifyButtonId) return communityUi.verify(i);
    if (i.isButton() && (i.customId === SA.yes || i.customId === SA.no)) {
        await i.deferReply({ flags: MessageFlags.Ephemeral });
        const r = await staffApps.answer(i.user.id, i.user.globalName ?? i.user.username, i.customId === SA.yes, "discord").catch(e => ({ text: e instanceof UserError ? e.message : "That didn't work. Try again in a minute." }));
        return i.editReply({ content: r.text });
    }
    if (i.isButton() && i.customId.startsWith("tk_")) return ticketUi.handleButton(i);
    if (i.isModalSubmit() && i.customId.startsWith("tk_")) return ticketUi.handleModal(i);
    if (i.isModalSubmit() && i.customId === FR.modal) return requestUi.handleModal(i);
    if (i.isButton() && i.customId.startsWith("trivia:")) return triviaUi.handleButton(i);
    if (i.isButton() && i.customId.startsWith("hilo:")) return hiloUi.handleButton(i);
    if (i.isButton() && i.customId.startsWith("arcade:")) return arcadeUi.handleButton(i);
    if (i.isStringSelectMenu?.() && i.customId === "arcadegroup") return arcadeUi.handleGroup(i);
    if (i.isButton() && i.customId.startsWith("gw_")) return gw.handleButton(i);
    if (i.isModalSubmit() && i.customId.startsWith("gw_")) return gw.handleModal(i);
    if (i.isButton() && i.customId.startsWith(`${STOP_ID}:`)) {
        // "Stop watching" under a sale alert. Only the person the alert was sent to can use it.
        try {
            const item = db.getItemById(Number(i.customId.split(":")[1]));
            if (!item || item.discord_id !== i.user.id) {
                await i.reply({ content: "That game is no longer on your wishlist, or this alert is not yours.", flags: MessageFlags.Ephemeral });
            } else {
                db.removeItem(item.discord_id, item.itad_id);
                await i.reply({ content: `Stopped watching **${item.title}**. You can add it again any time with /me wishlist add.`, flags: MessageFlags.Ephemeral });
            }
        } catch (err) { console.error(`[stop] ${err.stack ?? err.message}`); }
        return;
    }
    if ((i.isButton() && i.customId.startsWith("fg:")) || (i.isStringSelectMenu() && i.customId.startsWith("fgs:"))) return handlers.handleFreeMenu(i);
    if (i.isButton() && i.customId === FREE_CLAIM_ALL_ID) {
        // Every link is read from the message the bot itself sent, so nothing is stored or taken from the user.
        const saved = tokenOf(i.message) ? db.getPager(tokenOf(i.message)) : null;
        const cards = saved ? saved.pages.map(p => p.embed) : (i.message.embeds ?? []);
        const links = cards.filter(e => /^https:\/\//i.test(e.url ?? "")).map(e => `• [${String(e.title).slice(0, 80)}](${e.url})`);
        try { await i.reply({ content: links.length ? `Open each link and claim it:\n${links.join("\n")}` : "Those links are no longer available.", flags: MessageFlags.Ephemeral }); }
        catch (err) { console.error(`[claim] ${err.name}: ${err.message}`); }
        return;
    }
    if (i.isMessageContextMenuCommand() && i.commandName === CONTEXT_SHORTEN) return void shortLinkUi.handleContext(i).catch(err => console.error(`[context] ${err.stack ?? err.message}`));
    if (i.isMessageContextMenuCommand()) return void handlers.handleMessageContext(i).catch(err => console.error(`[context] ${err.stack ?? err.message}`));
    if (i.isUserContextMenuCommand()) return void handlers.handleContextMenu(i).catch(err => console.error(`[context] ${err.stack ?? err.message}`));
    if (!i.isChatInputCommand()) return;
    const hub = i.hubName ?? i.commandName; // "/games menu" has turned into "menu" with nothing after it by now
    if (!again && (i.hubName ? i.commandName : i.options.getSubcommand(false)) === "menu" && panels.has(`hub-${hub}`)) {
        return void panels.open(i, `hub-${hub}`).catch(err => console.error(`[menu] ${err.message}`));
    }
    console.log(`[command] /${i.hubName ? i.hubName + " " : ""}${i.commandName}${i.options?.getSubcommand?.(false) ? " " + i.options.getSubcommand(false) : ""}`);
    const known = db.getUser(i.user.id);
    const showTip = !known?.tipped && !["help", "about", "privacy", "mydata", "changelog"].includes(i.commandName);
    try {
        await (async () => { switch (i.commandName) {
            case "value": return await handleValue(i);
            case "wishlist": return await handlers.handleWishlist(i);
            case "alerts": return await handlers.handleAlerts(i);
            case "language": return await handlers.handleLanguage(i);
            case "alertchannel": return await handlers.handleAlertChannel(i);
            case "giveaway": return await gw.handleCommand(i);
            case "library": return await handlers.handleLibrary(i);
            case "currency": {
                const user = db.ensureUser(i.user.id, i.guildId);
                const pick = i.options.getString("currency");
                const name = v => REGIONS.find(r => r.value === v)?.name ?? v;
                if (!pick) return await i.reply({ content: `Prices are shown in **${name(user.region)}**. Change it with \`/me currency currency:\`, or from the dashboard's top bar.`, flags: MessageFlags.Ephemeral });
                db.updateUser(user.discord_id, { region: pick });
                return await i.reply({ content: `Prices are now in **${name(pick)}**, here and on the dashboard.`, flags: MessageFlags.Ephemeral });
            }
            case "redeem": return await redeemUi.handle(i);
            case "compare": return await handlers.handleCompare(i);
            case "steam": { const sub = i.options.getSubcommand(); return sub === "verify" ? await communityUi.verify(i) : sub === "inventory" ? await inventoryUi.handle(i) : sub === "pricealert" ? await inventoryUi.alert(i) : await steamUi.handle(i); }
            case "workshop": return await workshopUi.handle(i);
            case "profilecard": return await cardUi.handle(i);
            case "profile": return await profileUi.handle(i);
            case "bundle": return await dealUi.handleBundle(i);
            case "regions": return await dealUi.handleRegions(i);
            case "saleprep": return await dealUi.handleSalePrep(i);
            case "serverlist": return await handlers.handleServerList(i);
            case "leaderboard": return await handlers.handleLeaderboard(i);
            case "freegames": return await handlers.handleFreeGames(i);
            case "status": return await handlers.handleStatus(i);
            case "support": return await ticketUi.handleCommand(i);
            case "bug": return await ticketUi.handleBug(i);
            case "feature": return await requestUi.handleCommand(i);
            case "codes": return await codeUi.handleCommand(i);
            case "promos": return i.options.getSubcommand() === "bundles" ? await bundleUi.handle(i) : await dropUi.handleCommand(i);
            case "music": case "play": case "player": return musicUi ? await musicUi.handleCommand(i) : await musicOff(i);
            case "grabberad": return await handleGrabberAd(i);
            case "gamenight": return await handlers.handleGameNight(i);
            case "coop": return await handlers.handleCoop(i);
            case "lfg": return await lfgUi.handleCommand(i);
            case "stream": return await streamUi.handleCommand(i);
            case "memes": return await memeUi.handleCommand(i);
            case "rolemenu": return await toolsUi.rolemenu(i);
            case "starboard": return await toolsUi.starboard(i);
            case "suggestions": return await toolsUi.suggestions(i);
            case "tags": return await toolsUi.tags(i);
            case "poll": return await toolsUi.poll(i);
            case "suggest": return await toolsUi.suggest(i);
            case "tag": return await toolsUi.tag(i);
            case "calendar": return await calendarUi.handle(i);
            case "setup": return await setupUi.handleCommand(i);
            case "mod": return await modUi.handleCommand(i);
            case "community": case "rank": case "levels": case "leaderboardrefresh": case "invites": case "emoji": return await communityUi.handleCommand(i);
            case "changelog": return await handlers.handleChangelog(i);
            case "supporter": return await handlers.handleSupporter(i);
            case "sales": return await handlers.handleSales(i);
            case "watch": return await handlers.handleWatch(i);
            case "pact": return await lfgUi.handlePact(i);
            case "pledge": return await lfgUi.handlePledge(i);
            case "fixmatch": return await handlers.handleFixMatch(i);
            case "features": return await handleFeaturesCommand(i, db);
            case "serverstats": return await handlers.handleServerStats(i);
            case "nowplaying": return await handlers.handleNowPlaying(i);
            case "arcade": return await arcadeUi.handleCommand(i);
            case "crowdgames": return crowdUi ? await crowdUi.handleCommand(i) : await musicOff(i);
            case "town": {
                const base = cfg.dashboard?.publicUrl?.replace(/\/$/, "");
                if (!base || !i.guildId) return await i.reply({ content: "Hometown opens from a server, once the dashboard is set up.", flags: MessageFlags.Ephemeral });
                const url = `${base}/town/${i.guildId}`;
                const b = await Promise.resolve(townBoardOf?.(i.guildId)).catch(() => null), clean = s => String(s).replace(/[\\*_~`|>\[\]()#@<]/g, "").slice(0, 40) || "Somebody", medal = ["🥇", "🥈", "🥉"], now = [];
                if (b?.online.length) now.push(`**${b.online.length} on the island:** ${b.online.slice(0, 8).map(clean).join(", ")}${b.online.length > 8 ? ` and ${b.online.length - 8} more` : ""}`);
                if (b?.run) now.push(b.run === "lobby" ? "⚡ A storm run is about to drop. Get in quick." : "⚡ A storm run is on right now.");
                if (b?.event) now.push(`✨ ${b.event} is happening.`);
                const boards = [];
                if (b?.levels.length) boards.push({ name: "Highest levels", value: b.levels.map((q, n) => `${medal[n] ?? "▫️"} ${clean(q.name)}, level ${q.n}`).join("\n"), inline: true });
                if (b?.wins.length) boards.push({ name: "Storm runs won", value: b.wins.map((q, n) => `${medal[n]} ${clean(q.name)}, ${q.n}`).join("\n"), inline: true });
                if (b?.giants?.length) boards.push({ name: "Giants brought down", value: b.giants.map((q, n) => `${medal[n]} ${clean(q.name)}, ${q.n}`).join("\n"), inline: true });
                if (b?.records.length) boards.push({ name: "Race records", value: b.records.map(q => `🏁 **${q.race}** ${q.time}, ${clean(q.name)}`).join("\n") });
                return await i.reply({ embeds: [{ color: 0x4da3ff, title: `🏡 ${i.guild?.name ?? "This server"}'s Hometown`,
                    description: (now.length ? now.join("\n") + "\n\n" : "") + "Your server's own 3D island, right in the browser. Drop in from the sky and look around: a city, a beach, a snowy peak and a whole town under the ground. Then take the rocket and see the planets: sandworms, sea monsters, and giants who knock cities down.\n\n**Do what you like:** dig, chop and mine, craft gear, fight cave monsters, build on your own homestead, drive, fly, fish and farm. Put a video on the big screen and everyone in town watches together.", footer: b?.people ? { text: `${b.people} ${b.people === 1 ? "person has" : "people have"} been here, ${b.homes} ${b.homes === 1 ? "homestead" : "homesteads"} claimed` } : undefined,
                    fields: [...boards, { name: "Getting in", value: "Open the link and sign in with Discord. Anyone in this server can visit. Works with a keyboard, a controller or a phone." }] }],
                    components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel("Drop in").setStyle(ButtonStyle.Link).setURL(url))] });
            }
            case "club": return await clubUi.handle(i);
            case "santa": return await santaUi.handle(i);
            case "tournament": return await tourneyUi.handleCommand(i);
            case "split": return await splitUi.handleCommand(i);
            case "bump": return await bumpUi.handleCommand(i);
            case "remind": return await reminderUi.handleCommand(i, i.options.getSubcommand());
            case "links": return await shortLinkUi.handleCommand(i, i.options.getSubcommand());
            case "tempvoice": return await tempVoiceUi.handleCommand(i, i.options.getSubcommand());
            case "guides": return await guidesUi(i);
            case "canirun": return await canIRunUi(i);
            case "shop": return await shopUi.handleCommand(i);
            case "insights": return await handleInsights(i);
            case "trivia": return await triviaUi.handle(i);
            case "publicpage": return await handlers.handlePublicPage(i);
            case "friend": return await handlers.handleFriend(i);
            case "mydata": return await handlers.handleMyData(i);
            case "help": return await i.reply({ ...helpPayload("start"), flags: MessageFlags.Ephemeral });
            case "dashboard": case "dash": return await i.reply(dashPayload(cfg.dashboard?.publicUrl ?? null, i.options.getString("page")));
            case "vote": {
                const st = await topgg.status(i.user.id), id = client.user?.id ?? cfg.clientId, url = `https://top.gg/bot/${id}/vote`;
                const line = !topgg.enabled ? "Voting isn't switched on yet."
                    : st.voted ? `You already voted. You can vote again <t:${Math.floor(st.nextAt / 1000)}:R>.` : "You can vote right now.";
                return await i.reply({ flags: MessageFlags.Ephemeral, embeds: [{ color: 0xff9800, title: "Vote for Steam Value Checker", description: `Every vote on Top.gg pays out **${VOTE_XP} XP** in every server where you already have XP (double on weekends, when Top.gg counts votes twice). Voting also helps other gamers find the bot.\n\n${line}`, footer: { text: st.votes ? `You have voted ${st.votes} time${st.votes === 1 ? "" : "s"} here.` : "Takes about ten seconds." } }],
                    components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setLabel("Vote on Top.gg").setStyle(ButtonStyle.Link).setURL(url))] });
            }
            case "about": return await i.reply(aboutPayload(aboutInfo(), { about: ABOUT, fanaticalUrl: FANATICAL_GRABBER_URL, tipUrl: SUPPORT_PAGE_URL }));
            case "privacy": { const base = cfg.dashboard?.publicUrl?.replace(/\/$/, ""); return await embedReply(i, base ? `${PRIVACY}\n\nFull text: [Privacy Policy](${base}/privacy.html) · [Terms of Service](${base}/terms.html)` : PRIVACY); }
        } })();
        if (showTip && (i.replied || i.deferred)) {
            db.ensureUser(i.user.id, i.guildId);
            db.updateUser(i.user.id, { tipped: 1 });
            await i.followUp({ embeds: [quickStart(publicBase)], flags: MessageFlags.Ephemeral }).catch(() => {});
        }
    } catch (err) {
        // "Slow down a little" and the like are for the person who pressed it, not for the log.
        if (err instanceof UserError) { const say = { content: err.message, flags: MessageFlags.Ephemeral }; try { if (i.deferred && !i.replied) await i.editReply({ content: err.message }); else if (i.replied) await i.followUp(say); else await i.reply(say); } catch { /* the interaction may already be gone */ } return; }
        // The reply, the message or the channel is gone (someone deleted it, or the bot was removed mid-command). Nothing to fix, so a short line instead of a stack trace.
        if ([10003, 10008, 10062, 40060].includes(Number(err?.code))) console.warn(`[${i.commandName}] Discord says it's gone (${err.code} ${String(err.message).slice(0, 40)}) in server ${i.guildId ?? "DM"}`);
        else console.error(`[${i.commandName}] in server ${i.guildId ?? "DM"}: ${err.stack ?? `${err.name}: ${err.message}`}`);
        // Never leave the person staring at "The application did not respond".
        const msg = { content: "Something went wrong on the bot's side. Please try again in a moment.", flags: MessageFlags.Ephemeral };
        try { if (i.deferred || i.replied) await i.followUp(msg); else await i.reply(msg); } catch { /* the interaction may already be gone */ }
    }
}
client.on(Events.InteractionCreate, i => onInteraction(i));

// Set up with the dashboard below; /bot grabberad uses it too.
let broadcaster = null;
const handleGrabberAd = createGrabberAdHandler({ ownerId: cfg.ownerId, db, broadcaster: () => broadcaster });
if (cfg.dashboard) {
    const d = cfg.dashboard;
    const rest = brandRest(createDiscordRest({
        clientId: cfg.clientId, clientSecret: d.clientSecret, botToken: cfg.token, redirectUri: `${d.publicUrl}/auth/callback`
    }), brandOpts);
    // One broadcaster for the dashboard's Admin page and /bot grabberad, so only one announcement or promotion goes out at a time.
broadcaster = createBroadcaster({ publicUrl: publicBase, db, ownerId: cfg.ownerId, sendDm: (id, p) => discord.sendDm(id, p), sendChannel: (id, p) => discord.sendChannel(id, p),
    presetPayload: id => noticePreset(id, { base: publicBase, dashboardUrl: publicBase, creator: cfg.creator }),
    guildInfo: id => { const g = client.guilds.cache.get(id); return g ? { name: g.name, icon: g.iconURL({ extension: "png", size: 256 }) } : null; },
    guildBanner: async info => {
        const art = await artFor([info.icon]);
        return { attachment: Buffer.from(toPng(guildBannerSvg({ name: info.name, art: art(info.icon), logo: brandLogo() }))), name: "for-your-server.png", description: `Steam Value Checker message for ${info.name}` };
    },
    promoPayload: kind => (kind === "arcade" ? arcadePromo({ base: publicBase }) : kind === "studio" ? studioPromo({ base: publicBase, video: studioVideo() }) : grabberPromo({ base: publicBase, url: process.env.EXTENSION_STORE_URL || EXTENSION_STORE_URL, dashboardUrl: publicBase })) });
const dashboard = createDashboard({ squadRooms, crowdGames, crowdSync: () => twitchChat.sync(), keyShops, ticketInfo, live, staffApps, forms, tempVoice, reminders, bumps, tourney, shield, splits, insights, shop, channelCheck: gid => clientInspector(client, gid, PermissionFlagsBits), feedHealth, hilo, logFeed, push, referrals, weekly, indieSvc, fortniteSvc: createFortnite({ apiKey: process.env.FORTNITE_API_KEY || "", creatorCode: process.env.FORTNITE_CREATOR_CODE || "LUCADO", log: m => console.log(`[fortnite] ${m}`) }), indieNews, spotlight: indieSpotlight, offsite, commandWatch, health: () => client.isReady(), square, supporters, leaveGuild: async id => { const g = client.guilds.cache.get(id); if (!g) return false; await g.leave(); return true; }, storage: () => storageReport({ dbPath: cfg.dbPath, backupDir: cfg.backupDir, db }), topgg, twitchReply: twitchChat.canSay, trivia, news, abg, nowPlaying, playtests: playtestRefresh, music, musicGuild, musicRecap, stations, broadcaster, db, itad, rest, codes: { poll: pollCodes }, bundleFeed: { poll: pollBundles }, xposter, drops: { poll: pollDrops }, fx, dm: (id, payload) => discord.sendDm(id, payload), ops, giveaways, tickets, logs, botInfo: aboutInfo, status, djsVersion: DJS_VERSION, botGuilds: id => client.guilds.cache.has(id), guildInvite: async id => {
        const g = client.guilds.cache.get(id);
        if (!g) throw new Error("The bot isn't in that server.");
        const me = g.members.me;
        const ch = g.channels.cache.find(c => c.isTextBased?.() && !c.isThread?.() && c.permissionsFor(me)?.has(PermissionFlagsBits.CreateInstantInvite) && c.permissionsFor(me)?.has(PermissionFlagsBits.ViewChannel));
        if (!ch) throw new Error("The bot doesn't have the Create Invite permission in any channel there. Ask the server's owner for an invite.");
        const inv = await ch.createInvite({ maxAge: 3600, maxUses: 1, unique: true, reason: "Bot owner asked for an invite from the dashboard" });
        return inv.url;
    },
    guildList: () => client.guilds.cache.map(g => ({ id: g.id, name: g.name, icon: g.icon ?? null, members: humanCount(g), boosts: g.premiumSubscriptionCount ?? 0 })), lfg, pact, pledge, calendar, community, moderation, automod, membersIntent: () => MEMBERS_INTENT, rt, ai, config: { ...d, islands: process.env.ISLAND_HOSTS === "1" ? { db: cfg.dbPath, secret: cfg.keySecret } : null, steamApiKey: cfg.steamApiKey, backupDir: cfg.backupDir, creator: cfg.creator, clientId: cfg.clientId, ownerId: cfg.ownerId, trustProxy: cfg.trustProxy, twitchChatReady: () => twitchChat.canSay, get aiAvailable() { return Boolean(botKey.key()); }, get aiKey() { return botKey.key(); }, botKey, aiLite: true, aiKeyVault: keyVault, mainGuild, aiCheckKey: (k, o) => ai.checkKey(k, o), aiPhrase: CONTENT_INTENT, aiDailyCap: cfg.aiDailyCap }, log: (m, level = "activity") => (level === "error" ? console.error(`[dashboard] ${m}`) : level === "warn" ? console.warn(`[dashboard] ${m}`) : console.log(`${ACTIVITY}[dashboard] ${m}`)) });
    arcadeFinish = dashboard.arcadeFinish; islandsOff = dashboard.stopIslands; townBoardOf = id => dashboard.townBoard(id);
    dashboard.listen().then(a => { console.log(`Dashboard listening on ${a.address}:${a.port} (public address ${d.publicUrl})`); setTimeout(() => pingIndexNow({ origin: new URL(d.publicUrl).origin, db }), 30_000).unref(); })
        .catch(err => console.error(`[dashboard] could not start: ${err.message}`));
} else {
    console.log("Dashboard is off (set DASHBOARD_URL and DISCORD_CLIENT_SECRET to turn it on).");
}

// Breadcrumbs for the Admin log, so a restart is never silent: why it stopped, and how much memory it was using.
const memNote = () => { const m = process.memoryUsage(); return `rss ${Math.round(m.rss / 1048576)} MB, heap ${Math.round(m.heapUsed / 1048576)} MB`; };
console.log(`${ACTIVITY}[boot] Bot started, ${memNote()}, heap limit ${Math.round(v8.getHeapStatistics().heap_size_limit / 1048576)} MB`);
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => { try { music?.shutdown(); } catch { /* */ } try { flushRealms(); } catch { /* */ } console.log(`${ACTIVITY}[restart] Bot stopping: the host sent ${sig} (a deploy or restart). Memory: ${memNote()}`); const end = () => { try { db.close?.(); } catch { /* already closed */ } process.exit(0); }; setTimeout(end, 4200); Promise.all([islandsOff?.(), new Promise(r => setTimeout(r, 300))]).then(end, end); });
process.on("exit", code => { try { if (code !== 0) console.error(`[exit] bot exited unexpectedly with code ${code}, ${memNote()}`); } catch { /* nothing left to do */ } });
const memCheck = memoryWatch({ warnMb: Number(process.env.MEMORY_WARN_MB) || undefined });
setInterval(() => { if (memCheck(process.memoryUsage().rss) !== null) console.error(`[memory] high usage: ${memNote()}`); }, 60_000).unref();
// Out of memory, the server doesn't stop, it just quits answering, and the host leaves it like that. So start over cleanly before it gets there.
const memTop = Number(process.env.MEMORY_TOP_MB) || 0;
if (memTop) setInterval(() => { if (process.memoryUsage().rss > memTop * 1048576) { console.error(`[memory] too high, restarting: ${memNote()}`); process.kill(process.pid, "SIGTERM"); } }, 30_000).unref();

process.on("unhandledRejection", err => console.error(`[unhandledRejection] ${err?.stack ?? err}`));
// Discord's gateway sits behind Cloudflare, and when that has a bad minute the connection attempt fails with a 5xx. That's their outage, not a bug:
// keep running and let the library reconnect. If we still aren't connected a couple of minutes later, restart so we never sit there dead.
let gatewayWatch = null;
const gatewayBlip = err => /Unexpected server response: 5\d\d|Opening handshake has timed out|disconnected before secure TLS|socket hang up/.test(String(err?.message ?? err)) || /^(ECONNRESET|ECONNREFUSED|ETIMEDOUT|EPIPE|ENOTFOUND|EAI_AGAIN|EHOSTUNREACH|ENETUNREACH)$/.test(err?.code ?? "")
    // The same dropped handshake, when the socket library trips over its own cleanup.
    || /reading 'setHeader'/.test(String(err?.message ?? "")) && /abortHandshake/.test(String(err?.stack ?? ""));
process.on("uncaughtException", err => {
    if (gatewayBlip(err)) {
        console.error(`[gateway] A connection dropped (${err.message}). Waiting for it to come back.`);
        if (!gatewayWatch) gatewayWatch = setTimeout(() => { gatewayWatch = null; if (client.ws.status !== 0) { console.error("[crash] gateway did not recover, restarting"); process.exit(1); } }, 120_000).unref();
        return;
    }
    // Discord turned one request down, like a message someone deleted first. Nothing is broken on our side.
    if (err?.name?.startsWith?.("DiscordAPIError")) return console.error(`[discord] ${err.stack ?? err}`);
    console.error(`[crash] ${err?.stack ?? err}`);
    setTimeout(() => process.exit(1), 200); // Fly restarts the bot; the crash is saved for the Admin page
});

// Commands are pushed to Discord at startup, but only when they changed since last time.
registerCommands(cfg, { onlyIfChanged: true })
    .then(r => console.log(r.skipped ? `Slash commands already up to date (${r.count}).` : `Registered ${r.count} slash commands${r.guild ? " to your test server" : " globally (global commands can take up to an hour to appear)"}.`))
    .catch(err => console.error(`[register] could not register commands: ${err.message}`));

client.login(cfg.token);
