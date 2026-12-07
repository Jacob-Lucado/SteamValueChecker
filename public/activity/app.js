// Game Night Arcade: the Discord Activity's page. It signs in through the Activity, joins the room for this voice channel,
// then checks in about once a second and draws whatever phase the room is in. The server keeps the game moving.
import { DiscordSDK } from "./sdk.js";

const CLIENT = document.body.dataset.client;
const app = document.getElementById("app");
const params = new URLSearchParams(location.search);
let sdk = null, session = "", me = null, instance = "", guild = null, channel = null;
let view = null, offset = 0, screenKey = "", polling = 0, busy = false, leaderboard = null;
// Sketch It's canvas: strokes from the server (for guessers) or drawn here (for the artist)
const pad = { round: 0, strokes: [], gen: -1, local: [], cur: null, out: [], dirty: false, fresh: null, color: "#111111", size: 10 };

// ---------- little helpers ----------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k)));
  return el;
}
const pic = u => (u ? "img?u=" + encodeURIComponent(u) : "logo.png");
const avatar = (p, size = 40) => p.bot ? h("span", { class: "av botav", style: { width: size + "px", height: size + "px", fontSize: Math.round(size * 0.55) + "px" }, text: "🤖" })
  : h("img", { class: "av", src: pic(p.avatar), alt: "", width: size, height: size, loading: "lazy" });
const serverNow = () => Date.now() + offset;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function toast(text, kind = "") {
  const t = h("div", { class: "toast " + kind, text });
  document.body.append(t);
  setTimeout(() => t.classList.add("out"), 2600);
  setTimeout(() => t.remove(), 3100);
}

