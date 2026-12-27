// Game Night Arcade: the Discord Activity's page. It signs in through the Activity, joins the room for this voice channel,
// then checks in about once a second and draws whatever phase the room is in. The server keeps the game moving.
import { createTables } from "./tables.js";
import { createPool } from "./pool.js";
import { DiscordSDK } from "./sdk.js";
import { settings, onSettings, mountMenu, openSettings } from "./gamemenu.js";

const CLIENT = document.body.dataset.client;
const BUILD = document.body.dataset.build || "";
const app = document.getElementById("app");
const params = new URLSearchParams(location.search);
let sdk = null, session = "", me = null, instance = "", guild = null, channel = null;
let view = null, offset = 0, screenKey = "", polling = 0, busy = false, leaderboard = null, races = [], racesKey = "";
// Sketch It's canvas: strokes from the server (for guessers) or drawn here (for the artist)
const pad = { round: 0, strokes: [], gen: -1, local: [], cur: null, out: [], dirty: false, fresh: null, color: "#111111", size: 10 };

// ---------- room for Discord's own buttons ----------
// On phones Discord lays its leave and minimize buttons over the page: down the right side when the phone is sideways,
// along the top when it's upright. It says how much it covers; if it says nothing, leave the usual strip free anyway.
const onPhone = params.get("platform") === "mobile";
const edges = (() => {
  const probe = document.createElement("div"); probe.className = "edges"; document.body.append(probe);
  return () => {
    const c = getComputedStyle(probe), px = k => parseFloat(c[k]) || 0, e = { t: px("paddingTop"), r: px("paddingRight"), b: px("paddingBottom"), l: px("paddingLeft") };
    if (onPhone) { if (innerWidth > innerHeight) { if (e.l < 48 && e.r < 48) e.r = 68; } else if (e.t < 48) e.t = 66; }
    for (const [k, v] of Object.entries(e)) document.documentElement.style.setProperty("--s" + k, v + "px");
  };
})();
if (onPhone) document.body.classList.add("onphone");
edges(); addEventListener("resize", edges); if (onPhone) setInterval(edges, 3000); // Discord can set these late, or change them

