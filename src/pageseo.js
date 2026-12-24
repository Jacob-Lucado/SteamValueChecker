// The dashboard's own public pages (/support, /help, /about and so on) are all one app, so without this they'd all show the home page's title and
// preview in search and in link cards. Each one gets its own title, description, preview picture and short answers here.
// The pictures are public/page-<slug>.jpg.
import { faqList } from "./faq.js";
export const PAGE_SEO = {
    faq: { title: "FAQ: fixes for real problems with Steam Value Checker", desc: "Why didn't I get an alert? Why is my Steam library empty? What if a giveaway key doesn't work? Straight answers for the bot, Streamify and Lucado Booster.", alt: "Steam Value Checker FAQ", get faq() { return faqList(() => false).map(f => [f.q, f.a.replace(/`/g, "").replace(/\n+/g, " ")]); } },
    apply: { noindex: true, title: "Join the team: help run Steam Value Checker", desc: "Steam Value Checker is looking for a few people to help out. One question, thumbs up or thumbs down.", alt: "Join the Steam Value Checker team" },
    owner: {
        title: "Jacob Lucado: the maker of Steam Value Checker and Streamify",
        desc: "Meet Jacob Lucado, the one-man crew behind Steam Value Checker, Streamify, Lucado Booster, Lucado Hotel, Creator Studio and FanaticalGrabber. See the projects, say hi or chip in.",
        alt: "Jacob Lucado, maker of Steam Value Checker, Streamify and Lucado Booster",
        html: `<h2>Projects by Jacob Lucado</h2><ul><li><a href="/">Steam Value Checker</a>: a Discord bot and site that prices your Steam library and sends sale alerts</li>
<li><a href="/streamify">Streamify</a>: song requests and now playing overlays for Twitch streamers</li><li><a href="/booster">Lucado Booster</a>: a free game booster for Windows and Mac</li>
<li><a href="/android">The Android app</a>: your wishlist, library and alerts on your phone</li>
<li><a href="https://retro.steamvaluechecker.com/">Lucado Hotel</a>: a pixel hotel in your browser</li><li><a href="/creator-studio">Creator Studio</a>: server art, posts and animations</li><li><a href="/grabber">FanaticalGrabber</a>: exports your Fanatical keys</li></ul>
<p>Everything is free. You can <a href="/tip">chip in</a> or <a href="https://x.com/twit_user69">follow Jacob on X</a>.</p>`,
        ld: [{ "@context": "https://schema.org", "@type": "Person", name: "Jacob Lucado", url: "https://steamvaluechecker.com/owner", image: "https://steamvaluechecker.com/creator.png", jobTitle: "Developer", sameAs: ["https://x.com/twit_user69", "https://www.twitch.tv/jacoblucado"] }]
    },
    android: {
        title: "Steam Value Checker for Android: wishlist alerts and game prices on your phone",
        desc: "Download the free Android app (APK). Steam wishlist price alerts, price history, free games, a key shop, what your library is worth, and a home screen widget. With simple steps to install it.",
        alt: "Steam Value Checker for Android",
        html: `<h2>Steam wishlist alerts and game prices on Android</h2><p>The Steam Value Checker app is free and uses the same account as the site. It isn't on the Play Store, so you download the APK here.</p>
<ul><li>Your wishlist with today's prices, the lowest price ever and an alert for each game</li><li>Price history charts with advice on whether to buy or wait</li><li>Free games, game codes, bundles, giveaways and a key shop</li>
<li>What your Steam library is worth, what you've spent and what to play next</li><li>Notifications and a home screen widget</li></ul>
<h2>How to install the APK</h2><ol><li>Download the file on your phone</li><li>Open it from your notifications or the Files app</li><li>Press Settings and turn on Allow from this source</li><li>Go back and press Install</li><li>Open the app and sign in with Steam or Discord</li></ol>
<p>On a Samsung Galaxy phone, turn off Auto Blocker first: Settings, Security and privacy, Auto Blocker.</p>
<p><a href="/android/download">Download the Android app</a></p>`,
        ld: [{ "@context": "https://schema.org", "@type": "MobileApplication", name: "Steam Value Checker", applicationCategory: "UtilitiesApplication", operatingSystem: "Android 8.0 or newer",
            description: "Steam wishlist price alerts, price history, free games and your library's value on Android.", url: "https://steamvaluechecker.com/android", image: "https://steamvaluechecker.com/page-android.jpg", downloadUrl: "https://steamvaluechecker.com/android/download",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, author: { "@type": "Person", name: "Jacob Lucado" } }],
        faq: [
            ["Is the Android app free?", "Yes. It uses the same free account as the site and the Discord bot."],
            ["Why isn't it on the Play Store?", "It comes straight from this site for now, so your phone asks you to allow it the first time you install it."],
            ["How do I allow apps from outside the Play Store?", "Open the downloaded file, press Settings, turn on Allow from this source, go back and press Install. On Samsung phones, turn off Auto Blocker first."],
            ["Is it safe to install?", "It only asks for internet access and notifications. You sign in through your browser, so the app never sees your password. Only download it from steamvaluechecker.com."]
        ]
    },
    booster: {
        title: "Lucado Booster: a free game booster for Windows with a pit crew",
        desc: "Start a game and it's boosted, close it and your PC goes back to normal. FPS overlay, per-game profiles, 50 undoable Windows tweaks, session reports, benchmarks, a speed test and driver updates. Free for Windows 10 and 11.",
        alt: "Lucado Booster: a free game booster for Windows",
        // what search engines and link previews read without running the page
        html: `<h2>A free game booster for Windows 10 and 11</h2><p>Lucado Booster boosts your games the moment they open and puts your PC back to normal when they close. It runs in the tray, starts with Windows and updates itself.</p>
<ul><li>Automatic game boost for Steam, Epic Games, GOG, Xbox, Riot and Ubisoft games: top power plan, high CPU priority, performance cores, the high performance GPU and a 0.5 ms timer</li>
<li>Background apps eased while you play, with OBS, Discord and Streamify left alone</li>
<li>FPS overlay with 1% lows, a frame time graph, CPU and GPU load, GPU temperature and ping, plus a custom crosshair overlay</li>
<li>50 Windows gaming tweaks (Game Mode, mouse acceleration, power throttling, Game Bar captures) in one-click bundles, every one undoable</li>
<li>Per-game profiles, session reports with average FPS, 1% lows and CPU, GPU and RAM timelines, and CPU, memory and disk benchmarks to compare boosted and unboosted</li>
<li>A game card overlay for OBS with your game, FPS, GPU temperature and PC specs, and !specs and !game answers in Twitch chat</li>
<li>Network test for ping, jitter and packet loss, the fastest DNS, and an internet speed test</li>
<li>Graphics, audio, network and controller driver updates with a restore point first</li>
<li>Temp file and shader cache cleanup, duplicate finder and startup app manager</li></ul>
<p>There's a Mac version too (macOS 12 or newer) with a live monitor, an app closer, cleanup, network tests and one-click fixes.</p>
<h2>Themes</h2><p>Sixteen themes change the colors, letters and Pit board: a night race, a forest rally, a timing screen, a snow day and more. You can also make your own or take the accent color from the game you're in.</p>
<p><a href="/booster/download">Download Lucado Booster for Windows</a> · <a href="/booster/download/mac">Download for Mac</a></p>`,
        ld: [{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Lucado Booster", applicationCategory: "UtilitiesApplication", operatingSystem: "Windows 10, Windows 11, macOS 12+",
            description: "A game booster for Windows that boosts games as they open and undoes everything when they close.",
            url: "https://steamvaluechecker.com/booster", image: "https://steamvaluechecker.com/page-booster.jpg", downloadUrl: "https://steamvaluechecker.com/booster/download",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, author: { "@type": "Person", name: "Jacob Lucado" } }],
        faq: [
            ["What is Lucado Booster?", "A free app (Windows, with a lighter Mac version) that boosts your games while they're open and puts your PC back to normal when they close. It runs in the tray and needs no setup."],
            ["Does it actually raise FPS?", "It removes the things that cause stutter and dips: background apps, power saving, slow timers and the wrong GPU. The built-in benchmark lets you test before and after on your own PC."],
            ["Is it safe?", "Every change it makes is written down and can be undone in one click, and driver installs make a restore point first."],
            ["Which games does it find?", "Steam, Epic, GOG, Xbox, Riot and Ubisoft games, plus anything you add yourself."],
            ["Is Lucado Booster free?", "Yes, it's free to download and use, and it updates itself."]
        ]
    },
    streamify: {
        title: "Streamify: free song requests and now playing overlay for Twitch",
        desc: "Let your chat pick the music. Streamify shows what you're playing on stream, takes song requests with !sr or channel points, and adds synced lyrics, a real-time visualizer, your chat as dancing characters, a hype meter and end-of-stream credits. Spotify, YouTube Music or SoundCloud. Free for streamers.",
        alt: "Streamify: your chat picks the music. A now playing card and Twitch chat requesting songs",
        html: `<h2>Song requests and a now playing overlay for Twitch</h2><p>Streamify is a free app for streamers on Windows and Mac. It shows what you're playing on stream and lets your Twitch chat request songs with !sr, channel points or a request page, from Spotify, YouTube Music, SoundCloud or anything in Windows' media controls.</p>
<h2>Music overlays for OBS and Streamlabs</h2><ul><li>3D games Twitch chat plays on stream: a kart race, a raid boss, a block tower and more</li><li>Starting soon, be right back and ending screens with a countdown and chat</li><li>Now playing widget in 29 looks with a live music visualizer</li><li>A small box that says whether a song is from Spotify, YouTube Music or SoundCloud</li><li>Synced lyrics overlay in seven styles, including karaoke</li><li>Full-screen music visualizer with 92 scenes, 16 of them worlds from our own games, in time with the music you hear</li><li>Beat-reactive webcam frame</li><li>Your Twitch chat as dancing pixel characters, with emotes, raids and subs</li><li>Hype meter, song rating votes, song request alerts and an up next countdown</li><li>End-of-stream credits with every song you played</li><li>Crowd stage: name that tune, boss fights, pass the aux, song brackets, stream bingo, dedications and next song votes</li><li>30 theme packs and one-click Add to OBS</li></ul>
<h2>More for your stream</h2><ul><li><a href="/streamify/help/themes">Seventeen app themes</a>: a crowd that holds up song requests, a set list on paper, a mixing desk, a spinning record, or one you make yourself</li><li><a href="/streamify/help/radio">Live radio for streamers</a>: internet radio stations with the song and artist on your overlays, and song requests that fade it out and back in</li><li><a href="/streamify/help/soundboard">Soundboard</a> with search, shortcuts and chat sounds</li><li><a href="/streamify/help/counters">Death counter, win counter and countdown timers</a> for OBS</li><li><a href="/streamify/help/co-host">Voice control and a DJ that reads the room</a></li><li><a href="/streamify/help/crowd">Twitch chat games</a>: a music quiz, stream bingo, boss fights and walk-up music</li><li><a href="/streamify/help/lights">Lights that follow your music</a>, with WLED, Philips Hue and Govee</li><li><a href="/streamify/help/request-page">A song request page</a> with a QR code for your stream</li><li><a href="/streamify/help/karaoke">Karaoke for streamers</a> with lyrics on screen and a score</li><li><a href="/streamify/help/stream-plan">A stream plan</a> that switches music and OBS scenes together</li><li><a href="/streamify/help/queue-rules">Theme hours, dedications and fair turns</a> for song requests</li><li><a href="/streamify/help/recap">Your year in music</a> as a picture</li><li><a href="/streamify/help/actions">Actions</a> that react to chat, raids, rewards and OBS</li></ul>
<p><a href="/streamify/help/music-overlays">Every music overlay</a> · <a href="/streamify/help/getting-started">Getting started</a> · <a href="/streamify/help/song-requests">Song requests</a> · <a href="/streamify/help/">Streamify help</a></p>`,
        ld: [{ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Streamify", applicationCategory: "MultimediaApplication", operatingSystem: "Windows 10, Windows 11, macOS 12+",
            description: "Now playing overlays and Twitch song requests (!sr, channel points and a request page) for Spotify, YouTube Music and SoundCloud.",
            url: "https://steamvaluechecker.com/streamify", image: "https://steamvaluechecker.com/page-streamify.jpg", downloadUrl: "https://steamvaluechecker.com/streamify",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, author: { "@type": "Person", name: "Jacob Lucado" } }],
        faq: [
            ["What is Streamify?", "A free app for streamers, for Windows and Mac. It shows the song you're playing on stream and lets your Twitch chat request songs with !sr, channel points or a request page."],
            ["Which music players does it work with?", "Spotify, YouTube Music (through Pear Desktop) and SoundCloud. With SoundCloud it can play your own likes or playlists between requests."],
            ["Can viewers request from Spotify, YouTube Music and SoundCloud at the same time?", "Yes, with the Windows app. Whichever player you use, songs from the other places play in between and your music carries on after. They share one queue."],
            ["Can my lights follow the music on stream?", "Yes, in the Windows app. WLED strips, Philips Hue and Govee lights with LAN Control take on the colors of the album cover, and WLED and Govee can pulse with the beat."],
            ["Can I limit song requests to a genre or decade?", "Yes, with theme hours in the Windows app. Pick a decade, a genre or an artist, and only songs that fit can be requested, from Spotify, YouTube Music or SoundCloud."],
            ["Can viewers request SoundCloud songs by name?", "Yes, in the Windows app. Streamify looks for the name in your own SoundCloud likes, favorites and history, then on Spotify or YouTube Music when one of those is on. A SoundCloud link always works."],
            ["Can viewers request songs with an Apple Music link?", "Yes, in the Windows app. Streamify reads the song's name from Apple Music, Deezer, TIDAL, Shazam and Bandcamp links and plays the same song on your Spotify or YouTube Music."],
            ["Can viewers show YouTube videos on my stream?", "Yes, with video requests in the Windows app. Viewers type !video and a link, you approve it, and the Video screen overlay plays it in OBS."],
            ["Does it work with OBS?", "Yes. The overlays are browser sources, so they work in OBS, Streamlabs, XSplit, Meld, vMix, TikTok LIVE Studio and other streaming apps."],
            ["Can I control what gets requested?", "Yes. You can block artists, songs or users, skip explicit songs, cap song length and set how many requests each viewer gets."],
            ["Can it show lyrics on stream?", "Yes. The lyrics overlay shows the words to whatever's playing, in time with the song, in seven styles."],
            ["What else can I put on stream?", "A full-screen visualizer, a camera frame that pulses to the music, your Twitch chat as little dancing characters, a hype meter, song votes, request alerts, an up next countdown and end-of-stream credits, plus 30 theme packs that style them all to match."],
            ["Is Streamify free?", "Yes, it's free to download and use. A supporter pass adds a few extra overlay looks."]
        ]
    },
    support: {
        title: "Support and help | Steam Value Checker",
        desc: "Get help with the Steam Value Checker Discord bot: open a support ticket, report a bug or suggest a feature. A real person replies, and it's free.",
        alt: "Steam Value Checker support: get help, report a bug or suggest a feature",
        tickets: true,
        faq: [
            ["How do I get help with Steam Value Checker?", "Sign in on steamvaluechecker.com, open Support and start a ticket. A real person reads it and replies there and by Discord message."],
            ["How do I report a bug?", "Open a ticket from the Support page and say what you did and what happened. Screenshots help."],
            ["Can I suggest a feature?", "Yes. Send it as a ticket and you'll get a message when its status changes."],
            ["Is support free?", "Yes. The bot and its support are free for everyone."]
        ]
    },
    help: {
        title: "Help and commands: how to use the Steam Value Checker bot",
        desc: "How to use Steam Value Checker in Discord: check game prices, set wishlist sale alerts, get free game alerts, see your library value and share a profile card. Answers to common questions.",
        alt: "Steam Value Checker help: how to use the Discord bot",
        faq: [
            ["How do I add Steam Value Checker to Discord?", "Use the Add to Discord button on steamvaluechecker.com, pick your server and approve. It works in a server and in your own DMs."],
            ["How do I check what my Steam library is worth?", "Sign in with Steam on the site or use the library command in Discord. Your game details need to be public for it to load."],
            ["How do I get sale alerts for my wishlist?", "Bring in your public Steam wishlist or type game names, pick an alert type, and the bot messages you when a game hits your price."],
            ["Where can I ask a question?", "Open a ticket on the Support page or join the community server from the Help page."]
        ]
    },
    about: {
        title: "About Steam Value Checker: a free Discord bot for game deals",
        desc: "Steam Value Checker is a free Discord bot and dashboard that prices your Steam library, sends wishlist sale and free game alerts and builds a shareable profile card. Made by one developer.",
        alt: "About Steam Value Checker, a free Discord bot for game deals",
        faq: [
            ["What is Steam Value Checker?", "A free Discord bot and web dashboard that prices your game library, alerts you to sales, free games and bundles, and makes a shareable profile card."],
            ["Who makes it?", "It's built and run by Jacob Lucado, with help and ideas from the community."],
            ["Does it cost anything?", "No. Everything core is free. Supporters can chip in to keep it running."]
        ]
    },
    status: {
        title: "Status: is Steam Value Checker online?",
        desc: "Live status for the Steam Value Checker Discord bot and dashboard: whether it's online, how the checks for free games, bundles and prices are doing, and recent incidents.",
        alt: "Steam Value Checker status page",
        faq: [
            ["Is the bot down?", "This page shows whether the bot and its background checks are running right now."],
            ["What if something is broken?", "Open a ticket on the Support page and say what you saw."]
        ]
    },
    tip: {
        title: "Support Steam Value Checker: tip jar and other ways to help",
        desc: "Steam Value Checker is free. If it saves you money, you can chip in to cover hosting and development, or help for free by voting, adding it to a server and telling friends.",
        alt: "Support Steam Value Checker with a tip or a vote",
        faq: [
            ["Is the bot free?", "Yes. Tips and supporter perks keep it running, but the core features cost nothing."],
            ["How can I help without paying?", "Vote for the bot on Top.gg, add it to a server and tell friends who buy too many bundles."]
        ]
    },
    fortnite: {
        title: "Fortnite item shop today: current skins, prices and creator code | Steam Value Checker",
        desc: "Today's Fortnite item shop with prices and when each item leaves, plus Fortnite news, the map and player stats. Support the creator with code LUCADO when you buy.",
        alt: "Fortnite item shop today on Steam Value Checker, with creator code LUCADO",
        faq: [
            ["What is in the Fortnite item shop today?", "The page lists everything in the shop right now with its V-Bucks price and when it leaves. The shop refreshes every day at 8 PM Eastern."],
            ["What is a Fortnite creator code?", "A Support-A-Creator code. Enter it in the item shop before you buy and a small share goes to that creator at no extra cost to you."],
            ["What creator code should I use here?", "Use LUCADO in the Fortnite item shop. Every buy link on this page adds it for you."],
            ["Does it cost more to use a creator code?", "No. The price is the same with or without a code."]
        ]
    },
    feed: {
        title: "Live game deals feed: free games, bundles and sales | Steam Value Checker",
        desc: "What's on right now: free games from Epic, Steam, GOG and Prime, new bundles from Humble, Fanatical, IndieGala and Steam, and the biggest sales, updated as they appear.",
        alt: "Steam Value Checker live feed of free games, bundles and sales",
        faq: [
            ["Where do the deals come from?", "Free games and sales come from IsThereAnyDeal and the stores themselves. Bundles are read from Humble, Fanatical, IndieGala and Steam."],
            ["Can I get these in Discord?", "Yes. Add the bot to a server and turn on the free game and bundle posts."]
        ]
    },
    discover: {
        title: "Discover Discord servers that use Steam Value Checker",
        desc: "Find gaming Discord servers that use the Steam Value Checker bot, with free game posts, deal alerts, giveaways and a community of players.",
        alt: "Discover Discord servers that use Steam Value Checker",
        faq: [["How do I list my server?", "Add the bot, run the community setup and turn on your public listing from the dashboard."]]
    },
    "find-players": {
        title: "Find players: Discord looking-for-group across gaming servers",
        desc: "Open looking-for-group posts from gaming Discord servers that use Steam Value Checker. Find a squad for tonight, join with one click and get a message when it starts.",
        alt: "Find players: looking-for-group posts shared across Discord servers",
        faq: [
            ["How do I find people to play with?", "Pick a group on this page and press Join. You'll get a Discord message when it starts."],
            ["How do I post my own group?", "In a server with Steam Value Checker, use /together lfg post with network turned on. It shows up here and in every server in the network."],
            ["How does a server join the network?", "A manager picks a channel with /together lfg network, or on the Looking for group page."]
        ]
    },
    partners: {
        title: "Steam Value Checker partners",
        desc: "Discord communities, creators and tools that team up with Steam Value Checker. Run a server or make content? Come talk to us about partnering.",
        alt: "Steam Value Checker partners",
        faq: [["How do I become a partner?", "Press Become a partner and come say hi in the support server. Tell us about your community or channel."]]
    },
    "creator-studio": {
        title: "Creator Studio: make Discord server icons, emojis, stickers, banners and thumbnails",
        desc: "A free design studio for gamers, streamers and Discord servers. Steam game art, templates that fill in live prices, sizes for Discord, Twitch, YouTube and X, then set it as your server icon, emoji or sticker in one click.",
        alt: "Creator Studio: design Discord server icons, emojis, stickers and stream screens",
        faq: [
            ["Is it free?", "Yes. Anyone can design and download. Sign in to save designs to your account and to use them in your servers."],
            ["Can it change my server icon or add emojis for me?", "Yes. Press Use it, pick a server where you have Manage Server, and the bot sets the icon, banner or invite background, or adds the emoji or sticker."],
            ["Where does the game art come from?", "Straight from Steam: store pictures, library art with see-through logos, and screenshots for any game you search."]
        ]
    },
    "can-i-run": {
        title: "Can I run it? Check a game's PC requirements against your PC",
        desc: "Put any Steam game's minimum and recommended system requirements next to your graphics card, processor and memory, part by part, with a clear verdict.",
        alt: "Can I run it: Steam system requirements compared with your PC",
        faq: [
            ["How does it know my graphics card?", "Press Detect and your browser tells the page which graphics card it's using. Or type it in. Your processor and memory you pick yourself."],
            ["How accurate is it?", "It's a quick estimate from rough benchmark scores. Laptop versions, drivers and settings can make a difference, so treat a close call as a maybe."],
            ["Can I check from Discord?", "Yes: /games canirun game: compares with the PC you saved, or add cpu:, gpu: and ram: to check and save at once."]
        ]
    },
    guides: {
        title: "Game guides by players: tips, builds and walkthroughs",
        desc: "Player-written game guides: beginner tips, builds, 100% routes and the stuff nobody tells you. Upvote what helps; the best writers earn their rank.",
        alt: "Game guides by players on Steam Value Checker",
        faq: [
            ["Who writes the guides?", "Players. Anyone can sign in with Discord and write one for any game."],
            ["How are guides ranked?", "By upvotes from other players. Upvotes also add up to the writer's rank: Helpful, Trusted writer, then Legend."],
            ["Can I find guides in Discord?", "Yes: /games guides game: shows the top guides for a game with links."]
        ]
    },
    commands: {
        title: "Steam Value Checker commands: every slash command",
        desc: "Every slash command the Steam Value Checker Discord bot has, searchable, with a copy button on each: wishlist alerts, deals, giveaways, LFG, tournaments, music and server tools.",
        alt: "Steam Value Checker commands: search every slash command and copy it in one click",
        faq: [
            ["How do I use a command?", "Copy it here, paste it in any channel where the bot is, and Discord shows the options to fill in. Most commands also work in DMs with the bot."],
            ["Is there a way without typing?", "Yes. Most menus have a menu command, like /server menu, that opens a panel where you pick a command and fill it in."],
            ["Why can't I see some commands?", "Commands marked Managers only show up for people who can manage the server."]
        ]
    },
    "live-giveaways": {
        title: "Live Discord giveaways: free Steam keys and Nitro",
        desc: "Every giveaway running right now in gaming Discord servers that use Steam Value Checker: free Steam keys, Discord Nitro and gift cards. Sign in with Discord and enter in one click.",
        alt: "Live giveaways: free Steam keys, Nitro and gift cards from Discord servers",
        faq: [
            ["How do I enter a giveaway here?", "Sign in with Discord, pick a giveaway and press the enter button. It runs the same rules as the button in the server, and you can leave again any time before it ends."],
            ["Do I need to be in the server?", "For a server giveaway, yes. Join the server from the card first. Network-wide giveaways are open to everyone."],
            ["What can I win?", "Steam game keys, Discord Nitro, gift cards and sometimes cash or other prizes, depending on what each server is giving away."],
            ["Which servers show up?", "Servers that list themselves in the community directory, plus giveaways that run across every server."]
        ]
    },
    communities: {
        title: "Gaming communities on Steam Value Checker",
        desc: "Browse gaming communities that run on Steam Value Checker: servers with free game posts, giveaways, game nights and shared wishlists.",
        alt: "Gaming communities on Steam Value Checker",
        faq: [["What is a community?", "A Discord server that has set up Steam Value Checker for free game posts, giveaways, game nights and shared wishlists."]]
    }
};
