/* global VizKit */
// Hype meter: fills up as chat gets louder and the music hits harder. Messages, emotes, bits, subs and raids push it up,
// the bass adds a little on top, and it cools off when things go quiet. Five levels, with a blow-out at the top.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const pick = (k, list, d) => (list.includes(q.get(k)) ? q.get(k) : d);
  const cfg = {
    channel: /^[a-z0-9_]{2,25}$/i.test(q.get("channel") || "") ? q.get("channel").toLowerCase() : "",
    sfy: /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", token: (q.get("token") || "").slice(0, 200),
    demo: q.has("demo") && q.get("demo") !== "0", style: pick("style", ["bar", "ring", "slim"], "bar"),
    pal: pick("pal", Object.keys(VizKit.PALETTES), "synthwave"), top: q.get("pos") === "top", cool: Math.max(1, Math.min(10, Number(q.get("cool")) || 4)),
    hideIdle: q.get("idle") === "hide", feed: q.get("feed") !== "0"
  };
  const NAMES = (q.get("names") || "").split("|").map(s => s.trim().slice(0, 24)).filter(Boolean);
  const LEVELS = NAMES.length === 5 ? NAMES : ["Warming up", "Vibing", "Hyped", "On fire", "Max hype"];
  const P = VizKit.PALETTES[cfg.pal], css = document.documentElement.style, body = document.body;
  css.setProperty("--a", P[0]); css.setProperty("--b", P[1]);
  body.classList.add("s-" + cfg.style); if (cfg.top) body.classList.add("top"); if (cfg.hideIdle) body.classList.add("hide-idle");
  const $ = id => document.getElementById(id);
  const fill = $("fill"), ghost = $("ghost"), lvl = $("lvl"), pct = $("pct"), arc = $("arc"), rl = $("rl"), rn = $("rn"), feed = $("feed"), meter = $("m");
  const cv = $("fx"), ctx = cv.getContext("2d");
  let W = 0, H = 0; const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; }; addEventListener("resize", size); size();

  // ----- the meter itself -----
  let hype = 0, peak = 0, lastAdd = performance.now(), maxUntil = 0, level = -1, bass = 0;
  const recent = new Map(); // who spoke lately: a new voice counts more than the same person spamming
  function add(n, why) {
    hype = Math.min(100, hype + n); lastAdd = performance.now();
    meter.classList.remove("bump"); requestAnimationFrame(() => meter.classList.add("bump"));
    if (why && cfg.feed) { feed.textContent = why; feed.classList.add("in"); clearTimeout(add.t); add.t = setTimeout(() => feed.classList.remove("in"), 2600); }
  }
  function chat(login, text, tags = {}) {
    const now = performance.now(), seen = recent.get(login);
    // a new voice counts for more than the same person again; a busy chat should take a while to max it out
    let n = seen && now - seen < 15000 ? 0.5 : 1.6; recent.set(login, now); if (recent.size > 500) recent.delete(recent.keys().next().value);
    const emotes = String(tags.emotes || "").split("/").filter(Boolean).reduce((s, e) => s + e.split(",").length, 0);
    n += Math.min(1.5, emotes * 0.5);
    if (/(lets\s*go+|pog|hype|🔥|fire|banger|\bw+\b|insane|goated|!{3,})/i.test(text)) n += 1;
    if (Number(tags.bits) > 0) { n += Math.min(30, Number(tags.bits) / 20); add(n, `💎 ${tags["display-name"] || login} cheered ${tags.bits}`); return; }
    add(n);
  }
  function notice(tags) {
    const who = tags["display-name"] || tags.login || "someone", k = tags["msg-id"];
    if (k === "raid") add(40, `⚔️ Raid from ${tags["msg-param-displayName"] || who}!`);
    else if (k === "submysterygift") add(Math.min(60, 8 * (Number(tags["msg-param-mass-gift-count"]) || 1)), `🎁 ${who} gifted ${tags["msg-param-mass-gift-count"] || ""} subs`);
    else if (k === "subgift") add(10);
    else if (k === "sub" || k === "resub") add(15, `⭐ ${who} subscribed`);
  }

  function paint() {
    const now = performance.now(), dt = 1 / 60;
    // the music keeps it warm, quiet lets it cool
    hype = Math.min(100, hype + bass * (hype < 40 ? 1.2 : 0.3) * dt); // the music keeps it warm but can't max it alone
    const quiet = (now - lastAdd) / 1000;
    // cools all the time, faster the higher it is, so only a really busy chat holds it near the top
    hype = Math.max(0, hype - (cfg.cool * (quiet > 1.5 ? 0.7 : 0.25) + hype * 0.01 * cfg.cool) * dt);
    peak = Math.max(hype, peak - 4 * dt);
    const k = hype / 100, L = hype >= 97 ? 4 : Math.max(0, Math.min(3, Math.floor(hype / 25)));
    css.setProperty("--heat", k.toFixed(3));
    fill.style.width = hype.toFixed(1) + "%"; ghost.style.width = peak.toFixed(1) + "%"; pct.textContent = Math.round(hype) + "%";
    arc.style.strokeDashoffset = String(314.16 * (1 - k)); rl.textContent = String(Math.round(hype));
    if (L !== level) { level = L; lvl.textContent = LEVELS[L]; rn.textContent = LEVELS[L]; }
    if (hype >= 99.5 && now > maxUntil) { maxUntil = now + 12000; boom(); }
    body.classList.toggle("max", now < maxUntil - 6000);
    body.classList.toggle("idle", hype < 2 && quiet > 20);
    draw();
    requestAnimationFrame(paint);
  }

  // ----- confetti when it maxes out -----
  const bits = [];
  function boom() {
    const r = meter.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let i = 0; i < 220; i++) bits.push({ x: cx + (Math.random() - 0.5) * r.width, y: cy, vx: (Math.random() - 0.5) * 12, vy: -6 - Math.random() * 12, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: Math.random() < 0.5 ? P[0] : P[1], life: 1 });
    if (cfg.feed) { feed.textContent = "🔥 MAX HYPE 🔥"; feed.classList.add("in"); setTimeout(() => feed.classList.remove("in"), 4000); }
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.vy += 0.28; b.x += b.vx; b.y += b.vy; b.r += b.vr; b.life -= 0.006; if (b.life <= 0 || b.y > H + 20) { bits.splice(i, 1); continue; } ctx.save(); ctx.globalAlpha = Math.min(1, b.life * 2); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c; ctx.fillRect(-6, -3, 12, 6); ctx.restore(); }
  }
  requestAnimationFrame(paint);

  // ----- chat (read-only, signed out) -----
  if (cfg.channel && !cfg.demo && window.WebSocket) {
    let retry = 2000;
    const open = () => {
      const ws = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
      ws.onopen = () => { retry = 2000; ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands"); ws.send("PASS SCHMOOPIIE"); ws.send("NICK justinfan" + (10000 + Math.floor(Math.random() * 80000))); ws.send("JOIN #" + cfg.channel); };
      ws.onmessage = ev => {
        for (const line of String(ev.data).split("\r\n")) {
          if (line.startsWith("PING")) { ws.send("PONG :tmi.twitch.tv"); continue; }
          const tagsOf = raw => Object.fromEntries((raw || "").split(";").map(kv => { const i = kv.indexOf("="); return [kv.slice(0, i), kv.slice(i + 1).replace(/\\s/g, " ")]; }));
          const un = /^@(\S+) :tmi\.twitch\.tv USERNOTICE #\w+/.exec(line);
          if (un) { notice(tagsOf(un[1])); continue; }
          const m = /^(?:@(\S+) )?:(\w+)!\S+ PRIVMSG #\w+ :(.*)$/.exec(line);
          if (m) chat(m[2].toLowerCase(), m[3], tagsOf(m[1]));
        }
      };
      ws.onclose = () => { setTimeout(open, retry); retry = Math.min(60000, retry * 2); };
    };
    open();
  }

  // ----- the music (bass keeps it warm) -----
  const BANDS = 24, cur = new Float32Array(BANDS), aim = new Float32Array(BANDS);
  let playing = false, vAt = 0;
  setInterval(() => { VizKit.smooth(cur, aim, playing && performance.now() - vAt < 1500); bass = playing ? VizKit.energy(cur, 0, 4) : 0; }, 50);
  const onViz = m => { try { const bin = atob(m.d), n = Math.floor(bin.length / BANDS); if (!n) return; const o = (n - 1) * BANDS; for (let b = 0; b < BANDS; b++) aim[b] = bin.charCodeAt(o + b) / 255; vAt = performance.now(); } catch { /* skip */ } };
  if (cfg.demo) {
    playing = true;
    setInterval(() => { VizKit.fakeLevels(aim, performance.now() / 1000); vAt = performance.now(); }, 50);
    const names = ["pixelpanda", "Synthia", "bass_goblin", "NightOwl77", "coffee_cat", "Luma"], words = ["LETS GOOO", "this slaps", "🔥🔥🔥", "W song", "hype", "ok this is a banger", "pog"];
    let wave = 0; const tick = () => { wave++; const burst = Math.sin(wave / 9) > 0.2 ? 3 : 1; for (let i = 0; i < burst; i++) chat(names[(wave + i) % names.length].toLowerCase(), words[(wave * 3 + i) % words.length]); setTimeout(tick, 350 + Math.random() * 500); };
    tick();
    setTimeout(() => notice({ "msg-id": "sub", "display-name": "Synthia" }), 6000);
    setTimeout(() => notice({ "msg-id": "raid", "msg-param-displayName": "NeonHarbor" }), 14000);
  } else if ((cfg.sfy || cfg.token) && window.EventSource) {
    const es = new EventSource(cfg.sfy ? `/streamify/live?sid=${encodeURIComponent(cfg.sfy)}&viz=1` : `/api/overlay/stream?token=${encodeURIComponent(cfg.token)}&viz=1`);
    es.addEventListener("np", ev => { try { const n = JSON.parse(ev.data); playing = Boolean(n.on && n.playing && !n.paused); } catch { /* skip */ } });
    es.addEventListener("viz", ev => { try { onViz(JSON.parse(ev.data)); } catch { /* skip */ } });
    if (cfg.sfy) VizKit.localLevels(v => { for (let b = 0; b < BANDS; b++) aim[b] = v[b] / 255; vAt = performance.now(); }, q.get("lp"));
  }
})();
