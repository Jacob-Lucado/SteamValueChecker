// The signed-in home page: your numbers at a glance, games at or near your price, setup, free games, your servers and what's coming up.
// app.js hands over its helpers (ctx) and calls HomeUI.view(ctx).
(function (root) {
  "use strict";
  const n = v => Number(v || 0).toLocaleString("en-US");
  const greet = () => { const hr = new Date().getHours(); return hr < 5 ? "Up late" : hr < 12 ? "Morning" : hr < 17 ? "Afternoon" : "Evening"; };

  async function view(ctx) {
    const { api, app, h, money, newsLink, state, steamArt } = ctx;
    const me = state.me, name = me.user.username;
    const card = (title, link, ...kids) => h("section", { class: "hm-card" }, h("div", { class: "hm-card-head" }, h("h2", { class: "hm-h", text: title }), link ? h("a", { href: link[1], text: link[0] }) : null), ...kids);
    const stat = (href, label, big, sub) => h("a", { class: "hm-stat", href }, h("span", { class: "hm-stat-k", text: label }), h("span", { class: "hm-stat-v", text: big }), h("span", { class: "hm-stat-s" }, ...[].concat(sub)));
    const empty = (text, href, label) => h("div", { class: "hm-empty" }, h("span", { text }), href ? h("a", { class: "btn blue small", href, text: label }) : null);

    // Draw the frame straight away from what we already know, then fill in the slow numbers.
    const head = h("div", { class: "hm-head" },
      h("div", {}, h("h1", { text: `${greet()}, ${name}` }), h("p", { class: "hm-sub" }, h("span", { class: "hm-lead", text: "Checking your prices…" }), newsLink ? [" ", newsLink] : null)),
      h("div", { class: "hm-actions" }, h("a", { class: "btn gray", href: "#/value", text: "Check a price" }), h("a", { class: "btn green", href: "#/wishlist", text: "Add to wishlist" })));
    const stats = h("div", { class: "hm-stats" });
    const hits = h("div", { class: "hm-list" }), near = h("div", { class: "hm-bars" });
    const left = h("div", { class: "hm-col" },
      card("Hit your price", ["All alerts", "#/alerts"], hits),
      card("Getting close", ["Wishlist", "#/wishlist"], near));

    // Setup: a ring and only the next three steps, not the whole list.
    const steps = me.setup || [], done = steps.filter(x => x.done).length, todo = steps.filter(x => !x.done && !x.optional).concat(steps.filter(x => !x.done && x.optional)).slice(0, 3);
    const frac = steps.length ? done / steps.length : 1;
    const setup = todo.length ? h("section", { class: "hm-card" },
      h("div", { class: "hm-setup-top" },
        h("div", { class: "hm-ring", role: "img", "aria-label": `${done} of ${steps.length} done`, style: { background: `conic-gradient(var(--accent-2) ${Math.round(frac * 100)}%, var(--panel-2) 0)` } }),
        h("div", {}, h("h2", { class: "hm-setup-t", text: "Finish setting up" }), h("span", { class: "hm-muted", text: `${done} of ${steps.length} done` }))),
      ...todo.map(x => h("a", { class: "hm-step", href: x.href }, h("span", { text: x.text.replace(/\s*\(optional\)$/, "") }), h("span", { "aria-hidden": "true", text: "→" }))),
      h("a", { class: "hm-small", href: "#/help", text: "All steps and help" })) : null;
    const freeBox = h("div", { class: "hm-list" }, h("p", { class: "hm-muted", text: "Loading…" }));
    const right = h("div", { class: "hm-col" }, setup, card("Free to keep", ["All", "#/free"], freeBox));

    // Your servers: the ones the bot is in that you manage, with what's switched on.
    const mine = (me.servers || []).filter(g => g.bot && g.manageable).slice(0, 3);
    const servers = card("Your servers", ["All servers", "#/servers"], ...(mine.length ? mine.map(g => h("a", { class: "hm-srv", href: `#/servers/${g.id}` },
      g.icon ? h("img", { src: g.icon, alt: "", width: "36", height: "36" }) : h("span", { class: "hm-srv-i", text: g.name.slice(0, 1).toUpperCase() }),
      h("div", {}, h("b", { text: g.name }), h("div", { class: "hm-chips" },
        h("span", { class: "hm-chip " + (g.freeFeed ? "on" : "off"), text: g.freeFeed ? "Free games on" : "Free games off" }),
        h("span", { class: "hm-chip " + (g.saleFeed || g.hotMin ? "on" : "off"), text: g.saleFeed || g.hotMin ? "Deals on" : "Deals off" }),
        g.weeklyDigest ? h("span", { class: "hm-chip on", text: "Weekly digest" }) : null)))) : [empty("Add the bot to a server you run and manage it from here.", state.cfg?.inviteUrl || "#/servers", "Add to a server")]));
    const soonBox = h("div", { class: "hm-list" }, h("p", { class: "hm-muted", text: "Loading…" }));
    const soonCard = card("Coming up", ["Calendar", "#/calendar"], soonBox);

    // Creator Studio: your latest designs and what's scheduled to post
    const studioBox = h("div", { class: "hm-designs" }, h("p", { class: "hm-muted", text: "Loading…" }));
    const studioCard = card("Creator Studio", ["Open the studio", "/creator-studio"], studioBox);
    // New: Streamify, the streamer music app. A banner that links to its page.
    const sfyCard = h("a", { class: "hm-sfy", href: "/streamify" },
      h("img", { src: "/streamify/logo.png", alt: "", width: "56", height: "56" }),
      h("div", {}, h("b", {}, "Streamify ", h("span", { class: "hm-sfy-tag", text: "NEW" })), h("span", { text: "Now playing and Twitch song requests for your stream, with Spotify, YouTube Music or SoundCloud. Free." })),
      h("span", { class: "hm-sfy-go", text: "Check it out →" }));
    Promise.all([api("/api/studio/projects").catch(() => ({ projects: [] })), api("/api/studio/schedule").catch(() => ({ posts: [] }))]).then(([{ projects }, { posts }]) => {
      const tiles = projects.slice(0, 4).map(p => h("a", { class: "hm-design", href: "/creator-studio?design=" + p.id, title: "Open " + p.name },
        p.thumb ? h("img", { src: p.thumb, alt: "" }) : h("span", { text: "✦" }), h("b", { text: p.name })));
      const next = posts.slice(0, 3).map(p => h("div", { class: "hm-sched" }, h("span", { text: "📅" }), h("span", {}, h("b", { text: p.name }), ` · ${p.guild} · ${new Date(p.at).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}${p.repeat !== "once" ? " · " + (p.repeat === "daily" ? "daily" : "weekly") : ""}`)));
      studioBox.replaceChildren(...(tiles.length ? [h("div", { class: "hm-design-row" }, ...tiles)] : [h("p", { class: "hm-muted", text: "Make server icons, emojis, stickers, banners and stream screens, then use them in one click." }), h("a", { class: "btn green small", href: "/creator-studio", text: "Make your first design" })]),
        ...(next.length ? [h("div", { class: "hm-sched-head", text: "Scheduled to post" }), ...next] : []));
    });

    // Newer things worth a look, so people find them without digging through the menu.
    const fresh = (icon, title, text, href) => h("a", { class: "hm-try", href }, h("span", { class: "hm-try-ic", text: icon }), h("b", { text: title }), h("span", { text }));
    const tryCard = card("Try something new", ["What's new", "#/changelog"], h("div", { class: "hm-try-grid" },
      fresh("👹", "Boss fight giveaways", "Your server beats a boss together. Every hit is an entry.", "#/giveaways"),
      fresh("🎁", "Supply crates", "First to grab it wins. Hide one in Hometown or drop it on a raid.", "#/giveaways"),
      fresh("🧩", "Overlay studio", "Song votes, chat walls, timers and more for your stream.", "#/overlays"),
      fresh("🏡", "Hometown", "Your server's own 3D island: storm runs, races, caves and building.", "/town"),
      fresh("🔗", "Short links", "Make svcl.ink links and see who clicked.", "#/links")));
    app.replaceChildren(h("div", { class: "hm" }, head, sfyCard, stats, h("div", { class: "hm-cols" }, left, right), tryCard, h("div", { class: "hm-cols even" }, servers, soonCard), studioCard));

    // Free games come from their own list, already cached for everyone.
    api("/api/free").then(d => {
      const list = (d.platforms || []).flatMap(p => p.games.map(g => ({ ...g, shop: p.shop }))).filter(g => !g.dlc && !g.owned).sort((a, b) => (a.expiry ? Date.parse(a.expiry) : Infinity) - (b.expiry ? Date.parse(b.expiry) : Infinity)).slice(0, 3);
      freeBox.replaceChildren(...(list.length ? list.map(g => h("div", { class: "hm-free" },
        h("div", {}, h("b", { text: g.title }), h("span", { class: "hm-muted", text: `${g.shop}${g.expiry ? " · ends " + new Date(g.expiry).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""}` })),
        h("a", { class: "btn gray small", href: g.url, target: "_blank", rel: "noopener noreferrer", text: "Claim" }))) : [empty("Nothing free right now. I'll post the next one.", "#/free", "Free game alerts")]));
    }).catch(() => freeBox.replaceChildren(empty("Couldn't load free games just now.")));

    // Last time's numbers show at once, and the new ones replace them when they're ready.
    const KEY = "svc_home_" + me.user.id, wait = k => h("div", { class: "hm-wait", "aria-hidden": "true" }, ...Array.from({ length: k }, () => h("i")));
    let had = null; try { had = JSON.parse(localStorage.getItem(KEY)); } catch { /* none kept */ }
    if (had && Date.now() - had.at < 7 * 86400_000) fill(had.d); else { stats.replaceChildren(...Array.from({ length: 4 }, () => h("div", { class: "hm-stat hm-wait" }, h("i"), h("i")))); hits.replaceChildren(wait(2)); near.replaceChildren(wait(2)); }
    for (let i = 0; i < 9 && head.isConnected; i++) {
      let d;
      try { d = await api("/api/home"); }
      catch (e) { if (!had) { head.querySelector(".hm-lead").textContent = e.message; const again = () => h("div", { class: "hm-empty" }, h("span", { text: "This didn't load." }), h("button", { type: "button", class: "btn blue small", text: "Try again", onclick: () => view(ctx) })); stats.replaceChildren(); hits.replaceChildren(again()); near.replaceChildren(again()); soonBox.replaceChildren(empty("Couldn't load your calendar just now.")); } return; }
      if (!head.isConnected) return;
      fill(d, i >= 8);
      if (!d.waiting?.library && !d.waiting?.wishlist) { had = { at: Date.now(), d }; try { localStorage.setItem(KEY, JSON.stringify(had)); } catch { /* no room */ } }
      if (!d.pending) return;
      await new Promise(ok => setTimeout(ok, 2000 + i * 1500));
    }

    function fill(d, last) {
    const lib = d.library, wl = d.wishlist, noLib = d.waiting?.library && !last, noWish = d.waiting?.wishlist && !last;
    if ((noLib || noWish) && had) return; // what's on the screen beats a half answer
    const lead = noWish ? "Checking your prices…" : wl?.atPrice ? `${wl.atPrice} of your games ${wl.atPrice === 1 ? "is" : "are"} at your price right now.` : wl?.count ? "Nothing at your price yet. I'm watching." : "Add a few games to your wishlist and I'll watch the prices.";
    head.querySelector(".hm-lead").textContent = lead;

    stats.replaceChildren(
      noLib ? stat("#/library", "Library worth", "…", "adding it up") : lib ? stat("#/library", "Library worth", money(lib.worth, lib.currency), lib.paid !== null ? ["you paid ", money(lib.paid, lib.currency), lib.savedPct ? [" · ", h("span", { class: "good", text: `${lib.savedPct}% saved` })] : null] : ["across ", n(lib.games), " games"])
        : stat("#/library", "Library", "–", "add your games to price them"),
      stat("#/wishlist", "Wishlist", n(wl?.count ?? me.games ?? 0), wl ? [h("span", { class: wl.atPrice ? "good" : "", text: `${wl.atPrice} at your price` }), ` · ${wl.close} close`] : "nothing yet"),
      stat("#/free", "Free to keep now", state.freeNow !== null && state.freeNow !== undefined ? n(state.freeNow) : "–", "every store, every week"),
      lib ? stat("#/library", "Backlog", n(lib.unplayed), ["never played · ", h("span", { class: "link", text: "pick one for me" })]) : stat("#/steam", "Backlog", "–", "link Steam to see it"));

    if (noWish) { hits.replaceChildren(wait(2)); near.replaceChildren(wait(2)); } else {
    hits.replaceChildren(...(wl?.hits?.length ? wl.hits.map(g => h("div", { class: "hm-hit" },
      steamArt(g.appid, "hm-art", 92, 43, g.itad_id),
      h("div", { class: "hm-hit-t" }, h("b", { text: g.title }), h("span", { class: "hm-muted", text: [g.low ? "Lowest ever" : `${g.discount}% off`, g.shop].filter(Boolean).join(" · ") })),
      h("div", { class: "hm-price" }, h("b", { text: money(g.price, wl.currency) }), g.regular && g.regular > g.price ? h("s", { text: money(g.regular, wl.currency) }) : null),
      g.url ? h("a", { class: "btn green small", href: g.url, target: "_blank", rel: "noopener noreferrer", text: "Get it" }) : null))
      : [empty(wl?.count ? "Nothing has hit your price yet. When something does, it shows up here and in your DMs." : "Your wishlist is empty.", "#/wishlist", wl?.count ? "Adjust targets" : "Add games")]));

    near.replaceChildren(...(wl?.near?.length ? wl.near.map(g => h("div", { class: "hm-near" },
      h("div", { class: "hm-near-t" }, h("span", { class: "t", text: g.title }), h("span", { class: "hm-muted", text: `${money(g.price, wl.currency)} now · target ${typeof g.target === "number" ? money(g.target, wl.currency) : g.target}` })),
      h("div", { class: "hm-bar", role: "img", "aria-label": `${g.pct}% of the way to your price` }, h("i", { style: { width: g.pct + "%" } }))))
      : [empty("Give games a target price and you'll see how close each one is.", "#/wishlist", "Set targets")]));
    }

    const when = (t, allDay) => { const dt = new Date(t); return { day: dt.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase(), num: dt.getDate(), time: allDay ? "All day" : dt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) }; };
    const items = [...(d.soon || []).map(e => ({ t: e.start, title: e.title, sub: [when(e.start, e.allDay).time, e.guild].filter(Boolean).join(" · ") })),
      ...(d.reminders || []).map(r => ({ t: r.due, title: `Reminder: ${r.text}`, sub: when(r.due).time }))].sort((a, b) => a.t - b.t).slice(0, 4);
    soonBox.replaceChildren(...(items.length ? items.map(x => { const w = when(x.t); return h("div", { class: "hm-soon" }, h("div", { class: "hm-date" }, h("span", { text: w.day }), h("b", { text: String(w.num) })), h("div", {}, h("b", { text: x.title }), h("span", { class: "hm-muted", text: x.sub }))); })
      : [empty("Nothing in the next two weeks. Game nights, releases and reminders show up here.", "#/reminders", "Set a reminder")]));
    }
  }
  root.HomeUI = { view };
})(window);
