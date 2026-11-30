// The public Commands page: every slash command the bot has, searchable, with a copy button on each.
// app.js hands over its helpers (ctx) and calls CommandsUI.view(ctx).
(function (root) {
  "use strict";
  const KINDS = ["Games & deals", "You", "Play together", "Your server", "Server managers", "Music", "The bot"];
  const ICON = { "Games & deals": "🎮", You: "🙋", "Play together": "🤝", "Your server": "🏠", "Server managers": "🛠️", Music: "🎵", "The bot": "🤖" };
  const AREA = { main: "Everyday", lfg: "Looking for group", santa: "Secret Santa", serverlist: "Server list", saleprep: "Sale prep", mydata: "My data", alertchannel: "Alert channel", rolemenu: "Role menus", autodj: "Auto DJ" };
  const areaName = a => AREA[a] || a.charAt(0).toUpperCase() + a.slice(1);

  async function view(ctx) {
    const { api, app, h, toast } = ctx;
    const shell = h("div", { class: "cmdx" });
    app.replaceChildren(shell);
    let d;
    try { d = await api("/api/public/commands"); } catch (e) { shell.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
    const all = d.commands;
    let term = new URLSearchParams(location.search).get("q") || "", kind = "";

    async function copy(text, btn) {
      try { await navigator.clipboard.writeText(text); }
      catch {
        const t = h("textarea", { class: "sr-only" }); t.value = text; document.body.append(t); t.select();
        try { document.execCommand("copy"); } finally { t.remove(); }
      }
      btn.classList.add("done"); btn.textContent = "Copied";
      setTimeout(() => { btn.classList.remove("done"); btn.textContent = "Copy"; }, 1400);
      toast(`Copied ${text.trim()}. Paste it in Discord and fill in the rest.`, "ok");
    }

    function row(c) {
      const btn = h("button", { type: "button", class: "cmdx-copy", text: "Copy", "aria-label": "Copy " + c.cmd });
      btn.addEventListener("click", e => { e.stopPropagation(); copy(c.cmd + " ", btn); });
      const opts = c.options.length ? h("div", { class: "cmdx-opts" }, c.options.map(o =>
        h("div", { class: "cmdx-opt" }, h("code", { class: o.required ? "req" : "", text: o.required ? `<${o.name}>` : `[${o.name}]` }),
          h("span", { text: o.desc + (o.choices.length ? ` (${o.choices.join(", ")})` : "") })))) : null;
      return h("article", { class: "cmdx-row" },
        h("div", { class: "cmdx-main" },
          h("div", { class: "cmdx-line" }, h("code", { class: "cmdx-cmd", text: c.cmd }),
            ...c.options.map(o => h("span", { class: "cmdx-arg" + (o.required ? " req" : ""), title: o.desc, text: o.required ? o.name : o.name + "?" })),
            c.manager ? h("span", { class: "chip warn cmdx-mgr", text: "Managers" }) : null),
          h("p", { class: "cmdx-desc", text: c.desc }), opts,
          c.page ? h("a", { class: "cmdx-dash", href: "/" + c.page, text: "Do this on the dashboard →" }) : null),
        btn);
    }

    const count = h("p", { class: "muted small cmdx-count", role: "status" });
    const list = h("div", { class: "cmdx-list" });
    const chips = h("div", { class: "cmdx-chips", role: "group", "aria-label": "Show commands for" });
    const chip = (k, label) => {
      const b = h("button", { type: "button", class: "cmdx-chip" + (kind === k ? " on" : ""), "aria-pressed": String(kind === k) }, label);
      b.addEventListener("click", () => { kind = kind === k ? "" : k; draw(); });
      return b;
    };
    function draw() {
      chips.replaceChildren(chip("", "All"), ...KINDS.filter(k => all.some(c => c.kind === k)).map(k => chip(k, `${ICON[k]} ${k}`)));
      const q = term.trim().toLowerCase().replace(/^\//, "");
      const words = q.split(/\s+/).filter(Boolean);
      const hit = c => !words.length || words.every(w => (c.cmd + " " + c.desc + " " + c.options.map(o => o.name + " " + o.desc).join(" ")).toLowerCase().includes(w));
      const shown = all.filter(c => (!kind || c.kind === kind) && hit(c));
      count.textContent = shown.length === all.length ? `${all.length} commands` : `${shown.length} of ${all.length} commands`;
      if (!shown.length) {
        list.replaceChildren(h("div", { class: "gv-empty" }, h("span", { text: "🔎" }), h("h3", { text: "Nothing matches that" }), h("p", { class: "muted", text: "Try a shorter word, like \"wishlist\" or \"giveaway\"." })));
        return;
      }
      const groups = [];
      for (const c of shown) {
        const key = c.hub + "|" + (c.area || "main");
        let g = groups.find(x => x.key === key);
        if (!g) groups.push(g = { key, kind: c.kind, hub: c.hub, area: c.area, items: [] });
        g.items.push(c);
      }
      list.replaceChildren(...KINDS.filter(k => groups.some(g => g.kind === k)).map(k => h("section", { class: "cmdx-kind" },
        h("h2", { class: "cmdx-kind-h" }, h("span", { text: ICON[k] }), k),
        ...groups.filter(g => g.kind === k).map(g => h("div", { class: "cmdx-group" },
          h("h3", { class: "cmdx-group-h" }, h("code", { text: "/" + g.hub }), g.area ? h("span", { text: " · " + areaName(g.area) }) : null),
          ...g.items.map(row))))));
    }
    const search = h("input", { type: "search", class: "fd-search cmdx-search", placeholder: "Search commands, like \"wishlist\" or \"giveaway\"", "aria-label": "Search commands", value: term });
    search.addEventListener("input", () => {
      term = search.value; draw();
      try { const u = new URL(location.href); if (term) u.searchParams.set("q", term); else u.searchParams.delete("q"); history.replaceState(history.state, "", u); } catch { /* fine without */ }
    });
    const hubs = new Set(all.map(c => c.hub)).size;
    shell.append(
      h("div", { class: "gv-hero cmdx-hero" }, h("span", { class: "gv-orb o1" }), h("span", { class: "gv-orb o2" }),
        h("div", { class: "gv-hero-in" }, h("p", { class: "gv-eyebrow", text: "⌨️ Slash commands" }), h("h1", { text: "Every command" }),
          h("p", { class: "gv-sub", text: "Everything the bot can do in Discord. Find a command, press Copy, paste it in any channel and Discord fills in the rest." }),
          h("div", { class: "gv-stats" }, h("div", { class: "gv-stat" }, h("b", { text: String(all.length) }), h("span", { text: "commands" })),
            h("div", { class: "gv-stat" }, h("b", { text: String(hubs) }), h("span", { text: "menus" }))))),
      h("div", { class: "cmdx-tools" }, search, chips, count),
      h("p", { class: "muted small cmdx-tip" }, "Tip: most menus have a ", h("code", { text: "menu" }), " command, like ", h("code", { text: "/server menu" }), ", that opens a panel where you can pick and run anything without typing."),
      list);
    draw();
  }
  root.CommandsUI = { view };
})(window);
