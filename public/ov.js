// A goal bar, server stats or a timer for OBS. The look comes from the overlay's saved settings (or, in the studio preview, from the address).
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const root = document.getElementById("ov");
  const FONTS = { Inter: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif", System: "system-ui, -apple-system, 'Segoe UI', sans-serif", Georgia: "Georgia, 'Times New Roman', serif", Mono: "ui-monospace, Menlo, Consolas, monospace" };
  const demo = q.get("demo") === "1";
  let bossLast = null; // the boss health from the last refresh, so a drop can animate
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const n = v => Number(v ?? 0).toLocaleString("en-US");
  const hexOk = v => /^#[0-9a-f]{6}$/i.test(v) ? v : null;

  // ---- other streaming apps: Streamlabs Desktop, XSplit, vMix, Meld, PRISM and older OBS ship older browsers. ----
  // Where the browser can't do color-mix(), each mix in the stylesheet is swapped for a variable that look() works out.
  const MIXES = new Map();
  const NATIVE_MIX = !!(window.CSS && CSS.supports && CSS.supports("color", "color-mix(in srgb, red 50%, blue)"));
  if (!NATIVE_MIX) {
    const re = /color-mix\(\s*in srgb\s*,\s*var\(--([a-z0-9]+)\)\s*(var\(--bgop\)|[\d.]+%)?\s*,\s*(transparent|#[0-9a-f]{3,6}|var\(--[a-z0-9]+\))\s*([\d.]+%)?\s*\)/gi;
    const swap = css => css.replace(re, (m, a, p, b, p2) => { const key = "--mx-" + [a, p || "50%", b, p2 || ""].join("-").replace(/[^a-z0-9-]/gi, ""); MIXES.set(key, [a, p || "50%", b, p2 || ""]); return "var(" + key + ")"; });
    const walk = rules => { for (const r of rules) { if (r.cssRules) walk(r.cssRules); if (r.style && /color-mix/.test(r.style.cssText)) r.style.cssText = swap(r.style.cssText); } };
    for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch { /* another site's sheet */ } }
  }
  const rgbOf = hx => { const v = String(hx || "").trim().replace("#", ""); const f = v.length === 3 ? v.split("").map(c => c + c).join("") : v; const n = parseInt(f, 16); return Number.isFinite(n) && f.length === 6 ? [n >> 16, (n >> 8) & 255, n & 255] : null; };
  function mixVars(target, colors, bgop) {
    for (const [key, [a, p, b, p2]] of MIXES) {
      const A = rgbOf(colors[a]); if (!A) continue;
      const wa = p === "var(--bgop)" ? bgop / 100 : parseFloat(p) / 100;
      if (b === "transparent") { target.style.setProperty(key, `rgba(${A[0]},${A[1]},${A[2]},${Math.max(0, Math.min(1, wa)).toFixed(3)})`); continue; }
      const B = rgbOf(b.startsWith("var(") ? colors[b.slice(6, -1)] : b); if (!B) continue;
      let wb = p2 ? parseFloat(p2) / 100 : 1 - wa; const tot = wa + wb || 1; const ka = wa / tot, kb = wb / tot;
      target.style.setProperty(key, `rgb(${Math.round(A[0] * ka + B[0] * kb)},${Math.round(A[1] * ka + B[1] * kb)},${Math.round(A[2] * ka + B[2] * kb)})`);
    }
  }
  let state = null, offset = 0, poll = 0, lastCount = null; // poll: the pending refresh timer
  const ago = at => { const m = Math.max(0, Math.round((Date.now() + offset - at) / 60000)); return m < 1 ? "now" : m < 60 ? m + "m ago" : Math.round(m / 60) + "h ago"; };
  const SOC = { twitch: ["T", "#9146ff"], youtube: ["▶", "#ff0033"], x: ["𝕏", "#111111"], tiktok: ["♪", "#111111"], instagram: ["◎", "linear-gradient(45deg,#f58529,#dd2a7b,#8134af)"], discord: ["D", "#5865f2"], kick: ["K", "#53fc18"], bluesky: ["🦋", "#1185fe"], website: ["🌐", "#334155"] };

  // ---- Twitch chat: read anonymously straight from Twitch, so nothing about the chat passes through our server ----
  let chatSock = null, chatDemo = 0;
  function startChat(c, list) {
    if (chatSock) { chatSock.onclose = null; try { chatSock.close(); } catch { /* already closed */ } chatSock = null; }
    clearInterval(chatDemo);
    const bots = new Set(String(c.hideBots || "").toLowerCase().split(/[\s,]+/).filter(Boolean));
    const limit = Math.max(3, Math.min(30, c.limit || 12));
    const add = (m) => {
      if (c.hideCommands !== false && m.text.startsWith("!")) return;
      if (bots.has(m.login)) return;
      const line = el("div", "cl"); line.dataset.id = m.id || ""; line.dataset.user = m.login;
      if (c.showBadges !== false) for (const b of m.badges) { const g = { broadcaster: "🎥", moderator: "⚔️", vip: "💎", subscriber: "★", founder: "★", partner: "✔" }[b]; if (g) line.append(el("span", "cb cb-" + b, g)); }
      const name = el("span", "cn", m.name); if (c.nameColors !== false && /^#[0-9a-f]{6}$/i.test(m.color || "")) name.style.color = m.color; line.append(name);
      const msg = el("span", "cm" + (m.action ? " act" : "")); if (m.action && c.nameColors !== false && m.color) msg.style.color = m.color;
      const chars = Array.from(m.text); let at = 0;
      const ranges = c.showEmotes === false ? [] : m.emotes.sort((a, b) => a[1] - b[1]);
      for (const [id, s0, e0] of ranges) { if (s0 < at) continue; if (s0 > at) msg.append(document.createTextNode(chars.slice(at, s0).join(""))); const im = el("img", "ce"); im.alt = chars.slice(s0, e0 + 1).join(""); im.src = "https://static-cdn.jtvnw.net/emoticons/v2/" + encodeURIComponent(id) + "/default/dark/2.0"; msg.append(im); at = e0 + 1; }
      if (at < chars.length) msg.append(document.createTextNode(chars.slice(at).join("")));
      line.append(msg); list.append(line);
      requestAnimationFrame(() => line.classList.add("in"));
      while (list.children.length > limit) list.firstElementChild.remove();
      if (c.fade > 0) setTimeout(() => { line.classList.add("out"); setTimeout(() => line.remove(), 500); }, c.fade * 1000);
    };
    if (demo) {
      const fake = [["Alex", "#ff7a59", "this song is so good"], ["Sam", "#4da3ff", "hype! let's go"], ["Riley", "#2fb36b", "first time here, love the overlay"], ["Jordan", "#b197fc", "gg that was close"]];
      let k = 0; const tick = () => { const [nm, col, tx] = fake[k++ % fake.length]; add({ name: nm, login: nm.toLowerCase(), color: col, text: tx, badges: k % 3 === 0 ? ["subscriber"] : [], emotes: [] }); };
      tick(); chatDemo = setInterval(tick, 1800); return;
    }
    if (!c.channel) { list.append(el("div", "nums", "Set your Twitch channel in the studio")); return; }
    const connect = () => {
      const ws = new WebSocket("wss://irc-ws.chat.twitch.tv:443"); chatSock = ws;
      ws.onopen = () => { ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands"); ws.send("PASS SCHMOOPIIE"); ws.send("NICK justinfan" + (10000 + Math.floor(Math.random() * 80000))); ws.send("JOIN #" + c.channel); };
      ws.onmessage = ev => {
        for (const raw of String(ev.data).split("\r\n")) {
          if (!raw) continue;
          if (raw.startsWith("PING")) { ws.send("PONG :tmi.twitch.tv"); continue; }
          let line = raw, tags = {};
          if (line[0] === "@") { const sp = line.indexOf(" "); line.slice(1, sp).split(";").forEach(kv => { const i = kv.indexOf("="); tags[kv.slice(0, i)] = kv.slice(i + 1); }); line = line.slice(sp + 1); }
          const m = /^:([^!]+)![^ ]+ (PRIVMSG|CLEARMSG|CLEARCHAT) #[^ ]+(?: :(.*))?$/.exec(line) || /^:tmi\.twitch\.tv (CLEARCHAT|CLEARMSG) #[^ ]+(?: :(.*))?$/.exec(line);
          if (!m) continue;
          const cmd = m.length === 4 ? m[2] : m[1];
          if (cmd === "CLEARCHAT") { const who = (m.length === 4 ? m[3] : m[2]) || ""; [...list.children].forEach(x => { if (!who || x.dataset.user === who.toLowerCase()) x.remove(); }); continue; }
          if (cmd === "CLEARMSG") { const id = tags["target-msg-id"]; [...list.children].forEach(x => { if (x.dataset.id === id) x.remove(); }); continue; }
          let text = m[3] || "", action = false;
          if (text.startsWith("\u0001ACTION ") && text.endsWith("\u0001")) { text = text.slice(8, -1); action = true; }
          const emotes = []; (tags.emotes || "").split("/").filter(Boolean).forEach(part => { const [id, spots] = part.split(":"); (spots || "").split(",").forEach(r => { const [a, b] = r.split("-").map(Number); if (Number.isFinite(a) && Number.isFinite(b)) emotes.push([id, a, b]); }); });
          add({ id: tags.id, name: (tags["display-name"] || m[1]).replace(/\\s/g, " "), login: m[1].toLowerCase(), color: tags.color, text, action, badges: (tags.badges || "").split(",").map(b => b.split("/")[0]).filter(Boolean), emotes });
        }
      };
      ws.onclose = () => { if (chatSock === ws) setTimeout(connect, 5000); };
    };
    connect();
  }

  function look(c, target = root) {
    const s = target.style;
    s.setProperty("--accent", hexOk(c.accent) || "#5865f2"); s.setProperty("--text", hexOk(c.text) || "#ffffff"); s.setProperty("--muted", hexOk(c.muted) || "#94a3b8");
    s.setProperty("--bg", hexOk(c.bg) || "#0b0e14"); s.setProperty("--border", hexOk(c.border) || "#1e2638");
    s.setProperty("--bgop", Math.max(0, Math.min(100, Number(c.bgOpacity ?? 85))) + "%"); s.setProperty("--font", FONTS[c.font] || FONTS.Inter);
    s.setProperty("--radius", Math.max(0, Math.min(40, Number(c.radius ?? 16))) + "px"); s.setProperty("--pad", Math.max(4, Math.min(48, Number(c.padding ?? 20))) + "px");
    s.setProperty("--scale", String(Math.max(0.5, Math.min(3, Number(c.scale ?? 1)))));
    if (MIXES.size) mixVars(target, { accent: hexOk(c.accent) || "#5865f2", text: hexOk(c.text) || "#ffffff", muted: hexOk(c.muted) || "#94a3b8", bg: hexOk(c.bg) || "#0b0e14", border: hexOk(c.border) || "#1e2638" }, Math.max(0, Math.min(100, Number(c.bgOpacity ?? 85))));
    if (target !== root) { [...target.classList].filter(x => x.startsWith("t-")).forEach(x => target.classList.remove(x)); if (/^[a-z]+$/.test(c.theme || "") && c.theme !== "classic") target.classList.add("t-" + c.theme); }
  }

  const two = v => String(v).padStart(2, "0");
  function clock(ms) {
    const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return (d ? d + "d " : "") + two(h) + ":" + two(m) + ":" + two(s % 60);
  }

  // Little synthesized sounds for alerts and celebrations, so there are no audio files to host. OBS plays browser-source audio.
  let actx = null;
  const SOUNDS = { chime: [[880, 0, .18], [1318, .14, .35]], pop: [[420, 0, .09], [640, .05, .12]], coin: [[988, 0, .08], [1319, .08, .3]], fanfare: [[523, 0, .14], [659, .14, .14], [784, .28, .14], [1047, .42, .5]] };
  function blip(name, volume) {
    const notes = SOUNDS[name]; if (!notes || !(volume > 0)) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume();
      const t0 = actx.currentTime, gain = Math.min(1, volume / 100) * 0.25;
      for (const [f, at, len] of notes) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = name === "coin" ? "square" : "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(gain, t0 + at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
        o.connect(g).connect(actx.destination); o.start(t0 + at); o.stop(t0 + at + len + 0.05);
      }
    } catch { /* no audio in this browser; the visuals still work */ }
  }
  let celebrated = false;
  function confetti(card) {
    if (celebrated || !card.animate) return; celebrated = true;
    const r = card.getBoundingClientRect(), colors = ["#f472b6", "#fbbf24", "#34d399", "#60a5fa", "#a78bfa", "#fb7185"];
    for (let i = 0; i < 46; i++) {
      const p = el("i", "confetti"); p.style.setProperty("--c", colors[i % colors.length]);
      p.style.left = r.left + r.width * (0.1 + Math.random() * 0.8) + "px"; p.style.top = r.top + r.height * 0.3 + "px";
      document.body.append(p);
      const dx = (Math.random() - 0.5) * 360, up = 80 + Math.random() * 140, fall = 160 + Math.random() * 200, rot = (Math.random() - 0.5) * 900;
      p.animate([{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: `translate(${dx * 0.6}px,${-up}px) rotate(${rot * 0.5}deg)`, opacity: 1, offset: 0.35 }, { transform: `translate(${dx}px,${fall}px) rotate(${rot}deg)`, opacity: 0 }], { duration: 1700 + Math.random() * 900, easing: "cubic-bezier(.2,.7,.4,1)", delay: Math.random() * 250 }).onfinish = () => p.remove();
    }
  }

  // ---- one anonymous Twitch chat connection shared by the chat-driven overlays (emote wall, hype meter, chat vote) ----
  let liveSock = null, liveDemo = 0;
  function liveChat(channel, onMsg) {
    if (liveSock) { liveSock.onclose = null; try { liveSock.close(); } catch { /* closed */ } liveSock = null; }
    clearInterval(liveDemo);
    if (demo) {
      const words = ["1", "2", "PogChamp", "!like", "3", "Kappa", "+1", "gg", "LUL LUL", "<3", "!dislike", "🔥"], ems = [["25", "Kappa"], ["305954156", "PogChamp"], ["425618", "LUL"], ["9", "<3"]];
      let k = 0; liveDemo = setInterval(() => { k++; const e = ems[k % ems.length]; onMsg({ login: "viewer" + (k % 9), name: ["Alex", "Sam", "Riley", "Jordan", "Casey", "Morgan", "Taylor", "Drew", "Kai"][k % 9], text: k % 4 === 0 ? "!join" : k % 7 === 0 ? ["!confetti", "!hearts", "!hype"][k % 3] : words[k % words.length], badges: ["subscriber"], emotes: k % 2 ? [[e[0], 0, e[1].length - 1]] : [] }); }, 380);
      return;
    }
    if (!channel) return;
    const connect = () => {
      const ws = new WebSocket("wss://irc-ws.chat.twitch.tv:443"); liveSock = ws;
      ws.onopen = () => { ws.send("CAP REQ :twitch.tv/tags"); ws.send("PASS SCHMOOPIIE"); ws.send("NICK justinfan" + (10000 + Math.floor(Math.random() * 80000))); ws.send("JOIN #" + channel); };
      ws.onmessage = ev => {
        for (const raw of String(ev.data).split("\r\n")) {
          if (!raw) continue;
          if (raw.startsWith("PING")) { ws.send("PONG :tmi.twitch.tv"); continue; }
          let line = raw, tags = {};
          if (line[0] === "@") { const sp = line.indexOf(" "); line.slice(1, sp).split(";").forEach(kv => { const i = kv.indexOf("="); tags[kv.slice(0, i)] = kv.slice(i + 1); }); line = line.slice(sp + 1); }
          const m = /^:([^!]+)![^ ]+ PRIVMSG #[^ ]+ :(.*)$/.exec(line); if (!m) continue;
          const emotes = []; (tags.emotes || "").split("/").filter(Boolean).forEach(part => { const [id, spots] = part.split(":"); (spots || "").split(",").forEach(r => { const [a, b] = r.split("-").map(Number); if (Number.isFinite(a)) emotes.push([id, a, b]); }); });
          onMsg({ login: m[1].toLowerCase(), name: (tags["display-name"] || m[1]).replace(/\\s/g, " "), text: m[2], emotes, badges: (tags.badges || "").split(",").map(b => b.split("/")[0]).filter(Boolean) });
        }
      };
      ws.onclose = () => { if (liveSock === ws) setTimeout(connect, 5000); };
    };
    connect();
  }
  const emoteUrl = id => "https://static-cdn.jtvnw.net/emoticons/v2/" + encodeURIComponent(id) + "/default/dark/3.0";
  const EMOJI = /\p{Extended_Pictographic}/u;

  /** Emotes from chat fly across the whole screen. */
  function emoteWall(c) {
    const wall = el("div", "ewall"), size = Math.max(24, Math.min(112, c.size || 56)), max = Math.max(10, Math.min(80, c.max || 40)), dur = Math.max(2, Math.min(12, c.duration || 5));
    const fly = (src, glyph) => {
      if (wall.children.length >= max) return;
      const e = src ? el("img", "em") : el("span", "em em-g", glyph); if (src) { e.src = src; e.alt = ""; }
      e.style.width = e.style.height = size + "px"; if (!src) e.style.fontSize = size * 0.85 + "px";
      const W = innerWidth, H = innerHeight, x = Math.random() * (W - size), style = c.style || "rain";
      wall.append(e);
      const frames = style === "rise" ? [{ transform: `translate(${x}px, ${H + size}px)` }, { transform: `translate(${x + (Math.random() - 0.5) * 200}px, ${-size * 2}px)` }]
        : style === "bounce" ? (() => { const y0 = Math.random() * H * 0.4; return [{ transform: `translate(${-size}px, ${y0}px)` }, { transform: `translate(${W * 0.33}px, ${H - size}px)`, offset: 0.33 }, { transform: `translate(${W * 0.66}px, ${H * 0.35}px)`, offset: 0.62 }, { transform: `translate(${W + size}px, ${H - size}px)` }]; })()
        : [{ transform: `translate(${x}px, ${-size * 2}px) rotate(0deg)` }, { transform: `translate(${x + (Math.random() - 0.5) * 160}px, ${H + size}px) rotate(${(Math.random() - 0.5) * 540}deg)` }];
      const a = e.animate(frames, { duration: dur * 1000 * (0.8 + Math.random() * 0.4), easing: style === "rain" ? "cubic-bezier(.4,0,.8,.6)" : "ease-in-out" });
      a.onfinish = () => e.remove();
    };
    liveChat(c.channel, m => {
      let n = 0;
      for (const [id] of m.emotes) { if (n++ >= 5) break; fly(emoteUrl(id)); }
      if (c.emoji !== false) for (const ch of Array.from(m.text)) { if (n >= 5) break; if (EMOJI.test(ch)) { fly(null, ch); n++; } }
    });
    if (!demo && !c.channel) wall.append(el("div", "card ewall-tip", "Set your Twitch channel in the studio"));
    return wall;
  }

  /** A bar that fills up as chat gets busier. */
  function hypeMeter(c, card, timers) {
    card.classList.add("hype");
    const win = Math.max(30, Math.min(300, c.window || 60)) * 1000, goal = Math.max(5, c.goal || 60), hits = [];
    const head = el("div", "bartop"), lvl = el("span", "val"), label = el("div", "label", c.label || "Hype meter"); head.append(label, lvl);
    const track = el("div", "track"), fill = el("div", "fill"); track.append(fill);
    const rate = el("div", "nums"); card.append(head, track); if (c.showRate !== false) card.append(rate);
    let wasFull = false;
    const paint = () => {
      const now = Date.now(); while (hits.length && now - hits[0][0] > win) hits.shift();
      const score = hits.reduce((t, h) => t + h[1], 0), perMin = score * 60000 / win, pct = Math.min(100, Math.round(perMin / goal * 100)), level = Math.min(5, Math.floor(pct / 20) + (pct >= 100 ? 0 : 0));
      fill.style.width = pct + "%"; card.dataset.level = String(level);
      lvl.textContent = pct >= 100 ? "MAX HYPE 🔥" : "Level " + Math.max(1, Math.ceil(pct / 20 || 1));
      rate.textContent = Math.round(perMin) + " messages a minute";
      if (pct >= 100 && !wasFull && c.celebrate !== false) { celebrated = false; confetti(card); blip("fanfare", 50); }
      wasFull = pct >= 100;
    };
    liveChat(c.channel, m => { hits.push([Date.now(), 1 + Math.min(4, m.emotes.length) * 0.5]); });
    paint(); timers.push(setInterval(paint, 500));
    if (!demo && !c.channel) rate.textContent = "Set your Twitch channel in the studio";
  }

  /** Viewers vote by typing an option's number in chat. One vote each; changing your mind moves your vote. */
  function chatVote(c, card, timers) {
    card.classList.add("cvote");
    const opts = (c.options || []).filter(Boolean).slice(0, 6), votes = new Map(), open = c.open !== false;
    card.append(el("div", "label", c.question || "Vote in chat!"));
    const rows = el("div", "rows"), foot = el("div", "nums"); card.append(rows, foot);
    if (opts.length < 2) { rows.append(el("div", "nums", "Add at least two options in the studio")); return; }
    const bars = opts.map((o, i) => { const b = el("div", "bar"), top = el("div", "bartop"), who = el("span", "who", (i + 1) + ". " + o), val = el("span", "val"), tr = el("div", "track"), f = el("div", "fill"); top.append(who, val); tr.append(f); b.append(top, tr); rows.append(b); return { b, val, f }; });
    const paint = () => {
      const counts = opts.map(() => 0); for (const v of votes.values()) counts[v]++;
      const total = counts.reduce((a, b) => a + b, 0), best = Math.max(...counts);
      bars.forEach((x, i) => { const pct = total ? Math.round(counts[i] / total * 100) : 0; x.f.style.width = pct + "%"; x.val.textContent = (c.showPercent !== false ? pct + "% · " : "") + counts[i]; x.b.classList.toggle("win", !open && total > 0 && counts[i] === best); });
      foot.textContent = open ? `Type ${opts.map((_, i) => i + 1).join(", ").replace(/, (\d)$/, " or $1")} in chat · ${total} vote${total === 1 ? "" : "s"}` : `Voting closed · ${total} vote${total === 1 ? "" : "s"}`;
    };
    if (open) liveChat(c.channel, m => {
      const t = m.text.trim().toLowerCase(), num = /^#?([1-6])\b/.exec(t), byName = opts.findIndex(o => o.toLowerCase() === t);
      const i = num ? Number(num[1]) - 1 : byName; if (i < 0 || i >= opts.length) return;
      votes.set(m.login, i); paint();
    });
    paint(); timers.push(setInterval(paint, 2000));
  }

  // ---- full-screen stream screens: starting soon, be right back, ending ----
  function streamScreen(c, d, timers) {
    const scr = el("div", "screen bg-" + (c.bg || "aurora")); look(c, scr);
    const cv = el("canvas", "scr-bg"); scr.append(cv);
    const box = el("div", "scr-box"), preset = c.preset || "starting";
    const word = { starting: "Starting soon", brb: "Be right back", ending: "Thanks for watching" }[preset];
    box.append(el("div", "scr-kicker", c.kicker || { starting: "Stream", brb: "Hang tight", ending: "That's a wrap" }[preset]), el("div", "scr-title", c.title || word));
    if (c.subtitle) box.append(el("div", "scr-sub", c.subtitle));
    const clockEl = el("div", "scr-clock"); box.append(clockEl);
    if (c.showSong !== false && d.song && d.song.title) { const s = el("div", "scr-song"); s.append(el("span", "eqs", "♪"), el("span", "", d.song.title + (d.song.artist ? " · " + d.song.artist : ""))); box.append(s); }
    if (c.footer) box.append(el("div", "scr-foot", c.footer));
    scr.append(box);
    const tick = () => { if (!c.at) { clockEl.hidden = true; return; } const left = c.at - (Date.now() + offset); clockEl.hidden = false; clockEl.textContent = left > 0 ? clock(left).replace(/^00:/, "") : (c.endText || (preset === "brb" ? "Back any second" : preset === "ending" ? "Bye!" : "Any second now")); };
    tick(); timers.push(setInterval(tick, 500));
    // a slow animated background so the screen never looks frozen
    const ctx2 = cv.getContext("2d"), dots = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.5, s: 0.2 + Math.random() * 0.8 }));
    const acc = hexOk(c.accent) || "#5865f2";
    let t0 = performance.now(), running = true;
    const paint = now => {
      if (!running || !scr.isConnected) return;
      const W = cv.width = innerWidth, H = cv.height = innerHeight, t = (now - t0) / 1000, style = c.bg || "aurora";
      ctx2.clearRect(0, 0, W, H);
      if (style === "aurora") { for (let i = 0; i < 3; i++) { const g = ctx2.createRadialGradient(W * (0.3 + 0.4 * Math.sin(t * 0.07 + i * 2)), H * (0.4 + 0.3 * Math.cos(t * 0.05 + i)), 0, W / 2, H / 2, Math.max(W, H) * 0.7); g.addColorStop(0, i === 1 ? (hexOk(c.accent2) || "#7c6cff") + "55" : acc.trim() + "55"); g.addColorStop(1, "transparent"); ctx2.fillStyle = g; ctx2.fillRect(0, 0, W, H); } }
      if (style === "stars" || style === "aurora") for (const p of dots) { const y = ((p.y + t * 0.004 * p.s) % 1) * H; ctx2.fillStyle = `rgba(255,255,255,${0.25 + 0.5 * Math.abs(Math.sin(t * p.s + p.x * 9))})`; ctx2.beginPath(); ctx2.arc(p.x * W, y, p.r, 0, 7); ctx2.fill(); }
      if (style === "waves") for (let k = 0; k < 4; k++) { ctx2.beginPath(); for (let x = 0; x <= W; x += 12) ctx2.lineTo(x, H * (0.62 + k * 0.08) + Math.sin(x / 180 + t * (0.5 + k * 0.2)) * 26); ctx2.lineTo(W, H); ctx2.lineTo(0, H); ctx2.fillStyle = acc.trim() + ["22", "33", "44", "66"][k]; ctx2.fill(); }
      if (style === "grid") { ctx2.strokeStyle = acc.trim() + "44"; ctx2.lineWidth = 1; const off = (t * 30) % 60; for (let x = -60; x < W + 60; x += 60) { ctx2.beginPath(); ctx2.moveTo(x + off, 0); ctx2.lineTo(x + off, H); ctx2.stroke(); } for (let y = -60; y < H + 60; y += 60) { ctx2.beginPath(); ctx2.moveTo(0, y + off); ctx2.lineTo(W, y + off); ctx2.stroke(); } }
      requestAnimationFrame(paint);
    };
    requestAnimationFrame(paint);
    timers.push(setInterval(() => { if (!scr.isConnected) running = false; }, 2000));
    return scr;
  }

  // ---- giveaway wheel: chat joins with a keyword (or you list the options), you spin it from the studio ----
  const wheelState = { entrants: [], reset: 0 };
  function wheel(c, card, timers) {
    card.classList.add("wheel");
    if (wheelState.reset !== (c.resetAt || 0)) { wheelState.entrants = []; wheelState.reset = c.resetAt || 0; }
    const list = () => c.mode === "list" ? (c.options || []).filter(Boolean) : wheelState.entrants;
    const title = el("div", "label", c.title || (c.mode === "list" ? "Spin the wheel" : `Type ${c.keyword || "!join"} to enter`));
    const cv = el("canvas", "wcv"); cv.width = cv.height = 520;
    const count = el("div", "nums"), win = el("div", "wwin"); win.hidden = true;
    card.append(title, cv, count, win);
    const colors = ["#4dabf7", "#f06595", "#51cf66", "#fcc419", "#845ef7", "#ff922b", "#20c997", "#e64980"];
    let angle = 0;
    const drawWheel = () => {
      const x = cv.getContext("2d"), L = list(), n = Math.max(1, L.length), R = 250;
      x.clearRect(0, 0, 520, 520); x.save(); x.translate(260, 260); x.rotate(angle);
      for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R, a0, a1); x.closePath(); x.fillStyle = L.length ? colors[i % colors.length] : "#334155"; x.fill(); x.strokeStyle = "rgba(255,255,255,.6)"; x.lineWidth = 2; x.stroke();
        if (L.length && n <= 40) { x.save(); x.rotate((a0 + a1) / 2); x.fillStyle = "#fff"; x.font = `700 ${n > 20 ? 13 : n > 10 ? 17 : 22}px system-ui`; x.textAlign = "right"; x.textBaseline = "middle"; x.fillText(String(L[i]).slice(0, 18), R - 14, 0); x.restore(); } }
      x.restore();
      x.beginPath(); x.arc(260, 260, 26, 0, 7); x.fillStyle = "#fff"; x.fill();
      x.beginPath(); x.moveTo(500, 260); x.lineTo(530, 244); x.lineTo(530, 276); x.closePath(); x.fillStyle = "#fff"; x.fill();
      count.textContent = c.mode === "list" ? `${L.length} options` : `${L.length} entered`;
    };
    drawWheel();
    if (c.mode !== "list") liveChat(c.channel, m => { const kw = (c.keyword || "!join").toLowerCase(); if (m.text.trim().toLowerCase().split(/\s+/)[0] !== kw) return; if (!wheelState.entrants.includes(m.login) && wheelState.entrants.length < 500) { wheelState.entrants.push(m.login); drawWheel(); } });
    // spin when the studio says so (only if that was in the last 20 seconds, so a reload doesn't spin again)
    const L = list();
    if (c.spinAt && Date.now() + offset - c.spinAt < 20000 && L.length) {
      const n = L.length, pick = Math.abs(Number(c.seed) || 0) % n, target = -((pick + 0.5) / n) * Math.PI * 2 + Math.PI * 2 * (6 + (Number(c.seed) % 3));
      const start = performance.now(), dur = 6500, a0 = angle;
      blip("pop", 40);
      const spin = now => { const k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 4); angle = a0 + (target - a0) * e; drawWheel(); if (k < 1) requestAnimationFrame(spin); else { win.hidden = false; win.textContent = "🎉 " + L[pick]; blip("fanfare", 60); celebrated = false; confetti(card); if (c.mode !== "list" && c.removeWinner) wheelState.entrants = wheelState.entrants.filter(x => x !== L[pick]); } };
      requestAnimationFrame(spin);
    }
    void timers;
  }

  // ---- chat welcome: a pop-up the first time each person chats (per day) ----
  function chatWelcome(c, root2) {
    const wrap = el("div", "alertwrap " + (c.position === "bottom" ? "bottom" : "top")); root2.append(wrap);
    const day = new Date().toISOString().slice(0, 10), key = "svcwel:" + (c.channel || "demo") + ":" + day;
    const sample = demo || !c.channel; // a preview greets its sample chatters every time
    let seen; try { seen = new Set(sample ? [] : JSON.parse(localStorage.getItem(key) || "[]")); } catch { seen = new Set(); }
    const bots = new Set(String(c.hideBots || "").toLowerCase().split(/[\s,]+/).filter(Boolean)), q2 = [];
    let busy2 = false;
    const pumpW = () => {
      if (busy2 || !q2.length) return; busy2 = true;
      const name = q2.shift(), card = el("div", "card alertcard" + (c.showBorder ? " bordered" : "") + (c.shadow ? " shadow" : "")); look(c, card);
      const body = el("div", "abody"); body.append(el("div", "label", String(c.text || "Welcome {name}!").replace(/\{name\}/g, name)));
      card.append(el("div", "aicon", "👋"), body); wrap.replaceChildren(card); blip(c.sound, Number(c.volume ?? 50));
      requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add("in")));
      const hold = Math.max(2, c.hold || 4) * 1000;
      setTimeout(() => card.classList.remove("in"), hold); setTimeout(() => { wrap.replaceChildren(); busy2 = false; pumpW(); }, hold + 600);
    };
    liveChat(c.channel, m => {
      if (seen.has(m.login) || bots.has(m.login)) return;
      seen.add(m.login); if (!sample) try { localStorage.setItem(key, JSON.stringify([...seen].slice(-3000))); } catch { /* fine */ }
      if (q2.length < 6) q2.push(m.name || m.login); pumpW();
    });
  }

  // ---- top chatters this session ----
  const chatCounts = new Map();
  function topChatters(c, card, timers) {
    const head = el("div", "head"); head.append(el("div", "label", c.label || "Top chatters")); card.append(head);
    const rows = el("div", "rows"); card.append(rows);
    const bots = new Set(String(c.hideBots || "").toLowerCase().split(/[\s,]+/).filter(Boolean)), medal = ["🥇", "🥈", "🥉"];
    const paint = () => { const top = [...chatCounts].sort((a, b) => b[1].n - a[1].n).slice(0, Math.max(3, Math.min(10, c.limit || 5))); rows.replaceChildren(...top.map(([, v], i) => { const r = el("div", "row"); r.append(el("span", "who", (medal[i] || (i + 1) + ".") + " " + v.name), el("span", "val", n(v.n) + " msgs")); return r; })); if (!top.length) rows.append(el("div", "nums", c.channel || demo ? "Waiting for chat…" : "Set your Twitch channel in the studio")); };
    liveChat(c.channel, m => { if (bots.has(m.login) || (c.hideCommands !== false && m.text.startsWith("!"))) return; const v = chatCounts.get(m.login) || { name: m.name || m.login, n: 0 }; v.n++; chatCounts.set(m.login, v); });
    paint(); timers.push(setInterval(paint, 2000));
  }

  // ---- Twitch alerts: subs, resubs, gift subs, raids and cheers, one pop-up at a time ----
  const TWICON = { sub: "⭐", resub: "🌟", gift: "🎁", raid: "🚀", bits: "💎" };
  let twBusy = false; const twQueue = [];
  function twPump(c) {
    if (twBusy || !twQueue.length) return;
    twBusy = true;
    const e = twQueue.shift();
    const tmpl = { sub: c.subText, resub: c.resubText, gift: c.giftText, raid: c.raidText, bits: c.bitsText }[e.type] || "{name}";
    const card = el("div", "card alertcard twalert t-" + e.type + (c.showBorder ? " bordered" : "") + (c.shadow ? " shadow" : "")); look(c, card);
    const body = el("div", "abody");
    body.append(el("div", "label", String(tmpl).replace(/\{name\}/g, e.name || "Someone").replace(/\{amount\}/g, n(e.amount || 1)).replace(/\{months\}/g, String(e.months || 1)).replace(/\{recipient\}/g, e.recipient || "")));
    if (e.type === "gift" && e.single && e.recipient) body.append(el("div", "nums", "to " + e.recipient));
    if (c.showMessage !== false && e.message) body.append(el("div", "amsg", "“" + e.message + "”"));
    card.append(el("div", "aicon", TWICON[e.type] || "✨"), body);
    const wrap = el("div", "alertwrap " + (c.position || "top")); wrap.append(card);
    root.replaceChildren(wrap);
    blip(c.sound, Number(c.volume ?? 60));
    requestAnimationFrame(() => requestAnimationFrame(() => { card.classList.add("in"); if (c.confetti !== false && (e.type === "gift" || e.type === "raid" || (e.type === "bits" && e.amount >= 500) || e.type === "sub" || e.type === "resub")) { celebrated = false; confetti(card); } }));
    const hold = Math.max(3, c.hold || 6) * 1000;
    setTimeout(() => card.classList.remove("in"), hold);
    setTimeout(() => { root.replaceChildren(); twBusy = false; twPump(c); }, hold + 600);
  }
  function onTwAlerts(j) {
    const prev = since; since = j.data.seq;
    if (prev === null) return;
    twQueue.push(...(j.data.events || []));
    if (twQueue.length > 10) twQueue.splice(0, twQueue.length - 10);
    twPump(j.config);
  }

  // ---- subathon: a countdown that subs, gifts, bits and raids push back ----
  let subEnded = false;
  function subathon(c, d, card, timers) {
    card.classList.add("subathon");
    card.append(el("div", "label", c.label || "Subathon"));
    const t = el("div", "clock"), tag = el("div", "nums"); card.append(t, tag);
    if (c.showRules !== false) { const r = [c.perSub ? "Sub +" + c.perSub + "m" : "", c.per100Bits ? "100 bits +" + c.per100Bits + "m" : "", c.perRaid ? "Raid +" + c.perRaid + "m" : ""].filter(Boolean).join(" · "); if (r) card.append(el("div", "rules", r)); }
    const tick = () => {
      if (d.paused) { t.textContent = clock(d.left || 0); tag.textContent = "⏸ Paused"; return; }
      if (!d.endsAt) { t.textContent = "--:--:--"; tag.textContent = "Starting soon"; return; }
      const left = d.endsAt - (Date.now() + offset);
      if (left <= 0) { t.textContent = "00:00:00"; tag.textContent = c.endText || "It's over!"; if (!subEnded) { subEnded = true; celebrated = false; confetti(card); blip("fanfare", 60); } return; }
      subEnded = false; t.textContent = clock(left); tag.textContent = "";
    };
    tick(); timers.push(setInterval(tick, 500));
  }

  // ---- chat effects: viewers trigger confetti, hearts, fireworks and more with chat commands ----
  function chatEffects(c) {
    const layer = el("div", "fxlayer"), last = new Map(), size = Math.max(24, Math.min(120, c.size || 48));
    const RANK = { everyone: 0, subs: 1, vips: 2, mods: 3 }, need = RANK[c.who || "everyone"];
    const rankOf = b => b.includes("broadcaster") || b.includes("moderator") ? 3 : b.includes("vip") ? 2 : b.includes("subscriber") || b.includes("founder") ? 1 : 0;
    const particle = (glyph, x, y, frames, dur, px) => { const p = el("span", "fxp", glyph); p.style.fontSize = (px || size) + "px"; p.style.left = x + "px"; p.style.top = y + "px"; layer.append(p); const a = p.animate(frames, { duration: dur, easing: "cubic-bezier(.2,.7,.3,1)" }); a.onfinish = () => p.remove(); };
    const burst = (x, y, colors, count, spread) => { for (let i = 0; i < count; i++) { const dot = el("i", "fxdot"); dot.style.background = colors[i % colors.length]; dot.style.left = x + "px"; dot.style.top = y + "px"; layer.append(dot); const a = Math.random() * Math.PI * 2, r = spread * (0.4 + Math.random() * 0.6); const an = dot.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r + 60}px) scale(.3)`, opacity: 0 }], { duration: 1200 + Math.random() * 600, easing: "cubic-bezier(.1,.8,.3,1)" }); an.onfinish = () => dot.remove(); } };
    const FX = {
      confetti: () => { const W = innerWidth; for (let i = 0; i < 60; i++) { const x = Math.random() * W; particle(["🎉", "🎊", "✨"][i % 3], x, -60, [{ transform: "translateY(0) rotate(0)" }, { transform: `translate(${(Math.random() - .5) * 200}px, ${innerHeight + 120}px) rotate(${(Math.random() - .5) * 720}deg)` }], 2600 + Math.random() * 1600, size * 0.6); } if (c.sound !== false) blip("pop", 50); },
      hearts: () => { for (let i = 0; i < 26; i++) { const x = innerWidth * (0.1 + Math.random() * 0.8); setTimeout(() => particle(["❤️", "💖", "💕", "💗"][i % 4], x, innerHeight, [{ transform: "translateY(0) scale(.6)", opacity: 1 }, { transform: `translate(${(Math.random() - .5) * 160}px, ${-innerHeight * (0.5 + Math.random() * 0.5)}px) scale(1.2)`, opacity: 0 }], 2800), i * 60); } if (c.sound !== false) blip("chime", 50); },
      fireworks: () => { const cols = [["#ff6b6b", "#ffd43b", "#fff"], ["#4dabf7", "#b197fc", "#fff"], ["#51cf66", "#ffd43b", "#fff"], ["#f783ac", "#ff922b", "#fff"]]; for (let k = 0; k < 5; k++) setTimeout(() => { burst(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.15 + Math.random() * 0.4), cols[k % cols.length], 34, 220); if (c.sound !== false) blip("pop", 40); }, k * 350); },
      emoji: cmd => { for (let i = 0; i < 30; i++) particle(cmd.emoji || "🎉", Math.random() * innerWidth, -80, [{ transform: "translateY(0)" }, { transform: `translate(${(Math.random() - .5) * 120}px, ${innerHeight + 160}px)` }], 2400 + Math.random() * 1800); },
      flash: () => { const f = el("div", "fxflash"); layer.append(f); f.animate([{ opacity: .8 }, { opacity: 0 }], { duration: 700 }).onfinish = () => f.remove(); if (c.sound !== false) blip("coin", 40); },
      text: (cmd, m) => { const tx = el("div", "fxtext", String(cmd.text || "{name}!").replace(/\{name\}/g, m.name || m.login)); layer.append(tx); tx.animate([{ transform: "translate(-50%,-50%) scale(.3)", opacity: 0 }, { transform: "translate(-50%,-50%) scale(1.1)", opacity: 1, offset: .2 }, { transform: "translate(-50%,-50%) scale(1)", opacity: 1, offset: .8 }, { transform: "translate(-50%,-60%) scale(1)", opacity: 0 }], { duration: 3200 }).onfinish = () => tx.remove(); if (c.sound !== false) blip("chime", 45); }
    };
    liveChat(c.channel, m => {
      const word = m.text.trim().toLowerCase().split(/\s+/)[0], cmd = (c.commands || []).find(x => x.cmd === word); if (!cmd) return;
      if (rankOf(m.badges || []) < need) return;
      const t = Date.now(); if (t - (last.get(cmd.cmd) || 0) < (c.cooldown ?? 20) * 1000) return; last.set(cmd.cmd, t);
      (FX[cmd.fx] || FX.confetti)(cmd, m);
    });
    if (!demo && !c.channel) layer.append(el("div", "card ewall-tip", "Set your Twitch channel in the studio"));
    return layer;
  }

  // ---- focus timer: work and break blocks (pomodoro), steered from the studio or a Stream Deck ----
  function focusPhaseC(c, at) {
    if (!c.startedAt) return null;
    const elp = (c.paused ? c.pausedAt : at) - c.startedAt, every = c.every || 4; let t = 0;
    for (let i = 0; i < 10000; i++) { const kind = i % 2 === 0 ? "work" : ((i + 1) / 2) % every === 0 ? "long" : "short", len = (kind === "work" ? c.work : kind === "long" ? c.long : c.short) * 60000; if (t + len > elp) return { i, kind, left: t + len - elp, len, cycle: Math.floor(i / 2) + 1 }; t += len; }
    return null;
  }
  let lastPhase = null;
  function focusTimer(c, card, timers) {
    card.classList.add("focus");
    if (c.label) card.append(el("div", "label", c.label));
    const mode = el("div", "fmode"), t = el("div", "clock"), track = el("div", "track"), fill = el("div", "fill"), info = el("div", "nums");
    track.append(fill); card.append(mode, t, track, info);
    const tick = () => {
      const ph = focusPhaseC(c, Date.now() + offset);
      if (!ph) { mode.textContent = c.workText || "Focus"; t.textContent = clock((c.work || 25) * 60000).replace(/^00:/, ""); fill.style.width = "0%"; info.textContent = "Ready when you are"; card.dataset.mode = "work"; return; }
      card.dataset.mode = ph.kind === "work" ? "work" : "break";
      mode.textContent = ph.kind === "work" ? (c.workText || "Focus") : (c.breakText || "Break") + (ph.kind === "long" ? " (long)" : "");
      t.textContent = clock(ph.left).replace(/^00:/, ""); fill.style.width = Math.round((1 - ph.left / ph.len) * 100) + "%";
      info.textContent = (c.paused ? "⏸ Paused · " : "") + "Session " + ph.cycle;
      const key = ph.i + ":" + c.startedAt; if (lastPhase !== null && lastPhase !== key && c.sound !== false) blip(ph.kind === "work" ? "chime" : "coin", 55); lastPhase = key;
    };
    tick(); timers.push(setInterval(tick, 500));
  }

  // ---- song rating: chat votes on the song Streamify is playing; the votes are saved to the streamer's setlist ----
  const sv = { title: null, votes: new Map(), sent: "", listening: false, cfg: null };
  function svSend() {
    if (demo || !sv.title) return;
    let likes = 0, dislikes = 0; for (const v of sv.votes.values()) v > 0 ? likes++ : dislikes++;
    const key = sv.title + ":" + likes + ":" + dislikes; if (key === sv.sent || (!likes && !dislikes)) return; sv.sent = key;
    fetch("/api/ov/songvote?token=" + encodeURIComponent(q.get("token") || ""), { method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "dashboard" }, body: JSON.stringify({ title: sv.title, likes, dislikes }) }).catch(() => {});
  }
  function songVote(c, d, card, timers) {
    card.classList.add("songvote");
    const song = d.song;
    if (!song) { if (c.hideIdle !== false) card.style.display = "none"; card.append(el("div", "label", c.label || "Rate this song"), el("div", "nums", d.linked === false ? "Link Streamify on your Streamify page" : "No music right now")); return; }
    if (sv.title !== song.title) { svSend(); sv.title = song.title; sv.votes = new Map(); sv.sent = ""; }
    sv.cfg = c;
    const top = el("div", "svtop");
    if (c.showArt !== false) { const a = el("div", "hart", "♪"); if (song.cover && /^https:\/\//.test(song.cover)) { const im = el("img"); im.alt = ""; im.referrerPolicy = "no-referrer"; im.src = song.cover; a.textContent = ""; a.append(im); } top.append(a); }
    const tx = el("div", "htext"); tx.append(el("div", "label", c.label || "Rate this song"), el("div", "htitle", song.title + (song.artist ? " · " + song.artist : ""))); top.append(tx); card.append(top);
    const bar = el("div", "svbar"), up = el("div", "svup"), down = el("div", "svdown"); bar.append(up, down);
    const counts = el("div", "bartop"), l = el("span", "who"), r = el("span", "val"); counts.append(l, r);
    const words = s => String(s || "").toLowerCase().split(",").map(x => x.trim()).filter(Boolean), likeW = words(c.likeWords), disW = words(c.dislikeWords);
    card.append(bar, counts, el("div", "nums", "Type " + (likeW[0] || "!like") + " or " + (disW[0] || "!dislike") + " in chat"));
    const paint = () => { let a = 0, b = 0; for (const v of sv.votes.values()) v > 0 ? a++ : b++; const tot = a + b, pa = tot ? Math.round(a / tot * 100) : 50; up.style.width = pa + "%"; down.style.width = (100 - pa) + "%"; l.textContent = "👍 " + a; r.textContent = b + " 👎"; };
    if (!sv.listening) { sv.listening = true; liveChat(c.channel, m => { const t = m.text.trim().toLowerCase(), w = sv.cfg ? words(sv.cfg.likeWords) : likeW, x = sv.cfg ? words(sv.cfg.dislikeWords) : disW; if (w.includes(t)) sv.votes.set(m.login, 1); else if (x.includes(t)) sv.votes.set(m.login, -1); }); }
    paint(); timers.push(setInterval(paint, 700)); timers.push(setInterval(svSend, 20000));
  }

  /** One card for one overlay. Used on its own and, for a scene, once per overlay in the rotation. */
  function build(kind, c, d, timers) {
    if (kind === "emotes") return emoteWall(c);
    if (kind === "screen") return streamScreen(c, d, timers);
    if (kind === "effects") return chatEffects(c);
    if (kind === "welcome") { const w = el("div", "welcome-root"); chatWelcome(c, w); return w; }
    const card = el("div", "card" + (c.showBorder ? " bordered" : "") + (c.shadow ? " shadow" : ""));
    look(c, card);
    if (kind === "hype") { hypeMeter(c, card, timers); return card; }
    if (kind === "chatvote") { chatVote(c, card, timers); return card; }
    if (kind === "wheel") { wheel(c, card, timers); return card; }
    if (kind === "subathon") { subathon(c, d, card, timers); return card; }
    if (kind === "focus") { focusTimer(c, card, timers); return card; }
    if (kind === "songvote") { songVote(c, d, card, timers); return card; }
    if (kind === "topchat") { topChatters(c, card, timers); return card; }
    if (kind === "clock") {
      card.classList.add("clockcard");
      if (c.label) card.append(el("div", "label", c.label));
      const t = el("div", "clock"), dt = el("div", "nums"); card.append(t); if (c.showDate !== false) card.append(dt);
      const tz = c.tz || undefined;
      const tick = () => { const now = new Date(Date.now() + offset); try { t.textContent = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: c.seconds ? "2-digit" : undefined, hour12: c.hour12 !== false, timeZone: tz }); dt.textContent = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: tz }); } catch { t.textContent = now.toLocaleTimeString(); } };
      tick(); timers.push(setInterval(tick, 1000)); return card;
    }
    if (kind === "hometown") {
      card.classList.add("town");
      if (d.off) { if (c.hideIdle !== false) card.style.display = "none"; card.append(el("div", "label", "Not in Hometown right now")); return card; }
      const top = el("div", "ttop"); if (c.showLevel !== false) top.append(el("span", "tlv", String(d.level))); const who = el("div", "twho"); who.append(el("b", "", c.label || d.town), el("span", "label", d.run && !d.run.lobby ? "Storm run" : d.race ? d.race.name : d.event || d.place)); top.append(who); card.append(top);
      const cell = (v, t, cls) => { const q = el("div", "tcell " + (cls || "")); q.append(el("b", "", v), el("span", "", t)); return q; }, row = el("div", "trow");
      const mmss = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
      if (d.run && d.run.lobby !== undefined) row.append(cell(String(Math.ceil(d.run.lobby / 1000)), "until the drop"));
      else if (d.run) { row.append(cell(String(d.run.left), "left"), cell(String(d.run.kills), "knocked out"), cell(d.run.over ? "Over" : mmss(d.run.next), d.run.closing ? "storm closing" : "to the storm", d.run.closing ? "hot" : "")); const hp = el("div", "thp"), a = el("i", "sh"), b = el("i", "hp"); a.style.width = d.sh + "%"; b.style.width = d.hp + "%"; hp.append(a, b); card.append(row, hp); return card; }
      else if (d.race) { const t = el("b"), q = el("div", "tcell wide"); q.append(t, el("span", "", `gate ${Math.min(d.race.i, d.race.of - 1)} of ${d.race.of - 1}`)); row.append(q, cell(mmss(d.race.gold), "gold time")); const tick = () => { const ms = Math.max(0, Date.now() + offset - d.race.start); t.textContent = Math.floor(ms / 60000) + ":" + (ms % 60000 / 1000).toFixed(1).padStart(4, "0"); }; tick(); timers.push(setInterval(tick, 100)); }
      else row.append(cell(d.rank, d.need ? `${d.need - d.have} XP to level ${d.level + 1}` : "top level"), cell(String(d.wins), d.wins === 1 ? "storm run won" : "storm runs won"));
      card.append(row); return card;
    }
    if (kind === "boss") {
      card.classList.add("boss");
      if (!d.on) { if (c.hideIdle !== false) card.style.display = "none"; card.append(el("div", "label", d.server === false ? "Pick your server for this overlay" : "No boss fight right now")); bossLast = null; return card; }
      const pct = Math.max(0, Math.min(100, d.hp / d.max * 100));
      const top = el("div", "bartop"); top.append(el("span", "bname", "👹 " + d.name), el("span", "label", c.label || d.title)); card.append(top);
      const track = el("div", "track bosstrack"), ghost = el("div", "ghost"), fill = el("div", "fill"); track.append(ghost, fill); card.append(track);
      const nums = el("div", "nums"); nums.append(el("b", "", n(d.hp) + " / " + n(d.max) + " HP"), document.createTextNode(` · ${n(d.fighters)} fighting · ${n(d.prizes)} prize${d.prizes === 1 ? "" : "s"}`)); card.append(nums);
      const foot = el("div", "bhint", c.hint || ""); card.append(foot);
      if (c.showTimer !== false && d.endsAt) { const t = el("span", "btimer"); foot.append(t); const tick = () => { t.textContent = "  ⏳ " + clock(Math.max(0, d.endsAt - Date.now() - offset)); }; tick(); timers.push(setInterval(tick, 1000)); }
      const was = bossLast && bossLast.name === d.name ? bossLast.hp : d.hp;
      ghost.style.width = Math.max(0, Math.min(100, was / d.max * 100)) + "%"; fill.style.width = Math.max(0, Math.min(100, was / d.max * 100)) + "%";
      requestAnimationFrame(() => { fill.style.width = pct + "%"; setTimeout(() => { ghost.style.width = pct + "%"; }, 450); });
      if (was > d.hp) {
        card.classList.add("hurt"); setTimeout(() => card.classList.remove("hurt"), 500);
        const pop = el("div", "bdmg", "-" + (was - d.hp)); card.append(pop); setTimeout(() => pop.remove(), 1200);
        if (d.hp <= 0) setTimeout(() => { if (card.isConnected) { confetti(card); blip("fanfare", Number(c.volume ?? 0)); } }, 600);
      }
      bossLast = { name: d.name, hp: d.hp };
      return card;
    }
    if (kind === "uptime") {
      card.classList.add("uptime");
      if (!d.live) { if (c.offline === "hide") card.style.display = "none"; card.append(el("div", "label", c.offlineText || "Offline")); return card; }
      const top = el("div", "bartop"); top.append(el("span", "livedot", "● LIVE"), el("span", "label", c.label || "Live for")); card.append(top);
      const t = el("div", "clock"); card.append(t);
      if (c.showGame !== false && d.game) card.append(el("div", "nums", d.game));
      if (c.showTitle && d.title) card.append(el("div", "nums", d.title));
      const tick = () => { t.textContent = clock(Math.max(0, Date.now() + offset - d.started)); };
      tick(); timers.push(setInterval(tick, 1000)); return card;
    }
    if (kind === "goal") {
      const head = el("div", "head"); head.append(el("div", "label", c.label || "Goal"));
      const nums = el("div", "nums"); const cur = el("b", "", n(d.current));
      if (d.current >= d.target && c.doneText) nums.append(el("b", "", c.doneText)); else nums.append(cur, document.createTextNode(" / " + n(d.target) + (c.unit ? " " + c.unit : "")));
      head.append(nums);
      const track = el("div", "track"), fill = el("div", "fill"); track.append(fill);
      card.append(head, track);
      if (c.showPercent) card.append(el("div", "pct", d.pct + "%"));
      requestAnimationFrame(() => { fill.style.width = d.pct + "%"; });
      if (d.current >= d.target) { card.classList.add("reached"); if (c.celebrate !== false) setTimeout(() => { if (card.isConnected) { confetti(card); blip("fanfare", Number(c.volume ?? 0)); } }, 900); }
    } else if (kind === "stats") {
      if (c.label) { const head = el("div", "head"); head.append(el("div", "label", c.label)); card.append(head); }
      const tiles = el("div", "tiles");
      if (c.showMembers && d.members != null) { const t = el("div", "tile"); t.append(el("b", "", n(d.members)), el("span", "", c.membersLabel)); tiles.append(t); }
      if (c.showBoosts && d.boosts != null) { const t = el("div", "tile accent"); t.append(el("b", "", n(d.boosts)), el("span", "", c.boostsLabel)); tiles.append(t); }
      if (!tiles.children.length) tiles.append(el("div", "nums", "Nothing to show yet"));
      card.append(tiles);
    } else if (kind === "poll") {
      const head = el("div", "head"); head.append(el("div", "label", d.on ? d.question : "No poll running")); card.append(head);
      if (d.on) {
        const top = Math.max(0, ...d.options.map(o => o.count)), rows = el("div", "bars");
        d.options.forEach(o => {
          const pct = d.total ? Math.round(o.count / d.total * 100) : 0, row = el("div", "bar" + (!d.open && o.count === top && top > 0 ? " win" : ""));
          const top2 = el("div", "bartop"); top2.append(el("span", "who", o.title), el("span", "val", o.count + (c.showPercent ? " · " + pct + "%" : "")));
          const track = el("div", "track"), fill = el("div", "fill"); track.append(fill); row.append(top2, track); rows.append(row);
          requestAnimationFrame(() => { fill.style.width = pct + "%"; });
        });
        card.append(rows);
        const foot = el("div", "pct"); foot.style.textAlign = "left";
        const paint = () => { const ms = d.until - (Date.now() + offset); foot.textContent = d.total + (d.total === 1 ? " vote" : " votes") + (d.open && ms > 0 ? " · " + clock(ms).replace(/^00:/, "") + " left" : " · voting closed"); };
        paint(); timers.push(setInterval(paint, 1000)); card.append(foot);
      } else card.append(el("div", "nums", "Start one in the Overlay studio"));
    } else if (kind === "board") {
      const head = el("div", "head"); head.append(el("div", "label", c.label || "Top members")); card.append(head);
      const rows = el("div", "rows");
      (d.rows || []).forEach((r, i) => { const row = el("div", "row"); row.append(el("span", "rank", String(i + 1)), el("span", "who", r.name), el("span", "val", (c.showLevel ? "Lv " + r.level + " · " : "") + n(r.xp) + " XP")); rows.append(row); });
      if (!(d.rows || []).length) rows.append(el("div", "nums", "No one has earned XP yet"));
      card.append(rows);
    } else if (kind === "price") {
      const g = d.game, money = (v, cur) => { try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur || "USD" }).format(v); } catch { return String(v); } };
      const head = el("div", "head"); head.append(el("div", "label", g ? g.title : (c.gameName || "Game price"))); card.append(head);
      const rows = el("div", "rows");
      if (!g || g.price == null) rows.append(el("div", "nums", g ? "No price right now" : "Pick a game in the studio"));
      else {
        const add = (a, b) => { const row = el("div", "row"); row.append(el("span", "who", a), el("span", "val", b)); rows.append(row); };
        add("Best price" + (g.shop ? " · " + g.shop : ""), money(g.price, g.currency));
        if (g.msrp && g.msrp > g.price) add("Regular price", money(g.msrp, g.currency));
        if (g.atl != null) add("Lowest ever", money(g.atl, g.currency));
        const V = { buy: "Good time to buy", lean_buy: "Fair price, lean buy", wait: "Worth waiting", lean_wait: "Lean wait" };
        if (c.showVerdict !== false && V[g.verdict]) add("Verdict", V[g.verdict]);
      }
      card.append(rows);
    } else if (kind === "deals") {
      const head = el("div", "head"); head.append(el("div", "label", c.label || "Best deals right now")); card.append(head);
      const rows = el("div", "rows");
      const money = (v, cur) => { try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur || "USD" }).format(v); } catch { return String(v); } };
      (d.deals || []).forEach(g => { const row = el("div", "row"); row.append(el("span", "who", g.title), el("span", "val", "-" + g.cut + "% · " + money(g.price, g.currency))); rows.append(row); });
      if (!(d.deals || []).length) rows.append(el("div", "nums", "Loading the best deals…"));
      card.append(rows);
    } else if (kind === "free") {
      const head = el("div", "head"); head.append(el("div", "label", c.label || "Free right now")); card.append(head);
      const rows = el("div", "rows");
      (d.games || []).forEach(g => { const row = el("div", "row"); const left = g.expiry ? Math.max(0, Date.parse(g.expiry) - Date.now()) : 0; const days = Math.floor(left / 86400000), hrs = Math.floor(left % 86400000 / 3600000); row.append(el("span", "who", g.title), el("span", "val", g.shop + (g.expiry && left ? " · " + (days ? days + "d " : "") + hrs + "h left" : ""))); rows.append(row); });
      if (!(d.games || []).length) rows.append(el("div", "nums", "No free games right now"));
      card.append(rows);
    } else if (kind === "song") {
      // Streamify now playing: cover, title, artist, who asked for it, and what's next
      if (!d.on) {
        if (c.hideIdle !== false) { card.classList.add("idle"); card.style.display = "none"; }
        const head = el("div", "head"); head.append(el("div", "label", c.label || "Now playing")); card.append(head, el("div", "nums", d.linked === false ? "Link Streamify on your Streamify page" : "No music right now"));
      } else {
        const wrap = el("div", "song");
        if (c.showArt !== false && d.cover && /^https:\/\//.test(d.cover)) { const im = el("img", "song-art"); im.alt = ""; im.referrerPolicy = "no-referrer"; im.src = d.cover; wrap.append(im); }
        const txt = el("div", "song-text");
        txt.append(el("div", "label", c.label || "Now playing"), el("div", "song-title", d.title), el("div", "song-artist", d.artist || ""));
        if (c.showRequester !== false && d.requester) txt.append(el("div", "song-req", "Requested by " + d.requester));
        if (c.showNext && d.next && d.next.title) txt.append(el("div", "song-next", "Up next: " + d.next.title + (d.next.artist ? " · " + d.next.artist : "")));
        wrap.append(txt); card.append(wrap);
      }
    } else if (kind === "requests") {
      const head = el("div", "head"); head.append(el("div", "label", c.label || "Song requests")); card.append(head);
      const rows = el("div", "rows");
      (d.rows || []).forEach((r, i) => { const row = el("div", "row"); row.append(el("span", "who", (i + 1) + ". " + r.title + (r.artist ? " · " + r.artist : "")), el("span", "val", c.showRequester !== false && r.requester ? r.requester : "")); rows.append(row); });
      if (!(d.rows || []).length) rows.append(el("div", "nums", d.linked === false ? "Link Streamify on your Streamify page" : "No requests yet. Type !sr in chat"));
      card.append(rows);
    } else if (kind === "history") {
      const head = el("div", "head"); head.append(el("div", "label", c.label || "Recently played")); card.append(head);
      const rows = el("div", "rows");
      (d.rows || []).forEach(r => {
        const row = el("div", "row hrow");
        if (c.showArt !== false) { const art = el("div", "hart", "♪"); if (r.cover && /^https:\/\//.test(r.cover)) { const im = el("img"); im.alt = ""; im.referrerPolicy = "no-referrer"; im.src = r.cover; im.onerror = () => im.remove(); art.textContent = ""; art.append(im); } row.append(art); }
        const t = el("div", "htext"); t.append(el("div", "htitle", r.title), el("div", "hsub", [r.artist, c.showRequester !== false && r.requester ? "req. " + r.requester : ""].filter(Boolean).join(" · "))); row.append(t);
        if (c.showTime !== false && r.at) row.append(el("span", "val", ago(r.at)));
        rows.append(row);
      });
      if (!(d.rows || []).length) rows.append(el("div", "nums", d.linked === false ? "Link Streamify on your Streamify page" : "Nothing played yet"));
      card.append(rows);
    } else if (kind === "topsongs") {
      const what = c.what || "songs", range = { stream: "this stream", week: "this week", month: "this month" }[c.range || "stream"];
      const head = el("div", "head"); head.append(el("div", "label", c.label || ("Top " + (what === "requesters" ? "requesters" : what) + " " + range))); card.append(head);
      const rows = el("div", "rows"), medal = ["🥇", "🥈", "🥉"];
      (d.rows || []).forEach((r, i) => { const row = el("div", "row"); row.append(el("span", "who", (medal[i] || (i + 1) + ".") + " " + r.title + (r.artist ? " · " + r.artist : "")), c.showCount !== false ? el("span", "val", r.n + (what === "requesters" ? " req" : "×")) : el("span")); rows.append(row); });
      if (!(d.rows || []).length) rows.append(el("div", "nums", d.linked === false ? "Link Streamify on your Streamify page" : "Play some music and it'll show up here"));
      card.append(rows);
    } else if (kind === "counter") {
      card.classList.add("counter");
      const v = Number(d.value) || 0, big = el("div", "cval", n(v));
      if (lastCount !== null && lastCount !== v && big.animate) big.animate([{ transform: "scale(1.45)", color: "var(--accent)" }, { transform: "scale(1)" }], { duration: 500, easing: "cubic-bezier(.2,1.6,.4,1)" });
      lastCount = v;
      card.append(el("div", "cicon", c.icon || ""), el("div", "ctext")); card.lastChild.append(el("div", "label", c.label || "Count"), big);
    } else if (kind === "socials") {
      card.classList.add("socials", "s-" + (c.layout || "rotate"));
      const items = (c.items || []).filter(x => x.h);
      const chip = x => { const s = el("div", "soc"); const ic = el("span", "sicon s-" + x.p, SOC[x.p]?.[0] || "•"); ic.style.background = SOC[x.p]?.[1] || "var(--accent)"; s.append(ic, el("span", "shandle", x.h)); return s; };
      if (!items.length) card.append(el("div", "nums", "Add your handles in the studio"));
      else if ((c.layout || "rotate") !== "rotate" || items.length === 1) items.forEach(x => card.append(chip(x)));
      else { let i = 0; const slot = el("div", "sslot"); card.append(slot); const show = () => { const nx = chip(items[i++ % items.length]); nx.classList.add("sin"); slot.replaceChildren(nx); }; show(); timers.push(setInterval(show, Math.max(3, c.seconds || 6) * 1000)); }
    } else if (kind === "ticker") {
      card.classList.add("ticker");
      const msgs = [...(c.messages || [])]; if (c.withSong !== false && d.song && d.song.title) msgs.unshift("♪ Now playing: " + d.song.title + (d.song.artist ? " · " + d.song.artist : ""));
      if (c.label) card.append(el("div", "tlabel", c.label));
      const lane = el("div", "tlane"), run = el("div", "trun");
      const fill = () => { run.replaceChildren(); for (let k = 0; k < 2; k++) msgs.forEach(m => run.append(el("span", "titem", m))); };
      if (!msgs.length) run.append(el("span", "titem", "Add messages in the studio")); else fill();
      lane.append(run); card.append(lane);
      requestAnimationFrame(() => { const w = run.scrollWidth / 2 || 600; run.style.animationDuration = Math.max(6, w / Math.max(20, c.speed || 70)) + "s"; run.classList.add("go"); });
    } else if (kind === "chat") {
      card.classList.add("chatbox"); if (c.bubbles) card.classList.add("bubbles");
      const list = el("div", "chat"); card.append(list);
      startChat(c, list);
    } else if (kind === "playing") {
      const head = el("div", "head"); head.append(el("div", "label", c.label || "Playing now")); card.append(head);
      const rows = el("div", "rows");
      (d.games || []).forEach(g => { const row = el("div", "row"); row.append(el("span", "who", g.game), el("span", "val", g.names.join(", ") + (g.count > g.names.length ? " +" + (g.count - g.names.length) : ""))); rows.append(row); });
      if (!(d.games || []).length) rows.append(el("div", "nums", "Nobody is playing right now"));
      card.append(rows);
    } else if (kind === "sale") {
      const head = el("div", "head sub"); head.style.justifyContent = "center";
      const big = el("div", "clock"), sub = el("div", "pct"); sub.style.textAlign = "center";
      if (!d.name) { head.append(el("div", "label", c.label || "Steam sale")); big.textContent = "Soon"; big.style.fontSize = "34px"; card.append(head, big); }
      else {
        head.append(el("div", "label", c.label || d.name)); card.append(head, big, sub);
        const when = d.live ? d.end : d.start;
        sub.textContent = d.live ? "until it ends" : (c.showDate ? "until " + d.name + " · " + new Date(d.start).toLocaleDateString(undefined, { month: "long", day: "numeric" }) : "until it starts");
        const paint = () => { const ms = when - (Date.now() + offset); if (ms <= 0) { big.textContent = d.live ? "Ended" : (c.endText || "On now"); sub.textContent = ""; big.style.fontSize = "34px"; return; } big.textContent = clock(ms); };
        paint(); timers.push(setInterval(paint, 250));
      }
    } else if (kind === "timer") {
      const head = el("div", "head sub"); head.style.justifyContent = "center"; head.append(el("div", "label", c.label || ""));
      const big = el("div", "clock"); card.append(head, big);
      const paint = () => {
        const at = Date.now() + offset, ms = c.mode === "countdown" ? c.at - at : at - c.at;
        if (!c.at) { big.textContent = "00:00:00"; return; }
        if (c.mode === "countdown" && ms <= 0) { big.textContent = c.endText || "00:00:00"; big.classList.add("done"); head.classList.add("hide"); return; }
        big.classList.remove("done"); head.classList.remove("hide"); big.textContent = clock(Math.max(0, ms));
      };
      paint(); timers.push(setInterval(paint, 250));
    }
    return card;
  }

  let timers = [], sceneTimer = 0;
  const stopTimers = () => { timers.forEach(clearInterval); timers = []; clearInterval(sceneTimer); sceneTimer = 0; };

  function draw() {
    if (!state) return;
    const { kind, config: c, data: d } = state;
    if (kind === "alerts" || kind === "twalerts") return;
    stopTimers();
    root.classList.toggle("scene", kind === "scene");
    if (kind === "scene") return drawScene(c, d.children || []);
    root.replaceChildren(build(kind, c, d, timers));
  }

  /** A scene shows its overlays one after another in the same spot. */
  function drawScene(c, kids) {
    root.replaceChildren();
    if (!kids.length) return;
    let i = 0;
    const show = first => {
      const k = kids[i % kids.length];
      timers.forEach(clearInterval); timers = [];
      const card = build(k.kind, k.config, k.data, timers);
      card.classList.add("sc", c.transition === "slide" ? "sc-slide" : "sc-fade");
      const old = root.firstElementChild;
      if (old && !first) { old.classList.add("sc-out"); setTimeout(() => old.remove(), 450); }
      else root.replaceChildren();
      root.append(card);
      requestAnimationFrame(() => card.classList.add("sc-in"));
      i++;
    };
    show(true);
    if (kids.length > 1) sceneTimer = setInterval(() => show(false), Math.max(4, c.seconds || 10) * 1000);
  }

  // ---- alerts: a pop-up for each new member or boost, one at a time ----
  let since = null, queue = [], busy = false;
  const ICON = { join: "👋", boost: "🚀", level: "⭐" };
  function pump(c) {
    if (busy || !queue.length) return;
    busy = true;
    const e = queue.shift();
    let tmpl = e.type === "boost" ? c.boostText : e.type === "level" ? (c.levelText || "{name} reached level {count}!") : c.joinText;
    if (!e.name && /\{name\}/.test(tmpl)) tmpl = e.type === "boost" ? "Server boosted! {count} boosts" : e.type === "level" ? "Someone reached level {count}!" : "New member! We're at {count}"; // no name to show (the bot can't see it, or it is switched off)
    const card = el("div", "card alertcard" + (c.showBorder ? " bordered" : "") + (c.shadow ? " shadow" : ""));
    look(c, card);
    const body = el("div", "abody");
    body.append(el("div", "label", String(tmpl || "").replace(/\{name\}/g, e.name || "").replace(/\{count\}/g, e.count == null ? "" : n(e.count)).replace(/\{n\}/g, String(e.by || 1)).replace(/\s+/g, " ").trim()));
    if (e.by > 1) body.append(el("div", "nums", "+" + e.by + (e.type === "boost" ? " new boosts" : " new members")));
    blip(c.sound, Number(c.volume ?? 60));
    const icon = el("div", "aicon", ICON[e.type] || "✨");
    if (e.avatar && /^https:\/\/cdn\.discordapp\.com\//.test(e.avatar)) { const im = el("img"); im.alt = ""; im.referrerPolicy = "no-referrer"; im.src = e.avatar; im.onerror = () => im.remove(); icon.textContent = ""; icon.append(im); }
    card.append(icon, body);
    const wrap = el("div", "alertwrap " + (c.position === "bottom" ? "bottom" : "top")); wrap.append(card);
    root.replaceChildren(wrap);
    requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add("in")));
    setTimeout(() => card.classList.remove("in"), Math.max(3, c.hold || 6) * 1000);
    setTimeout(() => { root.replaceChildren(); busy = false; pump(c); }, Math.max(3, c.hold || 6) * 1000 + 600);
  }
  function onAlerts(j) {
    const prev = since; since = j.data.seq;
    if (prev === null) return;
    queue.push(...(j.data.events || []));
    if (queue.length > 8) queue.splice(0, queue.length - 8);
    pump(j.config);
  }

  async function load() {
    try {
      const r = await fetch("/api/ov/data?token=" + encodeURIComponent(q.get("token") || "") + (since !== null ? "&since=" + since : ""), { cache: "no-store" });
      if (!r.ok) { root.replaceChildren(); return; }
      const j = await r.json(); offset = j.now - Date.now();
      if (j.kind === "twalerts") { state = j; onTwAlerts(j); poll = setTimeout(load, 4000); return; }
      if (j.kind === "alerts") { state = j; onAlerts(j); poll = setTimeout(load, Math.max(5, Math.min(60, Number(j.config.refresh) || 5)) * 1000); return; }
      const same = state && JSON.stringify(state.data) === JSON.stringify(j.data) && JSON.stringify(state.config) === JSON.stringify(j.config);
      state = j; if (!same) draw();
      poll = setTimeout(load, Math.max(5, Math.min(120, Number(j.config.refresh) || 10)) * 1000);
    } catch { poll = setTimeout(load, 15000); }
  }

  if (q.get("check") === "1") {
    // A page anyone can add as a browser source in their streaming app to see what that app's browser can do.
    const ua = navigator.userAgent, chrome = Number((/Chrom(?:e|ium)\/(\d+)/.exec(ua) || [])[1] || 0);
    const app = /OBS\//i.test(ua) ? "OBS Studio" : /streamlabs|slobs/i.test(ua) ? "Streamlabs Desktop" : /xsplit/i.test(ua) ? "XSplit" : /vmix/i.test(ua) ? "vMix" : /meld/i.test(ua) ? "Meld Studio" : /prism/i.test(ua) ? "PRISM Live Studio" : /twitch/i.test(ua) ? "Twitch Studio" : "Your streaming app";
    const c = { theme: "classic", accent: "#22c55e", showBorder: true, shadow: true }; look(c);
    const card = el("div", "card bordered shadow"); look(c, card);
    card.append(el("div", "label", "✅ " + app + " can show Steam Value Checker overlays"));
    const rows = el("div", "rows"); card.append(rows);
    const line = (ok, text) => { const r = el("div", "row"); r.append(el("span", "who", (ok === true ? "✅ " : ok === false ? "⚠️ " : "ℹ️ ") + text)); rows.append(r); };
    line(chrome >= 95 || !chrome, chrome ? "Browser engine: Chromium " + chrome + (chrome < 95 ? " (old, update your app)" : "") : "Browser engine: " + (ua.split(" ").pop() || "unknown"));
    line(true, NATIVE_MIX ? "Colors and glows: built in" : "Colors and glows: using the fallback (works fine)");
    line(typeof WebSocket === "function", typeof WebSocket === "function" ? "Live chat overlays: supported" : "Live chat overlays: not supported here");
    let actx2 = null; try { actx2 = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* none */ }
    line(actx2 ? actx2.state === "running" ? true : null : false, actx2 ? actx2.state === "running" ? "Alert sounds: will play" : "Alert sounds: your app may block them until the source is clicked once, or route audio in its settings" : "Alert sounds: not supported here");
    line(null, "If you can see your scene around this box, the background is see-through. 👍");
    root.replaceChildren(card);
  } else if (demo) {
    // The studio preview: everything comes from the address, nothing is fetched.
    let c = {}, v = {}; try { c = JSON.parse(q.get("c") || "{}"); v = JSON.parse(q.get("v") || "{}"); } catch { /* an empty preview is fine */ }
    const kind = ["goal", "stats", "timer", "alerts", "sale", "scene", "board", "playing", "poll", "free", "deals", "price", "requests", "history", "topsongs", "chat", "socials", "counter", "ticker", "emotes", "hype", "chatvote", "screen", "wheel", "welcome", "topchat", "clock", "uptime", "twalerts", "subathon", "effects", "focus", "songvote", "boss", "hometown"].includes(q.get("k")) ? q.get("k") : "goal";
    const demoSongs = [["Midnight City", "M83", "alex"], ["Blinding Lights", "The Weeknd", "sam"], ["Levitating", "Dua Lipa", null], ["Mr. Brightside", "The Killers", "riley"], ["Take On Me", "a-ha", null], ["Dreams", "Fleetwood Mac", "jordan"], ["Sweater Weather", "The Neighbourhood", null], ["Electric Feel", "MGMT", "alex"], ["Heat Waves", "Glass Animals", null], ["Riptide", "Vance Joy", "sam"]];
    const target = Math.max(1, Number(c.target) || 100), current = Number(v.current) || 0;
    if (kind === "alerts") {
      look(c); let k = 0;
      const fire = () => { k++; queue.push({ type: k % 3 === 1 ? "join" : k % 3 === 2 ? "boost" : "level", count: k % 3 === 1 ? 1280 + k : k % 3 === 2 ? 14 + k : 5 + k, by: 1, name: c.showNames === false ? "" : ["Alex", "Sam", "Riley"][k % 3] }); pump(c); };
      fire(); setInterval(() => { if (queue.length < 2) fire(); }, Math.max(4, (c.hold || 6) + 2) * 1000);
    } else if (kind === "twalerts") {
      look(c); let k = 0; const types = ["sub", "gift", "resub", "raid", "bits"];
      const fire = () => { const t = types[k++ % types.length]; twQueue.push({ type: t, name: ["Alex", "Sam", "Riley", "Jordan", "Casey"][k % 5], amount: t === "gift" ? 5 : t === "raid" ? 42 : t === "bits" ? 500 : 1, months: 7, message: t === "resub" || t === "bits" ? "Love the stream!" : "" }); twPump(c); };
      fire(); setInterval(() => { if (twQueue.length < 2) fire(); }, Math.max(4, (c.hold || 6) + 2) * 1000);
    } else {
      if (kind === "focus" && !c.startedAt) c.startedAt = Date.now() - 8 * 60000;
      const sale = v.sale || { name: "Steam Winter Sale", start: Date.now() + 6 * 86400_000 + 4 * 3600_000, end: Date.now() + 24 * 86400_000, live: false };
      const data = kind === "goal" ? { current, target, pct: Math.max(0, Math.min(100, Math.round(current / target * 100))) }
        : kind === "requests" ? { rows: demoSongs.slice(0, c.limit || 5).map(([title, artist, requester]) => ({ title, artist, requester: requester || "viewer" })) }
        : kind === "history" ? { rows: demoSongs.slice(0, c.limit || 5).map(([title, artist, requester], i) => ({ title, artist, requester, at: Date.now() - (i * 4 + 1) * 60000 })) }
        : kind === "topsongs" ? { rows: c.what === "artists" ? demoSongs.slice(0, c.limit || 5).map(([, artist], i) => ({ title: artist, artist: "", n: 9 - i })) : c.what === "requesters" ? ["alex", "sam", "riley", "jordan", "casey", "morgan", "taylor", "drew", "jamie", "kai"].slice(0, c.limit || 5).map((r, i) => ({ title: r, artist: "", n: 12 - i * 2 })) : demoSongs.slice(0, c.limit || 5).map(([title, artist], i) => ({ title, artist, n: 6 - Math.min(i, 5) })) }
        : kind === "counter" ? { value: Number(v.current) || 7 }
        : kind === "subathon" ? (c.paused ? { endsAt: 0, paused: true, left: c.left || 7200000 } : { endsAt: Date.now() + 3 * 3600000 + 1234000, paused: false })
        : kind === "hometown" ? { town: "My server", level: 23, rank: "Adventurer", have: 520, need: 790, wins: 4, place: "Neon Heights", hp: 86, sh: 50, run: { left: 6, of: 16, kills: 4, next: 24, closing: false } }
        : kind === "boss" ? { on: true, name: "Lord of Lootboxes", hp: 37, max: 60, hits: 29, title: "Boss fight", endsAt: Date.now() + 1800000, prizes: 2, fighters: 14 }
        : kind === "uptime" ? { live: true, started: Date.now() - 5025000, title: "Chill stream, come hang out", game: "Stardew Valley" }
        : kind === "ticker" || kind === "screen" || kind === "songvote" ? { song: { title: "Midnight City", artist: "M83" } }
        : kind === "stats" ? { members: v.members ?? null, boosts: v.boosts ?? null } : kind === "sale" ? sale : kind === "poll" ? { on: true, question: "What should we play next?", open: true, until: Date.now() + 240000, total: 24, options: [{ title: "Deep Rock Galactic", count: 11 }, { title: "Hades II", count: 8 }, { title: "Balatro", count: 5 }] } : kind === "song" ? { on: true, title: "Midnight City", artist: "M83", cover: null, requester: "Alex", next: { title: "Starboy", artist: "The Weeknd" } } : kind === "requests" ? { rows: [{ title: "Midnight City", artist: "M83", requester: "Alex" }, { title: "Starboy", artist: "The Weeknd", requester: "Sam" }, { title: "Dreams", artist: "Fleetwood Mac", requester: "Riley" }, { title: "Blinding Lights", artist: "The Weeknd", requester: "Jo" }, { title: "Feel Good Inc.", artist: "Gorillaz", requester: "Kai" }].slice(0, c.limit || 5) } : kind === "board" ? { rows: [["Alex", 12, 4210], ["Sam", 9, 2890], ["Riley", 7, 1760], ["Jo", 5, 940], ["Kai", 3, 410]].slice(0, Math.max(3, Number(c.limit) || 5)).map(([name, level, xp]) => ({ name, level, xp })) } : kind === "price" ? { game: { title: "Hades II", price: 17.99, currency: "USD", shop: "Steam", msrp: 29.99, atl: 14.99, verdict: "lean_buy" } } : kind === "deals" ? { deals: [{ title: "Hades II", cut: 40, price: 17.99, currency: "USD" }, { title: "Balatro", cut: 25, price: 10.49, currency: "USD" }, { title: "Elden Ring", cut: 35, price: 38.99, currency: "USD" }, { title: "Hollow Knight", cut: 50, price: 7.49, currency: "USD" }].slice(0, Math.max(2, Number(c.limit) || 4)) } : kind === "free" ? { games: [{ title: "Hades", shop: "Epic", expiry: new Date(Date.now() + 2 * 86400000).toISOString() }, { title: "Balatro", shop: "GOG", expiry: null }, { title: "Dead Cells", shop: "Steam", expiry: new Date(Date.now() + 5 * 3600000).toISOString() }].slice(0, Math.max(2, Number(c.limit) || 4)) } : kind === "playing" ? { games: [{ game: "Deep Rock Galactic", count: 4, names: ["Alex", "Sam", "Riley"] }, { game: "Hades II", count: 1, names: ["Jo"] }] } : kind === "scene" ? { children: Array.isArray(v.children) ? v.children : [] } : { at: c.at, mode: c.mode };
      state = { kind, config: c, data };
      draw();
    }
  } else load();
})();
