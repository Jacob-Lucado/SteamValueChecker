// The Insights page: how a server is doing, for its managers.
// app.js hands over its helpers (ctx) and calls InsightsUI.view(ctx).
(function (root) {
  "use strict";
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const hourText = h => new Date(2026, 0, 4, h).toLocaleTimeString([], { hour: "numeric" });

  async function view(ctx) {
    const { api, app, field, h, lineChart, pageHead, select, serverPicker, state } = ctx;
    const servers = state.me.servers.filter(g => g.manageable && g.bot !== false);
    app.replaceChildren(pageHead("Server insights", "How your server is doing: activity, voice time, who's joining and leaving, and when people are around."));
    if (!servers.length) { app.append(h("div", { class: "empty", text: "Insights are for server managers. Add the bot to a server you manage first." })); return; }
    const guild = serverPicker(servers), range = select([["7", "Last 7 days"], ["30", "Last 30 days"], ["60", "Last 60 days"]], "30");
    const out = h("div", { class: "ins" });
    app.append(h("div", { class: "row" }, field("Server", guild), field("Range", range)), out);

    function tile(label, now, before, fmt = n => n.toLocaleString()) {
      const diff = before ? Math.round((now - before) / before * 100) : null;
      return h("div", { class: "tile ins-tile" }, h("div", { class: "k", text: label }), h("div", { class: "v", text: fmt(now) }),
        diff === null || !Number.isFinite(diff) ? h("div", { class: "s", text: before === 0 && now ? "new" : "—" }) : h("div", { class: "s " + (diff >= 0 ? "up" : "down"), text: `${diff >= 0 ? "▲" : "▼"} ${Math.abs(diff)}% vs the ${range.value} days before` }));
    }
    function heatmap(rows) {
      const off = -new Date().getTimezoneOffset(), grid = Array.from({ length: 7 }, () => Array(24).fill(0));
      for (const r of rows) { const d = new Date(Date.parse(r.day + "T00:00:00Z") + r.hour * 3600_000 + off * 60_000); grid[d.getUTCDay()][d.getUTCHours()] += r.messages; }
      const max = Math.max(1, ...grid.flat());
      const cells = [h("span", { class: "ins-hm-corner" }), ...Array.from({ length: 24 }, (_, hr) => h("span", { class: "ins-hm-h", text: hr % 3 === 0 ? hourText(hr) : "" }))];
      grid.forEach((row, dow) => {
        cells.push(h("span", { class: "ins-hm-d", text: DAYS[dow] }));
        row.forEach((n, hr) => { const c = h("span", { class: "ins-hm-c", title: `${DAYS[dow]} ${hourText(hr)}: ${n} messages` }); c.style.setProperty("--v", (n / max).toFixed(3)); cells.push(c); });
      });
      const best = grid.flatMap((row, dow) => row.map((n, hr) => ({ dow, hr, n }))).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 3);
      return h("div", { class: "panel" }, h("h3", { text: "When people are around" }),
        h("p", { class: "muted small", text: "Messages by hour over the last four weeks, in your time zone. Darker is busier." }),
        h("div", { class: "ins-hm", role: "img", "aria-label": "Activity by day and hour" }, cells),
        best.length ? h("p", { class: "ins-best" }, h("b", { text: "Best times for an event: " }), best.map(b => `${DAYS[b.dow]} around ${hourText(b.hr)}`).join(" · ")) : null);
    }
    async function load() {
      out.replaceChildren(h("p", { class: "muted", text: "Loading…" }));
      let d;
      try { d = await api(`/api/insights?guild=${encodeURIComponent(guild.value)}&days=${range.value}`); } catch (e) { out.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
      if (!d.tracking) { out.replaceChildren(h("div", { class: "empty", text: "Nothing counted yet. Insights start the moment the bot is in your server, so check back tomorrow." })); return; }
      const pts = k => d.series.map(r => ({ x: Date.parse(r.day + "T12:00:00Z"), y: r[k] }));
      const hrs = m => (m >= 600 ? Math.round(m / 60).toLocaleString() + " h" : m.toLocaleString() + " min");
      const chans = d.channels.length ? h("div", { class: "panel" }, h("h3", { text: "Busiest channels" }), h("div", { class: "ins-bars" }, d.channels.map(c => {
        const bar = h("i"); bar.style.width = Math.max(3, Math.round(c.messages / d.channels[0].messages * 100)) + "%";
        return h("div", { class: "ins-bar" }, h("span", { class: "ins-bar-name", text: c.name ? "#" + c.name : "a deleted channel" }), h("span", { class: "ins-bar-track" }, bar), h("b", { text: c.messages.toLocaleString() }));
      }))) : null;
      out.replaceChildren(
        h("div", { class: "grid four ins-tiles" }, tile("Messages", d.totals.messages, d.before.messages), tile("Active members", d.totals.active, d.before.active), tile("Voice time", d.totals.voice, d.before.voice, hrs), tile("Joined", d.totals.joins, d.before.joins)),
        h("div", { class: "panel" }, h("h3", { text: "Activity" }), lineChart([{ name: "Messages", cls: "s0", points: pts("messages") }], { format: v => Math.round(v).toLocaleString(), label: "Messages per day" })),
        h("div", { class: "grid two" },
          h("div", { class: "panel" }, h("h3", { text: "Active members per day" }), lineChart([{ name: "Active", cls: "s0", points: pts("active") }], { format: v => Math.round(v).toLocaleString(), label: "Active members per day" })),
          h("div", { class: "panel" }, h("h3", { text: "Joins and leaves" }), lineChart([{ name: "Joined", cls: "s0", points: pts("joins") }, { name: "Left", cls: "s1", points: pts("leaves") }], { format: v => Math.round(v).toLocaleString(), label: "Joins and leaves per day" }),
            h("p", { class: "muted small", text: `${d.totals.joins} joined and ${d.totals.leaves} left · net ${d.totals.joins - d.totals.leaves >= 0 ? "+" : ""}${d.totals.joins - d.totals.leaves}` }))),
        heatmap(d.hours), chans,
        d.drifted ? h("div", { class: "notice" }, h("b", { text: `${d.drifted} member${d.drifted === 1 ? " was" : "s were"} active before this period and haven't been seen since. ` }), "A game night or a giveaway is a good way to bring people back.") : null,
        h("p", { class: "muted small", text: "Only counts are kept, never what anyone wrote, and nothing older than 60 days." }));
    }
    guild.addEventListener("change", load); range.addEventListener("change", load);
    load();
  }
  root.InsightsUI = { view };
})(window);
