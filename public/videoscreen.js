/* global VizKit */
// The Video screen: the video a viewer asked for in Streamify, or the video of the YouTube Music song that's on. The sound comes
// from Streamify or the music app on the streamer's PC, so this one is always muted and only follows along.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search), $ = id => document.getElementById(id), css = document.documentElement.style;
  const P = VizKit.PALETTES[q.get("pal")] || VizKit.PALETTES.midnight; css.setProperty("--a", P[0]); css.setProperty("--b", P[1]); css.setProperty("--card", P[2]);
  const LOOKS = ["frame", "neon", "tv", "cinema", "polaroid", "arcade", "glass", "plain"], look = q.get("frame") === "0" ? "plain" : LOOKS.includes(q.get("look")) ? q.get("look") : "frame"; document.body.classList.add(look);
  if (q.get("back") === "1") document.body.classList.add("back"); if (q.get("bar") === "0") document.body.classList.add("nobar");
  const IN = { drop: "drop", slide: "slide", flip: "flip", pop: "pop" }[q.get("in")] || "pop"; document.body.classList.add("in-" + IN);
  const want = q.get("show") === "asked" ? v => !v.song : q.get("show") === "music" ? v => v.song : () => true;
  let id = "", frame = null, now = null, off = 0, over = ""; // over: this one ended early or YouTube won't show it here
  let there = null, thereAt = 0, state = -1, rate = 1, lead = 350, jumped = 0, judge = 0, long = 0; // where the picture is, when that was, and how long a jump takes here
  const YT = "https://www.youtube-nocookie.com", say = (func, ...args) => frame?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), YT);
  const should = () => now ? now.at + (now.playing ? Date.now() - now.since : 0) : 0, is = () => there + (state === 1 ? (Date.now() - thereAt) * rate : 0); // ms

  function open(v) {
    id = v.id; there = null; state = -1; rate = 1; jumped = 0; judge = 0; long = 0; $("pic").replaceChildren(); frame = null;
    if (q.has("demo")) { const d = document.createElement("div"); d.className = "demo"; d.textContent = "▶"; $("pic").append(d); return; }
    frame = document.createElement("iframe"); frame.allow = "autoplay; encrypted-media"; frame.title = "Video"; frame.referrerPolicy = "strict-origin-when-cross-origin"; // YouTube needs to know which site shows it
    frame.src = `${YT}/embed/${encodeURIComponent(v.id)}?enablejsapi=1&autoplay=1&mute=1&controls=0&rel=0&playsinline=1&iv_load_policy=3&start=${Math.floor(should() / 1000)}&origin=${encodeURIComponent(location.origin)}`;
    const mine = frame; frame.onload = () => { let n = 0; const t = setInterval(() => { if (frame !== mine || there !== null || n++ > 20) return clearInterval(t); mine.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), YT); }, 250); };
    $("pic").append(frame);
  }
  // the glow behind it is the video's own picture, blurred. The video itself is never covered or changed.
  let glow = "";
  function behind(v) { if (!document.body.classList.contains("back")) return; $("back").classList.add("on"); if (v === glow) return; glow = v; if (q.has("demo")) return; const img = new Image(); img.alt = ""; img.onload = () => { if (glow !== v) return; const old = $("back").querySelector("img"); $("back").append(img); requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add("on"))); if (old) setTimeout(() => old.remove(), 1200); }; img.src = `https://i.ytimg.com/vi/${encodeURIComponent(v)}/hqdefault.jpg`; }
  setInterval(() => { const at = q.has("demo") ? (Date.now() % 7000) / 7000 : long > 0 && now ? Math.min(1, Math.max(0, should() / long)) : 0; css.setProperty("--at", at.toFixed(4)); }, 250);
  function show(v) {
    if (v && v.id !== over) over = "";
    if (!v || !want(v) || over) { $("screen").classList.remove("in"); $("back").classList.remove("on"); now = null; clearTimeout(off); off = setTimeout(() => { if (!now) { $("pic").replaceChildren(); frame = null; id = ""; } }, 700); return; }
    const was = now; now = v; clearTimeout(off);
    if (v.id !== id) open(v); else if (was && was.playing !== v.playing) say(v.playing ? "playVideo" : "pauseVideo");
    $("title").textContent = v.title; $("who").textContent = v.who ? `for ${v.who}` : ""; $("skip").textContent = v.need ? `Skip it? ${v.votes} of ${v.need}` : ""; $("screen").classList.add("in"); behind(v.id);
  }
  addEventListener("message", e => {
    if (e.origin !== YT || !frame || e.source !== frame.contentWindow) return;
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.event === "onError" || m.info?.playerState === 0 && now?.song) { over = id; show(null); return; }
    if (m.info?.duration > 0) long = m.info.duration * 1000;
    if (typeof m.info?.playerState === "number") { if (state === 1 && m.info.playerState !== 1 && there !== null) { there = is(); thereAt = Date.now(); } state = m.info.playerState; }
    if (typeof m.info?.currentTime === "number") { const t = m.info.currentTimeLastUpdated_ * 1000; there = m.info.currentTime * 1000; thereAt = Math.abs(Date.now() - t) < 5000 ? t : Date.now(); }
  });
  const pace = r => { if (r !== rate) { there = is(); thereAt = Date.now(); rate = r; say("setPlaybackRate", r); } };
  // Keeps the picture with the music. A little off gets caught up by playing a touch faster or slower, which nobody sees without sound.
  // More than that jumps, and each jump learns how long the next one will take, so it lands where it should.
  setInterval(() => {
    if (!now || !frame || there === null) return;
    if (!now.playing) { if (state === 1) say("pauseVideo"); return; }
    if (state === 2 || state === 5 || state === -1) { say("playVideo"); return; }
    if (state !== 1) return; // still loading
    const d = should() - is(), t = Date.now();
    if (judge && t > judge) { judge = 0; if (Math.abs(d) < 4000) lead = Math.max(0, Math.min(2500, lead + d * 0.8)); }
    if (Math.abs(d) > 1200) { if (t - jumped < 3000) return; pace(1); const to = should() + lead; say("seekTo", Math.max(0, to) / 1000, true); jumped = t; judge = t + 1800; return; }
    if (judge) return;
    if (rate !== 1 ? Math.abs(d) < 30 || (d > 0) !== (rate > 1) : Math.abs(d) < 80) pace(1); else pace(d > 0 ? 1.25 : 0.75);
  }, 200);

  if (q.has("demo")) { VizKit.listen(document.body, null, { demo: true }); let on = true; const go = () => { show(on ? { id: "demo", at: 0, since: Date.now(), playing: true, title: "The funniest thing I've seen all week", who: "pixelpanda", song: false, votes: 2, need: 5 } : null); on = !on; }; go(); setInterval(go, 7000); return; }
  const sid = /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : ""; if (!sid || !window.EventSource) return;
  // The app says when it measured. On the same PC that beats any delay on the way here. On another one its clock may be off, so then the time on the way counts.
  const es = VizKit.live(`/streamify/live?crowd=1&viz=1&sid=${encodeURIComponent(sid)}`);
  VizKit.listen(document.body, es, { local: true, port: q.get("lp"), delay: 260, playing: () => Boolean(now?.playing) }); // the frame glows on the beat, the video is left alone
  es.addEventListener("crowd", ev => { try { const d = JSON.parse(ev.data), v = d.video, age = d.age || 0, own = v?.t ? Date.now() - v.t : -1; show(v ? { ...v, since: own >= 0 && Math.abs(own - age) < 2500 ? v.t : Date.now() - age } : null); } catch { /* skip */ } });
  // the overlay studio can show one here too
  addEventListener("message", e => { if (e.origin === location.origin && e.source === parent && e.data?.svc === "video") show(e.data.video ? { ...e.data.video, since: Date.now() } : null); });
})();
