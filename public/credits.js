/* global VizKit */
// End-of-stream credits: every song from this stream rolls past like movie credits, with the totals, the top requesters
// and artists, and a thank-you at the end. Made for the outro scene. Loops, and picks up new songs each time round.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const cfg = {
    sfy: /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", token: (q.get("token") || "").slice(0, 200), demo: q.has("demo") && q.get("demo") !== "0",
    pal: q.get("pal") in VizKit.PALETTES ? q.get("pal") : "midnight", speed: Math.max(10, Math.min(200, Number(q.get("speed")) || 55)),
    title: (q.get("title") || "Tonight's soundtrack").slice(0, 60), thanks: (q.get("thanks") || "Thanks for hanging out").slice(0, 80), sub: (q.get("sub") || "").slice(0, 120),
    clear: q.get("bg") === "clear", loop: q.get("loop") !== "0"
  };
  const P = VizKit.PALETTES[cfg.pal], css = document.documentElement.style;
  css.setProperty("--a", P[0]); css.setProperty("--b", P[1]);
  if (cfg.clear) document.body.classList.add("clear");
  const roll = document.getElementById("roll");
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const clock = ms => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  function build(d) {
    roll.replaceChildren();
    if (!d.songs.length) { const n = el("div", "none", "No songs from this stream yet. Play some music and they'll roll here."); document.body.append(n); return false; }
    document.querySelector(".none")?.remove();
    const hd = el("div", "hd"); hd.append(el("small", "", "Stream credits"), el("h1", "", cfg.title));
    hd.append(el("p", "", cfg.sub || (d.from ? `${clock(d.from)} to ${clock(d.to)}` : "")));
    const mins = d.from && d.to ? Math.max(1, Math.round((d.to - d.from) / 60000)) : 0;
    const stats = el("div", "stats");
    for (const [n, label] of [[d.songs.length, d.songs.length === 1 ? "song" : "songs"], [d.requested, d.requested === 1 ? "request" : "requests"], [mins >= 60 ? (mins / 60).toFixed(1) : mins, mins >= 60 ? "hours" : "minutes"]]) { const s = el("div"); s.append(el("b", "", String(n)), el("span", "", label)); stats.append(s); }
    roll.append(hd, stats, el("div", "sec", "The setlist"));
    for (const s of d.songs) {
      const row = el("div", "song"), art = s.cover ? Object.assign(el("img"), { src: s.cover, alt: "", referrerPolicy: "no-referrer" }) : el("div", "ph"), t = el("div");
      if (s.cover) art.onerror = () => art.replaceWith(el("div", "ph"));
      t.append(el("b", "", s.title), el("span", "", s.artist || " "));
      if (s.requester) t.append(el("em", "", "requested by " + s.requester));
      row.append(art, t); roll.append(row);
    }
    const tops = (label, list) => { if (!list.length) return; const box = el("div", "tops"), r = el("div", "row"); box.append(el("div", "sec", label), r); list.forEach((x, i) => { const c = el("span", "chip" + (i === 0 ? " first" : ""), x.name); c.append(el("i", "", "×" + x.n)); r.append(c); }); roll.append(box); };
    tops("Top requesters", d.requesters.slice(0, 3)); tops("Most played artists", d.artists.slice(0, 3));
    const end = el("div", "end"); end.append(el("h2", "", cfg.thanks), el("p", "", "See you next stream 💜")); roll.append(end);
    return true;
  }

  let y = 0, h = 0, last = 0, running = false;
  function step(t) {
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t;
    y += cfg.speed * dt * (innerHeight / 1080);
    roll.style.transform = `translate(-50%, ${-y}px)`;
    if (y > innerHeight + h) { running = false; if (cfg.loop) setTimeout(start, 1500); return; }
    requestAnimationFrame(step);
  }
  async function start() {
    let d;
    if (cfg.demo) d = demo();
    else { try { const r = await fetch(cfg.token ? `/api/overlay/recap?token=${encodeURIComponent(cfg.token)}` : `/streamify/recap?sid=${encodeURIComponent(cfg.sfy)}`, { cache: "no-store" }); d = r.ok ? await r.json() : null; } catch { d = null; } }
    if (!d || !build(d)) { setTimeout(start, 30000); return; }
    h = roll.offsetHeight; y = 0; last = 0;
    if (!running) { running = true; requestAnimationFrame(step); }
  }
  function demo() {
    const t0 = Date.now() - 3 * 3600_000, names = ["pixelpanda", "Synthia", "bass_goblin", "", "NightOwl77", ""];
    const songs = [["Midnight Run", "Neon Harbor"], ["Glass Hearts", "Luma"], ["Pixel Rain", "8bit Ghost"], ["Afterglow", "Neon Harbor"], ["Paper Planes", "Skyline Kids"], ["Static Bloom", "Luma"], ["Night Drive", "Neon Harbor"], ["Golden Hour", "Coastal"]]
      .map(([title, artist], i) => ({ title, artist, requester: names[i % names.length], cover: null, at: t0 + i * 20 * 60000 }));
    return { songs, requested: songs.filter(s => s.requester).length, requesters: [{ name: "pixelpanda", n: 2 }, { name: "Synthia", n: 1 }, { name: "bass_goblin", n: 1 }], artists: [{ name: "Neon Harbor", n: 3 }, { name: "Luma", n: 2 }], from: t0, to: t0 + 7 * 20 * 60000 };
  }
  // the glow behind the names breathes with the outro song
  if (cfg.demo) VizKit.listen(document.body, null, { demo: true });
  else if (!cfg.clear && (cfg.sfy || cfg.token) && window.EventSource) VizKit.listen(document.body, VizKit.live(cfg.token ? `/api/overlay/stream?token=${encodeURIComponent(cfg.token)}&viz=1` : `/streamify/live?sid=${encodeURIComponent(cfg.sfy)}&viz=1`), { local: Boolean(cfg.sfy), port: q.get("lp"), delay: cfg.sfy ? 260 : 200 });
  start();
})();
