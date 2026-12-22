// The whole music setup in one browser source: now playing, lyrics, the pet and chat crew, the hype meter, song votes,
// request alerts and the visualizer, laid out together. Each piece is its own overlay page, placed by the layout.
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  const sid = /^[0-9a-f]{32}$/i.test(q.get("streamify") || "") ? q.get("streamify") : "", token = (q.get("token") || "").slice(0, 200), demo = q.has("demo");
  const parts = new Set((q.get("inc") || "np,lyrics,crew,hype").split(","));
  // [page, rect as % of the screen (left, top, width, height), params the layout sets]
  const LAYOUTS = {
    classic: { np: [[0, 0, 100, 100], { anchor: "tl" }], lyrics: [[0, 0, 100, 100], { pos: "bottom" }], crew: [[0, 62, 100, 38], {}], hype: [[66, 2, 32, 16], {}], vote: [[66, 18, 34, 32], { side: "right" }], alerts: [[0, 0, 100, 100], {}], viz: [[0, 0, 100, 100], { bg: "clear" }], voice: [[0, 17, 34, 60], { look: "list", side: "left" }], queue: [[74, 50, 26, 48], { pos: "tr", now: "0" }] },
    karaoke: { np: [[0, 0, 100, 100], { anchor: "tc" }], lyrics: [[0, 0, 100, 100], { pos: "middle", size: "8" }], crew: [[0, 66, 100, 34], {}], hype: [[2, 2, 30, 16], {}], vote: [[66, 2, 34, 32], { side: "right" }], alerts: [[0, 0, 100, 100], { big: "bottom" }], viz: [[0, 0, 100, 100], { bg: "clear" }], voice: [[0, 0, 100, 100], {}], queue: [[0, 20, 26, 60], { pos: "tl", now: "0" }] },
    stage: { viz: [[0, 0, 100, 100], {}], np: [[0, 0, 100, 100], { anchor: "bl" }], lyrics: [[0, 0, 100, 100], { pos: "middle" }], crew: [[0, 64, 100, 36], {}], hype: [[30, 2, 40, 16], {}], vote: [[66, 2, 34, 32], { side: "right" }], alerts: [[0, 0, 100, 100], {}], voice: [[66, 36, 34, 62], { look: "list", side: "right" }], queue: [[0, 2, 26, 60], { pos: "tl", now: "0" }] },
    corner: { np: [[0, 0, 100, 100], { anchor: "br" }], lyrics: [[0, 0, 100, 100], { pos: "bottom", align: "left" }], crew: [[0, 70, 60, 30], {}], hype: [[2, 2, 30, 16], {}], vote: [[66, 2, 34, 32], { side: "right" }], alerts: [[0, 0, 100, 100], { toasts: "left" }], viz: [[0, 0, 100, 100], { bg: "clear" }], voice: [[66, 2, 34, 66], { look: "list", side: "right" }], queue: [[0, 20, 26, 60], { pos: "tl", now: "0" }] }
  };
  const L = LAYOUTS[q.get("layout")] || LAYOUTS.classic;
  const PAGE = { np: "/overlay", lyrics: "/lyrics", crew: "/pet", hype: "/hype", vote: "/vote", alerts: "/requestalerts", viz: "/visualizer", voice: "/voicecrew", queue: "/queueboard" };
  const ORDER = ["viz", "crew", "voice", "lyrics", "queue", "np", "hype", "vote", "alerts"]; // back to front
  for (const key of ORDER) {
    if (!parts.has(key) || !L[key]) continue;
    const [rect, set] = L[key], p = new URLSearchParams(q.get("q_" + key) || "");
    for (const k of ["streamify", "token", "demo"]) p.delete(k);
    for (const [k, v] of Object.entries(set)) p.set(k, v);
    if (demo) p.set("demo", "1"); else if (sid) p.set("streamify", sid); else if (token) p.set("token", token);
    if (key === "crew") { p.set("crew", "1"); if (!p.get("channel") && q.get("channel")) p.set("channel", q.get("channel")); }
    if (["hype", "vote", "alerts"].includes(key) && !p.get("channel") && q.get("channel")) p.set("channel", q.get("channel"));
    if (key === "viz") p.set("text", "0");
    const f = document.createElement("iframe");
    f.src = PAGE[key] + "?" + p; f.title = key; f.setAttribute("allowtransparency", "true");
    Object.assign(f.style, { left: rect[0] + "%", top: rect[1] + "%", width: rect[2] + "%", height: rect[3] + "%" });
    document.body.append(f);
  }
})();
