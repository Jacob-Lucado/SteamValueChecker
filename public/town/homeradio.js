// The radio at somebody's place, the list of stations with room for your own link, and asking before anything comes from a stranger's link.
import { $, icon, store } from "./kit.js";
import { homeOf } from "./land.js";
import { makeEar, inPieces, piece } from "./pulse.js";
const { max, min, hypot } = Math, RADIOS = new Set(["hs_radio", "jukebox"]);
export function makeHomeRadio(X, { me, places, screens, send, toast, panels, H, S }) {
  const L = {}, hosts = new Set(store.get("radiohosts", [])), a = makeEar(); let on = null, near = 0, t = 0, asked = "", testing = null; a.onBad(() => { if (on) on = { ...on, bad: true }; });
  /** Links from the list always play. Anybody else's needs your yes once, since your browser goes to that website for it. */
  const okay = r => !r || r.i >= 0 || r.id === H.you || hosts.has(r.host), allow = r => { hosts.add(r.host); store.set("radiohosts", [...hosts].slice(-60)); };
  const mine = () => S.myPlot;
  function ask(r, where) { const k = `${r.id}${r.url}`; if (asked === k) return; asked = k; toast(`${r.by} put on a link from ${r.host}${where}. Press ${X.keyName("KeyV")} if you want to hear it.`); }
  /** Plays a link quietly for a moment to see whether it works, before anybody else gets it. */
  function test(url) { return new Promise(done => { testing?.pause(); const q = testing = new Audio(); q.muted = true; let off = null; const end = v => { clearTimeout(tm); off?.(); q.pause(); q.removeAttribute("src"); q.load(); done(v); }, tm = setTimeout(() => end(false), 9000); q.addEventListener("canplay", () => end(true), { once: true }); q.addEventListener("error", () => end(false), { once: true }); if (inPieces(url)) piece(q, url, () => end(false)).then(f => { off = f; }).catch(() => end(false)); else { q.src = url; q.play().catch(() => {}); } }); }
  /** Every station, off, and a place for your own link. cur: what's on now. go(what): send it. */
  function list(cur, go) {
    const url = $("input", { type: "url", placeholder: "https:// link to a station", "aria-label": "Link to a radio station", maxlength: "400" }), name = $("input", { type: "text", placeholder: "Name (optional)", "aria-label": "What to call it", maxlength: "40" }), b = $("button", { type: "submit", class: "btn small" }, icon("play", 15), "Play it");
    return $("div", { class: "radiol" }, cur && !okay(cur) ? $("div", { class: "rask" }, $("span", {}, $("b", { text: `${cur.by} put on ${cur.name}` }), $("small", { text: `It comes from ${cur.host}, which isn't one of ours. Your browser would connect to it.` })), $("button", { type: "button", class: "btn small", onclick: () => { allow(cur); screens.tune(screens.radio); screens.retune(); again(); } }, "Let me hear it")) : null, cur ? $("button", { type: "button", class: "btn small alt", onclick: () => go({ i: -1 }) }, "Turn it off") : null,
      $("div", { class: "stations" }, H.stations.map(([n, g], i) => $("button", { type: "button", class: cur?.i === i ? "on" : "", onclick: () => go({ i }) }, $("b", { text: n }), $("small", { text: g })))),
      $("form", { class: "row rlink", onsubmit: async e => { e.preventDefault(); const u = url.value.trim(); if (!/^https?:\/\//i.test(u)) return toast("Paste the whole link, starting with https."); b.disabled = true; b.lastChild.textContent = "Checking"; const ok = /^https:/i.test(u) && !/\.(m3u|pls)(\?|$)/i.test(u) /* the server looks inside those */ && !/youtu|twitch\.tv|spotify\.com|soundcloud\.com/i.test(u) ? await test(u) : true; b.disabled = false; b.lastChild.textContent = "Play it"; if (!ok) return toast("Nothing came out of that link. It needs to go straight to the sound, and some stations only play on their own site."); go({ url: u, name: name.value.trim() }); } }, url, name, b));
  }
  let again = () => {};
  function open(slot) { slot ??= mine(); if (slot === null) return panels.tv(); const own = slot === S.myPlot || X.rank > 0, cur = L[slot] ?? null; again = () => open(slot); panels.show("hradio", own && slot === S.myPlot ? "Your radio" : "Radio", $("div", { class: "tvp" }, $("p", { class: "hint", text: cur ? `${cur.name}, picked by ${cur.by}. Everybody who comes by hears it.` : own ? "Pick a station. It plays for everybody at your place, and nobody else." : "Nothing's on. Only whoever lives here can pick." }), own ? list(cur, m => send({ t: "hradio", slot, ...m })) : cur && !okay(cur) ? list(cur, () => {}).firstChild : null, $("label", { class: "slide" }, "Volume", $("input", { type: "range", min: "0", max: "1", step: "0.05", value: String(screens.vols.radio), oninput: e => screens.setVol("radio", Number(e.target.value)) })))); }
  return {
    list, okay, open, setAgain(f) { again = f; }, ask,
    has: u => homeOf(u.x, u.z) >= 0 && !u.home, slotAt: u => homeOf(u.x, u.z),
    on(m) { if (m.t === "hradios") Object.assign(L, m.L); if (m.e === "hradio") { if (m.radio) L[m.slot] = m.radio; else delete L[m.slot]; if (panels.open === "hradio") open(m.slot); } },
    /** How much of the town's radio is left over once the one next to you is playing. */
    step(dt) {
      t -= dt; if (t <= 0) { t = 0.25; let best = null, bd = 17; const s = homeOf(me.x, me.z), r = s >= 0 ? L[s] : null; near = 0; if (r) for (const u of places.use) if (RADIOS.has(u.k) && !u.home && homeOf(u.x, u.z) === s) { const d = hypot(u.x - me.x, (u.y - me.y) * 1.6, u.z - me.z); if (d < bd) { bd = d; best = r; } } if (best && !okay(best)) { ask(best, " here"); best = null; } if (best) near = max(0, 1 - bd / 17); if ((best?.url ?? null) !== (on?.url ?? null)) { on = best; if (on) a.play(on.url); else a.stop(); } }
      if (on) a.volume = max(0, min(1, near * screens.vols.radio * screens.quiet * (screens.off.has("home") ? 0 : 1))); return on ? 1 - min(1, near * 2.5) : 1;
    },
    stop() { a.stop(); }, get playing() { return on && !on.bad ? { ear: a, near: a.on ? near : 0, name: on.name } : null; }
  };
}
