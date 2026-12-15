// The Tournaments page: your server's tournaments and a live bracket you can report scores from.
// app.js hands over its helpers (ctx) and calls TourneyUI.view(ctx, id).
(function (root) {
  "use strict";
  const STATUS = { signup: "Sign-ups open", running: "In progress", done: "Finished", cancelled: "Called off" };

  function roundName(r, rounds) { const left = rounds - r; return left === 0 ? "Final" : left === 1 ? "Semifinals" : left === 2 ? "Quarterfinals" : `Round ${r}`; }

  async function listView(ctx) {
    const { api, app, busy, field, h, navigate, pageHead, select, serverPicker, state, toast } = ctx;
    const servers = state.me.servers.filter(g => g.bot !== false);
    app.replaceChildren(pageHead("Tournaments", "Brackets for your server: sign-ups, a live bracket, and scores both players confirm."));
    if (!servers.length) { app.append(h("div", { class: "empty", text: "Add the bot to a server first, then come back to run a tournament." })); return; }
    const guild = serverPicker(servers);
    const listBox = h("div", { class: "tn-list" }), formBox = h("div", { class: "panel" });
    app.append(h("div", { class: "row" }, field("Server", guild)), formBox, listBox);
    const load = async () => {
      listBox.replaceChildren(h("p", { class: "muted", text: "Loading…" }));
      try {
        const d = await api("/api/tournaments?guild=" + encodeURIComponent(guild.value));
        listBox.replaceChildren(...(d.tournaments.length ? d.tournaments.map(t => {
          const card = h("a", { class: "tn-card st-" + t.status, href: "/tournaments/" + t.id },
            h("div", { class: "tn-card-top" }, h("span", { class: "tn-trophy", text: t.status === "done" ? "👑" : "🏆" }), h("span", { class: "chip", text: STATUS[t.status] })),
            h("h3", { text: t.title }),
            h("p", { class: "muted small", text: [t.game, t.format === "robin" ? "Round robin" : "Single elimination", `${t.players}/${t.max} players`].filter(Boolean).join(" · ") }),
            t.prize ? h("p", { class: "tn-prize", text: "🎁 " + t.prize }) : null,
            t.mine ? h("span", { class: "chip ok", text: "You're in" }) : null);
          card.addEventListener("click", e => { e.preventDefault(); navigate("/tournaments/" + t.id); });
          return card;
        }) : [h("div", { class: "empty", text: "No tournaments in this server yet. Start the first one above." })]));
      } catch (e) { listBox.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
    };
    const title = h("input", { type: "text", maxlength: "80", placeholder: "Friday Rocket League Cup" });
    const game = h("input", { type: "text", maxlength: "60", placeholder: "Rocket League" });
    const prize = h("input", { type: "text", maxlength: "80", placeholder: "Optional, like a Steam key" });
    const format = select([["single", "Single elimination"], ["robin", "Round robin (3-12)"]], "single");
    const max = h("input", { type: "number", min: "2", max: "64", value: "16" });
    format.addEventListener("change", () => { max.value = format.value === "robin" ? "8" : "16"; max.max = format.value === "robin" ? "12" : "64"; });
    const chan = select([["", "Loading channels…"]], "");
    const loadChannels = () => api("/api/servers/channels?guild=" + encodeURIComponent(guild.value)).then(c => chan.replaceChildren(...c.channels.map(x => h("option", { value: x.id, text: "#" + x.name })))).catch(() => chan.replaceChildren(h("option", { value: "", text: "The bot can't see this server's channels" })));
    const go = h("button", { class: "btn blue", type: "button", text: "Post sign-ups" });
    go.addEventListener("click", () => busy(go, async () => {
      const r = await api("/api/tournaments", { guild_id: guild.value, channel_id: chan.value, title: title.value, game: game.value, prize: prize.value, format: format.value, max: Number(max.value) });
      toast("Sign-ups are up in Discord.", "ok"); navigate("/tournaments/" + r.id);
    }));
    formBox.append(h("h3", { text: "Start a tournament" }),
      h("div", { class: "grid two" }, field("Name", title), field("Game", game), field("Format", format), field("Most players", max), field("Prize", prize), field("Post it in", chan)), go,
      h("p", { class: "muted small", text: "Members press Join on the card in Discord, or here. When you start it, the seeds are drawn at random and each match gets its own card." }));
    guild.addEventListener("change", () => { load(); loadChannels(); });
    load(); loadChannels();
  }

  async function bracketView(ctx, id) {
    const { api, app, busy, h, navigate, pageHead, toast } = ctx;
    const box = h("div", { class: "muted", text: "Loading…" });
    app.replaceChildren(box);
    let d, timer = null;
    const nameOf = key => d.players.find(p => p.key === key)?.name ?? (key ? "Player" : "");

    function scoreForm(m) {
      const mine = h("input", { type: "number", min: "0", max: "999", class: "tn-score", "aria-label": "Your score", placeholder: d.host && !m.mine ? nameOf(m.p1) : "You" });
      const theirs = h("input", { type: "number", min: "0", max: "999", class: "tn-score", "aria-label": "Opponent's score", placeholder: d.host && !m.mine ? nameOf(m.p2) : "Them" });
      const send = h("button", { class: "btn blue small", type: "button", text: m.mine ? "Report" : "Set result" });
      send.addEventListener("click", () => busy(send, async () => {
        const r = await api("/api/tournament/report", { match: m.id, mine: Number(mine.value), theirs: Number(theirs.value) });
        toast(r.result === "final" ? "Result saved." : "Sent. Your opponent confirms it in Discord or here.", "ok"); load();
      }));
      return h("div", { class: "tn-report" }, mine, h("span", { text: "–" }), theirs, send);
    }
    function confirmRow(m) {
      const ok = h("button", { class: "btn green small", type: "button", text: "Confirm" }), no = h("button", { class: "btn red small", type: "button", text: "Dispute" });
      ok.addEventListener("click", () => busy(ok, async () => { await api("/api/tournament/confirm", { match: m.id }); toast("Confirmed.", "ok"); load(); }));
      no.addEventListener("click", () => busy(no, async () => { await api("/api/tournament/confirm", { match: m.id, dispute: true }); toast("Disputed. The host will sort it out.", "ok"); load(); }));
      return h("div", { class: "tn-report" }, h("span", { class: "muted small", text: `${nameOf(m.reported.by)} says ${m.reported.s1}–${m.reported.s2}` }), ok, no);
    }
    function matchBox(m) {
      const row = (key, score) => h("div", { class: "tn-side" + (m.winner && m.winner === key ? " won" : "") + (d.players.find(p => p.key === key)?.you ? " you" : "") },
        h("span", { class: "tn-name", text: key ? nameOf(key) : (m.status === "done" && m.round === 1 ? "bye" : "—") }), h("b", { text: score ?? "" }));
      const el = h("div", { class: "tn-match " + m.status + (m.mine ? " mine" : "") }, h("span", { class: "tn-mid", text: "#" + m.id }), row(m.p1, m.s1), row(m.p2, m.s2));
      if (d.status === "running" && m.status === "ready" && (m.mine || d.host || d.manage)) {
        const reporter = m.reported?.by && d.players.find(p => p.key === m.reported.by)?.you;
        if (m.reported && !reporter && m.mine) el.append(confirmRow(m));
        else if (m.reported && reporter) el.append(h("p", { class: "muted small", text: "Waiting for your opponent to confirm." }));
        else el.append(scoreForm(m));
      }
      return el;
    }

    function draw() {
      const actions = [];
      if (d.status === "signup" && d.member) {
        const j = h("button", { class: "btn " + (d.joined ? "gray" : "green"), type: "button", text: d.joined ? "Leave" : "Join" });
        j.addEventListener("click", () => busy(j, async () => { await api("/api/tournament/join", { id: d.id, leave: d.joined }); load(); }));
        actions.push(j);
      }
      if (d.status === "signup" && (d.host || d.manage)) {
        const s = h("button", { class: "btn blue", type: "button", text: "Start the bracket" });
        s.addEventListener("click", () => busy(s, async () => { await api("/api/tournament/start", { id: d.id }); toast("It's live!", "ok"); load(); }));
        actions.push(s);
      }
      if ((d.status === "signup" || d.status === "running") && (d.host || d.manage)) {
        const c = h("button", { class: "btn red small", type: "button", text: "Call it off" });
        c.addEventListener("click", () => busy(c, async () => { if (!confirm("Call this tournament off? This can't be undone.")) return; await api("/api/tournament/cancel", { id: d.id }); load(); }));
        actions.push(c);
      }
      if (!d.signedIn && d.status === "signup") actions.push(h("a", { class: "btn blue", href: "/auth/login", text: "Sign in with Discord to join" }));
      const share = h("button", { class: "btn gray small", type: "button", text: "Copy link" });
      share.addEventListener("click", async () => { try { await navigator.clipboard.writeText((window.svcShort ? await window.svcShort(location.origin + "/tournaments/" + d.id) : location.origin + "/tournaments/" + d.id)); toast("Link copied.", "ok"); } catch { toast("Couldn't copy. The link is in your address bar.", "warn"); } });
      actions.push(share);

      const hero = h("div", { class: "tn-hero st-" + d.status },
        h("p", { class: "tn-eyebrow", text: `${d.server.name} · ${STATUS[d.status]}` }), h("h1", { text: d.title }),
        h("p", { class: "tn-sub", text: [d.game, d.formatName, `${d.players.length}/${d.max} players`, d.prize ? "🎁 " + d.prize : null].filter(Boolean).join(" · ") }),
        d.winner ? h("div", { class: "tn-champ" }, h("span", { text: "👑" }), h("div", {}, h("small", { text: "Champion" }), h("b", { text: d.winner }))) : null,
        h("div", { class: "tn-actions" }, actions));

      let body;
      if (d.status === "signup") {
        body = h("div", { class: "panel" }, h("h3", { text: `Signed up (${d.players.length})` }),
          d.players.length ? h("ol", { class: "tn-players" }, d.players.map(p => h("li", { class: p.you ? "you" : "", text: p.name }))) : h("p", { class: "muted", text: "Nobody yet." }));
      } else if (d.format === "robin") {
        const rounds = [...new Set(d.matches.map(m => m.round))];
        body = h("div", {},
          h("div", { class: "panel" }, h("h3", { text: "Table" }), h("table", { class: "tn-table" },
            h("thead", {}, h("tr", {}, ["#", "Player", "P", "W", "D", "L", "+/-", "Pts"].map(x => h("th", { text: x })))),
            h("tbody", {}, (d.table || []).map((r, i) => h("tr", { class: d.players.find(p => p.key === r.key)?.you ? "you" : "" },
              [i + 1, r.name, r.played, r.won, r.drawn, r.lost, (r.gf - r.ga > 0 ? "+" : "") + (r.gf - r.ga), r.points].map((v, k) => h(k === 7 ? "th" : "td", { text: String(v) }))))))),
          h("div", { class: "tn-rounds" }, rounds.map(r => h("div", { class: "tn-col" }, h("h4", { text: "Round " + r }), d.matches.filter(m => m.round === r).map(matchBox)))));
      } else {
        const cols = [];
        for (let r = 1; r <= d.rounds; r++) cols.push(h("div", { class: "tn-col" }, h("h4", { text: roundName(r, d.rounds) }), h("div", { class: "tn-col-in" }, d.matches.filter(m => m.round === r).map(matchBox))));
        body = h("div", { class: "tn-bracket", role: "region", "aria-label": "Bracket", tabindex: "0" }, cols);
      }
      const mineOpen = d.matches.filter(m => m.mine && m.status === "ready");
      box.className = "tn";
      box.replaceChildren(hero,
        mineOpen.length && d.status === "running" ? h("div", { class: "notice ok" }, h("b", { text: "You're up! " }), `Play ${mineOpen.map(m => "vs " + nameOf(d.players.find(p => p.you)?.key === m.p1 ? m.p2 : m.p1)).join(", ")}, then report the score below.`) : null,
        body,
        h("p", { class: "muted small", text: d.status === "running" ? "This page updates by itself." : "" }));
    }
    async function load() {
      try { d = await api("/api/tournament?id=" + encodeURIComponent(id)); draw(); }
      catch (e) { box.className = ""; box.replaceChildren(pageHead("Tournament", ""), h("div", { class: "notice warn", text: e.message }), h("a", { href: "/tournaments", text: "All tournaments", onclick: ev => { ev.preventDefault(); navigate("/tournaments"); } })); }
    }
    await load();
    timer = setInterval(() => { if (!box.isConnected) { clearInterval(timer); return; } if (d && d.status === "running" && !document.hidden && !box.querySelector("input:focus")) load(); }, 15000);
  }

  function view(ctx, id) { return id ? bracketView(ctx, id) : listView(ctx); }
  root.TourneyUI = { view };
})(window);
