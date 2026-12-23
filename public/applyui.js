// The "join the team" page (/apply): one question, thumbs up or thumbs down. A yes opens a ticket where the talk carries on.
(function (root) {
  "use strict";
  async function view(ctx) {
    const { api, app, busy, h, pageHead, toast } = ctx, box = h("div", { class: "panel apply" }, h("p", { class: "muted", text: "Loading…" }));
    app.replaceChildren(pageHead("Join the team", "Help run Steam Value Checker."), box);
    const draw = (d, done) => {
      const mine = d.mine?.answer === "yes";
      if (mine || done) return box.replaceChildren(h("h2", { text: mine ? "You're on the list" : "Got it" }), h("p", { text: done || `Your application is ticket #${d.mine.ticket_id}. We'll talk there.` }), mine && d.mine.ticket_id ? h("a", { class: "btn blue", href: "#/support/" + d.mine.ticket_id, text: "Open the conversation" }) : null);
      if (!d.on) return box.replaceChildren(h("h2", { text: "Not looking right now" }), h("p", { text: "Applications are closed at the moment. Check back later, or say hi in the support server." }));
      const go = yes => { const b = h("button", { type: "button", class: "apply-btn" + (yes ? " yes" : "") }, h("span", { "aria-hidden": "true", text: yes ? "👍" : "👎" }), h("b", { text: yes ? "I'm in" : "No thanks" })); b.addEventListener("click", () => busy(b, async () => { const r = await api("/api/apply", { yes }); if (!r.ok) toast(r.text); draw(await api("/api/public/apply"), r.text); })); return b; };
      box.replaceChildren(h("h2", { text: d.title }), ...d.body.split(/\n{2,}/).map(t => h("p", { text: t })), d.signedIn ? h("div", { class: "apply-row" }, go(true), go(false)) : h("p", {}, h("a", { class: "btn blue", href: "/auth/login", text: "Sign in with Discord to answer" })));
    };
    try { draw(await api("/api/public/apply")); } catch (e) { box.replaceChildren(h("div", { class: "notice warn", text: e.message })); }
  }
  root.ApplyUI = { view };
})(window);
