/* global VizKit, qrcode */
// A QR code that opens the streamer's request page. What it says follows what's going on: a vote, the aux, bets, or just requests.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search), body = document.body, $ = i => document.getElementById(i), demo = q.has("demo"), sid = /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "";
  const P = VizKit.PALETTES[q.get("pal")] || VizKit.PALETTES.midnight; document.documentElement.style.setProperty("--a", P[0]); document.documentElement.style.setProperty("--card", VizKit.alpha(P[2], 0.93));
  body.classList.add(["br", "bl", "tr", "tl"].includes(q.get("pos")) ? q.get("pos") : "br"); if (q.get("words") === "0") body.classList.add("plain");
  if (!sid && !demo) return;
  // drawn as one path, so it stays sharp at any size
  const c = qrcode(0, "M"); c.addData(location.origin + (sid ? "/streamify/request/" + sid : "/streamify")); c.make(); const n = c.getModuleCount(); let d = ""; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (c.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path"); svg.setAttribute("viewBox", `0 0 ${n} ${n}`); svg.setAttribute("shape-rendering", "crispEdges"); path.setAttribute("d", d); path.setAttribute("fill", "#0b0f18"); svg.append(path); $("code").append(svg);

  const every = Math.max(0, Math.min(30, Number(q.get("every")) || 0)) * 60_000, hold = 25_000, only = q.get("games") === "1"; let game = "", shownAt = Date.now();
  const SAY = { vote: "Vote for the next song", cup: "Vote in the song bracket", aux: "Get in line for the aux", bet: "Bet on this song", bingo: "Play stream bingo", boss: "Help beat the boss", sing: "Clap from your phone" };
  function show(g) {
    const k = Object.keys(SAY).find(x => g?.[x] && !g[x].champ && !g[x].over && !g[x].end && !g[x].stars) || ""; if (k === game && $("big").dataset.set) return;
    if (k && k !== game) shownAt = Date.now(); game = k; $("big").dataset.set = "1"; $("big").textContent = SAY[k] || "Pick the next song"; body.classList.remove("change"); void body.offsetWidth; body.classList.add("change");
  }
  const tick = () => { const t = Date.now(); if (every && t - shownAt > every) shownAt = t; body.classList.toggle("in", only ? Boolean(game) : !every || Boolean(game) || t - shownAt < hold); };
  show(null); setInterval(tick, 500); setTimeout(tick, 60);
  if (demo) { const l = [null, { vote: {} }, null, { aux: {} }, { bet: {} }]; let i = 0; setInterval(() => show(l[++i % l.length]), 3500); return; }
  if (window.EventSource) VizKit.live(`/streamify/live?crowd=1&sid=${encodeURIComponent(sid)}`).addEventListener("crowd", ev => { try { show(JSON.parse(ev.data)); } catch { /* skip */ } });
})();
