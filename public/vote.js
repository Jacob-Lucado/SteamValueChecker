/* global VizKit, ChatKit */
// Rate this song: chat types 1 to 5 (or +1 / -1, or !rate 4) while a song plays. One vote per person per song, the
// latest one counts. The stars fill as votes land, and chat gets a verdict once enough people have voted.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const P = VizKit.PALETTES[q.get("pal")] || VizKit.PALETTES.midnight, css = document.documentElement.style;
  css.setProperty("--a", P[0]); css.setProperty("--b", P[1]); css.setProperty("--card", VizKit.alpha(P[2], 0.92));
  if (q.get("side") === "left") document.body.classList.add("left");
  if (q.get("pos") === "bottom") document.body.classList.add("bottom");
  const minVotes = Math.max(1, Math.min(50, Number(q.get("min")) || 5));
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const card = el("div", "v"), lab = el("small", "", "Rate this song"), title = el("div", "t", "");
  const stars = el("div", "stars", "★★★★★"), fill = el("i", "", "★★★★★"); stars.append(fill);
  const row = el("div", "row"), avg = el("b", "", "–"), count = el("span", "", "no votes yet"); row.append(avg, count);
  const how = el("div", "how", "Type 1 to 5 in chat"), verdict = el("div", "verdict", "");
  card.append(lab, title, stars, row, how, verdict); document.getElementById("root").append(card);

  let song = "", votes = new Map(), loved = false;
  function reset(id, name) { song = id; votes = new Map(); loved = false; title.textContent = name || ""; paint(); card.classList.toggle("in", Boolean(id)); }
  function paint() {
    const n = votes.size, sum = [...votes.values()].reduce((a, b) => a + b, 0), a = n ? sum / n : 0;
    fill.style.width = (a / 5 * 100).toFixed(1) + "%"; avg.textContent = n ? a.toFixed(1) + " / 5" : "–";
    count.textContent = n ? `${n} ${n === 1 ? "vote" : "votes"}` : "no votes yet";
    let v = "";
    if (n >= minVotes) v = a >= 4.4 ? "❤️ Chat loves this one" : a >= 3.5 ? "👍 Certified bop" : a >= 2.5 ? "🤷 Chat's split" : "😬 Chat wants a skip";
    if (v !== verdict.textContent) { verdict.textContent = v; verdict.classList.toggle("in", Boolean(v)); }
    if (n >= minVotes && a >= 4.4 && !loved) { loved = true; card.classList.remove("love"); requestAnimationFrame(() => card.classList.add("love")); }
  }
  function vote(login, text) {
    if (!song) return;
    const t = text.trim(); let v = null;
    const m = /^(?:!rate\s+)?([1-5])(?:\s*\/\s*5)?$/.exec(t);
    if (m) v = Number(m[1]); else if (/^\+1$|^👍$/.test(t)) v = 5; else if (/^-1$|^👎$/.test(t)) v = 1;
    if (v == null) return;
    votes.set(login, v); paint();
    const p = el("div", "pop", "★".repeat(v)); p.style.right = (14 + Math.random() * 40) + "px"; p.style.top = "84px";
    card.append(p); setTimeout(() => p.remove(), 1400);
  }
  card.style.position = "relative";
  ChatKit.chat(ChatKit.channelOf(q), { message: (login, name, text) => vote(login, text) });
  if (q.has("demo")) {
    VizKit.listen(document.body, null, { demo: true });
    const songs = ["Midnight Run · Neon Harbor", "Glass Hearts · Luma"]; let s = 0, k = 0;
    const next = () => reset("d" + s, songs[s++ % songs.length]); next(); setInterval(next, 16000);
    setInterval(() => { vote("viewer" + (k % 9), String(s % 2 ? [5, 4, 5, 5, 3][k % 5] : [2, 1, 3, 2, 1][k % 5])); k++; }, 900);
  } else if (!ChatKit.feed(q, n => { const id = n.on ? n.id : ""; if (id !== song) reset(id, n.on ? `${n.title}${n.artist ? " · " + n.artist : ""}` : ""); })) reset("x", "");
})();