// ---------- little helpers ----------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") for (const [p, x] of Object.entries(v)) p.startsWith("--") ? el.style.setProperty(p, x) : (el.style[p] = x);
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
// Toasts go in one polite live region so screen readers read them out, and long ones stay up long enough to read.
let toastBox = null;
function toast(text, kind = "") {
  if (!toastBox?.isConnected) { toastBox = h("div", { class: "toasts", role: "status", "aria-live": "polite" }); document.body.append(toastBox); }
  const t = h("div", { class: "toast " + kind, text });
  toastBox.replaceChildren(t);
  const stay = Math.min(9000, Math.max(2600, String(text).length * 60));
  setTimeout(() => t.classList.add("out"), stay);
  setTimeout(() => t.remove(), stay + 500);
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
// A page left open across an update reloads itself between games (never mid-game), so old and new code never mix.
let reloading = false;
function freshness(v) {
  if (!v.build || !BUILD || v.build === BUILD || reloading) return;
  if (v.phase === "lobby" || v.phase === "results") { reloading = true; toast("Game Night Arcade just updated. Loading the new version…"); setTimeout(() => location.reload(), 1200); }
  else if (!document.getElementById("newver")) document.body.append(h("div", { class: "newver", id: "newver", text: "✨ A new version is ready. It loads after this game." }));
}
function take(v) {
  if (!v || !v.phase) return;
  freshness(v);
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
let signingIn = null, signFailedAt = 0;
function signIn() {
  // if Discord just said no, don't ask again on every check-in: wait a little, then try once more
  if (Date.now() - signFailedAt < 15_000) return Promise.reject(new Error("Signing you back in… if this keeps up, close the Activity and open it again."));
  return (signingIn ??= doSignIn().catch(e => { signFailedAt = Date.now(); throw e; }).finally(() => { signingIn = null; }));
}
async function doSignIn() {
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
    // games can open outside links (Discord asks the player first)
    window.__svcOpenLink = url => sdk.commands.openExternalLink({ url }).catch(() => {});
    await signIn();
    instance = sdk.instanceId; guild = sdk.guildId; channel = sdk.channelId;
    take(await api("api/join", { instance, guild, channel }));
    // launched from a Quick Launch button: the host's game is already picked
    const want = /^arcade:([a-z0-9]+)$/.exec(sdk.customId || "")?.[1];
    if (want && view.games[want] && view.isHost && view.phase === "lobby") take(await api("api/control", { instance, action: "settings", game: want, rounds: view.rounds }));
    loop();
    if (guild) api("api/top?guild=" + encodeURIComponent(guild)).then(r => { leaderboard = r.top; if (view?.phase === "lobby") { screenKey = ""; draw(); } }).catch(() => {});
    // the prize races: checked now, then every half minute while you're in the lobby or looking at results
    loadRaces(); setInterval(() => { if (view?.phase === "lobby" || view?.phase === "results") loadRaces(); }, 30_000);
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
    // Ice Breakers moves fast (other players and falling tiles), so it checks in more often
    await sleep(view?.phase === "question" ? (view.question?.kind === "sketch" ? 300 : 600) : view?.turn?.kind === "ice" && !view.turn.over ? 250 : 1000);
  }
}

// ---------- drawing ----------
function draw() {
  const v = view;
  const tk = v.table ? `${v.table.hand}:${v.table.street}:${v.table.toAct}:${v.table.board.length}:${JSON.stringify(v.table.you)}:${v.table.seats.map(x => x.stack + "/" + x.bet + "/" + x.folded + "/" + x.out + "/" + x.last).join(",")}` : "";
  const pk = v.pool ? `pool:${v.pool.turn}:${v.pool.inHand}:${v.pool.over}:${v.pool.yourTurn}:${v.pool.players.map(p => p.group).join()}:${v.pool.sunk.length}` : "";
  // the runner redraws itself every frame, so only a new race (or its end) redraws the screen around it
  const tg = v.turn ? (v.turn.kind === "runner" ? `run:${v.turn.seed}:${v.turn.over}` : v.turn.kind === "gp" ? `gp:${v.turn.match}:${v.turn.over}` : v.turn.kind === "stick" ? `stick:${v.turn.match}:${v.turn.over}` : v.turn.kind === "derby" ? `derby:${v.turn.match}:${v.turn.over}` : v.turn.kind === "fps" ? `fps:${v.turn.match}:${v.turn.over}` : v.turn.kind === "hop" ? `hop:${v.turn.seed}:${v.turn.over}` : v.turn.kind === "ice" ? `ice:${v.turn.seed}:${v.turn.over}` : v.turn.kind === "crypt" ? `crypt:${v.turn.match}:${v.turn.over}` : v.turn.kind === "realm" ? `realm:${v.turn.match}:${v.turn.over}` : JSON.stringify({ ...v.turn, deadline: 0 })) : "";
  const key = `${tg}${tk}${pk}${v.phase}:${v.round}:${v.game}:${v.rounds}:${v.loading}:${v.isHost}:${v.you?.raw !== null && v.you?.raw !== undefined}:${v.you?.gained > 0}:${v.question?.drawer || ""}`;
  if (key !== screenKey) {
    screenKey = key;
    app.replaceChildren(v.phase === "lobby" ? lobby(v) : v.phase === "results" ? results(v) : v.phase === "table" ? (v.turn ? turnScreen(v) : v.pool ? poolScreen(v) : tableScreen(v)) : play(v));
  }
  update(v);
  railButton();
}

/** On a phone the bar with sound and End game would sit on the fire button, so it folds into one small button. */
function railButton() {
  const bar = document.querySelector(".rrscreen > .top, .vsscreen > .top"); if (!bar || bar.querySelector(".railbtn")) return;
  bar.prepend(h("button", { class: "railbtn", type: "button", "aria-label": "Sound, settings and End game", "aria-expanded": "false", text: "⋯", onclick: e => { e.stopPropagation(); const on = bar.classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", String(on)); } }));
}
document.addEventListener("pointerdown", e => { const bar = document.querySelector(".top.open"); if (bar && !bar.contains(e.target)) { bar.classList.remove("open"); bar.querySelector(".railbtn")?.setAttribute("aria-expanded", "false"); } }, true);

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
      p.bot && v.isHost && v.phase === "lobby" ? h("button", { class: "kick", title: "Remove this bot", "aria-label": `Remove ${p.name}`, text: "×", onclick: () => act({ action: "removebot", game: p.id }) }) : null),
    v.phase === "lobby" ? null : h("span", { class: "pts", text: p.score.toLocaleString("en-US") }),
    v.phase === "question" ? h("span", { class: "tick", text: p.answered ? "✓" : "…" }) : null,
    v.phase === "reveal" && p.gained ? h("span", { class: "gain", text: "+" + p.gained }) : null)));
}

