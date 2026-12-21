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
    size: Math.max(3, Math.min(14, Number(q.get("size")) || 7)), walk: q.get("walk") !== "0", talk: q.get("talk") !== "0", name: (q.get("name") || "").slice(0, 20),
    token: (q.get("token") || "").slice(0, 200), solo: q.get("pet") === "none",
    // the chat crew: everyone who chats walks on as their own little character with their message over their head
    crew: q.get("crew") === "1", channel: /^[a-z0-9_]{2,25}$/i.test(q.get("channel") || "") ? q.get("channel").toLowerCase() : "",
    crewMax: Math.max(3, Math.min(30, Number(q.get("max")) || 12)), stay: Math.max(1, Math.min(30, Number(q.get("stay")) || 5)), cmds: q.get("cmds") === "1"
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
    const COL = opt.colors || COLORS;
    for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
      let ch = rows[r][opt.flip ? 15 - c : c]; if (ch === ".") continue;
      if (ch === "e" && opt.blink) ch = r % 2 ? "o" : "b";
      if (ch === "e" && opt.sleep) ch = r === 5 || r === 6 ? (r === 6 ? "o" : "b") : ch;
      ctx.fillStyle = COL[ch]; ctx.fillRect(Math.round(x + c * px), Math.round(y + r * px * opt.squash), Math.ceil(px), Math.ceil(px * opt.squash));
    }
  }

  // ----- state -----
  let song = { id: "", playing: false }, x = innerWidth / 2, dir = 1, mood = "sleep", moodUntil = 0, hop = 0, hopV = 0, sayUntil = 0, notes = [];
  const say = (text, s = 4) => { if (!cfg.talk || !text || cfg.solo) return; bubble.textContent = text; bubble.classList.add("in"); sayUntil = performance.now() + s * 1000; };
  function onNp(n) {
    const on = n.on && n.id, playing = Boolean(on && n.playing && !n.paused);
    if (on && n.id !== song.id) {
      song.id = n.id; mood = "cheer"; moodUntil = performance.now() + 2200; hopV = -14;
      crewCheer(n.requester);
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
    if (!cfg.solo) { ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(x + size / 2, ground, size * 0.38 * (1 + hop / 200), size * 0.07, 0, 0, 7); ctx.fill(); }
    ctx.save(); if (mood === "dance") { ctx.translate(x + size / 2, ground); ctx.rotate(Math.sin(t * 8) * 0.08 * (0.4 + bass)); ctx.translate(-(x + size / 2), -ground); }
    if (!cfg.solo) sprite(SPRITES[cfg.pet], x, y, px, { flip: dir < 0, squash, sleep: mood === "sleep", blink: mood !== "sleep" && (t % 4) < 0.12 });
    ctx.restore();
    if (cfg.name && !cfg.solo) { ctx.font = `800 ${Math.max(12, px * 2)}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.lineWidth = 4; ctx.strokeText(cfg.name, x + size / 2, y - px * 2); ctx.fillText(cfg.name, x + size / 2, y - px * 2); }
    // Zzz while napping
    if (mood === "sleep" && !cfg.solo) { ctx.font = `800 ${px * 3}px Inter, sans-serif`; ctx.fillStyle = "rgba(255,255,255,.85)"; for (let i = 0; i < 3; i++) { const k = ((t * 0.5 + i / 3) % 1); ctx.globalAlpha = 1 - k; ctx.fillText("z", x + size * (0.8 + k * 0.4), y - k * size * 0.6); } ctx.globalAlpha = 1; }
    // floating notes
    ctx.font = `800 ${px * 3.4}px Inter, sans-serif`;
    for (let i = notes.length - 1; i >= 0; i--) { const n = notes[i]; n.y -= 1.4; n.x += Math.sin(n.y / 20); n.life -= 0.012; if (n.life <= 0) { notes.splice(i, 1); continue; } ctx.globalAlpha = n.life; ctx.fillStyle = i % 2 ? A : B; ctx.fillText(n.ch, n.x, n.y); }
    ctx.globalAlpha = 1;
    if (cfg.crew) drawCrew(now, t, bass, isBeat);
    // speech bubble follows the pet
    bubble.style.left = (x + size / 2) + "px"; bubble.style.top = (y - px * (cfg.name ? 5 : 2)) + "px";
    if (now > sayUntil) bubble.classList.remove("in");
  }
  // ----- the chat crew -----
  const crew = new Map(); // login -> member
  const KINDS = Object.keys(SPRITES);
  const hash = str => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const BOTS = new Set(["nightbot", "streamelements", "streamlabs", "moobot", "fossabot", "wizebot", "soundalerts", "sery_bot", "botrixoficial", "kofistreambot", "streamify"]);
  const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
  function colorsFor(login, hex) {
    let hue = hash(login) % 360;
    if (/^#[0-9a-f]{6}$/i.test(hex || "")) { const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d > 0.05) { hue = Math.round(60 * (mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4)); if (hue < 0) hue += 360; } }
    return { o: "#141018", b: hsl(hue, 70, 58), l: hsl(hue, 80, 74), e: "#141018", p: "#ff8fb8", a: hsl((hue + 150) % 360, 75, 60) };
  }
  function crewSay(login, display, color, text) {
    if (!cfg.crew || !login || BOTS.has(login)) return;
    if (!cfg.cmds && /^!\w/.test(text)) { const m0 = crew.get(login); if (m0) { m0.last = performance.now(); m0.hopV = -10; } if (!/^!(sr|songrequest|ssr)\b/i.test(text)) return; }
    let m = crew.get(login);
    if (!m) {
      if (crew.size >= cfg.crewMax) { let old = null; for (const c of crew.values()) if (!old || c.last < old.last) old = c; crew.delete(old.login); }
      const fromLeft = Math.random() < 0.5;
      m = { login, name: display || login, kind: KINDS[hash(login) % KINDS.length], cols: colorsFor(login, color), x: fromLeft ? -60 : W + 10, dir: fromLeft ? 1 : -1, speed: 0.5 + (hash(login + "s") % 100) / 120, hop: 0, hopV: -8, said: "", sayUntil: 0, last: 0, leaving: false, phase: (hash(login) % 628) / 100 };
      crew.set(login, m);
    }
    m.name = display || m.name; m.last = performance.now(); m.leaving = false;
    m.said = String(text).replace(/\s+/g, " ").trim().slice(0, 90); m.sayUntil = performance.now() + Math.min(9000, 3500 + m.said.length * 60); m.hopV = -9;
  }
  function crewCheer(requester) {
    const m = requester && crew.get(String(requester).toLowerCase());
    if (m) { m.hopV = -16; m.said = "🎉 my song!"; m.sayUntil = performance.now() + 4000; m.last = performance.now(); }
  }
  function wrap(text, maxW) {
    const words = text.split(" "), lines = []; let line = "";
    for (const w of words) { const tryL = line ? line + " " + w : w; if (ctx.measureText(tryL).width > maxW && line) { lines.push(line); line = w; if (lines.length === 2) break; } else line = tryL; }
    if (lines.length < 2 && line) lines.push(line);
    if (lines.length === 2 && words.join(" ").length > lines.join(" ").length + 1) lines[1] = lines[1].replace(/.{0,2}$/, "…");
    return lines;
  }
  function drawCrew(now, t, bass, isBeat) {
    const px = Math.max(2, Math.round(cfg.size * 0.62)), size = 16 * px, ground = H - 6;
    const list = [...crew.values()].sort((a, b) => a.last - b.last);
    for (const m of list) {
      const idle = now - m.last > cfg.stay * 60_000;
      if (idle && !m.leaving) { m.leaving = true; m.dir = m.x < W / 2 ? -1 : 1; }
      if (m.leaving && (m.x < -size - 20 || m.x > W + 20)) { crew.delete(m.login); continue; }
      const dancing = song.playing && !m.leaving;
      if (isBeat && dancing && m.hop === 0 && Math.random() < 0.55) m.hopV = -4 - bass * 7;
      const pace = m.leaving ? 2.2 : m.x < 0 || m.x > W - size ? 1.6 : (dancing ? 0.35 + bass * 0.9 : 0.25) * m.speed;
      m.x += m.dir * pace;
      if (!m.leaving) { if (m.x > 0 && m.x < W - size && Math.random() < 0.003) m.dir *= -1; if (m.x > W - size && m.dir > 0 && m.x > W - size + 2) m.dir = -1; if (m.x < 0 && m.dir < 0 && m.x < -2) m.dir = 1; }
      m.hopV += 0.8; m.hop = Math.min(0, m.hop + m.hopV); if (m.hop === 0) m.hopV = 0;
      const squash = m.hop === 0 && dancing ? 1 - bass * 0.1 : 1, y = ground - size * squash + m.hop;
      ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(m.x + size / 2, ground, size * 0.36, size * 0.06, 0, 0, 7); ctx.fill();
      ctx.save();
      if (dancing) { ctx.translate(m.x + size / 2, ground); ctx.rotate(Math.sin(t * 7 + m.phase) * 0.07 * (0.4 + bass)); ctx.translate(-(m.x + size / 2), -ground); }
      sprite(SPRITES[m.kind], m.x, y, px, { flip: m.dir < 0, squash, sleep: !song.playing && !m.said, blink: (t + m.phase) % 4 < 0.12, colors: m.cols });
      ctx.restore();
      // name tag
      ctx.font = `800 ${Math.max(11, px * 2.1)}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.fillStyle = m.cols.l;
      ctx.strokeText(m.name, m.x + size / 2, y - px); ctx.fillText(m.name, m.x + size / 2, y - px);
      // their message
      if (now < m.sayUntil && m.said) {
        const fs = Math.max(13, px * 2.6), fade = Math.min(1, (m.sayUntil - now) / 400);
        ctx.font = `700 ${fs}px Inter, sans-serif`;
        const lines = wrap(m.said, Math.min(320, W * 0.3)), bw = Math.max(...lines.map(l => ctx.measureText(l).width)) + fs * 1.1, bh = lines.length * fs * 1.25 + fs * 0.7;
        let bx = m.x + size / 2 - bw / 2; bx = Math.max(4, Math.min(W - bw - 4, bx));
        const by = y - px * 3.2 - bh - 8;
        ctx.globalAlpha = fade;
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "#141018"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, fs * 0.6); ctx.fill(); ctx.stroke();
        ctx.beginPath(); const tx = Math.max(bx + 12, Math.min(bx + bw - 12, m.x + size / 2)); ctx.moveTo(tx - 7, by + bh - 1); ctx.lineTo(tx, by + bh + 9); ctx.lineTo(tx + 7, by + bh - 1); ctx.fill();
        ctx.beginPath(); ctx.moveTo(tx - 7, by + bh); ctx.lineTo(tx, by + bh + 9); ctx.lineTo(tx + 7, by + bh); ctx.stroke();
        ctx.fillStyle = "#141018"; ctx.textAlign = "left";
        lines.forEach((l, i) => ctx.fillText(l, bx + fs * 0.55, by + fs * 0.35 + fs * 1.25 * (i + 0.8)));
        ctx.globalAlpha = 1;
      }
    }
  }
  // Twitch chat, read-only and signed out: nothing is ever sent to chat
  function joinChat() {
    if (!cfg.channel || !window.WebSocket) return;
    let ws, retry = 2000;
    const open = () => {
      ws = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
      ws.onopen = () => { retry = 2000; ws.send("CAP REQ :twitch.tv/tags"); ws.send("PASS SCHMOOPIIE"); ws.send("NICK justinfan" + (10000 + Math.floor(Math.random() * 80000))); ws.send("JOIN #" + cfg.channel); };
      ws.onmessage = ev => {
        for (const line of String(ev.data).split("\r\n")) {
          if (line.startsWith("PING")) { ws.send("PONG :tmi.twitch.tv"); continue; }
          const m = /^(?:@(\S+) )?:(\w+)!\S+ PRIVMSG #\w+ :(.*)$/.exec(line);
          if (!m) continue;
          const tags = Object.fromEntries((m[1] || "").split(";").map(kv => { const i = kv.indexOf("="); return [kv.slice(0, i), kv.slice(i + 1)]; }));
          let text = m[3]; if (text.startsWith("\u0001ACTION ")) text = text.slice(8, -1);
          crewSay(m[2].toLowerCase(), (tags["display-name"] || m[2]).replace(/\\s/g, " "), tags.color, text);
        }
      };
      ws.onclose = () => { setTimeout(open, retry); retry = Math.min(60000, retry * 2); };
    };
    open();
  }
  if (cfg.crew && !cfg.demo) joinChat();
  if (cfg.crew && cfg.demo) {
    const folks = [["pixelpanda", "#ff7ab6"], ["Synthia", "#7c6cff"], ["bass_goblin", "#4ade80"], ["NightOwl77", "#ffd23f"], ["coffee_cat", "#ff8c1a"], ["Luma", "#22d3ee"]];
    const lines = ["this song goes hard", "!sr something with more bass", "LETS GOOO", "vibes are immaculate tonight", "who made this??", "turn it up 🔊", "my cat is dancing to this lol", "first time here, love the music", "ok this drop though", "same energy as last stream"];
    let k = 0; const chat = () => { const [n, c] = folks[k % folks.length]; crewSay(n.toLowerCase(), n, c, lines[(k * 7) % lines.length]); k++; };
    chat(); setInterval(chat, 2300);
  }

  requestAnimationFrame(frame);

  if (cfg.demo) {
    const songs = [["Midnight Run", "Neon Harbor", cfg.crew ? "pixelpanda" : "jacob"], ["Glass Hearts", "Luma", ""], ["Pixel Rain", "8bit Ghost", cfg.crew ? "Synthia" : "kendall"]]; let i = 0;
    const next = () => { const [title, artist, requester] = songs[i % 3]; onNp({ on: true, playing: true, id: title + i, title, artist, requester }); i++; };
    next(); setInterval(next, 12000);
    setInterval(() => { VizKit.fakeLevels(aim, performance.now() / 1000); vFresh = performance.now(); }, 40);
  } else if (cfg.sfy && window.EventSource) {
    const es = new EventSource(`/streamify/live?sid=${encodeURIComponent(cfg.sfy)}&viz=1`);
    es.addEventListener("np", ev => { try { onNp(JSON.parse(ev.data)); } catch { /* skip */ } });
    const local = VizKit.localLevels(v => { for (let b = 0; b < BANDS; b++) aim[b] = v[b] / 255; vFresh = performance.now(); realAt = vFresh; vq = []; }, q.get("lp"));
    es.addEventListener("viz", ev => { if (local.fresh()) return; try { realAt = performance.now(); onViz(JSON.parse(ev.data)); } catch { /* skip */ } });
    setInterval(() => { if (song.playing && performance.now() - realAt > 2500) { VizKit.fakeLevels(aim, performance.now() / 1000, 0.8); vFresh = performance.now(); } }, 50);
  } else if (cfg.token && window.EventSource) { // the Discord music bot
    const es = new EventSource(`/api/overlay/stream?token=${encodeURIComponent(cfg.token)}&viz=1`);
    es.addEventListener("np", ev => { try { onNp(JSON.parse(ev.data)); } catch { /* skip */ } });
    es.addEventListener("viz", ev => { try { realAt = performance.now(); onViz(JSON.parse(ev.data)); } catch { /* skip */ } });
    setInterval(() => { if (song.playing && performance.now() - realAt > 2500) { VizKit.fakeLevels(aim, performance.now() / 1000, 0.8); vFresh = performance.now(); } }, 50);
  }
})();
