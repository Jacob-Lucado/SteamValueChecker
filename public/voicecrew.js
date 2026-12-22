/* global VizKit */
// Voice crew: everyone hanging out in the voice channel with the music bot, bobbing to the song. What people type in the
// player's chat pops up over their head, reactions float away, and whoever's song is on wears the headphones.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const pick = (k, list, d) => (list.includes(q.get(k)) ? q.get(k) : d);
  const cfg = {
    token: (q.get("token") || "").slice(0, 200), demo: q.has("demo") && q.get("demo") !== "0",
    look: pick("look", ["row", "orbit", "float", "list"], "row"), size: Math.max(40, Math.min(220, Number(q.get("size")) || 96)), max: Math.max(1, Math.min(30, Number(q.get("max")) || 12)),
    names: q.get("names") !== "0", chat: q.get("chat") !== "0", side: q.get("side") === "right" ? "right" : "left", top: q.get("pos") === "top", pal: q.get("pal") in VizKit.PALETTES ? q.get("pal") : "midnight"
  };
  const P = VizKit.PALETTES[cfg.pal], css = document.documentElement.style, root = document.getElementById("root"), body = document.body;
  const S = cfg.look === "list" ? Math.min(cfg.size, 52) : cfg.size;
  css.setProperty("--a", P[0]); css.setProperty("--b", P[1]); css.setProperty("--s", S + "px"); css.setProperty("--hub", Math.round(S * 1.9) + "px");
  body.classList.toggle("nonames", !cfg.names || cfg.look === "list"); body.classList.toggle("low", cfg.look === "row" && cfg.top);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const people = new Map(); // id -> { el, x, y, ... }
  const more = el("div"); more.id = "more"; root.append(more);
  const hub = el("div"); hub.id = "hub"; if (cfg.look === "orbit") root.append(hub);
  const panel = el("div"); panel.id = "panel"; let head = null, count = null;
  if (cfg.look === "list") { head = el("span", "", "Voice"); count = el("i"); const h2 = el("h2"); h2.append(head, count); panel.append(h2); panel.style[cfg.side] = "16px"; panel.hidden = true; root.append(panel); }

  let seq = 0;
  function make(m, guest) {
    const e = el("div", "p new"), box = el("div", "in"), av = el("div", "av", (m.name || "?").trim().charAt(0).toUpperCase());
    if (m.avatar) { const im = el("img"); im.alt = ""; im.referrerPolicy = "no-referrer"; im.onerror = () => im.remove(); im.src = m.avatar; av.append(im); }
    const ic = el("div", "ic"), nm = el("div", "nm", m.name);
    box.append(el("div", "glow"), av, el("div", "hp"), el("div", "cup"), el("div", "cup"), ic, nm); e.append(box); root.append(e);
    const n = seq++; e.style.setProperty("--c", n % 2 ? P[1] : P[0]);
    const w = { el: e, av, ic, nm, n, guest, x: innerWidth / 2, y: innerHeight + S, vx: (Math.random() - 0.5) * 0.7, vy: (Math.random() - 0.5) * 0.5, hop: 0, v: 0, placed: false, till: 0 };
    requestAnimationFrame(() => requestAnimationFrame(() => e.classList.remove("new")));
    return w;
  }
  function drop(id) { const w = people.get(id); if (!w) return; people.delete(id); w.el.classList.add("bye"); setTimeout(() => w.el.remove(), 600); }
  function onCrew(c) {
    const list = c.on ? c.people : [], show = list.slice(0, cfg.max), keep = new Set(show.map(m => m.id));
    for (const [id, w] of people) if (!keep.has(id) && !w.guest) drop(id);
    for (const m of show) {
      let w = people.get(m.id);
      if (!w) { w = make(m, false); people.set(m.id, w); }
      w.guest = false; w.dj = m.dj;
      w.el.className = "p" + (w.el.classList.contains("new") ? " new" : "") + (m.dj ? " dj" : "") + (m.muted ? " muted" : "") + (m.deaf ? " deaf" : "");
      w.ic.textContent = m.live ? "🔴" : m.deaf ? "🔇" : m.muted ? "🤐" : ""; w.nm.textContent = m.name;
    }
    const extra = (c.on ? c.total : 0) - show.length;
    more.textContent = extra > 0 ? `+${extra} more` : "";
    if (panel.isConnected) { panel.hidden = !show.length; head.textContent = c.channel || "Voice"; count.textContent = String(c.total || 0); }
  }
  // links are hidden, stretched-out letters are squeezed and long messages are cut
  const tidy = raw => { const t = String(raw ?? "").replace(/(https?:\/\/|www\.)\S+/gi, "🔗").replace(/(.)\1{5,}/gu, "$1$1$1$1$1").trim(); return t.length > 110 ? t.slice(0, 109).trimEnd() + "…" : t; };
  function onSay(m) {
    if (!cfg.chat) return;
    let w = people.get(m.id);
    if (!w) { if (people.size >= cfg.max + 3) return; w = make(m, true); w.el.classList.add("guest"); people.set(m.id, w); } // chatting from the web player, not in the channel
    if (w.guest) w.till = performance.now() + 9000;
    if (cfg.look !== "list") w.v = -9;
    if (m.kind === "react") { const e = el("div", "emo", m.text); e.style.setProperty("--dx", (Math.random() - 0.5) * 90 + "px"); w.el.append(e); e.addEventListener("animationend", () => e.remove()); return; }
    const text = tidy(m.text); if (!text) return;
    w.el.querySelector(".say")?.remove();
    const b = el("div", "say", text); w.el.append(b); w.el.style.zIndex = "9";
    // keep the bubble on screen when the person is near an edge
    const r = b.getBoundingClientRect(), over = r.left < 6 ? 6 - r.left : r.right > innerWidth - 6 ? innerWidth - 6 - r.right : 0;
    if (over) { b.style.setProperty("--sx", `calc(-50% + ${over}px)`); b.style.setProperty("--tx", `calc(50% - ${over}px)`); }
    setTimeout(() => { b.classList.add("out"); setTimeout(() => { b.remove(); w.el.style.zIndex = ""; }, 320); }, Math.min(9000, 3800 + text.length * 55));
  }
  // ----- the music -----
  const BANDS = 24, cur = new Float32Array(BANDS), aim = new Float32Array(BANDS); let playing = false, fresh = 0;
  const onViz = m => { try { const bin = atob(m.d), n = Math.floor(bin.length / BANDS); if (!n) return; const o = (n - 1) * BANDS; for (let b = 0; b < BANDS; b++) aim[b] = bin.charCodeAt(o + b) / 255; fresh = performance.now(); } catch { /* skip */ } };
  let cover = "";
  function onNp(n) {
    playing = Boolean(n.on && n.playing && !n.paused);
    hub.classList.toggle("on", Boolean(n.on && n.thumb)); hub.classList.toggle("off", !playing);
    if (n.thumb && n.thumb !== cover) { cover = n.thumb; const im = el("img"); im.alt = ""; im.referrerPolicy = "no-referrer"; im.src = cover; hub.replaceChildren(im); }
  }
  // ----- where everyone stands -----
  let spin = 0, last = 0, bassAvg = 0, beatAt = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    VizKit.smooth(cur, aim, playing && now - fresh < 1200);
    const bass = VizKit.energy(cur, 0, 4), W = innerWidth, H = innerHeight, list = [...people.values()].sort((a, b) => a.n - b.n), n = list.length;
    bassAvg += (bass - bassAvg) * 0.04; const beat = bass > bassAvg * 1.3 && bass > 0.3 && now - beatAt > 260; if (beat) beatAt = now;
    spin += dt * (0.12 + bass * 0.35);
    for (const [id, w] of people) if (w.guest && now > w.till) drop(id);
    const gap = Math.min(S * 1.55, (W - 40) / Math.max(1, n)), rows = cfg.look === "row" && gap < S * 1.08 ? 2 : 1, per = Math.ceil(n / rows), g2 = Math.min(S * 1.55, (W - 40) / Math.max(1, per));
    list.forEach((w, i) => {
      const lv = cur[2 + (w.n * 5) % 18] || 0; let tx, ty, k = 0.14;
      if (beat && Math.random() < 0.6 && w.hop === 0 && cfg.look !== "list") w.v = -3 - bass * 7;
      w.v += 0.75; w.hop = Math.min(0, w.hop + w.v); if (w.hop === 0) w.v = 0;
      if (cfg.look === "row") {
        const r = Math.floor(i / per), c = i % per, inRow = Math.min(per, n - r * per), foot = cfg.names ? 44 : 18;
        tx = W / 2 + (c - (inRow - 1) / 2) * g2 - S / 2; ty = (cfg.top ? 26 + r * (S + foot) : H - S - foot - r * (S + foot + 6)) - lv * S * 0.16;
      } else if (cfg.look === "orbit") {
        const R = Math.min(W, H) / 2 - S * 0.95, a = spin + i / Math.max(1, n) * Math.PI * 2; tx = W / 2 + Math.cos(a) * R * (1 + lv * 0.08) - S / 2; ty = H / 2 + Math.sin(a) * R * (1 + lv * 0.08) - S / 2 - 8;
      } else if (cfg.look === "list") {
        const x0 = cfg.side === "left" ? 32 : W - Math.min(330, W - 32) + 0; tx = x0; ty = 16 + 48 + i * (S + 10); k = 0.2;
      } else {
        w.vx += (Math.random() - 0.5) * 0.05; w.vy += (Math.random() - 0.5) * 0.05; const sp = Math.hypot(w.vx, w.vy) || 1, want = 0.35 + bass * 1.6; w.vx *= 1 + (want / sp - 1) * 0.05; w.vy *= 1 + (want / sp - 1) * 0.05;
        if (!w.placed) { w.x = 40 + Math.random() * Math.max(1, W - S - 80); w.y = 60 + Math.random() * Math.max(1, H - S - 120); }
        for (const o of list) if (o !== w) { const dx = w.x - o.x, dy = w.y - o.y, d = Math.hypot(dx, dy) || 1; if (d < S * 1.35) { w.vx += dx / d * 0.09; w.vy += dy / d * 0.09; } }
        w.x += w.vx; w.y += w.vy; if (w.x < 8) w.vx = Math.abs(w.vx); if (w.x > W - S - 8) w.vx = -Math.abs(w.vx); if (w.y < 60) w.vy = Math.abs(w.vy); if (w.y > H - S - 44) w.vy = -Math.abs(w.vy);
        tx = w.x; ty = w.y;
      }
      if (!w.placed && cfg.look !== "float") { w.x = tx; w.y = ty; }
      w.placed = true; w.x += (tx - w.x) * k; w.y += (ty - w.y) * k;
      const tilt = playing && cfg.look !== "list" ? Math.sin(now / 260 + w.n * 1.7) * 5 * (0.3 + bass) : 0, sc = 1 + lv * (cfg.look === "list" ? 0.05 : 0.12);
      w.el.style.transform = `translate(${w.x.toFixed(1)}px,${(w.y + w.hop).toFixed(1)}px) rotate(${tilt.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
      w.el.style.setProperty("--g", (0.12 + lv * 0.75).toFixed(2));
    });
    if (panel.isConnected) panel.style.height = 48 + n * (S + 10) + 14 + "px";
    if (cfg.look === "orbit") hub.style.scale = String(1 + bass * 0.12);
    if (more.textContent) { if (cfg.look === "list") { more.style.top = 16 + 48 + n * (S + 10) + 24 + "px"; more.style[cfg.side] = "16px"; } else { more.style.right = "16px"; more.style[cfg.look === "row" && !cfg.top ? "bottom" : "top"] = "12px"; } }
  }
  // in the list, names sit beside the picture instead of under it
  if (cfg.look === "list") { const st = new CSSStyleSheet(); st.replaceSync(".p .nm{display:block!important;top:50%;left:calc(100% + 14px);transform:translateY(-50%);background:none!important;color:#fff!important;font-size:17px;max-width:220px;padding:0}.say{bottom:auto;top:50%;left:calc(100% + 14px);translate:0 -50%;max-width:min(380px,70vw)}.say::after{top:50%;left:-7px;margin:-8px 0 0;border-color:transparent #fff transparent transparent;border-width:8px 8px 8px 0}"); document.adoptedStyleSheets = [st]; }
  requestAnimationFrame(frame);

  if (cfg.demo) {
    const tint = i => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><rect width='120' height='120' fill='hsl(${i * 57 % 360},70%,48%)'/><circle cx='60' cy='48' r='22' fill='#fff' fill-opacity='.9'/><ellipse cx='60' cy='112' rx='38' ry='34' fill='#fff' fill-opacity='.9'/></svg>`);
    const folks = ["pixelpanda", "Synthia", "bass_goblin", "NightOwl77", "coffee_cat", "Luma", "moss", "tato"].map((name, i) => ({ id: "d" + i, name, avatar: tint(i), muted: i === 3, deaf: false, live: i === 5, dj: false }));
    const lines = ["this drop is insane", "who added this??", "turn it up 🔊", "my dog is dancing", "play it again", "ok this one's a banger", "same time tomorrow?"];
    let k = 0, n = 5; const crew = () => { const l = folks.slice(0, n).map((m, i) => ({ ...m, dj: i === Math.floor(k / 5) % n })); onCrew({ on: true, channel: "Lounge", total: l.length, people: l }); };
    crew(); setInterval(() => { k++; if (k % 4 === 0) n = 4 + (k / 4) % 5; crew(); const m = folks[k % n]; onSay(k % 3 === 2 ? { ...m, kind: "react", text: ["🔥", "💜", "🎉"][k % 9 / 3 | 0] } : { ...m, kind: "msg", text: lines[k % lines.length] }); }, 2400);
    onNp({ on: true, playing: true, thumb: tint(4) });
    setInterval(() => { VizKit.fakeLevels(aim, performance.now() / 1000); fresh = performance.now(); }, 40);
  } else if (cfg.token) {
    const es = VizKit.live(`/api/overlay/stream?token=${encodeURIComponent(cfg.token)}&viz=1&crew=1`), on = (name, fn) => es.addEventListener(name, ev => { try { fn(JSON.parse(ev.data)); } catch { /* skip */ } });
    on("np", onNp); on("viz", onViz); on("crew", onCrew); on("say", onSay);
  }
})();