async function api(path, body) {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(session ? { Authorization: "Bearer " + session } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let data = null; try { data = await res.json(); } catch { /* empty */ }
  if (res.status === 401 && sdk) { await signIn(); return api(path, body); } // the server restarted: sign in again quietly
  if (!res.ok) throw new Error(data?.error || "Something went wrong. Try again.");
  return data;
}
function take(v) {
  if (!v || !v.phase) return;
  offset = v.serverNow - Date.now();
  const q = v.question;
  if (q?.kind === "sketch" && v.phase === "question") {
    const mineToDraw = q.drawer === v.me;
    if (pad.round !== v.round) { pad.round = v.round; pad.strokes = []; pad.gen = -1; pad.local = []; }
    if (!mineToDraw && Array.isArray(q.strokes)) {
      if (q.gen !== pad.gen || q.from === 0) { pad.strokes = q.strokes.slice(); pad.gen = q.gen; pad.dirty = true; }
      else if (q.from === pad.strokes.length) { pad.strokes.push(...q.strokes); pad.fresh = q.strokes; }
      else { pad.gen = -1; } // out of step: the next check-in sends everything again
    }
  }
  if (q?.kind === "sketch" && v.phase === "reveal" && Array.isArray(q.strokes) && q.from === 0 && (pad.gen !== q.gen || pad.strokes.length !== q.total)) { pad.strokes = q.strokes.slice(); pad.gen = q.gen; pad.dirty = true; }
  if (v.pool) takePool(v.pool);
  view = v;
  draw();
}

// ---------- starting up ----------
async function signIn() {
  const { code } = await sdk.commands.authorize({ client_id: CLIENT, response_type: "code", state: "", prompt: "none", scope: ["identify"] });
  const t = await api("api/token", { code });
  session = t.session; me = t.user;
  await sdk.commands.authenticate({ access_token: t.access_token });
}

async function boot() {
  if (!params.has("frame_id")) return outside();
  try {
    sdk = new DiscordSDK(CLIENT);
    await sdk.ready();
    await signIn();
    instance = sdk.instanceId; guild = sdk.guildId; channel = sdk.channelId;
    take(await api("api/join", { instance, guild, channel }));
    // launched from a Quick Launch button: the host's game is already picked
    const want = /^arcade:([a-z0-9]+)$/.exec(sdk.customId || "")?.[1];
    if (want && view.games[want] && view.isHost && view.phase === "lobby") take(await api("api/control", { instance, action: "settings", game: want, rounds: view.rounds }));
    loop();
    if (guild) api("api/top?guild=" + encodeURIComponent(guild)).then(r => { leaderboard = r.top; if (view?.phase === "lobby") { screenKey = ""; draw(); } }).catch(() => {});
  } catch (e) {
    app.replaceChildren(h("div", { class: "boot" }, h("img", { src: "logo.png", alt: "", width: 64, height: 64 }), h("p", { text: e.message || "Couldn't start the Arcade." }),
      h("button", { class: "btn", text: "Try again", onclick: () => location.reload() })));
  }
}

function outside() {
  app.replaceChildren(h("div", { class: "outside" },
    h("img", { src: "logo.png", alt: "", width: 72, height: 72 }),
    h("h1", { class: "title" }, "GAME NIGHT ", h("span", { text: "ARCADE" })),
    h("p", { text: "This is a Discord Activity: party games for everyone in a voice channel." }),
    h("ol", {}, h("li", { text: "Join a voice channel in a server with Steam Value Checker." }), h("li", {}, "Press the ", h("b", { text: "🚀 Activities" }), " button (or use ", h("code", { text: "/together arcade" }), ")."), h("li", {}, "Pick ", h("b", { text: "Steam Value Checker" }), " and invite your friends.")),
    h("a", { class: "btn", href: "/", target: "_top", text: "Back to Steam Value Checker" })));
}

async function loop() {
  const me_ = ++polling;
  while (me_ === polling) {
    const sk = view?.phase === "question" && view.question?.kind === "sketch";
    try { take(await api("api/state?i=" + encodeURIComponent(instance) + (sk ? `&s=${pad.strokes.length}&g=${pad.gen}` : "") + (view?.pool ? `&ps=${cue.seen}` : ""))); }
    catch (e) { if (/closed/.test(e.message)) { try { take(await api("api/join", { instance, guild, channel })); } catch { /* try again */ } } }
    await sleep(view?.phase === "question" ? (view.question?.kind === "sketch" ? 300 : 600) : 1000);
  }
}

// ---------- drawing ----------
function draw() {
  const v = view;
  const tk = v.table ? `${v.table.hand}:${v.table.street}:${v.table.toAct}:${v.table.board.length}:${JSON.stringify(v.table.you)}:${v.table.seats.map(x => x.stack + "/" + x.bet + "/" + x.folded + "/" + x.out + "/" + x.last).join(",")}` : "";
  const pk = v.pool ? `pool:${v.pool.turn}:${v.pool.inHand}:${v.pool.over}:${v.pool.yourTurn}:${v.pool.players.map(p => p.group).join()}:${v.pool.sunk.length}` : "";
  const tg = v.turn ? JSON.stringify({ ...v.turn, deadline: 0 }) : "";
  const key = `${tg}${tk}${pk}${v.phase}:${v.round}:${v.game}:${v.rounds}:${v.loading}:${v.isHost}:${v.you?.raw !== null && v.you?.raw !== undefined}:${v.you?.gained > 0}:${v.question?.drawer || ""}`;
  if (key !== screenKey) {
    screenKey = key;
    app.replaceChildren(v.phase === "lobby" ? lobby(v) : v.phase === "results" ? results(v) : v.phase === "table" ? (v.turn ? turnScreen(v) : v.pool ? poolScreen(v) : tableScreen(v)) : play(v));
  }
  update(v);
}

function topbar(v) {
  const g = v.question ? { emoji: v.question.emoji, name: v.game === "mix" ? `Marathon · ${v.question.title}` : v.question.title } : v.games[v.game];
  return h("header", { class: "top" },
    h("div", { class: "brand" }, h("img", { src: "logo.png", alt: "", width: 28, height: 28 }), h("span", {}, "GAME NIGHT ", h("b", { text: "ARCADE" }))),
    v.phase === "lobby" || v.phase === "results" ? (v.level ? h("div", { class: "lvl", title: `${v.level.xp.toLocaleString("en-US")} Arcade XP` }, h("b", { text: `LV ${v.level.level}` }), h("span", { class: "lvlbar" }, h("i", { style: { width: Math.round(100 * v.level.into / v.level.need) + "%" } }))) : null) : h("div", { class: "where" }, h("span", { class: "gname", text: `${g.emoji} ${g.name}` }), h("span", { class: "rnd", text: `Round ${v.round} of ${v.total}` }), h("span", { class: "secs", id: "secs" })));
}

function playersPanel(v) {
  const canBot = v.isHost && (v.phase === "lobby" || v.phase === "results");
  return h("aside", { class: "players" }, h("h3", { text: "Players" }), h("ul", { id: "plist" }),
    canBot ? h("button", { class: "btn ghost addbot", text: "🤖 Add a bot", title: "Bots play along so you can try a game, even on your own", onclick: () => act({ action: "addbot" }) }) : null);
}
function paintPlayers(v) {
  const ul = document.getElementById("plist");
  if (!ul) return;
  ul.replaceChildren(...v.players.map((p, i) => h("li", { class: (p.id === v.me ? "me " : "") + (p.answered && v.phase === "question" ? "done" : "") },
    h("span", { class: "rank", text: v.phase === "lobby" ? "" : String(i + 1) }), avatar(p, 32),
    h("span", { class: "pname" }, p.name, p.host ? h("i", { class: "crown", title: "Host", text: "👑" }) : null, p.bot ? h("i", { class: "bottag", text: "BOT" }) : null,
      p.drawing ? h("i", { class: "crown", title: "Drawing", text: "🎨" }) : null,
      p.bot && v.isHost && v.phase === "lobby" ? h("button", { class: "kick", title: "Remove this bot", text: "×", onclick: () => act({ action: "removebot", game: p.id }) }) : null),
    v.phase === "lobby" ? null : h("span", { class: "pts", text: p.score.toLocaleString("en-US") }),
    v.phase === "question" ? h("span", { class: "tick", text: p.answered ? "✓" : "…" }) : null,
    v.phase === "reveal" && p.gained ? h("span", { class: "gain", text: "+" + p.gained }) : null)));
}

function lobby(v) {
  const host = v.isHost;
  const card = ([id, g]) => h("button", { class: "game" + (v.game === id ? " on" : ""), "data-id": id, disabled: !host || v.loading,
    onclick: () => host && act({ action: "settings", game: id, rounds: v.rounds }) },
    h("span", { class: "gemoji", text: g.emoji }), h("b", { text: g.name }), h("small", { text: g.blurb }));
  const cards = Object.entries(v.groups).map(([gid, label]) => h("div", { class: "group" }, h("h4", { text: label }),
    h("div", { class: "games" }, ...Object.entries(v.games).filter(([, g]) => g.group === gid).map(card))));
  const rounds = h("div", { class: "pills" }, ...[5, 8, 10].map(n => h("button", { class: "pill" + (v.rounds === n ? " on" : ""), disabled: !host || v.loading, text: `${n} rounds`,
    onclick: () => host && act({ action: "settings", game: v.game, rounds: n }) })));
  const start = host
    ? h("button", { class: "btn big", id: "start", disabled: v.loading, text: v.loading ? "Getting the games ready…" : `Start ${v.games[v.game].name}`, onclick: () => startGame(v.game, v.rounds) })
    : h("p", { class: "wait", text: v.loading ? "Getting the games ready…" : "Waiting for the host to start…" });
  const board = leaderboard && leaderboard.length ? h("section", { class: "board" }, h("h3", { text: "This server's best" }),
    h("ol", {}, ...leaderboard.slice(0, 5).map(r => h("li", {}, h("span", { text: r.name || "Player" }), h("small", { text: `${r.wins} win${r.wins === 1 ? "" : "s"} · ${Number(r.points).toLocaleString("en-US")} pts` }))))) : null;
  return h("div", { class: "screen lobby" }, topbar(v),
    h("div", { class: "cols" },
      h("section", { class: "main" },
        h("h1", { class: "title" }, "PICK A ", h("span", { text: "GAME" })),
        v.prizes?.length ? h("div", { class: "prizebar" }, h("b", { text: "🏆 Up for grabs" }), ...v.prizes.map(p => h("span", { class: "chip", text: `${p.title} · ${p.rule === "weekly" ? "this week's top scorer" : `first to ${p.target} win${p.target === 1 ? "" : "s"}`}` }))) : null,
        ...cards, h("div", { class: "startbar" }, rounds, start),
        host ? h("p", { class: "hint", text: "Everyone in the voice channel can join by opening the Activity." }) : null),
      h("div", { class: "side" }, playersPanel(v), board)));
}

function play(v) {
  const q = v.question;
  if (!q) return h("div", { class: "screen" }, topbar(v), h("p", { class: "wait", text: "Get ready…" }));
  const reveal = v.phase === "reveal";
  let body;
  if (q.kind === "price") body = priceQ(v, q, reveal);
  else if (q.kind === "hilo") body = hiloQ(v, q, reveal);
  else if (q.kind === "year" || q.kind === "meta") body = numberQ(v, q, reveal);
  else if (q.kind === "quick" || q.kind === "blurb" || q.kind === "dev") body = choiceQ(v, q, reveal);
  else if (q.kind === "timeline") body = timelineQ(v, q, reveal);
  else if (q.kind === "sketch") body = sketchQ(v, q, reveal);
  else body = guessQ(v, q, reveal);
  return h("div", { class: "screen play " + q.kind + (reveal ? " reveal" : "") }, topbar(v),
    h("div", { class: "timer" }, h("div", { class: "bar", id: "bar" })),
    h("div", { class: "cols" }, h("section", { class: "main" }, body, reveal ? revealFoot(v) : null), h("div", { class: "side" }, playersPanel(v))));
}

function art(game, cls = "art") { return h("img", { class: cls, src: pic(game.header), alt: game.name, width: 460, height: 215 }); }
const meta = g => h("div", { class: "meta" }, g.year ? h("span", { class: "chip", text: g.year }) : null, ...(g.genres || []).slice(0, 3).map(x => h("span", { class: "chip", text: x })));

function priceQ(v, q, reveal) {
  const box = h("div", { class: "qcard" }, art(q.game), h("h2", { text: q.game.name }), meta(q.game));
  if (reveal) return h("div", {}, box, h("div", { class: "answer" }, h("small", { text: "It launched at" }), h("strong", { text: q.answer })));
  const mine = v.you?.answer;
  if (mine) return h("div", {}, box, h("p", { class: "locked", text: `Locked in at ${mine}. Waiting for the others…` }));
  const input = h("input", { id: "ans", type: "text", inputmode: "decimal", placeholder: "19.99", maxlength: "8", autocomplete: "off", "aria-label": "Your price guess" });
  const go = () => { if (input.value.trim()) send(input.value.trim()); };
  input.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  setTimeout(() => input.focus(), 50);
  return h("div", {}, box, h("p", { class: "ask", text: "What did it cost at launch on Steam? (US dollars)" }),
    h("div", { class: "row" }, h("span", { class: "dollar", text: "$" }), input, h("button", { class: "btn", text: "Lock it in", onclick: go })));
}

function hiloQ(v, q, reveal) {
  const a = h("div", { class: "side-card" }, art(q.a), h("h2", { text: q.a.name }), h("div", { class: "val", text: q.a.value }));
  const bVal = reveal ? h("div", { class: "val big " + (q.answer.dir === "Higher" ? "up" : "down"), text: q.answer.value }) : h("div", { class: "val q", text: "?" });
  const b = h("div", { class: "side-card" }, art(q.b), h("h2", { text: q.b.name }), bVal);
  const mine = v.you?.answer;
  const choose = dir => send(dir);
  const buttons = reveal ? h("p", { class: "answer small" }, h("strong", { text: q.answer.dir }), mine ? (mine === (q.answer.dir === "Higher" ? "h" : "l") ? " · you got it" : " · not this time") : " · no answer from you")
    : mine ? h("p", { class: "locked", text: `You picked ${mine === "h" ? "higher" : "lower"}. Waiting for the others…` })
    : h("div", { class: "row hl" }, h("button", { class: "btn up", text: "▲ Higher", onclick: () => choose("h") }), h("button", { class: "btn down", text: "▼ Lower", onclick: () => choose("l") }));
  return h("div", {}, h("p", { class: "ask", text: `Which way does the ${q.label} go?` }), h("div", { class: "vs" }, a, h("div", { class: "vsx", text: "VS" }), b), buttons);
}

function guessQ(v, q, reveal) {
  const shot = h("div", { class: "shotwrap" + (q.kind === "zoom" ? " zoom" : "") }, h("img", { id: "shot", class: "shot", src: pic(q.shot), alt: "A screenshot from the game", width: 600, height: 338,
    style: q.focus ? { transformOrigin: `${q.focus.x}% ${q.focus.y}%` } : null }));
  const hints = h("div", { class: "meta", id: "hints" });
  if (reveal) {
    const got = v.players.filter(p => p.gained > 0);
    return h("div", {}, h("div", { class: "shotwrap clear" }, h("img", { class: "shot", src: pic(q.shot), alt: "", width: 600, height: 338 })),
      h("div", { class: "answer" }, h("small", { text: "It was" }), h("strong", { text: q.answer })),
      h("p", { class: "ask", text: got.length ? `${got.map(p => p.name).join(", ")} got it.` : "Nobody got this one." }));
  }
  const done = v.you?.gained > 0;
  const input = h("input", { id: "ans", type: "text", placeholder: "Type the game's name", maxlength: "80", autocomplete: "off", spellcheck: "false", "aria-label": "Your guess", disabled: done });
  const go = async () => { const val = input.value.trim(); if (!val) return; const r = await send(val); if (r === "wrong") { input.classList.remove("shake"); void input.offsetWidth; input.classList.add("shake"); input.select(); } };
  input.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  if (!done) setTimeout(() => input.focus(), 50);
  return h("div", {}, shot, hints, done ? h("p", { class: "locked good", text: "You got it! Waiting for the others…" })
    : h("div", { class: "row" }, input, h("button", { class: "btn", text: "Guess", onclick: go })));
}

// Release Year and Critic Score: a slider with a big number, then lock it in
function numberQ(v, q, reveal) {
  const yr = q.kind === "year";
  const g = q.game;
  const box = h("div", { class: "qcard" }, art(reveal && q.reveal?.shot && yr ? { ...g, header: q.reveal.header } : g), h("h2", { text: g.name }), meta(yr ? { ...g, year: reveal ? q.reveal.year : null } : g));
  if (reveal) return h("div", {}, box, h("div", { class: "answer" }, h("small", { text: yr ? "It came out in" : "Metacritic gave it" }), h("strong", { text: String(q.answer) })));
  const mine = v.you?.answer;
  if (mine) return h("div", {}, box, h("p", { class: "locked", text: `Locked in at ${mine}. Waiting for the others…` }));
  const min = yr ? 1990 : 20, max = yr ? 2026 : 100, start = yr ? 2014 : 75;
  const out = h("div", { class: "bignum", text: String(start) });
  const slide = h("input", { id: "ans", type: "range", min: String(min), max: String(max), step: "1", value: String(start), "aria-label": yr ? "Release year" : "Metacritic score" });
  slide.addEventListener("input", () => { out.textContent = slide.value; });
  const nudge = d => h("button", { class: "btn ghost nudge", text: d > 0 ? "+" : "−", onclick: () => { slide.value = String(Math.min(max, Math.max(min, Number(slide.value) + d))); out.textContent = slide.value; } });
  return h("div", {}, box, h("p", { class: "ask", text: yr ? "What year did it come out on Steam?" : "What did the critics score it on Metacritic?" }), out,
    h("div", { class: "row slide" }, nudge(-1), slide, nudge(1)),
    h("div", { class: "row center" }, h("button", { class: "btn big", text: "Lock it in", onclick: () => send(slide.value) })));
}

// Screenshot Sprint, Description Detective and Who Made It?: four big buttons
const SHAPES = ["▲", "◆", "●", "■"];
function choiceQ(v, q, reveal) {
  let top;
  if (q.kind === "quick") top = h("div", { class: "shotwrap small" }, h("img", { class: "shot", src: pic(q.shot), alt: "A screenshot from the game", width: 600, height: 338 }));
  else if (q.kind === "blurb") top = h("blockquote", { class: "blurb" }, q.text, h("div", { class: "meta" }, ...(q.genres || []).map(x => h("span", { class: "chip", text: x }))));
  else top = h("div", { class: "qcard" }, art(q.game), h("h2", { text: q.game.name }), meta(q.game));
  const ask = { quick: "Which game is this?", blurb: "Which game's store page says this?", dev: "Who made it?" }[q.kind];
  const mine = v.you?.raw;
  const counts = reveal ? q.choices.map((_, i) => v.players.filter(p => p.pick === i).length) : null;
  const buttons = h("div", { class: "choices" }, ...q.choices.map((c, i) => h("button", {
    class: `choice c${i}` + (reveal ? (i === q.answer ? " right" : mine === i ? " wrong" : " dim") : mine === i ? " picked" : mine !== null && mine !== undefined ? " dim" : ""),
    disabled: reveal || (mine !== null && mine !== undefined), onclick: () => send(i) },
    h("span", { class: "shape", text: SHAPES[i] }), h("span", { class: "ctext", text: c }), reveal && counts[i] ? h("span", { class: "count", text: String(counts[i]) }) : null)));
  return h("div", {}, top, h("p", { class: "ask", text: reveal ? (q.kind === "dev" ? `Made by ${q.choices[q.answer]}.` : q.reveal ? `It was ${q.reveal.name}.` : "") : mine !== null && mine !== undefined ? "Locked in. Waiting for the others…" : ask }), buttons);
}

// Timeline: tap the games oldest to newest
function timelineQ(v, q, reveal) {
  const mine = v.you?.raw;
  if (reveal) {
    return h("div", {}, h("p", { class: "ask", text: "Oldest to newest:" }), h("div", { class: "tl" }, ...q.answer.map((gi, pos) => {
      const g = q.games[gi];
      return h("div", { class: "tlcard " + (Array.isArray(mine) && mine[pos] === gi ? "right" : "") }, h("span", { class: "tln", text: String(pos + 1) }), art(g), h("b", { text: g.name }), h("strong", { text: g.year }));
    })));
  }
  if (Array.isArray(mine)) return h("div", {}, h("p", { class: "locked", text: "Locked in. Waiting for the others…" }));
  const order = [];
  const cards = q.games.map((g, i) => h("button", { class: "tlcard pick", "data-i": String(i), onclick: e => {
    const at = order.indexOf(i);
    if (at >= 0) order.splice(at, 1); else if (order.length < 4) order.push(i);
    paint();
  } }, h("span", { class: "tln" }), art(g), h("b", { text: g.name })));
  const go = h("button", { class: "btn big", text: "Lock it in", disabled: true, onclick: () => send(order.slice()) });
  const paint = () => {
    cards.forEach((c, i) => { const at = order.indexOf(i); c.querySelector(".tln").textContent = at >= 0 ? String(at + 1) : ""; c.classList.toggle("on", at >= 0); });
    go.disabled = order.length !== 4;
  };
  return h("div", {}, h("p", { class: "ask", text: "Tap them from oldest to newest. Tap again to undo." }), h("div", { class: "tl" }, ...cards),
    h("div", { class: "row center" }, h("button", { class: "btn ghost", text: "Start over", onclick: () => { order.length = 0; paint(); } }), go));
}

// Sketch It: one artist draws, everyone else guesses
const COLORS = ["#111111", "#ffffff", "#ef4444", "#f97316", "#facc15", "#22c55e", "#3b82f6", "#a855f7", "#ec4899", "#8b5a2b"];
const SIZES = [4, 10, 24, 60];
function sketchQ(v, q, reveal) {
  const artist = q.drawer === v.me;
  const canvas = h("canvas", { id: "pad", class: "pad", width: 1000, height: 750 });
  const wrap = h("div", { class: "padwrap" }, canvas);
  setTimeout(() => repaint(), 0);
  if (reveal) return h("div", {}, wrap, h("div", { class: "answer" }, h("small", { text: `${q.drawerName} was drawing` }), h("strong", { text: q.word })));
  const hint = h("div", { class: "wordhint", id: "hint", text: artist ? q.word : q.hint });
  if (artist) {
    hookPen(canvas);
    const tools = h("div", { class: "tools" },
      ...COLORS.map(c => h("button", { class: "sw" + (pad.color === c ? " on" : ""), title: c === "#ffffff" ? "Eraser" : c, style: { background: c }, onclick: e => { pad.color = c; e.currentTarget.parentElement.querySelectorAll(".sw").forEach(b => b.classList.toggle("on", b === e.currentTarget)); } })),
      ...SIZES.map(s => h("button", { class: "sz" + (pad.size === s ? " on" : ""), title: `Brush ${s}`, onclick: e => { pad.size = s; e.currentTarget.parentElement.querySelectorAll(".sz").forEach(b => b.classList.toggle("on", b === e.currentTarget)); } }, h("i", { style: { width: Math.max(4, s / 3) + "px", height: Math.max(4, s / 3) + "px" } }))),
      h("button", { class: "btn ghost", text: "↶ Undo", onclick: () => { pad.local.pop(); repaint(); penSend("undo"); } }),
      h("button", { class: "btn ghost", text: "Clear", onclick: () => { pad.local = []; repaint(); penSend("clear"); } }));
    return h("div", {}, h("div", { class: "drawhead" }, h("div", {}, h("small", { text: "You're drawing" }), hint), q.ref ? h("img", { class: "ref", src: pic(q.ref), alt: "", width: 184, height: 86 }) : null), wrap, tools,
      h("p", { class: "hint", text: "No letters or numbers! Everyone else is guessing. You score for every player who gets it." }));
  }
  const input = h("input", { id: "ans", type: "text", placeholder: "Type the game's name", maxlength: "80", autocomplete: "off", spellcheck: "false", "aria-label": "Your guess", disabled: v.you?.gained > 0 });
  const go = async () => { const val = input.value.trim(); if (!val) return; const r = await send(val); if (r === "wrong") { input.value = ""; input.classList.remove("shake"); void input.offsetWidth; input.classList.add("shake"); } };
  input.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  if (!(v.you?.gained > 0)) setTimeout(() => input.focus(), 50);
  return h("div", {}, h("div", { class: "drawhead" }, h("div", {}, h("small", { text: `${q.drawerName} is drawing` }), hint)), wrap,
    v.you?.gained > 0 ? h("p", { class: "locked good", text: "You got it! Waiting for the others…" }) : h("div", { class: "row" }, input, h("button", { class: "btn", text: "Guess", onclick: go })),
    h("div", { class: "feed", id: "feed" }));
}
function strokeTo(ctx, s, from = 0) {
  ctx.strokeStyle = s.c; ctx.lineWidth = s.w; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = from; i < s.p.length; i += 2) { if (i === from) ctx.moveTo(s.p[i], s.p[i + 1]); else ctx.lineTo(s.p[i], s.p[i + 1]); }
  if (s.p.length === 2) ctx.lineTo(s.p[0] + 0.1, s.p[1]);
  ctx.stroke();
}
function repaint() {
  const c = document.getElementById("pad"); if (!c) return;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height);
  const list = view?.question?.drawer === view?.me && view.phase === "question" ? pad.local : pad.strokes;
  for (const s of list) strokeTo(ctx, s);
  if (pad.cur) strokeTo(ctx, pad.cur);
  pad.dirty = false; pad.fresh = null;
}
function hookPen(canvas) {
  const at = e => { const r = canvas.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1000), Math.round((e.clientY - r.top) / r.height * 750)]; };
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); pad.cur = { c: pad.color, w: pad.size, p: at(e) }; repaint(); });
  canvas.addEventListener("pointermove", e => {
    if (!pad.cur) return;
    const [x, y] = at(e), n = pad.cur.p.length;
    if (Math.abs(x - pad.cur.p[n - 2]) + Math.abs(y - pad.cur.p[n - 1]) < 3) return;
    pad.cur.p.push(x, y);
    const ctx = canvas.getContext("2d"); strokeTo(ctx, { ...pad.cur, p: pad.cur.p.slice(-4) });
  });
  const end = () => { if (!pad.cur) return; pad.local.push(pad.cur); pad.out.push(pad.cur); pad.cur = null; penSend(); };
  canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end); canvas.addEventListener("pointerleave", end);
}
// Long strokes go out in pieces while they're being drawn, so guessers see the drawing appear live.
setInterval(() => {
  if (!pad.cur || pad.cur.p.length < 4) return;
  const piece = pad.cur; pad.local.push(piece); pad.out.push(piece);
  pad.cur = { c: piece.c, w: piece.w, p: piece.p.slice(-2) };
  penSend();
}, 250);
let penBusy = false;
async function penSend(action = null) {
  if (penBusy && !action) return;
  penBusy = true;
  const strokes = pad.out.splice(0, 40);
  try { await api("api/draw", { instance, strokes, ...(action ? { action } : {}) }); } catch (e) { if (!/not your turn/i.test(e.message)) toast(e.message, "bad"); }
  finally { penBusy = false; if (pad.out.length) penSend(); }
}

