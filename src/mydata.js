// The My data page: plain names for what's stored, grouped the way the sidebar is, plus the bits a member can clear on their own.
// Tables the bot adds later and nobody named here still show up, under "Other", with a tidied-up table name.

export const GROUPS = [
    ["account", "⚙️", "Account and settings", "alerts"],
    ["deals", "🏷️", "Wishlist and deals", "wishlist"],
    ["library", "📚", "Library and Steam", "library"],
    ["social", "💬", "Profile and social", "profile"],
    ["play", "🎮", "Playing together", "lfg"],
    ["servers", "🛡️", "Servers", "servers"],
    ["creator", "🎨", "Creator tools", "streamer"],
    ["help", "❓", "Help and support", "support"],
    ["other", "📦", "Other", null]
];

const T = {
    account: { users: "Account and alert settings", card_prefs: "Card style", social_prefs: "Social settings", user_guilds: "Servers you share with the bot", guild_active: "Server activity",
        title_fixes: "Value Checker corrections", push_subs: "Browser notifications", alert_subs: "Alert subscriptions", ai_notes: "What the AI companion remembers", reminders: "Reminders" },
    deals: { items: "Wishlist games", seen: "Deals already shown to you", alert_log: "Alert history", notifications: "Notifications", win_ledger: "Money saved from alerts",
        bundle_matches: "Bundle matches", bundles_bought: "Bundles you bought", bundle_splits: "Bundle splits" },
    library: { library: "Library games", library_snapshots: "Library value over time", steam_links: "Steam link", ach_rare: "Rare achievements", ach_recent: "Recent achievements",
        playtime_log: "Playtime history", hour_goals: "Playtime goals", redeem_jobs: "Batch redeem jobs", redeem_log: "Redeemed keys", grabber_links: "Browser extension",
        family_members: "Steam family", family_apps: "Family library games", gift_marks: "Gift claims", gift_owner: "Gift list", calendar_feeds: "Calendar feeds" },
    social: { feed: "Feed posts", feed_reactions: "Reactions", feed_images: "Pictures you posted", friends: "Friends", guestbook: "Guestbook entries", social_blocks: "People you blocked",
        user_birthdays: "Birthday", profile_ext: "Profile page", profile_bg: "Profile background", challenges: "Challenges", game_guides: "Guides you wrote", guide_votes: "Guide upvotes" },
    play: { lfg_posts: "Looking for group posts", lfg_members: "Groups you joined", pacts: "Game clubs you started", pact_members: "Game clubs you joined", pledges: "Pledges",
        pledge_votes: "Pledge votes", tournaments: "Tournaments", tourney_players: "Tournament entries", calendar_rsvps: "Game night RSVPs", santa_entries: "Secret Santa",
        trivia_scores: "Trivia scores", hilo_scores: "Higher or Lower scores", arcade_scores: "Game Night Arcade scores", arcade_xp: "Game Night Arcade XP", arcade_derby: "Desk Derby garage", arcade_stick: "Stat Stick save", arcade_log: "Game Night Arcade games played", arcade_prizes: "Game Night Arcade prizes", giveaways: "Giveaways you ran", giveaway_entries: "Giveaway entries", giveaway_keys: "Giveaway prizes" },
    servers: { member_xp: "Server XP", shop_wallets: "Server shop points", shop_orders: "Shop orders", shop_grants: "Shop rewards", starboard_posts: "Starboard posts",
        suggestions: "Suggestions", suggestion_votes: "Suggestion votes", server_poll_votes: "Poll votes", invite_joins: "Invites", invite_links: "Invite links",
        server_list: "Games added to server lists", server_votes: "Server list votes", form_subs: "Form answers", tempvoice_rooms: "Voice rooms" },
    creator: { studio_projects: "Creator Studio designs", studio_hosted: "Creator Studio pictures you made a link for", studio_schedule: "Creator Studio posts you scheduled", studio_versions: "Earlier versions of your Creator Studio designs", studio_brand: "Your Creator Studio brand kit", studio_gallery: "Designs you shared in the Creator Studio gallery", studio_gallery_votes: "Creator Studio likes and reports", stream_overlay: "Stream overlay", stream_card: "Stream card", stream_overlays: "Overlays", twitch_link: "Twitch link", stream_live: "Live status", stream_link: "Stream link",
        stream_pinged: "Go-live pings", indie_games: "Indie games", indie_follows: "Indie games you follow", indie_keyreq: "Key requests", indie_likes: "Indie likes",
        music_submissions: "Music requests", music_playlists: "Playlists" },
    help: { tickets: "Support tickets", ticket_messages: "Ticket messages", feature_requests: "Feature requests", feature_votes: "Feature votes", ban_appeals: "Appeals" }
};
const LABEL = new Map(Object.entries(T).flatMap(([g, rows]) => Object.entries(rows).map(([t, l]) => [t, [g, l]])));
const tidy = t => { const s = t.replace(/_/g, " "); return s[0].toUpperCase() + s.slice(1); };

/** userFootprint rows → [{ id, icon, label, page, total, items: [{ label, n }] }], biggest first inside each group. */
export function groupFootprint(rows) {
    const by = new Map(GROUPS.map(([id, icon, label, page]) => [id, { id, icon, label, page, total: 0, items: [] }]));
    for (const { table, n } of rows) {
        const [g, label] = LABEL.get(table) ?? ["other", tidy(table)];
        const grp = by.get(g); grp.total += n; grp.items.push({ label, n });
    }
    return [...by.values()].filter(g => g.items.length).map(g => ({ ...g, items: g.items.sort((a, b) => b.n - a.n) }));
}

// Things you can clear one at a time. Each wipes only its own tables.
export const CLEAR = [
    ["wishlist", "Wishlist", "Every game on your wishlist and its alert rule.", ["items", "seen"]],
    ["alerts", "Alert history", "The record of alerts I've sent you.", ["alert_log"]],
    ["notifications", "Notifications", "Everything on your Notifications page.", ["notifications"]],
    ["library", "Library", "Your imported library, what you paid, playtime history and value over time.", ["library", "library_snapshots", "playtime_log"]],
    ["reminders", "Reminders", "Every reminder you've set, including repeating ones.", ["reminders"]],
    ["ai", "AI companion memory", "What the AI companion remembers about you.", ["ai_notes"]],
    ["fixes", "Value Checker corrections", "The game names you taught the Value Checker.", ["title_fixes"]]
];

/** "Chrome on Windows" from a user agent, for the list of places you're signed in. */
export function deviceName(ua = "") {
    ua = String(ua);
    const app = /^SteamValueChecker-Android\/[\d.]+ \(([^;)]{1,40})/.exec(ua);
    if (app) return { name: `The app on ${app[1].trim()}`, kind: "phone" };
    const browser = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : null;
    const os = /iPhone|iPad/.test(ua) ? (/iPad/.test(ua) ? "iPad" : "iPhone") : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /CrOS/.test(ua) ? "Chromebook" : /Linux/.test(ua) ? "Linux" : null;
    const kind = /Mobile|iPhone|Android/.test(ua) ? "phone" : "computer";
    return { name: browser && os ? `${browser} on ${os}` : browser || os || "A browser", kind };
}
