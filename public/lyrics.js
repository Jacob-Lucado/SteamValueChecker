/* global VizKit */
// Synced lyrics for the stream: follows the song Streamify is playing, line by line, in one of several styles.
// Lyrics come from LRCLIB through the site, timed against the song's position, so pausing and seeking keep it in step.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const pick = (k, list, d) => (list.includes(q.get(k)) ? q.get(k) : d);
  const STYLES = ["scroll", "karaoke", "single", "bounce", "neon", "type", "wave", "spotlight", "chroma"], PRO = ["spotlight", "chroma"];
  const cfg = {
    sfy: /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", token: (q.get("token") || "").slice(0, 200), demo: q.has("demo") && q.get("demo") !== "0",
    style: pick("style", STYLES, "scroll"), pal: q.get("pal") === "cover" ? "cover" : pick("pal", Object.keys(VizKit.PALETTES), "midnight"),
    pos: pick("pos", ["bottom", "middle", "top"], "bottom"), align: pick("align", ["center", "left", "right"], "center"),
    size: Math.max(2, Math.min(14, Number(q.get("size")) || 6)), lines: Math.max(3, Math.min(9, Number(q.get("lines")) || 5)),
    card: q.get("card") === "1", solid: q.get("bg") === "solid", offset: Math.max(-5000, Math.min(5000, Number(q.get("offset")) || 0)),
    font: pick("font", ["sans", "rounded", "serif", "mono", "display"], "sans"), credit: q.get("credit") !== "0", beat: q.get("beat") !== "0"
  };
  const FONTS = { sans: 'Inter,"Segoe UI",system-ui,sans-serif', rounded: 'Nunito,"Arial Rounded MT Bold","Segoe UI",system-ui,sans-serif', serif: 'Georgia,"Times New Roman",serif',
    mono: 'Consolas,"Cascadia Mono","Courier New",monospace', display: 'Impact,"Arial Black","Segoe UI Black",sans-serif' };
  const root = document.documentElement.style, body = document.body, box = document.getElementById("box"), credit = document.getElementById("credit");
  body.classList.add("s-" + cfg.style, "pos-" + cfg.pos);
  if (cfg.align !== "center") body.classList.add(cfg.align);
  if (cfg.card) body.classList.add("card");
  if (cfg.solid) body.classList.add("solid");
  root.setProperty("--fs", cfg.size + "vh"); root.setProperty("--lines", String(cfg.lines)); root.setProperty("--font", FONTS[cfg.font]);
  function colors(a, b) {
    const p = VizKit.PALETTES[cfg.pal] || VizKit.PALETTES.midnight;
    root.setProperty("--a", a || p[0]); root.setProperty("--b", b || p[1]); root.setProperty("--card", p[2]);
    root.setProperty("--text", cfg.card ? p[3] : "#ffffff"); root.setProperty("--muted", cfg.card ? VizKit.alpha(p[4], 0.75) : "rgba(255,255,255,.42)");
  }
  colors();

  // ----- the song clock: nudged by each update, running smoothly in between -----
  const clock = { pos: 0, at: performance.now(), playing: false };
  const nowMs = () => clock.pos + (clock.playing ? performance.now() - clock.at : 0) + cfg.offset;
  let song = { id: "", lines: [], plain: null, instrumental: false }, loadingId = "";

  async function fetchLyrics(id) {
    loadingId = id;
    try {
      const r = await fetch(cfg.sfy ? `/streamify/lyrics?sid=${encodeURIComponent(cfg.sfy)}` : `/api/overlay/lyrics?token=${encodeURIComponent(cfg.token)}`, { cache: "no-store" });
      const d = r.ok ? await r.json() : null;
      if (loadingId !== id) return;
      song = { id, lines: d?.lines || [], plain: d?.plain || null, instrumental: Boolean(d?.instrumental) };
      credit.textContent = song.lines.length ? "Lyrics: LRCLIB" : ""; credit.classList.toggle("in", cfg.credit && song.lines.length > 0);
      built = ""; frame();
    } catch { /* stays quiet until the next song */ }
  }
  // supporter styles show while the streamer's pass is active; otherwise the lyrics use the plain subtitles
  let shownStyle = cfg.style;
  const useStyle = st => { if (st === shownStyle) return; body.classList.remove("s-" + shownStyle); body.classList.add("s-" + st); shownStyle = st; built = ""; lastIdx = -2; };
  function onNp(n) {
    if (PRO.includes(cfg.style) && n.pro !== undefined && !cfg.demo) useStyle(n.pro ? cfg.style : "single");
    const on = Boolean(n.on && n.id);
    clock.pos = (Number(n.position) || 0) * 1000; clock.at = performance.now(); clock.playing = on && Boolean(n.playing) && !n.paused;
    body.classList.toggle("paused", on && !clock.playing);
    if (!on) { song = { id: "", lines: [] }; built = ""; frame(); return; }
    if (cfg.pal === "cover" && n.id !== song.id && n.thumb) VizKit.coverColors(n.thumb).then(c => c && colors(c[0], c[1]));
    if (n.id !== song.id && n.id !== loadingId) { song = { id: n.id, lines: [] }; built = ""; if (n.lines) { song.lines = n.lines; } else if (cfg.sfy || cfg.token) fetchLyrics(n.id); }
  }

  // ----- drawing -----
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lineAt = t => { const L = song.lines; let lo = 0, hi = L.length - 1, i = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (L[m][0] <= t) { i = m; lo = m + 1; } else hi = m - 1; } return i; };
  let built = "", lastIdx = -2, listEl = null;
  const shown = i => (song.lines[i] && song.lines[i][1]) || "♪";
  const lenOf = i => { const L = song.lines; if (i < 0 || !L[i]) return 3000; return Math.max(600, ((L[i + 1] ? L[i + 1][0] : L[i][0] + 4000) - L[i][0])); };

  function frame() {
    const has = song.lines.length > 0;
    body.classList.toggle("gone", !has);
    if (!has) { if (built !== "none") { box.innerHTML = ""; built = "none"; } return; }
    const t = nowMs(), i = lineAt(t), into = i >= 0 ? t - song.lines[i][0] : 0, k = Math.max(0, Math.min(1, into / lenOf(i)));
    const st = shownStyle;
    if (st === "scroll") {
      if (built !== song.id) { box.innerHTML = `<div class="list">${song.lines.map(l => `<div class="ln">${esc(l[1] || "♪")}</div>`).join("")}</div>`; listEl = box.firstChild; built = song.id; lastIdx = -2; }
      if (i !== lastIdx) {
        const kids = listEl.children;
        for (let j = 0; j < kids.length; j++) { kids[j].classList.toggle("on", j === i); kids[j].classList.toggle("past", j < i); }
        const rowH = kids[0] ? kids[0].offsetHeight : 0, mid = Math.floor(cfg.lines / 2);
        listEl.style.transform = `translateY(${(mid - Math.max(0, i)) * rowH}px)`;
        lastIdx = i;
      }
      return;
    }
    if (i !== lastIdx || built !== song.id) {
      built = song.id; lastIdx = i;
      const text = i >= 0 ? shown(i) : "♪";
      if (st === "karaoke") box.innerHTML = `<div class="ln swap"><span class="cur">${esc(text)}<span class="fill">${esc(text)}</span></span></div><div class="nx">${esc(song.lines[i + 1] ? shown(i + 1) : "")}</div>`;
      else if (st === "bounce") box.innerHTML = `<div class="ln">${text.split(/\s+/).map(w => `<span class="w">${esc(w)}</span>`).join(" ")}</div>`;
      else if (st === "type") box.innerHTML = `<div class="ln"><span class="tx"></span><span class="caret"></span></div>`;
      else if (st === "wave") { box.innerHTML = `<div class="ln">${[...text].map(c => `<span class="c">${c === " " ? "&nbsp;" : esc(c)}</span>`).join("")}</div>`; box.querySelectorAll(".c").forEach((c, j) => { c.style.animationDelay = (j * 0.06).toFixed(2) + "s"; }); }
      else box.innerHTML = `<div class="ln">${esc(text)}</div>`;
    }
    if (i < 0) return;
    const text = shown(i);
    if (st === "spotlight") { const l = box.querySelector(".ln"); if (l) l.style.setProperty("--k", (k * 100).toFixed(1) + "%"); }
    if (st === "karaoke") { const f = box.querySelector(".fill"); if (f) f.style.width = (k * 100).toFixed(1) + "%"; }
    else if (st === "bounce") { const ws = box.querySelectorAll(".w"), n = ws.length; ws.forEach((w, j) => { const on = k * 1.15 >= j / n; w.classList.toggle("on", on); w.classList.toggle("now", on && k * 1.15 < (j + 1) / n); }); }
    else if (st === "type") { const tx = box.querySelector(".tx"); if (tx) tx.textContent = text.slice(0, Math.ceil(text.length * Math.min(1, k / 0.6))); }
    else if (st === "wave") { const cs = box.querySelectorAll(".c"), n = cs.length; cs.forEach((c, j) => c.classList.toggle("lit", j / n <= k)); }
  }
  const loop = () => { frame(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);

  // ----- where the song comes from -----
  if (cfg.demo) {
    // made-up songs with made-up words, so the styles can be seen without real music
    const SONGS = [
      { id: "demo1", title: "City Lights", artist: "Demo Reel", words: ["Headlights paint the avenue", "Every color running through", "Turn it up and let it ride", "We don't need a place to hide", "Neon rain on window glass", "Hold the moment, let it last", "Turn it up and let it ride", "Sing it loud with me tonight"] },
      { id: "demo2", title: "Paper Planes", artist: "Demo Reel", words: ["Folded wishes in my hand", "Throw them high and watch them land", "Over rooftops, over trees", "Carried off on summer breeze", "One for you and one for me", "Fly as far as you can see"] }
    ];
    if (cfg.beat) VizKit.listen(body, null, { demo: true, playing: () => clock.playing });
    let n = 0;
    const next = () => {
      const s = SONGS[n++ % SONGS.length], step = 2600;
      onNp({ on: true, playing: true, id: s.id, title: s.title, artist: s.artist, position: 0, lines: [[0, ""], ...s.words.map((w, j) => [800 + j * step, w])] });
      credit.classList.remove("in");
      setTimeout(next, 800 + s.words.length * step + 1500);
    };
    next();
  } else if ((cfg.sfy || cfg.token) && window.EventSource) {
    const es = VizKit.live(cfg.sfy ? `/streamify/live?sid=${encodeURIComponent(cfg.sfy)}${cfg.beat ? "&viz=1" : ""}` : `/api/overlay/stream?token=${encodeURIComponent(cfg.token)}${cfg.beat ? "&viz=1" : ""}`);
    // the words move with the music
    if (cfg.beat) VizKit.listen(body, es, { local: Boolean(cfg.sfy), port: q.get("lp"), delay: cfg.sfy ? 260 : 200, playing: () => clock.playing });
    es.addEventListener("np", ev => { try { onNp(JSON.parse(ev.data)); } catch { /* skip */ } });
  }
})();
