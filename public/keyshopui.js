// The Key shop page: today's deals, search and your wishlist, from the partner stores. Kept apart from the real prices on purpose.
// app.js hands over its helpers (ctx) and calls KeyShopUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx) {
    const { api, app, busy, h, money, pageHead, select, state } = ctx;
    if (!state.cfg.keyShop) { app.replaceChildren(pageHead("Key shop", "Search game keys from other stores."), h("div", { class: "empty", text: "The key shop is closed right now." })); return; }
    const params = new URLSearchParams(location.search);
    const box = h("input", { type: "search", class: "wl-search", placeholder: "Search for a game, like Hades II", maxlength: "80", "aria-label": "Search for a game", value: (params.get("q") || "").slice(0, 80) });
    const platform = select([["", "Every platform"], ["steam", "Steam"], ["gog", "GOG"], ["epic", "Epic Games"], ["ea-app", "EA app"], ["ubisoft-connect", "Ubisoft Connect"], ["battle-net", "Battle.net"], ["rockstar", "Rockstar"], ["xbox", "Xbox"], ["playstation", "PlayStation"], ["nintendo", "Nintendo"]], "steam");
    const mineIs = state.me?.settings?.region || "US", region = select(state.cfg.regions.map(x => [x.value, x.name]), state.cfg.regions.some(x => x.value === params.get("region")) ? params.get("region") : mineIs);
    const lock = select([["", "Any key that works there"], ["1", "Only keys that work everywhere"]], "");
    platform.setAttribute("aria-label", "Platform"); region.setAttribute("aria-label", "Region"); lock.setAttribute("aria-label", "Region locks");
    const storeSel = select([["", "Every store"]], ""), note = h("div"), out = h("div", { "aria-live": "polite" }), grid = h("div", { class: "ks-grid" }), coin = h("p", { class: "muted small" });
    const sort = select([["best", "Best deals"], ["off", "Biggest discount"], ["price", "Lowest price"], ["name", "Name (A-Z)"]], "best"); sort.setAttribute("aria-label", "Sort the deals");
    const order = l => sort.value === "off" ? [...l].sort((a, b) => (b.off || 0) - (a.off || 0)) : sort.value === "price" ? [...l].sort((a, b) => a.price - b.price) : sort.value === "name" ? [...l].sort((a, b) => a.title.localeCompare(b.title)) : l;
    const filters = () => ({ region: region.value, platform: platform.value, everywhere: lock.value, store: storeSel.value }); storeSel.hidden = true; storeSel.setAttribute("aria-label", "Store"); let turn = 0, page = 0, wait = 0;

    function item(k, cur, o) {
      const vs = h("div", { class: "ks-vs" }), el = h("div", { class: "ks-card" },
        k.image ? h("img", { src: k.image, alt: "", loading: "lazy", referrerpolicy: "no-referrer" }) : h("div", { class: "ks-ph", text: "🗝️" }),
        h("div", { class: "ks-body" }, h("b", { class: "ks-title", text: k.title }),
          h("div", { class: "ks-tags" }, h("span", { text: k.store }), h("span", { text: k.platform }), h("span", { class: k.everywhere ? "" : "ks-lock", text: k.region })), vs),
        h("div", { class: "ks-buy" }, h("b", { text: (k.about ? "~" : "") + money(k.price, cur) }), k.off ? h("span", { class: "ks-off", text: `${k.off}% less` }) : null, h("a", { class: "btn gray small", href: k.url, target: "_blank", rel: "sponsored nofollow noopener", text: "See it", "aria-label": `See ${k.title} at ${k.store}` })));
      el.compare = x => {
        if (!x) return; const less = k.price < x.price, link = x.id ? h("a", { href: "#/g/" + encodeURIComponent(x.id), text: "Compare stores" }) : null;
        vs.replaceChildren(h("span", { class: less ? "muted" : "ks-win", text: less ? `Best official price: ${money(x.price, x.currency || cur)} at ${x.shop}` : `Cheaper at ${x.shop}, an official store: ${money(x.price, x.currency || cur)}` }), " ", link);
      };
      el.compare(o); return el;
    }
    async function compare(items, cards) {
      const ids = items.filter(k => k.platform === "Steam").map(k => k.id); if (!ids.length) return;
      try { const { official } = await api("/api/public/keyshop/official?region=" + region.value + "&ids=" + ids.join(",")); items.forEach((k, i) => cards[i].compare(official[k.id])); } catch { /* the results are fine without it */ }
    }
    const asGame = k => ({ id: k.game, price: k.was, shop: k.shop, currency: k.currency });
    /** Before anyone types: the keys that beat every official store today. */
    async function home(me, tries = 0) {
      if (!tries) out.replaceChildren(h("p", { class: "muted", text: "Looking for today's deals…" }));
      try {
        const d = await api("/api/public/keyshop/deals?" + new URLSearchParams(filters()));
        const place = region.selectedOptions[0].textContent.replace(/ \([A-Z]{3}\)$/, "").replace(/^Europe - /, "").replace(/^(?=United)/, "the ");
        coin.replaceChildren(d.coin.own || !d.coin.from ? "" : `The store has no price list for ${place}, so prices are converted from ${d.coin.from} and can be a little off. `, state.me ? (region.value === mineIs ? "" : "Your own region is set in ") : "Sign in to start on your own region.", state.me && region.value !== mineIs ? h("a", { href: "#/alerts", text: "Alert settings" }) : "");
        if (!storeSel.value) {
          const other = d.stores.filter(x => !x.official).map(x => x.name), names = other.join(" and ");
          note.replaceChildren(h("div", { class: "notice" }, other.length ? h("b", { text: `${names} ${other.length === 1 ? "isn't an official store" : "aren't official stores"}. ` }) : null, other.length ? "A key may stop working, and help comes from the store, not the game's publisher. " : null, "These are affiliate links: I may earn a commission if you buy. Prices are before checkout fees."));
          if (d.stores.length > 1 && storeSel.options.length === 1) { for (const x of d.stores) storeSel.append(h("option", { value: x.id, text: x.name })); storeSel.hidden = false; }
        }
        if (me !== turn) return;
        if (d.preparing) {
          out.replaceChildren(h("div", { class: "empty", text: tries < 15 ? `Getting today's deals ready for ${place}. They'll show up here by themselves, and you can search in the meantime.` : "The deals are taking longer than usual. Try again in a few minutes, or search for a game." }));
          if (tries < 15) setTimeout(() => { if (me === turn && out.isConnected) home(me, tries + 1); }, 10000);
          return;
        }
        d.items = order(d.items); let shown = 0; const more = h("button", { class: "btn gray", type: "button", text: "Show more" }), add = () => { grid.append(...d.items.slice(shown, shown + 24).map(k => item(k, k.currency || d.currency, k.was ? asGame(k) : null))); shown += 24; more.hidden = shown >= d.items.length; };
        more.addEventListener("click", add); grid.replaceChildren(); add();
        out.replaceChildren(...(d.items.length ? [h("h2", { text: d.items[0].was ? "Today's deals" : "Popular games" }), h("p", { class: "muted small", text: `${platform.value ? platform.selectedOptions[0].textContent + " keys" : "Keys"} that work ${lock.value ? "everywhere" : "in " + place}` + (d.items[0].was ? ", and cost less than every official PC store there right now." : ". There are no official console prices to compare with, so these are the cheapest keys for games people want most.") }), grid, more] : [h("div", { class: "empty", text: `No ${platform.value ? platform.selectedOptions[0].textContent + " " : ""}key for ${place} beats the official stores right now. Try another platform, or search for a game.` })]));
      } catch (e) { if (me === turn) out.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
    }
    async function search(more) {
      const q = box.value.trim(), me = ++turn; sort.hidden = q.length > 1; if (q.length < 2) return home(me);
      page = more ? page + 1 : 0; if (!more) { grid.replaceChildren(); out.replaceChildren(h("p", { class: "muted", text: "Searching…" })); }
      try {
        const d = await api("/api/public/keyshop?" + new URLSearchParams({ q, ...filters(), page: String(page) })); if (me !== turn) return;
        const cards = d.items.map(k => item(k, d.currency)); grid.append(...cards);
        const next = d.more ? h("button", { class: "btn gray", type: "button", text: "Show more" }) : null; if (next) next.addEventListener("click", () => busy(next, () => search(true)));
        out.replaceChildren(grid.children.length ? grid : h("div", { class: "empty", text: `No keys for "${q}" with these filters. Try fewer words, another platform or another region.` }), next || "");
        compare(d.items, cards);
      } catch (e) { if (me === turn) out.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
    }
    box.addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(() => search(), 350); });
    for (const s of [region, platform, lock, storeSel, sort]) s.addEventListener("change", () => search());

    const mine = h("button", { class: "btn blue", type: "button", text: "Check my wishlist" });
    mine.addEventListener("click", () => busy(mine, async () => {
      turn++; box.value = ""; out.replaceChildren(h("p", { class: "muted", text: "Looking for your games…" }));
      const d = await api("/api/keyshop/mine?" + new URLSearchParams(filters())); grid.replaceChildren(...d.items.map(k => item(k, d.currency, { id: k.game, price: k.was, shop: k.shop, currency: d.currency })));
      out.replaceChildren(d.items.length ? h("p", { class: "muted", text: `${d.items.length} of your ${d.games} wishlist games have a cheaper key here.` }) : h("div", { class: "empty", text: d.games ? "Official stores already have the best price for everything on your wishlist." : "Your wishlist is empty. Add some games first." }), grid);
    }));

    app.replaceChildren(pageHead("Key shop", "Today's deals and a search over our partner stores, next to the best official price."),
      note,
      h("div", { class: "ks-bar" }, box, region, platform, lock, sort, storeSel, state.me ? mine : null), coin, out);
    if (box.value) { home(-1); } search();
  }
  root.KeyShopUI = { view };
})(window);
