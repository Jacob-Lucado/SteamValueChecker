// A page of the dashboard, split out of app.js.
// app.js hands over its helpers (ctx) and calls CommunitiesUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx) {
    const { FEED_STATE, api, app, ext, h, leaderboardPanel, manageRow, navigate, pageHead, toast } = ctx;
    const box = h("div", { class: "muted", text: "Loading…" });
    app.replaceChildren(pageHead("Communities", "Every server the bot is in. Open one to see what its members are up to, or join it."), box);
    try {
      let d = await api("/api/social/servers");
      const q = h("input", { type: "search", class: "fd-search", placeholder: "Find a server", "aria-label": "Find a server" });
      const grid = h("div", { class: "fd-servers" });
      const ago = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
      const wait = ms => { const m = Math.max(1, Math.ceil(ms / 60000)); return `${m} min`; };
      const skew = Date.now() - d.now; // the server's clock vs this one, so countdowns line up
      function bumpBtn(g) {
        if (!g.member || g.nextBump === null) return null;
        const left = g.nextBump ? g.nextBump + skew - Date.now() : 0;
        const b = h("button", { class: "btn small " + (left > 0 ? "gray" : "bump-go"), type: "button", disabled: left > 0, title: "Push this server to the top of the directory. Anyone in it can, once an hour.", text: left > 0 ? `🚀 Bump in ${wait(left)}` : "🚀 Bump" });
        if (left <= 0) b.addEventListener("click", async () => {
          b.disabled = true;
          try {
            const r = await api("/api/social/bump", { guild: g.id });
            toast(r.points ? `Bumped to the top. +${r.points} shop points.` : "Bumped to the top. Anyone can bump again in an hour.", "ok");
            d = await api("/api/social/servers"); draw();
          } catch (e) { toast(e.message, "error"); b.disabled = false; }
        });
        return b;
      }
      const draw = () => {
        const term = q.value.trim().toLowerCase(), t = Date.now() - skew;
        const shown = d.servers.filter(g => !term || g.name.toLowerCase().includes(term) || (g.about || "").toLowerCase().includes(term));
        grid.replaceChildren(...(shown.length ? shown.map(g => {
          const open = h("button", { class: "btn gray small", type: "button", text: "Open feed" });
          open.addEventListener("click", () => { FEED_STATE.scope = "servers"; FEED_STATE.server = g.id; FEED_STATE.game = null; navigate("/feed"); });
          const fresh = g.bumpedAt && t - g.bumpedAt < 6 * 3600_000;
          return h("div", { class: "fd-server-card" + (fresh ? " bumped" : "") }, h("div", { class: "fd-server-top" }, h("div", { class: "fd-av init", text: g.name.slice(0, 1).toUpperCase() }), h("div", { class: "fd-who" }, h("strong", { class: "fd-name", text: g.name }),
            h("span", { class: "muted small", text: [g.members ? `${g.members.toLocaleString()} members` : null, `${g.people} with public pages`, g.active ? `${g.active} active this week` : null].filter(Boolean).join(" · ") }))),
            fresh ? h("span", { class: "fd-bumped", title: `${g.bumps.toLocaleString()} bumps in all` }, `🚀 Bumped ${ago(t - g.bumpedAt)}`) : null,
            g.about ? h("p", { class: "fd-about", text: g.about }) : null, h("div", { class: "fd-actions" }, open, g.invite ? ext(g.invite, "Join", "btn blue small") : null, bumpBtn(g)));
        }) : [h("div", { class: "empty", text: "No servers match that." })]));
      };
      q.addEventListener("input", draw);
      box.className = ""; box.replaceChildren(h("div", { class: "fd-bar" }, q, h("a", { class: "btn gray small", href: "/feed", text: "All servers' feed" })),
        h("p", { class: "muted small fd-bump-tip" }, "Recently bumped servers show first. If you're in a server, bump it here or with ", h("code", { text: "/server bump" }), " once an hour."), grid);
      draw();
      box.append(leaderboardPanel(d.servers));
      if (d.manage.length) box.append(h("div", { class: "panel" }, h("h3", { text: "Your servers" }),
        h("p", { class: "muted small", text: "Servers you manage show up here by default. Add a short description and a Discord invite so people can join, or take the server out of the directory." }), ...d.manage.map(manageRow)));
    } catch (e) { box.className = ""; box.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
  }
  root.CommunitiesUI = { view };
})(window);
