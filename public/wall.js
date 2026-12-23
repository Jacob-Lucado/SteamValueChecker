/* global VizKit */
// Album art wall: the covers of everything played this stream fill the screen, a tile flipping to a new cover every few
// seconds, the song that's on now lit up, with an optional now-playing card in the middle. For BRB and starting-soon scenes.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const cfg = {
    sfy: /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", token: (q.get("token") || "").slice(0, 200), demo: q.has("demo") && q.get("demo") !== "0",
    cols: Math.max(3, Math.min(14, Number(q.get("cols")) || 8)), gap: Math.max(0, Math.min(20, Number(q.get("gap")) || 6)), round: Math.max(0, Math.min(40, Number(q.get("round")) || 10)),
    dim: Math.max(0, Math.min(0.8, q.has("dim") ? Number(q.get("dim")) : 0.35)), np: q.get("np") !== "0", clear: q.get("bg") === "clear",
    pal: q.get("pal") in VizKit.PALETTES ? q.get("pal") : "midnight"
  };
  const P = VizKit.PALETTES[cfg.pal], css = document.documentElement.style, body = document.body;
  css.setProperty("--a", P[0]); css.setProperty("--b", P[1]); css.setProperty("--gap", cfg.gap + "px"); css.setProperty("--r", cfg.round + "px"); css.setProperty("--dim", String(cfg.dim));
  if (cfg.clear) body.classList.add("clear"); if (!cfg.np) body.classList.add("nonp");
  const grid = document.getElementById("grid"), $ = id => document.getElementById(id);
  $("npart").onerror = () => $("npart").removeAttribute("src"); // a dead cover shows the gradient behind it instead of a broken picture
  let covers = [], tiles = [], nowCover = "";

  function layout() {
    const rows = Math.max(2, Math.round(cfg.cols * innerHeight / innerWidth));
    grid.style.gridTemplateColumns = `repeat(${cfg.cols}, 1fr)`; grid.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    const n = cfg.cols * rows;
    while (tiles.length < n) { const t = document.createElement("div"); t.className = "t"; grid.append(t); tiles.push(t); paint(t, pick(tiles.length)); }
    while (tiles.length > n) tiles.pop().remove();
  }
  const pick = i => (covers.length ? covers[i % covers.length] : null);
  function paint(t, c) {
    t.dataset.c = c || "";
    const ph = () => Object.assign(document.createElement("div"), { className: "ph", textContent: "♪" });
    const img = c ? Object.assign(document.createElement("img"), { src: c, alt: "", referrerPolicy: "no-referrer", loading: "lazy" }) : null;
    if (img) img.onerror = () => { img.replaceWith(ph()); covers = covers.filter(x => x !== c); }; // a dead cover leaves the rotation
    t.replaceChildren(img || ph());
    t.classList.toggle("hot", Boolean(c) && c === nowCover);
  }
  function flip(t, c) { if (!t) return; t.classList.remove("flip"); requestAnimationFrame(() => t.classList.add("flip")); setTimeout(() => paint(t, c), 450); }
  addEventListener("resize", layout);

  // every few seconds one tile turns over, newest covers first, so the wall keeps moving
  let next = 0;
  setInterval(() => { if (!covers.length || !tiles.length) return; const t = tiles[Math.floor(Math.random() * tiles.length)]; const c = covers[next++ % covers.length]; if (c !== t.dataset.c) flip(t, c); }, 2600);

  function setSongs(list) {
    const fresh = [...new Set(list.map(s => s.cover).filter(Boolean))].reverse(); // newest first
    const added = fresh.filter(c => !covers.includes(c));
    covers = fresh.length ? fresh : covers;
    if (!tiles.length) layout();
    // empty tiles fill straight away (in a quick ripple), then the newest covers flip in over the top
    const empty = tiles.filter(t => !t.dataset.c);
    empty.forEach((t, k) => setTimeout(() => flip(t, pick(tiles.indexOf(t) + k)), Math.min(1600, k * 35)));
    if (empty.length < tiles.length) added.slice(0, 6).forEach((c, k) => setTimeout(() => flip(tiles[Math.floor(Math.random() * tiles.length)], c), 400 + k * 400));
  }
  const from = VizKit.fromBox(); from.style.marginTop = "6px"; $("npa").after(from);
  function onNp(n) {
    const on = Boolean(n.on && n.title); playing = on && n.playing !== false && !n.paused;
    body.classList.toggle("np", on && cfg.np);
    if (!on) return;
    $("npt").textContent = n.title; $("npa").textContent = n.artist || ""; from.set(n.source); if (n.thumb) $("npart").src = n.thumb;
    nowCover = n.thumb || "";
    if (nowCover && !covers.includes(nowCover)) { covers.unshift(nowCover); flip(tiles[Math.floor(Math.random() * tiles.length)], nowCover); }
    tiles.forEach(t => t.classList.toggle("hot", Boolean(nowCover) && t.dataset.c === nowCover));
  }

  // every kick sends a ring of light out from the middle of the wall
  let playing = false, lastWave = 0;
  function wave() {
    const now = performance.now(); if (now - lastWave < 420 || !tiles.length || !tiles[0].animate) return; lastWave = now;
    const rows = Math.ceil(tiles.length / cfg.cols), cx = (cfg.cols - 1) / 2, cy = (rows - 1) / 2;
    tiles.forEach((t, i) => t.animate([{ filter: "brightness(1)", scale: 1 }, { filter: "brightness(1.7)", scale: 1.05, offset: 0.25 }, { filter: "brightness(1)", scale: 1 }], { duration: 420, delay: Math.hypot(i % cfg.cols - cx, Math.floor(i / cfg.cols) - cy) * 55, easing: "ease-out" }));
  }

  layout();
  if (cfg.demo) {
    VizKit.listen(body, null, { demo: true, onBeat: wave });
    // made-up covers: soft gradients with a note, so the wall can be seen without real music
    const hue = i => { const c = document.createElement("canvas"); c.width = c.height = 120; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 120, 120); g.addColorStop(0, `hsl(${(i * 47) % 360},70%,55%)`); g.addColorStop(1, `hsl(${(i * 47 + 70) % 360},70%,35%)`); x.fillStyle = g; x.fillRect(0, 0, 120, 120); x.fillStyle = "rgba(255,255,255,.85)"; x.font = "bold 46px sans-serif"; x.textAlign = "center"; x.fillText("♪", 60, 76); return c.toDataURL(); };
    setSongs(Array.from({ length: 18 }, (_, i) => ({ cover: hue(i) })));
    const names = [["Midnight Run", "Neon Harbor"], ["Glass Hearts", "Luma"], ["Pixel Rain", "8bit Ghost"]]; let k = 0;
    const np = () => { const [t, a] = names[k % 3]; onNp({ on: true, title: t, artist: a, thumb: covers[k % covers.length] }); k++; };
    np(); setInterval(np, 9000);
  } else if (cfg.sfy || cfg.token) {
    const load = async () => { try { const r = await fetch(cfg.token ? `/api/overlay/recap?token=${encodeURIComponent(cfg.token)}` : `/streamify/recap?sid=${encodeURIComponent(cfg.sfy)}`, { cache: "no-store" }); if (r.ok) setSongs((await r.json()).songs || []); } catch { /* next time */ } };
    load(); setInterval(load, 30000);
    if (window.EventSource) { const es = VizKit.live(cfg.token ? `/api/overlay/stream?token=${encodeURIComponent(cfg.token)}&viz=1` : `/streamify/live?sid=${encodeURIComponent(cfg.sfy)}&viz=1`); VizKit.listen(body, es, { local: Boolean(cfg.sfy), port: q.get("lp"), delay: cfg.sfy ? 260 : 200, playing: () => playing, onBeat: wave }); es.addEventListener("np", ev => { try { onNp(JSON.parse(ev.data)); } catch { /* skip */ } }); }
  }
})();
