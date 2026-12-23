// Admin > FAQ and answers: what people asked that nobody could answer, and the answers themselves. Saving one updates the FAQ page, live chat and the AI.
(function (root) {
  "use strict";
  function mount(host, { h, api, toast, busy }) {
    let d = null, find = "";
    const oops = e => toast(e.message, "error"), btn = (text, cls, fn) => { const b = h("button", { type: "button", class: "btn " + cls, text }); b.addEventListener("click", () => busy(b, async () => { try { await fn(); } catch (e) { oops(e); } })); return b; };
    const ago = at => { const m = Math.round((Date.now() - at) / 60000); return m < 60 ? `${m} min ago` : m < 2880 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
    const form = h("div", { class: "panel faqa-form" }), missed = h("div", { class: "panel" }), list = h("div", { class: "panel" });
    host.replaceChildren(h("div", { class: "faqa-wrap" }, h("div", { class: "faqa" }, h("div", {}, missed, list), form)));
    async function load() { d = await api("/api/admin/faq"); drawMissed(); drawList(); }
    function edit(x = {}) {
      const inp = (v, max, ph) => h("input", { type: "text", maxlength: String(max), value: v || "", placeholder: ph || "" }), q = inp(x.q, 160, "Why can't I …?"), a = h("textarea", { rows: "9", maxlength: "1500", placeholder: "Start with the fix. Put commands in `backticks`." }), g = h("select", {}, ...d.groups.map(([k, t]) => h("option", { value: k, text: t }))), w = h("textarea", { rows: "3", maxlength: "800", placeholder: "one per line, like: key wont activate" }), lt = inp(x.link?.[0], 40, "Open alert settings"), to = inp(x.link?.[1], 300, "/alerts");
      a.value = x.a || ""; w.value = x.words || ""; g.value = x.group || "account"; const f = (label, el, help) => h("div", {}, h("label", { text: label }), el, help ? h("p", { class: "muted small", text: help }) : null);
      form.replaceChildren(h("h3", { text: x.id ? "Change this answer" : x.missed ? "Answer this one" : "New answer" }), f("Question", q), f("Answer", a), f("Where it belongs", g), f("Other ways people ask it", w, "Live chat answers right away when a message has one of these in it."), h("div", { class: "grid" }, f("Button (optional)", lt), f("Opens the page", to)),
        h("div", { class: "row" }, btn("Save", "green", async () => { await api("/api/admin/faq/save", { id: x.id, q: q.value, a: a.value, group: g.value, words: w.value, linkText: lt.value, linkTo: to.value, missed: x.missed }); toast("Saved. The FAQ, live chat and the AI know it now.", "ok"); await load(); edit(); }), x.id || x.missed ? btn("Cancel", "gray", async () => edit()) : null));
      if (x.q !== undefined) { form.scrollIntoView({ block: "nearest", behavior: "smooth" }); (x.a ? q : a).focus({ preventScroll: true }); }
    }
    function drawMissed() {
      missed.replaceChildren(h("h3", { text: "Nobody could answer these" }), ...(d.missed.length ? d.missed.map(m => h("div", { class: "faqa-row" }, h("div", {}, h("b", { text: m.q }), h("span", { class: "muted small", text: [m.n > 1 ? `Asked ${m.n} times` : null, m.why, ago(m.last)].filter(Boolean).join(", ") })), btn("Answer it", "blue small", async () => edit({ q: m.q.charAt(0).toUpperCase() + m.q.slice(1), words: m.q.toLowerCase().slice(0, 80), missed: m.k })), btn("Dismiss", "gray small", async () => { await api("/api/admin/faq/dismiss", { k: m.k }); await load(); })))
        : [h("p", { class: "muted", text: "Nothing right now. Questions land here when live chat has no answer, or when someone says an answer didn't help." })]));
    }
    function drawList() {
      const own = new Map(d.own.map(o => [o.id, o])), all = [...d.own.filter(o => !o.built), ...d.built.map(b => (own.get(b.id) ? { ...b, ...own.get(b.id), changed: true } : { ...b, built: true }))], s = h("input", { type: "search", placeholder: "Search your answers", value: find, "aria-label": "Search your answers" }), rows = h("div", {});
      const draw = () => { const t = find.toLowerCase(); rows.replaceChildren(...all.filter(x => !t || (x.q + " " + x.a).toLowerCase().includes(t)).map(x => { const v = d.votes[x.id]; return h("div", { class: "faqa-row" + (x.hidden ? " off" : "") }, h("div", {}, h("b", { text: x.q }), h("span", { class: "muted small", text: [x.hidden ? "Hidden" : !x.built ? "Yours" : x.changed ? "Changed by you" : null, v ? `Helped ${v[0]} of ${v[0] + v[1]}` : null].filter(Boolean).join(", ") })), btn("Change", "gray small", async () => edit(x)),
        x.hidden || x.changed ? btn("Put back", "gray small", async () => { await api("/api/admin/faq/remove", { id: x.id }); await load(); }) : x.built ? btn("Hide", "gray small", async () => { await api("/api/admin/faq/remove", { id: x.id, hide: true }); await load(); }) : btn("Remove", "gray small", async () => { await api("/api/admin/faq/remove", { id: x.id }); await load(); })); })); };
      s.addEventListener("input", () => { find = s.value; draw(); }); draw(); const ai = d.votes.ai; list.replaceChildren(h("h3", { text: `Every answer (${all.length})` }), ai ? h("p", { class: "muted small", text: `The AI's own answers helped ${ai[0]} of ${ai[0] + ai[1]} times.` }) : null, s, rows);
    }
    load().then(() => edit()).catch(e => host.replaceChildren(h("div", { class: "notice warn", text: e.message })));
  }
  root.AdminFaq = { mount };
})(window);
