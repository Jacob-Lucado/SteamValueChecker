// The big map. Drag it, zoom it, press anything on it: places, homes, people, trains, treasure. Press the ground to put a mark there.
import { WOB } from "./wobble.js";
import { KEEP } from "./keep.js";
import { BERTH, PAD } from "./planets.js";
import { $, icon, iconPath, store, sound } from "./kit.js";
import { I, SUBS } from "./land.js";
import { UNDER, UNDER_SUBS, allDigs } from "./under.js";
import * as G from "./gear.js";
import { PLACE_ICON, BUILT } from "./plan.js";
import { CANNONS } from "./far.js";
import { wayTo } from "./route.js";
const { hypot, min, max, PI, round } = Math;
const LAYERS = [["homes", "Homes", "home"], ["people", "People", "users"], ["travel", "Travel", "train"], ["spots", "Treasure", "close"], ["alphas", "Alphas", "paw"], ["rangers", "Rangers", "bolt"]];
/** How big each building looks from above. */
const FOOT = { gamehall: [40, 30], marketpier: [48, 34], townhall: [32, 17], barn: [12, 16], temple: [18, 18], warehouse: [16, 12], ship: [9, 32], lodge: [15, 11], tower_a: [12, 11], tower_b: [10, 10], tower_c: [14, 10], diner: [15, 7], arcade: [14, 10], house: [9, 8], house2: [8, 10], cafe: [10, 9], boutique: [10, 9], saloon: [12, 8], stage: [12, 9], tea: [10, 10], pier: [5, 40], boardwalk: [12, 8], lighthouse: [8, 8], forge: [9, 8], lab: [12, 10], ar_colosseum: [76, 76] };

