// Runs before the page paints, so there is no flash of the wrong theme.
// Uses the saved choice, otherwise the system setting. Storage can be blocked, so it is always wrapped.
(() => {
  "use strict";
  const KEY = "svc_theme";
  const root = document.documentElement;
  const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;

  const saved = () => { try { const v = localStorage.getItem(KEY); return v === "light" || v === "dark" ? v : null; } catch { return null; } };
  const system = () => (mq && mq.matches ? "light" : "dark");

  // The themes from the Themes page: light or dark, and their background color. Their looks are in looks.css.
  const LOOKS = { road: ["dark", "#100b26"], woods: ["dark", "#1f150e"], lava: ["dark", "#1c0c09"], snow: ["light", "#d5e6f2"], neon: ["dark", "#120a2a"], crystal: ["dark", "#0a1a34"], setlist: ["light", "#c9ced3"], desk: ["light", "#b7c1bc"], pit: ["dark", "#17131a"], crt: ["dark", "#050b08"], bubble: ["light", "#ffd0e4"], vinyl: ["dark", "#2b0d13"], midnight: ["dark", "#000000"], blueprint: ["dark", "#123a78"], holo: ["dark", "#131320"], beige: ["light", "#c8c3b4"] };
  let trying = null; // a theme someone is only looking at
  const look = () => { if (trying !== null) return trying; try { const v = localStorage.getItem("svc_look") || ""; return LOOKS[v] ? v : ""; } catch { return ""; } };
  function dress(first) {
    const id = look(); if (id) root.setAttribute("data-look", id); else root.removeAttribute("data-look");
    if (!id || document.getElementById("looks-css")) return;
    // written into the page while it loads, so it never shows up in the wrong colors first
    if (first && document.readyState === "loading") { document.write('<link id="looks-css" rel="stylesheet" href="/looks.css">'); return; }
    const l = document.createElement("link"); l.id = "looks-css"; l.rel = "stylesheet"; l.href = "/looks.css"; document.head.append(l);
  }

  function apply(theme) {
    // a theme from the Themes page is made for light or for dark, so it decides
    const base = LOOKS[look()]; if (base) theme = base[0];
    root.setAttribute("data-theme", theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", base ? base[1] : theme === "light" ? "#ffffff" : "#0f1724");
    window.dispatchEvent(new CustomEvent("svc-theme", { detail: theme }));
  }

  dress(true); apply(saved() || system());
  if (mq && mq.addEventListener) mq.addEventListener("change", () => { if (!saved()) apply(system()); });

  window.svcTheme = {
    current: () => root.getAttribute("data-theme"),
    /** The theme that's on: an id, or "" for the classic light and dark. */
    look, has: id => id === "" || Boolean(LOOKS[id]),
    setLook(id) { trying = null; try { if (LOOKS[id]) localStorage.setItem("svc_look", id); else localStorage.removeItem("svc_look"); } catch { trying = LOOKS[id] ? id : ""; } dress(); apply(saved() || system()); },
    tryLook(id) { trying = id; dress(); apply(saved() || system()); },
    toggle() {
      if (look()) this.setLook(""); // light and dark belong to the classic look
      const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      try { localStorage.setItem(KEY, next); } catch { /* private mode: still switches for this visit */ }
      apply(next);
      return next;
    }
  };

  // The page's loading screen: rotate a few friendly lines, and offer a reload if it takes too long.
  const pre = () => document.getElementById("pre-tip");
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startPre); else startPre();
  function startPre() {
    const tip = pre();
    if (!tip) return;
    const lines = ["Waking up the price checker…", "Counting your savings…", "Checking the sales…", "Dusting off the wishlist…", "Almost there…"];
    let i = 0;
    const t = setInterval(() => {
      const el = pre();
      if (!el) { clearInterval(t); return; }
      el.classList.add("out");
      setTimeout(() => { i = (i + 1) % lines.length; el.textContent = lines[i]; el.classList.remove("out"); }, 250);
    }, 2400);
    setTimeout(() => {
      const el = pre(), b = document.getElementById("pre-reload");
      if (el && b) { b.hidden = false; el.textContent = "Still loading. This can take a moment if the bot just restarted."; }
    }, 9000);
  }
})();