const PRIZE_FOR = p => `${({ weekly: "this week's top scorer", runner: "farthest Relic Rush run this week", derby: "farthest Desk Derby run this week", gp: "most Desk Derby GP races won this week", stick: "most Stat Stick monsters this week", strike: "most Voxel Strike eliminations this week", crypt: "deepest Crypt Crawl run this week", realm: "most monsters slain in Blocklands this week" })[p.rule] ?? `first to ${p.target} win${p.target === 1 ? "" : "s"}`}${p.leader ? ` · 👑 ${p.leader.name}, ${p.leader.text}` : ""}`;
// ---------- the lobby: every game as a picture, the one you've picked up top ----------
const SHELF = { action: ["Big games", ["stick", "gp", "derby", "realm", "crypt", "fps", "wild", "ice", "runner", "hop"]], table: ["Table games", ["poker", "blackjack", "pool8", "liars", "connect4", "pool9", "pool10"]], quiz: ["Game trivia", ["mix", "guess", "zoom", "sketch", "quick", "hilo", "price", "year", "meta", "blurb", "dev", "timeline"]] };
const SEATS = { stick: "1 to 8", gp: "1 to 8", derby: "1 to 8", realm: "1 to 16", crypt: "1 to 4", fps: "1 to 8", wild: "1 to 8", ice: "1 to 8", runner: "1 to 8", hop: "1 to 8", poker: "2 to 8", blackjack: "1 to 6", pool8: "2", pool9: "2", pool10: "2", liars: "2 to 6", connect4: "2" }, FRESH = new Set(["stick", "gp"]), HUES = { price: 150, year: 205, meta: 45, hilo: 130, quick: 48, blurb: 265, dev: 25, timeline: 190, guess: 285, zoom: 225, sketch: 330, mix: 350 };
let shelf = "all", lobbyY = 0; const lastPlayed = () => { try { return JSON.parse(localStorage.getItem("arcade-last") || "[]"); } catch { return []; } }, playedNow = id => { try { localStorage.setItem("arcade-last", JSON.stringify([id, ...lastPlayed().filter(x => x !== id)].slice(0, 4))); } catch { /* private mode */ } };
const cover = (id, g, cls = "") => HUES[id] === undefined ? h("span", { class: "cov " + cls }, h("img", { src: `art/cover-${id}.webp`, alt: "", loading: "lazy", width: 560, height: 350 })) : h("span", { class: "cov flat " + cls, style: { "--h": HUES[id] } }, h("img", { src: `art/emoji-${id}.png`, alt: "", loading: "lazy", width: 128, height: 128 }));
function lobby(v) {
  const host = v.isHost, G = v.games, now = G[v.game], quiz = HUES[v.game] !== undefined, pick = id => host && !v.loading && v.game !== id && act({ action: "settings", game: id, rounds: v.rounds });
  const tile = id => h("button", { class: "tile" + (v.game === id ? " on" : ""), "data-id": id, "aria-pressed": String(v.game === id), disabled: !host || v.loading, onclick: () => pick(id) }, cover(id, G[id]), FRESH.has(id) ? h("em", { text: "New" }) : null, h("span", { class: "tname" }, h("b", { text: G[id].name }), h("small", { text: SEATS[id] ? `${SEATS[id]} player${SEATS[id] === "1" ? "" : "s"}` : "Everyone" })));
  const known = new Set(Object.values(SHELF).flatMap(s => s[1])), rest = Object.keys(G).filter(id => !known.has(id)), row = (label, ids) => ids.length ? h("div", { class: "shelf" }, h("h4", { text: label }), h("div", { class: "tiles" }, ...ids.map(tile))) : null, list = h("div", { class: "shelves" });
  const fill = () => { const mine = lastPlayed().filter(id => G[id]); list.replaceChildren(...[shelf === "all" && mine.length > 1 ? row("Play again", mine) : null, ...Object.entries(SHELF).filter(([k]) => shelf === "all" || shelf === k).map(([, [t, ids]]) => row(t, ids.filter(id => G[id]))), shelf === "all" ? row("More", rest) : null].filter(Boolean)); };
  const chips = h("div", { class: "chips", role: "group", "aria-label": "Kinds of game" }, ...[["all", "All games"], ...Object.entries(SHELF).map(([k, s]) => [k, s[0]])].map(([k, t]) => h("button", { class: "pill" + (shelf === k ? " on" : ""), "aria-pressed": String(shelf === k), text: t, onclick: e => { shelf = k; for (const b of chips.children) { b.classList.toggle("on", b === e.currentTarget); b.setAttribute("aria-pressed", String(b === e.currentTarget)); } fill(); } }))); fill();
  const rounds = quiz ? h("div", { class: "pills" }, ...[5, 8, 10].map(n => h("button", { class: "pill" + (v.rounds === n ? " on" : ""), "aria-pressed": String(v.rounds === n), disabled: !host || v.loading, text: `${n} rounds`, onclick: () => host && act({ action: "settings", game: v.game, rounds: n }) }))) : null;
  const start = host ? h("button", { class: "btn big", id: "start", disabled: v.loading, text: v.loading ? "Getting ready…" : "Start", "aria-label": `Start ${now.name}`, onclick: () => startGame(v.game, v.rounds) }) : h("p", { class: "wait", text: v.loading ? "Getting the games ready…" : "Waiting for the host to start…" });
  const board = leaderboard && leaderboard.length ? h("section", { class: "board" }, h("h3", { text: "This server's best" }),
    h("ol", {}, ...leaderboard.slice(0, 5).map(r => h("li", {}, h("span", { text: r.name || "Player" }), h("small", { text: `${r.wins} win${r.wins === 1 ? "" : "s"} · ${Number(r.points).toLocaleString("en-US")} pts` }))))) : null;
  return h("div", { class: "screen lobby" }, topbar(v),
    h("div", { class: "cols" },
      h("section", { class: "main" },
        h("div", { class: "feature" }, cover(v.game, now, "wide"), h("div", {}, h("h1", { text: now.name }), h("p", { text: now.blurb }), h("small", { text: SEATS[v.game] ? `${SEATS[v.game]} players` : "Everyone in the call can play" }))),
        v.prizes?.length ? h("div", { class: "prizebar" }, h("b", { text: "🏆 Up for grabs" }), ...v.prizes.map(p => h("span", { class: "chip", text: `${p.title} · ${PRIZE_FOR(p)}` }))) : null,
        chips, list, h("div", { class: "startbar" }, h("div", { class: "picked" }, cover(v.game, now, "mini"), h("b", { text: now.name })), rounds, start),
        host ? h("p", { class: "hint", text: "Everyone in the voice channel can join by opening the Activity." }) : null),
      h("div", { class: "side" }, dailyPanel(v, host ? pick : null), racesPanel(), townCard(), hotelCard(), playersPanel(v), board)));
}

