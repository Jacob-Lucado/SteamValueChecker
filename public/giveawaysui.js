// The public Giveaways page: every giveaway running in the servers that list themselves, with a join button on each card.
// app.js hands over its helpers (ctx) and calls LiveGiveawaysUI.view(ctx).
(function (root) {
  "use strict";
  const KINDS = [["all", "Everything"], ["soon", "Ending soon"], ["mine", "Entered"], ["wishlist", "Wishlist raffles"], ["network", "Network-wide"], ["key", "Game keys"], ["nitro", "Nitro"], ["gift", "Gift cards"], ["cash", "Cash & other"]];
  const SORTS = [["end", "Ending soonest"], ["prizes", "Most prizes"], ["odds", "Best odds"], ["new", "Most popular"]];

  /** "2d 4h", "3h 12m", "4m 08s": the biggest two units, so it stays short. */
  function left(ms) {
    if (ms <= 0) return "Ending…";
    const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), hr = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    if (d) return `${d}d ${hr}h`;
    if (hr) return `${hr}h ${String(m).padStart(2, "0")}m`;
    return `${m}m ${String(sec).padStart(2, "0")}s`;
  }
  const since = ms => { const m = Math.round(ms / 60000), n = m < 60 ? [m, "minute"] : m < 2880 ? [Math.round(m / 60), "hour"] : [Math.round(m / 1440), "day"]; return m < 2 ? "just now" : `${n[0]} ${n[1]}${n[0] === 1 ? "" : "s"} ago`; };
  const kindOf = g => {
    const t = (g.theme || "").toLowerCase();
    return t.includes("nitro") ? "nitro" : t.includes("gift") ? "gift" : t.includes("money") || t.includes("other") ? "cash" : "key";
  };
  const oddsText = g => (g.entries ? `${g.entries.toLocaleString()} entered · ~${odds(g)}% to win` : "No entries yet. Be the first!");
  const odds = g => (g.entries ? Math.min(100, Math.round(g.prize_count / g.entries * 100)) : 100);

  /** A short burst of paper confetti from a spot on the page. Skipped when the visitor asked for less motion. */
  function confetti(from) {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = from.getBoundingClientRect(), layer = document.createElement("div");
    layer.className = "gv-confetti"; layer.setAttribute("aria-hidden", "true");
    const colors = ["#4da3ff", "#7c6cff", "#3ddc97", "#f2b84b", "#ff6b9a", "#ffffff"];
    for (let i = 0; i < 46; i++) {
      const p = document.createElement("i"), a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 190;
      p.style.left = r.left + r.width / 2 + "px"; p.style.top = r.top + r.height / 2 + "px";
      p.style.background = colors[i % colors.length];
      p.style.setProperty("--dx", Math.cos(a) * v + "px"); p.style.setProperty("--dy", Math.sin(a) * v - 120 + "px");
      p.style.setProperty("--rot", Math.round(Math.random() * 720 - 360) + "deg");
      p.style.animationDelay = Math.random() * 90 + "ms";
      layer.append(p);
    }
    document.body.append(layer);
    setTimeout(() => layer.remove(), 1800);
  }

  async function view(ctx) {
    const { api, app, ext, h, toast } = ctx;
    const shell = h("div", { class: "gv" });
    app.replaceChildren(shell);
    shell.append(h("div", { class: "gv-hero" }, h("div", { class: "gv-hero-in" }, h("p", { class: "gv-eyebrow", text: "🎁 Live right now" }), h("h1", { text: "Giveaways" }), h("p", { class: "gv-sub", text: "Free games, Nitro and more from the servers that use Steam Value Checker. Pick one and join in a click." }))), h("p", { class: "muted", text: "Loading…" }));
    let d;
    try { d = await api("/api/public/giveaways"); } catch (e) { shell.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }

    let kind = "all", sort = "end", term = "", clock = null;
    const stat = (n, label) => h("div", { class: "gv-stat" }, h("b", { text: n.toLocaleString() }), h("span", { text: label }));
    const hero = h("div", { class: "gv-hero" }, h("span", { class: "gv-orb o1" }), h("span", { class: "gv-orb o2" }), h("span", { class: "gv-orb o3" }),
      h("div", { class: "gv-hero-in" }, h("p", { class: "gv-eyebrow", text: "🎁 Live right now" }), h("h1", { text: "Giveaways" }),
        h("p", { class: "gv-sub", text: "Free games, Nitro and more from the servers that use Steam Value Checker. Pick one and join in a click." }),
        h("div", { class: "gv-stats" }, stat(d.stats.live, d.stats.live === 1 ? "live giveaway" : "live giveaways"), stat(d.stats.prizes, d.stats.prizes === 1 ? "prize up for grabs" : "prizes up for grabs"), stat(d.stats.entries, d.stats.entries === 1 ? "entry so far" : "entries so far"), stat(d.stats.servers, d.stats.servers === 1 ? "server" : "servers"))));
    const search = h("input", { type: "search", class: "fd-search gv-search", placeholder: "Search games, prizes or servers", "aria-label": "Search giveaways" });
    const sorter = h("select", { class: "gv-sort", "aria-label": "Sort giveaways" }, SORTS.map(([v, l]) => h("option", { value: v, text: l })));
    const chips = h("div", { class: "gv-chips", role: "group", "aria-label": "Filter giveaways" });
    const grid = h("div", { class: "gv-grid" });
    const soonBox = h("div", { class: "gv-soon" });

    function card(g) {
      const el = h("article", { class: "gv-card" + (g.mine ? " in" : ""), "data-id": g.id });
      if (g.color) el.style.setProperty("--gv", g.color);
      const cover = h("div", { class: "gv-cover" + (g.image ? " has" : "") });
      if (g.image) { const im = h("img", { src: g.image, alt: "", loading: "lazy", referrerpolicy: "no-referrer" }); im.addEventListener("error", () => { im.remove(); cover.classList.remove("has"); }); cover.append(im); }
      const icon = g.prizes[0]?.icon || "🎉";
      cover.append(h("span", { class: "gv-icon", text: icon }), h("span", { class: "gv-clock", "data-end": g.ends_at, text: left(g.ends_at - d.now) }));
      if (g.wishlist) cover.append(h("span", { class: "gv-ribbon wish", text: "📜 Wishlist raffle" }));
      else if (g.network) cover.append(h("span", { class: "gv-ribbon", text: "Network-wide" }));
      const who = g.network ? (g.host || "Steam Value Checker") : (g.server?.name || "A server");
      const badge = h("div", { class: "gv-server" }, g.server?.icon && !g.network
        ? h("img", { src: `https://cdn.discordapp.com/icons/${g.server.id}/${g.server.icon}.png?size=64`, alt: "", loading: "lazy", referrerpolicy: "no-referrer" })
        : h("span", { class: "gv-av", text: who.slice(0, 1).toUpperCase() }), h("span", { text: who }));
      const prizes = h("div", { class: "gv-prizes" }, g.prizes.slice(0, 4).map(p => h("span", { class: "gv-chip", text: `${p.icon} ${p.label}` })), g.prize_count > 4 ? h("span", { class: "gv-chip more", text: `+${g.prize_count - 4} more` }) : null);
      const bossBox = g.boss ? h("div", { class: "gv-boss" }, h("b", { text: `👹 ${g.boss.name}` }), h("span", { class: "gv-hp" }, (() => { const i = h("i"); i.style.width = Math.max(0, Math.round(g.boss.hp / g.boss.max * 100)) + "%"; return i; })()), h("span", { class: "muted small", text: `${g.boss.hp} / ${g.boss.max} HP · every hit is an entry` })) : null;
      const rules = g.rules.length ? h("ul", { class: "gv-rules" }, g.rules.map(r => h("li", {}, h("span", { text: r.icon }), " " + r.text))) : h("p", { class: "gv-open", text: "✅ Open to everyone in the server." });
      // Wishlist raffles: one tap puts the game on your wishlist (you also get its sale alerts), then you can enter.
      let wishBox = null;
      if (g.wishlist) {
        wishBox = h("div", { class: "gv-wish" + (g.wishlisted ? " done" : "") }, h("span", { text: "📜" }), h("span", {}, g.wishlisted ? "On your wishlist: " : "Wishlist ", h("b", { text: g.wishlist }), g.wishlisted ? " ✓" : " to enter"));
        if (d.signedIn && !g.wishlisted) {
          const add = h("button", { class: "btn gray small", type: "button", text: "Add to my wishlist" });
          add.addEventListener("click", async () => {
            add.disabled = true;
            try { await api("/api/wishlist/add", { title: g.wishlist }); g.wishlisted = true; wishBox.classList.add("done"); wishBox.replaceChildren(h("span", { text: "📜" }), h("span", {}, "On your wishlist: ", h("b", { text: g.wishlist }), " ✓")); toast("Added to your wishlist. Now you can enter.", "ok"); }
            catch (e) { add.disabled = false; toast(e.message, "error"); }
          });
          wishBox.append(add);
        }
      }
      const steps = g.steps.length ? h("div", { class: "gv-steps" }, h("b", { text: "Before you enter" }), g.steps.map(s => ext(s.url, s.label, "gv-step"))) : null;
      const meter = h("div", { class: "gv-meter", title: "Rough chance for one entry" }, h("span", { class: "gv-bar" }, (() => { const i = h("i"); i.style.width = odds(g) + "%"; return i; })()), h("span", { class: "gv-odds", text: oddsText(g) }));
      const status = h("p", { class: "gv-status", role: "status" });
      const btn = h("button", { class: "btn gv-join", type: "button" });
      const paint = () => {
        el.classList.toggle("in", Boolean(g.mine));
        if (g.yours) { btn.textContent = "You're hosting this"; btn.disabled = true; return; }
        btn.textContent = g.boss ? (g.mine ? `⚔️ Attack again (${g.mine.entries} entr${g.mine.entries === 1 ? "y" : "ies"})` : "⚔️ Attack") : g.mine ? "✓ You're in · Leave" : (g.button || "Enter giveaway");
        btn.classList.toggle("gray", Boolean(g.mine)); btn.classList.toggle("blue", !g.mine);
        meter.querySelector(".gv-odds").textContent = oddsText(g);
        meter.querySelector(".gv-bar i").style.width = odds(g) + "%";
      };
      let action;
      if (!d.signedIn) action = h("a", { class: "btn blue gv-join", href: "/auth/login", text: "Sign in with Discord to enter" });
      else {
        paint();
        btn.addEventListener("click", async () => {
          btn.disabled = true; status.textContent = ""; status.className = "gv-status";
          try {
            const r = await api("/api/public/giveaways/enter", { id: g.id });
            g.entries = r.total;
            if (r.boss) {
              g.mine = { entries: r.entries }; if (g.boss) g.boss.hp = r.hp;
              const bar = bossBox?.querySelector(".gv-hp i"); if (bar) bar.style.width = Math.max(0, Math.round(r.hp / r.max * 100)) + "%";
              const txt = bossBox?.querySelector(".muted"); if (txt) txt.textContent = `${r.hp} / ${r.max} HP · every hit is an entry`;
              status.textContent = r.defeated ? "💀 You landed the final blow! Winners are being drawn." : `${r.crit ? "💥 Critical hit!" : "⚔️ Hit!"} ${r.hp} HP left. You have ${r.entries} entries.`; status.classList.add("ok");
            } else if (r.status === "entered") {
              g.mine = { entries: r.entries }; confetti(btn);
              status.textContent = r.entries > 1 ? `You're in with ${r.entries} entries. Good luck!` : "You're in. Good luck!"; status.classList.add("ok");
            } else { g.mine = null; status.textContent = "You left this giveaway."; }
          } catch (e) { status.textContent = e.message; status.classList.add("bad"); toast(e.message, "error"); }
          finally { if (!g.yours) btn.disabled = false; paint(); }
        });
        action = btn;
      }
      el.append(cover, h("div", { class: "gv-body" }, badge, h("h3", { text: g.title }), g.game && g.game !== g.title ? h("p", { class: "gv-game", text: g.game }) : null, prizes,
        g.description ? h("p", { class: "gv-desc", text: g.description }) : null, bossBox, wishBox, rules, steps, meter, action, status,
        g.server?.invite && !g.network ? h("p", { class: "gv-invite" }, ext(g.server.invite, "Join this server", "gv-link")) : null));
      return el;
    }

    /** The logo coin hidden in Hometown, while there's one to find. */
    function coinCard() {
      const c = d.coin; if (!c) return null;
      const prize = c.game ? h("b", { class: "gv-coin-win", text: c.game }) : null;
      return h("section", { class: "gv-coin" }, h("div", { class: "gv-coin-face", "aria-hidden": "true" }, h("img", { src: "/creator.png", alt: "" })),
        h("div", { class: "gv-coin-say" }, h("h2", { text: "There's a coin hidden in Hometown" }),
          h("p", {}, prize ? "The first to touch it wins " : c.credits ? `Whoever touches it gets ${c.credits.toLocaleString()} credits. ` : "Find it and there's a prize in it for you. ", prize, prize ? (c.credits ? ` and ${c.credits.toLocaleString()} credits. ` : ". ") : "", "It's somewhere in Hometown, our free 3D island game. It could be up a mountain, down a mine, or on another planet altogether. Nothing to install."), c.clue ? h("p", {}, h("b", { text: "Latest clue: " }), c.clue) : null,
          h("div", { class: "gv-coin-go" }, h("a", { class: "btn", href: d.signedIn ? `/town/${c.island}` : `/auth/login?next=town-${c.island}`, text: d.signedIn ? "Join the hunt" : "Sign in and join the hunt" }), h("span", { class: "small", text: `${c.online ? `${c.online} ${c.online === 1 ? "person" : "people"} there now` : "Nobody's looking right now"}, hidden ${since(d.now - c.since)}` }))),
        c.image ? h("img", { class: "gv-coin-game", src: c.image, alt: c.game || "", referrerpolicy: "no-referrer" }) : null);
    }
    function visible() {
      const q = term.trim().toLowerCase();
      let list = d.giveaways.filter(g => {
        if (kind === "mine" && !g.mine) return false;
        if (kind === "network" && !g.network) return false;
        if (kind === "wishlist" && !g.wishlist) return false;
        if (kind === "soon" && !(g.ends_at - d.now < 86400_000)) return false;
        if (["key", "nitro", "gift", "cash"].includes(kind) && kindOf(g) !== kind) return false;
        return !q || [g.title, g.game, g.server?.name, g.host, ...g.prizes.map(p => p.label)].some(s => String(s || "").toLowerCase().includes(q));
      });
      const by = { end: (a, b) => a.ends_at - b.ends_at, prizes: (a, b) => b.prize_count - a.prize_count || a.ends_at - b.ends_at, odds: (a, b) => odds(b) - odds(a), new: (a, b) => b.entries - a.entries };
      return list.sort(by[sort]);
    }
    function draw() {
      chips.replaceChildren(...KINDS.filter(([k]) => k !== "mine" || d.signedIn).map(([k, l]) => {
        const b = h("button", { type: "button", class: "gv-fchip" + (k === kind ? " on" : ""), "aria-pressed": String(k === kind), text: l });
        b.addEventListener("click", () => { kind = k; draw(); }); return b;
      }));
      const list = visible();
      grid.replaceChildren(...(list.length ? list.map(card) : [h("div", { class: "gv-empty" }, h("span", { text: d.giveaways.length ? "🔍" : "🎈" }), h("h3", { text: d.giveaways.length ? "Nothing matches that" : "No giveaways running right now" }),
        h("p", { class: "muted", text: d.giveaways.length ? "Try another filter or clear the search." : "Servers start new ones all the time. Check back soon, or look at what's coming up below." }))]));
    }
    function drawSoon() {
      if (!d.upcoming.length) { soonBox.replaceChildren(); return; }
      soonBox.replaceChildren(h("h2", { text: "Starting soon" }), h("div", { class: "gv-soon-row" }, d.upcoming.map(g => {
        const c = h("div", { class: "gv-mini" }, h("span", { class: "gv-mini-i", text: g.prizes[0]?.icon || "🎉" }), h("div", {}, h("b", { text: g.title }), h("span", { class: "muted small", text: `${g.network ? (g.host || "Network-wide") : (g.server?.name || "A server")} · starts ${new Date(g.starts_at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` })));
        if (g.color) c.style.setProperty("--gv", g.color); return c;
      })));
    }
    // Wins people confirmed lately: the quickest way to show this isn't a scam.
    function drawRedeemed() {
      if (!d.redeemed?.length) return null;
      const ago = t => { const m = Math.max(1, Math.round((d.now - t) / 60000)); return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
      return h("section", { class: "gv-won" }, h("div", { class: "gv-won-head" }, h("h2", { text: "✅ Recently redeemed" }),
        h("span", { class: "muted small", text: d.redeemedTotal > d.redeemed.length ? `${d.redeemedTotal.toLocaleString()} prizes confirmed by winners so far` : "Confirmed by the winners themselves" })),
        h("div", { class: "gv-won-row" }, d.redeemed.map(r => h("div", { class: "gv-won-item" },
          r.server?.icon ? h("img", { src: `https://cdn.discordapp.com/icons/${r.server.id}/${r.server.icon}.png?size=64`, alt: "", loading: "lazy", referrerpolicy: "no-referrer" }) : h("span", { class: "gv-av", text: r.icon }),
          h("div", {}, h("b", { text: `${r.icon} ${r.label}` }), h("span", { class: "muted small", text: `${r.from} · ${ago(r.at)}${r.proof ? " · 📸 proof" : ""}` }))))));
    }
    search.addEventListener("input", () => { term = search.value; draw(); });
    sorter.addEventListener("change", () => { sort = sorter.value; draw(); });
    const controls = d.giveaways.length > 1 ? [h("div", { class: "gv-bar-row" }, search, sorter), chips] : [];
    const how = h("section", { class: "gv-how" }, h("h2", { text: "How it works" }), h("div", { class: "gv-how-grid" },
      [["1", "Pick a giveaway", "Everything here is live in a server that uses Steam Value Checker. Filter by prize, ending soon or wishlist raffles."],
        ["2", "Enter right here", "Sign in with Discord and press enter. The server's own rules still apply, and for a server giveaway you join the server first."],
        ["3", "Win and claim", "When the timer runs out, winners are drawn at random and get a Discord message with a Claim button for their key."]]
        .map(([n, t, x]) => h("div", { class: "gv-how-step" }, h("span", { class: "gv-how-n", text: n }), h("h3", { text: t }), h("p", { class: "muted", text: x })))),
      h("div", { class: "gv-host" }, h("div", {}, h("h3", { text: "Run giveaways in your own server" }), h("p", { class: "muted", text: "Game keys, Nitro and gift cards, role and region rules, wishlist raffles for indie devs, and claims that stay private. Your giveaways show up here too once your server is in the community directory." })),
        h("a", { class: "btn blue", href: "/servers", text: "Add the bot" })));
    shell.replaceChildren(hero, coinCard(), ...controls, grid, soonBox, drawRedeemed(), how,
      d.signedIn ? null : h("p", { class: "gv-foot muted", text: "Sign in with Discord to join. Entering uses the same rules as the button in Discord, so a server's roles and requirements still apply." }));
    draw(); drawSoon();

    // One timer for every countdown on the page; it stops by itself once the page has been replaced.
    let skew = Date.now() - d.now;
    clock = setInterval(() => {
      if (!shell.isConnected) { clearInterval(clock); return; }
      const t = Date.now() - skew;
      for (const el of shell.querySelectorAll(".gv-clock")) { const ms = Number(el.dataset.end) - t; el.textContent = left(ms); el.classList.toggle("hot", ms < 3600_000); }
    }, 1000);
  }
  root.LiveGiveawaysUI = { view };
})(window);
