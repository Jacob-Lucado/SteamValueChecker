// Game guides: browse and read them (public), write and upvote them (signed in).
// /guides is the list, /guides/<id> one guide, /guides?write=1 the editor, /guides?game=<id> one game's guides.
// app.js hands over its helpers (ctx) and calls GuidesUI.view(ctx, id).
(function (root) {
  "use strict";
  const art = appid => (appid ? `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg` : null);
  const when = ms => new Date(ms).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });

  /** Guide text (a small, safe markdown) as page elements: headings, lists, quotes, code blocks, **bold**, *italic*, `code`, [links](https://…). */
  function render(h, text) {
    const inline = s => {
      const out = [], re = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|_[^_\n]+_|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
      let last = 0, m;
      while ((m = re.exec(s))) {
        if (m.index > last) out.push(s.slice(last, m.index));
        const t = m[0];
        if (t.startsWith("**")) out.push(h("strong", {}, inline(t.slice(2, -2))));
        else if (t.startsWith("`")) out.push(h("code", { text: t.slice(1, -1) }));
        else if (t.startsWith("[")) { const i = t.indexOf("]("); out.push(h("a", { href: t.slice(i + 2, -1), target: "_blank", rel: "noopener noreferrer nofollow ugc", text: t.slice(1, i) })); }
        else out.push(h("em", {}, inline(t.slice(1, -1))));
        last = m.index + t.length;
      }
      if (last < s.length) out.push(s.slice(last));
      return out;
    };
    const lines = String(text || "").split("\n"), out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^```/.test(line)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); out.push(h("pre", {}, h("code", { text: buf.join("\n") }))); continue; }
      const hd = /^(#{1,3})\s+(.*)$/.exec(line);
      if (hd) { out.push(h("h" + (hd[1].length + 1), {}, inline(hd[2]))); continue; }
      if (/^\s*[-*]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
        const ordered = /^\s*\d+[.)]\s+/.test(line), items = [];
        while (i < lines.length && (ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*]\s+/).test(lines[i])) items.push(h("li", {}, inline(lines[i++].replace(/^\s*(?:[-*]|\d+[.)])\s+/, ""))));
        i--; out.push(h(ordered ? "ol" : "ul", {}, items)); continue;
      }
      if (/^>\s?/.test(line)) { const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, "")); i--; out.push(h("blockquote", {}, inline(buf.join(" ")))); continue; }
      if (!line.trim()) continue;
      const buf = [line]; while (i + 1 < lines.length && lines[i + 1].trim() && !/^(#{1,3}\s|```|>|\s*[-*]\s|\s*\d+[.)]\s)/.test(lines[i + 1])) buf.push(lines[++i]);
      out.push(h("p", {}, inline(buf.join(" "))));
    }
    return out;
  }

  async function view(ctx, id) {
    const { api, app, h, navigate, state, toast } = ctx;
    const params = new URLSearchParams(location.search);
    if (id) return reader(Number(id));
    if (params.get("write") || params.get("edit")) {
      if (!state.me) { app.replaceChildren(h("div", { class: "gv-empty" }, h("span", { text: "✍️" }), h("h3", { text: "Sign in to write a guide" }), h("p", { class: "muted", text: "It's free and takes one click with Discord." }), h("a", { class: "btn blue", href: "/auth/login", text: "Sign in with Discord" }))); return; }
      return writer(Number(params.get("edit")) || null);
    }
    return list(params.get("game"));

    function authorLine(a, extra) {
      const who = a.slug ? h("a", { href: "/u/" + a.slug, text: a.name }) : h("span", { text: a.name });
      return h("div", { class: "gd-author" }, a.avatar ? h("img", { src: a.avatar, alt: "", class: "gd-av" }) : h("span", { class: "gd-av init", text: (a.name || "?").slice(0, 1).toUpperCase() }),
        h("div", {}, h("div", { class: "gd-who" }, who, h("span", { class: "gd-rank", title: `${a.rep} upvotes on ${a.guides} guide${a.guides === 1 ? "" : "s"}`, text: `${a.rank.icon} ${a.rank.name} · ${a.rep}` })), extra ? h("div", { class: "muted small", text: extra }) : null));
    }
    function voteBtn(g, signedIn, mine) {
      const b = h("button", { type: "button", class: "gd-vote" + (g.voted ? " on" : ""), "aria-pressed": String(Boolean(g.voted)), title: mine ? "Your own guide" : "Upvote if this helped" },
        h("span", { "aria-hidden": "true", text: "▲" }), h("b", { text: String(g.votes) }));
      if (mine) b.disabled = true;
      b.addEventListener("click", async e => {
        e.preventDefault(); e.stopPropagation();
        if (!signedIn) { toast("Sign in to upvote guides.", "error"); return; }
        try { const r = await api("/api/guides/vote", { id: g.id }); g.voted = r.voted; g.votes = r.votes; b.classList.toggle("on", r.voted); b.setAttribute("aria-pressed", String(r.voted)); b.querySelector("b").textContent = String(r.votes); }
        catch (err) { toast(err.message, "error"); }
      });
      return b;
    }
    function guideCard(g, signedIn) {
      const a = h("a", { class: "gd-card", href: "/guides/" + g.id },
        h("div", { class: "gd-art" }, g.game.appid ? h("img", { src: art(g.game.appid), alt: "", loading: "lazy" }) : h("span", { text: "🎮" }), h("span", { class: "gd-game", text: g.game.title })),
        h("div", { class: "gd-card-in" }, h("h3", { text: g.title }), h("p", { class: "muted small gd-ex", text: g.excerpt + (g.excerpt.length >= 180 ? "…" : "") }),
          h("div", { class: "gd-meta" }, h("span", { class: "small", text: `by ${g.author.name}` }), h("span", { class: "muted small", text: `👁 ${g.views}` }), voteBtn(g, signedIn, false))));
      return a;
    }

    async function list(gameId) {
      app.replaceChildren(h("p", { class: "muted", text: "Loading guides…" }));
      let sort = "top", term = "", page = 0, d;
      const grid = h("div", { class: "gd-grid" }), more = h("button", { type: "button", class: "btn gray", text: "Show more", hidden: true });
      async function load(reset = true) {
        if (reset) page = 0;
        try { d = await api(`/api/public/guides?sort=${sort}&q=${encodeURIComponent(term)}&page=${page}${gameId ? "&game=" + encodeURIComponent(gameId) : ""}`); }
        catch (e) { grid.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
        const cards = d.guides.map(g => guideCard(g, d.signedIn));
        if (reset) grid.replaceChildren(...(cards.length ? cards : [h("div", { class: "gv-empty" }, h("span", { text: "📖" }), h("h3", { text: term ? "No guides match that" : "No guides here yet" }), h("p", { class: "muted", text: "Be the first: share what you wish you'd known when you started." }))]));
        else grid.append(...cards);
        more.hidden = !d.more;
        return d;
      }
      more.addEventListener("click", () => { page++; load(false); });
      const search = h("input", { type: "search", class: "fd-search", placeholder: "Search guides or games", "aria-label": "Search guides" });
      let timer; search.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => { term = search.value.trim(); load(); }, 250); });
      const chips = h("div", { class: "cmdx-chips" });
      const drawChips = () => chips.replaceChildren(...[["top", "🔥 Most helpful"], ["new", "🆕 Newest"]].map(([k, label]) => {
        const b = h("button", { type: "button", class: "cmdx-chip" + (sort === k ? " on" : ""), "aria-pressed": String(sort === k), text: label });
        b.addEventListener("click", () => { sort = k; drawChips(); load(); }); return b;
      }));
      drawChips();
      const write = h("a", { class: "btn green", href: "/guides?write=1" + (gameId ? "&game=" + encodeURIComponent(gameId) : ""), text: "✍️ Write a guide" });
      const first = await load();
      if (!first) { app.replaceChildren(grid); return; }
      const gameTitle = gameId ? first.guides[0]?.game.title : null;
      const extras = [];
      if (first.games.length) extras.push(h("div", { class: "panel" }, h("h3", { text: "Games with guides" }), h("div", { class: "gd-games" }, first.games.map(gm =>
        h("a", { class: "gd-gchip", href: "/guides?game=" + encodeURIComponent(gm.id) }, gm.appid ? h("img", { src: art(gm.appid), alt: "", loading: "lazy" }) : null, h("span", { text: gm.title }), h("b", { text: String(gm.guides) }))))));
      if (first.writers.length) extras.push(h("div", { class: "panel" }, h("h3", { text: "Top writers" }), h("div", { class: "gd-writers" }, first.writers.map(w => authorLine(w, `${w.guides} guide${w.guides === 1 ? "" : "s"}`)))));
      app.replaceChildren(
        h("div", { class: "gv-hero gd-hero" }, h("span", { class: "gv-orb o1" }), h("span", { class: "gv-orb o2" }),
          h("div", { class: "gv-hero-in" }, h("p", { class: "gv-eyebrow", text: "📖 Game guides" }), h("h1", { text: gameId ? `Guides for ${gameTitle || "this game"}` : "Guides by players, for players" }),
            h("p", { class: "gv-sub", text: "Tips, builds, routes and the stuff nobody tells you. Upvote what helped; the best writers earn their rank." }),
            h("div", { class: "row" }, write, gameId ? h("a", { class: "btn gray", href: "/guides", text: "All guides" }) : null))),
        h("div", { class: "cmdx-tools gd-tools" }, search, chips),
        grid, h("div", { class: "row" }, more), ...extras);
    }

    async function reader(gid) {
      app.replaceChildren(h("p", { class: "muted", text: "Loading…" }));
      let d;
      try { d = await api("/api/public/guide?id=" + gid); } catch (e) { app.replaceChildren(h("div", { class: "gv-empty" }, h("span", { text: "📖" }), h("h3", { text: e.message }), h("a", { class: "btn gray", href: "/guides", text: "All guides" }))); return; }
      const g = d.guide;
      document.title = `${g.title} · ${g.game.title} guide`;
      const tools = [];
      if (d.canEdit) {
        tools.push(h("a", { class: "btn gray small", href: "/guides?edit=" + g.id, text: "Edit" }));
        const del = h("button", { type: "button", class: "btn red small", text: "Delete" });
        del.addEventListener("click", async () => { if (!confirm("Delete this guide? Its upvotes go with it.")) return; try { await api("/api/guides/delete", { id: g.id }); toast("Deleted.", "ok"); navigate("/guides"); } catch (e) { toast(e.message, "error"); } });
        tools.push(del);
      }
      if (d.canHide) {
        const hide = h("button", { type: "button", class: "btn gray small", text: g.hidden ? "Unhide" : "Hide from everyone" });
        hide.addEventListener("click", async () => { try { await api("/api/guides/hide", { id: g.id, hidden: !g.hidden }); toast(g.hidden ? "Visible again." : "Hidden.", "ok"); reader(gid); } catch (e) { toast(e.message, "error"); } });
        tools.push(hide);
      }
      const share = h("button", { type: "button", class: "btn gray small", text: "Copy link" });
      share.addEventListener("click", async () => { try { await navigator.clipboard.writeText((window.svcShort ? await window.svcShort(location.origin + "/guides/" + g.id) : location.origin + "/guides/" + g.id)); toast("Link copied.", "ok"); } catch { toast(location.origin + "/guides/" + g.id, "ok"); } });
      tools.push(share);
      app.replaceChildren(
        h("article", { class: "gd-read" },
          h("div", { class: "gd-read-art" }, g.game.appid ? h("img", { src: art(g.game.appid), alt: "" }) : null,
            h("div", { class: "gd-read-head" }, h("a", { class: "gd-game", href: "/guides?game=" + encodeURIComponent(g.game.id), text: g.game.title + " guides" }), h("h1", { text: g.title }))),
          g.hidden ? h("div", { class: "notice warn", text: "This guide is hidden from everyone else." }) : null,
          h("div", { class: "gd-read-bar" }, authorLine(g.author, `${when(g.createdAt)}${g.updatedAt - g.createdAt > 3600_000 ? ` · updated ${when(g.updatedAt)}` : ""} · 👁 ${g.views}`), voteBtn(g, d.signedIn, d.mine)),
          h("div", { class: "gd-body" }, render(h, g.body)),
          h("div", { class: "gd-read-foot" }, h("span", { class: "muted small", text: d.mine ? "Upvotes from other players count toward your writer rank." : "Did this help? Upvote it so others find it." }), voteBtn(g, d.signedIn, d.mine), h("div", { class: "chips" }, tools))),
        d.more.length ? h("div", { class: "panel" }, h("h3", { text: `More ${g.game.title} guides` }), h("div", { class: "gd-grid" }, d.more.map(x => guideCard(x, d.signedIn)))) : null,
        h("div", { class: "row" }, h("a", { class: "btn gray", href: "/guides", text: "← All guides" }), h("a", { class: "btn green", href: "/guides?write=1&game=" + encodeURIComponent(g.game.id), text: "✍️ Write one for this game" })));
    }

    async function writer(editId) {
      app.replaceChildren(h("p", { class: "muted", text: "Loading…" }));
      let game = null, cur = null;
      if (editId) {
        try { const d = await api("/api/public/guide?id=" + editId); if (!d.canEdit) throw new Error("That guide isn't yours to edit."); cur = d.guide; game = cur.game; }
        catch (e) { app.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
      }
      const gameIn = h("input", { type: "text", maxlength: "120", placeholder: "Game name or Steam store link", value: game ? game.title : "", "aria-label": "Game" });
      const gameOut = h("div", { class: "gd-picked" });
      const showGame = () => gameOut.replaceChildren(...(game ? [game.appid ? h("img", { src: art(game.appid), alt: "" }) : null, h("span", {}, "Writing for ", h("b", { text: game.title }))] : []));
      async function findGame() {
        const q = gameIn.value.trim(); if (!q) return null;
        if (game && game.title === q) return game;
        try { game = (await api("/api/guides/game?q=" + encodeURIComponent(q))).game; gameIn.value = game.title; showGame(); return game; }
        catch (e) { game = null; showGame(); toast(e.message, "error"); return null; }
      }
      gameIn.addEventListener("change", findGame);
      const preset = new URLSearchParams(location.search).get("game");
      if (!game && preset) { try { const d = await api(`/api/public/guides?game=${encodeURIComponent(preset)}`); const any = d.guides[0]; if (any) { game = any.game; gameIn.value = game.title; } } catch { /* they can type it */ } }
      showGame();
      const title = h("input", { type: "text", maxlength: "100", value: cur ? cur.title : "", placeholder: "Beginner tips for the first 10 hours", "aria-label": "Guide title" });
      const body = h("textarea", { rows: "16", maxlength: "15000", placeholder: "## What to do first\n- Turn on…\n- Don't sell…\n\n## Best early build\n**Weapon:** …\n\n> Tip: …", "aria-label": "Guide text" });
      body.value = cur ? cur.body : "";
      const preview = h("div", { class: "gd-body gd-preview" }), count = h("span", { class: "muted small" });
      const draw = () => { preview.replaceChildren(...(body.value.trim() ? render(h, body.value) : [h("p", { class: "muted", text: "Your guide shows here as you write." })])); count.textContent = `${body.value.length.toLocaleString()} / 15,000`; };
      body.addEventListener("input", draw);
      const save = h("button", { type: "button", class: "btn green", text: cur ? "Save changes" : "Publish guide" });
      save.addEventListener("click", async () => {
        save.disabled = true;
        try {
          const g = await findGame();
          if (!g) return;
          const r = await api("/api/guides/save", { id: cur ? cur.id : null, game: g, title: title.value, body: body.value });
          toast(cur ? "Saved." : "Published. Thanks for writing it!", "ok"); navigate("/guides/" + r.id);
        } catch (e) { toast(e.message, "error"); } finally { save.disabled = false; }
      });
      app.replaceChildren(
        h("div", { class: "page-head" }, h("h1", { text: cur ? "Edit your guide" : "Write a guide" }), h("p", { class: "muted", text: "Share what you wish you'd known. Players upvote what helps, and upvotes build your writer rank." })),
        h("div", { class: "gd-write" },
          h("div", { class: "panel gd-form" }, h("label", { class: "field" }, h("span", { text: "Game" }), gameIn), gameOut,
            h("label", { class: "field" }, h("span", { text: "Title" }), title),
            h("label", { class: "field" }, h("span", { text: "Guide" }), body),
            h("p", { class: "muted small" }, "Formatting: ", h("code", { text: "## Heading" }), " ", h("code", { text: "- list" }), " ", h("code", { text: "**bold**" }), " ", h("code", { text: "*italic*" }), " ", h("code", { text: "> tip" }), " ", h("code", { text: "[link](https://…)" })),
            h("div", { class: "row" }, save, h("a", { class: "btn gray", href: cur ? "/guides/" + cur.id : "/guides", text: "Cancel" }), count)),
          h("div", { class: "panel" }, h("h3", { text: "Preview" }), preview)));
      draw();
    }
  }
  root.GuidesUI = { view, render };
})(window);
