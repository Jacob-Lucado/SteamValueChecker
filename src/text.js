// Copy for /help, /bot about and /bot privacy. Kept in one place so the README, PRIVACY.md and the bot agree.

/** Shown once, after a person's first command: where to start. */
export function quickStart(dashboardUrl = null) {
    return {
        color: 0xff9800, title: "Three places to start",
        description: [
            "1. **Watch games:** `/me wishlist import` pulls in your public Steam wishlist, and I'll tell you when something goes on sale.",
            "2. **Price your games:** `/me steam link` fills in your library, your hours, and what it's all worth.",
            "3. **See everything else:** `/help` lists every command" + (dashboardUrl ? `, and the dashboard has a guided tour: ${dashboardUrl}/#/mypage` : ".")
        ].join("\n"),
        footer: { text: "You'll only see this once." }
    };
}

// /help is a paged embed: a menu of topics, one tidy page each. Every command lives under one of a handful of names.
export const HELP_PAGES = [
    { key: "start", label: "Start here", emoji: "🧭", title: "Everything in a few commands",
        description: "Start with a menu: `/games menu`, `/me menu`, `/together menu`, `/server menu`. Pick a topic below for the details (`/help` brings this back any time). Replies are private unless a command says otherwise, and most work in a DM too. Never post keys.",
        fields: [
            { name: "🎮 /games", value: "Price games, check bundles, free games, sales, codes, sale prep." },
            { name: "👤 /me  ·  🔔 /alerts", value: "Your wishlist, library, Steam link, friends and data; how you get sale alerts." },
            { name: "🧰 /tools", value: "`links shorten` makes a short link (2 a day free, unlimited for supporters), `links list` shows yours. `remind` sets reminders." },
            { name: "🎲 /together", value: "Game nights, tournaments, looking for group, the calendar, trivia, game club and Secret Santa." },
            { name: "🏠 /server", value: "Giveaways, levels, boards, suggestions, invites and streams." },
            { name: "🎵 /music  ·  /play  ·  /player", value: "Live radio in voice, with an Auto DJ. `/player` opens the big player, and its All commands button opens a menu for every music command." },
            { name: "🛠 /manage  ·  🛡 /mod", value: "Setup and community tools for managers; moderation for mods." },
            { name: "🤖 /bot  ·  /dashboard", value: "Status, changelog, support and ideas. `/dashboard` opens the website." },
            { name: "🧭 Not sure what to type?", value: "Every hub has a menu: `/games menu`, `/me menu`, `/tools menu`, `/together menu`, `/server menu`, `/manage menu`, `/bot menu`, `/mod menu`. Pick an area, pick a command, see how it works, and run the simple ones with a button. `/alerts status` opens your alert settings with dropdowns." }
        ] },
    { key: "games", label: "Games and prices", emoji: "🎮", title: "/games",
        description: "Prices come from IsThereAnyDeal. Nothing here needs a login.",
        fields: [
            { name: "Prices", value: "`/games value` prices a list of games (typed, or a FanaticalGrabber export in `file`): MSRP, Steam price, cheapest now, and savings if you give `paid`.\n`/games regions` ranks one game across regions. `/games bundle` says if a bundle is worth it (name a game or paste the bundle's link).\n`/games fixmatch` teaches it the right game for a title it got wrong. A Steam store link in place of a title is always an exact match." },
            { name: "Watching", value: "`/games watch` watches one game for a price drop without wishlisting it.\n`/games split` splits a bundle's cost: friends claim the games they want, shares follow each game's regular price, and everyone gets a message with what they owe once you buy it.\n`/games pact` lets a group agree on a price: friends join with a button and all get pinged when the game reaches it.\n`/games pledge` is a promise to play a number of hours of a game you own by a deadline. Friends back or doubt you, and I settle it from your real Steam playtime. Leave the game empty to see the server board.\n`/games saleprep` `plan` / `recap` readies your wishlist for a sale or shows what your alerts caught." },
            { name: "Free and limited", value: "`/games freegames` lists what is free to claim now. `/games sales` shows upcoming Steam sales.\n`/games codes` `latest` lists game codes (managers: `channel` / `games` / `ping`).\n`/games workshop` `follow` / `unfollow` / `list` / `games` (your games that have a Workshop): hear when a Steam Workshop mod or a whole collection updates (managers can add a `channel` for the whole server)." },
            { name: "Can I run it?", value: "`/games canirun game:` puts a game's Steam requirements next to your PC. Add `gpu:` `cpu:` `ram:` once and I remember them. The website's Can I run it? page can detect your graphics card." },
            { name: "Guides", value: "`/games guides game:` shows the most helpful player-written guides for a game. Write your own on the website's Guides page; upvotes build your writer rank." },
            { name: "Keys", value: "`/games redeem` queues Steam keys; press Run on the dashboard's Batch redeem page." }
        ] },
    { key: "me", label: "Wishlist and library", emoji: "👤", title: "/me",
        description: "Your own things. Only you see the replies.",
        fields: [
            { name: "Wishlist", value: "`/me wishlist` `import` (your public Steam wishlist), `add`, `remove`, `view`, `wallet` (spend a budget on the best mix of games), `check`, `alert` (sale, % off or low), `priority`, `cleanup`, `cards` (choose which extra lines show: reviews, critic score, time to finish, players, Early Access, controller, VR)." },
            { name: "Library", value: "`/me library` `add`, `import`, `remove`, `view`, `status`, `backlog`, `spend`, `trend`, `challenge`, `badges`, `bundles`, `grabber`." },
            { name: "Steam", value: "`/me steam` `link`, `sync`, `view`, `next`, `foryou`, `verify`, `value`, `taste`, `recap`, `wrapped` (five shareable slides of your year), `goal`, `inventory` (what your CS2, TF2, Dota 2, Rust or Steam card items are worth on the Market), `pricealert` (a DM when a Market item drops under or climbs over your price), `unlink`.\n`/me steam family` lists the people in your Steam Family: games they own are skipped in sale alerts and counted as owned in bundle checks." },
            { name: "Reminders", value: "`/tools remind set` `when:` `in 2h` / `tomorrow 9am` / `friday 8pm` and `text:`. I DM you when it's time, with snooze buttons. `repeat` for daily or weekly, `here:true` to post in the channel. `list` / `cancel`." },
            { name: "Sharing", value: "`/me profilecard` draws your profile page as a picture. `/me publicpage` makes a shareable wishlist page (`share:true` posts the link in the channel). `/me currency` picks your currency.\n`/me friend` `add` / `list` / `deals` / `remove`: friends' birthdays and wishlist sales." },
            { name: "Profile page", value: "`/me profile` builds your public page: `view`, `bio`, `name`, `look` (theme, background, layout, banner), `song` (YouTube, Spotify or a live radio stream), `link`, `unlink`, `favorite`, `unfavorite`, `show` (who sees each section). The dashboard has a live editor." },
            { name: "Data", value: "`/me mydata` `export` / `delete` your data." }
        ] },
    { key: "alerts", label: "Sale alerts", emoji: "🔔", title: "/alerts",
        description: "How and where you hear about price drops. Only you see the replies.",
        fields: [
            { name: "Settings", value: "`/alerts` `status`, `why` (find out why a game didn't alert), `delivery`, `pause` / `resume`, `region`, `stores`, `quiethours`, `digest`, `mindiscount`, `bundles`, `news`, `dlc`, `refund`, `milestones`, `extras` (backlog pick, year in games, smart alerts), `achievements`, `playtests`, `freegames`, `codes`, `promos`, `mute`, `language`, `share`, `history`." },
            { name: "AI companion", value: "**Coming soon** (the full AI is not switched on yet; for now the bot answers prices, free games and your wishlist and library itself). Server managers can switch it on with `/manage community ai`. Then say `Hey AI` and a question (or mention the bot) and it answers, using live prices, free games and your own wishlist and library. It can add a game to your wishlist if you ask." },
            { name: "Language", value: "`/alerts language` picks the language for the bot's buttons and alert messages: English, Spanish, French, German, Portuguese, Italian, Russian, Polish, Turkish, Japanese, Korean or Chinese. Command descriptions follow your Discord app's own language, and the dashboard has a language picker in the top bar." }
        ] },
    { key: "together", label: "Play together", emoji: "🎲", title: "/together",
        description: "Playing with the people in your server. `/together calendar` uses the server you last used the bot in when you ask in a DM.",
        fields: [
            { name: "Play together", value: "`/together gamenight` (in voice) shows what everyone owns. `/together coop` finds who owns one game. `/together crowdgames` starts a game for your voice channel: name that tune, boss fights, votes, a station bracket, pass the aux, karaoke or bingo. `/together lfg` `post` / `list` / `close` finds players. Add `network:True` to share a post with every server in the LFG network (and the public Find players page), and managers pick where other servers' posts show up with `/together lfg network`. `/together club` `status` / `pick` / `channel` / `off` runs a game of the month with progress for everyone who shares. `/server stream giveaway` gives a key to your viewers and draws when your stream ends. The full tool and a giveaway overlay for OBS (entries, countdown, winners, several giveaways sliding, !enter from Twitch chat) are in the Streamer hub. The Streamer hub in the dashboard has the full tool: several prizes, your own look, required steps like following you or joining your Discord, and rules. `/server stream chat` gives chat bot commands (!deals, !free, !wishlist) for your stream. `/together town` opens your server's own little town to build and do quests in. `/together nowplaying` shows who is in a game now (`join:true` to show up; two or more in one game can trigger a squad-up post). `/together compare` (or right-click a member, Apps, **Compare libraries**; right-click a message with a game title to price it or add it) lines your library up against a friend's." },
            { name: "Tournaments", value: "`/together tournament create` posts sign-ups with a Join button. The host presses **Start** and the bot draws a random bracket (single elimination or round robin), posts a card for each match, and both players confirm the score. `list`, `result` and `cancel` help when something needs fixing, and every bracket has a live page on the website." },
            { name: "Calendar", value: "`/together calendar` `view` shows releases, Steam sales and server events. Managers `add` and `remove` events (turn on `signup` for Going / Maybe / Can't buttons, with optional `roles` like `Tank 2, Healer 2, DPS 6` and a `cap`; extras go on a waitlist that moves up by itself), and `feed` gives you a private link for Google, Apple or Outlook calendars." },
            { name: "Game Night Arcade", value: "`/together arcade` posts the Arcade: pick a kind of game, tap one, and it opens in your voice channel. Party games, Texas Hold'em, Blackjack, Connect Four, Liar's Dice and 8-, 9- and 10-ball pool, played together inside your voice channel (a Discord Activity), like Price Check, Screenshot Sprint, Timeline and Sketch It. Tap one to launch it, or find it under 🚀 Activities in any call. Add bots from the lobby to try a game on your own." },
            { name: "Trivia", value: "`/together trivia start` (a manager picks the channel and number of rounds): each question shows clues for a Steam game that get easier, and players tap the right title. Earlier answers score more. `hilo` is a higher-or-lower streak game anyone can start (guess if the next game's price, review count or Metacritic score is higher). `top` shows the server leaderboards and `stop` ends a game." },
            { name: "Secret Santa", value: "`/together santa create` (a manager sets the budget), `join`, then `draw` messages everyone privately with who they have and what is on that person's wishlist inside the budget. `ideas` shows yours again, `status` shows who is in, `reveal` wraps it up. Joining shares your wishlist with only whoever draws you." },
        ] },
    { key: "server", label: "Your server", emoji: "🏠", title: "/server",
        description: "Things for everyone in a server. `/server serverlist`, `leaderboard` and `serverstats` use the server you last used the bot in when you ask in a DM.",
        fields: [
            { name: "Suggestions and tags", value: "`/server suggest` sends an idea to the suggestion box (everyone votes with buttons). `/server tag` shows one of your server's custom answers, like the rules." },
            { name: "Shared lists and boards", value: "`/server serverlist` `add` / `view` / `vote` / `remove`: a wishlist your server shares. `/server leaderboard` and `/server serverstats` show boards for members who opted in." },
            { name: "Server shop", value: "`/server shop view` shows what your server sells and your points, with a menu to buy. You earn points from the XP you get (and from winning tournaments), and managers can `give` some too. Game keys show up right away and in your DMs, roles are given on the spot, and anything else is handed out by a manager. `/server shop top` lists the top earners. Managers open and stock the shop on the Server shop page." },
            { name: "Levels and invites", value: "`/server rank` your level and place. `/server levels` the top members. `/server invites` `me` / `top` / `link`." },
            { name: "Bump", value: "`/server bump` pushes your server to the top of the community directory on the website, once an hour. Anyone in the server can do it, and I say in the channel when it's ready again." },
            { name: "Streams", value: "`/server stream` `link` connects your Twitch, Kick or YouTube channel so I post when you go live and close the post when you finish, with no commands needed (`unlink` stops it). `live` posts by hand for other sites, `end` marks it finished, `ping` turns the go-live ping on or off for you, `list` shows who is live, `setup` (managers) picks the streamer role, channel and ping role." },
            { name: "Giveaways", value: "`/server giveaway` `create` / `list` / `info` / `end` / `cancel` / `reroll` / `replace` / `setup` runs key giveaways. `boss` is a fight everyone wins together, `crate` drops a prize for the first person to grab it, and `repost` runs a finished one again. `create` takes `regions:` (like US, EU) to lock it to places and a `video` file to post with it. `rules wishlist:` turns one into a wishlist raffle: people need that game on their wishlist to enter.\n`/server promos` `list` shows drops like SteelSeries or NVIDIA (managers: `add` / `end` / `channel` / `ping` / `news`)." }
        ] },
    { key: "music", label: "Music", emoji: "🎵", title: "/music, /play and /player",
        description: "Live radio in your voice channel (SoundCloud is paused for now). Join one first. `/player` opens the big player on the web: queue, search, radio, a live visualizer, a session chat and a Stream tab for OBS.",
        fields: [
            { name: "Start something", value: "`/play` (or `/music play`) a link or words. `/music search` picks from results. `/music live` lists stations on the air right now." },
            { name: "Controls", value: "`nowplaying`, `queue`, `pause`, `resume`, `skip`, `skipto`, `previous`, `seek`, `stop`, `leave`, `volume`, `loop`, `shuffle`, `remove`, `move`, `clear`." },
            { name: "Playlists", value: "`saveplaylist`, `loadplaylist`, `playlists`, `deleteplaylist` (yours, any server)." },
            { name: "Auto DJ", value: "`/music autodj` `submit` a request (no voice needed), `requests` to see them, `setup` (managers) picks the playlist, channel and idle time. It plays when nobody has queued anything." },
            { name: "Managers", value: "`/music settings` sets the DJ role, volume, limits, announcements and whether radio links are allowed. Turn on `stay` and the bot waits in its last voice channel, then goes back to the last live station (or the Auto DJ) when someone joins." }
        ] },
    { key: "manage", label: "Manage and community", emoji: "🛠", title: "/manage  ·  /mod",
        description: "Needs Manage Server (or the moderator role for `/mod`).",
        fields: [
            { name: "Setup", value: "`/manage setup` is a guided setup. `/manage insights` shows how the server is doing: messages, active members, voice time, joins and leaves, the busiest channels and the best time for an event. `/manage features` switches whole areas (music, moderation, giveaways and more) off or on for this server. `/manage community` `setup` builds (add `preview` to see what it would add first), `milestones` posts members' playtime milestones, builds the usual channels, roles, welcome and XP; `playtests` posts what is listed right now in the playtest channel (no role ping); `welcome`, `autorole`, `verifyrole`, `xp`, `levelrole`, `referral`, `status` tune it." },
            { name: "Alerts and extras", value: "`/manage alertchannel` `set` / `clear` / `show` / `feed` / `hot` / `sales` / `digest` / `group` picks where alerts go. `/manage emoji` `import` (emoji or picture links from anywhere) / `list` / `packs` (browse emoji.gg packs and import one) adds emoji. `/manage leaderboardrefresh` updates #leaderboard." },
            { name: "Server tools", value: "`/manage rolemenu` `create` / `add` / `remove` / `delete` / `list` posts button menus for roles. `/manage starboard` `setup` / `off` / `status`. `/manage suggestions` `setup` / `decide` / `list`. `/manage tags` `add` / `remove` / `list` makes custom commands. `/manage poll` `create` / `end` runs polls." },
            { name: "Forms, applications and embeds", value: "On the dashboard (Servers → Forms) build staff apps or sign-up forms with up to five questions; I post an Apply button and the answers come to your review channel with Accept and Deny. Servers → Embed publisher designs good-looking posts and keeps them up to date." },
            { name: "Creator Studio", value: "On the website (Creators → Creator Studio) design server icons, banners, emojis, stickers, welcome cards, event covers and stream screens. Templates fill in any Steam game's art, price and colors, and your server's own AI can help. Press **Use it** and I set the icon or banner, add the emoji or sticker (animated too), put it behind welcome cards, create a server event with it, or post it in a channel now or on a schedule." },
            { name: "Join-to-create voice", value: "`/manage tempvoice setup` picks a voice channel. Anyone who joins it gets their own room with buttons to lock, hide, rename or limit it, and the room is deleted when it empties. `off` / `status`." },
            { name: "Auto memes", value: "`/manage memes` `setup` picks the memes channel, how often (every 1 to 24 hours) or turns it off, `now` posts one right away. Servers set up with the community setup get it on automatically in #memes." },
            { name: "Moderation", value: "`/mod` `warn` / `warnings` / `clearwarns` / `timeout` / `untimeout` / `kick` / `ban` / `unban` / `purge` / `note` / `slowmode` / `lock` / `unlock` / `automod` / `cases` / `log` / `shield` (Raid Shield: lock down during a join flood, stop someone mass-deleting, and restore deleted roles and channels from a daily snapshot) / `stats` (what each moderator did) / `appeals` (answer ban appeals) / `settings` (warning expiry, appeals on or off). `/mod ban` takes a length like `7d` and lifts itself. Every action is logged in #mod-log." }
        ] },
    { key: "bot", label: "Bot and support", emoji: "🤖", title: "/bot",
        description: "Questions, problems and ideas.",
        fields: [
            { name: "Help", value: "`/bot support` `open` / `mine` / `setup` asks the team. `/bot bug` reports a problem to the bot owner. `/bot feature` `request` / `list` / `vote` for ideas." },
            { name: "About", value: "`/bot status` shows bot health. `/bot changelog` shows what is new. `/bot supporter` shows your supporter pass and what it gives you. `/bot about` and `/bot privacy` explain what it does with your data. `/bot grabberad` is for the owner." },
            { name: "Website", value: "`/dashboard` links the dashboard, and opens a page if you pick one." },
            { name: "Vote", value: "`/bot vote` takes you to Top.gg. Each vote gives you bonus XP in your servers." }
        ] }
];
export const HELP = HELP_PAGES.map(p => [p.title, p.description, ...p.fields.map(f => f.name + " " + f.value)].join("\n")).join("\n\n");

