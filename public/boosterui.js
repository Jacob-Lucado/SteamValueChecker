// The Lucado Booster page: what the Windows game booster does, the download, and what's new in the latest release.
// Open to everyone, signed in or not. app.js hands over its helpers (ctx) and calls BoosterUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx) {
    const { app, h, pageHead } = ctx;
    const TITLE = "Lucado Booster", SUB = "Your PC is the kart. This is the pit garage. Free for Windows, with a lighter one for Mac.";
    app.replaceChildren(pageHead(TITLE, SUB), h("div", { class: "muted", text: "Loading…" }));
    let r = null;
    try { const res = await fetch("/booster/latest", { cache: "no-store" }); if (res.ok) r = await res.json(); } catch { /* the page still works without the release info */ }

    function downloadButton() {
      const NS = "http://www.w3.org/2000/svg";
      const logo = document.createElementNS(NS, "svg"); logo.setAttribute("viewBox", "0 0 24 24"); logo.setAttribute("class", "sfy-dl-icon"); logo.setAttribute("aria-hidden", "true");
      for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) { const q = document.createElementNS(NS, "rect"); q.setAttribute("x", x); q.setAttribute("y", y); q.setAttribute("width", "9"); q.setAttribute("height", "9"); q.setAttribute("rx", "1.2"); logo.append(q); }
      const mb = r.size ? (r.size / 1048576).toFixed(0) + " MB" : null;
      const sub = ["v" + r.version, "64-bit", mb, r.published ? new Date(r.published).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : null].filter(Boolean).join(" · ");
      return h("div", { class: "sfy-dl-wrap" },
        h("a", { class: "sfy-dl", href: "/booster/download", "aria-label": "Download Lucado Booster for Windows" }, logo, h("span", { class: "sfy-dl-text" }, h("b", { text: "Download for Windows" }), h("small", { text: sub }))),
        h("span", { class: "muted small", text: r.exe ? "One file, nothing to install. Just run it. It updates itself." : "Unzip it anywhere and run LucadoBooster.exe." }));
    }

    // The Mac download: Apple Silicon by default, with a link for Intel Macs
    function macButton(sizeBytes) {
      const NS = "http://www.w3.org/2000/svg";
      const logo = document.createElementNS(NS, "svg"); logo.setAttribute("viewBox", "0 0 24 24"); logo.setAttribute("class", "sfy-dl-icon"); logo.setAttribute("aria-hidden", "true");
      const path = document.createElementNS(NS, "path"); path.setAttribute("d", "M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.83.86-3.59 2.18-1.53 2.66-.39 6.6 1.1 8.76.73 1.06 1.6 2.24 2.73 2.2 1.1-.04 1.51-.71 2.84-.71 1.32 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.41 1.2-2.47-.03-.01-2.27-.87-2.29-3.47zM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.64-1.05 1.68-.92 2.67.97.08 1.96-.49 2.56-1.22z"); logo.append(path);
      const sub = ["macOS 12 or newer", sizeBytes ? (sizeBytes / 1048576).toFixed(0) + " MB" : null].filter(Boolean).join(" · ");
      return h("div", { class: "sfy-dl-wrap" },
        h("a", { class: "sfy-dl sfy-dl-mac", href: "/booster/download/mac", "aria-label": "Download Lucado Booster for Mac" }, logo, h("span", { class: "sfy-dl-text" }, h("b", { text: "Download for Mac" }), h("small", { text: sub }))),
        h("span", { class: "muted small" }, "Apple Silicon (M1 and newer). ", h("a", { href: "/booster/download/mac?arch=intel", text: "Intel Mac?" }), " First open: macOS blocks it once. Go to System Settings, Privacy & Security, and click Open Anyway."));
    }

    const hero = h("div", { class: "panel sfy-hero pit-hero" },
      h("img", { src: "/booster-nib.webp", alt: "Nib the hamster in his kart, next to two cones and a stack of tires", class: "pit-nib", width: "900", height: "573" }),
      h("div", { class: "sfy-hero-text" },
        h("h2", { text: "Start a game and it's boosted." }),
        h("p", { class: "muted", text: "Close it and your PC goes back to normal. No settings to babysit, and every change it makes can be undone." })),
      h("div", { class: "dl-rail" }, r && (r.exe || r.zip) ? downloadButton() : h("span", { class: "chip dim", text: "Download back in a minute" }), r && (r.mac_arm64 || r.oldMac) ? macButton(r.macSize || r.oldMac?.size) : null));

    const feat = (icon, title, text) => h("div", { class: "sfy-feat" }, h("div", { class: "sfy-feat-ic", text: icon }), h("h3", { text: title }), h("p", { class: "muted", text }));

    // the latest release notes, as plain lines (they're short markdown bullet lists)
    let notes = null;
    if (r && r.notes) {
      const lines = r.notes.split(/\r?\n/).map(l => l.trim()).filter(l => /^[-*] /.test(l)).slice(0, 8)
        .map(l => l.replace(/^[-*] /, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"));
      if (lines.length) notes = h("div", { class: "panel" }, h("h3", { text: `What's new in v${r.version}` }), h("ul", { class: "bst-notes" }, ...lines.map(t => {
        const m = /^([^:]{2,40}):\s*(.+)$/.exec(t);
        return h("li", {}, m ? h("b", { text: m[1] + ": " }) : null, m ? m[2] : t);
      })));
    }

    app.replaceChildren(pageHead(TITLE, SUB), hero,
      h("img", { src: "/booster-app.webp", alt: "The Pit board: jobs to do, start lights, gears and how busy the PC is", class: "pit-shot", width: "1304", height: "792", loading: "lazy" }),
      h("h2", { class: "sfy-h", text: "What it does" }),
      h("div", { class: "sfy-feats" },
        feat("📋", "A pit board", "The jobs worth doing on your PC before you play, in plain words, with a button for each. Nib the hamster keeps the list."),
        feat("🚦", "Start the race", "Pick a game and five lights come on as your memory, drive, screen, network and autopilot are checked. All green and your game starts."),
        feat("⚙️", "Five gears", "From Super save for a quiet laptop to Super speed for race day, one click each."),
        feat("🏁", "A lap board", "Your best average frame rate in every game, and how close your last session got to it."),
        feat("🎮", "Boosts games by itself", "Finds your Steam, Epic, GOG, Xbox, Riot and Ubisoft games and boosts them the second they open: top power plan, high priority, your fast cores, the high performance GPU and a tighter timer."),
        feat("↩️", "Puts it all back", "When the game closes, everything goes back the way it was, even after a crash. Every change is written down so you can undo it."),
        feat("📊", "FPS overlay", "Frame rate with the slowest 1%, a frame graph, CPU, GPU, memory and ping over your game. Windows reports the frames, so nothing is injected into the game."),
        feat("➕", "Your own crosshair", "Six shapes in any color and size, with a live preview, for games that don't have a good one."),
        feat("🚪", "Makes room to play", "Closes the programs you pick and opens them again afterwards, pauses Windows services like search indexing, and clears cached memory when it runs low."),
        feat("🧠", "Tames background apps", "Eases browsers, cloud sync and updaters while you play, and keeps the window you're using snappy. OBS, Discord and Streamify are left alone."),
        feat("🛠️", "50 Windows tweaks", "Game Mode, mouse acceleration, power throttling, Xbox Game Bar captures and more, in five setups from Warm-up lap to Full send. Each one says what it does and undoes cleanly."),
        feat("🎯", "Per-game profiles", "Different settings for each game: priority, cores, fullscreen optimizations, notifications, GPU and more."),
        feat("📈", "Session reports", "Every session gets a timeline of CPU, GPU and RAM, the peaks, and what was running, plus your average FPS and 1% lows, so you can see what slowed a game down."),
        feat("🔎", "Stutter detective", "Writes down every hitch with what got busy at that moment, like a browser, a Defender scan or Windows Update, and shows who gets in the way most."),
        feat("⚖️", "Proof that it helps", "Plays a game with and without the boost in turns and compares your real frame rates. If there's no difference, it says so."),
        feat("🩺", "Crash doctor", "Reads Windows' own notes about game crashes, blue screens and driver restarts and tells you in plain words what happened and what to try."),
        feat("🖱️", "Gear test", "Checks your mouse's report rate and faulty double clicks, how many keys your keyboard can hold, and controller stick drift."),
        feat("🕹️", "Play time", "How long you've played, by day and by game, with break reminders, a daily limit and a heads-up when your graphics card runs hot. All of it optional."),
        feat("👾", "Your Game Junkies page, filled in", "Sign in and your page shows the game you're in from any launcher, your FPS, your last session and what's in your PC. Each part has its own switch."),
        feat("🎥", "A game card for your stream", "The game you're in, your FPS and your graphics card's temperature as an OBS overlay. Viewers can type !specs and !game in Twitch chat too."),
        feat("🎙️", "Squad reminders", "Your Game Junkies squads show up in the app, with a heads-up over your game before one starts and one button to join its voice channel."),
        feat("🎁", "Free games on your Pit board", "Games that are free to keep right now, with the store and how long you have. One click opens the page to claim it."),
        feat("⏱️", "Benchmarks", "Test your CPU, memory and disk, then run it again with the boost on to see the difference for yourself."),
        feat("🌐", "Network and speed test", "Ping, jitter and packet loss to game services, the fastest DNS where you live, a live ping graph, and a full download and upload speed test."),
        feat("🧩", "Driver updates", "Checks for graphics, audio, network and controller driver updates and installs the ones you pick, with a restore point first."),
        feat("🧹", "Cleanup and storage", "Clears temp files and shader caches to the Recycle Bin, finds duplicates and big old files, and manages what starts with Windows.")),
      h("h2", { class: "sfy-h", text: "Paint the garage" }),
      h("p", { class: "muted" }, "Sixteen themes, each with its own colors, letters and top for your Pit board. Mix them, make your own, or let your game's cover pick the accent. Four come with a ", h("a", { href: "/tip", text: "supporter pass" }), ", and the Mac app has eleven as colors."),
      h("div", { class: "sfy-looks" }, ...[["night", "Night race", "Out on the rainbow road"], ["woods", "Mushroom cup", "Race day in the woods"], ["snow", "Snow day", "Crisp, bright and quiet"], ["timing", "Timing screen", "Your PC's numbers in dots"], ["lava", "Cinder pit", "Racing past the volcano"], ["poster", "Fight night", "Your last game on the poster"]]
        .map(([id, name, text]) => h("figure", {}, h("img", { src: `/booster/theme-${id}.webp`, alt: `Lucado Booster with the ${name} theme`, width: "960", height: "512", loading: "lazy" }), h("figcaption", {}, h("b", { text: name }), h("span", { class: "muted", text }))))),
      notes,
      h("h2", { class: "sfy-h", text: "How it works" }),
      h("ol", { class: "sfy-steps sfy-steps-big" },
        h("li", {}, h("b", { text: "Download and run it." }), " It lives in the tray and starts with Windows."),
        h("li", {}, h("b", { text: "Play like normal." }), " Autopilot spots the game and boosts it."),
        h("li", {}, h("b", { text: "Quit the game." }), " Your PC goes back to normal and you get a report of the session.")),
      h("div", { class: "sfy-signbar sfy-signbar-end" },
        h("div", {}, h("b", { text: "Windows 10 and 11, 64-bit" + (r && (r.mac_arm64 || r.oldMac) ? ", and macOS 12 or newer" : "") }), h("div", { class: "muted small", text: "On Windows, run it as administrator for the tweaks and driver installs. On a Mac you get the monitor, cleanup, app closer, network tests and one-click fixes." })),
        r && (r.exe || r.zip) ? h("a", { class: "btn blue", href: "/booster/download", text: "Download for Windows" }) : null));
  }
  root.BoosterUI = { view };
})(window);
