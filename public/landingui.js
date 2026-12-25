// A piece of the dashboard, split out of app.js.
// app.js hands over its helpers (ctx) and calls LandingUI.view(ctx).
(function (root) {
  "use strict";
  function view(shared) {
    const { LOC, api, app, ext, fanaticalCard, h, newsBanner, setupCard, state, steamLoginBtn } = shared;
    const failed = new URLSearchParams(LOC.search).get("error");
    const ab = state.about;
    const n = v => (v === null || v === undefined ? null : Number(v).toLocaleString());
    const invite = state.cfg && state.cfg.inviteUrl;
    // One main button and one quiet one. The other ways in sit in a line of small links under them.
    const cta = (extra = "") => h("div", { class: "lp-cta " + extra },
      invite && ext(invite, "Add to Discord", "btn green big"),
      state.me ? h("a", { class: "btn gray big", href: "#/home", text: "Open the dashboard" }) : steamLoginBtn("Sign in through Steam", "btn steam big"));
    const ways = () => h("p", { class: "lx-ways" }, ...[
      !state.me && ["or ", h("a", { href: "/auth/login", text: "sign in with Discord" })],
      state.cfg && state.cfg.userInstallUrl && ext(state.cfg.userInstallUrl, "add it to your account"),
      state.cfg && state.cfg.supportUrl && ext(state.cfg.supportUrl, "join the support server")
    ].filter(Boolean).flatMap((x, i) => (i ? [" · ", x] : [x])).flat(), " · never asks for a password or a game key");
    // The live numbers, as one line under the buttons instead of their own row of boxes.
    const proof = () => {
      const bits = [ab && n(ab.servers) && [n(ab.servers), " servers"], ab && n(ab.gamesWatched) && [n(ab.gamesWatched), " games watched"], ab && n(ab.alerts24h) && [n(ab.alerts24h), " alerts today"]].filter(Boolean)
        .map(([v, t]) => h("span", {}, h("b", { text: v }), t));
      if (state.freeNow) bits.push(h("a", { class: "lx-live", href: state.me ? "#/free" : "/free-game-alerts" }, h("i", { class: "lp-dot" }), h("b", { text: n(state.freeNow) }), ` free offer${state.freeNow === 1 ? "" : "s"} live`));
      return bits.length ? h("div", { class: "lx-proof" }, bits) : null;
    };
    // Three ways in, right under the hero, each with a tiny picture of what you get.
    const toAreas = e => { e.preventDefault(); document.getElementById("lx-areas")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
    const tiles = () => h("section", { class: "lx-sec lx-start" },
      h("div", { class: "lx-start-head" }, h("h2", { text: "Start with what you came for" }), h("a", { href: "#lx-areas", text: "See all six areas →", onclick: toAreas })),
      h("div", { class: "lx-tiles" },
        h("a", { class: "lx-tile t-deals", href: state.me ? "#/wishlist" : "/discord-game-deals-bot" },
          h("span", { class: "lx-tile-k", text: "Deals and alerts" }), h("b", { text: "Get pinged at your price" }), h("span", { text: "Any sale, a percent off, your number, or only an all-time low." }),
          h("div", { class: "lx-tile-viz", "aria-hidden": "true" },
            h("div", { class: "lx-tv-row" }, h("span", { text: "Balatro" }), h("span", { class: "hit", text: "$11.99 · hit" })), h("div", { class: "lx-tv-bar full" }),
            h("div", { class: "lx-tv-row" }, h("span", { text: "Hades II" }), h("span", { text: "$29.99 → $20" })), h("div", { class: "lx-tv-bar" }, h("i", {})))),
        h("a", { class: "lx-tile t-lib", href: state.me ? "#/value" : "/steam-library-value" },
          h("span", { class: "lx-tile-k", text: "Your library" }), h("b", { text: "See what it's really worth" }), h("span", { text: "Link Steam once. Get paid vs. worth, hours, and what you never played." }),
          h("div", { class: "lx-tile-split", "aria-hidden": "true" }, h("i", { class: "a" }), h("i", { class: "b" })), h("div", { class: "lx-tv-row small", "aria-hidden": "true" }, h("span", { text: "Paid 40%" }), h("span", { text: "Saved 60%" }))),
        h("a", { class: "lx-tile t-srv", href: state.me ? "#/setup" : "#lx-areas", onclick: state.me ? null : toAreas },
          h("span", { class: "lx-tile-k", text: "Your server" }), h("b", { text: "Run it from one page" }), h("span", { text: "Free games, giveaways, game nights, XP and a shop, switched on in a click." }),
          h("div", { class: "lx-tile-chips", "aria-hidden": "true" }, h("span", { text: "#free-games" }), h("span", { text: "#giveaways" }), h("span", { text: "#game-night" })))));

    // The hero collage: a sale alert and two of the pictures the AI companion posts.
    const pic = (src, cls) => h("img", { class: "lx-pic " + cls, src, alt: "", loading: "eager", width: "480", height: "260" });
    const alertMock = h("div", { class: "dc-card lx-alert", "aria-hidden": "true" },
      h("div", { class: "dc-bot" }, h("img", { src: "/logo.png", alt: "", width: "32", height: "32" }), h("b", { text: "Steam Value Checker" }), h("span", { class: "dc-tag", text: "APP" })),
      h("div", { class: "dc-embed" },
        h("div", { class: "dc-title", text: "Wanderstop is 61% off" }),
        h("div", { class: "dc-line", text: "All-time low: $9.87 at Fanatical" }),
        h("div", { class: "dc-fields" }, h("span", {}, h("b", { text: "Regular" }), "$24.99"), h("span", {}, h("b", { text: "You save" }), "$15.12"))),
      h("div", { class: "dc-buttons" }, h("span", { class: "dc-btn link", text: "View deal" }), h("span", { class: "dc-btn", text: "Price history" })));
    const collage = h("div", { class: "lx-collage", "aria-hidden": "true" },
      h("i", { class: "lx-blob b1" }), h("i", { class: "lx-blob b2" }),
      pic("/img/ai/library.png", "p1"), pic("/img/ai/history.png", "p2"), alertMock);

    const sec = (cls, ...kids) => h("section", { class: "lx-sec " + cls }, ...kids);
    const head = (kicker, title, sub) => h("div", { class: "lx-head" }, h("div", { class: "lx-kick", text: kicker }), h("h2", { text: title }), sub && h("p", { class: "lx-lede", text: sub }));

    // The features, by area. Tabs switch the grid under them.
    const AREAS = [
      ["Deals and alerts", "#ffb347", [
        ["Wishlist alerts", "Bring in your public Steam wishlist and pick what counts as worth a ping: any sale, a percent off, a price you set, or an all-time low."],
        ["Free game alerts", "A message when a game goes free on Steam, Epic, GOG and others, with a button to grab it."],
        ["Price history", "A graph of the last year with the all-time low marked, and a buy-or-wait verdict that counts the next big sale."],
        ["Hot deals and sale starts", "Your server gets a post when a big deal shows up or a Steam sale kicks off. You pick the minimum discount."],
        ["Sale war room", "Set a budget before a Steam sale and plan the cart around it."],
        ["Bundle check", "Checks a bundle against what its games cost today, and skips the ones you own."],
        ["Playtests and demos", "Betas, demos, free weekends and sign-ups from Steam announcements and a few other sources."],
        ["Game codes", "SHiFT codes and other limited-time game codes, posted once each with an end date, then grayed out."],
        ["DLC sales and news", "A heads-up when add-ons for games you play are heavily discounted, plus patch notes and release dates."]]],
      ["Your library", "#4ade80", [
        ["Library value", "The full price, what Steam charges today, the cheapest store right now, and what you saved on what you paid."],
        ["Steam library", "Sign in with Steam for hours, what you never touched, achievements and a pick for what to play next."],
        ["Spending", "What you've spent by month, what you paid per game, and the games bought but never played."],
        ["Badges and challenges", "Badges for your library, a monthly finish goal and a streak, plus a backlog league for your server."],
        ["Compare", "Put two games side by side on price, reviews and genre."],
        ["Profile card", "A shareable card with your library stats, and a public page of your own."],
        ["Refund reminders", "A nudge before the two-hour and fourteen-day refund windows close."]]],
      ["Your server", "#60a5fa", [
        ["Steam Verified role", "Members prove their Steam account with Steam's own sign-in and get a role. Nobody types a password."],
        ["Welcome and roles", "Welcome cards with a picture, an auto role for new members, and a goodbye message if you want one."],
        ["Levels and XP", "Chat levels with ranks, a leaderboard and role rewards."],
        ["Moderation", "Warnings, timeouts, bans and a log channel, all in one place."],
        ["Server guides", "Write your own answers for rules, roles and channels. The bot replies to matching questions by itself."],
        ["Looking for group", "Post a game, a time and open slots. People hit Join and the post fills up."],
        ["Calendar and game night", "A server calendar, event reminders and a game night that picks what to play."],
        ["Trivia, Secret Santa, game club", "Quizzes, gift swaps and a club that votes on its next game."],
        ["Now playing", "A squad-up post when two or more members are in the same game."],
        ["Shared wishlist", "A wishlist the whole server votes on, and a ping when a few members wait on the same deal."]]],
      ["Community", "#f472b6", [
        ["Community feed", "Follow people, post, react and discover what other gamers are up to."],
        ["Server directory", "A directory of communities, with a feed for each server."],
        ["Public profiles", "A page with your games, achievements and a guestbook people can sign."],
        ["Hometown", "A 3D island for each server: play storm runs, race, dig under it, build and furnish a home, ride the train and watch videos together."],
        ["Friends and gifts", "Friends' birthdays a week ahead, what's on sale from their wishlists, and gift claims so two people don't buy the same game."],
        ["Leaderboards", "A savings leaderboard for people who opt in, and a backlog league."]]],
      ["Giveaways and streaming", "#fbbf24", [
        ["Giveaways", "Hand out keys, Nitro, gift cards or anything else. Winners claim with a button, confirm it worked and a vouch posts for you."],
        ["Boss fights and crates", "A boss your server attacks together, supply crates the fastest member grabs, and crates that drop on a Twitch raid."],
        ["Battle royale reveal", "Everyone who entered gets knocked out live, a few at a time, until only the winners are left."],
        ["Encrypted prize keys", "Keys are encrypted the moment they're saved, and only the winner ever sees one."],
        ["Twitch chat entry", "Viewers enter from Twitch chat. Winners are drawn and announced in Discord."],
        ["Streamify", "A free app for streamers: now playing, song requests from chat or channel points, a request page and public setlists."],
        ["Music overlays", "Synced lyrics, a real-time visualizer, a camera frame that pulses with the beat, your chat as dancing characters, a hype meter and end-of-stream credits, with 30 theme packs."],
        ["Overlay studio", "Now playing, song votes, chat walls, alerts, subathon timers, wheels and more, for OBS and every popular streaming app."],
        ["Streamer hub", "Link your channel, show who's live in your server and post go-live alerts."]]],
      ["Music and tools", "#a78bfa", [
        ["SoundCloud music", "Songs and playlists in a voice channel with /play. Queue, skip votes, loop and a live now-playing card."],
        ["Radio stations", "A radio mode and a full player on the dashboard."],
        ["FanaticalGrabber", "A Chrome extension that reveals and exports your Fanatical game keys, with batch redeem for Steam."],
        ["Lucado Booster", "A free Windows game booster: games are boosted the second they open and your PC goes back to normal when they close."],
        ["Short links", "Make short svcl.ink links and see how many people clicked them."],
        ["Twelve languages", "The dashboard and bot speak twelve languages."],
        ["Android app", "Your wishlist, alerts and library on your phone, with notifications and a widget."],
        ["Installable dashboard", "Add the dashboard to your phone's home screen. It works like an app."],
        ["Support desk", "Report a bug or open a ticket. Replies show up on Discord and the dashboard."]]]
    ];
    const tabsHost = h("div", { class: "lx-tabs", role: "tablist" }), gridHost = h("div", { class: "lx-feats" });
    const showArea = i => {
      [...tabsHost.children].forEach((b, k) => b.setAttribute("aria-selected", String(k === i)));
      const [, hue, items] = AREAS[i];
      gridHost.replaceChildren(...items.map(([t, d], k) => { const c = h("div", { class: "lx-feat" }, h("b", { text: t }), h("span", { text: d })); c.style.setProperty("--hue", hue); c.style.animationDelay = k * 30 + "ms"; return c; }));
    };
    AREAS.forEach(([name, hue], i) => { const b = h("button", { type: "button", role: "tab", text: name }); b.style.setProperty("--hue", hue); b.addEventListener("click", () => showArea(i)); tabsHost.append(b); });
    showArea(0);

    const shipped = [
      ["NEW", "Android app", "Your wishlist, price alerts, the Key shop and your library on your phone, with a home screen widget."],
      ["NEW", "Games your chat plays", "Viewers race karts, fight a boss, build a tower and shake a snow globe on your stream, right from Twitch chat. Plus 3D starting soon and be right back screens."],
      ["NEW", "Music overlays", "Synced lyrics, your chat as little dancing characters, a hype meter, a beat-reactive camera frame, end-of-stream credits and 30 theme packs, for Streamify and the music bot."],
      ["NEW", "Lucado Booster", "A pit garage for your PC. Start a game and it's boosted, close it and everything goes back."],
      ["NEW", "Streamify", "A free Windows app for streamers: now playing on stream and song requests from Twitch chat, channel points or your own request page."],
      ["NEW", "Boss fight giveaways", "Your server beats a boss together to win the loot. Every hit is an entry, and it escapes if time runs out. Works from Twitch chat and Hometown too."],
      ["NEW", "Supply crates", "Drop a prize anyone can grab, first come first served. Hide one in your Hometown, or arm it to drop on your next Twitch raid."],
      ["NEW", "Battle royale reveal", "Winners get revealed live, with everyone who entered knocked out a few at a time until only they're left."],
      ["NEW", "Overlay studio", "Song votes, chat walls, subathon timers, wheels and more for OBS and every popular streaming app."],
      ["NEW", "Hometown", "A whole 3D island for each server, with storm runs, races, a train, caves, building and a big screen you all watch."]
    ];
    const step = (num, title, text) => h("div", { class: "lp-step" }, h("div", { class: "lp-num", text: num }), h("h3", { text: title }), h("p", { text }));
    const indieShots = h("div", { class: "lx-indie-shots" }, [["fee-calculator", "Steam fee and tax calculator", "What you keep from each sale"], ["wishlist-calculator", "Wishlist calculator", "Wishlists into likely sales"], ["capsule-analyzer", "Capsule analyzer", "Does it read at thumbnail size?"], ["next-fest-score", "Next Fest readiness score", "What to fix before the festival"]]
      .map(([id, t, d]) => h("a", { class: "lx-ix-tool", href: `/indie/tools/${id}` }, h("b", { text: t }), h("span", { text: d }))));
    api("/api/indie").then(d => {
      const list = [...(d.featured || []), ...(d.games || [])].filter((g, i, a) => a.findIndex(x => x.id === g.id) === i).slice(0, 3);
      if (list.length < 3 || !document.body.contains(indieShots)) return;
      indieShots.replaceChildren(...list.map(g => h("a", { class: "lx-ix-card real", href: `/indie/game/${g.id}`, tabindex: "-1" }, h("img", { src: g.image, alt: "", width: 460, height: 215, loading: "lazy" }), h("b", { text: g.title }), h("span", { text: g.studio || "Indie studio" }))));
    }).catch(() => {});
    const aiShots = ["history", "compare", "plan"].map(s => h("img", { src: `/img/ai/${s}.png`, alt: "", loading: "lazy", width: "480", height: "260" }));

    app.replaceChildren(...[
      state.me && newsBanner(),
      state.me && h("section", { class: "lp-setup" }, setupCard()),
      h("section", { class: "lx-hero" },
        h("i", { class: "lx-aurora a1" }), h("i", { class: "lx-aurora a2" }),
        h("div", { class: "lx-hero-text" },
          failed && h("div", { class: "notice warn", text: "Sign-in didn't work. Give it another go." }),
          h("a", { class: "lx-new", href: "/android" }, h("b", { text: "NEW" }), "The Android app is here", h("i", { text: "→" })),
          h("h1", {}, "Your whole gaming life,", h("br", {}), h("span", { class: "lx-grad", text: "worth every penny" }), "."),
          h("p", { class: "lp-sub", text: "I made this bot because I kept losing track of what I'd paid for games. Now it prices your library, watches your wishlist and runs your gaming server. Free, in Discord and on the web." }),
          cta(),
          ways(),
          proof()),
        collage),

      tiles(),

      sec("lx-ai",
        h("i", { class: "lx-aurora a3" }),
        h("div", { class: "lx-ai-text" },
          h("div", { class: "lx-ai-badges" }, h("span", { class: "lx-beta big", text: "BETA" }), h("span", { class: "lx-kick", text: "AI companion" })),
          h("h2", { text: "Say Hey AI. Get answers you can read at a glance." }),
          h("p", { class: "lp-sub", text: "Ask whether a game is worth buying, how two games compare, what to play with the hours you have, or how to set something up. It answers with real pictures and buttons, from your own data, and it can do things for you like adding to your wishlist or setting a price alert." }),
          h("div", { class: "lp-cta" }, h("a", { class: "btn blue big", href: "/ai", text: "See what it can do" }), invite && ext(invite, "Add it to a server", "btn gray big")),
          h("p", { class: "muted small", text: "It's in beta. It can be wrong, so check a price before you buy." })),
        h("div", { class: "lx-ai-shots", "aria-hidden": "true" }, ...aiShots)),

      sec("lx-sfy",
        h("div", { class: "lx-sfy-text" },
          h("div", { class: "lx-ai-badges" }, h("span", { class: "lx-beta big lx-sfy-new", text: "NEW" }), h("span", { class: "lx-kick", text: "For streamers" })),
          h("h2", {}, "Streamify: ", h("span", { class: "lx-sfy-g", text: "your chat picks the music" })),
          h("p", { class: "lp-sub", text: "A free Windows app that shows what you're playing on stream and takes song requests from Twitch chat, channel points or your own request page. Add synced lyrics, a visualizer that's really in time, your chat as dancing characters and credits at the end. Spotify, YouTube Music and SoundCloud." }),
          h("div", { class: "lp-cta" }, h("a", { class: "btn blue big", href: "/streamify", text: "Get Streamify" }), h("a", { class: "btn gray big", href: "/streamify/help/", text: "How it works" }))),
        h("a", { class: "lx-sfy-shot", href: "/streamify", "aria-label": "Streamify" }, h("img", { src: "/page-streamify.jpg?v=1", alt: "Streamify: a now playing card and Twitch chat requesting songs", loading: "lazy" }))),

      sec("lx-indie",
        h("div", { class: "lx-indie-text" },
          h("span", { class: "lx-kick", text: "Indie corner" }),
          h("h2", { text: "A home for indie games on Steam" }),
          h("p", { class: "lp-sub", text: "Find games from small studios, or put your own in front of people. It's free, and developers get a set of Steam tools for fees, wishlists, capsules and launch planning." }),
          h("div", { class: "lp-cta" }, h("a", { class: "btn blue big", href: "/indie", text: "Browse indie games" }), h("a", { class: "btn gray big", href: "/indie/tools", text: "Developer tools" }))),
        indieShots),

      sec("",
        head("Fresh from the workshop", "What's new", "Everything added in the last few days."),
        h("div", { class: "lx-new-grid" }, ...shipped.slice(0, 6).map(([tag, t, d]) => h("div", { class: "lx-newcard" }, h("b", { class: "lx-tag" + (tag === "AI" ? " ai" : ""), text: tag }), h("h3", { text: t }), h("p", { text: d })))),
        h("p", { class: "lx-more" }, h("a", { href: "#/changelog", text: "See the full changelog →" }))),

      sec("",
        h("span", { id: "lx-areas" }),
        head("Everything in one bot", "Pick an area", "Six areas, one bot, one dashboard."),
        tabsHost, gridHost),

      sec("",
        head("Getting started", "Three steps", null),
        h("div", { class: "lp-grid three" },
          step("1", "Add the bot", "Invite it to your server. Alerts only need it to read and send messages. The community tools need channel and role permissions too, and the invite screen lists them."),
          step("2", "Add your games", "Sign in with Steam to bring in your library and wishlist, upload a FanaticalGrabber export, or just type game names."),
          step("3", "Choose your alerts", "Alerts come by DM or in a server channel, whichever you like. If you manage a server you can switch on the AI, guides, levels and giveaways too."))),

      sec("lp-split",
        h("div", {},
          h("h2", { text: "Giveaways that stay safe" }),
          h("p", { class: "lp-sub", text: "Prize keys are encrypted the moment they're saved, and only the winner ever sees one. Once the winner says it worked, the key is wiped and a vouch goes up." }),
          h("ul", { class: "lp-list" },
            h("li", { text: "Several prizes in one giveaway" }),
            h("li", { text: "The winner presses Claim prize. If their DMs are closed, the key is shown privately in the channel" }),
            h("li", { text: "Unclaimed prizes are redrawn, and unused keys go back to the host" }),
            h("li", { text: "Custom art, GIFs or video, role requirements and bonus entries" }))),
        h("div", { class: "lp-flow" },
          ...[["", "Giveaway ends", "Winners are drawn and announced"], ["", "Claim prize", "The key is sent by DM"], ["", "Confirm it worked", "The winner presses one button"], ["", "Vouch posted", "In your vouches channel"]]
            .map(([i, t, s]) => h("div", { class: "lp-flow-step" }, h("span", { class: "lp-flow-icon", text: i }), h("div", {}, h("b", { text: t }), h("div", { class: "muted small", text: s })))))),

      fanaticalCard(),

      h("section", { class: "lx-sec lp-trust" },
        head("Your data", "Yours, and you can leave", null),
        h("div", { class: "lp-grid three" },
          h("div", { class: "lp-feature" }, h("h3", { text: "No passwords" }), h("p", { text: "The bot never asks for a Steam, Fanatical or store password, and it ignores anything in chat that looks like a key." })),
          h("div", { class: "lp-feature" }, h("h3", { text: "Limited sharing" }), h("p", { text: "Game titles go to IsThereAnyDeal so it can look up prices. That's the only thing that leaves the bot." })),
          h("div", { class: "lp-feature" }, h("h3", { text: "Export or delete" }), h("p", { text: "Run /me mydata or use the dashboard to download or wipe everything stored about you, including what the AI remembers." })))),

      h("section", { class: "lp-final lx-final" },
        h("i", { class: "lx-aurora a1" }),
        h("h2", { text: "Add it to your server" }),
        cta("center"), ways())].filter(Boolean));
  }
  root.LandingUI = { view };
})(window);
