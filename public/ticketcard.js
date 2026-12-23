// The card above a support ticket: who wrote it, the server it's about and what happened with the giveaway.
// Used by the staff chat, the help desk and the ticket page. TicketCard.make(h, info, { nudge, open }) returns the element.
(function (root) {
  "use strict";
  const day = at => new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  const time = at => new Date(at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const age = at => { const d = Math.max(0, Math.floor((Date.now() - at) / 86400_000)); return d < 1 ? "today" : d < 60 ? `${d} day${d === 1 ? "" : "s"} ago` : d < 730 ? `${Math.round(d / 30.4)} months ago` : `${Math.floor(d / 365)} years ago`; };
  const icon = (s, size = 64) => (s?.icon ? `https://cdn.discordapp.com/icons/${s.id}/${s.icon}.png?size=${size}` : null);

  function make(h, x, { nudge = null, open = null } = {}) {
    const p = x.person, g = x.giveaway, out = (href, text) => h("a", { href, target: "_blank", rel: "noopener noreferrer", text });
    const copy = (text, label) => { const b = h("button", { type: "button", class: "tkc-copy", title: "Copy", text: label }); b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; setTimeout(() => { b.textContent = label; }, 1200); } catch { /* it can still be selected */ } }); return b; };
    const face = (src, name) => src ? h("img", { class: "tkc-face", src, alt: "", width: "44", height: "44", referrerpolicy: "no-referrer" }) : h("span", { class: "tkc-face", text: (name || "?")[0].toUpperCase() });
    const facts = rows => h("dl", { class: "tkc-facts" }, ...rows.filter(r => r[1]).flatMap(([k, v]) => [h("dt", { text: k }), h("dd", {}, v)]));
    const tag = (text, cls = "") => h("i", { class: "tkc-tag " + cls, text });
    const srv = x.server;

    const person = h("section", { class: "tkc-box" },
      h("div", { class: "tkc-top" }, face(p.avatar, p.name), h("div", {}, h("b", { text: p.name || "Unknown member" }), h("span", { class: "muted small", text: p.app ? "Not signed in" : p.handle ? "@" + p.handle : "No longer on Discord, or can't be looked up" })),
        p.supporter ? tag("Supporter", "good") : null, p.role ? tag(p.role) : null, p.here === false && srv ? tag("Left the server", "warn") : null, p.dms_failing ? tag("DMs may be off", "warn") : null, p.restricted ? tag("Restricted", "bad") : null),
      facts([["Discord ID", p.app ? null : copy(p.id, p.id)], ["Account made", p.made ? `${day(p.made)} (${age(p.made)})` : null], ["Joined the server", p.joined ? `${day(p.joined)} (${age(p.joined)})` : null], ["Using the bot since", p.since ? day(p.since) : null], ["Last seen", p.seen ? time(p.seen) : null], ["Region", p.region],
        ["Steam", p.steam ? h("span", {}, out("https://steamcommunity.com/profiles/" + p.steam.id, "Open profile"), p.steam.verified ? " (verified)" : "") : null], ["Wishlist", p.wishlist ? `${p.wishlist.toLocaleString()} games` : null], ["Library", p.library ? `${p.library.toLocaleString()} games` : null],
        ["Giveaways", x.record?.entered || x.record?.won ? `Entered ${x.record.entered}, won ${x.record.won}` : null], ["Broken keys", x.record?.broken ? tag(`Reported ${x.record.broken} so far`, x.record.broken > 2 ? "bad" : "") : null], ["Tickets", x.tickets.total > 1 ? `${x.tickets.total} in total` : "First one"]]));

    const where = h("section", { class: "tkc-box" }, h("h4", { text: "Server" }),
      srv ? h("div", { class: "tkc-top" }, face(icon(srv), srv.name), h("div", {}, h("b", { text: srv.name || "A server the bot has left" }), h("span", { class: "muted small", text: srv.members ? `${srv.members.toLocaleString()} members` : "" }))) : h("p", { class: "muted small", text: "Not opened from a server." }),
      facts([["Server ID", srv ? copy(srv.id, srv.id) : null], ["Owner", srv?.owner ? h("span", {}, srv.owner.name ? srv.owner.name + " " : "", copy(srv.owner.id, srv.owner.id)) : null], ["Bot joined", srv?.since ? day(srv.since) : null], ["Opened", x.opened ? time(x.opened.at) : null], ["Opened from", x.opened?.from]]),
      x.servers?.filter(s => s.id !== srv?.id).length ? h("p", { class: "small tkc-also" }, h("span", { class: "muted", text: "Also in: " }), x.servers.filter(s => s.id !== srv?.id).map(s => s.name).join(", ")) : null);

    const same = (a, b) => a && b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
    const twin = !g || g.network ? null : g.host?.id && g.host.id === p.id ? "They host this giveaway themselves" : same(g.host?.name, p.name) ? "Same name as the winner, on another account" : null;
    const gift = g ? h("section", { class: "tkc-box wide" }, h("h4", { text: `Giveaway #${g.id}` }),
      h("div", { class: "tkc-gift" },
        h("div", {}, h("b", { text: g.title }), facts([["Run by", g.network ? "You, across every server" : g.server?.name || "a server the bot has left"], ["Host", h("span", {}, g.host?.name || "Unknown", g.host?.handle ? ` (@${g.host.handle})` : "")], ["", twin ? tag(twin, "warn") : null], ["Prize", g.prize ? g.prize.label : "They didn't win this one"], ["Key", g.prize ? tag(g.prize.state, g.prize.status === "problem" ? "bad" : g.prize.status === "confirmed" ? "good" : "") : null], ["Entries", String(g.entries)], ["Post", g.link ? out(g.link, "Open it in Discord") : null]])),
        h("ol", { class: "tkc-steps" }, ...g.steps.map(s => h("li", {}, h("b", { text: s.what }), h("span", { class: "muted small", text: time(s.at) }))))),
      !g.network && g.prize?.status === "problem" ? h("p", { class: "tkc-tip" }, h("span", { text: `Only the host has another key. ${g.host?.name || "They"} can send one with /server giveaway replace.` }), nudge ? (() => { const b = h("button", { type: "button", class: "btn small", text: `Remind ${g.host?.name || "the host"}` }); b.addEventListener("click", async () => { b.disabled = true; if (await nudge() !== true) b.disabled = false; else b.textContent = "Reminded"; }); return b; })() : null) : null) : null;

    const past = x.tickets.others.length ? h("section", { class: "tkc-box wide" }, h("h4", { text: "Their other tickets" }), ...x.tickets.others.map(o => { const text = `#${o.id} ${o.subject} (${o.status}, ${day(o.created_at)})`; return open ? h("button", { type: "button", class: "tkc-past", text, onclick: () => open(o.id) }) : h("p", { class: "small", text }); })) : null;
    return h("div", { class: "tkc-wrap" }, h("div", { class: "tkc" }, person, where, gift, past));
  }
  root.TicketCard = { make };
})(window);
