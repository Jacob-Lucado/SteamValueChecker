// The Reminders page: the same reminders as /tools remind in Discord. Add one, see what's coming, cancel.
// app.js hands over its helpers (ctx) and calls RemindersUI.view(ctx).
(function (root) {
  "use strict";
  const QUICK = [["in 30m", "30 min"], ["in 1h", "1 hour"], ["in 3h", "3 hours"], ["tomorrow 9am", "Tomorrow 9am"], ["friday 7pm", "Friday 7pm"]];
  const rel = ms => {
    const m = Math.round(ms / 60000);
    if (m < 1) return "any second";
    if (m < 60) return `in ${m} min`;
    const hrs = Math.round(m / 60);
    if (hrs < 48) return `in ${hrs} hour${hrs === 1 ? "" : "s"}`;
    return `in ${Math.round(hrs / 24)} days`;
  };

  async function view(ctx) {
    const { api, app, busy, field, h, pageHead, select, toast } = ctx;
    app.replaceChildren(pageHead("Reminders", "I'll message you on Discord when it's time. These are the same reminders as /tools remind in Discord."));
    const list = h("div", { class: "rem-list" });
    const text = h("input", { type: "text", maxlength: "300", placeholder: "Check the Steam sale", "aria-label": "What to remind you about" });
    const when = h("input", { type: "text", maxlength: "60", placeholder: "in 2h, tomorrow 9am, friday 8pm", "aria-label": "When" });
    const exact = h("input", { type: "datetime-local", "aria-label": "Or pick a date and time" });
    const repeat = select([["", "Just once"], ["daily", "Every day"], ["weekly", "Every week"]], "");
    const add = h("button", { class: "btn green", type: "button", text: "Remind me" });
    const quick = h("div", { class: "rem-quick" }, QUICK.map(([v, label]) => {
      const b = h("button", { type: "button", class: "rem-chip", text: label });
      b.addEventListener("click", () => { when.value = v; exact.value = ""; when.focus(); });
      return b;
    }));
    when.addEventListener("input", () => { if (when.value) exact.value = ""; });
    exact.addEventListener("input", () => { if (exact.value) when.value = ""; });

    async function load() {
      let d;
      try { d = await api("/api/reminders"); } catch (e) { list.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
      if (!d.reminders.length) {
        list.replaceChildren(h("div", { class: "gv-empty" }, h("span", { text: "⏰" }), h("h3", { text: "Nothing waiting" }), h("p", { class: "muted", text: "Set one above, or in Discord with /tools remind set." })));
        return;
      }
      list.replaceChildren(...d.reminders.map(r => {
        const del = h("button", { class: "btn gray small", type: "button", text: "Cancel", "aria-label": "Cancel this reminder" });
        del.addEventListener("click", () => busy(del, async () => { await api("/api/reminders/cancel", { id: r.id }); toast("Canceled.", "ok"); load(); }));
        const at = new Date(r.dueAt);
        return h("article", { class: "rem-card" },
          h("div", { class: "rem-when" }, h("b", { text: at.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) }), h("span", { text: at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) })),
          h("div", { class: "rem-body" }, h("p", { class: "rem-text", text: r.text }),
            h("p", { class: "muted small" }, rel(r.dueAt - Date.now()), r.repeat ? ` · 🔁 ${r.repeat === "daily" ? "every day" : "every week"}` : "", r.here ? " · posts in the channel" : " · by DM", ` · #${r.id}`)),
          del);
      }));
    }
    add.addEventListener("click", () => busy(add, async () => {
      const body = { text: text.value, repeat: repeat.value };
      if (exact.value) body.at = new Date(exact.value).getTime(); else body.when = when.value;
      if (!body.at && !body.when) { toast("Say when, like \"in 2h\" or \"tomorrow 9am\".", "error"); return; }
      const r = await api("/api/reminders/add", body);
      toast(`Set for ${new Date(r.reminder.dueAt).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}.`, "ok");
      text.value = ""; when.value = ""; exact.value = "";
      load();
    }));
    text.addEventListener("keydown", e => { if (e.key === "Enter") add.click(); });
    when.addEventListener("keydown", e => { if (e.key === "Enter") add.click(); });
    app.append(
      h("div", { class: "panel rem-new" }, h("h3", { text: "New reminder" }),
        field("What", text),
        h("div", { class: "row" }, field("When", when), field("Or pick a time", exact), field("Repeat", repeat)),
        quick, h("div", { class: "chips" }, add)),
      h("div", { class: "panel" }, h("h3", { text: "Coming up" }), list));
    load();
  }
  root.RemindersUI = { view };
})(window);
