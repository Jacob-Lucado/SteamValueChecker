// The FAQ page (/faq): problems people really run into, each with its fix. Search as you type, link straight to one answer, or ask in live chat.
(function (root) {
  "use strict";
  const norm = s => String(s).toLowerCase().replace(/[‘’]/g, "'");
  async function view(ctx) {
    const { api, app, h, lazy, pageHead, state } = ctx;
    const q = h("input", { type: "search", class: "faq-q", placeholder: "What's going wrong? Try \"no alert\" or \"key doesn't work\"", "aria-label": "Search the answers", maxlength: "80" }), tabs = h("div", { class: "chips faq-tabs" }), out = h("div", { class: "faq-list" }, h("p", { class: "muted", text: "Loading…" }));
    app.replaceChildren(pageHead("FAQ", "Real problems and how to fix them. No filler."), h("div", { class: "faq-top" }, q, tabs), out);
    const d = await api("/api/public/faq"); let group = "", want = decodeURIComponent(location.hash.replace(/^#\/?(faq\/?)?/, ""));
    const rich = text => String(text).split(/\n\n/).map(p => h("p", {}, ...p.split(/`([^`]+)`/g).map((x, i) => i % 2 ? h("code", { text: x }) : document.createTextNode(x))));
    const chat = text => lazy("LiveChat").then(l => text ? l.ask("FAQ", text) : l.open("FAQ"));
    function vote(f) { const box = h("div", { class: "faq-vote muted small" }, h("span", { text: "Did this help?" })); for (const [t, yes] of [["Yes", true], ["No", false]]) box.append(h("button", { type: "button", class: "btn gray small", text: t, onclick: () => { api("/api/public/faq/vote", { id: f.id, yes }).catch(() => {}); box.replaceChildren(yes ? h("span", { text: "Thanks!" }) : h("button", { type: "button", class: "btn blue small", text: "Tell us what's missing", onclick: () => chat() })); } })); return box; }
    function item(f, open) {
      const copy = h("button", { type: "button", class: "faq-share", text: "Copy link", onclick: async () => { try { await navigator.clipboard.writeText(`${location.origin}/faq#${f.id}`); copy.textContent = "Copied"; setTimeout(() => { copy.textContent = "Copy link"; }, 1500); } catch { /* the browser said no */ } } });
      const go = f.link ? h("a", { class: "btn blue small", href: f.link[1], text: f.link[0] }) : null;
      return h("details", { class: "faq-item", id: "faq-" + f.id, open: open || undefined }, h("summary", { text: f.q }), h("div", { class: "faq-a" }, ...rich(f.a), h("div", { class: "row" }, go, h("button", { type: "button", class: "btn gray small", text: "Still stuck? Chat with us", onclick: () => chat() }), copy), vote(f)));
    }
    function draw() {
      const words = norm(q.value).split(/\s+/).filter(w => w.length > 1);
      tabs.replaceChildren(...[["", "All"], ...d.groups].map(([k, t]) => h("button", { type: "button", class: "tab small" + (group === k ? " active" : ""), "aria-pressed": String(group === k), text: t, onclick: () => { group = k; draw(); } })));
      const rank = f => { let s = 0; const a = norm(f.q), b = norm(f.a); for (const w of words) s += a.includes(w) ? 3 : b.includes(w) ? 1 : 0; return s; };
      if (words.length) {
        const hits = d.items.map(f => [f, rank(f)]).filter(([f, s]) => s >= Math.max(1, words.length * .6) && (!group || f.group === group)).sort((a, b) => b[1] - a[1]).slice(0, 12);
        return out.replaceChildren(...(hits.length ? hits.map(([f], n) => item(f, n === 0)) : [h("div", { class: "panel" }, h("p", { text: "No answer for that one yet." }), h("button", { type: "button", class: "btn blue", text: "Ask it in live chat", onclick: () => chat(q.value.trim()) }))]));
      }
      out.replaceChildren(...d.groups.filter(([k]) => !group || k === group).flatMap(([k, t]) => { const list = d.items.filter(f => f.group === k); return list.length ? [h("h2", { class: "faq-h", text: t }), ...list.map(f => item(f, f.id === want))] : []; }));
    }
    q.addEventListener("input", draw); draw();
    if (want) document.getElementById("faq-" + want)?.scrollIntoView({ block: "center" });
  }
  root.FaqUI = { view };
})(window);