function revealFoot(v) {
  if (["price", "year", "meta"].includes(v.question.kind)) {
    const rows = v.players.filter(p => p.answer).sort((a, b) => b.gained - a.gained);
    return h("div", { class: "guesses" }, ...rows.map(p => h("div", { class: "g" }, avatar(p, 28), h("span", { text: p.name }), h("b", { text: p.answer }), h("i", { text: "+" + p.gained }))),
      nextBar(v));
  }
  const scored = v.players.filter(p => p.gained > 0).sort((a, b) => b.gained - a.gained);
  return h("div", {}, scored.length ? h("div", { class: "guesses" }, ...scored.map(p => h("div", { class: "g" }, avatar(p, 28), h("span", { text: p.name }), h("b", { text: p.answer || "" }), h("i", { text: "+" + p.gained })))) : null, nextBar(v));
}
function nextBar(v) {
  const last = v.round >= v.total;
  return h("div", { class: "next" }, h("span", { id: "nextIn" }), v.isHost ? h("button", { class: "btn ghost", text: last ? "See the results" : "Next round →", onclick: () => act({ action: "next" }) }) : null);
}

let resultSound = null;
function results(v) {
  const r = v.results?.ranked || v.players;
  const tag = `${v.results?.game}:${r.map(p => p.id + p.score).join()}`;
  if (resultSound !== tag) { resultSound = tag; const mine = r.findIndex(p => p.id === v.me); if (mine === 0) sfx.play("win"); else if (mine > 0) sfx.play("lose"); }
  const [a, b, c] = r;
  const pod = (p, place) => p ? h("div", { class: "pod p" + place }, avatar(p, place === 1 ? 84 : 64), h("b", { text: p.name }), h("span", { text: p.score.toLocaleString("en-US") + " pts" }), h("div", { class: "step", text: String(place) })) : h("div", { class: "pod empty" });
  return h("div", { class: "screen results" }, topbar(v),
    h("h1", { class: "title" }, (a && a.id === v.me) ? "YOU " : "", h("span", { text: a ? (a.id === v.me ? "WIN!" : `${a.name.toUpperCase()} WINS!`) : "GAME OVER" })),
    v.results?.note ? h("p", { class: "wait", text: v.results.note }) : null,
    h("div", { class: "podium" }, pod(b, 2), pod(a, 1), pod(c, 3)),
    ...(v.results?.prizes || []).map(p => h("div", { class: "prizewin" }, `🏆 ${p.winner} won `, h("b", { text: p.title }), "! The key is waiting on their dashboard.")),
    v.results?.mine ? h("div", { class: "xpgain" }, h("strong", { text: `+${v.results.mine.xp} XP` }), v.results.mine.firstToday ? h("span", { class: "chip", text: "First game today +50" }) : null,
      h("span", { class: "lvl big" }, h("b", { text: `LV ${v.results.mine.level}` }), h("span", { class: "lvlbar" }, h("i", { style: { width: Math.round(100 * v.results.mine.into / v.results.mine.need) + "%" } }))),
      v.results.mine.leveled ? h("span", { class: "levelup", text: "LEVEL UP!" }) : null) : null,
    r.length > 3 ? h("ol", { class: "rest", start: "4" }, ...r.slice(3).map(p => h("li", {}, h("span", { text: p.name }), h("b", { text: p.score.toLocaleString("en-US") })))) : null,
    v.isHost ? h("div", { class: "row center" },
      h("button", { class: "btn big", text: "Play again", onclick: () => startGame(v.game, v.rounds) }),
      h("button", { class: "btn ghost", text: "Pick another game", onclick: () => act({ action: "lobby" }) }))
      : h("p", { class: "wait", text: "The host picks what's next." }));
}

