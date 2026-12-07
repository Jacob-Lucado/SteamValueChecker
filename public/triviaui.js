// A page of the dashboard, split out of app.js.
// app.js hands over its helpers (ctx) and calls TriviaUI.view(ctx).
(function (root) {
  "use strict";
  async function view(ctx) {
    const { api, app, busy, field, h, pageHead, select, serverPicker, state, toast } = ctx;
    const servers = state.me.servers.filter(g => g.bot !== false);
    const guild = serverPicker(servers), out = h("div");
    app.replaceChildren(pageHead("Trivia", "Guess the game from clues that get easier. Tap the right title; the sooner you get it, the more points. Scores add up per server. In Discord: /together trivia.",),
      h("div", { class: "panel" }, servers.length > 1 ? field("Server", guild) : null), out);
    async function load() {
      if (!servers.length) { out.replaceChildren(h("p", { class: "muted", text: "Invite the bot to a server first." })); return; }
      let d;
      try { d = await api("/api/trivia?guild=" + encodeURIComponent(guild.value)); } catch (e) { out.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
      const post = body => api("/api/trivia", { guild_id: guild.value, ...body });
      const parts = [];
      if (d.active) parts.push(h("div", { class: "notice ok", text: `A game is going: round ${d.active.round} of ${d.active.rounds}.` }));
      if (d.canManage && d.enabled) {
        if (d.active) {
          const stop = h("button", { class: "btn red", type: "button", text: "Stop the game" });
          stop.addEventListener("click", () => busy(stop, async () => { await post({ action: "stop" }); toast("Stopped. Scores so far are saved.", "ok"); load(); }));
          parts.push(h("div", { class: "panel" }, h("h3", { text: "Manage (Manage Server)" }), h("div", { class: "row" }, stop)));
        } else {
          const chSel = select(d.channels.map(c => [c.id, "#" + c.name]), d.channels[0] ? d.channels[0].id : "");
          const rounds = select([["3", "3 questions"], ["5", "5 questions"], ["8", "8 questions"], ["10", "10 questions"]], "5");
          const go = h("button", { class: "btn green", type: "button", text: "Start trivia" });
          go.addEventListener("click", () => busy(go, async () => { await post({ action: "start", channel_id: chSel.value, rounds: Number(rounds.value) }); toast("Trivia started.", "ok"); load(); }));
          parts.push(h("div", { class: "panel" }, h("h3", { text: "Start a game" }), field("Play in", chSel), field("Length", rounds), h("div", { class: "row" }, go)));
        }
      } else if (!d.canManage) parts.push(h("p", { class: "muted", text: "A server manager starts the games. Watch for the clues in the channel they pick." }));
      const medal = i => ["🥇", "🥈", "🥉"][i] || String(i + 1) + ".";
      parts.push(h("div", { class: "panel" }, h("h3", { text: "Leaderboard" }),
        d.top.length ? h("ul", { class: "plain" }, d.top.map((r, i) => h("li", { text: `${medal(i)} ${r.name}: ${r.points} pts, ${r.correct} right, ${r.wins} win${r.wins === 1 ? "" : "s"}` })))
          : h("p", { class: "muted", text: "No games played yet." }),
        d.mine ? h("p", { class: "muted small", text: `You: ${d.mine.points} pts from ${d.mine.played} game${d.mine.played === 1 ? "" : "s"}.` }) : null));
      parts.push(hiloPanel(d));
      out.replaceChildren(...parts);
      arcadePanel().then(p => { if (p && document.body.contains(out)) out.prepend(p); });
    }
    // Game Night Arcade: the voice channel Activity. It's played inside Discord, so this is what it is, how to open it, and the board.
    async function arcadePanel() {
      let a; try { a = await api("/api/arcade?guild=" + encodeURIComponent(guild.value)); } catch { return null; }
      const box = h("div", { class: "panel" }, h("h3", { text: "🕹️ Game Night Arcade" }));
      const paint = () => {
        const kids = [h("p", { class: "muted small", text: "Party games played together inside a Discord voice channel. Join a call, then use /together arcade or the 🚀 Activities button in the call and pick Steam Value Checker. Bots can fill in if you're on your own." })];
        if (a.level) kids.push(h("p", {}, h("b", { text: `Your Arcade level: ${a.level.level}` }), h("span", { class: "muted small", text: ` · ${a.level.xp.toLocaleString("en-US")} XP, ${a.level.need - a.level.into} to the next level · ${a.level.games} games, ${a.level.wins} wins` })));
        kids.push(h("div", { class: "grid three" }, Object.values(a.games).map(g => h("div", { class: "card" }, h("b", { text: `${g.emoji} ${g.name}` }), h("p", { class: "muted small", text: g.blurb })))));
        kids.push(h("h4", { text: "This server's best" }), a.top.length ? h("ul", { class: "plain" }, a.top.slice(0, 5).map((r, i) => h("li", { text: `${["🥇", "🥈", "🥉"][i] || (i + 1) + "."} ${r.name}: ${r.wins} win${r.wins === 1 ? "" : "s"}, ${r.points.toLocaleString("en-US")} points` })))
          : h("p", { class: "muted small", text: "No Arcade games in this server yet." }));
        // prizes I won, with the key behind a Reveal button
        if (a.mine.length) kids.push(h("h4", { text: "🏆 Your prizes" }), h("ul", { class: "plain" }, a.mine.map(p => {
          const out = h("span");
          const btn = h("button", { class: "btn green small", type: "button", text: p.claimed ? "Show again" : "Reveal", onclick: () => busy(btn, async () => {
            const r = await api("/api/arcade/reveal", { id: p.id });
            out.replaceChildren(r.key ? h("code", { class: "keybox", text: r.key }) : h("span", { class: "muted small", text: r.note }));
          }) });
          return h("li", {}, h("b", { text: p.title }), h("span", { class: "muted small", text: ` from ${p.server || "a server"} ` }), btn, " ", out);
        })));
        // what's up for grabs; managers can add and take down prizes
        const rule = p => (p.rule === "weekly" ? "this week's top Arcade scorer" : `first to ${p.target} Arcade win${p.target === 1 ? "" : "s"}`);
        const shelf = a.prizes.filter(p => !p.status || p.status === "open");
        kids.push(h("h4", { text: "Prizes up for grabs" }), shelf.length ? h("ul", { class: "plain" }, shelf.map(p => h("li", {}, h("b", { text: p.title }), h("span", { class: "muted small", text: ` · ${rule(p)}${p.hasKey ? " · key stored" : ""}` }),
          a.canManage ? h("button", { class: "btn red small", type: "button", text: "Take down", onclick: e => busy(e.currentTarget, async () => { a.prizes = (await api("/api/arcade/prizes", { guild_id: guild.value, remove: p.id })).prizes; paint(); }) }) : null)))
          : h("p", { class: "muted small", text: a.canManage ? "None yet. Add a game key below and players will compete for it." : "No prizes right now." }));
        if (a.canManage) {
          const won = a.prizes.filter(p => p.status === "won" || p.status === "claimed");
          if (won.length) kids.push(h("p", { class: "muted small", text: "Won: " + won.map(p => `${p.title} → ${p.winner}${p.status === "claimed" ? " (claimed)" : ""}`).join(" · ") }));
          const title = h("input", { type: "text", maxlength: "80", placeholder: "Prize, like Hades II (Steam key)" });
          const key = h("input", { type: "text", maxlength: "500", placeholder: "The key (optional, kept encrypted)", autocomplete: "off", spellcheck: "false" });
          const how = h("select", {}, h("option", { value: "weekly", text: "This week's top Arcade scorer" }), h("option", { value: "wins", text: "First player to reach a number of wins" }));
          const target = h("input", { type: "number", min: "1", max: "100", value: "3", "aria-label": "Wins needed" });
          const tRow = h("label", { class: "field" }, "Wins needed", target); tRow.hidden = true;
          how.addEventListener("change", () => { tRow.hidden = how.value !== "wins"; });
          const add = h("button", { class: "btn green", type: "button", text: "Add prize", onclick: () => busy(add, async () => {
            a.prizes = (await api("/api/arcade/prizes", { guild_id: guild.value, title: title.value, key: key.value, rule: how.value, target: Number(target.value) })).prizes; paint();
          }) });
          kids.push(h("div", { class: "row" }, field("Prize", title), field("Key", key)), h("div", { class: "row" }, field("How it's won", how), tRow, h("div", { class: "shrink" }, add)),
            h("p", { class: "muted small", text: "Weekly prizes are decided every Monday (midnight UTC). The winner gets a DM and reveals the key on this page; only they can see it." }));
        }
        box.replaceChildren(box.firstChild, ...kids);
      };
      paint();
      return box;
    }

    // Higher or lower: a solo streak game. Best streaks count for the server picked above.
    function hiloPanel(d) {
      const box = h("div", { class: "panel" }, h("h3", { text: "🔼🔽 Higher or lower" }));
      if (!d.hilo || !d.hilo.available) { box.append(h("p", { class: "muted", text: "Not available right now." })); return box; }
      const stage = h("div"), start = h("button", { class: "btn green", type: "button", text: d.hilo.mine ? "Play again" : "Start a streak" });
      const step = body => api("/api/hilo", { guild_id: guild.value, ...body });
      const gameCard = (r, streak, token, note) => {
        const guess = dir => busy(hi, async () => {
          const res = await step({ token, dir });
          if (!res.correct) {
            stage.replaceChildren(h("div", { class: "notice warn", text: `❌ ${res.reveal.name} has ${res.reveal.value}. Final streak: ${res.streak}. Your best here: ${res.best}.` }), start);
            start.textContent = "Play again"; return;
          }
          stage.replaceChildren(gameCard(res.round, res.streak, res.token, `✅ ${res.reveal.name} has ${res.reveal.value}.`));
        });
        const hi = h("button", { class: "btn green", type: "button", text: "Higher ⬆️", onclick: () => guess("h") });
        const lo = h("button", { class: "btn red", type: "button", text: "Lower ⬇️", onclick: () => guess("l") });
        return h("div", {}, note ? h("div", { class: "notice ok", text: note }) : null,
          h("p", { class: "muted small", text: streak ? `Streak: ${streak}` : "First guess" }),
          h("p", {}, h("strong", { text: r.a.name }), ` has a ${r.label} of `, h("strong", { text: r.a.value }), "."),
          h("p", {}, "Does ", h("strong", { text: r.b.name }), ` have a higher or lower ${r.label}?`),
          h("div", { class: "row" }, hi, lo));
      };
      start.addEventListener("click", () => busy(start, async () => { const res = await step({}); stage.replaceChildren(gameCard(res.round, 0, res.token, null)); }));
      box.append(h("p", { class: "muted small", text: "Guess whether the next game's launch price, Steam review count or Metacritic score is higher or lower. Every right guess keeps the streak going. In Discord: /together trivia hilo." }), stage, h("div", { class: "row" }, start));
      stage.replaceChildren();
      if (d.hilo.top.length) box.append(h("ul", { class: "plain" }, d.hilo.top.map((r, i) => h("li", { text: `${["🥇", "🥈", "🥉"][i] || (i + 1) + "."} ${r.name}: ${r.best} in a row` }))));
      if (d.hilo.mine) box.append(h("p", { class: "muted small", text: `Your best here: ${d.hilo.mine.best}.` }));
      return box;
    }
    guild.addEventListener("change", load); await load();
  }
  root.TriviaUI = { view };
})(window);
