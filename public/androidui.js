// The Android app's page: what it does, the download, and how to install an app that doesn't come from the Play Store.
// Open to everyone, signed in or not. app.js hands over its helpers (ctx) and calls AndroidUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx) {
    const { app, h, pageHead, toast } = ctx;
    const TITLE = "Android app", SUB = "Everything you do here, on your phone. Free.";
    app.replaceChildren(pageHead(TITLE, SUB), h("div", { class: "muted", text: "Loading…" }));
    let r = null;
    try { const res = await fetch("/android/latest", { cache: "no-store" }); if (res.ok) r = await res.json(); } catch { /* the page still explains everything */ }
    const ua = navigator.userAgent, onAndroid = /Android/i.test(ua), onApple = /iPhone|iPad/i.test(ua);

    const get = cls => h("a", { class: "ap-get " + (cls || ""), href: "/android/download", "aria-label": "Download the Android app" },
      h("b", { text: "Download for Android" }), h("small", { text: r ? `Version ${r.version}, ${(r.size / 1048576).toFixed(1)} MB, Android ${r.android} or newer` : "Android 8 or newer" }));
    const phone = (src, alt, cls) => h("div", { class: "ap-phone " + (cls || "") }, h("img", { src, alt, width: "540", height: "1073", loading: cls ? "eager" : "lazy" }));

    const hero = h("section", { class: "ap-hero" },
      h("div", { class: "ap-say" },
        h("h2", { text: "Your wishlist, in your pocket." }),
        h("p", { text: "See what your library is worth, catch a price drop while you're out, and check if a game is worth it before you buy. It's a real app with the same account as the site, so whatever you change in one shows up in the other." }),
        get("big"),
        onApple ? h("p", { class: "ap-hint", text: "This one is for Android only. On an iPhone, open the site in Safari, press Share and pick Add to Home Screen." })
          : onAndroid ? h("p", { class: "ap-hint" }, "First time installing an app from a website? ", h("a", { href: "#install", text: "Follow the steps", onclick: e => { e.preventDefault(); steps.scrollIntoView({ block: "start" }); } }), ". It takes about a minute.")
            : h("div", { class: "ap-qr" }, h("img", { src: "/android/qr.svg", alt: "Code that opens this page on your phone", width: "116", height: "116" }), h("p", { text: "On a computer? Point your phone's camera at this and it opens the page there." }))),
      h("div", { class: "ap-phones" }, phone("/android/wishlist.jpg", "Wishlist with prices and discounts", "back"), phone("/android/home.jpg", "Home screen with what your library is worth", "front"), phone("/android/game.jpg", "A game's page with its price and advice", "back right")));

    const feat = (icon, title, text) => h("div", { class: "sfy-feat" }, h("div", { class: "sfy-feat-ic", text: icon }), h("h3", { text: title }), h("p", { class: "muted", text }));

    // ---- installing: each step with a drawing of what the phone shows ----
    const dialog = (title, text, ...buttons) => h("div", { class: "ap-dialog", "aria-hidden": "true" }, title ? h("b", { text: title }) : null, text ? h("span", { text }) : null, h("div", {}, ...buttons.map((b, i) => h("i", { class: i === buttons.length - 1 ? "on" : "", text: b }))));
    const step = (n, title, text, art) => h("li", { class: "ap-step" }, h("span", { class: "ap-num", text: String(n) }), h("div", {}, h("h3", { text: title }), h("p", { text })), art);
    const steps = h("section", { class: "ap-install", id: "install" },
      h("h2", { text: "How to install it" }),
      h("p", { class: "muted", text: "The app isn't on the Play Store, so your phone asks if you're sure the first time. That's normal, and you only allow it once." }),
      h("ol", { class: "ap-steps" },
        step(1, "Download it on your phone", "Press the download button on this page. If your browser says the file might be harmful, that's what it says about every app file. Press Download anyway.", dialog("File might be harmful", "Do you want to download SteamValueChecker.apk anyway?", "Cancel", "Download anyway")),
        step(2, "Open the file", "Press Open when it's done. Missed it? Pull down your notifications, or look in the Files or My Files app under Downloads.", dialog("", "SteamValueChecker.apk, download complete", "Open")),
        step(3, "Allow this source", "Your phone says it can't install unknown apps from this source. Press Settings, turn on Allow from this source, then go back.", h("div", { class: "ap-dialog", "aria-hidden": "true" }, h("b", { text: "Install unknown apps" }), h("span", { class: "ap-row" }, "Allow from this source", h("em")))),
        step(4, "Install", "Press Install. If Play Protect says it doesn't know the app, press More details, then Install anyway. It says that about apps that aren't on the Play Store.", dialog("Steam Value Checker", "Do you want to install this app?", "Cancel", "Install")),
        step(5, "Sign in", "Open the app and sign in with Steam or Discord. Your browser opens for it, and the Open the app button brings you back.", dialog("Open the app", "Signed in as you", "Open the app"))));

    // ---- where the setting lives, by phone ----
    const WHERE = [
      ["Samsung", "Galaxy phones have something called Auto Blocker. While it's on, it stops every app that isn't from a store, so it has to be off while you install.",
        ["Open Settings, then Security and privacy.", "Press Auto Blocker and turn it off.", "Install the app with the steps above.", "Turn Auto Blocker back on. The app keeps working. You'll need to turn it off again when you install an update."],
        "Can't find the unknown apps setting? In Settings, press the search icon and type “unknown apps”, then pick the browser you downloaded with."],
      ["Pixel", "",
        ["Open Settings, then Apps.", "Press Special app access, near the bottom.", "Press Install unknown apps.", "Pick the browser you downloaded with, like Chrome.", "Turn on Allow from this source."], ""],
      ["Other phones", "Every brand puts this somewhere else, but search always finds it.",
        ["Open Settings and press the search box at the top.", "Type “unknown apps”.", "Press Install unknown apps, then pick the browser you downloaded with.", "Turn on Allow from this source."],
        "On some Xiaomi, Redmi and POCO phones it's called Install via unknown sources."]
    ];
    const tabs = h("div", { class: "ap-tabs", role: "tablist", "aria-label": "Your phone" }), where = h("div", { class: "panel", role: "tabpanel" });
    const show = i => { [...tabs.children].forEach((b, k) => { b.setAttribute("aria-selected", String(k === i)); b.tabIndex = k === i ? 0 : -1; }); const [, intro, list, end] = WHERE[i]; where.replaceChildren(...[intro ? h("p", { text: intro }) : null, h("ol", { class: "ap-list" }, ...list.map(t => h("li", { text: t }))), end ? h("p", { class: "muted", text: end }) : null].filter(Boolean)); };
    WHERE.forEach(([name], i) => { const b = h("button", { type: "button", role: "tab", text: name }); b.addEventListener("click", () => show(i)); b.addEventListener("keydown", e => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { const n = (i + d + WHERE.length) % WHERE.length; show(n); tabs.children[n].focus(); } }); tabs.append(b); });
    show(/SM-|Samsung/i.test(ua) || !/Pixel/i.test(ua) ? 0 : 1);

    const qa = (q, ...a) => h("details", { class: "panel ap-qa" }, h("summary", { text: q }), ...a.map(x => (typeof x === "string" ? h("p", { text: x }) : x)));
    const sum = r ? h("button", { class: "ap-sum", type: "button", text: r.sha256, title: "Copy" }) : null;
    sum?.addEventListener("click", async () => { try { await navigator.clipboard.writeText(r.sha256); toast("Copied.", "ok"); } catch { /* it can still be selected by hand */ } });

    app.replaceChildren(pageHead(TITLE, SUB), hero,
      h("h2", { class: "sfy-h", text: "What's in it" }),
      h("div", { class: "sfy-feats" },
        feat("💸", "Wishlist and deals", "Your whole wishlist with today's prices, the lowest price ever, and an alert you set per game. Free games, codes and bundles are there too."),
        feat("🗝️", "The Key shop", "Today's deals and a search over our partner stores, next to the best official price, in your own region and currency."),
        feat("📉", "Price history", "Drag along the line to see what a game cost on any day, with a straight answer: buy it or wait."),
        feat("📚", "Your library", "What it's worth, what you've spent, what to play next, and how many achievements you're missing."),
        feat("🔔", "Notifications", "Price drops, free games and replies show up on your phone. It checks about every 15 minutes."),
        feat("📻", "Live radio", "Over 100 stations that keep playing with your screen off. The song and its cover show on your lock screen, and on your Game Junkies page if you want."),
        feat("👾", "Game Junkies squads", "See who's playing right now, join or start a squad, and jump into its Discord voice channel."),
        feat("📱", "Home screen widget", "The wishlist games that are at your price right now, without opening anything."),
        feat("🔎", "Share from Steam", "Looking at a game in the Steam app? Press Share, pick this app, and see if it's cheaper somewhere else."),
        feat("💬", "Feed and help", "Post, react, find a group, and talk to us in live chat."),
        feat("✈️", "Works offline", "It remembers the last thing it loaded, so your lists still open without a signal.")),
      h("div", { class: "ap-strip" }, phone("/android/history.jpg", "Price history of a game"), phone("/android/keyshop.jpg", "The Key shop with today's deals"), phone("/android/stats.jpg", "What you spent on games, month by month")),
      steps,
      h("h2", { class: "sfy-h", text: "Finding the setting yourself" }), tabs, where,
      h("h2", { class: "sfy-h", text: "Good to know" }),
      h("div", { class: "ap-qas" },
        qa("Is it safe?", "The app can use the internet and show notifications, and that's all it asks for. It can't see your contacts, photos, messages or location. You sign in through your browser, so it never sees your password.", "Only download it from this page. A copy from anywhere else could have been changed."),
        qa("Should I turn the setting off again?", "Yes, that's a good habit. Go back to Install unknown apps and turn off Allow from this source. The app keeps working."),
        qa("How do I update it?", "The app tells you when there's a new version. Download it and press Install again. It goes over the old one and you stay signed in."),
        qa("It says “App not installed”", "Free up some space and try once more. If you have an older copy that won't update, uninstall it first. Nothing is lost, since everything is saved in your account."),
        qa("I live in Brazil, Indonesia, Singapore or Thailand", "Google has started adding an extra check there for apps from outside a store, so your phone may ask for a one-time setup before it lets you install this. Google calls it the advanced flow.",
          h("p", {}, h("a", { href: "https://support.google.com/android-developer-console/answer/16561738", target: "_blank", rel: "noopener noreferrer", text: "Read about it at Google" }))),
        qa("Is there an iPhone version?", "Not right now. The site works on iPhones, and in Safari you can press Share and pick Add to Home Screen to give it its own icon."),
        r ? qa("How do I check the file?", "Its SHA-256 fingerprint should be exactly this. Press it to copy.", sum) : null),
      h("section", { class: "ap-end" }, h("h2", { text: "Ready?" }), get("big")));
    if (location.hash === "#install") steps.scrollIntoView();
  }
  root.AndroidUI = { view };
})(window);
