// The Inventory value page: what your Steam items are worth on the Community Market.
// app.js hands over its helpers (ctx) and calls InventoryUI.view(ctx).
(function (root) {
  "use strict";
  const GAMES = [["cs2", "CS2"], ["tf2", "TF2"], ["dota2", "Dota 2"], ["rust", "Rust"], ["steam", "Steam cards"]];
  const money = c => "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  async function view(ctx) {
    const { api, app, busy, h, pageHead, toast } = ctx;
    const st = { game: "cs2", filter: "" };
    const body = h("div", { class: "muted", text: "Reading your inventory from Steam…" });
    const tabs = h("div", { class: "chips" });
    let poll = null, last = null;
    app.replaceChildren(pageHead("Inventory value", "What your CS2, TF2, Dota 2 and Rust items, and your Steam trading cards, are worth on the Steam Community Market right now."), tabs, body);

    const drawTabs = () => tabs.replaceChildren(...GAMES.map(([k, label]) => h("button", { class: "tab small" + (st.game === k ? " active" : ""), text: label, onclick: () => { st.game = k; load(); } })));
    function draw(d) {
      drawTabs();
      if (!d.linked) {
        body.className = "";
        return body.replaceChildren(h("div", { class: "panel" }, h("h3", { text: "Link your Steam account first" }),
          h("p", { class: "muted", text: "Then set your Steam inventory to Public (Profile > Edit Profile > Privacy Settings) and come back." }),
          h("a", { class: "btn", href: "#/steam", text: "Link Steam" })));
      }
      const v = d.inventory; last = v;
      const search = h("input", { type: "search", placeholder: "Find an item", value: st.filter, "aria-label": "Find an item" });
      const grid = h("div", { class: "inv-grid" });
      const fill = () => {
        const q = st.filter.toLowerCase();
        const list = v.items.filter(it => !q || it.label.toLowerCase().includes(q) || it.type.toLowerCase().includes(q));
        grid.replaceChildren(...(list.length ? list.slice(0, 300).map(it => h("div", { class: "inv-item" + (it.worth === null ? " pending" : "") },
          it.icon ? h("img", { src: it.icon, alt: "", loading: "lazy", width: "96", height: "96" }) : h("div", { class: "inv-noicon" }),
          h("div", { class: "inv-name", text: it.label, style: it.color ? `color:${it.color}` : "" }),
          h("div", { class: "muted small", text: it.type }),
          h("div", { class: "inv-price" }, it.worth === null ? h("span", { class: "muted small", text: "Looking up the price…" })
            : h("span", {}, h("b", { text: money(it.worth) }), it.count > 1 ? h("span", { class: "muted small", text: ` · ${it.count} × ${money(it.each)}` }) : null)))) : [h("p", { class: "muted", text: "Nothing matches that." })]));
      };
      search.addEventListener("input", () => { st.filter = search.value; fill(); });
      const refresh = h("button", { class: "btn gray small", type: "button", text: "Read it again from Steam" });
      refresh.addEventListener("click", () => busy(refresh, async () => { const r = await api("/api/inventory/refresh", { game: st.game }); draw({ ...d, inventory: r.inventory }); toast("Read again from Steam.", "ok"); }));
      const pct = v.kinds ? Math.round((v.priced / v.kinds) * 100) : 100;
      body.className = "";
      body.replaceChildren(
        h("div", { class: "panel inv-hero" },
          h("div", {}, h("div", { class: "muted small", text: v.game.name }), h("div", { class: "inv-total", text: money(v.cents) + (v.waiting ? "+" : "") }),
            h("div", { class: "muted", text: `${v.count.toLocaleString("en-US")} marketable item${v.count === 1 ? "" : "s"} in ${v.kinds} kind${v.kinds === 1 ? "" : "s"} · Steam Market lowest listings, in USD` })),
          h("div", { class: "inv-side" },
            v.waiting ? h("div", {}, h("div", { class: "inv-bar" }, h("i", { style: `width:${pct}%` })), h("div", { class: "muted small", text: `${v.priced} of ${v.kinds} priced. The rest are being looked up now (a few a minute, rarest first), and this page fills in by itself.` }))
              : h("div", { class: "muted small", text: "Every item is priced." }),
            refresh)),
        v.kinds ? h("div", { class: "row" }, search) : null,
        v.kinds ? grid : h("p", { class: "muted", text: "No marketable items in this inventory." }),
        h("p", { class: "muted small", text: "Prices are Steam's lowest current listing for each item, checked at most once a day. Items that can't be sold on the Market aren't counted. In Discord: /me steam inventory." }));
      if (v.kinds) fill();
      clearTimeout(poll);
      if (v.waiting) poll = setTimeout(() => { if (document.body.contains(body) && last === v) load(true); }, 45_000);
    }
    async function load(quiet = false) {
      if (!quiet) { body.className = "muted"; body.textContent = "Reading your inventory from Steam…"; }
      try { draw(await api("/api/inventory?game=" + encodeURIComponent(st.game))); }
      catch (e) { drawTabs(); body.className = ""; body.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
    }
    load();
  }
  root.InventoryUI = { view };
})(window);
