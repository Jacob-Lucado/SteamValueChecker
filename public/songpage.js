// The live music page: what's on, a search that finds the exact song, the line, and buttons for whatever game the streamer has going.
(() => {
  "use strict";
  const id = location.pathname.split("/").pop(), $ = i => document.getElementById(i), visitor = (() => { try { const v = sessionStorage.v || Math.random().toString(36).slice(2, 14); sessionStorage.v = v; return v; } catch { return Math.random().toString(36).slice(2, 14); } })();
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const art = u => { if (!/^https:\/\//.test(u || "")) return el("div", "ph", "♪"); const i = el("img"); i.src = u; i.alt = ""; i.loading = "lazy"; i.referrerPolicy = "no-referrer"; i.onerror = () => i.replaceWith(el("div", "ph", "♪")); return i; };
  const words = (b, s) => { const w = el("div"); w.append(el("b", "", b), el("span", "", s)); return w; };
  const secs = l => { const m = /^(\d+):(\d\d)$/.exec(l || ""); return m ? m[1] * 60 + Number(m[2]) : 210; };
  const clock = x => { x = Math.max(0, Math.floor(x)); return Math.floor(x / 60) + ":" + String(x % 60).padStart(2, "0"); };
  const post = async (path, body) => { const r = await fetch("/api/streamify/" + path, { method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "dashboard" }, body: JSON.stringify({ id, ...body }) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "That didn't go through."); return j; };
  let d = null, songs = [], shown = 12, term = "", online = [], asked = "", busy = false; const sent = new Map();
  const can = () => Boolean(d && d.signedIn && d.open && d.live);
  const say = (t, ok) => { $("say").textContent = t; $("say").className = ok === undefined ? "" : ok ? "ok" : "bad"; };

  // ----- asking for a song -----
  async function request(track, label, key) {
    if (busy) return; if (!d.signedIn) { say("Sign in with Discord first.", false); $("signin").scrollIntoView({ block: "center" }); return; }
    busy = true; sent.set(key, "Sending…"); paint();
    try { await post("request", { track, label }); sent.set(key, "Sent"); say(`Sent: ${label || track}`, true); setTimeout(load, 1500); setTimeout(load, 4000); }
    catch (e) { sent.delete(key); say(e.message === "Failed to fetch" ? "Couldn't reach the site. Check your connection." : e.message, false); }
    busy = false; paint();
  }
  function row(s) {
    const key = s.u || `${s.t}|${s.a}`, b = el("button", "song"), state = sent.get(key); b.type = "button"; b.append(art(s.c), words(s.t, [s.a, s.more].filter(Boolean).join(", ")), el("em", state === "Sent" ? "ok" : state ? "dim" : "go", state || "Request"));
    b.disabled = Boolean(state) || Boolean(d) && d.signedIn && !can(); b.setAttribute("aria-label", `Request ${s.t} by ${s.a}`); b.onclick = () => request(s.u || `${s.t} ${s.a}`, `${s.a ? s.a + " - " : ""}${s.t}`, key); return b;
  }
  const plain = t => (t || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  function own(q) { const w = plain(q).split(" ").filter(Boolean); return w.length ? songs.filter(s => { const all = " " + (s.k ??= plain(s.t + " " + s.a)); return w.every(x => all.includes(" " + x)); }).slice(0, 8) : []; }
  const isLink = t => /^(https?:\/\/|spotify:)|\.(com|link|be)\//i.test(t);
  function paint() {
    const box = $("found"); box.replaceChildren(); if (!term) { drawMusic(); return; }
    const part = (name, list) => { if (!list.length) return; box.append(el("p", "part", name)); for (const s of list) box.append(row(s)); };
    if (isLink(term)) { const b = row({ t: "Request this link", a: "", more: term.length > 60 ? term.slice(0, 60) + "…" : term }); b.onclick = () => request(term, "", term + "|"); box.append(b); return; }
    const mine = own(term); part("In their own music", mine); if (d?.lookup !== false) part(mine.length ? "Everywhere else" : "Songs", online);
    if (!mine.length && !online.length) box.append(el("p", "empty", d?.lookup === false ? "That one isn't in this streamer's music. Try another, or paste a SoundCloud link." : asked === term ? "Nothing found. Try fewer words, or paste a link." : "Looking…"));
  }
  let wait = 0;
  $("q").addEventListener("input", () => {
    term = $("q").value.trim(); clearTimeout(wait); say(""); if (!isLink(term) && term.length > 1 && d?.lookup !== false) wait = setTimeout(() => search(term), 380); else online = []; paint();
  });
  // a link from a setlist brings its song along
  const brought = new URLSearchParams(location.search).get("q"); if (brought) setTimeout(() => { if ($("q").value) return; $("q").value = brought.slice(0, 120); $("q").dispatchEvent(new Event("input")); }, 900);
  // Apple's open song search, straight from this browser
  async function search(t) {
    try {
      const r = await fetch("https://itunes.apple.com/search?media=music&entity=song&limit=12&term=" + encodeURIComponent(t), { referrerPolicy: "no-referrer" }); const j = await r.json(); if (t !== term) return; const have = new Set();
      online = j.results.filter(x => x.trackName).map(x => ({ t: x.trackName, a: x.artistName, c: (x.artworkUrl100 || "").replace("100x100", "120x120"), more: String(x.releaseDate || "").slice(0, 4) })).filter(x => { const k = plain(x.t.replace(/\s*[([].*/, "") + x.a); return !have.has(k) && have.add(k); }).slice(0, 8);
    } catch { if (t !== term) return; online = [{ t, a: "", c: "", more: "Ask for it by name" }]; }
    asked = t; paint();
  }

  // ----- what's on, and the line -----
  function drawMusic() {
    $("musicBox").hidden = !songs.length || Boolean(term); if (!songs.length) return;
    $("songCount").textContent = songs.length > 1 ? `${songs.length} songs` : ""; $("music").replaceChildren(...songs.slice(0, shown).map(row)); $("more").hidden = shown >= songs.length;
  }
  $("more").onclick = () => { shown += 40; drawMusic(); };
  function draw() {
    const w = $("who"), open = d.open && d.live; w.replaceChildren(); if (d.channel) { const a = el("a", "", d.channel); a.href = "https://twitch.tv/" + encodeURIComponent(d.channel); a.target = "_blank"; a.rel = "noopener"; w.append(a, " "); }
    w.append(el("b", open ? "on" : "off", d.open ? d.live ? "is taking requests" : "isn't playing music right now" : "has requests turned off")); if (d.here > 1) w.append(`, ${d.here} people here`); if (!d.channel) w.firstChild.textContent = w.firstChild.textContent.replace(/^(is|isn't|has)/, m => ({ is: "Now", "isn't": "Not", has: "This streamer has" }[m]));
    $("note").hidden = !d.note; $("note").textContent = d.note || "";
    $("now").hidden = !d.now; const c = d.now?.cover || "", m = $("mood"); if (/^https:\/\/[^"\\()\s]+$/.test(c)) { if (m.dataset.c !== c) { m.dataset.c = c; m.style.backgroundImage = `url("${c}")`; } m.classList.add("on"); } else m.classList.remove("on");
    if (d.now) { if ($("art").dataset.c !== c || !$("art").firstChild) { $("art").dataset.c = c; $("art").replaceChildren(art(c)); } $("title").textContent = d.now.title; $("artist").textContent = d.now.artist || ""; $("req").textContent = d.now.requester ? `for ${d.now.requester.replace(/ \(web\)$/, "")}` : ""; }
    $("signin").hidden = d.signedIn; $("login").href = "/auth/login?next=sfyreq-" + id;
    const me = d.me ? `${d.me} (web)`.toLowerCase() : "", left = song?.duration ? Math.max(0, song.duration - where()) : d.now ? 120 : 0; let at = left; const mineAt = [];
    $("line").replaceChildren(...(d.queue.length ? d.queue.map((s, i) => { const you = me && (s.requester || "").toLowerCase() === me, li = el("li", "song" + (you ? " you" : "")), min = Math.round(at / 60); li.append(art(s.cover), words(s.title, [s.artist, you ? "yours" : (s.requester || "").replace(/ \(web\)$/, "")].filter(Boolean).join(", ")), el("em", "dim", i === 0 ? "next" : `${min < 1 ? 1 : min} min`)); if (you) mineAt.push([i, min]); at += secs(s.length); return li; }) : [el("li", "empty", "Nobody's waiting. Yours would be next.")]));
    $("count").textContent = d.queue.length > 1 ? `${d.queue.length} songs` : "";
    const S = { pending: "Sending", taken: "Sending", ok: "Added", failed: "Didn't make it" }; $("mineBox").hidden = !d.mine.length;
    $("mine").replaceChildren(...d.mine.slice(0, 5).map(r => { const li = el("li", "song"), bad = r.status === "failed", t = words(r.track, bad ? r.message || "" : ""); t.lastChild.className = "why"; li.append(el("div", "ph", bad ? "×" : "♪"), t, el("em", bad ? "bad" : r.status === "ok" ? "ok" : "dim", S[r.status] || "")); return li; }));
    if (mineAt.length) $("mine").prepend((() => { const [i, min] = mineAt[0], li = el("li"); li.append(el("p", "", i === 0 ? "Your song is next!" : `Your song is number ${i + 1} in line, in about ${Math.max(1, min)} minute${min > 1 ? "s" : ""}.`)); return li; })());
    $("favBox").hidden = !d.favorites.length || songs.length > 0; $("favs").replaceChildren(...d.favorites.map(s => row({ t: s.title, a: s.artist, c: s.cover, more: `played ${s.plays} times` })));
    $("oldBox").hidden = !d.recent.length; $("old").replaceChildren(...d.recent.map(s => { const li = el("li", "song"); li.append(art(s.cover), words(s.title, s.artist || "")); return li; }));
    if (d.songs && !songs.length && !asking) { asking = true; fetch("/api/streamify/request/songs?id=" + encodeURIComponent(id)).then(r => r.json()).then(j => { songs = j.songs || []; paint(); if (songs.length) $("favBox").hidden = true; }).catch(() => { asking = false; }); }
    paint();
  }
  let asking = false, over = false;
  async function load() { try { const r = await fetch(`/api/streamify/request?id=${encodeURIComponent(id)}&v=${visitor}`, { cache: "no-store" }); if (r.status === 404) { over = true; $("who").textContent = "This page doesn't exist. Ask the streamer for a new link."; $("ask").hidden = true; return; } if (!r.ok) return; d = await r.json(); draw(); } catch { /* the next try is soon */ } }
  load(); setInterval(() => { if (!document.hidden && !over) load(); }, 6000); document.addEventListener("visibilitychange", () => { if (!document.hidden && !over) load(); });

  // ----- the song's progress, its lyrics and the games, live -----
  let song = null, since = 0, lines = [], lid = ""; const where = () => song ? Math.min(song.duration || 1e9, (Number(song.position) || 0) + (song.playing && !song.paused ? (performance.now() - since) / 1000 : 0)) : 0;
  if (window.EventSource) {
    const es = new EventSource("/streamify/live?crowd=1&sid=" + encodeURIComponent(id));
    es.addEventListener("np", ev => { try { const n = JSON.parse(ev.data), was = song?.id; song = n.on ? n : null; since = performance.now(); if (song?.id !== was && d) load(); if (song && song.id !== lid) { lid = song.id; lines = []; const mine = lid; fetch("/streamify/lyrics?sid=" + encodeURIComponent(id), { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(j => { if (j && lid === mine) lines = j.lines || []; }).catch(() => {}); } if (!song) { lid = ""; lines = []; } } catch { /* skip */ } });
    es.addEventListener("crowd", ev => { try { g = JSON.parse(ev.data); gAt = Date.now() - (g.age || 0); games(); } catch { /* skip */ } });
  }
  setInterval(() => {
    const p = where(); $("bar").style.width = song?.duration ? (p / song.duration * 100).toFixed(1) + "%" : "0"; $("tpos").textContent = song?.duration ? clock(p) : ""; $("tdur").textContent = song?.duration ? clock(song.duration) : "";
    let t = ""; if (lines.length) for (const [at, x] of lines) { if (at <= p * 1000) t = x || "♪"; else break; } if ($("lyric").textContent !== t) $("lyric").textContent = t;
    for (const s of document.querySelectorAll("[data-end]")) s.textContent = Math.max(0, Math.ceil((s.dataset.end - Date.now()) / 1000)) + " s";
  }, 250);

  // ----- playing along: every button counts like a message in the streamer's chat -----
  let g = null, gAt = 0, bet = 50; const picked = {};
  async function tap(game, what) { if (!d?.signedIn) { say("Sign in with Discord to play along.", false); $("signin").scrollIntoView({ block: "center" }); return; } const before = picked[game]; picked[game] = what; games(); try { await post("request/tap", { say: what }); } catch (e) { picked[game] = before; games(); say(e.message, false); } }
  const head = (t, left) => { const h = el("h2", "", t); if (left > 0) { const s = el("span"); s.dataset.end = gAt + left; h.append(s); } return h; };
  const big = (t, c, on, go) => { const b = el("button", `big ${c}${on ? " on" : ""}`, t); b.type = "button"; b.setAttribute("aria-pressed", String(Boolean(on))); b.onclick = go; return b; };
  function choice(game, s, n, total, done, won) { const b = el("button", "opt" + (picked[game] === String(n) ? " on" : "")), f = el("i"); f.style.transform = `scaleX(${total ? s.n / total : 0})`; b.type = "button"; b.disabled = done; b.append(f, art(s.cover), words(s.title, s.artist), el("em", "", won ? "Winner" : total ? Math.round(s.n / total * 100) + "%" : "")); b.onclick = () => tap(game, String(n)); return b; }
  function games() {
    const box = $("live"), out = [], add = (...k) => { const x = el("div", "game"); x.append(...k); out.push(x); }; if (!g) return; const fresh = (k, key) => { if (picked[k + "K"] !== key) { picked[k + "K"] = key; picked[k] = null; } };
    if (g.vote) { const v = g.vote, t = v.opts.reduce((a, o) => a + o.n, 0); fresh("vote", v.opts.map(o => o.title).join()); add(head(v.won >= 0 ? "Up next" : "What plays next?", v.won < 0 ? v.left : 0), ...v.opts.map((o, i) => choice("vote", o, i + 1, t, v.won >= 0, v.won === i))); }
    if (g.cup) { const k = g.cup; if (k.champ) add(head("The champion"), choice("cup", k.champ, 0, 0, true, true)); else { fresh("cup", k.id + k.round + k.match); const t = k.a.n + k.b.n; add(head(k.of > 1 ? `${k.round}, match ${k.match} of ${k.of}` : k.round, k.won < 0 ? k.left : 0), choice("cup", k.a, 1, t, k.won >= 0, k.won === 0), choice("cup", k.b, 2, t, k.won >= 0, k.won === 1)); } }
    if (g.aux) {
      const a = g.aux, you = d?.me && a.who.toLowerCase() === `${d.me} (web)`.toLowerCase(), name = a.who.replace(/ \(web\)$/, ""); fresh("aux", a.step === "play" ? a.who + a.title : "hat");
      if (a.step === "play") add(head(you ? "Your song is on" : `${name} has the aux`), el("p", "dim", you ? "Chat decides if you get another one." : a.title), ...(you ? [] : [(() => { const t = el("div", "two"); t.append(big(`Keep ${a.keep || ""}`, "yes", picked.aux === "keep", () => tap("aux", "keep")), big(`Pass ${a.pass || ""}`, "no", picked.aux === "pass", () => tap("aux", "pass"))); return t; })()]));
      else if (you && a.step === "pick") add(head("You have the aux!", a.left), el("p", "", "Pick a song below. It goes straight to the front."));
      else if (!you) add(head(a.who ? `${name} has the aux` : "Who wants the aux?"), el("p", "dim", "Whoever has it picks the music until chat passes it on."), big(picked.aux === "!aux" ? "Your name is in the hat" : "Put my name in the hat", "wide", picked.aux === "!aux", () => tap("aux", "!aux")));
    }
    if (g.bet && !g.bet.over) { const b = g.bet, c = el("div", "chips"), t = el("div", "two"); fresh("bet", b.title); for (const n of [50, 100, 250, 500]) { const x = el("button", bet === n ? "on" : "", `${n} coins`); x.type = "button"; x.onclick = () => { bet = n; games(); }; c.append(x); } t.append(big("Hit", "yes", /^!hit/.test(picked.bet || ""), () => tap("bet", `!hit ${bet}`)), big("Miss", "no", /^!miss/.test(picked.bet || ""), () => tap("bet", `!miss ${bet}`))); add(head("Will chat love this song?", b.left), c, t); }
    if (g.bet?.over) add(head(g.bet.over === "hit" ? "It's a hit!" : "It's a miss"), el("p", "dim", g.bet.title));
    if (g.boss) { const o = g.boss, bar = el("div", "hp"), f = el("i"); f.style.width = Math.max(0, o.hp / o.max * 100) + "%"; bar.append(f); add(head(o.end === "won" ? "Chat wins!" : o.end ? `${o.name} got away` : o.name, o.end ? 0 : o.left), bar, ...(o.end ? [] : [big("Hit it!", "wide", false, () => { post("request/tap", { say: "hit" }).catch(e => { if (!/fast/.test(e.message)) say(e.message, false); }); })])); }
    if (g.sing && !g.sing.wait) { fresh("sing", g.sing.id + g.sing.title); add(head(g.sing.stars ? `${"★".repeat(g.sing.stars)} ${g.sing.score} points` : "Karaoke time"), el("p", "dim", g.sing.title), ...(g.sing.stars ? [] : [big(picked.sing ? "You clapped" : "Clap", "wide", picked.sing, () => tap("sing", "clap"))])); }
    if (g.bingo) { const b = g.bingo, c = el("div", "cells"); fresh("bingo", b.id); c.style.gridTemplateColumns = `repeat(${b.size},minmax(0,1fr))`; b.cells.forEach((x, i) => { const e = el("button", (x.on ? "hit" : "") + (picked.bingo === `!bingo ${i + 1}` ? " on" : ""), x.t); e.type = "button"; e.disabled = x.on || b.line.length > 0; e.onclick = () => tap("bingo", `!bingo ${i + 1}`); c.append(e); }); add(head(b.line.length ? "Bingo!" : "What happens next?"), el("p", "dim", b.line.length ? b.won.length ? `${b.won.join(", ")} called it` : "Nobody saw it coming" : "Tap a square to call it."), c); }
    box.replaceChildren(...out); box.hidden = !out.length;
  }
})();