// ---------- today's three: the day's small jobs, and what they pay ----------
function dailyPanel(v, tap) {
  const d = v.daily; if (!d) return null; const left = Math.max(0, d.ends - serverNow()), hrs = Math.floor(left / 3600000), all = d.jobs.every(j => j.done);
  return h("section", { class: "daily" }, h("div", { class: "dhead" }, h("h3", { text: "Today's three" }), d.streak ? h("span", { class: "chip", title: `Your best is ${d.best}`, text: `🔥 ${d.streak} day${d.streak === 1 ? "" : "s"}` }) : null),
    h("ul", {}, d.jobs.map(j => h("li", { class: j.done ? "done" : "" }, h("i", { text: j.done ? "✓" : "" }), h("div", {}, j.game && tap && !j.done ? h("button", { type: "button", text: j.text, onclick: () => tap(j.game) }) : h("span", { text: j.text }), j.n > 1 && !j.done ? h("span", { class: "dbar" }, h("u", { style: { width: Math.round(100 * Math.min(1, j.p / j.n)) + "%" } })) : null), h("small", { text: j.done ? "Done" : j.n > 1 && j.p ? `${j.p.toLocaleString("en-US")} of ${j.n.toLocaleString("en-US")}` : `+${d.pay}` })))),
    h("p", { text: all ? `All done. New ones in ${hrs ? `${hrs}\u00a0h` : "under an hour"}.` : `Finish all three for ${d.full} more. Credits are for Hometown, and new jobs come in ${hrs ? `${hrs}\u00a0h` : "under an hour"}.` }));
}