// the parts that change every check-in without redrawing the screen (so typing isn't interrupted)
function update(v) {
  paintPlayers(v);
  startClock();
  const nextIn = document.getElementById("nextIn");
  if (nextIn && v.phase === "reveal") nextIn.textContent = `Next in ${Math.max(0, Math.ceil((v.deadline - serverNow()) / 1000))}s`;
  if (v.question?.kind === "sketch") {
    const hint = document.getElementById("hint");
    if (hint && v.phase === "question" && v.question.drawer !== v.me) hint.textContent = v.question.hint;
    const feed = document.getElementById("feed");
    if (feed) feed.replaceChildren(...(v.question.feed || []).slice(-6).map(f => h("span", {}, h("b", { text: f.name + ": " }), f.text)));
    const c = document.getElementById("pad");
    if (c && v.question.drawer !== v.me) { if (pad.dirty || v.phase !== "question") repaint(); else if (pad.fresh) { const ctx = c.getContext("2d"); for (const s of pad.fresh) strokeTo(ctx, s); pad.fresh = null; } }
  }
  if (v.phase === "question" && v.question?.kind === "zoom") {
    const shot = document.getElementById("shot");
    const prog = Math.min(1, Math.max(0, (serverNow() - v.startedAt) / (v.seconds * 1000)));
    if (shot) { shot.style.transition = "transform 1s linear"; shot.style.transform = `scale(${(1 + 7 * Math.pow(1 - prog, 2.2)).toFixed(3)})`; }
  }
  if (v.phase === "question" && v.question?.kind === "zoom") paintHints(v);
  if (v.phase === "question" && v.question?.kind === "guess") {
    const shot = document.getElementById("shot");
    const prog = Math.min(1, Math.max(0, (serverNow() - v.startedAt) / (v.seconds * 1000)));
    if (shot) { const blur = 26 * Math.pow(1 - prog, 1.4); shot.style.transition = "filter 1s linear, transform 1s linear"; shot.style.filter = `blur(${blur.toFixed(1)}px) saturate(${(0.6 + prog * 0.4).toFixed(2)})`; shot.style.transform = `scale(${(1.25 - prog * 0.25).toFixed(3)})`; }
    paintHints(v);
  }
}
function paintHints(v) {
  {
    const hints = document.getElementById("hints"), hn = v.question.hint;
    if (hints) {
      const want = [hn.year && "📅 " + hn.year, ...(hn.genres || []), hn.dev && "🛠 " + hn.dev].filter(Boolean);
      // only redraw when a new hint arrives, so the chips don't pop every second
      if (hints.dataset.k !== want.join("|")) { hints.dataset.k = want.join("|"); hints.replaceChildren(...(want.length ? want.map(t => h("span", { class: "chip", text: t })) : [h("span", { class: "chip dim", text: "Hints appear as the picture clears" })])); }
    }
  }
}

// the timer bar and seconds, redrawn every frame from the server's deadline
let clockOn = false;
function startClock() {
  if (clockOn) return; clockOn = true;
  const frame = () => {
    const v = view, bar = document.getElementById("bar"), secs = document.getElementById("secs");
    if (v?.phase === "table" && v.turn) {
      const tt = document.getElementById("turnsecs2"), left = Math.max(0, (v.turn.deadline || 0) - serverNow());
      if (tt) tt.textContent = left > 0 && left < 60_000 ? `${Math.ceil(left / 1000)}s` : "";
    }
    if (v?.phase === "table" && v.table) {
      const left = Math.max(0, v.table.deadline - serverNow()), ring = document.getElementById("turnbar");
      if (ring) ring.style.width = (v.table.toAct >= 0 ? Math.min(100, left / 250) : 0).toFixed(2) + "%";
      const tt = document.getElementById("turnsecs"); if (tt) tt.textContent = v.table.toAct >= 0 ? `${Math.ceil(left / 1000)}s` : "";
    }
    if (v && v.deadline && (v.phase === "question" || v.phase === "reveal")) {
      const len = v.phase === "question" ? v.seconds * 1000 : 7000, left = Math.max(0, v.deadline - serverNow());
      if (bar) { bar.style.width = Math.min(100, 100 * left / len).toFixed(2) + "%"; bar.classList.toggle("low", v.phase === "question" && left < 5000); }
      if (secs) { secs.textContent = v.phase === "question" ? String(Math.ceil(left / 1000)) : ""; secs.classList.toggle("low", left < 5000); }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// ---------- Texas Hold'em ----------
const SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" };
function cardEl(c, cls = "") {
  if (!c || c === "??") return h("span", { class: "pcard back " + cls });
  const red = c[1] === "h" || c[1] === "d";
  return h("span", { class: "pcard " + (red ? "red " : "") + cls }, h("b", { text: c[0] === "T" ? "10" : c[0] }), h("i", { text: SUIT[c[1]] }));
}
let pokerSeen = { hand: 0, street: "", board: 0, pot: 0, turn: -1 };
function pokerSounds(t, me) {
  const s = pokerSeen;
  if (t.hand !== s.hand) sfx.play("card"), sfx.play("card", 1, 0.12);
  else if (t.board.length > s.board) for (let i = 0; i < t.board.length - s.board; i++) sfx.play("card", 1, i * 0.1);
  if (t.pot > s.pot && t.hand === s.hand) sfx.play("chip");
  if (t.street === "showdown" && s.street !== "showdown" && t.result?.winners?.some(w => w.id === me)) sfx.play("chip"), sfx.play("chip", 1, 0.15);
  const myTurn = t.toAct >= 0 && t.seats[t.toAct]?.id === me;
  if (myTurn && s.turn !== t.toAct) sfx.play("turn");
  pokerSeen = { hand: t.hand, street: t.street, board: t.board.length, pot: t.pot, turn: myTurn ? t.toAct : -1 };
}
function tableScreen(v) {
  const t = v.table, n = t.seats.length;
  pokerSounds(t, v.me);
  const meI = t.seats.findIndex(s => s.id === v.me);
  const winners = new Map((t.result?.winners || []).map(w => [w.id, w]));
  // seats around an oval, with you at the bottom
  const seats = t.seats.map((s, i) => {
    const k = ((i - (meI >= 0 ? meI : 0)) + n) % n, ang = Math.PI / 2 + (2 * Math.PI * k) / n;
    const x = 50 + 44 * Math.cos(ang), y = 50 + 40 * Math.sin(ang);
    const w = winners.get(s.id);
    return h("div", { class: "seat" + (i === t.toAct ? " turn" : "") + (s.folded && !s.out ? " folded" : "") + (s.out ? " out" : "") + (w ? " won" : "") + (s.id === v.me ? " me" : ""), style: { left: x + "%", top: y + "%" } },
      h("div", { class: "scards" }, ...s.cards.map(c => cardEl(c, "sm"))),
      h("div", { class: "splate" }, avatar(s, 34), h("div", {}, h("b", { text: s.name }), h("span", { text: s.out ? "Out" : `${s.stack.toLocaleString("en-US")}` })),
        i === t.dealer ? h("span", { class: "dealer", title: "Dealer", text: "D" }) : null),
      w ? h("div", { class: "sact win", text: `+${w.amount}${w.hand ? " · " + w.hand : ""}` }) : s.last ? h("div", { class: "sact", text: s.last }) : null,
      s.bet ? h("div", { class: "sbet", text: String(s.bet) }) : null);
  });
  const felt = h("div", { class: "felt" },
    h("div", { class: "center" },
      h("div", { class: "board" }, ...[0, 1, 2, 3, 4].map(i => t.board[i] ? cardEl(t.board[i], "lg") : h("span", { class: "pcard slot lg" }))),
      h("div", { class: "pot", text: t.pot ? `Pot ${t.pot.toLocaleString("en-US")}` : "" }),
      t.mine ? h("div", { class: "mine", text: t.mine }) : null),
    ...seats);
  const o = t.you;
  let bar;
  if (o) {
    const pot = t.pot;
    const slide = h("input", { type: "range", min: String(o.minTo), max: String(o.maxTo), step: String(Math.max(1, Math.round(t.bb / 2))), value: String(o.minTo), "aria-label": "Raise to" });
    const amt = h("b", { class: "amt", text: String(o.minTo) });
    slide.addEventListener("input", () => { amt.textContent = slide.value; });
    const preset = (label, to) => h("button", { class: "btn ghost small", text: label, onclick: () => { slide.value = String(Math.max(o.minTo, Math.min(o.maxTo, Math.round(to)))); amt.textContent = slide.value; } });
    bar = h("div", { class: "actbar" },
      h("div", { class: "turnline" }, h("span", { text: "Your turn" }), h("span", { id: "turnsecs" }), h("div", { class: "turnbar" }, h("i", { id: "turnbar" }))),
      h("div", { class: "acts" },
        h("button", { class: "btn fold", text: "Fold", onclick: () => pmove({ type: "fold" }) }),
        h("button", { class: "btn call", text: o.check ? "Check" : `Call ${o.call}`, onclick: () => pmove({ type: o.check ? "check" : "call" }) }),
        o.canRaise ? h("div", { class: "raise" },
          h("div", { class: "presets" }, preset("Min", o.minTo), preset("½ pot", t.current + pot / 2), preset("Pot", t.current + pot), h("button", { class: "btn ghost small", text: "All in", onclick: () => pmove({ type: "allin" }) })),
          h("div", { class: "rrow" }, slide, h("button", { class: "btn raisebtn", onclick: () => pmove({ type: Number(slide.value) >= o.maxTo ? "allin" : "raise", to: Number(slide.value) }) }, o.check ? "Bet " : "Raise to ", amt))) : null));
  } else {
    const who = t.toAct >= 0 ? t.seats[t.toAct] : null;
    bar = h("div", { class: "actbar idle" }, h("span", { text: t.street === "showdown" ? (t.result?.winners?.length ? t.result.winners.map(w => `${t.seats.find(s => s.id === w.id)?.name} wins ${w.amount}${w.hand ? ` with ${w.hand.toLowerCase()}` : ""}`).join(" · ") : "") : who ? `${who.name} is thinking…` : "Dealing…" }),
      who && who.id !== v.me ? h("div", { class: "turnbar" }, h("i", { id: "turnbar" })) : null);
  }
  return h("div", { class: "screen table" },
    h("header", { class: "top" }, h("div", { class: "brand" }, h("img", { src: "logo.png", alt: "", width: 28, height: 28 }), h("span", {}, "GAME NIGHT ", h("b", { text: "ARCADE" }))),
      h("div", { class: "where" }, muteBtn(), h("span", { class: "gname", text: "🃏 Texas Hold'em" }), h("span", { class: "rnd", text: `Hand ${t.hand} · Blinds ${t.sb}/${t.bb}` }),
        v.isHost ? h("button", { class: "btn ghost small", text: "End game", onclick: () => act({ action: "end" }) }) : null)),
    felt, bar, h("div", { class: "plog" }, ...t.log.map(l => h("span", { text: l }))));
}
async function pmove(m) {
  if (busy) return; busy = true;
  try { take(await api("api/move", { instance, move: m })); } catch (e) { toast(e.message, "bad"); } finally { busy = false; }
}

// ---------- sound ----------
// Everything is made on the fly with Web Audio, so there are no sound files to load. Browsers only allow sound after
// the first click or tap, so the audio starts then. The 🔊 button mutes it (remembered on this device).
const sfx = (() => {
  let ac = null, master = null, muted = false;
  try { muted = localStorage.getItem("svc_arcade_mute") === "1"; } catch { /* no storage */ }
  const ctx = () => {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination); } catch { return null; } }
    if (ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  };
  addEventListener("pointerdown", () => ctx(), { capture: true });
  addEventListener("keydown", () => ctx(), { capture: true });
  let noiseBuf = null;
  const noise = a => { if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noiseBuf; };
  const env = (a, node, t, peak, attack, decay) => { const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); node.connect(g); g.connect(master); return g; };
  const tone = (a, t, freq, peak, decay, type = "sine", attack = 0.002, slideTo = null) => { const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + decay); env(a, o, t, peak, attack, decay); o.start(t); o.stop(t + attack + decay + 0.05); };
  const burst = (a, t, freq, q, peak, decay, type = "bandpass") => { const n = a.createBufferSource(); n.buffer = noise(a); const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; n.connect(f); env(a, f, t, peak, 0.001, decay); n.start(t, Math.random() * 0.3); n.stop(t + decay + 0.05); };
  const at = (a, delay) => a.currentTime + Math.max(0, delay);
  const vol = (v, full) => Math.min(1, Math.max(0.04, v / full));
  const play = {
    // the tip of the cue on the cue ball
    cue: (a, t, v) => { const k = vol(v, 2600); burst(a, t, 1800, 1.2, 0.5 * k, 0.05); tone(a, t, 180, 0.35 * k, 0.07, "sine"); },
    // phenolic resin clack: bright, short, a little different every time
    ball: (a, t, v) => { const k = vol(v, 1800), f = 2600 + Math.random() * 900; tone(a, t, f, 0.45 * k, 0.045, "sine"); tone(a, t, f * 1.52, 0.18 * k, 0.03, "sine"); burst(a, t, 4200, 2, 0.22 * k, 0.025); },
    rail: (a, t, v) => { const k = vol(v, 1600); tone(a, t, 110, 0.5 * k, 0.12, "sine", 0.004, 70); burst(a, t, 400, 1, 0.18 * k, 0.06, "lowpass"); },
    // into the pocket: a hollow knock, then a short roll down the return
    pocket: (a, t) => { tone(a, t, 240, 0.5, 0.16, "triangle", 0.003, 140); burst(a, t + 0.05, 900, 0.8, 0.12, 0.35, "lowpass"); tone(a, t + 0.2, 170, 0.18, 0.12, "triangle"); },
    rack: (a, t) => { for (let i = 0; i < 9; i++) { const k = 0.35 + Math.random() * 0.4; play.ball(a, t + i * (0.035 + Math.random() * 0.03), 1800 * k); } play.rail(a, t + 0.42, 500); },
    turn: (a, t) => { tone(a, t, 880, 0.18, 0.18, "sine"); tone(a, t + 0.11, 1320, 0.15, 0.25, "sine"); },
    foul: (a, t) => { tone(a, t, 220, 0.22, 0.25, "square", 0.005); tone(a, t + 0.18, 175, 0.22, 0.35, "square", 0.005); },
    win: (a, t) => { [523, 659, 784, 1047].forEach((f, i) => { tone(a, t + i * 0.12, f, 0.28, 0.35, "triangle"); tone(a, t + i * 0.12, f * 2, 0.06, 0.25, "sine"); }); tone(a, t + 0.5, 1568, 0.18, 0.8, "sine"); },
    lose: (a, t) => { [392, 349, 311, 262].forEach((f, i) => tone(a, t + i * 0.2, f, 0.24, 0.4, "triangle")); },
    chip: (a, t) => { for (let i = 0; i < 4; i++) tone(a, t + i * 0.04, 3200 + Math.random() * 1200, 0.12, 0.03, "sine"); },
    card: (a, t) => burst(a, t, 3000, 0.7, 0.18, 0.06, "highpass")
  };
  return {
    get muted() { return muted; },
    toggle() { muted = !muted; try { localStorage.setItem("svc_arcade_mute", muted ? "1" : "0"); } catch { /* fine */ } return muted; },
    /** play a named sound, `delay` seconds from now */
    play(name, v = 1000, delay = 0) { if (muted) return; const a = ctx(); if (!a || a.state !== "running" || !play[name]) return; try { play[name](a, at(a, delay), v); } catch { /* never let sound break the game */ } },
    /** a shot's sounds, lined up with its replay */
    shot(list, startedAt) {
      if (muted || !Array.isArray(list)) return;
      const names = { c: "cue", b: "ball", r: "rail", p: "pocket" }, since = (serverNow() - startedAt) / 1000;
      let last = -1;
      for (const [t, k, v] of list) {
        if (t < since - 0.05) continue;
        if (k === "b" && t - last < 0.012) continue; // a cluster of clacks at once (like the break) is one bigger sound
        if (k === "b") last = t;
        this.play(names[k], v, t - since);
      }
    }
  };
})();
function muteBtn() {
  const b = h("button", { class: "btn ghost small mute", title: "Sound on or off", text: sfx.muted ? "🔇" : "🔊" });
  b.addEventListener("click", () => { b.textContent = sfx.toggle() ? "🔇" : "🔊"; });
  return b;
}

