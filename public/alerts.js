/* global VizKit, ChatKit */
// Song request alerts: a little pop-up whenever someone types !sr in chat, and a big card when a requested song comes on.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const P = VizKit.PALETTES[q.get("pal")] || VizKit.PALETTES.midnight, css = document.documentElement.style;
  css.setProperty("--a", P[0]); css.setProperty("--b", P[1]); css.setProperty("--card", VizKit.alpha(P[2], 0.94));
  if (q.get("toasts") === "left") document.body.classList.add("toast-left");
  if (q.get("big") === "bottom") document.body.classList.add("big-bottom");
  const showToasts = q.get("asks") !== "0", showBig = q.get("plays") !== "0", hold = Math.max(3, Math.min(20, Number(q.get("hold")) || 7)) * 1000;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const root = document.getElementById("root"), toasts = el("div", "toasts"); root.append(toasts);

  function toast(who, what) {
    if (!showToasts) return;
    const t = el("div", "toast"); t.append(el("span", "", "🎵"), el("b", "", who), el("span", "", "requested " + what));
    toasts.append(t); while (toasts.children.length > 4) toasts.firstChild.remove();
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 400); }, 5500);
  }
  const queue = []; let busy = false;
  function big(n) {
    if (!showBig) return;
    queue.push(n); if (busy) return;
    const next = () => {
      const s = queue.shift(); if (!s) { busy = false; return; } busy = true;
      const c = el("div", "big"), art = s.thumb ? el("img") : el("div", "ph");
      if (s.thumb) { art.src = s.thumb; art.referrerPolicy = "no-referrer"; art.alt = ""; }
      const text = el("div"); const who = el("div", "who", "for "); who.append(el("b", "", s.requester)); const from = VizKit.fromBox(); if (from.set(s.source)) { from.style.marginLeft = "12px"; from.style.verticalAlign = "middle"; who.append(from); }
      text.append(el("small", "", "Requested song"), el("h1", "", s.title), el("p", "", s.artist || ""), who);
      c.append(art, text); root.append(c);
      setTimeout(() => { c.classList.add("out"); setTimeout(() => { c.remove(); next(); }, 600); }, hold);
    };
    next();
  }
  let last = "";
  const onNp = n => { if (!n.on || n.id === last) return; last = n.id; if (n.requester) big(n); };
  ChatKit.chat(ChatKit.channelOf(q), { message: (login, name, text) => { const m = /^!(?:sr|songrequest|ssr|request)\s+(.{2,120})$/i.exec(text.trim()); if (m) toast(name, m[1]); } });
  if (q.has("demo")) {
    VizKit.listen(document.body, null, { demo: true });
    const asks = [["pixelpanda", "something with more bass"], ["Synthia", "Glass Hearts by Luma"], ["NightOwl77", "anything by Neon Harbor"]]; let k = 0;
    setInterval(() => { const [w, s] = asks[k++ % asks.length]; toast(w, s); }, 3500);
    let i = 0; const songs = [["Midnight Run", "Neon Harbor", "pixelpanda"], ["Glass Hearts", "Luma", "Synthia"]];
    const play = () => { const [title, artist, requester] = songs[i++ % 2]; onNp({ on: true, id: "d" + i, title, artist, requester, source: i % 2 ? "YouTube Music" : "SoundCloud" }); }; play(); setInterval(play, 12000);
  } else ChatKit.feed(q, onNp);
})();