export function makeMapView(X, { show, close, tabs }) {
  const { H, S, send } = X, on = new Set(store.get("map2", LAYERS.map(l => l[0]))), pics = new Map(), paths = new Map();
  let under = false, cx = 0, cz = 0, zm = 1, want = null, raf = 0, pick = null, find = "", cv = null, g = null, card = null, list = null, items = [], cur = null, seen = 0;
  const has = p => under ? S.caves.includes(p.id) : S.places.includes(p.id) || p.id === "plaza", dist = (x, z) => round(hypot(x - X.me.x, z - X.me.z)), path = n => paths.get(n) ?? paths.set(n, new Path2D(iconPath(n))).get(n);
  const face = k => { let i = pics.get(k); if (!i) { i = new Image(); i.src = `/town/shop/i_w_${k}.webp`; pics.set(k, i); } return i.complete && i.naturalWidth ? i : null; };
  const mark = (x, z, name = "Your mark") => { X.goal = [x, z]; X.play.mark("goal", { x, z, c: "#ff6fae", icon: "star", name }); X.way = wayTo(X.me.x, X.me.z, x, z); sound.play("ui_yes", 0.4); }, unmark = () => { X.goal = null; X.way = null; X.play.mark("goal", null); };
  const goTo = id => { send({ t: "warp", to: id }); close(); };

  // ----- everything there is to press, nearest the top last -----
  function gather() {
    const L = []; if (under) for (const u of UNDER) L.push({ t: "cave", id: u.id, x: u.x, z: u.z, name: u.name, sub: UNDER_SUBS[u.id], ok: has(u), ic: "crystal", r: 17 });
    else {
      if (on.has("homes")) for (const [i, h] of X.lots.entries()) if (h.owner || zm > 1.6) L.push({ t: "home", i, x: h.x, z: h.z, mine: h.owner && h.owner === H.you, name: h.owner ? h.owner === H.you ? "Your homestead" : `${h.name}'s homestead` : "Free land", free: !h.owner, r: h.owner === H.you ? 13 : 9 });
      if (!under) L.push({ t: "fun", keep: true, x: KEEP.door[0], z: KEEP.door[1], name: KEEP.name, sub: "A dungeon that's different every time. Go alone or bring people.", ic: "g_sword", r: 12, c: "#6a3fc0", k: "#ffffff" }, { t: "fun", x: WOB.x, z: WOB.z, name: WOB.name, sub: `An obstacle course in the sky. The layout changes in ${X.wobble?.left() ?? "a few days"}.`, ic: "flag", r: 13, c: "#b07cff", k: "#1a1030" }, { t: "fun", keep: true, x: BERTH.x, z: BERTH.z, name: "Your ship", sub: "Fly it yourself. 2,400 stars, thousands of planets, and most of them nobody's ever seen.", ic: "star", r: 15, c: "#6ad8ff", k: "#14124a" }, { t: "fun", keep: true, x: PAD.x, z: PAD.z, name: "The rocket", sub: "Next stop: another planet. There are eight round our own sun, counting the sun, and each one is good for something you can't do anywhere else.", ic: "up", r: 15, c: "#ff5a3a", k: "#ffffff" }); if (on.has("travel")) { for (const s of X.rail.stops) L.push({ t: "train", x: s.x, z: s.z, name: `${s.name} station`, sub: "The Loop stops here. Stand on the orange pad and hop on.", ic: "train", r: 9, c: "#1b2747", k: "#6fe8ff" }); for (const q of CANNONS) L.push({ t: "cannon", x: q.x, z: q.z, name: "Cannon", sub: q.hub ? "Fires you to any island" : "Fires you back to the plaza", ic: "up", r: 9, c: "#7a2f1f", k: "#ffcf5a" }); }
      const W = X.wild?.pins(); if (W) { if (on.has("spots")) for (const s of W.spots) L.push({ t: "spot", x: s.x, z: s.z, name: "Something's buried here", sub: "Bring a shovel, or a companion that digs.", ic: "close", r: 7, bare: ["#ffb347", "#e4ecf8", "#ffe14a"][s.tier] ?? "#ffb347" }); if (on.has("alphas")) for (const a of W.alphas) L.push({ t: "alpha", x: a.x, z: a.z, name: `Alpha, level ${a.lv}`, sub: a.up ? a.night ? "Only comes out after dark" : "Bring friends" : "Beaten. It'll be back.", face: a.k, lv: a.lv, up: a.up, r: 15 }); if (on.has("rangers")) for (const r of W.rangers) L.push({ t: "ranger", x: r.x, z: r.z, name: `${r.name}, ranger`, sub: r.won ? "You've beaten them" : "Wants to battle your companions", ic: r.won ? "check" : "bolt", r: 9, c: r.won ? "#3fae4a" : "#8a3bd8", k: "#fff" }); }
      if (X.treasure) L.push({ t: "x", x: X.treasure.x, z: X.treasure.z, name: "Buried treasure", sub: "Your map says to dig here", ic: "close", r: 13, bare: "#ff4a3a" });
      for (const p of I.places) L.push({ t: "place", id: p.id, x: p.x, z: p.z, name: p.name, sub: SUBS[p.id], ok: has(p), ic: PLACE_ICON[p.id] ?? "star", r: 17 });
      for (const [k, m] of X.play.marks) if (k !== "goal") L.push({ t: "mark", x: m.x, z: m.z, name: m.name ?? "Something's on", ic: m.icon ?? "star", r: 13, c: m.c ?? "#ffd23f", k: "#1a1030" });
    }
    if (on.has("people")) for (const [id, p] of X.people) if (id !== H.you && !p.bot) L.push({ t: "person", id, x: p.x, z: p.z, name: p.name, r: 7 });
    if (X.goal && !under) L.push({ t: "goal", x: X.goal[0], z: X.goal[1], name: "Your mark", ic: "star", r: 16, c: "#ff6fae", k: "#fff" });
    return L;
  }

  // ----- drawing -----
  const sx = x => (x - cx) * zm + cv.clientWidth / 2, sz = z => (z - cz) * zm + cv.clientHeight / 2, wx = x => (x - cv.clientWidth / 2) / zm + cx, wz = y => (y - cv.clientHeight / 2) / zm + cz;
  const least = () => max(0.18, min(cv.clientWidth, cv.clientHeight) / (I.half * 2) * 0.96);
  const hold = () => { zm = min(9, max(least(), zm)); const m = I.half; cx = max(-m, min(m, cx)); cz = max(-m, min(m, cz)); };
  function draw() {
    const w = cv.clientWidth, h = cv.clientHeight, d = min(2, devicePixelRatio || 1); if (cv.width !== round(w * d) || cv.height !== round(h * d)) { cv.width = round(w * d); cv.height = round(h * d); } g.setTransform(d, 0, 0, d, 0, 0);
    const odd = X.flipped?.(); g.fillStyle = odd ? "#3a1230" : "#1e76c8"; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2); g.scale(zm, zm); g.translate(-cx, -cz); g.lineCap = g.lineJoin = "round";
    if (odd) g.filter = "invert(1) hue-rotate(150deg) saturate(.8)"; g.imageSmoothingQuality = "high"; g.drawImage(X.map, -I.half, -I.half); g.filter = "none"; const line = p => { g.beginPath(); p.forEach(([x, z], i) => g[i ? "lineTo" : "moveTo"](x, z)); };
    if (under) { g.fillStyle = "rgba(12,10,22,.82)"; g.fillRect(-I.half, -I.half, I.half * 2, I.half * 2); for (const [r, pts] of X.TUNNELS) { line(pts.map(p => [p[0], p[2]])); g.strokeStyle = "#5b5378"; g.lineWidth = r * 2.4; g.stroke(); } for (const u of UNDER) { g.beginPath(); g.ellipse(u.x, u.z, u.rx, u.rz, 0, 0, 7); g.fillStyle = has(u) ? "#8f7fd0" : "#4a4366"; g.fill(); } g.fillStyle = "#c9b8ff"; for (const q of allDigs()) g.fillRect(q[0] - 1, q[2] - 1, 2.5, 2.5); }
    else {
      if (zm > 1.3) { for (const r of I.roads) { line(r.p); if (r.k === "road") { g.strokeStyle = "#fff"; g.lineWidth = 8; g.stroke(); g.strokeStyle = "#4b4f5e"; g.lineWidth = 7; g.stroke(); g.strokeStyle = "#ffd34a"; g.lineWidth = 0.5; g.setLineDash([3.5, 3.5]); g.stroke(); g.setLineDash([]); } else { g.strokeStyle = "#a8794a"; g.lineWidth = 3; g.stroke(); } }
        for (const [m, x, z, q = 0] of BUILT) { const s = FOOT[m]; if (!s) continue; const [a, b] = q % 2 ? [s[1], s[0]] : s; g.fillStyle = "rgba(20,10,40,.3)"; g.fillRect(x - a / 2 + 1, z - b / 2 + 1, a, b); g.fillStyle = m === "pier" || m === "boardwalk" ? "#c79a68" : m.startsWith("tower") ? "#3d4a7a" : "#a8553f"; if (m === "ar_colosseum") { g.beginPath(); g.arc(x, z, 38, 0, 7); g.arc(x, z, 17, 0, 7, true); g.fillStyle = "#c9a878"; g.fill(); } else { g.fillRect(x - a / 2, z - b / 2, a, b); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 0.5; g.strokeRect(x - a / 2, z - b / 2, a, b); } } }
      for (const [, x, z, r] of G.BRAWL) { g.beginPath(); g.arc(x, z, r, 0, 7); g.fillStyle = "rgba(255,60,60,.12)"; g.fill(); g.strokeStyle = "rgba(255,72,72,.9)"; g.lineWidth = 2 / zm; g.setLineDash([8 / zm, 6 / zm]); g.stroke(); g.setLineDash([]); }
      if (on.has("travel")) { line(X.rail.path.filter((q, i) => i % 5 === 0).map(q => [q.x, q.z])); g.closePath(); g.strokeStyle = "#1b2747"; g.lineWidth = 5 / zm; g.stroke(); g.strokeStyle = "#22dcff"; g.lineWidth = 2.4 / zm; g.stroke(); for (const L of X.rail.trains) { const p = L[1].o.position; g.beginPath(); g.arc(p.x, p.z, 5 / zm, 0, 7); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#1b2747"; g.lineWidth = 2 / zm; g.stroke(); } }
      if (zm > 1.6 && on.has("homes")) for (const o of X.lots) { g.strokeStyle = o.owner === H.you ? "#ffd21f" : o.owner ? "#cfe4ff" : "rgba(140,255,150,.8)"; g.lineWidth = 0.8; g.strokeRect(o.x - 10, o.z - 10, 20, 20); }
      if (X.way && X.goal) { line(X.way.p); g.strokeStyle = "#fff"; g.lineWidth = 7 / zm; g.stroke(); g.strokeStyle = "#ff3f92"; g.lineWidth = 4 / zm; g.stroke(); }
    }
    if (!under) { g.save(); g.translate(-I.half, -I.half); X.play.map(g); g.restore(); } g.restore();
    // pins keep their size however far in you are
    items = gather(); const boxes = [], small = zm < 0.6 ? 0.78 : 1, order = { home: 0, train: 1, cannon: 1, spot: 1, ranger: 2, alpha: 3, x: 4, place: 5, cave: 5, mark: 6, person: 7, goal: 8 }; items.sort((a, b) => order[a.t] - order[b.t]);
    for (const o of items) { const x = sx(o.x), y = sz(o.z); if (x < -40 || y < -40 || x > w + 40 || y > h + 40) continue; const hot = cur === key(o), r = o.r * small * (hot ? 1.2 : 1); o.sx = x; o.sy = y;
      if (o.t === "person") { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = "#6fe8ff"; g.fill(); g.lineWidth = 2.5; g.strokeStyle = "#06122e"; g.stroke(); if (zm > 1.1 || hot) label(o.name, x, y + r + 4, boxes, 13, true); continue; }
      if (o.bare) { glyph(o.ic, x, y, r * 2, o.bare, "#2a1258"); continue; }
      if (o.t === "home") { if (o.free) { glyph("home", x, y, r * 1.6, "#a8ffb0", "#1c4a24"); continue; } glyph("home", x, y, r * 2, o.mine ? "#ffd21f" : "#cfe4ff", "#06122e"); if (zm > 2.2 || hot) label(o.name, x, y + r + 3, boxes, 13, true); continue; }
      const back = o.t === "alpha" ? "#fff" : o.c ?? (o.ok ? hot ? "#ffd21f" : "#fff" : "#54658c"), ink = o.k ?? (o.ok ? "#17336f" : "#b9c9e8"); g.globalAlpha = o.t === "alpha" && !o.up ? 0.55 : 1; g.beginPath(); g.arc(x, y + 2, r, 0, 7); g.fillStyle = "rgba(10,5,30,.4)"; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = back; g.fill(); if (o.c || o.t === "alpha") { g.lineWidth = 2.5; g.strokeStyle = o.t === "alpha" ? "#ff4a3a" : "#fff"; g.stroke(); }
      if (o.t === "alpha") { const i = face(o.face); if (i) g.drawImage(i, x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7); g.font = "900 11px Inter,sans-serif"; g.textAlign = "center"; g.fillStyle = "#ff4a3a"; g.beginPath(); g.arc(x + r * 0.8, y + r * 0.7, 8, 0, 7); g.fill(); g.fillStyle = "#fff"; g.fillText(String(o.lv), x + r * 0.8, y + r * 0.7 + 4); } else glyph(o.ic, x, y, r * 1.2, ink); g.globalAlpha = 1;
      if (o.t === "place" || o.t === "cave") label(o.ok ? o.name : "???", x, y + r + 4, boxes, hot ? 19 : zm < 0.6 ? 13 : 16, hot); else if (hot) label(o.name, x, y + r + 4, boxes, 15, true); }
    if (pick?.t === "ground") glyph("star", sx(pick.x), sz(pick.z), 24, "#fff", "#ff3f92");
    // you
    g.save(); g.translate(sx(X.me.x), sz(X.me.z)); g.rotate(-X.me.yaw); g.beginPath(); g.arc(0, 0, 17 + Math.sin(performance.now() / 300) * 3, 0, 7); g.fillStyle = "rgba(255,210,31,.35)"; g.fill(); g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.lineWidth = 4; g.strokeStyle = "#2a1258"; g.stroke(); g.fillStyle = "#ffd21f"; g.fill(); g.restore();
    { const m = [50, 100, 200, 400].find(m => m * zm > 60) ?? 400; g.fillStyle = "#fff"; g.strokeStyle = "rgba(10,5,30,.6)"; g.lineWidth = 4; g.font = "800 13px Inter,sans-serif"; g.textAlign = "right"; g.strokeText(`${m} m`, w - 14, h - 20); g.fillText(`${m} m`, w - 14, h - 20); g.fillRect(w - 14 - m * zm, h - 14, m * zm, 4); }
  }
  const key = o => o ? `${o.t}:${o.id ?? o.i ?? `${o.x | 0},${o.z | 0}`}` : null;
  function glyph(n, x, y, s, c, edge = null) { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 24, s / 24); const p = path(n); if (edge) { g.lineWidth = 96 / s; g.lineJoin = "round"; g.strokeStyle = edge; g.stroke(p); } g.fillStyle = c; g.fill(p, "evenodd"); g.restore(); }
  function label(t, x, y, boxes, s, force) { g.font = `400 ${s}px Lilita One, Inter, sans-serif`; const w = g.measureText(t).width, b = [x - w / 2 - 3, y - 1, x + w / 2 + 3, y + s + 2]; if (!force && boxes.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) return; boxes.push(b); g.textAlign = "center"; g.textBaseline = "top"; g.lineWidth = 4; g.lineJoin = "round"; g.strokeStyle = "rgba(18,6,48,.85)"; g.strokeText(t, x, y); g.fillStyle = "#fff"; g.fillText(t, x, y); g.textBaseline = "alphabetic"; }

  // ----- the card for whatever you pressed -----
  const btn = (n, ic, fn, cls = "btn small") => $("button", { type: "button", class: cls, onclick: fn }, icon(ic, 16), n);
  function tell(o) {
    pick = o; cur = key(o); if (!o) { card.hidden = true; return; } sound.play("select_2", 0.3); const d = dist(o.x, o.z), near = [...X.people.values()].filter(p => p.id !== H.you && !p.bot && hypot(p.x - o.x, p.z - o.z) < 70).length, acts = [], known = o.ok !== false;
    if ((o.t === "place" || o.t === "cave") && known) acts.push(btn("Travel here", "up", () => goTo(o.id))); if (o.t === "fun") acts.push(btn(o.keep ? "Go down" : "Go up", o.keep ? "g_sword" : "up", () => { (o.keep ? X.keep : X.wobble).join(); close(); })); if (o.t === "home" && o.mine) acts.push(btn("Go home", "home", () => goTo("home"))); if (o.t === "person") { acts.push(btn("Profile", "card", () => { close(); X.profile?.open(o.id); })); }
    if (o.t === "goal") acts.push(btn("Take it off", "close", () => { unmark(); tell(null); }, "btn small alt")); else acts.push(btn(X.goal && hypot(X.goal[0] - o.x, X.goal[1] - o.z) < 1 ? "Marked" : "Show me the way", "star", () => { mark(o.x, o.z, o.t === "ground" ? "Your mark" : known ? o.name : "Somewhere new"); tell(o); }, acts.length ? "btn small alt" : "btn small"));
    const way = X.goal && hypot(X.goal[0] - o.x, X.goal[1] - o.z) < 1 && X.way ? `, ${round(X.way.len)} m by road` : "";
    card.hidden = false; card.replaceChildren($("button", { class: "x", type: "button", "aria-label": "Close", onclick: () => tell(null) }, icon("close", 14)), $("b", { text: o.t === "ground" ? "Right here" : known ? o.name : "You haven't been here yet" }), $("p", { text: o.t === "ground" ? "Put a mark here and your compass will point at it." : !known ? "Get there on foot once, then you can travel back any time." : o.free ? "Nobody lives here. Walk up to the green sign to claim it." : o.sub ?? (o.t === "home" ? "Drop by and say hi." : o.t === "person" ? "On the island now." : "") }), $("small", { text: `${d} m away${way}${near && o.t !== "person" ? `. ${near} ${near === 1 ? "person's" : "people"} there` : ""}` }), $("div", { class: "acts" }, acts));
  }
  const fly = (x, z, k = max(zm, 1.4)) => { want = { x, z, k }; };

  // ----- hands -----
  function hands() {
    const P = new Map(); let moved = 0, gap = 0; const at = e => { const b = cv.getBoundingClientRect(), k = b.width / cv.clientWidth; return [(e.clientX - b.left) / k, (e.clientY - b.top) / k]; }, near = (x, y) => { let b = null, bd = 1e9; for (const o of items) if (o.sx !== undefined) { const d = hypot(o.sx - x, o.sy - y) - o.r * 0.5; if (d < 15 && d <= bd) { b = o; bd = d; } } return b; };
    const zoom = (k, x, y) => { want = null; const a = wx(x), b = wz(y); zm = min(9, max(least(), zm * k)); cx += a - wx(x); cz += b - wz(y); hold(); };
    cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e)); if (P.size === 1) moved = 0; gap = 0; };
    cv.onpointermove = e => { const p = at(e), was = P.get(e.pointerId); if (!was) { const o = near(...p); cv.style.cursor = o ? "pointer" : "grab"; if (!pick) cur = key(o); return; } if (P.size === 1) { const dx = p[0] - was[0], dy = p[1] - was[1]; moved += hypot(dx, dy); if (moved > 5) { want = null; cx -= dx / zm; cz -= dy / zm; hold(); cv.style.cursor = "grabbing"; } } P.set(e.pointerId, p); if (P.size === 2) { const [a, b] = [...P.values()], d = hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = d; moved = 99; } };
    cv.onpointerup = cv.onpointercancel = e => { const p = P.get(e.pointerId); P.delete(e.pointerId); gap = 0; if (!p || P.size || moved > 5 || e.type === "pointercancel") return; const o = near(...p), x = wx(p[0]), z = wz(p[1]); if (e.button === 2) { mark(x, z); tell({ t: "goal", x, z, name: "Your mark" }); } else if (o) tell(o); else if (!under) tell(pick ? null : { t: "ground", x, z }); else tell(null); };
    cv.oncontextmenu = e => e.preventDefault(); cv.onwheel = e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), ...at(e)); };
    cv.onkeydown = e => { const s = 60 / zm, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (m) { cx += m[0]; cz += m[1]; hold(); } else if (e.key === "+" || e.key === "=") zoom(1.3, cv.clientWidth / 2, cv.clientHeight / 2); else if (e.key === "-") zoom(1 / 1.3, cv.clientWidth / 2, cv.clientHeight / 2); else return; e.preventDefault(); e.stopPropagation(); };
    return zoom;
  }
  function rows() { const w = find.trim().toLowerCase(), L = (under ? UNDER : I.places).map(p => ({ t: under ? "cave" : "place", id: p.id, x: p.x, z: p.z, name: p.name, sub: (under ? UNDER_SUBS : SUBS)[p.id], ok: has(p), ic: under ? "crystal" : PLACE_ICON[p.id] ?? "star", r: 17 })), people = w ? [...X.people.values()].filter(p => p.id !== H.you && !p.bot).map(p => ({ t: "person", id: p.id, x: p.x, z: p.z, name: p.name, sub: "On the island now", ic: "users", ok: true, r: 7 })) : [];
    const S_ = [...L, ...people].filter(o => !w || o.ok && `${o.name} ${o.sub ?? ""}`.toLowerCase().includes(w)).sort((a, b) => b.ok - a.ok || dist(a.x, a.z) - dist(b.x, b.z)); list.replaceChildren(...S_.map(o => $("li", {}, $("button", { type: "button", class: o.ok ? "" : "no", onclick: () => { fly(o.x, o.z); tell(o); } }, $("i", {}, icon(o.ic, 17)), $("span", {}, $("b", { text: o.ok ? o.name : "Not found yet" }), $("small", { text: `${dist(o.x, o.z)} m${o.ok && o.sub ? `. ${o.sub}` : ""}` }))))), ...(S_.length ? [] : [$("li", { class: "hint", text: "Nothing by that name." })])); }

  function open(down = under) {
    const fresh = down !== under || !cv?.isConnected; under = down; pick = null; cur = null; cv = $("canvas", { tabindex: "0", "aria-label": "Map. Drag to move, scroll to zoom, arrow keys work too." }); g = cv.getContext("2d"); card = $("div", { class: "mvc", hidden: true }); list = $("ul", { class: "mvl" });
    const zoom = hands(), mid = k => () => zoom(k, cv.clientWidth / 2, cv.clientHeight / 2), side = $("aside", {}, $("label", { class: "pkf" }, icon("find", 17), $("input", { type: "text", value: find, placeholder: under ? "Find a cavern" : "Find a place or a person", "aria-label": "Search the map", oninput: e => { find = e.target.value; rows(); }, onkeydown: e => e.stopPropagation() })), under ? null : $("div", { class: "mapsw", role: "group", "aria-label": "Show on the map" }, LAYERS.map(([k, n, ic]) => $("button", { type: "button", class: on.has(k) ? "on" : "", "aria-pressed": String(on.has(k)), onclick: e => { if (!on.delete(k)) on.add(k); store.set("map2", [...on]); e.currentTarget.classList.toggle("on", on.has(k)); e.currentTarget.setAttribute("aria-pressed", String(on.has(k))); } }, icon(ic, 15), n))), list, $("div", { class: "mvb" }, $("button", { type: "button", class: "btn small", onclick: () => goTo("sky") }, icon("up", 16), "Drop from the sky"), S.myPlot !== null ? $("button", { type: "button", class: "btn small alt", onclick: () => goTo("home") }, icon("home", 16), "Home") : null));
    show("map", under ? "Under the island" : X.flipped?.() ? "Nwotemoh" : "The island", $("div", { class: "mv" }, $("div", { class: "mvm" }, cv, $("div", { class: "mvz" }, $("button", { type: "button", "aria-label": "Zoom in", onclick: mid(1.5) }, icon("plus", 20)), $("button", { type: "button", "aria-label": "Zoom out", onclick: mid(1 / 1.5) }, icon("minus", 20)), $("button", { type: "button", "aria-label": "Show me where I am", onclick: () => fly(X.me.x, X.me.z, max(zm, 2)) }, icon("find", 20)), $("button", { type: "button", "aria-label": "Show the whole island", onclick: () => fly(0, 0, least()) }, icon("full", 20))), card), side), { wide: true, tools: tabs([["up", "Up top", "sun"], ["down", "Below", "crystal"]], under ? "down" : "up", v => open(v === "down")) });
    if (fresh && !seen) { zm = least() * 1.9; cx = X.me.x; cz = X.me.z; seen = 1; } hold(); rows(); cv.focus({ preventScroll: true }); cancelAnimationFrame(raf);
    const mine = cv, loop = () => { if (cv !== mine || !mine.isConnected) return; if (want) { const k = 0.16; zm += (want.k - zm) * k; cx += (want.x - cx) * k; cz += (want.z - cz) * k; if (Math.abs(want.k - zm) < 0.01 && hypot(want.x - cx, want.z - cz) < 0.5) want = null; } hold(); draw(); raf = requestAnimationFrame(loop); }; loop();
  }
  return { open, mark, unmark };
}
void PI;
