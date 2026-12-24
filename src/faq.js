// The questions people really run into, with answers that fix them. One list feeds the FAQ page, the auto replies in live chat and the AI helper,
// so all three always say the same thing. Every answer starts with the fix. `match` finds the question in someone's own words.
import { PLANS } from "./square.js";

const usd = c => `$${c / 100}`;

export const FAQ_GROUPS = [["alerts", "Wishlist and alerts"], ["steam", "Steam and your library"], ["prices", "Prices and the Key shop"], ["giveaways", "Giveaways and prizes"], ["server", "In your Discord server"], ["streamify", "Streamify"], ["booster", "Lucado Booster"], ["account", "Account, privacy and money"]];

export const FAQ = [
    // ---- alerts ----
    { id: "no-alert", group: "alerts", top: true, q: "A game on my wishlist went on sale. Why didn't I get an alert?", match: /(did ?n[o']?t|never|no|not|without|missed|stopped).{0,30}(alert|notif|dm|message|ping)|(alert|notif)\w*.{0,30}(not|n't|never|stopped|missing|broken)/,
        a: "Run `/alerts why` and pick the game. It checks every rule and names the one that blocked it.\n\nThe usual ones: the discount is smaller than your minimum, the game waits for a price you set, you already own it, alerts are paused, or it was your quiet hours (those arrive when they end). Prices are checked every hour, so a brand new sale can take a little while.", link: ["Open alert settings", "/alerts"] },
    { id: "dm-missing", group: "alerts", q: "The bot says it messaged me, but nothing arrived", match: /(dms?|direct messages?|messages?).{0,30}(closed|blocked|not (arriv|com|get|work)|n't (arriv|com|get|work|send)|disabled)|can ?n[o']?t (dm|message) me/,
        a: "Your Discord privacy settings are probably blocking it. In Discord, right-click a server you share with the bot, open Privacy Settings and allow direct messages. On a phone, hold the server icon to find it.\n\nPrefer no DMs? `/alerts delivery` sends alerts to the server's alert channel instead. Everything is also kept on your Notifications page.", link: ["Open notifications", "/notifications"] },
    { id: "import-wishlist", group: "alerts", top: true, q: "How do I bring my Steam wishlist over?", match: /(import|sync|bring|load|copy|transfer|connect).{0,30}wish ?list|wish ?list.{0,30}(import|sync|empty|from steam|not (show|load)|n't (show|load))/,
        a: "Sign in through Steam once with `/me steam link`, then run `/me wishlist import`. The same button is on the Wishlist page.\n\nIf it comes back empty, your Steam profile is hiding it: on Steam open Edit Profile, then Privacy Settings, and set your profile and game details to Public. Import again any time to pick up changes.", link: ["Open my wishlist", "/wishlist"] },
    { id: "set-price", group: "alerts", q: "Can I only hear about a game at the price I want?", match: /(only|just).{0,25}(alert|tell|notify|hear).{0,40}(price|under|below|low|%|percent)|(set|change).{0,20}(target|price|trigger)|all.?time low/,
        a: "Yes. Each game has its own rule: any sale, a percent off, a price or lower, or an all-time low. Set it when you add the game, or change it later with `/me wishlist alert`.\n\nFor everything at once, `/alerts mindiscount` skips small sales. Starred games always come through.", link: ["Open my wishlist", "/wishlist"] },
    { id: "too-many", group: "alerts", q: "I get too many messages. How do I turn them down or off?", match: /(too many|spam|stop|turn off|disable|mute|unsubscribe|annoying).{0,30}(alert|notif|dm|message|ping|bot)?|quiet hours/,
        a: "`/alerts pause` stops everything until you resume. To keep the good ones, raise the minimum discount, set quiet hours, or switch off the kinds you don't care about. Each kind has its own switch on the Alerts page.", link: ["Open alert settings", "/alerts"] },
    { id: "which-stores", group: "alerts", q: "Do alerts only look at Steam, or other stores too?", match: /(only|just|other|which|what|more).{0,20}(steam|stores?|shops?).{0,30}(alert|price|check|cover|watch|track|too)|(alert|price|cheap|sale|tell me).{0,50}\b(gog|epic|humble|fanatical|green man|gmg)\b/,
        a: "Other stores too. Prices come from IsThereAnyDeal, which covers Steam, GOG, Epic, Humble, Fanatical, Green Man Gaming and many more. You get the alert when a game hits your price at any of them, and it says which store.\n\nOnly want the big ones? `/alerts stores` switches between all stores and just the major ones.", link: ["Open alert settings", "/alerts"] },
    // ---- steam ----
    { id: "steam-empty", group: "steam", top: true, q: "I linked Steam but my games or hours are missing", match: /(steam|library|games?|hours|playtime|achievements?).{0,30}(missing|empty|not (show|load|sync|import)|n't (show|load|sync|import)|wrong|zero|\b0\b)|no games/,
        a: "Steam is hiding them. On Steam, open Edit Profile, then Privacy Settings, and set Game details to Public. Also untick \"Always keep my total playtime private\".\n\nThen run `/me steam sync` or press Sync on the Steam page. Steam can take a few minutes to notice the change.", link: ["Open Steam", "/steam"] },
    { id: "steam-safe", group: "steam", q: "Is it safe to sign in with Steam here?", match: /(safe|scam|legit|trust|secure|steal|hack|phish).{0,40}|steam password/,
        a: "Yes. You type your password on Steam's own page, never here. All we get back is your public Steam ID, the same number anyone can see on your profile. We can't trade, buy or change anything on your account.\n\nTo be sure on any site: check that the address bar says steamcommunity.com before you sign in." },
    { id: "library-worth", group: "steam", q: "How do I see what my library is worth?", match: /(what|how much).{0,25}(library|account|collection|games?).{0,15}worth|library value|account value/,
        a: "Link Steam, then open the Library page or run `/me library view`. You get the full price, what it would cost today and the cheapest price across stores. Add what you paid and it shows what you saved too.", link: ["Open my library", "/library"] },
    { id: "verified-role", group: "steam", q: "How do I get the Steam Verified role?", match: /verif/,
        a: "Run `/me steam verify` in the server, sign in on Steam's page, then run it once more. The role lands right away.\n\nNo role? The server's manager has to set one up with `/manage community verifyrole`, and the bot's own role has to sit above it in the role list." },
    // ---- prices ----
    { id: "wrong-price", group: "prices", q: "The price here is different from the store", match: /(price|cost|discount).{0,30}(wrong|different|incorrect|outdated|old|not (right|match)|n't (right|match))|wrong price/,
        a: "Check your region first: prices follow the region you picked, not where you are. Change it on the Alerts page or with `/alerts region`.\n\nIf the region is right, the sale probably just changed. Prices are kept for up to 30 minutes. The price in the store is always the one that counts.", link: ["Change my region", "/alerts"] },
    { id: "wrong-game", group: "prices", q: "It found the wrong game", match: /wrong game|different game|(match|found).{0,15}wrong|not the (right )?game/,
        a: "Paste the game's Steam store link instead of its name. That's always an exact match. If one title keeps going wrong, `/games fixmatch` teaches the bot the right one for good." },
    { id: "keyshop", group: "prices", q: "What is the Key shop, and who do I buy from?", when: "keyshop", match: /key ?shop|key4games|partner store|(buy|bought|purchase).{0,20}\bkeys?\b/,
        a: "It searches partner stores for game keys and shows the price in your region. You buy from the store itself, on its own site, so your order, payment and refund are with them.\n\nIf a key from a store doesn't work, write to that store's support with your order number. We may earn a small commission when you buy. Your price stays the same.", link: ["Open the Key shop", "/keyshop"] },
    { id: "free-games", group: "prices", q: "How do I get told about free games?", match: /free (games?|stuff)|freebies/,
        a: "Turn on free game alerts with `/alerts freegames` or on the Alerts page. You get a message when something new is free on Epic, Steam, GOG and more, with the date it ends. The Free games page lists what you can claim right now.", link: ["See free games", "/free"] },
    // ---- giveaways ----
    { id: "bad-key", group: "giveaways", top: true, q: "I won a key and it doesn't work", match: /(key|code|prize).{0,40}(not work|n't work|invalid|used|already|redeemed|broken|bad|wrong|region)|(invalid|broken|used|bad|dead) (key|code)/,
        a: "Press the button that says it didn't work, on the message with your key. That tells the host and opens a ticket for you, and the host can send a new key.\n\nBefore that, check two things. \"Already owned\" means the game is on your account already. A region error means the key is locked to other countries. Please don't paste the key here: anyone who sees it can use it.", link: ["See my tickets", "/support"] },
    { id: "claim-prize", group: "giveaways", q: "I won a giveaway. How do I get my prize?", match: /(\bi )?won\b|claim.{0,20}(prize|key|win)|where.{0,15}(my )?(prize|key)/,
        a: "Press Claim prize on the winners message in the server. Keys show up right there and only you can see them. Gift cards, Nitro and other prizes come from the host.\n\nDon't wait too long: each giveaway has a claim time, 48 hours unless the host picked another one. After that a new winner is drawn." },
    { id: "cant-enter", group: "giveaways", q: "Why can't I enter a giveaway?", match: /(can ?n[o']?t|unable|won't let|not let|how).{0,25}(enter|join).{0,25}(giveaway|raffle)?|giveaway.{0,30}(enter|entry|requirement)/,
        a: "The host can set rules: how long you've been in the server, a role or level, a region, or having the game on your wishlist. Press the enter button and it tells you which one is missing. For a server's own giveaway you also have to be in that server.", link: ["See running giveaways", "/live-giveaways"] },
    { id: "host-not-answering", group: "giveaways", q: "The host never sent my prize", match: /host.{0,40}(not|n't|never|ignor|answer|reply|respon|sent)|never (got|received|sent).{0,20}(prize|key|gift)/,
        a: "Open a ticket and tell us the giveaway's number or name. We can see who hosted it and what happened to the prize, and we'll remind them.", link: ["Open a ticket", "/support"], human: true },
    // ---- server ----
    { id: "add-bot", group: "server", top: true, q: "How do I add the bot to my server and set it up?", match: /(add|invite|install|set ?up|get).{0,25}\b(bot|server)\b/,
        a: "Press Add to Discord on this site and pick your server. You need the Manage Server permission there.\n\nThen run `/manage setup` for a guided start. `/manage community setup preview:true` shows which channels and roles it would add before it touches anything.", link: ["Open my servers", "/servers"] },
    { id: "commands-missing", group: "server", q: "The commands don't show up when I type /", match: /(commands?|slash).{0,30}(missing|not (show|work|appear)|n't (show|work|appear)|gone)|bot.{0,20}(not (respond|reply|work|answer)|n't (respond|reply|work|answer)|offline|dead|down)/,
        a: "Restart Discord first (Ctrl+R on a computer). New commands often need that.\n\nStill missing? You or the bot may not be allowed to use commands in that channel, or a manager switched that area off with `/manage features`. Manager commands only show for people with Manage Server. The Status page says if the bot itself is down.", link: ["Check the status", "/status"] },
    { id: "alert-channel", group: "server", q: "How do I post free games and deals in a channel?", match: /(post|send|put).{0,30}(free games?|deals?|sales?|bundles?).{0,30}(channel|server)|alert ?channel/,
        a: "Run `/manage alertchannel set` and pick the channel. You can choose separately what goes in it: free games, big sales, bundles or a daily digest. The bot needs to see the channel, send messages and embed links there.", link: ["Open my servers", "/servers"] },
    { id: "music", group: "server", q: "How do I play music in voice?", match: /(play|queue).{0,20}(music|songs?|radio)|music (bot|not|does)/,
        a: "Join a voice channel and run `/play`. Live radio stations work right now. SoundCloud is paused for the moment. `/player` opens the big player on the web with the queue, search and visualizer. Many stations also tell me which song is on, so you see its name and cover instead of just the station." },
    { id: "crowd-games", group: "server", q: "How do the crowd games work?", match: /(crowd|voice|music|channel).{0,15}games?\b.{0,30}(work|start|play|how)|(how|start|play).{0,30}(crowd games?|name that tune|boss fight|pass the aux|music quiz|bingo)/,
        a: "Run `/together crowdgames`, or press Games under the now-playing post. A DJ or manager picks one: name that tune, a boss fight, a vote on what plays next, a station bracket, pass the aux, karaoke or bingo. Everyone plays by typing next to the game's post or pressing its buttons. If you stream, add the Crowd stage overlay from Overlay studio, and viewers can play from your Twitch chat too." },
    { id: "features-off", group: "server", q: "Can I switch off parts of the bot I don't use?", match: /(turn|switch) off.{0,30}(feature|music|moderation|level|xp|part)|disable.{0,20}(feature|music|level|xp|moderation)/,
        a: "Yes. `/manage features` switches whole areas off or on for your server: music, moderation, giveaways, levels and more. Their commands stop working for everyone there until you switch them back on." },
    // ---- streamify ----
    { id: "windows-warning", group: "streamify", top: true, q: "Windows or my Mac warns me when I open the app", match: /(windows|smart ?screen|defender|antivirus|virus|mac ?os|\bmac\b).{0,50}(warn|block|protect|flag|open|unsafe|detect|delete)|unknown publisher|(is|a) virus/,
        a: "That can happen with apps from small makers, because the app isn't signed with a paid certificate.\n\nOn Windows, press More info, then Run anyway. On a Mac, open System Settings, then Privacy & Security, and click Open Anyway. You only do it once. Only download it from this site: that way you know it's the real one." },
    { id: "sr-not-working", group: "streamify", q: "Song requests don't work", match: /(song ?requests?|\bsr\b|!sr).{0,40}(not|n't|broken|stopp|fail|nothing)|request.{0,20}(songs?|music).{0,20}(not|n't)/,
        a: "Check these in Streamify, in this order: Twitch shows as connected, the !sr command or reward is switched on under Song requests, and your player is linked.\n\nPlaying requests on Spotify needs Spotify Premium, that's Spotify's own rule. No Premium? Use YouTube Music or SoundCloud.", link: ["Song request help", "/streamify/help/song-requests"] },
    { id: "site-themes", group: "account", q: "Can I change how the website looks?", match: /(site|website|dashboard|page).{0,30}(theme|look|colou?rs?|dark|light)|(theme|dark mode|light mode).{0,30}(site|website|dashboard)/, a: "Yes. Open **Themes** under Account, or press the gear at the top. There are 17, and Classic has a light and a dark side. Five of them come with a supporter pass, and you can try those on before you decide. Your pick also shows on Game Junkies.", link: ["Themes", "/themes"] },
    { id: "themes", group: "streamify", q: "Can I change how Streamify looks?", match: /(chang|switch|pick|make|custom).{0,30}(theme|look|colou?rs?|skin)|(theme|skin)s?.{0,20}(app|streamify)|dark mode|light mode/, a: "Yes. Open **Themes** in the Windows app and click one. There are 17, and most give Home its own layout, like a set list on paper or a mixing desk. You can mix a theme's colors with another layout, or press **Make your own**. The overlays on your stream have their own looks, in Overlay studio.", link: ["Themes help", "/streamify/help/themes"] },
    { id: "chat-games", group: "streamify", q: "Can my Twitch chat play games on my stream?", match: /(chat|viewers?).{0,40}(play|game|race|boss|tower)|!race|!startrace|chat grand prix|starting soon|be right back|brb screen/, a: "Yes. Open Overlay studio and look for **Games your chat plays**: a kart race (`!race` to join, `!boost` to go), a raid boss, a block tower, a chip pile and a snow globe. Type your channel name and add the link to OBS. Under it are **Break room**, for starting soon and be right back screens, and **Chat box**. They work without the Streamify app.", link: ["Open Overlay studio", "/overlays?show=chatgames"] },
    { id: "overlay-stuck", group: "streamify", q: "My overlay in OBS is blank or stuck", match: /(overlay|obs|widget|visuali[sz]er).{0,40}(blank|stuck|frozen|freez|not|n't|black|empty|old|broken|lag)/,
        a: "In OBS, open the browser source's Properties and press \"Refresh cache of current page\". That fixes most of them, above all after an update.\n\nStill blank? Make sure Streamify is running, a song is playing and the link in OBS is the one the app shows now.", link: ["Overlay help", "/streamify/help/widget-and-obs"] },
    { id: "spotify-error", group: "streamify", q: "Spotify says INVALID CLIENT or invalid redirect URI", match: /invalid.{0,3}(client|redirect)|redirect ur[il]|client (id|secret)/,
        a: "For \"redirect URI\": open your app on Spotify's developer dashboard, edit its settings, add `http://127.0.0.1:4002/auth` exactly like that, and save.\n\nFor \"INVALID CLIENT\": the Client ID or Secret has a typo or a space in it. Copy both again into Settings, Spotify.", link: ["Spotify setup", "/streamify/help/spotify-setup"] },
    { id: "no-song", group: "streamify", q: "Streamify doesn't see my song", match: /(streamify|song|now playing|music).{0,30}(not (detect|show|see|updat|chang)|n't (detect|show|see|updat|chang)|no song)/,
        a: "Look at the player picked in the main window: it has to match the one you're using. If you're offline, Test Mode may need to be on, because the app can wait until you go live.\n\nStill nothing? Use Help, then Report a problem in the app. It sends us the details we need and the answer comes back there.", link: ["Troubleshooting", "/streamify/help/troubleshooting"] },
    // ---- booster ----
    { id: "booster-undo", group: "booster", q: "How do I undo what Lucado Booster changed?", match: /(undo|revert|restore|reset|remove).{0,30}(boost|chang|tweak)|boost.{0,40}(undo|revert|broke|slow|worse)/,
        a: "Every change is written down in the app and one click puts it back. Boosts for a game also undo themselves when the game closes. Driver installs make a Windows restore point first, so you can go back to that too.", link: ["About Lucado Booster", "/booster"] },
    { id: "booster-fps", group: "booster", q: "Will Lucado Booster really give me more FPS?", match: /(booster|boost).{0,30}(fps|work|worth|real|help)|more fps/,
        a: "It depends on your PC. It removes what causes stutter: busy background apps, power saving, or the wrong graphics card being used. A PC that's already clean won't gain much. The built-in benchmark shows your own before and after, so you don't have to guess.", link: ["About Lucado Booster", "/booster"] },
    { id: "booster-rooms", group: "booster", q: "Where did everything go in the new Lucado Booster?", match: /(where|find|moved|missing|gone).{0,40}(booster|dashboard|tweak|overlay|benchmark)|booster.{0,30}(new look|layout|menu)/, a: "It's all still there, in four rooms along the top. **Garage** has the Pit board, your games, autopilot and the undo list. **Race day** has the overlay, sessions and play time. **Workshop** has tweaks, startup apps, processes, drivers and storage. **Test track** has the benchmark, gear test, network, crash doctor and system info. Settings, Game Junkies and Help are the icons in the corner, and Ctrl+K finds anything.", link: ["About Lucado Booster", "/booster"] },
    { id: "booster-gamecard", group: "booster", q: "How do I show my game and FPS on stream?", match: /game ?card|(show|display|put).{0,30}(fps|specs|game).{0,30}(stream|obs|overlay)|!specs|!game/, a: "In Lucado Booster, open the Game Junkies page, sign in and press **Get my game card**. Copy the link and add it to OBS as a browser source, 800 by 220. The same page has a switch that answers !specs and !game in your Twitch chat.", link: ["About Lucado Booster", "/booster"] },
    // ---- account ----
    { id: "game-junkies", group: "account", q: "What's Game Junkies?", match: /game ?junkies|top 8|wall comment/, a: "It's our social network for gamers, at **/junkies**. It uses the same account as this site. Sign in through Steam and your shelves, trophies and playtime fill themselves in, then post, follow people and decorate your page. To keep your games private there, open your menu, press Name and privacy and turn off showing your games." },
    { id: "stat-stick", group: "account", q: "How does Stat Stick work?", match: /stat ?stick|(arcade|game).{0,25}(monster|boss|stronger)/, a: "It's in the Arcade. Walk up to a monster and your hero swings by itself. Each kind gives you one stat for good: the picture over its head shows which. Roll with Space, use your slam with E when it's full, and beat the boss at the far end to open the next land. Wear and upgrade what you find in your bag (B). Your progress is saved, and up to eight people can play in one world." },
    { id: "stick-holiday", group: "account", q: "What's the holiday event in Stat Stick?", match: /santa|christmas|holiday|carol|present/, a: "From December 20 to January 2, monsters sometimes drop a present with shards in it, and your daily chest has two finds, one of them epic or better. Everyone who plays in that time gets a Santa hat. Take it off or put it back on at the bottom of your bag (B). It covers your helmet, but the helmet still counts." },
    { id: "gj-year", group: "account", q: "Where's my year in games?", match: /(my|your) year|year in games|20\d\d in games|wrapped|year.{0,12}(recap|review)/, a: "Open **Your year in games** on Game Junkies. It uses your Steam hours from the day you linked Steam, plus your trophies, Streamify plays and Arcade games. Press the right side to go on and the left side to go back. The last slide is a poster you can post or save. Only you can see it until you share it.", link: ["See your year", "/junkies/year"] },
    { id: "gj-tonight", group: "account", q: "What should my friends and I play tonight?", match: /what.{0,20}(should|can|are) (i|we|my friends).{0,15}play|pick (a|us a) game|tonight/, a: "Open **What are we playing?** on Game Junkies. Pick the people who are around, how long you've got and what you're in the mood for. It lands on a game you all own and tells you why, and one button asks everyone. People need to show their games on their page to be picked.", link: ["Pick a game", "/junkies/tonight"] },
    { id: "gj-cups", group: "account", q: "How do I run or join a tournament?", match: /tournament|bracket|\bcups?\b|compet(e|ition)/, a: "On Game Junkies, open **Cups**. Press I'm in to join one, or Start a cup to run your own for up to 32 players or teams. The bracket draws itself at the start time and empty spots become free passes. After a match, one side puts in the score and the other agrees. If they don't answer within 20 minutes, it counts.", link: ["See the cups", "/junkies/cups"] },
    { id: "gj-recap", group: "account", q: "How do I post my session or music recap on Game Junkies?", match: /(post|share).{0,30}(session|recap|poster)/, a: "In Lucado Booster, open Sessions and press **Post to Game Junkies** on the one you want. In Streamify, open your recap or a stream poster and press the same button. You need to be signed in to the app, and to have picked a name on Game Junkies." },
    { id: "squad-voice", group: "account", q: "How do I talk to my squad on Game Junkies?", match: /squad|voice.{0,25}(squad|junkies)|(find|play).{0,20}(people|teammates|friends to play)/, a: "Open your squad on Game Junkies and press **Open voice**. You get a private voice channel in our Discord server, and only your squad can join it. You can open it from half an hour before the squad starts, and it disappears once everyone has left. You need to be signed in with Discord for this.", link: ["See the squads", "/junkies/squads"] },
    { id: "phone-app", group: "account", top: true, q: "Is there a phone app, and how do I install it?", match: /(android|phone|mobile|iphone|ios).{0,25}\bapp\b|\bapk\b|unknown (apps?|sources?)|auto ?blocker|(install|download).{0,20}(the )?(android|phone|mobile)/,
        a: "Yes, for Android. Download it on your phone, open the file, press Settings, turn on Allow from this source, then go back and press Install. On a Samsung phone, turn off Auto Blocker first, under Settings, Security and privacy. Game Junkies has its own app too, at **/junkies/app**, and it installs the same way. There's no iPhone app right now, but the site works there too.", link: ["Get the Android app", "/android"] },
    { id: "cost", group: "account", top: true, q: "Is it really free? What does the supporter pass do?", match: /(is|are).{0,25}\bfree\b\??$|(cost|price|pay|subscription|premium|supporter|donat|tip\b)/,
        a: `Yes, the bot, the site and both apps are free. The supporter pass is optional and paid once, it doesn't renew by itself: ${PLANS.map(p => `${usd(p.cents)} for ${p.name}`).join(", ")}. It adds things like a profile badge, extra themes and overlay looks, unlimited short links and more XP.`, link: ["See the pass", "/tip"] },
    { id: "refund", group: "account", q: "Can I get a refund, or my pass didn't show up", match: /refund|charged|(paid|bought|purchased).{0,40}(not|n't|nothing|never|missing)|pass.{0,25}(missing|not|n't)/,
        a: "Open a ticket and say which day you paid. A person looks at every payment question. Please don't send card details, we never need them.\n\nBought a game rather than a pass? That's between you and the store you bought it from.", link: ["Open a ticket", "/support"], human: true },
    { id: "delete-data", group: "account", q: "What do you know about me, and how do I delete it?", match: /(delete|remove|erase|wipe|export|download).{0,30}(data|account|info|everything)|gdpr|privacy|what.{0,20}(data|store|know about me)/,
        a: "The My data page shows it all. You can download a copy or delete everything there, or use `/me mydata export` and `/me mydata delete`. Deleting is final and takes your wishlist, library and settings with it.", link: ["Open My data", "/mydata"] },
    { id: "region-currency", group: "account", q: "How do I change my region, currency or language?", match: /(change|set|switch|wrong|different).{0,25}(region|currency|country|language)|(region|currency|language).{0,25}(change|wrong|set|switch)/,
        a: "Region and stores: the Alerts page or `/alerts region`. Currency for totals: `/me currency`. The bot's language: `/alerts language`. The site's own language picker is in the top bar.", link: ["Open settings", "/alerts"] },
    { id: "join-team", group: "account", q: "Can I join the team or help out?", match: /(join|become|apply|be).{0,20}(staff|team|mod|moderator|helper)|staff app|hiring/,
        a: "When applications are open, the Join the team page has one question for you: thumbs up or thumbs down. A thumbs up opens a ticket where we talk.", link: ["Join the team", "/apply"] }
];

const plain = s => String(s ?? "").toLowerCase().replace(/[‘’`´]/g, "'").replace(/\b(does|do|did|is|are|was|ca|wo|could|would|has|have)nt\b/g, "$1n't").replace(/\s+/g, " ").trim();
const STOP = new Set("the and for you your with that this have has how can what why does did not are was from get got when where will would about there they just like into out its it's i'm my me is in on to of do a an i it be or if so we please help hey hello need want".split(" "));
const words = s => new Set(plain(s).split(/[^\p{L}\p{N}']+/u).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/(ing|ed|es|s)$/, "")));

let own = [];
/** Answers from the admin panel. They come on top of the built-in ones, and one with the same id takes its place. */
export const setOwnFaq = list => { own = list; };
export const faqById = id => faqList().find(f => f.id === id) ?? null;
/** The entries to show right now. `on` answers whether an optional part of the site is switched on. */
export function faqList(on = () => true) {
    const mine = new Map(own.map(o => [o.id, o]));
    return [...FAQ.map(f => { const o = mine.get(f.id); mine.delete(f.id); return o ? o.hidden ? null : { ...f, ...o, link: o.link ?? undefined } : f; }), ...[...mine.values()].filter(o => !o.hidden)].filter(f => f && (!f.when || on(f.when)));
}
/** How much of a message an entry's own words or phrases cover, for the ones without a pattern. */
function phrase(f, t, mine) {
    if (f.words?.some(x => t.includes(x))) return 30;
    const asks = words(f.q); let n = 0; for (const w of asks) if (mine.has(w)) n++; return asks.size > 1 && n / asks.size >= 0.6 ? 24 : 0;
}

/**
 * The entry a message is asking about, or null. An exact question (someone tapped it) always counts. Otherwise the pattern has to fit and the
 * message has to share words with the entry, because a wrong canned answer is worse than none. Long messages are left to the AI or a person.
 */
export function matchFaq(text, list = faqList()) {
    const t = plain(text); if (t.length < 5) return null;
    const same = list.find(f => plain(f.q) === t); if (same) return same;
    if (t.length > 220) return null;
    const mine = words(t); let best = null, score = 0, second = 0;
    for (const f of list) {
        const long = Math.max(f.match?.exec(t)?.[0].length ?? 0, f.match && !f.words?.length ? 0 : phrase(f, t, mine)); if (!long) continue;
        const known = words(f.q + " " + f.a); let shared = 0; for (const w of mine) if (known.has(w)) shared++;
        const s = shared / Math.max(2, mine.size) + Math.min(long, 40) / 80;
        if (s > score) { second = score; score = s; best = f; } else if (s > second) second = s;
    }
    return best && score >= 0.45 && score - second >= 0.06 ? best : null;
}

/** The four questions to offer first, picked for the page someone is on. */
export function faqTop(page, list = faqList()) {
    const p = plain(page), group = p.includes("streamify") ? "streamify" : p.includes("booster") ? "booster" : p.includes("command") ? "server" : null;
    const near = group ? list.filter(f => f.group === group) : [], rest = list.filter(f => f.top && f.group !== group);
    return [...near, ...rest].slice(0, 4).map(f => f.q);
}

/** The entries closest to what someone wrote, so the AI gets a short list. All of them when nothing stands out, as in another language. */
export function faqNear(text, list, n = 9) {
    const mine = words(text), by = list.map(f => { const q = words(f.q), a = words(f.a); let s = f.match?.test(plain(text)) || f.words?.some(x => plain(text).includes(x)) ? 3 : 0; for (const w of mine) s += q.has(w) ? 2 : a.has(w) ? 1 : 0; return [f, s]; }).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    return by.length < 2 ? list : by.slice(0, n).map(x => x[0]);
}

/** The list as plain text for the AI helper. */
export const faqText = (list, base = "") => list.map(f => `Q: ${f.q}\nA: ${f.a.replace(/\n+/g, " ")}${f.link ? ` (${f.link[0]}: ${base}${f.link[1]})` : ""}`).join("\n\n");