export const ABOUT = [
    "Steam Value Checker tells you what your game library is worth: the full price, what Steam charges now, the cheapest price across the stores it tracks, and how much you saved if you tell it what you paid.",
    "",
    "Prices come from [IsThereAnyDeal](https://isthereanydeal.com). It works with exports from the FanaticalGrabber browser extension, and it can keep an eye on your wishlist for sales.",
    "",
    "I'm not affiliated with Valve, Steam, Fanatical or IsThereAnyDeal. Prices move fast, so what you see in a store might not match."
].join("\n");

export const PRIVACY = [
    "**What the bot reads:** the game titles you type or upload, the region you pick, and the amount you enter for `paid`.",
    "**What it never needs:** Steam or Fanatical logins, cookies or passwords. Anything that looks like a key is dropped before any lookup. The one exception is giveaways: a server manager can enter prize keys in a private form, and they are stored encrypted until the winner confirms (then deleted).",
    "**Where titles go:** game titles are sent to IsThereAnyDeal to get prices. Nothing else is sent.",
    "**Storage:** `/games value` saves nothing. Prices are cached in memory for 30 minutes and results are not logged. Your reply is visible only to you.",
    "**Wishlist alerts and library:** if you use them, the bot stores your Discord ID, wishlist, alert rules, settings, library and what you paid, 90 days of alert history, server list votes and (if you import or link) your public Steam ID and playtime, an optional hashed FanaticalGrabber link code, any looking-for-group posts, friend nicknames with a birthday month and day (only if you add them). Sharing with your server (group alerts, leaderboard) is off until you opt in. It sends alerts by DM, or in the server alert channel if a DM fails or you choose that, where the game name is visible to the channel and you are mentioned. `/me mydata export` and `/me mydata delete` give you control. Support tickets (your messages and the replies) are kept until they have been closed for 6 months, are shared only with the bot owner or, if you chose a server, that server's staff, and are deleted by `/me mydata delete`. Live chats on the site may first be answered by an AI helper (your messages, and your wishlist or settings if you ask about them, are sent to the AI service for that), are read by the bot's staff, may include pictures you send (deleted after 30 days), kept for 90 days after they end and deleted the same way. A question the chat couldn't answer may be kept without your name, so we can write a better answer. A copy of each alert is kept 60 days in your notification center. If the web dashboard is on, signing in shares only your Discord name, avatar and server list, kept in memory for the session.",
    "",
    "The full text is on the dashboard under Help."
].join("\n");
