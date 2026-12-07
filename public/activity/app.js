// Game Night Arcade: the Discord Activity's page. It signs in through the Activity, joins the room for this voice channel,
// then checks in about once a second and draws whatever phase the room is in. The server keeps the game moving.
import { DiscordSDK } from "./sdk.js";

const CLIENT = document.body.dataset.client;
const app = document.getElementById("app");
const params = new URLSearchParams(location.search);
let sdk = null, session = "", me = null, instance = "", guild = null, channel = null;
let view = null, offset = 0, screenKey = "", polling = 0, busy = false, leaderboard = null;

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
const avatar = (p, size = 40) => h("img", { class: "av", src: pic(p.avatar), alt: "", width: size, height: size, loading: "lazy" });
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
    const want = /^arcade:(price|hilo|guess)$/.exec(sdk.customId || "")?.[1];
    if (want && view.isHost && view.phase === "lobby") take(await api("api/control", { instance, action: "settings", game: want, rounds: view.rounds }));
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
    try { take(await api("api/state?i=" + encodeURIComponent(instance))); }
    catch (e) { if (/closed/.test(e.message)) { try { take(await api("api/join", { instance, guild, channel })); } catch { /* try again */ } } }
    await sleep(view?.phase === "question" ? 600 : 1000);
  }
}

// ---------- drawing ----------
function draw() {
  const v = view;
  const key = `${v.phase}:${v.round}:${v.game}:${v.rounds}:${v.loading}:${v.isHost}:${Boolean(v.you?.answer)}:${v.you?.gained > 0}`;
  if (key !== screenKey) {
    screenKey = key;
    app.replaceChildren(v.phase === "lobby" ? lobby(v) : v.phase === "results" ? results(v) : play(v));
  }
  update(v);
}

function topbar(v) {
  const g = v.games[v.game];
  return h("header", { class: "top" },
    h("div", { class: "brand" }, h("img", { src: "logo.png", alt: "", width: 28, height: 28 }), h("span", {}, "GAME NIGHT ", h("b", { text: "ARCADE" }))),
    v.phase === "lobby" || v.phase === "results" ? null : h("div", { class: "where" }, h("span", { class: "gname", text: `${g.emoji} ${g.name}` }), h("span", { class: "rnd", text: `Round ${v.round} of ${v.total}` }), h("span", { class: "secs", id: "secs" })));
}

function playersPanel(v) {
  return h("aside", { class: "players" }, h("h3", { text: "Players" }), h("ul", { id: "plist" }));
}
function paintPlayers(v) {
  const ul = document.getElementById("plist");
  if (!ul) return;
  ul.replaceChildren(...v.players.map((p, i) => h("li", { class: (p.id === v.me ? "me " : "") + (p.answered && v.phase === "question" ? "done" : "") },
    h("span", { class: "rank", text: v.phase === "lobby" ? "" : String(i + 1) }), avatar(p, 32),
    h("span", { class: "pname" }, p.name, p.host ? h("i", { class: "crown", title: "Host", text: "👑" }) : null),
    v.phase === "lobby" ? null : h("span", { class: "pts", text: p.score.toLocaleString("en-US") }),
    v.phase === "question" ? h("span", { class: "tick", text: p.answered ? "✓" : "…" }) : null,
    v.phase === "reveal" && p.gained ? h("span", { class: "gain", text: "+" + p.gained }) : null)));
}

function lobby(v) {
  const host = v.isHost;
  const cards = Object.entries(v.games).map(([id, g]) => h("button", { class: "game" + (v.game === id ? " on" : ""), "data-id": id, disabled: !host || v.loading,
    onclick: () => host && act({ action: "settings", game: id, rounds: v.rounds }) },
    h("span", { class: "gemoji", text: g.emoji }), h("b", { text: g.name }), h("small", { text: g.blurb })));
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
        h("div", { class: "games" }, ...cards), rounds, start,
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
  const shot = h("div", { class: "shotwrap" }, h("img", { id: "shot", class: "shot", src: pic(q.shot), alt: "A screenshot from the game", width: 600, height: 338 }));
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

function revealFoot(v) {
  if (v.question.kind === "price") {
    const rows = v.players.filter(p => p.answer).sort((a, b) => b.gained - a.gained);
    return h("div", { class: "guesses" }, ...rows.map(p => h("div", { class: "g" }, avatar(p, 28), h("span", { text: p.name }), h("b", { text: p.answer }), h("i", { text: "+" + p.gained }))),
      nextBar(v));
  }
  return nextBar(v);
}
function nextBar(v) {
  const last = v.round >= v.total;
  return h("div", { class: "next" }, h("span", { id: "nextIn" }), v.isHost ? h("button", { class: "btn ghost", text: last ? "See the results" : "Next round →", onclick: () => act({ action: "next" }) }) : null);
}

function results(v) {
  const r = v.results?.ranked || v.players;
  const [a, b, c] = r;
  const pod = (p, place) => p ? h("div", { class: "pod p" + place }, avatar(p, place === 1 ? 84 : 64), h("b", { text: p.name }), h("span", { text: p.score.toLocaleString("en-US") + " pts" }), h("div", { class: "step", text: String(place) })) : h("div", { class: "pod empty" });
  return h("div", { class: "screen results" }, topbar(v),
    h("h1", { class: "title" }, (a && a.id === v.me) ? "YOU " : "", h("span", { text: a ? (a.id === v.me ? "WIN!" : `${a.name.toUpperCase()} WINS!`) : "GAME OVER" })),
    h("div", { class: "podium" }, pod(b, 2), pod(a, 1), pod(c, 3)),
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
  if (v.phase === "question" && v.question?.kind === "guess") {
    const shot = document.getElementById("shot");
    const prog = Math.min(1, Math.max(0, (serverNow() - v.startedAt) / (v.seconds * 1000)));
    if (shot) { const blur = 26 * Math.pow(1 - prog, 1.4); shot.style.transition = "filter 1s linear, transform 1s linear"; shot.style.filter = `blur(${blur.toFixed(1)}px) saturate(${(0.6 + prog * 0.4).toFixed(2)})`; shot.style.transform = `scale(${(1.25 - prog * 0.25).toFixed(3)})`; }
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
    if (v && v.deadline && (v.phase === "question" || v.phase === "reveal")) {
      const len = v.phase === "question" ? v.seconds * 1000 : 7000, left = Math.max(0, v.deadline - serverNow());
      if (bar) { bar.style.width = Math.min(100, 100 * left / len).toFixed(2) + "%"; bar.classList.toggle("low", v.phase === "question" && left < 5000); }
      if (secs) { secs.textContent = v.phase === "question" ? String(Math.ceil(left / 1000)) : ""; secs.classList.toggle("low", left < 5000); }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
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
    if (r.result === "right") toast(`Got it! +${r.view.you?.gained ?? ""}`, "good");
    take(r.view);
    return r.result;
  } catch (e) { toast(e.message, "bad"); return null; }
}

boot();
