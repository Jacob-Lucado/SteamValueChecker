// Admin > All giveaways: every giveaway in every server, what's running, who won and what happened to each prize.
(function (root) {
  "use strict";
  const STATE = { running: ["Running", "good"], scheduled: ["Scheduled", ""], attention: ["Needs attention", "bad"], waiting: ["Waiting on winners", "warn"], done: ["All claimed", "good"], empty: ["No winner", "warn"], cancelled: ["Cancelled", ""] };
  const PRIZE = { available: ["No winner", "warn"], assigned: ["Won, not claimed", "warn"], delivered: ["Claimed, not confirmed", ""], confirmed: ["Claimed and works", "good"], problem: ["Broken key", "bad"], expired: ["Claim time ran out", "warn"], unknown: ["Not drawn yet", ""] };
  function mount(host, { h, api, toast, canEdit = true }) {
    const f = { state: "", q: "", server: "" }; let d = null, timer = 0;
    const when = at => (at ? new Date(at).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "-");
    const span = ms => { const m = Math.max(1, Math.round(Math.abs(ms) / 60000)); return m < 60 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} days`; };
    const tag = ([text, cls]) => h("i", { class: "tkc-tag " + cls, text }), oops = e => toast(e.message, "error");
    const out = (href, text) => h("a", { href, target: "_blank", rel: "noopener noreferrer", text });
    const facts = rows => h("dl", { class: "tkc-facts" }, ...rows.filter(r => r[1] !== null && r[1] !== undefined && r[1] !== "").flatMap(([k, v]) => [h("dt", { text: k }), h("dd", {}, typeof v === "number" ? v.toLocaleString() : v)]));
    const top = h("div", { class: "agw-sum" }), chips = h("div", { class: "hd-chips" }), list = h("div", { class: "agw-list" });
    const search = h("input", { type: "search", placeholder: "Search a title, server, host or #number", "aria-label": "Search giveaways" }), server = h("select", { "aria-label": "Server" });
    search.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => { f.q = search.value.trim().toLowerCase(); draw(); }, 150); });
    server.addEventListener("change", () => { f.server = server.value; draw(); });
    host.replaceChildren(h("div", { class: "agw" }, top, chips, h("div", { class: "hd-tools" }, search, server), list));

    function draw() {
      const t = d.totals, tile = (k, v, s) => h("div", { class: "tile" }, h("div", { class: "k", text: k }), h("div", { class: "v", text: v.toLocaleString() }), h("div", { class: "muted small", text: s || "" }));
      top.replaceChildren(tile("Giveaways", t.all, `in ${t.servers} server${t.servers === 1 ? "" : "s"}`), tile("Running now", t.running, `${t.scheduled} scheduled`), tile("Prizes claimed", t.claimed, `of ${t.prizes}`), tile("Won, not claimed", t.unclaimed), tile("No winner", t.leftover), tile("Broken keys", t.broken), tile("Entries", t.entries));
      const n = s => d.list.filter(g => g.state === s).length;
      chips.replaceChildren(...[["", "All", d.list.length], ...Object.entries(STATE).map(([k, [text]]) => [k, text, n(k)])].filter(x => !x[0] || x[2]).map(([k, text, c]) => h("button", { type: "button", class: "hd-chip" + (f.state === k ? " on" : ""), "aria-pressed": String(f.state === k), onclick: () => { f.state = k; draw(); } }, text, h("i", { text: String(c) }))));
      const rows = d.list.filter(g => (!f.state || g.state === f.state) && (!f.server || g.server.id === f.server) && (!f.q || [g.title, g.server.name, g.host.name, g.host.id, "#" + g.id].some(x => String(x || "").toLowerCase().includes(f.q))));
      list.replaceChildren(...(rows.length ? rows.map(row) : [h("p", { class: "muted", text: d.list.length ? "Nothing matches that." : "No giveaways yet." })]));
    }
    function row(g) {
      const box = h("div", { class: "agw-more" }), c = g.counts, live = g.state === "running" || g.state === "scheduled";
      const el = h("details", { class: "agw-row", "data-id": String(g.id) }, h("summary", {},
        h("span", { class: "agw-id", text: "#" + g.id }),
        h("span", { class: "agw-main" }, h("b", { text: g.title }), h("small", { class: "muted", text: `${g.server.name}, by ${g.host.name || g.host.id}${g.network ? ", in every server" : ""}` })),
        h("span", { class: "agw-bits" }, h("small", { text: `${g.entries.toLocaleString()} entr${g.entries === 1 ? "y" : "ies"}` }), h("small", { text: live ? `${c.total} prize${c.total === 1 ? "" : "s"}` : `${c.claimed} of ${c.total} claimed` }),
          h("small", { class: "muted", text: g.state === "running" ? `ends in ${span(g.ends_at - Date.now())}` : g.state === "scheduled" ? `starts in ${span((g.starts_at || g.ends_at) - Date.now())}` : `${span(Date.now() - (g.ended_at || g.ends_at))} ago` })), tag(STATE[g.state])), box);
      el.addEventListener("toggle", () => { if (el.open && !box.childElementCount) more(g, box).catch(e => box.replaceChildren(h("div", { class: "notice warn", text: e.message }))); });
      return el;
    }
    async function more(g, box) {
      box.replaceChildren(h("p", { class: "muted", text: "Loading…" }));
      const x = await api("/api/admin/giveaways/one?id=" + g.id), who = p => h("span", {}, h("b", { text: p.name || "Unknown" }), h("small", { class: "muted", text: ` ${p.handle ? "@" + p.handle + " " : ""}${p.id}` }));
      const act = (text, path, body, ok) => { const b = h("button", { type: "button", class: "btn gray small", text }); b.addEventListener("click", async () => { b.disabled = true; try { await api(path, body); toast(ok, "ok"); } catch (e) { oops(e); b.disabled = false; } }); return b; };
      box.replaceChildren(
        h("div", { class: "tkc" },
          h("section", { class: "tkc-box" }, h("h4", { text: "Where and who" }), facts([["Server", `${x.server.name}${x.server.members ? ` (${x.server.members.toLocaleString()} members)` : ""}`], ["Server ID", x.server.id], ["Host", who(x.host)], ["Channel", x.channel ? "#" + x.channel : null], ["Post", x.link ? out(x.link, "Open it in Discord") : null], ["Shown in", x.network ? `${x.copies.channels} servers, ${x.copies.dms} DMs` : null], ["Partner", x.partner]])),
          h("section", { class: "tkc-box" }, h("h4", { text: "Timing" }), facts([["Made", when(x.created_at)], ["Starts", x.starts_at ? when(x.starts_at) : null], [x.ended_at ? "Ended" : "Ends", when(x.ended_at || x.ends_at)], ["Time to claim", `${x.claim_hours} h`], ["Entries", x.entries], ["Entry tickets", x.tickets !== x.entries ? x.tickets : null], ["Type", x.type]])),
          h("section", { class: "tkc-box" }, h("h4", { text: "Rules to enter" }), x.rules.length ? h("ul", { class: "agw-rules" }, ...x.rules.map(r => h("li", { text: r }))) : h("p", { class: "muted small", text: "Open to everyone in the server." })),
          x.description ? h("section", { class: "tkc-box wide" }, h("h4", { text: "What it says" }), h("p", { class: "small agw-desc", text: x.description })) : null,
          h("section", { class: "tkc-box wide" }, h("h4", { text: `Prizes (${x.prizes.length})` }), h("div", { class: "agw-prizes" }, ...x.prizes.map(k => h("div", { class: "agw-prize" },
            h("div", { class: "agw-ptop" }, h("b", { text: k.label }), tag(PRIZE[g.state === "running" || g.state === "scheduled" ? "unknown" : k.status] || [k.status, ""]), k.kind !== "key" ? h("small", { class: "muted", text: k.kindName }) : null),
            k.winner ? h("div", { class: "small" }, "Winner: ", who(k.winner)) : null,
            h("small", { class: "muted", text: [k.assigned_at ? `won ${when(k.assigned_at)}` : null, k.delivered_at ? `claimed ${when(k.delivered_at)}${k.delivered_via === "dm" ? " by DM" : ""}` : null, k.confirmed_at ? `confirmed ${when(k.confirmed_at)}` : null, k.status === "assigned" && k.deadline ? `has until ${when(k.deadline)}` : null, k.redraws ? `redrawn ${k.redraws} time${k.redraws === 1 ? "" : "s"}` : null, k.status === "assigned" && k.unreached ? "the bot couldn't DM them" : null].filter(Boolean).join(", ") }),
            canEdit && k.status === "assigned" ? act("Remind the winner", "/api/admin/giveaways/remind", { key_id: k.id }, "Reminder sent.") : null)))),
          x.support.length ? h("section", { class: "tkc-box wide" }, h("h4", { text: "Tickets about this" }), ...x.support.map(t => h("a", { class: "tkc-past", href: "#/help/" + t.id, text: `#${t.id} ${t.subject} (${t.status})` }))) : null,
          h("section", { class: "tkc-box wide" }, h("h4", { text: `Who entered (${x.entries})` }), x.people.length ? h("div", { class: "agw-people" }, ...x.people.map(p => h("span", { class: "agw-person", title: `${p.id}, joined in ${when(p.at)}` }, p.name || p.id, p.tickets > 1 ? h("small", { class: "muted", text: ` ×${p.tickets}` }) : null))) : h("p", { class: "muted small", text: "Nobody yet." }), x.entries > x.people.length ? h("p", { class: "muted small", text: `and ${x.entries - x.people.length} more` }) : null)));
    }
    async function load() {
      d = await api("/api/admin/giveaways/all"); const keep = f.server;
      server.replaceChildren(h("option", { value: "", text: "Every server" }), ...d.servers.map(s => h("option", { value: s.id, text: `${s.name} (${s.n})` }))); server.value = keep; draw();
      const want = (location.hash.match(/^#\/giveaways\/(\d+)/) || [])[1], el = want && list.querySelector(`[data-id="${want}"]`); if (el) { el.open = true; el.scrollIntoView({ block: "start" }); }
    }
    list.append(h("p", { class: "muted", text: "Loading…" })); load().catch(e => list.replaceChildren(h("div", { class: "notice warn", text: e.message })));
  }
  root.AdminGiveaways = { mount };
})(window);
