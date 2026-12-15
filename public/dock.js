// The stream control panel: big buttons for every overlay you can steer live. Works on a phone, and as a custom dock in
// OBS (Docks, Custom Browser Docks) or a browser panel in other streaming apps.
(() => {
  "use strict";
  const main = document.getElementById("dock");
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const two = v => String(v).padStart(2, "0");
  const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return (s >= 3600 ? Math.floor(s / 3600) + ":" : "") + two(Math.floor(s % 3600 / 60)) + ":" + two(s % 60); };
  let data = null, skew = 0;
  const toast = text => { const t = el("div", "toast", text); document.body.append(t); setTimeout(() => t.remove(), 1800); };
  async function api(body) {
    const r = await fetch("/api/overlays", { method: "POST", headers: { "Content-Type": "application/json", "X-Requested-With": "dashboard" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "That didn't work."); return j;
  }
  async function ctl(o, q) {
    if (!o.config.ctl) { toast("Make control links for this overlay in the studio first."); return; }
    const r = await fetch(`/api/ov/control?token=${encodeURIComponent(o.token)}&key=${o.config.ctl}&${q}`);
    if (!r.ok) { const j = await r.json().catch(() => ({})); toast(j.error || "That didn't work."); return; }
    toast("Done"); load();
  }
  const btn = (label, fn, cls) => { const b = el("button", cls || "", label); b.addEventListener("click", async () => { b.disabled = true; try { await fn(); } catch (e) { toast(e.message); } b.disabled = false; }); return b; };
  const row = (...b) => { const r = el("div", "btns"); r.append(...b); return r; };

  function card(o) {
    const c = o.config, box = el("div", "cd"), h = el("h2", null, o.name); box.append(h);
    const sub = t => { const s = el("small", null, t); h.append(s); };
    switch (o.kind) {
      case "counter": case "goal": {
        if (o.kind === "goal" && c.source !== "manual") { sub(c.source === "twsubs" ? "Twitch subs" : c.source === "twbits" ? "Twitch bits" : "Automatic"); box.append(el("div", "big", String(o.value) + " / " + c.target)); break; }
        sub(o.kind === "counter" ? c.label : "Goal " + c.target);
        box.append(el("div", "big", String(o.value)));
        const bump = by => btn((by > 0 ? "+" : "") + by, async () => { await api({ action: "bump", token: o.token, by }); load(); }, by > 0 ? "go" : "");
        box.append(row(bump(-1), bump(1), bump(5)), row(btn("Reset", async () => { if (!confirm("Reset to 0?")) return; await api({ action: "save", token: o.token, value: 0 }); load(); }, "warn")));
        break;
      }
      case "wheel": sub(c.mode === "list" ? "Your list" : "Chat " + (c.keyword || "!join")); box.append(row(btn("🎡 Spin", () => ctl(o, "do=spin"), "go"), btn("Clear entries", () => ctl(o, "do=clear")))); break;
      case "chatvote": sub(c.open !== false ? "Open" : "Closed"); box.append(el("div", "note", c.question || "No question set")); box.append(row(btn("Open a new vote", () => ctl(o, "do=open"), "go"), btn("Close voting", () => ctl(o, "do=close")))); break;
      case "screen": {
        sub({ starting: "Starting soon", brb: "Be right back", ending: "Ending" }[c.preset] || "");
        const left = c.at ? c.at - (Date.now() + skew) : 0; box.append(el("div", "big", c.at ? (left > 0 ? clock(left) : "00:00") : "--:--"));
        box.append(row(...[3, 5, 10, 15].map(m => btn(m + " min", () => ctl(o, "do=countdown&min=" + m), "go"))), row(btn("Stop", () => ctl(o, "do=stop"))));
        break;
      }
      case "subathon": {
        const left = c.paused ? c.left : o.value ? o.value - (Date.now() + skew) : 0;
        sub(c.paused ? "Paused" : o.value ? "Running" : "Not started");
        box.append(el("div", "big", o.value || c.paused ? clock(left) : "--:--:--"));
        box.append(row(...[5, 15, 60].map(m => btn("+" + m + "m", () => ctl(o, "do=add&min=" + m), "go")), btn("-5m", () => ctl(o, "do=add&min=-5"))),
          row(c.paused ? btn("Resume", () => ctl(o, "do=resume"), "go") : btn("Pause", () => ctl(o, "do=pause")), ...(!o.value && !c.paused ? [1, 4, 8].map(hr => btn("Start " + hr + "h", () => ctl(o, "do=start&hours=" + hr), "go")) : [])));
        break;
      }
      case "focus": sub(c.startedAt ? (c.paused ? "Paused" : "Running") : "Not started"); box.append(row(btn(c.startedAt ? "Restart" : "Start", () => ctl(o, "do=start"), "go"), c.paused ? btn("Resume", () => ctl(o, "do=resume"), "go") : btn("Pause", () => ctl(o, "do=pause")), btn("Skip", () => ctl(o, "do=skip")))); break;
      case "twalerts": sub("Test alerts"); box.append(row(...[["sub", "Sub"], ["gift", "Gifts"], ["raid", "Raid"], ["bits", "Bits"]].map(([t, l]) => btn(l, async () => { await api({ action: "twtest", token: o.token, type: t }); toast("Sent"); })))); break;
      case "alerts": sub("Test alert"); box.append(row(btn("Send a test alert", async () => { await api({ action: "test", token: o.token }); toast("Sent"); }, "go"))); break;
      case "timer": {
        const left = c.at ? c.at - (Date.now() + skew) : 0; box.append(el("div", "big", c.at && c.mode === "countdown" ? clock(left) : "--:--"));
        box.append(row(...[5, 10, 15, 30].map(m => btn(m + " min", async () => { await api({ action: "save", token: o.token, name: o.name, config: { ...c, mode: "countdown", at: Date.now() + m * 60000 } }); load(); }, "go"))));
        break;
      }
      default: return null;
    }
    return box;
  }

  function paint() {
    const head = el("header"); head.append(el("h1", null, "🎛️ Stream control panel"), Object.assign(el("a", null, "Overlay studio"), { href: "/overlays", target: "_blank", rel: "noopener" }));
    const cards = (data.overlays || []).map(card).filter(Boolean);
    main.replaceChildren(head, ...cards);
    if (!cards.length) { const e = el("div", "cd empty"); e.append("Nothing to control yet. Add a counter, wheel, chat vote, subathon, focus timer or stream screen in the ", Object.assign(el("a", null, "Overlay studio"), { href: "/overlays" }), "."); main.append(e); }
  }
  async function load() {
    try {
      const r = await fetch("/api/overlays", { cache: "no-store" });
      if (r.status === 401) { main.replaceChildren(Object.assign(el("div", "cd empty"), { innerHTML: "" })); const e = main.firstChild; e.append("Sign in to control your overlays. ", Object.assign(el("a", null, "Sign in with Discord"), { href: "/auth/login?next=dock" })); return; }
      data = await r.json(); skew = 0; paint();
    } catch { /* try again on the next tick */ }
  }
  load(); setInterval(() => { if (!document.hidden) load(); }, 5000);
})();
