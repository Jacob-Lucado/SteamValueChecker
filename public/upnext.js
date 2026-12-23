/* global VizKit */
// "Up next" teaser: in the last seconds of each song a card slides in with what's coming and who asked for it,
// counting down to the change. It only shows when there's something in the queue.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const cfg = {
    sfy: /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", token: (q.get("token") || "").slice(0, 200), demo: q.has("demo") && q.get("demo") !== "0",
    lead: Math.max(5, Math.min(60, Number(q.get("lead")) || 15)), pos: ["bl", "br", "tl", "tr", "bc", "tc"].includes(q.get("pos")) ? q.get("pos") : "br",
    pal: q.get("pal") in VizKit.PALETTES ? q.get("pal") : "midnight"
  };
  const P = VizKit.PALETTES[cfg.pal], css = document.documentElement.style, body = document.body;
  css.setProperty("--a", P[0]); css.setProperty("--b", P[1]); body.classList.add(cfg.pos);
  const $ = id => document.getElementById(id);
  let song = null, at = 0;
  function onNp(n) { song = n.on && n.id ? n : null; at = performance.now(); }
  function tick() {
    requestAnimationFrame(tick);
    if (!song || !song.duration || !song.next || song.live) { body.classList.remove("in"); return; }
    const pos = (Number(song.position) || 0) + (song.playing && !song.paused ? (performance.now() - at) / 1000 : 0), left = song.duration - pos;
    const on = left > 0 && left <= cfg.lead;
    if (on && !body.classList.contains("in")) {
      const nx = String(song.next), m = /^(.*) by (.*)$/.exec(nx);
      $("what").textContent = m ? m[1] : nx; $("who").textContent = m ? m[2] : "";
    }
    body.classList.toggle("in", on);
    if (on) { $("sec").textContent = String(Math.ceil(left)); $("arc").style.strokeDashoffset = String(175.9 * (1 - left / cfg.lead)); }
  }
  requestAnimationFrame(tick);
  const going = () => Boolean(song?.playing && !song.paused);
  if (cfg.demo) {
    VizKit.listen(body, null, { demo: true, playing: going });
    const list = [["Midnight Run", "Glass Hearts by Luma"], ["Glass Hearts", "Pixel Rain by 8bit Ghost"], ["Pixel Rain", "Midnight Run by Neon Harbor"]]; let i = 0;
    const next = () => { const [title, nxt] = list[i++ % 3]; onNp({ on: true, playing: true, id: title + i, title, duration: 20, position: 0, next: nxt }); };
    next(); setInterval(next, 20000);
  } else if ((cfg.sfy || cfg.token) && window.EventSource) {
    const es = VizKit.live(cfg.sfy ? `/streamify/live?sid=${encodeURIComponent(cfg.sfy)}&viz=1` : `/api/overlay/stream?token=${encodeURIComponent(cfg.token)}&viz=1`);
    VizKit.listen(body, es, { local: Boolean(cfg.sfy), port: q.get("lp"), delay: cfg.sfy ? 260 : 200, playing: going });
    es.addEventListener("np", ev => { try { onNp(JSON.parse(ev.data)); } catch { /* skip */ } });
  }
})();
