// Starting soon, be right back and thanks for watching, set in one of the Arcade's worlds. ?mode=starting|brb|ending, ?scene= a world,
// ?min= minutes to count down (it starts over each time the scene opens) or ?at=19:30, ?title= ?sub= ?foot=, ?channel= shows chat.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search), $ = id => document.getElementById(id), demo = q.has("demo"), mode = ["starting", "brb", "ending"].includes(q.get("mode")) ? q.get("mode") : "starting", channel = ChatKit.channelOf(q), words = (k, d, n) => (q.has(k) ? q.get(k).slice(0, n) : d);
  const [T, S] = { starting: ["Starting soon", "Grab a drink and find a good seat"], brb: ["Be right back", "Don't touch the controller"], ending: ["Thanks for watching", "See you next time"] }[mode];
  $("title").textContent = words("title", T, 60); $("sub").textContent = words("sub", S, 120); const foot = words("foot", "", 160); if (foot) { $("foot").textContent = foot; $("foot").hidden = false; }
  document.body.classList.toggle("mid", q.get("layout") === "mid");
  // the world behind is the visualizer: with a link to your music it moves to that, without one it keeps a quiet beat of its own
  const w = new URLSearchParams({ scene: /^[a-z0-9]{2,20}$/.test(q.get("scene") || "") ? q.get("scene") : { starting: "deskrun", brb: "snowchoir", ending: "skyway" }[mode], text: "0" }); if (/^[a-z]{2,20}$/.test(q.get("pal") || "")) w.set("pal", q.get("pal")); if (q.get("streamify")) w.set("streamify", q.get("streamify")); else if (q.get("token")) w.set("token", q.get("token")); else w.set("demo", "1"); if (q.get("cycle")) { w.set("cycle", q.get("cycle")); w.set("mix", "ours"); } $("world").src = "/visualizer?" + w;

  // the countdown, one tile a digit
  const min = Number(q.get("min")), at = /^(\d{1,2}):(\d{2})$/.exec(q.get("at") || ""); let end = 0;
  if (at) { const d = new Date(); d.setHours(Number(at[1]) % 24, Number(at[2]) % 60, 0, 0); if (d < Date.now() - 6 * 3600e3) d.setDate(d.getDate() + 1); end = d.getTime(); } else if (min > 0) end = Date.now() + Math.min(600, min) * 60e3; else if (demo && mode !== "ending" && !q.has("min")) end = Date.now() + 299e3;
  let was = "";
  function tick() {
    const left = Math.ceil((end - Date.now()) / 1000), c = $("clock"); if (left <= 0) { if (was !== "done") { was = "done"; const e = document.createElement("span"); e.textContent = mode === "brb" ? "Any second now" : "Here we go"; c.className = "soon"; c.replaceChildren(e); } return; }
    const h = Math.floor(left / 3600), t = `${h ? h + ":" : ""}${String(Math.floor(left % 3600 / 60)).padStart(h ? 2 : 1, "0")}:${String(left % 60).padStart(2, "0")}`;
    if (t.length !== was.length) { c.className = ""; c.replaceChildren(...[...t].map(x => { const e = document.createElement("span"); if (x === ":") e.className = "c"; e.textContent = x; return e; })); }
    else [...t].forEach((x, i) => { const e = c.children[i]; if (e.textContent !== x) { e.textContent = x; e.classList.remove("flip"); void e.offsetWidth; e.classList.add("flip"); } }); was = t;
  }
  if (end) { $("clock").hidden = false; tick(); setInterval(tick, 250); }

  // chat on the right; on the way out it's everyone who talked while this scene was up
  const seen = new Map(), list = $("chat"), COLORS = ["#ffb02e", "#5bc8f5", "#4cd7a0", "#ff8a7a", "#c9a4ff"], hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  function say(login, name, text, t) {
    if (mode === "ending") { if (!seen.has(login)) { seen.set(login, name); roll(); } return; } if (/^!/.test(text)) return;
    const li = document.createElement("li"), b = document.createElement("b"); li.dataset.user = login; li.dataset.id = t.id || ""; b.textContent = name; b.style.color = COLORS[hash(login) % 5]; li.append(b, ...ChatKit.words(text.slice(0, 220), t.emotes)); list.append(li); while (list.children.length > 5) list.firstChild.remove(); setTimeout(() => { li.classList.add("off"); setTimeout(() => li.remove(), 600); }, 40000);
  }
  let roller = null, y = 0; function roll() { if (!roller) { roller = document.createElement("div"); $("thanks").append(roller); $("thanks").hidden = false; y = innerHeight * 0.5; let last = performance.now(); const go = now => { y -= (now - last) * 0.045; last = now; if (y < -roller.offsetHeight) y = innerHeight; roller.style.transform = `translateY(${y.toFixed(1)}px)`; requestAnimationFrame(go); }; requestAnimationFrame(go); } const s = document.createElement("small"); s.textContent = "Thanks for hanging out"; roller.replaceChildren(s, ...[...seen.values()].slice(-400).map(n => { const e = document.createElement("span"); e.textContent = n; return [e, document.createElement("br")]; }).flat()); }
  if (q.get("chat") === "0") return;
  if (demo) { const F = [["Mapleleaf", "first!! hi everyone"], ["ToastyJay", "that track is so good"], ["Nova", "are we finishing the boss tonight?"], ["BigDonk", "brb getting snacks Kappa", "25:20-24"], ["MochiBear", "hiii chat"], ["Zephyr", "the hamster is my favorite"], ["Riley", "let's gooo"], ["Sam_plays", "good evening all"]]; let i = 0; const go = () => { const [n, t, e] = F[i++ % F.length]; say(n.toLowerCase(), n, t, { emotes: e || "" }); }; for (let k = 0; k < 4; k++) go(); setInterval(go, 2600); }
  else ChatKit.chat(channel, { message: say, clear(user, id) { for (const li of [...list.children]) if (id ? li.dataset.id === id : !user || li.dataset.user === user) li.remove(); if (user && !id && seen.delete(user)) roll(); } });
})();
