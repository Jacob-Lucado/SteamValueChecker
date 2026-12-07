// Creator Studio: design server icons, banners, emojis, stickers, stream screens and thumbnails, then put them to work in one click.
// app.js hands over its helpers (ctx) and calls StudioUI.view(ctx). The drawing engine (Fabric.js) and fonts load on first open.
(function (root) {
  "use strict";

  // ---------- sizes ----------
  // zones: dashed areas drawn over the canvas (never saved in the picture). cover = something sits on top there.
  const PRESETS = [
    { group: "Discord", items: [
      { id: "dc-icon", name: "Server icon", w: 512, h: 512, use: "icon", pv: "icon", zones: [{ circle: true, label: "Shown as a circle" }] },
      { id: "dc-banner", name: "Server banner", w: 960, h: 540, use: "banner", pv: "banner", zones: [{ x: 0, y: 0, w: 960, h: 64, cover: true, label: "Server name sits here" }] },
      { id: "dc-splash", name: "Invite background", w: 1920, h: 1080, use: "splash", pv: "post" },
      { id: "dc-emoji", name: "Emoji", w: 128, h: 128, use: "emoji", pv: "emoji", clear: true },
      { id: "dc-sticker", name: "Sticker", w: 320, h: 320, use: "sticker", pv: "sticker", clear: true },
      { id: "dc-post", name: "Post image", w: 1200, h: 675, use: "post", pv: "post" },
      { id: "dc-event", name: "Event cover", w: 800, h: 320, use: "post", pv: "post" },
      { id: "dc-profile", name: "Profile banner", w: 680, h: 240, pv: "profile", zones: [{ x: 22, y: 152, w: 184, h: 88, cover: true, label: "Your picture" }] }
    ] },
    { group: "Twitch", items: [
      { id: "tw-offline", name: "Offline / starting soon", w: 1920, h: 1080, pv: "post" },
      { id: "tw-panel", name: "Panel", w: 320, h: 160, pv: "panel" },
      { id: "tw-banner", name: "Profile banner", w: 1200, h: 480, pv: "post" },
      { id: "tw-emote", name: "Emote", w: 112, h: 112, pv: "emoji", clear: true }
    ] },
    { group: "YouTube", items: [
      { id: "yt-thumb", name: "Thumbnail", w: 1280, h: 720, pv: "yt", zones: [{ x: 1120, y: 652, w: 146, h: 56, cover: true, label: "Video length" }] },
      { id: "yt-banner", name: "Channel banner", w: 2560, h: 1440, pv: "ytbanner", zones: [{ x: 507, y: 508, w: 1546, h: 423, label: "Shows on every device" }, { x: 0, y: 508, w: 2560, h: 423, label: "Computers" }] }
    ] },
    { group: "X and more", items: [
      { id: "x-post", name: "X post", w: 1600, h: 900, use: "post", pv: "post" },
      { id: "x-header", name: "X header", w: 1500, h: 500, pv: "post", zones: [{ x: 40, y: 360, w: 220, h: 140, cover: true, label: "Profile picture" }] },
      { id: "poster", name: "Poster (4:5)", w: 1080, h: 1350, use: "post", pv: "post" },
      { id: "square", name: "Square", w: 1080, h: 1080, use: "post", pv: "post" },
      { id: "story", name: "Story (9:16)", w: 1080, h: 1920, pv: "post" },
      { id: "strip", name: "Header strip", w: 1200, h: 300, use: "post", pv: "post" },
      { id: "site-bg", name: "Profile page background", w: 1920, h: 1080, pv: "post" }
    ] }
  ];
  const PRESET = Object.fromEntries(PRESETS.flatMap(g => g.items.map(p => [p.id, { ...p, group: g.group }])));

  const FONTS = [["Inter", [400, 700, 800, 900]], ["Montserrat", [400, 700, 800, 900]], ["Bebas Neue", [400]], ["Anton", [400]], ["Oswald", [400, 700]],
    ["Bangers", [400]], ["Permanent Marker", [400]], ["Orbitron", [400, 700, 900]], ["Russo One", [400]], ["Lilita One", [400]], ["Rubik Mono One", [400]],
    ["Press Start 2P", [400]], ["Arial", [400, 700]], ["Georgia", [400, 700]], ["Impact", [400]], ["Courier New", [400, 700]]];
  const SWATCHES = ["#ffffff", "#000000", "#0f1724", "#1b2838", "#4da3ff", "#7c6cff", "#5865f2", "#9146ff", "#ff0033", "#ff6b6b", "#ff8a00", "#ffd60a",
    "#3ddc97", "#00d1b2", "#eb459e", "#f47fff", "#8396ad", "#cdd9e8"];
  const GRADIENTS = [["#4da3ff", "#7c6cff"], ["#ff512f", "#dd2476"], ["#11998e", "#38ef7d"], ["#fc466b", "#3f5efb"], ["#f7971e", "#ffd200"], ["#0f2027", "#2c5364"],
    ["#8e2de2", "#4a00e0"], ["#000000", "#434343"], ["#9146ff", "#5c16c5"], ["#5865f2", "#eb459e"], ["#ff0033", "#7a0019"], ["#00c6ff", "#0072ff"]];
  const EMOJI = "🎮 🕹️ 👾 🏆 🥇 🔥 💯 ⭐ 🌟 ✨ ⚡ 💥 🎉 🎁 💰 💸 🤑 🛒 🏷️ 📢 🔔 ❤️ 💜 💙 💚 🖤 👑 💎 🚀 🎯 ⚔️ 🛡️ 🗡️ 🏹 🧙 🐉 👻 💀 🤖 👽 😂 😎 😤 🥶 🥵 😱 🤯 🫡 👀 👍 👎 🙌 🤝 ✅ ❌ ⚠️ 🔴 🟢 🔵 ⏰ 📅 🎵 🎧 📺 🎥 📸 🌙 ☀️ 🌈 🍕 🥤 ☕".split(" ");
  const BADGES = [["FREE", "#3ddc97", "#06121f"], ["-75%", "#ff3b5c", "#fff"], ["ON SALE", "#ff8a00", "#fff"], ["NEW", "#4da3ff", "#06121f"], ["LIVE", "#ff0033", "#fff"],
    ["LOWEST EVER", "#7c6cff", "#fff"], ["GIVEAWAY", "#eb459e", "#fff"], ["LIMITED TIME", "#ffd60a", "#111"], ["OUT NOW", "#ffffff", "#111"], ["TONIGHT", "#9146ff", "#fff"]];
  const BLENDS = [["source-over", "Normal"], ["multiply", "Multiply"], ["screen", "Screen"], ["overlay", "Overlay"], ["darken", "Darken"], ["lighten", "Lighten"],
    ["color-dodge", "Color dodge"], ["color-burn", "Color burn"], ["hard-light", "Hard light"], ["soft-light", "Soft light"], ["difference", "Difference"], ["hue", "Hue"], ["color", "Color"], ["luminosity", "Luminosity"]];
  const CUSTOM = ["svcRole", "svcName", "svcLocked", "svcFrame", "svcMask", "svcQR", "svcCurve", "svcFx", "svcGif", "svcAnim", "svcIcon"];
  const BRAND = "svc_studio_colors";
  // Your colors live in your brand kit: on your account when you're signed in (so they follow you), in this browser otherwise.
  const brandColors = () => { if (S.brand) return (S.brand.colors || []).slice(0, 16); try { return JSON.parse(localStorage.getItem(BRAND) || "[]").filter(c => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 16); } catch { return []; } };
  const saveBrand = list => { const uniq = [...new Set(list.map(c => String(c).toLowerCase()))].slice(0, 16); if (S.brand) { S.brand.colors = uniq; brandSaveSoon(); return; } try { localStorage.setItem(BRAND, JSON.stringify(uniq)); } catch { /* fine */ } };
  function brandSaveSoon() { clearTimeout(S.brandT); S.brandT = setTimeout(() => { if (S.signedIn && S.brand) S.api("/api/studio/brand", { brand: S.brand }).catch(e => S.toast(e.message, "error")); }, 900); }
  const DRAFT = "svc_studio_draft";
  const art = u => (u ? "/api/studio/art?u=" + encodeURIComponent(u) : null);

  let F = null; // the drawing engine, once loaded
  const S = {}; // the open studio

  // ---------- loading ----------
  const loadOnce = new Map();
  function addScript(src) {
    if (!loadOnce.has(src)) loadOnce.set(src, new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => { loadOnce.delete(src); rej(new Error("The editor didn't load. Check your connection and try again.")); }; document.head.append(s); }));
    return loadOnce.get(src);
  }
  function addCss(href) {
    if (document.querySelector(`link[href="${href}"]`)) return;
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.append(l);
  }
  async function fontReady(family, weight = 400) {
    if (!document.fonts || /^(Arial|Georgia|Impact|Courier New)$/.test(family)) return;
    try { await document.fonts.load(`${weight} 40px "${family}"`); } catch { /* falls back to a system font */ }
  }
  async function fontsFor(objs) {
    const want = new Set();
    const walk = list => list.forEach(o => { if (o.fontFamily) want.add(`${o.fontWeight || 400}|${o.fontFamily}`); if (o._objects) walk(o._objects); });
    walk(objs);
    await Promise.all([...want].map(k => { const [w, f] = k.split("|"); return fontReady(f, w); }));
    [...want].forEach(k => { try { F.cache.clearFontCache(k.split("|")[1]); } catch { /* fine */ } });
    const fix = list => list.forEach(o => { if (o.initDimensions) { o.initDimensions(); o.setCoords(); } if (o._objects) fix(o._objects); });
    fix(objs);
  }

  // ---------- small helpers ----------
  let H = null; // ctx.h
  const el = (...a) => H(...a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const money = (n, cur) => { if (n === null || n === undefined) return ""; try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur || "USD" }).format(n); } catch { return "$" + Number(n).toFixed(2); } };
  const dateOf = t => { try { return new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" }); } catch { return ""; } };
  const isText = o => o && (o.type === "textbox" || o.type === "i-text" || o.type === "text");
  const isImg = o => o && o.type === "image";
  const editing = () => { const a = S.canvas?.getActiveObject(); return Boolean(a && a.isEditing); };
  function gradient(spec) {
    if (!spec || typeof spec === "string") return spec;
    const a = ((spec.angle ?? 135) - 90) * Math.PI / 180, c = Math.cos(a) / 2, s = Math.sin(a) / 2;
    return new F.Gradient({ type: spec.radial ? "radial" : "linear", gradientUnits: "percentage",
      coords: spec.radial ? { x1: .5, y1: .5, r1: 0, x2: .5, y2: .5, r2: .75 } : { x1: .5 - c, y1: .5 - s, x2: .5 + c, y2: .5 + s },
      colorStops: spec.stops.map(([offset, color]) => ({ offset, color })) });
  }
  const gradInfo = f => (f && typeof f === "object" && f.colorStops ? { a: f.colorStops[0]?.color, b: f.colorStops[f.colorStops.length - 1]?.color, angle: Math.round((Math.atan2(f.coords.y2 - f.coords.y1, f.coords.x2 - f.coords.x1) * 180 / Math.PI + 90 + 360) % 360), radial: f.type === "radial" } : null);
  const hexOf = c => {
    if (!c || typeof c !== "string") return "#ffffff";
    if (/^#[0-9a-f]{6}$/i.test(c)) return c;
    if (/^#[0-9a-f]{3}$/i.test(c)) return "#" + c.slice(1).split("").map(x => x + x).join("");
    const m = c.match(/\d+(\.\d+)?/g); if (!m) return "#ffffff";
    return "#" + m.slice(0, 3).map(n => clamp(Math.round(+n), 0, 255).toString(16).padStart(2, "0")).join("");
  };
  const starPoints = (n, R, r) => Array.from({ length: n * 2 }, (_, i) => { const rad = i % 2 ? r : R, a = Math.PI * i / n - Math.PI / 2; return { x: Math.cos(a) * rad, y: Math.sin(a) * rad }; });
  const polyPoints = (n, R) => Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n - Math.PI / 2; return { x: Math.cos(a) * R, y: Math.sin(a) * R }; });

  /** A few colors pulled from a picture: a bright accent, a second accent and a deep shade for backgrounds. */
  function paletteOf(imgEl) {
    try {
      const c = document.createElement("canvas"); c.width = c.height = 48;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(imgEl, 0, 0, 48, 48);
      const d = x.getImageData(0, 0, 48, 48).data, buckets = new Map();
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 200) continue;
        const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4);
        const b = buckets.get(k) ?? { n: 0, r: 0, g: 0, b: 0 }; b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; buckets.set(k, b);
      }
      const cols = [...buckets.values()].map(b => { const r = b.r / b.n, g = b.g / b.n, bl = b.b / b.n, mx = Math.max(r, g, bl), mn = Math.min(r, g, bl); return { n: b.n, r, g, b: bl, sat: mx ? (mx - mn) / mx : 0, lum: (0.299 * r + 0.587 * g + 0.114 * bl) / 255 }; });
      const hex = o => "#" + [o.r, o.g, o.b].map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
      const bright = cols.filter(o => o.lum > .3 && o.lum < .92).sort((a, b) => b.n * (b.sat + .15) ** 2 - a.n * (a.sat + .15) ** 2);
      const dark = cols.filter(o => o.lum < .3).sort((a, b) => b.n - a.n)[0];
      const a1 = bright[0], a2 = bright.find(o => Math.abs(o.r - a1.r) + Math.abs(o.g - a1.g) + Math.abs(o.b - a1.b) > 120);
      if (!a1) return null;
      return { accent: hex(a1), accent2: a2 ? hex(a2) : "#ffffff", dark: dark ? hex({ r: dark.r * .6, g: dark.g * .6, b: dark.b * .6 }) : "#0b0f19" };
    } catch { return null; }
  }

  // ---------- templates ----------
  // Each returns a background and a list of parts. Parts with a role (title, price, art...) refill when you swap the game.
  const SAMPLE = { name: "Your Game Here", art: {}, price: { currency: "USD", now: 14.99, regular: 59.99, cut: 75, low: 12.99 }, genres: ["Action", "Co-op"], release: "Out now", dev: "" };
  const wide = g => [g.art.hero, g.art.background, g.art.shots?.[0], g.art.capsule, g.art.header].filter(Boolean);
  const T = [
    { id: "deal", name: "Deal alert", preset: "dc-post", tags: "Game", build: ({ w, h, g, c }) => ({ bg: c.dark, parts: [
      { t: "img", srcs: wide(g), x: 0, y: 0, w, h, role: "art", opacity: .95 },
      { t: "rect", x: 0, y: 0, w, h, fill: { angle: 90, stops: [[0, c.dark + "f2"], [.55, c.dark + "c0"], [1, c.dark + "10"]] }, name: "Shade" },
      { t: "logo", src: g.art.logo, x: 60, y: 70, w: 560, h: 170, align: "left" },
      { t: "text", text: g.name, x: 60, y: 90, w: 600, size: 64, font: "Montserrat", weight: 900, color: "#fff", role: "title", lh: 1 },
      { t: "text", text: g.price?.cut ? "ON SALE" : "AVAILABLE NOW", x: 60, y: 290, w: 400, size: 28, font: "Montserrat", weight: 800, color: c.accent, spacing: 300, role: "label" },
      { t: "text", text: money(g.price?.now ?? 0, g.price?.currency), x: 60, y: 330, w: 520, size: 120, font: "Bebas Neue", color: "#fff", role: "price" },
      { t: "text", text: g.price?.regular && g.price?.cut ? "was " + money(g.price.regular, g.price.currency) : "", x: 64, y: 478, w: 520, size: 34, font: "Inter", weight: 700, color: "#ffffffaa", role: "regular", strike: true },
      { t: "text", text: g.price?.low ? "Lowest ever: " + money(g.price.low, g.price.currency) : "", x: 64, y: 532, w: 560, size: 30, font: "Inter", weight: 700, color: c.accent2, role: "low" },
      { t: "star", cx: w - 190, cy: 180, R: 140, r: 118, n: 18, fill: c.accent, name: "Burst", shadow: { color: "#0008", blur: 30, y: 10 } },
      { t: "text", text: g.price?.cut ? "-" + g.price.cut + "%" : "DEAL", x: w - 330, y: 135, w: 280, size: 88, font: "Bebas Neue", color: "#fff", align: "center", role: "cut", shadow: { color: "#0006", blur: 8, y: 3 } }
    ] }) },
    { id: "free", name: "Free game", preset: "dc-post", tags: "Game", build: ({ w, h, g, c, free }) => ({ bg: "#06121f", parts: [
      { t: "img", srcs: wide(g), x: 0, y: 0, w, h, role: "art" },
      { t: "rect", x: 0, y: h * .42, w, h: h * .58, fill: { angle: 180, stops: [[0, "#06121f00"], [.5, "#06121fdd"], [1, "#06121f"]] }, name: "Shade" },
      { t: "rect", x: 56, y: 54, w: 210, h: 74, fill: "#3ddc97", rx: 18, name: "Pill" },
      { t: "text", text: "FREE", x: 56, y: 60, w: 210, size: 62, font: "Bebas Neue", color: "#06121f", align: "center", role: "label" },
      { t: "text", text: g.name, x: 56, y: h - 250, w: w - 112, size: 76, font: "Montserrat", weight: 900, color: "#fff", role: "title", lh: 1, shadow: { color: "#000a", blur: 18, y: 4 } },
      { t: "text", text: free ? `Claim it on ${free.shop}${free.expiry ? " until " + dateOf(free.expiry) : ""}` : "Claim it free for a limited time", x: 56, y: h - 105, w: w - 112, size: 34, font: "Inter", weight: 700, color: "#3ddc97", role: "store" }
    ] }) },
    { id: "gamenight", name: "Game night", preset: "poster", tags: "Game", build: ({ w, h, g, c, server }) => ({ bg: c.dark, parts: [
      { t: "img", srcs: [g.art.portrait, ...wide(g)].filter(Boolean), x: 0, y: 0, w, h: h * .62, role: "art" },
      { t: "rect", x: 0, y: h * .3, w, h: h * .33, fill: { angle: 180, stops: [[0, c.dark + "00"], [1, c.dark]] }, name: "Shade" },
      { t: "text", text: "GAME NIGHT", x: 40, y: h * .58, w: w - 80, size: 170, font: "Bebas Neue", color: "#fff", align: "center", role: "label", shadow: { color: c.accent, blur: 40 } },
      { t: "text", text: g.name, x: 60, y: h * .73, w: w - 120, size: 54, font: "Montserrat", weight: 800, color: c.accent, align: "center", role: "title" },
      { t: "rect", x: w / 2 - 300, y: h * .82, w: 600, h: 86, fill: "#ffffff14", rx: 43, stroke: "#ffffff40", sw: 2, name: "Date pill" },
      { t: "text", text: "FRIDAY · 8 PM ET", x: w / 2 - 300, y: h * .82 + 18, w: 600, size: 44, font: "Oswald", weight: 700, color: "#fff", align: "center", role: "date", spacing: 80 },
      { t: "text", text: server || "Your server", x: 40, y: h - 90, w: w - 80, size: 30, font: "Inter", weight: 700, color: "#ffffff99", align: "center", role: "server" }
    ] }) },
    { id: "event", name: "Event cover", preset: "dc-event", tags: "Game", build: ({ w, h, g, c }) => ({ bg: c.dark, parts: [
      { t: "img", srcs: wide(g), x: w * .38, y: 0, w: w * .62, h, role: "art" },
      { t: "rect", x: w * .38 - 2, y: 0, w: 260, h, fill: { angle: 90, stops: [[0, c.dark], [1, c.dark + "00"]] }, name: "Fade" },
      { t: "text", text: "TONIGHT", x: 40, y: 50, w: 360, size: 26, font: "Montserrat", weight: 800, color: c.accent, spacing: 300, role: "label" },
      { t: "text", text: g.name, x: 40, y: 90, w: 380, size: 52, font: "Bebas Neue", color: "#fff", role: "title", lh: 1 },
      { t: "rect", x: 40, y: h - 90, w: 180, h: 50, fill: c.accent, rx: 25, name: "Button" },
      { t: "text", text: "Join us", x: 40, y: h - 80, w: 180, size: 24, font: "Inter", weight: 800, color: "#06121f", align: "center" }
    ] }) },
    { id: "outnow", name: "Out now", preset: "dc-post", tags: "Game", build: ({ w, h, g, c }) => ({ bg: "#000", parts: [
      { t: "img", srcs: wide(g), x: 0, y: 0, w, h, role: "art" },
      { t: "rect", x: 0, y: 0, w, h, fill: { radial: true, stops: [[0, "#00000000"], [1, "#000000d0"]] }, name: "Vignette" },
      { t: "logo", src: g.art.logo, x: w * .2, y: h * .2, w: w * .6, h: h * .36, align: "center" },
      { t: "text", text: g.name, x: 60, y: h * .3, w: w - 120, size: 90, font: "Montserrat", weight: 900, color: "#fff", align: "center", role: "title", lh: 1 },
      { t: "rect", x: w / 2 - 170, y: h * .66, w: 340, h: 76, fill: "#fff", rx: 8, name: "Ribbon", angle: -3 },
      { t: "text", text: "OUT NOW", x: w / 2 - 170, y: h * .66 + 6, w: 340, size: 64, font: "Bebas Neue", color: "#000", align: "center", role: "label", angle: -3 },
      { t: "text", text: (g.genres || []).join("  ·  "), x: 60, y: h * .82, w: w - 120, size: 30, font: "Inter", weight: 700, color: "#ffffffcc", align: "center", role: "genres" }
    ] }) },
    { id: "giveaway", name: "Giveaway", preset: "dc-post", tags: "Game", build: ({ w, h, g, c }) => ({ bg: { angle: 135, stops: [[0, "#eb459e"], [1, "#5865f2"]] }, parts: [
      { t: "img", srcs: [g.art.header, g.art.capsule, ...wide(g)].filter(Boolean), x: w * .5, y: h * .17, w: w * .44, h: w * .44 * .4675, role: "art", rx: 18, shadow: { color: "#0008", blur: 40, y: 16 }, angle: 4 },
      { t: "text", text: "GIVEAWAY", x: 60, y: 120, w: w * .45, size: 128, font: "Bebas Neue", color: "#fff", role: "label", lh: .9 },
      { t: "text", text: g.name, x: 64, y: 260, w: w * .42, size: 46, font: "Montserrat", weight: 800, color: "#fff", role: "title" },
      { t: "text", text: "Tap 🎉 Enter giveaway to join", x: 64, y: h - 150, w: w * .5, size: 34, font: "Inter", weight: 700, color: "#ffffffdd" },
      { t: "text", text: "Ends Sunday", x: 64, y: h - 100, w: w * .5, size: 28, font: "Inter", weight: 400, color: "#ffffffaa", role: "date" },
      { t: "emoji", text: "🎁", x: w * .82, y: h * .78, size: 120, angle: -12 }
    ] }) },
    { id: "review", name: "Review score", preset: "yt-thumb", tags: "Game", build: ({ w, h, g, c }) => ({ bg: c.dark, parts: [
      { t: "img", srcs: [g.art.shots?.[0], ...wide(g)].filter(Boolean), x: 0, y: 0, w, h, role: "art" },
      { t: "rect", x: 0, y: 0, w, h, fill: { angle: 90, stops: [[0, "#000000e6"], [.6, "#00000066"], [1, "#00000000"]] }, name: "Shade" },
      { t: "circle", cx: 250, cy: 300, r: 170, fill: c.accent, stroke: "#fff", sw: 10, name: "Score ring" },
      { t: "text", text: "9", x: 80, y: 175, w: 340, size: 230, font: "Bebas Neue", color: "#fff", align: "center", role: "score" },
      { t: "text", text: "WORTH IT?", x: 470, y: 160, w: 780, size: 150, font: "Anton", color: "#ffd60a", stroke: "#000", sw: 12, role: "label", shadow: { color: "#000", blur: 0, x: 8, y: 8 } },
      { t: "text", text: g.name, x: 474, y: 360, w: 760, size: 64, font: "Montserrat", weight: 900, color: "#fff", role: "title", stroke: "#000", sw: 6 }
    ] }) },
    { id: "yt", name: "Thumbnail", preset: "yt-thumb", tags: "Game", build: ({ w, h, g, c }) => ({ bg: "#000", parts: [
      { t: "img", srcs: [g.art.shots?.[1], g.art.shots?.[0], ...wide(g)].filter(Boolean), x: 0, y: 0, w, h, role: "art", filters: { saturation: .25, contrast: .1 } },
      { t: "rect", x: 0, y: h * .45, w, h: h * .55, fill: { angle: 180, stops: [[0, "#00000000"], [1, "#000000cc"]] }, name: "Shade" },
      { t: "text", text: "I TRIED IT", x: 50, y: h - 300, w: w - 300, size: 190, font: "Anton", color: "#fff", stroke: "#000", sw: 14, role: "label", shadow: { color: "#000", blur: 0, x: 10, y: 10 }, angle: -4 },
      { t: "shape", kind: "arrow", cx: w - 230, cy: h * .4, size: 260, fill: "#ff0033", angle: 140, stroke: "#fff", sw: 8 },
      { t: "rect", x: 50, y: 50, w: 280, h: 70, fill: "#ff0033", rx: 12, name: "Tag" },
      { t: "text", text: g.name.toUpperCase().slice(0, 18), x: 50, y: 62, w: 280, size: 40, font: "Bebas Neue", color: "#fff", align: "center", role: "title" }
    ] }) },
    { id: "starting", name: "Starting soon", preset: "tw-offline", tags: "Stream", build: ({ w, h, g, c }) => ({ bg: { angle: 135, stops: [[0, "#0b0f19"], [1, c.dark === "#0b0f19" ? "#1a1040" : c.dark]] }, parts: [
      { t: "circle", cx: w * .85, cy: h * .1, r: 520, fill: { radial: true, stops: [[0, c.accent + "66"], [1, c.accent + "00"]] }, name: "Glow" },
      { t: "circle", cx: w * .1, cy: h * .95, r: 600, fill: { radial: true, stops: [[0, "#9146ff55"], [1, "#9146ff00"]] }, name: "Glow 2" },
      { t: "text", text: "STARTING SOON", x: 120, y: 330, w: 1100, size: 210, font: "Bebas Neue", color: "#fff", lh: .9, role: "label" },
      { t: "text", text: "Grab a drink. We're live in a few minutes.", x: 126, y: 560, w: 1000, size: 44, font: "Inter", weight: 700, color: "#ffffffaa" },
      { t: "img", srcs: [g.art.header, g.art.capsule, ...wide(g)].filter(Boolean), x: 1240, y: 330, w: 560, h: 262, role: "art", rx: 22, shadow: { color: "#0009", blur: 50, y: 20 } },
      { t: "text", text: "TODAY: " + g.name.toUpperCase(), x: 1240, y: 620, w: 560, size: 34, font: "Montserrat", weight: 800, color: c.accent, role: "title" }
    ] }) },
    { id: "brb", name: "Be right back", preset: "tw-offline", tags: "Stream", build: ({ w, h, c }) => ({ bg: { angle: 160, stops: [[0, "#141e30"], [1, "#243b55"]] }, parts: [
      { t: "text", text: "BE RIGHT BACK", x: 0, y: h / 2 - 150, w, size: 220, font: "Bebas Neue", color: "#fff", align: "center", shadow: { color: c.accent, blur: 60 }, role: "label" },
      { t: "text", text: "Don't go anywhere", x: 0, y: h / 2 + 90, w, size: 48, font: "Permanent Marker", color: c.accent, align: "center" },
      { t: "emoji", text: "☕", x: w / 2, y: h / 2 + 260, size: 110 }
    ] }) },
    { id: "offline", name: "Offline screen", preset: "tw-offline", tags: "Stream", build: ({ w, h, c, server }) => ({ bg: "#0b0f19", parts: [
      { t: "rect", x: 0, y: 0, w, h, fill: { angle: 120, stops: [[0, "#9146ff33"], [1, "#00000000"]] }, name: "Tint" },
      { t: "text", text: "OFFLINE", x: 140, y: 260, w: 1200, size: 260, font: "Bebas Neue", color: "#fff", role: "label" },
      { t: "text", text: "Live every Tue · Thu · Sat at 8 PM ET", x: 146, y: 560, w: 1400, size: 52, font: "Oswald", weight: 700, color: "#9146ff", role: "date" },
      { t: "text", text: "Join " + (server || "the Discord") + " while you wait", x: 146, y: 650, w: 1400, size: 40, font: "Inter", weight: 700, color: "#ffffffaa", role: "server" }
    ] }) },
    { id: "webcam", name: "Webcam frame", preset: "tw-offline", tags: "Stream", build: ({ w, h, c }) => ({ bg: "", parts: [
      { t: "rect", x: w - 620, y: h - 420, w: 580, h: 340, fill: "#00000000", stroke: c.accent, sw: 10, rx: 26, name: "Cam frame", shadow: { color: c.accent, blur: 40 } },
      { t: "rect", x: w - 600, y: h - 108, w: 320, h: 64, fill: c.accent, rx: 14, name: "Name tag" },
      { t: "text", text: "YOUR NAME", x: w - 600, y: h - 98, w: 320, size: 44, font: "Bebas Neue", color: "#06121f", align: "center", role: "label", spacing: 80 },
      { t: "text", text: "Put your camera inside the frame. Everything else stays see-through.", x: 60, y: 60, w: 900, size: 28, font: "Inter", weight: 700, color: "#ffffff66", name: "Tip (delete me)" }
    ] }) },
    { id: "schedule", name: "Stream schedule", preset: "tw-offline", tags: "Stream", build: ({ w, h, c }) => ({ bg: { angle: 135, stops: [[0, "#0b0f19"], [1, "#1a1040"]] }, parts: [
      { t: "text", text: "THIS WEEK", x: 120, y: 90, w: 900, size: 150, font: "Bebas Neue", color: "#fff", role: "label" },
      ...["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].flatMap((day, i) => { const x = 120 + i * 245, on = [0, 2, 4, 5].includes(i); return [
        { t: "rect", x, y: 330, w: 220, h: 560, fill: on ? c.accent + "26" : "#ffffff0d", stroke: on ? c.accent : "#ffffff22", sw: 3, rx: 22, name: `${day} card` },
        { t: "text", text: day, x, y: 360, w: 220, size: 60, font: "Bebas Neue", color: on ? c.accent : "#ffffff55", align: "center" },
        { t: "text", text: on ? "8 PM\nET" : "OFF", x, y: 520, w: 220, size: on ? 56 : 44, font: "Oswald", weight: 700, color: on ? "#fff" : "#ffffff44", align: "center", lh: 1.1 },
        { t: "text", text: on ? ["Ranked", "Co-op night", "New releases", "Viewer games"][[0, 2, 4, 5].indexOf(i)] : "", x: x + 10, y: 720, w: 200, size: 28, font: "Inter", weight: 700, color: "#ffffffcc", align: "center" }
      ]; })
    ] }) },
    { id: "chatting", name: "Just chatting", preset: "tw-offline", tags: "Stream", build: ({ w, h, c }) => ({ bg: { angle: 160, stops: [[0, "#141e30"], [1, "#243b55"]] }, parts: [
      { t: "rect", x: 80, y: 80, w: 1120, h: 920, fill: "#00000000", stroke: c.accent, sw: 8, rx: 30, name: "Camera spot" },
      { t: "text", text: "JUST CHATTING", x: 1260, y: 120, w: 600, size: 110, font: "Bebas Neue", color: "#fff", role: "label", lh: .9 },
      { t: "text", text: "Ask me anything in chat", x: 1264, y: 340, w: 580, size: 40, font: "Inter", weight: 700, color: c.accent },
      { t: "rect", x: 1260, y: 440, w: 580, h: 560, fill: "#ffffff0f", stroke: "#ffffff22", sw: 3, rx: 24, name: "Chat box" },
      { t: "text", text: "CHAT", x: 1290, y: 466, w: 300, size: 40, font: "Bebas Neue", color: "#ffffff88" }
    ] }) },
    { id: "panel", name: "Stream panel", preset: "tw-panel", tags: "Stream", build: ({ w, h }) => ({ bg: { angle: 135, stops: [[0, "#9146ff"], [1, "#5c16c5"]] }, parts: [
      { t: "rect", x: 8, y: 8, w: w - 16, h: h - 16, fill: "#00000000", stroke: "#ffffff66", sw: 3, rx: 14, name: "Frame" },
      { t: "text", text: "ABOUT ME", x: 0, y: h / 2 - 36, w, size: 64, font: "Bebas Neue", color: "#fff", align: "center", role: "label" }
    ] }) },
    { id: "icon", name: "Server icon", preset: "dc-icon", tags: "Server", build: ({ w, c, server }) => ({ bg: "", parts: [
      { t: "circle", cx: w / 2, cy: w / 2, r: w / 2, fill: { angle: 135, stops: [[0, c.accent], [1, c.dark === "#0b0f19" ? "#7c6cff" : c.dark]] }, name: "Circle" },
      { t: "circle", cx: w / 2, cy: w / 2, r: w / 2 - 34, fill: "#00000000", stroke: "#ffffff55", sw: 8, name: "Ring" },
      { t: "text", text: (server || "G G").split(/\s+/).map(s => s[0]).join("").slice(0, 3).toUpperCase(), x: 0, y: w / 2 - 125, w, size: 230, font: "Russo One", color: "#fff", align: "center", role: "label", shadow: { color: "#0006", blur: 20, y: 8 } }
    ] }) },
    { id: "banner", name: "Server banner", preset: "dc-banner", tags: "Server", build: ({ w, h, g, c, server }) => ({ bg: c.dark, parts: [
      { t: "img", srcs: wide(g), x: 0, y: 0, w, h, role: "art" },
      { t: "rect", x: 0, y: 0, w, h, fill: { angle: 180, stops: [[0, "#00000000"], [1, c.dark + "f0"]] }, name: "Shade" },
      { t: "text", text: server || "Your server", x: 40, y: h - 170, w: w - 80, size: 84, font: "Bebas Neue", color: "#fff", role: "server" },
      { t: "text", text: "Deals, game nights and good people", x: 42, y: h - 80, w: w - 80, size: 30, font: "Inter", weight: 700, color: c.accent }
    ] }) },
    { id: "welcome", name: "Welcome banner", preset: "strip", tags: "Server", build: ({ w, h, c, server }) => ({ bg: { angle: 90, stops: [[0, "#5865f2"], [1, "#eb459e"]] }, parts: [
      { t: "text", text: "WELCOME", x: 50, y: 50, w: 700, size: 130, font: "Bebas Neue", color: "#fff", role: "label" },
      { t: "text", text: "to " + (server || "the server"), x: 56, y: 185, w: 800, size: 44, font: "Montserrat", weight: 800, color: "#ffffffdd", role: "server" },
      { t: "emoji", text: "👋", x: w - 150, y: h / 2, size: 150, angle: 10 }
    ] }) },
    { id: "rules", name: "Rules header", preset: "strip", tags: "Server", build: ({ w, h, c }) => ({ bg: "#0f1724", parts: [
      { t: "rect", x: 0, y: h - 14, w, h: 14, fill: { angle: 90, stops: [[0, c.accent], [1, "#7c6cff"]] }, name: "Bar" },
      { t: "text", text: "📜", x: 60, y: 80, w: 140, size: 120, font: "Inter" },
      { t: "text", text: "SERVER RULES", x: 220, y: 85, w: 900, size: 130, font: "Bebas Neue", color: "#fff", role: "label" }
    ] }) },
    { id: "emoji-gg", name: "GG emoji", preset: "dc-emoji", tags: "Emoji", build: ({ w }) => ({ bg: "", parts: [
      { t: "text", text: "GG", x: 0, y: 14, w, size: 96, font: "Lilita One", color: { angle: 90, stops: [[0, "#ffd60a"], [1, "#ff8a00"]] }, align: "center", stroke: "#1b1030", sw: 14, role: "label" }
    ] }) },
    { id: "sticker", name: "Let's go sticker", preset: "dc-sticker", tags: "Emoji", build: ({ w, c }) => ({ bg: "", parts: [
      { t: "star", cx: w / 2, cy: w / 2, R: 150, r: 128, n: 14, fill: c.accent, stroke: "#fff", sw: 12, name: "Burst" },
      { t: "text", text: "LET'S GO!", x: 20, y: w / 2 - 78, w: w - 40, size: 76, font: "Bangers", color: "#fff", align: "center", stroke: "#1b1030", sw: 10, lh: .9, role: "label", angle: -8 }
    ] }) },
    { id: "wishlist", name: "Wishlist now", preset: "x-post", tags: "Game", build: ({ w, h, g, c }) => ({ bg: c.dark, parts: [
      { t: "img", srcs: wide(g), x: 0, y: 0, w, h, role: "art", filters: { blur: .08 }, opacity: .6 },
      { t: "rect", x: 0, y: 0, w, h, fill: { angle: 90, stops: [[0, c.dark + "f5"], [1, c.dark + "40"]] }, name: "Shade" },
      { t: "img", srcs: [g.art.header, g.art.capsule].filter(Boolean), x: w * .53, y: h * .22, w: w * .4, h: w * .4 * .4675, role: "art", rx: 16, shadow: { color: "#000a", blur: 50, y: 20 } },
      { t: "text", text: g.name, x: 90, y: h * .24, w: w * .42, size: 84, font: "Montserrat", weight: 900, color: "#fff", role: "title", lh: 1 },
      { t: "text", text: g.release || "Coming soon", x: 92, y: h * .55, w: w * .4, size: 36, font: "Inter", weight: 700, color: c.accent, role: "release" },
      { t: "rect", x: 90, y: h * .7, w: 470, h: 96, fill: c.accent, rx: 48, name: "Button" },
      { t: "text", text: "WISHLIST ON STEAM", x: 90, y: h * .7 + 26, w: 470, size: 40, font: "Bebas Neue", color: "#06121f", align: "center", role: "label", spacing: 60 }
    ] }) },
    { id: "soon", name: "Coming soon", preset: "square", tags: "Game", build: ({ w, h, g, c }) => ({ bg: "#000", parts: [
      { t: "img", srcs: [g.art.portrait, ...wide(g)].filter(Boolean), x: 0, y: 0, w, h, role: "art" },
      { t: "rect", x: 0, y: h * .45, w, h: h * .55, fill: { angle: 180, stops: [[0, "#00000000"], [1, "#000000f0"]] }, name: "Shade" },
      { t: "text", text: "COMING SOON", x: 0, y: h * .68, w, size: 130, font: "Bebas Neue", color: "#fff", align: "center", role: "label", spacing: 120 },
      { t: "text", text: g.release || "Stay tuned", x: 0, y: h * .82, w, size: 44, font: "Inter", weight: 800, color: c.accent, align: "center", role: "release" }
    ] }) },
    { id: "patch", name: "Patch notes", preset: "dc-post", tags: "Server", build: ({ w, h, g, c }) => ({ bg: "#0f1724", parts: [
      { t: "img", srcs: wide(g), x: w * .55, y: 0, w: w * .45, h, role: "art", opacity: .9 },
      { t: "rect", x: w * .55 - 2, y: 0, w: 280, h, fill: { angle: 90, stops: [[0, "#0f1724"], [1, "#0f172400"]] }, name: "Fade" },
      { t: "text", text: "PATCH NOTES", x: 60, y: 70, w: 700, size: 104, font: "Bebas Neue", color: "#fff", role: "label" },
      { t: "text", text: "v1.4 · " + g.name, x: 64, y: 180, w: 640, size: 32, font: "Inter", weight: 800, color: c.accent, role: "title" },
      { t: "text", text: "✦ New map and two new heroes\n✦ Ranked season 3 starts today\n✦ Fixed the jump bug everyone loved", x: 64, y: 270, w: 620, size: 34, font: "Inter", weight: 700, color: "#ffffffdd", lh: 1.6 }
    ] }) },
    { id: "spotlight", name: "Member spotlight", preset: "square", tags: "Server", build: ({ w, h, c, server }) => ({ bg: { angle: 150, stops: [[0, "#5865f2"], [1, "#1a1040"]] }, parts: [
      { t: "circle", cx: w / 2, cy: h * .4, r: 230, fill: { radial: true, stops: [[0, "#ffffff40"], [1, "#ffffff00"]] }, name: "Glow" },
      { t: "img", srcs: [S.signedIn ? S.ctx.state.me.user?.avatar?.replace(/size=\d+/, "size=512") : null].filter(Boolean), x: w / 2 - 170, y: h * .4 - 170, w: 340, h: 340, role: "avatar", mask: "circle" },
      { t: "text", text: "MEMBER OF THE MONTH", x: 0, y: 80, w, size: 64, font: "Bebas Neue", color: "#ffd60a", align: "center", spacing: 120 },
      { t: "text", text: S.signedIn ? (S.ctx.state.me.user?.username || "Their name") : "Their name", x: 0, y: h * .66, w, size: 90, font: "Montserrat", weight: 900, color: "#fff", align: "center" },
      { t: "text", text: "Thanks for making " + (server || "the server") + " better", x: 60, y: h * .8, w: w - 120, size: 36, font: "Inter", weight: 700, color: "#ffffffbb", align: "center", role: "server" }
    ] }) },
    { id: "ytbanner", name: "Channel banner", preset: "yt-banner", tags: "Stream", build: ({ w, h, g, c }) => ({ bg: c.dark, parts: [
      { t: "img", srcs: wide(g), x: 0, y: 0, w, h, role: "art", opacity: .55 },
      { t: "rect", x: 0, y: 0, w, h, fill: { angle: 90, stops: [[0, c.dark], [.5, c.dark + "55"], [1, c.dark]] }, name: "Shade" },
      { t: "text", text: "YOUR CHANNEL", x: 507, y: 560, w: 1546, size: 190, font: "Bebas Neue", color: "#fff", align: "center", role: "label" },
      { t: "text", text: "New videos every Friday", x: 507, y: 780, w: 1546, size: 64, font: "Inter", weight: 800, color: c.accent, align: "center", role: "date" }
    ] }) }
  ];

  // ---------- the editor ----------
  async function view(ctx) {
    const { api, app, h, state, toast } = ctx;
    H = h;
    app.replaceChildren(el("div", { class: "panel", text: "Opening the Creator Studio…" }));
    addCss("/studio/fonts.css"); addCss("/studio/studio.css");
    try { await addScript("/studio/fabric.min.js"); } catch (e) { app.replaceChildren(el("div", { class: "notice warn", text: e.message })); return; }
    F = root.fabric;
    F.FabricObject.customProperties = CUSTOM;
    Object.assign(F.InteractiveFabricObject.ownDefaults, { cornerColor: "#ffffff", cornerStrokeColor: "#4da3ff", borderColor: "#4da3ff", cornerStyle: "circle", transparentCorners: false,
      cornerSize: 11, touchCornerSize: 26, borderScaleFactor: 1.6, padding: 2, originX: "center", originY: "center" });
    Object.assign(F.FabricObject.ownDefaults, { originX: "center", originY: "center" });
    await fontReady("Inter", 700);

    const signedIn = Boolean(state.me);
    const servers = signedIn ? (state.me.servers || []).filter(g => g.manageable && g.bot !== false) : [];
    Object.assign(S, { ctx, api, toast, signedIn, servers, giveawaysOn: signedIn ? state.me.giveaways !== false : null, allServers: signedIn ? (state.me.servers || []) : [], server: "", preset: PRESET["dc-post"], w: 1200, h: 675, z: 1, hist: [], hi: -1, loading: false,
      id: null, name: "Untitled design", dirty: false, game: null, free: null, colors: null, tab: "templates", guides: true, snap: true, clip: [] });

    // the parts of the page
    const nameIn = el("input", { type: "text", value: S.name, "aria-label": "Design name", maxlength: "80" });
    const sizeLbl = el("span", { class: "cs-size" });
    const saveLbl = el("span", { class: "cs-save", "aria-live": "polite" });
    const undoB = el("button", { type: "button", class: "cs-ib", title: "Undo (Ctrl+Z)", "aria-label": "Undo", text: "↶" });
    const redoB = el("button", { type: "button", class: "cs-ib", title: "Redo (Ctrl+Y)", "aria-label": "Redo", text: "↷" });
    const zoomLbl = el("span", { class: "cs-zoom" });
    const ib = (text, title, fn, lbl) => { const b = el("button", { type: "button", class: "cs-ib", title, "aria-label": title }, text, lbl ? el("span", { class: "cs-lbl", text: lbl }) : null); b.addEventListener("click", fn); return b; };
    const guideB = ib("▦", "Show or hide guides", () => { S.guides = !S.guides; guideB.classList.toggle("on", S.guides); drawZones(); });
    guideB.classList.add("on");
    const bar = el("div", { class: "cs-bar" },
      el("div", { class: "cs-name" }, nameIn, sizeLbl),
      el("div", { class: "cs-tools" }, undoB, redoB, ib("−", "Zoom out", () => zoomBy(1 / 1.25)), zoomLbl, ib("+", "Zoom in", () => zoomBy(1.25)), (S.playBtn = ib("▶", "Play the animation", () => play())), ib("⤢", "Fit to screen", () => { S.manualZoom = false; fit(); }), guideB),
      saveLbl,
      el("div", { class: "cs-tools" },
        ib("📁", "My designs", () => designsModal(), "My designs"),
        ib("＋", "New design", () => newModal(), "New"),
        ib("⬇", "Download PNG", () => quickDownload(), "Download"),
        (() => { const b = el("button", { type: "button", class: "cs-ib cs-go", text: "Use it ✦" }); b.addEventListener("click", () => useModal()); return b; })()));

    const rail = el("nav", { class: "cs-rail", "aria-label": "Studio tools" });
    const drawer = el("aside", { class: "cs-drawer" });
    const props = el("aside", { class: "cs-props" });
    const cEl = el("canvas");
    const zones = el("div", { class: "cs-over" });
    const guidesC = el("canvas", { class: "cs-guides" });
    const empty = el("div", { class: "cs-empty" });
    const paper = el("div", { class: "cs-paper" }, cEl, zones, guidesC, empty);
    const floatBar = el("div", { class: "cs-float", hidden: true });
    const stage = el("div", { class: "cs-stage" }, paper, floatBar);
    const main = el("div", { class: "cs-main" }, rail, drawer, stage, props);
    const rootEl = el("div", { class: "cs" }, bar, main);
    app.replaceChildren(rootEl);
    document.body.classList.add("studio-on");
    // The studio wants the room: tuck the site menu away while it's open (not saved, so it comes back after).
    if (ctx.setSideHidden && window.innerWidth < 1750 && !document.body.classList.contains("side-hidden")) { ctx.setSideHidden(true, true); S.autoHid = true; setTimeout(() => fit(), 320); }
    Object.assign(S, { rootEl, stage, paper, zones, guidesC, empty, drawer, props, floatBar, nameIn, sizeLbl, saveLbl, undoB, redoB, zoomLbl });

    const canvas = new F.Canvas(cEl, { preserveObjectStacking: true, backgroundColor: "#0f1724", stopContextMenu: true, fireRightClick: true, selectionColor: "rgba(77,163,255,.12)", selectionBorderColor: "#4da3ff", selectionLineWidth: 1.5 });
    S.canvas = canvas;

    // tabs
    const TABS = [["templates", "🪄", "Templates"], ["sizes", "📐", "Sizes"], ["text", "𝐓", "Text"], ["shapes", "◆", "Shapes"], ["uploads", "⬆", "Uploads"],
      ["ai", "🤖", "AI assist"], ["games", "🎮", "Game art"], ["elements", "✨", "Elements"], ["draw", "✏️", "Draw"], ["brand", "🏷️", "Brand kit"], ["bg", "🎨", "Colors"], ["layers", "☰", "Layers"]];
    function drawRail() {
      rail.replaceChildren(...TABS.map(([id, ic, label]) => {
        const b = el("button", { type: "button", class: "cs-tab" + (S.tab === id ? " on" : ""), "aria-pressed": String(S.tab === id) }, el("b", { "aria-hidden": "true", text: ic }), label);
        b.addEventListener("click", () => { if (S.tab === "draw" && id !== "draw" && S.canvas.isDrawingMode) S.canvas.isDrawingMode = false; S.tab = id; drawRail(); drawDrawer(); });
        return b;
      }));
    }
    S.drawDrawer = () => drawDrawer();
    S.drawRail = () => drawRail(); S.isOwner = Boolean(state.me?.isOwner);

    // ---------- events ----------
    canvas.on("object:added", () => { if (!S.loading) { commit(); } });
    canvas.on("object:removed", () => { if (!S.loading) { commit(); } });
    canvas.on("object:modified", () => { if (!S.loading) commit(); clearGuides(); });
    canvas.on("text:changed", () => commitSoon());
    canvas.on("selection:created", selChanged); canvas.on("selection:updated", selChanged); canvas.on("selection:cleared", selChanged);
    canvas.on("object:moving", snapMove);
    canvas.on("object:rotating", e => { if (e.e?.shiftKey) { e.target.rotate(Math.round(e.target.angle / 15) * 15); } });
    canvas.on("path:created", e => { e.path.set({ svcName: "Drawing" }); });
    canvas.on("mouse:down", e => { if (S.play) { stopPlay(); return; } closeCtx(); if (e.e?.button === 2) { if (e.target && !e.target.svcLocked && !selList().includes(e.target)) canvas.setActiveObject(e.target); canvas.requestRenderAll(); ctxMenu(e.e); } });
    canvas.on("mouse:up", clearGuides);
    canvas.on("object:scaling", e => { if (isImg(e.target) && e.target.svcFrame) { /* a framed picture keeps its frame */ } });
    canvas.on("mouse:dblclick", e => { if (isImg(e.target)) { S.tab = "layers"; } });

    nameIn.addEventListener("input", () => { S.name = nameIn.value.trim() || "Untitled design"; markDirty(); });
    undoB.addEventListener("click", undo); redoB.addEventListener("click", redo);

    // keys, paste and dropped files, only while the studio is open
    const onKey = e => {
      if (!rootEl.isConnected) return cleanup();
      if (document.querySelector(".cs-modal-bg")) { if (e.key === "Escape") document.querySelector(".cs-modal-bg")?.remove(); return; }
      const t = e.target, tag = (t?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || t?.isContentEditable || editing()) return;
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), a = canvas.getActiveObject();
      if (mod && k === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if (mod && k === "y") { e.preventDefault(); redo(); }
      else if (mod && k === "s") { e.preventDefault(); saveNow(); }
      else if (mod && k === "d") { e.preventDefault(); duplicate(); }
      else if (mod && k === "c" && a) { copySel(); }
      else if (mod && k === "g") { e.preventDefault(); e.shiftKey ? ungroup() : group(); }
      else if (mod && k === "a") { e.preventDefault(); const objs = canvas.getObjects().filter(o => !o.svcLocked && o.visible); if (objs.length) { canvas.setActiveObject(new F.ActiveSelection(objs, { canvas })); canvas.requestRenderAll(); } }
      else if ((k === "delete" || k === "backspace") && a) { e.preventDefault(); removeSel(); }
      else if (S.crop && (k === "enter" || k === "escape")) { e.preventDefault(); S.crop.finish(k === "enter"); }
      else if (k === " " && !mod) { e.preventDefault(); play(); }
      else if (k === "escape") { stopPlay(); canvas.discardActiveObject(); canvas.requestRenderAll(); closeCtx(); if (canvas.isDrawingMode) { canvas.isDrawingMode = false; drawDrawer(); } }
      else if (e.key === "?") { e.preventDefault(); helpModal(); }
      else if (mod && k === "x" && a) { e.preventDefault(); copySel().then(removeSel); }
      else if (a && k.startsWith("arrow")) { e.preventDefault(); const d = e.shiftKey ? 10 : 1; a.set({ left: a.left + (k === "arrowleft" ? -d : k === "arrowright" ? d : 0), top: a.top + (k === "arrowup" ? -d : k === "arrowdown" ? d : 0) }); a.setCoords(); canvas.requestRenderAll(); commitSoon(); refreshProps(); }
    };
    const onPaste = async e => {
      if (!rootEl.isConnected) return cleanup();
      const tag = (e.target?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || editing()) return;
      const files = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith("image/"));
      if (files.length) { e.preventDefault(); for (const f of files) await addFile(f); return; }
      if (S.clip.length) { e.preventDefault(); return pasteSel(); }
      const text = e.clipboardData?.getData("text/plain");
      if (text && text.trim()) { e.preventDefault(); if (/^https:\/\/\S+\.(png|jpe?g|webp|gif)(\?\S*)?$/i.test(text.trim())) addImageUrl(text.trim()); else addText(text.trim().slice(0, 500), { size: 56 }); }
    };
    const onResize = () => { if (!rootEl.isConnected) return cleanup(); fit(); };
    function cleanup() {
      document.removeEventListener("keydown", onKey); document.removeEventListener("paste", onPaste); window.removeEventListener("resize", onResize);
      document.body.classList.remove("studio-on");
      if (S.autoHid && ctx.setSideHidden) { let keep = false; try { keep = localStorage.getItem("svc_side_hidden") === "1"; } catch { /* fine */ } if (!keep) ctx.setSideHidden(false, true); S.autoHid = false; }
      clearTimeout(S.saveT);
      if (S.dirty && S.signedIn) saveNow(true);
      try { canvas.dispose(); } catch { /* already gone */ }
    }
    document.addEventListener("keydown", onKey); document.addEventListener("paste", onPaste); window.addEventListener("resize", onResize);
    document.addEventListener("mousedown", e => { if (!e.target.closest?.(".cs-ctx")) closeCtx(); }, true);
    new MutationObserver((_m, obs) => { if (!rootEl.isConnected) { obs.disconnect(); cleanup(); } }).observe(app, { childList: true });
    stage.addEventListener("dragover", e => { e.preventDefault(); stage.classList.add("drop"); });
    stage.addEventListener("dragleave", () => stage.classList.remove("drop"));
    stage.addEventListener("drop", async e => { e.preventDefault(); stage.classList.remove("drop"); for (const f of [...(e.dataTransfer?.files || [])].filter(f => f.type.startsWith("image/"))) await addFile(f); });
    // two fingers: pinch to zoom, drag to move around (one finger still edits)
    let pinch = null;
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), mid = t => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
    stage.addEventListener("touchstart", e => { if (e.touches.length === 2) { pinch = { d: dist(e.touches), z: S.z, m: mid(e.touches), sl: stage.scrollLeft, st: stage.scrollTop }; canvas.discardActiveObject(); canvas.requestRenderAll(); e.preventDefault(); } }, { passive: false, capture: true });
    stage.addEventListener("touchmove", e => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault(); e.stopPropagation();
      S.manualZoom = true; S.z = clamp(pinch.z * dist(e.touches) / pinch.d, .04, 4); applyZoom();
      const m = mid(e.touches); stage.scrollLeft = pinch.sl - (m.x - pinch.m.x); stage.scrollTop = pinch.st - (m.y - pinch.m.y);
    }, { passive: false, capture: true });
    stage.addEventListener("touchend", e => { if (e.touches.length < 2) pinch = null; }, { capture: true });
    stage.addEventListener("wheel", e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });
    stage.addEventListener("mousedown", e => { if (e.target === stage) { canvas.discardActiveObject(); canvas.requestRenderAll(); } });

    // Fit again whenever the work area changes size (styles arriving, the menu sliding away, a window resize), unless they zoomed by hand.
    let fitT = 0;
    if (root.ResizeObserver) new ResizeObserver(() => { if (!rootEl.isConnected || S.manualZoom) return; clearTimeout(fitT); fitT = setTimeout(fit, 60); }).observe(stage);
    [props, drawer].forEach(x => x.addEventListener("pointerdown", e => { if (S.play && !e.target.closest("button")) stopPlay(); }));
    if (signedIn) {
      try {
        const { brand } = await api("/api/studio/brand");
        let local = []; try { local = JSON.parse(localStorage.getItem(BRAND) || "[]"); } catch { /* fine */ }
        S.brand = brand || { colors: local, fonts: {}, logos: [] };
        for (const [n, d] of Object.entries(S.brand.fonts || {})) await registerFont(n, d).catch(() => {});
        if (!brand && local.length) brandSaveSoon(); // colors saved in this browser before move to the account
      } catch { S.brand = null; }
    }
    drawRail(); drawDrawer(); drawProps();

    // open what they had last, or a fresh post-sized canvas
    let draft = null; try { draft = JSON.parse(localStorage.getItem(DRAFT) || "null"); } catch { draft = null; }
    const want = new URLSearchParams(location.search).get("design"), remixId = new URLSearchParams(location.search).get("remix");
    const qs = new URLSearchParams(location.search), linkGame = qs.get("game"), linkQ = qs.get("q"), linkTpl = qs.get("tpl");
    if (remixId) { try { await remix(remixId); } catch (e) { toast(e.message, "error"); await fresh(); } }
    else if (linkGame || linkQ) { // opened from a game page, a free game or a deal: that game, in the right template
      await fresh(T.find(t => t.id === linkTpl)?.preset || "dc-post");
      try {
        let appid = Number(linkGame) || 0;
        if (!appid && linkQ) { const { games } = await api("/api/studio/games?q=" + encodeURIComponent(linkQ)); appid = games[0]?.appid || 0; }
        if (appid) {
          if (qs.get("shop")) S.free = { shop: qs.get("shop"), expiry: Number(qs.get("until")) || null, appid };
          await pickGame(appid);
          const tpl = T.find(t => t.id === linkTpl) || T.find(t => t.id === (S.game?.price?.cut ? "deal" : "outnow"));
          await applyTemplate(tpl, { ask: false });
        } else toast("I couldn't find that game on Steam, so here's a blank canvas.");
      } catch (e) { toast(e.message, "error"); }
      try { history.replaceState(null, "", "/creator-studio"); } catch { /* fine */ }
    }
    else if (want && signedIn) { try { await openProject(want); } catch { await fresh(); } }
    else if (draft?.doc) { S.id = draft.id || null; S.name = draft.name || "Untitled design"; nameIn.value = S.name; await loadDoc(draft.doc); }
    else await fresh();
    requestAnimationFrame(fit);
  }

  async function fresh(presetId = "dc-post") {
    S.id = null; S.name = "Untitled design"; S.nameIn.value = S.name;
    await setSize(PRESET[presetId], { keep: false });
    S.canvas.clear(); S.canvas.backgroundColor = PRESET[presetId].clear ? "" : "#0f1724";
    S.hist = []; S.hi = -1; commit(true);
    S.dirty = false; setSave("");
  }

  // ---------- size and zoom ----------
  async function setSize(p, { keep = true, scale = false } = {}) {
    const ow = S.w, oh = S.h;
    S.preset = p; S.w = p.w; S.h = p.h;
    if (keep && scale && ow && oh) {
      const s = Math.min(p.w / ow, p.h / oh);
      S.canvas.getObjects().forEach(o => { o.set({ left: (o.left - ow / 2) * s + p.w / 2, top: (o.top - oh / 2) * s + p.h / 2, scaleX: o.scaleX * s, scaleY: o.scaleY * s }); o.setCoords(); });
      S.canvas.getObjects().filter(o => o.svcRole === "bgimg" || (isImg(o) && o.svcFrame && Math.abs(o.getScaledWidth() - ow * s) < 2)).forEach(o => fillCanvasWith(o));
    }
    S.sizeLbl.textContent = `${p.name} · ${p.w}×${p.h}`;
    fit(); drawZones();
  }
  function applyZoom() {
    const c = S.canvas, w = Math.max(1, Math.round(S.w * S.z)), hh = Math.max(1, Math.round(S.h * S.z));
    c.setDimensions({ width: w, height: hh }); c.setZoom(S.z);
    Object.assign(S.paper.style, { width: w + "px", height: hh + "px" });
    const dpr = window.devicePixelRatio || 1;
    S.guidesC.width = w * dpr; S.guidesC.height = hh * dpr;
    S.zoomLbl.textContent = Math.round(S.z * 100) + "%";
    c.calcOffset(); c.requestRenderAll(); drawZones();
  }
  function fit() {
    const st = S.stage; if (!st || !st.isConnected) return;
    const phone = window.innerWidth < 760, pad = phone ? 30 : 60;
    const aw = Math.max(80, st.clientWidth - pad);
    if (phone) { // the canvas takes the width and stays pinned at the top while the tools scroll under it
      S.z = clamp(Math.min(aw / S.w, (window.innerHeight * .42) / S.h, S.w <= 160 ? 2.5 : 1), .04, 4);
      st.style.height = Math.round(S.h * S.z + pad) + "px";
    } else {
      st.style.height = "";
      const ah = Math.max(80, st.clientHeight - pad);
      S.z = clamp(Math.min(aw / S.w, ah / S.h, S.w <= 160 ? 3 : 1), .04, 4);
    }
    applyZoom();
  }
  function zoomBy(f) { S.manualZoom = true; S.z = clamp(S.z * f, .04, 4); applyZoom(); }
  function drawZones() {
    const p = S.preset; S.zones.replaceChildren();
    if (S.grid) { const g = S.grid / S.w * 100, gv = S.grid / S.h * 100; S.zones.append(el("div", { style: { position: "absolute", inset: "0", backgroundImage: "linear-gradient(to right, rgba(77,163,255,.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(77,163,255,.28) 1px, transparent 1px)", backgroundSize: `${g}% ${gv}%` } })); }
    if (!S.guides || !p?.zones) return;
    for (const zn of p.zones) {
      if (zn.circle) { S.zones.append(el("div", { class: "cs-zone circle", style: { inset: "0" } })); continue; }
      S.zones.append(el("div", { class: "cs-zone" + (zn.cover ? " cover" : ""), style: { left: zn.x / p.w * 100 + "%", top: zn.y / p.h * 100 + "%", width: zn.w / p.w * 100 + "%", height: zn.h / p.h * 100 + "%" } },
        el("span", { text: zn.label })));
    }
  }

  // ---------- snapping ----------
  function snapMove(e) {
    const o = e.target;
    if (S.grid && !e.e?.altKey) { const b0 = o.getBoundingRect(), gx = Math.round(b0.left / S.grid) * S.grid - b0.left, gy = Math.round(b0.top / S.grid) * S.grid - b0.top; o.set({ left: o.left + gx, top: o.top + gy }); o.setCoords(); return; }
    if (!S.snap || e.e?.altKey) return clearGuides();
    const b = o.getBoundingRect(), tol = 7 / S.z, xs = [0, S.w / 2, S.w], ys = [0, S.h / 2, S.h];
    for (const x of S.canvas.getObjects()) {
      if (x === o || !x.visible || (o.type === "activeselection" && o.contains?.(x))) continue;
      const r = x.getBoundingRect(); xs.push(r.left, r.left + r.width / 2, r.left + r.width); ys.push(r.top, r.top + r.height / 2, r.top + r.height);
    }
    const near = (edges, lines) => { let best = null; for (const ed of edges) for (const l of lines) { const d = l - ed; if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, l }; } return best; };
    let bx = near([b.left, b.left + b.width / 2, b.left + b.width], xs), by = near([b.top, b.top + b.height / 2, b.top + b.height], ys);
    // equal spacing: halfway between the nearest thing on each side (left/right, or above/below)
    const others = S.canvas.getObjects().filter(x => x !== o && x.visible && !x.svcFx && !(o.type === "activeselection" && o.contains?.(x))).map(x => x.getBoundingRect())
      .filter(r => r.width < S.w * .9 || r.height < S.h * .9);
    let ex = null, ey = null;
    const overlapsY = r => r.top < b.top + b.height && r.top + r.height > b.top, overlapsX = r => r.left < b.left + b.width && r.left + r.width > b.left;
    const L = others.filter(r => overlapsY(r) && r.left + r.width <= b.left + tol).sort((p, q) => (q.left + q.width) - (p.left + p.width))[0];
    const R = others.filter(r => overlapsY(r) && r.left >= b.left + b.width - tol).sort((p, q) => p.left - q.left)[0];
    if (L && R) { const want = (L.left + L.width + R.left - b.width) / 2, dd = want - b.left; if (Math.abs(dd) <= tol && (!bx || Math.abs(dd) < Math.abs(bx.d))) { bx = null; ex = { d: dd, a: L.left + L.width, b: want, c: want + b.width, e: R.left }; } }
    const T = others.filter(r => overlapsX(r) && r.top + r.height <= b.top + tol).sort((p, q) => (q.top + q.height) - (p.top + p.height))[0];
    const B = others.filter(r => overlapsX(r) && r.top >= b.top + b.height - tol).sort((p, q) => p.top - q.top)[0];
    if (T && B) { const want = (T.top + T.height + B.top - b.height) / 2, dd = want - b.top; if (Math.abs(dd) <= tol && (!by || Math.abs(dd) < Math.abs(by.d))) { by = null; ey = { d: dd, a: T.top + T.height, b: want, c: want + b.height, e: B.top }; } }
    if (bx) o.set({ left: o.left + bx.d }); if (by) o.set({ top: o.top + by.d });
    if (ex) o.set({ left: o.left + ex.d }); if (ey) o.set({ top: o.top + ey.d });
    o.setCoords();
    const g = S.guidesC.getContext("2d"), dpr = window.devicePixelRatio || 1;
    g.setTransform(dpr * S.z, 0, 0, dpr * S.z, 0, 0); g.clearRect(0, 0, S.w, S.h);
    g.strokeStyle = "#ff3ea5"; g.lineWidth = 1 / S.z; g.setLineDash([5 / S.z, 4 / S.z]);
    if (bx) { g.beginPath(); g.moveTo(bx.l, 0); g.lineTo(bx.l, S.h); g.stroke(); }
    if (by) { g.beginPath(); g.moveTo(0, by.l); g.lineTo(S.w, by.l); g.stroke(); }
    // equal-gap markers: two matching arrows in the gaps
    g.setLineDash([]); g.strokeStyle = "#ff3ea5"; g.lineWidth = 2 / S.z;
    const nb = o.getBoundingRect(), cy = nb.top + nb.height / 2, cx = nb.left + nb.width / 2;
    if (ex) [[ex.a, nb.left], [nb.left + nb.width, ex.e]].forEach(([p, q]) => { g.beginPath(); g.moveTo(p, cy); g.lineTo(q, cy); g.moveTo(p, cy - 6 / S.z); g.lineTo(p, cy + 6 / S.z); g.moveTo(q, cy - 6 / S.z); g.lineTo(q, cy + 6 / S.z); g.stroke(); });
    if (ey) [[ey.a, nb.top], [nb.top + nb.height, ey.e]].forEach(([p, q]) => { g.beginPath(); g.moveTo(cx, p); g.lineTo(cx, q); g.moveTo(cx - 6 / S.z, p); g.lineTo(cx + 6 / S.z, p); g.moveTo(cx - 6 / S.z, q); g.lineTo(cx + 6 / S.z, q); g.stroke(); });
  }
  function clearGuides() { const g = S.guidesC?.getContext("2d"); if (g) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S.guidesC.width, S.guidesC.height); } }

  // ---------- history, saving ----------
  const snapshot = () => JSON.stringify(S.canvas.toObject(CUSTOM));
  function commit(initial) {
    if (S.loading) return;
    if (S.play) stopPlay(); // a preview frame must never end up in the history or a save
    if (S.crop) return;     // nor a half-done crop
    const snap = snapshot();
    if (S.hist[S.hi] === snap) return;
    S.hist = S.hist.slice(0, S.hi + 1); S.hist.push(snap);
    if (S.hist.length > 80) S.hist.shift();
    S.hi = S.hist.length - 1;
    updateUndo();
    if (!initial) markDirty();
    S.empty.textContent = S.canvas.getObjects().length ? "" : "Pick a template, add text, or drop a picture here";
    drawLayersIfOpen(); previewSoon();
  }
  function commitSoon() { clearTimeout(S.cT); S.cT = setTimeout(() => commit(), 300); }
  function updateUndo() { S.undoB.disabled = S.hi <= 0; S.redoB.disabled = S.hi >= S.hist.length - 1; }
  async function restore(i) {
    S.loading = true;
    try { await S.canvas.loadFromJSON(S.hist[i]); await fontsFor(S.canvas.getObjects()); players.clear(); await attachAllGifs(); } finally { S.loading = false; }
    S.hi = i; updateUndo(); applyZoom(); markDirty(); drawProps(); drawLayersIfOpen(); previewSoon();
  }
  function undo() { if (S.hi > 0) restore(S.hi - 1); }
  function redo() { if (S.hi < S.hist.length - 1) restore(S.hi + 1); }
  function docOf() { return JSON.stringify({ v: 1, w: S.w, h: S.h, preset: S.preset.id, fonts: S.fonts || {}, canvas: S.canvas.toObject(CUSTOM) }); }
  async function loadDoc(raw) {
    const d = typeof raw === "string" ? JSON.parse(raw) : raw;
    const p = PRESET[d.preset] ?? { id: "custom", name: "Custom", w: d.w, h: d.h, pv: "post" };
    S.fonts = {};
    for (const [name, data] of Object.entries(d.fonts || {})) await registerFont(name, data).catch(() => {});
    await setSize({ ...p, w: d.w, h: d.h }, { keep: false });
    S.loading = true;
    try { await S.canvas.loadFromJSON(d.canvas); await fontsFor(S.canvas.getObjects()); players.clear(); await attachAllGifs(); } finally { S.loading = false; }
    S.hist = []; S.hi = -1; commit(true); applyZoom(); drawProps(); S.dirty = false;
  }
  function setSave(text, kind) { S.saveLbl.textContent = text; S.saveLbl.className = "cs-save" + (kind ? " " + kind : ""); }
  function markDirty() {
    S.dirty = true;
    try { localStorage.setItem(DRAFT, JSON.stringify({ id: S.id, name: S.name, doc: docOf() })); } catch { /* too big for this browser's storage; the account copy still works */ }
    if (!S.signedIn) { setSave("Saved in this browser"); return; }
    setSave("Saving…"); clearTimeout(S.saveT); S.saveT = setTimeout(() => saveNow(), 2500);
  }
  function thumb() {
    const m = Math.min(1, 360 / Math.max(S.w, S.h));
    return exportURL({ format: "jpeg", quality: .72, scale: m, bg: "#0f1724" });
  }
  async function saveNow(quiet) {
    if (!S.signedIn) { if (!quiet) S.toast("Sign in to keep designs on your account. This one is saved in this browser for now."); return; }
    clearTimeout(S.saveT);
    if (S.saving) { S.saveAgain = true; return; }
    if (S.play) { S.saveT = setTimeout(() => saveNow(quiet), 1500); return; } // never save a frame from the middle of a preview
    if (Date.now() - (S.lastSave || 0) < 1000) { clearTimeout(S.saveT); S.saveT = setTimeout(() => saveNow(quiet), 1100); return; }
    S.saving = true;
    try {
      const r = await S.api("/api/studio/project", { id: S.id, name: S.name, w: S.w, h: S.h, preset: S.preset.id, doc: docOf(), thumb: thumb() });
      S.id = r.id; S.dirty = false;
      try { localStorage.setItem(DRAFT, JSON.stringify({ id: S.id, name: S.name, doc: docOf() })); } catch { /* fine */ }
      setSave("✓ Saved to your account", "ok");
    } catch (e) {
      if (/slow down/i.test(e.message)) { setSave("Saving…"); S.saveT = setTimeout(() => saveNow(true), 2500); }
      else setSave("Couldn't save: " + e.message, "bad");
    }
    finally { S.saving = false; S.lastSave = Date.now(); if (S.saveAgain) { S.saveAgain = false; clearTimeout(S.saveT); S.saveT = setTimeout(() => saveNow(true), 1200); } }
  }
  async function openProject(id) {
    const { project } = await S.api("/api/studio/project?id=" + encodeURIComponent(id));
    S.id = project.id; S.name = project.name; S.nameIn.value = project.name;
    await loadDoc(project.doc);
    setSave("✓ Saved to your account", "ok");
  }

  // ---------- export ----------
  function exportURL({ format = "png", quality = .92, scale = 1, bg = null } = {}) {
    const c = S.canvas, old = c.backgroundColor;
    const active = c.getActiveObject(); if (active?.isEditing) active.exitEditing();
    if (bg && (!old || format === "jpeg")) c.backgroundColor = old || bg;
    try { return c.toDataURL({ format, quality, multiplier: scale / S.z, enableRetinaScaling: false }); }
    finally { c.backgroundColor = old; }
  }
  /** Every size in the size pack, with a tick box each (all ticked). */
  function packTargets() {
    const groups = [
      { name: "Discord", folder: "discord", items: [["Server icon", 512, 512, "server-icon"], ["Server banner", 960, 540, "server-banner"], ["Invite background", 1920, 1080, "invite-background"], ["Emoji", 128, 128, "emoji", true], ["Sticker", 320, 320, "sticker", true], ["Post image", 1200, 675, "post"], ["Event cover", 800, 320, "event-cover"], ["Profile banner", 680, 240, "profile-banner"]] },
      { name: "Twitch", folder: "twitch", items: [["Offline screen", 1920, 1080, "offline"], ["Panel", 320, 160, "panel"], ["Profile banner", 1200, 480, "profile-banner"], ["Emote", 112, 112, "emote", true]] },
      { name: "YouTube", folder: "youtube", items: [["Thumbnail", 1280, 720, "thumbnail"], ["Channel banner", 2560, 1440, "channel-banner"]] },
      { name: "X and more", folder: "social", items: [["X post", 1600, 900, "x-post"], ["X header", 1500, 500, "x-header"], ["Square post", 1080, 1080, "square"], ["Story", 1080, 1920, "story"]] }
    ].map(g => ({ name: g.name, items: g.items.map(([name, w, h, file, clear]) => ({ name, w, h, file, clear: Boolean(clear), folder: g.folder, box: el("input", { type: "checkbox", checked: true, "aria-label": `${g.name} ${name}` }) })) }));
    return { groups, all: groups.flatMap(g => g.items) };
  }
  /** The design in another shape: "cover" crops the edges; "fit" keeps all of it and fills the rest with a soft, blurred copy. */
  async function renderFit(tw, th, mode = "fit", mime = "image/png", quality = .9) {
    if (mode === "cover" || Math.abs(tw / th - S.w / S.h) < .01) return renderTo(tw, th, mime, quality);
    const src = new Image(); src.src = exportURL({ format: "png", scale: Math.min(2, Math.max(tw / S.w, th / S.h)) }); await src.decode();
    const c = document.createElement("canvas"); c.width = tw; c.height = th;
    const x = c.getContext("2d");
    if (mime === "image/jpeg") { x.fillStyle = "#0f1724"; x.fillRect(0, 0, tw, th); }
    const cs = Math.max(tw / src.width, th / src.height);
    if (S.canvas.backgroundColor) { x.save(); x.filter = `blur(${Math.round(Math.max(tw, th) / 40)}px) brightness(.7)`; x.drawImage(src, (tw - src.width * cs) / 2, (th - src.height * cs) / 2, src.width * cs, src.height * cs); x.restore(); }
    const fs = Math.min(tw / src.width, th / src.height);
    x.imageSmoothingQuality = "high"; x.drawImage(src, (tw - src.width * fs) / 2, (th - src.height * fs) / 2, src.width * fs, src.height * fs);
    return c.toDataURL(mime, quality);
  }
  /** The design drawn into a set size (cropped to fill, like a cover photo). */
  async function renderTo(tw, th, mime = "image/png", quality = .9) {
    const src = new Image(); src.src = exportURL({ format: "png", scale: Math.min(1, Math.max(tw / S.w, th / S.h) * 1.001) });
    await src.decode();
    const c = document.createElement("canvas"); c.width = tw; c.height = th;
    const x = c.getContext("2d");
    if (mime === "image/jpeg") { x.fillStyle = typeof S.canvas.backgroundColor === "string" && S.canvas.backgroundColor ? S.canvas.backgroundColor : "#0f1724"; x.fillRect(0, 0, tw, th); }
    const s = Math.max(tw / src.width, th / src.height), dw = src.width * s, dh = src.height * s;
    x.imageSmoothingQuality = "high"; x.drawImage(src, (tw - dw) / 2, (th - dh) / 2, dw, dh);
    return c.toDataURL(mime, quality);
  }
  const fileName = ext => `${(S.name || "design").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "design"}.${ext}`;
  function download(url, name) { const a = document.createElement("a"); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); }
  function quickDownload() { download(exportURL({ format: "png" }), fileName("png")); }

  // ---------- adding things ----------
  function place(o, { select = true } = {}) {
    if (o.left === undefined || (o.left === 0 && o.top === 0)) o.set({ left: S.w / 2, top: S.h / 2 });
    S.canvas.add(o);
    if (select) { S.canvas.setActiveObject(o); }
    S.canvas.requestRenderAll();
    return o;
  }
  async function addText(text, { size = 72, font = "Montserrat", weight = 800, color = "#ffffff", role: _role, ...more } = {}) {
    await fontReady(font, weight);
    const width = Math.min(S.w * .85, Math.max(size * 2, text.length * size * .62));
    const t = new F.Textbox(text, { left: S.w / 2, top: S.h / 2, width, fontSize: size, fontFamily: font, fontWeight: weight, fill: color, textAlign: "center", lineHeight: 1.05, splitByGrapheme: false, ...more });
    return place(t);
  }
  function shapeOf(kind, size, fill = "#4da3ff") {
    const r = size / 2, base = { fill, left: S.w / 2, top: S.h / 2, strokeUniform: true };
    switch (kind) {
      case "rect": return new F.Rect({ ...base, width: size * 1.4, height: size, svcName: "Rectangle" });
      case "round": return new F.Rect({ ...base, width: size * 1.4, height: size, rx: size * .18, ry: size * .18, svcName: "Rounded box" });
      case "pill": return new F.Rect({ ...base, width: size * 2, height: size * .6, rx: size * .3, ry: size * .3, svcName: "Pill" });
      case "circle": return new F.Circle({ ...base, radius: r, svcName: "Circle" });
      case "triangle": return new F.Triangle({ ...base, width: size, height: size * .9, svcName: "Triangle" });
      case "star": return new F.Polygon(starPoints(5, r, r * .45), { ...base, svcName: "Star" });
      case "burst": return new F.Polygon(starPoints(16, r, r * .82), { ...base, svcName: "Burst" });
      case "hex": return new F.Polygon(polyPoints(6, r), { ...base, svcName: "Hexagon" });
      case "diamond": return new F.Polygon(polyPoints(4, r), { ...base, svcName: "Diamond" });
      case "line": return new F.Rect({ ...base, width: size * 2, height: Math.max(4, size * .05), svcName: "Line" });
      case "arrow": return new F.Path("M0 35 H60 V10 L100 50 L60 90 V65 H0 Z", { ...base, scaleX: size / 100, scaleY: size / 100, svcName: "Arrow" });
      case "heart": return new F.Path("M50 88 C20 65 2 48 2 28 C2 12 15 2 28 2 C38 2 46 8 50 16 C54 8 62 2 72 2 C85 2 98 12 98 28 C98 48 80 65 50 88 Z", { ...base, scaleX: size / 100, scaleY: size / 100, svcName: "Heart" });
      case "bubble": return new F.Path("M12 4 H88 Q96 4 96 12 V62 Q96 70 88 70 H40 L20 92 L24 70 H12 Q4 70 4 62 V12 Q4 4 12 4 Z", { ...base, scaleX: size / 100, scaleY: size / 100, svcName: "Speech bubble" });
      case "ring": return new F.Circle({ ...base, radius: r, fill: "", stroke: fill, strokeWidth: Math.max(4, size * .08), svcName: "Ring" });
      default: return new F.Rect({ ...base, width: size, height: size });
    }
  }
  /** Shrinks big pictures before they go in, so designs stay quick to save and open. */
  function shrink(img, max = 2000) {
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    const x = c.getContext("2d"); x.drawImage(img, 0, 0, c.width, c.height);
    let alpha = false;
    try { const d = x.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4 * 7) if (d[i] < 250) { alpha = true; break; } } catch { alpha = true; }
    const webp = c.toDataURL("image/webp", .9);
    if (webp.startsWith("data:image/webp")) return webp;
    return alpha ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", .9);
  }
  async function addFile(file) {
    if (file.size > 25 * 1024 * 1024) { S.toast("That picture is over 25 MB. Try a smaller one.", "error"); return; }
    const url = URL.createObjectURL(file);
    try {
      const im = new Image(); im.src = url; await im.decode();
      const gif = file.type === "image/gif";
      if (gif && file.size > 4 * 1024 * 1024) { S.toast("GIFs can be up to 4 MB here. Try a shorter or smaller one.", "error"); return; }
      const data = gif ? await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); }) : shrink(im);
      const o = await F.FabricImage.fromURL(data);
      if (gif) { o.svcGif = data; if (!root.ImageDecoder) S.toast("This browser can't play GIFs in the editor, so it shows the first frame. Chrome, Edge and Firefox can."); }
      fitInside(o, S.w * .7, S.h * .7); o.svcName = file.name.replace(/\.[a-z]+$/i, "").slice(0, 40) || "Picture";
      place(o);
      if (o.svcGif) { await attachGif(o); S.canvas.requestRenderAll(); commit(); }
    } catch { S.toast("That file didn't open as a picture.", "error"); }
    finally { URL.revokeObjectURL(url); }
  }
  async function addImageUrl(u, opts = {}) {
    try {
      const o = await F.FabricImage.fromURL(/^https:/.test(u) ? art(u) : u, { crossOrigin: "anonymous" });
      if (!o.width) throw new Error("empty");
      fitInside(o, S.w * (opts.size ?? .7), S.h * (opts.size ?? .7)); o.svcName = opts.name || "Picture";
      if (opts.fill) fillCanvasWith(o);
      place(o);
      if (opts.fill) { S.canvas.sendObjectToBack(o); commit(); }
      return o;
    } catch { S.toast("That picture couldn't be loaded.", "error"); return null; }
  }
  function fitInside(o, bw, bh) { const s = Math.min(bw / o.width, bh / o.height, 1e9); o.set({ scaleX: s, scaleY: s }); }
  const natural = o => { const e = o.getElement(); return { w: e.naturalWidth || e.width, h: e.naturalHeight || e.height }; };
  /** Crops a picture to fill a frame (fx/fy pick which part shows, 0 to 1). */
  function cover(o, fw, fh, fx = .5, fy = .5) {
    const n = natural(o), s = Math.max(fw / n.w, fh / n.h), cw = fw / s, ch = fh / s;
    o.set({ cropX: (n.w - cw) * fx, cropY: (n.h - ch) * fy, width: cw, height: ch, scaleX: s, scaleY: s, svcFrame: { w: fw, h: fh, fx, fy } });
    o.setCoords();
  }
  function fillCanvasWith(o) { cover(o, S.w, S.h, o.svcFrame?.fx ?? .5, o.svcFrame?.fy ?? .5); o.set({ left: S.w / 2, top: S.h / 2, angle: 0 }); o.setCoords(); }

  // ---------- templates: building and refilling ----------
  async function loadImg(srcs) {
    for (const s of srcs) {
      if (!s) continue;
      try { const o = await F.FabricImage.fromURL(art(s), { crossOrigin: "anonymous" }); if (o.width > 2) return o; } catch { /* try the next one */ }
    }
    return null;
  }
  function gameData(g) {
    if (!g) return SAMPLE;
    const by = k => g.pics.find(p => p.kind === k)?.url;
    return { ...g, art: { hero: by("hero"), header: by("header"), capsule: by("capsule"), logo: by("logo"), portrait: by("portrait"), background: by("background"), shots: g.pics.filter(p => p.kind === "shot").map(p => p.url) } };
  }
  async function colorsFor(g) {
    if (!g) return { accent: "#4da3ff", accent2: "#ffd60a", dark: "#0b0f19" };
    if (S.colors?.appid === g.appid) return S.colors;
    const o = await loadImg([g.art.header, g.art.capsule, g.art.hero]);
    const p = (o && paletteOf(o.getElement())) || { accent: "#4da3ff", accent2: "#ffd60a", dark: "#0b0f19" };
    S.colors = { ...p, appid: g.appid };
    return S.colors;
  }
  async function partOf(p, ctx) {
    const common = { opacity: p.opacity ?? 1, angle: p.angle ?? 0, svcRole: p.role, svcName: p.name };
    const sh = p.shadow ? new F.Shadow({ color: p.shadow.color, blur: p.shadow.blur ?? 0, offsetX: p.shadow.x ?? 0, offsetY: p.shadow.y ?? 0 }) : null;
    if (p.t === "rect") return new F.Rect({ ...common, left: p.x + p.w / 2, top: p.y + p.h / 2, width: p.w, height: p.h, rx: p.rx ?? 0, ry: p.rx ?? 0, fill: gradient(p.fill), stroke: p.stroke ?? null, strokeWidth: p.sw ?? 0, strokeUniform: true, shadow: sh });
    if (p.t === "circle") return new F.Circle({ ...common, left: p.cx, top: p.cy, radius: p.r, fill: gradient(p.fill), stroke: p.stroke ?? null, strokeWidth: p.sw ?? 0, shadow: sh });
    if (p.t === "star") return new F.Polygon(starPoints(p.n ?? 5, p.R, p.r), { ...common, left: p.cx, top: p.cy, fill: gradient(p.fill), stroke: p.stroke ?? null, strokeWidth: p.sw ?? 0, strokeLineJoin: "round", shadow: sh, svcName: p.name ?? "Star" });
    if (p.t === "shape") { const o = shapeOf(p.kind, p.size, p.fill); o.set({ ...common, left: p.cx, top: p.cy, stroke: p.stroke ?? null, strokeWidth: p.sw ?? 0, strokeLineJoin: "round", shadow: sh }); return o; }
    if (p.t === "text" || p.t === "emoji") {
      if (p.t === "text" && !p.text) return null;
      const font = p.font ?? "Inter"; await fontReady(font, p.weight ?? 400);
      const t = new F.Textbox(p.text, { ...common, fontFamily: p.t === "emoji" ? "Inter" : font, fontWeight: p.weight ?? 400, fontSize: p.size, fill: gradient(p.color ?? "#fff"), width: p.w ?? p.size * 1.4,
        textAlign: p.align ?? (p.t === "emoji" ? "center" : "left"), lineHeight: p.lh ?? 1.08, charSpacing: p.spacing ?? 0, stroke: p.stroke ?? null, strokeWidth: p.sw ?? 0, paintFirst: "stroke",
        strokeLineJoin: "round", linethrough: Boolean(p.strike), shadow: sh, originX: p.t === "emoji" ? "center" : "left", originY: p.t === "emoji" ? "center" : "top", left: p.x, top: p.y });
      t.initDimensions();
      // keep the text where the template meant, but turn the anchor into the middle like everything else
      const c = t.getCenterPoint(); t.set({ originX: "center", originY: "center" }); t.setPositionByOrigin(c, "center", "center");
      if (!p.align && t.textAlign === "left" && p.t === "text") t.set({ textAlign: "left" });
      return t;
    }
    if (p.t === "img") {
      const o = await loadImg(p.srcs || []);
      if (!o) return new F.Rect({ ...common, left: p.x + p.w / 2, top: p.y + p.h / 2, width: p.w, height: p.h, rx: p.rx ?? 0, ry: p.rx ?? 0, fill: gradient({ angle: 135, stops: [[0, ctx.c.accent + "55"], [1, ctx.c.dark]] }), svcName: "Picture spot", svcRole: p.role });
      cover(o, p.w, p.h);
      o.set({ ...common, left: p.x + p.w / 2, top: p.y + p.h / 2, shadow: sh, svcName: p.name ?? "Game art" });
      if (p.rx) setMask(o, "rounded", p.rx);
      if (p.mask) setMask(o, p.mask);
      if (p.filters) { setFilters(o, p.filters); }
      return o;
    }
    if (p.t === "logo") {
      if (!p.src) return null;
      const o = await loadImg([p.src]);
      if (!o) return null;
      const s = Math.min(p.w / o.width, p.h / o.height);
      o.set({ scaleX: s, scaleY: s, svcRole: "logo", svcName: "Game logo", left: p.align === "left" ? p.x + o.width * s / 2 : p.x + p.w / 2, top: p.y + p.h / 2, shadow: new F.Shadow({ color: "#000a", blur: 24, offsetY: 6 }) });
      return o;
    }
    return null;
  }
  async function applyTemplate(tpl, { ask = true, colors = null } = {}) {
    const p = PRESET[tpl.preset];
    if (ask && S.canvas.getObjects().length && !confirm("Replace what's on the canvas with this template? (Undo brings it back.)")) return;
    S.drawer.classList.add("busy");
    try {
      const g = gameData(S.game), c = { ...(await colorsFor(S.game ? g : null)), ...(colors || {}) };
      const ctx = { w: p.w, h: p.h, g, c, server: S.server, free: S.free };
      const spec = tpl.build(ctx);
      S.tplId = tpl.id;
      await setSize(p, { keep: false });
      S.loading = true;
      S.canvas.clear();
      S.canvas.backgroundColor = spec.bg ? gradient(spec.bg) : "";
      const objs = [];
      for (const part of spec.parts) { const o = await partOf(part, ctx); if (o) objs.push(o); }
      if (objs.some(o => o.svcRole === "logo")) objs.filter(o => o.svcRole === "title" && (o.fontSize ?? 0) >= 60).forEach(o => o.set({ visible: false }));
      objs.forEach(o => S.canvas.add(o));
      // a name the studio gave it ("Template · Game") follows the template; a name they typed themselves stays
      const autoName = S.name === "Untitled design" || /\(remix\)$/.test(S.name) === false && T.some(t => S.name === t.name || S.name.startsWith(t.name + " · "));
      if (autoName) { S.name = tpl.name + (S.game ? " · " + S.game.name : ""); S.nameIn.value = S.name; }
    } finally { S.loading = false; S.drawer.classList.remove("busy"); }
    S.canvas.requestRenderAll(); fit(); commit(); drawProps();
    if (window.innerWidth < 760) S.stage.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  /** Puts the picked game into the design you already have: its art, logo, name, price and dates. */
  async function swapGame() {
    if (!S.game) return;
    const g = gameData(S.game), objs = S.canvas.getObjects();
    const priced = g.price && !g.price.free;
    const set = (role, text) => objs.filter(o => o.svcRole === role && isText(o)).forEach(o => { if (text === null) return; o.set({ text }); o.initDimensions?.(); });
    S.loading = true;
    try {
      set("title", g.name);
      if (priced) { set("price", money(g.price.now, g.price.currency)); set("regular", g.price.regular ? "was " + money(g.price.regular, g.price.currency) : ""); set("low", g.price.low ? "Lowest ever: " + money(g.price.low, g.price.currency) : ""); set("cut", "-" + (g.price.cut ?? 0) + "%"); }
      else if (g.price?.free) set("price", "FREE");
      set("genres", (g.genres || []).join("  ·  "));
      set("release", g.release || ""); set("dev", g.dev ? "by " + g.dev : ""); set("blurb", g.blurb || "");
      for (const o of objs.filter(x => x.svcRole === "storeqr" && x.svcQR)) await redoQR(o, { ...o.svcQR, text: g.url });
      for (const o of objs.filter(x => x.svcRole === "art")) {
        const fresh = await loadImg(isImg(o) && o.width / o.height < .8 ? [g.art.portrait, ...wide(g)] : wide(g));
        if (!fresh) continue;
        const fw = o.svcFrame?.w ?? o.getScaledWidth(), fh = o.svcFrame?.h ?? o.getScaledHeight();
        cover(fresh, fw, fh);
        fresh.set({ left: o.left, top: o.top, angle: o.angle, opacity: o.opacity, shadow: o.shadow, clipPath: isImg(o) ? o.clipPath : null, filters: isImg(o) ? o.filters : [], globalCompositeOperation: o.globalCompositeOperation, svcRole: "art", svcName: o.svcName === "Picture spot" ? "Game art" : o.svcName, svcMask: o.svcMask });
        if (fresh.filters?.length) fresh.applyFilters();
        const i = S.canvas.getObjects().indexOf(o); S.canvas.remove(o); S.canvas.insertAt(i, fresh);
      }
      const logos = objs.filter(x => x.svcRole === "logo");
      for (const o of logos) {
        const fresh = await loadImg([g.art.logo]);
        const titles = S.canvas.getObjects().filter(x => x.svcRole === "title");
        if (!fresh) { S.canvas.remove(o); titles.forEach(t => t.set({ visible: true })); continue; }
        const bw = o.getScaledWidth(), bh = o.getScaledHeight(), s = Math.min(bw / fresh.width, bh / fresh.height) || 1;
        fresh.set({ left: o.left, top: o.top, scaleX: s, scaleY: s, shadow: o.shadow, opacity: o.opacity, svcRole: "logo", svcName: "Game logo" });
        const i = S.canvas.getObjects().indexOf(o); S.canvas.remove(o); S.canvas.insertAt(i, fresh);
      }
    } finally { S.loading = false; }
    S.canvas.requestRenderAll(); commit(); drawProps();
    S.toast(`Swapped in ${g.name}.`);
  }

  // ---------- selection tools ----------
  const sel = () => S.canvas.getActiveObject();
  const selList = () => { const a = sel(); return !a ? [] : a.type === "activeselection" ? a.getObjects() : [a]; };
  async function duplicate() {
    const a = sel(); if (!a) return;
    const c = await a.clone(CUSTOM);
    S.canvas.discardActiveObject();
    c.set({ left: c.left + 24, top: c.top + 24 });
    if (c.type === "activeselection") { c.canvas = S.canvas; c.forEachObject(o => S.canvas.add(o)); c.setCoords(); } else S.canvas.add(c);
    S.canvas.setActiveObject(c); S.canvas.requestRenderAll(); commit(); attachAllGifs();
  }
  async function copySel() { S.clip = await Promise.all(selList().map(o => o.clone(CUSTOM))); }
  async function pasteSel() {
    const made = await Promise.all(S.clip.map(o => o.clone(CUSTOM)));
    S.canvas.discardActiveObject();
    made.forEach(o => { o.set({ left: o.left + 24, top: o.top + 24 }); S.canvas.add(o); });
    S.clip = made;
    if (made.length === 1) S.canvas.setActiveObject(made[0]); else if (made.length) S.canvas.setActiveObject(new F.ActiveSelection(made, { canvas: S.canvas }));
    S.canvas.requestRenderAll(); commit(); attachAllGifs();
  }
  function removeSel() { const l = selList(); if (!l.length) return; S.canvas.discardActiveObject(); S.loading = true; l.forEach(o => S.canvas.remove(o)); S.loading = false; S.canvas.requestRenderAll(); commit(); drawProps(); }
  function group() {
    const a = sel(); if (!a || a.type !== "activeselection") return;
    const objs = a.getObjects(); S.canvas.discardActiveObject();
    S.loading = true; objs.forEach(o => S.canvas.remove(o));
    const g = new F.Group(objs, { svcName: "Group" }); S.canvas.add(g); S.loading = false;
    S.canvas.setActiveObject(g); S.canvas.requestRenderAll(); commit();
  }
  function ungroup() {
    const a = sel(); if (!a || a.type !== "group") return;
    S.loading = true;
    const i = S.canvas.getObjects().indexOf(a);
    const objs = a.removeAll(); S.canvas.remove(a);
    objs.forEach((o, n) => S.canvas.insertAt(i + n, o)); S.loading = false;
    S.canvas.setActiveObject(new F.ActiveSelection(objs, { canvas: S.canvas })); S.canvas.requestRenderAll(); commit();
  }
  function align(how) {
    const l = selList(); if (!l.length) return;
    const a = sel(), multi = l.length > 1;
    const box = multi ? a.getBoundingRect() : { left: 0, top: 0, width: S.w, height: S.h };
    if (multi) { const objs = l; S.canvas.discardActiveObject(); objs.forEach(o => alignOne(o, how, box)); S.canvas.setActiveObject(new F.ActiveSelection(objs, { canvas: S.canvas })); }
    else alignOne(a, how, box);
    S.canvas.requestRenderAll(); commit(); refreshProps();
  }
  function alignOne(o, how, box) {
    const r = o.getBoundingRect(), cx = o.left - (r.left + r.width / 2), cy = o.top - (r.top + r.height / 2);
    if (how === "left") o.set({ left: box.left + r.width / 2 + cx });
    if (how === "center") o.set({ left: box.left + box.width / 2 + cx });
    if (how === "right") o.set({ left: box.left + box.width - r.width / 2 + cx });
    if (how === "top") o.set({ top: box.top + r.height / 2 + cy });
    if (how === "middle") o.set({ top: box.top + box.height / 2 + cy });
    if (how === "bottom") o.set({ top: box.top + box.height - r.height / 2 + cy });
    o.setCoords();
  }
  function arrange(how) {
    const a = sel(); if (!a) return;
    const c = S.canvas;
    ({ front: () => c.bringObjectToFront(a), forward: () => c.bringObjectForward(a), backward: () => c.sendObjectBackwards(a), back: () => c.sendObjectToBack(a) })[how]();
    c.requestRenderAll(); commit();
  }
  function setLock(o, on) {
    o.set({ svcLocked: on, selectable: !on, evented: !on, lockMovementX: on, lockMovementY: on, lockScalingX: on, lockScalingY: on, lockRotation: on, hasControls: !on });
    if (on && S.canvas.getActiveObject() === o) S.canvas.discardActiveObject();
    S.canvas.requestRenderAll(); commit(); drawProps();
  }
  function setMask(o, kind, rx) {
    const w = o.width, hh = o.height, m = Math.min(w, hh);
    o.svcMask = kind;
    o.clipPath = kind === "circle" ? new F.Circle({ radius: m / 2, originX: "center", originY: "center" })
      : kind === "rounded" ? new F.Rect({ width: w, height: hh, rx: (rx ?? m * .08) / (o.scaleX || 1), ry: (rx ?? m * .08) / (o.scaleX || 1), originX: "center", originY: "center" })
      : kind === "hex" ? new F.Polygon(polyPoints(6, m / 2), { originX: "center", originY: "center" })
      : kind === "star" ? new F.Polygon(starPoints(5, m / 2, m / 4.4), { originX: "center", originY: "center" })
      : null;
    o.dirty = true;
  }
  function setFilters(o, f) {
    const list = [];
    if (f.brightness) list.push(new F.filters.Brightness({ brightness: f.brightness }));
    if (f.contrast) list.push(new F.filters.Contrast({ contrast: f.contrast }));
    if (f.saturation) list.push(new F.filters.Saturation({ saturation: f.saturation }));
    if (f.hue) list.push(new F.filters.HueRotation({ rotation: f.hue }));
    if (f.blur) list.push(new F.filters.Blur({ blur: f.blur }));
    if (f.gray) list.push(new F.filters.Grayscale());
    if (f.tint && f.tintAmt) list.push(new F.filters.BlendColor({ color: f.tint, mode: "tint", alpha: f.tintAmt }));
    if (f.remove) list.push(new F.filters.RemoveColor({ color: f.remove, distance: f.removeDist ?? .12 }));
    o.filters = list; o.svcFilters = f; o.applyFilters();
  }
  function filtersOf(o) {
    const f = {};
    for (const x of o.filters || []) {
      if (x.type === "Brightness") f.brightness = x.brightness; if (x.type === "Contrast") f.contrast = x.contrast; if (x.type === "Saturation") f.saturation = x.saturation;
      if (x.type === "HueRotation") f.hue = x.rotation; if (x.type === "Blur") f.blur = x.blur; if (x.type === "Grayscale") f.gray = true;
      if (x.type === "BlendColor") { f.tint = x.color; f.tintAmt = x.alpha; } if (x.type === "RemoveColor") { f.remove = x.color; f.removeDist = x.distance; }
    }
    return f;
  }


  // ---------- extras: effects, QR codes, server cards, game details, fonts, curves, borders ----------
  const imgFrom = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  function tile(w, hh, draw) { const c = document.createElement("canvas"); c.width = w; c.height = hh; draw(c.getContext("2d"), w, hh); return c.toDataURL("image/png"); }
  async function patternRect(src, opts) {
    const im = await imgFrom(src);
    return new F.Rect({ left: S.w / 2, top: S.h / 2, width: S.w, height: S.h, fill: new F.Pattern({ source: im, repeat: "repeat" }), ...opts });
  }
  async function addEffect(kind) {
    const acc = S.colors?.accent || "#4da3ff";
    let o;
    if (kind === "grain") o = await patternRect(tile(200, 200, (x, w, hh) => { const d = x.createImageData(w, hh); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 70; } x.putImageData(d, 0, 0); }), { globalCompositeOperation: "overlay", opacity: .6, svcName: "Film grain" });
    else if (kind === "scan") o = await patternRect(tile(4, 4, x => { x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(0, 0, 4, 2); }), { globalCompositeOperation: "multiply", opacity: .35, svcName: "Scanlines" });
    else if (kind === "halftone") o = await patternRect(tile(14, 14, x => { x.fillStyle = "rgba(0,0,0,.6)"; x.beginPath(); x.arc(7, 7, 3, 0, Math.PI * 2); x.fill(); }), { globalCompositeOperation: "multiply", opacity: .3, svcName: "Halftone dots" });
    else if (kind === "vignette") o = new F.Rect({ left: S.w / 2, top: S.h / 2, width: S.w, height: S.h, fill: new F.Gradient({ type: "radial", gradientUnits: "percentage", coords: { x1: .5, y1: .5, r1: .25, x2: .5, y2: .5, r2: .75 }, colorStops: [{ offset: 0, color: "rgba(0,0,0,0)" }, { offset: 1, color: "rgba(0,0,0,.85)" }] }), opacity: .8, svcName: "Vignette" });
    else if (kind === "leak") o = new F.Rect({ left: S.w / 2, top: S.h / 2, width: S.w, height: S.h, fill: new F.Gradient({ type: "radial", gradientUnits: "percentage", coords: { x1: 0, y1: 0, r1: 0, x2: 0, y2: 0, r2: .9 }, colorStops: [{ offset: 0, color: "rgba(255,170,60,.95)" }, { offset: .45, color: "rgba(255,60,90,.45)" }, { offset: 1, color: "rgba(255,60,90,0)" }] }), globalCompositeOperation: "screen", opacity: .75, svcName: "Light leak" });
    else if (kind === "orb") { const r = Math.min(S.w, S.h) * .45; o = new F.Circle({ left: S.w * .7, top: S.h * .35, radius: r, fill: gradient({ radial: true, stops: [[0, acc + "cc"], [1, acc + "00"]] }), globalCompositeOperation: "screen", svcName: "Glow" }); }
    else if (kind === "fade") o = new F.Rect({ left: S.w / 2, top: S.h / 2, width: S.w, height: S.h, fill: gradient({ angle: 180, stops: [[0, "#00000000"], [.55, "#00000000"], [1, "#000000e0"]] }), svcName: "Dark fade" });
    else if (kind === "wash") o = new F.Rect({ left: S.w / 2, top: S.h / 2, width: S.w, height: S.h, fill: acc, globalCompositeOperation: "color", opacity: .45, svcName: "Color wash" });
    if (!o) return;
    o.svcFx = kind;
    place(o, { select: false });
    // effects cover everything, so they don't catch clicks meant for things underneath (pick them in Layers)
    o.set({ svcLocked: true, selectable: false, evented: false, lockMovementX: true, lockMovementY: true, lockScalingX: true, lockScalingY: true, lockRotation: true, hasControls: false });
    S.canvas.requestRenderAll(); commit();
    S.toast(`Added ${o.svcName}. It's locked so you can still click what's under it. Open Layers to change it.`);
  }

  async function qrURL(text, fg = "#000000", bg = "#ffffff") {
    if (!root.qrcode) await addScript("/studio/qrcode.js");
    const q = root.qrcode(0, "M"); q.addData(unescape(encodeURIComponent(text))); q.make();
    const n = q.getModuleCount(), m = 12, pad = 2;
    return tile((n + pad * 2) * m, (n + pad * 2) * m, (x, w, hh) => {
      if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, hh); }
      x.fillStyle = fg;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect((c + pad) * m, (r + pad) * m, m, m);
    });
  }
  async function addQR(text, opts = {}) {
    try {
      const o = await F.FabricImage.fromURL(await qrURL(text));
      const s = Math.min(S.w, S.h) * .32 / o.width;
      o.set({ scaleX: s, scaleY: s, svcQR: { text, fg: "#000000", bg: "#ffffff" }, svcName: "QR code", svcRole: opts.role, imageSmoothing: false });
      return place(o);
    } catch { S.toast("That's too long for a QR code. Try a shorter link.", "error"); return null; }
  }
  async function redoQR(o, q) {
    const w = o.getScaledWidth();
    await o.setSrc(await qrURL(q.text, q.fg, q.bg));
    o.set({ scaleX: w / o.width, scaleY: w / o.width, svcQR: q }); o.setCoords(); S.canvas.requestRenderAll(); commit();
  }
  function qrProps(o) {
    const q = { ...o.svcQR };
    const t = el("input", { type: "text", value: q.text, "aria-label": "QR code link" });
    const fg = el("input", { type: "color", value: hexOf(q.fg) }), bg = el("input", { type: "color", value: hexOf(q.bg || "#ffffff") });
    const clear = el("input", { type: "checkbox", checked: !q.bg });
    const go = () => redoQR(o, { text: t.value.trim() || q.text, fg: fg.value, bg: clear.checked ? "" : bg.value }).catch(() => S.toast("That's too long for a QR code.", "error"));
    t.addEventListener("change", go); fg.addEventListener("change", go); bg.addEventListener("change", go); clear.addEventListener("change", go);
    return sec("QR code", t, el("div", { class: "cs-row" }, el("span", { class: "cs-hint", text: "Dots" }), fg, el("span", { class: "cs-hint", text: "Back" }), bg, el("label", { class: "cs-row" }, clear, el("span", { text: "See-through" }))),
      el("p", { class: "cs-hint", text: "Keep strong contrast between the dots and the back so phones can read it." }));
  }

  async function addServerCard(g) {
    await fontReady("Inter", 800);
    const W = 640, Hh = 180, parts = [new F.Rect({ left: 0, top: 0, width: W, height: Hh, rx: 28, ry: 28, fill: "#1e1f22", stroke: "#ffffff1f", strokeWidth: 2 })];
    if (g.icon) {
      try { const ic = await F.FabricImage.fromURL(art(g.icon.replace(/size=\d+/, "size=256")), { crossOrigin: "anonymous" }); const s = 120 / ic.width; ic.set({ left: -W / 2 + 90, top: 0, scaleX: s, scaleY: s, clipPath: new F.Circle({ radius: ic.width / 2, originX: "center", originY: "center" }) }); parts.push(ic); }
      catch { /* no icon */ }
    }
    if (parts.length === 1) parts.push(new F.Circle({ left: -W / 2 + 90, top: 0, radius: 60, fill: "#5865f2" }));
    const name = new F.Textbox(g.name, { left: 60, top: -22, width: 430, fontFamily: "Inter", fontWeight: 800, fontSize: 40, fill: "#ffffff" });
    const sub = new F.Textbox("Join us on Discord", { left: 60, top: 30, width: 430, fontFamily: "Inter", fontWeight: 700, fontSize: 26, fill: "#949ba4" });
    parts.push(name, sub);
    parts[0].set({ left: 0, top: 0 });
    const grp = new F.Group(parts, { svcName: `${g.name} card` });
    const s = Math.min(S.w * .6 / W, 1.5); grp.set({ scaleX: s, scaleY: s });
    place(grp);
  }

  function gameBits() {
    const g = gameData(S.game), pr = g.price || {}, cur = pr.currency, sz = Math.round(Math.min(S.w, S.h) / 9);
    const tx = (text, role, o = {}) => () => text ? addText(text, { size: sz, font: "Montserrat", weight: 800, role, svcRole: role, ...o }) : S.toast("This game doesn't have that right now.");
    return [
      ["Name", tx(g.name, "title")],
      ["Price", tx(pr.free ? "FREE" : pr.now != null ? money(pr.now, cur) : "", "price", { font: "Bebas Neue", weight: 400, size: sz * 1.6 })],
      ["Discount", tx(pr.cut ? `-${pr.cut}%` : "", "cut", { font: "Bebas Neue", weight: 400, size: sz * 1.4, fill: "#3ddc97" })],
      ["Was price", tx(pr.regular && pr.cut ? "was " + money(pr.regular, cur) : "", "regular", { weight: 700, size: sz * .6, linethrough: true, fill: "#ffffffaa" })],
      ["Lowest ever", tx(pr.low ? "Lowest ever: " + money(pr.low, cur) : "", "low", { weight: 700, size: sz * .6 })],
      ["Release date", tx(g.release || "", "release", { weight: 700, size: sz * .6 })],
      ["Genres", tx((g.genres || []).join("  ·  "), "genres", { weight: 700, size: sz * .55 })],
      ["Developer", tx(g.dev ? "by " + g.dev : "", "dev", { weight: 700, size: sz * .55 })],
      ["Description", tx(g.blurb || "", "blurb", { font: "Inter", weight: 400, size: sz * .4, width: S.w * .6, textAlign: "left" })],
      ["Store page QR", () => addQR(g.url || "https://store.steampowered.com", { role: "storeqr" })]
    ];
  }

  function b64bytes(dataUrl) { const b = atob(String(dataUrl).split(",")[1] || ""); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  async function registerFont(name, dataUrl) {
    const face = new FontFace(name, b64bytes(dataUrl));
    await face.load(); document.fonts.add(face);
    S.fonts = S.fonts || {}; S.fonts[name] = dataUrl;
  }
  async function uploadFont(file) {
    if (file.size > 1_500_000) return S.toast("That font is over 1.5 MB. Try the WOFF2 version.", "error");
    if (Object.keys(S.fonts || {}).length >= 4) return S.toast("A design can hold 4 of your own fonts.", "error");
    const name = file.name.replace(/\.[a-z0-9]+$/i, "").replace(/[^\w -]+/g, " ").trim().slice(0, 40) || "My font";
    const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
    try { await registerFont(name, data); } catch { return S.toast("That file didn't open as a font.", "error"); }
    S.toast(`Added ${name}.`); await useFont(name); markDirty(); drawDrawer();
  }
  async function useFont(f) {
    const l = selList().filter(isText);
    if (!l.length) return addText(f, { font: f, weight: 400, size: S.h / 9 });
    l.forEach(o => { o.set({ fontFamily: f }); o.initDimensions(); });
    S.canvas.requestRenderAll(); commit(); drawProps();
  }

  /** Bends text along an arc. Positive bends up like a rainbow, negative like a smile. */
  function curveText(o, v) {
    o.svcCurve = v;
    if (!v) { o.set({ path: null }); o.initDimensions(); o.setCoords(); return; }
    o.set({ path: null }); o.initDimensions();
    const len = Math.max(20, Math.max(...o.text.split("\n").map((_, i) => o.getLineWidth(i)))) * 1.02;
    const th = Math.abs(v) / 100 * Math.PI * 1.25, R = len / th, sx = R * Math.sin(th / 2), sy = R * (1 - Math.cos(th / 2));
    const d = v > 0 ? `M ${-sx} ${sy} A ${R} ${R} 0 ${th > Math.PI ? 1 : 0} 1 ${sx} ${sy}` : `M ${-sx} ${-sy} A ${R} ${R} 0 ${th > Math.PI ? 1 : 0} 0 ${sx} ${-sy}`;
    o.set({ path: new F.Path(d, { visible: false, fill: "", stroke: "" }), pathAlign: "center", pathSide: "left", pathStartOffset: 0 });
    o.initDimensions(); o.setCoords();
  }

  // ---------- background remover: floods in from the picture's edges, so the middle stays ----------
  const bgCut = new WeakMap(); // picture -> { orig: canvas, tol }
  function elementCanvas(e) { const c = document.createElement("canvas"); c.width = e.naturalWidth || e.width; c.height = e.naturalHeight || e.height; c.getContext("2d").drawImage(e, 0, 0); return c; }
  /** Makes the background see-through. tol: how different a color can be and still count as background (0 to .5). */
  async function removeBg(o, tol = .16) {
    stopGif(o);
    const keep = { cropX: o.cropX, cropY: o.cropY, width: o.width, height: o.height, scaleX: o.scaleX, scaleY: o.scaleY };
    const info = bgCut.get(o) || { orig: elementCanvas(o.getElement()) };
    const src = info.orig, w = src.width, h = src.height;
    const x = document.createElement("canvas"); x.width = w; x.height = h;
    const ctx = x.getContext("2d", { willReadFrequently: true }); ctx.drawImage(src, 0, 0);
    const img = ctx.getImageData(0, 0, w, h), d = img.data, n = w * h;
    // the background's colors: the most common colors around the edge
    const counts = new Map(), edge = [];
    for (let i = 0; i < w; i++) edge.push(i, (h - 1) * w + i);
    for (let j = 0; j < h; j++) edge.push(j * w, j * w + w - 1);
    for (const p of edge) { const k = (d[p * 4] >> 4) << 8 | (d[p * 4 + 1] >> 4) << 4 | (d[p * 4 + 2] >> 4); const c = counts.get(k) || { n: 0, r: 0, g: 0, b: 0 }; c.n++; c.r += d[p * 4]; c.g += d[p * 4 + 1]; c.b += d[p * 4 + 2]; counts.set(k, c); }
    const refs = [...counts.values()].sort((a, b) => b.n - a.n).filter(c => c.n >= edge.length * .03).slice(0, 6).map(c => [c.r / c.n, c.g / c.n, c.b / c.n]);
    const lim = (tol * 441) ** 2;
    const isBg = p => { const i = p * 4; if (d[i + 3] < 24) return true; for (const r of refs) { const a = d[i] - r[0], b = d[i + 1] - r[1], c = d[i + 2] - r[2]; if (a * a + b * b + c * c <= lim) return true; } return false; };
    const gone = new Uint8Array(n), stack = new Int32Array(n); let top = 0;
    for (const p of edge) if (!gone[p] && isBg(p)) { gone[p] = 1; stack[top++] = p; }
    while (top) {
      const p = stack[--top], px = p % w;
      const nb = [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, p - w, p + w];
      for (const q of nb) if (q >= 0 && q < n && !gone[q] && isBg(q)) { gone[q] = 1; stack[top++] = q; }
    }
    let removed = 0;
    for (let p = 0; p < n; p++) {
      if (gone[p]) { d[p * 4 + 3] = 0; removed++; continue; }
      // soften the edge: pixels touching the removed area get half see-through
      const px = p % w;
      if ((px > 0 && gone[p - 1]) || (px < w - 1 && gone[p + 1]) || (p >= w && gone[p - w]) || (p < n - w && gone[p + w])) d[p * 4 + 3] = Math.round(d[p * 4 + 3] * .55);
    }
    if (!refs.length || removed < n * .01) throw new Error("I couldn't find a clear background around the edges. Try more Strength, or crop closer first.");
    ctx.putImageData(img, 0, 0);
    await o.setSrc(x.toDataURL("image/png"));
    o.set(keep); if (o.svcMask) setMask(o, o.svcMask); if (o.filters?.length) o.applyFilters();
    bgCut.set(o, { orig: src, tol });
    o.setCoords(); S.canvas.requestRenderAll(); commit(); drawProps();
  }
  async function restoreBg(o) {
    const info = bgCut.get(o); if (!info) return;
    const keep = { cropX: o.cropX, cropY: o.cropY, width: o.width, height: o.height, scaleX: o.scaleX, scaleY: o.scaleY };
    await o.setSrc(info.orig.toDataURL("image/png")); o.set(keep); if (o.svcMask) setMask(o, o.svcMask); if (o.filters?.length) o.applyFilters();
    bgCut.delete(o); o.setCoords(); S.canvas.requestRenderAll(); commit(); drawProps();
  }

  // ---------- crop: drag a frame over the whole picture, then apply ----------
  function startCrop(o) {
    if (S.crop) return;
    stopPlay();
    const c = S.canvas, n = natural(o), angle = o.angle || 0;
    o.rotate(0); o.setCoords();
    const sx = o.scaleX, sy = o.scaleY, cx0 = o.cropX || 0, cy0 = o.cropY || 0, vw = o.width, vh = o.height;
    const tl = o.getPointByOrigin("left", "top"); // where the visible part starts, in canvas space
    const full = { left: tl.x - cx0 * sx, top: tl.y - cy0 * sy };
    const before = { cropX: cx0, cropY: cy0, width: vw, height: vh, left: o.left, top: o.top, clipPath: o.clipPath, angle, svcFrame: o.svcFrame };
    o.set({ cropX: 0, cropY: 0, width: n.w, height: n.h, clipPath: null }); o.setPositionByOrigin(new F.Point(full.left, full.top), "left", "top");
    o.set({ opacity: o.opacity, selectable: false, evented: false }); o.setCoords();
    const frame = new F.Rect({ left: tl.x + vw * sx / 2, top: tl.y + vh * sy / 2, width: vw * sx, height: vh * sy, fill: "rgba(77,163,255,.08)", stroke: "#4da3ff", strokeWidth: 2 / S.z, strokeDashArray: [6 / S.z, 4 / S.z], lockRotation: true, cornerColor: "#4da3ff", svcName: "Crop frame", noScaleCache: true, strokeUniform: true });
    frame.setControlsVisibility?.({ mtr: false });
    S.loading = true; c.add(frame); S.loading = false;
    c.setActiveObject(frame); c.requestRenderAll();
    const fb = () => { const w = frame.width * frame.scaleX, h = frame.height * frame.scaleY; return { left: frame.left - w / 2, top: frame.top - h / 2, width: w, height: h }; }; // the area, without its outline
    const limit = () => { // keep the frame inside the picture
      const b = fb(), W = n.w * sx, H = n.h * sy;
      let w = Math.min(b.width, W), h = Math.min(b.height, H);
      const left = clamp(b.left, full.left, full.left + W - w), top = clamp(b.top, full.top, full.top + H - h);
      frame.set({ scaleX: w / frame.width, scaleY: h / frame.height, left: left + w / 2, top: top + h / 2 }); frame.setCoords();
    };
    frame.on("modified", limit);
    const bar = el("div", { class: "cs-cropbar" }, el("span", { text: "Drag the frame and its corners, then" }), btn("✓ Crop", () => finish(true), "cs-ib cs-go"), btn("Cancel", () => finish(false)));
    S.stage.append(bar);
    S.crop = { finish };
    function finish(ok) {
      limit();
      const b = fb();
      S.loading = true; c.remove(frame); S.loading = false;
      bar.remove(); S.crop = null;
      if (ok) {
        const cx = (b.left - full.left) / sx, cy = (b.top - full.top) / sy, cw = b.width / sx, ch = b.height / sy;
        o.set({ cropX: cx, cropY: cy, width: cw, height: ch, svcFrame: null });
        o.setPositionByOrigin(new F.Point(b.left, b.top), "left", "top");
        const mid = o.getCenterPoint(); o.rotate(angle); o.setPositionByOrigin(mid, "center", "center");
        if (o.svcMask) setMask(o, o.svcMask);
      } else { o.set(before); }
      o.set({ selectable: !o.svcLocked, evented: !o.svcLocked }); o.setCoords();
      c.setActiveObject(o); c.requestRenderAll(); commit(); drawProps();
    }
  }

  /** A white cut-out edge around a picture, like a real sticker. Works best on pictures with see-through backgrounds. */
  async function stickerBorder(o, frac = .035) {
    stopGif(o);
    const e = o.getElement(), n = natural(o), t = Math.max(3, Math.round(Math.max(n.w, n.h) * frac));
    const c = document.createElement("canvas"); c.width = n.w + t * 2; c.height = n.h + t * 2;
    const x = c.getContext("2d");
    for (let a = 0; a < 360; a += 12) x.drawImage(e, t + Math.cos(a * Math.PI / 180) * t, t + Math.sin(a * Math.PI / 180) * t);
    x.globalCompositeOperation = "source-in"; x.fillStyle = "#ffffff"; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = "source-over"; x.drawImage(e, t, t);
    const w = o.getScaledWidth() * (c.width / (o.width || n.w));
    await o.setSrc(c.toDataURL("image/png"));
    o.set({ cropX: 0, cropY: 0, svcFrame: null, scaleX: w / o.width, scaleY: w / o.width, shadow: o.shadow || new F.Shadow({ color: "#00000055", blur: t * 1.5, offsetY: t / 2 }) });
    if (o.svcMask) setMask(o, o.svcMask);
    o.setCoords(); S.canvas.requestRenderAll(); commit(); drawProps();
  }
  function replacePicture(o) {
    const f = el("input", { type: "file", accept: "image/*" });
    f.addEventListener("change", async () => {
      const file = f.files[0]; if (!file) return;
      const url = URL.createObjectURL(file);
      try {
        const im = new Image(); im.src = url; await im.decode();
        const frame = o.svcFrame, w = o.getScaledWidth();
        stopGif(o);
        await o.setSrc(shrink(im));
        if (frame) cover(o, frame.w, frame.h, frame.fx, frame.fy); else { o.set({ cropX: 0, cropY: 0 }); o.set({ scaleX: w / o.width, scaleY: w / o.width }); }
        if (o.filters?.length) o.applyFilters();
        if (o.svcMask) setMask(o, o.svcMask);
        o.setCoords(); S.canvas.requestRenderAll(); commit(); drawProps();
      } catch { S.toast("That file didn't open as a picture.", "error"); }
      finally { URL.revokeObjectURL(url); }
    });
    f.click();
  }
  function distribute(axis) {
    const l = selList(); if (l.length < 3) return;
    S.canvas.discardActiveObject();
    const box = o => o.getBoundingRect(), mid = o => { const r = box(o); return axis === "x" ? r.left + r.width / 2 : r.top + r.height / 2; };
    const sorted = l.slice().sort((a, b) => mid(a) - mid(b)), first = mid(sorted[0]), step = (mid(sorted[sorted.length - 1]) - first) / (sorted.length - 1);
    sorted.forEach((o, i) => { const dlt = first + step * i - mid(o); o.set(axis === "x" ? { left: o.left + dlt } : { top: o.top + dlt }); o.setCoords(); });
    S.canvas.setActiveObject(new F.ActiveSelection(l, { canvas: S.canvas })); S.canvas.requestRenderAll(); commit();
  }
  async function trimmed(url) {
    const im = await imgFrom(url), c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let t = c.height, b = -1, l = c.width, r = -1;
    for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) if (d[(y * c.width + xx) * 4 + 3] > 8) { if (y < t) t = y; if (y > b) b = y; if (xx < l) l = xx; if (xx > r) r = xx; }
    if (b < 0) return url;
    const o = document.createElement("canvas"); o.width = r - l + 1; o.height = b - t + 1;
    o.getContext("2d").drawImage(c, l, t, o.width, o.height, 0, 0, o.width, o.height);
    return o.toDataURL("image/png");
  }

  // ---------- GIFs that play inside the editor ----------
  const players = new Map(); // picture -> { frames: [{ c, delay }], el, i, next, total }
  let ticking = false;
  async function decodeGif(dataUrl) {
    const dec = new root.ImageDecoder({ data: b64bytes(dataUrl), type: "image/gif" });
    await dec.tracks.ready;
    const count = Math.min(300, dec.tracks.selectedTrack?.frameCount || 1), frames = [];
    for (let i = 0; i < count; i++) {
      const { image } = await dec.decode({ frameIndex: i });
      const c = document.createElement("canvas"); c.width = image.displayWidth; c.height = image.displayHeight;
      c.getContext("2d").drawImage(image, 0, 0);
      frames.push({ c, delay: Math.max(20, (image.duration || 100000) / 1000) });
      image.close();
    }
    dec.close();
    return frames;
  }
  function drawFrame(o, p, i) {
    p.i = i; const x = p.el.getContext("2d"); x.clearRect(0, 0, p.el.width, p.el.height); x.drawImage(p.frames[i].c, 0, 0);
    if (o.filters?.length) o.applyFilters(); o.dirty = true;
  }
  function tick(now) {
    if (!S.canvas || !S.rootEl?.isConnected || !players.size) { ticking = false; return; }
    let any = false;
    for (const [o, p] of players) {
      if (!S.canvas.getObjects().includes(o) && !o.group) { players.delete(o); continue; }
      if (S.gifBusy || now < p.next) continue;
      drawFrame(o, p, (p.i + 1) % p.frames.length); p.next = now + p.frames[p.i].delay; any = true;
    }
    if (any) {
      S.canvas.requestRenderAll();
      // the "See it in place" preview plays along, a little less often
      if (pvBox?.isConnected && S.pvImgs?.length && now - (S.pvAt || 0) > 80) {
        S.pvAt = now;
        const u = exportURL({ format: "png", scale: Math.min(1, 360 / Math.max(S.w, S.h)) });
        S.pvImgs.forEach(i => { if (i.isConnected) i.src = u; });
      }
    }
    requestAnimationFrame(tick);
  }
  /** Turns a picture with a saved GIF into one that plays, keeping its size, crop, filters and mask. */
  async function attachGif(o) {
    if (!o.svcGif || players.has(o) || !root.ImageDecoder) return;
    let frames; try { frames = await decodeGif(o.svcGif); } catch { return; }
    if (frames.length < 2) return;
    const el = document.createElement("canvas"); el.width = frames[0].c.width; el.height = frames[0].c.height;
    const keep = { cropX: o.cropX, cropY: o.cropY, width: o.width, height: o.height, scaleX: o.scaleX, scaleY: o.scaleY };
    o.setElement(el); o.set(keep);
    const p = { frames, el, i: 0, next: 0, total: frames.reduce((a, f) => a + f.delay, 0) };
    players.set(o, p); drawFrame(o, p, 0);
    if (!ticking) { ticking = true; requestAnimationFrame(tick); }
  }
  async function attachAllGifs() { for (const o of S.canvas.getObjects()) if (o.svcGif) await attachGif(o); S.canvas.requestRenderAll(); }
  function stopGif(o) { players.delete(o); o.svcGif = null; }
  const frameAt = (p, ms) => { let t = ms % p.total; for (let i = 0; i < p.frames.length; i++) { if (t < p.frames[i].delay) return i; t -= p.frames[i].delay; } return 0; };

  // ---------- animation: every layer can have its own entrance and loop ----------
  const ENTRANCES = [["none", "None"], ["fade", "Fade in"], ["pop", "Pop"], ["slideL", "Slide from the left"], ["slideR", "Slide from the right"], ["slideU", "Rise up"], ["slideD", "Drop down"],
    ["zoom", "Zoom in"], ["spin", "Spin in"], ["bounce", "Bounce in"], ["typing", "Type it out (text)"]];
  const LOOPS = [["none", "None"], ["pulse", "Pulse"], ["heartbeat", "Heartbeat"], ["float", "Float"], ["shake", "Shake"], ["wobble", "Wobble"], ["swing", "Swing"], ["spin", "Spin"],
    ["blink", "Blink"], ["glow", "Glow"], ["rainbow", "Color cycle"]];
  const ANIMS = [["mine", "My animations"], ["none", "None (just play the GIFs)"], ["pop", "Pop in, one by one"], ["slide", "Slide in"], ["pulse", "Pulse the big text"], ["float", "Gentle float"], ["shine", "Shine sweep"], ["blink", "Blink the badges"]];
  const easeOut = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const backOut = x => { x = clamp(x, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const bounceOut = x => { x = clamp(x, 0, 1); const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; };
  const hasAnim = a => Boolean(a && ((a.in && a.in !== "none") || (a.loop && a.loop !== "none")));
  const isMoving = () => (S.canvas?.getObjects() || []).some(o => o.visible && hasAnim(o.svcAnim)) || players.size > 0;
  /** Which animation each layer gets: their own settings, or one of the quick presets. */
  function animsFor(style) {
    const objs = S.canvas.getObjects().filter(o => o.visible), m = new Map();
    const isBig = o => (isText(o) && o.fontSize * o.scaleY >= Math.min(S.w, S.h) / 9) || ["label", "cut", "price"].includes(o.svcRole);
    const isBadge = o => ["cut", "label"].includes(o.svcRole) || /badge|burst|pill/i.test(o.svcName || "");
    if (style === "mine") { objs.forEach(o => { if (hasAnim(o.svcAnim)) m.set(o, o.svcAnim); }); if (!m.size && !players.size) return animsFor("pop"); }
    else if (style === "pop" || style === "slide") objs.forEach((o, i) => { if (!o.svcFx) m.set(o, { in: style === "pop" ? "pop" : "slideL", delay: i * 120, dur: 550 }); });
    else if (style === "pulse") objs.filter(isBig).forEach(o => m.set(o, { loop: "pulse", speed: 1 }));
    else if (style === "float") objs.filter(isText).forEach(o => m.set(o, { loop: "float", speed: .7 }));
    else if (style === "blink") objs.filter(isBadge).forEach(o => m.set(o, { loop: "blink", speed: 1.5 }));
    return m;
  }
  /** How long one loop of the whole design lasts, in ms. */
  function timelineLength(anims) {
    let entr = 0, minSpeed = 0;
    for (const a of anims.values()) {
      if (a.in && a.in !== "none") entr = Math.max(entr, (a.delay || 0) + (a.dur || 600));
      if (a.loop && a.loop !== "none") minSpeed = minSpeed ? Math.min(minSpeed, a.speed || 1) : (a.speed || 1);
    }
    let L = entr ? entr + 1400 : 2000;
    if (!entr && minSpeed) { const period = 1000 / minSpeed; L = period * Math.max(1, Math.round(2000 / period)); }
    const longest = Math.max(0, ...[...players.values()].map(p => p.total));
    return Math.min(8000, Math.max(L, longest));
  }
  const snapOf = o => ({ o, left: o.left, top: o.top, opacity: o.opacity, scaleX: o.scaleX, scaleY: o.scaleY, angle: o.angle, text: o.text, fill: o.fill, sBlur: o.shadow?.blur, sColor: o.shadow?.color, shadow: o.shadow });
  function restoreSnap(k) {
    const o = k.o; o.set({ left: k.left, top: k.top, opacity: k.opacity, scaleX: k.scaleX, scaleY: k.scaleY, angle: k.angle, fill: k.fill, shadow: k.shadow });
    if (k.shadow) { k.shadow.blur = k.sBlur; k.shadow.color = k.sColor; }
    if (isText(o) && o.text !== k.text) { o.set({ text: k.text }); o.initDimensions(); }
    o.setCoords();
  }
  /** Puts one layer where it should be at a moment of the animation. */
  function pose(k, a, ms) {
    restoreSnap(k);
    const o = k.o, dur = a.dur || 600, t0 = a.delay || 0, p = (ms - t0) / dur;
    let sx = 1, op = 1, dx = 0, dy = 0, rot = 0;
    if (a.in && a.in !== "none") {
      const e = easeOut(p);
      if (a.in === "fade") op = e;
      else if (a.in === "pop") { op = clamp(p * 3, 0, 1); sx = Math.max(.01, backOut(p)); }
      else if (a.in === "slideL") { dx = -S.w * .3 * (1 - e); op = e; }
      else if (a.in === "slideR") { dx = S.w * .3 * (1 - e); op = e; }
      else if (a.in === "slideU") { dy = S.h * .3 * (1 - e); op = e; }
      else if (a.in === "slideD") { dy = -S.h * .3 * (1 - e); op = e; }
      else if (a.in === "zoom") { sx = .2 + .8 * e; op = e; }
      else if (a.in === "spin") { rot = -200 * (1 - e); sx = Math.max(.01, e); op = clamp(p * 2, 0, 1); }
      else if (a.in === "bounce") { dy = -S.h * .45 * (1 - bounceOut(p)); op = p > 0 ? 1 : 0; }
      else if (a.in === "typing" && isText(o)) { const n = Math.floor(k.text.length * clamp(p, 0, 1)); op = p > 0 ? 1 : 0; if (n < k.text.length) { o.set({ text: k.text.slice(0, n) || " " }); o.initDimensions(); } }
    }
    if (a.loop && a.loop !== "none") {
      const from = a.in && a.in !== "none" ? t0 + dur : 0;
      const lt = Math.max(0, ms - from) / 1000 * (a.speed || 1), w = Math.sin(lt * Math.PI * 2);
      if (a.loop === "pulse") sx *= 1 + .07 * w;
      else if (a.loop === "heartbeat") { const b = lt % 1; sx *= 1 + .14 * Math.max(0, Math.sin(b * Math.PI * 4)) * (b < .5 ? 1 : 0); }
      else if (a.loop === "float") dy += w * S.h * .02;
      else if (a.loop === "shake") dx += Math.sin(lt * Math.PI * 16) * S.w * .006 * (lt % 1 < .35 ? 1 : 0);
      else if (a.loop === "wobble") rot += w * 5;
      else if (a.loop === "swing") rot += w * 14;
      else if (a.loop === "spin") rot += 360 * lt;
      else if (a.loop === "blink") op *= lt % 1 < .5 ? 1 : .15;
      else if (a.loop === "glow") { const col = typeof o.fill === "string" && o.fill ? o.fill : "#4da3ff"; o.set({ shadow: new F.Shadow({ color: col, blur: (12 + 26 * (.5 + .5 * w)) * (o.fontSize ? o.fontSize / 60 : 1), offsetX: 0, offsetY: 0 }) }); }
      else if (a.loop === "rainbow" && typeof k.fill === "string" && k.fill) o.set({ fill: `hsl(${Math.round((lt * 360) % 360)}, 90%, 62%)` });
    }
    o.set({ left: k.left + dx, top: k.top + dy, opacity: k.opacity * op, scaleX: k.scaleX * sx, scaleY: k.scaleY * sx, angle: (k.angle || 0) + rot });
  }
  /** Plays the design and hands each frame (a canvas) to onFrame. Used for GIFs, APNGs and the in-editor preview. */
  async function record(style, { maxSide = 640, fps = 15, tw = 0, th = 0, onFrame, maxFrames = 140, loops = 1 }) {
    const c = S.canvas, active = c.getActiveObject();
    if (active?.isEditing) active.exitEditing();
    stopPlay(); c.discardActiveObject();
    const anims = animsFor(style), shine = style === "shine";
    const snaps = c.getObjects().filter(o => o.visible).map(snapOf);
    const L = shine ? Math.max(2400, timelineLength(anims)) : timelineLength(anims);
    const n = Math.max(8, Math.min(maxFrames, Math.round(L / (1000 / fps))));
    const sc = tw ? Math.min(4, Math.max(tw / S.w, th / S.h)) : Math.min(1, maxSide / Math.max(S.w, S.h));
    const freeze = el("img", { src: exportURL({ format: "png", scale: S.z }), alt: "", style: { position: "absolute", inset: "0", width: "100%", height: "100%", zIndex: "5", pointerEvents: "none" } });
    S.paper.append(freeze); S.gifBusy = true;
    try {
      for (let f = 0; f < n * loops; f++) {
        const ms = (f % n) * L / n;
        snaps.forEach(k => { const a = anims.get(k.o); if (a) pose(k, a, ms); else restoreSnap(k); });
        for (const [o, p] of players) drawFrame(o, p, frameAt(p, ms));
        let frame = c.toCanvasElement(sc / S.z);
        if (tw) { // fill the target size, like a cover photo
          const t = document.createElement("canvas"); t.width = tw; t.height = th;
          const s2 = Math.max(tw / frame.width, th / frame.height), dw = frame.width * s2, dh = frame.height * s2;
          const tx = t.getContext("2d"); tx.imageSmoothingQuality = "high"; tx.drawImage(frame, (tw - dw) / 2, (th - dh) / 2, dw, dh); frame = t;
        }
        if (shine) {
          const x = frame.getContext("2d"), w = frame.width, hh = frame.height, pos = -0.4 + (f / n) * 1.8, g = x.createLinearGradient(w * pos, 0, w * (pos + .35), hh);
          g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.5, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
          x.globalCompositeOperation = "source-atop"; x.fillStyle = g; x.fillRect(0, 0, w, hh); x.globalCompositeOperation = "source-over";
        }
        await onFrame(frame, f % n === n - 1 ? Math.round(L / n) + (hasAnimIn(anims) ? 1200 : 0) : Math.round(L / n), f, n * loops);
        if (f % 3 === 2) await new Promise(r => setTimeout(r, 0));
      }
    } finally {
      snaps.forEach(restoreSnap);
      S.gifBusy = false; c.requestRenderAll(); freeze.remove();
    }
  }
  const hasAnimIn = anims => [...anims.values()].some(a => a.in && a.in !== "none");
  /** A looping GIF of the design. colors: up to 256; fewer makes smaller files. */
  async function makeGif(style, maxSide = 640, { fps = 15, colors = 256, tw = 0, th = 0 } = {}) {
    if (!root.gifenc) await addScript("/studio/gifenc.js");
    const { GIFEncoder, quantize, applyPalette } = root.gifenc;
    const clear = !S.canvas.backgroundColor, gif = GIFEncoder();
    await record(style, { maxSide, fps, tw, th, onFrame: (frame, delay) => {
      const data = frame.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, frame.width, frame.height).data;
      const format = clear ? "rgba4444" : "rgb565";
      const palette = quantize(data, clear ? Math.min(255, colors) : colors, { format, oneBitAlpha: clear });
      const index = applyPalette(data, palette, format);
      let ti = -1;
      if (clear) { // every see-through pixel points at one see-through color, even on frames that are almost empty
        ti = palette.findIndex(p => p[3] === 0);
        if (ti < 0) { palette.push([0, 0, 0, 0]); ti = palette.length - 1; }
        for (let i = 0, j = 3; i < index.length; i++, j += 4) if (data[j] < 128) index[i] = ti;
      }
      gif.writeFrame(index, frame.width, frame.height, { palette, delay, ...(ti >= 0 ? { transparent: true, transparentIndex: ti } : {}), dispose: clear ? 2 : -1 });
    } });
    gif.finish();
    return "data:image/gif;base64," + bytesB64(gif.bytes());
  }
  /** An animated PNG (what Discord wants for animated stickers). cnum 0 keeps every color; 256 or fewer makes it smaller. */
  async function makeApng(style, tw, th, { fps = 12, cnum = 256 } = {}) {
    if (!root.UPNG) await addScript("/studio/apng.js");
    const bufs = [], delays = [];
    await record(style, { fps, tw, th, onFrame: (frame, delay) => { bufs.push(frame.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, tw, th).data.buffer.slice(0)); delays.push(delay); } });
    const out = root.UPNG.encode(bufs, tw, th, cnum, delays);
    return "data:image/png;base64," + bytesB64(new Uint8Array(out));
  }
  /** A video of the animation (MP4 where the browser can encode it, otherwise WebM). Plays the loop until it's at least `seconds` long. */
  async function makeVideo(style, { maxSide = 1280, fps = 30, seconds = 6, onStep } = {}) {
    const sc = Math.min(1, maxSide / Math.max(S.w, S.h)), w = Math.max(2, Math.round(S.w * sc / 2) * 2), hh = Math.max(2, Math.round(S.h * sc / 2) * 2);
    const anims = animsFor(style), L = (style === "shine" ? Math.max(2400, timelineLength(anims)) : timelineLength(anims)) + (hasAnimIn(anims) ? 1200 : 0);
    const loops = Math.max(1, Math.ceil(seconds * 1000 / L));
    const bg = typeof S.canvas.backgroundColor === "string" && S.canvas.backgroundColor ? S.canvas.backgroundColor : "#000000";
    const flat = document.createElement("canvas"); flat.width = w; flat.height = hh; const fx = flat.getContext("2d");
    const paint = frame => { fx.fillStyle = bg; fx.fillRect(0, 0, w, hh); fx.drawImage(frame, 0, 0, w, hh); }; // videos can't be see-through
    if (root.VideoEncoder && root.VideoFrame) {
      if (!root.Mp4Muxer) await addScript("/studio/mp4muxer.js");
      let codec = null;
      for (const c of ["avc1.640033", "avc1.640028", "avc1.4d0028", "avc1.42E01F"]) {
        try { if ((await VideoEncoder.isConfigSupported({ codec: c, width: w, height: hh, bitrate: 8_000_000, framerate: fps })).supported) { codec = c; break; } } catch { /* try the next */ }
      }
      if (codec) {
        const muxer = new root.Mp4Muxer.Muxer({ target: new root.Mp4Muxer.ArrayBufferTarget(), video: { codec: "avc", width: w, height: hh, frameRate: fps }, fastStart: "in-memory" });
        let fail = null;
        const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { fail = e; } });
        enc.configure({ codec, width: w, height: hh, bitrate: Math.min(12_000_000, Math.round(w * hh * fps * .12)), framerate: fps });
        let t = 0;
        await record(style, { fps, tw: w, th: hh, maxFrames: 260, loops, onFrame: async (frame, delay, f, total) => {
          if (fail) throw fail;
          paint(frame);
          const vf = new VideoFrame(flat, { timestamp: t, duration: delay * 1000 }); t += delay * 1000;
          enc.encode(vf, { keyFrame: f % (fps * 2) === 0 }); vf.close();
          while (enc.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 5));
          onStep?.(f / total);
        } });
        await enc.flush(); enc.close();
        if (fail) throw fail;
        muxer.finalize();
        return { blob: new Blob([muxer.target.buffer], { type: "video/mp4" }), ext: "mp4", w, h: hh };
      }
    }
    // older browsers: record it as it plays
    if (!root.MediaRecorder || !flat.captureStream) throw new Error("This browser can't make videos. Try Chrome, Edge, Firefox or Safari 17.");
    const type = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"].find(x => MediaRecorder.isTypeSupported(x));
    const stream = flat.captureStream(fps), rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 }), parts = [];
    rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
    const done = new Promise(r => { rec.onstop = r; });
    paint(document.createElement("canvas")); rec.start();
    await record(style, { fps, tw: w, th: hh, maxFrames: 260, loops, onFrame: async (frame, delay, f, total) => { paint(frame); onStep?.(f / total); await new Promise(r => setTimeout(r, delay)); } });
    rec.stop(); await done;
    return { blob: new Blob(parts, { type: type.split(";")[0] }), ext: type.includes("mp4") ? "mp4" : "webm", w, h: hh };
  }
  function bytesB64(bytes) { let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin); }
  const sizeOf = url => Math.floor((url.length - url.indexOf(",") - 1) * .75);
  function animPicker(value = "mine") { return el("select", { "aria-label": "Animation" }, ...ANIMS.map(([v, t]) => el("option", { value: v, text: t, selected: v === value }))); }

  // the ▶ Play button: the whole design animates right on the canvas
  function stopPlay() {
    if (!S.play) return;
    cancelAnimationFrame(S.play.raf); S.play.snaps.forEach(restoreSnap);
    const c = S.canvas; c.selection = true; c.skipTargetFind = false; c.requestRenderAll();
    S.play = null; S.playBtn && (S.playBtn.textContent = "▶", S.playBtn.title = "Play the animation");
  }
  function play() {
    if (S.play) return stopPlay();
    const c = S.canvas, active = c.getActiveObject(); if (active?.isEditing) active.exitEditing();
    c.discardActiveObject(); c.selection = false; c.skipTargetFind = true;
    const anims = animsFor("mine"), L = timelineLength(anims), snaps = c.getObjects().filter(o => o.visible).map(snapOf), t0 = performance.now();
    S.play = { snaps, raf: 0 };
    S.playBtn && (S.playBtn.textContent = "■", S.playBtn.title = "Stop");
    const step = now => {
      if (!S.play || !S.rootEl?.isConnected) return;
      const ms = (now - t0) % (L + (hasAnimIn(anims) ? 1200 : 0));
      snaps.forEach(k => { const a = anims.get(k.o); if (a) pose(k, a, Math.min(ms, L)); });
      c.requestRenderAll(); S.play.raf = requestAnimationFrame(step);
    };
    S.play.raf = requestAnimationFrame(step);
  }

  // right-click menu on the canvas
  function closeCtx() { document.querySelector(".cs-ctx")?.remove(); }
  function ctxMenu(ev) {
    closeCtx();
    const a = sel(), l = selList(), one = l.length === 1 ? l[0] : null;
    const item = (t, fn, on = true) => on ? (() => { const b = el("button", { type: "button", role: "menuitem", text: t }); b.addEventListener("click", () => { closeCtx(); fn(); }); return b; })() : null;
    const items = a ? [
      item("Copy  ·  Ctrl+C", copySel), item("Paste  ·  Ctrl+V", pasteSel, S.clip.length > 0), item("Duplicate  ·  Ctrl+D", duplicate), item("Delete  ·  Del", removeSel),
      el("hr"), item("Bring to front", () => arrange("front")), item("Send to back", () => arrange("back")),
      item("Group  ·  Ctrl+G", group, a.type === "activeselection"), item("Ungroup", ungroup, a.type === "group"),
      item("Lock in place", () => setLock(one, true), Boolean(one)),
      item("Fill the canvas", () => { fillCanvasWith(one); S.canvas.requestRenderAll(); commit(); }, Boolean(one && isImg(one))),
      item("Edit text", () => { one.enterEditing(); one.selectAll(); S.canvas.requestRenderAll(); }, Boolean(one && isText(one)))
    ] : [item("Paste  ·  Ctrl+V", pasteSel, S.clip.length > 0), item("Add text", () => addText("Your text", { size: Math.round(S.h / 9) })), item("Select everything  ·  Ctrl+A", () => { const objs = S.canvas.getObjects().filter(o => !o.svcLocked && o.visible); if (objs.length) { S.canvas.setActiveObject(new F.ActiveSelection(objs, { canvas: S.canvas })); S.canvas.requestRenderAll(); } }),
      item("Undo  ·  Ctrl+Z", undo, S.hi > 0), item("Keyboard shortcuts  ·  ?", helpModal)];
    const m = el("div", { class: "cs-ctx", role: "menu" }, ...items.filter(Boolean));
    document.body.append(m);
    const r = m.getBoundingClientRect();
    Object.assign(m.style, { left: Math.min(ev.clientX, window.innerWidth - r.width - 8) + "px", top: Math.min(ev.clientY, window.innerHeight - r.height - 8) + "px" });
  }
  function helpModal() {
    const rows = [["Ctrl+Z / Ctrl+Y", "Undo / redo"], ["Ctrl+C, Ctrl+X, Ctrl+V", "Copy, cut, paste (pictures too)"], ["Ctrl+D", "Duplicate"], ["Delete", "Remove"], ["Ctrl+G / Ctrl+Shift+G", "Group / ungroup"],
      ["Ctrl+A", "Select everything"], ["Arrows", "Nudge 1 pixel (Shift: 10)"], ["Shift while rotating", "Turn in 15° steps"], ["Alt while dragging", "Skip snapping"], ["Ctrl+scroll", "Zoom"], ["Ctrl+S", "Save now"],
      ["Double-click text", "Edit it on the canvas"], ["Right-click", "More actions"], ["Esc", "Deselect, stop drawing"], ["?", "This list"]];
    modal("Keyboard shortcuts", el("div", { class: "cs-keys" }, ...rows.flatMap(([k, t]) => [el("kbd", { text: k }), el("span", { text: t })])));
  }

  // ---------- brand kit ----------
  const shadeOf = (hex, f) => "#" + [1, 3, 5].map(i => clamp(Math.round(parseInt(hex.slice(i, i + 2), 16) * f), 0, 255).toString(16).padStart(2, "0")).join("");
  function drawBrand(d) {
    if (!S.signedIn) { d.replaceChildren(el("h3", { text: "Brand kit" }), signInBox("keep your colors, fonts and logos on your account")); return; }
    const B = S.brand || (S.brand = { colors: [], fonts: {}, logos: [] });
    const save = () => brandSaveSoon();
    const color = (key, label, def) => { const c = el("input", { type: "color", value: B[key] || def }); c.addEventListener("input", () => { B[key] = c.value; save(); }); return el("label", { class: "cs-field" }, label, c); };
    const allFonts = [...Object.keys(B.fonts || {}), ...FONTS.map(f => f[0])];
    const fontPick = (key, label, def) => { const x = el("select", { "aria-label": label }, ...allFonts.map(f => el("option", { value: f, text: f, selected: (B[key] || def) === f }))); x.addEventListener("change", () => { B[key] = x.value; save(); }); return el("label", { class: "cs-field" }, label, x); };
    const logoIn = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/svg+xml", hidden: true });
    logoIn.addEventListener("change", async () => {
      const f = logoIn.files[0]; logoIn.value = ""; if (!f) return;
      if ((B.logos || []).length >= 6) return S.toast("A brand kit holds 6 logos. Remove one first.", "error");
      const url = URL.createObjectURL(f);
      try { const im = new Image(); im.src = url; await im.decode(); B.logos = [...(B.logos || []), shrink(im, 900)]; save(); drawDrawer(); }
      catch { S.toast("That file didn't open as a picture.", "error"); } finally { URL.revokeObjectURL(url); }
    });
    const fontIn = el("input", { type: "file", accept: ".ttf,.otf,.woff,.woff2", hidden: true });
    fontIn.addEventListener("change", async () => {
      const f = fontIn.files[0]; fontIn.value = ""; if (!f) return;
      if (f.size > 1_500_000) return S.toast("That font is over 1.5 MB. Try the WOFF2 version.", "error");
      const name = f.name.replace(/\.[a-z0-9]+$/i, "").replace(/[^\w -]+/g, " ").trim().slice(0, 40) || "My font";
      const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
      try { await registerFont(name, data); } catch { return S.toast("That file didn't open as a font.", "error"); }
      B.fonts = { ...(B.fonts || {}), [name]: data }; B.headFont = B.headFont || name; save(); drawDrawer();
    });
    const sw = el("div", { class: "cs-swatches" }, ...(B.colors || []).map(c => { const b = el("button", { type: "button", class: "cs-sw", style: { background: c }, title: `${c}: click to use, right-click to remove` });
      b.addEventListener("click", () => { const l = selList(); if (l.length) l.forEach(o => { if (o.svcIcon) iconParts(o).forEach(p => p.set({ stroke: c })); else o.set({ fill: c }); o.dirty = true; }); else S.canvas.backgroundColor = c; S.canvas.requestRenderAll(); commit(); });
      b.addEventListener("contextmenu", e => { e.preventDefault(); B.colors = B.colors.filter(x => x !== c); save(); drawDrawer(); }); return b; }));
    const addC = el("input", { type: "color", value: "#4da3ff" });
    d.replaceChildren(el("h3", { text: "Brand kit" }), el("p", { class: "cs-hint", text: "Your colors, fonts and logos, saved to your account so they're there on every device." }),
      (() => { const b = el("button", { type: "button", class: "btn green small", text: "✨ Apply my brand to this design" }); b.addEventListener("click", applyBrand); return b; })(),
      sec("Main colors", el("div", { class: "cs-quad", style: { gridTemplateColumns: "repeat(3, 1fr)" } }, color("primary", "Highlight", "#4da3ff"), color("background", "Background", "#0f1724"), color("text", "Text", "#ffffff"))),
      sec("Your palette", sw, el("div", { class: "cs-row" }, addC, btn("Add color", () => { B.colors = [...new Set([addC.value, ...(B.colors || [])])].slice(0, 16); save(); drawDrawer(); }))),
      sec("Fonts", el("div", { class: "cs-pair" }, fontPick("headFont", "Headlines", "Bebas Neue"), fontPick("bodyFont", "Everything else", "Inter")),
        (() => { const b = el("button", { type: "button", class: "cs-ib", text: "Upload a font to your kit" }); b.addEventListener("click", () => fontIn.click()); return b; })(), fontIn),
      sec("Logos", el("div", { class: "cs-grid" }, ...(B.logos || []).map((src, i) => { const t = el("div", { class: "cs-tile sq", role: "button", tabindex: "0", title: "Add to the design" }, el("img", { src, alt: "Logo " + (i + 1) }),
          btn("Remove", e => { e.stopPropagation(); B.logos.splice(i, 1); save(); drawDrawer(); }, "cs-chip"));
        t.addEventListener("click", async e => { if (e.target.closest("button")) return; const o = await F.FabricImage.fromURL(src); fitInside(o, S.w * .3, S.h * .3); o.svcName = "Logo"; place(o); }); return t; })),
        (() => { const b = el("button", { type: "button", class: "cs-drop" }, el("b", { text: "⬆" }), "Add a logo"); b.addEventListener("click", () => logoIn.click()); return b; })(), logoIn));
  }
  /** Recolors and re-fonts the design with the brand kit: highlights, text, shapes and background. */
  async function applyBrand() {
    const B = S.brand || {}, prim = B.primary || "#4da3ff", bg = B.background || "#0f1724", txt = B.text || "#ffffff";
    const head = B.headFont || "Bebas Neue", body = B.bodyFont || "Inter";
    await Promise.all([fontReady(head, 400), fontReady(body, 700)]);
    const big = o => ["label", "cut", "price"].includes(o.svcRole) || (o.fontSize * (o.scaleY || 1)) >= Math.min(S.w, S.h) / 9;
    const full = o => o.getScaledWidth() >= S.w * .95 && o.getScaledHeight() >= S.h * .95;
    S.canvas.getObjects().forEach(o => {
      if (isText(o)) { const b2 = big(o); o.set({ fontFamily: b2 ? head : body, fill: b2 ? prim : txt }); try { F.cache.clearFontCache(o.fontFamily); } catch { /* fine */ } o.initDimensions(); }
      else if (o.svcIcon) iconParts(o).forEach(p => p.set({ stroke: prim }));
      else if (!isImg(o) && !o.svcFx && o.type !== "group" && !full(o) && o.fill && typeof o.fill === "string") o.set({ fill: prim });
      else if (!isImg(o) && !o.svcFx && o.type !== "group" && !full(o) && o.fill?.colorStops) o.set({ fill: gradient({ angle: 135, stops: [[0, prim], [1, shadeOf(prim, .6)]] }) });
    });
    S.canvas.backgroundColor = gradient({ angle: 135, stops: [[0, bg], [1, shadeOf(bg, .55)]] });
    S.canvas.requestRenderAll(); commit(); drawProps();
    S.toast("Your brand is on. Undo takes it back.");
  }

  // ---------- AI assist (the server's own AI, never the bot owner's) ----------
  async function aiServers() {
    if (!S.signedIn) return [];
    if (!S.aiList) { try { S.aiList = (await S.api("/api/studio/ai/servers")).servers; } catch { S.aiList = []; } }
    if (S.aiList.length && !S.aiList.some(x => x.id === S.aiGuild)) S.aiGuild = S.aiList[0].id;
    return S.aiList;
  }
  async function askAi(task, input, extra = {}) {
    const r = await S.api("/api/studio/ai", { guild: S.aiGuild, task, input, ...extra });
    if (typeof r.left === "number") S.aiLeft = r.left;
    return r;
  }
  function aiBusy(b, fn) { return async () => { if (b.disabled) return; const t = b.textContent; b.disabled = true; b.textContent = "Thinking…"; try { await fn(); } catch (e) { S.toast(e.message, "error"); } finally { b.disabled = false; b.textContent = t; } }; }
  /** Builds a whole design from a sentence: the AI picks the template, the game, the words and the colors. */
  async function aiDesign(prompt) {
    const { plan } = await askAi("design", prompt, { templates: T.map(t => `${t.id} (${t.name}, ${PRESET[t.preset].name})`) });
    const tpl = T.find(t => t.id === plan.template) || T.find(t => plan.template.startsWith(t.id)) || T.find(t => t.id === "deal");
    if (S.canvas.getObjects().length && !confirm("Replace what's on the canvas with the AI's design? (Undo brings it back.)")) return;
    // a fresh start: never keep the last game's art when the AI picked a different game (or none)
    S.game = null; S.colors = null; S.free = null;
    const wanted = plan.game || "";
    if (wanted) {
      try {
        const { games } = await S.api("/api/studio/games?q=" + encodeURIComponent(wanted));
        const norm = x => String(x).toLowerCase().replace(/[^a-z0-9]/g, "");
        const best = games.find(g => norm(g.name) === norm(wanted)) || games[0];
        if (best) await pickGame(best.appid);
        if (!S.game) S.toast(`I couldn't load ${wanted} from Steam, so the design has a picture spot you can fill from Game art or Uploads.`);
      } catch { /* fine without the game */ }
    }
    if (plan.texts.server) S.server = plan.texts.server;
    await applyTemplate(tpl, { ask: false, colors: { ...(plan.accent ? { accent: plan.accent } : {}), ...(plan.background ? { dark: plan.background } : {}) } });
    const set = (role, text) => { if (!text) return; S.canvas.getObjects().filter(o => o.svcRole === role && isText(o)).forEach(o => { o.set({ text: /^[A-Z0-9 !?'.-]+$/.test(o.text) ? text.toUpperCase() : text }); o.initDimensions(); }); };
    set("label", plan.texts.label); set("date", plan.texts.date); if (!S.game) set("title", plan.texts.title || plan.game);
    if (plan.background) S.canvas.backgroundColor = gradient({ angle: 135, stops: [[0, plan.background], [1, plan.accent || plan.background]] });
    if (plan.name) { S.name = plan.name; S.nameIn.value = plan.name; }
    S.canvas.requestRenderAll(); commit(); drawProps();
  }
  async function drawAi(d) {
    d.replaceChildren(el("h3", { text: "AI assist" }), el("p", { class: "cs-hint", text: "Loading…" }));
    if (!S.signedIn) { d.replaceChildren(el("h3", { text: "AI assist" }), signInBox("use AI assist")); return; }
    const list = await aiServers();
    if (S.tab !== "ai") return;
    if (!list.length) {
      d.replaceChildren(el("h3", { text: "AI assist" }),
        el("p", { class: "cs-hint", text: "AI assist runs on the AI your server set up for itself, so it's on the server's own key and plan. None of your servers has one yet." }),
        el("p", { class: "cs-hint", text: "A server admin can add one (Claude, ChatGPT, Gemini, Grok and more) in the dashboard: Servers → Community → AI." }),
        el("a", { class: "btn green small", href: "#/community", text: "Set up a server's AI" }));
      return;
    }
    const pick = el("select", { "aria-label": "Which server's AI" }, ...list.map(g => el("option", { value: g.id, text: `${g.name} · ${g.service}`, selected: g.id === S.aiGuild })));
    pick.addEventListener("change", () => { S.aiGuild = pick.value; });
    const prompt = el("textarea", { rows: "3", maxlength: "600", placeholder: "Describe it: a giveaway banner for Elden Ring, dark red, ends Friday" });
    const make = el("button", { type: "button", class: "btn green small", text: "✨ Make it" });
    make.addEventListener("click", aiBusy(make, async () => { if (!prompt.value.trim()) throw new Error("Describe what you want first."); await aiDesign(prompt.value.trim()); }));
    const texts = selList().filter(isText);
    const rewrite = (style) => { const b = btn(style, () => {}, "cs-chip"); b.onclick = aiBusy(b, async () => { const l = selList().filter(isText); if (!l.length) throw new Error("Pick some text on the canvas first."); for (const o of l) { const r = await askAi("rewrite", o.text, { style }); o.set({ text: r.text }); o.initDimensions(); } S.canvas.requestRenderAll(); commit(); drawProps(); }); return b; };
    const custom = el("input", { type: "text", maxlength: "60", placeholder: "Or say how: more spooky, for kids…" });
    const ideasOut = el("div", { class: "cs-chips" });
    const ideasIn = el("input", { type: "text", maxlength: "200", placeholder: "What's it for? A Halloween sale, game night…" });
    const ideasB = el("button", { type: "button", class: "cs-ib", text: "Get 5 ideas" });
    ideasB.addEventListener("click", aiBusy(ideasB, async () => {
      const r = await askAi("ideas", ideasIn.value.trim() || S.name);
      ideasOut.replaceChildren(...r.ideas.map(t => btn(t, () => { const l = selList().filter(isText); if (l.length) { l.forEach(o => { o.set({ text: t }); o.initDimensions(); }); S.canvas.requestRenderAll(); commit(); } else addText(t, { size: Math.round(S.h / 9) }); }, "cs-chip")));
    }));
    const palIn = el("input", { type: "text", maxlength: "200", placeholder: "A mood: cyberpunk night, cozy autumn, toxic green…" });
    const palOut = el("div", { class: "cs-swatches" });
    const palB = el("button", { type: "button", class: "cs-ib", text: "Get colors" });
    palB.addEventListener("click", aiBusy(palB, async () => {
      const { colors } = await askAi("colors", palIn.value.trim() || S.name);
      const sw = [colors.background, colors.accent, colors.accent2, colors.text].filter(Boolean);
      palOut.replaceChildren(...sw.map(c => { const b = el("button", { type: "button", class: "cs-sw", style: { background: c }, title: `${c}: click to use on what's picked (or the background)` }); b.addEventListener("click", () => { const l = selList(); if (l.length) l.forEach(o => { if (o.svcIcon) iconParts(o).forEach(p => p.set({ stroke: c })); else o.set({ fill: c }); o.dirty = true; }); else S.canvas.backgroundColor = c; S.canvas.requestRenderAll(); commit(); }); return b; }),
        btn("Use all", () => { if (colors.background) S.canvas.backgroundColor = colors.background; S.canvas.getObjects().forEach(o => { if (isText(o) && typeof o.fill === "string") o.set({ fill: o.svcRole === "label" || o.svcRole === "cut" ? (colors.accent || o.fill) : (colors.text || o.fill) }); }); S.canvas.requestRenderAll(); commit(); }, "cs-chip"));
      saveBrand([...sw, ...brandColors()]);
    }));
    d.replaceChildren(el("h3", { text: "AI assist" }),
      el("label", { class: "cs-field" }, "Uses the AI set up by", pick),
      sec("Make a design from a sentence", prompt, make, el("p", { class: "cs-hint", text: "It picks a template, finds the game on Steam, writes the words and picks colors. Then it's all yours to change." })),
      sec("Rewrite the picked text", texts.length ? null : el("p", { class: "cs-hint", text: "Click some text on the canvas, then pick a style." }),
        el("div", { class: "cs-chips" }, ...["catchier", "shorter", "more hype", "funnier", "more professional", "fixed spelling"].map(rewrite)),
        el("div", { class: "cs-row" }, custom, (() => { const b = el("button", { type: "button", class: "cs-ib", text: "Go" }); b.addEventListener("click", aiBusy(b, async () => { const l = selList().filter(isText); if (!l.length) throw new Error("Pick some text on the canvas first."); if (!custom.value.trim()) throw new Error("Say how to change it."); for (const o of l) { const r = await askAi("rewrite", o.text, { style: custom.value.trim() }); o.set({ text: r.text }); o.initDimensions(); } S.canvas.requestRenderAll(); commit(); })); return b; })())),
      sec("Headline ideas", el("div", { class: "cs-row" }, ideasIn, ideasB), ideasOut, el("p", { class: "cs-hint", text: "Click one to put it on the canvas (or into the picked text)." })),
      sec("Color ideas", el("div", { class: "cs-row" }, palIn, palB), palOut),
      el("p", { class: "cs-hint", text: `Each person gets 40 AI helps a day per server${typeof S.aiLeft === "number" ? `, ${S.aiLeft} left today` : ""}.` }));
  }

  // ---------- icons (Tabler Icons, MIT) ----------
  let ICONS = null;
  const iconSvg = (name, color = "currentColor", width = 2) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
  function iconSection() {
    const grid = el("div", { class: "cs-icons" }, el("p", { class: "cs-hint", text: "Loading icons…" }));
    const q = el("input", { type: "search", placeholder: "Search icons: trophy, controller, twitch…", "aria-label": "Search icons" });
    const draw = () => {
      if (!ICONS) return;
      const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const names = Object.keys(ICONS).filter(n => words.every(w => n.replace(/-/g, " ").includes(w) || (w === "controller" && n.includes("gamepad")) || (w === "money" && /coin|dollar|discount/.test(n))));
      grid.replaceChildren(...(names.length ? names.slice(0, 160).map(n => { const b = el("button", { type: "button", title: n.replace(/-/g, " "), "aria-label": n.replace(/-/g, " ") }); b.innerHTML = iconSvg(n); b.addEventListener("click", () => addIcon(n)); return b; }) : [el("p", { class: "cs-hint", text: "No icon by that name." })]));
    };
    q.addEventListener("input", draw);
    (ICONS ? Promise.resolve() : fetch("/studio/icons.json").then(r => r.json()).then(j => { ICONS = j; })).then(draw).catch(() => grid.replaceChildren(el("p", { class: "cs-hint", text: "Icons didn't load." })));
    return sec("Icons", q, grid);
  }
  async function addIcon(name, color = "#ffffff") {
    const { objects, options } = await F.loadSVGFromString(iconSvg(name, color, 2));
    const g = F.util.groupSVGElements(objects.filter(Boolean), options);
    const size = Math.min(S.w, S.h) * .28, s2 = size / Math.max(g.width, g.height);
    g.set({ scaleX: s2, scaleY: s2, left: S.w / 2, top: S.h / 2, svcIcon: name, svcName: name.replace(/-/g, " ") + " icon" });
    place(g);
  }
  const iconParts = o => (o.type === "group" ? o.getObjects() : [o]);
  function iconProps(o) {
    const first = iconParts(o)[0];
    return sec("Icon", colorRow(first?.stroke || "#ffffff", v => { iconParts(o).forEach(p => p.set({ stroke: v || "#ffffff" })); o.dirty = true; }),
      slider("Thickness", Math.round((first?.strokeWidth || 2) * 10), 5, 40, 1, v => { iconParts(o).forEach(p => p.set({ strokeWidth: v / 10 })); o.dirty = true; }, v => (v / 10).toFixed(1)),
      el("label", { class: "cs-row" }, (() => { const c = el("input", { type: "checkbox", checked: Boolean(first?.fill && first.fill !== "none") }); c.addEventListener("change", () => { iconParts(o).forEach(p => p.set({ fill: c.checked ? p.stroke : "" })); o.dirty = true; S.canvas.requestRenderAll(); commit(); }); return c; })(), el("span", { text: "Filled in" })));
  }

  // ---------- the community gallery ----------
  function viewSwitch() {
    const mk = (v, t) => btn(t, () => { S.tplView = v; drawDrawer(); }, "cs-chip" + ((S.tplView || "ready") === v ? " on" : ""));
    return el("div", { class: "cs-chips cs-switch" }, mk("ready", "Ready-made"), mk("community", "✦ Community"));
  }
  async function remix(id) {
    const { item } = await S.api(`/api/studio/gallery/item?id=${encodeURIComponent(id)}&remix=1`);
    if (S.dirty && S.signedIn) await saveNow(true);
    S.id = null; S.name = `${item.name} (remix)`; S.nameIn.value = S.name;
    await loadDoc(item.doc); markDirty();
    S.toast(`Remixing "${item.name}" by ${item.author}. It's your copy now, change anything.`);
    try { history.replaceState(null, "", "/creator-studio"); } catch { /* fine */ }
  }
  function shareLink(id) { return `${location.origin}/creator-studio?remix=${id}`; }
  async function drawCommunity(d) {
    S.gal = S.gal || { sort: "top", kind: "", q: "" };
    const g = S.gal, grid = el("div", { class: "cs-grid" }, el("p", { class: "cs-hint", text: "Loading…" }));
    const q = el("input", { type: "search", placeholder: "Search shared designs…", value: g.q, "aria-label": "Search shared designs" });
    let t = 0; q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { g.q = q.value.trim(); load(); }, 300); });
    const chip = (key, v, label) => btn(label, () => { g[key] = g[key] === v && key === "kind" ? "" : v; drawDrawer(); }, "cs-chip" + (g[key] === v ? " on" : ""));
    d.replaceChildren(el("h3", { text: "Templates" }), viewSwitch(),
      el("p", { class: "cs-hint", text: "Designs other people made and shared. Remix one and it becomes your own copy." }), q,
      el("div", { class: "cs-chips" }, chip("sort", "top", "Popular"), chip("sort", "new", "Newest"), chip("sort", "remixed", "Most remixed")),
      el("div", { class: "cs-chips" }, chip("kind", "animated", "Animated"), chip("kind", "square", "Square"), chip("kind", "wide", "Wide"), chip("kind", "tall", "Tall")),
      grid, S.signedIn ? btn("✦ Share this design", () => useModal("publish"), "btn green small") : null);
    async function load() {
      try {
        const { items } = await S.api(`/api/studio/gallery?sort=${g.sort}&kind=${g.kind}&q=${encodeURIComponent(g.q)}`);
        if (!grid.isConnected) return;
        if (!items.length) { grid.replaceChildren(el("p", { class: "cs-hint", text: g.q || g.kind ? "Nothing matches that yet." : "Nobody has shared a design yet. Be the first: press Share this design." })); return; }
        grid.replaceChildren(...items.map(it => {
          const like = btn((it.liked ? "♥ " : "♡ ") + it.likes, async e => {
            e.stopPropagation();
            if (!S.signedIn) return S.toast("Sign in to like designs.");
            try { const r = await S.api("/api/studio/gallery/like", { id: it.id }); it.liked = r.liked; it.likes = r.likes; like.textContent = (r.liked ? "♥ " : "♡ ") + r.likes; like.classList.toggle("on", r.liked); } catch (err) { S.toast(err.message, "error"); }
          }, "cs-chip cs-like" + (it.liked ? " on" : ""));
          like.title = "Like";
          const more = btn("⋯", e => {
            e.stopPropagation();
            const r = more.getBoundingClientRect();
            ctxMenuAt(r.left, r.bottom, [
              ["Remix it", () => remix(it.id).catch(err => S.toast(err.message, "error"))],
              ["Copy share link", async () => { try { await navigator.clipboard.writeText(shareLink(it.id)); S.toast("Link copied. Anyone who opens it gets their own copy to edit."); } catch { prompt("Copy this link", shareLink(it.id)); } }],
              it.mine || S.isOwner ? ["Remove from the gallery", async () => { if (!confirm(`Remove "${it.name}" from the gallery?`)) return; try { await S.api("/api/studio/gallery/remove", { id: it.id }); load(); } catch (err) { S.toast(err.message, "error"); } }] : null,
              !it.mine && S.signedIn ? ["Report it", async () => { if (!confirm("Report this design as not OK to share?")) return; try { await S.api("/api/studio/gallery/report", { id: it.id }); S.toast("Thanks. It gets hidden for a check if others report it too."); } catch (err) { S.toast(err.message, "error"); } }] : null
            ].filter(Boolean));
          }, "cs-chip");
          more.setAttribute("aria-label", "More");
          const tile = el("div", { class: "cs-tile cs-gal", role: "button", tabindex: "0", title: `Remix "${it.name}"` },
            el("div", { class: "cs-galpic" }, el("img", { src: it.thumb, alt: it.name, loading: "lazy" }), it.animated ? el("span", { class: "cs-tag", text: "▶ GIF" }) : null),
            el("b", { text: it.name }), el("small", { text: `by ${it.author} · ${it.w}×${it.h}` }),
            el("div", { class: "cs-row" }, like, el("span", { class: "cs-mini", text: it.remixes ? `${it.remixes} remix${it.remixes === 1 ? "" : "es"}` : "" }), el("span", { style: { flex: "1" } }), more));
          const go = () => remix(it.id).catch(err => S.toast(err.message, "error"));
          tile.addEventListener("click", go); tile.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
          return tile;
        }));
      } catch (e) { grid.replaceChildren(el("p", { class: "cs-hint", text: e.message })); }
    }
    load();
  }
  function ctxMenuAt(x, y, items) {
    closeCtx();
    const m = el("div", { class: "cs-ctx", role: "menu" }, ...items.map(([t, fn]) => { const b = el("button", { type: "button", role: "menuitem", text: t }); b.addEventListener("click", () => { closeCtx(); fn(); }); return b; }));
    document.body.append(m);
    const r = m.getBoundingClientRect();
    Object.assign(m.style, { left: Math.min(x, window.innerWidth - r.width - 8) + "px", top: Math.min(y, window.innerHeight - r.height - 8) + "px" });
  }
  /** The picture people see in the gallery: a small GIF if the design moves, otherwise a JPEG. */
  async function galleryThumb() {
    const moving = isMoving();
    if (moving) {
      for (const [side, fps, colors] of [[360, 10, 128], [300, 8, 96], [240, 8, 64]]) { const g = await makeGif("mine", side, { fps, colors }); if (sizeOf(g) <= 250_000) return { thumb: g, animated: true }; }
    }
    let q = .82, url;
    do { url = exportURL({ format: "jpeg", quality: q, scale: Math.min(1, 520 / Math.max(S.w, S.h)), bg: "#0f1724" }); q -= .12; } while (sizeOf(url) > 250_000 && q > .3);
    return { thumb: url, animated: moving };
  }

  // ---------- the left drawer ----------
  function drawLayersIfOpen() { if (S.tab === "layers") drawDrawer(); }
  function sec(label, ...kids) { return el("div", { class: "cs-sec" }, label ? el("div", { class: "cs-label", text: label }) : null, ...kids); }
  function btn(text, fn, cls = "cs-ib") { const b = el("button", { type: "button", class: cls }, text); b.addEventListener("click", fn); return b; }

  function gamePicker(after) {
    const box = el("div", { class: "cs-sec" });
    const input = el("input", { type: "search", placeholder: "Search any Steam game…", "aria-label": "Search Steam games" });
    const out = el("div", { class: "cs-results" });
    let t = 0;
    input.addEventListener("input", () => {
      clearTimeout(t);
      const q = input.value.trim(); if (q.length < 2) { out.replaceChildren(); return; }
      t = setTimeout(async () => {
        try {
          const { games } = await S.api("/api/studio/games?q=" + encodeURIComponent(q));
          out.replaceChildren(...(games.length ? games.map(g => {
            // if Steam's picture won't load, show the game's initial on a tile instead of a broken image
            const ph = el("span", { class: "cs-resph", text: (g.name.match(/[A-Za-z0-9]/)?.[0] || "?").toUpperCase(), hidden: true });
            const img = el("img", { src: g.art, alt: "", loading: "lazy" });
            img.addEventListener("error", () => { img.remove(); ph.hidden = false; });
            const b = el("button", { type: "button", class: "cs-result" }, img, ph, el("span", { text: g.name })); b.addEventListener("click", () => pickGame(g.appid, after)); return b;
          }) : [el("p", { class: "cs-hint", text: "Nothing on Steam by that name." })]));
        } catch (e) { out.replaceChildren(el("p", { class: "cs-hint", text: e.message })); }
      }, 280);
    });
    box.append(input, out);
    if (S.game) {
      const g = S.game, pr = g.price;
      box.prepend(el("div", { class: "cs-gamecard" },
        el("img", { src: art(g.pics[0]?.url), alt: "", style: { width: "100%", borderRadius: "7px" } }),
        el("b", { text: g.name }),
        el("small", { class: "cs-hint", text: pr?.free ? "Free to play" : pr?.now != null ? `${money(pr.now, pr.currency)}${pr.cut ? ` (−${pr.cut}%)` : ""}${pr.low ? ` · lowest ever ${money(pr.low, pr.currency)}` : ""}` : "No price right now" }),
        el("div", { class: "cs-row" }, btn("Put into my design", () => swapGame(), "cs-ib cs-go"), btn("Clear", () => { S.game = null; S.free = null; drawDrawer(); }))));
    }
    return box;
  }
  /** Which server name goes on templates: none until they pick one, or type their own. */
  function serverPicker() {
    const PH = ["Your server", "the server", "the Discord", "Game Junkies"];
    const pick = el("select", { "aria-label": "Server name on templates" }, el("option", { value: "", text: "No server name (shows “Your server”)" }),
      ...S.allServers.map(g => el("option", { value: g.name, text: g.name, selected: S.server === g.name })),
      el("option", { value: "\u0000custom", text: "Type a name…", selected: Boolean(S.server) && !S.allServers.some(g => g.name === S.server) }));
    const custom = el("input", { type: "text", maxlength: "60", placeholder: "Server or channel name", value: S.allServers.some(g => g.name === S.server) ? "" : S.server, hidden: !(S.server && !S.allServers.some(g => g.name === S.server)) });
    const apply = name => {
      const old = S.server; S.server = name;
      const from = old ? [old] : PH, to = name || "Your server";
      let changed = false;
      S.canvas.getObjects().filter(o => o.svcRole === "server" && isText(o)).forEach(o => { for (const f of from) if (o.text.includes(f)) { o.set({ text: o.text.split(f).join(to) }); o.initDimensions(); changed = true; break; } });
      if (changed) { S.canvas.requestRenderAll(); commit(); }
      thumbs.clear();
    };
    pick.addEventListener("change", () => { if (pick.value === "\u0000custom") { custom.hidden = false; custom.focus(); return; } custom.hidden = true; custom.value = ""; apply(pick.value); drawDrawer(); });
    let t = 0; custom.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => apply(custom.value.trim()), 400); });
    return sec("Server name", pick, custom, el("p", { class: "cs-hint", text: "Only goes on templates that show a server name. Change it any time." }));
  }
  async function pickGame(appid, after) {
    S.drawer.classList.add("busy");
    try { const { game } = await S.api("/api/studio/game?appid=" + appid); S.game = game; S.colors = null; if (S.free && S.free.appid !== appid) S.free = null; }
    catch (e) { S.toast(e.message, "error"); }
    finally { S.drawer.classList.remove("busy"); }
    drawDrawer(); after?.();
  }

  async function drawDrawer() {
    const d = S.drawer, tab = S.tab;
    if (tab === "templates" && S.tplView === "community") { return drawCommunity(d); }
    if (tab === "templates") {
      const free = el("div", { class: "cs-chips" });
      if (S.signedIn) {
        S.api("/api/free").then(r => {
          const games = (r.platforms || []).flatMap(p => p.games.filter(g => !g.dlc).map(g => ({ ...g, shop: p.shop }))).slice(0, 8);
          free.replaceChildren(...games.map(g => { const b = el("button", { type: "button", class: "cs-chip", text: "🎁 " + g.title }); b.addEventListener("click", async () => {
            try { const { games: hits } = await S.api("/api/studio/games?q=" + encodeURIComponent(g.title)); if (!hits[0]) throw new Error("I couldn't find that one on Steam."); S.free = { shop: g.shop, expiry: g.expiry, appid: hits[0].appid }; await pickGame(hits[0].appid); }
            catch (e) { S.toast(e.message, "error"); }
          }); return b; }));
        }).catch(() => {});
      }
      const groups = [...new Set(T.map(t => t.tags))];
      d.replaceChildren(el("h3", { text: "Templates" }), viewSwitch(),
        el("p", { class: "cs-hint", text: "Pick a game first and the templates fill in its art, name, price and colors. Everything stays editable." }),
        gamePicker(),
        serverPicker(),
        S.signedIn ? sec("Free right now", free) : null,
        ...groups.map(gr => sec(gr === "Game" ? "For a game" : gr, el("div", { class: "cs-grid" }, ...T.filter(t => t.tags === gr).map(t => {
          const p = PRESET[t.preset];
          const b = el("button", { type: "button", class: "cs-tile" }, tplThumb(t), el("b", { text: t.name }), el("small", { text: `${p.name} · ${p.w}×${p.h}` }));
          b.addEventListener("click", () => applyTemplate(t));
          return b;
        })))));
      return;
    }
    if (tab === "sizes") {
      const scaleIn = el("input", { type: "checkbox", checked: true, id: "cs-scale" });
      const copyIn = el("input", { type: "checkbox", id: "cs-copy" });
      const afterSize = () => { if (copyIn.checked) { S.id = null; S.name = `${S.name.replace(/ \(\d+×\d+\)$/, "")} (${S.w}×${S.h})`; S.nameIn.value = S.name; S.toast("Made a copy in the new size. The original is still in My designs."); } };
      const cw = el("input", { type: "number", min: "16", max: "4096", value: String(S.w), "aria-label": "Width" }), ch = el("input", { type: "number", min: "16", max: "4096", value: String(S.h), "aria-label": "Height" });
      d.replaceChildren(el("h3", { text: "Sizes" }),
        el("label", { class: "cs-row", for: "cs-scale" }, scaleIn, el("span", { class: "cs-hint", text: "Resize what's on the canvas to fit" })),
        S.signedIn ? el("label", { class: "cs-row", for: "cs-copy" }, copyIn, el("span", { class: "cs-hint", text: "Keep the original and make a copy in the new size" })) : null,
        ...PRESETS.map(g => sec(g.group, el("div", { class: "cs-sizes" }, ...g.items.map(p => {
          const b = el("button", { type: "button", class: "cs-size-btn" + (S.preset.id === p.id ? " on" : "") }, el("span", { text: p.name }), el("small", { text: `${p.w}×${p.h}` }));
          b.addEventListener("click", async () => { await setSize(PRESET[p.id], { scale: scaleIn.checked }); afterSize(); if (p.clear && !S.canvas.getObjects().length) S.canvas.backgroundColor = ""; S.canvas.requestRenderAll(); commit(); drawDrawer(); });
          return b;
        })))),
        sec("Custom size", el("div", { class: "cs-row" }, cw, el("span", { text: "×" }), ch, btn("Set", async () => {
          const w = clamp(Math.round(+cw.value || 0), 16, 4096), hh = clamp(Math.round(+ch.value || 0), 16, 4096);
          await setSize({ id: "custom", name: "Custom", w, h: hh, pv: "post", use: "post" }, { scale: scaleIn.checked }); afterSize(); commit(); drawDrawer();
        }))));
      return;
    }
    if (tab === "text") {
      const add = (label, o) => { const b = el("button", { type: "button", style: { fontFamily: `"${o.font}"`, fontWeight: String(o.weight), fontSize: Math.min(26, o.size / 3) + "px" }, text: label }); b.addEventListener("click", () => addText(o.text ?? label, o)); return b; };
      d.replaceChildren(el("h3", { text: "Text" }),
        el("div", { class: "cs-textadd" },
          add("Add a heading", { font: "Montserrat", weight: 900, size: Math.round(S.h / 7), text: "Your heading" }),
          add("Add a subheading", { font: "Inter", weight: 700, size: Math.round(S.h / 14), text: "A short line" }),
          add("Add body text", { font: "Inter", weight: 400, size: Math.round(S.h / 22), text: "Something worth reading" })),
        sec("Ready-made styles", el("div", { class: "cs-grid" }, ...[
          ["BIG NEWS", { font: "Bebas Neue", size: S.h / 4, color: "#ffffff", shadow: new F.Shadow({ color: "#4da3ffcc", blur: 40 }) }],
          ["GG EZ", { font: "Lilita One", size: S.h / 5, color: "#ffd60a", stroke: "#1b1030", strokeWidth: S.h / 50, paintFirst: "stroke" }],
          ["Free this week", { font: "Montserrat", weight: 900, size: S.h / 8, color: "#3ddc97" }],
          ["NEON", { font: "Orbitron", weight: 900, size: S.h / 6, color: "#f47fff", shadow: new F.Shadow({ color: "#f47fff", blur: 30 }) }],
          ["WOW!", { font: "Bangers", size: S.h / 4, color: "#ff3b5c", stroke: "#ffffff", strokeWidth: S.h / 60, paintFirst: "stroke", angle: -6 }],
          ["Level up", { font: "Press Start 2P", size: S.h / 14, color: "#ffffff", shadow: new F.Shadow({ color: "#ff0033", blur: 0, offsetX: 4, offsetY: 4 }) }],
          ["sale ends soon", { font: "Permanent Marker", size: S.h / 9, color: "#ffffff" }],
          ["RANKED", { font: "Russo One", size: S.h / 6, color: gradient({ angle: 90, stops: [[0, "#ffd60a"], [1, "#ff8a00"]] }) }]
        ].map(([t, o]) => { const b = el("button", { type: "button", class: "cs-tile" }, el("div", { class: "cs-ph", style: { fontFamily: `"${o.font}"`, fontSize: "18px", color: typeof o.color === "string" ? o.color : "#ffd60a" }, text: t })); b.addEventListener("click", () => addText(t, { weight: 400, ...o })); return b; }))),
        sec("Your own font", (() => { const f = el("input", { type: "file", accept: ".ttf,.otf,.woff,.woff2", hidden: true }); f.addEventListener("change", async () => { const file = f.files[0]; f.value = ""; if (file) await uploadFont(file); }); const b = el("button", { type: "button", class: "cs-drop" }, el("b", { text: "Aa" }), "Upload a font file", el("small", { text: "TTF, OTF or WOFF, up to 1.5 MB. It's saved with your design." })); b.addEventListener("click", () => f.click()); return el("div", {}, b, f); })(),
          Object.keys(S.fonts || {}).length ? el("div", { class: "cs-fontlist" }, ...Object.keys(S.fonts).map(f => { const b = el("button", { type: "button", class: "cs-font", style: { fontFamily: `"${f}"` }, text: f }); b.addEventListener("click", () => useFont(f)); return b; })) : null),
        sec("Fonts", el("div", { class: "cs-fontlist" }, ...FONTS.map(([f]) => { const b = el("button", { type: "button", class: "cs-font", style: { fontFamily: `"${f}"` }, text: f });
          b.addEventListener("click", async () => { const l = selList().filter(isText); if (!l.length) return addText(f, { font: f, weight: 400, size: S.h / 9 }); await fontReady(f); l.forEach(o => { o.set({ fontFamily: f }); o.initDimensions(); }); S.canvas.requestRenderAll(); commit(); drawProps(); });
          return b; }))));
      return;
    }
    if (tab === "shapes") {
      const SH = [["rect", "■"], ["round", "▢"], ["pill", "⬭"], ["circle", "●"], ["ring", "○"], ["triangle", "▲"], ["star", "★"], ["burst", "✹"], ["hex", "⬢"], ["diamond", "◆"], ["line", "━"], ["arrow", "➜"], ["heart", "♥"], ["bubble", "💬"]];
      d.replaceChildren(el("h3", { text: "Shapes" }), el("p", { class: "cs-hint", text: "Click to add. Change colors, gradients, outlines and corners on the right." }),
        el("div", { class: "cs-shapes" }, ...SH.map(([k, ic]) => { const b = el("button", { type: "button", class: "cs-shape", title: k, text: ic }); b.addEventListener("click", () => { place(shapeOf(k, Math.min(S.w, S.h) * .35)); }); return b; })));
      return;
    }
    if (tab === "uploads") {
      const file = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true });
      file.addEventListener("change", async () => { for (const f of file.files) await addFile(f); file.value = ""; });
      const drop = el("button", { type: "button", class: "cs-drop" }, el("b", { text: "⬆" }), "Upload pictures", el("small", { text: "Or drag them onto the canvas, or paste with Ctrl+V" }));
      drop.addEventListener("click", () => file.click());
      const urlIn = el("input", { type: "text", placeholder: "Paste a Steam or Discord picture link" });
      const avatars = [];
      if (S.signedIn && S.ctx.state.me.user?.avatar) avatars.push(["Your Discord picture", S.ctx.state.me.user.avatar.replace(/size=\d+/, "size=512")]);
      S.servers.filter(g => g.icon).slice(0, 6).forEach(g => avatars.push([g.name, g.icon.replace(/size=\d+/, "size=512")]));
      d.replaceChildren(el("h3", { text: "Uploads" }), drop, file,
        sec("From a link", el("div", { class: "cs-row" }, urlIn, btn("Add", () => { const u = urlIn.value.trim(); if (u) addImageUrl(u); }))),
        avatars.length ? sec("Yours", el("div", { class: "cs-grid" }, ...avatars.map(([n, u]) => { const b = el("button", { type: "button", class: "cs-tile sq" }, el("img", { src: u, alt: "" }), el("small", { text: n })); b.addEventListener("click", () => addImageUrl(u, { size: .45, name: n })); return b; }))) : null,
        el("p", { class: "cs-hint", text: "Pictures stay with your design. Big ones are shrunk a little so designs open fast." }));
      return;
    }
    if (tab === "games") {
      const pics = S.game ? S.game.pics : [];
      d.replaceChildren(el("h3", { text: "Game art" }), el("p", { class: "cs-hint", text: "Official art from Steam: store pictures, library art with see-through logos, and screenshots." }),
        gamePicker(),
        S.game ? sec("Add game details", el("div", { class: "cs-chips" }, ...gameBits().map(([t, fn]) => btn(t, fn, "cs-chip"))), el("p", { class: "cs-hint", text: "These refill when you pick another game and press Put into my design." })) : null,
        pics.length ? sec("Click to add · ⤢ to fill the canvas", el("div", { class: "cs-grid" }, ...pics.map(p => {
          const tile = el("div", { class: "cs-tile" }, el("img", { src: art(p.url), alt: p.label, loading: "lazy", onerror: e => { e.target.closest(".cs-tile")?.remove(); } }), el("small", { text: p.label }));
          tile.addEventListener("click", e => { if (e.target.closest("button")) return; addImageUrl(p.url, { name: `${S.game.name}: ${p.label}` }); });
          tile.append(btn("⤢ Fill", e => { e.stopPropagation(); addImageUrl(p.url, { fill: true, name: `${S.game.name}: ${p.label}` }); }, "cs-chip"));
          return tile;
        }))) : null);
      return;
    }
    if (tab === "elements") {
      const qrIn = el("input", { type: "text", placeholder: "A link, like your server invite", value: S.lastQR || "" });
      const effects = [["Film grain", "grain"], ["Vignette", "vignette"], ["Scanlines", "scan"], ["Light leak", "leak"], ["Glow", "orb"], ["Halftone dots", "halftone"], ["Dark fade", "fade"], ["Color wash", "wash"]];
      d.replaceChildren(el("h3", { text: "Elements" }),
        iconSection(),
        sec("Effects", el("div", { class: "cs-chips" }, ...effects.map(([t, k]) => btn(t, () => addEffect(k), "cs-chip"))), el("p", { class: "cs-hint", text: "Laid over the whole design. Change the strength with Opacity, or how it mixes with Blend." })),
        sec("QR code", el("div", { class: "cs-row" }, qrIn, btn("Add", () => { const v = qrIn.value.trim(); if (!v) return S.toast("Type a link or some text first."); S.lastQR = v; addQR(v); })), el("p", { class: "cs-hint", text: "Great on posters and stream screens. Pick it later to change the link or colors." })),
        S.servers.length ? sec("Server card", el("div", { class: "cs-chips" }, ...S.servers.slice(0, 8).map(g => btn(g.name, () => addServerCard(g), "cs-chip")))) : null,
        sec("Badges", el("div", { class: "cs-badges" }, ...BADGES.map(([t, bg, fg]) => { const b = el("button", { type: "button", class: "cs-badge", style: { background: bg, color: fg }, text: t }); b.addEventListener("click", () => addBadge(t, bg, fg)); return b; }))),
        sec("Emoji", el("div", { class: "cs-emoji" }, ...EMOJI.map(e => { const b = el("button", { type: "button", text: e, "aria-label": e }); b.addEventListener("click", () => addText(e, { font: "Inter", weight: 400, size: Math.min(S.w, S.h) * .3, width: Math.min(S.w, S.h) * .4 })); return b; }))),
        el("p", { class: "cs-hint", text: "Emoji are drawn by your device, so they look a little different on Windows, Mac and phones. Download once you like it and it stays that way." }));
      return;
    }
    if (tab === "ai") return drawAi(d);
    if (tab === "brand") return drawBrand(d);
    if (tab === "draw") {
      const c = S.canvas;
      S.brush = S.brush || { kind: "pencil", color: "#ffffff", width: 12 };
      const apply = () => {
        const b = S.brush;
        const br = b.kind === "spray" ? new F.SprayBrush(c) : b.kind === "circle" ? new F.CircleBrush(c) : new F.PencilBrush(c);
        br.color = b.kind === "marker" ? b.color + "88" : b.color; br.width = b.kind === "marker" ? b.width * 2.4 : b.width;
        if (b.kind === "glow") br.shadow = new F.Shadow({ color: b.color, blur: b.width * 1.6 });
        if (br.decimate !== undefined) br.decimate = 2;
        c.freeDrawingBrush = br;
      };
      const on = el("button", { type: "button", class: "btn " + (c.isDrawingMode ? "gray" : "green") + " small", text: c.isDrawingMode ? "Stop drawing" : "Start drawing" });
      on.addEventListener("click", () => { c.isDrawingMode = !c.isDrawingMode; if (c.isDrawingMode) { c.discardActiveObject(); apply(); } c.requestRenderAll(); drawDrawer(); });
      const kinds = el("div", { class: "cs-chips" }, ...[["pencil", "Pen"], ["marker", "Marker"], ["glow", "Neon"], ["spray", "Spray"], ["circle", "Dots"]].map(([k, t]) => btn(t, () => { S.brush.kind = k; apply(); drawDrawer(); }, "cs-chip" + (S.brush.kind === k ? " on" : ""))));
      d.replaceChildren(el("h3", { text: "Draw" }), el("p", { class: "cs-hint", text: "Draw straight on the design, like circling something in a screenshot. Each stroke becomes its own layer you can move or delete." }),
        on, sec("Brush", kinds), sec("Color", colorRow(S.brush.color, v => { S.brush.color = v || "#ffffff"; apply(); })),
        sec("Size", slider("Width", S.brush.width, 1, 120, 1, v => { S.brush.width = v; apply(); })));
      if (c.isDrawingMode) apply();
      return;
    }
    if (tab === "bg") {
      const set = v => { S.canvas.backgroundColor = v; S.canvas.requestRenderAll(); commit(); };
      const color = el("input", { type: "color", value: hexOf(typeof S.canvas.backgroundColor === "string" ? S.canvas.backgroundColor : "#0f1724") });
      color.addEventListener("input", () => { S.canvas.backgroundColor = color.value; S.canvas.requestRenderAll(); commitSoon(); });
      d.replaceChildren(el("h3", { text: "Background" }),
        sec("Color", el("div", { class: "cs-row" }, color, el("span", { class: "cs-hint", text: "Pick any color" })),
          el("div", { class: "cs-swatches" }, (() => { const b = el("button", { type: "button", class: "cs-sw none", title: "See-through", "aria-label": "See-through" }); b.addEventListener("click", () => set("")); return b; })(),
            ...SWATCHES.map(c => { const b = el("button", { type: "button", class: "cs-sw", style: { background: c }, title: c, "aria-label": c }); b.addEventListener("click", () => set(c)); return b; }))),
        sec("Gradients", el("div", { class: "cs-swatches" }, ...GRADIENTS.map(([a, b2]) => { const b = el("button", { type: "button", class: "cs-sw", style: { background: `linear-gradient(135deg, ${a}, ${b2})` } }); b.addEventListener("click", () => set(gradient({ angle: 135, stops: [[0, a], [1, b2]] }))); return b; }))),
        S.colors ? sec("From the game's art", el("div", { class: "cs-swatches" }, ...[S.colors.dark, S.colors.accent, S.colors.accent2].map(c => { const b = el("button", { type: "button", class: "cs-sw", style: { background: c } }); b.addEventListener("click", () => set(c)); return b; }),
          (() => { const b = el("button", { type: "button", class: "cs-sw", style: { background: `linear-gradient(135deg, ${S.colors.accent}, ${S.colors.dark})` } }); b.addEventListener("click", () => set(gradient({ angle: 135, stops: [[0, S.colors.accent], [1, S.colors.dark]] }))); return b; })())) : null,
        el("p", { class: "cs-hint", text: "For a picture background, add one from Uploads or Game art and press ⤢ Fill." }));
      return;
    }
    if (tab === "layers") {
      const objs = S.canvas.getObjects().slice().reverse(), active = new Set(selList());
      let dragging = null;
      const rows = objs.map(o => {
        const name = o.svcName || (isText(o) ? `“${(o.text || "").slice(0, 28)}”` : isImg(o) ? "Picture" : o.type === "group" ? "Group" : o.type[0].toUpperCase() + o.type.slice(1));
        const icon = isText(o) ? "𝐓" : isImg(o) ? "🖼" : o.type === "group" ? "▣" : "◆";
        const eye = btn(o.visible ? "👁" : "◌", e => { e.stopPropagation(); o.set({ visible: !o.visible }); if (!o.visible) S.canvas.discardActiveObject(); S.canvas.requestRenderAll(); commit(); });
        eye.title = o.visible ? "Hide" : "Show";
        const lock = btn(o.svcLocked ? "🔒" : "🔓", e => { e.stopPropagation(); setLock(o, !o.svcLocked); drawDrawer(); });
        lock.title = o.svcLocked ? "Unlock" : "Lock in place";
        eye.className = lock.className = "";
        const row = el("div", { class: "cs-layer" + (active.has(o) ? " on" : "") + (o.visible ? "" : " off"), draggable: "true", role: "button", tabindex: "0" }, el("span", { class: "cs-lic", text: icon }), el("span", { class: "cs-lname", text: name }), eye, lock);
        row.addEventListener("click", () => { if (o.svcLocked) { S.toast("Unlock it first (🔒) to move it on the canvas."); } S.canvas.setActiveObject(o); S.canvas.requestRenderAll(); drawProps(); drawDrawer(); });
        row.addEventListener("dblclick", () => { const n = prompt("Name this layer", o.svcName || name); if (n !== null) { o.svcName = n.slice(0, 40); commit(); } });
        row.addEventListener("dragstart", () => { dragging = o; row.classList.add("drag"); });
        row.addEventListener("dragend", () => row.classList.remove("drag"));
        row.addEventListener("dragover", e => { e.preventDefault(); row.classList.add("over"); });
        row.addEventListener("dragleave", () => row.classList.remove("over"));
        row.addEventListener("drop", e => { e.preventDefault(); row.classList.remove("over"); if (!dragging || dragging === o) return; const to = S.canvas.getObjects().indexOf(o); S.canvas.moveObjectTo(dragging, to); S.canvas.requestRenderAll(); commit(); });
        return row;
      });
      d.replaceChildren(el("h3", { text: "Layers" }), el("p", { class: "cs-hint", text: "Top of the list is in front. Drag to reorder, double-click to rename." }),
        rows.length ? el("div", { class: "cs-layers" }, ...rows) : el("p", { class: "cs-hint", text: "Nothing here yet." }));
    }
  }
  const thumbs = new Map();
  let thumbQ = Promise.resolve();
  /** Draws a small live preview of a template (with the picked game's art), one at a time so the page stays quick. */
  function liveThumb(t, img) {
    const key = t.id + ":" + (S.game?.appid || 0);
    if (thumbs.has(key)) { img.src = thumbs.get(key); img.hidden = false; return; }
    thumbQ = thumbQ.then(async () => {
      if (!img.isConnected) return;
      const p = PRESET[t.preset], tw = 320, z = tw / Math.max(p.w, p.h * 16 / 9);
      const ce = document.createElement("canvas");
      const sc = new F.StaticCanvas(ce, { width: Math.round(p.w * z), height: Math.round(p.h * z), enableRetinaScaling: false, renderOnAddRemove: false });
      try {
        const g = gameData(S.game), c = await colorsFor(S.game ? g : null);
        const spec = t.build({ w: p.w, h: p.h, g, c, server: S.server, free: S.free });
        sc.backgroundColor = spec.bg ? gradient(spec.bg) : "";
        for (const part of spec.parts) { const o = await partOf(part, { c }); if (o) sc.add(o); }
        const objs = sc.getObjects();
        if (objs.some(o => o.svcRole === "logo")) objs.filter(o => o.svcRole === "title" && (o.fontSize ?? 0) >= 60).forEach(o => o.set({ visible: false }));
        sc.setZoom(z); sc.renderAll();
        const url = sc.toDataURL({ format: "png" });
        thumbs.set(key, url); img.src = url; img.hidden = false;
      } catch { /* keep the icon */ }
      finally { sc.dispose(); }
    });
  }
  function tplThumb(t) {
    const p = PRESET[t.preset];
    const ic = { deal: "🏷️", free: "🎁", gamenight: "🌙", event: "📅", outnow: "🚀", giveaway: "🎉", review: "⭐", yt: "▶️", starting: "⏳", brb: "☕", offline: "💤", panel: "🟪", icon: "🔵", banner: "🏞️", welcome: "👋", rules: "📜", "emoji-gg": "😎", sticker: "💥", ytbanner: "📺" }[t.id] || "✦";
    const box = el("div", { class: "cs-ph", style: { background: "linear-gradient(135deg, color-mix(in srgb, var(--accent) 35%, var(--input-bg)), color-mix(in srgb, var(--accent-2) 30%, var(--input-bg)))" } }, el("span", { text: ic }));
    const im = el("img", { alt: "", hidden: true, style: { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "contain", borderRadius: "7px", background: "repeating-conic-gradient(#7c8594 0 25%, #a8b0bd 0 50%) 0 0 / 10px 10px" } });
    box.style.position = "relative"; box.append(im);
    liveThumb(t, im);
    return box;
  }
  async function addBadge(text, bg, fg) {
    const size = Math.min(S.w, S.h) * .09;
    await fontReady("Montserrat", 900);
    const t = new F.Textbox(text, { fontFamily: "Montserrat", fontWeight: 900, fontSize: size, fill: fg, textAlign: "center", charSpacing: 60, left: 0, top: 0 });
    t.set({ width: t.calcTextWidth() + 4 }); t.initDimensions();
    const r = new F.Rect({ width: t.width + size * 1.1, height: t.height + size * .55, rx: size * .3, ry: size * .3, fill: bg, left: 0, top: 0 });
    const g = new F.Group([r, t], { left: S.w / 2, top: S.h / 2, svcName: `${text} badge` });
    place(g);
  }

  // ---------- the right panel: settings for what's selected ----------
  function selChanged() { drawProps(); drawLayersIfOpen(); drawFloat(); }
  function refreshProps() { if (!S.props.contains(document.activeElement)) drawProps(); }
  S.refresh = () => refreshProps();
  function slider(label, value, min, max, step, onInput, fmt = v => v) {
    const out = el("output", { text: String(fmt(value)) });
    const r = el("input", { type: "range", min: String(min), max: String(max), step: String(step), value: String(value), "aria-label": label });
    r.addEventListener("input", () => { out.textContent = String(fmt(+r.value)); onInput(+r.value); S.canvas.requestRenderAll(); commitSoon(); });
    return el("label", { class: "cs-slider" }, el("span", { text: label }), r, out);
  }
  function colorRow(value, onInput, allowNone) {
    const c = el("input", { type: "color", value: hexOf(value) });
    c.addEventListener("input", () => { onInput(c.value); S.canvas.requestRenderAll(); commitSoon(); });
    const pickTo = x => { c.value = x; onInput(x); S.canvas.requestRenderAll(); commit(); };
    const drop = root.EyeDropper ? btn("💧", async () => { try { const r = await new root.EyeDropper().open(); pickTo(r.sRGBHex.length === 7 ? r.sRGBHex : hexOf(r.sRGBHex)); } catch { /* they pressed Escape */ } }) : null;
    if (drop) drop.title = "Pick a color from the screen";
    const mine = brandColors();
    const save = btn("＋", () => { const list = [c.value, ...brandColors().filter(x => x.toLowerCase() !== c.value.toLowerCase())]; saveBrand(list); S.toast("Saved to your colors."); drawProps(); if (S.tab === "bg" || S.tab === "draw") drawDrawer(); });
    save.title = "Save this color to your colors";
    const brandRow = el("div", { class: "cs-swatches" }, ...mine.map(x => { const b = el("button", { type: "button", class: "cs-sw", style: { background: x }, title: "Your color " + x }); b.addEventListener("click", () => pickTo(x)); b.addEventListener("contextmenu", e => { e.preventDefault(); saveBrand(brandColors().filter(y => y !== x)); drawProps(); }); return b; }));
    const gameRow = S.colors ? el("div", { class: "cs-swatches" }, ...[S.colors.accent, S.colors.accent2, S.colors.dark].map(x => { const b = el("button", { type: "button", class: "cs-sw", style: { background: x }, title: "From the game's art" }); b.addEventListener("click", () => pickTo(x)); return b; })) : null;
    const sw = el("div", { class: "cs-swatches" }, ...(allowNone ? [(() => { const b = el("button", { type: "button", class: "cs-sw none", title: "None" }); b.addEventListener("click", () => { onInput(""); S.canvas.requestRenderAll(); commit(); drawProps(); }); return b; })()] : []),
      ...SWATCHES.slice(0, 11).map(x => { const b = el("button", { type: "button", class: "cs-sw", style: { background: x }, title: x }); b.addEventListener("click", () => { c.value = x; onInput(x); S.canvas.requestRenderAll(); commit(); }); return b; }));
    return el("div", { class: "cs-sec" }, el("div", { class: "cs-row" }, c, drop, save, el("span", { class: "cs-hint", text: allowNone && !value ? "None" : hexOf(value) })), sw,
      mine.length ? el("div", { class: "cs-mini", text: "Your colors (right-click to remove)" }) : null, mine.length ? brandRow : null,
      gameRow ? el("div", { class: "cs-mini", text: "From the game" }) : null, gameRow);
  }
  function fillEditor(o, key = "fill") {
    const cur = o[key], gi = gradInfo(cur);
    const mode = el("div", { class: "cs-chips" });
    const body = el("div", { class: "cs-sec" });
    const solid = () => body.replaceChildren(colorRow(typeof cur === "string" ? cur : gi?.a ?? "#ffffff", v => o.set({ [key]: v }), key === "stroke"));
    const grad = () => {
      const g = gi ?? { a: typeof cur === "string" && cur ? cur : "#4da3ff", b: "#7c6cff", angle: 135, radial: false };
      const a = el("input", { type: "color", value: hexOf(g.a) }), b = el("input", { type: "color", value: hexOf(g.b) });
      let ang = g.angle, radial = g.radial;
      const apply = () => { o.set({ [key]: gradient({ angle: ang, radial, stops: [[0, a.value], [1, b.value]] }) }); if (isText(o)) o.dirty = true; S.canvas.requestRenderAll(); commitSoon(); };
      a.addEventListener("input", apply); b.addEventListener("input", apply);
      const rad = el("input", { type: "checkbox", checked: radial }); rad.addEventListener("change", () => { radial = rad.checked; apply(); });
      body.replaceChildren(el("div", { class: "cs-row" }, a, el("span", { text: "→" }), b, el("label", { class: "cs-row" }, rad, el("span", { text: "Round" }))), slider("Angle", ang, 0, 360, 5, v => { ang = v; apply(); }, v => v + "°"));
      if (!gi) apply();
    };
    const chip = (t, on, fn) => { const c = el("button", { type: "button", class: "cs-chip" + (on ? " on" : ""), text: t }); c.addEventListener("click", () => { mode.querySelectorAll(".cs-chip").forEach(x => x.classList.remove("on")); c.classList.add("on"); fn(); }); return c; };
    mode.append(chip("Solid", !gi, () => { o.set({ [key]: gi?.a ?? "#ffffff" }); S.canvas.requestRenderAll(); commit(); solid(); }), chip("Gradient", Boolean(gi), grad));
    gi ? grad() : solid();
    return el("div", { class: "cs-sec" }, mode, body);
  }
  function shadowEditor(o) {
    const s = o.shadow;
    const on = el("input", { type: "checkbox", checked: Boolean(s) });
    const body = el("div", { class: "cs-sec" });
    const draw = () => {
      const x = o.shadow;
      if (!x) { body.replaceChildren(); return; }
      body.replaceChildren(colorRow(x.color, v => { x.color = v + (x.color?.length === 9 ? x.color.slice(7) : ""); o.dirty = true; }),
        slider("Softness", x.blur, 0, 120, 1, v => { x.blur = v; o.dirty = true; }),
        slider("Right", x.offsetX, -60, 60, 1, v => { x.offsetX = v; o.dirty = true; }),
        slider("Down", x.offsetY, -60, 60, 1, v => { x.offsetY = v; o.dirty = true; }),
        el("div", { class: "cs-chips" }, ...[["Soft", { color: "#000000aa", blur: 30, offsetX: 0, offsetY: 12 }], ["Glow", { color: "#4da3ff", blur: 40, offsetX: 0, offsetY: 0 }], ["Hard", { color: "#000000", blur: 0, offsetX: 8, offsetY: 8 }], ["Neon", { color: "#f47fff", blur: 25, offsetX: 0, offsetY: 0 }]]
          .map(([n, v]) => btn(n, () => { o.set({ shadow: new F.Shadow(v) }); S.canvas.requestRenderAll(); commit(); draw(); }, "cs-chip"))));
    };
    on.addEventListener("change", () => { o.set({ shadow: on.checked ? new F.Shadow({ color: "#000000aa", blur: 24, offsetX: 0, offsetY: 8 }) : null }); S.canvas.requestRenderAll(); commit(); draw(); });
    draw();
    return el("div", { class: "cs-sec" }, el("label", { class: "cs-row" }, on, el("span", { text: "Shadow or glow" })), body);
  }
  function drawProps() {
    const p = S.props, a = sel(), l = selList();
    if (!a) { p.replaceChildren(...canvasProps(), previewBox()); return; }
    const one = l.length === 1 ? l[0] : null;
    const kids = [];
    // what it is and quick actions
    kids.push(el("div", { class: "cs-row", style: { justifyContent: "space-between" } }, el("h3", { text: one ? (one.svcName || (isText(one) ? "Text" : isImg(one) ? "Picture" : one.type === "group" ? "Group" : "Shape")) : `${l.length} selected` }),
      el("div", { class: "cs-row" }, btn("⧉", duplicate), btn("🗑", removeSel))));
    // position
    const num = (label, get, setter) => { const i = el("input", { type: "number", value: String(Math.round(get())), "aria-label": label }); i.addEventListener("input", () => { if (i.value === "") return; setter(+i.value); a.setCoords(); S.canvas.requestRenderAll(); commitSoon(); }); return el("label", { class: "cs-field" }, label, i); };
    const r = a.getBoundingRect();
    kids.push(sec("Position", el("div", { class: "cs-quad" },
      num("X", () => r.left, v => a.set({ left: a.left + (v - r.left) })), num("Y", () => r.top, v => a.set({ top: a.top + (v - r.top) })),
      num("W", () => a.getScaledWidth(), v => { if (v < 1) return; if (isText(a)) { a.set({ width: v / a.scaleX }); a.initDimensions(); } else a.set({ scaleX: v / a.width }); }),
      num("H", () => a.getScaledHeight(), v => { if (v < 1 || isText(a)) return; a.set({ scaleY: v / a.height }); })),
      slider("Rotate", Math.round(a.angle || 0), -180, 180, 1, v => a.rotate(v), v => v + "°"),
      el("div", { class: "cs-quad" }, ...[["⇤", "left", "Align left"], ["↔", "center", "Center"], ["⇥", "right", "Align right"], ["⇱", "top", "Align top"], ["↕", "middle", "Middle"], ["⇲", "bottom", "Align bottom"]].map(([t, k, ti]) => { const b = btn(t, () => align(k)); b.title = ti; b.setAttribute("aria-label", ti); return b; }),
        (() => { const b = btn("⇋", () => { a.set({ flipX: !a.flipX }); S.canvas.requestRenderAll(); commit(); }); b.title = "Flip sideways"; return b; })(), (() => { const b = btn("⇵", () => { a.set({ flipY: !a.flipY }); S.canvas.requestRenderAll(); commit(); }); b.title = "Flip upside down"; return b; })()),
      el("div", { class: "cs-quad" }, ...[["⤒ Front", "front"], ["↑", "forward"], ["↓", "backward"], ["⤓ Back", "back"]].map(([t, k]) => btn(t, () => arrange(k)))),
      l.length > 2 ? el("div", { class: "cs-row" }, btn("⇹ Space evenly across", () => distribute("x")), btn("Space evenly down", () => distribute("y"))) : null,
      el("div", { class: "cs-row" }, l.length > 1 ? btn("▣ Group", group) : null, a.type === "group" ? btn("Ungroup", ungroup) : null, one ? (one.svcLocked ? btn("🔓 Unlock", () => setLock(one, false)) : btn("🔒 Lock", () => setLock(one, true))) : null)));
    if (one && isText(one)) kids.push(...textProps(one));
    if (one && one.svcIcon) kids.push(iconProps(one));
    if (one && isImg(one) && one.svcQR) kids.push(qrProps(one));
    if (one && isImg(one) && !one.svcQR) kids.push(...imageProps(one));
    if (one && one.svcFx) kids.push(sec("Effect", el("p", { class: "cs-hint", text: "Turn it down with Opacity below, or try another Blend for a different look." }), btn("Unlock to move or resize", () => setLock(one, false))));
    if (one && !isImg(one) && one.type !== "group" && !(one.svcFx && one.fill && typeof one.fill === "object" && !one.fill.colorStops)) {
      kids.push(sec(isText(one) ? "Text color" : "Fill", fillEditor(one, "fill")));
      kids.push(sec("Outline", colorRow(typeof one.stroke === "string" ? one.stroke : "", v => one.set({ stroke: v || null, strokeUniform: true, paintFirst: "stroke", strokeLineJoin: "round" }), true),
        slider("Thickness", one.strokeWidth || 0, 0, isText(one) ? 40 : 60, 1, v => { one.set({ strokeWidth: v, paintFirst: "stroke", strokeLineJoin: "round", strokeUniform: true }); if (v && !one.stroke) one.set({ stroke: "#000000" }); if (isText(one)) one.initDimensions(); })));
      if (one.type === "rect") kids.push(sec("Corners", slider("Round", one.rx || 0, 0, Math.round(Math.min(one.width, one.height) / 2), 1, v => one.set({ rx: v, ry: v }))));
    }
    kids.push(sec("Look", slider("Opacity", Math.round((a.opacity ?? 1) * 100), 0, 100, 1, v => a.set({ opacity: v / 100 }), v => v + "%"),
      (() => { const s = el("select", { "aria-label": "Blend mode" }, ...BLENDS.map(([v, t]) => el("option", { value: v, text: t, selected: (a.globalCompositeOperation || "source-over") === v }))); s.addEventListener("change", () => { l.forEach(o => o.set({ globalCompositeOperation: s.value })); S.canvas.requestRenderAll(); commit(); }); return el("label", { class: "cs-field" }, "Blend", s); })()));
    if (one) kids.push(sec("Shadow", shadowEditor(one)));
    if (one) kids.push(animEditor(one));
    p.replaceChildren(...kids, previewBox());
  }
  function textProps(o) {
    const area = el("textarea", { value: o.text, "aria-label": "Text", rows: "3" });
    area.value = o.text;
    area.addEventListener("input", () => { o.set({ text: area.value }); o.initDimensions(); S.canvas.requestRenderAll(); commitSoon(); });
    const font = el("select", { "aria-label": "Font" }, ...FONTS.map(([f]) => el("option", { value: f, text: f, selected: o.fontFamily === f })));
    font.addEventListener("change", async () => { await fontReady(font.value, o.fontWeight); o.set({ fontFamily: font.value }); o.initDimensions(); S.canvas.requestRenderAll(); commit(); });
    const weights = FONTS.find(f => f[0] === o.fontFamily)?.[1] || [400, 700];
    const weight = el("select", { "aria-label": "Weight" }, ...[400, 700, 800, 900].map(w => el("option", { value: String(w), text: { 400: "Regular", 700: "Bold", 800: "Extra bold", 900: "Black" }[w] + (weights.includes(w) ? "" : " (faked)"), selected: String(o.fontWeight) === String(w) })));
    weight.addEventListener("change", async () => { await fontReady(o.fontFamily, weight.value); o.set({ fontWeight: +weight.value }); o.initDimensions(); S.canvas.requestRenderAll(); commit(); });
    const tog = (label, on, fn) => { const b = btn(label, () => { fn(); o.initDimensions(); S.canvas.requestRenderAll(); commit(); drawProps(); }); if (on) b.classList.add("on"); return b; };
    return [
      sec("Text", area,
        el("div", { class: "cs-pair" }, font, weight),
        slider("Size", Math.round(o.fontSize), 6, 600, 1, v => { o.set({ fontSize: v }); o.initDimensions(); }),
        el("div", { class: "cs-row", style: { flexWrap: "wrap" } },
          tog("L", o.textAlign === "left", () => o.set({ textAlign: "left" })), tog("C", o.textAlign === "center", () => o.set({ textAlign: "center" })), tog("R", o.textAlign === "right", () => o.set({ textAlign: "right" })),
          tog("I", o.fontStyle === "italic", () => o.set({ fontStyle: o.fontStyle === "italic" ? "normal" : "italic" })), tog("U", o.underline, () => o.set({ underline: !o.underline })), tog("S", o.linethrough, () => o.set({ linethrough: !o.linethrough })),
          tog("AA", false, () => o.set({ text: o.text === o.text.toUpperCase() ? o.text.toLowerCase() : o.text.toUpperCase() }))),
        slider("Spacing", o.charSpacing || 0, -100, 800, 10, v => { o.set({ charSpacing: v }); o.initDimensions(); }),
        slider("Lines", Math.round((o.lineHeight || 1) * 100), 60, 200, 5, v => { o.set({ lineHeight: v / 100 }); o.initDimensions(); }, v => (v / 100).toFixed(2)),
        slider("Curve", o.svcCurve || 0, -100, 100, 1, v => curveText(o, v), v => (v > 0 ? "∩ " : v < 0 ? "∪ " : "") + Math.abs(v))),
      sec("Highlight behind text", colorRow(o.textBackgroundColor || "", v => o.set({ textBackgroundColor: v || "" }), true)),
      sec("Text effects", el("div", { class: "cs-chips" }, ...[
        ["None", { stroke: null, strokeWidth: 0, shadow: null }],
        ["Outline", { stroke: "#000000", strokeWidth: Math.max(2, o.fontSize / 12), paintFirst: "stroke", shadow: null }],
        ["Sticker", { stroke: "#ffffff", strokeWidth: Math.max(3, o.fontSize / 6), paintFirst: "stroke", shadow: new F.Shadow({ color: "#00000066", blur: 8, offsetY: 4 }) }],
        ["Shadow", { shadow: new F.Shadow({ color: "#000000aa", blur: o.fontSize / 5, offsetY: o.fontSize / 18 }) }],
        ["Lift", { shadow: new F.Shadow({ color: "#000000", blur: 0, offsetX: o.fontSize / 16, offsetY: o.fontSize / 16 }) }],
        ["Glow", { shadow: new F.Shadow({ color: typeof o.fill === "string" ? o.fill : "#4da3ff", blur: o.fontSize / 3 }) }],
        ["Neon", { fill: "#ffffff", shadow: new F.Shadow({ color: "#f47fff", blur: o.fontSize / 2.5 }), stroke: "#f47fff", strokeWidth: Math.max(1, o.fontSize / 40), paintFirst: "fill" }],
        ["Hollow", { fill: "", stroke: typeof o.fill === "string" && o.fill ? o.fill : "#ffffff", strokeWidth: Math.max(2, o.fontSize / 20), paintFirst: "fill" }],
        ["Chrome", { fill: gradient({ angle: 180, stops: [[0, "#ffffff"], [.45, "#b8c2cc"], [.5, "#5d6b78"], [.55, "#e6ecf2"], [1, "#8d99a6"]] }), stroke: "#1b2430", strokeWidth: Math.max(2, o.fontSize / 22), paintFirst: "stroke", shadow: new F.Shadow({ color: "#00000088", blur: o.fontSize / 10, offsetY: o.fontSize / 24 }) }],
        ["Gold", { fill: gradient({ angle: 180, stops: [[0, "#fff3b0"], [.45, "#f5c542"], [.55, "#b8860b"], [1, "#ffe07a"]] }), stroke: "#4a3200", strokeWidth: Math.max(2, o.fontSize / 24), paintFirst: "stroke", shadow: new F.Shadow({ color: "#ffbf0066", blur: o.fontSize / 4 }) }],
        ["Fire", { fill: gradient({ angle: 180, stops: [[0, "#fff6a8"], [.4, "#ffb300"], [1, "#ff2a00"]] }), stroke: "#3b0a00", strokeWidth: Math.max(1, o.fontSize / 30), paintFirst: "stroke", shadow: new F.Shadow({ color: "#ff5a00", blur: o.fontSize / 2.5 }) }],
        ["Ice", { fill: gradient({ angle: 180, stops: [[0, "#ffffff"], [1, "#7fe3ff"]] }), stroke: "#0a3a52", strokeWidth: Math.max(1, o.fontSize / 30), paintFirst: "stroke", shadow: new F.Shadow({ color: "#5fd6ff", blur: o.fontSize / 3 }) }],
        ["Retro", { fill: gradient({ angle: 180, stops: [[0, "#ffd36e"], [.5, "#ff6ec7"], [1, "#7b2ff7"]] }), stroke: "#1a0533", strokeWidth: Math.max(2, o.fontSize / 18), paintFirst: "stroke", shadow: new F.Shadow({ color: "#00e5ff", blur: 0, offsetX: o.fontSize / 14, offsetY: o.fontSize / 14 }) }],
        ["Glitch", { fill: "#ffffff", stroke: "#ff2a6d", strokeWidth: Math.max(1, o.fontSize / 40), paintFirst: "stroke", shadow: new F.Shadow({ color: "#05d9e8", blur: 0, offsetX: -o.fontSize / 18, offsetY: 0 }) }],
        ["Comic", { fill: "#ffe600", stroke: "#111111", strokeWidth: Math.max(3, o.fontSize / 9), paintFirst: "stroke", shadow: new F.Shadow({ color: "#111111", blur: 0, offsetX: o.fontSize / 12, offsetY: o.fontSize / 12 }) }]
      ].map(([n, v]) => btn(n, () => { o.set({ ...v, strokeLineJoin: "round" }); o.initDimensions(); S.canvas.requestRenderAll(); commit(); drawProps(); }, "cs-chip"))))
    ];
  }
  function imageProps(o) {
    const f = filtersOf(o);
    const upd = (k, v) => { f[k] = v; setFilters(o, f); };
    const masks = el("div", { class: "cs-chips" }, ...[["none", "None"], ["rounded", "Rounded"], ["circle", "Circle"], ["hex", "Hexagon"], ["star", "Star"]].map(([k, t]) => {
      const b = btn(t, () => { setMask(o, k === "none" ? null : k); S.canvas.requestRenderAll(); commit(); drawProps(); }, "cs-chip" + ((o.svcMask || "none") === k ? " on" : "")); return b; }));
    const tint = el("input", { type: "color", value: hexOf(f.tint || "#4da3ff") });
    tint.addEventListener("input", () => { upd("tint", tint.value); if (!f.tintAmt) upd("tintAmt", .4); S.canvas.requestRenderAll(); commitSoon(); });
    const framed = o.svcFrame;
    return [
      sec("Picture", el("div", { class: "cs-row", style: { flexWrap: "wrap" } },
        btn("⤢ Fill canvas", () => { fillCanvasWith(o); S.canvas.requestRenderAll(); commit(); drawProps(); }),
        btn("Fit", () => { const n = natural(o); o.set({ cropX: 0, cropY: 0, width: n.w, height: n.h, svcFrame: null }); fitInside(o, S.w, S.h); o.set({ left: S.w / 2, top: S.h / 2 }); if (o.svcMask) setMask(o, o.svcMask); S.canvas.requestRenderAll(); commit(); drawProps(); }),
        btn("Set as background", () => { fillCanvasWith(o); S.canvas.sendObjectToBack(o); o.svcName = "Background picture"; setLock(o, true); })),
        framed ? slider("Show left/right", Math.round((framed.fx ?? .5) * 100), 0, 100, 1, v => { cover(o, framed.w, framed.h, v / 100, framed.fy ?? .5); if (o.svcMask) setMask(o, o.svcMask); }, v => v + "%") : null,
        framed ? slider("Show up/down", Math.round((framed.fy ?? .5) * 100), 0, 100, 1, v => { cover(o, framed.w, framed.h, framed.fx ?? .5, v / 100); if (o.svcMask) setMask(o, o.svcMask); }, v => v + "%") : null),
      sec("Background", el("div", { class: "cs-row", style: { flexWrap: "wrap" } },
          btn(bgCut.has(o) ? "Remove it again" : "✂ Remove background", () => removeBg(o, bgCut.get(o)?.tol ?? .16).catch(e => S.toast(e.message, "error"))),
          bgCut.has(o) ? btn("Put it back", () => restoreBg(o)) : null),
        bgCut.has(o) ? slider("Strength", Math.round(bgCut.get(o).tol * 100), 2, 45, 1, v => { clearTimeout(S.bgT); S.bgT = setTimeout(() => removeBg(o, v / 100), 180); }) : null,
        el("p", { class: "cs-hint", text: "Works from the picture's edges inward, so it keeps the person, logo or object in the middle. Best on plain or simple backgrounds." })),
      sec("Crop", btn("⬚ Crop the picture", () => startCrop(o))),
      sec("Shape", masks, el("div", { class: "cs-row", style: { flexWrap: "wrap" } },
        btn("Sticker border", () => stickerBorder(o)), btn("Replace picture", () => replacePicture(o)))),
      sec("Looks", el("div", { class: "cs-chips" }, ...[["Original", {}], ["Vivid", { saturation: .35, contrast: .12 }], ["Warm", { tint: "#ff8a00", tintAmt: .18, saturation: .1 }], ["Cool", { tint: "#3a7bff", tintAmt: .18 }],
        ["Noir", { gray: true, contrast: .3 }], ["Vintage", { tint: "#c49a6c", tintAmt: .3, contrast: -.08, saturation: -.3 }], ["Cinematic", { tint: "#008b8b", tintAmt: .14, contrast: .18, saturation: -.12 }], ["Faded", { contrast: -.25, brightness: .06, saturation: -.25 }], ["Dreamy", { blur: .06, brightness: .08, saturation: .15 }]]
        .map(([t, f2]) => btn(t, () => { setFilters(o, f2); S.canvas.requestRenderAll(); commit(); drawProps(); }, "cs-chip")))),
      sec("Adjust",
        slider("Brightness", Math.round((f.brightness || 0) * 100), -100, 100, 1, v => upd("brightness", v / 100)),
        slider("Contrast", Math.round((f.contrast || 0) * 100), -100, 100, 1, v => upd("contrast", v / 100)),
        slider("Saturation", Math.round((f.saturation || 0) * 100), -100, 100, 1, v => upd("saturation", v / 100)),
        slider("Hue", Math.round((f.hue || 0) * 100), -100, 100, 1, v => upd("hue", v / 100)),
        slider("Blur", Math.round((f.blur || 0) * 100), 0, 100, 1, v => upd("blur", v / 100)),
        el("div", { class: "cs-row" }, tint, el("div", { style: { flex: "1" } }, slider("Tint", Math.round((f.tintAmt || 0) * 100), 0, 100, 1, v => { if (!f.tint) f.tint = tint.value; upd("tintAmt", v / 100); }, v => v + "%"))),
        el("div", { class: "cs-row", style: { flexWrap: "wrap" } },
          btn(f.gray ? "Color" : "Black & white", () => { upd("gray", !f.gray); S.canvas.requestRenderAll(); commit(); drawProps(); }),
          btn("Remove one color everywhere", () => {
            const e = o.getElement(), c = document.createElement("canvas"); c.width = 4; c.height = 4;
            const x = c.getContext("2d"); x.drawImage(e, 0, 0, 1, 1, 0, 0, 1, 1); const d = x.getImageData(0, 0, 1, 1).data;
            upd("remove", "#" + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, "0")).join("")); f.removeDist = .14; setFilters(o, f); S.canvas.requestRenderAll(); commit(); drawProps();
          }),
          btn("Reset", () => { setFilters(o, {}); S.canvas.requestRenderAll(); commit(); drawProps(); })),
        f.remove ? slider("Remove amount", Math.round((f.removeDist ?? .12) * 100), 1, 60, 1, v => upd("removeDist", v / 100)) : null)
    ];
  }
  /** Entrance and loop for one layer. Changes play right away so you can see them. */
  function animEditor(o) {
    const a = { in: "none", loop: "none", delay: 0, dur: 600, speed: 1, ...(o.svcAnim || {}) };
    const save = () => { o.svcAnim = hasAnim(a) ? { ...a } : null; commit(); };
    const pick = (list, key) => { const x = el("select", { "aria-label": key === "in" ? "Entrance" : "Loop" }, ...list.map(([v, t]) => el("option", { value: v, text: t, selected: a[key] === v }))); x.addEventListener("change", () => { a[key] = x.value; save(); drawProps(); previewSoonPlay(); }); return x; };
    const kids = [el("label", { class: "cs-field" }, "Entrance", pick(ENTRANCES, "in")), el("label", { class: "cs-field" }, "Loop", pick(LOOPS, "loop"))];
    if (a.in !== "none") kids.push(slider("Starts after", a.delay, 0, 4000, 50, v => { a.delay = v; save(); }, v => (v / 1000).toFixed(2) + "s"), slider("Takes", a.dur, 150, 2500, 50, v => { a.dur = v; save(); }, v => (v / 1000).toFixed(2) + "s"));
    if (a.loop !== "none") kids.push(slider("Speed", Math.round(a.speed * 100), 20, 400, 5, v => { a.speed = v / 100; save(); }, v => (v / 100).toFixed(2) + "×"));
    kids.push(el("div", { class: "cs-row" }, btn("▶ Play", () => play()), hasAnim(a) ? btn("Remove", () => { o.svcAnim = null; commit(); drawProps(); }) : null));
    return sec("Animation", ...kids, el("p", { class: "cs-hint", text: "Plays when you press ▶, and in GIFs, animated emojis and stickers." }));
  }
  function previewSoonPlay() { if (!S.play) play(); clearTimeout(S.autoStop); S.autoStop = setTimeout(stopPlay, 3500); }
  function canvasProps() {
    const p = S.preset;
    const quick = el("div", { class: "cs-chips" }, ...[["pop", "Pop in, one by one"], ["slide", "Slide in"], ["pulse", "Pulse the big text"], ["float", "Float the text"], ["blink", "Blink the badges"]].map(([k, t]) => btn(t, () => {
      const m = animsFor(k); S.canvas.getObjects().forEach(o => { o.svcAnim = m.get(o) || null; }); commit(); S.toast("Animated. Press ▶ to watch, or pick a layer to fine-tune it."); play(); }, "cs-chip")),
      btn("Clear all", () => { S.canvas.getObjects().forEach(o => { o.svcAnim = null; }); commit(); stopPlay(); }, "cs-chip"));
    return [el("h3", { text: "Your design" }),
      el("p", { class: "cs-hint", text: `${p.name}, ${S.w}×${S.h}. Click anything on the canvas to change it. Drag pictures in, or paste them.` }),
      sec("Background", fillEditor(S.canvas, "backgroundColor"),
        btn("See-through background", () => { S.canvas.backgroundColor = ""; S.canvas.requestRenderAll(); commit(); drawProps(); })),
      sec("Animate everything", quick, el("p", { class: "cs-hint", text: "A quick start. Each layer gets its own animation you can change after." })),
      sec("Helpers", el("label", { class: "cs-row" }, (() => { const c = el("input", { type: "checkbox", checked: S.snap }); c.addEventListener("change", () => { S.snap = c.checked; }); return c; })(), el("span", { text: "Snap to edges and centers (hold Alt to skip)" }))),
      sec("Shortcuts", el("p", { class: "cs-hint", text: "Ctrl+Z undo · Ctrl+D duplicate · Ctrl+G group · arrows nudge (Shift for 10) · Delete removes · Ctrl+S saves · Ctrl+scroll zooms" }))];
  }
  function drawFloat() {
    const f = S.floatBar, a = sel();
    if (!a || window.innerWidth > 760) { f.hidden = true; return; }
    f.hidden = false;
    f.replaceChildren(btn("⧉", duplicate), btn("⤒", () => arrange("front")), btn("⤓", () => arrange("back")), btn("🗑", removeSel), btn("✕", () => { S.canvas.discardActiveObject(); S.canvas.requestRenderAll(); }));
  }

  // ---------- live preview: how it looks where it's going ----------
  let pvBox = null;
  function previewBox() {
    pvBox = el("div", { class: "cs-preview" });
    const d = el("details", { open: true }, el("summary", { class: "cs-label", text: "See it in place", style: { cursor: "pointer", fontSize: "11px", fontWeight: "700", letterSpacing: ".06em", textTransform: "uppercase", color: "var(--muted)" } }), pvBox);
    previewSoon(10);
    return d;
  }
  function previewSoon(ms = 450) { clearTimeout(S.pvT); S.pvT = setTimeout(drawPreview, ms); }
  function drawPreview() {
    if (!pvBox || !pvBox.isConnected || !S.canvas) return;
    const p = S.preset, kind = p.pv || "post";
    const url = exportURL({ format: "png", scale: Math.min(1, 560 / Math.max(S.w, S.h)) });
    const me = S.signedIn ? S.ctx.state.me.user?.username || "you" : "you";
    const who = el("div", { class: "who" }, me, el("small", { text: "Today at 8:02 PM" }));
    S.pvImgs = [];
    const img = (style, cls) => { const i = el("img", { src: url, alt: "Preview", class: cls, style }); S.pvImgs.push(i); return i; };
    let box;
    if (kind === "icon") box = el("div", { class: "cs-pv" }, el("div", { class: "rail" }, el("i"), img({ width: "40px", height: "40px", borderRadius: "50%" }), el("i"), el("i")),
      el("div", { class: "cs-row" }, img({ width: "80px", height: "80px", borderRadius: "50%" }), el("div", {}, el("b", { text: S.server || "Your server" }), el("div", { style: { fontSize: "11px", color: "#949ba4" }, text: "1,204 members" }))));
    else if (kind === "emoji") box = el("div", { class: "cs-pv" }, el("div", { class: "msg" }, el("div", { class: "ava" }), el("div", {}, who, el("div", {}, "that was close ", img({ width: "22px", height: "22px", display: "inline", verticalAlign: "-5px" })), img({ width: "48px", height: "48px", marginTop: "6px" }))));
    else if (kind === "sticker") box = el("div", { class: "cs-pv" }, el("div", { class: "msg" }, el("div", { class: "ava" }), el("div", {}, who, img({ width: "160px", height: "160px" }))));
    else if (kind === "banner") box = el("div", { class: "cs-pv" }, el("div", { class: "head" }, img({ width: "100%" }), el("span", { text: S.server || "Your server" })), el("div", { style: { fontSize: "11px", color: "#949ba4" }, text: "# general" }));
    else if (kind === "profile") box = el("div", { class: "cs-pv" }, el("div", { style: { position: "relative" } }, img({ width: "100%", borderRadius: "8px 8px 0 0" }),
      el("div", { style: { position: "absolute", left: "4%", bottom: "-26%", width: "27%", aspectRatio: "1", borderRadius: "50%", background: "linear-gradient(135deg, #5865f2, #eb459e)", border: "5px solid #313338" } })), el("div", { style: { height: "26px" } }), el("b", { text: me }));
    else if (kind === "yt") box = el("div", { class: "cs-pv light" }, el("div", { class: "yt" }, el("div", { class: "th" }, img({ width: "100%" }), el("em", { text: "14:07" })), el("b", { text: S.name }), el("small", { text: "Your channel · 12K views · 2 hours ago" })));
    else if (kind === "ytbanner") {
      const crop = (label, cw, ch) => { const wrap = el("div", { style: { aspectRatio: `${cw} / ${ch}` } }, el("img", { src: url, alt: "", style: { width: `${S.w / cw * 100}%`, left: `${-((S.w - cw) / 2) / cw * 100}%`, top: `${-((S.h - ch) / 2) / ch * 100}%` } })); return el("div", { class: "crop" }, label, wrap); };
      box = el("div", { class: "cs-pv" }, crop("On a computer", 2560, 423), crop("On a phone", 1546, 423), crop("On a TV", 2560, 1440));
    }
    else if (kind === "panel") box = el("div", { class: "cs-pv", style: { background: "#18181b" } }, img({ width: "100%", maxWidth: "320px", borderRadius: "4px" }), el("div", { style: { fontSize: "12px", color: "#adadb8" }, text: "Panels show at 320 pixels wide under your stream." }));
    else box = el("div", { class: "cs-pv" }, el("div", { class: "msg" }, el("div", { class: "ava" }), el("div", {}, who, el("div", { style: { margin: "2px 0 6px" }, text: "check this out" }), img({ width: "100%", maxWidth: "400px", borderRadius: "8px" }))));
    pvBox.replaceChildren(box);
  }

  // ---------- windows ----------
  function modal(title, ...kids) {
    document.querySelector(".cs-modal-bg")?.remove();
    const close = btn("✕", () => bg.remove());
    close.setAttribute("aria-label", "Close");
    const box = el("div", { class: "cs-modal", role: "dialog", "aria-modal": "true", "aria-label": title }, el("header", {}, el("h2", { text: title }), close), ...kids);
    const bg = el("div", { class: "cs-modal-bg" }, box);
    bg.addEventListener("mousedown", e => { if (e.target === bg) bg.remove(); });
    document.body.append(bg);
    return { bg, box, close: () => bg.remove() };
  }
  function signInBox(what) {
    return el("div", { class: "cs-sec" }, el("p", { class: "cs-hint", text: `Sign in to ${what}. Your design stays here while you do.` }),
      el("div", { class: "cs-row", style: { flexWrap: "wrap" } }, el("a", { class: "btn steam small", href: "/auth/steam" }, "Sign in through Steam"), el("a", { class: "btn gray small", href: "/auth/login" }, "Sign in with Discord")));
  }
  async function newModal() {
    const m = modal("Start something new",
      el("div", { class: "cs-start" },
        el("p", { class: "cs-hint", text: "Pick a size. You can change it later, and the template list works with any of them." }),
        ...PRESETS.map(g => sec(g.group, el("div", { class: "cs-grid" }, ...g.items.map(p => {
          const b = el("button", { type: "button", class: "cs-tile" }, el("div", { class: "cs-ph", style: { aspectRatio: `${Math.max(.6, Math.min(3, p.w / p.h))}` } }, el("span", { style: { fontSize: "12px" }, text: `${p.w}×${p.h}` })), el("b", { text: p.name }));
          b.addEventListener("click", async () => { m.close(); if (S.dirty && S.signedIn) await saveNow(true); await fresh(p.id); S.tab = "templates"; drawDrawer(); drawProps(); });
          return b;
        }))))));
  }
  async function designsModal() {
    if (!S.signedIn) { modal("My designs", signInBox("keep designs on your account and open them on any device")); return; }
    const list = el("div", { class: "cs-designs" }, el("p", { class: "cs-hint", text: "Loading…" }));
    const m = modal("My designs", list);
    try {
      const { projects } = await S.api("/api/studio/projects");
      if (!projects.length) { list.replaceChildren(el("p", { class: "cs-hint", text: "Nothing saved yet. Designs save on their own as you work." })); return; }
      list.replaceChildren(...projects.map(p => {
        const open = async () => { m.close(); if (S.dirty) await saveNow(true); try { await openProject(p.id); } catch (e) { S.toast(e.message, "error"); } };
        const th = el("div", { class: "cs-thumb", role: "button", tabindex: "0", title: "Open" }, p.thumb ? el("img", { src: p.thumb, alt: "" }) : el("span", { text: "✦" }));
        th.addEventListener("click", open);
        return el("div", { class: "cs-design" + (p.id === S.id ? " on" : "") }, th, el("b", { text: p.name }), el("small", { text: `${p.w}×${p.h} · ${new Date(p.updated).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` }),
          el("div", { class: "cs-row" },
            btn("Open", open),
            btn("History", () => { m.close(); historyModal(p); }),
            btn("Copy", async () => { m.close(); try { await openProject(p.id); S.id = null; S.name = p.name + " (copy)"; S.nameIn.value = S.name; await saveNow(); } catch (e) { S.toast(e.message, "error"); } }),
            btn("🗑", async () => { if (!confirm(`Delete "${p.name}"? This can't be undone.`)) return; try { await S.api("/api/studio/project/delete", { id: p.id }); if (S.id === p.id) S.id = null; designsModal(); } catch (e) { S.toast(e.message, "error"); } })));
      }));
    } catch (e) { list.replaceChildren(el("p", { class: "cs-hint", text: e.message })); }
  }

  /** Earlier saves of a design, newest first. Opening one makes it the current version (and the one it replaced becomes history too). */
  async function historyModal(p) {
    const list = el("div", { class: "cs-designs" }, el("p", { class: "cs-hint", text: "Loading…" }));
    const m = modal(`Earlier versions of "${p.name}"`, el("p", { class: "cs-hint", text: "A version is kept every few minutes while you work, the last 25 of them." }), list);
    try {
      const { versions } = await S.api("/api/studio/versions?id=" + p.id);
      if (!versions.length) { list.replaceChildren(el("p", { class: "cs-hint", text: "No earlier versions yet. They build up as you keep working on it." })); return; }
      list.replaceChildren(...versions.map(v => el("div", { class: "cs-design" },
        el("div", { class: "cs-thumb" }, v.thumb ? el("img", { src: v.thumb, alt: "" }) : el("span", { text: "✦" })),
        el("b", { text: new Date(v.saved).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) }),
        el("div", { class: "cs-row" }, btn("Bring it back", async () => {
          try {
            const { version } = await S.api("/api/studio/version?id=" + v.id);
            m.close(); if (S.dirty) await saveNow(true);
            S.id = p.id; S.name = p.name; S.nameIn.value = p.name;
            await loadDoc(version.doc); markDirty(); await saveNow(true);
            S.toast("That version is back. The one before it is in History too.");
          } catch (e) { S.toast(e.message, "error"); }
        }), btn("Open as a copy", async () => {
          try { const { version } = await S.api("/api/studio/version?id=" + v.id); m.close(); if (S.dirty) await saveNow(true); S.id = null; S.name = `${p.name} (older copy)`; S.nameIn.value = S.name; await loadDoc(version.doc); markDirty(); }
          catch (e) { S.toast(e.message, "error"); }
        })))));
    } catch (e) { list.replaceChildren(el("p", { class: "cs-hint", text: e.message })); }
  }

  /** Everything you scheduled: when it goes out, where, and buttons to send it now or cancel it. */
  async function scheduledModal() {
    const list = el("div", { class: "cs-designs" }, el("p", { class: "cs-hint", text: "Loading…" }));
    modal("Scheduled posts", el("p", { class: "cs-hint", text: "The bot posts these for you, even when this page is closed." }), list);
    const load = async () => {
      try {
        const { posts } = await S.api("/api/studio/schedule");
        if (!posts.length) { list.replaceChildren(el("p", { class: "cs-hint", text: "Nothing scheduled. In Use it → Post in a channel, pick \"Schedule it\"." })); return; }
        list.replaceChildren(...posts.map(p => el("div", { class: "cs-design" },
          el("div", { class: "cs-thumb" }, p.thumb ? el("img", { src: p.thumb, alt: "" }) : el("span", { text: "✦" })),
          el("b", { text: p.name }),
          el("small", { text: `${p.guild} · ${new Date(p.at).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}${p.repeat === "daily" ? " · every day" : p.repeat === "weekly" ? " · every week" : ""}${p.retrying ? " · retrying" : ""}` }),
          el("div", { class: "cs-row" },
            btn("Send now", async () => { try { await S.api("/api/studio/schedule/now", { id: p.id }); S.toast("Sent."); load(); } catch (e) { S.toast(e.message, "error"); } }),
            btn("Cancel", async () => { if (!confirm(`Cancel "${p.name}"?`)) return; try { await S.api("/api/studio/schedule/cancel", { id: p.id }); load(); } catch (e) { S.toast(e.message, "error"); } })))));
      } catch (e) { list.replaceChildren(el("p", { class: "cs-hint", text: e.message })); }
    };
    load();
  }

  // ---------- "Use it": put the design to work ----------
  const USES = [
    { id: "download", ic: "⬇", name: "Download", sub: "PNG, JPG or WebP, any size" },
    { id: "copy", ic: "📋", name: "Copy picture", sub: "Paste it straight into Discord or anywhere" },
    { id: "post", ic: "💬", name: "Post in a channel", sub: "The bot posts it with your message", server: true },
    { id: "giveaway", ic: "🎉", name: "Start a giveaway", sub: "A real one: entries, a timer and winners", server: true },
    { id: "icon", ic: "🔵", name: "Server icon", sub: "Set it as a server's icon", server: true, w: 512, h: 512 },
    { id: "iconbanner", ic: "🪄", name: "Icon and banner", sub: "Both at once, each fitted to its shape", server: true },
    { id: "banner", ic: "🏞️", name: "Server banner", sub: "Needs boost level 2", server: true, w: 960, h: 540 },
    { id: "splash", ic: "✉️", name: "Invite background", sub: "Needs boost level 1", server: true, w: 1920, h: 1080 },
    { id: "emoji", ic: "😎", name: "Server emoji", sub: "Still or animated, 128×128", server: true, w: 128, h: 128 },
    { id: "sticker", ic: "💥", name: "Server sticker", sub: "Still or animated, 320×320", server: true, w: 320, h: 320 },
    { id: "welcome", ic: "👋", name: "Welcome card", sub: "Behind every new member's welcome", server: true, w: 1200, h: 420 },
    { id: "event", ic: "📅", name: "Discord event", sub: "A server event with this as its cover", server: true, w: 800, h: 320 },
    { id: "embed", ic: "🧩", name: "Use in an embed", sub: "Opens the Embed publisher with it", account: true },
    { id: "link", ic: "🔗", name: "Get a link", sub: "A picture link for anywhere that wants a URL", account: true },
    { id: "background", ic: "🖼️", name: "My profile background", sub: "Your page on this site", account: true, w: 1920, h: 1080 },
    { id: "feed", ic: "📣", name: "Share on the feed", sub: "Post it for your friends here", account: true },
    { id: "publish", ic: "✦", name: "Share as a template", sub: "Others can find it and remix it", account: true }
  ];
  function useModal(preselect) {
    const pick = el("div", { class: "cs-uses" }), box = el("div");
    const m = modal("Use it", pick, box);
    const want = S.preset.use;
    const show = u => {
      pick.querySelectorAll(".cs-use").forEach(x => x.classList.toggle("on", x.dataset.id === u.id));
      box.replaceChildren(el("div", { class: "cs-hint", text: "Getting it ready…" }));
      useBox(u, box).catch(e => box.replaceChildren(el("div", { class: "notice warn", text: e.message })));
    };
    const gwFirst = !preselect && looksLikeGiveaway();
    (gwFirst ? [USES.find(u => u.id === "giveaway"), ...USES.filter(u => u.id !== "giveaway")] : USES).forEach(u => { const b = el("button", { type: "button", class: "cs-use", "data-id": u.id }, el("i", { text: u.ic }), el("b", { text: u.name }), el("small", { text: u.sub })); b.addEventListener("click", () => show(u)); pick.append(b); });
    show(USES.find(u => u.id === (preselect || (gwFirst ? "giveaway" : want))) || USES[0]);
    return m;
  }
  // a design made for a giveaway: the Giveaway template, or words on it that say so
  function looksLikeGiveaway() {
    if (S.tplId === "giveaway") return true;
    return (S.canvas?.getObjects() || []).some(o => isText(o) && o.visible && /\bgiveaway\b|to enter\b|\bwin (a|an|this)\b/i.test(o.text || ""));
  }
  // "Ends Sunday" on the picture: hours from now until that day at 8 PM, so the real giveaway ends when the picture says
  function hoursUntilPictureDay() {
    const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const d = (S.canvas?.getObjects() || []).find(o => o.svcRole === "date" && isText(o));
    const m = d && new RegExp("\\b(" + days.join("|") + ")\\b", "i").exec(d.text || "");
    if (!m) return null;
    const want = days.indexOf(m[1].toLowerCase()), now = new Date(), end = new Date(now);
    end.setHours(20, 0, 0, 0);
    let add = (want - now.getDay() + 7) % 7; if (add === 0 && end <= now) add = 7;
    end.setDate(end.getDate() + add);
    return { day: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), end: end.getTime() };
  }
  async function useBox(u, box) {
    const out = el("div", { class: "cs-out" }), form = el("form", {});
    form.addEventListener("submit", e => e.preventDefault());
    box.replaceChildren(el("div", { class: "cs-usebox" }, out, form));
    const outImg = src => { out.replaceChildren(el("img", { src, alt: "What will be used", class: u.id === "icon" ? "round" : "" })); };
    const aspectWarn = u.w && Math.abs(u.w / u.h - S.w / S.h) > .02 ? el("p", { class: "cs-hint", text: `This size is ${u.w}×${u.h}, so the edges of your ${S.w}×${S.h} design get trimmed to fit. Switch to the ${USES.find(x => x.id === u.id).name.toLowerCase()} size under Sizes for a perfect fit.` }) : null;
    const done = el("div");
    const go = (label, fn) => { const b = el("button", { type: "submit", class: "btn green small", text: label }); b.addEventListener("click", async () => { b.disabled = true; const t = b.textContent; b.textContent = "Working…"; try { await fn(); } catch (e) { S.toast(e.message, "error"); } finally { b.disabled = false; b.textContent = t; } }); return b; };

    if (u.id === "download") {
      const fmt = el("select", { "aria-label": "Format" }, el("option", { value: "png", text: "PNG (best, keeps see-through parts)" }), el("option", { value: "jpeg", text: "JPG (smaller file)" }), el("option", { value: "webp", text: "WebP (smallest)" }),
        el("option", { value: "gif", text: "Animated GIF ✦" }), el("option", { value: "video", text: "Video (MP4) ✦" }), el("option", { value: "pack", text: "Size pack: every size at once (ZIP) ✦" }));
      const anim = animPicker(), gsize = el("select", { "aria-label": "GIF size" }, ...[[480, "Small (480 wide)"], [640, "Medium (640 wide)"], [960, "Large (960 wide)"]].map(([v, t]) => el("option", { value: String(v), text: t, selected: v === 640 })));
      const vsize = el("select", { "aria-label": "Video size" }, ...[[720, "720p"], [1280, "1280 (HD)"], [1920, "1920 (Full HD)"]].map(([v, t]) => el("option", { value: String(v), text: t, selected: v === 1280 })));
      const vlen = el("select", { "aria-label": "Video length" }, ...[[4, "At least 4 seconds"], [6, "At least 6 seconds"], [10, "At least 10 seconds"], [15, "At least 15 seconds"]].map(([v, t]) => el("option", { value: String(v), text: t, selected: v === 6 })));
      const animRow = el("label", { class: "cs-field", hidden: true }, "Animation", anim);
      const gifBox = el("div", { class: "cs-sec", hidden: true }, el("label", { class: "cs-field" }, "GIF size", gsize), el("p", { class: "cs-hint", text: "GIFs play on Discord, X, forums and most sites. Bigger sizes make bigger files." }));
      const vidBox = el("div", { class: "cs-sec", hidden: true }, el("div", { class: "cs-pair" }, el("label", { class: "cs-field" }, "Size", vsize), el("label", { class: "cs-field" }, "Length", vlen)),
        el("p", { class: "cs-hint", text: "Smoother and much smaller than a GIF. Great for stream screens, X and TikTok. The animation loops to fill the length." }));
      const packList = packTargets();
      const fitMode = el("select", { "aria-label": "How to fit other shapes" }, el("option", { value: "fit", text: "Fit: keep everything, fill the edges with a blurred copy" }), el("option", { value: "cover", text: "Fill: crop the edges" }));
      const packBox = el("div", { class: "cs-sec", hidden: true }, el("label", { class: "cs-field" }, "Other shapes", fitMode),
        ...packList.groups.map(g => {
          const head = el("button", { type: "button", class: "cs-packhead", title: "Tick or untick all of these" }, g.name);
          head.addEventListener("click", () => { const on = !g.items.every(it => it.box.checked); g.items.forEach(it => { it.box.checked = on; }); });
          return el("div", { class: "cs-pack" }, head, el("div", { class: "cs-packgrid" }, ...g.items.map(it => el("label", { class: "cs-row" }, it.box, el("span", {}, it.name, el("small", { text: ` ${it.w}×${it.h}` }))))));
        }));
      const stillUrl = exportURL({ format: "png", scale: Math.min(1, 600 / Math.max(S.w, S.h)) });
      const showVideo = blob => { const v = el("video", { src: URL.createObjectURL(blob), autoplay: true, loop: true, muted: true, playsinline: true, style: { maxWidth: "100%", maxHeight: "260px", display: "block" } }); v.muted = true; out.replaceChildren(v); };
      const prev = async () => {
        const f = fmt.value;
        if (f === "gif") { out.replaceChildren(el("div", { class: "cs-hint", text: "Making the GIF…" })); outImg(await makeGif(anim.value, 480)); }
        else if (f === "video") { out.replaceChildren(el("div", { class: "cs-hint", text: "Making a quick preview…" })); try { showVideo((await makeVideo(anim.value, { maxSide: 640, fps: 24, seconds: 3 })).blob); } catch (e) { out.replaceChildren(el("div", { class: "cs-hint", text: e.message })); } }
        else if (f === "pack") outImg(await renderFit(1280, 720, fitMode.value));
        else outImg(stillUrl);
      };
      fmt.addEventListener("change", () => { const f = fmt.value; gifBox.hidden = f !== "gif"; vidBox.hidden = f !== "video"; packBox.hidden = f !== "pack"; animRow.hidden = f !== "gif" && f !== "video"; sc.closest("label").hidden = ["gif", "video", "pack"].includes(f); trimRow.hidden = f !== "png"; prev(); });
      anim.addEventListener("change", prev); fitMode.addEventListener("change", prev);
      const sc = el("select", { "aria-label": "Size" }, ...[[.5, "Half size"], [1, "Full size"], [2, "Double size"]].map(([v, t]) => el("option", { value: String(v), text: `${t} · ${Math.round(S.w * v)}×${Math.round(S.h * v)}`, selected: v === 1 })));
      outImg(stillUrl);
      const trim = el("input", { type: "checkbox" }), trimRow = el("label", { class: "cs-row" }, trim, el("span", { text: "Trim empty see-through edges" }));
      const progress = el("p", { class: "cs-hint" });
      form.append(el("label", { class: "cs-field" }, "Format", fmt), el("label", { class: "cs-field" }, "Size", sc), animRow, gifBox, vidBox, packBox, trimRow, progress,
        go("Download", async () => {
          const f = fmt.value;
          if (f === "gif") { const g = await makeGif(anim.value, +gsize.value); outImg(g); download(g, fileName("gif")); return; }
          if (f === "video") {
            const v = await makeVideo(anim.value, { maxSide: +vsize.value, seconds: +vlen.value, onStep: x => { progress.textContent = `Making the video… ${Math.round(x * 100)}%`; } });
            progress.textContent = `${v.w}×${v.h} ${v.ext.toUpperCase()}, ${(v.blob.size / 1048576).toFixed(1)} MB.`; showVideo(v.blob);
            download(URL.createObjectURL(v.blob), fileName(v.ext)); return;
          }
          if (f === "pack") {
            if (!root.fflate) await addScript("/studio/fflate.js");
            const files = {}, picked = packList.all.filter(it => it.box.checked);
            if (!picked.length) throw new Error("Tick at least one size.");
            for (const [i, it] of picked.entries()) {
              progress.textContent = `Making ${it.name} (${i + 1} of ${picked.length})…`;
              const url = await renderFit(it.w, it.h, fitMode.value, it.clear ? "image/png" : it.w * it.h > 1_500_000 ? "image/jpeg" : "image/png");
              files[`${it.folder}/${it.file}.${url.startsWith("data:image/jpeg") ? "jpg" : "png"}`] = b64bytes(url);
            }
            const zip = root.fflate.zipSync(files, { level: 0 });
            progress.textContent = `${picked.length} pictures, ${(zip.length / 1048576).toFixed(1)} MB.`;
            download(URL.createObjectURL(new Blob([zip], { type: "application/zip" })), fileName("zip").replace(/\.zip$/, "-size-pack.zip")); return;
          }
          let url = exportURL({ format: f, quality: .92, scale: +sc.value, bg: f === "png" ? null : "#0f1724" }); if (trim.checked && f === "png") url = await trimmed(url); download(url, fileName(f === "jpeg" ? "jpg" : f));
        }));
      return;
    }
    if (u.id === "copy") {
      const url = exportURL({ format: "png" }); outImg(url);
      form.append(el("p", { class: "cs-hint", text: "Copies the full-size picture. Then press Ctrl+V in Discord, a chat, or another app." }),
        go("Copy picture", async () => { const blob = await (await fetch(url)).blob(); if (!navigator.clipboard?.write || !root.ClipboardItem) throw new Error("This browser can't copy pictures. Use Download instead."); await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); S.toast("Copied. Paste it anywhere."); }));
      return;
    }
    if (!S.signedIn) { outImg(exportURL({ format: "png", scale: Math.min(1, 600 / Math.max(S.w, S.h)) })); form.append(signInBox(u.account ? "set your profile background" : "put designs to work in your servers")); return; }

    // pictures for each use, at the size Discord wants
    let data;
    if (u.id === "icon") data = await renderTo(512, 512);
    else if (u.id === "welcome") data = await renderFit(1200, 420, "fit", "image/jpeg", .86);
    else if (u.id === "event") data = await renderFit(800, 320, "fit", "image/jpeg", .9);
    else if (u.id === "iconbanner") { data = await renderTo(512, 512); S.bannerData = await renderFit(960, 540, "fit"); }
    else if (u.id === "emoji") { data = await renderTo(128, 128); if (data.length * .75 > 250_000) data = await renderTo(96, 96); }
    else if (u.id === "sticker") data = await renderTo(320, 320);
    else if (u.id === "banner") data = await renderTo(960, 540, "image/png");
    else if (u.id === "splash") data = await renderTo(1920, 1080, "image/jpeg", .9);
    else if (u.id === "background") { const w = Math.min(1920, S.w), hh = Math.round(w * 9 / 16); data = await renderTo(w, hh, "image/jpeg", .86); if (data.length * .75 > 1_000_000) data = await renderTo(1600, 900, "image/jpeg", .78); }
    else if (u.id === "feed") { const sc = Math.min(1, 1600 / Math.max(S.w, S.h)); data = exportURL({ format: "jpeg", quality: .88, scale: sc, bg: "#0f1724" }); if (data.length * .75 > 1_000_000) data = exportURL({ format: "jpeg", quality: .72, scale: sc * .8, bg: "#0f1724" }); }
    else if (u.id === "giveaway") { data = exportURL({ format: "png", scale: Math.min(1, 1200 / Math.max(S.w, S.h)) }); if (data.length * .75 > 4_000_000) data = exportURL({ format: "jpeg", quality: .9, bg: "#0f1724" }); }
    else if (u.id === "post") { data = exportURL({ format: "png" }); if (data.length * .75 > 8_000_000) data = exportURL({ format: "jpeg", quality: .9, bg: "#0f1724" }); }
    outImg(data);

    if (u.id === "embed" || u.id === "link") {
      const moving = isMoving(), animOn = el("input", { type: "checkbox", checked: moving }), still = exportURL({ format: "png" }); outImg(still);
      const res = el("div");
      form.append(el("p", { class: "cs-hint", text: u.id === "embed" ? "Makes a link for this picture and opens the Embed publisher with it as the big image." : "Makes a permanent link to this picture. Paste it anywhere that asks for an image link: embeds, bots, forums, partner pages." }),
        moving ? el("label", { class: "cs-row" }, animOn, el("span", { text: "Animated (GIF)" })) : null, res,
        go(u.id === "embed" ? "Open the Embed publisher" : "Make the link", async () => {
          let pic = still; if (moving && animOn.checked) { pic = await makeGif("mine", 640); outImg(pic); }
          if (sizeOf(pic) > 7_900_000) pic = exportURL({ format: "jpeg", quality: .85, bg: "#0f1724" });
          const { url } = await S.api("/api/studio/host", { data: pic, name: S.name });
          if (u.id === "embed") { try { sessionStorage.setItem("svc_embed_image", url); } catch { /* fine */ } document.querySelector(".cs-modal-bg")?.remove(); location.href = "/#/embeds"; return; }
          const box = el("input", { type: "text", readonly: true, value: url });
          res.replaceChildren(el("div", { class: "cs-done" }, "✓ Your link is ready."), el("div", { class: "cs-row" }, box, btn("Copy", async () => { try { await navigator.clipboard.writeText(url); S.toast("Copied."); } catch { box.select(); } })));
        }));
      return;
    }
    if (u.id === "publish") {
      const nm = el("input", { type: "text", maxlength: "60", value: S.name.replace(/ \(remix\)$/, "").replace(/^Untitled design$/, ""), placeholder: "A name people will search for" });
      const tags = el("input", { type: "text", maxlength: "120", placeholder: "Tags, like: deal, twitch, horror, emoji" });
      const agree = el("input", { type: "checkbox" });
      const { thumb, animated } = await galleryThumb(); outImg(thumb);
      form.append(el("p", { class: "cs-hint", text: "Your design goes in the Community templates. Anyone can remix their own copy; yours stays as it is. Your Discord name shows as the maker." }),
        el("label", { class: "cs-field" }, "Name", nm), el("label", { class: "cs-field" }, "Tags (optional)", tags),
        el("label", { class: "cs-row" }, agree, el("span", { text: "It's mine to share, and it's OK for everyone (no NSFW, nothing hateful)" })), done,
        go("Share it", async () => {
          const r = await S.api("/api/studio/gallery/publish", { name: nm.value.trim(), tags: tags.value, w: S.w, h: S.h, preset: S.preset.id, doc: docOf(), thumb, animated, agree: agree.checked });
          done.replaceChildren(el("div", { class: "cs-done" }, "✓ Shared. ", (() => { const b = el("a", { href: shareLink(r.id), text: "Copy the link" }); b.addEventListener("click", async e => { e.preventDefault(); try { await navigator.clipboard.writeText(shareLink(r.id)); S.toast("Link copied."); } catch { prompt("Copy this link", shareLink(r.id)); } }); return b; })(),
            " · ", (() => { const b = el("a", { href: "#", text: "See it in Community" }); b.addEventListener("click", e => { e.preventDefault(); document.querySelector(".cs-modal-bg")?.remove(); S.tab = "templates"; S.tplView = "community"; S.gal = { sort: "new", kind: "", q: "" }; S.drawRail(); drawDrawer(); }); return b; })()));
        }));
      return;
    }
    if (u.id === "feed") {
      const msg = el("textarea", { placeholder: "Say something about it", maxlength: "500", rows: "3" });
      msg.value = `Made this in the Creator Studio ✦`;
      form.append(el("label", { class: "cs-field" }, "Your post", msg), done,
        go("Share it", async () => { const r = await S.api("/api/social/post", { body: msg.value.trim() || "✦", image: data }); done.replaceChildren(el("div", { class: "cs-done" }, "✓ Shared on your feed. ", el("a", { href: "/feed", text: "See it" }))); }));
      return;
    }
    if (u.id === "background") {
      form.append(el("p", { class: "cs-hint", text: "Sets the picture behind your profile page and keeps it in your saved backgrounds." }), done,
        go("Use as my background", async () => { await S.api("/api/profile/background", { action: "upload", data }); done.replaceChildren(el("div", { class: "cs-done" }, "✓ It's your profile background now. ", el("a", { href: "/profile", text: "See it" }))); }));
      return;
    }
    if (!S.servers.length) { form.append(el("p", { class: "cs-hint", text: "You need a server where you have Manage Server and the bot is in it." }), el("a", { class: "btn green small", href: "/invite?src=studio", text: "Add the bot to a server" })); return; }
    const guild = el("select", { "aria-label": "Server" }, ...S.servers.map(g => el("option", { value: g.id, text: g.name })));
    form.append(el("label", { class: "cs-field" }, "Server", guild));
    if (aspectWarn) form.append(aspectWarn);
    const nameIn = el("input", { type: "text", maxlength: u.id === "emoji" ? "32" : "30", value: (S.name || "design").toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "").slice(0, u.id === "emoji" ? 32 : 30) || "my_design" });
    const send = async extra => {
      const r = await S.api("/api/studio/use", { use: u.id, guild: guild.value, data, name: nameIn.value, ...extra });
      done.replaceChildren(el("div", { class: "cs-done" }, "✓ " + r.done + " ", r.link ? el("a", { href: r.link, target: "_blank", rel: "noopener", text: "Open in Discord" }) : null));
    };
    if (u.id === "emoji" || u.id === "sticker") {
      // animated versions: a GIF emoji (256 KB at most) or an APNG sticker (512 KB at most), squeezed until it fits
      const moving = isMoving();
      const animOn = el("input", { type: "checkbox", checked: moving }), anim = animPicker("mine"), note = el("p", { class: "cs-hint" }), still = data;
      let made = null;
      const build = async () => {
        if (!animOn.checked) { data = still; outImg(still); note.textContent = ""; return; }
        const want = anim.value; out.replaceChildren(el("div", { class: "cs-hint", text: u.id === "emoji" ? "Making the animated emoji…" : "Making the animated sticker…" }));
        let url = null;
        const tries = u.id === "emoji" ? [[128, 15, 256], [128, 12, 128], [112, 10, 96], [96, 10, 64], [80, 8, 48]] : [[320, 12, 256], [320, 10, 128], [320, 8, 64], [320, 6, 32]];
        for (const [size, fps, colors] of tries) {
          url = u.id === "emoji" ? await makeGif(want, size, { fps, colors, tw: size, th: size }) : await makeApng(want, size, size, { fps, cnum: colors });
          if (sizeOf(url) <= (u.id === "emoji" ? 255_000 : 510_000)) break;
        }
        if (anim.value !== want || !animOn.checked) return;
        const kb = Math.round(sizeOf(url) / 1024);
        if (sizeOf(url) > (u.id === "emoji" ? 255_000 : 510_000)) { note.textContent = `Even squeezed it's ${kb} KB, over Discord's limit. Try fewer moving layers or a shorter animation.`; data = still; outImg(still); return; }
        data = url; made = want; outImg(url); note.textContent = `${kb} KB, fits Discord's limit.`;
      };
      animOn.addEventListener("change", build); anim.addEventListener("change", build);
      const animRow = [el("label", { class: "cs-row" }, animOn, el("span", { text: u.id === "emoji" ? "Animated emoji (GIF)" : "Animated sticker (APNG)" })), anim, note];
      if (moving) build();
      if (u.id === "emoji") { form.append(el("label", { class: "cs-field" }, "Emoji name (letters, numbers, _)", nameIn), ...animRow, done, go("Add emoji", async () => { if (animOn.checked && made !== anim.value) await build(); return send({}); })); return; }
      const tag = el("input", { type: "text", value: "⭐", maxlength: "20", "aria-label": "Related emoji" }), desc = el("input", { type: "text", maxlength: "100", placeholder: "What it's for (optional)" });
      form.append(el("label", { class: "cs-field" }, "Sticker name", nameIn), el("label", { class: "cs-field" }, "Related emoji (helps people find it)", tag), el("label", { class: "cs-field" }, "Description", desc), ...animRow, done,
        go("Add sticker", async () => { if (animOn.checked && made !== anim.value) await build(); return send({ tags: tag.value, description: desc.value }); }));
      return;
    }
    if (u.id === "giveaway") {
      if (S.giveawaysOn === false) { form.append(el("p", { class: "cs-hint", text: "Giveaways aren't switched on for this site yet." })); return; }
      const chan = el("select", { "aria-label": "Channel" }, el("option", { text: "Loading channels…" }));
      const loadCh = async () => {
        try { const { channels } = await S.api("/api/servers/channels?guild=" + encodeURIComponent(guild.value)); const txt = channels.filter(c => c.type === undefined || c.type === 0 || c.type === 5);
          chan.replaceChildren(...(txt.length ? txt.map(c => el("option", { value: c.id, text: "# " + c.name })) : [el("option", { value: "", text: "No text channels the bot can see" })]));
          const best = txt.find(c => /giveaway/i.test(c.name)); if (best) chan.value = best.id; }
        catch (e) { chan.replaceChildren(el("option", { value: "", text: e.message })); }
      };
      guild.addEventListener("change", loadCh); loadCh();
      const objs = S.canvas.getObjects(), textOf = role => (objs.find(o => o.svcRole === role && isText(o))?.text || "").replace(/\s+/g, " ").trim();
      const gameName = S.game?.name || textOf("title") || "";
      const title = el("input", { type: "text", maxlength: "100", "aria-label": "Giveaway title", value: (textOf("title") || gameName || S.name).slice(0, 100) });
      const prizes = el("textarea", { rows: "3", maxlength: "20000", autocomplete: "off", spellcheck: "false", "aria-label": "Prizes", placeholder: `${gameName || "Game name"} | AAAAA-BBBBB-CCCCC\n(one prize per line, a key on its own uses the game name)` });
      const day = hoursUntilPictureDay();
      const len = el("select", { "aria-label": "How long" },
        ...(day ? [el("option", { value: "until", text: `Until ${day.day} at 8 PM (like the picture says)` })] : []),
        ...[["1h", "1 hour"], ["6h", "6 hours"], ["24h", "1 day"], ["3d", "3 days"], ["1w", "1 week"]].map(([v, t]) => el("option", { value: v, text: t, selected: !day && v === "24h" })));
      const ms = v => { const m = /^(\d+)([mhdw])$/.exec(v); return m ? +m[1] * { m: 60_000, h: 3600_000, d: 86400_000, w: 604800_000 }[m[2]] : 86400_000; };
      // "until": minutes left until the picture's day, worked out when it's used, rounded up so it never ends early
      const lenValue = () => (len.value === "until" ? Math.max(5, Math.ceil((day.end - Date.now()) / 60_000)) + "m" : len.value);
      const endText = () => { const e = new Date(len.value === "until" ? day.end : Date.now() + ms(len.value)); return "Ends " + e.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) + " · " + e.toLocaleTimeString("en-US", { hour: "numeric", minute: e.getMinutes() ? "2-digit" : undefined }); };
      const dateObj = objs.find(o => o.svcRole === "date" && isText(o));
      const dateOn = el("input", { type: "checkbox", checked: Boolean(dateObj) });
      const dateRow = dateObj ? el("label", { class: "cs-row" }, dateOn, el("span", {}, "Put the real end time on the picture ", el("small", { style: { color: "var(--muted)" }, text: "(" + endText() + ")" }))) : null;
      len.addEventListener("change", () => { const sm = dateRow?.querySelector("small"); if (sm) sm.textContent = "(" + endText() + ")"; });
      const moving = isMoving(), animOn = el("input", { type: "checkbox", checked: moving });
      // the picture as it'll be used: with the end time written in, animated if asked, then given a link the giveaway can show
      const picture = async () => {
        if (dateObj && dateOn.checked) { dateObj.set({ text: endText() }); S.canvas.requestRenderAll(); commit(); }
        let pic = moving && animOn.checked ? await makeGif("mine", 640) : exportURL({ format: "png", scale: Math.min(1, 1200 / Math.max(S.w, S.h)) });
        if (sizeOf(pic) > 7_900_000) pic = exportURL({ format: "jpeg", quality: .85, bg: "#0f1724" });
        outImg(pic);
        if (S.lastHost?.pic === pic) return S.lastHost.url; // same picture as a moment ago: same link
        const { url } = await S.api("/api/studio/host", { data: pic, name: S.name });
        S.lastHost = { pic, url };
        return url;
      };
      const more = el("a", { href: "#", class: "cs-mini", text: "More options: required roles, bonus entries, account age, rounds…" });
      more.addEventListener("click", async e => {
        e.preventDefault(); more.textContent = "Getting it ready…";
        try {
          const image = await picture();
          try { sessionStorage.setItem("svc_giveaway_prefill", JSON.stringify({ guild: guild.value, channel: chan.value, title: title.value.trim(), game: gameName, image, length: lenValue(), keys: prizes.value })); } catch { /* fine */ }
          document.querySelector(".cs-modal-bg")?.remove(); location.href = "/#/giveaways";
        } catch (err) { S.toast(err.message, "error"); more.textContent = "More options: required roles, bonus entries, account age, rounds…"; }
      });
      form.append(el("p", { class: "cs-hint", text: "Starts a real giveaway with this picture on it. Members press the button to enter, and the bot picks the winners when time's up and hands them their prizes." }),
        el("label", { class: "cs-field" }, "Channel", chan), el("label", { class: "cs-field" }, "Title", title),
        el("label", { class: "cs-field" }, "Prizes", prizes), el("p", { class: "cs-hint", text: "Keys stay hidden until a winner claims one. Not a key? Write it like nitro: Discord Nitro | LINK or money: $25 PayPal." }),
        el("label", { class: "cs-field" }, "How long", len), dateRow,
        moving ? el("label", { class: "cs-row" }, animOn, el("span", { text: "Animated picture (GIF)" })) : null, done,
        go("Start the giveaway", async () => {
          if (!chan.value) throw new Error("Pick a channel for the giveaway.");
          if (!prizes.value.trim()) throw new Error("Add at least one prize, one per line.");
          const image = await picture();
          const r = await S.api("/api/giveaways/create", { guild_id: guild.value, channel_id: chan.value, title: title.value.trim(), game: gameName, length: lenValue(), image, auto_image: false, keys: prizes.value });
          prizes.value = "";
          const when = r.ends_at ? new Date(r.ends_at).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
          done.replaceChildren(el("div", { class: "cs-done" }, `✓ Your giveaway is live in ${chan.selectedOptions[0]?.text || "the channel"} with ${r.prizes} prize${r.prizes === 1 ? "" : "s"}${when ? `, ending ${when}` : ""}. `, el("a", { href: "/#/giveaways", text: "Manage it" })));
        }), more);
      return;
    }
    if (u.id === "post") {
      const chan = el("select", { "aria-label": "Channel" }, el("option", { text: "Loading channels…" }));
      const msg = el("textarea", { placeholder: "Say something with it (optional)", maxlength: "2000", rows: "3" });
      const loadCh = async () => {
        try { const { channels } = await S.api("/api/servers/channels?guild=" + encodeURIComponent(guild.value)); const txt = channels.filter(c => c.type === undefined || c.type === 0 || c.type === 5);
          chan.replaceChildren(...(txt.length ? txt.map(c => el("option", { value: c.id, text: "# " + c.name })) : [el("option", { text: "No text channels the bot can see" })])); }
        catch (e) { chan.replaceChildren(el("option", { text: e.message })); }
      };
      guild.addEventListener("change", loadCh); loadCh();
      nameIn.value = S.name;
      const aiList = await aiServers();
      const writeIt = aiList.length ? el("button", { type: "button", class: "cs-ib", text: "✨ Write it for me" }) : null;
      writeIt?.addEventListener("click", aiBusy(writeIt, async () => {
        const words = S.canvas.getObjects().filter(o => isText(o) && o.visible).map(o => o.text.replace(/\s+/g, " ")).join(" | ").slice(0, 400);
        const r = await askAi("caption", `The image is "${S.name}". Its text says: ${words || "(no text)"}. Server: ${guild.selectedOptions[0]?.text || ""}.`);
        msg.value = r.text;
      }));
      const animOn = el("input", { type: "checkbox" }), videoOn = el("input", { type: "checkbox" }), anim = animPicker(), still = data;
      const animWrap = el("label", { class: "cs-field", hidden: true }, "Animation", anim);
      const syncAnim = () => { animWrap.hidden = !animOn.checked && !videoOn.checked; };
      videoOn.addEventListener("change", () => { if (videoOn.checked && animOn.checked) { animOn.checked = false; data = still; outImg(still); } syncAnim(); });
      animOn.addEventListener("change", () => { if (animOn.checked) videoOn.checked = false; syncAnim(); });
      let gifFor = null;
      const showAnim = async () => {
        if (!animOn.checked) { data = still; outImg(still); return; }
        const want = anim.value; out.replaceChildren(el("div", { class: "cs-hint", text: "Making the GIF…" }));
        const g = await makeGif(want, 640).catch(() => null);
        if (animOn.checked && anim.value === want && g) { data = g; gifFor = want; outImg(g); }
      };
      animOn.addEventListener("change", showAnim); anim.addEventListener("change", showAnim);
      // now, or later (once, every day or every week)
      const when = el("select", { "aria-label": "When" }, el("option", { value: "now", text: "Post it now" }), el("option", { value: "later", text: "Schedule it" }));
      const pad = n => String(n).padStart(2, "0"), soon = new Date(Date.now() + 3600_000);
      const at = el("input", { type: "datetime-local", "aria-label": "Post at", value: `${soon.getFullYear()}-${pad(soon.getMonth() + 1)}-${pad(soon.getDate())}T${pad(soon.getHours())}:00` });
      const rep = el("select", { "aria-label": "Repeat" }, el("option", { value: "once", text: "Just once" }), el("option", { value: "daily", text: "Every day" }), el("option", { value: "weekly", text: "Every week" }));
      const laterBox = el("div", { class: "cs-pair", hidden: true }, el("label", { class: "cs-field" }, "Post at (your time)", at), el("label", { class: "cs-field" }, "Repeat", rep));
      const postBtn = el("button", { type: "submit", class: "btn green small", text: "Post it" });
      when.addEventListener("change", () => { laterBox.hidden = when.value !== "later"; postBtn.textContent = when.value === "later" ? "Schedule it" : "Post it"; });
      const deliver = async () => {
        if (when.value !== "later") return send({ channel: chan.value, message: msg.value, name: S.name });
        const t = new Date(at.value).getTime();
        if (!t) throw new Error("Pick a date and time.");
        const thumb = exportURL({ format: "jpeg", quality: .7, scale: Math.min(1, 240 / Math.max(S.w, S.h)), bg: "#0f1724" });
        const r = await S.api("/api/studio/schedule", { guild: guild.value, channel: chan.value, message: msg.value, name: S.name, data, thumb, at: t, repeat: rep.value });
        done.replaceChildren(el("div", { class: "cs-done" }, "✓ " + r.done + " ", (() => { const a = el("a", { href: "#", text: "See your scheduled posts" }); a.addEventListener("click", e => { e.preventDefault(); scheduledModal(); }); return a; })()));
      };
      postBtn.addEventListener("click", async () => {
        postBtn.disabled = true; const label = postBtn.textContent; postBtn.textContent = "Working…";
        try {
          if (videoOn.checked) {
            const v = await makeVideo(anim.value, { maxSide: 1280, seconds: 6 });
            if (v.blob.size > 9_500_000) throw new Error("That video is over Discord's 10 MB limit. Try Download with a smaller size.");
            data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(v.blob); });
            out.replaceChildren(el("video", { src: URL.createObjectURL(v.blob), autoplay: true, loop: true, muted: true, playsinline: true, style: { maxWidth: "100%", maxHeight: "260px" } }));
            try { await deliver(); } finally { data = still; }
          } else {
            if (animOn.checked && gifFor !== anim.value) { data = await makeGif(anim.value, 640); gifFor = anim.value; outImg(data); }
            await deliver();
          }
        } catch (e) { S.toast(e.message, "error"); }
        finally { postBtn.disabled = false; postBtn.textContent = label; }
      });
      form.append(el("label", { class: "cs-field" }, "Channel", chan), el("label", { class: "cs-field" }, "Message", msg), writeIt,
        el("label", { class: "cs-row" }, animOn, el("span", { text: "Post it animated (GIF)" })), el("label", { class: "cs-row" }, videoOn, el("span", { text: "Post it as a video (MP4), smoother and smaller" })), animWrap,
        el("label", { class: "cs-field" }, "When", when), laterBox, done, postBtn,
        (() => { const a = el("a", { href: "#", class: "cs-mini", text: "Your scheduled posts" }); a.addEventListener("click", e => { e.preventDefault(); scheduledModal(); }); return a; })());
      return;
    }
    if (u.id === "welcome") {
      form.append(el("p", { class: "cs-hint", text: "New members see this behind their welcome card, with their picture and name on top (the left side gets darker so the words stay readable)." }), done,
        go("Use for welcome cards", () => send({})),
        btn("Back to the standard card", async () => { const r = await S.api("/api/studio/use", { use: "welcome-clear", guild: guild.value }); done.replaceChildren(el("div", { class: "cs-done", text: "✓ " + r.done })); }));
      return;
    }
    if (u.id === "event") {
      const pad = n => String(n).padStart(2, "0"), d0 = new Date(Date.now() + 86400_000);
      const evName = el("input", { type: "text", maxlength: "100", value: S.name.replace(/^Untitled design$/, "Game night") });
      const evAt = el("input", { type: "datetime-local", "aria-label": "Starts", value: `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}T20:00` });
      const evLen = el("select", { "aria-label": "Length" }, ...[[60, "1 hour"], [120, "2 hours"], [180, "3 hours"], [240, "4 hours"]].map(([v, t]) => el("option", { value: String(v), text: t, selected: v === 120 })));
      const evWhere = el("input", { type: "text", maxlength: "100", placeholder: "Where: a voice channel name, a game lobby…", value: "Voice chat" });
      const evDesc = el("textarea", { rows: "2", maxlength: "1000", placeholder: "What's happening (optional)" });
      form.append(el("label", { class: "cs-field" }, "Event name", evName), el("div", { class: "cs-pair" }, el("label", { class: "cs-field" }, "Starts (your time)", evAt), el("label", { class: "cs-field" }, "Length", evLen)),
        el("label", { class: "cs-field" }, "Where", evWhere), el("label", { class: "cs-field" }, "Details", evDesc), done,
        go("Create the event", () => send({ name: evName.value, start: new Date(evAt.value).getTime(), minutes: +evLen.value, location: evWhere.value, description: evDesc.value })));
      return;
    }
    if (u.id === "iconbanner") {
      out.append(el("img", { src: S.bannerData, alt: "Banner", style: { maxWidth: "100%", maxHeight: "140px", marginTop: "8px" } }));
      form.append(el("p", { class: "cs-hint", text: "Sets the icon, then the banner (banners need boost level 2). If the banner can't be set, the icon still is." }), done,
        go("Set both", async () => {
          const a = await S.api("/api/studio/use", { use: "icon", guild: guild.value, data });
          let msg = a.done;
          try { const b = await S.api("/api/studio/use", { use: "banner", guild: guild.value, data: S.bannerData }); msg += " " + b.done; } catch (e) { msg += " Banner: " + e.message; }
          done.replaceChildren(el("div", { class: "cs-done", text: "✓ " + msg }));
        }));
      return;
    }
    form.append(done, go({ icon: "Set as server icon", banner: "Set as banner", splash: "Set as invite background" }[u.id], () => send({})));
  }

  root.StudioUI = { view, _S: S, _T: T, _PRESETS: PRESETS };
})(window);
