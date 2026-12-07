// A page of the dashboard, split out of app.js.
// app.js hands over its helpers (ctx) and calls GameUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx, id) {
    const { api, app, busy, ext, h, lineChart, money, pageHead, steamArt, toast } = ctx;
    /** Members with public pages who own this game and show their library. Hidden when there are none. */
    const ownersPanel = appid => {
      const box = h("div", { class: "panel", hidden: true });
      api("/api/social/game?appid=" + appid).then(d => {
        if (!d.people.length) return;
        box.hidden = false;
        box.replaceChildren(h("h3", { text: "Members who own this" }),
          h("p", { class: "muted small", text: d.owners === 1 ? "1 member shows it on their page." : `${d.owners} members show it on their pages.` }),
          h("div", { class: "owner-row" }, d.people.map(p => h("a", { class: "owner", href: "/u/" + encodeURIComponent(p.slug), title: p.name },
            p.avatar ? h("img", { src: p.avatar, alt: "", loading: "lazy", referrerpolicy: "no-referrer" }) : h("span", { class: "owner-init", text: p.name.slice(0, 1).toUpperCase() }), h("span", { text: p.name })))));
      }).catch(() => {});
      return box;
    };
    /** Player-written guides for this game, best first, with a nudge to write the first one. */
    const guidesPanel = gameId => {
      const box = h("div", { class: "panel gd-gamepanel" }, h("h3", { text: "📖 Guides" }), h("p", { class: "muted small", text: "Loading…" }));
      api("/api/public/guides?game=" + encodeURIComponent(gameId)).then(d => {
        const write = h("a", { class: "btn green small", href: "/guides?write=1&game=" + encodeURIComponent(gameId), text: d.guides.length ? "✍️ Write one" : "✍️ Write the first guide" });
        box.replaceChildren(h("h3", { text: "📖 Guides" }),
          d.guides.length ? h("ul", { class: "plain gd-mini" }, d.guides.slice(0, 4).map(x => h("li", {}, h("a", { href: "/guides/" + x.id, text: x.title }), h("span", { class: "muted small", text: ` ▲ ${x.votes} · by ${x.author.name}` }))))
            : h("p", { class: "muted small", text: "No guides for this game yet. Tips, builds and routes from players go here." }),
          h("div", { class: "row" }, write, d.guides.length > 4 ? h("a", { class: "btn gray small", href: "/guides?game=" + encodeURIComponent(gameId), text: `All ${d.guides.length}${d.more ? "+" : ""} guides` }) : null));
      }).catch(() => box.remove());
      return box;
    };
    const holder = h("div", { class: "muted", text: "Loading…" });
    app.replaceChildren(holder);
    try {
      const g = await api("/api/game?id=" + encodeURIComponent(id));
      const cur = g.currency;
      const tile = (k, v, sub) => h("div", { class: "tile" }, h("div", { class: "k", text: k }), h("div", { class: "v", text: v }), sub ? h("div", { class: "s", text: sub }) : "");
      const good = g.advice && (g.advice.verdict === "buy" || g.advice.verdict === "lean_buy");
      const add = h("button", { class: "btn green", text: "Add to my wishlist" });
      add.addEventListener("click", () => busy(add, async () => { await api("/api/wishlist/add", { title: g.title }); toast("Added.", "ok"); add.hidden = true; }));
      holder.className = "";
      holder.replaceChildren(
        pageHead(g.title, g.release ? "Released " + new Date(g.release).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : ""),
        g.appid ? steamArt(g.appid, "next-art") : "",
        h("div", { class: "game-actions" }, g.url ? ext(g.url, "View the best deal", "btn green") : "",
          g.appid ? h("a", { class: "btn gray", href: `/creator-studio?game=${g.appid}&tpl=${g.steam != null && g.msrp && g.steam < g.msrp ? "deal" : "outnow"}`, text: "🎨 Make a post about it" }) : "", g.onWishlist || g.inLibrary ? h("span", { class: "chip ok", text: g.inLibrary ? "In your library" : "On your wishlist" }) : add),
        h("div", { class: "grid four" },
          tile("Best price now", g.price != null ? money(g.price, cur) : "–", g.shop || ""),
          tile("Steam", g.steam != null ? money(g.steam, cur) : "–", g.msrp ? "Regular " + money(g.msrp, cur) : ""),
          tile("All-time low", g.atl != null ? money(g.atl, cur) : "–"),
          tile("1-year low", g.low1y != null ? money(g.low1y, cur) : "–", g.low3m != null ? "3-month " + money(g.low3m, cur) : "")),
        g.advice ? h("div", { class: "notice " + (good ? "ok" : "warn") }, h("b", { text: (good ? "" : "") + "Buy now or wait? " + g.advice.label + ". " }), g.advice.reasons.join(" ")) : "",
        g.points.length ? h("div", { class: "panel" }, h("h3", { text: "Price over the last year" }), lineChart([{ name: "Price", cls: "s0", points: g.points.map(p => ({ x: p.t, y: p.price })) }], { format: v => money(v, cur), label: "Price history for " + g.title })) : "",
        g.free.length ? h("div", { class: "panel" }, h("h3", { text: "Free right now" }), g.free.map(f => h("div", { class: "game-line" }, h("span", {}, h("b", { text: f.title }), " on " + f.shop), f.url ? ext(f.url, "Claim", "btn green small") : ""))) : "",
        g.bundles.length ? h("div", { class: "panel" }, h("h3", { text: "In a bundle" }), g.bundles.map(b => h("div", { class: "game-line" }, h("span", {}, h("b", { text: b.title }), ` (${b.shop || "bundle"}) from ${money(b.price, b.currency || cur)}`), b.url ? ext(b.url, "Open", "btn gray small") : ""))) : "",
        g.appid ? ownersPanel(g.appid) : "",
        guidesPanel(g.id),
        g.watchers ? h("p", { class: "muted", text: `${g.watchers} member${g.watchers === 1 ? "" : "s"} of your server ${g.watchers === 1 ? "is" : "are"} watching this (only people who opted in with /alerts share).` }) : "");
    } catch (e) { holder.className = ""; holder.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
  }
  root.GameUI = { view };
})(window);
