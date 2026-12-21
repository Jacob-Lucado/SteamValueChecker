/* global VizKit */
// A little pixel pet for the bottom of the stream. It dances to the music (harder when the bass hits), naps when the
// music stops, cheers when a song comes on and gives a shout-out to whoever requested it.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const pick = (k, list, d) => (list.includes(q.get(k)) ? q.get(k) : d);
  const cfg = {
    sfy: /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", demo: q.has("demo") && q.get("demo") !== "0",
    pet: pick("pet", ["cat", "slime", "ghost", "robot", "frog", "bunny"], "cat"), pal: pick("pal", Object.keys(VizKit.PALETTES), "midnight"),
    size: Math.max(3, Math.min(14, Number(q.get("size")) || 7)), walk: q.get("walk") !== "0", talk: q.get("talk") !== "0", name: (q.get("name") || "").slice(0, 20)
  };
  const [A, B] = VizKit.PALETTES[cfg.pal];

  // 16x16 sprites, one letter per pixel: . empty, o outline, b body, l light, e eye, p pink, a accent
  const SPRITES = {
    cat: ["....o......o....", "...obo....obo...", "...obbooooobbo..", "..obbbbbbbbbbo..", "..obbbbbbbbbbo..", "..obebbbbbbebo..", "..obbbbppbbbbo..", "..obbbbbbbbbbo..", "...obbbbbbbbo...", "..obllllllllbo..", "..obllllllllbo..", "..obbllllllbbo.o", "..obbbbbbbbbbobo", "..obbobbbbobbo.o", "..oo.oo..oo.oo..", "................"],
    slime: ["................", "................", "................", "......oooo......", "....oobbbboo....", "...obbllbbbbo...", "..obblllbbbbbo..", "..obbbbbbbbbbo..", ".obbbebbbbebbbo.", ".obbbbbbbbbbbbo.", ".obbbbbppbbbbbo.", ".obbbbbbbbbbbbo.", "obbbbbbbbbbbbbbo", "obbbbbbbbbbbbbbo", ".oooooooooooooo.", "................"],
    ghost: ["................", ".....oooooo.....", "....obbbbbbo....", "...obllbbbbbo...", "..obllbbbbbbbo..", "..obbebbbbebbo..", "..obbebbbbebbo..", "..obbbbbbbbbbo..", "..obbbbppbbbbo..", "..obbbbbbbbbbo..", "..obbbbbbbbbbo..", "..obbbbbbbbbbo..", "..obbbbbbbbbbo..", "..obobbobbobbo..", "..o.o..o..o.oo..", "................"],
    robot: [".......a........", ".......o........", "....oooooooo....", "...obbbbbbbbo...", "...obeebbeebo...", "...obeebbeebo...", "...obbbbbbbbo...", "...obboooobbo...", "....oooooooo....", "..ooaaaaaaaaoo..", "..obaallllaabo..", "..obaallllaabo..", "..obaaaaaaaabo..", "...oaaaaaaaao...", "....oo....oo....", "................"],
    frog: ["................", "...ooo....ooo...", "..obeeo..oeebo..", "..obeeooooeebo..", "..obbbbbbbbbbo..", ".obbbbbbbbbbbbo.", ".obbpppppppbbbo.", ".obbbbbbbbbbbbo.", "..obllllllllbo..", "..obllllllllbo..", "..obbllllllbbo..", "..obbbbbbbbbbo..", ".obbo.obbo.obbo.", ".ooo..oooo..ooo.", "................", "................"],
    bunny: ["....oo....oo....", "...obpo..obpo...", "...obpo..obpo...", "...obpo..obpo...", "...obbooooobbo..", "..obbbbbbbbbbo..", "..obebbbbbbebo..", "..obbbbppbbbbo..", "..obbbbbbbbbbo..", "...obbbbbbbbo...", "..obllllllllbo..", "..obllllllllbo..", "..obbllllllbbo..", "..obbbbbbbbbbo..", "..ooooo..ooooo..", "................"]
  };
  const shade = (h, k) => { const c = [1, 3, 5].map(i => Math.max(0, Math.min(255, parseInt(h.slice(i, i + 2), 16) * k))); return `rgb(${c.join(",")})`; };
  const COLORS = { o: "#141018", b: A, l: shade(A, 1.35), e: "#141018", p: "#ff8fb8", a: B };

  const cv = document.getElementById("c"), ctx = cv.getContext("2d"), bubble = document.getElementById("say");
  let W = 0, H = 0;
  const resize = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; ctx.imageSmoothingEnabled = false; };
  addEventListener("resize", resize); resize();

  function sprite(rows, x, y, px, opt) {
    for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
      let ch = rows[r][opt.flip ? 15 - c : c]; if (ch === ".") continue;
      if (ch === "e" && opt.blink) ch = r % 2 ? "o" : "b";
      if (ch === "e" && opt.sleep) ch = r === 5 || r === 6 ? (r === 6 ? "o" : "b") : ch;
      ctx.fillStyle = COLORS[ch]; ctx.fillRect(Math.round(x + c * px), Math.round(y + r * px * opt.squash), Math.ceil(px), Math.ceil(px * opt.squash));
    }
  }

  // ----- state -----
  let song = { id: "", playing: false }, x = innerWidth / 2, dir = 1, mood = "sleep", moodUntil = 0, hop = 0, hopV = 0, sayUntil = 0, notes = [];
  const say = (text, s = 4) => { if (!cfg.talk || !text) return; bubble.textContent = text; bubble.classList.add("in"); sayUntil = performance.now() + s * 1000; };
  function onNp(n) {
    const on = n.on && n.id, playing = Boolean(on && n.playing && !n.paused);
    if (on && n.id !== song.id) {
      song.id = n.id; mood = "cheer"; moodUntil = performance.now() + 2200; hopV = -14;
      say(n.requester ? `🎵 This one's for ${n.requester}!` : `🎵 ${n.title}${n.artist ? " · " + n.artist : ""}`, 5);
    }
    song.playing = playing;
  }

  const BANDS = 24, cur = new Float32Array(BANDS), aim = new Float32Array(BANDS);
  let vq = [], vLast = -1, vFresh = 0, realAt = 0, bassAvg = 0, lastBeat = 0;
  function onViz(m) {
    const bin = atob(m.d), n = Math.floor(bin.length / BANDS), at = performance.now();
    for (let i = 0; i < n; i++) { const idx = m.f + i; if (idx <= vLast) continue; vLast = idx; const v = new Uint8Array(BANDS); for (let b = 0; b < BANDS; b++) v[b] = bin.charCodeAt(i * BANDS + b); vq.push({ at: at + ((idx * 1024) / 48000) * 1000 - m.m + 260, v }); }
    if (vq.length > 300) vq.splice(0, vq.length - 300);
  }

  function frame() {
    requestAnimationFrame(frame);
    const now = performance.now(), t = now / 1000, px = cfg.size, size = 16 * px;
    while (vq.length && vq[0].at <= now) { const f = vq.shift(); for (let b = 0; b < BANDS; b++) aim[b] = f.v[b] / 255; vFresh = now; }
    VizKit.smooth(cur, aim, now - vFresh < 700 && song.playing);
    const bass = VizKit.energy(cur, 0, 4); bassAvg += (bass - bassAvg) * 0.05;
    const isBeat = song.playing && bass > bassAvg * 1.3 && bass > 0.3 && now - lastBeat > 280;
    if (isBeat) { lastBeat = now; if (hop === 0) hopV = -6 - bass * 8; if (Math.random() < 0.35) notes.push({ x: x + size * 0.7, y: H - size, life: 1, ch: Math.random() < 0.5 ? "♪" : "♫" }); }
    if (now > moodUntil) mood = song.playing ? "dance" : "sleep";

    if (cfg.walk && mood === "dance") { x += dir * (0.6 + bass * 1.6); if (x < size * 0.2) dir = 1; if (x > W - size * 1.2) dir = -1; }
    hopV += 0.9; hop = Math.min(0, hop + hopV); if (hop === 0) hopV = 0;

    ctx.clearRect(0, 0, W, H);
    const ground = H - 8, squash = mood === "sleep" ? 0.92 + Math.sin(t * 2) * 0.03 : hop === 0 && song.playing ? 1 - bass * 0.12 : 1;
    const y = ground - size * squash + hop;
    // shadow
    ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(x + size / 2, ground, size * 0.38 * (1 + hop / 200), size * 0.07, 0, 0, 7); ctx.fill();
    ctx.save(); if (mood === "dance") { ctx.translate(x + size / 2, ground); ctx.rotate(Math.sin(t * 8) * 0.08 * (0.4 + bass)); ctx.translate(-(x + size / 2), -ground); }
    sprite(SPRITES[cfg.pet], x, y, px, { flip: dir < 0, squash, sleep: mood === "sleep", blink: mood !== "sleep" && (t % 4) < 0.12 });
    ctx.restore();
    if (cfg.name) { ctx.font = `800 ${Math.max(12, px * 2)}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.lineWidth = 4; ctx.strokeText(cfg.name, x + size / 2, y - px * 2); ctx.fillText(cfg.name, x + size / 2, y - px * 2); }
    // Zzz while napping
    if (mood === "sleep") { ctx.font = `800 ${px * 3}px Inter, sans-serif`; ctx.fillStyle = "rgba(255,255,255,.85)"; for (let i = 0; i < 3; i++) { const k = ((t * 0.5 + i / 3) % 1); ctx.globalAlpha = 1 - k; ctx.fillText("z", x + size * (0.8 + k * 0.4), y - k * size * 0.6); } ctx.globalAlpha = 1; }
    // floating notes
    ctx.font = `800 ${px * 3.4}px Inter, sans-serif`;
    for (let i = notes.length - 1; i >= 0; i--) { const n = notes[i]; n.y -= 1.4; n.x += Math.sin(n.y / 20); n.life -= 0.012; if (n.life <= 0) { notes.splice(i, 1); continue; } ctx.globalAlpha = n.life; ctx.fillStyle = i % 2 ? A : B; ctx.fillText(n.ch, n.x, n.y); }
    ctx.globalAlpha = 1;
    // speech bubble follows the pet
    bubble.style.left = (x + size / 2) + "px"; bubble.style.top = (y - px * (cfg.name ? 5 : 2)) + "px";
    if (now > sayUntil) bubble.classList.remove("in");
  }
  requestAnimationFrame(frame);

  if (cfg.demo) {
    const songs = [["Midnight Run", "Neon Harbor", "jacob"], ["Glass Hearts", "Luma", ""], ["Pixel Rain", "8bit Ghost", "kendall"]]; let i = 0;
    const next = () => { const [title, artist, requester] = songs[i % 3]; onNp({ on: true, playing: true, id: title + i, title, artist, requester }); i++; };
    next(); setInterval(next, 12000);
    setInterval(() => { VizKit.fakeLevels(aim, performance.now() / 1000); vFresh = performance.now(); }, 40);
  } else if (cfg.sfy && window.EventSource) {
    const es = new EventSource(`/streamify/live?sid=${encodeURIComponent(cfg.sfy)}&viz=1`);
    es.addEventListener("np", ev => { try { onNp(JSON.parse(ev.data)); } catch { /* skip */ } });
    const local = VizKit.localLevels(v => { for (let b = 0; b < BANDS; b++) aim[b] = v[b] / 255; vFresh = performance.now(); realAt = vFresh; vq = []; }, q.get("lp"));
    es.addEventListener("viz", ev => { if (local.fresh()) return; try { realAt = performance.now(); onViz(JSON.parse(ev.data)); } catch { /* skip */ } });
    setInterval(() => { if (song.playing && performance.now() - realAt > 2500) { VizKit.fakeLevels(aim, performance.now() / 1000, 0.8); vFresh = performance.now(); } }, 50);
  }
})();
