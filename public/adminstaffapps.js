// Admin > Staff applications: switch it on or off, word the question, and send it to everyone.
(function (root) {
  "use strict";
  function mount(host, { h, api, toast, busy }) {
    async function load() {
      const d = await api("/api/admin/staffapps"), oops = e => toast(e.message, "error");
      const title = h("input", { type: "text", maxlength: "100", value: d.title, "aria-label": "Title" }), body = h("textarea", { rows: "7", maxlength: "1500", "aria-label": "Message" }); body.value = d.body;
      const btn = (text, cls, fn) => { const b = h("button", { type: "button", class: "btn " + cls, text }); b.addEventListener("click", () => busy(b, async () => { try { await fn(); } catch (e) { oops(e); } })); return b; };
      const save = () => api("/api/admin/staffapps/save", { title: title.value, body: body.value }), confirm = h("input", { type: "text", placeholder: "SEND", "aria-label": "Type SEND to confirm" });
      host.replaceChildren(
        h("div", { class: "panel" }, h("h3", { text: d.on ? "Applications are open" : "Applications are closed" }), h("p", { class: "muted", text: d.on ? "The question works in DMs, in servers and at steamvaluechecker.com/apply." : "The page says you're not looking, and the buttons in old messages politely say it's closed." }),
          btn(d.on ? "Close applications" : "Open applications", d.on ? "gray" : "green", async () => { await api("/api/admin/staffapps/save", { on: !d.on }); await load(); })),
        h("div", { class: "grid three" }, ...[["👍 Want to join", d.counts.yes], ["👎 No thanks", d.counts.no], ["Not asked or no answer yet", d.reach]].map(([k, v]) => h("div", { class: "tile" }, h("div", { class: "k", text: k }), h("div", { class: "v", text: v.toLocaleString() })))),
        h("div", { class: "panel" }, h("h3", { text: "The question" }), h("label", { text: "Title" }), title, h("label", { text: "Message" }), body, h("p", { class: "muted small", text: "Two buttons go under it: 👍 I'm in and 👎 No thanks. A thumbs up opens a ticket under Staff app in the staff chat." }),
          h("div", { class: "row" }, btn("Save", "blue", async () => { await save(); toast("Saved.", "ok"); }), btn("Send me a test", "gray", async () => { await save(); await api("/api/admin/staffapps/send", { audience: "me" }); toast("Check your DMs.", "ok"); }))),
        h("div", { class: "panel" }, h("h3", { text: "Send it to everyone" }), d.sending ? h("p", { text: `Sending: ${d.sending.sent + d.sending.failed} of ${d.sending.total}.` }) : h("p", { class: "muted", text: `Goes by DM to ${d.reach.toLocaleString()} member${d.reach === 1 ? "" : "s"}. It skips anyone who already answered, turned off promotions or has DMs closed.` }),
          h("div", { class: "row" }, confirm, btn("Send to everyone", "red", async () => { await save(); const r = await api("/api/admin/staffapps/send", { audience: "all", confirm: confirm.value }); toast(`Sending to ${r.total} people, about one a second.`, "ok"); await load(); }))),
        postPanel(d, save, btn),
        h("p", {}, h("a", { href: "#/chat", text: "Open the staff chat to answer applicants" })));
    }
    /** Pick a server, then a channel the bot can post in, and put the question there. */
    function postPanel(d, save, btn) {
      const srv = h("select", { "aria-label": "Server" }, ...d.servers.map(g => h("option", { value: g.id, text: `${g.name}${g.home ? " (your server)" : ""}${g.members ? `, ${g.members.toLocaleString()} members` : ""}` }))), ch = h("select", { "aria-label": "Channel" }), note = h("p", { class: "muted small", role: "status" }); let seq = 0, list = [];
      const go = btn("Post it there", "blue", async () => { const c = list.find(x => x.id === ch.value); if (!c) return; await save(); await api("/api/admin/staffapps/post", { guild: srv.value, channel: c.id }); toast(`Posted in #${c.name}.`, "ok"); await load(); });
      const tell = () => { const c = list.find(x => x.id === ch.value); go.disabled = !c || !d.on; note.textContent = !d.on ? "Open applications first, or the buttons won't work." : !c ? note.textContent : c.open ? "Everyone in the server can see this channel." : "Only some members can see this channel."; };
      async function fill() {
        const mine = ++seq; list = []; ch.replaceChildren(h("option", { value: "", text: "Loading channels…" })); go.disabled = true; note.textContent = ""; if (!srv.value) { note.textContent = "The bot isn't in any server yet."; return; }
        let r; try { r = await api("/api/admin/staffapps/channels?guild=" + srv.value); } catch (e) { if (mine === seq) { ch.replaceChildren(); note.textContent = e.message; } return; } if (mine !== seq) return;
        list = r.channels.filter(c => !c.missing.length); const no = r.channels.length - list.length, by = new Map(); for (const c of list) (by.get(c.group) || by.set(c.group, []).get(c.group)).push(c);
        const opt = c => h("option", { value: c.id, text: `${c.news ? "📢 " : "# "}${c.name}${c.open ? "" : " (not for everyone)"}` }); ch.replaceChildren(...[...by].flatMap(([g, cs]) => (g ? [h("optgroup", { label: g }, ...cs.map(opt))] : cs.map(opt))));
        const best = list.find(c => c.news && c.open) || list.find(c => c.open && /announce|news|anuncio/i.test(c.name)) || list.find(c => c.open) || list[0]; if (best) ch.value = best.id; else note.textContent = "I can't post in any channel there. I need View Channel, Send Messages and Embed Links.";
        tell(); if (best && no) note.textContent += ` ${no} channel${no === 1 ? " isn't" : "s aren't"} listed because I can't post there.`;
      }
      srv.addEventListener("change", fill); ch.addEventListener("change", tell); fill();
      return h("div", { class: "panel" }, h("h3", { text: "Post it in a server" }), h("p", { class: "muted", text: "Puts the question in a channel with the same two buttons. Only the person who presses sees the answer." }), h("label", { text: "Server" }), srv, h("label", { text: "Channel" }), ch, note, h("div", { class: "row" }, go),
        ...(d.posts.length ? [h("h4", { text: "Posted" }), ...d.posts.map(p => h("div", { class: "faqa-row" }, h("div", {}, h("b", { text: `#${p.name}` }), h("span", { class: "muted small", text: `${p.server}, ${new Date(p.at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` })), h("a", { class: "btn gray small", href: `https://discord.com/channels/${p.guild}/${p.channel}/${p.id}`, target: "_blank", rel: "noopener", text: "Open" }), btn("Take it down", "gray small", async () => { await api("/api/admin/staffapps/unpost", { id: p.id }); await load(); })))] : []));
    }
    load().catch(e => host.replaceChildren(h("div", { class: "notice warn", text: e.message })));
  }
  root.AdminStaffApps = { mount };
})(window);
