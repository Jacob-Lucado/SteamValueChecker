/* global VizKit */
// A little pixel pet for the bottom of the stream. It dances to the music (harder when the bass hits), naps when the
// music stops, cheers when a song comes on and gives a shout-out to whoever requested it.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const pick = (k, list, d) => (list.includes(q.get(k)) ? q.get(k) : d);
  const cfg = {
    sfy: /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", demo: q.has("demo") && q.get("demo") !== "0",
    pet: pick("pet", ["cat", "slime", "ghost", "robot", "frog", "bunny", "dog", "fox", "penguin", "duck", "alien", "dino"], "cat"), pal: pick("pal", Object.keys(VizKit.PALETTES), "midnight"),
    size: Math.max(3, Math.min(14, Number(q.get("size")) || 7)), walk: q.get("walk") !== "0", talk: q.get("talk") !== "0", name: (q.get("name") || "").slice(0, 20),
    token: (q.get("token") || "").slice(0, 200), solo: q.get("pet") === "none",
    // the chat crew: everyone who chats walks on as their own little character with their message over their head
    crew: q.get("crew") === "1", channel: /^[a-z0-9_]{2,25}$/i.test(q.get("channel") || "") ? q.get("channel").toLowerCase() : "",
    crewMax: Math.max(3, Math.min(30, Number(q.get("max")) || 12)), stay: Math.max(1, Math.min(30, Number(q.get("stay")) || 5)), cmds: q.get("cmds") === "1"
  };
  const [A, B] = VizKit.PALETTES[cfg.pal];

  // 16x16 sprites, one letter per pixel: . empty, o outline, b body, l light, e eye, p pink, a accent
  const SPRITES = {
    dog: ["................", "................", "...oooooooooo...", "..obbbbbbbbbbo..", ".oaobbbbbbbboao.", ".oaobebbbbeboao.", ".oaobbbbbbbboao.", "...obbbooobbbo..", "...obbbbpbbbbo..", "....obbbbbbbo...", "...obllllllbo...", "..obbllllllbbo..", "..obbllllllbbo..", "..obbbbbbbbbbo..", "..obbo.oo.obbo..", "...oo......oo..."],
    fox: ["..o..........o..", "..obo......obo..", "..obbo....obbo..", "..obbboooobbbo..", ".obbbbbbbbbbbbo.", ".obbebbbbbbebbo.", ".obbbllllllbbbo.", "..obllloollbbo..", "...oblllllbo....", "....obbbbbbo....", "...obbllllbbo...", "..obbllllllbbooo", "..obbllllllbboao", "..obbbbbbbbbboao", "..obbo..obbo.oo.", "...oo....oo....."],
    penguin: ["................", ".....oooooo.....", "....obbbbbbo....", "...obbbbbbbbo...", "...obellllebo...", "...obllaallbo...", "...obllllllbo...", "..obbllllllbbo..", ".obbbllllllbbbo.", ".obbbllllllbbbo.", "..obbllllllbbo..", "..obbllllllbbo..", "...obllllllbo...", "....obbbbbbo....", "...oaao..oaao...", "................"],
    duck: ["................", "......oooo......", ".....obbbbo.....", "....obbbbbbo....", "....obbebbbooo..", "....obbbbbbaaao.", "....obbbbbbooo..", ".....obbbbo.....", "..ooobbbbbbooo..", ".obbbbbbbbbbbbo.", ".obllbbbbbbbbbo.", ".obbllllbbbbbbo.", "..obbbbbbbbbbo..", "...oobbbbbboo...", ".....aao.aao....", "................"],
    alien: ["......o..o......", ".....a....a.....", "......o..o......", "....oooooooo....", "...obbbbbbbbo...", "..obbbbbbbbbbo..", ".obeeebbbbeeebo.", ".obeeebbbbeeebo.", ".obbbbbbbbbbbbo.", "..obbbbppbbbbo..", "...obbbbbbbbo...", "....oobbbboo....", "...obllllllbo...", "..obbllllllbbo..", "..oboo....oobo..", "...o........o..."],
    dino: ["................", "........oooooo..", ".......obbbbbbo.", ".......obebbbbo.", ".......obbbbbbo.", ".......obbbbooo.", ".......obbbbbbo.", "..a....obbbo....", ".oao..obbbbbo...", ".obaoobbbbbbbo..", "..obbbbbbbbbblo.", "...obbbbbbbbbo..", "....obbbbbbbo...", ".....obboobo....", ".....obo..obo...", ".....oo...oo...."],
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
    const COL = opt.colors || COLORS, key = [px, opt.flip ? 1 : 0, opt.blink ? 1 : 0, opt.sleep ? 1 : 0].join(), cell = Math.ceil(px) * 2;
    let of = drawn.get(COL); if (!of) drawn.set(COL, of = new Map()); let kinds = of.get(rows); if (!kinds) of.set(rows, kinds = new Map());
    let pic = kinds.get(key); if (!pic) { kinds.set(key, pic = document.createElement("canvas")); pic.width = pic.height = cell * 16; paint(pic.getContext("2d"), rows, cell, opt, COL); }
    ctx.imageSmoothingEnabled = true; ctx.drawImage(pic, x, y, px * 16, px * 16 * opt.squash);
  }
  // each pose is painted once and stamped as one picture: loose squares show seams as soon as the pet leans
  const drawn = new WeakMap();
  function paint(to, rows, cell, opt, COL) {
    for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
      let ch = rows[r][opt.flip ? 15 - c : c]; if (ch === ".") continue;
      if (ch === "e" && opt.blink) ch = r % 2 ? "o" : "b";
      if (ch === "e" && opt.sleep) ch = r === 5 || r === 6 ? (r === 6 ? "o" : "b") : ch;
      to.fillStyle = COL[ch]; to.fillRect(c * cell, r * cell, cell, cell);
    }
  }

  // ----- state -----
  let dj = ""; // the chatter whose request is playing wears the headphones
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
    dj = on && n.requester ? String(n.requester).toLowerCase() : "";
  }

  const BANDS = 24, cur = new Float32Array(BANDS), aim = new Float32Array(BANDS);
  let vq = [], vLast = -1, vFresh = 0, realAt = 0;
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
    const bass = VizKit.energy(cur, 0, 4);
    const isBeat = song.playing && VizKit.beat(cur);
    if (isBeat) { if (hop === 0) hopV = -6 - bass * 8; if (Math.random() < 0.35) notes.push({ x: x + size * 0.7, y: H - size, life: 1, ch: Math.random() < 0.5 ? "♪" : "♫" }); }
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
    if (cfg.crew) { drawCrew(now, t, bass, isBeat); drawFx(now); }
    // speech bubble follows the pet
    // and stays on screen, with its little arrow still pointing at the pet
    const mid = x + size / 2, half = bubble.offsetWidth / 2 + 4, bx = half * 2 > W ? W / 2 : Math.max(half, Math.min(W - half, mid));
    bubble.style.left = bx + "px"; bubble.style.top = Math.max(bubble.offsetHeight + 4, y - px * (cfg.name ? 5 : 2)) + "px"; bubble.style.setProperty("--tip", Math.max(18 - half, Math.min(half - 18, mid - bx)) + "px");
    if (now > sayUntil) bubble.classList.remove("in");
  }
  // ----- the chat crew -----
  const crew = new Map(); // login -> member
  const KINDS = Object.keys(SPRITES);
  const hash = str => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const BOTS = new Set(["nightbot", "streamelements", "streamlabs", "moobot", "fossabot", "wizebot", "soundalerts", "sery_bot", "botrixoficial", "kofistreambot", "streamify"]);
  const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
  function colorsFor(login, hex, force) {
    let hue = hash(login) % 360;
    if (/^#[0-9a-f]{6}$/i.test(hex || "")) { const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d > 0.05) { hue = Math.round(60 * (mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4)); if (hue < 0) hue += 360; } }
    if (force !== undefined) hue = force;
    return { o: "#141018", b: hsl(hue, 70, 58), l: hsl(hue, 80, 74), e: "#141018", p: "#ff8fb8", a: hsl((hue + 150) % 360, 75, 60) };
  }
  // Twitch emotes come as positions in the message; turn the text into words and emote pictures
  const emoteImg = new Map();
  const emote = id => { let im = emoteImg.get(id); if (!im) { im = new Image(); im.src = `https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(id)}/default/dark/2.0`; emoteImg.set(id, im); if (emoteImg.size > 400) emoteImg.delete(emoteImg.keys().next().value); } return im; };
  function tokens(text, emotes) {
    const chars = Array.from(text), marks = [];
    for (const part of String(emotes || "").split("/")) { const [id, spots] = part.split(":"); if (!id || !spots) continue; for (const sp of spots.split(",")) { const [a, b] = sp.split("-").map(Number); if (b >= a) marks.push([a, b, id]); } }
    marks.sort((x, y) => x[0] - y[0]);
    const out = []; let at = 0;
    const words = str => { for (const w of str.split(/\s+/)) if (w) out.push({ t: w }); };
    for (const [a, b, id] of marks) { if (a < at) continue; words(chars.slice(at, a).join("")); out.push({ e: id }); at = b + 1; }
    words(chars.slice(at).join(""));
    return out.slice(0, 40);
  }
  const BADGE = { broadcaster: "🎙️", moderator: "⚔️", vip: "💎", subscriber: "⭐", founder: "⭐", artist: "🎨" };
  const badgeFor = b => { const set = String(b || "").split(",").map(x => x.split("/")[0]); for (const k of ["broadcaster", "moderator", "vip", "subscriber", "founder", "artist"]) if (set.includes(k)) return BADGE[k]; return ""; };
  const confetti = [];
  const burst = (x, y, n = 40) => { for (let i = 0; i < n; i++) confetti.push({ x, y, vx: (Math.random() - 0.5) * 9, vy: -4 - Math.random() * 8, r: Math.random() * 6.3, vr: (Math.random() - 0.5) * 0.3, c: `hsl(${Math.random() * 360},90%,62%)`, life: 1 }); if (confetti.length > 600) confetti.splice(0, confetti.length - 600); };
  let banner = null; // { text, until }
  // things chat can make their character do, without the command showing up as a message
  function command(m, cmd, arg) {
    const now = performance.now();
    if (cmd === "jump") { m.hopV = -18; return true; }
    if (cmd === "dance") { m.spinUntil = now + 2500; m.hopV = -8; return true; }
    if (cmd === "wave") { m.said = "👋"; m.toks = [{ t: "👋" }]; m.sayUntil = now + 2500; return true; }
    if (cmd === "hug") { const others = [...crew.values()].filter(o => o !== m && !o.leaving); const o = arg ? crew.get(arg.toLowerCase().replace(/^@/, "")) : others[Math.floor(Math.random() * others.length)]; if (o && o !== m) { m.target = o.login; m.hugUntil = now + 6000; } else { m.said = "🤗"; m.toks = [{ t: "🤗" }]; m.sayUntil = now + 2500; } return true; }
    if (cmd === "color") { const hue = { red: 0, orange: 28, yellow: 52, green: 120, teal: 170, blue: 215, purple: 270, pink: 320 }[String(arg || "").toLowerCase()]; if (hue !== undefined) m.cols = colorsFor(m.login, null, hue); return true; }
    if (cmd === "join") { m.hopV = -10; return true; }
    return false;
  }
  function crewSay(login, display, color, text, tags = {}) {
    if (!cfg.crew || !login || BOTS.has(login)) return;
    const cm = /^!(\w+)(?:\s+(\S+))?/.exec(text);
    const isCmd = cm && ["jump", "dance", "wave", "hug", "color", "join"].includes(cm[1].toLowerCase());
    if (!isCmd && !cfg.cmds && cm) { const m0 = crew.get(login); if (m0) { m0.last = performance.now(); m0.hopV = -10; } if (!/^!(sr|songrequest|ssr)\b/i.test(text)) return; }
    let m = crew.get(login);
    if (!m) {
      if (crew.size >= cfg.crewMax) { let old = null; for (const c of crew.values()) if (!old || c.last < old.last) old = c; crew.delete(old.login); }
      const fromLeft = Math.random() < 0.5;
      m = { login, name: display || login, kind: KINDS[hash(login) % KINDS.length], cols: colorsFor(login, color), x: fromLeft ? -60 : W + 10, dir: fromLeft ? 1 : -1, speed: 0.5 + (hash(login + "s") % 100) / 120, hop: 0, hopV: -8, said: "", sayUntil: 0, last: 0, leaving: false, phase: (hash(login) % 628) / 100 };
      crew.set(login, m);
    }
    m.name = display || m.name; m.last = performance.now(); m.leaving = false; m.badge = badgeFor(tags.badges) || m.badge || "";
    if (isCmd && command(m, cm[1].toLowerCase(), cm[2])) return;
    m.said = String(text).replace(/\s+/g, " ").trim().slice(0, 200); m.toks = tokens(m.said, tags.emotes);
    m.sayUntil = performance.now() + Math.min(9000, 3500 + m.said.length * 50); m.hopV = -9;
    if (Number(tags.bits) > 0) { m.said = `cheered ${tags.bits} bits!`; m.toks = [{ t: "💎" }, ...tokens(m.said)]; m.hopV = -18; burst(m.x + 40, H - 120, 60); }
  }
  // subs, gifts and raids from chat's notices
  function notice(tags) {
    const kind = tags["msg-id"], who = (tags["display-name"] || tags.login || "").replace(/\\s/g, " "), login = (tags.login || "").toLowerCase(), now = performance.now();
    if (kind === "raid") {
      const from = (tags["msg-param-displayName"] || who), n = Number(tags["msg-param-viewerCount"]) || 1;
      banner = { text: `⚔️ RAID! ${from} brought ${n} ${n === 1 ? "friend" : "friends"}`, until: now + 8000 };
      crewSay(login || from.toLowerCase(), from, tags.color, "we're here!!", { badges: tags.badges });
      for (let i = 0; i < Math.min(12, Math.max(0, n - 1)); i++) setTimeout(() => crewSay(`${login}_raider${i}`, `${from}'s raider`, tags.color, ["hi hi!", "raid hype", "👋", "we made it", "vibes!"][i % 5]), 300 + i * 350);
      burst(W / 2, H - 140, 120); return;
    }
    if (["sub", "resub", "subgift", "submysterygift", "giftpaidupgrade", "primepaidupgrade"].includes(kind)) {
      const line = kind === "subgift" ? `gifted a sub to ${tags["msg-param-recipient-display-name"] || "someone"}!` : kind === "submysterygift" ? `gifted ${tags["msg-param-mass-gift-count"] || "some"} subs!` : kind === "resub" ? `resubbed for ${tags["msg-param-cumulative-months"] || "more"} months!` : "just subscribed!";
      crewSay(login, who, tags.color, line + " 🎉", { badges: tags.badges });
      const m = crew.get(login); if (m) { m.hopV = -20; m.spinUntil = now + 2000; m.badge = "⭐"; burst(m.x + 40, H - 120, 80); }
      banner = { text: `⭐ ${who} ${line}`, until: now + 6000 };
    }
  }
  function crewCheer(requester) {
    const m = requester && crew.get(String(requester).toLowerCase());
    if (m) { m.hopV = -16; m.toks = null; m.said = "🎉 my song!"; m.sayUntil = performance.now() + 4000; m.last = performance.now(); }
  }
  // lays words and emotes into at most three lines
  function layout(toks, maxW, es) {
    const lines = []; let cur = { items: [], w: 0 };
    const sp = ctx.measureText(" ").width;
    for (const tk of toks) {
      const w = tk.e ? es + sp : ctx.measureText(tk.t).width + sp;
      if (cur.w + w > maxW && cur.items.length) { lines.push(cur); cur = { items: [], w: 0 }; if (lines.length === 3) break; }
      cur.items.push(tk); cur.w += w;
    }
    if (lines.length < 3 && cur.items.length) lines.push(cur);
    for (const l of lines) l.w = Math.min(l.w, maxW);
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
      const tgt = m.target && now < (m.hugUntil || 0) ? crew.get(m.target) : null;
      if (tgt) { const gap = tgt.x - m.x; if (Math.abs(gap) < size * 0.8) { m.target = null; m.said = "🤗"; m.toks = [{ t: "🤗" }]; m.sayUntil = now + 2500; tgt.said = "❤️"; tgt.toks = [{ t: "❤️" }]; tgt.sayUntil = now + 2500; m.hopV = -10; tgt.hopV = -10; } else m.dir = Math.sign(gap); }
      const pace = tgt ? 2.4 : m.leaving ? 2.2 : m.x < 0 || m.x > W - size ? 1.6 : (dancing ? 0.35 + bass * 0.9 : 0.25) * m.speed;
      m.x += m.dir * pace;
      if (!m.leaving) { if (m.x > 0 && m.x < W - size && Math.random() < 0.003) m.dir *= -1; if (m.x > W - size && m.dir > 0 && m.x > W - size + 2) m.dir = -1; if (m.x < 0 && m.dir < 0 && m.x < -2) m.dir = 1; }
      m.hopV += 0.8; m.hop = Math.min(0, m.hop + m.hopV); if (m.hop === 0) m.hopV = 0;
      const squash = m.hop === 0 && dancing ? 1 - bass * 0.1 : 1, y = ground - size * squash + m.hop;
      ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(m.x + size / 2, ground, size * 0.36, size * 0.06, 0, 0, 7); ctx.fill();
      ctx.save();
      if (now < (m.spinUntil || 0)) { ctx.translate(m.x + size / 2, y + size / 2); ctx.scale(Math.cos(t * 14), 1); ctx.translate(-(m.x + size / 2), -(y + size / 2)); }
      else if (dancing) { ctx.translate(m.x + size / 2, ground); ctx.rotate(Math.sin(t * 7 + m.phase) * 0.07 * (0.4 + bass)); ctx.translate(-(m.x + size / 2), -ground); }
      sprite(SPRITES[m.kind], m.x, y, px, { flip: m.dir < 0, squash, sleep: !song.playing && !m.said, blink: (t + m.phase) % 4 < 0.12, colors: m.cols });
      ctx.restore();
      if (dj && (m.login === dj || m.name.toLowerCase() === dj)) { // headphones on whoever's song this is
        const cx = m.x + size / 2, hy = y + px * 4.5, rr = size * 0.42;
        ctx.lineWidth = px * 1.3; ctx.strokeStyle = "#141018"; ctx.beginPath(); ctx.arc(cx, hy, rr, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        ctx.fillStyle = A; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.roundRect(cx + sx * rr - px * 1.6, hy - px, px * 3.2, px * 4.4, px); ctx.fill(); ctx.stroke(); }
        if (song.playing && dancing && m.hop === 0 && Math.random() < 0.08) m.hopV = -9;
      }
      // name tag
      ctx.font = `800 ${Math.max(11, px * 2.1)}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.fillStyle = m.cols.l;
      const tag = (m.badge ? m.badge + " " : "") + m.name;
      ctx.strokeText(tag, m.x + size / 2, y - px); ctx.fillText(tag, m.x + size / 2, y - px);
      // their message
      if (now < m.sayUntil && m.said) {
        const fs = Math.max(13, px * 2.6), fade = Math.min(1, (m.sayUntil - now) / 400);
        ctx.font = `700 ${fs}px Inter, sans-serif`;
        const es = fs * 1.35, lines = layout(m.toks || tokens(m.said), Math.min(340, W * 0.3), es), bw = Math.max(...lines.map(l => l.w)) + fs * 1.1, bh = lines.length * es * 1.05 + fs * 0.7;
        let bx = m.x + size / 2 - bw / 2; bx = Math.max(4, Math.min(W - bw - 4, bx));
        const by = y - px * 3.2 - bh - 8;
        ctx.globalAlpha = fade;
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "#141018"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, fs * 0.6); ctx.fill(); ctx.stroke();
        ctx.beginPath(); const tx = Math.max(bx + 12, Math.min(bx + bw - 12, m.x + size / 2)); ctx.moveTo(tx - 7, by + bh - 1); ctx.lineTo(tx, by + bh + 9); ctx.lineTo(tx + 7, by + bh - 1); ctx.fill();
        ctx.beginPath(); ctx.moveTo(tx - 7, by + bh); ctx.lineTo(tx, by + bh + 9); ctx.lineTo(tx + 7, by + bh); ctx.stroke();
        ctx.fillStyle = "#141018"; ctx.textAlign = "left";
        lines.forEach((l, i) => { let cx = bx + fs * 0.55; const base = by + fs * 0.35 + es * 1.05 * i; for (const tk of l.items) { if (tk.e) { const im = emote(tk.e); if (im.complete && im.naturalWidth) ctx.drawImage(im, cx, base + (es * 1.05 - es) / 2 + 1, es, es); cx += es + fs * 0.25; } else { ctx.fillText(tk.t, cx, base + es * 0.78); cx += ctx.measureText(tk.t + " ").width; } } });
        ctx.globalAlpha = 1;
      }
    }
  }
  function drawFx(now) {
    for (let i = confetti.length - 1; i >= 0; i--) { const c = confetti[i]; c.vy += 0.25; c.x += c.vx; c.y += c.vy; c.r += c.vr; c.life -= 0.008; if (c.life <= 0 || c.y > H + 20) { confetti.splice(i, 1); continue; } ctx.save(); ctx.globalAlpha = Math.min(1, c.life * 2); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-5, -3, 10, 6); ctx.restore(); }
    if (banner && now < banner.until) {
      const k = Math.min(1, (banner.until - now) / 500);
      ctx.font = `900 ${Math.max(22, H * 0.06)}px Inter, sans-serif`; ctx.textAlign = "center";
      const w = ctx.measureText(banner.text).width + 60, bh = Math.max(44, H * 0.1), bx = W / 2 - w / 2, by = H * 0.18;
      ctx.globalAlpha = Math.max(0, Math.min(1, k));
      const g = ctx.createLinearGradient(bx, 0, bx + w, 0); g.addColorStop(0, A); g.addColorStop(1, B);
      ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(bx, by, w, bh, bh / 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 4; ctx.strokeText(banner.text, W / 2, by + bh * 0.68); ctx.fillText(banner.text, W / 2, by + bh * 0.68);
      ctx.globalAlpha = 1;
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
          const tagsOf = raw => Object.fromEntries((raw || "").split(";").map(kv => { const i = kv.indexOf("="); return [kv.slice(0, i), kv.slice(i + 1)]; }));
          const un = /^@(\S+) :tmi\.twitch\.tv USERNOTICE #\w+/.exec(line);
          if (un) { notice(tagsOf(un[1])); continue; }
          const m = /^(?:@(\S+) )?:(\w+)!\S+ PRIVMSG #\w+ :(.*)$/.exec(line);
          if (!m) continue;
          const tags = tagsOf(m[1]);
          let text = m[3]; if (text.startsWith("\u0001ACTION ")) text = text.slice(8, -1);
          crewSay(m[2].toLowerCase(), (tags["display-name"] || m[2]).replace(/\\s/g, " "), tags.color, text, tags);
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
    const extra = ["!jump", "!dance", "!hug", "!wave"];
    let k = 0; const chat = () => { const [n, c] = folks[k % folks.length]; crewSay(n.toLowerCase(), n, c, k % 4 === 3 ? extra[(k / 4 | 0) % extra.length] : lines[(k * 7) % lines.length], { badges: k % 5 === 0 ? "subscriber/1" : k % 7 === 0 ? "moderator/1" : "" }); k++; };
    chat(); setInterval(chat, 2300);
    setTimeout(() => notice({ "msg-id": "sub", login: "synthia", "display-name": "Synthia", color: "#7c6cff" }), 9000);
    setTimeout(() => notice({ "msg-id": "raid", login: "neonharbor", "display-name": "NeonHarbor", "msg-param-displayName": "NeonHarbor", "msg-param-viewerCount": "8", color: "#22d3ee" }), 18000);
  }

  requestAnimationFrame(frame);

  if (cfg.demo) {
    const songs = [["Midnight Run", "Neon Harbor", cfg.crew ? "pixelpanda" : "jacob"], ["Glass Hearts", "Luma", ""], ["Pixel Rain", "8bit Ghost", cfg.crew ? "Synthia" : "kendall"]]; let i = 0;
    const next = () => { const [title, artist, requester] = songs[i % 3]; onNp({ on: true, playing: true, id: title + i, title, artist, requester }); i++; };
    next(); setInterval(next, 12000);
    setInterval(() => { VizKit.fakeLevels(aim, performance.now() / 1000); vFresh = performance.now(); }, 40);
  } else if (cfg.sfy && window.EventSource) {
    const es = VizKit.live(`/streamify/live?sid=${encodeURIComponent(cfg.sfy)}&viz=1`);
    es.addEventListener("np", ev => { try { onNp(JSON.parse(ev.data)); } catch { /* skip */ } });
    const local = VizKit.localLevels(v => { for (let b = 0; b < BANDS; b++) aim[b] = v[b] / 255; vFresh = performance.now(); realAt = vFresh; vq = []; }, q.get("lp"));
    es.addEventListener("viz", ev => { if (local.fresh()) return; try { realAt = performance.now(); onViz(JSON.parse(ev.data)); } catch { /* skip */ } });
    setInterval(() => { if (song.playing && performance.now() - realAt > 2500) { VizKit.fakeLevels(aim, performance.now() / 1000, 0.8); vFresh = performance.now(); } }, 50);
  } else if (cfg.token && window.EventSource) { // the Discord music bot
    const es = VizKit.live(`/api/overlay/stream?token=${encodeURIComponent(cfg.token)}&viz=1`);
    es.addEventListener("np", ev => { try { onNp(JSON.parse(ev.data)); } catch { /* skip */ } });
    es.addEventListener("viz", ev => { try { realAt = performance.now(); onViz(JSON.parse(ev.data)); } catch { /* skip */ } });
    setInterval(() => { if (song.playing && performance.now() - realAt > 2500) { VizKit.fakeLevels(aim, performance.now() / 1000, 0.8); vFresh = performance.now(); } }, 50);
  }
})();
