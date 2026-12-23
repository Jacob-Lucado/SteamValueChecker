/* global VizKit */
// The Video screen: the video a viewer asked for in Streamify, or the video of the YouTube Music song that's on. The sound comes
// from Streamify or the music app on the streamer's PC, so this one is always muted and only follows along.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search), $ = id => document.getElementById(id), css = document.documentElement.style;
  const P = VizKit.PALETTES[q.get("pal")] || VizKit.PALETTES.midnight; css.setProperty("--a", P[0]); css.setProperty("--b", P[1]); css.setProperty("--card", P[2]);
  if (q.get("frame") === "0") document.body.classList.add("plain");
  const want = q.get("show") === "asked" ? v => !v.song : q.get("show") === "music" ? v => v.song : () => true;
  let id = "", frame = null, now = null, at = 0, there = null, thereAt = 0, off = 0, over = ""; // over: this one ended early or YouTube won't show it here
  const YT = "https://www.youtube-nocookie.com", say = (func, ...args) => frame?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), YT);
  const should = () => now ? now.at + (now.playing ? performance.now() - at : 0) : 0; // ms

  function open(v) {
    id = v.id; there = null; $("pic").replaceChildren(); frame = null;
    if (q.has("demo")) { const d = document.createElement("div"); d.className = "demo"; d.textContent = "▶"; $("pic").append(d); return; }
    frame = document.createElement("iframe"); frame.allow = "autoplay; encrypted-media"; frame.title = "Video"; frame.referrerPolicy = "strict-origin-when-cross-origin"; // YouTube needs to know which site shows it
    frame.src = `${YT}/embed/${encodeURIComponent(v.id)}?enablejsapi=1&autoplay=1&mute=1&controls=0&rel=0&playsinline=1&iv_load_policy=3&start=${Math.floor(should() / 1000)}&origin=${encodeURIComponent(location.origin)}`;
    const mine = frame; frame.onload = () => { let n = 0; const t = setInterval(() => { if (frame !== mine || there !== null || n++ > 20) return clearInterval(t); mine.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), YT); }, 250); };
    $("pic").append(frame);
  }
  function show(v) {
    if (v && v.id !== over) over = "";
    if (!v || !want(v) || over) { $("screen").classList.remove("in"); now = null; clearTimeout(off); off = setTimeout(() => { if (!now) { $("pic").replaceChildren(); frame = null; id = ""; } }, 700); return; }
    const was = now; now = v; at = performance.now(); clearTimeout(off);
    if (v.id !== id) open(v); else if (was && was.playing !== v.playing) say(v.playing ? "playVideo" : "pauseVideo");
    $("title").textContent = v.title; $("who").textContent = v.who ? `for ${v.who}` : ""; $("screen").classList.add("in");
  }
  addEventListener("message", e => {
    if (e.origin !== YT || !frame || e.source !== frame.contentWindow) return;
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.event === "onError" || m.info?.playerState === 0 && now?.song) { over = id; show(null); return; }
    if (typeof m.info?.currentTime === "number") { there = m.info.currentTime * 1000; thereAt = performance.now(); }
  });
  // YouTube tells the time a few times a second. More than a second apart gets put right.
  setInterval(() => { if (!now || there === null) return; const is = there + (now.playing ? performance.now() - thereAt : 0), to = should(); if (Math.abs(is - to) > 1000) { say("seekTo", to / 1000, true); there = to; thereAt = performance.now(); } if (now.playing) say("playVideo"); }, 3000);

  if (q.has("demo")) { let on = true; const go = () => { show(on ? { id: "demo", at: 0, playing: true, title: "The funniest thing I've seen all week", who: "pixelpanda", song: false } : null); on = !on; }; go(); setInterval(go, 7000); return; }
  const sid = /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : ""; if (!sid || !window.EventSource) return;
  VizKit.live(`/streamify/live?crowd=1&sid=${encodeURIComponent(sid)}`).addEventListener("crowd", ev => { try { const d = JSON.parse(ev.data), v = d.video; show(v ? { ...v, at: v.at + (v.playing ? d.age || 0 : 0) } : null); } catch { /* skip */ } });
})();
