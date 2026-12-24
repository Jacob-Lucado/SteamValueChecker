// A chat box in the Arcade's own looks: price tags, keycaps, arcade tickets or the pit wall. ?look= ?channel= ?n= how many, ?fade= seconds
// (0 keeps them), ?size= ?pos=top|bottom ?side=right, ?cmd=1 keeps !commands. Deleted messages and timeouts disappear here too.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search), list = document.getElementById("list"), channel = ChatKit.channelOf(q), num = (k, d, a, b) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Math.max(a, Math.min(b, Number(q.get(k)))) : d);
  const look = ["tags", "keys", "tickets", "pit"].includes(q.get("look")) ? q.get("look") : "tags", max = num("n", 7, 1, 20), fade = num("fade", 0, 0, 600), COLORS = ["#ffc22e", "#5bc8f5", "#4cd7a0", "#ff8a7a", "#c9a4ff", "#ff9ed2", "#ffe08a"];
  document.body.className = [look, q.get("pos") === "top" ? "top" : "", q.get("side") === "right" ? "right" : ""].join(" ").trim(); document.documentElement.style.setProperty("--s", num("size", 1, 0.5, 2.5));
  const BOTS = new Set(["nightbot", "streamelements", "streamlabs", "moobot", "fossabot", "wizebot", "sery_bot", "soundalerts"]), hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  function say(login, name, text, t) {
    if (BOTS.has(login) || (q.get("cmd") !== "1" && /^!/.test(text))) return; text = text.replace(/^\u0001ACTION |\u0001$/g, "").slice(0, 400);
    const li = document.createElement("li"), b = document.createElement("b"), s = document.createElement("span"); li.dataset.user = login; li.dataset.id = t.id || ""; li.style.setProperty("--c", COLORS[hash(login) % COLORS.length]); if (t["first-msg"] === "1") li.className = "first"; b.textContent = name; s.append(...ChatKit.words(text, t.emotes)); li.append(b, s); list.append(li);
    while (list.children.length > max || (list.offsetHeight > innerHeight - 30 && list.children.length > 1)) list.firstChild.remove(); if (fade) setTimeout(() => { li.classList.add("off"); setTimeout(() => li.remove(), 700); }, fade * 1000);
  }
  if (q.has("demo")) { const F = [["Mapleleaf", "that jump was so clean"], ["ToastyJay", "hi chat, just got here", "", 1], ["Nova", "Kappa sure it was", "25:0-4"], ["BigDonk", "wait how did you unlock the hamster? I've been trying all week and I only have the frog"], ["MochiBear", "gg"], ["Zephyr", "one more run one more run"], ["Riley", "clip that!!"]]; let i = 0; const go = () => { const [n, t, e, f] = F[i++ % F.length]; say(n.toLowerCase(), n, t, { emotes: e || "", "first-msg": f ? "1" : "0" }); }; for (let k = 0; k < 4; k++) go(); setInterval(go, 2200); }
  else if (channel) ChatKit.chat(channel, { message: say, clear(user, id) { for (const li of [...list.children]) if (id ? li.dataset.id === id : !user || li.dataset.user === user) li.remove(); } }); else document.getElementById("err").hidden = false;
})();
