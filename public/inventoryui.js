// The Inventory value page: what your Steam items are worth on the Community Market.
// app.js hands over its helpers (ctx) and calls InventoryUI.view(ctx).
(function (root) {
  "use strict";
  const GAMES = [["cs2", "CS2"], ["tf2", "TF2"], ["dota2", "Dota 2"], ["rust", "Rust"], ["steam", "Steam cards"]];
  // Prices come in US cents; they're shown in the member's own currency (from their price region) at today's rate.
  let CUR = { code: "USD", rate: 1 };
  const money = c => {
    if (CUR.code === "USD" || !(CUR.rate > 0)) return "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    try { return new Intl.NumberFormat("en-US", { style: "currency", currency: CUR.code }).format((c / 100) * CUR.rate); } catch { return "$" + (c / 100).toFixed(2); }
  };
  const priceNote = () => (CUR.code === "USD" ? "in USD" : `converted to ${CUR.code} from Steam's US prices at today's rate`);
  async function view(ctx) {
    const { api, app, busy, h, pageHead, toast } = ctx;
    const st = { game: "cs2", filter: "" };
    const body = h("div", { class: "muted", text: "Reading your inventory from Steam…" });
    const tabs = h("div", { class: "chips" });
    let poll = null, last = null;
    app.replaceChildren(pageHead("Inventory value", "What your CS2, TF2, Dota 2 and Rust items, and your Steam trading cards, are worth on the Steam Community Market right now."), tabs, body);

    const drawTabs = () => tabs.replaceChildren(...GAMES.map(([k, label]) => h("button", { class: "tab small" + (st.game === k ? " active" : ""), text: label, onclick: () => { st.game = k; load(); } })));
    function draw(d) {
      drawTabs();
      if (!d.linked) {
        body.className = "";
        return body.replaceChildren(h("div", { class: "panel" }, h("h3", { text: "Link your Steam account first" }),
          h("p", { class: "muted", text: "Then set your Steam inventory to Public (Profile > Edit Profile > Privacy Settings) and come back." }),
          h("a", { class: "btn", href: "#/steam", text: "Link Steam" })));
      }
      const v = d.inventory; last = v;
      const search = h("input", { type: "search", placeholder: "Find an item", value: st.filter, "aria-label": "Find an item" });
      const grid = h("div", { class: "inv-grid" });
      const fill = () => {
        const q = st.filter.toLowerCase();
        const list = v.items.filter(it => !q || it.label.toLowerCase().includes(q) || it.type.toLowerCase().includes(q));
        grid.replaceChildren(...(list.length ? list.slice(0, 300).map(it => h("div", { class: "inv-item" + (it.worth === null ? " pending" : "") },
          it.icon ? h("img", { src: it.icon, alt: "", loading: "lazy", width: "96", height: "96" }) : h("div", { class: "inv-noicon" }),
          h("div", { class: "inv-name", text: it.label, style: it.color ? `color:${it.color}` : "" }),
          h("div", { class: "muted small", text: it.type }),
          h("div", { class: "inv-price" }, it.worth === null ? h("span", { class: "muted small", text: "Looking up the price…" })
            : h("span", {}, h("b", { text: money(it.worth) }), it.count > 1 ? h("span", { class: "muted small", text: ` · ${it.count} × ${money(it.each)}` }) : null)),
          alertButton(it, d.appId))) : [h("p", { class: "muted", text: "Nothing matches that." })]));
      };
      search.addEventListener("input", () => { st.filter = search.value; fill(); });
      const refresh = h("button", { class: "btn gray small", type: "button", text: "Read it again from Steam" });
      refresh.addEventListener("click", () => busy(refresh, async () => { const r = await api("/api/inventory/refresh", { game: st.game }); draw({ ...d, inventory: r.inventory }); toast("Read again from Steam.", "ok"); }));
      const pct = v.kinds ? Math.round((v.priced / v.kinds) * 100) : 100;
      body.className = "";
      body.replaceChildren(
        h("div", { class: "panel inv-hero" },
          h("div", {}, h("div", { class: "muted small", text: v.game.name }), h("div", { class: "inv-total", text: money(v.cents) + (v.waiting ? "+" : "") }),
            trendEl(v.trend),
            h("div", { class: "muted", text: `${v.count.toLocaleString("en-US")} marketable item${v.count === 1 ? "" : "s"} in ${v.kinds} kind${v.kinds === 1 ? "" : "s"} · Steam Market lowest listings, ${priceNote()}` })),
          h("div", { class: "inv-side" },
            v.waiting ? h("div", {}, h("div", { class: "inv-bar" }, h("i", { style: `width:${pct}%` })), h("div", { class: "muted small", text: `${v.priced} of ${v.kinds} priced. The rest are being looked up now (a few a minute, rarest first), and this page fills in by itself.` }))
              : h("div", { class: "muted small", text: "Every item is priced." }),
            refresh)),
        historyPanel(v.trend),
        alertsPanel(),
        v.kinds ? h("div", { class: "row" }, search) : null,
        v.kinds ? grid : h("p", { class: "muted", text: "No marketable items in this inventory." }),
        h("p", { class: "muted small", text: "Prices are Steam's lowest current listing for each item, checked at most once a day. Items that can't be sold on the Market aren't counted. In Discord: /me steam inventory." }));
      if (v.kinds) fill();
      clearTimeout(poll);
      if (v.waiting) poll = setTimeout(() => { if (document.body.contains(body) && last === v) load(true); }, 45_000);
    }
    // ----- value over time -----
    function trendEl(t) {
      if (!t || (t.week == null && t.month == null)) return null;
      const bit = (d, span) => d == null ? null : h("span", { class: "inv-delta " + (d > 0 ? "up" : d < 0 ? "down" : "flat") }, (d > 0 ? "▲ " : d < 0 ? "▼ " : "") + money(Math.abs(d)) + " " + span);
      return h("div", { class: "inv-trend" }, bit(t.week, "this week"), bit(t.month, "this month"));
    }
    function historyPanel(t) {
      const pts = (t && t.history) || [];
      if (pts.length < 2) return h("div", { class: "panel" }, h("h3", { text: "Value over time" }), h("p", { class: "muted small", text: "Your inventory's value is saved once a day. The chart shows up here after a couple of days." }));
      const W = 720, H = 180, P = { l: 56, r: 12, t: 12, b: 24 };
      const vals = pts.map(p => p.cents), lo = Math.min(...vals), hi = Math.max(...vals), span = Math.max(1, hi - lo);
      const min = Math.max(0, lo - span * 0.1), max = hi + span * 0.1;
      const x = i => P.l + (i / (pts.length - 1)) * (W - P.l - P.r), y = c => P.t + (1 - (c - min) / (max - min)) * (H - P.t - P.b);
      const NS = "http://www.w3.org/2000/svg", el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
      const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "inv-chart", role: "img", "aria-label": `Inventory value from ${pts[0].day} to ${pts[pts.length - 1].day}: ${money(pts[0].cents)} to ${money(pts[pts.length - 1].cents)}` });
      for (let k = 0; k <= 3; k++) {
        const c = min + (max - min) * (k / 3), yy = y(c);
        svg.append(el("line", { x1: P.l, x2: W - P.r, y1: yy, y2: yy, class: "inv-grid-line" }));
        const lab = el("text", { x: P.l - 8, y: yy + 4, "text-anchor": "end", class: "inv-axis" }); lab.textContent = money(Math.round(c)).replace(/\.\d\d$/, ""); svg.append(lab);
      }
      [0, pts.length - 1].forEach(i => { const lab = el("text", { x: x(i), y: H - 6, "text-anchor": i ? "end" : "start", class: "inv-axis" }); lab.textContent = new Date(pts[i].day + "T12:00:00Z").toLocaleDateString(undefined, { month: "short", day: "numeric" }); svg.append(lab); });
      const line = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.cents).toFixed(1)}`).join("");
      svg.append(el("path", { d: `${line}L${x(pts.length - 1)},${H - P.b}L${x(0)},${H - P.b}Z`, class: "inv-area" }), el("path", { d: line, class: "inv-line" }));
      const cross = el("line", { y1: P.t, y2: H - P.b, class: "inv-cross", visibility: "hidden" }), dot = el("circle", { r: 5, class: "inv-dot", visibility: "hidden" });
      svg.append(cross, dot);
      const tip = h("div", { class: "inv-tip", hidden: true });
      const wrap = h("div", { class: "inv-chart-wrap" }, svg, tip);
      const show = ev => {
        const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * (W / r.width);
        const i = Math.max(0, Math.min(pts.length - 1, Math.round((px - P.l) / (W - P.l - P.r) * (pts.length - 1)))), p = pts[i];
        cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); dot.setAttribute("cx", x(i)); dot.setAttribute("cy", y(p.cents));
        cross.setAttribute("visibility", "visible"); dot.setAttribute("visibility", "visible");
        tip.hidden = false; tip.textContent = `${new Date(p.day + "T12:00:00Z").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · ${money(p.cents)}`;
        tip.style.left = Math.min(r.width - 150, Math.max(0, x(i) * r.width / W - 70)) + "px";
      };
      svg.addEventListener("pointermove", show); svg.addEventListener("pointerdown", show);
      svg.addEventListener("pointerleave", () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); });
      return h("div", { class: "panel" }, h("h3", { text: "Value over time" }), wrap,
        h("p", { class: "muted small", text: "One point a day, at that day's Market prices. Hover for the exact number." }));
    }
    // ----- price alerts -----
    let alerts = [];
    const alertsBox = h("div", { class: "panel inv-alerts" });
    function alertsPanel() { drawAlerts(); return alertsBox; }
    function drawAlerts() {
      const rule = a => [a.below != null ? `under ${money(a.below)}` : null, a.above != null ? `over ${money(a.above)}` : null].filter(Boolean).join(" or ");
      alertsBox.replaceChildren(h("h3", { text: `Price alerts (${alerts.length}/25)` }),
        alerts.length ? h("div", { class: "inv-alert-list" }, ...alerts.map(a => {
          const rm = h("button", { class: "btn gray small", type: "button", text: "Remove" });
          rm.addEventListener("click", () => busy(rm, async () => { alerts = (await api("/api/pricealerts/remove", { appId: a.appId, name: a.name })).alerts; drawAlerts(); toast("Alert removed.", "ok"); }));
          return h("div", { class: "inv-alert" }, h("div", {}, h("a", { href: a.url, target: "_blank", rel: "noopener noreferrer", text: a.label }),
            h("div", { class: "muted small", text: `${a.game} · tell me ${rule(a)} · now ${a.cents != null ? money(a.cents) : "checking…"}` })), rm);
        })) : h("p", { class: "muted small", text: "Hit the bell on any item below to get a DM when its price drops under, or climbs over, a number you pick. You can also use /me steam pricealert." }));
    }
    function alertButton(it, appId) {
      const on = alerts.some(a => a.appId === appId && a.name === it.name);
      const b = h("button", { class: "btn gray small inv-bell" + (on ? " on" : ""), type: "button", text: on ? "🔔 Watching" : "🔔 Alert", "aria-label": `Price alert for ${it.label}` });
      b.addEventListener("click", () => {
        const cur = alerts.find(a => a.appId === appId && a.name === it.name);
        const val = c => (c != null ? ((c / 100) * (CUR.rate > 0 ? CUR.rate : 1)).toFixed(2) : ""); // shown and typed in their currency
        const below = h("input", { type: "number", min: "0.03", step: "0.01", placeholder: `Under (${CUR.code})`, value: val(cur?.below ?? (it.each ? Math.round(it.each * 0.85) : null)), "aria-label": "Alert under this price" });
        const above = h("input", { type: "number", min: "0.03", step: "0.01", placeholder: `Over (${CUR.code})`, value: val(cur?.above), "aria-label": "Alert over this price" });
        const save = h("button", { class: "btn small", type: "button", text: "Save" });
        save.addEventListener("click", () => busy(save, async () => {
          alerts = (await api("/api/pricealerts", { appId, name: it.name, label: it.label, below: below.value, above: above.value })).alerts;
          toast(`I'll DM you when ${it.label} crosses your price.`, "ok"); drawAlerts(); form.replaceWith(alertButton(it, appId));
        }));
        const form = h("div", { class: "inv-alert-form" }, below, above, save);
        b.replaceWith(form); below.focus();
      });
      return b;
    }

    async function load(quiet = false) {
      if (!quiet) { body.className = "muted"; body.textContent = "Reading your inventory from Steam…"; }
      try { const d = await api("/api/inventory?game=" + encodeURIComponent(st.game)); alerts = d.alerts ?? []; if (d.currency) CUR = d.currency; draw(d); }
      catch (e) { drawTabs(); body.className = ""; body.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
    }
    load();
  }
  root.InventoryUI = { view };
})(window);
