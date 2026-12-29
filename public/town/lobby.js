// The main screen: the island live behind it, one big button for the Global one, and a list of server islands behind another.
import { installButton } from "./install.js";
import { $, icon, store } from "./kit.js";
import { SHOTS } from "./shots.js";
import { newYear, themeOf } from "./seasons.js";
const { min, max } = Math;
export async function lobby(app, word) {
  const live = $("div", { class: "art", "aria-hidden": "true" }), dock = $("section", { class: "lbd", "aria-label": "Pick an island" }), place = $("div", { class: "lbp" }), top = $("nav", { class: "lbt", "aria-label": "Links" });
  app.replaceChildren($("main", { class: "lby" }, live, $("div", { class: "lbs", "aria-hidden": "true" }), $("div", { class: "lbl" }, word(), $("p", { text: "Build it, race it, fly off it, and bring everybody." })), top, place, dock));
  if (themeOf(null, Date.now()) === "newyear") { // how long till midnight
    const b = $("b"), n = $("div", { class: "lbny" }, icon("star", 22), $("span", {}, b, $("small", { text: "Fireworks over the plaza at midnight, Eastern" }))), two = x => String(x).padStart(2, "0"), go = () => { const c = newYear(Date.now()), s = Math.ceil(c.left / 1000); b.textContent = s <= 0 ? `Happy New Year ${c.year}!` : `${c.year} in ${s >= 86400 ? `${Math.floor(s / 86400)}d ` : ""}${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; n.hidden = c.left > 6 * 86_400_000; }; go(); setInterval(go, 1000); app.querySelector(".lbl").append(n);
  }
  const fit = () => document.documentElement.style.setProperty("--t", max(0.62, min(2.1, innerWidth / 1500, innerHeight / 830)).toFixed(3)); addEventListener("resize", fit); fit();
  // where the camera is, and the way to somewhere else
  let go = null, now = 0; const sign = $("b"), say = $("small"), dots = SHOTS.map((s, k) => $("button", { type: "button", "aria-label": `Show ${s.name}`, onclick: () => go?.(k) }, $("u"))), step = d => go?.((now + d + SHOTS.length) % SHOTS.length);
  place.append($("div", { class: "lbsign" }, sign, say), $("div", { class: "lbn" }, $("button", { type: "button", "aria-label": "The place before", onclick: () => step(-1) }, "\u2039"), dots, $("button", { type: "button", "aria-label": "The next place", onclick: () => step(1) }, "\u203a"))); place.hidden = true;
  // Pictures first, right away, one after another. The live island takes over once it's ready.
  const small = innerWidth < 800 ? "-s" : "", pics = [$("div", { class: "still on" }), $("div", { class: "still" })]; let live_ = false, flip = 0, turn = 0; live.append(...pics);
  const show = k => { now = k; place.hidden = false; sign.textContent = SHOTS[k].name; say.textContent = SHOTS[k].say; dots.forEach((d, i) => d.classList.toggle("on", i === k)); const src = `/town/load/${SHOTS[k].pic}${small}.webp`, im = new Image(); im.onload = () => { if (now !== k) return; flip = 1 - flip; pics[flip].style.backgroundImage = `url("${src}")`; pics[flip].classList.add("on"); pics[1 - flip].classList.remove("on"); }; im.src = src; };
  go = k => { turn = performance.now(); show(k); }; go(0); const roll = setInterval(() => { if (live_ || !live.isConnected) return clearInterval(roll); const k = (performance.now() - turn) / 9000; dots[now].firstChild.style.transform = `scaleX(${min(1, k)})`; if (k >= 1) step(1); }, 100);
  setTimeout(() => import("./title.js").then(m => m.liveTitle(live, { at: () => now, show(k) { live_ = true; show(k); }, tick(k) { dots[now].firstChild.style.transform = `scaleX(${k})`; } })).then(f => { if (f) go = f; }).catch(e => console.warn(e)), 60);
  let r = null; try { r = await (await fetch("/api/towns", { headers: { Accept: "application/json" } })).json(); } catch { /* the buttons below still work */ }
  const link = (href, ic, t) => $("a", { href }, icon(ic, 19), $("span", { text: t })), full = $("button", { type: "button", onclick: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => {}) }, icon("full", 19), $("span", { text: "Full screen" }));
  top.append(link("/", "home", "Steam Value Checker"), installButton(), document.fullscreenEnabled ? full : "");
  const people = n => (n ? `${n} ${n === 1 ? "person" : "people"} there now` : "Nobody there yet, so it's all yours"), G = r?.global ?? { id: 100000, online: 0 };
  // one island up front: the Global one. Everybody's own servers are a button away.
  const coin = r?.global?.coin, T = [...(r?.towns ?? [])].sort((a, b) => b.online - a.online), on = T.reduce((n, t) => n + (t.online || 0), 0), signed = r?.signedIn === true;
  const open = $("button", { type: "button", class: "lbmore", "aria-haspopup": "dialog", onclick: () => servers() }, icon("users", 26), $("span", {}, $("b", { text: "Server islands" }), $("small", { text: !signed ? "Play on your own Discord server's island" : on ? `${on} ${on === 1 ? "person" : "people"} on your servers now` : T.length ? `${T.length} to pick from` : "Add the bot to get one" })));
  if (coin) app.querySelector(".lbl").append($("div", { class: "lbny lbcoin" }, $("img", { src: "/creator.png", alt: "" }), $("span", {}, $("b", { text: "There's a coin out there" }), $("small", { text: coin.game ? `The first to find it wins ${coin.game}` : "Find it and win a prize. It might not be on the island" }), coin.clue ? $("small", { text: `Clue: ${coin.clue}` }) : null)));
  dock.append($("div", { class: "lbc" }, $("span", { class: "lbi world" }, icon("sun", 54)), $("div", {}, $("h2", { text: "The Global island" }), $("p", { class: G.online ? "live" : "", text: G.online ? people(G.online) : "Open to everybody" }), signed ? null : $("small", { text: "You'll sign in with Discord first" })), $("a", { class: "btn lbgo", href: signed ? `/town/${G.id}` : `/auth/login?next=town-${G.id}` }, icon("play", 30), "Play")), open);
  function servers() {
    const find = $("input", { type: "search", placeholder: "Find a server", "aria-label": "Find a server" }), list = $("div", { class: "lbgrid" }), last = store.get("lastisle", "");
    const shut = () => { d.close(); }, d = $("dialog", { class: "lbdlg", "aria-label": "Server islands", onclick: e => { if (e.target === d) shut(); }, onclose: () => { d.remove(); open.focus(); } }, $("div", { class: "lbbox" }, $("header", {}, $("div", {}, $("h2", { text: "Server islands" }), $("p", { text: "Every Discord server with the bot has an island of its own, with its own homes and rules." })), $("button", { type: "button", class: "lbx", "aria-label": "Close", onclick: shut }, icon("close", 22))), T.length > 8 ? find : null, list));
    const draw = () => { const q = find.value.trim().toLowerCase(), S = T.filter(t => !q || (t.name || "").toLowerCase().includes(q));
      list.replaceChildren(...S.map(t => $("a", { class: `lbsrv${String(t.id) === String(last) ? " last" : ""}`, href: `/town/${t.id}`, onclick: () => store.set("lastisle", String(t.id)) }, t.icon ? $("img", { src: t.icon, alt: "" }) : $("i", { text: (t.name || "?").slice(0, 1) }), $("span", {}, $("b", { text: t.name }), $("small", { class: t.online ? "live" : "", text: t.online ? people(t.online) : String(t.id) === String(last) ? "You were here last" : "Nobody there right now" })))), ...(q && !S.length ? [$("p", { text: "No server of yours matches that." })] : []), ...(q ? [] : [$("a", { class: "lbsrv add", href: signed ? "/invite?src=town" : "/auth/login?next=towns" }, $("i", {}, icon(signed ? "plus" : "users", 26)), $("span", {}, $("b", { text: signed ? "Add a server" : "Sign in with Discord" }), $("small", { text: signed ? "Give your server its own island" : "Then pick any server you're in" })))])); };
    find.addEventListener("input", draw); draw(); app.append(d); d.showModal();
  }
  if (new URLSearchParams(location.search).has("servers")) servers();
}
