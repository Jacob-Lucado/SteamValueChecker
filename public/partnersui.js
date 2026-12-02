// The Partners page: communities, creators and tools the bot teams up with. The owner edits it right here.
// app.js hands over its helpers (ctx) and calls PartnersUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx) {
    const { api, app, busy, field, h, select, toast } = ctx;
    let d;
    app.replaceChildren(h("p", { class: "muted", text: "Loading…" }));
    try { d = await api("/api/public/partners"); } catch (e) { app.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }

    // A partner card: an optional wide banner across the top, the small logo overlapping it, then name, kind and a short write-up.
    function card(p) {
      const host = (() => { try { return new URL(p.url).hostname.replace(/^www\./, ""); } catch { return ""; } })();
      const logo = p.image ? h("img", { class: "ptn-logo", src: p.image, alt: "", loading: "lazy", referrerpolicy: "no-referrer" }) : h("span", { class: "ptn-logo init", text: p.emoji });
      const visit = h("a", { class: "btn blue small", href: p.url, target: "_blank", rel: "noopener noreferrer", text: p.kind === "server" ? "Join the server" : `Visit ${host || "site"} ↗` });
      const actions = [visit];
      if (d.canEdit) {
        const ed = h("button", { type: "button", class: "btn gray small", text: "Edit" }), del = h("button", { type: "button", class: "btn red small", text: "Remove" });
        ed.addEventListener("click", () => editor(p));
        del.addEventListener("click", () => busy(del, async () => { if (!confirm(`Remove ${p.name}?`)) return; await api("/api/partners/delete", { id: p.id }); toast("Removed.", "ok"); view(ctx); }));
        actions.push(h("span", { class: "ptn-owner" }, ed, del));
      }
      return h("article", { class: "ptn-card" + (p.featured ? " featured" : "") + (p.banner ? " has-banner" : "") },
        p.banner ? h("a", { class: "ptn-banner", href: p.url, target: "_blank", rel: "noopener noreferrer", tabindex: "-1", "aria-hidden": "true" }, h("img", { src: p.banner, alt: "", loading: "lazy", referrerpolicy: "no-referrer" })) : null,
        h("div", { class: "ptn-body" },
          h("div", { class: "ptn-head" }, logo,
            h("div", { class: "ptn-id" }, h("h3", { text: p.name }),
              h("div", { class: "ptn-tags" }, h("span", { class: "ptn-kind", text: `${p.emoji} ${p.kindLabel}` }), p.featured ? h("span", { class: "ptn-feat", text: "★ Featured" }) : null))),
          p.description ? h("p", { class: "ptn-desc", text: p.description }) : null,
          h("div", { class: "ptn-actions" }, actions)));
    }

    const editBox = h("div", { class: "panel", hidden: true });
    function editor(p = {}) {
      editBox.hidden = false;
      const name = h("input", { type: "text", maxlength: "60", value: p.name || "", placeholder: "Game Junkies" });
      const kind = select(d.kinds.map(k => [k.id, `${k.emoji} ${k.label}`]), p.kind || "server");
      const url = h("input", { type: "url", value: p.url || "", placeholder: "https://discord.gg/…" });
      const image = h("input", { type: "url", value: p.image || "", placeholder: "https://… (square, shows small next to the name)" });
      const banner = h("input", { type: "url", value: p.banner || "", placeholder: "https://… (optional, wide like 1400×440)" });
      const desc = h("textarea", { rows: "4", maxlength: "500", placeholder: "A few lines about them. Line breaks are kept." }); desc.value = p.description || "";
      const feat = h("input", { type: "checkbox", checked: Boolean(p.featured) }), sort = h("input", { type: "number", class: "narrow", value: String(p.sort || 0) });
      const save = h("button", { type: "button", class: "btn green", text: p.id ? "Save" : "Add partner" }), cancel = h("button", { type: "button", class: "btn gray", text: "Close" });
      cancel.addEventListener("click", () => { editBox.hidden = true; });
      save.addEventListener("click", () => busy(save, async () => {
        await api("/api/partners/save", { id: p.id || null, name: name.value, kind: kind.value, url: url.value, image: image.value, banner: banner.value, description: desc.value, featured: feat.checked, sort: Number(sort.value) });
        toast(p.id ? "Saved." : "Added.", "ok"); view(ctx);
      }));
      editBox.replaceChildren(h("h3", { text: p.id ? "Edit partner" : "New partner" }), h("div", { class: "row" }, field("Name", name), field("Kind", kind)),
        field("Link", url), h("div", { class: "row" }, field("Small logo link", image), field("Banner link (optional)", banner)), field("About them", desc), h("div", { class: "row" }, h("label", { class: "check" }, feat, " Featured (shows first, and wider)"), field("Order (lower first)", sort)),
        h("div", { class: "chips" }, save, cancel));
      editBox.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    const add = d.canEdit ? h("button", { type: "button", class: "btn green", text: "+ Add a partner" }) : null;
    add?.addEventListener("click", () => editor());
    app.replaceChildren(
      h("div", { class: "gv-hero pt-hero" }, h("span", { class: "gv-orb o1" }), h("span", { class: "gv-orb o2" }),
        h("div", { class: "gv-hero-in" }, h("p", { class: "gv-eyebrow", text: "🤝 Partners" }), h("h1", { text: "Friends of Steam Value Checker" }),
          h("p", { class: "gv-sub", text: "Communities, creators and tools we team up with. Go say hi." }),
          h("div", { class: "row" }, d.apply ? h("a", { class: "btn green", href: d.apply, target: "_blank", rel: "noopener noreferrer", text: "Become a partner" }) : null, add))),
      d.partners.length ? h("div", { class: "ptn-grid" }, d.partners.map(card)) : h("div", { class: "gv-empty" }, h("span", { text: "🤝" }), h("h3", { text: "Partners show up here soon" }),
        h("p", { class: "muted", text: "Run a server or make content and want to team up?" }), d.apply ? h("a", { class: "btn blue", href: d.apply, target: "_blank", rel: "noopener noreferrer", text: "Come talk to us" }) : null),
      editBox);
  }
  root.PartnersUI = { view };
})(window);
