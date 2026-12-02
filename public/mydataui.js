// My data: what the bot keeps about you, where you're signed in, what's linked, privacy switches,
// clearing one thing at a time, a full download, and deleting everything.
// app.js hands over its helpers (ctx) and calls MyDataUI.view(ctx).
(function (root) {
  "use strict";
  const n = v => Number(v || 0).toLocaleString("en-US");
  const ago = t => {
    if (!t) return "";
    const d = Math.max(0, Date.now() - t), m = Math.round(d / 60000), hr = Math.round(m / 60), day = Math.round(hr / 24);
    return m < 2 ? "just now" : m < 60 ? `${m} minutes ago` : hr < 36 ? `${hr} hours ago` : day < 60 ? `${day} days ago` : new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  };

  async function view(ctx) {
    const { api, app, boot, busy, field, h, pageHead, state, toast } = ctx;
    app.replaceChildren(pageHead("My data", "Everything I keep about you, and the switches to change it."), h("p", { class: "muted", text: "Loading…" }));
    let d;
    try { d = await api("/api/mydata"); } catch (e) { app.replaceChildren(pageHead("My data", ""), h("div", { class: "notice warn", text: e.message })); return; }
    const reload = () => view(ctx);
    const section = (icon, title, sub, ...kids) => h("section", { class: "panel md-sec" }, h("div", { class: "md-sec-head" }, h("span", { class: "md-ic", "aria-hidden": "true", text: icon }), h("div", {}, h("h2", { text: title }), sub ? h("p", { class: "muted small", text: sub }) : null)), ...kids);

    // ---- at a glance ----
    const areas = d.groups.length;
    const hero = h("div", { class: "md-hero" },
      h("div", { class: "md-stats" },
        h("div", { class: "md-stat" }, h("b", { text: n(d.total) }), h("span", { text: d.total === 1 ? "thing stored" : "things stored" })),
        h("div", { class: "md-stat" }, h("b", { text: n(areas) }), h("span", { text: areas === 1 ? "area" : "areas" })),
        h("div", { class: "md-stat" }, h("b", { text: n(d.signins.length) }), h("span", { text: d.signins.length === 1 ? "place signed in" : "places signed in" })),
        d.since ? h("div", { class: "md-stat" }, h("b", { text: new Date(d.since).toLocaleDateString(undefined, { month: "short", year: "numeric" }) }), h("span", { text: "member since" })) : null),
      h("div", { class: "md-hero-actions" },
        h("a", { class: "btn blue", href: "/api/mydata/download", text: "⬇ Download everything (JSON)" }),
        h("p", { class: "muted small", text: "Every stored row, area by area. Sign-in keys and other secrets are left out." })));

    // ---- what's stored ----
    const groups = h("div", { class: "md-groups" }, d.groups.map(g => {
      const top = g.items.slice(0, 4), rest = g.items.slice(4);
      const row = i => h("li", {}, h("span", { text: i.label }), h("b", { text: n(i.n) }));
      return h("article", { class: "md-group" },
        h("div", { class: "md-group-head" }, h("span", { class: "md-gic", "aria-hidden": "true", text: g.icon }), h("h3", { text: g.label }), h("span", { class: "md-count", text: n(g.total) })),
        h("ul", { class: "md-list" }, top.map(row)),
        rest.length ? h("details", { class: "md-more" }, h("summary", { text: `${rest.length} more` }), h("ul", { class: "md-list" }, rest.map(row))) : null,
        g.page ? h("a", { class: "md-open small", href: "/" + g.page, text: "Open →" }) : null);
    }));

    // ---- privacy ----
    const P = d.privacy;
    const toggle = (key, on, title, desc, extra) => {
      const box = h("input", { type: "checkbox", class: "md-switch", checked: on, "aria-label": title });
      box.addEventListener("change", async () => {
        box.disabled = true;
        try { await api("/api/mydata/privacy", { key, on: box.checked }); toast(box.checked ? `${title}: on.` : `${title}: off.`, "ok"); }
        catch (e) { box.checked = !box.checked; toast(e.message, "error"); }
        box.disabled = false;
      });
      return h("label", { class: "md-toggle" }, h("div", {}, h("b", { text: title }), h("span", { class: "muted small", text: desc }), extra || null), box);
    };
    const privacy = h("div", { class: "md-toggles" },
      toggle("profile", P.profile.on, "Public profile page", P.profile.slug ? `Anyone with the link can see it: ${location.host}/u/${P.profile.slug}` : "You haven't picked a link yet.",
        P.profile.slug ? null : h("a", { class: "small", href: "/profile", text: "Set it up on the Profile page →" })),
      toggle("feed", P.feed, "Show my activity in the feed", "Finished games and rare achievements show up for people who follow you."),
      toggle("guestbook", P.guestbook, "Let people sign my guestbook", "Visitors to your profile page can leave a short message."),
      toggle("share", P.share, "Count me in group stats", "Group alerts (\"3 members are watching…\") and the savings leaderboard. Only your name, game count and percent saved."),
      toggle("nowplaying", P.nowplaying, "Show what I'm playing", "Your current game on your server's Now playing board. Needs Steam linked."),
      toggle("dm", P.dm, "DMs for social updates", "Follows, guestbook messages and replies come by Discord DM, not just to Notifications."));

    // ---- where you're signed in ----
    const signins = h("ul", { class: "md-rows" }, d.signins.map(x => {
      const out = x.current ? h("span", { class: "chip ok", text: "This browser" }) : h("button", { type: "button", class: "btn gray small", text: "Sign out" });
      if (!x.current) out.addEventListener("click", () => busy(out, async () => { await api("/api/mydata/signout", { id: x.id }); toast(`Signed out of ${x.device}.`, "ok"); reload(); }));
      return h("li", { class: "md-row" }, h("span", { class: "md-dev", "aria-hidden": "true", text: x.kind === "phone" ? "📱" : "💻" }),
        h("div", {}, h("b", { text: x.device }), h("span", { class: "muted small", text: x.since ? `Signed in ${ago(x.since)}` : "Signed in before this list existed" })), out);
    }));
    const others = d.signins.filter(x => !x.current).length;
    const allOut = others ? h("button", { type: "button", class: "btn red small", text: `Sign out everywhere else (${others})` }) : null;
    allOut?.addEventListener("click", () => busy(allOut, async () => {
      if (!confirm("Sign out every other browser and phone? This one stays signed in.")) return;
      const r = await api("/api/mydata/signout", { all: true }); toast(`Signed out of ${r.signedOut} other ${r.signedOut === 1 ? "place" : "places"}.`, "ok"); reload();
    }));

    // ---- linked accounts ----
    const L = d.linked;
    const linkRow = (icon, title, status, on, action, label, confirmText, done) => {
      const btn = on && action ? h("button", { type: "button", class: "btn gray small", text: label }) : null;
      btn?.addEventListener("click", () => busy(btn, async () => { if (!confirm(confirmText)) return; await action(); toast(done, "ok"); reload(); }));
      return h("li", { class: "md-row" }, h("span", { class: "md-dev", "aria-hidden": "true", text: icon }), h("div", {}, h("b", { text: title }), h("span", { class: "muted small", text: status })),
        btn || h("span", { class: "chip " + (on ? "ok" : "dim"), text: on ? "Connected" : "Not connected" }));
    };
    const clearIt = what => api("/api/mydata/clear", { what });
    const linked = h("ul", { class: "md-rows" },
      linkRow("🎮", "Steam", L.steam ? `Profile ${L.steam.id}${L.steam.games ? ` · ${n(L.steam.games)} games` : ""}` : "Link it on the Steam account page to price your library.", Boolean(L.steam),
        () => api("/api/steam/unlink", {}), "Unlink", "Unlink your Steam profile? Your library stays; you can link again any time.", "Steam unlinked."),
      linkRow("📺", "Twitch", L.twitch ? `Signed in as ${L.twitch.login}` : "Read from your Discord connections when you use the streamer tools.", Boolean(L.twitch),
        () => api("/api/twitchlink", { action: "remove" }), "Unlink", "Unlink your Twitch account?", "Twitch unlinked."),
      linkRow("🧩", "FanaticalGrabber extension", L.extension ? `${L.extension} ${L.extension === 1 ? "browser" : "browsers"} connected` : "Not connected to any browser.", L.extension > 0,
        () => clearIt("extension"), "Disconnect", "Disconnect the extension everywhere? It'll ask you to connect again.", "Extension disconnected."),
      linkRow("📅", "Calendar feeds", L.calendar ? `${L.calendar} private ${L.calendar === 1 ? "feed link" : "feed links"} in use` : "No calendar app is subscribed.", L.calendar > 0,
        () => clearIt("calendar"), "Revoke", "Revoke your calendar feed links? Calendar apps subscribed to them stop updating.", "Calendar feeds revoked."),
      linkRow("🔔", "Browser notifications", L.push ? `On in ${L.push} ${L.push === 1 ? "browser" : "browsers"}` : "Off everywhere.", L.push > 0,
        () => clearIt("push"), "Turn off", "Turn off browser notifications everywhere?", "Browser notifications turned off."));

    // ---- clear one thing ----
    const clears = h("ul", { class: "md-rows" }, d.clear.map(c => {
      const btn = h("button", { type: "button", class: "btn gray small", text: "Clear", disabled: !c.n });
      btn.addEventListener("click", () => busy(btn, async () => {
        if (!confirm(`Clear your ${c.label.toLowerCase()}? ${c.desc} This can't be undone.`)) return;
        const r = await clearIt(c.id); toast(`Cleared ${n(r.removed)} ${r.removed === 1 ? "item" : "items"}.`, "ok");
        if (c.id === "wishlist" || c.id === "library") state.me.games = 0;
        reload();
      }));
      return h("li", { class: "md-row" }, h("div", {}, h("b", { text: c.label }), h("span", { class: "muted small", text: c.desc })), h("span", { class: "md-n", text: c.n ? n(c.n) : "Empty" }), btn);
    }));

    // ---- delete everything ----
    const confirmIn = h("input", { type: "text", placeholder: "Type DELETE", autocomplete: "off" });
    const del = h("button", { type: "button", class: "btn red", text: "Delete everything", disabled: true });
    confirmIn.addEventListener("input", () => { del.disabled = confirmIn.value.trim() !== "DELETE"; });
    del.addEventListener("click", () => busy(del, async () => {
      await api("/api/mydata/delete", { confirm: confirmIn.value.trim() });
      toast("Deleted. I no longer keep anything about you.", "ok");
      state.me.games = 0; boot();
    }));

    app.replaceChildren(
      pageHead("My data", "Everything I keep about you, and the switches to change it."),
      hero,
      section("🗂️", "What's stored", "Counted live from the database, so it's always the full picture.", d.groups.length ? groups : h("p", { class: "muted", text: "Nothing yet." })),
      h("div", { class: "md-two" },
        section("🔒", "Privacy", "Who sees what. Changes save right away.", privacy),
        h("div", { class: "md-stack" },
          section("💻", "Where you're signed in", "Each browser or phone you've signed in on.", signins, allOut ? h("div", { class: "chips md-foot" }, allOut) : null),
          section("🔗", "Linked accounts", "Other accounts and apps connected to yours.", linked))),
      section("🧹", "Clear one thing", "Wipe just one part and keep the rest.", clears),
      h("section", { class: "panel md-sec md-danger" },
        h("div", { class: "md-sec-head" }, h("span", { class: "md-ic", "aria-hidden": "true", text: "⚠️" }), h("div", {}, h("h2", { text: "Delete everything" }),
          h("p", { class: "muted small", text: "Your wishlist, library, alert history, settings, profile, posts, guides, votes and everything else above. It can't be undone. Copies in backups are gone within 7 days." }))),
        h("div", { class: "md-del" }, field("Type DELETE to confirm", confirmIn), del)));
  }
  root.MyDataUI = { view };
})(window);
