/* global VizKit */
// The queue on screen: what's playing with its progress, then everything coming up with who asked for it. Songs slide up a
// place as the queue moves.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const cfg = {
    token: (q.get("token") || "").slice(0, 200), demo: q.has("demo") && q.get("demo") !== "0", look: q.get("look") === "strip" ? "strip" : "panel",
    n: Math.max(1, Math.min(12, Number(q.get("n")) || 5)), pos: ["tl", "tr", "bl", "br"].includes(q.get("pos")) ? q.get("pos") : "tl", now: q.get("now") !== "0",
    pal: q.get("pal") in VizKit.PALETTES ? q.get("pal") : "midnight", clear: q.get("bg") === "clear", empty: q.get("empty") === "show"
  };
  const P = VizKit.PALETTES[cfg.pal], css = document.documentElement.style, body = document.body;
  css.setProperty("--a", P[0]); css.setProperty("--b", P[1]); body.classList.add(cfg.pos, cfg.look); if (cfg.clear) body.classList.add("clear");
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const mmss = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${m}:${String(s % 60).padStart(2, "0")}`; };
  const art = src => { const a = el("div", "art", "♪"); if (src) { const im = el("img"); im.alt = ""; im.referrerPolicy = "no-referrer"; im.onerror = () => im.remove(); im.src = src; a.append(im); } return a; };
  const box = el("div"); box.id = "q";
  const now = el("div", "now"), nArt = el("div"), nTxt = el("div"), nLab = el("small"), nT = el("b"), nA = el("span"), bar = el("div", "bar"), fill = el("i"); bar.append(fill); nTxt.append(nLab, nT, nA, bar); now.append(nArt, nTxt); now.hidden = !cfg.now;
  const hd = el("div", "hd"), hl = el("span", "", "Up next"), hr = el("i"); hr.style.fontStyle = "normal"; hd.append(hl, hr);
  const list = el("div"); list.id = "list"; const empty = el("p", "", "Nothing queued. Add a song from the player."); empty.id = "empty"; empty.hidden = true;
  box.append(now, hd, list, empty); document.getElementById("root").append(box);
  const rows = new Map(), STEP = cfg.look === "strip" ? 246 : 58, move = i => (cfg.look === "strip" ? `translateX(${i * STEP}px)` : `translateY(${i * STEP}px)`);
  let song = null, at = 0, cover = null;
  function onNp(n) {
    const on = Boolean(n.on && n.title), Q = n.queue || { list: [], total: 0 };
    box.classList.toggle("in", on && (cfg.now || Q.list.length > 0 || cfg.empty));
    if (!on) { song = null; return; }
    song = n; at = performance.now();
    nLab.textContent = n.paused ? "Paused" : n.live ? "Live radio" : "Now playing"; nT.textContent = n.title; nA.textContent = [n.artist, n.requester && `for ${n.requester}`].filter(Boolean).join(" · ");
    if (cover !== (n.thumb || "")) { cover = n.thumb || ""; now.firstChild.replaceWith(art(cover)); }
    bar.hidden = !n.duration;
    const show = Q.list.slice(0, cfg.n), seen = new Map(), keep = new Set();
    show.forEach((s, i) => {
      const base = s.title + "|" + s.artist, k = (seen.get(base) || 0) + 1; seen.set(base, k); const id = base + "#" + k; keep.add(id); // the same song can be queued twice
      let r = rows.get(id);
      if (!r) {
        r = el("div", "row"); const t = el("div"); t.append(el("b", "", s.title), el("span")); r.append(el("i", "no"), art(s.thumb), t, el("em", "", s.live ? "LIVE" : s.duration ? mmss(s.duration) : "")); r.firstChild.style.fontStyle = "normal";
        r.style.opacity = "0"; r.style.transform = move(show.length); list.append(r); rows.set(id, r);
      }
      r.firstChild.textContent = String(i + 1); r.classList.toggle("first", i === 0); r.querySelector("span").textContent = [s.artist, s.requester && `for ${s.requester}`].filter(Boolean).join(" · ") || " ";
      requestAnimationFrame(() => { r.style.opacity = "1"; r.style.transform = move(i); });
    });
    for (const [id, r] of rows) if (!keep.has(id)) { rows.delete(id); r.style.opacity = "0"; r.style.transform = move(-1); setTimeout(() => r.remove(), 600); }
    list.style.height = show.length * STEP + "px";
    const secs = Q.list.length === Q.total && Q.list.every(s => s.duration) ? Q.list.reduce((a, s) => a + s.duration, 0) : 0;
    hr.textContent = Q.total ? `${Q.total} ${Q.total === 1 ? "song" : "songs"}${secs ? `, ${Math.max(1, Math.round(secs / 60))} min` : ""}` : "";
    empty.hidden = !cfg.empty || show.length > 0; hd.hidden = !show.length && !cfg.empty;
  }
  setInterval(() => { if (!song?.duration) return; const p = song.position + (song.playing && !song.paused ? (performance.now() - at) / 1000 : 0); fill.style.width = Math.min(100, p / song.duration * 100).toFixed(1) + "%"; }, 250);
  const going = () => Boolean(song?.playing && !song.paused);
  if (cfg.demo) {
    VizKit.listen(body, null, { demo: true, playing: going });
    const names = ["pixelpanda", "Synthia", "", "bass_goblin", "NightOwl77", ""], T = [["Midnight Run", "Neon Harbor", 214], ["Glass Hearts", "Luma", 187], ["Pixel Rain", "8bit Ghost", 242], ["Afterglow", "Neon Harbor", 201], ["Paper Planes", "Skyline Kids", 176], ["Static Bloom", "Luma", 223], ["Golden Hour", "Coastal", 195], ["Slow Tide", "Mako", 240]];
    const tint = i => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='90' height='90'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop stop-color='hsl(${i * 47 % 360},70%,58%)'/><stop offset='1' stop-color='hsl(${(i * 47 + 80) % 360},70%,36%)'/></linearGradient></defs><rect width='90' height='90' fill='url(#g)'/></svg>`);
    let k = 0, t0 = performance.now();
    const tick = () => { if (performance.now() - t0 > 7000) { k++; t0 = performance.now(); } const s = i => { const j = (k + i) % T.length; return { title: T[j][0], artist: T[j][1], duration: T[j][2], thumb: tint(j), requester: names[j % names.length] }; }; onNp({ on: true, playing: true, ...s(0), position: 60 + (performance.now() - t0) / 1000 * 20, queue: { total: 7, list: [1, 2, 3, 4, 5, 6, 7].map(s) } }); };
    tick(); setInterval(tick, 1000);
  } else if (cfg.token) {
    const es = VizKit.live(`/api/overlay/stream?token=${encodeURIComponent(cfg.token)}&queue=1&viz=1`);
    VizKit.listen(body, es, { playing: going });
    es.addEventListener("np", ev => { try { onNp(JSON.parse(ev.data)); } catch { /* skip */ } });
  }
})();
