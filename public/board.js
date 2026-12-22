/* global VizKit */
// Top requesters this stream: a live leaderboard of who's asked for the most songs, rows sliding into place as it changes.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const cfg = {
    sfy: /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", token: (q.get("token") || "").slice(0, 200), demo: q.has("demo") && q.get("demo") !== "0",
    n: Math.max(3, Math.min(10, Number(q.get("n")) || 5)), pos: ["tl", "tr", "bl", "br"].includes(q.get("pos")) ? q.get("pos") : "tl",
    pal: q.get("pal") in VizKit.PALETTES ? q.get("pal") : "midnight", title: (q.get("title") || "Top requesters").slice(0, 40), clear: q.get("bg") === "clear"
  };
  const P = VizKit.PALETTES[cfg.pal], css = document.documentElement.style, body = document.body, list = document.getElementById("list");
  css.setProperty("--a", P[0]); css.setProperty("--b", P[1]); body.classList.add(cfg.pos); if (cfg.clear) body.classList.add("clear");
  document.getElementById("title").textContent = cfg.title;
  if (cfg.token) document.getElementById("empty").textContent = "No requests yet. Add a song to get on the board.";
  const rows = new Map(); // name -> li
  function draw(top) {
    top = top.slice(0, cfg.n);
    document.getElementById("empty").hidden = top.length > 0;
    list.style.height = top.length * 44 + "px";
    const max = Math.max(1, ...top.map(x => x.n)), keep = new Set(top.map(x => x.name));
    for (const [k, li] of rows) if (!keep.has(k)) { li.style.opacity = "0"; setTimeout(() => li.remove(), 400); rows.delete(k); }
    top.forEach((x, i) => {
      let li = rows.get(x.name);
      if (!li) {
        li = document.createElement("li"); li.innerHTML = '<span class="rk"></span><div class="nm"><i></i><span></span></div><span class="n"></span>';
        li.querySelector(".nm span").textContent = x.name; li.style.transform = `translateY(${top.length * 44}px)`; li.style.opacity = "0"; list.append(li); rows.set(x.name, li);
      }
      const n = li.querySelector(".n");
      if (n.textContent && n.textContent !== String(x.n)) { li.classList.remove("bump"); requestAnimationFrame(() => li.classList.add("bump")); }
      n.textContent = String(x.n); li.querySelector(".rk").textContent = String(i + 1); li.className = li.className.replace(/\br\d\b/g, "").trim() + " r" + (i + 1);
      li.querySelector(".nm i").style.width = (x.n / max * 100).toFixed(1) + "%";
      requestAnimationFrame(() => { li.style.transform = `translateY(${i * 44}px)`; li.style.opacity = "1"; });
    });
  }
  if (cfg.demo) {
    const people = { pixelpanda: 4, Synthia: 3, bass_goblin: 2, NightOwl77: 2, coffee_cat: 1, Luma: 1 };
    const tick = () => { const names = Object.keys(people); people[names[Math.floor(Math.random() * names.length)]]++; draw(Object.entries(people).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n)); };
    tick(); setInterval(tick, 2500);
  } else if (cfg.sfy || cfg.token) {
    const load = async () => { try { const r = await fetch(cfg.token ? `/api/overlay/recap?token=${encodeURIComponent(cfg.token)}` : `/streamify/recap?sid=${encodeURIComponent(cfg.sfy)}`, { cache: "no-store" }); if (r.ok) draw((await r.json()).requesters || []); } catch { /* next time */ } };
    load(); setInterval(load, 20000);
  }
})();
