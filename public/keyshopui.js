// The Key shop page: search game keys from a store that isn't an official seller. Kept apart from the real prices on purpose.
// app.js hands over its helpers (ctx) and calls KeyShopUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx) {
    const { api, app, busy, h, money, pageHead, select, state } = ctx;
    if (!state.cfg.keyShop) { app.replaceChildren(pageHead("Key shop", "Search game keys from other stores."), h("div", { class: "empty", text: "The key shop is closed right now." })); return; }
    const params = new URLSearchParams(location.search), us = state.me && (state.me.region || state.me.settings?.region) === "US";
    const box = h("input", { type: "search", class: "wl-search", placeholder: "Search for a game, like Hades II", maxlength: "80", "aria-label": "Search for a game", value: (params.get("q") || "").slice(0, 80) });
    const platform = select([["", "Every platform"], ["steam", "Steam"], ["gog", "GOG"], ["epic", "Epic Games"], ["ea-app", "EA app"], ["ubisoft-connect", "Ubisoft Connect"], ["battle-net", "Battle.net"], ["rockstar", "Rockstar"], ["xbox", "Xbox"], ["playstation", "PlayStation"], ["nintendo", "Nintendo"]], "steam");
    const where = select([["global", "Works everywhere"], ["us", "Works in the US"], ["eu", "Works in Europe"], ["uk", "Works in the UK"], ["all", "Any region"]], us ? "us" : "global");
    platform.setAttribute("aria-label", "Platform"); where.setAttribute("aria-label", "Where it works");
    const out = h("div", { "aria-live": "polite" }), grid = h("div", { class: "ks-grid" }); let turn = 0, page = 0, wait = 0;

    function item(k, cur, o) {
      const vs = h("div", { class: "ks-vs" }), el = h("div", { class: "ks-card" },
        k.image ? h("img", { src: k.image, alt: "", loading: "lazy", referrerpolicy: "no-referrer" }) : h("div", { class: "ks-ph", text: "🗝️" }),
        h("div", { class: "ks-body" }, h("b", { class: "ks-title", text: k.title }),
          h("div", { class: "ks-tags" }, h("span", { text: k.platform }), h("span", { class: k.everywhere ? "" : "ks-lock", text: k.region })), vs),
        h("div", { class: "ks-buy" }, h("b", { text: money(k.price, cur) }), h("a", { class: "btn gray small", href: k.url, target: "_blank", rel: "sponsored nofollow noopener", text: "See it", "aria-label": `See ${k.title} at Key4Games` })));
      el.compare = x => {
        if (!x) return; const less = k.price < x.price, link = x.id ? h("a", { href: "#/g/" + encodeURIComponent(x.id), text: "Compare stores" }) : null;
        vs.replaceChildren(h("span", { class: less ? "muted" : "ks-win", text: less ? `Official best: ${money(x.price, x.currency || cur)} at ${x.shop}` : `Cheaper at ${x.shop}, an official store: ${money(x.price, x.currency || cur)}` }), " ", link);
      };
      el.compare(o); return el;
    }
    async function compare(items, cards) {
      const ids = items.filter(k => k.platform === "Steam").map(k => k.id); if (!ids.length) return;
      try { const { official } = await api("/api/public/keyshop/official?ids=" + ids.join(",")); items.forEach((k, i) => cards[i].compare(official[k.id])); } catch { /* the results are fine without it */ }
    }
    async function search(more) {
      const q = box.value.trim(), me = ++turn; if (q.length < 2) { out.replaceChildren(); return; }
      page = more ? page + 1 : 0; if (!more) { grid.replaceChildren(); out.replaceChildren(h("p", { class: "muted", text: "Searching…" })); }
      try {
        const d = await api("/api/public/keyshop?" + new URLSearchParams({ q, platform: platform.value, where: where.value, page: String(page) })); if (me !== turn) return;
        const cards = d.items.map(k => item(k, d.currency)); grid.append(...cards);
        const next = d.more ? h("button", { class: "btn gray", type: "button", text: "Show more" }) : null; if (next) next.addEventListener("click", () => busy(next, () => search(true)));
        out.replaceChildren(grid.children.length ? grid : h("div", { class: "empty", text: `No keys for "${q}" with these filters. Try fewer words, another platform or "Any region".` }), next || "");
        compare(d.items, cards);
      } catch (e) { if (me === turn) out.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
    }
    box.addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(() => search(), 350); });
    for (const s of [platform, where]) s.addEventListener("change", () => search());

    const mine = h("button", { class: "btn blue", type: "button", text: "Check my wishlist" });
    mine.addEventListener("click", () => busy(mine, async () => {
      turn++; box.value = ""; out.replaceChildren(h("p", { class: "muted", text: "Looking for your games…" }));
      const d = await api("/api/keyshop/mine"); grid.replaceChildren(...d.items.map(k => item(k, d.currency, { id: k.game, price: k.official, shop: k.shop, currency: d.currency })));
      out.replaceChildren(d.items.length ? h("p", { class: "muted", text: `${d.items.length} of your ${d.games} wishlist games have a cheaper key here.` }) : h("div", { class: "empty", text: d.games ? "Official stores already have the best price for everything on your wishlist." : "Your wishlist is empty. Add some games first." }), grid);
    }));

    app.replaceChildren(pageHead("Key shop", "Search game keys from Key4Games, next to the best official price."),
      h("div", { class: "notice" }, h("b", { text: "Key4Games isn't an official store. " }), "A key may stop working, and help comes from the store, not the game's publisher. These are affiliate links: I may earn a commission if you buy. Prices are before checkout fees."),
      h("div", { class: "ks-bar" }, box, platform, where, state.me ? mine : null), out);
    if (box.value) search(); else box.focus({ preventScroll: true });
  }
  root.KeyShopUI = { view };
})(window);