// ---------- Blackjack, Connect Four, Liar's Dice ----------
function turnHeader(v, label) {
  return h("header", { class: "top" }, h("div", { class: "brand" }, h("img", { src: "logo.png", alt: "", width: 28, height: 28 }), h("span", {}, "GAME NIGHT ", h("b", { text: "ARCADE" }))),
    h("div", { class: "where" }, muteBtn(), h("span", { class: "gname", text: label }), h("span", { class: "rnd", id: "turnsecs2" }), v.isHost ? h("button", { class: "btn ghost small", text: "End game", onclick: () => act({ action: "end" }) }) : null));
}
let turnSeen = "";
function turnScreen(v) {
  const t = v.turn;
  // little sounds as things happen
  const sig = JSON.stringify([t.phase, t.hand, t.dealer?.cards?.length, t.seats?.map(s => s.cards?.length ?? s.count), t.last, t.bid, Boolean(t.reveal)]);
  if (turnSeen && sig !== turnSeen) { if (t.kind === "connect4") sfx.play("chip"); else if (t.kind === "liars") sfx.play(t.reveal ? "rail" : "card"); else sfx.play("card"); }
  turnSeen = sig;
  if (t.kind === "blackjack") return blackjackScreen(v, t);
  if (t.kind === "connect4") return connect4Screen(v, t);
  return liarsScreen(v, t);
}
function blackjackScreen(v, t) {
  const y = t.you;
  const dealer = h("div", { class: "bjdealer" }, h("small", { text: "Dealer" }), h("div", { class: "bjcards" }, ...t.dealer.cards.map(c => cardEl(c, "lg"))), t.dealer.cards.length ? h("b", { class: "bjval", text: String(t.dealer.value) }) : null);
  const seats = h("div", { class: "bjseats" }, ...t.seats.map((s, i) => h("div", { class: "bjseat" + (i === t.toAct ? " turn" : "") + (s.out ? " out" : "") + (s.me ? " me" : "") },
    h("div", { class: "bjcards" }, ...s.cards.map(c => cardEl(c))), s.cards.length ? h("b", { class: "bjval" + (s.value > 21 ? " bust" : ""), text: String(s.value) }) : null,
    s.result ? h("div", { class: "bjres " + (s.won > 0 ? "good" : s.won < 0 ? "bad" : ""), text: `${s.result}${s.won ? ` ${s.won > 0 ? "+" : ""}${s.won}` : ""}` }) : null,
    h("div", { class: "splate" }, avatar(s, 30), h("div", {}, h("b", { text: s.name }), h("span", { text: s.out ? "Out" : `${s.stack.toLocaleString("en-US")}${s.bet ? ` · bet ${s.bet}` : ""}` }))))));
  let bar;
  if (y?.canBet) bar = h("div", { class: "actbar" }, h("div", { class: "turnline" }, h("span", { text: `Hand ${t.hand} of ${t.hands}: place your bet` })),
    h("div", { class: "acts" }, ...t.bets.map(b => h("button", { class: "btn chipbtn", onclick: () => pmove({ bet: b }) }, h("span", { class: "chipicon", text: String(b) })))));
  else if (y?.myTurn) bar = h("div", { class: "actbar" }, h("div", { class: "turnline" }, h("span", { text: "Your turn" })),
    h("div", { class: "acts" }, h("button", { class: "btn call", text: "Hit", onclick: () => pmove({ type: "hit" }) }), h("button", { class: "btn fold", text: "Stand", onclick: () => pmove({ type: "stand" }) }),
      y.canDouble ? h("button", { class: "btn raisebtn", text: "Double down", onclick: () => pmove({ type: "double" }) }) : null));
  else bar = h("div", { class: "actbar idle" }, h("span", { text: t.phase === "bet" ? "Waiting for bets…" : t.phase === "play" ? `${t.seats[t.toAct]?.name ?? "Someone"} is playing…` : t.log.at(-1) || "" }));
  return h("div", { class: "screen bjscreen" }, turnHeader(v, `♠️ Blackjack · hand ${t.hand}/${t.hands}`), h("div", { class: "bjfelt" }, dealer, h("div", { class: "bjrule", text: "Blackjack pays 3 to 2 · Dealer stands on all 17s" }), seats), bar, h("div", { class: "plog" }, ...t.log.map(l => h("span", { text: l }))));
}
function connect4Screen(v, t) {
  const colors = ["", "red", "yellow"];
  const winSet = new Set((t.win || []).map(([r, c]) => r + ":" + c));
  const board = h("div", { class: "c4board" + (t.myTurn ? " live" : "") },
    ...t.board.flatMap((row, r) => row.map((cell, c) => h("button", { class: "c4cell", "aria-label": `Column ${c + 1}`, disabled: !t.myTurn, onclick: () => pmove({ col: c }) },
      cell ? h("span", { class: `disc ${colors[cell]}` + (t.last && t.last[0] === r && t.last[1] === c ? " drop" : "") + (winSet.has(r + ":" + c) ? " win" : ""), style: { "--r": String(r + 1) } }) : null))));
  const players = h("div", { class: "pplayers" }, ...t.seats.map((s, i) => h("div", { class: "pp" + (i === t.turn && t.winner === null ? " turn" : "") }, h("span", { class: `disc mini ${s.color}` }), avatar(s, 32), h("div", {}, h("b", { text: s.name }), h("span", { text: i === t.mine ? "You" : s.bot ? "Bot" : "" })))));
  const msg = t.winner === null ? (t.myTurn ? "Your turn: tap a column" : `${t.seats[t.turn].name} is thinking…`) : t.log.at(-1);
  return h("div", { class: "screen c4screen" }, turnHeader(v, "🔴 Connect Four"), players, board, h("div", { class: "poolmsg", text: msg }));
}
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const die = (n, cls = "") => h("span", { class: "die " + cls }, ...Array.from({ length: 9 }, (_, i) => h("i", { class: PIPS[n]?.includes(i) ? "on" : "" })));
const ldPick = { q: 1, f: 2 };
function liarsScreen(v, t) {
  const r = t.reveal;
  const seats = h("div", { class: "ldseats" }, ...t.seats.map((s, i) => h("div", { class: "ldseat" + (i === t.turn && !r ? " turn" : "") + (s.count === 0 ? " out" : "") + (s.me ? " me" : "") + (r && r.loser === i ? " lost" : "") },
    h("div", { class: "splate" }, avatar(s, 30), h("div", {}, h("b", { text: s.name }), h("span", { text: s.count ? `${s.count} ${s.count === 1 ? "die" : "dice"}` : "Out" }))),
    h("div", { class: "ldcup" }, ...(s.dice ? s.dice.map(d => die(d, r && (d === r.bid.f || d === 1) ? "hit" : "")) : Array.from({ length: s.count }, () => h("span", { class: "die back" })))))));
  const bid = t.bid ? h("div", { class: "ldbid" }, h("small", { text: `${t.seats[t.bidder]?.name} bids` }), h("strong", { text: `${t.bid.q} ×` }), die(t.bid.f, "big")) : h("div", { class: "ldbid" }, h("small", { text: "No bid yet" }), h("strong", { text: "Open the bidding" }));
  let bar;
  if (r) bar = h("div", { class: "actbar idle" }, h("span", { text: `There were ${r.actual} × ${r.bid.f}s (ones are wild). ${t.seats[r.loser].name} loses a die.` }));
  else if (t.myTurn) {
    const minQ = t.bid ? t.bid.q : 1;
    if (ldPick.q < minQ) ldPick.q = minQ;
    if (t.bid && ldPick.q === t.bid.q && ldPick.f <= t.bid.f) { if (t.bid.f < 6) ldPick.f = t.bid.f + 1; else { ldPick.q = t.bid.q + 1; ldPick.f = 2; } }
    const qOut = h("b", { class: "bignum small", text: String(ldPick.q) }), faces = h("div", { class: "row tight" });
    const paintFaces = () => faces.replaceChildren(...[2, 3, 4, 5, 6].map(f => h("button", { class: "facebtn" + (ldPick.f === f ? " on" : ""), onclick: () => { ldPick.f = f; paintFaces(); } }, die(f))));
    paintFaces();
    bar = h("div", { class: "actbar" }, h("div", { class: "turnline" }, h("span", { text: "Your turn: raise the bid or call it" })),
      h("div", { class: "acts ld" },
        h("div", { class: "row tight" }, h("button", { class: "btn ghost small", text: "−", onclick: () => { ldPick.q = Math.max(1, ldPick.q - 1); qOut.textContent = ldPick.q; } }), qOut, h("button", { class: "btn ghost small", text: "+", onclick: () => { ldPick.q = Math.min(t.total, ldPick.q + 1); qOut.textContent = ldPick.q; } }), h("span", { class: "muted", text: "×" })),
        faces,
        h("button", { class: "btn call", text: "Bid", onclick: () => pmove({ q: ldPick.q, f: ldPick.f }) }),
        t.bid ? h("button", { class: "btn fold", text: "Liar!", onclick: () => pmove({ type: "liar" }) }) : null));
  } else bar = h("div", { class: "actbar idle" }, h("span", { text: `${t.seats[t.turn]?.name ?? "Someone"} is deciding…` }));
  return h("div", { class: "screen ldscreen" }, turnHeader(v, "🎲 Liar's Dice"), h("div", { class: "ldtable" }, bid, h("p", { class: "muted small", text: `${t.total} dice on the table · ones are wild` }), seats), bar, h("div", { class: "plog" }, ...t.log.map(l => h("span", { text: l }))));
}

