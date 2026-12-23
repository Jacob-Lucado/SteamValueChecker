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
        h("div", { class: "panel" }, h("h3", { text: d.on ? "Applications are open" : "Applications are closed" }), h("p", { class: "muted", text: d.on ? "The question works in DMs and at steamvaluechecker.com/apply." : "The page says you're not looking, and the buttons in old messages politely say it's closed." }),
          btn(d.on ? "Close applications" : "Open applications", d.on ? "gray" : "green", async () => { await api("/api/admin/staffapps/save", { on: !d.on }); await load(); })),
        h("div", { class: "grid three" }, ...[["👍 Want to join", d.counts.yes], ["👎 No thanks", d.counts.no], ["Not asked or no answer yet", d.reach]].map(([k, v]) => h("div", { class: "tile" }, h("div", { class: "k", text: k }), h("div", { class: "v", text: v.toLocaleString() })))),
        h("div", { class: "panel" }, h("h3", { text: "The question" }), h("label", { text: "Title" }), title, h("label", { text: "Message" }), body, h("p", { class: "muted small", text: "Two buttons go under it: 👍 I'm in and 👎 No thanks. A thumbs up opens a ticket under Staff app in the staff chat." }),
          h("div", { class: "row" }, btn("Save", "blue", async () => { await save(); toast("Saved.", "ok"); }), btn("Send me a test", "gray", async () => { await save(); await api("/api/admin/staffapps/send", { audience: "me" }); toast("Check your DMs.", "ok"); }))),
        h("div", { class: "panel" }, h("h3", { text: "Send it to everyone" }), d.sending ? h("p", { text: `Sending: ${d.sending.sent + d.sending.failed} of ${d.sending.total}.` }) : h("p", { class: "muted", text: `Goes by DM to ${d.reach.toLocaleString()} member${d.reach === 1 ? "" : "s"}. It skips anyone who already answered, turned off promotions or has DMs closed.` }),
          h("div", { class: "row" }, confirm, btn("Send to everyone", "red", async () => { await save(); const r = await api("/api/admin/staffapps/send", { audience: "all", confirm: confirm.value }); toast(`Sending to ${r.total} people, about one a second.`, "ok"); await load(); }))),
        h("p", {}, h("a", { href: "#/chat", text: "Open the staff chat to answer applicants" })));
    }
    load().catch(e => host.replaceChildren(h("div", { class: "notice warn", text: e.message })));
  }
  root.AdminStaffApps = { mount };
})(window);
