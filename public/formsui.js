// The Forms page: build application forms, post the Apply button in Discord, and review what comes in.
// app.js hands over its helpers (ctx) and calls FormsUI.view(ctx).
(function (root) {
  "use strict";
  const STARTERS = {
    staff: { title: "Staff application", description: "Want to help run the server? Tell us a bit about yourself. We read every one.", cooldown_days: 14,
      questions: [{ label: "How old are you?", long: false, required: true }, { label: "Your time zone and when you're usually on", long: false, required: true },
        { label: "Why do you want to be staff?", long: true, required: true }, { label: "Any moderation experience?", long: true, required: false }] },
    partner: { title: "Partnership request", description: "Run a server or community and want to team up? Fill this in.", cooldown_days: 30,
      questions: [{ label: "Your server's name and invite", long: false, required: true }, { label: "How many members?", long: false, required: true }, { label: "What kind of partnership?", long: true, required: true }] },
    event: { title: "Event sign-up", description: "Sign up for the next event. We'll DM you when you're in.", cooldown_days: 0,
      questions: [{ label: "In-game name", long: false, required: true }, { label: "Rank or skill level", long: false, required: false }, { label: "Anything we should know?", long: true, required: false }] }
  };
  const blank = () => ({ id: null, title: "", description: "", questions: [{ label: "", long: false, required: true, placeholder: "" }], review_channel: "", role_id: "", open: true, cooldown_days: 7 });
  const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 60 ? `${Math.max(1, m)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

  async function view(ctx) {
    const { api, app, busy, field, h, pageHead, select, serverPicker, state, toast } = ctx;
    const servers = state.me.servers.filter(g => g.manageable && g.bot !== false);
    app.replaceChildren(pageHead("Forms & applications", "Staff apps, partner requests, event sign-ups. Build a form, post its Apply button, and review answers here or right in Discord."));
    if (!servers.length) { app.append(h("div", { class: "empty", text: "This is for server managers. Add the bot to a server you manage first." })); return; }
    const guild = serverPicker(servers);
    const listBox = h("div", { class: "frm-list" }), editBox = h("div", { class: "panel frm-edit", hidden: true }), reviewBox = h("div", { class: "panel frm-review", hidden: true });
    let data = { forms: [], channels: [], roles: [] };

    async function load() {
      try { data = await api("/api/forms?guild=" + encodeURIComponent(guild.value)); } catch (e) { listBox.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
      const fresh = h("button", { type: "button", class: "btn green", text: "+ New form" });
      fresh.addEventListener("click", () => edit(blank()));
      listBox.replaceChildren(...(data.forms.length ? data.forms.map(card) : [h("div", { class: "gv-empty" }, h("span", { text: "📝" }), h("h3", { text: "No forms yet" }), h("p", { class: "muted", text: "Start with a staff application, a partnership request or an event sign-up." }))]), h("div", { class: "chips" }, fresh));
    }
    function card(f) {
      const c = f.counts || {}, ch = data.channels.find(x => x.id === f.review_channel);
      const editB = h("button", { type: "button", class: "btn gray small", text: "Edit" }), revB = h("button", { type: "button", class: "btn blue small", text: `Review${c.pending ? ` (${c.pending})` : ""}` });
      const postCh = select([["", "Post the Apply button in…"], ...data.channels.map(x => [x.id, "#" + x.name])], f.panel_channel || "");
      const postB = h("button", { type: "button", class: "btn green small", text: f.panel_message ? "Post again" : "Post" });
      editB.addEventListener("click", () => edit(f));
      revB.addEventListener("click", () => review(f, "pending"));
      postB.addEventListener("click", () => busy(postB, async () => {
        if (!postCh.value) { toast("Pick a channel first.", "error"); return; }
        const r = await api("/api/forms/post", { guild_id: guild.value, id: f.id, channel_id: postCh.value });
        toast("Posted.", "ok", r.link ? { label: "Open in Discord", href: r.link } : undefined); load();
      }));
      return h("article", { class: "frm-card" },
        h("div", { class: "frm-card-top" }, h("h3", { text: "📝 " + f.title }), h("span", { class: "chip " + (f.open ? "good" : ""), text: f.open ? "Open" : "Closed" })),
        h("p", { class: "muted small", text: `${f.questions.length} question${f.questions.length === 1 ? "" : "s"} · answers go to ${ch ? "#" + ch.name : "a deleted channel"}${f.role_id ? " · gives a role when accepted" : ""}` }),
        h("div", { class: "frm-counts" }, h("span", { class: "frm-n pending", text: `⏳ ${c.pending || 0} waiting` }), h("span", { class: "frm-n", text: `✅ ${c.accepted || 0}` }), h("span", { class: "frm-n", text: `❌ ${c.denied || 0}` })),
        h("div", { class: "row frm-actions" }, revB, editB, postCh, postB));
    }

    function edit(f) {
      reviewBox.hidden = true; editBox.hidden = false;
      const d = JSON.parse(JSON.stringify(f));
      if (!d.review_channel) d.review_channel = "";
      const title = h("input", { type: "text", maxlength: "80", value: d.title, placeholder: "Staff application" });
      const desc = h("textarea", { rows: "3", maxlength: "1500", placeholder: "What it's for, shown above the Apply button" }); desc.value = d.description || "";
      const qBox = h("div", { class: "emb-rows" });
      const chan = select([["", "Pick a channel"], ...data.channels.map(x => [x.id, "#" + x.name])], d.review_channel || "");
      const role = select([["", "No role"], ...data.roles.map(r => [r.id, r.name])], d.role_id || "");
      const cool = h("input", { type: "number", min: "0", max: "90", value: String(d.cooldown_days ?? 7), class: "narrow" });
      const open = h("input", { type: "checkbox", checked: d.open !== false });
      const starter = select([["", "Start from…"], ["staff", "Staff application"], ["partner", "Partnership request"], ["event", "Event sign-up"]], "");
      starter.addEventListener("change", () => { if (!starter.value) return; const s = STARTERS[starter.value]; edit({ ...d, ...JSON.parse(JSON.stringify(s)), title: s.title, review_channel: chan.value, role_id: role.value }); });
      function drawQs() {
        qBox.replaceChildren(...d.questions.map((q, i) => {
          const label = h("input", { type: "text", maxlength: "45", value: q.label, placeholder: `Question ${i + 1}`, "aria-label": `Question ${i + 1}` });
          const ph = h("input", { type: "text", maxlength: "100", value: q.placeholder || "", placeholder: "Hint inside the box (optional)", "aria-label": `Hint for question ${i + 1}` });
          const long = h("input", { type: "checkbox", checked: q.long }), req = h("input", { type: "checkbox", checked: q.required !== false });
          label.addEventListener("input", () => { q.label = label.value; }); ph.addEventListener("input", () => { q.placeholder = ph.value; });
          long.addEventListener("change", () => { q.long = long.checked; }); req.addEventListener("change", () => { q.required = req.checked; });
          const x = h("button", { type: "button", class: "btn gray small", text: "Remove", disabled: d.questions.length === 1 });
          x.addEventListener("click", () => { d.questions.splice(i, 1); drawQs(); });
          return h("div", { class: "emb-row" }, label, ph, h("div", { class: "emb-row-end" }, h("span", {}, h("label", { class: "check" }, long, " Long answer"), " ", h("label", { class: "check" }, req, " Required")), x));
        }));
        addQ.disabled = d.questions.length >= 5;
      }
      const addQ = h("button", { type: "button", class: "btn gray small", text: "+ Add a question" });
      addQ.addEventListener("click", () => { d.questions.push({ label: "", long: false, required: true, placeholder: "" }); drawQs(); });
      const save = h("button", { type: "button", class: "btn green", text: d.id ? "Save changes" : "Create form" });
      const cancel = h("button", { type: "button", class: "btn gray", text: "Close" });
      cancel.addEventListener("click", () => { editBox.hidden = true; });
      save.addEventListener("click", () => busy(save, async () => {
        await api("/api/forms/save", { guild_id: guild.value, id: d.id, title: title.value, description: desc.value, questions: d.questions, review_channel: chan.value, role_id: role.value, open: open.checked, cooldown_days: Number(cool.value) });
        toast(d.id ? "Saved. The posted Apply button is updated too." : "Created. Now post its Apply button in a channel.", "ok");
        editBox.hidden = true; load();
      }));
      const del = d.id ? h("button", { type: "button", class: "btn gray small", text: "Delete form" }) : null;
      del?.addEventListener("click", () => busy(del, async () => {
        if (!confirm(`Delete "${d.title}" and all its answers? This can't be undone.`)) return;
        await api("/api/forms/delete", { guild_id: guild.value, id: d.id }); toast("Deleted.", "ok"); editBox.hidden = true; load();
      }));
      drawQs();
      editBox.replaceChildren(h("h3", { text: d.id ? "Edit form" : "New form" }), d.id ? null : h("div", { class: "row" }, starter),
        field("Title", title), field("Description", desc),
        h("h4", { text: "Questions (up to 5, Discord's limit for one pop-up)" }), qBox, addQ,
        h("div", { class: "row" }, field("Answers go to", chan), field("Role when accepted", role), field("Days before someone can apply again", cool)),
        h("label", { class: "check" }, open, " Open for applications"),
        h("div", { class: "chips" }, save, cancel, del));
      editBox.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    async function review(f, status) {
      editBox.hidden = true; reviewBox.hidden = false;
      const tabs = h("div", { class: "cmdx-chips" }, [["pending", "⏳ Waiting"], ["accepted", "✅ Accepted"], ["denied", "❌ Denied"]].map(([k, label]) => {
        const b = h("button", { type: "button", class: "cmdx-chip" + (k === status ? " on" : ""), "aria-pressed": String(k === status), text: label });
        b.addEventListener("click", () => review(f, k)); return b;
      }));
      const close = h("button", { type: "button", class: "btn gray small", text: "Close" });
      close.addEventListener("click", () => { reviewBox.hidden = true; });
      const list = h("div", { class: "frm-subs" }, h("p", { class: "muted", text: "Loading…" }));
      reviewBox.replaceChildren(h("div", { class: "frm-card-top" }, h("h3", { text: "Review: " + f.title }), close), tabs, list);
      let r;
      try { r = await api(`/api/forms/subs?guild=${encodeURIComponent(guild.value)}&form=${f.id}&status=${status}`); } catch (e) { list.replaceChildren(h("div", { class: "notice warn", text: e.message })); return; }
      if (!r.subs.length) { list.replaceChildren(h("p", { class: "muted", text: status === "pending" ? "Nothing waiting. New answers show up here and in the review channel." : "None yet." })); return; }
      list.replaceChildren(...r.subs.map(s => {
        const note = h("input", { type: "text", maxlength: "500", placeholder: "Note to them (optional, they'll see it)", "aria-label": "Note" });
        const ok = h("button", { type: "button", class: "btn green small", text: "✅ Accept" }), no = h("button", { type: "button", class: "btn red small", text: "❌ Deny" });
        const decide = (btn, st) => busy(btn, async () => {
          const res = await api("/api/forms/decide", { guild_id: guild.value, sub_id: s.id, status: st, note: note.value });
          toast(st === "accepted" ? "Accepted. They've been told." : "Denied. They've been told.", "ok");
          if (res.roleNote) toast(res.roleNote, "error");
          review(f, status); load();
        });
        ok.addEventListener("click", () => decide(ok, "accepted")); no.addEventListener("click", () => decide(no, "denied"));
        return h("article", { class: "frm-sub" },
          h("div", { class: "frm-card-top" }, h("b", { text: s.user }), h("span", { class: "muted small", text: `#${s.id} · ${ago(s.at)}` })),
          h("dl", { class: "frm-qa" }, f.questions.flatMap((q, i) => [h("dt", { text: q.label }), h("dd", { text: s.answers[i] || "No answer" })])),
          s.status === "pending" ? h("div", { class: "row frm-actions" }, note, ok, no)
            : h("p", { class: "muted small", text: `${s.status === "accepted" ? "Accepted" : "Denied"} by ${s.decidedBy || "a manager"}${s.note ? `: "${s.note}"` : ""}` }));
      }));
    }

    guild.addEventListener("change", () => { editBox.hidden = true; reviewBox.hidden = true; load(); });
    app.append(servers.length > 1 ? h("div", { class: "panel" }, field("Server", guild)) : null, listBox, editBox, reviewBox);
    load();
  }
  root.FormsUI = { view };
})(window);
