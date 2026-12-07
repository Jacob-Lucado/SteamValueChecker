// The Embed publisher: design a Discord embed with a live preview, save it, post it, and update it later.
// app.js hands over its helpers (ctx) and calls EmbedsUI.view(ctx).
(function (root) {
  "use strict";
  const blank = () => ({ content: "", title: "", url: "", description: "", color: "#5865f2", author: "", authorIcon: "", thumbnail: "", image: "", footer: "", timestamp: false, pings: false, fields: [], buttons: [] });
  const SAMPLES = {
    rules: { ...blank(), title: "📜 Server rules", color: "#3ddc97", description: "**1. Be kind.** No harassment, hate or drama.\n**2. Keep it on topic.** Use the right channel.\n**3. No spam or self-promo** outside #promo.\n**4. Follow Discord's Terms.**\n\n> Breaking a rule gets a warning, then a timeout.", footer: "Thanks for keeping it fun" },
    welcome: { ...blank(), title: "👋 Welcome in!", color: "#4da3ff", description: "Grab your roles in #roles, say hi in #general, and check #events for game nights.\n\nFind a squad any time with `/together lfg post`.", fields: [{ name: "🎮 Game nights", value: "Fridays 8pm", inline: true }, { name: "🎁 Giveaways", value: "Every week", inline: true }] },
    event: { ...blank(), title: "🏆 Tournament this Saturday", color: "#f2b84b", description: "Sign up in the bracket and bring your A game. Winner gets a Steam key.", fields: [{ name: "When", value: "Saturday 7pm ET", inline: true }, { name: "Format", value: "Single elimination", inline: true }], buttons: [{ label: "Sign up", url: "https://steamvaluechecker.com/tournaments" }] }
  };

  /** Discord-style markdown as page elements (never HTML strings): **bold**, *italic*, __underline__, ~~strike~~, `code`, [links](https://…), > quotes, # headings. */
  function md(h, text) {
    const inline = s => {
      const out = [], re = /(\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|`[^`]+`|\*[^*\n]+\*|_[^_\n]+_|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|<t:\d+(?::[tTdDfFR])?>)/g;
      let last = 0, m;
      while ((m = re.exec(s))) {
        if (m.index > last) out.push(s.slice(last, m.index));
        const t = m[0];
        if (t.startsWith("**")) out.push(h("strong", {}, inline(t.slice(2, -2))));
        else if (t.startsWith("__")) out.push(h("u", {}, inline(t.slice(2, -2))));
        else if (t.startsWith("~~")) out.push(h("s", {}, inline(t.slice(2, -2))));
        else if (t.startsWith("`")) out.push(h("code", { text: t.slice(1, -1) }));
        else if (t.startsWith("[")) { const i = t.indexOf("]("); out.push(h("a", { href: t.slice(i + 2, -1), target: "_blank", rel: "noopener noreferrer nofollow" }, inline(t.slice(1, i)))); }
        else if (t.startsWith("<t:")) { const n = Number(t.slice(3).split(/[:>]/)[0]); out.push(h("span", { class: "emb-ts", text: new Date(n * 1000).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) })); }
        else out.push(h("em", {}, inline(t.slice(1, -1))));
        last = m.index + t.length;
      }
      if (last < s.length) out.push(s.slice(last));
      return out;
    };
    return String(text || "").split("\n").map(line => {
      if (/^> /.test(line)) return h("div", { class: "emb-quote" }, inline(line.slice(2)));
      const hd = /^(#{1,3}) (.*)$/.exec(line);
      if (hd) return h("div", { class: "emb-h" + hd[1].length }, inline(hd[2]));
      if (/^[-*] /.test(line)) return h("div", { class: "emb-li" }, "• ", inline(line.slice(2)));
      return h("div", { class: "emb-line" }, line ? inline(line) : "\u00a0");
    });
  }

  async function view(ctx) {
    const { api, app, busy, field, h, pageHead, select, serverPicker, state, toast } = ctx;
    const servers = state.me.servers.filter(g => g.manageable && g.bot !== false);
    app.replaceChildren(pageHead("Embed publisher", "Design a good-looking post, see exactly how it'll look, and I'll post it. Save it to post again or keep it up to date later."));
    if (!servers.length) { app.append(h("div", { class: "empty", text: "This is for server managers. Add the bot to a server you manage first." })); return; }
    const guild = serverPicker(servers);
    let d = blank(), current = null, channels = [], saved = [];
    // a picture sent over from the Creator Studio ("Use in an embed")
    try { const img = sessionStorage.getItem("svc_embed_image"); if (img) { sessionStorage.removeItem("svc_embed_image"); d.image = img; setTimeout(() => toast("Your Creator Studio picture is in as the big image.", "ok"), 300); } } catch { /* fine */ }

    // ---- the editor ----
    const inp = (key, attrs = {}) => { const el = h("input", { type: "text", value: d[key], ...attrs }); el.addEventListener("input", () => { d[key] = el.value; draw(); }); return el; };
    const area = (key, rows, attrs = {}) => { const el = h("textarea", { rows: String(rows), ...attrs }); el.value = d[key]; el.addEventListener("input", () => { d[key] = el.value; draw(); }); return el; };
    const tick = (key, label) => { const el = h("input", { type: "checkbox", checked: d[key] }); el.addEventListener("change", () => { d[key] = el.checked; draw(); }); return h("label", { class: "check" }, el, " " + label); };
    const editor = h("div", { class: "emb-editor" }), preview = h("div", { class: "emb-preview" }), savedBox = h("div", { class: "emb-saved" });
    const name = h("input", { type: "text", maxlength: "80", placeholder: "Name it so you can find it later (like Rules)" });
    const channel = select([["", "Pick a channel"]], "");

    function fieldsEditor() {
      const box = h("div", { class: "emb-rows" });
      d.fields.forEach((f, i) => {
        const n = h("input", { type: "text", maxlength: "256", placeholder: "Field name", value: f.name }), v = h("textarea", { rows: "2", maxlength: "1024", placeholder: "Field text" }), il = h("input", { type: "checkbox", checked: f.inline });
        v.value = f.value;
        n.addEventListener("input", () => { f.name = n.value; draw(); }); v.addEventListener("input", () => { f.value = v.value; draw(); }); il.addEventListener("change", () => { f.inline = il.checked; draw(); });
        const x = h("button", { type: "button", class: "btn gray small", text: "Remove", "aria-label": "Remove field " + (i + 1) });
        x.addEventListener("click", () => { d.fields.splice(i, 1); build(); });
        box.append(h("div", { class: "emb-row" }, n, v, h("div", { class: "emb-row-end" }, h("label", { class: "check" }, il, " Side by side"), x)));
      });
      const add = h("button", { type: "button", class: "btn gray small", text: "+ Add a field", disabled: d.fields.length >= 15 });
      add.addEventListener("click", () => { d.fields.push({ name: "", value: "", inline: true }); build(); });
      return h("div", {}, box, add);
    }
    function buttonsEditor() {
      const box = h("div", { class: "emb-rows" });
      d.buttons.forEach((b, i) => {
        const l = h("input", { type: "text", maxlength: "80", placeholder: "Button label", value: b.label }), u = h("input", { type: "url", placeholder: "https://…", value: b.url });
        l.addEventListener("input", () => { b.label = l.value; draw(); }); u.addEventListener("input", () => { b.url = u.value; draw(); });
        const x = h("button", { type: "button", class: "btn gray small", text: "Remove", "aria-label": "Remove button " + (i + 1) });
        x.addEventListener("click", () => { d.buttons.splice(i, 1); build(); });
        box.append(h("div", { class: "emb-row two" }, l, u, x));
      });
      const add = h("button", { type: "button", class: "btn gray small", text: "+ Add a link button", disabled: d.buttons.length >= 5 });
      add.addEventListener("click", () => { d.buttons.push({ label: "", url: "" }); build(); });
      return h("div", {}, box, add);
    }
    function build() {
      const col = h("input", { type: "color", value: d.color, "aria-label": "Embed color" });
      col.addEventListener("input", () => { d.color = col.value; draw(); });
      const starter = select([["", "Start from…"], ["rules", "Rules"], ["welcome", "Welcome"], ["event", "Event"]], "");
      starter.addEventListener("change", () => { if (!starter.value) return; d = JSON.parse(JSON.stringify(SAMPLES[starter.value])); current = null; name.value = ""; build(); });
      const fresh = h("button", { type: "button", class: "btn gray small", text: "Start over" });
      fresh.addEventListener("click", () => { d = blank(); current = null; name.value = ""; build(); });
      editor.replaceChildren(
        h("div", { class: "row emb-top" }, starter, fresh),
        h("details", { class: "emb-sec", open: true }, h("summary", { text: "Main" }),
          field("Title", inp("title", { maxlength: "256", placeholder: "📜 Server rules" })),
          field("Text (Discord markdown: **bold**, *italic*, [link](https://…), > quote)", area("description", 6, { maxlength: "4096" })),
          h("div", { class: "row" }, field("Color", col), field("Title link (optional)", inp("url", { type: "url", placeholder: "https://…" })))),
        h("details", { class: "emb-sec", open: d.fields.length > 0 }, h("summary", { text: `Fields (${d.fields.length})` }), fieldsEditor()),
        h("details", { class: "emb-sec", open: Boolean(d.image || d.thumbnail) }, h("summary", { text: "Pictures" }),
          field("Big image link", inp("image", { type: "url", placeholder: "https://…/banner.png" })),
          h("a", { href: "/creator-studio", class: "muted small", text: "🎨 Make one in the Creator Studio (then Use it → Use in an embed)" }),
          field("Small picture, top right", inp("thumbnail", { type: "url", placeholder: "https://…/logo.png" }))),
        h("details", { class: "emb-sec", open: Boolean(d.author || d.footer) }, h("summary", { text: "Author and footer" }),
          h("div", { class: "row" }, field("Author", inp("author", { maxlength: "256" })), field("Author picture link", inp("authorIcon", { type: "url" }))),
          field("Footer", inp("footer", { maxlength: "2048" })), tick("timestamp", "Show the time it was posted")),
        h("details", { class: "emb-sec", open: d.buttons.length > 0 || Boolean(d.content) }, h("summary", { text: "Message text and buttons" }),
          field("Text above the embed (for pings, like @Members)", area("content", 2, { maxlength: "2000" })), tick("pings", "Let role and member mentions ping (never @everyone)"),
          buttonsEditor()));
      draw();
    }

    // ---- the preview ----
    function draw() {
      const has = d.title || d.description || d.image || d.thumbnail || d.author || d.fields.length || d.footer;
      const card = !has ? null : h("div", { class: "emb-card" },
        d.thumbnail ? h("img", { class: "emb-thumb", src: d.thumbnail, alt: "" }) : null,
        d.author ? h("div", { class: "emb-author" }, d.authorIcon ? h("img", { src: d.authorIcon, alt: "" }) : null, h("span", { text: d.author })) : null,
        d.title ? (d.url ? h("a", { class: "emb-title", href: d.url, target: "_blank", rel: "noopener noreferrer nofollow", text: d.title }) : h("div", { class: "emb-title", text: d.title })) : null,
        d.description ? h("div", { class: "emb-desc" }, md(h, d.description)) : null,
        d.fields.length ? h("div", { class: "emb-fields" }, d.fields.map(f => h("div", { class: "emb-field" + (f.inline ? " inline" : "") }, h("div", { class: "emb-fname" }, md(h, f.name || "\u200b")), h("div", { class: "emb-fval" }, md(h, f.value || "\u200b"))))) : null,
        d.image ? h("img", { class: "emb-image", src: d.image, alt: "" }) : null,
        d.footer || d.timestamp ? h("div", { class: "emb-footer", text: [d.footer, d.timestamp ? "Today at " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : ""].filter(Boolean).join(" • ") }) : null);
      if (card) card.style.setProperty("--emb", d.color);
      preview.replaceChildren(h("div", { class: "emb-msg" },
        h("div", { class: "emb-avatar", "aria-hidden": "true", text: "$" }),
        h("div", { class: "emb-body" },
          h("div", { class: "emb-name" }, h("b", { text: "Steam Value Checker" }), h("span", { class: "emb-bot", text: "APP" }), h("span", { class: "emb-time", text: "Today at " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) })),
          d.content ? h("div", { class: "emb-content" }, md(h, d.content)) : null,
          card ?? (d.content ? null : h("p", { class: "emb-empty", text: "Your post shows up here as you type." })),
          d.buttons.length ? h("div", { class: "emb-buttons" }, d.buttons.map(b => h("span", { class: "emb-btn" }, b.label || "Button", h("span", { "aria-hidden": "true", text: " ↗" })))) : null)));
      const n = (d.title + d.description + d.author + d.footer + d.fields.map(f => f.name + f.value).join("")).length;
      preview.append(h("p", { class: "muted small emb-count" + (n > 6000 ? " over" : ""), text: `${n.toLocaleString()} / 6,000 characters` }));
    }

    // ---- saving and posting ----
    const g = () => guild.value;
    async function loadSaved() {
      let r;
      try { r = await api("/api/embeds?guild=" + encodeURIComponent(g())); } catch (e) { savedBox.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
      saved = r.embeds; channels = r.channels;
      const keep = channel.value;
      channel.replaceChildren(...[["", "Pick a channel"], ...channels.map(c => [c.id, "#" + c.name])].map(([v, t]) => h("option", { value: v, text: t })));
      channel.value = channels.some(c => c.id === keep) ? keep : "";
      savedBox.replaceChildren(...(saved.length ? saved.map(e => {
        const open = h("button", { type: "button", class: "emb-chip" + (current === e.id ? " on" : "") }, h("b", { text: e.name }), h("span", { class: "muted small", text: e.messageId ? ` · posted in #${(channels.find(c => c.id === e.channelId) || {}).name || "a channel"}` : " · not posted" }));
        open.addEventListener("click", () => { d = { ...blank(), ...e.design }; current = e.id; name.value = e.name; if (e.channelId) channel.value = e.channelId; build(); loadSaved(); });
        return open;
      }) : [h("p", { class: "muted small", text: "Nothing saved yet. Saved embeds show up here." })]));
      updateBtn.disabled = !(current && saved.find(e => e.id === current)?.messageId);
      delBtn.disabled = !current;
    }
    async function saveNow() {
      const r = await api("/api/embeds/save", { guild_id: g(), id: current, name: name.value, design: d });
      current = r.embed.id; name.value = r.embed.name;
      return r.embed;
    }
    const saveBtn = h("button", { type: "button", class: "btn gray", text: "Save" });
    const postBtn = h("button", { type: "button", class: "btn green", text: "Post it" });
    const updateBtn = h("button", { type: "button", class: "btn blue", text: "Update the posted message", disabled: true, title: "Changes the message this embed was last posted as" });
    const delBtn = h("button", { type: "button", class: "btn gray small", text: "Delete saved", disabled: true });
    saveBtn.addEventListener("click", () => busy(saveBtn, async () => { await saveNow(); toast("Saved.", "ok"); loadSaved(); }));
    postBtn.addEventListener("click", () => busy(postBtn, async () => {
      if (!channel.value) { toast("Pick a channel to post in.", "error"); return; }
      const e = await saveNow();
      const r = await api("/api/embeds/post", { guild_id: g(), id: e.id, channel_id: channel.value });
      toast("Posted.", "ok", r.link ? { label: "Open in Discord", href: r.link } : undefined);
      loadSaved();
    }));
    updateBtn.addEventListener("click", () => busy(updateBtn, async () => { await saveNow(); await api("/api/embeds/update", { guild_id: g(), id: current }); toast("The posted message is updated.", "ok"); loadSaved(); }));
    delBtn.addEventListener("click", () => busy(delBtn, async () => { await api("/api/embeds/delete", { guild_id: g(), id: current }); current = null; name.value = ""; toast("Deleted. Anything already posted stays in Discord.", "ok"); loadSaved(); }));
    guild.addEventListener("change", () => { current = null; loadSaved(); });

    app.append(
      h("div", { class: "panel" }, h("div", { class: "row" }, servers.length > 1 ? field("Server", guild) : null), h("h3", { text: "Saved" }), savedBox),
      h("div", { class: "emb-grid" },
        h("div", { class: "panel" }, h("h3", { text: "Design" }), editor),
        h("div", { class: "emb-side" },
          h("div", { class: "panel emb-sticky" }, h("h3", { text: "Preview" }), preview,
            h("div", { class: "emb-actions" }, field("Name", name), field("Post in", channel), h("div", { class: "chips" }, postBtn, saveBtn, updateBtn), delBtn)))));
    build(); loadSaved();
  }
  root.EmbedsUI = { view };
})(window);
