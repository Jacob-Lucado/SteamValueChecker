/* global VizKit */
// The Crowd stage: the music quiz with its letter boxes, walk-ups and boss fights from Streamify's Crowd page, on stream.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search), $ = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const P = VizKit.PALETTES[q.get("pal")] || VizKit.PALETTES.midnight, css = document.documentElement.style;
  css.setProperty("--a", P[0]); css.setProperty("--b", P[1]); css.setProperty("--card", VizKit.alpha(P[2], 0.93));
  if (q.get("side") === "left") document.body.classList.add("left");
  if (q.get("quiz") === "bottom") document.body.classList.add("qbottom");
  const root = document.getElementById("root"), byBot = q.has("token");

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

  // ----- what plays next -----
  const vote = $("div", "vote card"), vh = $("div", "head"), vName = $("b", "", "What plays next?"), vLeft = $("span"), vList = $("div", "opts"); vh.append(vName, vLeft); vote.append(vh, vList); root.append(vote);
  let vEnd = 0, vKey = "";
  function onVote(v, age) {
    vote.classList.toggle("in", Boolean(v)); if (!v) { vKey = ""; return; }
    const key = v.opts.map(o => o.title).join("|"), total = v.opts.reduce((a, o) => a + o.n, 0); vEnd = Date.now() + v.left - age;
    if (key !== vKey) {
      vKey = key;
      vList.replaceChildren(...v.opts.map((o, i) => { const e = $("div", "opt"), f = $("i", "fill"), num = $("div", "num", String(i + 1)), t = $("div", "t"); t.append($("b", "", o.title), $("span", "", o.artist)); e.append(f, num); if (o.cover) { const p = $("img"); p.src = o.cover; p.alt = ""; p.referrerPolicy = "no-referrer"; e.append(p); } e.append(t, $("em")); return e; }));
    }
    [...vList.children].forEach((e, i) => { const n = v.opts[i].n; e.querySelector(".fill").style.transform = `scaleX(${total ? n / total : 0})`; e.querySelector("em").textContent = total ? Math.round(n / total * 100) + "%" : ""; e.classList.toggle("won", v.won === i); e.classList.toggle("lost", v.won >= 0 && v.won !== i); });
    vName.textContent = v.won >= 0 ? "Up next" : "What plays next?"; vLeft.dataset.on = v.won < 0 ? "1" : "";
  }

  // ----- stream bingo -----
  const bingo = $("div", "bingo card"), gh = $("div", "head"), gName = $("b", "", "Stream bingo"), gHow = $("span"), cells = $("div", "cells"), gWon = $("div", "gwon"); gh.append(gName, gHow); bingo.append(gh, cells, gWon); root.append(bingo);
  const pops = q.get("bingo") === "pop"; let gId = "", gSeen = "", gHide = 0;
  function onBingo(g) {
    if (!g) { bingo.classList.remove("in"); gId = ""; return; }
    const fresh = g.id !== gId, key = g.cells.map(c => (c.on ? 1 : 0)).join("") + g.line.length;
    if (fresh) { gId = g.id; bingo.classList.toggle("three", g.size === 3); cells.replaceChildren(...g.cells.map((c, i) => { const e = $("div", "cell"); e.append($("i", "", String(i + 1)), $("b", "", c.t), $("em")); return e; })); }
    g.cells.forEach((c, i) => { const e = cells.children[i]; e.classList.toggle("on", c.on); e.classList.toggle("line", g.line.includes(i)); e.classList.toggle("off", g.line.length > 0 && !g.line.includes(i)); e.querySelector("em").textContent = !c.on && c.n ? `${c.n} called` : ""; });
    const over = g.line.length > 0; gName.textContent = over ? "Bingo!" : "Stream bingo"; gHow.textContent = over ? "" : "Type !bingo and a number";
    gWon.textContent = !over ? "" : g.won.length ? `${g.won.join(", ")} called it` : "Nobody saw it coming"; gWon.hidden = !over;
    // "only when something happens" shows it for a while after each change
    if (!pops) bingo.classList.add("in"); else if (fresh || key !== gSeen) { bingo.classList.add("in"); clearTimeout(gHide); if (!over) gHide = setTimeout(() => bingo.classList.remove("in"), 15_000); }
    if (over && key !== gSeen && !fresh) party(bingo, bingo.offsetWidth / 2, bingo.offsetHeight / 2);
    gSeen = key;
  }

  const art = (u, c = "") => { if (!u) return $("div", "ph " + c, "♪"); const p = $("img", c); p.src = u; p.alt = ""; p.referrerPolicy = "no-referrer"; return p; };

  // ----- pass the aux -----
  const aux = $("div", "aux card"), aTop = $("div", "head"), aName = $("b"), aHow = $("span"), aBody = $("div", "abody"), aBar = $("div", "tug"), aKeep = $("i"), aNums = $("div", "tnums"), aTime = $("div", "time"), aFill = $("i"); aTop.append(aName, aHow); aBar.append(aKeep); aTime.append(aFill); aux.append(aTop, aBody, aBar, aNums, aTime); root.append(aux);
  let aKey = "", aEnd = 0, aAll = 1;
  function onAux(a, age) {
    aux.classList.toggle("in", Boolean(a)); if (!a) { aKey = ""; return; }
    const play = a.step === "play", timed = (a.step === "pick" || a.step === "hat") && a.all > 0, key = [a.step, a.who, a.title, a.word].join("|");
    aName.textContent = a.word || (a.who ? `${a.who} has the aux` : "Who wants the aux?"); aHow.textContent = a.streak > 0 && a.who ? `${a.streak} in a row` : a.hat ? `${a.hat} in the hat` : "";
    if (key !== aKey) {
      aKey = key; aBody.replaceChildren();
      if (a.title && a.step !== "hat") { const t = $("div", "t"); t.append($("b", "", a.title), $("span", "", play ? "Type keep or pass" : a.step === "queued" ? "Up next" : "")); aBody.append(art(a.cover), t); }
      else aBody.append($("p", "", a.step === "pick" ? byBot ? "Picking what plays" : "Picking a song with !ssr" : a.step === "said" ? "" : byBot ? "Join the hat in Discord, or type !aux" : "Type !aux to get in the hat"));
    }
    const all = a.keep + a.pass; aBar.hidden = aNums.hidden = !play; aKeep.style.width = (all ? Math.round(a.keep / all * 100) : 50) + "%"; aNums.replaceChildren($("span", "", `Keep ${a.keep}`), $("span", "", `Pass ${a.pass}`));
    aTime.hidden = !timed; aEnd = Date.now() + a.left - age; aAll = a.all || 1;
  }

  // ----- the song bracket -----
  const cup = $("div", "cup card"), kh = $("div", "head"), kName = $("b"), kHow = $("span"), duel = $("div", "duel"), kTime = $("div", "time"), kFill = $("i"), tree = $("div", "tree"); kh.append(kName, kHow); kTime.append(kFill); cup.append(kh, duel, kTime, tree); root.append(cup);
  let kKey = "", kEnd = 0, kAll = 1;
  function onCup(k, age) {
    cup.classList.toggle("in", Boolean(k)); if (!k) { kKey = ""; return; }
    cup.classList.toggle("champ", Boolean(k.champ)); kTime.hidden = Boolean(k.champ) || k.won >= 0;
    if (k.champ) {
      if (kKey === "champ" + k.id) return; kKey = "champ" + k.id; kName.textContent = "Champion"; kHow.textContent = `out of ${k.size} songs`; tree.replaceChildren();
      const t = $("div", "t"); t.append($("b", "", k.champ.title), $("span", "", k.champ.artist)); duel.replaceChildren(art(k.champ.cover, "big"), t); if (age < 8000) party(cup, cup.offsetWidth / 2, cup.offsetHeight / 2); return;
    }
    const key = [k.id, k.round, k.match].join("|"), total = k.a.n + k.b.n; kName.textContent = k.round; kHow.textContent = k.of > 1 ? `Match ${k.match} of ${k.of}` : "Winner takes it all"; kEnd = Date.now() + k.left - age; kAll = k.all || 1;
    if (key !== kKey) {
      kKey = key; const side = (s, n) => { const e = $("div", "side"), t = $("div", "t"); t.append($("b", "", s.title), $("span", "", s.artist)); e.append($("i", "fill"), $("div", "num", String(n)), art(s.cover), t, $("em")); return e; };
      duel.replaceChildren(side(k.a, 1), $("div", "vs", "VS"), side(k.b, 2)); duel.classList.remove("go"); void duel.offsetWidth; duel.classList.add("go");
      // one dot per match: filled when it's decided, ringed when it's on
      const rounds = []; for (let n = k.size / 2; n >= 1; n /= 2) rounds.push(n); tree.replaceChildren(...rounds.map((n, r) => { const g = $("span"); for (let i = 0; i < n; i++) g.append($("i", (k.tree[r]?.length ?? 0) > i ? "done" : r === k.tree.length - 1 + (k.tree[k.tree.length - 1]?.length === rounds[k.tree.length - 1] ? 1 : 0) && i === k.match - 1 ? "now" : "")); return g; }));
    }
    [k.a, k.b].forEach((s, i) => { const e = duel.querySelectorAll(".side")[i]; e.querySelector(".fill").style.transform = `scaleX(${total ? s.n / total : 0})`; e.querySelector("em").textContent = total ? Math.round(s.n / total * 100) + "%" : ""; e.classList.toggle("won", k.won === i); e.classList.toggle("lost", k.won >= 0 && k.won !== i); });
  }

  // ----- karaoke -----
  const sing = $("div", "sing"), sHead = $("div", "shead"), sTitle = $("span"), sScore = $("b"), sWord = $("em"), sNow = $("div", "snow"), sText = $("span", "base"), sOver = $("span", "over"), sNext = $("div", "snext"), sEnd = $("div", "send card"); sHead.append(sTitle, sScore, sWord); sNow.append(sText, sOver); sing.append(sHead, sNow, sNext); root.append(sing, sEnd);
  let sLine = "", sStart = 0, sLong = 1, sWordKey = "", sDone = "";
  function onSing(k, age) {
    const over = Boolean(k?.stars); sing.classList.toggle("in", Boolean(k) && !over && !k?.wait); sEnd.classList.toggle("in", over); root.classList.toggle("singing", Boolean(k) && !over); if (!k) { sLine = ""; sDone = ""; return; }
    if (over) {
      const key = k.id + k.score + k.title; if (key === sDone) return; sDone = key; const st = $("div", "stars"); for (let i = 0; i < 5; i++) { const e = $("i", i < k.stars ? "on" : "", "★"); e.style.animationDelay = (0.25 + i * 0.22) + "s"; st.append(e); }
      sEnd.replaceChildren(st, $("b", "", `${k.score} points`), $("span", "", k.word || k.title)); if (k.stars > 3 && age < 6000) setTimeout(() => party(sEnd, sEnd.offsetWidth / 2, 60), 1300); return;
    }
    const key = k.id + "|" + k.n + "|" + k.line; sTitle.textContent = [k.title, k.artist].filter(Boolean).join(", "); sScore.textContent = `${k.score}`; sNext.textContent = k.next;
    if (key !== sLine) {
      sLine = key; sText.textContent = sOver.textContent = k.line || "♪"; sNow.classList.toggle("long", k.line.length > 42); sStart = Date.now() - k.from - age; sLong = k.n < 0 ? k.until || 1 : k.length || 1; sNow.classList.remove("fresh"); void sNow.offsetWidth; sNow.classList.add("fresh");
      const wk = k.word + "|" + k.n; if (k.word && k.n > 0 && wk !== sWordKey) { sWordKey = wk; sWord.textContent = k.streak > 2 && k.word !== "Missed" ? `${k.word} ${k.streak} in a row` : k.word; sWord.className = k.word === "Missed" ? "bad" : k.word === "Perfect!" ? "best" : ""; void sWord.offsetWidth; sWord.classList.add("pop"); }
    }
  }

  // ----- hit or miss -----
  const bet = $("div", "bet card"), eHead = $("div", "head"), eName = $("b"), eLeft = $("span"), eBar = $("div", "tug"), eHit = $("i"), eNums = $("div", "tnums"); eHead.append(eName, eLeft); eBar.append(eHit); bet.append(eHead, eBar, eNums); root.append(bet); let eEnd = 0, eOpen = false;
  function onBet(t, age) {
    bet.classList.toggle("in", Boolean(t)); eOpen = Boolean(t) && !t.over; if (!t) return; bet.classList.toggle("done", Boolean(t.over)); bet.classList.toggle("washit", t.over === "hit"); eBar.hidden = Boolean(t.over);
    if (t.over) { eName.textContent = t.over === "hit" ? "It's a hit!" : "It's a miss"; eLeft.textContent = ""; eNums.replaceChildren($("span", "", t.title), $("span", "", `${t.score} of 100`)); return; }
    const all = t.hit + t.miss; eName.textContent = "Hit or miss?"; eEnd = Date.now() + t.left - age; eHit.style.width = (all ? Math.round(t.hit / all * 100) : 50) + "%"; eNums.replaceChildren($("span", "", all ? `!hit ${t.hit}` : "Type !hit 50"), $("span", "", all ? `!miss ${t.miss}` : "or !miss 50"));
  }

  // ----- dedications, and the theme -----
  let noteId = "", noteT = 0;
  function onNote(n, age) {
    if (!n || n.id === noteId || age > 8000) return; noteId = n.id; clearTimeout(noteT); document.querySelector(".note")?.remove();
    const e = $("div", "note card"), t = $("div", "t"); t.append($("small", "", `${n.who} sends this one with`), $("b", "", n.text), $("span", "", n.title)); e.append(art(n.cover), t); root.append(e); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add("in")));
    noteT = setTimeout(() => { e.classList.remove("in"); setTimeout(() => e.remove(), 700); }, 10_500);
  }
  const theme = $("div", "theme card"), thText = $("b"); theme.append($("span", "", "Theme"), thText); root.append(theme); const noTheme = q.get("theme") === "0";
  function onTheme(t) { theme.classList.toggle("in", Boolean(t) && !noTheme); if (t) thText.textContent = t.name; }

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
    ,
    // a record that only comes out at night
    () => [D("M60 330 Q40 180 128 92 L200 150 L272 92 Q360 180 340 330 Q300 300 270 330 Q236 300 200 330 Q164 300 130 330 Q100 300 60 330 Z", "#7a1230"), D("M128 92 L98 48 L176 118 Z M272 92 L302 48 L224 118 Z", "#a3193f"), C(200, 196, 108, "#17131f"), ...[92, 78, 64].map(r => C(200, 196, r, "none", { stroke: "#3a3148", "stroke-width": 3 })), C(200, 196, 50, "#e8dcc8"), eye(158, 160, 25, "#c2183f"), eye(242, 160, 25, "#c2183f"), line("M124 124 L180 146 M276 124 L220 146", "#e8dcc8", 10), D("M150 226 Q200 262 250 226 L240 236 L232 262 L222 243 Q200 250 178 243 L168 262 L160 236 Z", "#fff"), C(200, 200, 6, "#17131f")],
    // a microphone cable that bites
    () => [D("M96 330 Q40 300 86 262 Q150 226 232 268 Q318 312 330 246 Q336 190 262 196", "none", { stroke: "#2c3a4d", "stroke-width": 42, "stroke-linecap": "round" }), D("M96 330 Q40 300 86 262 Q150 226 232 268 Q318 312 330 246 Q336 190 262 196", "none", { stroke: "#4a617c", "stroke-width": 12, "stroke-linecap": "round", "stroke-dasharray": "2 26" }), S("g", { transform: "rotate(-14 190 130)" }, R(128, 168, 124, 60, 20, "#39495e"), C(190, 116, 88, "#aebfd2"), ...[-54, -27, 0, 27, 54].map(x => line(`M${190 + x} ${116 - Math.sqrt(80 * 80 - x * x)} V${116 + Math.sqrt(80 * 80 - x * x)}`, "#7f93aa", 4)), ...[-50, -25, 0].map(y => line(`M${190 - Math.sqrt(80 * 80 - y * y)} ${116 + y} H${190 + Math.sqrt(80 * 80 - y * y)}`, "#7f93aa", 4)), eye(156, 90, 25, "#1a7a3e"), eye(226, 90, 25, "#1a7a3e"), line("M122 60 L178 76 M260 60 L204 76", "#1b2532", 11), D("M118 138 Q190 176 262 138 Q246 206 190 206 Q134 206 118 138 Z", "#3a0d1c"), D("M136 148 L148 186 L164 157 Z M244 148 L232 186 L216 157 Z", "#fff"), D("M190 188 q-7 34 -18 44 m18 -44 q7 34 18 44", "none", { stroke: "#ff4d6d", "stroke-width": 8, "stroke-linecap": "round" }))]
  ];
  const boss = $("div", "boss"), pic = S("svg", { viewBox: "0 0 400 400", "aria-hidden": "true" }), bb = $("div", "bar card"), bName = $("b"), hp = $("div", "hp"), slow = $("i", "slow"), nowBar = $("i", "now"), row = $("div", "row"), bLeft = $("span"), bTop = $("span"), how = $("div", "how", "Every message in chat is a hit"), endBox = $("div", "end");
  hp.append(slow, nowBar); row.append(bLeft, bTop); bb.append(bName, hp, row, how); boss.append(pic, bb, endBox); root.append(boss);
  let bossId = "", bEnd = 0, bossOver = false, lastHp = 0;
  function pop(name, d, big) {
    if (boss.querySelectorAll(".dmg").length > 14) return;
    const e = $("div", "dmg" + (big ? " big" : ""), big ? `${name} -${d}` : `-${d}`); e.style.left = (70 + Math.random() * 240) + "px"; e.style.top = (110 + Math.random() * 170) + "px"; boss.append(e); setTimeout(() => e.remove(), 1300);
  }
  function party(box, x, y) {
    for (let i = 0; i < 70; i++) {
      const b = $("div", "bit"); b.style.background = [P[0], P[1], "#ffe27a", "#ff5d8f", "#7dffb8"][i % 5]; b.style.left = x + "px"; b.style.top = y + "px"; box.append(b);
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
      if (b.end === "won") { boss.classList.add("won"); party(boss, 210, 200); }
    }
  }

  function tick() {
    const t = Date.now(); bar.style.transform = `scaleX(${Math.max(0, Math.min(1, (qEnd - t) / qAll))})`;
    const s = Math.max(0, Math.ceil((bEnd - t) / 1000)); vLeft.textContent = vLeft.dataset.on ? Math.max(0, Math.ceil((vEnd - t) / 1000)) + " s" : ""; bLeft.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    sOver.style.clipPath = `inset(-10% ${100 - Math.max(0, Math.min(1, (t - sStart) / (sLong * 0.92))) * 100}% -10% 0)`; if (eOpen) eLeft.textContent = Math.max(0, Math.ceil((eEnd - t) / 1000)) + " s";
    aFill.style.transform = `scaleX(${Math.max(0, Math.min(1, (aEnd - t) / aAll))})`; kFill.style.transform = `scaleX(${Math.max(0, Math.min(1, (kEnd - t) / kAll))})`;
    requestAnimationFrame(tick);
  }
  tick();
  const show = d => { const age = d.age || 0; onQuiz(d.quiz, age); onWalk(d.walk, age); onBoss(d.boss, age); onVote(d.vote, age); onBingo(d.bingo); onAux(d.aux, age); onCup(d.cup, age); onNote(d.note, age); onTheme(d.theme); onSing(d.sing, age); onBet(d.bet, age); root.classList.toggle("voting", Boolean(d.vote)); };

  if (q.has("demo")) {
    VizKit.listen(document.body, null, { demo: true });
    const only = q.get("demo"), names = ["NightOwl", "PixelPete", "Kira", "Moss", "Juno"]; let step = 0;
    const quizAt = n => ({ round: 3, of: 10, blanks: n < 2 ? "________ ___" : "M_______ R__", hint: n < 2 ? "" : "First letters are in", left: 90000 - n * 9000, all: 90000, board: [["Kira", 13], ["Moss", 8], ["NightOwl", 5]], said: n > 3 ? { who: "Kira", title: "Midnight Run", artist: "Neon Harbor", points: 5, cover: "" } : null });
    let hpNow = 900, id = 1;
    const fight = () => { hpNow = Math.max(0, hpNow - 45 - Math.random() * 60); const e = hpNow <= 0 ? "won" : ""; show({ quiz: null, walk: null, boss: { id: "b" + id, kind: Number(q.get("boss")) || id - 1, name: ["Tape Tantrum", "Static Stan", "The Endless Load", "Gulpwoofer", "Count Crackle", "Feedback Fang"][(Number(q.get("boss")) || id - 1) % 6], hp: Math.round(hpNow), max: 900, left: 100000, top: [["Juno", 210]], hits: names.slice(0, 3).map((n, i) => [n, 1 + Math.round(Math.random() * 9), 0]).concat(Math.random() < 0.3 ? [["Moss", 40, 1]] : []), end: e, hero: "Juno" } }); };
    let vs = 0; const voteAt = n => ({ left: Math.max(0, 28000 - n * 2600), all: 30000, won: n > 9 ? 1 : -1, opts: [["Midnight Run", "Neon Harbor", 2 + n], ["Glass Hearts", "Luma", 1 + n * 3], ["Slow Burn", "The Night Shift", n]].map(([title, artist, x]) => ({ title, artist, cover: "", n: x })) });
    const run = () => {
      const s = step++ % 34;
      if (only === "bingo") { const n = vs++ % 17, done = [5, 2, 0, 11, 7, 10, 15], words = ["Blames the lag", "A raid", "Gets lost", "Says \"one more try\"", "Falls off something", "Dies to the same boss", "A new sub", "Sings along", "Forgets they're muted", "Reads chat instead of playing", "Wins on the first try", "Jumps at a noise", "Chat goes wild", "Takes a wrong turn", "Talks to an enemy", "Drinks something"], on = new Set(done.slice(0, Math.floor(n / 1.5))), line = on.size > 6 ? [0, 5, 10, 15] : []; show({ quiz: null, walk: null, boss: null, bingo: n > 14 ? null : { id: "g" + Math.floor(vs / 17), size: 4, cells: words.map((t, i) => ({ t, on: on.has(i), n: (i * 7) % 5 })), line, won: line.length ? ["Kira", "Moss"] : [] } }); return; }
      if (only === "aux") { const n = vs++ % 16; show({ aux: n < 3 ? { step: "hat", who: "", hat: 2 + n * 3, all: 30000, left: 30000 - n * 9000 } : n < 5 ? { step: "pick", who: "Kira", hat: 8, all: 90000, left: 90000 - n * 9000 } : n < 13 ? { step: "play", who: "Kira", title: "Midnight Run", streak: 1, keep: 3 + n * 2, pass: 2 + (n % 4), hat: 8 } : { step: "said", who: "Kira", title: "Midnight Run", streak: 2, word: "Kira keeps the aux!" } }); return; }
      if (only === "bracket") { const n = vs++ % 18, A = { title: "Midnight Run", artist: "Neon Harbor", n: 3 + n * 2 }, B = { title: "Glass Hearts", artist: "Luma", n: 2 + n }; show({ cup: n > 13 ? { id: "c", champ: A, size: 8 } : { id: "c", round: n < 7 ? "Semifinals" : "The final", match: n < 7 ? 2 : 1, of: n < 7 ? 2 : 1, a: A, b: B, won: n === 6 || n === 13 ? 0 : -1, left: 30000 - (n % 7) * 4000, all: 30000, size: 8, tree: n < 7 ? [[0, 1, 1, 0], [0]] : [[0, 1, 1, 0], [0, 0], []] } }); return; }
      if (only === "karaoke") { const L = ["City lights are calling out", "And I'm already halfway there", "Hold the wheel and hold it steady", "We were never meant to stay", "Midnight run, midnight run"], n = vs++ % 26, i = Math.floor(n / 3); show({ sing: n > 18 ? { id: "k", stars: 4, score: 86, title: "Midnight Run", word: "New record!" } : { id: "k", title: "Midnight Run", artist: "Neon Harbor", line: L[i % 5], next: L[(i + 1) % 5], n: i + 1, from: (n % 3) * 1300, length: 3900, score: 60 + i * 4, streak: i + 1, word: ["Great", "Perfect!", "Good"][i % 3], claps: 3 } }); return; }
      if (only === "bets") { const n = vs++ % 14; show({ bet: n > 9 ? { over: "hit", title: "Midnight Run", score: 78 } : { over: "", title: "Midnight Run", hit: 200 + n * 130, miss: 150 + n * 60, n: 4 + n, left: 45000 - n * 1300, all: 45000 } }); return; }
      if (only === "note") { const n = vs++; if (n % 11 === 0) show({ note: { id: "n" + n, who: "Moss", text: "Happy birthday Mom, this one's for you", title: "Slow Burn", cover: "" }, theme: { name: "80s rock" } }); return; }
      if (only === "vote") { const n = vs++ % 15; show({ quiz: null, walk: null, boss: null, vote: n > 12 ? null : voteAt(n) }); return; }
      if (only === "quiz" || (only !== "boss" && only !== "walk" && s < 7)) show({ quiz: quizAt(step % 7), walk: null, boss: null });
      else if (only === "walk" || (only !== "boss" && s < 11)) { if (s % 5 === 2 || s === 7) { walkId = ""; show({ quiz: null, walk: { id: "w" + step, name: names[step % 5], hello: "Making their entrance", seconds: 5 }, boss: null }); } else show({ quiz: null, walk: null, boss: null }); }
      else { if (hpNow <= 0 && s % 6 === 0) { hpNow = 900; id++; } if (hpNow > 0) fight(); }
    };
    run(); setInterval(run, only === "boss" ? 900 : 1300); return;
  }
  const sid = /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", token = sid ? "" : q.get("token") || "";
  if (!(sid || token) || !window.EventSource) return;
  const es = VizKit.live(sid ? `/streamify/live?crowd=1&viz=1&sid=${encodeURIComponent(sid)}` : `/api/overlay/stream?crowd=1&viz=1&token=${encodeURIComponent(token)}`); let on = false;
  es.addEventListener("np", ev => { try { const n = JSON.parse(ev.data); on = Boolean(n.on && n.playing) && !n.paused; } catch { /* skip */ } });
  VizKit.listen(document.body, es, { local: Boolean(sid), port: q.get("lp"), delay: 260, playing: () => on }); // bosses, clocks and winners move on the beat
  es.addEventListener("crowd", ev => { try { show(JSON.parse(ev.data)); } catch { /* skip */ } });
})();