// ---------- Pool ----------
const BALL = { 1: "#f5c400", 2: "#1f4fd1", 3: "#d8261c", 4: "#5b2a86", 5: "#f07b18", 6: "#0f7b3e", 7: "#7a1f1f", 8: "#111111" };
const ballColor = n => BALL[n > 8 ? n - 8 : n] ?? "#ddd";
// the shot being replayed, what you're aiming, and the balls as they stand
const cue = { seen: -1, frames: null, at: 0, balls: [], aim: 0, power: 0.55, spin: 0, place: null, dragging: false, aimSet: false };
function takePool(pv) {
  if (pv.anim && pv.anim.shot !== cue.seen && pv.anim.frames) { cue.frames = pv.anim.frames; cue.at = pv.anim.at; cue.seen = pv.anim.shot; cue.place = null; cue.aimSet = false; cue.locked = false; cue.pull = null; sfx.shot(pv.anim.sounds, pv.anim.at); }
  // a fresh rack, a foul, and your turn coming up each get a sound
  if (cue.lastShot === undefined || pv.shot < cue.lastShot) { cue.lastShot = pv.shot; cue.waitAfter = 0; if (pv.breakShot) sfx.play("rack"); } // a new game
  if (pv.shot !== cue.lastShot) { cue.lastShot = pv.shot; cue.waitAfter = pv.animUntil; cue.pendingMsg = pv.msg; cue.wasMine = pv.yourTurn; }
  if (cue.waitAfter && serverNow() >= cue.waitAfter) {
    cue.waitAfter = 0;
    if (/^Foul/.test(cue.pendingMsg || "")) sfx.play("foul");
    else if (pv.yourTurn && !pv.over) sfx.play("turn");
  }
  else if (pv.anim && pv.anim.shot !== cue.seen && !pv.anim.frames) cue.seen = -1; // missed it: ask for it again
  if (!pv.anim && cue.seen !== -1) cue.seen = -1;
  cue.balls = pv.balls;
  if (pv.breakShot && pv.yourTurn && !cue.breakSet) { cue.power = 0.92; cue.breakSet = true; } // a break wants power
  if (!pv.breakShot) cue.breakSet = false;
  if (pv.yourTurn && pv.inHand && !cue.place) { const c = pv.balls.find(b => b[0] === 0); cue.place = c ? [c[1], c[2]] : [250, 250]; }
  if (!pv.inHand) cue.place = null;
}
const RAIL = 44;
const TW = 1088, TH = 588; // the table's drawing size; the canvas itself matches the screen pixels it covers
let SCALE = 1;
// The table you play on depends on your Arcade level: a new cloth (and rails) every few levels.
const CLOTHS = [
  { at: 0, name: "Classic Blue", a: "#1c9cc4", b: "#0f6f92", edge: "#0e6b8f", r1: "#6b3d1d", r2: "#3b200d" },
  { at: 2, name: "Tournament Green", a: "#22a05c", b: "#0f6b3a", edge: "#0d5e33", r1: "#6b3d1d", r2: "#3b200d" },
  { at: 5, name: "Ruby", a: "#c0303f", b: "#7d1522", edge: "#6d111c", r1: "#3a2a22", r2: "#1a110c" },
  { at: 10, name: "Royal Purple", a: "#7c4dcc", b: "#4a2490", edge: "#3f1f7c", r1: "#2c2c34", r2: "#111116" },
  { at: 15, name: "Midnight", a: "#2b3445", b: "#121822", edge: "#0f141c", r1: "#1c1c1c", r2: "#050505" },
  { at: 20, name: "Gold Edition", a: "#2b3445", b: "#121822", edge: "#0f141c", r1: "#e9c46a", r2: "#9a6b12" }
];
const clothFor = lvl => [...CLOTHS].reverse().find(c => (lvl ?? 0) >= c.at) ?? CLOTHS[0];
const creatorImg = new Image(); creatorImg.src = "creator.png";
function poolScreen(v) {
  const g = v.pool, me = g.players.findIndex(p => p.id === v.me);
  const canvas = poolCanvas();
  const players = h("div", { class: "pplayers" }, ...g.players.map((p, i) => h("div", { class: "pp" + (i === g.turn && !g.over ? " turn" : "") },
    avatar(p, 36), h("div", {}, h("b", { text: p.name }), h("span", { text: g.variant === "pool8" ? (p.group ? p.group[0].toUpperCase() + p.group.slice(1) : "Open table") : p.bot ? "Bot" : "" })),
    g.variant === "pool8" && p.group ? h("div", { class: "grp" }, ...[1, 2, 3, 4, 5, 6, 7].map(k => p.group === "solids" ? k : k + 8).map(n => h("span", { class: "mini" + (g.sunk.includes(n) ? " gone" : "") + (n > 8 ? " striped" : ""), style: { background: n > 8 ? "#fff" : ballColor(n), "--c": ballColor(n) } }))) : null)));
  const mine = g.yourTurn;
  const powerIn = h("input", { id: "powerIn", type: "range", min: "5", max: "100", value: String(Math.round(cue.power * 100)), "aria-label": "Power" });
  const powerOut = h("b", { id: "powerOut", text: `${Math.round(cue.power * 100)}%` });
  powerIn.addEventListener("input", () => { cue.power = Number(powerIn.value) / 100; powerOut.textContent = powerIn.value + "%"; });
  const spinB = (label, val) => h("button", { class: "btn ghost small" + (cue.spin === val ? " on" : ""), text: label, onclick: e => { cue.spin = val; e.currentTarget.parentElement.querySelectorAll(".btn").forEach(b => b.classList.toggle("on", b === e.currentTarget)); } });
  const nudge = d => h("button", { class: "btn ghost small", text: d < 0 ? "◀" : "▶", title: "Fine-tune the aim", onclick: () => { cue.aim += d; cue.aimSet = true; } });
  const controls = mine ? h("div", { class: "poolctl" },
    h("div", { class: "pcol" }, h("small", { text: g.inHand ? "Ball in hand: drag the white ball first" : "Press on the table, pull back, let go to shoot" }),
      h("div", { class: "row tight" }, nudge(-0.004), nudge(0.004), h("button", { class: "btn ghost small lockbtn", id: "aimlock", onclick: () => { cue.locked = !cue.locked; paintLock(); } }))),
    h("div", { class: "pcol grow" }, h("small", {}, "Power ", powerOut), powerIn),
    h("div", { class: "pcol" }, h("small", { text: "Spin" }), h("div", { class: "row tight" }, spinB("Draw", -1), spinB("Center", 0), spinB("Follow", 1))),
    h("button", { class: "btn big shootbtn", text: "Shoot", onclick: poolShoot }))
    : h("div", { class: "poolctl idle" }, h("span", { text: g.over ? g.msg : `${g.players[g.turn]?.name} is shooting…` }));
  startPoolLoop();
  setTimeout(paintLock, 0);
  return h("div", { class: "screen poolscreen" },
    h("header", { class: "top" }, h("div", { class: "brand" }, h("img", { src: "logo.png", alt: "", width: 28, height: 28 }), h("span", {}, "GAME NIGHT ", h("b", { text: "ARCADE" }))),
      h("div", { class: "where" }, viewBtn(), muteBtn(), h("span", { class: "gname", text: `🎱 ${g.name}` }), h("span", { class: "rnd", id: "poolsecs" }), v.isHost ? h("button", { class: "btn ghost small", text: "End game", onclick: () => act({ action: "end" }) }) : null)),
    players, h("div", { class: "tablewrap" }, canvas), h("div", { class: "poolmsg", id: "poolmsg", text: g.msg || "" }), controls, clothNote(v));
}
function clothNote(v) {
  const lvl = v.level?.level ?? 0, now_ = clothFor(lvl), next = CLOTHS.find(c => c.at > lvl);
  return h("div", { class: "clothnote" }, h("span", { class: "swatch", style: { background: now_.a, borderColor: now_.r1 } }), `Your table: ${now_.name}`,
    next ? h("span", { class: "muted", text: ` · ${next.name} unlocks at level ${next.at}` }) : h("span", { class: "muted", text: " · the best table there is" }));
}
function tableXY(canvas, e) {
  if (cue.mode === "3d") return cue.r3d.pick(e.clientX, e.clientY) ?? [-9999, -9999];
  const r = canvas.getBoundingClientRect(), k = TW / r.width; return [(e.clientX - r.left) * k - RAIL, (e.clientY - r.top) * k - RAIL];
}
// One canvas for the whole game (screens around it are redrawn, the table isn't). It tries 3D first and
// falls back to the flat table where 3D graphics aren't available.
function poolCanvas() {
  if (cue.canvasEl) return cue.canvasEl;
  const canvas = h("canvas", { id: "pooltable", class: "pooltable", width: TW, height: TH });
  cue.canvasEl = canvas; cue.mode = "loading";
  hookPool(canvas);
  import(`./pool3d.js?v=${document.body.dataset.p3d || "1"}`)
    .then(m => { try { cue.r3d = m.createPool3D(canvas); cue.mode = "3d"; canvas.classList.add("gl"); paintViewBtn(); } catch { cue.mode = "2d"; } })
    .catch(() => { cue.mode = "2d"; });
  return canvas;
}
function viewBtn() {
  const b = h("button", { class: "btn ghost small", id: "viewbtn", title: "Switch between the 3D view and looking straight down", onclick: () => { if (!cue.r3d) return; cue.r3d.setView(cue.r3d.view === "3d" ? "top" : "3d"); paintViewBtn(); } });
  setTimeout(paintViewBtn, 0);
  return b;
}
function paintViewBtn() { const b = document.getElementById("viewbtn"); if (!b) return; b.hidden = cue.mode !== "3d"; b.textContent = cue.r3d?.view === "top" ? "🎥 3D view" : "📐 Top view"; }
function cuePos() { if (cue.place) return cue.place; const c = cue.balls.find(b => b[0] === 0); return c ? [c[1], c[2]] : null; }
// Aiming: move over the table to aim (until you click). Press where you want to aim, pull back for power, let go to shoot.
// A short click just locks the aim, so you can reach for the Shoot button without it moving.
const PULL = 230; // table units of pull for full power
function setPower(p) {
  cue.power = Math.max(0.05, Math.min(1, p));
  const s = document.getElementById("powerIn"), o = document.getElementById("powerOut");
  if (s) s.value = String(Math.round(cue.power * 100)); if (o) o.textContent = Math.round(cue.power * 100) + "%";
}
function hookPool(canvas) {
  canvas.addEventListener("pointerdown", e => {
    const g = view?.pool; if (!g?.yourTurn || cue.frames) return;
    const [x, y] = tableXY(canvas, e), c = cuePos();
    canvas.setPointerCapture(e.pointerId);
    if (g.inHand && c && Math.hypot(x - c[0], y - c[1]) < 30) { cue.dragging = true; return; }
    if (!c) return;
    cue.aim = Math.atan2(y - c[1], x - c[0]); cue.aimSet = true; cue.locked = true;
    cue.pull = { x, y, before: cue.power, pulled: 0 };
    paintLock();
  });
  canvas.addEventListener("pointermove", e => {
    const g = view?.pool; if (!g?.yourTurn) return;
    const [x, y] = tableXY(canvas, e), T = g.table;
    if (cue.dragging) { cue.place = [Math.max(T.R, Math.min((g.inHand === "kitchen" ? T.L * 0.25 : T.L - T.R), x)), Math.max(T.R, Math.min(T.W - T.R, y))]; return; }
    if (cue.pull) { cue.pull.pulled = Math.hypot(x - cue.pull.x, y - cue.pull.y); if (cue.pull.pulled > 8) setPower(cue.pull.pulled / PULL); return; }
    if (e.pointerType === "mouse" && !cue.locked) { const c = cuePos(); if (c) { cue.aim = Math.atan2(y - c[1], x - c[0]); cue.aimSet = true; } }
  });
  const up = () => {
    if (cue.dragging) { cue.dragging = false; return; }
    const p = cue.pull; cue.pull = null;
    if (!p) return;
    if (p.pulled > 8) poolShoot(); // pulled back and let go: shoot
    else setPower(p.before); // just a click: the aim stays locked
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", () => { cue.dragging = false; if (cue.pull) { setPower(cue.pull.before); cue.pull = null; } });
}
function paintLock() {
  const b = document.getElementById("aimlock"); if (!b) return;
  b.textContent = cue.locked ? "🔒 Locked" : "🔓 Free aim"; b.title = cue.locked ? "Your aim is locked. Click the table to aim somewhere else, or press this to aim freely." : "Your aim follows the mouse. Click the table to lock it.";
  b.classList.toggle("on", Boolean(cue.locked));
}
let poolLoop = false;
function startPoolLoop() {
  if (poolLoop) return; poolLoop = true;
  const frame = () => { if (view?.pool && view.phase === "table") paintPool(); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
}
function paintPool() {
  const c = document.getElementById("pooltable"); if (!c) return;
  if (cue.mode === "loading") return; // waiting to hear whether 3D works here
  const g = view.pool, T = g.table;
  // balls: mid-replay or at rest
  let balls = cue.balls, moving = false;
  if (cue.frames) {
    // between two recorded frames, so the replay is smooth at any frame rate
    const fi = Math.max(0, (serverNow() - cue.at) / 1000 * 30), i = Math.floor(fi), k = fi - i;
    if (i < cue.frames.length - 1) {
      const A = cue.frames[i], B = cue.frames[i + 1], nb = new Map();
      for (let q = 0; q < B.length; q += 3) nb.set(B[q], [B[q + 1], B[q + 2]]);
      balls = [];
      for (let q = 0; q < A.length; q += 3) { const to = nb.get(A[q]); if (to) balls.push([A[q], A[q + 1] + (to[0] - A[q + 1]) * k, A[q + 2] + (to[1] - A[q + 2]) * k]); else balls.push([A[q], A[q + 1], A[q + 2], true]); }
      moving = true;
    } else cue.frames = null;
  }
  const show = balls.filter(b => !b[3]).map(b => (b[0] === 0 && cue.place && !moving ? [0, cue.place[0], cue.place[1]] : b));
  // balls that just dropped slide into the pocket and sink
  for (const b of balls) if (b[3] && !sinking.has(b[0])) sinking.set(b[0], { x: b[1], y: b[2], t: performance.now(), pocket: nearestPocket(g, b[1], b[2]) });
  const sinkNow = [];
  for (const [n, s] of sinking) {
    const k = Math.min(1, (performance.now() - s.t) / 300);
    if (k >= 1 && !moving) { sinking.delete(n); continue; }
    if (k >= 1) continue;
    sinkNow.push({ n, x: s.x + (s.pocket[0] - s.x) * k, y: s.y + (s.pocket[1] - s.y) * k, k });
  }
  if (!moving) for (const n of [...sinking.keys()]) if (!balls.some(b => b[0] === n && b[3])) sinking.delete(n);
  const aiming = !moving && g.yourTurn;
  if (cue.mode === "3d") {
    const cb = show.find(b => b[0] === 0);
    cue.r3d.render({ balls: show, sinking: sinkNow, cloth: clothFor(view.level?.level),
      guide: aiming ? guideData(g, show) : null, stick: aiming && cb ? { x: cb[1], y: cb[2], angle: cue.aim, pull: cue.power } : null });
  } else paint2D(c, g, T, show, sinkNow, aiming);
  const secs = document.getElementById("poolsecs"); if (secs) secs.textContent = !g.over && !moving ? `${Math.max(0, Math.ceil((g.deadline - serverNow()) / 1000))}s` : "";
}
// the flat table, for devices without 3D graphics
function paint2D(c, g, T, show, sinkNow, aiming) {
  const ctx = c.getContext("2d");
  const want = Math.max(300, Math.round(c.getBoundingClientRect().width * Math.min(3, window.devicePixelRatio || 1)));
  if (Math.abs(c.width - want) > 1) { c.width = want; c.height = Math.round(want * TH / TW); }
  SCALE = c.width / TW;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.imageSmoothingQuality = "high";
  const CW = TW, CH = TH;
  ctx.clearRect(0, 0, CW, CH);
  const cl = clothFor(view.level?.level);
  const grd = ctx.createLinearGradient(0, 0, 0, CH); grd.addColorStop(0, cl.r1); grd.addColorStop(1, cl.r2);
  ctx.fillStyle = grd; roundRect(ctx, 0, 0, CW, CH, 26); ctx.fill();
  ctx.fillStyle = cl.edge; ctx.fillRect(RAIL - 10, RAIL - 10, T.L + 20, T.W + 20);
  const cloth = ctx.createRadialGradient(RAIL + T.L / 2, RAIL + T.W / 2, 60, RAIL + T.L / 2, RAIL + T.W / 2, T.L * 0.65); cloth.addColorStop(0, cl.a); cloth.addColorStop(1, cl.b);
  ctx.fillStyle = cloth; ctx.fillRect(RAIL, RAIL, T.L, T.W);
  if (creatorImg.complete && creatorImg.naturalWidth) {
    const s = T.W * 0.72, w = s * creatorImg.naturalWidth / creatorImg.naturalHeight;
    ctx.save(); ctx.globalAlpha = 0.11; ctx.drawImage(creatorImg, RAIL + T.L / 2 - w / 2, RAIL + T.W / 2 - s / 2, w, s); ctx.restore();
  }
  ctx.strokeStyle = "#ffffff22"; ctx.beginPath(); ctx.moveTo(RAIL + T.L * 0.25, RAIL); ctx.lineTo(RAIL + T.L * 0.25, RAIL + T.W); ctx.stroke();
  ctx.fillStyle = "#e8d8b0"; for (let i = 1; i < 8; i++) { if (i === 4) continue; dot(ctx, RAIL + T.L * i / 8, RAIL / 2 - 2, 3); dot(ctx, RAIL + T.L * i / 8, RAIL + T.W + RAIL / 2 + 2, 3); } for (let i = 1; i < 4; i++) { dot(ctx, RAIL / 2 - 2, RAIL + T.W * i / 4, 3); dot(ctx, RAIL + T.L + RAIL / 2 + 2, RAIL + T.W * i / 4, 3); }
  for (const [px, py, pr] of g.pockets) { ctx.fillStyle = "#050505"; dot(ctx, RAIL + px, RAIL + py, pr * 0.85); }
  if (aiming) aimGuide(ctx, g, show);
  for (const s of sinkNow) { ctx.save(); ctx.globalAlpha = 1 - s.k * 0.6; drawBall(ctx, s.n, RAIL + s.x, RAIL + s.y, T.R * (1 - 0.45 * s.k), true); ctx.restore(); }
  for (const [n, x, y] of show) { roll(n, x, y, T.R); drawBall(ctx, n, RAIL + x, RAIL + y, T.R); }
  if (aiming) drawCueStick(ctx, show, T.R);
}
function roundRect(ctx, x, y, w, h_, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h_, r); ctx.arcTo(x + w, y + h_, x, y + h_, r); ctx.arcTo(x, y + h_, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
// ---- balls that really roll ----
// Each ball keeps an orientation (a 3x3 rotation). Moving d units turns it d/r radians about the axis across its path,
// so the number and stripe roll over the top. Balls are drawn a pixel at a time as lit spheres.
const orient = new Map(), sinking = new Map(), sprite = document.createElement("canvas");
function rotM(ax, ay, az, a) {
  const c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay, t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax, t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c];
}
const mul = (A, B) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]));
function roll(n, x, y, r) {
  let o = orient.get(n);
  if (!o) {
    const up = rotM(0, 1, 0, Math.PI / 2); // body x -> world -z: the number faces us
    const tilt = rotM(Math.cos(n), Math.sin(n), 0, (Math.random() - 0.5) * 0.7), spinZ = rotM(0, 0, 1, Math.random() * 6.28);
    o = { m: mul(spinZ, mul(tilt, up)), x, y }; orient.set(n, o);
  }
  const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy);
  if (d > 0.001 && d < 80) o.m = mul(rotM(dy / d, -dx / d, 0, d / r), o.m); // top of the ball moves the way it travels
  o.x = x; o.y = y;
}
function nearestPocket(g, x, y) { let best = g.pockets[0]; for (const p of g.pockets) if (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(best[0] - x, best[1] - y)) best = p; return [best[0], best[1]]; }
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const LIGHT = (() => { const v = [-0.45, -0.55, -0.7], l = Math.hypot(...v); return v.map(x => x / l); })();
function drawBall(ctx, n, x, y, r, sinkingNow = false) {
  const m = orient.get(n)?.m ?? [1, 0, 0, 0, 1, 0, 0, 0, 1];
  // shadow
  if (!sinkingNow) { ctx.fillStyle = "#00000059"; ctx.beginPath(); ctx.ellipse(x + r * 0.28, y + r * 0.38, r * 0.98, r * 0.82, 0, 0, Math.PI * 2); ctx.fill(); }
  const px = Math.max(8, Math.ceil(r * 2 * SCALE)), half = px / 2;
  sprite.width = px; sprite.height = px;
  const sc = sprite.getContext("2d"), img = sc.createImageData(px, px), d = img.data;
  const base = n === 0 ? [246, 246, 238] : hex(ballColor(n)), white = [248, 246, 236];
  const striped = n > 8, spot = Math.cos(0.6); // number circle: about 29 degrees across
  for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
    const sx = (i + 0.5 - half) / half, sy = (j + 0.5 - half) / half, q = sx * sx + sy * sy;
    if (q > 1) continue;
    const sz = -Math.sqrt(1 - q); // the surface facing us
    // into the ball's own frame (transpose of its rotation)
    const bx = m[0] * sx + m[3] * sy + m[6] * sz, by = m[1] * sx + m[4] * sy + m[7] * sz, bz = m[2] * sx + m[5] * sy + m[8] * sz;
    let col = base;
    if (n > 0) { if (bx > spot) col = white; else if (striped && Math.abs(bz) > 0.45) col = white; }
    // light: a soft diffuse and a sharp highlight
    const diff = Math.max(0, -(sx * LIGHT[0] + sy * LIGHT[1] + sz * LIGHT[2]));
    const shade = col === white || n === 0 ? 0.86 + 0.22 * diff : 0.74 + 0.4 * diff; // white stays white, not gray
    const spec = Math.pow(diff, 36) * 0.5 + Math.pow(Math.max(0, 1 - Math.hypot(sx + 0.38, sy + 0.42) / 0.3), 2) * 0.7;
    const edge = Math.min(1, (1 - q) * px * 0.9); // soft edge
    const o = (j * px + i) * 4;
    d[o] = Math.min(255, col[0] * shade + 255 * spec); d[o + 1] = Math.min(255, col[1] * shade + 255 * spec); d[o + 2] = Math.min(255, col[2] * shade + 255 * spec); d[o + 3] = 255 * edge;
  }
  sc.putImageData(img, 0, 0);
  ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  // the number, where its white circle faces us
  if (n > 0) {
    const wx = m[0], wy = m[3], wz = m[6], face = -wz;
    if (face > 0.15) {
      ctx.save(); ctx.translate(x + wx * r, y + wy * r);
      ctx.globalAlpha *= Math.min(1, (face - 0.15) * 2.5);
      ctx.fillStyle = "#111"; ctx.font = `800 ${(r * (n > 9 ? 0.6 : 0.72) * (0.55 + 0.45 * face)).toFixed(1)}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(n), 0, 0.5); ctx.restore();
    }
  }
}
/** Where the aimed cue ball first touches a ball (the ghost ball), and where that ball heads. */
function guideData(g, balls) {
  const c = balls.find(b => b[0] === 0); if (!c) return null;
  const T = g.table, dx = Math.cos(cue.aim), dy = Math.sin(cue.aim);
  let best = null;
  for (const [n, x, y] of balls) {
    if (n === 0) continue;
    const fx = x - c[1], fy = y - c[2], t = fx * dx + fy * dy; if (t <= 0) continue;
    const d2 = fx * fx + fy * fy - t * t, rr = 4 * T.R * T.R; if (d2 > rr) continue;
    const hit = t - Math.sqrt(rr - d2); if (!best || hit < best.t) best = { t: hit, n, x, y };
  }
  let tRail = Infinity;
  for (const [lim, comp, base] of [[T.R, dx, c[1]], [T.L - T.R, dx, c[1]], [T.R, dy, c[2]], [T.W - T.R, dy, c[2]]]) { if (!comp) continue; const tt = (lim - base) / comp; if (tt > 0 && tt < tRail) tRail = tt; }
  const len = best ? best.t : tRail, gx = c[1] + dx * len, gy = c[2] + dy * len;
  let obj = null;
  if (best) { const ox = best.x - gx, oy = best.y - gy, ol = Math.hypot(ox, oy) || 1; obj = [best.x, best.y, best.x + ox / ol * 110, best.y + oy / ol * 110]; }
  return { from: [c[1], c[2]], to: [gx, gy], obj, good: best ? g.targets.includes(best.n) : false };
}
function aimGuide(ctx, g, balls) {
  const d = guideData(g, balls); if (!d) return;
  const T = g.table;
  ctx.save(); ctx.strokeStyle = "#ffffffcc"; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(RAIL + d.from[0], RAIL + d.from[1]); ctx.lineTo(RAIL + d.to[0], RAIL + d.to[1]); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(RAIL + d.to[0], RAIL + d.to[1], T.R, 0, Math.PI * 2); ctx.strokeStyle = "#ffffffaa"; ctx.stroke();
  if (d.obj) { ctx.strokeStyle = d.good ? "#3ddc97" : "#f43f5e"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(RAIL + d.obj[0], RAIL + d.obj[1]); ctx.lineTo(RAIL + d.obj[2], RAIL + d.obj[3]); ctx.stroke(); }
  ctx.restore();
}
function drawCueStick(ctx, balls, r) {
  const c = balls.find(b => b[0] === 0); if (!c) return;
  const back = 14 + cue.power * 70, dx = Math.cos(cue.aim), dy = Math.sin(cue.aim);
  const sx = RAIL + c[1] - dx * (r + back), sy = RAIL + c[2] - dy * (r + back);
  ctx.save(); ctx.lineCap = "round";
  ctx.strokeStyle = "#00000055"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(sx + 3, sy + 4); ctx.lineTo(sx - dx * 420 + 3, sy - dy * 420 + 4); ctx.stroke();
  const grd = ctx.createLinearGradient(sx, sy, sx - dx * 420, sy - dy * 420); grd.addColorStop(0, "#f1e4c8"); grd.addColorStop(0.03, "#3b82f6"); grd.addColorStop(0.05, "#e9d3a7"); grd.addColorStop(0.7, "#a0622d"); grd.addColorStop(1, "#2b1608");
  ctx.strokeStyle = grd; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - dx * 420, sy - dy * 420); ctx.stroke();
  ctx.restore();
}
async function poolShoot() {
  const g = view?.pool; if (!g?.yourTurn || busy) return;
  busy = true;
  try {
    const m = { type: "shoot", angle: cue.aim, power: cue.power, spin: cue.spin, ...(g.inHand && cue.place ? { x: cue.place[0], y: cue.place[1] } : {}) };
    take(await api("api/move", { instance, move: m }));
  } catch (e) { toast(e.message, "bad"); } finally { busy = false; }
}

// ---------- actions ----------
async function act(body) {
  if (busy) return; busy = true;
  try { take(await api("api/control", { instance, ...body })); } catch (e) { toast(e.message, "bad"); } finally { busy = false; }
}
async function startGame(game, rounds) {
  if (busy) return; busy = true;
  try { take(await api("api/start", { instance, game, rounds })); } catch (e) { toast(e.message, "bad"); } finally { busy = false; }
}
async function send(value) {
  try {
    const r = await api("api/answer", { instance, value });
    if (r.result === "right") { toast(`Got it! +${r.view.you?.gained ?? ""}`, "good"); sfx.play("turn"); }
    else if (r.result === "wrong") sfx.play("card");
    else if (r.result === undefined || r.result === null) sfx.play("chip");
    take(r.view);
    return r.result;
  } catch (e) { toast(e.message, "bad"); return null; }
}

boot();
