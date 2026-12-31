/* global VizKit, VizFlat */
// Full-screen music visualizer for OBS (add it as a 1920x1080 browser source) or a second monitor.
// Every scene is drawn from the same 24 sound bands the overlays use, so it follows the music you actually hear.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const pick = (k, list, d) => (list.includes(q.get(k)) ? q.get(k) : d);
  const SCENES = VizFlat.SCENES, DEEP = VizGL.SCENES.map(s => s[0]);
  const ALL = [...DEEP, ...SCENES];
  const cfg = {
    sfy: /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", token: q.get("token") || "", demo: q.has("demo") && q.get("demo") !== "0",
    scene: pick("scene", ALL, "orbit"), pal: pick("pal", ["cover", ...Object.keys(VizKit.PALETTES)], "cover"), text: q.get("text") !== "0",
    cycle: Math.max(0, Math.min(3600, Number(q.get("cycle")) || 0)), clear: q.get("bg") === "clear", lite: q.get("lite") === "1",
    // which scenes the slideshow and the arrow keys go through: everything, only our own worlds, only the 3D ones, or only the flat ones
    mix: pick("mix", ["all", "ours", "deep", "flat"], "all"), order: q.get("order") === "shuffle" ? "shuffle" : "list", drop: q.get("drop") !== "0"
  };
  if (cfg.clear) document.body.classList.add("clear");
  let [A, B] = VizKit.PALETTES[cfg.pal === "cover" ? "midnight" : cfg.pal];
  const setColors = (a, b) => { A = a; B = b; document.documentElement.style.setProperty("--a", a); };
  setColors(A, B);

  const cv = document.getElementById("c"), ctx = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1;
  function resize() { dpr = cfg.lite ? 0.75 : Math.min(2, window.devicePixelRatio || 1); W = cv.width = Math.round(innerWidth * dpr); H = cv.height = Math.round(innerHeight * dpr); }
  addEventListener("resize", resize); resize();

  // ----- now playing -----
  const np = document.getElementById("np"), artEl = document.getElementById("art"), tEl = document.getElementById("t"), arEl = document.getElementById("ar"), labEl = document.getElementById("lab"), fromEl = VizKit.fromBox(); fromEl.style.marginTop = "1vh"; fromEl.style.fontSize = "1.7vh"; arEl.after(fromEl);
  let song = { id: "", playing: false, thumb: "" }, coverImg = null;
  function onNp(n) {
    const on = n.on && n.id;
    song.playing = Boolean(on && n.playing && !n.paused);
    np.classList.toggle("in", Boolean(on) && cfg.text);
    if (!on || n.id === song.id) { if (on) labEl.textContent = n.paused ? "Paused" : "Now playing"; return; }
    song.id = n.id; song.thumb = n.thumb || "";
    tEl.textContent = n.title || ""; arEl.textContent = n.artist || ""; fromEl.set(n.source); labEl.textContent = n.paused ? "Paused" : "Now playing";
    if (n.thumb) { artEl.src = n.thumb; artEl.hidden = false; const im = new Image(); im.crossOrigin = "anonymous"; im.referrerPolicy = "no-referrer"; im.onload = () => { coverImg = im; }; im.onerror = () => { const plain = new Image(); plain.referrerPolicy = "no-referrer"; plain.onload = () => { coverImg = plain; }; plain.src = n.thumb; }; im.src = n.thumb; } else { artEl.hidden = true; coverImg = null; }
    if (cfg.pal === "cover") VizKit.coverColors(n.thumb).then(c => { if (c) setColors(c[0], c[1]); });
    flash = 1;
  }

  // ----- sound -----
  const BANDS = 24, HOP = 1024, RATE = 48000, cur = new Float32Array(BANDS), aim = new Float32Array(BANDS);
  let vq = [], vLast = -1, vLastM = 0, vFresh = 0, realAt = 0;
  function onViz(m) {
    const bin = atob(m.d), n = Math.floor(bin.length / BANDS), at = performance.now();
    if (m.m < vLastM - 500 || m.f < vLast - 100) { vq = []; vLast = m.f - 1; }
    vLastM = m.m;
    for (let i = 0; i < n; i++) {
      const idx = m.f + i; if (idx <= vLast) continue; vLast = idx;
      const v = new Uint8Array(BANDS); for (let b = 0; b < BANDS; b++) v[b] = bin.charCodeAt(i * BANDS + b);
      vq.push({ at: at + ((idx * HOP) / RATE) * 1000 - m.m + 260, v });
    }
    if (vq.length > 300) vq.splice(0, vq.length - 300);
  }
  // beat: low end jumping well above its own recent average
  let beat = 0, flash = 0;

  let sceneAt = performance.now(); const al = VizKit.alpha, flat = VizFlat.create(cv, { clear: cfg.clear }); // the flat scenes live in vizflat.js

  // the 3D scenes have their own canvas; without WebGL they quietly become a flat one
  const glEl = document.getElementById("g"); let deep = null, deepTried = false, deepDead = false;
  const isDeep = id => DEEP.includes(id);
  function drawDeep(id, e, bass) {
    if (!deepTried) { deepTried = true; deep = VizGL.create(glEl, { quality: cfg.lite ? 0.5 : 0.85 }); }
    if (!deep || deepDead || (cfg.clear && OURS.includes(id))) return false;
    glEl.hidden = false; // it has to be on the page to know its size
    if (deep.render(id, { cur, e, bass, beat, a: A, b: B, img: coverImg, clear: cfg.clear, title: tEl.textContent, drop: performance.now() - dropAt < 200 && dropAt > 0 })) { cv.hidden = true; return true; }
    if (!OURS.includes(id)) deepDead = true; glEl.hidden = true; return false;
  }
  const OURS = VizGL.WORLDS.map(w => w[0]), pool = () => (cfg.mix === "ours" ? OURS : cfg.mix === "deep" ? DEEP : cfg.mix === "flat" ? SCENES : ALL);
  function nextScene(step) {
    const p = pool();
    if (cfg.order === "shuffle" && step > 0) { let n = scene; while (n === scene && p.length > 1) n = p[Math.floor(Math.random() * p.length)]; return n; }
    return p[(Math.max(0, p.indexOf(scene)) + step + p.length) % p.length];
  }
  let scene = cfg.scene, longAvg = 0, dropAt = 0, lastAt = 0, due = 0;
  function frame() {
    requestAnimationFrame(frame);
    const now = performance.now(), t = (Date.now() / 1000) % 86400; // time of day, so OBS and a browser show the same moment
    while (vq.length && vq[0].at <= now) { const f = vq.shift(); for (let b = 0; b < BANDS; b++) aim[b] = f.v[b] / 255; vFresh = now; }
    const step = Math.min(6, (now - lastAt) / 16.667); lastAt = now;
    VizKit.smooth(cur, aim, now - vFresh < 700 && song.playing, now);
    const e = VizKit.energy(cur, 0, BANDS), bass = VizKit.energy(cur, 0, 4);
    beat = VizKit.beat(cur) ? 1 : beat * 0.9 ** step; flash *= 0.95 ** step;
    // a drop: the whole mix gets much louder than it's been for the last few seconds
    longAvg += (e - longAvg) * 0.006 * step;
    const dropped = e > 0.32 && e > longAvg * 1.9 && now - dropAt > 12000;
    if (dropped) { dropAt = now; if (cfg.drop) flash = 1; }
    if (cfg.cycle && (now - sceneAt > cfg.cycle * 1000 || (cfg.drop && dropped && now - sceneAt > 8000))) { scene = nextScene(1); sceneAt = now; }
    if (!isDeep(scene) || !drawDeep(scene, e, bass)) {
      // flat scenes move a little per picture, so a 144 Hz monitor would run them at double speed: 60 a second is the most
      if (now < due - 2) return; due = Math.max(due + 16.667, now);
      if (cv.hidden) { cv.hidden = false; flat.wipe(); } glEl.hidden = true; flat.render(OURS.includes(scene) ? "caps" : isDeep(scene) ? "orbit" : scene, { cur, e, beat, a: A, b: B, img: coverImg, title: tEl.textContent, t, dpr }); }
    if (flash > 0.02 && !cfg.clear) { ctx.fillStyle = al(A, flash * 0.15); ctx.fillRect(0, 0, W, H); }
  }
  requestAnimationFrame(frame);

  // keys for a second-monitor window: arrows change scene, H hides the song, F goes full screen
  const hint = document.getElementById("hint"); let hintT = 0;
  const say = s => { hint.textContent = s; hint.classList.add("in"); clearTimeout(hintT); hintT = setTimeout(() => hint.classList.remove("in"), 1500); };
  addEventListener("keydown", ev => {
    if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") { scene = nextScene(ev.key === "ArrowRight" ? 1 : -1); sceneAt = performance.now(); say((VizGL.SCENES.find(s => s[0] === scene) || [0, scene])[1]); }
    else if (ev.key.toLowerCase() === "h") { cfg.text = !cfg.text; np.classList.toggle("in", cfg.text && Boolean(song.id)); }
    else if (ev.key.toLowerCase() === "f") { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
  });

  // ----- where the music comes from -----
  if (cfg.demo) {
    const covers = [["#7c6cff", "#4da3ff"], ["#ff6b9a", "#ffb84d"], ["#3ddc97", "#4da3ff"]].map(([a, b]) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient></defs><rect width='300' height='300' fill='url(#g)'/><circle cx='150' cy='150' r='70' fill='none' stroke='white' stroke-opacity='.45' stroke-width='10'/></svg>`));
    const songs = [["Midnight Run", "Neon Harbor"], ["Glass Hearts", "Luma"], ["Pixel Rain", "8bit Ghost"]];
    let i = 0; const next = () => { const [title, artist] = songs[i % 3]; onNp({ on: true, playing: true, id: title, title, artist, thumb: covers[i % 3] }); i++; };
    next(); setInterval(next, 15000);
    setInterval(() => { VizKit.fakeLevels(aim, performance.now() / 1000); vFresh = performance.now(); }, 40);
    if (q.get("text") === null && q.has("preview")) { cfg.text = false; np.classList.remove("in"); }
  } else if (cfg.sfy && window.EventSource) {
    const es = VizKit.live(`/streamify/live?sid=${encodeURIComponent(cfg.sfy)}&viz=1`);
    es.addEventListener("np", ev => { try { onNp(JSON.parse(ev.data)); } catch { /* skip */ } });
    const local = VizKit.localLevels(v => { for (let b = 0; b < BANDS; b++) aim[b] = v[b] / 255; vFresh = performance.now(); realAt = vFresh; vq = []; }, q.get("lp"));
    es.addEventListener("viz", ev => { if (local.fresh()) return; try { realAt = performance.now(); onViz(JSON.parse(ev.data)); } catch { /* skip */ } });
    setInterval(() => { if (song.playing && performance.now() - realAt > 2500) { VizKit.fakeLevels(aim, performance.now() / 1000, 0.85); vFresh = performance.now(); } }, 50);
  } else if (cfg.token && window.EventSource) {
    const es = VizKit.live(`/api/overlay/stream?token=${encodeURIComponent(cfg.token)}&viz=1`);
    es.addEventListener("np", ev => { try { onNp(JSON.parse(ev.data)); } catch { /* skip */ } });
    es.addEventListener("viz", ev => { try { onViz(JSON.parse(ev.data)); } catch { /* skip */ } });
  }
})();
