// The public Find players page: looking-for-group posts shared across every server in the LFG network.
// app.js hands over its helpers (ctx) and calls FindPlayersUI.view(ctx).
(function (root) {
  "use strict";
  const when = (t, now) => {
    const ms = t - now;
    if (ms <= 0) return "Starting now";
    const m = Math.round(ms / 60000);
    if (m < 60) return `In ${m} min`;
    const h = Math.round(m / 60);
    if (h < 24) return `In ${h} hour${h === 1 ? "" : "s"}`;
    return new Date(t).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" });
  };
  async function view(ctx) {
    const { api, app, busy, h, toast } = ctx;
    const shell = h("div", { class: "fp" });
    app.replaceChildren(shell);
    let d;
    try { d = await api("/api/public/lfg"); } catch (e) { shell.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
    let term = "";
    const grid = h("div", { class: "fp-grid" });
    const card = p => {
      const full = p.count >= p.slots;
      const seats = h("div", { class: "fp-seats", "aria-label": `${p.count} of ${p.slots} players` }, Array.from({ length: p.slots }, (_, i) => h("span", { class: i < p.count ? "on" : "" })));
      const status = h("p", { class: "fp-status", role: "status" });
      let action;
      if (!d.signedIn) action = h("a", { class: "btn blue", href: "/auth/login", text: "Sign in with Discord to join" });
      else if (p.host) action = h("span", { class: "chip ok", text: "Your group" });
      else {
        action = h("button", { class: "btn " + (p.joined ? "gray" : "green"), type: "button", text: p.joined ? "✓ You're in · Leave" : full ? "Full" : "Join this group", disabled: full && !p.joined });
        action.addEventListener("click", () => busy(action, async () => {
          const r = await api("/api/public/lfg/join", { id: p.id, leave: p.joined });
          p.joined = r.result !== "left"; p.count = r.count;
          status.textContent = p.joined ? "You're in. You'll get a message when it starts." : "You left the group.";
          grid.replaceChild(card(p), el);
          toast(status.textContent, "ok");
        }));
      }
      const el = h("article", { class: "fp-card" + (p.joined ? " in" : "") + (full ? " full" : "") },
        h("div", { class: "fp-top" }, h("span", { class: "fp-when", text: when(p.starts_at, d.now) }), h("span", { class: "fp-server", text: p.server })),
        h("h3", { text: p.game }),
        h("p", { class: "muted small", text: new Date(p.starts_at).toLocaleString([], { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) }),
        p.note ? h("p", { class: "fp-note", text: p.note }) : null,
        h("div", { class: "fp-foot" }, seats, h("span", { class: "muted small", text: `${p.count}/${p.slots}` })), action, status);
      return el;
    };
    const draw = () => {
      const q = term.trim().toLowerCase();
      const list = d.posts.filter(p => !q || p.game.toLowerCase().includes(q) || p.server.toLowerCase().includes(q));
      grid.replaceChildren(...(list.length ? list.map(card) : [h("div", { class: "gv-empty" }, h("span", { text: "🎮" }), h("h3", { text: d.posts.length ? "No groups match that" : "No open groups right now" }),
        h("p", { class: "muted", text: d.posts.length ? "Try another game." : "Post one with /together lfg post network:True in your server, and it shows up here and in every server in the network." }))]));
    };
    const search = h("input", { type: "search", class: "fd-search", placeholder: "Search by game or server", "aria-label": "Search groups" });
    search.addEventListener("input", () => { term = search.value; draw(); });
    shell.append(
      h("div", { class: "gv-hero fp-hero" }, h("span", { class: "gv-orb o1" }), h("span", { class: "gv-orb o2" }),
        h("div", { class: "gv-hero-in" }, h("p", { class: "gv-eyebrow", text: "🌐 LFG network" }), h("h1", { text: "Find players" }),
          h("p", { class: "gv-sub", text: "Groups looking for players across every server that uses Steam Value Checker. Join one and you'll get a message when it starts." }),
          h("div", { class: "gv-stats" }, h("div", { class: "gv-stat" }, h("b", { text: String(d.posts.length) }), h("span", { text: d.posts.length === 1 ? "open group" : "open groups" })),
            h("div", { class: "gv-stat" }, h("b", { text: String(d.servers) }), h("span", { text: d.servers === 1 ? "server in the network" : "servers in the network" }))))),
      d.posts.length > 3 ? search : null, grid);
    draw();
  }
  root.FindPlayersUI = { view };
})(window);
