// The Workshop page: follow Steam Workshop mods or whole collections, for yourself (DMs) or a server you manage (a channel).
// app.js hands over its helpers (ctx) and calls WorkshopUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx) {
    const { api, app, busy, h, pageHead, state, toast } = ctx;
    const servers = (state.me && state.me.servers || []).filter(g => g.manageable && g.bot);
    const when = ms => (ms ? new Date(ms).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "not yet");

    function card(f, guild) {
      const rm = h("button", { class: "btn gray small", type: "button", text: "Unfollow" });
      rm.addEventListener("click", () => busy(rm, async () => { await api("/api/workshop/unfollow", { id: f.id, ...(guild ? { guild } : {}) }); toast("Unfollowed.", "ok"); await load(); }));
      return h("div", { class: "ws-item" },
        f.preview ? h("img", { src: f.preview, alt: "", loading: "lazy", width: "72", height: "72" }) : h("div", { class: "ws-noart", text: f.collection ? "📦" : "🔧" }),
        h("div", { class: "ws-info" },
          h("a", { href: f.url, target: "_blank", rel: "noopener noreferrer", class: "ws-title", text: f.title }),
          h("div", { class: "muted small", text: `${f.collection ? "Collection · " : ""}Last updated ${when(f.updated)}${f.channelId ? " · posts in a channel" : ""}` }),
          h("div", { class: "row" }, h("a", { href: f.changes, target: "_blank", rel: "noopener noreferrer", class: "btn gray small", text: "What changed" }), rm)));
    }

    const mine = h("div", { class: "muted", text: "Loading…" });
    const srvBox = h("div");
    const link = h("input", { type: "url", placeholder: "Paste a Workshop link (or the item's number)", maxlength: "300", "aria-label": "Workshop link", style: "min-width:22rem;flex:1" });
    const where = h("select", { "aria-label": "Who gets the updates" }, h("option", { value: "", text: "Me, by DM" }), ...servers.map(g => h("option", { value: g.id, text: `${g.name} (a channel)` })));
    const chan = h("select", { "aria-label": "Channel", hidden: true });
    const add = h("button", { class: "btn", type: "button", text: "Follow" });
    where.addEventListener("change", async () => {
      chan.hidden = !where.value; if (!where.value) return load();
      chan.replaceChildren(h("option", { value: "", text: "Loading channels…" }));
      try { const c = await api("/api/servers/channels?guild=" + encodeURIComponent(where.value)); chan.replaceChildren(h("option", { value: "", text: "Pick a channel" }), ...c.channels.map(x => h("option", { value: x.id, text: "#" + x.name }))); }
      catch (e) { chan.replaceChildren(h("option", { value: "", text: e.message })); }
      load();
    });
    add.addEventListener("click", () => busy(add, async () => {
      if (!link.value.trim()) return toast("Paste a Workshop link first.", "warn");
      if (where.value && !chan.value) return toast("Pick the channel the updates should go to.", "warn");
      const r = await api("/api/workshop/follow", { link: link.value.trim(), ...(where.value ? { guild: where.value, channel: chan.value } : {}) });
      toast(r.added ? `Following ${r.isCollection ? `the collection ${r.title} (${r.mods} mods)` : r.title}.` : "Already following that one.", "ok");
      link.value = ""; await load();
    }));

    async function load() {
      try {
        const d = await api("/api/workshop" + (where.value ? "?guild=" + encodeURIComponent(where.value) : ""));
        mine.className = "";
        mine.replaceChildren(...(d.mine.length ? d.mine.map(f => card(f, null)) : [h("p", { class: "muted", text: "You don't follow anything yet. Paste a link above." })]));
        const g = servers.find(x => x.id === where.value);
        srvBox.replaceChildren(...(g ? [h("h3", { text: `${g.name}'s follows` }), ...(d.server.length ? d.server.map(f => card(f, g.id)) : [h("p", { class: "muted", text: "This server doesn't follow anything yet." })])] : []));
      } catch (e) { mine.className = ""; mine.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
    }

    app.replaceChildren(pageHead("Workshop mods", "Follow Steam Workshop mods, or a whole collection like your server's modpack, and get a message the moment one updates."),
      h("div", { class: "panel" }, h("div", { class: "row" }, link, where, chan, add),
        h("p", { class: "muted small", text: "Following a collection covers every mod in it, and picks up mods added to it later. Updates come by DM, or in the channel you pick for a server you manage. Checked every 15 minutes. In Discord: /games workshop." })),
      h("div", { class: "panel" }, h("h3", { text: "Yours" }), h("div", { class: "ws-list" }, mine)),
      h("div", { class: "panel" }, srvBox));
    load();
  }
  root.WorkshopUI = { view };
})(window);
