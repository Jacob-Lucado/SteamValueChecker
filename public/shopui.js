// The Server shop page: your points, what's for sale and your orders; managers open the shop and stock it.
// app.js hands over its helpers (ctx) and calls ShopUI.view(ctx).
(function (root) {
  "use strict";
  const ICON = { key: "🎮", role: "🏷️", custom: "🎁" };
  async function view(ctx) {
    const { api, app, busy, field, h, pageHead, select, serverPicker, state, toast } = ctx;
    const servers = state.me.servers.filter(g => g.bot !== false);
    app.replaceChildren(pageHead("Server shop", "Earn points by being around, then spend them on game keys, roles and more that your server stocks."));
    if (state.cfg?.keyShop) app.append(h("p", { class: "muted small" }, "Want to buy a game with money instead? ", h("a", { href: "#/keyshop", text: "Search the Key shop" }), "."));
    if (!servers.length) { app.append(h("div", { class: "empty", text: "Add the bot to a server first." })); return; }
    const guild = serverPicker(servers), out = h("div", { class: "shop" });
    app.append(h("div", { class: "row" }, field("Server", guild)), out);
    const post = (path, body) => api(path, { guild_id: guild.value, ...body });
    let d;

    function reveal(title, code) {
      const box = h("div", { class: "shop-reveal", role: "dialog", "aria-label": "Your key" },
        h("div", { class: "shop-reveal-in" }, h("p", { class: "shop-eyebrow", text: "🎉 It's yours" }), h("h3", { text: title }),
          h("code", { class: "shop-code", text: code }),
          h("div", { class: "row" }, (() => { const b = h("button", { class: "btn blue", type: "button", text: "Copy key" }); b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(code); toast("Copied.", "ok"); } catch { toast("Select the key and copy it.", "warn"); } }); return b; })(),
            (() => { const b = h("button", { class: "btn gray", type: "button", text: "Done" }); b.addEventListener("click", () => box.remove()); return b; })()),
          h("p", { class: "muted small", text: "It's in your Discord DMs too, and under Your orders here." })));
      box.addEventListener("click", e => { if (e.target === box) box.remove(); });
      document.body.append(box);
    }

    function storefront() {
      const w = d.wallet ?? { balance: 0, earned: 0 };
      const hero = h("div", { class: "shop-hero" }, h("div", {}, h("p", { class: "shop-eyebrow", text: "🛍️ " + d.settings.name }), h("h2", { text: `${w.balance.toLocaleString()} points` }),
        h("p", { class: "muted small", text: `${w.earned.toLocaleString()} earned so far · a point for every ${d.settings.rate} XP${d.settings.tourney_win ? ` · ${d.settings.tourney_win} for a tournament win` : ""}` })));
      const items = d.items.length ? h("div", { class: "shop-grid" }, d.items.map(it => {
        const short = w.balance < it.price;
        const b = h("button", { class: "btn " + (it.soldOut ? "gray" : short ? "gray" : "green"), type: "button", text: it.soldOut ? "Sold out" : short ? `Need ${(it.price - w.balance).toLocaleString()} more` : "Buy", disabled: it.soldOut || short });
        b.addEventListener("click", () => busy(b, async () => {
          if (!confirm(`Buy ${it.title} for ${it.price.toLocaleString()} points?`)) return;
          const r = await post("/api/shop/buy", { item: it.id });
          if (r.code) reveal(r.title, r.code); else toast(r.kind === "role" ? `You've got the ${r.title} role.` : `Bought ${r.title}. A manager will sort it out with you.`, "ok");
          load();
        }));
        return h("div", { class: "shop-item kind-" + it.kind + (it.soldOut ? " out" : "") }, h("div", { class: "shop-icon", text: ICON[it.kind] }), h("h3", { text: it.title }),
          it.description ? h("p", { class: "muted small", text: it.description }) : null,
          h("div", { class: "shop-meta" }, h("b", { class: "shop-price", text: `${it.price.toLocaleString()} pts` }), it.left !== null && it.left !== undefined ? h("span", { class: "muted small", text: `${it.left} left` }) : null), b);
      })) : h("div", { class: "empty", text: d.manage ? "Nothing for sale yet. Add your first item below." : "Nothing for sale yet. Your server's managers stock the shop." });
      const mine = d.mine.length ? h("div", { class: "panel" }, h("h3", { text: "Your orders" }), d.mine.map(o => {
        const show = o.hasCode ? h("button", { class: "btn gray small", type: "button", text: "Show key" }) : null;
        if (show) show.addEventListener("click", () => busy(show, async () => { const r = await post("/api/shop/code", { order: o.id }); reveal(o.title, r.code || "That key can't be read any more."); }));
        return h("div", { class: "game-line" }, h("span", {}, `${ICON[o.kind]} `, h("b", { text: o.title }), h("span", { class: "muted small", text: ` · ${o.price.toLocaleString()} pts · ${new Date(o.at).toLocaleDateString()}${o.status === "pending" ? " · waiting on a manager" : ""}` })), show);
      })) : null;
      const top = d.top.length ? h("div", { class: "panel" }, h("h3", { text: "Top earners" }), h("ol", { class: "shop-top" }, d.top.map(r => h("li", { class: r.you ? "you" : "" }, h("span", { text: r.name }), h("b", { text: r.earned.toLocaleString() }))))) : null;
      return [hero, items, h("div", { class: "grid two" }, mine, top)];
    }

    function managerPanel() {
      const s = d.settings;
      const on = h("input", { type: "checkbox", checked: s.on }), name = h("input", { type: "text", maxlength: "40", value: s.name });
      const rate = h("input", { type: "number", min: "1", max: "1000", value: String(s.rate), class: "narrow" }), win = h("input", { type: "number", min: "0", max: "100000", value: String(s.tourney_win), class: "narrow" }), bumpWin = h("input", { type: "number", min: "0", max: "10000", value: String(s.bump_win ?? 5), class: "narrow" });
      const saveS = h("button", { class: "btn blue small", type: "button", text: "Save" });
      saveS.addEventListener("click", () => busy(saveS, async () => { await post("/api/shop/settings", { on: on.checked, name: name.value, rate: Number(rate.value), tourney_win: Number(win.value), bump_win: Number(bumpWin.value) }); toast("Shop settings saved.", "ok"); load(); }));
      const kind = select([["key", "🎮 Game keys"], ["role", "🏷️ A server role"], ["custom", "🎁 Something else (you hand it out)"]], "key");
      const title = h("input", { type: "text", maxlength: "80", placeholder: "Hades (Steam)" }), desc = h("input", { type: "text", maxlength: "200", placeholder: "Optional" });
      const price = h("input", { type: "number", min: "1", placeholder: "500", class: "narrow" }), codes = h("textarea", { rows: "4", maxlength: "20000", placeholder: "One key per line. They're encrypted and only shown to whoever buys each one." });
      const role = select([["", "Pick a role"], ...d.roles.map(r => [r.id, "@" + r.name])], ""), stock = h("input", { type: "number", min: "0", placeholder: "No limit", class: "narrow" });
      const codesF = field("Keys", codes), roleF = field("Role to give", role), stockF = field("How many to sell", stock);
      const sync = () => { codesF.hidden = kind.value !== "key"; roleF.hidden = kind.value !== "role"; stockF.hidden = kind.value === "key"; };
      kind.addEventListener("change", sync); sync();
      const add = h("button", { class: "btn green", type: "button", text: "Add to the shop" });
      add.addEventListener("click", () => busy(add, async () => { await post("/api/shop/items", { kind: kind.value, title: title.value, description: desc.value, price: Number(price.value), codes: codes.value, role_id: role.value, stock: stock.value }); toast("Added.", "ok"); load(); }));
      const rows = (d.allItems || []).map(it => {
        const toggle = h("button", { class: "btn small " + (it.active ? "gray" : "green"), type: "button", text: it.active ? "Take down" : "Put back" });
        toggle.addEventListener("click", () => busy(toggle, async () => { await post("/api/shop/items/edit", { id: it.id, active: !it.active }); load(); }));
        const extra = h("div", { class: "shop-restock", hidden: true });
        const more = it.kind === "key" ? (() => {
          const b = h("button", { class: "btn small gray", type: "button", text: "Add keys" });
          b.addEventListener("click", () => {
            if (!extra.hidden) { extra.hidden = true; return; }
            const t = h("textarea", { rows: "3", placeholder: `More keys for ${it.title}, one per line` }), go = h("button", { class: "btn small blue", type: "button", text: "Add them" });
            go.addEventListener("click", () => busy(go, async () => { const r = await post("/api/shop/items/edit", { id: it.id, codes: t.value }); toast(`${r.item.left} keys in stock.`, "ok"); load(); }));
            extra.replaceChildren(t, go); extra.hidden = false; t.focus();
          });
          return b;
        })() : null;
        return h("div", {}, h("div", { class: "game-line" + (it.active ? "" : " muted") }, h("span", {}, `${ICON[it.kind]} `, h("b", { text: it.title }), h("span", { class: "muted small", text: ` · ${it.price.toLocaleString()} pts · ${it.left === null ? "no limit" : it.left + " left"} · ${it.sold} sold` })), h("span", { class: "row" }, more, toggle)), extra);
      });
      const who = h("input", { type: "text", placeholder: "User ID or @mention" }), pts = h("input", { type: "number", placeholder: "100", class: "narrow" }), why = h("input", { type: "text", maxlength: "100", placeholder: "Reason (optional)" });
      const give = h("button", { class: "btn blue small", type: "button", text: "Give points" });
      give.addEventListener("click", () => busy(give, async () => { const r = await post("/api/shop/give", { user: who.value, points: Number(pts.value), reason: why.value }); toast(`Done. They have ${r.balance.toLocaleString()} now.`, "ok"); load(); }));
      const pend = (d.orders || []).filter(o => o.status === "pending");
      return h("div", { class: "panel shop-admin" }, h("h3", { text: "Run the shop" }),
        h("label", { class: "check" }, on, " The shop is open"), h("div", { class: "row" }, field("Name", name), field("XP per point", rate), field("Points for winning a tournament", win), field("Points for a /server bump", bumpWin), saveS),
        !d.vault ? h("div", { class: "notice warn", text: "Game keys need the bot owner to set an encryption secret. Roles and other items work now." }) : null,
        h("h4", { text: "Add an item" }), h("div", { class: "grid two" }, field("Type", kind), field("Name", title), field("Price (points)", price), field("Description", desc), roleF, stockF), codesF, add,
        rows.length ? h("div", {}, h("h4", { text: "Items" }), rows) : null,
        h("h4", { text: "Give or take points" }), h("div", { class: "row" }, who, pts, why, give),
        pend.length ? h("div", {}, h("h4", { text: `Orders to hand out (${pend.length})` }), pend.map(o => { const b = h("button", { class: "btn green small", type: "button", text: "Delivered" }); b.addEventListener("click", () => busy(b, async () => { await post("/api/shop/deliver", { order: o.id }); load(); })); return h("div", { class: "game-line" }, h("span", { text: `${o.buyer} bought ${o.title} · ${new Date(o.at).toLocaleString()}` }), b); })) : null);
    }

    async function load() {
      try { d = await api("/api/shop?guild=" + encodeURIComponent(guild.value)); }
      catch (e) { out.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
      out.replaceChildren(...(d.settings.on ? storefront() : [h("div", { class: "empty", text: d.manage ? "This server's shop is closed. Open it below, add a few things, and members start earning points right away." : "This server doesn't have a shop yet. Ask a manager to open one." })]),
        d.manage ? managerPanel() : null);
    }
    guild.addEventListener("change", load);
    load();
  }
  root.ShopUI = { view };
})(window);
