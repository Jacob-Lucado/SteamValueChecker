// The Bundle split page: split a bundle's cost with friends, each paying for the games they want.
// app.js hands over its helpers (ctx) and calls SplitUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx) {
    const { api, app, busy, ext, field, h, pageHead, select, serverPicker, state, toast } = ctx;
    const servers = state.me.servers.filter(g => g.bot !== false);
    app.replaceChildren(pageHead("Bundle split", "One of you buys the bundle, everyone claims the games they want, and each pays their share. Shares follow each game's regular price."));
    if (!servers.length) { app.append(h("div", { class: "empty", text: "Add the bot to a server first." })); return; }
    const guild = serverPicker(servers);
    const list = h("div", { class: "bs-list" }), form = h("div", { class: "panel" });
    const want = new URLSearchParams(location.search).get("split");
    const money = (n, c) => { try { return new Intl.NumberFormat("en-US", { style: "currency", currency: c || "USD" }).format(n); } catch { return n.toFixed(2); } };
    app.append(h("div", { class: "row" }, field("Server", guild)), form, list);

    function card(sp) {
      const act = (btn, action, extra = {}) => busy(btn, async () => { const r = await api("/api/splits/act", { id: sp.id, action, ...extra }); Object.assign(sp, r.split); el.replaceWith(card(sp)); toast(r.got ? `Claimed ${r.got.join(", ")}.` : "Saved.", "ok"); });
      const picks = sp.games.map(g => ({ g, box: h("input", { type: "checkbox", disabled: g.claimed || sp.status !== "open" || sp.buyer }) }));
      const rows = picks.map(({ g, box }) => h("label", { class: "bs-game" + (g.mine ? " mine" : g.claimed ? " taken" : "") }, box, h("span", { class: "bs-title", text: g.title }), h("b", { text: money(g.share, sp.currency) }),
        h("span", { class: "muted small", text: g.mine ? "yours" : g.claimed ? "claimed" : "free" })));
      const buttons = [];
      if (sp.status === "open" && !sp.buyer) {
        const claim = h("button", { class: "btn blue small", type: "button", text: "Claim the ticked games" });
        claim.addEventListener("click", () => act(claim, "claim", { games: picks.filter(p => p.box.checked).map(p => p.g.pos) }));
        buttons.push(claim);
        if (sp.games.some(g => g.mine)) { const d = h("button", { class: "btn gray small", type: "button", text: "Drop my claims" }); d.addEventListener("click", () => act(d, "drop")); buttons.push(d); }
      }
      if (sp.status === "bought" && sp.mine && !sp.buyer) { const p = h("button", { class: "btn " + (sp.mine.paid ? "gray" : "green") + " small", type: "button", text: sp.mine.paid ? "Mark as not paid" : "I've paid" }); p.addEventListener("click", () => act(p, sp.mine.paid ? "unpaid" : "paid")); buttons.push(p); }
      if (sp.buyer && sp.status === "open") { const b = h("button", { class: "btn green small", type: "button", text: "I bought it" }); b.addEventListener("click", () => act(b, "bought")); buttons.push(b); }
      if (sp.buyer && sp.status !== "closed") { const c = h("button", { class: "btn red small", type: "button", text: "Close" }); c.addEventListener("click", () => act(c, "close")); buttons.push(c); }
      const total = sp.mine ? h("p", { class: "bs-owe", text: sp.buyer ? `You're the buyer: you cover ${money(sp.mine.owe, sp.currency)} for the games nobody claimed.` : `Your share: ${money(sp.mine.owe, sp.currency)}${sp.mine.paid ? " · paid ✅" : ""}` }) : null;
      const word = { open: "Claiming", bought: "Bought", closed: "Closed" };
      const el = h("div", { class: "panel bs-card st-" + sp.status + (String(sp.id) === want ? " focus" : "") },
        h("div", { class: "bs-head" }, h("h3", { text: "🧩 " + sp.title }), h("span", { class: "chip", text: word[sp.status] })),
        h("p", { class: "muted small", text: `${money(sp.price, sp.currency)} total · ${sp.games.filter(g => g.claimed).length}/${sp.games.length} claimed · ${sp.claimers} ${sp.claimers === 1 ? "person" : "people"} in` }),
        sp.url ? h("p", {}, ext(sp.url, "See the bundle")) : null, h("div", { class: "bs-games" }, rows), total, h("div", { class: "row" }, buttons));
      return el;
    }
    async function load() {
      list.replaceChildren(h("p", { class: "muted", text: "Loading…" }));
      try {
        const d = await api("/api/splits?guild=" + encodeURIComponent(guild.value));
        list.replaceChildren(...(d.splits.length ? d.splits.map(card) : [h("div", { class: "empty", text: "No splits in this server yet. Start one above, or with /games split in Discord." })]));
        list.querySelector(".focus")?.scrollIntoView({ block: "center" });
      } catch (e) { list.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
    }
    const title = h("input", { type: "text", maxlength: "80", placeholder: "Humble Choice, Fanatical Mystery Bundle…" });
    const price = h("input", { type: "number", min: "0.01", max: "1000", step: "0.01", placeholder: "12.00" });
    const url = h("input", { type: "url", placeholder: "https:// (optional)" });
    const games = h("textarea", { rows: "4", maxlength: "3000", placeholder: "One game per line, or separated by commas" });
    const chan = select([["", "Loading channels…"]], "");
    const loadChannels = () => api("/api/servers/channels?guild=" + encodeURIComponent(guild.value)).then(c => chan.replaceChildren(...c.channels.map(x => h("option", { value: x.id, text: "#" + x.name })))).catch(() => chan.replaceChildren(h("option", { value: "", text: "The bot can't see this server's channels" })));
    const go = h("button", { class: "btn blue", type: "button", text: "Start the split" });
    go.addEventListener("click", () => busy(go, async () => {
      await api("/api/splits", { guild_id: guild.value, channel_id: chan.value, title: title.value, price: Number(price.value), url: url.value, games: games.value });
      toast("Posted. Friends can claim games in Discord or here.", "ok"); title.value = ""; price.value = ""; url.value = ""; games.value = ""; load();
    }));
    form.append(h("h3", { text: "Start a split" }), h("div", { class: "grid two" }, field("Bundle", title), field("Price you'll pay", price), field("Link", url), field("Post it in", chan)), field("Games in the bundle", games), go,
      h("p", { class: "muted small", text: "You buy it and send the keys; the bot only keeps the tally. When you mark it bought, everyone who claimed gets a message with what they owe." }));
    guild.addEventListener("change", () => { load(); loadChannels(); });
    load(); loadChannels();
  }
  root.SplitUI = { view };
})(window);
