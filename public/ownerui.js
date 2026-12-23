// The Owner page (/owner): who makes all this, what he's made, and how to chip in.
// The mask is the page's one big trick: sparks get pulled into the filter, clean air comes out, and the name breathes along.
// app.js hands over its helpers (ctx) and calls OwnerUI.view(ctx).
(function (root) {
  "use strict";
  const NAME = "LUCADO", X = "https://x.com/intent/follow?screen_name=twit_user69", TWITCH = "https://www.twitch.tv/jacoblucado", PAYPAL = "https://www.paypal.com/paypalme/Lucadosus";
  const AMOUNTS = [3, 5, 10, 25, 50, 100];
  // where the filter and the vent sit on the drawing, as parts of its size
  const FILTER = { x: 617 / 1024, y: 671 / 1024 }, VENT = { x: 800 / 1024, y: 835 / 1024 };

  function styles() {
    if (document.querySelector('link[href^="/ownerui.css"]')) return Promise.resolve();
    return new Promise(done => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/ownerui.css"; l.onload = l.onerror = () => done(); document.head.append(l); setTimeout(done, 3000); });
  }

  async function view(ctx) {
    const { api, app, h, safeHref, state, toast } = ctx, cfg = state.cfg || {};
    await styles();
    const out = (href, text, cls) => h("a", { class: cls, href: safeHref(href), target: "_blank", rel: "noopener noreferrer", text });
    const inn = (href, text, cls) => h("a", { class: cls, href, text });

    // ---- the top: the face, the name, the sparks ----
    const letters = [...NAME].map(c => h("span", { text: c, "aria-hidden": "true" }));
    const disc = h("img", { class: "own-disc", src: "/owner-filter.webp", alt: "", width: "202", height: "202" });
    const rev = h("button", { class: "own-rev", type: "button", "aria-label": "Rev the mask", title: "Go on, press it" }, disc);
    const face = h("div", { class: "own-face" }, h("img", { class: "own-head", src: "/owner-face.webp", alt: "Drawing of Jacob Lucado: red hair, a beard and a respirator mask", width: "1024", height: "1024" }), rev);
    const sky = h("canvas", { class: "own-sky", "aria-hidden": "true" });
    const hero = h("section", { class: "own-hero" }, face, sky,
      h("div", { class: "own-say" },
        h("p", { class: "own-hi", text: "Hi, I'm Jacob." }),
        h("p", { class: "own-lead", text: "I make free stuff for gamers and streamers. Every page, bot and app you'll see below is mine, built and run by one guy." }),
        h("div", { class: "own-acts" }, h("a", { class: "own-btn hot", href: "#chip", text: "Chip in", onclick: e => { e.preventDefault(); chip.scrollIntoView({ behavior: calm() ? "auto" : "smooth" }); } }), out(X, "Follow me on X", "own-btn"))),
      h("h1", { class: "own-name", "aria-label": "Jacob Lucado" }, letters));

    // ---- one line that says how much there is ----
    const count = h("b", { text: "Hundreds" }), days = h("b", { text: "weeks" });
    const pace = h("section", { class: "own-pace" }, h("p", {}, count, " of updates in ", days, "."), h("p", { class: "own-pace-sub", text: "No company behind it. You tell me what's broken or missing, and I go build it." }));

    // ---- the projects: a stack of posters that slide over each other ----
    const live = h("span", { class: "own-live", hidden: true });
    const poster = (cls, name, text, img, alt, links, extra) => h("article", { class: "own-poster " + cls },
      h("div", { class: "own-poster-text" }, h("h3", { text: name }), h("p", { text }), extra || null, h("div", { class: "own-acts" }, links)),
      h("img", { src: img, alt, width: "1200", height: "630", loading: "lazy" }));
    const work = h("section", { class: "own-work", "aria-label": "My projects" },
      poster("ice", "Steam Value Checker", "Tells you what your Steam library is worth and pings you the second a wishlist game drops. A Discord bot and the site you're on right now.", "/preview.jpg", "Steam Value Checker: price your library and get sale alerts",
        [cfg.inviteUrl ? out(cfg.inviteUrl, "Add it to Discord", "own-btn hot") : null, inn("/#/home", "Look around", "own-btn"), inn("/android", "Get the Android app", "own-btn")], live),
      poster("violet", "Streamify", "Your chat picks the music. Song requests, now playing overlays and full-screen visuals for Twitch streamers, from the app you already listen in.", "/page-streamify.jpg", "Streamify: your chat picks the music",
        [inn("/streamify", "Get Streamify", "own-btn hot"), inn("/streamify/help/", "How it works", "own-btn")]),
      poster("ember", "Lucado Booster", "Open a game and it's boosted. Close it and your PC goes back to normal. No menus to babysit, and everything it changes can be undone.", "/page-booster.jpg", "Lucado Booster: start a game and it's boosted",
        [inn("/booster", "Get the booster", "own-btn hot")]),
      poster("night", "Lucado Hotel", "A pixel hotel you can live in. Meet people, furnish rooms and play games, right in your browser.", "/owner-hotel.webp", "Lucado Hotel: meet friends, build rooms, play games",
        [out("https://retro.steamvaluechecker.com/", "Check in", "own-btn hot")]),
      poster("sand", "Creator Studio", "Server art, posts and animations in seconds. Pick a game, pick a look, download it.", "/creator-studio-poster.jpg", "Creator Studio: server art, posts and animations in seconds",
        [inn("/creator-studio", "Make something", "own-btn hot")]),
      poster("deep", "FanaticalGrabber", "Pulls every key you own out of Fanatical at once, so you can redeem the whole pile on Steam instead of copying them one by one.", "/grabber-og.png", "FanaticalGrabber exports your keys, Batch Redeem adds them on Steam",
        [inn("/grabber", "Get the extension", "own-btn hot")]));

    // ---- chip in: the filter is the dial ----
    const big = h("output", { class: "own-sum", for: "own-amt" }), pay = out(PAYPAL, "", "own-btn hot big");
    const amt = h("input", { id: "own-amt", type: "range", min: "0", max: String(AMOUNTS.length - 1), step: "1", value: "2", "aria-label": "How much to chip in" });
    const dial = h("img", { class: "own-dial", src: "/owner-filter.webp", alt: "", width: "202", height: "202" });
    const set = () => { const v = AMOUNTS[Number(amt.value)]; big.textContent = "$" + v; amt.setAttribute("aria-valuetext", `$${v}`); pay.textContent = `Send $${v} with PayPal`; pay.href = `${PAYPAL}/${v}USD`; motion.dial = 0.4 + Number(amt.value) * 1.1; big.style.fontVariationSettings = `"wdth" ${60 + Number(amt.value) * 18}`; };
    const share = h("button", { class: "own-line", type: "button" }, h("b", { text: "Show a friend" }), h("span", { text: "Share this page. It costs nothing and helps a lot." }));
    share.addEventListener("click", async () => {
      const url = location.origin + "/owner";
      try { if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title: "Jacob Lucado", url }); await navigator.clipboard.writeText(url); toast("Link copied. Thank you!", "ok"); } catch (e) { if (e?.name !== "AbortError") toast(url); }
    });
    const row = (href, title, text, away) => h("a", { class: "own-line", href: safeHref(href), ...(away ? { target: "_blank", rel: "noopener noreferrer" } : {}) }, h("b", { text: title }), h("span", { text }));
    const vote = h("div", { class: "own-slot" }), wall = h("div", { class: "own-wall", hidden: true });
    const chip = h("section", { class: "own-chip", id: "chip" },
      h("h2", { text: "Like it? Chip in." }),
      h("p", { class: "own-chip-sub", text: "It's all free and stays free. Hosting comes out of my own pocket, so a tip goes toward the server bill and more time to build." }),
      h("div", { class: "own-chip-grid" },
        cfg.tipUrl ? h("div", { class: "own-pay" }, h("div", { class: "own-dial-box" }, dial, big), amt, pay, h("p", { class: "own-fine", text: "PayPal handles the payment. A tip is a gift, not a purchase." })) : null,
        h("div", { class: "own-ways" },
          row("/#/tip", "Get a supporter pass", "A badge, a glowing profile, extra overlay looks and more XP."),
          vote, row("/fortnite", "Use code LUCADO", "Type it in at the Fortnite item shop before you buy."), share)),
      wall);

    const say = h("section", { class: "own-find" }, h("h2", { text: "Come say hi" }),
      h("div", { class: "own-links" }, out(X, "X", "own-big"), out(TWITCH, "Twitch", "own-big"), cfg.supportUrl ? out(cfg.supportUrl, "Discord", "own-big") : null, inn("/support", "Send a message", "own-big")),
      h("p", { class: "own-fine", text: "LucadoOS™ is a trademark of Jacob Lucado." }));

    const page = h("div", { class: "own" }, hero, pace, work, chip, say);
    app.replaceChildren(page);
    amt.addEventListener("input", set);
    const motion = run({ page, hero, face, sky, letters, disc, rev, dial, chip });
    set();

    api("/api/public/owner").then(d => {
      if (!page.isConnected) return;
      count.textContent = d.updates.toLocaleString(); count.nextSibling.textContent = " updates in "; days.textContent = d.days + " days";
      if (d.servers) { live.textContent = `In ${d.servers.toLocaleString()} servers right now`; live.hidden = false; }
      if (d.vote) vote.replaceChildren(row(d.vote, "Vote on Top.gg", "Free, takes ten seconds, and helps people find the bot.", true));
    }).catch(() => { /* the page reads fine without the numbers */ });
    api("/api/public/supporters").then(({ wall: w }) => { if (w.length && page.isConnected) { wall.hidden = false; wall.replaceChildren(h("h3", { text: "Thank you to" }), h("p", { text: w.map(x => x.name).join(", ") })); } }).catch(() => { /* a nicety */ });
  }

  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Everything that moves. One loop, stopped whenever the page is left, hidden or scrolled away. */
  function run({ page, hero, face, sky, letters, disc, rev, dial, chip }) {
    const m = { dial: 0 }, g = sky.getContext("2d"), still = calm(); let W = 0, H = 0, spin = 0, turn = 0, speed = 0, boost = 0, last = 0, mx = 0, my = 0, px = 0, py = 0, seen = true, low = false, box = null, raf = 0;
    const sparks = [], air = [];
    // The name always fills the line: every letter's width is measured once, then the letters trade width with each other so the total never changes.
    const STOPS = [50, 75, 100, 125, 150]; let wide = null, room = 0;
    const measure = () => { const fs = parseFloat(getComputedStyle(letters[0]).fontSize) || 100; room = letters[0].parentElement.clientWidth * 0.965 / fs; wide = letters.map(l => STOPS.map(v => { l.style.fontVariationSettings = `"wdth" ${v}, "wght" 900`; return l.getBoundingClientRect().width / fs; })); };
    const em = (i, v) => { const k = Math.min(3, Math.max(0, Math.floor((v - 50) / 25))), t = (v - STOPS[k]) / 25; return wide[i][k] * (1 - t) + wide[i][k + 1] * t; };
    const name = b => {
      if (!wide) return; const w = letters.map((_, i) => 1 + 0.4 * Math.sin(b - i * 0.95) + (mx && my > H * 0.55 ? 0.4 * Math.exp(-(((i + 0.5) / letters.length - mx / W) ** 2) / 0.02) : 0)), at = (k, i) => Math.max(50, Math.min(150, k * w[i]));
      let lo = 30, hi = 300; for (let n = 0; n < 14; n++) { const k = (lo + hi) / 2; letters.reduce((a, _, i) => a + em(i, at(k, i)), 0) > room ? hi = k : lo = k; }
      letters.forEach((l, i) => { l.style.fontVariationSettings = `"wdth" ${at(lo, i).toFixed(2)}, "wght" 900`; });
    };
    const size = () => { const r = hero.getBoundingClientRect(), f = face.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; sky.width = Math.round(W * d); sky.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); box = { x: f.left - r.left, y: f.top - r.top, s: face.offsetWidth }; measure(); };
    const spark = s => { const a = Math.PI * (0.55 + Math.random() * 0.95), d = box.s * (0.45 + Math.random() * 0.9); return Object.assign(s, { a, d, v: 0.25 + Math.random() * 0.5, r: 0.8 + Math.random() * 2.4, hot: Math.random() }); };
    function draw(dt, b) {
      g.clearRect(0, 0, W, H); const cx = box.x + box.s * FILTER.x + px * 10, cy = box.y + box.s * FILTER.y + py * 8, R = box.s * 0.096, pull = 0.55 + 0.45 * Math.sin(b) + boost * 2.2;
      const want = Math.round(Math.min(190, W / 6) * (1 + boost)); while (sparks.length < want) sparks.push(spark({})); if (sparks.length > want + 40) sparks.length = want;
      g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      for (const s of sparks) {
        const near = 1 - Math.min(1, s.d / (box.s * 1.3)), ox = cx + Math.cos(s.a) * s.d, oy = cy + Math.sin(s.a) * s.d * 0.86;
        s.d -= (16 + near * near * 420) * s.v * (0.35 + pull) * dt; s.a += (0.12 + near * near * 3.4) * dt * (0.6 + pull);
        const x = cx + Math.cos(s.a) * s.d, y = cy + Math.sin(s.a) * s.d * 0.86;
        if (s.d < R * 0.35) { if (air.length < 160) air.push({ x: box.x + box.s * VENT.x, y: box.y + box.s * VENT.y, vx: 40 + Math.random() * 120 * (1 + boost), vy: 14 + Math.random() * 46, life: 1, r: 1.4 + Math.random() * 3 }); spark(s); continue; }
        g.globalAlpha = Math.min(1, 0.25 + near) * Math.min(1, s.d / R); g.strokeStyle = s.hot > 0.7 ? "#ffd29a" : "#f0682a"; g.lineWidth = s.r; g.beginPath(); g.moveTo(ox, oy); g.lineTo(x + (x - ox) * 2.4, y + (y - oy) * 2.4); g.stroke();
      }
      for (let i = air.length - 1; i >= 0; i--) {
        const p = air[i]; p.life -= dt * 0.55; if (p.life <= 0) { air.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 0.7; p.vy -= 26 * dt; g.globalAlpha = p.life * 0.6; g.fillStyle = "#74d3e6"; g.beginPath(); g.arc(p.x, p.y, p.r * (2.2 - p.life), 0, 7); g.fill();
      }
      g.globalAlpha = 1;
    }
    function frame(t) {
      if (!page.isConnected) return stop(); raf = requestAnimationFrame(frame); if (document.hidden) { last = t; return; }
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t; const b = t / 1000 * 1.25;
      if (seen) {
        boost = Math.max(0, boost - dt * 0.45); speed += ((0.7 + 0.5 * Math.sin(b) + boost * 16) - speed) * Math.min(1, dt * 4); spin += speed * dt;
        px += ((mx ? mx / W - 0.5 : 0) - px) * dt * 4; py += ((my ? my / H - 0.5 : 0) - py) * dt * 4;
        disc.style.transform = `rotate(${spin}rad)`; face.style.transform = `translate3d(${(px * 14).toFixed(2)}px, ${(py * 10 + Math.sin(b) * 5).toFixed(2)}px, 0) rotate(${(px * 1.6 + Math.sin(b) * 0.35 + (boost > 0.05 ? Math.sin(t / 22) * boost * 0.5 : 0)).toFixed(3)}deg)`;
        name(b); draw(dt, b);
      }
      if (low) { turn += m.dial * dt; dial.style.transform = `rotate(${turn}rad)`; }
    }
    const watch = new IntersectionObserver(l => { for (const e of l) { if (e.target === hero) seen = e.isIntersecting; else low = e.isIntersecting; } }), fit = new ResizeObserver(() => { size(); if (still) name(0.6); });
    function stop() { cancelAnimationFrame(raf); watch.disconnect(); fit.disconnect(); }
    size(); name(0.6); fit.observe(hero); document.fonts?.load('900 100px "Anybody"', NAME).then(() => { if (page.isConnected) { size(); name(0.6); } }).catch(() => {});
    if (still) return m; // no motion asked for: the drawing, the name and the page, all standing still
    watch.observe(hero); watch.observe(chip);
    hero.addEventListener("pointermove", e => { if (e.pointerType === "touch") return; const r = hero.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; }); hero.addEventListener("pointerleave", () => { mx = my = 0; });
    rev.addEventListener("click", () => { boost = Math.min(1.6, boost + 1); });
    raf = requestAnimationFrame(frame); return m;
  }
  root.OwnerUI = { view };
})(window);
