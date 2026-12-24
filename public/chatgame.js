// The page around a chat game: reads Twitch chat (signed out, it never posts), passes it to the game and draws the names on top.
// ?g=race|raid|tower|pile|globe &channel=name, ?auto= minutes between races, ?goal= chips, ?land= 0 to 4, ?words= on the globe's plate.
import { open } from "/activity/chatworlds.js";
const q = new URLSearchParams(location.search), $ = id => document.getElementById(id), kind = ["race", "raid", "tower", "pile", "globe"].includes(q.get("g")) ? q.get("g") : "race", demo = q.has("demo"), channel = ChatKit.channelOf(q);
const num = (k, d, a, b) => { const v = q.has(k) ? Number(q.get(k)) : NaN; return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
document.body.className = kind; const names = $("names"), tags = new Map(), pops = [], floats = []; let rig = null, bannerOff = 0;
const project = (p, up = 0) => { const v = p.clone(); v.y += up; v.project(rig.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z < 1]; };
const place = (e, x, y, more = "") => { e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) ${more}`; };
const ctx = {
  fake: ["Mapleleaf", "ToastyJay", "Nova", "BigDonk", "Pixelpete", "Riley", "Quackers", "Sam_plays", "Zephyr", "MochiBear", "Jordan", "Lunchbox"],
  tag(id, name, color) { const e = document.createElement("div"); e.className = "tag"; e.textContent = name; e.style.setProperty("--c", color); names.append(e); tags.set(id, e); }, untag(id) { tags.get(id)?.remove(); tags.delete(id); },
  at(id, p, up) { const e = tags.get(id); if (!e || !rig) return; const [x, y, ok] = project(p, up); e.hidden = !ok || x < -80 || x > innerWidth + 80; place(e, x, y); },
  pop(text, p, cls) { if (pops.length > 26) pops.shift().e.remove(); const e = document.createElement("div"); e.className = "pop " + (cls || ""); e.textContent = text; names.append(e); pops.push({ e, p: p.clone(), t: 0, x: Math.random() * 40 - 20 }); },
  /** an emote drifting inside the globe */
  float(id, r, y) { if (!/^[\w-]{1,80}$/.test(id) || floats.length > 9) return; const e = new Image(); e.className = "em"; e.alt = ""; e.onerror = () => e.remove(); e.src = `https://static-cdn.jtvnw.net/emoticons/v2/${id}/default/dark/3.0`; names.append(e); floats.push({ e, a: Math.random() * 6.28, r: r * (0.35 + Math.random() * 0.25), y: y + 0.5 + Math.random() * 1.2, t: 0 }); },
  banner(a, b) { const e = $("banner"); bannerOff = 0; if (!a) { e.hidden = true; return; } e.children[0].textContent = a; e.children[1].textContent = b || ""; e.hidden = true; void e.offsetWidth; e.hidden = false; },
  hold(s) { bannerOff = s; }, sub(t) { const e = $("banner"); if (!t) { e.hidden = true; return; } if (e.hidden) e.children[0].textContent = ""; e.children[1].textContent = t; e.hidden = false; },
  bar(name, k) { const e = $("bar"); e.hidden = q.get("bar") === "0"; e.children[0].textContent = name; e.children[1].firstChild.style.width = Math.max(0, Math.min(1, k)) * 100 + "%"; },
  board(rows, title) { const e = $("board"); e.hidden = !rows?.length; if (!rows) return; e.children[0].textContent = title; e.children[1].replaceChildren(...rows.map(([a, b]) => { const li = document.createElement("li"), i = document.createElement("em"), s = document.createElement("span"); i.textContent = a; s.textContent = b; li.append(i, s); return li; })); },
  lights(n) { const e = $("lights"); e.hidden = n < 0; e.classList.toggle("go", n > 5); [...e.children].forEach((x, i) => x.classList.toggle("on", i < n)); }
};
const oops = t => { $("err").textContent = t; $("err").hidden = false; };
const BOTS = new Set(["nightbot", "streamelements", "streamlabs", "moobot", "fossabot", "wizebot", "sery_bot", "soundalerts", "kofistreambot", "botrixoficial", "pokemoncommunitygame"]);
async function start() {
  if (!demo && !channel) return oops("Add your Twitch channel name in the overlay studio to start this one.");
  rig = await open(kind, $("c"), ctx, { auto: demo ? 0.2 : num("auto", 8, 0, 120), join: demo ? 7 : num("join", 40, 10, 180), goal: demo ? 90 : num("goal", 200, 20, 600), land: num("land", -1, 0, 4), words: (q.get("words") || "").slice(0, 32) });
  const G = rig.game;
  if (demo) { let i = 0; const go = () => { G.demo(i++); setTimeout(go, kind === "race" ? 420 : kind === "pile" ? 170 : 700); }; go(); }
  else ChatKit.chat(channel, {
    message(login, name, text, t) { if (BOTS.has(login)) return; if (Number(t.bits) > 0) G.cheer({ login, name, worth: Number(t.bits) / 2, what: `${name} cheered ${t.bits}` }); else G.say(login, name, text, t); },
    notice(t) { const name = t["display-name"] || t.login || "Someone", login = (t.login || name).toLowerCase(), id = t["msg-id"]; if (id === "raid") G.cheer({ login, name: t["msg-param-displayName"] || name, worth: 60 + (Number(t["msg-param-viewerCount"]) || 0), what: `${name} raided` }); else if (/^(sub|resub|subgift|submysterygift|giftpaidupgrade|primepaidupgrade)$/.test(id) && !(id === "subgift" && t["msg-param-community-gift-id"])) G.cheer({ login, name, worth: 60 * (Number(t["msg-param-mass-gift-count"]) || 1), what: /gift/.test(id) ? `${name} gifted` : `${name} subscribed` }); }
  });
  let last = performance.now();
  const loop = now => {
    const ms = now - last, dt = Math.min(0.05, ms / 1000); last = now; if (!rig.frame(now / 1000, dt, ms)) return oops("The graphics driver restarted. Refresh this source to carry on.");
    if (bannerOff > 0 && (bannerOff -= dt) <= 0) $("banner").hidden = true;
    for (let i = pops.length - 1; i >= 0; i--) { const o = pops[i]; o.t += dt; if (o.t > 1.3) { o.e.remove(); pops.splice(i, 1); continue; } const [x, y] = project(o.p); place(o.e, x + o.x, y - 20 - 70 * (1 - (1 - o.t / 1.3) ** 3), `scale(${Math.min(1, o.t * 9)})`); o.e.style.opacity = Math.min(1, (1.3 - o.t) * 3); }
    for (let i = floats.length - 1; i >= 0; i--) { const o = floats[i]; o.t += dt; if (o.t > 7) { o.e.remove(); floats.splice(i, 1); continue; } o.a += dt * 0.9; const v = rig.camera.position.clone().set(Math.sin(o.a) * o.r, o.y + Math.sin(o.t * 1.4) * 0.3, Math.cos(o.a) * o.r), [x, y] = project(v), k = Math.min(1, o.t * 2, (7 - o.t) * 1.5); place(o.e, x, y, `rotate(${Math.sin(o.t * 2) * 12}deg) scale(${k * (0.85 + Math.cos(o.a) * 0.2)})`); o.e.style.opacity = k; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop); window.chatGame = { G, ctx, rig };
}
start().catch(e => { console.error("[chat game]", e); oops("This game couldn't start here. It needs graphics acceleration turned on in your streaming app."); });