// ---------- prize races: who's ahead for each prize this server has up, live ----------
function loadRaces() {
  if (!guild) return Promise.resolve(races);
  return api("api/standings?guild=" + encodeURIComponent(guild)).then(r => {
    races = r.prizes ?? [];
    const k = JSON.stringify(races.map(p => [p.id, p.top.map(t => t.name + t.value), p.mine?.value]));
    if (k !== racesKey) { racesKey = k; if (view?.phase === "lobby" || view?.phase === "results") { screenKey = ""; draw(); } }
    return races;
  }).catch(() => races);
}
const timeLeft = at => { const ms = at - Date.now(); if (ms <= 0) return "Ending now"; const d = Math.floor(ms / 86_400_000), hr = Math.floor(ms / 3_600_000) % 24, m = Math.floor(ms / 60_000) % 60; return d ? `${d}d ${hr}h left` : hr ? `${hr}h ${m}m left` : `${m}m left`; };
const MEDAL = ["🥇", "🥈", "🥉"];
function raceCard(p, rows = 5) {
  const line = r => h("li", { class: r.me ? "me" : "" }, h("i", { text: MEDAL[r.rank - 1] ?? `#${r.rank}` }), h("span", { text: r.me ? `${r.name} (you)` : r.name }), h("b", { text: r.text }));
  return h("div", { class: "race" },
    h("div", { class: "race-head" }, h("b", { text: p.title }), p.endsAt ? h("span", { class: "chip", text: timeLeft(p.endsAt) }) : null),
    h("small", { text: p.label }),
    p.top.length ? h("ol", {}, ...p.top.slice(0, rows).map(line), ...(p.mine ? [line(p.mine)] : [])) : h("p", { class: "race-empty", text: "Nobody's on the board yet. It's anyone's prize." }),
    p.players > rows ? h("small", { class: "race-more", text: `${p.players} players in the race` }) : null);
}
function racesPanel(only = null) {
  const list = only ? races.filter(p => p.game === only || (!p.game && only !== "realm")) : races;
  if (!list.length) return null;
  return h("section", { class: "races" }, h("h3", { text: "🏆 Prize races" }), ...list.map(p => raceCard(p)));
}

// ---------- Hometown: the server's 3D island. It's its own page, so Discord opens it in the browser ----------
function townCard() {
  if (!guild) return null; const url = `${location.hostname.endsWith("discordsays.com") ? "https://steamvaluechecker.com" : location.origin}/town/${guild}`;
  return h("section", { class: "towncard" }, h("h3", { text: "Hometown" }), h("p", { text: "This server's own 3D island. Build a home, race, or drop into a storm run. It opens in your browser." }), h("button", { class: "btn", text: "🏝️ Drop in", onclick: () => (window.__svcOpenLink ? window.__svcOpenLink(url) : open(url, "_blank", "noopener")) }));
}

