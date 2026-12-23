// The game card overlay: the game Lucado Booster sees on the streamer's PC, how long they've been in it and how it runs.
// With no game open it shows the PC's parts. ?style=bar is a slim one, ?color=ff8800 changes the accent, ?hide=fps,temp,specs,time leaves parts out.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search), $ = id => document.getElementById(id), hide = new Set((q.get("hide") || "").split(",")), demo = q.get("demo") === "1";
  document.body.classList.toggle("bar", q.get("style") === "bar");
  if (/^[0-9a-f]{6}$/i.test(q.get("color") || "")) document.documentElement.style.setProperty("--a", "#" + q.get("color"));
  let shown = "", since = 0, last = null, timer = 0;
  const span = ms => { const m = Math.floor(ms / 60000); return m < 1 ? "Just started" : m < 60 ? `${m} min in` : `${Math.floor(m / 60)} h ${m % 60} min in`; };
  const num = (v, name) => { const d = document.createElement("div"), s = document.createElement("strong"), l = document.createElement("small"); s.textContent = v; l.textContent = name; d.append(s, l); return d; };
  function draw(d) {
    last = d; const g = d.game, r = hide.has("specs") ? null : d.rig, card = $("c"), key = g ? "g" + g.title : r ? "r" + r.gpu + r.cpu : "";
    const put = () => {
      card.hidden = !key; card.classList.remove("off"); if (!key) return;
      if (g) {
        since = Date.now() - g.for; $("title").textContent = g.title; $("line").textContent = hide.has("time") ? "" : span(g.for);
        $("nums").replaceChildren(...(hide.has("fps") || !g.fps ? [] : [num(g.fps, "FPS"), ...(g.low ? [num(g.low, "1% low")] : [])]), ...(hide.has("temp") || !g.temp ? [] : [num(g.temp + "°", "GPU")]));
      } else { since = 0; $("title").textContent = r.gpu || r.cpu || "This PC"; $("line").textContent = [r.gpu ? r.cpu : "", r.ramGB ? r.ramGB + " GB RAM" : "", r.screen].filter(Boolean).join(", "); $("nums").replaceChildren(); }
    };
    if (key === shown) return put();
    shown = key; card.classList.add("off");
    setTimeout(() => { const art = $("art"), img = $("img"), id = g && g.appid; art.classList.toggle("none", !id); if (id) { const from = f => `https://cdn.akamai.steamstatic.com/steam/apps/${id}/${f}.jpg`; img.onerror = () => { if (img.src.endsWith("header.jpg")) art.classList.add("none"); else img.src = from("header"); }; img.src = from("capsule_616x353"); } else img.removeAttribute("src"); put(); }, card.hidden ? 0 : 450);
  }
  setInterval(() => { if (since && last?.game && !hide.has("time")) $("line").textContent = span(Date.now() - since); }, 20000);
  async function look() {
    let wait = 6000;
    try {
      const res = await fetch("/api/public/gamecard?k=" + encodeURIComponent(q.get("k") || ""), { cache: "no-store" }), d = await res.json();
      if (res.ok) { $("err").hidden = true; draw(d); } else if (res.status === 404) { $("c").hidden = true; shown = ""; $("err").textContent = d.error; $("err").hidden = false; wait = 60000; } else wait = 20000;
    } catch { wait = 15000; } // offline for a moment: keep what's there
    clearTimeout(timer); timer = setTimeout(look, wait);
  }
  if (demo) { let n = 141; const f = () => draw({ game: { title: "Hades II", appid: 1145350, for: 47 * 60000, fps: n = 134 + Math.floor(Math.random() * 14), low: 98, temp: 64 }, rig: null }); f(); setInterval(f, 3000); } else look();
})();
