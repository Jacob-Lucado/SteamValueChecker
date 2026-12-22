/* global VizKit */
// The Crowd stage: the music quiz with its letter boxes, walk-ups and boss fights from Streamify's Crowd page, on stream.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search), $ = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const P = VizKit.PALETTES[q.get("pal")] || VizKit.PALETTES.midnight, css = document.documentElement.style;
  css.setProperty("--a", P[0]); css.setProperty("--b", P[1]); css.setProperty("--card", VizKit.alpha(P[2], 0.93));
  if (q.get("side") === "left") document.body.classList.add("left");
  if (q.get("quiz") === "bottom") document.body.classList.add("qbottom");
  const root = document.getElementById("root");

  // ----- the quiz -----
  const quiz = $("div", "quiz card"), qh = $("div", "head"), qName = $("b", "", "Name that tune"), qRound = $("span"), slots = $("div", "slots"), time = $("div", "time"), bar = $("i"), hint = $("div", "hint"), got = $("div", "got"), board = $("div", "board");
  qh.append(qName, qRound); time.append(bar); quiz.append(qh, slots, time, hint, got, board); root.append(quiz);
  let qEnd = 0, qAll = 1, qShown = "";
  function drawSlots(text, open) {
    const key = text + open; if (key === qShown) return; qShown = key;
    slots.replaceChildren(); slots.classList.toggle("open", open); slots.classList.toggle("small", text.length > 24);
    let n = 0;
    for (const w of text.split(/\s+/).filter(Boolean)) {
      const word = $("div", "word");
      for (const ch of w) { const blank = ch === "_", letter = /[\p{L}\p{N}]/u.test(ch); const s = $("div", "slot" + (blank ? "" : letter ? " s" : " p"), blank ? "" : ch); s.style.animationDelay = (n++ * 35) + "ms"; word.append(s); }
      slots.append(word);
    }
  }
  function onQuiz(s, age) {
    quiz.classList.toggle("in", Boolean(s)); if (!s) return;
    qRound.textContent = `Song ${s.round} of ${s.of}`;
    const a = s.said; drawSlots(a ? a.title : s.blanks, Boolean(a));
    time.hidden = Boolean(a); qEnd = Date.now() + s.left - age; qAll = s.all || 1;
    hint.textContent = a ? "" : s.hint || "Type the song's name in chat"; hint.hidden = Boolean(a);
    got.replaceChildren(); got.hidden = !a;
    if (a) { if (a.cover) { const i = $("img"); i.src = a.cover; i.alt = ""; i.referrerPolicy = "no-referrer"; got.append(i); } const t = $("div"); t.append($("b", "", a.who ? `${a.who} got it! +${a.points}` : "Nobody got it"), $("span", "", a.artist ? `by ${a.artist}` : "")); got.append(t); }
    board.replaceChildren(...s.board.map(([n, p], i) => $("span", "", `${i + 1}. ${n}  ${p}`)));
  }

  // ----- walk-ups -----
  let walkId = "", walkT = 0;
  function onWalk(w, age) {
    if (!w || w.id === walkId || age > 6000) return;
    walkId = w.id; clearTimeout(walkT); document.querySelector(".walk")?.remove();
    const e = $("div", "walk in"), t = $("div", "txt"); t.append($("small", "", w.hello || "Making their entrance"), $("b", "", w.name)); e.append($("div", "beam"), $("div", "beam two"), t); root.append(e);
    walkT = setTimeout(() => { e.classList.add("out"); setTimeout(() => e.remove(), 500); }, Math.min(12, w.seconds) * 1000);
  }

  // ----- bosses: four of our own, drawn from plain shapes -----
  const NS = "http://www.w3.org/2000/svg";
  const S = (t, a, ...k) => { const e = document.createElementNS(NS, t); for (const [n, v] of Object.entries(a)) e.setAttribute(n, v); e.append(...k); return e; };
  const R = (x, y, w, h, r, f, o = {}) => S("rect", { x, y, width: w, height: h, rx: r, fill: f, ...o }), C = (x, y, r, f, o = {}) => S("circle", { cx: x, cy: y, r, fill: f, ...o }), D = (d, f, o = {}) => S("path", { d, fill: f, ...o });
  const line = (d, c, w) => D(d, "none", { stroke: c, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" });
  const eye = (x, y, r, c) => S("g", {}, C(x, y, r, "#fff"), C(x + r * 0.15, y + r * 0.2, r * 0.5, c), C(x + r * 0.35, y, r * 0.16, "#fff"));
  const DRAW = [
    // a cassette with a temper
    () => [line("M70 250 L28 300 M330 250 L372 300", "#2b2350", 24), R(52, 110, 296, 200, 26, "#6b4ce6"), R(52, 110, 296, 46, 24, "#8a6cff"), R(84, 172, 232, 78, 39, "#1a1433"), C(136, 211, 30, "#f4efff"), C(264, 211, 30, "#f4efff"), C(140, 216, 13, "#ff3d6e"), C(260, 216, 13, "#ff3d6e"),
      line("M100 160 L164 184 M300 160 L236 184", "#1a1433", 13), D("M120 310 L148 266 H252 L280 310 Z", "#4a32b0"), D("M162 292 l11 -15 l11 15 l11 -15 l11 15 l11 -15 l11 15 l11 -15 l11 15", "none", { stroke: "#fff", "stroke-width": 6, "stroke-linejoin": "round" }), D("M92 112 L74 62 L124 110 Z M308 112 L326 62 L276 110 Z", "#ffcf4d"), R(110, 306, 52, 26, 12, "#2b2350"), R(238, 306, 52, 26, 12, "#2b2350")],
    // an old TV full of static
    () => [line("M160 96 L112 30 M240 96 L292 34", "#9fb3c8", 9), C(112, 30, 12, "#ff5d5d"), C(292, 34, 12, "#ff5d5d"), R(50, 92, 300, 228, 40, "#c2582d"), R(76, 116, 200, 172, 30, "#0d1b24"), ...[0, 1, 2, 3, 4, 5, 6].map(i => R(82 + (i * 37) % 60, 128 + i * 22, 80 + (i * 53) % 74, 7, 3, i % 2 ? "#5fe0d0" : "#2c7f86", { opacity: 0.55 })), eye(136, 186, 27, "#0d1b24"), eye(216, 186, 27, "#0d1b24"), line("M110 148 L158 164 M242 148 L196 164", "#5fe0d0", 10), D("M126 244 Q176 220 226 244 Q176 276 126 244 Z", "#ff3d6e"), C(312, 148, 17, "#ffe0a8"), C(312, 200, 17, "#ffe0a8"), R(296, 238, 32, 6, 3, "#7d3216"), R(296, 252, 32, 6, 3, "#7d3216"), line("M112 320 L92 352 M288 320 L308 352", "#7d3216", 19)],
    // the loading screen that never ends
    () => [...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return C(200 + Math.cos(a) * 146, 200 + Math.sin(a) * 146, 10 + i * 2.3, "#35d0ff", { opacity: 0.25 + i * 0.075 }); }), C(200, 200, 100, "#122b57"), C(200, 200, 100, "none", { stroke: "#35d0ff", "stroke-width": 7 }), C(200, 184, 47, "#fff"), C(207, 192, 26, "#ff8a1f"), C(207, 192, 12, "#1b1206"), C(216, 180, 7, "#fff"), line("M138 128 Q200 100 262 128", "#35d0ff", 13), line("M154 258 Q200 236 246 258", "#fff", 9)],
    // a speaker that swallowed the bass
    () => [D("M110 70 Q98 26 60 22 Q74 58 84 96 Z M290 70 Q302 26 340 22 Q326 58 316 96 Z", "#ffe27a"), R(76, 58, 248, 282, 34, "#1f8f5f"), R(94, 76, 212, 246, 24, "#0e3b2a"), eye(152, 128, 29, "#0e3b2a"), eye(248, 128, 29, "#0e3b2a"), line("M118 92 L178 110 M282 92 L222 110", "#7dffb8", 11), C(200, 236, 74, "#07221a"), C(200, 236, 74, "none", { stroke: "#7dffb8", "stroke-width": 8 }), D("M140 214 l15 22 l15 -22 l15 22 l15 -22 l15 22 l15 -22 l15 22 l15 -22", "none", { stroke: "#fff", "stroke-width": 7, "stroke-linejoin": "round" }), C(200, 264, 21, "#ff3d6e"), line("M76 210 L30 250 M324 210 L370 250", "#1f8f5f", 24)]
  ];
  const boss = $("div", "boss"), pic = S("svg", { viewBox: "0 0 400 400", "aria-hidden": "true" }), bb = $("div", "bar card"), bName = $("b"), hp = $("div", "hp"), slow = $("i", "slow"), nowBar = $("i", "now"), row = $("div", "row"), bLeft = $("span"), bTop = $("span"), how = $("div", "how", "Every message in chat is a hit"), endBox = $("div", "end");
  hp.append(slow, nowBar); row.append(bLeft, bTop); bb.append(bName, hp, row, how); boss.append(pic, bb, endBox); root.append(boss);
  let bossId = "", bEnd = 0, bossOver = false, lastHp = 0;
  function pop(name, d, big) {
    if (boss.querySelectorAll(".dmg").length > 14) return;
    const e = $("div", "dmg" + (big ? " big" : ""), big ? `${name} -${d}` : `-${d}`); e.style.left = (70 + Math.random() * 240) + "px"; e.style.top = (110 + Math.random() * 170) + "px"; boss.append(e); setTimeout(() => e.remove(), 1300);
  }
  function confetti() {
    for (let i = 0; i < 70; i++) {
      const b = $("div", "bit"); b.style.background = [P[0], P[1], "#ffe27a", "#ff5d8f", "#7dffb8"][i % 5]; b.style.left = "210px"; b.style.top = "200px"; boss.append(b);
      const a = Math.random() * 6.28, d = 140 + Math.random() * 330;
      b.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 90}px) rotate(${Math.random() * 720}deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${Math.cos(a) * d * 1.1}px,${Math.sin(a) * d + 330}px) rotate(900deg)`, opacity: 0 }], { duration: 2300 + Math.random() * 900, easing: "cubic-bezier(.15,.7,.4,1)" }).onfinish = () => b.remove();
    }
  }
  function onBoss(b, age) {
    boss.classList.toggle("in", Boolean(b)); if (!b) { bossId = ""; return; }
    if (b.id !== bossId) { bossId = b.id; bossOver = false; lastHp = b.max; boss.classList.remove("won", "low"); endBox.className = "end"; bb.hidden = false; pic.replaceChildren(S("g", { class: "body" }, ...DRAW[b.kind % DRAW.length]())); }
    bName.textContent = b.name; const f = Math.max(0, b.hp / b.max); nowBar.style.transform = slow.style.transform = `scaleX(${f})`; boss.classList.toggle("low", f < 0.25);
    bEnd = Date.now() + b.left - age; bTop.textContent = b.top.length ? `Top hit: ${b.top[0][0]}` : "";
    if (b.hp < lastHp && age < 4000) { boss.classList.remove("hurt"); void boss.offsetWidth; boss.classList.add("hurt"); b.hits.forEach(([n, d, big], i) => setTimeout(() => pop(n, d, big), i * 70)); }
    lastHp = b.hp;
    if (b.end && !bossOver) {
      bossOver = true; endBox.replaceChildren(document.createTextNode(b.end === "won" ? "Chat wins!" : `${b.name} got away`), $("small", "", b.end === "won" ? (b.hero ? `${b.hero} picks the next song` : "") : "Better luck next time")); endBox.classList.add("in"); bb.hidden = true;
      if (b.end === "won") { boss.classList.add("won"); confetti(); }
    }
  }

  function tick() {
    const t = Date.now(); bar.style.transform = `scaleX(${Math.max(0, Math.min(1, (qEnd - t) / qAll))})`;
    const s = Math.max(0, Math.ceil((bEnd - t) / 1000)); bLeft.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    requestAnimationFrame(tick);
  }
  tick();
  const show = d => { const age = d.age || 0; onQuiz(d.quiz, age); onWalk(d.walk, age); onBoss(d.boss, age); };

  if (q.has("demo")) {
    const only = q.get("demo"), names = ["NightOwl", "PixelPete", "Kira", "Moss", "Juno"]; let step = 0;
    const quizAt = n => ({ round: 3, of: 10, blanks: n < 2 ? "________ ___" : "M_______ R__", hint: n < 2 ? "" : "First letters are in", left: 90000 - n * 9000, all: 90000, board: [["Kira", 13], ["Moss", 8], ["NightOwl", 5]], said: n > 3 ? { who: "Kira", title: "Midnight Run", artist: "Neon Harbor", points: 5, cover: "" } : null });
    let hpNow = 900, id = 1;
    const fight = () => { hpNow = Math.max(0, hpNow - 45 - Math.random() * 60); const e = hpNow <= 0 ? "won" : ""; show({ quiz: null, walk: null, boss: { id: "b" + id, kind: Number(q.get("boss")) || id - 1, name: ["Tape Tantrum", "Static Stan", "The Endless Load", "Gulpwoofer"][(Number(q.get("boss")) || id - 1) % 4], hp: Math.round(hpNow), max: 900, left: 100000, top: [["Juno", 210]], hits: names.slice(0, 3).map((n, i) => [n, 1 + Math.round(Math.random() * 9), 0]).concat(Math.random() < 0.3 ? [["Moss", 40, 1]] : []), end: e, hero: "Juno" } }); };
    const run = () => {
      const s = step++ % 34;
      if (only === "quiz" || (only !== "boss" && only !== "walk" && s < 7)) show({ quiz: quizAt(step % 7), walk: null, boss: null });
      else if (only === "walk" || (only !== "boss" && s < 11)) { if (s % 5 === 2 || s === 7) { walkId = ""; show({ quiz: null, walk: { id: "w" + step, name: names[step % 5], hello: "Making their entrance", seconds: 5 }, boss: null }); } else show({ quiz: null, walk: null, boss: null }); }
      else { if (hpNow <= 0 && s % 6 === 0) { hpNow = 900; id++; } if (hpNow > 0) fight(); }
    };
    run(); setInterval(run, only === "boss" ? 900 : 1300); return;
  }
  const sid = /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "";
  if (!sid || !window.EventSource) return;
  VizKit.live(`/streamify/live?crowd=1&sid=${encodeURIComponent(sid)}`).addEventListener("crowd", ev => { try { show(JSON.parse(ev.data)); } catch { /* skip */ } });
})();