// ---------- Lucado Hotel: the server's hangout, opened over the Arcade ----------
// Your Discord signs you in (the first visit makes your hotel account and links it). The hotel runs in a frame over
// everything else, so the Arcade keeps going underneath and you're back in the lobby the moment you close it.
let hotelEl = null;
function hotelCard() {
  const b = h("button", { class: "btn", text: "🏨 Open the hotel" });
  b.addEventListener("click", () => openHotel(b));
  return h("section", { class: "hotelcard" }, h("h3", { text: "Lucado Hotel" }), h("p", { text: "Hang out in the hotel with everyone here: build rooms, trade furni, play the hotel's games. Your Discord signs you in." }), b);
}
async function openHotel(btn) {
  if (hotelEl) return;
  if (btn) { btn.disabled = true; btn.textContent = "Checking you in…"; }
  try {
    const t = await api("api/hotel", {});
    if (t.created) toast(`Welcome to the hotel, ${t.username}! Your account is linked to your Discord, so you can also sign in on the hotel's website with it.`);
    const frame = h("iframe", { class: "hotel-frame", src: `client/index.html?sso=${encodeURIComponent(t.sso)}`, allow: "autoplay; fullscreen; clipboard-write", title: "Lucado Hotel" });
    const close = h("button", { class: "btn small", text: "← Back to the Arcade" });
    const leave = () => { hotelEl?.remove(); hotelEl = null; removeEventListener("keydown", onEsc); if (btn?.isConnected) btn.focus(); };
    // Esc only reaches us while focus is on the bar; inside the hotel it belongs to the hotel
    const onEsc = e => { if (e.key === "Escape" && !frame.contains(document.activeElement) && document.activeElement !== frame) leave(); };
    close.addEventListener("click", leave); addEventListener("keydown", onEsc);
    hotelEl = h("div", { class: "hotel", role: "dialog", "aria-modal": "true", "aria-label": "Lucado Hotel" }, h("div", { class: "hotel-bar" }, close, h("b", { text: `Lucado Hotel · ${t.username}` })), frame);
    document.body.append(hotelEl); frame.focus();
  } catch (e) { toast(e.message || "The hotel didn't open. Try again."); }
  finally { if (btn) { btn.disabled = false; btn.textContent = "🏨 Open the hotel"; } }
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
  return h("div", {}, h("p", { class: "ask", text: `Which way does the ${q.label} go?` }), h("div", { class: "hlvs" }, a, h("div", { class: "vsx", text: "VS" }), b), buttons);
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
    disabled: reveal || (mine !== null && mine !== undefined), onclick: () => send(i),
    "aria-label": c + (reveal ? (i === q.answer ? " (right answer)" : mine === i ? " (your pick, wrong)" : "") : mine === i ? " (your pick)" : "") + (reveal && counts[i] ? `, ${counts[i]} picked it` : "") },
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
let racesFor = "";
function results(v) {
  const r = v.results?.ranked || v.players;
  const tag = `${v.results?.game}:${r.map(p => p.id + p.score).join()}`;
  if (resultSound !== tag) { resultSound = tag; const mine = r.findIndex(p => p.id === v.me); if (mine === 0) sfx.play("win"); else if (mine > 0) sfx.play("lose"); }
  const [a, b, c] = r, alone = r.length === 1 && a.id === v.me;
  const pod = (p, place) => p ? h("div", { class: "pod p" + place }, avatar(p, place === 1 ? 84 : 64), h("b", { text: p.name }), h("span", { text: p.score.toLocaleString("en-US") + " pts" }), h("div", { class: "step", text: String(place) })) : h("div", { class: "pod empty" });
  return h("div", { class: "screen results" }, topbar(v),
    alone ? h("h1", { class: "title" }, "NICE ", h("span", { text: "RUN" })) : h("h1", { class: "title" }, (a && a.id === v.me) ? "YOU " : "", h("span", { text: a ? (a.id === v.me ? "WIN!" : `${a.name.toUpperCase()} WINS!`) : "GAME OVER" })),
    v.results?.note ? h("p", { class: "wait", text: v.results.note }) : null,
    alone ? h("div", { class: "solo" }, avatar(a, 96), h("b", { text: a.score.toLocaleString("en-US") + " pts" })) : h("div", { class: "podium" }, pod(b, 2), pod(a, 1), pod(c, 3)),
    ...(v.results?.prizes || []).map(p => h("div", { class: "prizewin" }, `🏆 ${p.winner} won `, h("b", { text: p.title }), "! The key is waiting on their dashboard.")),
    (() => { if (racesFor !== tag) { racesFor = tag; setTimeout(loadRaces, 1500); } const game = { runner: "runner", derby: "derby", gp: "gp", stick: "stick", fps: "fps", crypt: "crypt", realm: "realm" }[v.results?.game] ?? null; const panel = racesPanel(game); return panel ? h("div", { class: "results-races" }, panel) : null; })(),
    v.results?.mine?.daily ? h("div", { class: "prizewin dailywin" }, h("b", { text: v.results.mine.daily.all ? `Today's three, all done! ` : "Done: " }), v.results.mine.daily.all ? `${v.results.mine.daily.streak} day${v.results.mine.daily.streak === 1 ? "" : "s"} in a row. ` : `${v.results.mine.daily.got.join(", ")}. `, `+${v.results.mine.daily.credits} Hometown credits`) : null,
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

async function pmove(m) {
  if (busy) return; busy = true;
  try { take(await api("api/move", { instance, move: m })); } catch (e) { toast(e.message, "bad"); } finally { busy = false; }
}


// ---------- sound ----------
// Everything is made on the fly with Web Audio, so there are no sound files to load. Browsers only allow sound after
// the first click or tap, so the audio starts then. The 🔊 button mutes it (remembered on this device).
const sfx = (() => {
  // master -> speakers; effects and music each have their own level from the game menu
  let ac = null, master = null, fxBus = null, musicBus = null, muted = false;
  const levels = () => { if (!master) return; master.gain.value = muted ? 0 : 0.75 * settings.master; fxBus.gain.value = settings.effects; musicBus.gain.value = settings.music; };
  try { muted = localStorage.getItem("svc_arcade_mute") === "1"; } catch { /* no storage */ }
  const ctx = () => {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.connect(ac.destination); fxBus = ac.createGain(); fxBus.connect(master); musicBus = ac.createGain(); musicBus.connect(master); levels(); } catch { return null; } }
    if (ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  };
  addEventListener("pointerdown", () => ctx(), { capture: true });
  addEventListener("keydown", () => ctx(), { capture: true });
  let noiseBuf = null;
  const noise = a => { if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noiseBuf; };
  const env = (a, node, t, peak, attack, decay) => { const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); node.connect(g); g.connect(fxBus); return g; };
  const tone = (a, t, freq, peak, decay, type = "sine", attack = 0.002, slideTo = null) => { const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + decay); env(a, o, t, peak, attack, decay); o.start(t); o.stop(t + attack + decay + 0.05); };
  const burst = (a, t, freq, q, peak, decay, type = "bandpass") => { const n = a.createBufferSource(); n.buffer = noise(a); const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; n.connect(f); env(a, f, t, peak, 0.001, decay); n.start(t, Math.random() * 0.3); n.stop(t + decay + 0.05); };
  const at = (a, delay) => a.currentTime + Math.max(0, delay);
  // recorded sounds, fetched once and kept: the table games' cards and chips, wins and losses, and everything in the 3D games
  const bufs = new Map(), ready = new Map();
  const load = name => {
    let p = bufs.get(name);
    if (!p) {
      p = fetch(`./sounds/${name}.mp3`).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then(b => new Promise((ok, no) => { const a = ctx(); if (!a) return no(new Error("no audio")); a.decodeAudioData(b, ok, no); }))
        .then(buf => { ready.set(name, buf); return buf; }).catch(() => null);
      bufs.set(name, p);
    }
    return p;
  };
  const playBuf = (a, buf, t, vol = 1, rate = 1, bus = fxBus) => { const s = a.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; const g = a.createGain(); g.gain.value = vol; s.connect(g); g.connect(bus); s.start(t); return { s, g }; };
  // where a recording does a better job than the synth, it takes over once it's loaded
  const RECORDED = { card: [["card_draw_1", "card_draw_2", "card_draw_3"], 0.9], chip: [["chips_place_1", "chips_place_2", "chips_place_3"], 0.8], win: [["vibraphone_level_complete"], 0.7], lose: [["vibraphone_defeated"], 0.7], turn: [["select_2"], 0.6], foul: [["synth_error"], 0.6] };
  let warmed = false;
  const warm = () => { if (warmed) return; warmed = true; for (const [names] of Object.values(RECORDED)) names.forEach(load); };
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
  onSettings(levels);
  return {
    get muted() { return muted; },
    toggle() { muted = !muted; try { localStorage.setItem("svc_arcade_mute", muted ? "1" : "0"); } catch { /* fine */ } levels(); return muted; },
    /** a recorded sound by name (see /activity/sounds) */
    sample(name, { vol = 1, rate = 1, delay = 0 } = {}) {
      if (muted) return; const a = ctx(); if (!a) return;
      const buf = ready.get(name);
      if (buf) { if (a.state === "running") try { playBuf(a, buf, at(a, delay), vol, rate); } catch { /* fine */ } return; }
      load(name); // first time: it'll be ready for the next one
    },
    preload(names) { if (ctx()) names.forEach(load); },
    /** a looping recording (music, ambience) with a volume you can fade */
    loop(name, vol = 0.3) {
      const a = ctx(); if (!a) return null; let node = null, gone = false, want = vol;
      load(name).then(buf => { if (!buf || gone) return; node = playBuf(a, buf, a.currentTime, want, 1, musicBus); node.s.loop = true; });
      return {
        set(v, secs = 1) { want = v; if (node) { const g = node.g.gain; g.cancelScheduledValues(a.currentTime); g.setValueAtTime(g.value, a.currentTime); g.linearRampToValueAtTime(v, a.currentTime + secs); } },
        stop() { gone = true; try { node?.s.stop(); } catch { /* fine */ } }
      };
    },
    /** the music bus, for games that write their own tune */
    band(start) { const a = ctx(); return a ? start(a, musicBus) : null; },
    /** play a named sound, `delay` seconds from now */
    play(name, v = 1000, delay = 0) {
      if (muted) return; const a = ctx(); if (!a || a.state !== "running" || !play[name]) return; warm();
      const rec = RECORDED[name], buf = rec && ready.get(rec[0][Math.floor(Math.random() * rec[0].length)]);
      try { if (buf) playBuf(a, buf, at(a, delay), rec[1], 0.96 + Math.random() * 0.08); else play[name](a, at(a, delay), v); } catch { /* never let sound break the game */ }
    },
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
  const b = h("button", { class: "btn ghost small mute", title: "Sound on or off", "aria-label": "Mute sound", "aria-pressed": String(Boolean(sfx.muted)), text: sfx.muted ? "🔇" : "🔊" });
  b.addEventListener("click", () => { const m = sfx.toggle(); b.textContent = m ? "🔇" : "🔊"; b.setAttribute("aria-pressed", String(Boolean(m))); });
  const gear = h("button", { class: "btn ghost small gearbtn", title: "Settings (Esc in a game)", "aria-label": "Settings", text: "⚙" });
  gear.addEventListener("click", () => openSettings());
  return h("span", { class: "hdrbtns" }, gear, fullBtn(), b);
}

// ---------- full screen ----------
// The real thing where the browser allows it. Discord doesn't always let an Activity take over the screen, so if it
// says no, "big mode" still drops the margins and stretches the game to fill the whole Activity window.
const fullDoc = () => document.fullscreenElement || document.webkitFullscreenElement;
let bigMode = false;
try { bigMode = localStorage.getItem("svc_arcade_big") === "1"; } catch { /* no storage */ }
const applyBig = () => { document.body.classList.toggle("bigmode", bigMode || Boolean(fullDoc())); document.querySelectorAll(".fullbtn").forEach(b => { const on = bigMode || Boolean(fullDoc()); b.textContent = on ? "🗗" : "⛶"; b.title = on ? "Leave full screen" : "Full screen"; b.setAttribute("aria-label", b.title); }); };
let toldFull = false;
async function toggleFull() {
  if (fullDoc()) { await (document.exitFullscreen?.() ?? document.webkitExitFullscreen?.())?.catch?.(() => {}); bigMode = false; }
  else if (bigMode) bigMode = false;
  else {
    const el = document.documentElement, ask = el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el);
    let ok = false;
    try { if (ask && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled ?? true)) { await ask({ navigationUI: "hide" }); ok = true; } } catch { ok = false; }
    if (!ok) {
      bigMode = true;
      if (!toldFull) { toldFull = true; toast("Discord kept the game inside its window, so it's stretched to fill it. For the whole screen, use Discord's own full-screen button on the Activity (or pop it out)."); }
    }
  }
  try { localStorage.setItem("svc_arcade_big", bigMode ? "1" : "0"); } catch { /* fine */ }
  applyBig();
  // the 3D games resize themselves to their new size
  setTimeout(() => dispatchEvent(new Event("resize")), 60);
}
document.addEventListener("fullscreenchange", applyBig); document.addEventListener("webkitfullscreenchange", applyBig);
addEventListener("keydown", e => { if (e.key === "F11" || (e.key.toLowerCase() === "f" && e.altKey)) { e.preventDefault(); toggleFull(); } });
function fullBtn() {
  const on = bigMode || Boolean(fullDoc());
  const b = h("button", { class: "btn ghost small fullbtn", title: on ? "Leave full screen" : "Full screen", "aria-label": on ? "Leave full screen" : "Full screen", text: on ? "🗗" : "⛶" });
  b.addEventListener("click", () => toggleFull());
  return b;
}
applyBig();
mountMenu(h);

// ---------- the games in their own files ----------
// The game files read these as they change, never a copy.
const S = { get guild() { return guild; }, races: () => loadRaces(), get view() { return view; }, get busy() { return busy; }, set busy(v) { busy = v; }, get instance() { return instance; }, get session() { return session; } };
const { tableScreen, turnScreen } = createTables({ h, avatar, act, muteBtn, sfx, pmove, api, serverNow, S, redraw: () => { screenKey = ""; if (view) draw(); } });
const { cue, takePool, poolScreen } = createPool({ h, avatar, act, api, take, toast, muteBtn, serverNow, sfx, S });

// ---------- actions ----------
async function act(body) {
  if (busy) return; busy = true;
  try { take(await api("api/control", { instance, ...body })); } catch (e) { toast(e.message, "bad"); } finally { busy = false; }
}
async function startGame(game, rounds) {
  if (busy) return; busy = true; playedNow(game);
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

// A little ad now and then while you're in the lobby or looking at the results, never during a game. Not inside Discord.
if (!/discordsays\.com$/.test(location.hostname)) import("/ads/box.js").then(m => m.makeAds({ place: "arcade", embeds: false, busy: () => !["lobby", "results"].includes(view?.phase) })).catch(() => {});
