// Storage for wishlists and alert settings, using Node's built-in SQLite (no extra dependency).
// Needs Node 22.13 or newer. Everything stored is listed in PRIVACY.md.

import { priceLogSchema, priceLogStore } from "./pricelog.js";
import { familySchema, familyStore } from "./family.js";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DEFAULT_TZ } from "./timeutil.js";
import { giveawaySchema, giveawayStore } from "./gwstore.js";
import { ticketSchema, ticketStore } from "./ticketstore.js";
import { requestSchema, requestStore } from "./requeststore.js";
import { codeSchema, codeStore } from "./codestore.js";
import { marketSchema, marketStore } from "./marketstore.js";
import { workshopSchema, workshopStore } from "./workshopstore.js";
import { keyshopSchema, keyshopStore } from "./keyshops.js";
import { streamifySchema, streamifyStore } from "./streamifystore.js";
import { regionShareSchema, regionShareStore } from "./regionsharestore.js";
import { shortLinkSchema, shortLinkStore } from "./shortlinkstore.js";
import { bundleFeedSchema, bundleFeedStore } from "./bundlefeedstore.js";
import { dealSchema, dealStore } from "./dealstore.js";
import { indieSchema, indieStore } from "./indiestore.js";
import { dropSchema, dropStore } from "./dropstore.js";
import { banSchema, banStore } from "./banstore.js";
import { musicSchema, musicStore, MUSIC_EXTRA_COLUMNS } from "./musicstore.js";
import { pagerSchema, pagerStore } from "./pagerstore.js";
import { auditSchema, auditStore } from "./auditstore.js";
import { adminLoginSchema, adminLoginStore } from "./adminlogin.js";
import { staffChatSchema, staffChatStore } from "./staffchat.js";
import { overlaySchema, overlayStore } from "./overlaystore.js";
import { crowdSchema, crowdStore } from "./crowdstore.js";
import { boosterSchema, boosterStore } from "./boosterlink.js";
import { streamCardSchema, streamCardStore } from "./streamcard.js";
import { streamOverlaySchema, streamOverlayStore } from "./overlays.js";
import { twitchLinkSchema, twitchLinkStore } from "./twitchlink.js";
import { clubSchema, clubStore } from "./gameclub.js";
import { santaSchema, santaStore } from "./santa.js";
import { triviaSchema, triviaStore } from "./trivia.js";
import { hiloSchema, hiloStore } from "./hilo.js";
import { arcadeSchema, arcadeStore } from "./arcade.js";
import { derbySchema, derbyStore } from "./arcadederby.js";
import { stickSchema, stickStore } from "./arcadestick.js";
import { arcadeRewardSchema, arcadeRewardStore } from "./arcadeprizes.js";
import { profileSchema, profileStore } from "./profilestore.js";
import { streamSchema, streamStore } from "./streamstore.js";
import { memeSchema, memeStore } from "./memestore.js";
import { steamSchema, steamStore } from "./steamstore.js";
import { grabberSchema, grabberStore } from "./grabberstore.js";
import { redeemSchema, redeemStore } from "./redeemstore.js";
import { calendarSchema, calendarStore } from "./calendarstore.js";
import { toolsSchema, toolsStore } from "./toolsstore.js";
import { lfgSchema, lfgStore } from "./lfgstore.js";
import { pactSchema, pactStore } from "./pactstore.js";
import { pledgeSchema, pledgeStore } from "./pledgestore.js";
import { tourneySchema, tourneyStore } from "./tourneystore.js";
import { shieldSchema, shieldStore } from "./shield.js";
import { rsvpSchema, rsvpStore } from "./eventrsvp.js";
import { splitSchema, splitStore } from "./bundlesplit.js";
import { insightsSchema, insightsStore } from "./insights.js";
import { shopSchema, shopStore } from "./shop.js";
import { fnVideoSchema, fnVideoStore } from "./fortnitevideo.js";
import { bumpSchema, bumpStore } from "./bump.js";
import { reminderSchema, reminderStore } from "./reminders.js";
import { tempVoiceSchema, tempVoiceStore } from "./tempvoice.js";
import { embedSchema, embedStore } from "./embedpub.js";
import { formSchema, formStore } from "./forms.js";
import { guideSchema, guideStore } from "./gameguides.js";
import { studioSchema, studioStore } from "./studio.js";
import { partnerSchema, partnerStore } from "./partners.js";
import { hiddenGuilds, isHidden } from "./hidden.js";
import { giftSchema, giftStore } from "./giftstore.js";
import { socialSchema, socialStore } from "./socialstore.js";
import { junkiesSchema, junkiesStore } from "../junkies/server/store.js";
import { cupsSchema, cupsStore } from "../junkies/server/play.js";
import { achDirect } from "./art.js";
import { LIVE, NOT_BLOCKED } from "./socialstore.js";
import { friendSchema, friendStore } from "./friendstore.js";
import { challengeSchema, challengeStore } from "./challengestore.js";
import { aiSchema, aiStore } from "./aistore.js";
import { bundleSchema, bundleStore } from "./bundlestore.js";
import { broadcastSchema, broadcastStore } from "./broadcast.js";
import { createFaqDesk, faqSchema } from "./faqown.js";
import { liveSchema, liveStore } from "./livechat.js";
import { communitySchema, communityStore } from "./communitystore.js";

