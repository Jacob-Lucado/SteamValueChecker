// The Hometown card overlay: how the streamer's doing on the island, the storm run they're in, and a big moment when they pull something off.
// ?color=ff8800 changes the accent, ?away=1 keeps the card up when they aren't on the island, ?pops=1 shows the big moments and nothing else.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search), $ = id => document.getElementById(id), demo = q.get("demo") === "1", only = q.get("pops") === "1", away = q.get("away") === "1", seen = new Set(), line = [];
  if (/^[0-9a-f]{6}$/i.test(q.get("color") || "")) document.documentElement.style.setProperty("--a", "#" + q.get("color"));
  let shown = "", timer = 0, first = true, busy = false;
  const num = (v, name) => { const d = document.createElement("div"), s = document.createElement("strong"), l = document.createElement("small"); s.textContent = v; l.textContent = name; d.append(s, l); return d; };
  const SAY = { run: f => ["⚡", "Last one standing", `Storm run number ${f.n}`], level: f => ["🏝️", `Level ${f.n}`, f.rank || "In Hometown"], race: f => ["🥇", `Gold on ${f.race}`, f.time || ""], giant: f => ["💥", `${f.name} is down`, f.n > 1 ? `${f.n} giants so far` : "Their first giant"], boss: f => ["👑", `Beat ${f.name}`, "One of the big ones"], planet: f => ["🪐", `Finished ${f.name}`, f.perk ? `Got ${f.perk.toLowerCase()}, ${f.n} of 12 planets` : `${f.n} of 12 planets`] };
  function next() { if (busy || !line.length) return; busy = true; const [i, t, s] = line.shift(), p = $("pop"); $("pi").textContent = i; $("pt").textContent = t; $("ps").textContent = s; $("c").classList.add("off"); p.hidden = false; setTimeout(() => { p.hidden = true; $("c").classList.remove("off"); busy = false; setTimeout(next, 500); }, 7000); }
  function draw(d) {
    for (const f of d.feats || []) { const k = f.at + (f.what || ""); if (seen.has(k)) continue; seen.add(k); if (!first && SAY[f.what]) line.push(SAY[f.what](f)); } first = false; next();
    const card = $("c"); if (only || !d.on && !away) { card.hidden = true; shown = ""; return; } card.hidden = false;
    const r = d.on && d.run && !d.run.over ? d.run : null, key = r ? "run" : "isle"; if (key !== shown) { shown = key; card.classList.add("off"); if (!busy) requestAnimationFrame(() => card.classList.remove("off")); }
    $("title").textContent = r ? (r.drop ? "Dropping in" : "Storm run") : `Level ${d.level}${d.rank ? ` ${d.rank}` : ""}`;
    $("line").textContent = !d.on ? "Not on the island right now" : r ? (r.drop ? "Everybody's getting ready" : `${r.left} of ${r.of} still in it`) : d.race ? `Racing ${d.race}` : [d.place && `At ${d.place}`, d.event && `${d.event} is on`].filter(Boolean).join(". ") || "On the island";
    $("fill").style.width = `${Math.max(3, Math.min(100, r ? (r.of ? r.left / r.of * 100 : 100) : d.have / (d.need || 1) * 100))}%`;
    $("nums").replaceChildren(...(r ? [num(r.left || "", "left"), num(r.kills, r.kills === 1 ? "knockout" : "knockouts")].filter(e => e.firstChild.textContent) : d.wins ? [num(d.wins, d.wins === 1 ? "win" : "wins")] : []));
    const f = $("img"), box = f.parentNode; box.classList.toggle("none", !d.face); if (d.face && f.getAttribute("src") !== d.face) f.src = d.face;
  }
  async function look() {
    let wait = 5000;
    try {
      const res = await fetch("/api/public/towncard?k=" + encodeURIComponent(q.get("k") || ""), { cache: "no-store" }), d = await res.json();
      if (res.ok) { $("err").hidden = true; draw(d); if (!d.on) wait = 12000; } else if (res.status === 404) { $("c").hidden = true; $("err").textContent = d.error; $("err").hidden = false; wait = 60000; } else wait = 20000;
    } catch { wait = 15000; } // offline for a moment: keep what's there
    clearTimeout(timer); timer = setTimeout(look, wait);
  }
  if (demo) {
    const base = { on: true, level: 24, rank: "Trailblazer", have: 640, need: 900, wins: 3, place: "Hometown Plaza", event: "", race: "", run: null, feats: [], face: "/town/chars/rook.webp" }, S = [base, { ...base, run: { drop: false, left: 7, of: 24, kills: 4 } }, { ...base, feats: [{ at: 1, what: "giant", name: "Old Grinder", n: 2 }] }]; let i = 0;
    const f = () => { const s = S[i++ % S.length]; if (s.feats.length) s.feats[0].at = Date.now(); draw(s); }; f(); setInterval(f, 5000);
  } else look();
})();