export const MAX_ITEMS_PER_USER = 500;
export const MAX_LIBRARY_PER_USER = 1500;
export const MAX_SERVER_LIST = 100;
export const TRIGGERS = ["any", "percent", "price", "atl"];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
    discord_id   TEXT PRIMARY KEY,
    guild_id     TEXT,
    steam_id     TEXT,
    region       TEXT NOT NULL DEFAULT 'US',
    stores       TEXT NOT NULL DEFAULT 'major',
    delivery     TEXT NOT NULL DEFAULT 'dm',
    paused       INTEGER NOT NULL DEFAULT 0,
    dm_failures  INTEGER NOT NULL DEFAULT 0,
    created_at   INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS card_prefs (
    discord_id TEXT PRIMARY KEY REFERENCES users(discord_id) ON DELETE CASCADE,
    prefs      TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS items (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id    TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    itad_id       TEXT NOT NULL,
    title         TEXT NOT NULL,
    source        TEXT NOT NULL DEFAULT 'manual',
    trigger_type  TEXT NOT NULL DEFAULT 'any',
    trigger_value REAL,
    last_alert_price REAL,
    last_alert_at INTEGER,
    added_at      INTEGER NOT NULL,
    UNIQUE (discord_id, itad_id)
);
CREATE INDEX IF NOT EXISTS items_user ON items(discord_id);
CREATE INDEX IF NOT EXISTS items_game ON items(itad_id);
CREATE TABLE IF NOT EXISTS site_visits (
    site     TEXT PRIMARY KEY,
    views    INTEGER NOT NULL DEFAULT 0,
    visitors INTEGER NOT NULL DEFAULT 0,
    since    INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS notifications (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    type    TEXT NOT NULL,
    title   TEXT NOT NULL,
    body    TEXT,
    url     TEXT,
    at      INTEGER NOT NULL,
    read    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS notifications_user ON notifications(user_id, at);
CREATE TABLE IF NOT EXISTS library (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    itad_id    TEXT NOT NULL,
    title      TEXT NOT NULL,
    paid       REAL,
    added_at   INTEGER NOT NULL,
    UNIQUE (discord_id, itad_id)
);
CREATE TABLE IF NOT EXISTS library_snapshots (
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    day        TEXT NOT NULL,
    games      INTEGER NOT NULL,
    paid       REAL NOT NULL,
    msrp       REAL NOT NULL,
    msrp_paid  REAL NOT NULL DEFAULT 0,
    cheapest   REAL NOT NULL,
    PRIMARY KEY (discord_id, day)
);
CREATE TABLE IF NOT EXISTS alert_log (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    itad_id    TEXT,
    title      TEXT NOT NULL,
    kind       TEXT NOT NULL,
    price      REAL,
    regular    REAL,
    shop       TEXT,
    via        TEXT,
    at         INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS alert_log_user ON alert_log(discord_id, at);
CREATE TABLE IF NOT EXISTS win_ledger (
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    itad_id    TEXT NOT NULL,
    title      TEXT NOT NULL,
    shop       TEXT,
    regular    REAL NOT NULL,
    paid       REAL NOT NULL,
    saved      REAL NOT NULL,
    at         INTEGER NOT NULL,
    owned_at   INTEGER NOT NULL,
    actual     INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (discord_id, itad_id)
);
CREATE TABLE IF NOT EXISTS seen (
    discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
    key        TEXT NOT NULL,
    at         INTEGER NOT NULL,
    PRIMARY KEY (discord_id, key)
);
CREATE TABLE IF NOT EXISTS guild_deals (
    guild_id   TEXT NOT NULL,
    itad_id    TEXT NOT NULL,
    last_price REAL NOT NULL,
    at         INTEGER NOT NULL,
    PRIMARY KEY (guild_id, itad_id)
);
CREATE TABLE IF NOT EXISTS server_list (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    itad_id  TEXT NOT NULL,
    title    TEXT NOT NULL,
    added_by TEXT NOT NULL,
    added_at INTEGER NOT NULL,
    UNIQUE (guild_id, itad_id)
);
CREATE TABLE IF NOT EXISTS server_votes (
    list_id    INTEGER NOT NULL REFERENCES server_list(id) ON DELETE CASCADE,
    discord_id TEXT NOT NULL,
    PRIMARY KEY (list_id, discord_id)
);
CREATE TABLE IF NOT EXISTS guilds (
    guild_id   TEXT PRIMARY KEY,
    channel_id TEXT NOT NULL,
    set_by     TEXT,
    updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS uptime_days (
    day   TEXT PRIMARY KEY,
    up    INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS status_events (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    at        INTEGER NOT NULL,
    component TEXT NOT NULL,
    state     TEXT NOT NULL,
    note      TEXT
);
CREATE TABLE IF NOT EXISTS status_meta (
    key   TEXT PRIMARY KEY,
    value TEXT
);
${giveawaySchema}
${ticketSchema}
${requestSchema}
${codeSchema}
${marketSchema}
${workshopSchema}
${streamifySchema}
${keyshopSchema}
${regionShareSchema}
${shortLinkSchema}
${bundleFeedSchema}
${dealSchema}
${indieSchema}
${dropSchema}
${banSchema}
${musicSchema}
${pagerSchema}
${auditSchema}
${adminLoginSchema}
${staffChatSchema}
${overlaySchema}
${crowdSchema}
${boosterSchema}
${streamCardSchema}
${streamOverlaySchema}
${twitchLinkSchema}
${clubSchema}
${santaSchema}
${triviaSchema}
${hiloSchema}
${arcadeSchema}
${derbySchema}
${stickSchema}
${arcadeRewardSchema}
${profileSchema}
${streamSchema}
${memeSchema}
${communitySchema}
${steamSchema}
${grabberSchema}
${redeemSchema}
${calendarSchema}
${toolsSchema}
${giftSchema}
${socialSchema}
${junkiesSchema}
${cupsSchema}
${friendSchema}
${challengeSchema}
${aiSchema}
${bundleSchema}
${broadcastSchema}
${liveSchema}
${faqSchema}
${lfgSchema}
${pactSchema}
${pledgeSchema}
${tourneySchema}
${shieldSchema}
${rsvpSchema}
${splitSchema}
${insightsSchema}
${shopSchema}
${fnVideoSchema}
${bumpSchema}
${reminderSchema}
${tempVoiceSchema}
${embedSchema}
${formSchema}
${guideSchema}
${studioSchema}
${partnerSchema}`;


export function openDb(path = "data/steamvaluechecker.db", { now = () => Date.now() } = {}) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    const db = new DatabaseSync(path);
    db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;");
    db.exec(SCHEMA);
    // Dashboard sign-ins, so a restart doesn't sign everyone out. The id is a hash of the cookie, never the cookie itself.
    // A member's own corrections for the value checker: "when I type this, I mean that game".
    db.exec("CREATE TABLE IF NOT EXISTS title_fixes (discord_id TEXT NOT NULL, key TEXT NOT NULL, typed TEXT NOT NULL, itad_id TEXT NOT NULL, title TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (discord_id, key))");
    db.exec(priceLogSchema);
    db.exec(familySchema);
    db.exec("CREATE TABLE IF NOT EXISTS web_sessions (id TEXT PRIMARY KEY, user_id TEXT, data TEXT NOT NULL, expires INTEGER NOT NULL)");

    // Columns added after the first release. Safe to run on every start.
    const cols = t => db.prepare(`PRAGMA table_info(${t})`).all().map(c => c.name);
    const addColumn = (table, name, def) => { if (!cols(table).includes(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${def}`); };
    for (const [col, def] of MUSIC_EXTRA_COLUMNS) addColumn("music_settings", col, def);
    addColumn("live_msgs", "pic", "TEXT");
    addColumn("live_chats", "needs", "INTEGER NOT NULL DEFAULT 0"); // 1 when someone is waiting for a person rather than the helper
    addColumn("drop_news", "video", "TEXT");
    addColumn("alert_subs", "owned_only", "INTEGER NOT NULL DEFAULT 0");
    addColumn("stream_overlay", "crew", "INTEGER NOT NULL DEFAULT 0");
    addColumn("streamify_now", "duration_ms", "INTEGER NOT NULL DEFAULT 0");
    addColumn("streamify_now", "progress_ms", "INTEGER NOT NULL DEFAULT 0");
    addColumn("streamify_now", "playing", "INTEGER NOT NULL DEFAULT 1");
    addColumn("streamify_webreq", "label", "TEXT"); // the song's name, when the request is a link picked from the page
    addColumn("streamify_plays", "likes", "INTEGER NOT NULL DEFAULT 0"); // chat's votes from the song rating overlay
    addColumn("streamify_plays", "dislikes", "INTEGER NOT NULL DEFAULT 0");
    addColumn("shop_settings", "bump_win", "INTEGER NOT NULL DEFAULT 5");
    addColumn("partners", "banner", "TEXT");
    for (const [c, d] of [["verified", "INTEGER NOT NULL DEFAULT 0"], ["verify_code", "TEXT"], ["keys_open", "INTEGER NOT NULL DEFAULT 0"], ["spotlit", "INTEGER"]]) addColumn("indie_games", c, d);
    addColumn("social_prefs", "notify", "INTEGER NOT NULL DEFAULT 1");
    for (const [c, d] of [["reply", "TEXT"], ["decided", "INTEGER"]]) addColumn("indie_keyreq", c, d);
    addColumn("community", "indie_dev_role", "TEXT");
    addColumn("social_prefs", "dm", "INTEGER NOT NULL DEFAULT 0");
    addColumn("giveaway_keys", "remind_stage", "INTEGER NOT NULL DEFAULT 0");
    addColumn("giveaway_keys", "notify_state", "TEXT");
    addColumn("giveaway_entries", "entry_channel", "TEXT");
    addColumn("social_prefs", "guestbook", "INTEGER NOT NULL DEFAULT 1");
    addColumn("items", "priority", "INTEGER NOT NULL DEFAULT 0");
    addColumn("items", "release_at", "INTEGER");
    addColumn("items", "release_check", "INTEGER");
    addColumn("items", "release_wait", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "quiet_start", "INTEGER");
    addColumn("users", "quiet_end", "INTEGER");
    addColumn("users", "tz", "TEXT NOT NULL DEFAULT 'UTC'");
    addColumn("users", "hide_facts", "TEXT NOT NULL DEFAULT ''");
    // Everyone still on the old UTC default moves to the new default once. Anyone who picks UTC afterwards keeps it.
    if (!db.prepare("SELECT 1 FROM status_meta WHERE key = 'tz:default:v1'").get()) {
        db.prepare("UPDATE users SET tz = ? WHERE tz = 'UTC'").run(DEFAULT_TZ);
        db.prepare("INSERT OR REPLACE INTO status_meta (key, value) VALUES ('tz:default:v1', '1')").run();
    }
    addColumn("users", "max_price", "REAL NOT NULL DEFAULT 0");
    addColumn("users", "lows_only", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "digest", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "digest_day", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "last_digest_at", "INTEGER");
    addColumn("community", "welcome_card", "INTEGER NOT NULL DEFAULT 1");
    addColumn("community", "welcome_bg", "TEXT"); // a Creator Studio picture behind the welcome card (a data: URI)
    addColumn("users", "bundles", "INTEGER NOT NULL DEFAULT 1");
    addColumn("feed_bundles", "adult", "INTEGER NOT NULL DEFAULT 0");
    addColumn("feed_bundle_guilds", "adult", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "news", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "dlc", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "refund", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "milestones", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "yearly", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "nudge", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "achv", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "smart", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "playtest", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "nowplaying", "INTEGER NOT NULL DEFAULT 0");
    addColumn("community", "ping_squad", "TEXT");
    addColumn("community", "squad_channel", "TEXT");
    addColumn("community", "ping_indie", "TEXT");
    addColumn("community", "indie_channel", "TEXT");
    addColumn("community", "ping_playtest", "TEXT");
    addColumn("calendar_events", "rsvp", "INTEGER NOT NULL DEFAULT 0");
    addColumn("lfg_posts", "network", "INTEGER NOT NULL DEFAULT 0");
    addColumn("community", "lfg_network_channel", "TEXT");
    addColumn("calendar_events", "slots", "TEXT");
    addColumn("calendar_events", "max_going", "INTEGER");
    addColumn("community", "playtest_all", "INTEGER NOT NULL DEFAULT 0");
    addColumn("friends", "auto", "INTEGER NOT NULL DEFAULT 0"); // 1 when the friend came from following someone
    addColumn("users", "playtest_skip", "TEXT");
    addColumn("community", "playtest_skip", "TEXT");
    addColumn("community", "playtest_full", "TEXT");
    addColumn("community", "playtest_genres", "TEXT");
    addColumn("community", "playtest_channel", "TEXT");
    addColumn("users", "free", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "share", "INTEGER NOT NULL DEFAULT 0");
    db.exec("CREATE INDEX IF NOT EXISTS users_guild ON users(guild_id, share)");
    addColumn("giveaways", "gallery", "TEXT");
    addColumn("giveaway_keys", "proof_until", "INTEGER");
    addColumn("giveaway_keys", "proof_msg", "TEXT");
    addColumn("giveaway_keys", "kind", "TEXT NOT NULL DEFAULT 'key'");
    addColumn("items", "snooze_until", "INTEGER");
    addColumn("users", "muted", "TEXT NOT NULL DEFAULT ''");
    addColumn("users", "seen_version", "TEXT");
    addColumn("users", "lang", "TEXT NOT NULL DEFAULT 'en'");
    addColumn("users", "welcomed", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "tipped", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "free_dlc", "INTEGER NOT NULL DEFAULT 1");
    addColumn("giveaways", "require_boost", "INTEGER NOT NULL DEFAULT 0");
    addColumn("giveaways", "regions", "TEXT"); // where entrants must be (country codes and groups); null means anywhere
    addColumn("giveaways", "require_steam", "INTEGER NOT NULL DEFAULT 0"); // only members who proved their Steam account may enter
    addColumn("giveaways", "override_role_id", "TEXT"); // members with one of these roles skip every entry rule
    addColumn("giveaways", "require_all", "INTEGER NOT NULL DEFAULT 0"); // 1: they need every required role, 0: any one is enough
    addColumn("giveaways", "starts_at", "INTEGER");
    addColumn("giveaways", "duration_ms", "INTEGER");
    addColumn("library", "gifted", "INTEGER NOT NULL DEFAULT 0");
    addColumn("steam_links", "verified", "INTEGER NOT NULL DEFAULT 0"); // 1 once the owner proved the account through Steam's sign-in
    addColumn("steam_links", "uname", "TEXT");
    addColumn("steam_links", "avatar", "TEXT");
    addColumn("giveaways", "is_global", "INTEGER NOT NULL DEFAULT 0");
    addColumn("giveaway_settings", "giveaway_channel_id", "TEXT");
    addColumn("giveaway_settings", "win_cooldown_days", "INTEGER NOT NULL DEFAULT 0");
    addColumn("guilds", "free_feed", "INTEGER NOT NULL DEFAULT 0");
    addColumn("guilds", "hot_min", "INTEGER NOT NULL DEFAULT 0");
    addColumn("guilds", "sale_feed", "INTEGER NOT NULL DEFAULT 0");
    db.exec("CREATE TABLE IF NOT EXISTS guild_seen (guild_id TEXT NOT NULL, key TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (guild_id, key))");
    addColumn("users", "min_discount", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "profile_slug", "TEXT");
    addColumn("users", "profile_public", "INTEGER NOT NULL DEFAULT 0");
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_profile_slug ON users(profile_slug) WHERE profile_slug IS NOT NULL");
    addColumn("library", "status", "TEXT NOT NULL DEFAULT 'backlog'");
    addColumn("library", "status_at", "INTEGER");
    addColumn("library", "appid", "INTEGER");
    addColumn("library", "minutes", "INTEGER NOT NULL DEFAULT 0");
    addColumn("library", "last_played", "INTEGER");
    addColumn("library", "min_2w", "INTEGER NOT NULL DEFAULT 0");
    addColumn("library", "ach_art", "INTEGER NOT NULL DEFAULT 0"); // 1 once the rare and recent unlock pictures were read for the game
    addColumn("library", "ach_done", "INTEGER");
    addColumn("library", "ach_total", "INTEGER");
    addColumn("library", "ach_checked", "INTEGER");
    addColumn("items", "appid", "INTEGER");
    addColumn("library_snapshots", "msrp_paid", "REAL NOT NULL DEFAULT 0");
    addColumn("library_snapshots", "backlog", "INTEGER");
    addColumn("library_snapshots", "playing", "INTEGER");
    addColumn("library_snapshots", "finished", "INTEGER");
    addColumn("community", "verified_role_id", "TEXT");
    addColumn("community", "mod_log_channel", "TEXT");
    addColumn("community", "milestone_channel", "TEXT");
    addColumn("community", "warn_days", "INTEGER NOT NULL DEFAULT 0");
    addColumn("community", "appeals_on", "INTEGER NOT NULL DEFAULT 0");
    addColumn("ban_appeals", "contact", "TEXT NOT NULL DEFAULT ''");
    addColumn("ban_appeals", "verified", "INTEGER NOT NULL DEFAULT 1");
    addColumn("users", "last_seen", "INTEGER");
    addColumn("steam_links", "country", "TEXT");
    addColumn("notifications", "extra", "TEXT");
    addColumn("users", "promo_off", "INTEGER NOT NULL DEFAULT 0");
    addColumn("users", "wish_sync", "INTEGER NOT NULL DEFAULT 1");
    addColumn("users", "wish_synced_at", "INTEGER");
    addColumn("users", "pc_specs", "TEXT");
    addColumn("community", "announce_channel", "TEXT");
    addColumn("community", "rules_channel", "TEXT");
    addColumn("community", "rules_text", "TEXT");
    addColumn("community", "lb_channel", "TEXT");
    addColumn("community", "requests_channel", "TEXT");
    addColumn("community", "setup_keys", "TEXT");
    addColumn("community", "honeypot_channel", "TEXT");
    addColumn("community", "ai_on", "INTEGER NOT NULL DEFAULT 0");
    addColumn("community", "ai_channel", "TEXT");
    addColumn("community", "unfurl_on", "INTEGER NOT NULL DEFAULT 0"); // the bot replies to pasted Steam store links with the price and a verdict
    addColumn("community", "guides_on", "INTEGER NOT NULL DEFAULT 1"); // the bot answers how-to questions with a guide by itself
    addColumn("community", "ai_key", "TEXT");        // the server's own API key, encrypted
    addColumn("community", "ai_key_last4", "TEXT");
    addColumn("community", "ai_provider", "TEXT");   // which AI service the server's own key is for (empty means Anthropic)
    addColumn("community", "ai_model", "TEXT");
    addColumn("community", "ai_plus", "INTEGER NOT NULL DEFAULT 0");          // AI Plus: the bot's own AI with a bigger daily limit, given by the bot owner
    addColumn("community", "ai_plus_interest", "INTEGER NOT NULL DEFAULT 0");
    addColumn("community", "lb_message_id", "TEXT");
    addColumn("community", "lb_hours", "INTEGER NOT NULL DEFAULT 5");
    addColumn("community", "lb_at", "INTEGER");
    for (const c of ["streamer_role_id", "live_channel", "ping_stream", "meme_channel"]) addColumn("community", c, "TEXT");
    addColumn("stream_live", "auto", "INTEGER NOT NULL DEFAULT 0");
    addColumn("stream_live", "also", "TEXT");
    // One channel per site per streamer (it used to be one channel in total): rebuild the table with the wider key, keeping every row.
    if (db.prepare("PRAGMA table_info(stream_link)").all().filter(c => c.pk).length < 3) {
        db.exec(`BEGIN; ALTER TABLE stream_link RENAME TO stream_link_old;
            CREATE TABLE stream_link (guild_id TEXT NOT NULL, user_id TEXT NOT NULL, platform TEXT NOT NULL, handle TEXT NOT NULL, via TEXT NOT NULL DEFAULT 'role', added INTEGER NOT NULL, PRIMARY KEY (guild_id, user_id, platform));
            INSERT INTO stream_link (guild_id, user_id, platform, handle, via, added) SELECT guild_id, user_id, platform, handle, via, added FROM stream_link_old;
            DROP TABLE stream_link_old; COMMIT;`);
    }
    addColumn("community", "stream_auto", "INTEGER NOT NULL DEFAULT 1"); addColumn("community", "meme_on", "INTEGER NOT NULL DEFAULT 1"); addColumn("community", "meme_hours", "INTEGER NOT NULL DEFAULT 1"); addColumn("community", "meme_at", "INTEGER");
    for (const c of ["ping_deals", "ping_free", "ping_giveaway", "ping_lfg", "ping_codes", "ping_bundles", "ping_promos"]) addColumn("community", c, "TEXT");
    addColumn("promo_codes", "added_at", "INTEGER");
    addColumn("giveaways", "host_name", "TEXT");
    addColumn("giveaways", "host_kind", "TEXT");
    addColumn("giveaways", "host_links", "TEXT");
    addColumn("giveaways", "host_logo", "TEXT");
    addColumn("giveaways", "steps", "TEXT");
    addColumn("giveaways", "require_wishlist", "TEXT");
    addColumn("giveaways", "region_link", "TEXT"); // a FanaticalGrabber region page (or its short link), shown as a Check region button
    addColumn("guilds", "group_min", "INTEGER NOT NULL DEFAULT 0");
    addColumn("guilds", "weekly_digest", "INTEGER NOT NULL DEFAULT 0");
    addColumn("guilds", "digest_at", "INTEGER");

    const run = (sql, ...p) => db.prepare(sql).run(...p);
    const get = (sql, ...p) => db.prepare(sql).get(...p);
    const all = (sql, ...p) => db.prepare(sql).all(...p);
    const clean = o => (o ? { ...o } : o); // node:sqlite rows have a null prototype
    const giveaways = giveawayStore({ db, run, get, all, clean, now });
    const tickets = ticketStore({ run, get, all, clean, now });
    const requests = requestStore({ run, get, all, clean, now });
    const promoCodes = codeStore({ run, get, all, clean, now });
    const market = marketStore({ run, get, all, clean, now });
    const workshop = workshopStore({ run, get, all, clean, now });
    const keyshop = keyshopStore({ all });
    const streamify = streamifyStore({ run, get, all, clean, now });
    const regionShares = regionShareStore({ run, get, now });
    const shortLinks = shortLinkStore({ run, get, all, now });
    const bundleFeed = bundleFeedStore({ run, get, all, clean, now });
    const deals = dealStore({ run, get, all, now });
    const indie = indieStore({ run, get, all, now });
    const promoDrops = dropStore({ run, get, all, clean, now });
    const community = communityStore({ run, get, all, clean, now });
    const lfg = lfgStore({ db, run, get, all, clean, now });
    const pacts = pactStore({ run, get, all, clean, now });
    const pledges = pledgeStore({ run, get, all, clean, now });
    const tourneys = tourneyStore({ run, get, all, clean, now });
    const shields = shieldStore({ run, get, all });
    const rsvps = rsvpStore({ run, get, all, now });
    const splitsDb = splitStore({ run, get, all, now });
    const insightsDb = insightsStore({ run, get, all });
    const shopDb = shopStore({ run, get, all, now });
    const fnVideos = fnVideoStore({ run, get, now });
    const bumpsDb = bumpStore({ run, get, all });
    const remindersDb = reminderStore({ run, get, all });
    const tempVoiceDb = tempVoiceStore({ run, get, all });
    const embedsDb = embedStore({ run, get, all });
    const formsDb = formStore({ run, get, all });
    const guidesDb = guideStore({ run, get, all });
    const studioDb = studioStore({ run, get, all, now });
    const partnersDb = partnerStore({ run, get, all });
    // XP also fills the server shop wallet, when that server has a shop
    const addXpAndPoints = (guildId, userId, amount, opts) => { const r = community.addXp(guildId, userId, amount, opts); if (amount > 0 && !isHidden(guildId)) shopDb.earnFromXp(guildId, userId, Math.round(amount)); return r; };
    const grabber = grabberStore({ run, get, clean, now });
    const redeem = redeemStore({ run, get, all, clean, now });
    const calendar = calendarStore({ run, get, all, clean, now });
    const tools = toolsStore({ run, get, all, clean, now, getMeta: k => getMeta(k), setMeta: (k, v) => setMeta(k, v) });
    const bans = banStore({ run, get, all, clean, now });
    const music = musicStore({ run, get, all, clean, now });
    const pager = pagerStore({ run, get, now });
    const audit = auditStore({ run, all, now });
    const adminLogin = adminLoginStore({ run, get, all, now });
    addColumn("staff_msgs", "edited", "INTEGER NOT NULL DEFAULT 0");
    addColumn("staff_msgs", "media", "TEXT");
    addColumn("gj_squads", "room", "TEXT"); // the voice channel a squad opened
    addColumn("gj_squads", "room_url", "TEXT");
    addColumn("booster_links", "card", "TEXT"); // the address of its game card overlay
    addColumn("arcade_log", "stat", "INTEGER"); // a game's own measure: metres run in Relic Rush, eliminations in Voxel Strike
    const staffChat = staffChatStore({ run, get, all, now });
    const liveDb = { ...liveStore({ run, get, all, clean, now }), faqDesk: createFaqDesk({ run, get, all, now }) };
    const overlay = overlayStore({ run, get, all, now });
    const crowdDb = crowdStore({ run, all, now });
    const boosterDb = boosterStore({ run, get, now });
    const streamCard = streamCardStore({ run, get, now });
    const streamOverlays = streamOverlayStore({ run, get, all, now });
    const twitchLink = twitchLinkStore({ run, get, now });
    const club = clubStore({ run, get, all });
    const santa = santaStore({ run, get, all, now });
    const trivia = triviaStore({ run, get, all, now });
    const hiloDb = hiloStore({ run, get, all });
    const arcadeDb = { ...arcadeStore({ run, all }), ...arcadeRewardStore({ run, get, all }), ...derbyStore({ run, get }), ...stickStore({ run, get }) };
    const prof = profileStore({ run, get, all });
    const streamLive = streamStore({ run, get, all, clean });
    const memes = memeStore({ run, all });
    const gifts = giftStore({ run, get, all, now });
    const social = socialStore({ run, get, all, now, clean });
    const cups = cupsStore({ run, get, all, now, clean });
    const junkies = junkiesStore({ run, get, all, now, clean, decorateFeed: social.decorateFeed, blockedEither: social.blockedEither, LIVE, NOT_BLOCKED, achDirect });
    const friends = friendStore({ run, get, all, now });
    const challenges = challengeStore({ run, all });
    const aiData = aiStore({ run, get, all, now });
    const bundles = bundleStore({ run, all, get, now });
    const broadcasts = broadcastStore({ run, all, get, now });
    const steam = steamStore({ db, run, get, all, clean, now, maxLibrary: MAX_LIBRARY_PER_USER, onFinished: (id, g) => social.addEvent(id, "finished", { appid: g.appid ?? null, game: g.title, ref: g.itad_id }) });

    function ensureUser(discordId, guildId = null) {
        run("INSERT OR IGNORE INTO users (discord_id, guild_id, created_at, tz) VALUES (?, ?, ?, ?)", discordId, guildId, now(), DEFAULT_TZ);
        if (guildId) run("UPDATE users SET guild_id = ? WHERE discord_id = ?", guildId, discordId);
        return getUser(discordId);
    }
    const getUser = id => clean(get("SELECT * FROM users WHERE discord_id = ?", id));

    const SETTABLE = new Set(["pc_specs", "hide_facts", "wish_sync", "wish_synced_at", "muted", "seen_version", "lang", "welcomed", "tipped",
        "steam_id", "region", "stores", "delivery", "paused", "dm_failures", "guild_id",
        "quiet_start", "quiet_end", "tz", "digest", "digest_day", "last_digest_at", "bundles", "news", "dlc", "refund", "milestones", "yearly", "nudge", "achv", "smart", "playtest", "playtest_skip", "nowplaying", "share", "free", "free_dlc", "min_discount", "max_price", "lows_only", "promo_off", "last_seen"
    ]);
    function updateUser(id, fields) {
        for (const [k, v] of Object.entries(fields)) {
            if (!SETTABLE.has(k)) throw new Error(`Cannot set ${k}`);
            run(`UPDATE users SET ${k} = ? WHERE discord_id = ?`, v, id);
        }
    }

    /** People who imported their Steam wishlist before and have not turned syncing off, least recently synced first. */
    const wishSyncDue = (before, limit) => all("SELECT discord_id, steam_id FROM users WHERE steam_id IS NOT NULL AND steam_id <> '' AND wish_sync <> 0 AND (wish_synced_at IS NULL OR wish_synced_at < ?) ORDER BY COALESCE(wish_synced_at, 0) LIMIT ?", before, limit);
    const countItems = id => get("SELECT COUNT(*) AS n FROM items WHERE discord_id = ?", id).n;
    /** Setup funnel: the first time each step happens in a server (join, start channel made, setup run), kept as a timestamp. */
    const funnelMark = (guildId, step) => { try { const k = `funnel:${step}:${guildId}`; if (!getMeta(k)) setMeta(k, String(now())); } catch { /* a missed mark is fine */ } };
    const funnelStats = (sinceMs = 0) => {
        const g = new Map();
        for (const r of all("SELECT key, value FROM status_meta WHERE key LIKE 'funnel:%'")) {
            const [, step, id] = String(r.key).split(":");
            if (!g.has(id)) g.set(id, {});
            g.get(id)[step] = Number(r.value) || 0;
        }
        const joined = [...g.entries()].filter(([, v]) => v.join && v.join >= sinceMs).map(([id, v]) => ({ id, ...v }));
        return { joined: joined.length, started: joined.filter(v => v.start).length, setup: joined.filter(v => v.setup).length, recent: joined.sort((a, b) => b.join - a.join).slice(0, 25) };
    };
    /** The games the most people are watching, for the public sitemap. Steam app ids only. */
    const popularApps = (limit = 300) => all("SELECT appid, MIN(title) AS title, COUNT(DISTINCT discord_id) AS n FROM items WHERE appid IS NOT NULL GROUP BY appid ORDER BY n DESC, appid LIMIT ?", Math.min(2000, Math.max(1, limit))).map(clean);
    const listItems = id => all("SELECT * FROM items WHERE discord_id = ? ORDER BY priority DESC, title COLLATE NOCASE", id).map(clean);

    /** Adds games, skipping ones already on the list. Returns { added, existing, skippedForLimit }. */
    function addItems(discordId, games, { source = "manual", trigger = "any", value = null } = {}) {
        let added = 0, existing = 0, skippedForLimit = 0;
        let n = countItems(discordId);
        db.exec("BEGIN");
        try {
            for (const g of games) {
                if (get("SELECT 1 AS x FROM items WHERE discord_id = ? AND itad_id = ?", discordId, g.itad_id)) { existing++; continue; }
                if (n >= MAX_ITEMS_PER_USER) { skippedForLimit++; continue; }
                run(
                    "INSERT INTO items (discord_id, itad_id, title, source, trigger_type, trigger_value, added_at, appid) VALUES (?,?,?,?,?,?,?,?)",
                    discordId, g.itad_id, g.title, source, trigger, value, now(), Number.isInteger(g.appid) ? g.appid : null
                );
                n++; added++;
            }
            db.exec("COMMIT");
        } catch (err) {
            db.exec("ROLLBACK");
            throw err;
        }
        return { added, existing, skippedForLimit };
    }

    const getItemById = id => clean(get("SELECT * FROM items WHERE id = ?", id));
    /** Existing games get their Steam id filled in when a later import sees it (used for artwork and links). */
    const setAppId = (discordId, itadId, appid) => run("UPDATE items SET appid = ? WHERE discord_id = ? AND itad_id = ? AND appid IS NULL", appid, discordId, itadId);

    const removeItem = (discordId, itadId) =>
        run("DELETE FROM items WHERE discord_id = ? AND itad_id = ?", discordId, itadId).changes > 0;

    /** After a complete re-import: drop Steam-imported games that are no longer on the wishlist. Manual adds stay. */
    function removeSteamNotIn(discordId, keepIds) {
        const keep = new Set(keepIds);
        let removed = 0;
        for (const it of all("SELECT id, itad_id FROM items WHERE discord_id = ? AND source = 'steam'", discordId)) {
            if (!keep.has(it.itad_id)) { run("DELETE FROM items WHERE id = ?", it.id); removed++; }
        }
        return removed;
    }

    function setTrigger(discordId, type, value, itadId = null) {
        const sql = "UPDATE items SET trigger_type = ?, trigger_value = ?, last_alert_price = NULL WHERE discord_id = ?";
        return itadId
            ? run(`${sql} AND itad_id = ?`, type, value, discordId, itadId).changes
            : run(sql, type, value, discordId).changes;
    }

    const markAlerted = (itemId, price) =>
        run("UPDATE items SET last_alert_price = ?, last_alert_at = ? WHERE id = ?", price, now(), itemId);
    const clearAlerted = itemId => run("UPDATE items SET last_alert_price = NULL WHERE id = ?", itemId);

    const freeUsers = () => all("SELECT * FROM users WHERE free = 1 AND paused = 0").map(clean);
    const guildsWithPlaytest = () => all("SELECT guild_id, ping_playtest, playtest_channel FROM community WHERE (ping_playtest IS NOT NULL AND ping_playtest != '') OR (playtest_channel IS NOT NULL AND playtest_channel != '')").map(clean);
    /** Members who share with this server, linked Steam and turned on Now playing. */
    const nowPlayingMembers = guildId => all("SELECT u.discord_id, s.steamid FROM users u JOIN steam_links s ON s.discord_id = u.discord_id WHERE u.share = 1 AND u.nowplaying = 1 AND u.guild_id = ? AND u.paused = 0", guildId).map(clean);
    const indieGuilds = () => all("SELECT guild_id, ping_indie, indie_channel FROM community WHERE indie_channel IS NOT NULL AND indie_channel != ''").map(clean);
    const indieDevGuilds = () => all("SELECT guild_id, indie_dev_role FROM community WHERE indie_dev_role IS NOT NULL AND indie_dev_role != ''").map(clean);
    const squadGuilds = () => all("SELECT guild_id, ping_squad, squad_channel FROM community WHERE squad_channel IS NOT NULL AND squad_channel != ''").map(clean);
    const playtestUsers = () => all("SELECT * FROM users WHERE playtest >= 1 AND paused = 0").map(clean);
    /** Steam games on the wishlists of members who share in a server, with how many members watch each. */
    const guildWatchedApps = guildId => all(`SELECT i.appid AS appid, MIN(i.title) AS title, COUNT(DISTINCT u.discord_id) AS watchers
                          FROM items i JOIN users u ON u.discord_id = i.discord_id
                          WHERE u.share = 1 AND u.guild_id = ? AND i.source != 'watch' AND i.appid IS NOT NULL
                          GROUP BY i.appid ORDER BY watchers DESC, title LIMIT 60`, guildId).map(clean);
    const newsUsers = () => all("SELECT * FROM users WHERE news > 0 AND paused = 0").map(clean);
    const digestUsers = () => all("SELECT * FROM users WHERE digest = 1 AND paused = 0").map(clean);

    /** Everything the poller needs: items of users who have not paused alerts. */
    /** Wishlist games whose release date is unknown or may have moved: unchecked, no date (weekly), or still in the future (daily). */
    const itemsNeedingRelease = (limit = 60) => all(
        `SELECT itad_id, MIN(title) AS title FROM items
          WHERE release_check IS NULL OR (release_at IS NULL AND release_check < ?) OR (release_at > ? AND release_check < ?)
          GROUP BY itad_id LIMIT ?`, now() - 7 * 86400_000, now(), now() - 86400_000, limit).map(clean);
    /** Stores a release date for every wishlist entry of a game. A game still unreleased on the first check is flagged so its launch gets announced. */
    const setRelease = (itadId, releaseAt) => run(
        `UPDATE items SET release_at = ?, release_wait = CASE WHEN release_check IS NULL AND ? > ? THEN 1 ELSE release_wait END, release_check = ? WHERE itad_id = ?`,
        releaseAt, releaseAt ?? 0, now(), now(), itadId);
    /** Wishlist entries (alerts on, not snoozed, not owned) whose release date has been looked up and is still ahead or unknown. */
    const upcomingItems = () => all(
        `SELECT i.*, u.region, u.stores, u.delivery, u.guild_id, u.quiet_start, u.quiet_end, u.tz, u.muted
           FROM items i JOIN users u ON u.discord_id = i.discord_id
          WHERE u.paused = 0 AND i.release_check IS NOT NULL AND (i.release_at IS NULL OR i.release_at > ?) AND (i.snooze_until IS NULL OR i.snooze_until < ?)
            AND NOT EXISTS (SELECT 1 FROM library l WHERE l.discord_id = i.discord_id AND l.itad_id = i.itad_id)`, now(), now()).map(clean);
    /** The "already told" keys a person has that start with a prefix. */
    const seenWith = (discordId, prefix) => all("SELECT key FROM seen WHERE discord_id = ? AND key LIKE ? ORDER BY at DESC, rowid DESC", discordId, `${prefix}%`).map(r => r.key);
    /** Wishlist entries flagged as unreleased that came out within the last week. */
    const releasedItems = () => all(
        `SELECT i.*, u.region, u.stores, u.delivery, u.guild_id, u.quiet_start, u.quiet_end, u.tz, u.muted
           FROM items i JOIN users u ON u.discord_id = i.discord_id
          WHERE u.paused = 0 AND i.release_wait = 1 AND i.release_at IS NOT NULL AND i.release_at <= ? AND i.release_at > ? AND (i.snooze_until IS NULL OR i.snooze_until < ?)`, now(), now() - 7 * 86400_000, now()).map(clean);
    const activeItems = () => all(
        `SELECT i.*, u.region, u.stores, u.delivery, u.guild_id, u.quiet_start, u.quiet_end, u.tz, u.bundles, u.share, u.min_discount, u.max_price, u.lows_only
           FROM items i JOIN users u ON u.discord_id = i.discord_id
          WHERE u.paused = 0 AND (i.snooze_until IS NULL OR i.snooze_until < ?)
            AND NOT EXISTS (SELECT 1 FROM library l WHERE l.discord_id = i.discord_id AND l.itad_id = i.itad_id)
            AND NOT EXISTS (SELECT 1 FROM family_apps f WHERE f.discord_id = i.discord_id AND f.appid = i.appid)`, // a game someone in their Steam Family owns
        now()
    ).map(clean);
    /** Wishlist games that are already in the member's library (owned), so alerts for them are pointless. */
    const ownedWishlist = id => all("SELECT i.* FROM items i JOIN library l ON l.discord_id = i.discord_id AND l.itad_id = i.itad_id WHERE i.discord_id = ? ORDER BY i.title COLLATE NOCASE", id).map(clean);
    const removeOwnedWishlist = id => run("DELETE FROM items WHERE discord_id = ? AND itad_id IN (SELECT itad_id FROM library WHERE discord_id = ?)", id, id).changes;
    const setPriority = (id, itadId, on) => run("UPDATE items SET priority = ? WHERE discord_id = ? AND itad_id = ?", on ? 1 : 0, id, itadId).changes > 0;

    // Plain visit counters for the companion web page. Only totals are kept: no addresses, no per-visit rows.
    const siteHit = (site, newVisitor) => {
        run("INSERT INTO site_visits (site, views, visitors, since) VALUES (?, 1, ?, ?) ON CONFLICT(site) DO UPDATE SET views = views + 1, visitors = visitors + excluded.visitors", site, newVisitor ? 1 : 0, now());
        return siteCounts(site);
    };
    const siteCounts = site => clean(get("SELECT views, visitors, since FROM site_visits WHERE site = ?", site)) ?? { views: 0, visitors: 0, since: null };
    const snoozeItem = (itemId, until) => run("UPDATE items SET snooze_until = ? WHERE id = ?", until, itemId).changes;

    // Notification center: a copy of what the bot told this person, so it can be read later even if a DM was missed.
    const addNotification = (userId, { type, title, body = null, url = null, extra = null }) =>
        run("INSERT INTO notifications (user_id, type, title, body, url, at, extra) VALUES (?,?,?,?,?,?,?)", userId, type, String(title).slice(0, 200), body ? String(body).slice(0, 600) : null, url, now(), extra ? JSON.stringify(extra).slice(0, 20000) : null).lastInsertRowid;
    const listNotifications = (userId, limit = 60) => all("SELECT * FROM notifications WHERE user_id = ? ORDER BY at DESC, id DESC LIMIT ?", userId, limit).map(clean);
    const unreadNotifications = userId => get("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0", userId).n;
    const readNotifications = userId => run("UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0", userId).changes;
    const pruneNotifications = (olderThanMs = 60 * 86400_000) => run("DELETE FROM notifications WHERE at < ?", now() - olderThanMs).changes;

    const setGuildChannel = (guildId, channelId, setBy) => run(
        `INSERT INTO guilds (guild_id, channel_id, set_by, updated_at) VALUES (?,?,?,?)
         ON CONFLICT(guild_id) DO UPDATE SET channel_id = excluded.channel_id, set_by = excluded.set_by, updated_at = excluded.updated_at`,
        guildId, channelId, setBy, now()
    );
    const getGuild = guildId => (guildId ? clean(get("SELECT * FROM guilds WHERE guild_id = ?", guildId)) : undefined);
    const clearGuildChannel = guildId => run("DELETE FROM guilds WHERE guild_id = ?", guildId).changes > 0;


    // ---------- alert history and "already told you" memory ----------
    const logAlert = e => run(
        "INSERT INTO alert_log (discord_id, itad_id, title, kind, price, regular, shop, via, at) VALUES (?,?,?,?,?,?,?,?,?)",
        e.discord_id, e.itad_id ?? null, e.title, e.kind ?? "sale", e.price ?? null, e.regular ?? null, e.shop ?? null, e.via ?? null, now()
    );
    const listAlerts = (discordId, limit = 100) =>
        all("SELECT * FROM alert_log WHERE discord_id = ? ORDER BY at DESC, id DESC LIMIT ?", discordId, limit).map(clean);
    /** Sale alerts joined to the same game turning up in the member's library afterwards (see alertwins.js). */
    const alertWinRows = discordId => all("SELECT a.itad_id, a.title, a.shop, a.price, a.regular, a.at, l.paid, l.added_at AS owned_at FROM alert_log a JOIN library l ON l.discord_id = a.discord_id AND l.itad_id = a.itad_id WHERE a.discord_id = ? AND a.kind = 'sale' AND a.itad_id IS NOT NULL", discordId).map(clean);
    // Alert wins are kept for good here, because the alert log itself is pruned after 90 days.
    const recordWin = (id, w) => run("INSERT OR IGNORE INTO win_ledger (discord_id, itad_id, title, shop, regular, paid, saved, at, owned_at, actual) VALUES (?,?,?,?,?,?,?,?,?,?)", id, w.itadId, w.title, w.shop ?? null, w.regular, w.paid, w.saved, w.at, w.ownedAt, w.actual ? 1 : 0);
    const listWins = id => all("SELECT itad_id AS itadId, title, shop, regular, paid, saved, at, owned_at AS ownedAt, actual FROM win_ledger WHERE discord_id = ? ORDER BY saved DESC", id).map(r => ({ ...clean(r), actual: Boolean(r.actual) }));
    const winUsers = () => all("SELECT * FROM users WHERE paused = 0 AND discord_id IN (SELECT DISTINCT discord_id FROM alert_log WHERE kind = 'sale')").map(clean);
    const pruneAlertLog = (olderThanMs = 90 * 86400_000) => run("DELETE FROM alert_log WHERE at < ?", now() - olderThanMs).changes;
    const hasSeen = (discordId, key) => Boolean(get("SELECT 1 AS x FROM seen WHERE discord_id = ? AND key = ?", discordId, key));
    const markSeen = (discordId, key) => run("INSERT OR IGNORE INTO seen (discord_id, key, at) VALUES (?,?,?)", discordId, key, now());
    /** One-off watches are removed after their alert, or after a month if the price never moved. */
    const removeWatch = (userId, itadId) => run("DELETE FROM items WHERE discord_id = ? AND itad_id = ? AND source = 'watch'", userId, itadId).changes;
    const pruneWatches = (olderThanMs = 30 * 86400_000) => run("DELETE FROM items WHERE source = 'watch' AND added_at < ?", now() - olderThanMs).changes;
    const pruneSeen = (olderThanMs = 120 * 86400_000) => run("DELETE FROM seen WHERE at < ?", now() - olderThanMs).changes;

    // ---------- library: what you own and what you paid ----------
    const countLibrary = id => get("SELECT COUNT(*) AS n FROM library WHERE discord_id = ?", id).n;
    const listLibrary = id => all("SELECT * FROM library WHERE discord_id = ? ORDER BY title COLLATE NOCASE", id).map(clean);
    /** Adds or updates games. Returns { added, updated, skippedForLimit }. */
    function upsertLibrary(discordId, games) {
        let added = 0, updated = 0, skippedForLimit = 0;
        let n = countLibrary(discordId);
        db.exec("BEGIN");
        try {
            for (const g of games) {
                const have = get("SELECT id FROM library WHERE discord_id = ? AND itad_id = ?", discordId, g.itad_id);
                if (have) {
                    run("UPDATE library SET paid = ?, title = ? WHERE id = ?", g.paid ?? null, g.title, have.id);
                    updated++;
                } else if (n >= MAX_LIBRARY_PER_USER) {
                    skippedForLimit++;
                } else {
                    run("INSERT INTO library (discord_id, itad_id, title, paid, added_at) VALUES (?,?,?,?,?)", discordId, g.itad_id, g.title, g.paid ?? null, now());
                    n++; added++;
                }
            }
            db.exec("COMMIT");
        } catch (err) { db.exec("ROLLBACK"); throw err; }
        return { added, updated, skippedForLimit };
    }
    const setLibraryPaid = (discordId, id, paid, gifted = null) => (gifted === null
        ? run("UPDATE library SET paid = ? WHERE id = ? AND discord_id = ?", paid, id, discordId)
        : run("UPDATE library SET paid = ?, gifted = ? WHERE id = ? AND discord_id = ?", paid, gifted ? 1 : 0, id, discordId)).changes;
    const setProfile = (id, { slug, isPublic }) => run("UPDATE users SET profile_slug = ?, profile_public = ? WHERE discord_id = ?", slug, isPublic ? 1 : 0, id);
    const publicProfileIds = () => all("SELECT discord_id FROM users WHERE profile_public = 1 AND profile_slug IS NOT NULL").map(r => r.discord_id);
    const getProfileBySlug = slug => clean(get("SELECT * FROM users WHERE profile_slug = ?", slug));
    const LIB_STATUSES = ["backlog", "playing", "played", "finished", "dropped"];
    const setLibraryStatus = (discordId, itadId, status) => {
        if (!LIB_STATUSES.includes(status)) return false;
        const was = get("SELECT status, title, appid FROM library WHERE discord_id = ? AND itad_id = ?", discordId, itadId);
        const done = run("UPDATE library SET status = ?, status_at = CASE WHEN status = ? THEN status_at ELSE ? END WHERE discord_id = ? AND itad_id = ?", status, status, now(), discordId, itadId).changes > 0;
        if (done && status === "finished" && was && was.status !== "finished") social.addEvent(discordId, "finished", { appid: was.appid ?? null, game: was.title, ref: itadId });
        return done;
    };
    const removeLibrary = (discordId, itadId) => run("DELETE FROM library WHERE discord_id = ? AND itad_id = ?", discordId, itadId).changes > 0;

    const dayKey = (ms = now()) => new Date(ms).toISOString().slice(0, 10);
    const upsertSnapshot = (discordId, t) => run(
        `INSERT INTO library_snapshots (discord_id, day, games, paid, msrp, msrp_paid, cheapest, backlog, playing, finished) VALUES (?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT(discord_id, day) DO UPDATE SET games = excluded.games, paid = excluded.paid, msrp = excluded.msrp, msrp_paid = excluded.msrp_paid, cheapest = excluded.cheapest,
             backlog = excluded.backlog, playing = excluded.playing, finished = excluded.finished`,
        discordId, dayKey(), t.games, t.paid, t.msrp, t.msrp_paid ?? t.msrp, t.cheapest, t.backlog ?? null, t.playing ?? null, t.finished ?? null
    );
    const listSnapshots = (discordId, limit = 365) =>
        all("SELECT day, games, paid, msrp, msrp_paid, cheapest, backlog, playing, finished FROM (SELECT * FROM library_snapshots WHERE discord_id = ? ORDER BY day DESC LIMIT ?) ORDER BY day", discordId, limit).map(clean);
    const hasSnapshotToday = discordId => Boolean(get("SELECT 1 AS x FROM library_snapshots WHERE discord_id = ? AND day = ?", discordId, dayKey()));
    const usersWithLibrary = () => all("SELECT DISTINCT discord_id FROM library").map(r => r.discord_id);
    /** Latest snapshot of each member who opted in and last used this server. */
    const sharedLeaderboard = guildId => all(
        `SELECT u.discord_id, s.games, s.paid, s.msrp, s.msrp_paid, s.cheapest
           FROM users u JOIN library_snapshots s ON s.discord_id = u.discord_id
          WHERE u.share = 1 AND u.guild_id = ?
            AND s.day = (SELECT MAX(day) FROM library_snapshots WHERE discord_id = u.discord_id)`, guildId).map(clean);

    /** Games finished in a time window by members who opted in, for the backlog league. */
    const sharedUsers = guildId => all("SELECT discord_id, region FROM users WHERE share = 1 AND guild_id = ? AND paused = 0", guildId).map(clean);
    const sharedFinished = (guildId, from, to) => all(
        `SELECT u.discord_id, COUNT(*) AS done FROM users u JOIN library l ON l.discord_id = u.discord_id
          WHERE u.share = 1 AND u.guild_id = ? AND l.status = 'finished' AND l.status_at >= ? AND l.status_at < ?
          GROUP BY u.discord_id ORDER BY done DESC`, guildId, from, to).map(clean);

    /** Hours tracked since a day (YYYY-MM-DD) by members who opted in, for the hours board. */
    const sharedHours = (guildId, fromDay) => all(
        `SELECT u.discord_id, SUM(p.minutes) AS minutes FROM users u JOIN playtime_log p ON p.discord_id = u.discord_id
          WHERE u.share = 1 AND u.guild_id = ? AND p.day >= ? GROUP BY u.discord_id HAVING minutes > 0 ORDER BY minutes DESC`, guildId, fromDay).map(clean);

    /** Hours tracked between two days (YYYY-MM-DD, end exclusive) by members who opted in, and how many members shared at all. For server rivalries. */
    const sharedHoursBetween = (guildId, fromDay, toDay) => get(
        `SELECT COALESCE((SELECT SUM(p.minutes) FROM users u JOIN playtime_log p ON p.discord_id = u.discord_id WHERE u.share = 1 AND u.guild_id = ?1 AND p.day >= ?2 AND p.day < ?3), 0) AS minutes,
                (SELECT COUNT(*) FROM users u WHERE u.share = 1 AND u.guild_id = ?1) AS members`, guildId, fromDay, toDay);

    /** Time tracked per game since a day by members who opted in: minutes, how many members played it. For the server wrapped picture. */
    const sharedGameHours = (guildId, fromDay) => all(
        `SELECT p.itad_id AS itad_id, MIN(p.title) AS title, SUM(p.minutes) AS minutes, COUNT(DISTINCT p.discord_id) AS players
           FROM users u JOIN playtime_log p ON p.discord_id = u.discord_id
          WHERE u.share = 1 AND u.guild_id = ? AND p.day >= ? GROUP BY p.itad_id HAVING minutes > 0 ORDER BY minutes DESC`, guildId, fromDay).map(clean);

    // ---------- server settings: free game feed and stats ----------
    const setFreeFeed = (guildId, on) => run("UPDATE guilds SET free_feed = ? WHERE guild_id = ?", on ? 1 : 0, guildId).changes > 0;
    const setHotMin = (guildId, min) => run("UPDATE guilds SET hot_min = ? WHERE guild_id = ?", min, guildId).changes > 0;
    const guildsWithHot = () => all("SELECT * FROM guilds WHERE hot_min > 0").map(clean);
    const setSaleFeed = (guildId, on) => run("UPDATE guilds SET sale_feed = ? WHERE guild_id = ?", on ? 1 : 0, guildId).changes > 0;
    const guildsWithSaleFeed = () => all("SELECT * FROM guilds WHERE sale_feed = 1").map(clean);
    const guildsWithFreeFeed = () => all("SELECT * FROM guilds WHERE free_feed = 1").map(clean);
    const guildHasSeen = (guildId, key) => Boolean(get("SELECT 1 AS x FROM guild_seen WHERE guild_id = ? AND key = ?", guildId, key));
    const guildMarkSeen = (guildId, key) => isHidden(guildId) ? undefined : run("INSERT OR IGNORE INTO guild_seen (guild_id, key, at) VALUES (?,?,?)", guildId, key, now());
    const pruneGuildSeen = (olderThanMs = 120 * 86400_000) => run("DELETE FROM guild_seen WHERE at < ?", now() - olderThanMs).changes;
    /** Aggregate numbers for members who opted in to sharing in this server. Counts only, never who wants what. */
    const guildStats = guildId => ({
        members: get("SELECT COUNT(*) AS n FROM users WHERE share = 1 AND guild_id = ?", guildId).n,
        mostWanted: all(`SELECT i.title AS title, COUNT(*) AS watchers FROM items i JOIN users u ON u.discord_id = i.discord_id
                          WHERE u.share = 1 AND u.guild_id = ? AND i.source != 'watch'
                          GROUP BY i.itad_id ORDER BY watchers DESC, i.title LIMIT 5`, guildId).map(clean),
        alerts30d: get(`SELECT COUNT(*) AS n FROM alert_log a JOIN users u ON u.discord_id = a.discord_id
                         WHERE u.share = 1 AND u.guild_id = ? AND a.at > ? AND a.kind = 'sale'`, guildId, now() - 30 * 86400_000).n
    });

    // ---------- server settings: group pings ----------
    const setWeeklyDigest = (guildId, on) => run("UPDATE guilds SET weekly_digest = ? WHERE guild_id = ?", on ? 1 : 0, guildId).changes > 0;
    const guildsWithDigest = () => all("SELECT * FROM guilds WHERE weekly_digest = 1").map(clean);
    const markGuildDigest = guildId => run("UPDATE guilds SET digest_at = ? WHERE guild_id = ?", now(), guildId);
    /** Games watched by at least one opted-in member of the server, with how many. Never says who. */
    const sharedWatchedItems = guildId => all(`SELECT i.itad_id AS itad_id, MIN(i.title) AS title, COUNT(DISTINCT u.discord_id) AS watchers
                          FROM items i JOIN users u ON u.discord_id = i.discord_id
                          WHERE u.share = 1 AND u.guild_id = ? AND i.source != 'watch'
                          GROUP BY i.itad_id ORDER BY watchers DESC, title LIMIT 60`, guildId).map(clean);
    const setGroupMin = (guildId, min) => run("UPDATE guilds SET group_min = ? WHERE guild_id = ?", min, guildId).changes > 0;
    // Game night nudges in voice channels (a per-server switch; kept in the small key/value table).
    /** Members of a server who share their library and own a game, most played first. */
    const ownersOf = (guildId, itadId) => all("SELECT u.discord_id, l.minutes FROM users u JOIN library l ON l.discord_id = u.discord_id WHERE u.share = 1 AND u.guild_id = ? AND l.itad_id = ? ORDER BY l.minutes DESC, u.discord_id", guildId, itadId).map(clean);
    const sharingMembers = guildId => all("SELECT discord_id FROM users WHERE share = 1 AND guild_id = ?", guildId).map(r => r.discord_id);
    /** Votes on old game night polls are only kept for a day after they close. */
    const prunePolls = (t = now()) => {
        const n = run("DELETE FROM status_meta WHERE (key LIKE 'poll:%' OR key LIKE 'veto:%') AND json_extract(value, '$.until') < ?", t - 86400_000).changes;
        // a channel's pointer to its live poll goes when the poll itself is gone
        run("DELETE FROM status_meta WHERE key LIKE 'pollch:%' AND NOT EXISTS (SELECT 1 FROM status_meta p WHERE p.key = 'poll:' || status_meta.value)");
        return n;
    };
    const setGameNight = (guildId, on) => (on ? run("INSERT INTO status_meta (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = '1'", `gamenight:${guildId}`) : run("DELETE FROM status_meta WHERE key = ?", `gamenight:${guildId}`));
    const gameNightOn = guildId => getMeta(`gamenight:${guildId}`) === "1";
    const guildsWithGameNight = () => all("SELECT key FROM status_meta WHERE key LIKE 'gamenight:%'").map(r => ({ guild_id: r.key.slice(10) }));
    const guildsWithGroupPings = () => all("SELECT * FROM guilds WHERE group_min > 0").map(clean);
    const getGuildDeal = (guildId, itadId) => clean(get("SELECT * FROM guild_deals WHERE guild_id = ? AND itad_id = ?", guildId, itadId));
    const setGuildDeal = (guildId, itadId, price) => run(
        `INSERT INTO guild_deals (guild_id, itad_id, last_price, at) VALUES (?,?,?,?)
         ON CONFLICT(guild_id, itad_id) DO UPDATE SET last_price = excluded.last_price, at = excluded.at`, guildId, itadId, price, now());

    // ---------- shared server wishlist ----------
    function addServerGame(guildId, game, userId) {
        if (get("SELECT 1 AS x FROM server_list WHERE guild_id = ? AND itad_id = ?", guildId, game.itad_id)) return { existing: true };
        if (get("SELECT COUNT(*) AS n FROM server_list WHERE guild_id = ?", guildId).n >= MAX_SERVER_LIST) return { full: true };
        const r = run("INSERT INTO server_list (guild_id, itad_id, title, added_by, added_at) VALUES (?,?,?,?,?)", guildId, game.itad_id, game.title, userId, now());
        run("INSERT OR IGNORE INTO server_votes (list_id, discord_id) VALUES (?,?)", Number(r.lastInsertRowid), userId);
        return { added: true, id: Number(r.lastInsertRowid) };
    }
    const listServerGames = (guildId, viewerId) => all(
        `SELECT l.*, (SELECT COUNT(*) FROM server_votes v WHERE v.list_id = l.id) AS votes,
                EXISTS (SELECT 1 FROM server_votes v WHERE v.list_id = l.id AND v.discord_id = ?) AS voted
           FROM server_list l WHERE l.guild_id = ? ORDER BY votes DESC, l.title COLLATE NOCASE`, viewerId ?? "", guildId).map(r => ({ ...clean(r), voted: Boolean(r.voted) }));
    const getServerGame = (guildId, itadId) => clean(get("SELECT * FROM server_list WHERE guild_id = ? AND itad_id = ?", guildId, itadId));
    /** Toggles the member's vote. Returns the new state. */
    function toggleVote(listId, userId) {
        const had = get("SELECT 1 AS x FROM server_votes WHERE list_id = ? AND discord_id = ?", listId, userId);
        if (had) run("DELETE FROM server_votes WHERE list_id = ? AND discord_id = ?", listId, userId);
        else run("INSERT INTO server_votes (list_id, discord_id) VALUES (?,?)", listId, userId);
        return !had;
    }
    const removeServerGame = listId => run("DELETE FROM server_list WHERE id = ?", listId).changes > 0;

    /**
     * Deletes everything that records what happened in a hidden test server: moderation cases, join history, XP, announcements,
     * support tickets, giveaways, game-night and deal history. Its settings (channels, roles) stay so the bot keeps working there.
     * Safe to run over and over. Returns how many rows went.
     */
    function purgeHiddenGuilds() {
        let gone = 0;
        for (const id of hiddenGuilds()) {
            for (const sql of [
                "DELETE FROM mod_cases WHERE guild_id = ?", "DELETE FROM invite_joins WHERE guild_id = ?", "DELETE FROM member_xp WHERE guild_id = ?",
                "DELETE FROM announcements WHERE guild_id = ?", "DELETE FROM guild_seen WHERE guild_id = ?", "DELETE FROM guild_deals WHERE guild_id = ?",
                "DELETE FROM referral_rewards WHERE guild_id = ?", "DELETE FROM lfg_mirrors WHERE guild_id = ?1 OR post_id IN (SELECT id FROM lfg_posts WHERE guild_id = ?1)", "DELETE FROM lfg_posts WHERE guild_id = ?", "DELETE FROM pact_members WHERE pact_id IN (SELECT id FROM pacts WHERE guild_id = ?)", "DELETE FROM pacts WHERE guild_id = ?", "DELETE FROM pledge_votes WHERE pledge_id IN (SELECT id FROM pledges WHERE guild_id = ?)", "DELETE FROM pledges WHERE guild_id = ?", "DELETE FROM tourney_matches WHERE tournament_id IN (SELECT id FROM tournaments WHERE guild_id = ?)", "DELETE FROM tourney_players WHERE tournament_id IN (SELECT id FROM tournaments WHERE guild_id = ?)", "DELETE FROM tournaments WHERE guild_id = ?", "DELETE FROM calendar_rsvps WHERE event_id IN (SELECT id FROM calendar_events WHERE guild_id = ?)", "DELETE FROM bundle_split_games WHERE split_id IN (SELECT id FROM bundle_splits WHERE guild_id = ?)", "DELETE FROM bundle_splits WHERE guild_id = ?", "DELETE FROM guild_activity WHERE guild_id = ?", "DELETE FROM guild_active WHERE guild_id = ?", "DELETE FROM guild_hours WHERE guild_id = ?", "DELETE FROM guild_channel_day WHERE guild_id = ?", "DELETE FROM shop_codes WHERE item_id IN (SELECT id FROM shop_items WHERE guild_id = ?)", "DELETE FROM shop_items WHERE guild_id = ?", "DELETE FROM shop_wallets WHERE guild_id = ?", "DELETE FROM shop_orders WHERE guild_id = ?", "DELETE FROM shop_grants WHERE guild_id = ?", "DELETE FROM shield_snapshots WHERE guild_id = ?", "DELETE FROM shield_incidents WHERE guild_id = ?", "DELETE FROM calendar_events WHERE guild_id = ?",
                "DELETE FROM tickets WHERE guild_id = ?", "DELETE FROM giveaways WHERE guild_id = ?", "DELETE FROM guild_bumps WHERE guild_id = ?", "DELETE FROM tempvoice_settings WHERE guild_id = ?", "DELETE FROM tempvoice_rooms WHERE guild_id = ?", "DELETE FROM embed_posts WHERE guild_id = ?", "DELETE FROM form_subs WHERE guild_id = ?", "DELETE FROM forms WHERE guild_id = ?"
            ]) { try { gone += Number(run(sql, id).changes); } catch { /* a table this build does not have */ } }
        }
        return gone;
    }

    // ---------- owner stats, backups ----------
    // Test servers (see hidden.js) are left out of every count. Ids are digits only, so they are safe to write into the query.
    const hiddenIds = () => [...hiddenGuilds()].filter(x => /^\d+$/.test(x)).map(x => `'${x}'`).join(",") || "''";
    function stats() {
        const hu = `(SELECT discord_id FROM users WHERE guild_id IN (${hiddenIds()}))`;
        const n = (sql, ...p) => get(sql, ...p).n;
        const since = ms => now() - ms;
        const byKind = Object.fromEntries(all("SELECT kind, COUNT(*) AS n FROM alert_log WHERE at > ? GROUP BY kind", since(7 * 86400_000)).map(r => [r.kind, r.n]));
        return {
            users: n(`SELECT COUNT(*) AS n FROM users WHERE discord_id NOT IN ${hu}`),
            activeUsers: n(`SELECT COUNT(DISTINCT u.discord_id) AS n FROM users u JOIN items i ON i.discord_id = u.discord_id WHERE u.paused = 0 AND u.discord_id NOT IN ${hu}`),
            dmUsers: n(`SELECT COUNT(*) AS n FROM users WHERE delivery = 'dm' AND discord_id NOT IN ${hu}`),
            channelUsers: n(`SELECT COUNT(*) AS n FROM users WHERE delivery = 'channel' AND discord_id NOT IN ${hu}`),
            wishlistGames: n(`SELECT COUNT(*) AS n FROM items WHERE discord_id NOT IN ${hu}`),
            uniqueGames: n(`SELECT COUNT(DISTINCT itad_id) AS n FROM items WHERE discord_id NOT IN ${hu}`),
            libraryGames: n(`SELECT COUNT(*) AS n FROM library WHERE discord_id NOT IN ${hu}`),
            serversWithChannel: n(`SELECT COUNT(*) AS n FROM guilds WHERE guild_id NOT IN (${hiddenIds()})`),
            alerts24h: n(`SELECT COUNT(*) AS n FROM alert_log WHERE at > ? AND discord_id NOT IN ${hu}`, since(86400_000)),
            alerts7d: byKind,
            usersFailingDm: n("SELECT COUNT(*) AS n FROM users WHERE dm_failures >= 3")
        };
    }

    /** Owner-only numbers for the Admin page: growth per day, who uses which feature, what people watch and where they are. */
    function adminInsights() {
        const safe = (sql, ...p) => { try { return get(sql, ...p).n; } catch { return null; } };
        const days = 30, start = new Date(now() - (days - 1) * 86400_000), first = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
        const perDay = (table, col) => {
            const rows = new Map(all(`SELECT strftime('%Y-%m-%d', ${col} / 1000, 'unixepoch') AS d, COUNT(*) AS n FROM ${table} WHERE ${col} >= ? GROUP BY d`, first).map(r => [r.d, r.n]));
            return Array.from({ length: days }, (_, i) => { const d = new Date(first + i * 86400_000).toISOString().slice(0, 10); return { day: d, n: rows.get(d) ?? 0 }; });
        };
        const thisMonth = new Date(now()).toISOString().slice(0, 7);
        return {
            signups: perDay("users", "created_at"), alerts: perDay("alert_log", "at"),
            regions: all("SELECT region AS k, COUNT(*) AS n FROM users GROUP BY region ORDER BY n DESC LIMIT 8").map(clean),
            languages: all("SELECT COALESCE(lang, 'en') AS k, COUNT(*) AS n FROM users GROUP BY k ORDER BY n DESC").map(clean),
            watched: all("SELECT title, COUNT(DISTINCT discord_id) AS n FROM items GROUP BY itad_id ORDER BY n DESC, title LIMIT 10").map(clean),
            features: [
                ["Linked Steam", safe("SELECT COUNT(*) AS n FROM steam_links")], ["FanaticalGrabber link codes", safe("SELECT COUNT(*) AS n FROM grabber_links")],
                ["Servers built with /manage community setup", safe("SELECT COUNT(*) AS n FROM community WHERE setup_at IS NOT NULL")], ["Members earning XP", safe("SELECT COUNT(*) AS n FROM member_xp WHERE xp > 0")], ["Members who joined through an invite", safe("SELECT COUNT(*) AS n FROM invite_joins WHERE inviter_id IS NOT NULL")], ["Cross-server giveaways", safe("SELECT COUNT(*) AS n FROM giveaways WHERE is_global = 1")], ["Opted in to server boards", safe("SELECT COUNT(*) AS n FROM users WHERE share = 1")], ["Public wishlist pages", safe("SELECT COUNT(*) AS n FROM users WHERE profile_public = 1")],
                ["Custom profile cards", safe("SELECT COUNT(*) AS n FROM card_prefs")], ["Bundles tracked", safe("SELECT COUNT(*) AS n FROM bundles_bought")],
                ["Hours goals this year", safe("SELECT COUNT(*) AS n FROM hour_goals")], ["Backlog challenges this month", safe("SELECT COUNT(*) AS n FROM challenges WHERE month = ?", thisMonth)],
                ["Friends added", safe("SELECT COUNT(*) AS n FROM friends")], ["Open looking-for-group posts", safe("SELECT COUNT(*) AS n FROM lfg_posts WHERE status = 'open'")],
                ["Server calendar events", safe("SELECT COUNT(*) AS n FROM calendar_events")], ["Running giveaways", safe("SELECT COUNT(*) AS n FROM giveaways WHERE status = 'active'")],
                ["Open support tickets", safe("SELECT COUNT(*) AS n FROM tickets WHERE status IN ('open','waiting')")], ["Weekly digest on", safe("SELECT COUNT(*) AS n FROM users WHERE digest = 1")],
                ["Quiet hours set", safe("SELECT COUNT(*) AS n FROM users WHERE quiet_start IS NOT NULL")], ["Minimum discount set", safe("SELECT COUNT(*) AS n FROM users WHERE min_discount > 0")],
                ["Paused alerts", safe("SELECT COUNT(*) AS n FROM users WHERE paused = 1")]
            ],
            idle: { noWishlistOrLibrary: safe("SELECT COUNT(*) AS n FROM users u WHERE NOT EXISTS (SELECT 1 FROM items i WHERE i.discord_id = u.discord_id) AND NOT EXISTS (SELECT 1 FROM library l WHERE l.discord_id = u.discord_id)"), dmFailing: safe("SELECT COUNT(*) AS n FROM users WHERE dm_failures >= 3") },
            servers: all("SELECT g.guild_id AS id, g.free_feed, g.hot_min, g.sale_feed, g.group_min, g.weekly_digest, (SELECT COUNT(*) FROM users u WHERE u.guild_id = g.guild_id) AS members FROM guilds g WHERE g.guild_id NOT IN (" + hiddenIds() + ") ORDER BY members DESC").map(clean)
        };
    }

    /** One member for the owner's lookup: counts and settings only, never keys or game lists. */
    function adminUser(id) {
        const u = getUser(id);
        if (!u) return null;
        const n = (sql) => get(sql, id).n;
        return { id: u.discord_id, joined: u.created_at, region: u.region, delivery: u.delivery, paused: Boolean(u.paused), dmFailures: u.dm_failures, share: Boolean(u.share), lang: u.lang ?? "en",
            wishlist: n("SELECT COUNT(*) AS n FROM items WHERE discord_id = ?"), library: n("SELECT COUNT(*) AS n FROM library WHERE discord_id = ?"),
            steam: Boolean(get("SELECT 1 AS n FROM steam_links WHERE discord_id = ?", id)), grabber: Boolean(get("SELECT 1 AS n FROM grabber_links WHERE discord_id = ?", id)),
            banned: Boolean(get("SELECT 1 AS n FROM bans WHERE discord_id = ?", id)), lastSeen: u.last_seen ?? null, alerts: n("SELECT COUNT(*) AS n FROM alert_log WHERE discord_id = ?"), tickets: n("SELECT COUNT(*) AS n FROM tickets WHERE user_id = ?") };
    }
    const clearAllDmFailures = () => run("UPDATE users SET dm_failures = 0 WHERE dm_failures > 0").changes;

    /** Consistent copy of the whole database, safe while the bot is running. */
    function backupTo(path) {
        mkdirSync(dirname(path), { recursive: true });
        db.exec(`VACUUM INTO '${String(path).replace(/'/g, "''")}'`);
    }

    // What the shareable profile card shows: platform names, color, picture links and which stats. One small JSON blob per member.
    const getCardPrefs = discordId => { try { return JSON.parse(get("SELECT prefs FROM card_prefs WHERE discord_id = ?", discordId)?.prefs ?? "{}"); } catch { return {}; } };
    const setCardPrefs = (discordId, prefs) => run("INSERT INTO card_prefs (discord_id, prefs) VALUES (?, ?) ON CONFLICT(discord_id) DO UPDATE SET prefs = excluded.prefs", discordId, JSON.stringify(prefs));

    function exportUser(discordId) {
        const u = getUser(discordId);
        if (!u) return null;
        const support = tickets.listTickets({ userId: discordId, limit: 200 }).map(t => ({ id: t.id, subject: t.subject, status: t.status, created_at: t.created_at, messages: tickets.listTicketMessages(t.id).map(m => ({ role: m.role, body: m.body, at: m.at })) }));
        return { user: u, ...liveDb.liveExport(discordId), game_junkies: { ...junkies.gjExport(discordId), cups: cups.gjCupsExport(discordId) }, crowd_games: crowdDb.crowdOf(discordId), site_theme: getMeta(`sitelook:${discordId}`) || null, booster: (({ user_id: _u, ...b }) => b)(boosterDb.boosterOf(discordId) ?? {}), match_fixes: listTitleFixes(discordId), steam_family: family.listFamily(discordId), indie: indie.indieExport(discordId), community: community.communityExport(discordId), friends: friends.listFriends(discordId), birthday: friends.getBirthday(discordId), challenges: challenges.challengeRows(discordId), ai_notes: aiData.getAiNotes(discordId).map(x => x.note), bundles: bundles.listBundles(discordId).map(b => ({ name: b.name, paid: b.paid, bought_at: b.bought_at, games: b.ids.length })), items: listItems(discordId), library: listLibrary(discordId), steam_link: steam.getSteamLink(discordId), playtime_log: steam.playtimeLog(discordId), grabber_link: grabber.getGrabberLink(discordId), calendar_feed: calendar.getCalFeed(discordId), redeem_history: redeem.redeemHistory(discordId, 500), lfg_posts: lfg.lfgForUser(discordId), alerts: listAlerts(discordId, 500), support_tickets: support, profile_card: getCardPrefs(discordId), overlays: streamOverlays.listOvs(discordId).map(o => ({ name: o.name, kind: o.kind, created: o.created })), supporter: supporterExport(discordId) };
    }

    /** Pass, founder mark, wall name and what was paid, for the data export. Payment records are kept as accounting entries without a name after deletion. */
    function supporterExport(discordId) {
        const until = Number(getMeta(`supporter:${discordId}`)) || null, founder = Boolean(getMeta(`supporterfounder:${discordId}`)), wall = getMeta(`supporterwall:${discordId}`) || null, color = getMeta(`supporteralertcolor:${discordId}`) || null;
        const payments = listMetaPrefix("supporterpay:").map(r => { try { return JSON.parse(r.value); } catch { return null; } }).filter(p => p && p.userId === String(discordId)).map(p => ({ at: p.at, days: p.days, cents: p.cents, via: p.via, gift_from_someone: Boolean(p.giftFrom), refunded: Boolean(p.refunded) }));
        return until || founder || wall || payments.length ? { pass_ends: until, founder, wall_name: wall, alert_color: color, payments } : null;
    }

    // My data: every table with a column that holds the member's own id. Found by looking at the database itself,
    // so a new feature's table shows up on the page and in the download without anyone remembering to add it.
    const OWN_COLS = new Set(["discord_id", "user_id", "author_id", "owner_id", "host_id", "added_by", "claimer_id", "creator_id", "winner_id", "buyer_id"]);
    // Sign-ins, staff tools and moderation records aren't the member's to browse (a report would show who made it).
    const NOT_THEIRS = new Set(["web_sessions", "admin_login", "admin_access", "staff_react", "staff_reads", "bans", "temp_bans", "mod_cases", "social_bans",
        "giveaway_blocked", "giveaway_excluded", "gift_bans", "gift_reports", "feed_reports", "announcements"]);
    const SECRET_COL = /token|secret|password|hash|verify_code|endpoint|p256dh|^auth$/i;
    let ownList = null;
    function ownTables() {
        if (ownList) return ownList;
        ownList = [];
        for (const { name } of all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")) {
            if (NOT_THEIRS.has(name)) continue;
            const names = cols(name), mine = names.filter(c => OWN_COLS.has(c));
            if (mine.length) ownList.push({ table: name, mine, keep: names.filter(c => !SECRET_COL.test(c)) });
        }
        return ownList;
    }
    const whereMine = t => t.mine.map(c => `"${c}" = ?`).join(" OR ");
    /** [{ table, n }] for every table holding at least one row about this member. */
    const userFootprint = id => ownTables().map(t => ({ table: t.table, n: get(`SELECT COUNT(*) AS n FROM "${t.table}" WHERE ${whereMine(t)}`, ...t.mine.map(() => id)).n })).filter(r => r.n > 0);
    /** Every row about this member, table by table, without secrets. Pictures become a note of their size. */
    function userRecords(id, cap = 2000) {
        const out = {};
        for (const t of ownTables()) {
            const rows = all(`SELECT ${t.keep.map(c => `"${c}"`).join(", ")} FROM "${t.table}" WHERE ${whereMine(t)} LIMIT ${cap}`, ...t.mine.map(() => id));
            if (rows.length) out[t.table] = rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Uint8Array ? `(picture, ${v.length} bytes)` : v])));
        }
        return out;
    }
    // The pieces a member can wipe on their own without deleting the whole account.
    const CLEARABLE = new Set(["items", "seen", "alert_log", "notifications", "library", "library_snapshots", "playtime_log", "reminders", "ai_notes", "title_fixes", "grabber_links", "calendar_feeds", "push_subs"]);
    function clearUserTables(id, tables) {
        let n = 0;
        db.exec("BEGIN");
        try {
            for (const t of tables) {
                if (!CLEARABLE.has(t)) throw new Error(`Can't clear ${t}`);
                n += Number(run(`DELETE FROM ${t} WHERE ${cols(t).includes("discord_id") ? "discord_id" : "user_id"} = ?`, id).changes);
            }
            db.exec("COMMIT");
        } catch (e) { db.exec("ROLLBACK"); throw e; }
        return n;
    }

    function deleteUser(discordId) {
        db.exec("BEGIN");
        try {
            for (const t of ["ai_notes", "items", "library", "library_snapshots", "alert_log", "seen", "steam_links", "ach_rare", "ach_recent", "playtime_log", "grabber_links", "redeem_jobs", "redeem_log", "gift_marks", "gift_owner", "challenges", "bundles_bought", "friends", "user_birthdays"]) run(`DELETE FROM ${t} WHERE discord_id = ?`, discordId);
            run("DELETE FROM push_subs WHERE user_id = ?", discordId);
            run("DELETE FROM web_sessions WHERE user_id = ?", discordId);
            run("DELETE FROM title_fixes WHERE discord_id = ?", discordId);
            promoCodes.forgetCodeUser(discordId);
            family.forgetFamily(discordId);
            run("DELETE FROM gift_marks WHERE claimer_id = ?", discordId);
            run("DELETE FROM server_votes WHERE discord_id = ?", discordId);
            giveaways.forgetGiveawayUser(discordId);
            calendar.forgetCalendarUser(discordId);
            music.forgetMusicUser(discordId);
            run("DELETE FROM status_meta WHERE key = ? OR key GLOB ?", `crewhide:${discordId}`, `crowdhello:*:${String(discordId).replace(/\D/g, "")}`);
            for (const r of all("SELECT key, value FROM status_meta WHERE key LIKE 'mrecap:%'")) if (r.value.includes(`"${discordId}"`)) run("UPDATE status_meta SET value = ? WHERE key = ?", r.value.replaceAll(`"by":"${discordId}"`, '"by":null'), r.key);
            lfg.forgetLfgUser(discordId);
            pacts.forgetPactUser(discordId);
            pledges.forgetPledgeUser(discordId);
            tourneys.forgetTourneyUser(discordId);
            rsvps.forgetRsvpUser(discordId);
            splitsDb.forgetSplitUser(discordId);
            liveDb.forgetLiveUser(discordId);
            insightsDb.forgetInsightsUser(discordId);
            shopDb.forgetShopUser(discordId);
            bumpsDb.forgetBumpUser(discordId);
            remindersDb.forgetReminderUser(discordId);
            formsDb.forgetFormUser(discordId);
            guidesDb.forgetGuideUser(discordId);
            studioDb.forgetStudioUser(discordId);
            indie.forgetIndieUser(discordId);
            market.forgetInventoryUser(discordId);
            workshop.forgetWorkshopUser(discordId);
            streamify.forgetStreamifyUser(discordId);
            crowdDb.forgetCrowd(discordId);
            boosterDb.boosterDrop(discordId);
            delMeta(`sfysongs:${discordId}`);
            shortLinks.forgetShortLinkUser(discordId);
            tickets.deleteUserTickets(discordId);
            cups.gjCupsForget(discordId); junkies.gjForget(discordId);
            social.forgetSocialUser(discordId);
            requests.forgetRequestUser(discordId);
            community.forgetCommunityUser(discordId);
            for (const t of ["stream_live", "stream_pinged", "stream_overlay", "stream_link", "stream_card", "stream_overlays"]) run(`DELETE FROM ${t} WHERE user_id = ?`, discordId);
            run("DELETE FROM server_list WHERE added_by = ?", discordId);
            run("DELETE FROM status_meta WHERE key LIKE ? ESCAPE '\\' OR key LIKE ? ESCAPE '\\' OR key LIKE ? ESCAPE '\\'", `topgg:votes:${discordId}`, `topgg:seen:${discordId}:%`, `voterrole:${discordId}`);
            for (const k of ["supporter:", "supporterwall:", "supporteralertcolor:", "supporterfounder:", "supporterremind:", "supporterlast:", "sitelook:", "towncr:", "townown:", "townlook:", "townxp:", "townme:", "wildbook:", "arcday:"]) run("DELETE FROM status_meta WHERE key = ?", k + discordId);
            // Payments stay as accounting entries (amount and date) but lose the person they belonged to.
            for (const r of all("SELECT key, value FROM status_meta WHERE key LIKE ?", "supporterpay:%")) {
                try { const p = JSON.parse(r.value); if (p.userId === String(discordId) || p.giftFrom === String(discordId)) { if (p.userId === String(discordId)) p.userId = ""; if (p.giftFrom === String(discordId)) p.giftFrom = null; run("UPDATE status_meta SET value = ? WHERE key = ?", JSON.stringify(p), r.key); } } catch { /* an old-style record has nothing to clear */ }
            }
            run("DELETE FROM twitch_link WHERE discord_id = ?", discordId);
            const r = run("DELETE FROM users WHERE discord_id = ?", discordId);
            db.exec("COMMIT");
            return r.changes > 0;
        } catch (err) {
            db.exec("ROLLBACK");
            throw err;
        }
    }

    // Status page history: per-day up/total minutes, a log of state changes, and the last time the monitor ran.
    const uptimeAdd = (day, up, total) => run("INSERT INTO uptime_days (day, up, total) VALUES (?, ?, ?) ON CONFLICT(day) DO UPDATE SET up = up + excluded.up, total = total + excluded.total", day, up, total);
    const uptimeDays = since => all("SELECT day, up, total FROM uptime_days WHERE day >= ? ORDER BY day", since).map(clean);
    const addStatusEvent = (at, component, state, note = null) => {
        run("INSERT INTO status_events (at, component, state, note) VALUES (?, ?, ?, ?)", at, component, state, note);
        run("DELETE FROM status_events WHERE id NOT IN (SELECT id FROM status_events ORDER BY id DESC LIMIT 200)");
    };
    const statusEvents = (limit = 20) => all("SELECT at, component, state, note FROM status_events ORDER BY id DESC LIMIT ?", limit).map(clean);
    /** Servers the owner has cut off: the bot leaves them and leaves again if it is ever re-invited. Kept in status_meta as guildblock:<id>. */
    const blockGuild = (id, reason = "") => setMeta(`guildblock:${id}`, JSON.stringify({ reason: String(reason).slice(0, 200), at: now() }));
    const unblockGuild = id => run("DELETE FROM status_meta WHERE key = ?", `guildblock:${id}`).changes > 0;
    const isGuildBlocked = id => Boolean(id) && Boolean(getMeta(`guildblock:${id}`));
    const blockedGuilds = () => listMetaPrefix("guildblock:").map(r => { let v = {}; try { v = JSON.parse(r.value); } catch { /* an old or hand-edited row */ } return { id: r.key.slice("guildblock:".length), reason: v.reason ?? "", at: v.at ?? 0 }; });

    /** The biggest tables and indexes by bytes on disk, for the admin storage panel. */
    const tableSizes = (limit = 10) => {
        try { return all("SELECT COALESCE(NULLIF(t.tbl_name, ''), d.name) AS name, SUM(d.pgsize) AS bytes FROM dbstat d LEFT JOIN sqlite_schema t ON t.name = d.name GROUP BY 1 ORDER BY 2 DESC LIMIT ?", limit).map(r => ({ name: r.name, bytes: Number(r.bytes) })); }
        catch { return []; } // a build without dbstat just shows no table list
    };
    const getMeta = key => get("SELECT value FROM status_meta WHERE key = ?", key)?.value ?? null;
    const bumpMeta = key => run("INSERT INTO status_meta (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = CAST(value AS INTEGER) + 1", key);
    const delMeta = key => run("DELETE FROM status_meta WHERE key = ?", key);
    const listMetaPrefix = prefix => all("SELECT key, value FROM status_meta WHERE key LIKE ? ESCAPE '\\'", prefix.replace(/[%_\\]/g, c => "\\" + c) + "%");
    const priceLog = priceLogStore({ db, run, get, all, now });
    const family = familyStore({ db, run, get, all, now });
    const MAX_TITLE_FIXES = 300;
    const setTitleFix = (userId, key, typed, itadId, title) => {
        if (!get("SELECT 1 AS x FROM title_fixes WHERE discord_id = ? AND key = ?", userId, key) && get("SELECT COUNT(*) AS n FROM title_fixes WHERE discord_id = ?", userId).n >= MAX_TITLE_FIXES) return false;
        run("INSERT INTO title_fixes (discord_id, key, typed, itad_id, title, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(discord_id, key) DO UPDATE SET typed = excluded.typed, itad_id = excluded.itad_id, title = excluded.title, at = excluded.at", userId, key, typed, itadId, title, now());
        return true;
    };
    const removeTitleFix = (userId, key) => run("DELETE FROM title_fixes WHERE discord_id = ? AND key = ?", userId, key).changes > 0;
    const listTitleFixes = userId => all("SELECT key, typed, itad_id, title, at FROM title_fixes WHERE discord_id = ? ORDER BY at DESC", userId);
    const saveSession = (id, userId, data, expires) => run("INSERT INTO web_sessions (id, user_id, data, expires) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET user_id = excluded.user_id, data = excluded.data, expires = excluded.expires", id, userId ?? null, data, expires);
    const dropSession = id => run("DELETE FROM web_sessions WHERE id = ?", id);
    const loadSessions = (at = now()) => { run("DELETE FROM web_sessions WHERE expires < ?", at); return all("SELECT id, data FROM web_sessions ORDER BY expires"); };
    const setMeta = (key, value) => run("INSERT INTO status_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", key, String(value));

    // One time: an earlier version marked every Steam game with an hour or more as "playing". Only games touched in the last
    // two weeks keep that; the rest become "played". Runs once, so a status you choose later is never changed.
    if (getMeta("migrated:steam-played") === null) {
        run("UPDATE library SET status = 'played' WHERE appid IS NOT NULL AND status = 'playing' AND (last_played IS NULL OR last_played < ?)", now() - 14 * 86400_000);
        setMeta("migrated:steam-played", "1");
    }

    // Indexes for lookups that run often on tables that keep growing (button clicks, profile pages, staff chat, nightly clean-up).
    // Each one is made once; a table that doesn't exist in this build is skipped.
    for (const [table, columns] of [
        ["giveaways", "message_id"],
        ["giveaway_entries", "discord_id"],
        ["giveaway_keys", "winner_id"],
        ["library", "appid"],
        ["steam_links", "steamid"],
        ["staff_msgs", "channel, id"],
        ["staff_media", "msg"],
        ["shop_codes", "item_id, sold_to"],
        ["feed_images", "discord_id, at"],
        ["arcade_prizes", "winner_id, won_at"],
        ["member_xp", "user_id"],
        ["mod_cases", "user_id"],
        ["invite_joins", "user_id"],
        ["invite_joins", "inviter_id"],
        ["indie_likes", "user_id"],
        ["indie_follows", "kind, target"],
        ["indie_keys", "req_id"],
        ["pledges", "user_id"],
        ["temp_bans", "lift_at"],
        ["seen", "at"],
        ["alert_log", "at"],
        ["notifications", "at"],
        ["price_points", "day"],
        ["playtime_log", "day"],
        ["guild_bumps", "reminded, bumped_at"],
    ]) {
        try { db.exec(`CREATE INDEX IF NOT EXISTS idx_${table}_${columns.replace(/\W+/g, "_")} ON ${table} (${columns})`); } catch { /* table or column not in this build */ }
    }

    return {
        uptimeAdd, uptimeDays, addStatusEvent, statusEvents, getMeta, bumpMeta, listMetaPrefix, delMeta, setMeta, ...priceLog, ...family, saveSession, dropSession, loadSessions, setTitleFix, removeTitleFix, listTitleFixes,
        siteHit, siteCounts, snoozeItem, addNotification, listNotifications, unreadNotifications, readNotifications, pruneNotifications, ensureUser, getUser, updateUser, wishSyncDue, countItems, listItems, addItems, getItemById, setAppId, removeItem, ownedWishlist, removeOwnedWishlist, setPriority, removeSteamNotIn, setTrigger,
        markAlerted, clearAlerted, popularApps, funnelMark, funnelStats, activeItems, itemsNeedingRelease, upcomingItems, seenWith, setRelease, releasedItems, digestUsers, freeUsers, playtestUsers, nowPlayingMembers, squadGuilds, indieGuilds, indieDevGuilds, guildsWithPlaytest, guildWatchedApps, newsUsers, setGuildChannel, getGuild, clearGuildChannel,
        logAlert, listAlerts, alertWinRows, recordWin, listWins, winUsers, pruneAlertLog, hasSeen, markSeen, pruneSeen, removeWatch, pruneWatches,
        countLibrary, listLibrary, upsertLibrary, setLibraryPaid, removeLibrary, setLibraryStatus, setProfile, publicProfileIds, getProfileBySlug, upsertSnapshot, listSnapshots, hasSnapshotToday, usersWithLibrary, sharedLeaderboard, sharedFinished, sharedUsers, sharedHours, sharedHoursBetween, sharedGameHours,
        purgeHiddenGuilds, prunePolls, ownersOf, sharingMembers, setGameNight, gameNightOn, guildsWithGameNight, setGroupMin, setWeeklyDigest, guildsWithDigest, markGuildDigest, sharedWatchedItems, setFreeFeed, guildsWithFreeFeed, setHotMin, guildsWithHot, setSaleFeed, guildsWithSaleFeed, guildHasSeen, guildMarkSeen, pruneGuildSeen, guildStats, guildsWithGroupPings, getGuildDeal, setGuildDeal,
        addServerGame, listServerGames, getServerGame, toggleVote, removeServerGame,
        ...cups, ...boosterDb, blockGuild, unblockGuild, isGuildBlocked, blockedGuilds, tableSizes, stats, adminInsights, adminUser, clearAllDmFailures, backupTo, exportUser, deleteUser, userFootprint, userRecords, clearUserTables, getCardPrefs, setCardPrefs, ...pledges, ...tourneys, ...shields, ...rsvps, ...splitsDb, ...insightsDb, ...tools, ...aiData, ...santa, ...trivia, ...hiloDb, ...arcadeDb, ...giveaways, ...tickets, ...liveDb, ...requests, ...promoCodes, ...market, ...workshop, ...streamify, ...keyshop, ...regionShares, ...shortLinks, ...bundleFeed, ...deals, ...indie, ...promoDrops, ...bans, ...music, ...pager, ...audit, ...adminLogin, ...staffChat, ...overlay, ...crowdDb, ...streamCard, ...streamOverlays, ...twitchLink, ...club, ...prof, ...streamLive, ...memes, ...community, ...steam, ...grabber, ...redeem, ...calendar, ...gifts, ...social, ...junkies, ...friends, ...challenges, ...bundles, ...broadcasts, ...lfg, ...pacts, close: () => db.close(), ...shopDb, ...fnVideos, ...bumpsDb, ...remindersDb, ...tempVoiceDb, ...embedsDb, ...formsDb, ...guidesDb, ...studioDb, ...partnersDb, addXp: addXpAndPoints
    };
}
